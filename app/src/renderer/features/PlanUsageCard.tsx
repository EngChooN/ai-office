import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { RefreshCwIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { StatusMark } from '@/components/status-mark'
import { useOffice } from '@/store'
import { fmtDate, t, type TKey } from '@shared/i18n'
import type { ChipEngine } from '@shared/planUsageChip'
import { planEaseOf, type PlanEase } from '@shared/planEase'
import { PLAN_WINDOW_LABEL, type AiProvider, type PlanUsage } from '@shared/types'
import { Adv } from './today/parts'

const ORDER = Object.keys(PLAN_WINDOW_LABEL)
/** 선택자가 매번 새 배열을 돌려주면 zustand가 무한 렌더에 빠진다 — 빈 값은 늘 같은 배열로 */
const NO_USAGE: PlanUsage[] = []
/** 한도 종류 이름 — 모르는 종류는 받은 값 그대로 */
const typeLabel = (type: string) => (type in PLAN_WINDOW_LABEL ? t(`planUsage.window.${type}` as TKey) : type)
const WARN_PERCENT = 80
const MINUTE_MS = 60_000
/** 마지막 갱신이 이보다 오래되면 주의 색 */
const STALE_MS = 30 * MINUTE_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/** "마지막 갱신 3분 전" — 하루가 넘어도 날짜 대신 "2일 전" (뒤에 '{시각} 기준'이 따로 붙는다) */
const agoText = (ms: number) => (ms < HOUR_MS ? t('ago.min', { n: Math.max(1, Math.floor(ms / MINUTE_MS)) }) : ms < DAY_MS ? t('ago.hour', { n: Math.floor(ms / HOUR_MS) }) : t('ago.day', { n: Math.floor(ms / DAY_MS) }))

function updatedAgoText(ms: number) {
  if (ms < MINUTE_MS) return t('planUsage.updatedJustNow')
  return t('planUsage.updatedAgo', { ago: agoText(ms) })
}

/**
 * "마지막 갱신 14:02" (오늘이 아니면 "12. 4. 14:02") — 시안 payroll plan 머리. 얼마나 지났는지는 올려 보면(title) 보이고,
 * 30분이 넘으면 주의 색. 1분마다 화면만 다시 그린다 (조회는 하지 않는다)
 */
function UpdatedAt({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now())
  // 새 값을 받으면(at 바뀜) 바로 맞추고, 그 뒤로 1분마다
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), MINUTE_MS)
    return () => clearInterval(id)
  }, [at])
  const ms = Math.max(0, now - at)
  const ago = updatedAgoText(ms)
  return (
    <span title={ago} className={cn('phone:text-base min-w-0 truncate text-xs', ms >= STALE_MS ? 'text-status-waiting' : 'text-muted-foreground')}>
      {t('v3pay.plan.updatedAt', { time: fmtDate(at, new Date(at).toDateString() === new Date(now).toDateString() ? { hour: '2-digit', minute: '2-digit', hour12: false } : { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) })}
    </span>
  )
}

/** "2시간 10분 뒤" 같은 남은 시간 */
function untilText(at: number) {
  const ms = at - Date.now()
  if (ms <= 0) return t('planUsage.resetDone')
  // 분을 먼저 반올림해야 59.5분이 '1시간 60분'이 되지 않고 다음 시간으로 넘어간다
  const totalMin = Math.round(ms / MINUTE_MS)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h >= 24) return t('planUsage.inDaysHours', { d: Math.floor(h / 24), h: h % 24 })
  return h ? t('planUsage.inHoursMinutes', { h, m }) : t('planUsage.inMinutes', { m })
}

