import type { View } from '@/store'
import type { NavGroupId } from './navGroups'

interface Move {
  from: View
  to: View
  isWorkMode: boolean
  /** 안내·연습이 화면을 옮기는 중 — 실제 화면의 자리를 가리키므로 창으로 돌리지 않는다 */
  isGuide: boolean
  /** 폰 배치처럼 본문을 바꾸는 이동 */
  isDirect: boolean
}
/** 3D 사무실에서 다른 화면으로 가려 할 때: 창으로 띄울지(window) 본문을 바꿀지(page). 테스트: scripts/office3d.test.mts */
export function windowMove(m: Move): 'window' | 'page' | 'none' {
  if (m.from !== 'map' || m.to === 'map') return 'none'
  return m.isWorkMode || m.isGuide || m.isDirect ? 'page' : 'window'
}

/** 기능 칸의 처음 폭: 대화·메모처럼 한 줄로 읽는 화면은 좁게, 표·달력·상점처럼 옆으로 펼치는 화면은 넓게 */
const SLIM_WIDTH = 480
const ROOMY_WIDTH = 640
const ROOMY = new Set<NavGroupId>(['results', 'staff', 'schedule', 'knowhow', 'shop', 'payroll', 'config'])
export const windowWidthOf = (group: NavGroupId | undefined): number => (group && ROOMY.has(group) ? ROOMY_WIDTH : SLIM_WIDTH)
