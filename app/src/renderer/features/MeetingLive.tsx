// 회의 상세 본문 (시안 report/a/meeting.js liveDetail) — 참석자 알약 · 바퀴 줄 · 회의 내용(발언·답한 결정이 시간 순).
// 끝내기·결정 요청 상자는 상세(features/meeting/MeetingDetail)가 그린다
import { Fragment } from 'react'
import { useOffice } from '@/store'
import { JumpToBottom, useStickToBottom } from '@/components/stick-to-bottom'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { cn } from '@/lib/utils'
import { meetingChairId, roundBreakAt, type MeetingProgress } from '@shared/meetingProgress'
import { continuesRun } from '@shared/chatRun'
import type { Meeting, MeetingMessage, Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { DecisionBox } from './MeetingPage'
import { DSec, Face, hhmm } from './today/parts'
import { pendingDecision } from './meeting/meetingView'

/** 진행자 id: 팀장·프로젝트 리드인 참석자, 없으면 첫 참석자 */
export function useMeetingChairId(m: Pick<Meeting, 'participantIds'> | null) {
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  return meetingChairId(m?.participantIds ?? [], (id) => teams.some((tm) => tm.leadId === id) || labs.some((l) => l.leadId === id))
}

type Line = { kind: 'msg'; msg: MeetingMessage; i: number; ts: number } | { kind: 'decision'; id: string; ts: number }

/** 참석자 알약: 얼굴 + 이름, 말하는 사람은 파란 테두리 + '말하는 중' */
export function Attendees({ meeting: m, speakingId }: { meeting: Meeting; speakingId?: string | null }) {
  const staff = useOffice((s) => s.staff)
  return (
    <div className="flex flex-wrap gap-2">
      {m.participantIds.map((id) => {
        const s = staff.find((x) => x.id === id)
        const name = s?.name ?? m.messages.find((x) => x.staffId === id)?.name ?? ''
        const isTalking = speakingId === id
        return (
          <span
            key={id}
            aria-current={isTalking ? 'true' : undefined}
            className={cn(
              'phone:text-base phone:leading-[22px] inline-flex items-center gap-1.5 rounded-full bg-(--fill) py-1 pr-3 pl-1 text-[13px] leading-5',
              isTalking && 'bg-(--sel) font-[650] shadow-[inset_0_0_0_2px_var(--primary)]',
            )}
          >
            <Face staff={s ?? { avatar: 0, name, teamId: null }} size={20} />
            {name}
            {isTalking && <span className="text-primary"> · {t('v3meet.talking')}</span>}
          </span>
        )
      })}
    </div>
  )
}

/** 바퀴 줄: 'n/m바퀴 · 발언 a/b' + 막대 + 최근 시각 */
export function RoundLine({ meeting: m, progress }: { meeting: Meeting; progress: MeetingProgress }) {
  const k = m.participantIds.length
  const total = k * progress.rounds
  const spoken = Math.min(m.messages.length, total)
  const last = m.messages.at(-1)?.ts
  return (
    <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs leading-[18px]">
      <span className="tabular-nums">{t('v3meet.round', { n: progress.round, total: progress.rounds, spoken, all: total })}</span>
      <div className="h-1.5 min-w-40 flex-[1_1_160px] overflow-hidden rounded-full bg-(--fill)" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={spoken}>
        <span className="bg-primary block h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${total ? Math.round((spoken / total) * 100) : 0}%` }} />
      </div>
      {last && <span className="tabular-nums">{t('v3meet.lastAt', { time: hhmm(last) })}</span>}
    </div>
  )
}

/** 진행 중 회의 본문: 참석자 · 바퀴 줄 · 회의 내용 (새 발언은 아래로 쌓이고 바닥 근처면 따라간다) */
export function MeetingLive({ meeting: m, progress }: { meeting: Meeting; progress: MeetingProgress | null }) {
  const staff = useOffice((s) => s.staff)
  const chairId = useMeetingChairId(m)
  const byId = (id: string | null) => staff.find((x) => x.id === id)
  const k = m.participantIds.length
  const pending = pendingDecision(m)
  // 발언과 (답한) 결정을 시간 순서로 한 줄에 — 기다리는 결정은 위 상자에서 답한다
  const lines: Line[] = [
    ...m.messages.map((msg, i) => ({ kind: 'msg' as const, msg, i, ts: msg.ts })),
    ...(m.decisions ?? []).filter((d) => d.id !== pending?.id).map((d) => ({ kind: 'decision' as const, id: d.id, ts: d.ts })),
  ].sort((a, b) => a.ts - b.ts)
  const scroll = useStickToBottom(lines, (l) => (l.kind === 'msg' ? `m${l.i}` : `d${l.id}`), m.id)
  // 연속 발언 묶기: 바로 앞 발언(답한 결정·바퀴 구분선이 끼면 끊긴다)
  let prevMsg: MeetingMessage | null = null
  const speaker = progress?.state === 'speaking' ? byId(progress.speakingId) : undefined
  const chair = byId(chairId)

  return (
    <>
      <DSec title={t('v3meet.sec.people')}>
        <Attendees meeting={m} speakingId={speaker?.id} />
      </DSec>
      {progress && <RoundLine meeting={m} progress={progress} />}
      <DSec title={t('v3meet.sec.log')}>
        <div className="relative">
          <div ref={scroll.ref} onScroll={scroll.onScroll} className="phone:max-h-none phone:overflow-visible max-h-[min(60vh,560px)] overflow-y-auto">
            <div ref={scroll.contentRef} className="flex max-w-[720px] flex-col gap-3">
              {lines.length === 0 && !speaker && <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('meeting.preparing')}</p>}
              {lines.map((l) => {
                if (l.kind === 'decision') {
                  const d = m.decisions?.find((x) => x.id === l.id)
                  prevMsg = null
                  return d ? <DecisionBox key={l.id} meeting={m} decision={d} /> : null
                }
                const round = roundBreakAt(l.i, k)
                const isContinued = !round && speechContinues(prevMsg, l.msg)
                prevMsg = l.msg
                return (
                  <Fragment key={`m${l.i}`}>
                    {round && <RoundBreak n={round} />}
                    <Speech msg={l.msg} who={byId(l.msg.staffId)} isContinued={isContinued} />
                  </Fragment>
                )
              })}
              {speaker && <Typing who={speaker} />}
              {progress?.state === 'minutes' && chair && <p className="text-muted-foreground phone:text-base m-0 text-xs motion-safe:animate-pulse">{t('meeting.live.minutes', { name: chair.name })}</p>}
            </div>
          </div>
          <JumpToBottom isNear={scroll.isNear} unread={scroll.unread} onClick={() => scroll.scrollToBottom(true)} />
        </div>
      </DSec>
    </>
  )
}

