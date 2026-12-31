// 동네 성장 — 회사 레벨·평판·넓힌 땅으로 동네의 단계를 정한다. 저장하지 않는다. 테스트: scripts/office3dGrowth.test.mts
import type { Land3d } from './office3d.ts'

export const TOWN_MAX = 4
/** 단계마다 필요한 점수 */
const NEED = [0, 2, 4, 7, 10] as const
const LEVELS_PER_POINT = 4

export interface TownIn {
  level: number
  tier: number
  land: Land3d
}
/** 레벨 4마다 1점(최대 5), 평판 단계(최대 4), 넓힌 땅(최대 3) */
export const townPoints = ({ level, tier, land }: TownIn) => Math.floor(level / LEVELS_PER_POINT) + tier + land
/** 동네 단계 0~4와, 다음 단계까지 남은 점수 */
export function townOf(x: TownIn): { stage: number; next: number | null } {
  const n = townPoints(x)
  const stage = NEED.findLastIndex((need) => n >= need)
  return { stage, next: stage < TOWN_MAX ? NEED[stage + 1] - n : null }
}
