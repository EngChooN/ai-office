// 직원의 소원이 이뤄졌는지 — 실제로 꾸민 모습만 본다. 화면과 메인이 함께 쓴다. 테스트: scripts/office3dWishes.test.mts
import { extra3d, type Office3dDoc } from '../../../shared/office3d.ts'
import type { ShopState } from '../../../shared/economy.ts'
import type { Wish3d } from '../../../shared/office3dWishes.ts'
import { isShown, starsOf } from './build3d.ts'
import { catOf, wantOf } from './catalog3d.ts'
import { insideFoot, type Plan3d } from './plan3d.ts'

export function isWishMet({ id, kind }: Wish3d, plan: Plan3d, doc: Office3dDoc, gear: ShopState['gear']): boolean {
  if (kind === 'desk' || kind === 'chair') return !!gear[id]?.[kind]
  if (kind === 'yard') return doc.items.some((i) => i.floor === 0 && extra3d(i.itemId)?.cat === 'seat' && isShown(plan, i))
  const f = plan.floors.find((x) => x.rooms.some((r) => r.staffIds.includes(id)))
  const room = f?.rooms.find((r) => r.staffIds.includes(id))
  if (!f || !room) return false
  if (kind === 'fun' || kind === 'present') return doc.items.some((i) => i.floor === f.floor && insideFoot([room.r], i.x, i.z) && (kind === 'fun' ? catOf(i.itemId) === 'fun' : !!extra3d(i.itemId)?.from))
  return starsOf(f.floor, room, doc, wantOf)[kind]
}
