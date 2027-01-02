// 회의 상세 (시안 report/a/meeting.js liveDetail·minutes) — 진행 중: 결정 요청 상자 · 참석자 · 바퀴 · 회의 내용 · [여기까지 정리하고 끝내기][정리 없이 끝내기].
// 끝난 회의: 완료/실패 상자 · 참석자 · 결정 · 회의 결과·할 일 · 회의록 요약(3줄 + 더 보기) · 접힌 발언 전체. 넓은 PC 오른쪽 칸은 MeetingAside
import { useState, type ReactNode } from 'react'
import { CheckIcon, ClipboardCopyIcon, RotateCcwIcon, SquareIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/markdown'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { StatusMark } from '@/components/status-mark'
import { useOffice } from '@/store'
import { isMeetingLive, type Meeting } from '@shared/types'
import { meetingProgress } from '@shared/meetingProgress'
import { minutesMarkdown, needsOutcome, outcomeFailure, outcomeTaskId, parseActionItems } from '@shared/meetingOutcome'
import { decisionView } from '@shared/meetingDecisions'
import { t } from '@shared/i18n'
import { Attendees, MeetingLive, Speech, speechContinues, useMeetingChairId } from '../MeetingLive'
import { decisionLabel } from '../MeetingPage'
import { useTutorialMeetingId, useTutorialStep } from '../Tutorial'
import { openWorkCard } from '../work/workUi'
import { Adv, DetailFrame, DoneBox, DSec, Face, FailBox, fmtDur, fmtWhen, hhmm, MoreLink, Pane, StatusBadge } from '../today/parts'
import { AskButtons, MeetingAsk, useAsk } from './MeetingAsk'
import { isOutcomeWorking, pendingDecision, speechCounts } from './meetingView'

/** 방금 고른 결과 (완료 상자) */
export type JustDone = { id: string; kind: 'plan' | 'artifact' | 'skip' }

/** 회의 상태 배지 */
export function MeetingBadge({ meeting: m }: { meeting: Meeting }) {
  if (isMeetingLive(m)) {
    if (pendingDecision(m)) return <StatusBadge tone="wait">{t('v3meet.badge.decision')}</StatusBadge>
    if (m.phase === 'minutes') return <StatusBadge tone="info">{t('v3meet.badge.minutes')}</StatusBadge>
    return <StatusBadge tone="info">{t('v3meet.badge.live')}</StatusBadge>
  }
  // 지난번 처리에 실패한 고르기 전 회의 — 목록 줄에서도 실패가 보이게
  if (outcomeFailure(m)) return <StatusBadge tone="err">{t('v3meet.badge.outcomeFailed')}</StatusBadge>
  if (needsOutcome(m)) return <StatusBadge tone="wait">{t('v3meet.badge.pick')}</StatusBadge>
  if (isOutcomeWorking(m)) return <StatusBadge tone="info">{t('v3meet.busy')}</StatusBadge>
  if (m.status === 'failed') return <StatusBadge tone="err">{t('v3meet.badge.failed')}</StatusBadge>
  if (m.status === 'stopped') return <StatusBadge tone="neutral">{t('v3meet.badge.stopped')}</StatusBadge>
  return <StatusBadge tone="ok">{t('v3meet.badge.done')}</StatusBadge>
}

/** 지난 회의 줄 오른쪽 할 일 이름 (결재 올림·결과물 맡김·회의록만) */
export function outcomeKind(m: Meeting): string | undefined {
  const s = m.outcome?.state
  if (s === 'plan') return t('meeting.outcome.state.plan')
  if (s === 'artifact') return t('meeting.outcome.state.artifact')
  if (s === 'skipped') return t('v3meet.kind.minutesOnly')
  return undefined
}

const copyMinutes = async (m: Meeting) => {
  try {
    await navigator.clipboard.writeText(`# ${m.topic}\n\n${m.summary}`)
    showToast({ kind: 'ok', title: t('v3meet.copied'), desc: m.topic })
  } catch {
    showToast({ kind: 'err', title: t('v3meet.copyFailed') })
  }
}

/** 결재 올림·결과물 맡김 회의의 '결과 보기': 확인 기다리는 기획안이면 결재함에서, 아니면 업무 카드 창 (카드가 지워졌으면 null) */
function useOutcomeView(m: Meeting) {
  const ref = outcomeTaskId(m.outcome)
  const task = useOffice((s) => (ref ? s.tasks.find((x) => x.id === ref) : undefined))
  if (!task) return null
  const isWaiting = task.plan?.status === 'waiting'
  return { task, isWaiting, open: () => (isWaiting ? useOffice.getState().openPlanInInbox(task.id) : openWorkCard(task.id)) }
}

export function MeetingDetail({
  meeting: m,
  now,
  crumbTab,
  justDone,
  onChooseOutcome,
  isPhoneOpen,
  onBack,
}: {
  meeting: Meeting
  now: number
  crumbTab: string
  justDone: JustDone | null
  onChooseOutcome: () => void
  isPhoneOpen: boolean
  onBack: () => void
}) {
  const staff = useOffice((s) => s.staff)
  const chairId = useMeetingChairId(m)
  const chairName = staff.find((x) => x.id === chairId)?.name ?? m.messages.find((x) => x.staffId === chairId)?.name ?? ''
  const isLive = isMeetingLive(m)
  const progress = isLive ? meetingProgress(m) : null
  const pending = isLive ? pendingDecision(m) : undefined
  const ask = useAsk(m, pending)
  const [ending, setEnding] = useState<'wrapup' | 'discard' | null>(null)
  const view = useOutcomeView(m)
  const tutorialMeetingId = useTutorialMeetingId()
  const tutorialStep = useTutorialStep()
  const n = m.participantIds.length

  const common = { crumb: [t('v3meet.title'), crumbTab], title: m.topic, badge: <MeetingBadge meeting={m} />, isPhoneOpen, onBack, backLabel: t('v3meet.title') }

  // ── 진행 중 ──
  if (isLive) {
    const canEnd = !m.isPractice && progress?.state !== 'minutes'
    const end = (mode: 'wrapup' | 'discard') => {
      setEnding(mode)
      void window.office.endMeeting(m.id, mode)
    }
    // PC: 주 버튼(정리하고 끝내기)이 앞 · 폰 아래 고정 줄: 보조 → 주 · 결정 요청 중엔 상자 아래 조용한 글자 버튼
    const pcEnd = ending ? null : (
      <>
        <Button onClick={() => end('wrapup')}>
          <SquareIcon /> {t('meeting.end.wrapup')}
        </Button>
        <Button variant="ghost" onClick={() => end('discard')}>
          {t('meeting.end.discard')}
        </Button>
      </>
    )
    const phoneEnd = ending ? null : (
      <>
        <Button variant="secondary" size="lg" onClick={() => end('discard')}>
          {t('v3meet.end.discardShort')}
        </Button>
        <Button size="lg" onClick={() => end('wrapup')}>
          {t('v3meet.end.wrapupShort')}
        </Button>
      </>
    )
    const quietEnd = (
      <>
        <Button variant="ghost" onClick={() => end('wrapup')}>
          {t('meeting.end.wrapup')}
        </Button>
        <Button variant="ghost" onClick={() => end('discard')}>
          {t('meeting.end.discard')}
        </Button>
      </>
    )
    const meta = [t('v3meet.meta.people', { n }), t('v3meet.meta.started', { time: hhmm(m.createdAt) }), t('v3meet.meta.for', { dur: fmtDur(now - m.createdAt) })].join(' · ')
    return (
      <DetailFrame
        {...common}
        phoneTitle={t(pending ? 'v3meet.phone.decision' : 'v3meet.phone.live')}
        meta={meta}
        actions={!pending && canEnd ? pcEnd : undefined}
        phoneActions={pending ? <AskButtons ask={ask} size="lg" /> : canEnd ? phoneEnd : undefined}
        top={
          <>
            {ending && (
              <p role="status" className="text-muted-foreground phone:text-base m-0 text-sm">
                {t(ending === 'wrapup' ? 'meeting.end.endingWrapup' : 'meeting.end.endingDiscard')}
              </p>
            )}
            {pending && <MeetingAsk ask={ask} now={now} chairName={chairName} />}
          </>
        }
        after={
          pending && canEnd && !ending ? (
            <div className="text-muted-foreground phone:hidden flex flex-wrap items-center gap-2 border-t border-(--line) pt-3 text-xs">
              <span>{t('v3meet.end.orEnd')}</span>
              {quietEnd}
            </div>
          ) : undefined
        }
      >
        <MeetingLive meeting={m} progress={progress} />
      </DetailFrame>
    )
  }

  // ── 끝난 회의 ──
  const items = parseActionItems(m.summary)
  const decisions = m.decisions ?? []
  const hasSummary = m.summary.trim() !== ''
  const copyBtn = (size?: 'lg') =>
    hasSummary ? (
      <Button variant="secondary" size={size} onClick={() => void copyMinutes(m)}>
        {!size && <ClipboardCopyIcon />} {t('v3meet.copy')}
      </Button>
    ) : null
  const primary = (size?: 'lg') =>
    needsOutcome(m) ? (
      <Button size={size} onClick={onChooseOutcome}>
        {t('meeting.outcome.choose')}
      </Button>
    ) : view ? (
      <Button size={size} onClick={view.open}>
        {t(view.isWaiting ? 'v3meet.done.toInbox' : 'meeting.outcome.view')}
      </Button>
    ) : null
  const rounds = Math.max(1, Math.ceil(m.messages.length / Math.max(n, 1)))
  const meta = [fmtWhen(m.createdAt, now), t('v3meet.meta.people', { n }), ...(m.messages.length ? [t('v3meet.meta.rounds', { n: Math.min(rounds, m.rounds) })] : [])].join(' · ')
  const isThisJustDone = justDone?.id === m.id
  const outcomeFail = outcomeFailure(m)

  return (
    <DetailFrame
      {...common}
      phoneTitle={t('v3meet.phone.minutes')}
      meta={meta}
      actions={
        <>
          {primary()}
          {/* 앱이 회의록만 남긴 회의도 나중에 결재함에 올리거나 결과물로 만들 수 있다 */}
          {m.outcome?.state === 'skipped' && hasSummary && (
            <Button variant="secondary" onClick={onChooseOutcome}>
              {t('meeting.outcome.choose')}
            </Button>
          )}
          {copyBtn()}
        </>
      }
      phoneActions={
        primary('lg') || copyBtn('lg') ? (
          <>
            {copyBtn('lg')}
            {primary('lg')}
          </>
        ) : undefined
      }
      top={
        <>
          {isThisJustDone && justDone.kind !== 'skip' && (
            <div role="status" className="rounded-(--r-card) bg-(--ok-bg) p-4">
              <div className="flex items-center gap-1.5 text-base leading-6 font-bold text-(--ok)">
                <CheckIcon className="size-5" />
                {justDone.kind === 'plan' ? t('v3meet.done.planTitle', { n: Math.max(items.length, 1) }) : t('v3meet.done.artifactTitle')}
              </div>
              <div className="phone:text-base mt-1 text-[13px] leading-5">{justDone.kind === 'plan' ? t('v3meet.done.planDesc', { topic: m.topic }) : t('v3meet.done.artifactDesc', { name: chairName })}</div>
              {view && (
                <div className="phone:hidden mt-3 flex flex-wrap gap-2">
                  <Button onClick={view.open}>{t(view.isWaiting ? 'v3meet.done.toInbox' : 'meeting.outcome.view')}</Button>
                </div>
              )}
            </div>
          )}
          {isThisJustDone && justDone.kind === 'skip' && <DoneBox icon={<CheckIcon className="size-5" />} title={t('v3meet.done.skipTitle')} desc={t('v3meet.done.skipDesc')} />}
          {outcomeFail && (
            <FailBox title={t('v3meet.outcomeFail.title')}>
              <p className="m-0">{t(outcomeFail.reason === 'noChair' ? 'v3meet.outcomeFail.noChair' : 'v3meet.outcomeFail.error')}</p>
              <p className="text-muted-foreground m-0 mt-0.5">{t('v3meet.outcomeFail.when', { time: fmtWhen(outcomeFail.at, now) })}</p>
              {outcomeFail.detail && (
                <details className="mt-1">
                  <summary className="text-muted-foreground cursor-pointer">{t('v3meet.outcomeFail.raw')}</summary>
                  <pre className="selectable bg-(--surface) mt-1 max-h-32 overflow-auto rounded-(--r-in) p-2 font-mono text-[11px] whitespace-pre-wrap">{outcomeFail.detail}</pre>
                </details>
              )}
              {/* 다시 시도 = 결과 고르기 창을 다시 연다 (토스트는 그 창이 띄운다) */}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={onChooseOutcome}>
                  <RotateCcwIcon /> {t('v3meet.outcomeFail.retry')}
                </Button>
              </div>
            </FailBox>
          )}
          {m.status === 'failed' && <FailBox title={t('v3meet.fail.title')}>{t('v3meet.fail.desc')}</FailBox>}
          {m.status === 'stopped' && <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('v3meet.stoppedNote')}</p>}
          {isOutcomeWorking(m) && <p role="status" className="text-muted-foreground phone:text-base m-0 text-sm">{t('v3meet.workingNote')}</p>}
        </>
      }
      after={
        m.messages.length > 0 ? (
          <Adv tag={t('v3meet.adv.more')} note={t('v3meet.adv.speeches', { n: m.messages.length })}>
            <div className="flex flex-col gap-3">
              {m.messages.map((msg, i) => (
                <Speech key={i} msg={msg} who={staff.find((x) => x.id === msg.staffId)} isContinued={speechContinues(m.messages[i - 1] ?? null, msg)} />
              ))}
            </div>
          </Adv>
        ) : undefined
      }
    >
      <DSec title={t('v3meet.sec.people')}>
        <Attendees meeting={m} />
      </DSec>
      {decisions.length > 0 && (
        <DSec title={t('v3meet.sec.decisions', { n: decisions.length })}>
          <ul className="phone:text-base m-0 flex list-none flex-col gap-1.5 p-0 text-[13px] leading-5">
            {decisions.map((d) => {
              const v = decisionView(d, m)
              return (
                <li key={d.id} className="flex min-w-0 items-start gap-2">
                  <span aria-hidden className={cn('shrink-0', v.choice ? 'text-(--ok)' : 'text-muted-foreground')}>
                    <StatusMark kind={v.choice ? 'done' : 'none'} />
                  </span>
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {v.choice ?? v.question} · <span className="text-muted-foreground">{decisionLabel(v, m)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </DSec>
      )}
      {(m.outcome && m.outcome.state !== 'pending') || items.length > 0 ? (
        <DSec title={t('v3meet.sec.result')}>
          <ul className="phone:text-base m-0 flex list-none flex-col gap-1.5 p-0 text-[13px] leading-5">
            {m.outcome && m.outcome.state !== 'pending' && m.outcome.state !== 'working' && (
              <li className="flex min-w-0 flex-wrap items-center gap-2">
                <StatusBadge tone="ok">{outcomeKind(m)}</StatusBadge>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {m.outcome.state === 'plan'
                    ? view
                      ? t(view.isWaiting ? 'v3meet.result.planWaiting' : 'v3meet.result.planGone', { title: view.task.title })
                      : t('v3meet.result.planNoCard')
                    : m.outcome.state === 'artifact'
                      ? t('v3meet.result.artifact', { name: chairName })
                      : t('v3meet.result.skipped')}
                </span>
              </li>
            )}
            {items.map((it, i) => (
              <li key={i} className="flex min-w-0 items-start gap-2">
                <span aria-hidden className="text-muted-foreground shrink-0">
                  •
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {it.title}
                  {it.assignee && <span className="text-muted-foreground"> — {it.assignee}</span>}
                </span>
              </li>
            ))}
          </ul>
        </DSec>
      ) : null}
      {hasSummary && (
        <DSec title={t('v3meet.sec.summary')}>
          <MinutesClamp text={m.summary} />
          {m.id === tutorialMeetingId && tutorialStep === 'b3' && (
            <Button className="mt-2" onClick={() => void window.office.tutorialAct({ type: 'createTodos' })} data-tour="tut-todos">
              {t('tutorial.meeting.createTodos')}
            </Button>
          )}
        </DSec>
      )}
    </DetailFrame>
  )
}

/** 회의록: 3줄까지 + '더 보기 (전체 n줄)' (펼치면 마크다운 그대로) */
export function MinutesClamp({ text, lines = 3 }: { text: string; lines?: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const total = text.split('\n').filter((l) => l.trim()).length
  const isLong = total > lines || text.length > 200
  return (
    <div className="phone:text-base phone:leading-6 max-w-[720px] rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px] [overflow-wrap:anywhere]">
      <div className={cn(!isOpen && isLong && 'line-clamp-3')}>
        <Markdown doc>{minutesMarkdown(text)}</Markdown>
      </div>
      {isLong && (
        <MoreLink onClick={() => setIsOpen((v) => !v)} className="mt-1 block">
          {isOpen ? t('pending.less') : t('pending.moreLines', { n: Math.max(total, lines + 1) })}
        </MoreLink>
      )}
    </div>
  )
}

/** 넓은 PC 오른쪽 칸: 이번 회의(사람별 발언 수·진행 맡음·말하는 중) · 회의가 끝나면 안내 */
export function MeetingAside({ meeting: m }: { meeting: Meeting | null }) {
  const staff = useOffice((s) => s.staff)
  const chairId = useMeetingChairId(m)
  const isLive = !!m && isMeetingLive(m)
  const progress = m && isLive ? meetingProgress(m) : null
  const pending = m && isLive ? pendingDecision(m) : undefined
  const counts = m ? speechCounts(m) : new Map<string, number>()
  const status = (id: string): string => {
    if (progress?.speakingId === id) return t('v3meet.aside.talking')
    if (pending && pending.askedBy === id) return t('v3meet.aside.waitingMe')
    const said = t('v3meet.aside.said', { n: counts.get(id) ?? 0 })
    return id === chairId ? `${said} · ${t('v3meet.aside.chair')}` : said
  }
  return (
    <>
      {m && (
        <Pane pad>
          <div className="text-muted-foreground phone:text-base mb-1.5 text-xs font-semibold">{t(isLive ? 'v3meet.aside.this' : 'v3meet.sec.people')}</div>
          {m.participantIds.map((id) => {
            const s = staff.find((x) => x.id === id)
            const name = s?.name ?? m.messages.find((x) => x.staffId === id)?.name ?? ''
            return (
              <div key={id} className="flex min-w-0 items-center gap-2.5 py-1.5">
                <Face staff={s ?? { avatar: 0, name, teamId: null }} size={28} />
                <div className="min-w-0 flex-1">
                  <b className="phone:text-base block truncate text-[13px] font-semibold">{name}</b>
                  <span className="text-muted-foreground phone:text-base block text-xs">{status(id)}</span>
                </div>
              </div>
            )
          })}
        </Pane>
      )}
      {(!m || isLive || needsOutcome(m)) && <AfterCard />}
    </>
  )
}

function AfterCard(): ReactNode {
  return (
    <Pane pad>
      <div className="text-muted-foreground phone:text-base mb-1.5 text-xs font-semibold">{t('v3meet.aside.after')}</div>
      <ul className="phone:text-base m-0 flex list-none flex-col gap-1 p-0 text-[13px] leading-5">
        <li>• {t('v3meet.aside.hasTodo')}</li>
        <li>• {t('v3meet.aside.noTodo')}</li>
      </ul>
      <div className="text-muted-foreground phone:text-base mt-2 text-xs">{t('v3meet.aside.afterWhy')}</div>
    </Pane>
  )
}
