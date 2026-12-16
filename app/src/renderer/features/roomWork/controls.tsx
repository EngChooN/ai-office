import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, CircleMinusIcon, EyeIcon, PlayIcon, RotateCwIcon, UserPlusIcon } from 'lucide-react'
import { shallow } from 'zustand/shallow'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { labRoomId, roomLabs } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { roomWork, roomWorkList, type RoomRowAction, type RoomTaskRow, type RoomTaskState, type RoomWork, type RoomWorkItem, type RoomWorkList } from '@shared/roomWork'
import { t, type TKey } from '@shared/i18n'
import { goToMessage } from '../ChatExtras'
import { markReviewed } from '../work/BoardCard'
import { openAssign, runWork } from '../work/workUi'
import { useQueuedIds } from '../work/parts'

// '이 방의 업무'(49절 A안) 옆 칸·폰 시트가 같이 쓰는 데이터 고리와 버튼 — 목록(RoomWorkListView)·상세(RoomWorkDetail)·ChatRoomAside

/** 줄 상태 글 (목록·하위 업무 줄) — 맨 위 업무의 'review'는 완료 보고 확인 기다림 */
export const STATE_TEXT: Record<RoomTaskState, TKey> = {
  done: 'talk.work.done',
  quit: 'common.quit',
  working: 'talk.work.working',
  waitTurn: 'talk.work.waitTurn',
  review: 'talk.work.review',
  waiting: 'talk.work.waiting',
  failed: 'talk.work.failed',
  queued: 'talk.work.queued',
  planned: 'talk.work.planned',
}
/** 맨 위 업무(목록 줄·상세 머리)의 상태 글 — 검토는 '확인 기다림' (시안 a.html) */
export const topStateText = (s: RoomTaskState, isLong = false) => t(s === 'review' ? (isLong ? 'rh.aside.state.reviewLong' : 'rh.aside.state.review') : STATE_TEXT[s])

/** 대표가 [그만두기]로 닫은 기획 — 완료(초록 체크)와 구별되는 회색 표시 */
export function QuitChip() {
  return (
    <span className="bg-surface-2 text-muted-foreground inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs leading-[18px] font-bold max-md:text-sm">
      <CircleMinusIcon className="size-3.5" />
      {t('common.quit')}
    </span>
  )
}

/** 랩 id → 방이 있는 랩이면 그 방 값 (cardRoom과 같은 규칙) */
function useLabRoom() {
  const labs = useOffice((s) => s.labs)
  return useMemo(() => {
    const labRooms = new Set(roomLabs(labs).map((l) => l.id))
    return (id: string) => (labRooms.has(id) ? labRoomId(id) : undefined)
  }, [labs])
}

/** 한도 보류 중인 카드 id */
function useHeldIds() {
  const held = useOffice((s) => s.planHold?.items)
  return useMemo(() => new Set((held ?? []).flatMap((h) => (h.kind === 'task' ? [h.id] : []))), [held])
}

/** 이 방의 지금 기획 업무 (없으면 null) — 요약 줄의 '기획 멈춤' 표시 */
export function useRoomWork(room: string | undefined): RoomWork | null {
  const tasks = useOffice((s) => s.tasks)
  const labRoom = useLabRoom()
  const heldIds = useHeldIds()
  const queued = useQueuedIds()
  return useMemo(() => roomWork(room, tasks, labRoom, Date.now(), heldIds, queued), [room, tasks, labRoom, heldIds, queued])
}

/** 이 방의 업무 목록 (지금 하는 일 + 지난 업무 30일, pastAll이면 전부) */
export function useRoomWorkList(room: string | undefined, pastAll = false): RoomWorkList {
  const tasks = useOffice((s) => s.tasks)
  const labRoom = useLabRoom()
  const queued = useQueuedIds()
  // 카드 하나가 바뀌어도 목록은 새로 계산된다 — 내용이 같은 줄은 지난 객체를 그대로 넘겨 memo 줄(RoomWorkListView)이 다시 그려지지 않게
  const prevRef = useRef<ReadonlyMap<string, RoomWorkItem>>(new Map())
  return useMemo(() => {
    const next = roomWorkList(room, tasks, labRoom, Date.now(), { pastAll, queued })
    const prev = prevRef.current
    const keep = (it: RoomWorkItem) => {
      const old = prev.get(it.taskId)
      return old && sameItem(old, it) ? old : it
    }
    const current = next.current.map(keep)
    const past = next.past.map((g) => ({ ...g, items: g.items.map(keep) }))
    prevRef.current = new Map([...current, ...past.flatMap((g) => g.items)].map((x) => [x.taskId, x]))
    return { ...next, current, past }
  }, [room, tasks, labRoom, pastAll, queued])
}

/** 목록 한 줄이 같은지 — 모든 필드를 얕게, 객체 필드(requests·sub)는 한 단계 더 (필드가 늘어도 빠지지 않게 키를 돈다) */
function sameItem(a: RoomWorkItem, b: RoomWorkItem): boolean {
  const keys = Object.keys(a) as (keyof RoomWorkItem)[]
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((k) => Object.is(a[k], b[k]) || (typeof a[k] === 'object' && typeof b[k] === 'object' && shallow(a[k], b[k])))
}

/**
 * 기획 카드 하나의 하위 업무 줄·버튼(roomWork와 같은 계산). 기획이 아니면 null.
 * roomWork는 방에서 기획 하나만 고르므로, 이 카드 말고 다른 맨 위 카드를 빼고 넘긴다 —
 * 끝난 지 오래된 기획도 고르도록 now를 그 카드가 바뀐 때로 둔다 (now는 '최근 끝남' 판정에만 쓰인다)
 */
