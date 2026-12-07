import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, ChevronDownIcon, CircleAlertIcon, CircleMinusIcon, EyeIcon, FileTextIcon, HourglassIcon, InfoIcon, MessageSquareIcon, PauseIcon, PlayIcon, RotateCwIcon, SquareIcon, UserPlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { ChatGroup, Lab, Staff, Team } from '@shared/types'
import { chatRoomMembers, labRoomId, roomLabs, type ChatRoomInfo } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { isShownWorking } from '@shared/delegation'
import { countsAsStaff } from '@shared/quickChat'
import { roomWork, type RoomRowAction, type RoomTaskRow, type RoomTaskState, type RoomWork } from '@shared/roomWork'
import { t, type TKey } from '@shared/i18n'
import { limitReasonText } from '@shared/limitReason'
import { goToMessage } from './ChatExtras'
import { markReviewed } from './work/BoardCard'
import { openAssign, runWork } from './work/workUi'
import { Avatar } from './StaffCard'
import { byShownStatus } from './chatRoomHooks'
import { statusMetaOf } from './status'
import { MoreLink, Pane, PaneHead } from './talkKit'
import { OverviewDialog, QuitDialog } from './RoomWorkDialogs'

// 대화방 오른쪽 칸(대화 폭 1100+ 280): '이 방의 업무' + 띠 아래 '이 방의 직원'(12-07 대표), 그 아래 폭에서는 방 머리 밑 진행 요약 줄을
// 펼치면 같은 두 목록 — 시안 chat.js aside·chat-sum. 무엇을 '방의 지금 업무'로 고르는지는 shared/roomWork.ts

type RoomInfo = ChatRoomInfo<Team, Lab, ChatGroup>

/** 오른쪽 칸에 펼쳐 두는 줄 수 — 넘으면 '하위 업무 모두 보기 n개 ›' */
const ROWS_MAX = 8
/** '이 방의 직원'에 펼쳐 두는 사람 수 — 넘으면 '모두 보기 n명 ›' */
const PEOPLE_MAX = 6

/** 이 방의 직원 전부 (전체 방은 고용 직원 모두 — 방 머리 '직원 n명'과 같은 수), 일하는 사람 먼저 */
function useRoomStaff(room: RoomInfo | undefined): Staff[] {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const hired = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
    return [...(room ? chatRoomMembers(room, hired) : hired)].sort(byShownStatus)
  }, [staff, room])
}

/**
 * '이 방의 직원 n명 · 일하는 중 k' 머리 + 줄(얼굴·이름·리더·상태 점+글). 누르면 그 직원 패널.
 * 오른쪽 칸과 요약 줄 펼침이 같이 쓴다 — PEOPLE_MAX명이 넘으면 '모두 보기'로 펼친다
 */
function RoomPeople({ room, people }: { room: RoomInfo | undefined; people: Staff[] }) {
  const select = useOffice((s) => s.select)
  const [isAll, setIsAll] = useState(false)
  const working = people.filter(isShownWorking).length
  const shown = isAll ? people : people.slice(0, PEOPLE_MAX)
  return (
    <section aria-label={t('talk.people.title')} className="border-line border-t">
      <PaneHead className="pt-3" title={t('talk.people.title')} count={people.length} right={working > 0 ? <span className="text-muted-foreground text-xs">{t('talk.people.working', { count: working })}</span> : undefined} />
      {people.length === 0 && <p className="text-muted-foreground m-0 px-4 pt-1 pb-3 text-sm">{t('talk.people.empty')}</p>}
      {shown.map((s) => {
        const meta = statusMetaOf(s)
        return (
          <button key={s.id} type="button" onClick={() => select(s.id)} className="hover:bg-fill flex min-h-11 w-full items-center gap-2.5 px-4 py-1.5 text-left max-md:min-h-12">
            <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-7 shrink-0 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex min-w-0 items-center gap-1.5">
                <b className="min-w-0 truncate text-sm leading-5 font-semibold max-md:text-base">{s.name}</b>
                {room?.leadId === s.id && <span className="bg-sel text-primary-press inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-bold max-md:text-xs">{t('talk.lead')}</span>}
              </span>
              <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-[18px] max-md:text-sm">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', meta.dot)} />
                <span className="truncate">{meta.label}</span>
              </span>
            </span>
          </button>
        )
      })}
      {people.length > PEOPLE_MAX && (
        <div className="px-4 pb-1">
          <MoreLink onClick={() => setIsAll((v) => !v)}>{isAll ? t('talk.list.less') : t('talk.people.all', { count: people.length })}</MoreLink>
        </div>
      )}
    </section>
  )
}

