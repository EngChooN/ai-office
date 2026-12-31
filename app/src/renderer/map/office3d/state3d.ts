// 실제 직원 상태 → 사무실에서 있을 곳. 판단 순서는 앱의 상태 표시(staffTone)와 같다: 확인 필요 → 문제 → 일하는 중 → 쉬는 중.
// 회의에 들어간 직원은 회의실로 모이지만, 대표를 기다리는 표시(ask)는 그대로 머리 위에 뜬다.
// 테스트: scripts/office3d.test.mts
import { isAwaitingTeam } from '../../../shared/delegation.ts'
import type { Meeting, Staff } from '../../../shared/types.ts'
import type { Floor3d, Room3d } from './plan3d.ts'

export type Act3d = 'work' | 'wait' | 'stop' | 'rest' | 'meet' | 'off'
export type Mark3d = 'ask' | 'stop' | null

type StaffIn = Pick<Staff, 'id' | 'status' | 'approvals' | 'progress' | 'awaitingTeam' | 'backgroundWaiting'>
type MeetingIn = Pick<Meeting, 'status' | 'participantIds'>

const isLive = (m: MeetingIn) => m.status === 'running' || m.status === 'waiting'

export function actOf(s: StaffIn, meetings: readonly MeetingIn[]): { act: Act3d; mark: Mark3d } {
  const isAsking = s.approvals.length > 0 || s.status === 'waiting'
  const isStuck = !isAsking && (s.status === 'error' || s.progress?.state === 'error')
  const mark: Mark3d = isAsking ? 'ask' : isStuck ? 'stop' : null
  if (meetings.some((m) => isLive(m) && m.participantIds.includes(s.id))) return { act: 'meet', mark }
  if (isAsking) return { act: 'wait', mark }
  if (isStuck) return { act: 'stop', mark }
  if (s.status === 'working' || s.status === 'netWait' || isAwaitingTeam(s)) return { act: 'work', mark }
  return { act: s.status === 'offline' ? 'off' : 'rest', mark }
}

const REST_KINDS = ['lounge', 'cafe', 'play', 'gym', 'garden', 'sky', 'studio', 'nap', 'archive'] as const

/** 쉬는 직원이 갈 방: 같은 층의 쉬는 방들에 나눠 가고, 없으면 로비. 없으면 제 방에 남는다 (층은 옮기지 않고, 공사 중인 방은 피한다) */
export function restRoomOf(f: Floor3d, index: number): Room3d | null {
  const rooms = REST_KINDS.flatMap((k) => f.rooms.filter((r) => r.kind === k && !r.site))
  if (rooms.length) return rooms[index % rooms.length]
  return f.rooms.find((r) => r.kind === 'lobby') ?? null
}

/** 그 직원이 지금 있어야 할 방. 대표실은 1층에만 있어 위층 직원은 제 자리에서 손을 들고 기다린다 */
export function roomFor(f: Floor3d, staffId: string, act: Act3d, index: number): Room3d | null {
  const home = f.rooms.find((r) => r.staffIds.includes(staffId)) ?? null
  if (act === 'meet') return f.rooms.find((r) => r.kind === 'meet') ?? home
  if (act === 'wait') return f.rooms.find((r) => r.kind === 'boss') ?? home
  if (act === 'rest') return restRoomOf(f, index) ?? home
  return home
}

/** 사무실 설정의 근무시간 밖인지 — 일이 없는 직원은 퇴근한 것으로 보인다 (예전 사무실과 같은 규칙) */
export function isOffHours(wh: { isEnabled: boolean; start: string; end: string }, now: Date): boolean {
  if (!wh.isEnabled) return false
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return wh.start <= wh.end ? hhmm < wh.start || hhmm >= wh.end : hhmm < wh.start && hhmm >= wh.end
}