function RoundBreak({ n }: { n: number }) {
  return (
    <div className="text-muted-foreground phone:text-base flex items-center gap-3 text-xs" role="separator">
      <span className="h-px flex-1 bg-(--line)" />
      {t('meeting.live.roundBreak', { n })}
      <span className="h-px flex-1 bg-(--line)" />
    </div>
  )
}

/** 같은 사람이 5분 안에 이어 한 발언인지 (단체방과 같은 규칙 shared/chatRun). 직원 id가 없는 발언은 이름으로 가른다 */
export function speechContinues(prev: MeetingMessage | null, msg: MeetingMessage): boolean {
  const key = (x: MeetingMessage) => ({ from: x.staffId ?? `name:${x.name}`, ts: x.ts })
  return continuesRun(prev && key(prev), key(msg))
}

/** 발언 말풍선 (시안 .bub.staff): 얼굴 · 이름 · 시각 → 글. 이어 한 발언(isContinued)은 말풍선만, 시간은 PC에서 마우스를 올리면 */
export function Speech({ msg, who, isContinued = false }: { msg: MeetingMessage; who: Staff | undefined; isContinued?: boolean }) {
  return (
    // PC는 오른쪽 44px을 시간 자리로 모든 발언이 비워 말풍선 끝을 맞춘다. 묶음 안 발언은 위 발언과 4px만 띄운다 (목록 간격 12px - 8px)
    <div className={cn('group/run relative min-w-0 pr-11 phone:pr-0', isContinued && '-mt-2')}>
      {!isContinued && (
        // 발언자가 바뀌는 곳: 이름을 단체방처럼 13px 굵게
        <div className="text-muted-foreground phone:text-base flex items-center gap-1.5 text-xs">
          <Face staff={who ?? { avatar: 0, name: msg.name, teamId: null }} size={20} />
          <b className="text-foreground phone:text-[15px] text-[13px] font-bold">{msg.name}</b>
          <span className="tabular-nums">{hhmm(msg.ts)}</span>
        </div>
      )}
      {isContinued && <span className="text-muted-foreground phone:hidden absolute right-0 bottom-2 text-[11px] leading-[22px] tabular-nums opacity-0 transition-opacity group-focus-within/run:opacity-100 group-hover/run:opacity-100">{hhmm(msg.ts)}</span>}
      <div className={cn('phone:text-base rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere]', !isContinued && 'mt-1')}>
        <Markdown>{msg.text}</Markdown>
        {msg.attachments?.length ? (
          <div className="mt-1.5">
            <AttachmentView attachments={msg.attachments} />
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** 지금 말하는 사람 자리: '말하는 중…' */
function Typing({ who }: { who: Staff }) {
  return (
    <div className="min-w-0" aria-live="polite">
      <div className="text-muted-foreground phone:text-base flex items-center gap-1.5 text-xs">
        <Face staff={who} size={20} />
        <b className="text-foreground font-semibold">{who.name}</b>
      </div>
      <div className="text-muted-foreground phone:text-base mt-1 inline-flex items-center gap-2 rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-sm">
        <span aria-hidden className="border-t-primary size-3.5 shrink-0 animate-spin rounded-full border-2 border-(--line) motion-reduce:animate-none" />
        {t('v3meet.talkingNow')}
      </div>
    </div>
  )
}