const STATE_TEXT: Record<RoomTaskState, TKey> = {
  done: 'talk.work.done',
  quit: 'common.quit',
  working: 'talk.work.working',
  review: 'talk.work.review',
  waiting: 'talk.work.waiting',
  failed: 'talk.work.failed',
  queued: 'talk.work.queued',
  planned: 'talk.work.planned',
}

/** 줄 앞 점: 완료 초록 · 그만둠 회색 · 진행 파랑 · 검토(확인 대기) 노랑 눈 · 기다림 노랑 · 멈춤 빨강 · 시작 전 회색 */
function Dot({ state }: { state: RoomTaskState }) {
  const base = 'mt-px inline-flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-extrabold'
  if (state === 'done') return <span className={cn(base, 'bg-ok text-surface')}><CheckIcon className="size-3.5" strokeWidth={3} /></span>
  if (state === 'quit') return <span className={cn(base, 'bg-surface-2 text-muted-foreground')}><CircleMinusIcon className="size-3.5" /></span>
  if (state === 'working') return <span className={cn(base, 'bg-sel text-primary-press')}><PlayIcon className="size-3 fill-current" /></span>
  if (state === 'review') return <span className={cn(base, 'bg-wait-bg text-wait')}><EyeIcon className="size-3.5" /></span>
  if (state === 'waiting') return <span className={cn(base, 'bg-wait-bg text-wait')}><HourglassIcon className="size-3.5" /></span>
  if (state === 'failed') return <span className={cn(base, 'bg-err-bg text-err')}>!</span>
  return <span className={cn(base, 'bg-surface-2 text-muted-foreground')}>·</span>
}

/** 대표가 [그만두기]로 닫은 기획 — 완료(초록 체크)와 구별되는 회색 표시 */
export function QuitChip() {
  return (
    <span className="bg-surface-2 text-muted-foreground inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-[18px] font-bold max-md:text-sm">
      <CircleMinusIcon className="size-3.5" />
      {t('common.quit')}
    </span>
  )
}

/** 이 방의 지금 업무 (없으면 null) */
export function useRoomWork(room: string | undefined): RoomWork | null {
  const tasks = useOffice((s) => s.tasks)
  const labs = useOffice((s) => s.labs)
  const held = useOffice((s) => s.planHold?.items)
  return useMemo(() => {
    const labRooms = new Set(roomLabs(labs).map((l) => l.id))
    const heldIds = new Set((held ?? []).flatMap((h) => (h.kind === 'task' ? [h.id] : [])))
    return roomWork(room, tasks, (id) => (labRooms.has(id) ? labRoomId(id) : undefined), Date.now(), heldIds)
  }, [room, tasks, labs, held])
}

const ACTION_LABEL: Record<RoomRowAction['kind'], TKey> = { resumePlan: 'talk.work.resume', retry: 'talk.work.retry', pickAssignee: 'talk.work.pick', releaseHold: 'talk.work.startNow' }
const ACTION_ICON = { resumePlan: PlayIcon, retry: RotateCwIcon, pickAssignee: UserPlusIcon, releaseHold: PlayIcon }
const actionKey = (a: RoomRowAction) => `${a.kind}:${'planId' in a ? a.planId : 'taskId' in a ? a.taskId : a.itemId}`

