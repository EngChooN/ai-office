import { useMemo, useState } from 'react'
import { CheckIcon, ChevronDownIcon, FileTextIcon, HourglassIcon, MessageSquareIcon, PlayIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { labRoomId, roomLabs } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { roomWork, type RoomTaskRow, type RoomTaskState, type RoomWork } from '@shared/roomWork'
import { t, type TKey } from '@shared/i18n'
import { goToMessage } from './ChatExtras'
import { MoreLink, Pane, PaneHead } from './talkKit'

// 대화방 '이 방의 업무'(1400+ 오른쪽 280 칸)와 진행 요약 줄(그 아래 폭에서 방 머리 밑) — 시안 chat.js aside·chat-sum.
// 무엇을 '방의 지금 업무'로 고르는지는 shared/roomWork.ts

/** 오른쪽 칸에 펼쳐 두는 줄 수 — 넘으면 '하위 업무 모두 보기 n개 ›' */
const ROWS_MAX = 8

const STATE_TEXT: Record<RoomTaskState, TKey> = {
  done: 'talk.work.done',
  working: 'talk.work.working',
  review: 'talk.work.review',
  waiting: 'talk.work.waiting',
  failed: 'talk.work.failed',
  queued: 'talk.work.queued',
  planned: 'talk.work.planned',
}

/** 줄 앞 점: 완료 초록 · 진행 파랑 · 기다림 노랑 · 멈춤 빨강 · 시작 전 회색 */
function Dot({ state }: { state: RoomTaskState }) {
  const base = 'mt-px inline-flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-extrabold'
  if (state === 'done') return <span className={cn(base, 'bg-ok text-surface')}><CheckIcon className="size-3.5" strokeWidth={3} /></span>
  if (state === 'working' || state === 'review') return <span className={cn(base, 'bg-sel text-primary-press')}><PlayIcon className="size-3 fill-current" /></span>
  if (state === 'waiting') return <span className={cn(base, 'bg-wait-bg text-wait')}><HourglassIcon className="size-3.5" /></span>
  if (state === 'failed') return <span className={cn(base, 'bg-err-bg text-err')}>!</span>
  return <span className={cn(base, 'bg-surface-2 text-muted-foreground')}>·</span>
}

/** 이 방의 지금 업무 (없으면 null) */
export function useRoomWork(room: string | undefined): RoomWork | null {
  const tasks = useOffice((s) => s.tasks)
  const labs = useOffice((s) => s.labs)
  return useMemo(() => {
    const labRooms = new Set(roomLabs(labs).map((l) => l.id))
    return roomWork(room, tasks, (id) => (labRooms.has(id) ? labRoomId(id) : undefined))
  }, [room, tasks, labs])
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

/** 업무 줄 목록 (오른쪽 칸·요약 줄 펼침 공용) */
function WorkRows({ work, rows }: { work: RoomWork; rows: RoomTaskRow[] }) {
  const staff = useOffice((s) => s.staff)
  const nameOf = (id: string | null) => (id ? staff.find((x) => x.id === id)?.name : undefined)
  return (
    <>
      <div className="flex min-w-0 items-start gap-2 px-4 pt-1 pb-3">
        <FileTextIcon className="text-primary mt-0.5 size-[18px] shrink-0" />
        <b className="line-clamp-2 min-w-0 text-sm leading-5 [overflow-wrap:anywhere] max-md:text-base">{work.title}</b>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="border-line flex min-w-0 items-start gap-2.5 border-t px-4 py-2.5">
          <Dot state={r.state} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] max-md:text-base">{r.isReport ? t('talk.work.report') : r.title}</b>
            <span className="text-muted-foreground text-xs leading-[18px] max-md:text-sm">
              {[nameOf(r.assigneeId) ?? r.assigneeName ?? t('talk.work.noOne'), t(STATE_TEXT[r.state])].join(' · ')}
            </span>
          </span>
        </div>
      ))}
    </>
  )
}

/** 대화 속 종합 보고(이 업무의 보고 말풍선) — 있으면 그 메시지 id */
function useReportMessage(room: string | undefined, taskId: string | undefined) {
  return useOffice((s) => {
    if (!taskId) return undefined
    const k = roomKey(room)
    return s.chat.findLast((m) => roomKey(m.room) === k && m.isReport && m.taskId === taskId)?.id
  })
}

/** 1400+ 오른쪽 칸 '이 방의 업무' */
export function ChatRoomAside({ room, className }: { room: string | undefined; className?: string }) {
  const work = useRoomWork(room)
  const setView = useOffice((s) => s.setView)
  const [isAll, setIsAll] = useState(false)
  const reportId = useReportMessage(room, work?.taskId)
  const rows = work ? (isAll ? work.rows : work.rows.slice(0, ROWS_MAX)) : []
  return (
    <Pane as="aside" label={t('talk.work.title')} className={cn('flex min-h-0 flex-col overflow-y-auto', className)}>
      <PaneHead title={t('talk.work.title')} right={work && work.rows.length > ROWS_MAX && !isAll ? <span className="text-muted-foreground text-xs">{t('talk.work.shown', { total: work.rows.length, count: ROWS_MAX })}</span> : undefined} />
      {work ? <WorkRows work={work} rows={rows} /> : <p className="text-muted-foreground m-0 px-4 pt-2 pb-4 text-sm">{t('talk.work.empty')}</p>}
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
    </Pane>
  )
}

/** 방 머리 밑 진행 요약 줄 (1400 미만) — 기다리는 결재·멈춘 일이 있으면 노랑, 아니면 흰색. 누르면 '이 방의 업무'를 펼친다 */
export function RoomSummaryLine({ room }: { room: string | undefined }) {
  const work = useRoomWork(room)
  const pending = useRoomPendingCount(room)
  const [isOpen, setIsOpen] = useState(false)
  const failed = work?.counts.failed ?? 0
  const isCalm = pending === 0 && failed === 0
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
        failed > 0 ? t('talk.sum.failed', { count: failed }) : null,
        isCalm && total > 0 && done === total ? t('talk.sum.allDone') : null,
        isCalm && !(total > 0 && done === total) ? t('talk.sum.working', { count: working }) : null,
        isCalm && !(total > 0 && done === total) ? t('talk.sum.noWait') : null,
      ]
        .filter(Boolean)
        .join(' · ')
  return (
    <div className="min-[1400px]:hidden">
      <button
        type="button"
        aria-expanded={work ? isOpen : undefined}
        onClick={() => work && setIsOpen((v) => !v)}
        className={cn('border-line flex w-full min-w-0 items-center gap-1.5 border-b px-4 py-2 text-left text-[13px] leading-5 font-bold max-md:min-h-12 max-md:text-sm', isCalm ? 'bg-surface' : 'bg-wait-bg')}
      >
        <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
        {work && <ChevronDownIcon className={cn('size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />}
      </button>
      {isOpen && work && (
        <div className="border-line max-h-72 overflow-y-auto border-b pt-2">
          <WorkRows work={work} rows={work.rows} />
        </div>
      )}
    </div>
  )
}
