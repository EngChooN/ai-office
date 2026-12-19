// 단체방 중간 보고 카드의 [검토 완료] 버튼: 보일지·처리됨 표시를 메시지가 아니라 카드 상태로 판단한다 (12-19 대표 요청)
import { reportKindOf, type ChatMessage, type Task } from './types.ts'

/** ask: [검토 완료] 버튼 · done: '검토 완료 · 시각' 한 줄 · null: 아무것도 안 보임 */
export type StepReviewState = 'ask' | 'done' | null

/**
 * 중간 보고(m)와 그 카드(task)로 검토 버튼 상태를 정한다.
 * - 카드의 마지막 보고일 때만 (다시 요청으로 밀려난 옛 보고엔 안 붙임). reportChat이 없는 옛 카드는 담당이 올린 보고면 통과
 * - 검토 대기면 ask, 검토를 거쳐 끝났으면 done (결재함에서 눌러도 여기에 반영). 자동 통과(검토 이력 없음)는 null
 * - 연습·읽기 전용 방은 버튼을 숨긴다 (처리됨 표시는 읽기 전용이어도 보인다)
 */
export function stepReviewStateOf(
  m: Pick<ChatMessage, 'id' | 'from' | 'isReport' | 'reportKind' | 'taskId' | 'isPractice'>,
  task: Pick<Task, 'status' | 'history' | 'reportChat' | 'assigneeId'> | undefined,
  isReadOnly = false,
): StepReviewState {
  if (!task || m.isPractice || reportKindOf(m) !== 'step') return null
  const isLatest = task.reportChat ? task.reportChat.chatId === m.id : m.from === task.assigneeId
  if (!isLatest) return null
  if (task.status === 'review') return isReadOnly ? null : 'ask'
  if (task.status === 'done' && task.history?.some((h) => h.state === 'review')) return 'done'
  return null
}

/** 검토 완료 시각: 단계 기록의 마지막 '완료' (기록이 없는 옛 카드는 마지막으로 바뀐 때) */
export function reviewedAtOf(task: Pick<Task, 'history' | 'updatedAt'>): number {
  return task.history?.findLast((h) => h.state === 'done')?.at ?? task.updatedAt
}