/** 버튼이 부를 통로 — 담당 고르기는 창만 연다 (알림 없음) */
async function doAction(a: RoomRowAction, title: string): Promise<boolean> {
  if (a.kind === 'pickAssignee') {
    openAssign(a.taskId)
    return true
  }
  const ok = await runWork(title, async () => {
    if (a.kind === 'resumePlan') await window.office.resumePlan(a.planId)
    else if (a.kind === 'retry') await window.office.assignTask(a.taskId, a.staffId)
    else await window.office.releasePlanHoldItem(a.itemId)
    return true
  })
  if (!ok) return false
  showToast({ kind: 'ok', title: t(a.kind === 'resumePlan' ? 'talk.work.toastResumed' : a.kind === 'retry' ? 'talk.work.toastRetried' : 'talk.work.toastStarted'), desc: title })
  return true
}

/**
 * 누른 버튼 잠금: 누르면 바로 잠그고, 실패하면 풀고, 성공하면 업무 상태가 바뀔 때까지 잠가 둔다
 * (통로가 끝난 뒤 새 상태가 오기 전에 버튼이 잠깐 다시 눌리지 않게) — 같은 업무 목록끼리만 쓴다
 */
function useActionLock(work: RoomWork) {
  const [locked, setLocked] = useState<ReadonlySet<string>>(new Set())
  const sig = `${work.paused ? 'p' : ''}|${work.rows.map((r) => `${r.id}:${r.state}`).join(',')}`
  useEffect(() => setLocked(new Set()), [sig])
  const press = async (a: RoomRowAction, title: string) => {
    const key = actionKey(a)
    if (locked.has(key)) return
    setLocked((cur) => new Set(cur).add(key))
    const ok = await doAction(a, title)
    // 담당 고르기는 창을 닫으면 다시 누를 수 있어야 한다
    if (!ok || a.kind === 'pickAssignee')
      setLocked((cur) => {
        const next = new Set(cur)
        next.delete(key)
        return next
      })
  }
  return { isLocked: (a: RoomRowAction) => locked.has(actionKey(a)), press }
}

/** 카드 안 보조 버튼(작은 알약) */
function ActionPill({ action, isLocked, onPress }: { action: RoomRowAction; isLocked: boolean; onPress: () => void }) {
  const Icon = ACTION_ICON[action.kind]
  return (
    <Button type="button" size="sm" variant="secondary" disabled={isLocked} aria-busy={isLocked || undefined} onClick={onPress} className="w-fit">
      <Icon />
      {t(ACTION_LABEL[action.kind])}
    </Button>
  )
}

/**
 * [멈추기](기획 전체 — 업무 보드 '기획 전체 멈추기'와 같은 stopTask)·[그만두기](quitPlan) 누르기.
 * 누르면 잠그고, 실패하면 풀고, 성공하면 기획 상태가 바뀔 때까지 잠가 둔다 (useActionLock과 같은 방식)
 */
const UNLOCK_MS = 5000
function usePlanControls(work: RoomWork) {
  const [busy, setBusy] = useState<'stop' | 'quit' | null>(null)
  useEffect(() => setBusy(null), [work.taskId, work.canStop, !!work.paused])
  const run = async (kind: 'stop' | 'quit') => {
    if (busy) return
    setBusy(kind)
    const ok = await runWork(work.title, () => (kind === 'stop' ? window.office.stopTask(work.taskId) : window.office.quitPlan(work.taskId)).then(() => true))
    if (!ok) return setBusy(null)
    showToast({ kind: 'ok', title: t(kind === 'stop' ? 'talk.work.toastStopped' : 'talk.work.toastQuit'), desc: work.title })
    // 본체가 할 일이 없어 상태가 그대로면(화면이 낡았던 경우) 버튼이 잠긴 채 남지 않게 잠시 뒤 푼다
    setTimeout(() => setBusy(null), UNLOCK_MS)
  }
  return { busy, stop: () => void run('stop'), quit: () => void run('quit') }
}

/** 이 방 말풍선 가운데 아직 기다리는 결재·질문 수 */
export function useRoomPendingCount(room: string | undefined): number {
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const pending = new Set(staff.flatMap((s) => s.approvals.map((a) => a.id)))
    const k = roomKey(room)
    return chat.filter((m) => roomKey(m.room) === k && m.approval && pending.has(m.approval.id)).length
  }, [chat, staff, room])
}

