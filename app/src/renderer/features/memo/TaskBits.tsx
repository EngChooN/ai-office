// 시킨 일의 상태 그림·상태 한 줄·바로 가기 (memo.md 3-6)
import { CheckIcon, CircleAlertIcon, ClockIcon, HourglassIcon, PauseIcon, PlayIcon, RotateCwIcon } from 'lucide-react'
import { openWorkCard, runWork } from '@/features/work/workUi'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import type { MemoLinkView, MemoState } from '@shared/memo'
import { memoRoomTitle } from './memoRooms'
import { STATE_TONE, type MemoTone } from './memoView'

const STATE_KEY: Record<MemoState, TKey> = {
  waitingTurn: 'memo.state.waitingTurn',
  planReview: 'memo.state.planReview',
  working: 'memo.state.working',
  needsReply: 'memo.state.needsReply',
  review: 'memo.state.review',
  done: 'memo.state.done',
  failed: 'memo.state.failed',
  stopped: 'memo.state.stopped',
}
export const stateLabel = (s: MemoState) => t(STATE_KEY[s])

const ICON: Record<MemoState, typeof CheckIcon> = { waitingTurn: ClockIcon, planReview: HourglassIcon, working: PlayIcon, needsReply: CircleAlertIcon, review: HourglassIcon, done: CheckIcon, failed: CircleAlertIcon, stopped: PauseIcon }
export function StateIcon({ state, className }: { state: MemoState; className?: string }) {
  const Icon = ICON[state]
  return <Icon aria-hidden className={className} strokeWidth={2.6} />
}

/** 상태 그림 바탕·글자색, 왼쪽 색 띠 */
export const TONE_SOFT: Record<MemoTone, string> = {
  ok: 'bg-(--ok-bg) text-(--ok)',
  wait: 'bg-(--wait-bg) text-(--wait)',
  err: 'bg-(--err-bg) text-(--err)',
  info: 'bg-(--sel) text-primary',
  neutral: 'bg-(--fill) text-muted-foreground',
}
export const TONE_BAR: Record<MemoTone, string> = { ok: 'bg-(--ok)', wait: 'bg-(--wait)', err: 'bg-(--err)', info: 'bg-primary', neutral: 'bg-(--text-3)' }
export const toneOf = (v: MemoLinkView): MemoTone => (v.status.state ? STATE_TONE[v.status.state] : 'neutral')

/** '방 제목 · 담당' (3-5 ⑤): 방 제목은 12자 너비까지. 전체 방·없어진 방이면 담당만 */
export function RoomAndStaff({ view: v }: { view: MemoLinkView }) {
  const room = memoRoomTitle(v.room, v.roomName)
  return (
    <>
      {room && <span className="max-w-[12em] min-w-0 shrink-[99] truncate" title={room} data-memo-room>{room}</span>}
      {room && v.staffName && <span aria-hidden>·</span>}
      {/* 좁으면 방 제목이 먼저 줄어든다 — 담당 이름은 그래도 넘칠 때만 */}
      {v.staffName && <span className="min-w-0 shrink truncate">{v.staffName}</span>}
    </>
  )
}

/** 결재함의 그 건으로 — 못 찾으면 결재함을 연다 */
function openReply(v: MemoLinkView) {
  const s = useOffice.getState()
  const all = s.staff.flatMap((x) => x.approvals.map((a) => ({ a, staffId: x.id })))
  // 하위 업무를 맡은 팀원이 물은 것도 이 일의 확인이다
  const ids = new Set([v.link.taskId, ...s.tasks.filter((x) => x.parentId === v.link.taskId).map((x) => x.id)])
  const hit = all.find((x) => x.a.taskId && ids.has(x.a.taskId)) ?? all.find((x) => !x.a.taskId && x.staffId === v.staffId)
  if (hit) s.openApprovalInInbox(hit.a.id)
  else s.setView('inbox')
}

export interface MemoAction {
  label: string
  icon?: typeof CheckIcon
  /** PC에 일을 시킨다 — 끊긴 동안 막는다. 없으면 보러 가기만 한다 (3-11) */
  isWrite?: boolean
  run(): void
}

/** 상태마다 갈 곳 하나 (3-6 표의 '누르면') */
export function mainAction(v: MemoLinkView): MemoAction | null {
  const { taskId } = v.link
  if (v.status.taskGone || !v.status.state) return null
  switch (v.status.state) {
    case 'planReview':
      return { label: t('memo.act.plan'), run: () => useOffice.getState().openPlanInInbox(taskId) }
    case 'needsReply':
      return { label: t('memo.act.reply'), run: () => openReply(v) }
    case 'review':
    case 'done':
      return { label: t('memo.act.report'), run: () => openWorkCard(taskId, 'report') }
    case 'failed':
    case 'stopped':
      return v.staffId ? { label: t('memo.act.retry'), icon: RotateCwIcon, isWrite: true, run: () => void runWork(v.taskTitle ?? t('memo.act.retry'), () => window.office.assignTask(taskId, v.staffId as string)) } : { label: t('memo.act.view'), run: () => openWorkCard(taskId) }
    default:
      return { label: t('memo.act.view'), run: () => openWorkCard(taskId) }
  }
}

export const viewAction = (v: MemoLinkView): MemoAction | null => (v.status.taskGone ? null : { label: t('memo.act.view'), run: () => openWorkCard(v.link.taskId) })
