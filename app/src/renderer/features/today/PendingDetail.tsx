// 처리 대기 한 건의 목록 줄 글자와 상세 판 — 오늘의 업무·결재함이 같이 쓴다 (시안 report/a/today.js·inbox.js 상세 칸)
// 결재 버튼은 모두 useDecide를 거친다(누르면 바로 처리 중 → 결과 확인 뒤 완료·실패). 처리해도 상세는 바로 사라지지 않고 완료·실패 상자를 보여 준다
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircleIcon, AlertTriangleIcon, BookOpenIcon, CheckIcon, ChevronDownIcon, CircleDotIcon, CircleMinusIcon, CopyIcon, FileIcon, HelpCircleIcon, HourglassIcon, LockIcon, PauseIcon, PlayIcon, RotateCcwIcon, SquareIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { Approval, ApprovalRecord, ArtifactRef, Meeting, MeetingDecision, ProcessRun, Staff, Task, WorkState } from '@shared/types'
import { AlarmClockIcon } from 'lucide-react'
import { resultTitle } from '@shared/scheduleResultUi'
import { ScheduleResultDetail } from './ScheduleResultDetail'
import { approvalImpact, planProgress, taskTimeline, wasReviewed, type ApprovalImpact, type PendingItem } from '@shared/todayQueue'
import { approvalHeadline } from '@shared/approvalEffect'
import { headlineWithSendText } from '@shared/approvalEffectUi'
import type { ApprovalDetail as MailDetail } from '@shared/approvalDetail'
import { approvalLock, approvalLockText, cutNote, detailCounts, detailHeadline, detailPeople, isRecipientUnknown, revisionInput, splitAddress, visibleRecipients, type ApprovalLockKind } from '@shared/approvalDetailUi'
import { SendText } from '../ApprovalSummary'
import { isQuitTask, stripQuitNote } from '@shared/taskQuit'
import { busyWorkOf } from '@shared/planHandoff'
import { alwaysApproveConfirm, alwaysApproveOffer } from '@shared/approvalRules'
import { maskSecrets } from '@shared/redact'
import { friendlyToastText } from '@shared/ipcError'
import { fmtNumber, t, tr, trOr, tx, type TKey } from '@shared/i18n'
import { IS_REMOTE_SCREEN } from '@/shell'
import { QuestionBox, isChatWork, stopCardWork, stopStaffWork } from '../QuestionBox'
import { WaitReasonLine } from '../WaitReasonLine'
import { useTutorialTaskId } from '../Tutorial'
import { useDecide, type DecidePhase } from '../useDecide'
import { runDecide } from './decidePhases'
import { currentSend, planRequestKey, questionRequestKey, runRequestKey, sendResult, type SendFailKind, type SendState } from './pendingOutcome'
import { impactShortItems, useDeviceName } from '../staffPanel/parts'
import { Adv, ClampQuote, ConfirmButton, DetailFrame, DoneBox, DSec, FailBox, FileLine, fmtDur, fmtWhen, hhmm, ImpactLine, ImpactTable, Quote, StatusBadge, Timeline, type TimelineItem, type Tone } from './parts'
import { openWorkCard } from '@/features/work/workUi'
import { useQueuedIds } from '@/features/work/parts'
import { isTurnWaiting } from '@/features/work/boardModel'
import { workStateOf } from '@shared/workWait'
import { openResult } from '@/features/results/useResults'
import { doingOf } from '../chatRoomHooks'
import { ErrorDetail, FriendlyError } from '../ErrorDetail'
import { FaultCard } from '../fault/FaultCard'
import { failedLineKey } from '../fault/faultView'
import { DocFileList } from '../doc/DocFiles'
import { docFilesOf } from '../doc/docView'
import { PlanMarksLegend, PlanStepTags, planStepMarks } from '../work/PlanStepTags'
import { BriefRows, EvidenceRow, PlanSizeTag, TimeBreakdown } from '../work/TaskInsights'

// 회의 결정 상자는 회의 화면 것을 그대로 쓰되, 첫 화면(오늘의 업무)이 회의 화면 묶음을 함께 받지 않게 열 때 불러온다
const DecisionBox = lazy(() => import('../MeetingPage').then((m) => ({ default: m.DecisionBox })))
const EndMeetingButtons = lazy(() => import('../MeetingPage').then((m) => ({ default: m.EndMeetingButtons })))

// 결재 처리 상태 저장소는 decidePhases.ts (목록 줄 배지용) — 결재함·오늘의 업무가 여기서 함께 가져간다
export { useDecidePhases } from './decidePhases'

// ── 공통 글자 ──

export interface ViewCtx {
  staffById: Map<string, Staff>
  tasks: readonly Task[]
  now: number
}

const ICON = 'size-3'
const KIND_BADGE: Record<PendingItem['kind'], { tone: Tone; icon: ReactNode; label: TKey }> = {
  failed: { tone: 'err', icon: <AlertCircleIcon className={ICON} />, label: 'pending.badge.failed' },
  approval: { tone: 'wait', icon: <HourglassIcon className={ICON} />, label: 'pending.badge.approval' },
  question: { tone: 'wait', icon: <HelpCircleIcon className={ICON} />, label: 'pending.badge.question' },
  plan: { tone: 'wait', icon: <HourglassIcon className={ICON} />, label: 'pending.badge.plan' },
  run: { tone: 'wait', icon: <BookOpenIcon className={ICON} />, label: 'pending.badge.run' },
  decision: { tone: 'wait', icon: <HelpCircleIcon className={ICON} />, label: 'pending.badge.decision' },
  review: { tone: 'info', icon: <CircleDotIcon className={ICON} />, label: 'pending.badge.review' },
  'schedule-result': { tone: 'ok', icon: <AlarmClockIcon className={ICON} />, label: 'pending.badge.scheduleResult' },
  external: { tone: 'neutral', icon: null, label: 'pending.badge.external' },
}
const KIND_ACTION: Partial<Record<PendingItem['kind'], TKey>> = {
  failed: 'pending.kind.retry',
  approval: 'pending.kind.approval',
  question: 'pending.kind.question',
  plan: 'pending.kind.plan',
  decision: 'pending.kind.decision',
  review: 'pending.kind.review',
}
/** 상세 이동 경로 마지막 칸 (종류 이름) */
export const KIND_NAME: Record<PendingItem['kind'], TKey> = {
  failed: 'pending.badge.failed',
  approval: 'pending.kind.approval',
  question: 'pending.badge.question',
  plan: 'pending.kind.plan',
  run: 'pending.badge.run',
  decision: 'pending.badge.decision',
  review: 'pending.kind.review',
  'schedule-result': 'pending.badge.scheduleResult',
  external: 'pending.badge.external',
}

export function KindBadge({ kind, text }: { kind: PendingItem['kind']; text?: string }) {
  const b = KIND_BADGE[kind]
  return (
    <StatusBadge tone={b.tone} icon={b.icon}>
      {text ?? t(b.label)}
    </StatusBadge>
  )
}

/** 질문 첫 줄 */
const questionTitle = (a: Approval) => a.questions?.[0]?.question || t('pending.badge.question')

/** 매뉴얼 단계 확인 제목: '신규 기능 출시 · 2/4단계 ‘디자인’ 끝' */
const runTitle = (r: ProcessRun) => t('pending.run.title', { name: r.manualTitle || r.manualName, i: r.stepIndex + 1, n: r.steps.length, step: r.steps[r.stepIndex]?.title ?? '' })

/** 매뉴얼 다음 단계 안내 한 줄 */
function runNext(r: ProcessRun, staffById: Map<string, Staff>): string {
  const next = r.steps[r.stepIndex + 1]
  if (!next) return t('pending.run.last')
  return t('pending.run.next', { i: r.stepIndex + 2, step: next.title })
    + (r.currentStaffId && staffById.get(r.currentStaffId) ? '' : '')
}

/** 목록 줄·상세 머리에 쓰는 글자 */
export function itemView(it: PendingItem, ctx: ViewCtx): { title: string; kind?: string; staff: Staff | null; meta: string; who: string } {
  const staff = it.staffId ? (ctx.staffById.get(it.staffId) ?? null) : null
  const who = staff?.name ?? ''
  const waited = t('pending.meta.waited', { dur: fmtDur(ctx.now - it.since) })
  const withWho = (s: string) => (who ? `${who} · ${s}` : s)
  const kind = KIND_ACTION[it.kind] ? t(KIND_ACTION[it.kind]!) : undefined
  switch (it.kind) {
    case 'failed':
      return { title: it.task.title, kind, staff, who, meta: withWho(t('pending.meta.failedAgo', { dur: fmtDur(ctx.now - it.since) })) }
    case 'approval':
      // 메일 같은 보내기 서비스는 컴퓨터용 글(JSON) 대신 사람 말 제목 ('휴무 안내 · 3명에게 메일 발송') — 값은 이미 가려져 온다
      return { title: it.approval.detail ? detailHeadline(it.approval.detail) : maskSecrets(approvalHeadline(it.approval)), kind, staff, who, meta: withWho(waited) }
    case 'question':
      return { title: questionTitle(it.approval), kind, staff, who, meta: withWho(waited) }
    case 'plan':
      return { title: it.task.title, kind, staff, who, meta: withWho(`${t('pending.meta.steps', { n: it.task.plan?.subtasks.length ?? 0 })} · ${waited}`) }
    case 'run':
      return { title: runTitle(it.run), staff, who, meta: `${runNext(it.run, ctx.staffById)} · ${t('pending.meta.noMoney')}` }
    case 'decision':
      return { title: it.decision.question, kind, staff, who, meta: `${t('pending.meta.meeting', { topic: it.meeting.topic })} · ${waited}` }
    case 'review':
      return { title: it.task.title, kind, staff, who, meta: withWho(t('pending.meta.reported', { when: fmtWhen(it.since, ctx.now) })) }
    case 'schedule-result':
      // '휴무 안내 메일 정리 · 07:00 끝남' · 결과 보기 — 시각·상태는 제목에 (좁은 폭에선 줄이 꺾여 둘째 줄로)
      return { title: resultTitle(it.result), kind: t('scheduleResult.kind.see'), staff, who, meta: withWho(fmtWhen(it.since, ctx.now)) }
    case 'external':
      return { title: it.staff.activity || it.staff.name, kind: t('pending.kind.question'), staff, who, meta: withWho(waited) }
  }
}

/** 업무 단계 이름 (처리 이력 줄) */
const STATE_TEXT: Record<WorkState, TKey> = {
  queued: 'pending.hist.queued',
  working: 'pending.hist.working',
  awaitingUser: 'pending.hist.awaitingUser',
  review: 'pending.hist.review',
  done: 'pending.hist.done',
}

