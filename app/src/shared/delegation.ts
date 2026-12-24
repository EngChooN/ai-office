import type { Staff, StaffStatus, TaskStatus } from './types.ts'

/** 리더가 맡긴 일이 남았는지 볼 재료 (main이 모아 넘긴다) */
export interface DelegationInput {
  leadId: string
  /** 이 리더가 일을 맡길 수 있는 사람(팀원·랩 멤버)과 처리 중인 지시의 출처 */
  members: { id: string; origins: { kind: string; leadId?: string }[] }[]
  tasks: { id: string; assigneeId: string | null; status: TaskStatus; parentId?: string | null; plan?: { isPaused?: boolean } | null; failure?: unknown }[]
  /** 이 리더가 add_task로 팀원에게 직접 배정한 카드 id */
  assignedTaskIds?: readonly string[]
}

/**
 * 맡긴 일이 아직 끝나지 않았다: 팀원이 이 리더의 지시를 처리 중 ·
 * 이 리더 업무의 하위 업무(기획 분배)나 리더가 add_task로 배정한 카드를 팀원이 할 일·진행 중으로 들고 있음(줄 서 있는 카드도 할 일이라 여기서 센다).
 * 대표가 보드에서 팀원에게 직접 준 카드는 리더가 맡긴 일이 아니다 — 세면 그 카드가 남는 동안 리더가 영영 기다리는 중으로 보인다
 */
export function hasOpenDelegation(i: DelegationInput): boolean {
  if (i.members.some((m) => m.origins.some((o) => o.kind === 'delegate' && o.leadId === i.leadId))) return true
  const memberIds = new Set(i.members.map((m) => m.id))
  const leadTasks = new Map(i.tasks.filter((t) => t.assigneeId === i.leadId).map((t) => [t.id, t]))
  const assigned = new Set(i.assignedTaskIds ?? [])
  return i.tasks.some((t) => {
    if (t.assigneeId === null || !memberIds.has(t.assigneeId) || (t.status !== 'todo' && t.status !== 'doing')) return false
    // 실패로 할 일에 돌아온 카드는 아무도 하지 않는다 — 대표·리더가 다시 맡길 때까지 기다리는 일이 아니다
    if (t.status === 'todo' && t.failure) return false
    const parent = t.parentId ? leadTasks.get(t.parentId) : undefined
    if (!parent && !assigned.has(t.id)) return false
    // 멈춘 기획은 다음 일을 시작하지 않는다 — 줄 서 있는 카드는 기다리는 일이 아니다 (진행 중은 그대로)
    return !(parent?.plan?.isPaused && t.status === 'todo' && !assigned.has(t.id))
  })
}

/**
 * 화면용: 자기 차례는 끝났지만(쉬는 중) 맡긴 일을 기다리는 중 — 리더가 맡긴 팀원 일, 또는 띄워 둔 백그라운드 작업(도우미·Bash·Monitor).
 * 책상 그림·직원 카드·패널·집계가 모두 이것 하나로 '일하는 중'으로 본다 (실제 상태 idle은 지시 배정·멘션 정렬·대기 메시지가 그대로 쓴다)
 */
export function isAwaitingTeam(s: Pick<Staff, 'status' | 'awaitingTeam' | 'backgroundWaiting'>): boolean {
  return s.status === 'idle' && (Boolean(s.awaitingTeam) || isAwaitingBackground(s))
}

/** 화면용 '일하는 중': 실제로 일하는 중이거나 맡긴 일을 기다리는 중. 상태 점 색·진행 중 목록·작업 중 수가 이것으로 센다 */
export function isShownWorking(s: Pick<Staff, 'status' | 'awaitingTeam' | 'backgroundWaiting'>): boolean {
  return s.status === 'working' || isAwaitingTeam(s)
}

/** 화면용 상태: 맡긴 일을 기다리는 직원은 'working'으로 (대화방 구성원 정렬처럼 상태 순서로 줄 세울 때) */
export function shownStatusOf(s: Pick<Staff, 'status' | 'awaitingTeam' | 'backgroundWaiting'>): StaffStatus {
  return isShownWorking(s) ? 'working' : s.status
}

/** 화면용: 쉬는 중이지만 백그라운드 작업이 남아 기다리는 중 (문구를 팀원 일과 나눌 때) */
export function isAwaitingBackground(s: Pick<Staff, 'status' | 'backgroundWaiting'>): boolean {
  return s.status === 'idle' && (s.backgroundWaiting ?? 0) > 0
}

type CardOrigin = { kind: string; parentCardId?: string; cardId?: string; taskId?: string }

/**
 * 리더의 카드에서 맡긴 일이 아직 남았나 (대표 지적 12-06 — 맡기자마자 완료 보고가 뜨던 것):
 * 팀원 쪽 받은 일(처리 중·줄 선 지시·인터넷 보관)에 그 카드에서 온 위임이 있거나,
 * 리더 쪽에 아직 처리하지 않은 그 카드의 팀원 보고(이어 받은 지시)가 남았으면 그 카드는 아직 끝난 게 아니다
 */
export function cardAwaitsTeam(cardId: string, memberOrigins: readonly CardOrigin[], leadPending: readonly CardOrigin[]): boolean {
  if (memberOrigins.some((o) => o.kind === 'delegate' && o.parentCardId === cardId)) return true
  return leadPending.some((o) => o.kind !== 'task' && o.kind !== 'delegate' && o.cardId === cardId)
}

/** 리더의 카드에서 맡겨 아직 안 끝난 팀원 일 수 — 중간 보고 '몇/몇 단계'의 남은 몫 */
export function openCardDelegations(cardId: string, memberOrigins: readonly CardOrigin[]): number {
  return memberOrigins.filter((o) => o.kind === 'delegate' && o.parentCardId === cardId).length
}
