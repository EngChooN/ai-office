import type { View } from '@/store'

interface Move {
  from: View
  to: View
  isWorkMode: boolean
  /** 안내·연습이 화면을 옮기는 중 — 실제 화면의 자리를 가리키므로 창으로 돌리지 않는다 */
  isGuide: boolean
  /** 메뉴판·[크게 보기]처럼 본문을 바꾸려는 이동 */
  isDirect: boolean
}
/** 3D 사무실에서 다른 화면으로 가려 할 때: 창으로 띄울지(window) 본문을 바꿀지(page). 테스트: scripts/office3d.test.mts */
export function windowMove(m: Move): 'window' | 'page' | 'none' {
  if (m.from !== 'map' || m.to === 'map') return 'none'
  return m.isWorkMode || m.isGuide || m.isDirect ? 'page' : 'window'
}