/** 업무 카드 처리 이력 → 줄. 마지막 줄은 지금 단계(진행 중이면 파랑, 끝났으면 초록, 그만뒀으면 회색 '그만둠') */
export function taskHistoryItems(task: Task, extra: TimelineItem[] = []): TimelineItem[] {
  const list = taskTimeline(task)
  const isQuit = isQuitTask(task)
  const items: TimelineItem[] = list.map((h, i) => {
    const isLast = i === list.length - 1
    if (isLast && isQuit && h.state === 'done') return { at: h.at, text: t('common.quit'), tone: 'quit' as const }
    return {
      at: h.at,
      // 검토를 거치지 않은 완료(대화 지시 카드 등)는 '대표 검토 완료'가 아니라 그냥 '완료'
      text: t(h.state === 'done' && list[i - 1]?.state !== 'review' ? 'pending.hist.finished' : STATE_TEXT[h.state]),
      tone: isLast ? (h.state === 'done' ? 'now' : h.state === 'working' ? 'cur' : undefined) : undefined,
    }
  })
  return [...items, ...extra].sort((a, b) => a.at - b.at)
}

/** '관련 대화': 대화방에서 시작한 일이면 그 방, 아니면 직원 1:1 패널 */
export function openRelatedChat(task: Pick<Task, 'fromChat' | 'room'> | null | undefined, staffId: string | null | undefined) {
  const s = useOffice.getState()
  if (task?.fromChat) return s.openChatRoom(task.fromChat.room)
  if (task?.room !== undefined) return s.openChatRoom(task.room || null)
  if (staffId) s.select(staffId)
}

/** 처리 대기 카드 머리 '대화 보기'·얼굴: 그 직원 대화를 지금 화면 위에 연다(단체방으로 옮기지 않음). 그 일의 시안·첨부가 붙은 말 근처로. 직원이 없는 카드는 없음 */
function openChatOf(it: PendingItem, ctx: ViewCtx): (() => void) | undefined {
  const staffId = it.staffId
  if (!staffId || !ctx.staffById.has(staffId)) return undefined
  const taskId = it.kind === 'approval' || it.kind === 'question' ? it.approval.taskId : it.kind === 'run' ? it.run.taskId : undefined
  const task = 'task' in it ? it.task : taskId ? ctx.tasks.find((x) => x.id === taskId) : undefined
  const files = [...(task?.artifacts ?? []), ...(task?.attachments ?? []), ...(it.kind === 'run' ? (it.run.attachments ?? []) : [])]
  return () => useOffice.getState().openStaffChat(staffId, files.map((f) => f.id))
}

/** 영향 → 쉬운 말 (표 · 한 줄) */
function impactTexts(imp: ApprovalImpact) {
  const files = t(`pending.impact.files.${imp.files}` as TKey)
  const outside = t(`pending.impact.outside.${imp.outside}` as TKey)
  // 돈은 '안 든다'가 확실할 때만 표 줄 이름에 넣는다 — 모르면 외부 전송만 말한다
  const isNoMoney = imp.money === 'none'
  return {
    files,
    outsideLabel: t(isNoMoney ? 'pending.ap.moneyOutside' : 'pending.ap.outside'),
    outside: isNoMoney ? `${t('pending.impact.money.none')} · ${outside}` : outside,
    short: impactShortItems(imp),
  }
}

/** 고칠 점 적기 칸 + 보내기 (다시 요청) */
function FeedbackForm({ placeholder, sendLabel, onSend, onCancel, isRequired = false }: { placeholder: string; sendLabel: string; onSend: (text: string) => Promise<void> | void; onCancel: () => void; isRequired?: boolean }) {
  const [text, setText] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-h-20" />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={isBusy || (isRequired && !text.trim())}
          onClick={async () => {
            setIsBusy(true)
            try {
              await onSend(text.trim())
            } finally {
              setIsBusy(false)
            }
          }}
        >
          <RotateCcwIcon /> {sendLabel}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

/** 확인 요청 하나(질문·기획 확인·매뉴얼 단계 확인)의 보내기 — useDecide와 같은 흐름:
 * 누르면 바로 '처리 중'(버튼 잠금), 응답이 true일 때만 완료, false·오류면 실패(입력은 그대로 두고 다시 시도).
 * 상태는 요청 키(reqKey)와 함께 저장해, 같은 상세에 다음 단계·고친 기획안이 오면 처음 상태로 본다 (pendingOutcome.ts) */
function useRequestSend<A extends string>(reqKey: string) {
  const [saved, setSaved] = useState<SendState<A> | null>(null)
  const lock = useRef<string | null>(null)
  const last = useRef<{ key: string; act: A; call: () => Promise<unknown> | unknown } | null>(null)
  const cur = currentSend(saved, reqKey)
  const send = async (act: A, call: () => Promise<unknown> | unknown): Promise<boolean> => {
    if (lock.current === reqKey) return false
    lock.current = reqKey
    last.current = { key: reqKey, act, call }
    setSaved({ key: reqKey, phase: 'busy', act, failKind: null })
    const r = await sendResult(call)
    if (r.phase === 'failed' && lock.current === reqKey) lock.current = null
    setSaved({ key: reqKey, phase: r.phase, act, failKind: r.failKind })
    return r.phase === 'done'
  }
  const retry = () => {
    const l = last.current
    if (l && l.key === reqKey) void send(l.act, l.call)
  }
  return { phase: cur?.phase ?? 'idle', act: cur?.act ?? null, failKind: cur?.failKind ?? null, isBusy: cur?.phase === 'busy', send, retry }
}

/** 보내기 실패 상자: 까닭 + (입력이 남아 있으면 안내) + 다시 시도 */
function SendFailBox({ title, failKind, name, device, isInputKept, onRetry }: { title: string; failKind: SendFailKind | null; name: string; device: string; isInputKept?: boolean; onRetry: () => void }) {
  return (
    <FailBox title={title}>
      {t(failKind === 'error' ? 'pending.fail.errorDesc' : 'pending.fail.staleDesc', { name, device })}
      {isInputKept && <span className="mt-1 block">{t('pending.fail.keptInput')}</span>}
      <Button size="sm" variant="outline" className="mt-2" onClick={onRetry}>
        <RotateCcwIcon /> {t('pending.retry')}
      </Button>
    </FailBox>
  )
}

// ── 메일 같은 보내기 서비스 결재: 받는 사람·제목·본문·첨부 (shared/approvalDetailUi) ──

/** 항목 한 줄: 넓으면(칸 440 이상) 항목명 열 104 + 값, 좁으면 항목명 위·값 아래 */
function SendField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1 border-t border-(--line) px-3.5 py-3 first:border-t-0 @min-[440px]/send:grid-cols-[104px_minmax(0,1fr)] @min-[440px]/send:gap-4">
      <dt className="text-muted-foreground text-sm leading-6 font-semibold">{label}</dt>
      <dd className="phone:text-base m-0 min-w-0 text-base leading-6 [overflow-wrap:anywhere] break-words">{children}</dd>
    </div>
  )
}

/** 빈 칸 표시: 회색 알약 + (있으면) 회색 설명 한 줄 */
function SendEmpty({ label, desc }: { label: string; desc?: string }) {
  return (
    <>
      <span className="text-muted-foreground inline-flex rounded-full bg-(--fill) px-2.5 text-sm leading-7">{label}</span>
      {desc && <span className="text-muted-foreground mt-1 block text-sm leading-5">{desc}</span>}
    </>
  )
}

/** 목록이 상한에서 잘렸을 때 알림 한 줄: '200명까지만 보여 드려요 (전체 201명)' */
function CutNote({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p role="note" className="m-0 mt-2 flex items-start gap-1.5 text-sm leading-5 font-semibold text-(--wait)">
      <AlertTriangleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{text}</span>
    </p>
  )
}

/** 주소 목록: 이름 <주소> 한 줄씩, 3명 넘으면 3명 뒤 [외 N명 펼치기] ↔ [접기].
 * 펼치기 인원은 목록에 담긴 사람만 센다(상한 밖은 펼쳐도 안 보이므로) — 잘렸으면 전체 수와 함께 따로 알린다 */
