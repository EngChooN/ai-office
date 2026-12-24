// 하위 업무 줄 '보고로 가기': 카드를 끝내며 올린 보고 말풍선 고르기 (office.findTaskReport)
import type { ChatMessage, Task } from '../shared/types'

/** 카드가 적히지 않은 옛 보고를 시각으로 찾을 때 끝난 시각 앞뒤로 볼 폭 */
export const REPORT_NEAR_MS = 30 * 60_000

/** 단계 결과로 볼 보고 — 착수 보고·보통 답은 뺀다 (종류가 없는 옛 보고는 본다) */
const isResult = (m: ChatMessage) => m.isReport === true && m.reportKind !== 'start' && m.reportKind !== 'reply'

/** 카드가 끝난(검토·완료로 간) 마지막 시각 — 기록이 없는 옛 카드는 마지막으로 바뀐 때 */
export function doneAtOf(task: Pick<Task, 'history' | 'updatedAt'>): number {
  return task.history?.findLast((h) => h.state === 'review' || h.state === 'done')?.at ?? task.updatedAt
}

/**
 * 카드에 이어진 보고(linked, taskId가 이 카드)에서 담당이 올린 마지막 결과 보고 → 누가 올렸든 마지막 결과 보고.
 * 없으면 담당이 끝난 시각 무렵 올린, 카드가 적히지 않은 보고(near) 중 시각이 가장 가까운 것 (같은 방이 먼저)
 */
export function pickTaskReport(input: { assigneeId: string | null; doneAt: number; room: string; linked: readonly ChatMessage[]; near: readonly ChatMessage[] }): ChatMessage | undefined {
  const { assigneeId, doneAt, room, linked, near } = input
  const latest = (list: readonly ChatMessage[]) => list.reduce<ChatMessage | undefined>((a, m) => (!a || m.id > a.id ? m : a), undefined)
  const results = linked.filter(isResult)
  const byLink = latest(results.filter((m) => m.from === assigneeId)) ?? latest(results)
  if (byLink || !assigneeId) return byLink
  // 다른 카드에 이어진 보고는 그 카드의 것이다 (이 카드의 것이면 linked에 있었다)
  const candidates = near.filter((m) => isResult(m) && !m.taskId && m.from === assigneeId && Math.abs(m.ts - doneAt) <= REPORT_NEAR_MS)
  const score = (m: ChatMessage) => [(m.room ?? '') === room ? 0 : 1, Math.abs(m.ts - doneAt)] as const
  return candidates.reduce<ChatMessage | undefined>((a, m) => {
    if (!a) return m
    const [ra, da] = score(a)
    const [rm, dm] = score(m)
    return rm < ra || (rm === ra && dm < da) ? m : a
  }, undefined)
}