/** 업무 줄 목록 (오른쪽 칸·요약 줄 펼침 공용). onView: 대화 속 메시지로 갈 때 — 완료 보고 [보기]·개요의 원래 요청 (요약 줄 펼침은 접어 말풍선이 가리지 않게) */
function WorkRows({ room, work, rows, onView }: { room: string | undefined; work: RoomWork; rows: RoomTaskRow[]; onView?: () => void }) {
  const staff = useOffice((s) => s.staff)
  const nameOf = (id: string | null) => (id ? staff.find((x) => x.id === id)?.name : undefined)
  const { isLocked, press } = useActionLock(work)
  const controls = usePlanControls(work)
  const [dialog, setDialog] = useState<'overview' | 'quit' | null>(null)
  return (
    <>
      {work.paused && (
        <div role="status" className="bg-wait-bg mx-3 mt-1 mb-2 flex min-w-0 flex-col items-start gap-2 rounded-(--r-in) px-3 py-2.5">
          <span className="flex min-w-0 items-start gap-1.5">
            <CircleAlertIcon aria-hidden className="text-wait mt-0.5 size-4 shrink-0" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <b className="text-sm leading-5 max-md:text-base">{t('talk.work.paused')}</b>
              <span className="text-muted-foreground line-clamp-2 text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{work.paused.reason ? (limitReasonText(work.paused.reason) ?? work.paused.reason) : t('talk.work.pausedNoReason')}</span>
            </span>
          </span>
          {/* 멈춘 기획: [이어서 진행]·[그만두기] (대표 결정 12-05 B안 — 멈춤 줄마다 따로 '다시 시도'는 두지 않는다) */}
          <span className="flex flex-wrap gap-1.5">
            {/* 둘 중 하나를 누르는 중이면 다른 쪽도 잠근다 (이어서 진행 직후 그만두기가 겹치지 않게) */}
            <ActionPill action={work.paused.action} isLocked={isLocked(work.paused.action) || !!controls.busy} onPress={() => void press(work.paused!.action, work.title)} />
            <Button type="button" size="sm" variant="secondary" disabled={!!controls.busy || isLocked(work.paused.action)} aria-busy={controls.busy === 'quit' || undefined} onClick={() => setDialog('quit')} className="text-err w-fit">
              <SquareIcon />
              {t('talk.work.quit')}
            </Button>
          </span>
        </div>
      )}
      <div className="flex min-w-0 flex-col items-start gap-2 px-4 pt-1 pb-3">
        <span className="flex min-w-0 items-start gap-2">
          <FileTextIcon className="text-primary mt-0.5 size-[18px] shrink-0" />
          <b className="line-clamp-2 min-w-0 text-sm leading-5 [overflow-wrap:anywhere] max-md:text-base">{work.title}</b>
        </span>
        {work.isQuit && <QuitChip />}
        <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('overview')} className="w-fit">
          <InfoIcon />
          {t('talk.work.overview')}
        </Button>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="border-line flex min-w-0 items-start gap-2.5 border-t px-4 py-2.5">
          <Dot state={r.state} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] max-md:text-base">{r.isReport ? t('talk.work.report') : r.title}</b>
            <span className="text-muted-foreground text-xs leading-[18px] max-md:text-sm">
              {[nameOf(r.assigneeId) ?? r.assigneeName ?? t('talk.work.noOne'), t(r.action?.kind === 'releaseHold' ? 'talk.work.held' : r.review ? 'talk.work.reportReview' : STATE_TEXT[r.state])].join(' · ')}
            </span>
            {r.review && <ReviewPills room={room} work={work} review={r.review} onView={onView} />}
            {r.action && (
              <span className="pt-1">
                <ActionPill action={r.action} isLocked={isLocked(r.action)} onPress={() => void press(r.action!, r.title)} />
              </span>
            )}
          </span>
        </div>
      ))}
      {/* 아래 버튼 줄: 진행 중인 기획이면 [멈추기]가 늘 보인다 (대표 결정 12-05 B안) */}
      {work.canStop && (
        <div className="border-line flex flex-wrap gap-1.5 border-t px-4 py-2.5">
          <Button type="button" size="sm" variant="secondary" disabled={controls.busy === 'stop'} aria-busy={controls.busy === 'stop' || undefined} onClick={controls.stop} className="w-fit">
            <PauseIcon />
            {t('talk.work.stop')}
          </Button>
        </div>
      )}
      <OverviewDialog work={work} open={dialog === 'overview'} onClose={() => setDialog(null)} onLeave={onView} />
      <QuitDialog open={dialog === 'quit'} onClose={() => setDialog(null)} onConfirm={controls.quit} />
    </>
  )
}