function AddressList({ list, label, total }: { list: readonly string[]; label: string; total: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  const view = visibleRecipients(list, isOpen)
  return (
    <>
      <ul id={id} aria-label={t('approvalDetail.listLabel', { label, n: total })} className="m-0 list-none p-0">
        {view.shown.map((s, i) => {
          const { name, addr } = splitAddress(s)
          return (
            <li key={i} className="min-w-0 [overflow-wrap:anywhere]">
              {name ? (
                <>
                  <b className="font-semibold">{name}</b> <span className="text-muted-foreground">&lt;{addr}&gt;</span>
                </>
              ) : (
                addr
              )}
            </li>
          )
        })}
      </ul>
      {view.isFoldable && (
        <Button variant="ghost" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((x) => !x)} className="mt-1 -ml-2.5 gap-1">
          {isOpen ? t('approvalDetail.less') : t('approvalDetail.more', { n: view.hidden })}
          <ChevronDownIcon aria-hidden className={cn('size-4 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
        </Button>
      )}
      <CutNote text={cutNote(list.length, total, 'people')} />
    </>
  )
}

/** '보낼 메일 — 허락하기 전에 확인해 주세요' 칸. 받는 사람을 확인하지 못하면 첫 칸에 주의 + 원문 상자(rawBox)를 펼쳐 둔다.
 * 아무것도 읽지 못했으면(status unknown) 제목·본문·첨부 칸은 '없음'으로 지어내지 않고 그리지 않는다 */
function SendDetailSec({ d, rawBox }: { d: MailDetail; rawBox?: ReactNode }) {
  const isUnknown = isRecipientUnknown(d)
  const isRead = d.status !== 'unknown'
  const n = detailCounts(d)
  return (
    <DSec title={t(d.kind === 'mail' ? 'approvalDetail.section.mail' : 'approvalDetail.section.other')}>
      <dl className="@container/send m-0 overflow-hidden rounded-(--r-in) bg-(--surface-2)">
        <SendField label={isUnknown ? t('approvalDetail.label.toUnknown') : t('approvalDetail.label.to', { n: n.to })}>
          {isUnknown ? (
            <div className="flex flex-col gap-2.5">
              <p role="note" className="m-0 flex items-start gap-2 rounded-(--r-in) bg-(--wait-bg) px-3 py-2 font-semibold text-(--wait)">
                <AlertTriangleIcon aria-hidden className="mt-1 size-4 shrink-0" />
                <span className="min-w-0">{t('approvalDetail.unknown')}</span>
              </p>
              {rawBox}
            </div>
          ) : (
            <AddressList list={d.recipients} label={t('approvalDetail.label.toUnknown')} total={n.to} />
          )}
        </SendField>
        {n.cc > 0 && (
          <SendField label={t('approvalDetail.label.cc', { n: n.cc })}>
            <AddressList list={d.cc} label={t('approvalDetail.label.cc', { n: n.cc })} total={n.cc} />
          </SendField>
        )}
        {n.bcc > 0 && (
          <SendField label={t('approvalDetail.label.bcc', { n: n.bcc })}>
            <AddressList list={d.bcc} label={t('approvalDetail.label.bcc', { n: n.bcc })} total={n.bcc} />
          </SendField>
        )}
        {isRead && (
          <>
            <SendField label={t('approvalDetail.label.subject')}>{d.subject ? <span className="selectable font-semibold">{d.subject}</span> : <SendEmpty label={t('approvalDetail.empty.subject')} desc={t('approvalDetail.empty.subjectDesc')} />}</SendField>
            <SendField label={t('approvalDetail.label.body')}>
              {d.body ? (
                <>
                  <div className="selectable whitespace-pre-wrap">{d.body}</div>
                  {d.isBodyCut && <CutNote text={t('approvalDetail.bodyCut')} />}
                </>
              ) : (
                <SendEmpty label={t('approvalDetail.empty.body')} desc={t(d.kind === 'mail' ? 'approvalDetail.empty.bodyDescMail' : 'approvalDetail.empty.bodyDescOther')} />
              )}
            </SendField>
            <SendField label={n.attach ? t('approvalDetail.label.attach', { n: n.attach }) : t('approvalDetail.label.attachNone')}>
              {n.attach ? (
                <>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {d.attachments.map((f, i) => (
                    <li key={i} className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-(--fill) px-3 py-1 text-[15px] leading-[22px]">
                      <FileIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{f}</span>
                    </li>
                  ))}
                </ul>
                <CutNote text={cutNote(d.attachments.length, n.attach, 'files')} />
                </>
              ) : (
                <SendEmpty label={t('approvalDetail.empty.attach')} />
              )}
            </SendField>
          </>
        )}
      </dl>
    </DSec>
  )
}

/** [보내기 허락]이 잠긴 까닭 — 버튼 줄 바로 위 (폰은 아래 고정 줄 바로 위 본문 끝) */
function LockNote({ kind }: { kind: ApprovalLockKind }) {
  return (
    <p role="note" className="phone:text-base phone:leading-6 m-0 flex items-start gap-2 rounded-(--r-in) bg-(--wait-bg) px-3 py-2 text-sm leading-5 font-semibold text-(--wait)">
      <LockIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{approvalLockText(kind)}</span>
    </p>
  )
}

/** [고쳐 달라] 사유 칸: 여러 줄(엔터는 줄바꿈 — 엔터만으로 보내지 않는다), 최대 500자·글자 수, 빈칸이면 보내기 잠금.
 * 전하지 못하면 적은 글은 그대로 두고 칸 바로 아래 '보내지 못했어요' [다시 시도], 이미 끝난 결재면 그 안내 */
function ReviseForm({ value, onChange, isBusy, failKind, onSend, onCancel }: { value: string; onChange: (v: string) => void; isBusy: boolean; failKind: 'stale' | 'error' | null; onSend: () => void; onCancel: () => void }) {
  const id = useId()
  const st = revisionInput(value)
  const isStale = failKind === 'stale'
  const boxRef = useRef<HTMLDivElement>(null)
  // 폰: 자판이 올라와 화면 아래가 줄면 칸과 [보내기]까지 보이게 다시 내린다 (본문 끝에 있는 칸이라 자판 뒤에 숨기 쉽다)
  useEffect(() => {
    const el = boxRef.current
    if (!el?.closest('[data-layout=phone]')) return
    const show = () => el.scrollIntoView({ block: 'end', behavior: 'smooth' })
    // 자판은 화면 크기를 바꾸지 않고 --ime로 비킨다 → 올라오는 시간을 두고 두 번
    const timers = [window.setTimeout(show, 350), window.setTimeout(show, 800)]
    window.addEventListener('resize', show)
    return () => {
      timers.forEach((x) => window.clearTimeout(x))
      window.removeEventListener('resize', show)
    }
  }, [])
  return (
    <div ref={boxRef} className="flex scroll-mb-4 flex-col gap-2">
      <label htmlFor={id} className="phone:text-base phone:leading-6 text-sm leading-5 font-semibold">
        {t('approvalDetail.form.label')}
      </label>
      <Textarea
        id={id}
        autoFocus
        value={value}
        maxLength={st.max}
        disabled={isBusy || isStale}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('approvalDetail.form.placeholder')}
        aria-describedby={`${id}-n`}
        className="min-h-24 text-base leading-6"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {failKind === 'error' ? (
          <span role="alert" className="inline-flex flex-wrap items-center gap-2 text-sm font-semibold text-(--err)">
            {t('approvalDetail.form.failed')}
            <Button size="sm" variant="outline" disabled={isBusy || !st.canSend} onClick={onSend}>
              <RotateCcwIcon /> {t('pending.retry')}
            </Button>
          </span>
        ) : isStale ? (
          <span role="status" className="text-muted-foreground text-sm font-semibold">
            {t('approvalDetail.form.stale')}
          </span>
        ) : (
          <span />
        )}
        <span id={`${id}-n`} className="text-muted-foreground text-sm tabular-nums">
          {t('approvalDetail.form.count', { n: fmtNumber(st.length), max: fmtNumber(st.max) })}
        </span>
      </div>
      <div className="phone:[&>*]:min-h-12 phone:[&>*]:flex-1 flex flex-wrap gap-2">
        <Button disabled={isBusy || isStale || !st.canSend} aria-busy={isBusy || undefined} onClick={onSend}>
          {isBusy ? <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : <RotateCcwIcon />}
          {isBusy ? t('approval.processing') : t('approvalDetail.form.send')}
        </Button>
        <Button variant="outline" disabled={isBusy} onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  )
}

// ── 상세 ──

export interface DetailProps {
  item: PendingItem
  ctx: ViewCtx
  /** 이동 경로 앞쪽 (예: ['오늘의 업무'] / ['결재함', '처리 대기']) */
  crumb: string[]
  isPhoneOpen: boolean
  onBack: () => void
  backLabel: string
  /** 검토 완료한 업무 → 완료·보관 상세로 */
  onReviewed?: (task: Task) => void
  /** 토스트 '결과 보기' (결재 처리 뒤) */
  onShowRecord?: () => void
  /** 첫 결재 안내(FirstHint)가 가리킬 승인 버튼 */
  isFirst?: boolean
}

export function PendingDetail(p: DetailProps) {
  const it = p.item
  switch (it.kind) {
    case 'approval':
      return <ApprovalDetail {...p} a={it.approval} />
    case 'question':
      return <QuestionDetail {...p} a={it.approval} />
    case 'plan':
      return <PlanDetail {...p} task={it.task} />
    case 'run':
      return <RunDetail {...p} run={it.run} />
    case 'decision':
      return <DecisionDetail {...p} meeting={it.meeting} decision={it.decision} />
    case 'review':
      return <ReviewDetail {...p} task={it.task} />
    case 'failed':
      return <FailedDetail {...p} task={it.task} />
    case 'schedule-result':
      return <ScheduleResultDetail {...p} result={it.result} />
    case 'external':
      return <ExternalDetail {...p} staff={it.staff} />
  }
}

const frame = (p: DetailProps, kindName: string) => ({
  crumb: [...p.crumb, kindName],
  isPhoneOpen: p.isPhoneOpen,
  onBack: p.onBack,
  backLabel: p.backLabel,
  phoneTitle: kindName,
  onOpenChat: openChatOf(p.item, p.ctx),
})

/** 허락 요청: 무엇을 허락하나요 → 실행하면 바뀌는 것 → 영향 한 줄 + 승인·반려·멈추기 → 자세히(명령 원문) → 고급(앞으로 자동 승인) */
function ApprovalDetail(p: DetailProps & { a: Approval }) {
  const { a, ctx } = p
  const { phase, decide, retry, last } = useDecide(a.id)
  const v = itemView(p.item, ctx)
  const device = useDeviceName()
  const imp = useMemo(() => impactTexts(approvalImpact(a)), [a])
  const task = a.taskId ? ctx.tasks.find((x) => x.id === a.taskId) : undefined
  const headline = v.title
  // 보낼 글 전문이 있으면 원문(80자에서 잘리고 비밀번호 칸을 가리지 않은 입력) 대신 그것을 쓴다
  const raw = a.sendText ?? maskSecrets(trOr(a.summaryI18n, a.summary))
  const offer = alwaysApproveOffer(a, IS_REMOTE_SCREEN)
  const kindName = t('pending.kind.approval')
  // 메일 같은 보내기 서비스면 받는 사람·제목·본문·첨부를 풀어 보이고 [보내기 허락]·[고쳐 달라] (없으면 아래는 예전 그대로)
  const d = a.detail
  // 허락 잠금은 뒤쪽과 같은 판정(approvalBlockReason) 한 군데. 화면이 몰랐는데 뒤쪽이 막았으면(예전 결재 등) 그 까닭으로도 잠근다
  const lock = approvalLock(d)
  const lockKind: ApprovalLockKind | null = lock?.kind ?? (last?.blockReason ? (last.blockReason === 'recipient_unknown' ? 'recipientUnknown' : 'listCut') : null)
  const isLocked = lockKind !== null
  const isNoRecipient = d ? isRecipientUnknown(d) : false
  const [isRevising, setIsRevising] = useState(false)
  const [reason, setReason] = useState('')
  const isReviseLast = last?.via === 'revise'
  // 고쳐 달라: 사유와 함께 되돌린다(requestRevision). 승인·반려와 같은 처리 상태 저장소를 거쳐 처리 중 잠금·완료 상자·목록 배지가 똑같이 돈다
  const sendRevise = () => {
    const text = reason.trim()
    if (!revisionInput(reason).canSend) return
    void runDecide(a.id, false, 'revise', () => window.office.requestRevision(a.id, text))
  }

  // 끝나면 알림 (처리 상태는 useDecide가 저장소에 두어 목록 줄 배지에도 보인다).
  // 처음 값은 지금 상태 — 상세가 다시 그려져도(이미 실패·완료한 결재) 알림을 또 띄우지 않게
  const announced = useRef<DecidePhase>(phase)
  useEffect(() => {
    if (phase === announced.current) return
    announced.current = phase
    if (phase === 'done' && last && last.via === 'revise')
      showToast({ title: t('approvalDetail.done.title'), desc: t('pending.toast.movedDone', { title: headline }), actions: p.onShowRecord ? [{ label: t('pending.toast.seeResult'), onClick: p.onShowRecord }] : undefined })
    // 고쳐 달라 실패: 전하지 못함은 입력칸 바로 아래에 [다시 시도]로 보이고, 이미 끝난 결재만 알림
    else if (phase === 'failed' && last && last.via === 'revise') {
      if (last.failKind === 'stale') showToast({ kind: 'err', title: t('approvalDetail.form.stale') })
    } else if (phase === 'done' && last)
      showToast({
        title: t(last.allow ? 'pending.toast.approved' : 'pending.toast.rejected'),
        desc: last.via === 'rule' ? t('pending.ap.ruleMade', { name: v.who }) : t('pending.toast.movedDone', { title: headline }),
        actions: p.onShowRecord ? [{ label: t('pending.toast.seeResult'), onClick: p.onShowRecord }] : undefined,
      })
    else if (phase === 'failed' && last)
      showToast({
        kind: 'err',
        title: t(last.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle'),
        desc: t(last.failKind === 'stale' ? 'pending.fail.staleShort' : 'pending.fail.errorShort'),
        actions: last.failKind === 'error' ? [{ label: t('pending.retry'), onClick: () => void retry() }] : undefined,
      })
  }, [phase, last, a.id, headline, retry, v.who, p.onShowRecord])

  const stopBtn = v.staff?.kind === 'hired' && (
    <ConfirmButton
      label={t('question.interrupt')}
      icon={<PauseIcon />}
      title={t('pending.stop.title', { name: v.who })}
      desc={t('question.interruptConfirm')}
      confirmLabel={t('question.interrupt')}
      onConfirm={() => stopStaffWork(a.staffId)}
    />
  )
  const rawBoxOf = (isOpen?: boolean) => (
    <Adv tag={t('pending.adv.more')} note={t('pending.ap.command')} isOpen={isOpen}>
      <div className="text-muted-foreground phone:text-base text-xs">{t('pending.ap.commandDesc', { name: v.who || t('pending.someone') })}</div>
      <pre className="selectable text-muted-foreground max-h-40 overflow-auto rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 font-mono text-xs break-all whitespace-pre-wrap">{raw}</pre>
      <div>
        <Button variant="ghost" onClick={() => void navigator.clipboard?.writeText(raw).then(() => showToast(t('pending.ap.copied')))}>
          <CopyIcon /> {t('pending.ap.copy')}
        </Button>
      </div>
    </Adv>
  )
  const what = d ? (
    <>
      {(a.requestedBy || a.waitReason) && (
        <div className="min-w-0">
          {a.requestedBy && <div className="text-muted-foreground text-sm">{t('approval.requestedBy', { name: a.requestedBy })}</div>}
          <WaitReasonLine reason={a.waitReason} className="mt-1" />
        </div>
      )}
      {/* 받는 사람을 확인하지 못하면 원문 상자를 바로 아래에 펼쳐 둔다 (값을 지어내 채우지 않는다) */}
      <SendDetailSec d={d} rawBox={isNoRecipient ? rawBoxOf(true) : undefined} />
    </>
  ) : (
    <>
      <DSec title={t('pending.ap.what')}>
        <Quote>
          {t('pending.ap.whatLine', { name: v.who || t('pending.someone'), device })} <b>{a.sendText && a.effectI18n ? tr(headlineWithSendText(a.effectI18n)) : headline}</b>
          {a.requestedBy && <span className="text-muted-foreground block text-xs">{t('approval.requestedBy', { name: a.requestedBy })}</span>}
          <WaitReasonLine reason={a.waitReason} className="mt-1" />
        </Quote>
      </DSec>
      {a.sendText && (
        <DSec title={t('approval.sendText.title', { n: fmtNumber(a.sendText.length) })}>
          <SendText text={a.sendText} isTitled={false} className="max-w-[720px] rounded-(--r-in) bg-(--surface-2) p-3" />
        </DSec>
      )}
    </>
  )
  const table = (
    <DSec title={t('pending.ap.changes')}>
      <ImpactTable
        rows={[
          [t('pending.ap.device'), device],
          [t('pending.ap.files'), imp.files],
          d && !isNoRecipient ? [t('pending.ap.outside'), t(d.kind === 'mail' ? 'approvalDetail.outsideMail' : 'approvalDetail.outsideOther', { n: detailPeople(d) })] : [imp.outsideLabel, imp.outside],
          ...(task ? ([[t('pending.ap.task'), task.title]] as [string, string][]) : []),
        ]}
      />
    </DSec>
  )
  // 받는 사람을 확인하지 못한 메일 결재는 원문을 보낼 내용 칸 안에 펼쳐 두었으니 아래에 또 두지 않는다
  const rawBox = d && isNoRecipient ? null : rawBoxOf()
  // [앞으로 묻지 않기]는 승인·반려 줄에 둔다 (예전엔 '고급' 접힘 안). 누르면 확인 창이 먼저 떠 실수로 규칙이 만들어지지 않는다
  const ruleBtn = offer && (
    <ConfirmButton
      label={t(offer.kind === 'browser' ? 'browserAuto.button' : 'pending.ap.autoRuleBtn')}
      title={t('pending.ap.autoRule')}
      desc={alwaysApproveConfirm(offer, v.who)}
      confirmLabel={t('pending.ap.autoRuleBtn')}
      variant="outline"
      className="phone:hidden"
      disabled={phase === 'busy' || phase === 'done' || isLocked}
      // 승인·반려와 같은 흐름(useDecide)을 거친다 — 처리되면 상세가 완료 상자로 바뀌어 승인 버튼이 남지 않고, 실패하면 실패 상자가 남는다
      onConfirm={() => void decide(true, 'rule')}
    />
  )
  // 폰은 아래 고정 줄이 승인·반려 두 개로 꽉 차서, 같은 버튼을 설명과 함께 본문에 펼쳐 둔다
  const ruleRow = offer && (
    <div className="hidden flex-wrap items-center gap-2 phone:flex">
      <span className="phone:text-base min-w-0 flex-1 text-xs">{offer.kind === 'browser' ? t('equipment.browserAuto.hint') : t('pending.ap.autoRuleDesc', { name: v.who, rule: offer.rule })}</span>
      <ConfirmButton
        label={t(offer.kind === 'browser' ? 'browserAuto.button' : 'pending.ap.autoRuleBtn')}
        title={t('pending.ap.autoRule')}
        desc={alwaysApproveConfirm(offer, v.who)}
        confirmLabel={t('pending.ap.autoRuleBtn')}
        variant="outline"
        disabled={phase === 'busy' || phase === 'done' || isLocked}
        onConfirm={() => void decide(true, 'rule')}
      />
    </div>
  )

  if (phase === 'done' && last) {
    const at = last.settledAt ?? Date.now()
    return (
      <DetailFrame
        {...frame(p, kindName)}
        crumb={[p.crumb[0], t('pending.tab.done'), kindName]}
        title={headline}
        badge={<StatusBadge tone={last.allow ? 'ok' : 'neutral'} icon={last.allow ? <CheckIcon className={ICON} /> : <Undo2Icon className={ICON} />}>{t(last.allow ? 'pending.badge.approvedMine' : isReviseLast ? 'approvalDetail.done.badge' : 'pending.badge.rejectedMine')}</StatusBadge>}
        staff={v.staff}
        name={v.who}
        meta={t('pending.meta.decidedByMe', { time: hhmm(at) })}
        actions={
          <>
            <Button onClick={() => (task ? openWorkCard(task.id) : openRelatedChat(null, a.staffId))}>{t(task ? 'pending.relatedTask' : 'pending.relatedChat')}</Button>
            {task && <Button variant="outline" onClick={() => openRelatedChat(task, a.staffId)}>{t('pending.relatedChat')}</Button>}
          </>
        }
        top={
          isReviseLast ? (
            <DoneBox icon={<CheckIcon className="size-4" />} title={t('approvalDetail.done.title')} desc={t('approvalDetail.done.desc', { name: v.who || t('pending.someone') })} />
          ) : (
            <DoneBox icon={<CheckIcon className="size-4" />} title={t(last.allow ? 'pending.done.approved' : 'pending.done.rejected')} desc={t(last.allow ? 'pending.done.approvedDesc' : 'pending.done.rejectedDesc', { name: v.who || t('pending.someone') })} />
          )
        }
      >
        {what}
        <DSec title={t('pending.history')}>
          <Timeline
            items={[
              { at: a.createdAt, text: t('pending.hist.requested') },
              { at, text: t(last.allow ? 'pending.hist.approved' : isReviseLast ? 'approvalDetail.hist.revised' : 'pending.hist.rejected'), tone: 'now' },
              ...(last.allow && task?.status === 'doing' ? [{ at, text: t('pending.hist.continue'), tone: 'cur' as const }] : []),
            ]}
          />
        </DSec>
      </DetailFrame>
    )
  }

  // 고쳐 달라를 보내는 중이면 처리 중 화면으로 바꾸지 않고 입력칸을 그대로 둔다 (버튼만 잠금) — 전하지 못하면 적은 글이 남게
  if (phase === 'busy' && last && !isReviseLast) {
    const busyBtns = (
      <>
        <Button disabled className="min-w-28" aria-busy>
          <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
          {t('approval.processing')}
        </Button>
        <Button variant="outline" disabled>
          {t('inbox.reject')}
        </Button>
      </>
    )
    return (
      <DetailFrame
        {...frame(p, kindName)}
        title={headline}
        badge={<StatusBadge tone="info" icon={<PlayIcon className={ICON} />}>{t('pending.badge.busy')}</StatusBadge>}
        staff={v.staff}
        name={v.who}
        meta={t(last.allow ? 'pending.meta.sendingApprove' : 'pending.meta.sendingReject', { device })}
        actions={busyBtns}
        phoneActions={
          // 폰 아래 고정 줄은 반려(왼쪽) → 처리 중(오른쪽), 평소 승인 자리 그대로
          <>
            <Button variant="outline" size="lg" disabled>
              {t('inbox.reject')}
            </Button>
            <Button size="lg" disabled className="min-w-28" aria-busy>
              <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
              {t('approval.processing')}
            </Button>
          </>
        }
        decide={<ImpactLine items={imp.short} />}
        top={
          <DSec title={t('pending.ap.progress')}>
            <Timeline
              items={[
                { at: last.pressedAt, text: t(last.allow ? 'pending.hist.pressApprove' : 'pending.hist.pressReject') },
                { at: last.pressedAt, text: t('pending.hist.delivering', { name: v.who || t('pending.someone') }), tone: 'cur' },
              ]}
            />
          </DSec>
        }
        after={rawBox}
      >
        {what}
        {table}
      </DetailFrame>
    )
  }

  if (d) {
    const isBusy = phase === 'busy'
    // 승인·반려가 실패하면 예전처럼 실패 상자 + 다시 시도. 고쳐 달라 실패는 입력칸 아래에 보인다
    const failedDecide = phase === 'failed' && last && !isReviseLast ? last : null
    const reviseFail = phase === 'failed' && isReviseLast ? (last?.failKind ?? 'error') : null
    const isStale = reviseFail === 'stale'
    const footer = isRevising ? (
      <ReviseForm
        value={reason}
        onChange={setReason}
        isBusy={isBusy}
        failKind={reviseFail}
        onSend={sendRevise}
        onCancel={() => setIsRevising(false)}
      />
    ) : failedDecide ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => void retry()}>
          <RotateCcwIcon /> {t('pending.retry')}
        </Button>
        {failedDecide.allow && (
          <Button variant="outline" onClick={() => setIsRevising(true)}>
            {t('approvalDetail.revise')}
          </Button>
        )}
        <Button variant="ghost" onClick={() => openRelatedChat(task, a.staffId)}>
          {t('pending.relatedChat')}
        </Button>
      </div>
    ) : (
      <>
        {lockKind && <LockNote kind={lockKind} />}
        <div className="flex flex-wrap items-center gap-2">
          {/* 탭으로 처음 닿는 버튼은 [고쳐 달라] — 허락이 기본 초점이 되지 않게. 폰은 이 둘을 아래 고정 줄로(phoneBar) */}
          <Button variant="outline" disabled={isBusy || isStale} onClick={() => setIsRevising(true)} className="phone:hidden">
            {t('approvalDetail.revise')}
          </Button>
          <Button variant={isLocked ? 'outline' : 'default'} disabled={isBusy || isLocked || isStale} onClick={() => void decide(true)} data-tour={p.isFirst ? 'first-approve' : undefined} className="phone:hidden">
            {isLocked ? <LockIcon /> : <CheckIcon />} {t('approvalDetail.allow')}
          </Button>
          {ruleBtn}
          {stopBtn}
          <Button variant="ghost" disabled={isBusy || isStale} className="text-muted-foreground ml-auto" onClick={() => void decide(false)}>
            {t('approvalDetail.reject')}
          </Button>
        </div>
      </>
    )
    // 폰 아래 고정 줄: [고쳐 달라] [보내기 허락] (시안 1번 폰). 반려·멈추기·규칙은 본문 끝 줄에 남는다. 고쳐 달라 입력 중·실패면 고정 줄 없이 본문 끝에
    const phoneBar =
      isRevising || failedDecide ? null : (
        <>
          <Button variant="outline" size="lg" disabled={isBusy || isStale} onClick={() => setIsRevising(true)}>
            {t('approvalDetail.revise')}
          </Button>
          {/* 잠기면 파란 바탕 대신 회색 테두리 + 자물쇠 — 흐린 파랑은 눌리는 것처럼 보인다 */}
          <Button size="lg" variant={isLocked ? 'outline' : 'default'} disabled={isBusy || isLocked || isStale} onClick={() => void decide(true)}>
            {isLocked ? <LockIcon /> : <CheckIcon />} {t('approvalDetail.allow')}
          </Button>
        </>
      )
    return (
      <DetailFrame
        {...frame(p, kindName)}
        phoneActions={phoneBar}
        title={headline}
        badge={
          failedDecide ? (
            <StatusBadge tone="err" icon={<AlertCircleIcon className={ICON} />}>{t('pending.badge.decideFailed')}</StatusBadge>
          ) : (
            <>
              <KindBadge kind="approval" />
              <StatusBadge tone="err">{t('approvalDetail.badge.outside')}</StatusBadge>
            </>
          )
        }
        staff={v.staff}
        name={v.who}
        meta={failedDecide ? t(failedDecide.allow ? 'pending.meta.approveNotSent' : 'pending.meta.rejectNotSent', { time: hhmm(failedDecide.settledAt ?? Date.now()) }) : t('pending.meta.waited', { dur: fmtDur(ctx.now - a.createdAt) })}
        top={
          failedDecide ? (
            <FailBox title={t(failedDecide.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle')}>
              {t(failedDecide.failKind === 'stale' ? 'pending.fail.staleDesc' : 'pending.fail.errorDesc', { name: v.who || t('pending.someone'), device })}
            </FailBox>
          ) : undefined
        }
        after={
          <>
            {rawBox}
            {!failedDecide && !isStale && ruleRow}
          </>
        }
        footer={footer}
      >
        {what}
        {table}
      </DetailFrame>
    )
  }

  const isFailed = phase === 'failed' && last
  const actions = isFailed ? (
    <>
      <Button onClick={() => void retry()}>
        <RotateCcwIcon /> {t('pending.retry')}
      </Button>
      {last.allow && (
        <Button variant="outline" onClick={() => void decide(false)}>
          {t('inbox.reject')}
        </Button>
      )}
      <Button variant="ghost" onClick={() => openRelatedChat(task, a.staffId)}>
        {t('pending.relatedChat')}
      </Button>
    </>
  ) : (
    <>
      <Button onClick={() => void decide(true)} data-tour={p.isFirst ? 'first-approve' : undefined}>
        <CheckIcon /> {t('inbox.approve')}
      </Button>
      <Button variant="outline" onClick={() => void decide(false)}>
        {t('inbox.reject')}
      </Button>
      {ruleBtn}
      {stopBtn}
    </>
  )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={headline}
      badge={isFailed ? <StatusBadge tone="err" icon={<AlertCircleIcon className={ICON} />}>{t('pending.badge.decideFailed')}</StatusBadge> : <KindBadge kind="approval" />}
      staff={v.staff}
      name={v.who}
      meta={isFailed ? t(last.allow ? 'pending.meta.approveNotSent' : 'pending.meta.rejectNotSent', { time: hhmm(last.settledAt ?? Date.now()) }) : t('pending.meta.waited', { dur: fmtDur(ctx.now - a.createdAt) })}
      actions={actions}
      phoneActions={
        isFailed ? (
          <>
            {last.allow && (
              <Button variant="outline" size="lg" onClick={() => void decide(false)}>
                {t('inbox.reject')}
              </Button>
            )}
            <Button size="lg" onClick={() => void retry()}>
              <RotateCcwIcon /> {t('pending.retry')}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="lg" onClick={() => void decide(false)}>
              {t('inbox.reject')}
            </Button>
            <Button size="lg" onClick={() => void decide(true)}>
              <CheckIcon /> {t('inbox.approve')}
            </Button>
          </>
        )
      }
      decide={<ImpactLine items={isFailed ? [t('pending.impact.nothingYet'), ...imp.short.slice(-1)] : imp.short} />}
      top={
        isFailed ? (
          <FailBox title={t(last.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle')}>
            {t(last.failKind === 'stale' ? 'pending.fail.staleDesc' : 'pending.fail.errorDesc', { name: v.who || t('pending.someone'), device })}
            {last.failKind === 'error' && <span className="text-muted-foreground mt-1.5 block">{device}</span>}
          </FailBox>
        ) : undefined
      }
      after={
        <>
          {rawBox}
          {!isFailed && ruleRow}
        </>
      }
    >
      {what}
      {table}
    </DetailFrame>
  )
}

/** 질문: 선택지 + 직접 답하기 → '답변 보내기' / '알아서 판단' — 처리된 것을 확인한 뒤에만 완료 상자 */
function QuestionDetail(p: DetailProps & { a: Approval }) {
  const { a, ctx } = p
  const v = itemView(p.item, ctx)
  const device = useDeviceName()
  const s = useRequestSend<'answer' | 'skip'>(questionRequestKey(a.id))
  const kindName = t('pending.badge.question')
  const stopBtn = v.staff?.kind === 'hired' && (
    <ConfirmButton label={t('question.interrupt')} icon={<PauseIcon />} title={t('pending.stop.title', { name: v.who })} desc={t('question.interruptConfirm')} confirmLabel={t('question.interrupt')} onConfirm={() => stopStaffWork(a.staffId)} />
  )
  if (s.phase === 'done')
    return (
      <DetailFrame
        {...frame(p, kindName)}
        crumb={[p.crumb[0], t('pending.tab.done'), kindName]}
        title={v.title}
        badge={<StatusBadge tone="ok" icon={<CheckIcon className={ICON} />}>{t('pending.badge.answered')}</StatusBadge>}
        staff={v.staff}
        name={v.who}
        actions={<Button onClick={() => openRelatedChat(null, a.staffId)}>{t('pending.relatedChat')}</Button>}
        top={<DoneBox icon={<CheckIcon className="size-4" />} title={t(s.act === 'answer' ? 'pending.done.answered' : 'pending.done.skipped')} desc={t('pending.done.answeredDesc', { name: v.who || t('pending.someone') })} />}
      />
    )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={v.title}
      badge={<KindBadge kind="question" />}
      staff={v.staff}
      name={v.who}
      meta={t('pending.meta.waited', { dur: fmtDur(ctx.now - a.createdAt) })}
      actions={stopBtn || undefined}
      phoneActions={null}
      top={
        s.phase === 'failed' ? (
          <SendFailBox title={t(s.act === 'skip' ? 'pending.fail.skipTitle' : 'pending.fail.answerTitle')} failKind={s.failKind} name={v.who || t('pending.someone')} device={device} isInputKept={s.act === 'answer'} onRetry={s.retry} />
        ) : undefined
      }
    >
      {a.requestedBy && <div className="text-muted-foreground text-xs">{t('approval.requestedBy', { name: a.requestedBy })}</div>}
      <WaitReasonLine reason={a.waitReason} />
      <DSec title={t('pending.q.answerTitle')}>
        {/* 보내는 동안·실패 뒤에도 그대로 두어 고른 답·적은 글이 남는다 */}
        <QuestionBox
          approval={a}
          hideStop
          isBusy={s.isBusy}
          answerLabel={t('pending.q.send')}
          skipLabel={t('pending.q.skip')}
          onAnswer={(answers) => void s.send('answer', () => window.office.answerQuestion(a.id, answers))}
          // 질문 넘기기 = 직원이 알아서 판단 (QuestionBox 기본 동작과 같다 — 결재 승인·반려가 아니라 useDecide를 거치지 않는다)
          onSkip={() => {
            const questionId = a.id
            void s.send('skip', () => window.office.decide(questionId, false))
          }}
        />
      </DSec>
    </DetailFrame>
  )
}

/** 기획 확인: 기획 요약(세 줄 + 더 보기) → 단계 목록 → 바뀌는 것 → 영향 한 줄 + 승인·다시 요청·멈추기 */
function PlanDetail(p: DetailProps & { task: Task }) {
  const { task, ctx } = p
  const v = itemView(p.item, ctx)
  const plan = task.plan
  const device = useDeviceName()
  const isTutorialTask = useTutorialTaskId() === task.id
  // 고쳐 올린 기획안은 다른 요청 — 앞 기획안의 '다시 요청함'·의견 칸이 남지 않게 요청 키로 상태를 나눈다
  const reqKey = planRequestKey(task.id, { proposedAt: plan?.proposedAt ?? 0 })
  const s = useRequestSend<'approve' | 'revise'>(reqKey)
  const [feedbackKey, setFeedbackKey] = useState<string | null>(null)
  const isFeedback = feedbackKey === reqKey
  const kindName = t('pending.kind.plan')
  if (!plan) return null
  const names = [...new Set(plan.subtasks.map((st) => st.assigneeName).filter(Boolean))]
  const marks = planStepMarks(plan, task.isPractice)
  if (s.phase === 'done') {
    const isApproved = s.act === 'approve'
    return (
      <DetailFrame
        {...frame(p, kindName)}
        crumb={[p.crumb[0], t('pending.tab.done'), kindName]}
        title={task.title}
        badge={<StatusBadge tone={isApproved ? 'ok' : 'neutral'} icon={isApproved ? <CheckIcon className={ICON} /> : <Undo2Icon className={ICON} />}>{t(isApproved ? 'pending.badge.approvedMine' : 'pending.badge.revised')}</StatusBadge>}
        staff={v.staff}
        name={v.who}
        actions={<Button onClick={() => openWorkCard(task.id)}>{t('pending.relatedTask')}</Button>}
        top={<DoneBox icon={<CheckIcon className="size-4" />} title={t(isApproved ? 'pending.done.planApproved' : 'pending.done.planRevised')} desc={t(isApproved ? 'pending.done.planApprovedDesc' : 'pending.done.planRevisedDesc', { name: v.who || t('pending.someone') })} />}
      />
    )
  }
  const approve = async () => {
    if (await s.send('approve', () => window.office.reviewPlan(task.id, true, ''))) showToast({ title: t('pending.done.planApproved'), desc: t('pending.toast.movedDone', { title: task.title }) })
  }
  const actions = isFeedback ? undefined : (
    <>
      <Button disabled={s.isBusy} onClick={() => void approve()} data-tour={isTutorialTask ? 'tut-approve' : undefined}>
        <CheckIcon /> {t('inbox.approve')}
      </Button>
      <Button variant="outline" disabled={s.isBusy || task.isPractice} title={task.isPractice ? t('tutorial.task.reviseBlocked') : undefined} onClick={() => setFeedbackKey(reqKey)}>
        {t('pending.rework')}
      </Button>
      <ConfirmButton label={t('question.interrupt')} icon={<PauseIcon />} title={t('planCard.stop')} desc={t('planCard.stopConfirm')} confirmLabel={t('planCard.stop')} onConfirm={() => window.office.stopTask(task.id)} />
    </>
  )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={task.title}
      badge={<KindBadge kind="plan" />}
      staff={v.staff}
      name={v.who}
      meta={`${t('pending.meta.waited', { dur: fmtDur(ctx.now - p.item.since) })} · ${t('pending.meta.steps', { n: plan.subtasks.length })}`}
      actions={actions}
      phoneActions={
        actions && (
          <>
            <Button variant="outline" size="lg" disabled={s.isBusy || task.isPractice} onClick={() => setFeedbackKey(reqKey)}>
              {t('pending.rework')}
            </Button>
            <Button size="lg" disabled={s.isBusy} onClick={() => void approve()}>
              <CheckIcon /> {t('inbox.approve')}
            </Button>
          </>
        )
      }
      top={
        s.phase === 'failed' ? (
          <SendFailBox title={t(s.act === 'revise' ? 'pending.fail.reworkTitle' : 'pending.fail.approveTitle')} failKind={s.failKind} name={v.who || t('pending.someone')} device={device} isInputKept={s.act === 'revise' && isFeedback} onRetry={s.retry} />
        ) : undefined
      }
      decide={
        isFeedback ? (
          // 보내기 실패면 의견 칸이 그대로 남아 적은 글을 고쳐 다시 보낼 수 있다
          <FeedbackForm
            placeholder={t('planCard.feedbackPlaceholder')}
            sendLabel={t('pending.rework')}
            onSend={async (text) => {
              await s.send('revise', () => window.office.reviewPlan(task.id, false, text))
            }}
            onCancel={() => setFeedbackKey(null)}
          />
        ) : (
          <ImpactLine items={[t('pending.plan.impactSteps', { n: plan.subtasks.length }), t('pending.plan.impactStaff', { n: Math.max(names.length, 1) }), t('pending.plan.impactAsk')]} />
        )
      }
    >
      <PlanOrderNotice task={task} />
      <DSec title={t('pending.plan.summary')}>
        <PlanSizeTag size={plan.size} className="mb-2 flex" />
        <ClampMarkdown text={plan.spec} />
        <BriefRows task={task} className="mt-3" />
      </DSec>
      <DSec title={t('pending.plan.stepsTitle', { n: plan.subtasks.length })}>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {plan.subtasks.map((st, i) => (
            <li key={i} className="phone:text-base flex min-w-0 gap-2.5 text-[13px] leading-5">
              <span className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-full bg-(--surface-2) text-xs font-bold tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {st.title}
                {st.assigneeName && <span className="text-muted-foreground"> · {st.assigneeName}</span>}
                <PlanStepTags marks={marks[i]} />
              </span>
            </li>
          ))}
        </ol>
        <PlanMarksLegend marks={marks} className="mt-2" />
      </DSec>
      <DSec title={t('pending.ap.changes')}>
        <ImpactTable
          rows={[
            [t('pending.ap.device'), device],
            [t('pending.plan.who'), names.join(', ') || v.who || '—'],
            [t('pending.ap.outside'), t('pending.plan.outside')],
          ]}
        />
      </DSec>
    </DetailFrame>
  )
}

/**
 * 결재 카드 순서 안내 (76절, 대표 선택 A안 체크박스 12-09): 고쳐 올린 계획이면 '계획이 바뀌어요',
 * 첫 단계 담당이 다른 업무를 하는 중이면 '그 뒤에 시작해요' + [이 일 먼저] — 고르면 담당 대기열 맨 앞 (하던 단계는 끝까지)
 */
function PlanOrderNotice({ task }: { task: Task }) {
  const plan = task.plan
  const firstId = plan?.subtasks[0]?.assigneeId ?? undefined
  const staff = useOffice((s) => (firstId ? s.staff.find((x) => x.id === firstId) : undefined))
  const tasks = useOffice((s) => s.tasks)
  const busy = useMemo(() => busyWorkOf(staff, tasks, task.id), [staff, tasks, task.id])
  const [isSaving, setIsSaving] = useState(false)
  if (!plan || (!busy && !plan.isRevision)) return null
  const toggle = async (isFirst: boolean) => {
    setIsSaving(true)
    try {
      if (!(await window.office.prioritizePlan(task.id, isFirst))) showToast({ kind: 'err', title: t('pending.order.fail') })
      else if (isFirst) showToast({ title: t('pending.order.firstToast', { name: staff?.name ?? '' }) })
    } catch {
      showToast({ kind: 'err', title: t('pending.order.fail') })
    } finally {
      setIsSaving(false)
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-(--r-in) bg-(--fill) px-3.5 py-3">
      {plan.isRevision && (
        <p className="phone:text-base m-0 flex min-w-0 gap-2 text-[13px] leading-5">
          <AlertCircleIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="[overflow-wrap:anywhere]">
            <b className="font-semibold">{t('pending.order.revision')}</b> {t('pending.order.revisionDesc')}
          </span>
        </p>
      )}
      {busy && staff && (
        <>
          <p className="phone:text-base m-0 flex min-w-0 gap-2 text-[13px] leading-5">
            <HourglassIcon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="[overflow-wrap:anywhere]">{t('pending.order.busy', { name: staff.name, title: busy.title })}</span>
          </p>
          <label className={cn('flex min-w-0 cursor-pointer items-start gap-2.5 rounded-(--r-in) py-1 pl-0.5', isSaving && 'pointer-events-none opacity-60')}>
            <input type="checkbox" className="accent-primary mt-0.5 size-[18px] shrink-0 cursor-pointer" checked={Boolean(plan.isFirst)} disabled={isSaving} onChange={(e) => void toggle(e.target.checked)} />
            <span className="flex min-w-0 flex-col">
              <span className="phone:text-base text-[13px] leading-5 font-semibold">{t('pending.order.first')}</span>
              <span className="text-muted-foreground phone:text-[15px] text-xs leading-[18px]">{t('pending.order.firstDesc')}</span>
            </span>
          </label>
        </>
      )}
    </div>
  )
}

/** 마크다운 긴 글: 처음엔 세 줄 높이까지, '더 보기 (전체 n줄)' */
function ClampMarkdown({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const lines = text.split('\n').filter((l) => l.trim()).length
  const isLong = lines > 3 || text.length > 200
  return (
    <Quote className="whitespace-normal">
      <div className={cn(!isOpen && isLong && 'max-h-[66px] overflow-hidden phone:max-h-[72px]')}>
        <Markdown isUntrusted>{text}</Markdown>
      </div>
      {isLong && (
        <button type="button" onClick={() => setIsOpen((x) => !x)} className="text-primary phone:min-h-12 phone:text-base mt-1 min-h-9 text-[13px] font-semibold hover:underline">
          {isOpen ? t('pending.less') : t('pending.moreLines', { n: lines })}
        </button>
      )}
    </Quote>
  )
}

/** 매뉴얼 단계 확인: 이 단계 결과 → 다음 단계 → 확인(다음으로)·다시 요청·멈추기 */
function RunDetail(p: DetailProps & { run: ProcessRun }) {
  const { run, ctx } = p
  const v = itemView(p.item, ctx)
  const device = useDeviceName()
  // 같은 매뉴얼의 다음 단계·다시 해 온 같은 단계는 다른 요청 — 앞 단계의 '확인함'·의견 칸이 남지 않게 요청 키로 상태를 나눈다
  const reqKey = runRequestKey(run)
  const s = useRequestSend<'ok' | 'revise'>(reqKey)
  const [feedbackKey, setFeedbackKey] = useState<string | null>(null)
  const isFeedback = feedbackKey === reqKey
  const kindName = t('pending.badge.run')
  if (s.phase === 'done') {
    const isOk = s.act === 'ok'
    return (
      <DetailFrame
        {...frame(p, kindName)}
        crumb={[p.crumb[0], t('pending.tab.done'), kindName]}
        title={v.title}
        badge={<StatusBadge tone={isOk ? 'ok' : 'neutral'} icon={<CheckIcon className={ICON} />}>{t(isOk ? 'pending.badge.checked' : 'pending.badge.revised')}</StatusBadge>}
        staff={v.staff}
        name={v.who}
        actions={<Button onClick={() => useOffice.getState().setView('manuals')}>{t('pending.run.open')}</Button>}
        top={<DoneBox icon={<CheckIcon className="size-4" />} title={t(isOk ? 'pending.done.runOk' : 'pending.done.planRevised')} desc={isOk ? runNext(run, ctx.staffById) : t('pending.done.planRevisedDesc', { name: v.who || t('pending.someone') })} />}
      />
    )
  }
  const ok = () => void s.send('ok', () => window.office.reviewRun(run.id, true, ''))
  const actions = isFeedback ? undefined : (
    <>
      <Button disabled={s.isBusy} onClick={ok}>
        <CheckIcon /> {t('pending.run.confirm')}
      </Button>
      <Button variant="outline" disabled={s.isBusy} onClick={() => setFeedbackKey(reqKey)}>
        {t('pending.rework')}
      </Button>
      <ConfirmButton label={t('runCard.stop')} icon={<SquareIcon />} title={t('runCard.stop')} desc={t('pending.run.stopDesc')} confirmLabel={t('runCard.stop')} onConfirm={() => window.office.stopRun(run.id)} />
    </>
  )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={v.title}
      badge={<KindBadge kind="run" />}
      staff={v.staff}
      name={v.who}
      meta={t('pending.meta.waited', { dur: fmtDur(ctx.now - p.item.since) })}
      actions={actions}
      top={
        s.phase === 'failed' ? (
          <SendFailBox title={t(s.act === 'revise' ? 'pending.fail.reworkTitle' : 'pending.fail.runOkTitle')} failKind={s.failKind} name={v.who || t('pending.someone')} device={device} isInputKept={s.act === 'revise' && isFeedback} onRetry={s.retry} />
        ) : undefined
      }
      decide={
        isFeedback ? (
          // 보내기 실패면 의견 칸이 그대로 남아 적은 글을 고쳐 다시 보낼 수 있다
          <FeedbackForm
            placeholder={t('runCard.feedbackPlaceholder')}
            sendLabel={t('pending.rework')}
            isRequired
            onSend={async (text) => {
              await s.send('revise', () => window.office.reviewRun(run.id, false, text))
            }}
            onCancel={() => setFeedbackKey(null)}
          />
        ) : (
          <ImpactLine items={[runNext(run, ctx.staffById), t('pending.meta.noMoney')]} />
        )
      }
    >
      {run.input && (
        <DSec title={t('pending.run.input')}>
          <ClampQuote text={run.input} />
        </DSec>
      )}
      <DSec title={t('pending.run.output')}>
        <ClampMarkdown text={run.pendingOutput.slice(0, 6000) || '—'} />
      </DSec>
      <DSec title={t('pending.run.stepsTitle', { n: run.steps.length })}>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {run.steps.map((s, i) => (
            <li key={s.id} className={cn('phone:text-base flex min-w-0 gap-2.5 text-[13px] leading-5', i < run.stepIndex && 'text-muted-foreground', i === run.stepIndex && 'font-semibold')}>
              <span className={cn('inline-flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums', i <= run.stepIndex ? 'bg-(--sel) text-primary' : 'bg-(--surface-2)')}>{i < run.stepIndex ? <CheckIcon className="size-3" /> : i + 1}</span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{s.title}</span>
            </li>
          ))}
        </ol>
      </DSec>
    </DetailFrame>
  )
}

/** 회의 결정: 회의 화면의 결정 상자 그대로 + 회의 보기 */
function DecisionDetail(p: DetailProps & { meeting: Meeting; decision: MeetingDecision }) {
  const { meeting, decision, ctx } = p
  const v = itemView(p.item, ctx)
  const kindName = t('pending.badge.decision')
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={decision.question}
      badge={<KindBadge kind="decision" />}
      staff={v.staff}
      name={decision.askedByName}
      meta={`${t('pending.meta.meeting', { topic: meeting.topic })} · ${t('pending.meta.waited', { dur: fmtDur(ctx.now - decision.ts) })}`}
      actions={
        <Button variant="outline" onClick={() => useOffice.getState().setView('meeting')}>
          {t('pending.decision.open')}
        </Button>
      }
      phoneActions={null}
    >
      <Suspense fallback={null}>
        <DSec title={t('pending.decision.answer')}>
          <DecisionBox meeting={meeting} decision={decision} />
        </DSec>
        <EndMeetingButtons meetingId={meeting.id} />
      </Suspense>
    </DetailFrame>
  )
}

/** 직원이 올린 결과물 한 줄 — [열기]가 실패하면 까닭을 그 줄 아래에 */
function ArtifactLine({ artifact: x }: { artifact: ArtifactRef }) {
  const [error, setError] = useState<string | null>(null)
  const open = () => {
    setError(null)
    window.office.artifactOpenExternal(x.id, x.version).catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }
  return (
    <div className="flex flex-col gap-1">
      <FileLine
        name={x.title || x.name}
        sub={x.name}
        action={
          !IS_REMOTE_SCREEN && (
            <Button variant="ghost" onClick={open}>
              {t('pending.open')}
            </Button>
          )
        }
      />
      {error !== null && (
        <div role="alert" className="text-destructive phone:text-base px-3 text-xs">
          <FriendlyError error={error} fallback={t('pending.openFailed')} known={[t('artifact.missing')]} />
        </div>
      )}
    </div>
  )
}

/** 첨부·결과물 칸: 직원이 올린 아티팩트(열기) + 지시에 붙인 파일 */
function TaskFiles({ task }: { task: Task }) {
  const arts = task.artifacts ?? []
  // 워드·엑셀·PPT는 문서 줄(미리보기·열기·내려받기)로, 나머지 첨부는 그대로
  const docs = docFilesOf(task)
  const files = (task.attachments ?? []).filter((a) => !docs.some((d) => d.id === a.id))
  if (!arts.length && !files.length && !docs.length) return null
  return (
    <DSec title={t('pending.files', { n: arts.length + files.length + docs.length })}>
      <div className="flex flex-col gap-2">
        <DocFileList files={docs} sub={task.title} />
        {arts.map((x) => (
          <ArtifactLine key={x.id} artifact={x} />
        ))}
        <AttachmentView attachments={files} size="sm" />
      </div>
    </DSec>
  )
}

/** 업무 카드 본문 공통: 업무 원문(+ 완료 기준·확인 방법) → 최근 보고(+ 증거) → 첨부 → 처리 이력(+ 걸린 시간)
 * now: 결과 검토·완료 상세에서만 넘긴다 — 있으면 증거 줄과 걸린 시간 줄을 보인다 (옛 카드는 둘 다 안 보임) */
function TaskBody({ task, extra, now }: { task: Task; extra?: TimelineItem[]; now?: number }) {
  // 그만둔 카드는 배지가 '그만둠'을 알리니 결과 글 맨 앞 '(그만둠) …' 안내 줄은 걷어 낸다
  const report = stripQuitNote(task.result).trim()
  const isResult = now !== undefined
  return (
    <>
      <DSec title={t('pending.task.original')}>
        <ClampQuote text={task.detail || task.title} />
        <BriefRows task={task} className="mt-3" />
      </DSec>
      {report && (
        <DSec title={t('pending.task.report')} side={hhmm(task.updatedAt)}>
          <ClampMarkdown text={report} />
          {isResult && <EvidenceRow task={task} className="mt-2" />}
        </DSec>
      )}
      {!report && isResult && <EvidenceRow task={task} />}
      <TaskFiles task={task} />
      <DSec title={t('pending.history')}>
        <Timeline items={taskHistoryItems(task, extra)} />
        {isResult && <TimeBreakdown task={task} now={now} className="mt-3" />}
      </DSec>
    </>
  )
}

/** 결과 검토: 검토 완료(파랑) / 다시 요청(고칠 점 적기) */
function ReviewDetail(p: DetailProps & { task: Task }) {
  const { task, ctx } = p
  const v = itemView(p.item, ctx)
  const [mode, setMode] = useState<'idle' | 'feedback' | 'busy'>('idle')
  const kindName = t('pending.kind.review')
  const complete = async () => {
    setMode('busy')
    try {
      await window.office.updateTask(task.id, { status: 'done' })
      showToast({ title: t('pending.toast.reviewed'), desc: t('pending.toast.movedDone', { title: task.title }), actions: [{ label: t('pending.toast.seeResult'), onClick: () => openResult(task.id) }] })
      p.onReviewed?.(task)
    } catch (e) {
      setMode('idle')
      showToast({ kind: 'err', title: t('pending.fail.reviewTitle'), desc: friendlyToastText(e, '', 'PendingDetail.complete') || undefined, actions: [{ label: t('pending.retry'), onClick: () => void complete() }] })
    }
  }
  const rework = async (text: string) => {
    try {
      await window.office.reworkTask(task.id, text)
      showToast({ title: t('pending.toast.reworked'), desc: t('pending.toast.reworkedDesc', { name: v.who || t('pending.someone') }) })
      p.onBack()
    } catch (e) {
      showToast({ kind: 'err', title: t('pending.fail.reworkTitle'), desc: friendlyToastText(e, '', 'PendingDetail.rework') || undefined })
    }
  }
  const actions =
    mode === 'feedback' ? undefined : (
      <>
        <Button disabled={mode === 'busy'} onClick={() => void complete()}>
          <CheckIcon /> {t('pending.review.done')}
        </Button>
        <Button variant="outline" disabled={mode === 'busy' || !task.assigneeId} onClick={() => setMode('feedback')}>
          {t('pending.rework')}
        </Button>
      </>
    )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={task.title}
      badge={<KindBadge kind="review" />}
      staff={v.staff}
      name={v.who}
      meta={t('pending.meta.reported', { when: fmtWhen(p.item.since, ctx.now) })}
      actions={actions}
      phoneActions={
        actions && (
          <>
            <Button variant="outline" size="lg" disabled={mode === 'busy' || !task.assigneeId} onClick={() => setMode('feedback')}>
              {t('pending.rework')}
            </Button>
            <Button size="lg" disabled={mode === 'busy'} onClick={() => void complete()}>
              <CheckIcon /> {t('pending.review.done')}
            </Button>
          </>
        )
      }
      top={mode === 'feedback' ? <FeedbackForm placeholder={t('pending.review.feedbackPh')} sendLabel={t('pending.rework')} isRequired onSend={rework} onCancel={() => setMode('idle')} /> : undefined}
    >
      <TaskBody task={task} now={ctx.now} />
    </DetailFrame>
  )
}