/** '오후 6:30' (오늘이 아니면 '12. 11. (목) 오후 6:30') — 초기화·보류 시작 시각 */
export function resetClock(at: number) {
  const d = new Date(at)
  const isToday = d.toDateString() === new Date().toDateString()
  return fmtDate(d, isToday ? { hour: 'numeric', minute: '2-digit' } : { month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' })
}

export function resetText(at: number) {
  // 이미 지난 시각은 '…에 다시 채워졌어요' 한 마디만 (시안 9번)
  if (at <= Date.now()) return t('planUsage.resetAtPast', { time: resetClock(at) })
  return `${t('planUsage.resetAt', { time: resetClock(at) })} · ${untilText(at)}`
}

/** 쉬운 말 한 마디 (시안 9번 가안) — 100%는 다시 채워지는 시각을 붙이고, 시각을 모르면 '다 썼어요'만 */
export function planEaseText(ease: PlanEase, resetsAt?: number | null) {
  if (ease === 'ok') return t('planUsage.ease.ok')
  if (ease === 'save') return t('planUsage.ease.save')
  return resetsAt && resetsAt > Date.now() ? t('planUsage.ease.out', { time: resetClock(resetsAt) }) : t('planUsage.ease.outNoTime')
}

const EASE_TONE: Record<PlanEase, string> = {
  ok: 'bg-(--ok-bg) text-(--ok)',
  save: 'bg-(--wait-bg) text-(--wait)',
  out: 'bg-(--err-bg) text-(--err)',
}

/** 막대 색: 75% 이상 주의, 90% 이상(또는 막힘) 위험 (시안 payroll-bar hot·full) */
const HOT_PERCENT = 75
const FULL_PERCENT = 90

function Row({ usage, isDim }: { usage: PlanUsage; isDim: boolean }) {
  const pct = usage.percent
  const isOver = usage.status === 'rejected'
  const shown = isOver ? 100 : Math.min(100, Math.max(0, pct ?? 0))
  const isFull = isOver || shown >= FULL_PERCENT
  const isHot = !isFull && (usage.status === 'allowed_warning' || shown >= HOT_PERCENT)
  const ease = planEaseOf(usage.percent, usage.status)
  return (
    <div className={cn('flex flex-col gap-1 border-t border-(--line) py-3 first:border-t-0', isDim && 'opacity-55')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <b className="phone:text-base text-sm leading-5">{typeLabel(usage.type)}</b>
        <span className="text-muted-foreground phone:text-base text-xs">{usage.resetsAt ? resetText(usage.resetsAt) : t('planUsage.resetUnknown')}</span>
      </div>
      <div className="text-muted-foreground phone:text-base flex items-center gap-2 text-xs leading-[18px]">
        <div className="h-2 min-w-10 flex-1 overflow-hidden rounded-full bg-(--fill)">
          <div className={cn('h-full rounded-full', isFull ? 'bg-(--err)' : isHot ? 'bg-(--wait)' : 'bg-primary')} style={{ width: `${shown}%` }} />
        </div>
        <span className={cn('shrink-0 tabular-nums', isFull && 'font-semibold text-(--err)')}>
          {pct === null && !isOver ? '—' : t('v3pay.plan.usedLeft', { used: Math.round(shown), left: 100 - Math.round(shown) })}
        </span>
      </div>
      {/* 숫자 옆 쉬운 말 — 상태는 색과 글을 함께. 좁은 폭에서는 다음 줄로 꺾인다 */}
      {ease && (
        <div className="flex justify-end">
          <span className={cn('phone:text-base max-w-full rounded-full px-2 py-0.5 text-sm leading-5 font-semibold', EASE_TONE[ease])}>{planEaseText(ease, usage.resetsAt)}</span>
        </div>
      )}
    </div>
  )
}

const byOrder = (list: PlanUsage[]) => [...list].sort((a, b) => (ORDER.indexOf(a.type) + 1 || 99) - (ORDER.indexOf(b.type) + 1 || 99))

/** 요금제 '지금 확인' — 머리 버튼과 요금제 칸이 같은 상태를 본다 */
interface PlanRefreshState {
  isChecking: boolean
  /** 마지막 확인이 실패한 시각 (성공하면 null) */
  failedAt: number | null
  /** 마지막으로 받아 온 시각 (이 화면에서 누른 것만) */
  doneAt: number | null
  refresh(): Promise<void>
}

export const usePlanRefresh = create<PlanRefreshState>((set, get) => ({
  isChecking: false,
  failedAt: null,
  doneAt: null,
  refresh: async () => {
    if (get().isChecking) return
    set({ isChecking: true })
    try {
      await window.office.refreshPlanUsage()
      const at = Date.now()
      set({ isChecking: false, failedAt: null, doneAt: at })
      const s = useOffice.getState()
      const parts = [planHeadline(s.planUsage, 'claude'), planHeadline(s.codexUsage ?? NO_USAGE, 'codex')].flatMap((h) => (h ? [`${engineLabel(h.provider)} ${Math.round(h.usage.percent ?? 0)}%`] : []))
      showToast({ kind: 'ok', title: t('v3pay.plan.doneToast'), desc: [...parts, t('planUsage.asOf', { time: fmtDate(at, { hour: 'numeric', minute: '2-digit' }) })].join(' · ') })
    } catch {
      set({ isChecking: false, failedAt: Date.now() })
      showToast({ kind: 'err', title: t('v3pay.plan.failToast'), desc: t('v3pay.plan.failToastDesc'), actions: [{ label: t('v3pay.retry'), onClick: () => void get().refresh() }] })
    }
  },
}))

const engineLabel = (p: AiProvider) => t(p === 'codex' ? 'planUsage.chipCodex' : 'planUsage.titleClaude')

/** 한 엔진에서 가장 많이 쓴 기본 한도(5시간·7일·30일) — 요약 칸 '남은 사용 가능량'에 쓴다. 값이 없으면 null */
export function planHeadline(list: PlanUsage[], provider: AiProvider): { provider: AiProvider; usage: PlanUsage } | null {
  const main = list.filter((u) => (u.type === 'five_hour' || u.type === 'seven_day' || u.type === 'thirty_day') && (u.percent !== null || u.status === 'rejected'))
  if (main.length === 0) return null
  const pct = (u: PlanUsage) => (u.status === 'rejected' ? 100 : (u.percent ?? 0))
  return { provider, usage: main.reduce((a, b) => (pct(b) > pct(a) ? b : a)) }
}

/** 요금제별 남은 양 (시안 payroll.js plan): 엔진마다 한도 막대 · 다시 채워지는 시각 · [지금 확인]. 받기에 실패하면 실패 상자 + 지난 값을 흐리게 */
export function PlanUsageCard() {
  const sorted = byOrder(useOffice((s) => s.planUsage))
  const sortedCodex = byOrder(useOffice((s) => s.codexUsage ?? NO_USAGE))
  const codexNote = useOffice((s) => s.codexUsageNote)
  const { isChecking, failedAt, doneAt, refresh } = usePlanRefresh()
  const updatedAt = Math.max(0, ...sorted.map((u) => u.updatedAt), ...sortedCodex.map((u) => u.updatedAt))
  const hasValue = sorted.length > 0 || sortedCodex.length > 0
  const isFailed = failedAt !== null && !isChecking
  // Codex만 연결된 사람에겐 빈 Claude 칸이 쓸모없다
  const isClaudeShown = sorted.length > 0 || sortedCodex.length === 0

  const status = isChecking ? (
    <span className="text-muted-foreground phone:text-base text-xs">{t('v3pay.plan.checking')}</span>
  ) : isFailed ? (
    <Badge variant="err">! {t('v3pay.plan.failed')}</Badge>
  ) : doneAt !== null && Date.now() - doneAt < 10 * MINUTE_MS ? (
    <span className="phone:text-base text-xs font-semibold text-(--ok)">
      <StatusMark kind="done" className="mr-1" />
      {t('v3pay.plan.justNow', { time: fmtDate(doneAt, { hour: 'numeric', minute: '2-digit' }) })}</span>
  ) : updatedAt > 0 ? (
    <UpdatedAt at={updatedAt} />
  ) : (
    <Badge variant="neutral">{t('v3pay.plan.noValue')}</Badge>
  )

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {isFailed && (
        <div role="alert" className="rounded-(--r-in) bg-(--err-bg) p-4">
          <b className="phone:text-base block text-sm leading-5 text-(--err)">! {t('v3pay.plan.failTitle')}</b>
          <div className="phone:text-base mt-0.5 text-[13px] leading-5">
            {hasValue && updatedAt > 0 ? t('v3pay.plan.failOld', { ago: agoText(Date.now() - updatedAt) }) : t('v3pay.plan.failNoValue')} {t('v3pay.plan.failRecords')}
          </div>
        </div>
      )}
      <section className="min-w-0 rounded-(--r-card) bg-(--surface) p-4 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="phone:text-base m-0 text-[15px] leading-[22px] font-bold">{t('v3pay.plan.title')}</h2>
          {status}
        </div>
        <p className="text-muted-foreground phone:text-base mt-1 mb-2 text-xs leading-[18px]">{t('v3pay.plan.ref')}</p>
        {isChecking && !hasValue ? (
          <div aria-hidden className="flex flex-col gap-3 py-2">
            <span className="block h-3.5 w-4/5 rounded-md bg-(--surface-2)" />
            <span className="block h-2 rounded-md bg-(--surface-2)" />
            <span className="block h-3.5 w-[55%] rounded-md bg-(--surface-2)" />
            <span className="block h-2 rounded-md bg-(--surface-2)" />
          </div>
        ) : !hasValue && !codexNote ? (
          <div className="text-muted-foreground phone:text-base rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5">{t('v3pay.plan.empty')}</div>
        ) : (
          <div className="flex flex-col gap-1">
            {isClaudeShown && sorted.length > 0 && (
              <div>
                <h3 className="text-muted-foreground phone:text-base m-0 pt-2 text-xs font-bold">{t('planUsage.titleClaude')}</h3>
                {sorted.map((u) => (
                  <Row key={u.type} usage={u} isDim={isFailed} />
                ))}
              </div>
            )}
            {sortedCodex.length > 0 && (
              <div className={cn(sorted.length > 0 && 'border-t border-(--line) pt-1')}>
                <h3 className="text-muted-foreground phone:text-base m-0 pt-2 text-xs font-bold">{t('planUsage.titleCodex')}</h3>
                {sortedCodex.map((u) => (
                  <Row key={`codex-${u.type}`} usage={u} isDim={isFailed} />
                ))}
              </div>
            )}
            {sortedCodex.length === 0 && codexNote && (
              <div className={cn('flex flex-col gap-1', sorted.length > 0 && 'border-t border-(--line) pt-3')}>
                <h3 className="text-muted-foreground phone:text-base m-0 text-xs font-bold">{t('planUsage.titleCodex')}</h3>
                <p className="text-muted-foreground phone:text-base m-0 text-xs">{t(`planUsage.codexNote.${codexNote}`)}</p>
              </div>
            )}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant={isFailed || !hasValue ? 'default' : 'secondary'} onClick={() => void refresh()} disabled={isChecking} title={t('planUsage.refreshTitle')}>
            <RefreshCwIcon className={cn(isChecking && 'animate-spin motion-reduce:animate-none')} />
            {isChecking ? t('v3pay.plan.checkingBtn') : isFailed ? t('v3pay.retry') : t('planUsage.refresh')}
          </Button>
        </div>
      </section>
      <Adv tag={t('v3pay.more')} note={t('v3pay.plan.howTitle')}>
        <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">{t('planUsage.note')}</p>
      </Adv>
    </div>
  )
}

/** 상단 바: 엔진별 기본 한도 사용률 한 줄 — 두 엔진을 다 쓰면 엔진 이름을 붙여 둘 다. 누르면 급여 명세서로. 아직 값이 없으면 숨긴다 */
export function PlanUsageChip({ engines, onOpen }: { engines: ChipEngine[]; onOpen: () => void }) {
  if (engines.length === 0) return null
  const isLabeled = engines.length > 1
  const engineName = (p: AiProvider) => t(p === 'codex' ? 'planUsage.chipCodex' : 'planUsage.titleClaude')
  // 좁은 폭에선 말줄임 — 전체 값은 툴팁으로
  const full = engines.map((e) => (isLabeled ? `${engineName(e.provider)} ` : '') + e.usage.map((u) => `${typeLabel(u.type)} ${Math.round(u.percent ?? 0)}%`).join(' · ')).join(' | ')
  return (
    <button
      type="button"
      onClick={onOpen}
      title={`${t('planUsage.chipTitle')}\n${full}`}
      className="text-muted-foreground min-w-0 truncate text-xs whitespace-nowrap tabular-nums [-webkit-app-region:no-drag] hover:underline"
    >
      {isLabeled ? '' : `${t('planUsage.chip')} `}
      {engines.map((e, i) => (
        <span key={e.provider}>
          {i > 0 && ' | '}
          {isLabeled && <span className="text-foreground/80">{engineName(e.provider)} </span>}
          {e.usage.map((u, j) => (
            <span key={u.type} className={cn((u.percent ?? 0) >= WARN_PERCENT && 'text-status-waiting', (u.percent ?? 0) >= 100 && 'text-status-error')}>
              {j > 0 && '·'}
              {typeLabel(u.type)} {Math.round(u.percent ?? 0)}%
            </span>
          ))}
        </span>
      ))}
    </button>
  )
}
