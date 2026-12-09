// 직원 목록(시안 report/a/staff.js) 계산 — 화면 글자 없이 스냅샷 조각만으로 (scripts/staffList.test.mts)
// 목록은 '처리 대기 · 대표 확인 필요'(확인 기다림·문제) → '그 밖의 직원 · 급한 순' 두 구역. 거르기 = 찾기(이름·직무) + 상태 + 팀
import type { Staff, Team } from '../../shared/types.ts'
import { isAwaitingTeam } from '../../shared/delegation.ts'

/** 줄 배지 종류 (시안 ST): 확인 기다림 · 문제 생김 · 일하는 중 · 팀원 일 기다림 · 인터넷 기다림 · 쉬는 중 · 퇴근 */
export type StaffBadgeKind = 'wait' | 'err' | 'work' | 'lead' | 'net' | 'rest' | 'off'

/** 상태 거르기 칸 (요약 줄 숫자와 같은 칸) */
export type StaffStatusFilter = 'all' | 'wait' | 'err' | 'work' | 'rest'

/** 팀 거르기: 전체 · 팀 id · 팀 없음 */
export const TEAM_ALL = ''
export const TEAM_NONE = '-'

type ListStaff = Pick<Staff, 'id' | 'name' | 'role' | 'status' | 'statusSince' | 'awaitingTeam' | 'backgroundWaiting' | 'approvals' | 'teamId'>

export function badgeKindOf(s: Pick<Staff, 'status' | 'awaitingTeam' | 'backgroundWaiting' | 'approvals'>): StaffBadgeKind {
  // 결재가 남아 있으면 상태가 아직 바뀌기 전이라도 확인 기다림
  if (s.status === 'waiting' || (s.approvals.length > 0 && s.status !== 'error')) return 'wait'
  if (s.status === 'error') return 'err'
  if (s.status === 'working') return 'work'
  if (s.status === 'netWait') return 'net'
  // 백그라운드 작업만 기다리는 직원은 그냥 '일하는 중'
  if (isAwaitingTeam(s)) return s.awaitingTeam ? 'lead' : 'work'
  if (s.status === 'offline') return 'off'
  return 'rest'
}

/** 대표가 무언가 해야 하는 직원 (목록 맨 위 '처리 대기' 구역) */
export const needsYou = (s: Pick<Staff, 'status' | 'awaitingTeam' | 'approvals'>): boolean => {
  const k = badgeKindOf(s)
  return k === 'wait' || k === 'err'
}

/** 요약 줄·상태 거르기 칸: 일하는 중에는 팀원 기다리는 리더·인터넷 기다림도 넣는다(하던 일을 쥐고 있다). 퇴근은 쉬는 중 */
export function statusFilterOf(s: Pick<Staff, 'status' | 'awaitingTeam' | 'approvals'>): Exclude<StaffStatusFilter, 'all'> {
  const k = badgeKindOf(s)
  if (k === 'wait' || k === 'err') return k
  if (k === 'work' || k === 'lead' || k === 'net') return 'work'
  return 'rest'
}

/** 급한 순 (작을수록 위): 확인 기다림 → 문제 → 일하는 중 → 팀원 일 기다림·인터넷 → 쉬는 중 → 퇴근 */
const RANK: Record<StaffBadgeKind, number> = { wait: 0, err: 1, work: 2, lead: 3, net: 3, rest: 4, off: 5 }

/** 같은 칸 안에서는 오래 기다린(그 상태가 오래된) 직원부터, 같으면 이름 순 */
export function byUrgency(a: ListStaff, b: ListStaff): number {
  return RANK[badgeKindOf(a)] - RANK[badgeKindOf(b)] || (a.statusSince || 0) - (b.statusSince || 0) || a.name.localeCompare(b.name)
}

export interface StaffFilter {
  query: string
  status: StaffStatusFilter
  team: string
}

export const EMPTY_FILTER: StaffFilter = { query: '', status: 'all', team: TEAM_ALL }

export const isFilterOn = (f: StaffFilter) => f.query.trim() !== '' || f.status !== 'all' || f.team !== TEAM_ALL

/** 찾기(이름·직무 — 직무는 보이는 이름 roleText로도) + 상태 + 팀 */
export function matchesStaff(s: ListStaff, f: StaffFilter, roleText = '', teams: readonly Pick<Team, 'id'>[] = []): boolean {
  if (f.status !== 'all' && statusFilterOf(s) !== f.status) return false
  if (f.team === TEAM_NONE) {
    if (s.teamId && teams.some((tm) => tm.id === s.teamId)) return false
  } else if (f.team !== TEAM_ALL && s.teamId !== f.team) return false
  const q = f.query.trim().toLowerCase()
  if (!q) return true
  return [s.name, s.role, roleText].some((x) => x.toLowerCase().includes(q))
}

/** 두 구역으로 나누고 급한 순으로 정렬 (빈 구역도 돌려준다 — 그릴지는 화면이 정한다) */
export function splitStaff<S extends ListStaff>(list: readonly S[]): { need: S[]; rest: S[] } {
  const sorted = [...list].sort(byUrgency)
  return { need: sorted.filter(needsYou), rest: sorted.filter((s) => !needsYou(s)) }
}

/** 요약 줄 숫자 (0인 칸도 있음) */
export function statusCounts(list: readonly Pick<Staff, 'status' | 'awaitingTeam' | 'approvals'>[]): Record<Exclude<StaffStatusFilter, 'all'>, number> {
  const n = { wait: 0, err: 0, work: 0, rest: 0 }
  for (const s of list) n[statusFilterOf(s)]++
  return n
}

/** '그 밖의 직원' 구역은 이만큼 먼저 보이고 '모두 보기 n명 · 다음 m명 ›' */
export const REST_PAGE = 20
/** 이보다 많으면 '많음' 모양(구역 건수·팀 거르기) */
export const MANY_STAFF = 8