/** 실패해 멈춘 업무: 실패 상자 → 업무 원문 → 처리 이력(빨간 줄) → 다시 시도 */
function FailedDetail(p: DetailProps & { task: Task }) {
  const { task, ctx } = p
  const v = itemView(p.item, ctx)
  const [isBusy, setIsBusy] = useState(false)
  const failure = task.failure
  const kindName = t('pending.badge.failed')
  const retry = async () => {
    if (!task.assigneeId) return
    setIsBusy(true)
    try {
      await retryTask(task)
    } finally {
      setIsBusy(false)
    }
  }
  const actions = (
    <>
      <Button disabled={isBusy || !task.assigneeId} onClick={() => void retry()}>
        <RotateCcwIcon /> {t('pending.retry')}
      </Button>
      <Button variant="outline" onClick={() => openRelatedChat(task, task.assigneeId)}>
        {t('pending.relatedChat')}
      </Button>
    </>
  )
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={task.title}
      badge={<KindBadge kind="failed" />}
      staff={v.staff}
      name={v.who}
      meta={t('pending.meta.failedAgo', { dur: fmtDur(ctx.now - p.item.since) })}
      actions={actions}
      top={
        v.staff?.fault ? (
          <FaultCard staff={v.staff} variant="band" />
        ) : (
        <FailBox title={t('pending.fail.taskTitle')}>
          <ErrorDetail raw={failure?.reason} />
          <span className="block">{task.assigneeId ? t('pending.fail.taskHint', { name: v.who || t('pending.someone') }) : t('pending.fail.noAssignee')}</span>
        </FailBox>
        )
      }
    >
      <TaskBody task={task} extra={failure ? [{ at: failure.at, text: t('pending.hist.failed', { reason: tx(failedLineKey(v.staff?.fault), t('pending.fail.taskTitle')) }), tone: 'err', detail: failure.reason }] : []} />
    </DetailFrame>
  )
}

