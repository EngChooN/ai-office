// 데스크톱 단체방의 왼쪽 방 목록 설정·키 이동과 상단 직원 줄 요약 — 화면 없이 시험할 수 있게 순수 함수로 둔다
import type { Staff } from './types.ts'
import { isAwaitingTeam } from './delegation.ts'

/** 사람이 고른 방 목록 모양: 자동(펼침) / 펼친 채 고정 / 직접 접음 */
export type RoomListPref = 'auto' | 'open' | 'rail'

/** 상단 직원 줄의 'N명 · M명 일하는 중' — people은 이미 방 규칙대로 거른 사람(전체 방은 일하는 중·확인 필요·오류만) */
export function summarizeRoomPeople(people: readonly Pick<Staff, 'status' | 'awaitingTeam'>[]) {
  // 팀원 일을 기다리는 리더도 일하는 중으로 센다 (대시보드 요약과 같은 기준)
  return { total: people.length, working: people.filter((p) => p.status === 'working' || isAwaitingTeam(p)).length }
}

/** 방 목록 ↑↓ 키: 다음에 초점을 줄 칸 (끝에서 멈추고 돌지 않는다). 그 밖의 키·빈 목록은 null */
export function nextFocusIndex(index: number, length: number, key: string): number | null {
  if (length <= 0) return null
  if (key === 'ArrowDown') return Math.min(index < 0 ? 0 : index + 1, length - 1)
  if (key === 'ArrowUp') return Math.max(index < 0 ? 0 : index - 1, 0)
  if (key === 'Home') return 0
  if (key === 'End') return length - 1
  return null
}
