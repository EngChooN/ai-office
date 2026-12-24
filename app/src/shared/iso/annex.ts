// 밖에 붙는 레벨업 방(1층 + 2~5층) (12-14 대표가 고른 나안): 휴게실·탕비실·카페테리아가 열리는 레벨에 사무실 밖에 방이 생기고, 폭 3·길이 3 직선 복도로 잇는다.
// 좌표는 사무실 좌표 그대로(음수 가능) — 사무실 상자는 늘 (0,0)부터라 저장된 가구 좌표가 레벨이 올라도 바뀌지 않는다 (grid.ts Room.x0·y0).
// 위치·크기는 이디자 디자인안(12-14): 뒤 모서리를 1번으로 세어 휴게실 왼쪽 벽 2번부터 5×5, 탕비실 9번부터 7×5, 카페테리아 뒤 벽 5번부터 10×5.
// 열리는 레벨은 구역 표(zoneLayouts.ts ZONE_LAYOUTS)를 따른다. 방 바닥은 구역 바닥(방마다 다른 색)이고 가구는 구역 표 위치에 놓인다

import type { Cell } from './grid.ts'

export interface AnnexRoom {
  /** 구역 id (ZONE_LAYOUTS) */
  id: string
  /** 붙는 층 (구역 표 floor와 같다) */
  floor: number
  /** 방 바닥 [x0, x1) × [y0, y1) */
  x0: number
  y0: number
  x1: number
  y1: number
  /** 붙는 사무실 벽: x- 왼쪽 벽 · y- 뒤 벽 */
  side: 'x-' | 'y-'
  /** 복도가 붙는 벽 위치(벽을 따라가는 좌표)의 시작 — 폭 CORRIDOR_W */
  at: number
  /**
   * 복도 양옆에서 더 없애는 사무실 벽 칸 (벽을 따라가는 좌표) — 이디자 검수(12-14) "탕비실 입구 앞 벽 조각 양옆 1칸씩".
   * 벽만 빼면 뒤 허공이 보여서, 그 자리 벽 바로 밖 1칸에 복도 바닥을 붙여 입구를 넓힌다
   */
  openWall?: readonly number[]
}

export const CORRIDOR_W = 3
export const CORRIDOR_LEN = 3

export const ANNEX_ROOMS: readonly AnnexRoom[] = [
  // 1층
  { id: 'lounge', floor: 1, x0: -8, x1: -3, y0: 1, y1: 6, side: 'x-', at: 2 },
  { id: 'kitchen', floor: 1, x0: -8, x1: -3, y0: 8, y1: 15, side: 'x-', at: 10, openWall: [9, 13] },
  { id: 'cafeteria', floor: 1, x0: 4, x1: 14, y0: -8, y1: -3, side: 'y-', at: 8 },
  // 2~5층 (이디자 배치표 annex-floors/배치표.md, 12-14) — 층마다 왼쪽 방 둘·뒤쪽 방 하나까지. 사무실 모양이 레벨마다 달라도 왼쪽·뒤 벽 자리는 모든 층이 바닥이다(시험이 본다)
  { id: 'lounge:2', floor: 2, x0: -10, x1: -3, y0: 1, y1: 8, side: 'x-', at: 3 },
  { id: 'game', floor: 2, x0: -10, x1: -3, y0: 9, y1: 18, side: 'x-', at: 11 },
  { id: 'library', floor: 2, x0: 4, x1: 15, y0: -10, y1: -3, side: 'y-', at: 7 },
  { id: 'lounge:3', floor: 3, x0: -10, x1: -3, y0: 1, y1: 8, side: 'x-', at: 3 },
  { id: 'sleep', floor: 3, x0: -10, x1: -3, y0: 9, y1: 18, side: 'x-', at: 11 },
  { id: 'fitness', floor: 3, x0: 4, x1: 15, y0: -10, y1: -3, side: 'y-', at: 8 },
  { id: 'cafe', floor: 4, x0: 4, x1: 15, y0: -10, y1: -3, side: 'y-', at: 8 },
  { id: 'sky', floor: 5, x0: -10, x1: -3, y0: 1, y1: 8, side: 'x-', at: 3 },
  { id: 'ceo', floor: 5, x0: 4, x1: 15, y0: -10, y1: -3, side: 'y-', at: 8 },
]

/** 그 층에 붙는 방들 */
export const annexesOfFloor = (floor: number) => ANNEX_ROOMS.filter((a) => a.floor === floor)
export const annexById = (id: string) => ANNEX_ROOMS.find((a) => a.id === id)

const span = (a: number, n: number) => Array.from({ length: n }, (_, i) => a + i)
/** 벽을 따라가는 좌표 along, 벽에서 밖으로 out(0 = 사무실 첫 줄, −1 = 벽 바로 밖) 인 칸 */
const at = (a: AnnexRoom, along: number, out: number): Cell => (a.side === 'x-' ? { gx: out, gy: along } : { gx: along, gy: out })

export function roomCellsOf(a: AnnexRoom): Cell[] {
  const out: Cell[] = []
  for (let gy = a.y0; gy < a.y1; gy++) for (let gx = a.x0; gx < a.x1; gx++) out.push({ gx, gy })
  return out
}

/** 복도 칸 (벽 바로 밖부터 CORRIDOR_LEN 줄) + 없앤 벽 자리 바로 밖 1칸 */
export const corridorCellsOf = (a: AnnexRoom): Cell[] => [
  ...span(-CORRIDOR_LEN, CORRIDOR_LEN).flatMap((o) => span(a.at, CORRIDOR_W).map((v) => at(a, v, o))),
  ...(a.openWall ?? []).map((v) => at(a, v, -1)),
]

/**
 * 비워 둘 칸 (고정 칸 'passage'): 복도 전체 + 입구 안팎 1칸(사무실 첫 줄 · 방 끝 줄). 없앤 벽 자리 앞 사무실 칸도 포함.
 * 가구를 놓을 수 없고 자동 배치도 피한다 — 직원이 늘 드나들 수 있게
 */
export function passageCellsOf(a: AnnexRoom): Cell[] {
  const mouth = span(a.at, CORRIDOR_W)
  return [...corridorCellsOf(a), ...[...mouth, ...(a.openWall ?? [])].map((v) => at(a, v, 0)), ...mouth.map((v) => at(a, v, -CORRIDOR_LEN - 1))]
}

/** 복도 앞쪽(+along)에서 허리 높이로 낮추는 사무실 벽 칸 수 */
export const LOW_WALL_CELLS = 1

/**
 * 허리 높이로 낮추는 사무실 벽 칸 (벽을 따라가는 좌표) — 이디자 검수 12-14 "복도 바닥이 벽에 가려 입구로 읽히지 않음", 재검수 "계단 모양은 부서진 벽 같음".
 * 비스듬히 보면 복도 깊이 d칸 자리는 복도 앞쪽(+along) d칸 뒤 벽에 겹쳐 보인다 — 복도 바로 앞쪽 LOW_WALL_CELLS칸을 한 높이(허리)로 반듯하게 낮춰
 * 복도 바닥은 보이고, 그보다 앞쪽 벽은 원래 높이라 복도 옆 바깥(빈 곳)은 여전히 가린다. 낮은 벽 양 끝에는 문기둥이 선다(isoArt artPlanRoom).
 * 없앤 벽 자리(openWall)는 벽이 없으니 뺀다
 */
export const lowWallOf = (a: AnnexRoom): number[] => span(a.at + CORRIDOR_W, LOW_WALL_CELLS).filter((v) => !a.openWall?.includes(v))