/** 실패한 카드 다시 시도: 같은 담당에게 다시 맡긴다 (실패 표시는 다시 진행하면 지워진다) */
export async function retryTask(task: Task) {
  if (!task.assigneeId) return
  try {
    await window.office.assignTask(task.id, task.assigneeId)
    showToast({ title: t('pending.toast.retried'), desc: task.title })
  } catch (e) {
    showToast({ kind: 'err', title: t('pending.fail.retryTitle'), desc: friendlyToastText(e, '', 'PendingDetail.retryTask') || task.title })
  }
}

/** 앱 밖 직원: 여기서는 보기만, 답은 그 프로그램에서 */
function ExternalDetail(p: DetailProps & { staff: Staff }) {
  const { staff, ctx } = p
  const kindName = t('pending.badge.external')
  return (
    <DetailFrame
      {...frame(p, kindName)}
      title={staff.activity || staff.name}
      badge={<KindBadge kind="external" />}
      staff={staff}
      name={staff.name}
      meta={t('pending.meta.waited', { dur: fmtDur(ctx.now - p.item.since) })}
    >
      <DSec title={t('pending.external.where')}>
        <Quote>{t('pending.external.desc')}</Quote>
      </DSec>
    </DetailFrame>
  )
}

// ── 진행 중 · 완료 상세 (오늘의 업무) ──