/**
 * 대화 속 완료 보고 메시지 id: 카드에 적힌 '취합 뒤 리더의 마지막 보고'가 먼저.
 * 없으면(그 기록 전 데이터) 불러온 방 메시지에서 이 업무에 이어진 보고나, since 뒤 리더가 올린 보고 가운데 마지막
 */
function useReportMessage(room: string | undefined, work: RoomWork | null) {
  const row = work?.rows.find((r) => r.isReport)
  const since = row?.review?.since
  const leaderId = row?.assigneeId
  return useOffice((s) => {
    if (!work) return undefined
    if (work.reportChatId !== undefined) return work.reportChatId
    const taskId = work.taskId
    const k = roomKey(room)
    const isLeaderReport = (m: (typeof s.chat)[number]) => since !== undefined && !!leaderId && m.from === leaderId && m.ts >= since
    // 중간 보고·답은 빼고 (종류가 없는 옛 보고는 예전처럼 본다)
    return s.chat.findLast((m) => roomKey(m.room) === k && m.isReport && (m.reportKind ?? 'final') === 'final' && (m.taskId === taskId || isLeaderReport(m)))?.id
  })
}

/** 확인 대기 완료 보고 줄의 [보기](그 보고 말풍선으로 이동·강조)·[확인](업무 보드 검토 승인과 같은 길로 완료) */
function ReviewPills({ room, work, review, onView }: { room: string | undefined; work: RoomWork; review: NonNullable<RoomTaskRow['review']>; onView?: () => void }) {
  const reportId = useReportMessage(room, work)
  const [isBusy, setIsBusy] = useState(false)
  const confirm = async () => {
    const task = useOffice.getState().tasks.find((x) => x.id === review.taskId)
    if (!task || isBusy) return
    setIsBusy(true)
    // 성공하면 줄이 '완료'로 바뀌며 이 버튼이 사라진다 — 실패할 때만 다시 누를 수 있게
    if (!(await markReviewed(task))) setIsBusy(false)
  }
  return (
    <span className="flex flex-wrap gap-1.5 pt-1">
      {reportId !== undefined && (
        <Button type="button" size="sm" variant="secondary" onClick={() => (onView?.(), void goToMessage(reportId))} className="w-fit">
          <EyeIcon />
          {t('talk.work.view')}
        </Button>
      )}
      <Button type="button" size="sm" variant="secondary" disabled={isBusy} aria-busy={isBusy || undefined} onClick={() => void confirm()} className="w-fit">
        <CheckIcon />
        {t('talk.work.confirm')}
      </Button>
    </span>
  )
}