export function useTaskRoomWork(room: string | undefined, taskId: string): RoomWork | null {
  const tasks = useOffice((s) => s.tasks)
  const labRoom = useLabRoom()
  const heldIds = useHeldIds()
  const queued = useQueuedIds()
  return useMemo(() => {
    const card = tasks.find((x) => x.id === taskId)
    if (!card?.plan) return null
    const only = tasks.filter((x) => x.parentId || x.id === taskId)
    return roomWork(room, only, labRoom, card.status === 'done' ? card.updatedAt : Date.now(), heldIds, queued)
  }, [room, tasks, labRoom, heldIds, taskId, queued])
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
 * 누른 버튼 잠금: 누르면 바로 잠그고, 실패하면 풀고, 성공하면 sig(업무 상태)가 바뀔 때까지 잠가 둔다
 * (통로가 끝난 뒤 새 상태가 오기 전에 버튼이 잠깐 다시 눌리지 않게)
 */
export function useActionLock(sig: string) {
  const [locked, setLocked] = useState<ReadonlySet<string>>(new Set())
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

/** 기획 업무의 잠금 기준 */
export const workSig = (work: RoomWork) => `${work.paused ? 'p' : ''}|${work.rows.map((r) => `${r.id}:${r.state}`).join(',')}`

/** 카드 안 보조 버튼(작은 알약) */
export function ActionPill({ action, isLocked, onPress }: { action: RoomRowAction; isLocked: boolean; onPress: () => void }) {
  const Icon = ACTION_ICON[action.kind]
  return (
    <Button type="button" size="sm" variant="secondary" disabled={isLocked} aria-busy={isLocked || undefined} onClick={onPress} className="w-fit">
      <Icon />
      {t(ACTION_LABEL[action.kind])}
    </Button>
  )
}

/**
 * [멈추기](stopTask — 기획이면 기획 전체) 누르기. [그만두기]는 51절 확인 창(tidy.tsx runTidy → quitTasks)으로 옮겼다.
 * 누르면 잠그고, 실패하면 풀고, 성공하면 상태가 바뀔 때까지 잠가 둔다 (useActionLock과 같은 방식)
 */
const UNLOCK_MS = 5000
export function useStopControls(taskId: string, title: string, sig: string) {
  const [busy, setBusy] = useState<'stop' | null>(null)
  useEffect(() => setBusy(null), [taskId, sig])
  const stop = async () => {
    if (busy) return
    setBusy('stop')
    const ok = await runWork(title, () => window.office.stopTask(taskId).then(() => true))
    if (!ok) return setBusy(null)
    showToast({ kind: 'ok', title: t('talk.work.toastStopped'), desc: title })
    // 본체가 할 일이 없어 상태가 그대로면(화면이 낡았던 경우) 버튼이 잠긴 채 남지 않게 잠시 뒤 푼다
    setTimeout(() => setBusy(null), UNLOCK_MS)
  }
  return { busy, stop: () => void stop() }
}

/**
 * 대화 속 이 업무의 보고 메시지 id: 기획은 카드에 적힌 '취합 뒤 리더의 마지막 보고'가 먼저.
 * 없으면 불러온 방 메시지에서 이 업무에 이어진 완료 보고(옛 기획은 since 뒤 리더가 올린 보고), 그것도 없으면 isAny일 때 마지막 중간·착수 보고
 */
export function useReportMessage(room: string | undefined, taskId: string, opts: { reportChatId?: number; since?: number; leaderId?: string | null; isAny?: boolean } = {}) {
  const { reportChatId, since, leaderId, isAny } = opts
  return useOffice((s) => {
    if (reportChatId !== undefined) return reportChatId
    const k = roomKey(room)
    const isLeaderReport = (m: (typeof s.chat)[number]) => since !== undefined && !!leaderId && m.from === leaderId && m.ts >= since
    // 중간 보고·답은 빼고 (종류가 없는 옛 보고는 예전처럼 본다)
    const final = s.chat.findLast((m) => roomKey(m.room) === k && m.isReport && (m.reportKind ?? 'final') === 'final' && (m.taskId === taskId || isLeaderReport(m)))?.id
    if (final !== undefined || !isAny) return final
    return s.chat.findLast((m) => roomKey(m.room) === k && m.isReport && m.taskId === taskId && m.reportKind !== 'reply')?.id
  })
}

/** 확인 대기 완료 보고의 [보기](그 보고 말풍선으로 이동·강조)·[확인](업무 보드 검토 승인과 같은 길로 완료) */
export function ReviewPills({ reportId, taskId, onLeave }: { reportId: number | undefined; taskId: string; onLeave?: () => void }) {
  const [isBusy, setIsBusy] = useState(false)
  const confirm = async () => {
    const task = useOffice.getState().tasks.find((x) => x.id === taskId)
    if (!task || isBusy) return
    setIsBusy(true)
    // 성공하면 줄이 '완료'로 바뀌며 이 버튼이 사라진다 — 실패할 때만 다시 누를 수 있게
    if (!(await markReviewed(task))) setIsBusy(false)
  }
  return (
    <span className="flex flex-wrap gap-1.5 pt-1">
      {reportId !== undefined && (
        <Button type="button" size="sm" variant="secondary" onClick={() => (onLeave?.(), void goToMessage(reportId))} className="w-fit">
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

/** 기획의 완료 보고 줄 */
export const reportRowOf = (work: RoomWork): RoomTaskRow | undefined => work.rows.find((r) => r.isReport)