/** 진행 중(AI가 하는 일): 지금 하는 일 → 단계 → 처리 이력 · 대화 보기 / 멈추기 */
export function RunningDetail({ staff, task, ctx, runs, isPhoneOpen, onBack, crumb }: { staff: Staff; task: Task | null; ctx: ViewCtx; runs: readonly ProcessRun[]; isPhoneOpen: boolean; onBack: () => void; crumb: string[] }) {
  const prog = task ? planProgress(task.parentId ? (ctx.tasks.find((x) => x.id === task.parentId) ?? task) : task, ctx.tasks) : null
  const run = runs.find((r) => r.status === 'running' && r.currentStaffId === staff.id)
  const step = prog ? { i: prog.done + 1 > prog.total ? prog.total : prog.done + 1, n: prog.total } : run ? { i: run.stepIndex + 1, n: run.steps.length, next: run.steps[run.stepIndex + 1]?.title } : null
  const kindName = t('pending.running')
  return (
    <DetailFrame
      crumb={[...crumb, kindName]}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={crumb[0]}
      phoneTitle={t('pending.taskDetail')}
      title={task?.title || staff.activity || staff.name}
      badge={<StatusBadge tone="info" icon={<PlayIcon className={ICON} />}>{t('pending.running')}</StatusBadge>}
      staff={staff}
      name={staff.name}
      meta={t('pending.meta.for', { dur: fmtDur(ctx.now - staff.statusSince) })}
      actions={
        <>
          <Button variant="outline" onClick={() => (task ? openRelatedChat(task, staff.id) : useOffice.getState().select(staff.id))}>
            {t('pending.seeChat')}
          </Button>
          <ConfirmButton
            label={t('pending.stopShort')}
            icon={<PauseIcon />}
            title={t('pending.stop.title', { name: staff.name })}
            desc={t(task && !isChatWork(task) ? 'pending.stop.taskDesc' : 'question.interruptConfirm')}
            confirmLabel={t('pending.stopShort')}
            onConfirm={() => (task ? stopCardWork(task) : stopStaffWork(staff.id))}
          />
        </>
      }
    >
      <DSec title={t('pending.nowDoing')}>
        <Quote>{staff.activity || doingOf(staff) || t('pending.nowDoingUnknown')}</Quote>
      </DSec>
      {step && (
        <DSec title={t('pending.steps')}>
          <div className="h-2 overflow-hidden rounded bg-(--surface-2)" role="progressbar" aria-valuemin={0} aria-valuemax={step.n} aria-valuenow={step.i}>
            <i className="bg-primary block h-full" style={{ width: `${Math.round(((step.i - 0.5) / Math.max(step.n, 1)) * 100)}%` }} />
          </div>
          <div className="text-muted-foreground phone:text-base mt-1 text-xs">
            {t('pending.stepOf', { i: step.i, n: step.n })}
            {'next' in step && step.next ? ` · ${t('pending.nextStep', { step: step.next })}` : ''}
          </div>
        </DSec>
      )}
      {task && (
        <DSec title={t('pending.history')}>
          <Timeline items={taskHistoryItems(task)} />
        </DSec>
      )}
    </DetailFrame>
  )
}