/** 대화 폭 1100+ 오른쪽 칸: '이 방의 업무' + 띠 아래 '이 방의 직원' */
export function ChatRoomAside({ room: info, className }: { room: RoomInfo | undefined; className?: string }) {
  const room = info?.room
  const work = useRoomWork(room)
  const people = useRoomStaff(info)
  const setView = useOffice((s) => s.setView)
  const [isAll, setIsAll] = useState(false)
  const reportId = useReportMessage(room, work)
  const rows = work ? (isAll ? work.rows : work.rows.slice(0, ROWS_MAX)) : []
  return (
    <Pane as="aside" label={t('talk.work.title')} className={cn('flex min-h-0 flex-col overflow-y-auto', className)}>
      <PaneHead title={t('talk.work.title')} right={work && work.rows.length > ROWS_MAX && !isAll ? <span className="text-muted-foreground text-xs">{t('talk.work.shown', { total: work.rows.length, count: ROWS_MAX })}</span> : undefined} />
      {work ? <WorkRows room={room} work={work} rows={rows} /> : <p className="text-muted-foreground m-0 px-4 pt-2 pb-4 text-sm">{t('talk.work.empty')}</p>}
      <div className="border-line flex flex-col items-start border-t px-4 pt-2 pb-3">
        {work && work.rows.length > ROWS_MAX && <MoreLink onClick={() => setIsAll((v) => !v)}>{isAll ? t('talk.list.less') : t('talk.work.all', { count: work.rows.length })}</MoreLink>}
        {reportId !== undefined && (
          <MoreLink onClick={() => void goToMessage(reportId)}>
            <MessageSquareIcon className="size-4" />
            {t('talk.work.toReport')}
          </MoreLink>
        )}
        <MoreLink onClick={() => setView('inbox')}>{t('talk.work.inbox')}</MoreLink>
      </div>
      <RoomPeople room={info} people={people} />
    </Pane>
  )
}

/** 방 머리 밑 진행 요약 줄 (대화 폭 1100 미만) — 기다리는 결재·멈춘 일이 있으면 노랑, 아니면 흰색. 누르면 '이 방의 업무'와 '이 방의 직원'을 펼친다 */
export function RoomSummaryLine({ room: info }: { room: RoomInfo | undefined }) {
  const room = info?.room
  const work = useRoomWork(room)
  const people = useRoomStaff(info)
  const pending = useRoomPendingCount(room)
  const [isOpen, setIsOpen] = useState(false)
  // 업무가 없어도 직원이 있으면 펼칠 수 있다
  const canOpen = !!work || people.length > 0
  const failed = work?.counts.failed ?? 0
  const isPaused = !!work?.paused
  // 완료 보고가 올라와 대표 확인을 기다리면 진행 중이 아니라 '확인 대기' (노랑)
  const isReportReview = !!work?.rows.some((r) => r.review)
  const isCalm = pending === 0 && failed === 0 && !isPaused && !isReportReview
  const working = work ? work.counts.working + work.counts.review : 0
  const total = work?.rows.filter((r) => !r.isReport).length ?? 0
  const done = work?.rows.filter((r) => !r.isReport && r.state === 'done').length ?? 0
  const text = !work
    ? pending > 0
      ? t('talk.sum.waitOnly', { count: pending })
      : t('talk.sum.none')
    : [
        work.title,
        pending > 0 ? t('talk.sum.wait', { count: pending }) : null,
        isPaused ? t('talk.sum.paused') : null,
        isReportReview ? t('talk.sum.reportReview') : null,
        failed > 0 ? t('talk.sum.failed', { count: failed }) : null,
        isCalm && work.isQuit ? t('common.quit') : null,
        isCalm && !work.isQuit && total > 0 && done === total ? t('talk.sum.allDone') : null,
        isCalm && !work.isQuit && !(total > 0 && done === total) ? t('talk.sum.working', { count: working }) : null,
        isCalm && !work.isQuit && !(total > 0 && done === total) ? t('talk.sum.noWait') : null,
      ]
        .filter(Boolean)
        .join(' · ')
  return (
    <div className="@min-[1100px]/chat:hidden">
      <button
        type="button"
        aria-expanded={canOpen ? isOpen : undefined}
        onClick={() => canOpen && setIsOpen((v) => !v)}
        className={cn('border-line flex w-full min-w-0 items-center gap-1.5 border-b px-4 py-2 text-left text-[13px] leading-5 font-bold max-md:min-h-12 max-md:text-sm', isCalm ? 'bg-surface' : 'bg-wait-bg')}
      >
        <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
        {canOpen && <ChevronDownIcon className={cn('size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />}
      </button>
      {isOpen && canOpen && (
        <div className="border-line max-h-[min(60vh,28rem)] overflow-y-auto border-b pt-2">
          {work && <WorkRows room={room} work={work} rows={work.rows} onView={() => setIsOpen(false)} />}
          <RoomPeople room={info} people={people} />
        </div>
      )}
    </div>
  )
}
