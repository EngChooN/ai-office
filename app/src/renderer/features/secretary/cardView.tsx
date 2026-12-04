import { create } from 'zustand'
import { cn } from '@/lib/utils'
import { cardShownAt, failedStepNo, type CardPhase } from '@shared/secretaryShelf'
import type { SecretaryCard } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { StateBadge, type Tone } from '../staffPanel/parts'

// 확인 카드·첨삭 카드의 상태 보기 — 카드 머리 배지와 오른쪽 카드 모음 줄이 같은 규칙을 쓴다 (시안 secretary.js confirmCard·side)

/** 다시 하면 하나 더 생기는 일 — [이어서 하기] 전에 이미 됐는지 확인하라고 알린다 (한리뷰 낮음) */
export const NOT_REPEATABLE = new Set(['hire', 'createTeam', 'createLab', 'createTask', 'sendChat', 'instruct', 'interrupt', 'forkExternal', 'startMeeting', 'startRun', 'saveSchedule', 'runScheduleNow', 'recruitExternal'])

const DISMISS_KEY = 'office:secretaryClosedCards'
const DISMISS_MAX = 200

function readDismissed(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DISMISS_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * 중간에 멈춘 카드의 [취소] — 이어서 하지 않기로 한 카드 (이 기기에서만 기억한다).
 * main의 취소는 아직 실행 전 카드만 받으므로, 멈춘 카드는 화면에서 '닫음'으로 옮겨 확인 대기에서 뺀다
 */
export const useClosedCards = create<{ ids: string[]; close(id: string): void }>((set) => ({
  ids: readDismissed(),
  close: (id) =>
    set((s) => {
      const ids = [...s.ids.filter((x) => x !== id), id].slice(-DISMISS_MAX)
      try {
        localStorage.setItem(DISMISS_KEY, JSON.stringify(ids))
      } catch {
        // 저장 못 해도 이번 화면에서는 적용된다
      }
      return { ids }
    }),
}))

export { cardPhase, isCardExpired, isCardWaiting, type CardPhase } from '@shared/secretaryShelf'

const PHASE_TONE: Record<CardPhase, Tone> = { wait: 'wait', run: 'info', ok: 'ok', err: 'err', old: 'neutral', stale: 'wait', cancelled: 'neutral', replaced: 'neutral', closed: 'neutral' }


export function phaseLabel(card: SecretaryCard, phase: CardPhase): string {
  switch (phase) {
    case 'wait':
      return t('v2sec.badge.wait')
    case 'run':
      return t('v2sec.badge.run')
    case 'ok':
      return t(card.kind === 'edit' ? 'v2sec.badge.applied' : 'v2sec.badge.ok')
    case 'err': {
      const no = failedStepNo(card)
      return no > 0 && card.steps.length > 1 ? t('v2sec.badge.errAt', { n: no }) : t('v2sec.badge.err')
    }
    case 'old':
      return t('v2sec.badge.old')
    case 'stale':
      return t('v2sec.badge.stale')
    case 'cancelled':
      return t('v2sec.badge.cancelled')
    case 'replaced':
      return t('v2sec.badge.replaced')
    case 'closed':
      return t('v2sec.badge.closed')
  }
}

export function PhaseBadge({ card, phase }: { card: SecretaryCard; phase: CardPhase }) {
  return <StateBadge tone={PHASE_TONE[phase]}>{phaseLabel(card, phase)}</StateBadge>
}

/** 카드 테두리: 기다림(노랑)·끝남(초록)·멈춤(빨강) 왼쪽 줄, 오래된 제안은 회색 바탕 (시안 .secretary-cc) */
export function cardFrameClass(phase: CardPhase) {
  return cn(
    'bg-card @container flex min-w-0 flex-col gap-3 rounded-(--r-in) p-4 text-sm leading-[22px] shadow-[inset_0_0_0_1px_var(--line)] phone:text-base phone:leading-6',
    (phase === 'wait' || phase === 'stale') && 'shadow-[inset_4px_0_0_var(--wait),inset_0_0_0_1px_var(--line)]',
    phase === 'ok' && 'shadow-[inset_4px_0_0_var(--ok),inset_0_0_0_1px_var(--line)]',
    phase === 'err' && 'shadow-[inset_4px_0_0_var(--err),inset_0_0_0_1px_var(--line)]',
    (phase === 'old' || phase === 'cancelled' || phase === 'replaced' || phase === 'closed') && 'bg-(--surface-2)',
  )
}

const HM = { hour: '2-digit', minute: '2-digit', hour12: false } as const

/** 카드 머리 한 줄: 배지 + "확인 카드 · n단계" … 시각 */
export function CardHead({ card, phase, kindLabel }: { card: SecretaryCard; phase: CardPhase; kindLabel: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <PhaseBadge card={card} phase={phase} />
        <span className="text-muted-foreground text-xs phone:text-base">{kindLabel}</span>
      </div>
      {/* 끝난 카드는 끝난 시각 "14:23 완료" (예전 카드는 끝난 시각이 없어 만든 시각) */}
      <span className="text-muted-foreground text-xs tabular-nums phone:text-base">
        {card.status === 'done' && card.finishedAt ? t('v2sec.card.doneAt', { time: fmtDate(cardShownAt(card), HM) }) : fmtDate(cardShownAt(card), HM)}
      </span>
    </div>
  )
}