/** 완료·보관 업무 상세: (방금 검토했으면 완료 상자) → 업무 원문·최근 보고·첨부·처리 이력 */
export function DoneTaskDetail({ task, ctx, isJustReviewed, isPhoneOpen, onBack, crumb }: { task: Task; ctx: ViewCtx; isJustReviewed: boolean; isPhoneOpen: boolean; onBack: () => void; crumb: string[] }) {
  const staff = task.assigneeId ? (ctx.staffById.get(task.assigneeId) ?? null) : null
  const kindName = t('pending.tab.done')
  const isQuit = isQuitTask(task)
  const open = (
    <>
      <Button onClick={() => openResult(task.id)}>{t('pending.seeResults')}</Button>
      <Button variant="outline" onClick={() => openRelatedChat(task, task.assigneeId)}>
        {t('pending.relatedChat')}
      </Button>
    </>
  )
  return (
    <DetailFrame
      crumb={[...crumb, kindName]}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={crumb[0]}
      phoneTitle={t('pending.taskDetail')}
      title={task.title}
      badge={
        isQuit ? (
          <StatusBadge tone="neutral" icon={<CircleMinusIcon className={ICON} />}>
            {t('common.quit')}
          </StatusBadge>
        ) : (
          <StatusBadge tone="ok" icon={<CheckIcon className={ICON} />}>
            {t(isJustReviewed || wasReviewed(task) ? 'pending.badge.reviewDone' : 'pending.badge.done')}
          </StatusBadge>
        )
      }
      staff={staff}
      name={staff?.name}
      meta={t(isQuit ? 'pending.meta.quitAt' : 'pending.meta.doneAt', { when: fmtWhen(task.updatedAt, ctx.now) })}
      actions={open}
      phoneActions={
        <Button size="lg" onClick={() => openResult(task.id)}>
          {t('pending.seeResults')}
        </Button>
      }
      top={isJustReviewed ? <DoneBox icon={<CheckIcon className="size-4" />} title={t('pending.done.reviewed')} desc={t('pending.done.reviewedDesc')} /> : undefined}
    >
      <TaskBody task={task} now={ctx.now} />
    </DetailFrame>
  )
}

