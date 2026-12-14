// 옥상 층 (2026-12-15 옥상 A안 — 도시 내려다보기). 팀이 앉지 않는 쉬는 층: 바닥은 모두 야외 칸, 뒤 두 변은 콘크리트 난간, 앞 두 변은 유리 난간.
// 시설(물탱크·실외기·철탑)과 쉬는 가구(데크 위 벤치·파라솔·화분)는 옥상 화면에서만 까는 가구다 — 상점 가구(shop.grid)에 저장하지 않고 옮길 수 없다.
// 계단실 탑은 다른 층 계단·엘리베이터 자리(고정 칸 stairs)에 그린다
import type { GridItem, Rot } from './furniture.ts'

/** 옥상 한 변 칸 수 — 5층 상자(N)에서 양 앞 귀퉁이를 깎은 탑 몸통 폭 정도의 정사각형 (Lv.18 N=26 → 18) */
export const roofSizeOf = (grid: number) => Math.max(12, grid - 8)

/** 나무 데크 (앞 귀퉁이 8×8칸, 맨 앞 한 줄은 방수 바닥으로 남긴다) */
export function roofDeckOf(size: number) {
  const x0 = size - 9
  return { gx: x0, gy: x0, w: 8, d: 8 }
}

/** 옥상 가구 uid 머리 — 저장하는 가구(shop.grid)와 겹치지 않는다.
 *  눌러서 켜는 소품(PROP_MOTION)은 넣지 말 것: 켜고 끄기는 shop.grid에 저장하는데 이 가구는 거기 없어 메인이 거절한다 */
export const ROOF_UID = 'roof:'

/** 옥상에 까는 가구 (계단실 탑 제외). 시설은 뒤 두 난간을 따라, 쉬는 가구는 데크 위에. floor = 옥상 층 번호 */
export function roofItemsOf(size: number, floor: number): GridItem[] {
  const d = roofDeckOf(size)
  const p = (itemId: string, gx: number, gy: number, rot: Rot = 0): GridItem => ({ uid: `${ROOF_UID}${itemId}:${gx},${gy}`, itemId, floor, gx, gy, rot })
  return [
    // 시설: 왼쪽 뒤 난간을 따라 실외기 셋(팬은 앞쪽), 오른쪽 뒤 난간 쪽 물탱크·철탑
    p('roof-ac', 0, 4),
    p('roof-ac', 0, 6),
    p('roof-ac', 0, 8),
    p('roof-water-tank', 6, 1),
    p('roof-antenna', size - 3, 1),
    // 데크 위 쉬는 자리: 벚꽃 화분 · 벤치 둘 · 파라솔 탁자 · 잔디 화분 · 몬스테라 · 꽃 화분
    p('sakura-pot', d.gx, d.gy),
    p('lv-hall-bench', d.gx + 2, d.gy, 0),
    p('lv-hall-bench', d.gx, d.gy + 2, 1),
    p('roof-parasol', d.gx + 3, d.gy + 3),
    p('lv-grass-pot', d.gx + 7, d.gy),
    p('lv-grass-pot', d.gx + 7, d.gy + 1),
    p('monstera', d.gx, d.gy + 7),
    p('flower-pot', d.gx + 4, d.gy + 7),
    p('flower-pot', d.gx + 7, d.gy + 7),
  ]
}

/** 옥상에 한 번에 올라와 있을 수 있는 쉬는 직원 수 — 늘 비어 있는 층이라 상한이 없으면 모두 몰린다 */
export const ROOF_VISIT_CAP = 3
