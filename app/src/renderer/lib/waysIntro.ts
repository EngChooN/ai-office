// '이런 방법도 있어요' 소개 한 장 (기획 docs/plans/onboarding-guide-2.0.md 12절·13-4) — 카드 순서·모드별 장수·[지금 해 보기]가 여는 곳
// 순수 규칙만 둔다 (화면은 features/WaysIntro.tsx, 시험은 scripts/waysIntro.test.mts)
import type { View } from '../store'

/** 업무 연습·회의 연습 예상 시간(분) — 환영 창·연습 고르기·끝 창·도움말·소개 한 장이 같이 쓴다 (13-0 시간 표시 규칙) */
export const PRACTICE_MINUTES = { task: 2, meeting: 1 } as const

export type WayKey = 'chat' | 'memo' | 'ai' | 'tools' | 'secretary' | 'office' | 'staff'

/** PC 카드 순서: 일 시키는 길(W1·W2) → 직원을 똑똑하게(W3·W4) → 쉽게 하는 법(W5) → 보는 재미(W6) */
export const PC_WAYS: readonly WayKey[] = ['chat', 'memo', 'ai', 'tools', 'secretary', 'office']
/** 휴대폰은 3장 — 대화·메모·결과 보기 (12-5) */
export const PHONE_WAYS = ['chat', 'memo', 'results'] as const
export type PhoneWayKey = (typeof PHONE_WAYS)[number]

/** 사무실 모드 카드 순서: 사무실에서 직원을 눌러 시키는 길이 맨 앞 */
export const OFFICE_WAYS: readonly WayKey[] = ['staff', 'chat', 'memo', 'ai', 'tools', 'secretary']

/** 안내를 볼 모드. isOffice: 메뉴판 없는 3D 사무실 */
interface WaysMode {
  isWorkMode: boolean
  isOffice: boolean
}

/** 보여 줄 PC 카드 — 사무실 모드는 사무실용 6장, 업무 모드(사무실 숨김)면 사무실 카드를 뺀 5장 */
export function waysFor({ isWorkMode, isOffice }: WaysMode): WayKey[] {
  if (isOffice) return [...OFFICE_WAYS]
  return PC_WAYS.filter((k) => !(isWorkMode && k === 'office'))
}

/** 도움말 줄 아래 'n가지' — PC·사무실 모드 6, 업무 모드 5, 휴대폰 3 */
export function waysCount({ isPhone, ...mode }: WaysMode & { isPhone: boolean }): number {
  return isPhone ? PHONE_WAYS.length : waysFor(mode).length
}

/** [지금 해 보기]를 누르면 할 일 */
export type WayAction =
  | { kind: 'view'; view: View }
  /** 직원 설정 창 (일하는 방식 칸은 'way') */
  | { kind: 'staffSettings'; staffId: string; section?: 'way' }
  /** 직원이 없어 직원 추가 창부터 (알림 ways.needStaff) */
  | { kind: 'hire' }

/** 직원이 있어야 하는 카드 (W1 대화·W3 AI 고르기·W4 도구와 매뉴얼) — 13-4 */
const NEEDS_STAFF = new Set<WayKey | PhoneWayKey>(['chat', 'ai', 'tools'])

/** 카드가 여는 곳 (12-1 표). firstStaffId: 진짜 직원(연습·임시 직원 제외) 중 첫 사람 */
export function wayAction(key: WayKey | PhoneWayKey, firstStaffId: string | null): WayAction {
  if (NEEDS_STAFF.has(key) && !firstStaffId) return { kind: 'hire' }
  switch (key) {
    case 'chat':
      return { kind: 'view', view: 'chat' }
    case 'memo':
      return { kind: 'view', view: 'memo' }
    case 'ai':
      return { kind: 'staffSettings', staffId: firstStaffId!, section: undefined }
    case 'tools':
      return { kind: 'staffSettings', staffId: firstStaffId!, section: 'way' }
    case 'secretary':
      return { kind: 'view', view: 'secretary' }
    case 'office':
    case 'staff':
      return { kind: 'view', view: 'map' }
    case 'results':
      return { kind: 'view', view: 'gallery' }
  }
}

/** 소개 한 장 아래 '원하면 더 해 보기'의 연습 줄 — 아직 안 해 본 쪽 (둘 다 했거나 둘 다 안 했으면 회의 연습) */
export function otherPractice(completed: readonly string[]): 'task' | 'meeting' {
  return completed.includes('meeting') && !completed.includes('task') ? 'task' : 'meeting'
}