// ── 결재 기록 (결재함 완료·보관) ──

const RESULT_BADGE: Record<ApprovalRecord['result'], { tone: Tone; label: TKey }> = {
  approved: { tone: 'ok', label: 'pending.badge.approved' },
  rejected: { tone: 'neutral', label: 'pending.badge.rejected' },
  answered: { tone: 'ok', label: 'pending.badge.answered' },
  skipped: { tone: 'neutral', label: 'pending.badge.skipped' },
  canceled: { tone: 'neutral', label: 'pending.badge.canceled' },
}

/** 기록 한 건의 배지 (자동 처리는 '자동') */
export function RecordBadge({ r }: { r: ApprovalRecord }) {
  const isAuto = r.actor === 'auto' || r.actor === 'rule'
  const b = RESULT_BADGE[r.result]
  return (
    <StatusBadge tone={b.tone} icon={r.result === 'rejected' || r.result === 'skipped' ? <Undo2Icon className={ICON} /> : r.result === 'canceled' ? null : <CheckIcon className={ICON} />}>
      {isAuto && r.result === 'approved' ? t('pending.badge.auto') : t(b.label)}
    </StatusBadge>
  )
}

/** 기록 제목: 쉬운 요약 → 원문 */
export const recordTitle = (r: ApprovalRecord) => maskSecrets(r.effectI18n ? tr(r.effectI18n) : trOr(r.summaryI18n, r.summary) || r.toolName)

/** 기록 보조 줄: '오늘 14:22 · 내가 결정' / '규칙으로 자동' / 답 인용 */
export function recordMeta(r: ApprovalRecord, now: number): string {
  const who = r.actor === 'pc' ? t('pending.actor.pc') : r.actor === 'phone' ? t('pending.actor.phone') : r.actor === 'rule' ? t('pending.actor.rule') : r.actor === 'auto' ? t('pending.actor.auto') : ''
  const answer = r.answer ? ` · “${maskSecrets(r.answer).slice(0, 80)}”` : ''
  return `${fmtWhen(r.decidedAt, now)}${who ? ` · ${who}` : ''}${answer}`
}

/** 결재 기록 상세: 완료 상자 → 무엇이었나 → 처리 이력(요청 → 결정 → 업무) · 관련 업무 / 관련 대화 */
export function RecordDetail({ r, ctx, isPhoneOpen, onBack, crumb }: { r: ApprovalRecord; ctx: ViewCtx; isPhoneOpen: boolean; onBack: () => void; crumb: string[] }) {
  const staff = ctx.staffById.get(r.staffId) ?? null
  const task = r.taskId ? ctx.tasks.find((x) => x.id === r.taskId) : undefined
  const isTaskQuit = task ? isQuitTask(task) : false
  // 업무 지금 상태: 업무 보드·업무 창과 같은 조건 — 담당 대기열에 줄 선 카드는 '진행 중' 대신 '순서 기다림'
  const queued = useQueuedIds()
  const taskState = task ? workStateOf(task) : undefined
  const isWaitTurn = !!task && taskState === 'working' && isTurnWaiting(task, queued)
  const title = recordTitle(r)
  const isOk = r.result === 'approved' || r.result === 'answered'
  const raw = maskSecrets(trOr(r.summaryI18n, r.summary))
  const kindName = t('pending.recordTitle')
  const doneKey: TKey = r.result === 'approved' ? 'pending.done.approved' : r.result === 'rejected' ? 'pending.done.rejected' : r.result === 'answered' ? 'pending.done.answered' : r.result === 'skipped' ? 'pending.done.skipped' : 'pending.done.canceled'
  const relatedTask = () => (task ? openWorkCard(task.id) : useOffice.getState().setView('board'))
  return (
    <DetailFrame
      crumb={[...crumb, kindName]}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={crumb[0]}
      phoneTitle={kindName}
      title={title}
      badge={<RecordBadge r={r} />}
      staff={staff}
      name={staff?.name ?? ''}
      meta={recordMeta(r, ctx.now)}
      actions={
        <>
          {task && <Button onClick={relatedTask}>{t('pending.relatedTask')}</Button>}
          <Button variant={task ? 'outline' : 'default'} onClick={() => openRelatedChat(task, r.staffId)}>
            {t('pending.relatedChat')}
          </Button>
        </>
      }
      phoneActions={
        <Button size="lg" onClick={() => (task ? relatedTask() : openRelatedChat(task, r.staffId))}>
          {t(task ? 'pending.relatedTask' : 'pending.relatedChat')}
        </Button>
      }
      top={
        isOk || r.result === 'rejected' ? (
          <DoneBox icon={<CheckIcon className="size-4" />} title={t(doneKey)} desc={t(r.result === 'approved' ? (isTaskQuit ? 'pending.done.recordQuitDesc' : task?.status === 'done' ? 'pending.done.recordDoneDesc' : 'pending.done.approvedDesc') : 'pending.done.recordDesc', { name: staff?.name ?? t('pending.someone') })} />
        ) : undefined
      }
    >
      {r.answer && (
        <DSec title={t('pending.record.answer')}>
          <Quote>{maskSecrets(r.answer)}</Quote>
        </DSec>
      )}
      <DSec title={t('pending.history')}>
        <Timeline
          items={[
            ...(r.requestedAt ? [{ at: r.requestedAt, text: t('pending.hist.requested') }] : []),
            { at: r.decidedAt, text: `${t(RESULT_BADGE[r.result].label)}${r.actor === 'auto' || r.actor === 'rule' ? ` (${t('pending.actor.auto')})` : ''}`, tone: 'now' as const },
            ...(task ? [{ at: Math.max(task.updatedAt, r.decidedAt), text: t('pending.hist.taskNow', { title: task.title, state: isTaskQuit ? t('common.quit') : isWaitTurn ? t('wk.badge.waitTurn') : t(STATE_TEXT[taskState!]) }), tone: task.status === 'doing' && !isWaitTurn ? ('cur' as const) : undefined }] : []),
          ]}
        />
      </DSec>
      <Adv tag={t('pending.adv.more')} note={t('pending.ap.command')}>
        <pre className="selectable text-muted-foreground max-h-40 overflow-auto rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 font-mono text-xs break-all whitespace-pre-wrap">{raw}</pre>
      </Adv>
    </DetailFrame>
  )
}
