// 아이소메트릭 사무실의 칸 좌표 (docs/specs/office-iso-tech.md 1-1절 · office-iso-art.md 1절)
// Phaser 없이 순수 함수로 둔다 — 화면(사무실 장면·시제품)과 메인 프로세스(저장 전 검사)가 같이 쓴다

/** 칸 하나의 화면(세계) px — 아트 32×16 × PIXEL */
export const TILE_W = 64
export const TILE_H = 32

/** 아트 1px = 화면 2px */
export const PIXEL = 2
/** 마름모 반폭·반높이 (아트 px) — 그림 코드(isoArt)용 */
export const HW = TILE_W / PIXEL / 2
export const HH = TILE_H / PIXEL / 2
/** 벽 높이 (아트 px) = 칸 높이 16 × 3 */
export const WALL_H = 48
/** 바닥판 두께 (아트 px) */
export const SLAB = 4
/** 벽 두께 (칸) */
export const WALL_T = 0.18

/** (0,0) 칸 위 꼭짓점의 세계 좌표 */
export interface Origin {
  x: number
  y: number
}

/** 구역(휴게실·탕비실 등)의 바닥 사각형 — 값은 plan.ts가 아니라 구역 표(P6)가 정한다. 놓기 판정에는 쓰지 않는다 */
export interface ZoneRect {
  id: string
  gx: number
  gy: number
  w: number
  d: number
}

/**
 * 한 층의 칸 표 (docs/specs/office-iso-spaces.md 3-1절). cols×rows는 그 층을 감싸는 상자다.
 * cells가 없으면 상자 전체가 실내 바닥(예전 정사각형 방) — 시험·시제품은 그대로 돈다. 있으면 칸마다 CellKind(plan.ts), 0이면 바닥 없음
 */
export interface Room {
  /** 칸 좌표 끝(포함하지 않음). 시작은 x0·y0 */
  cols: number
  rows: number
  /** 칸 좌표 시작 (없으면 0). 1층 밖에 붙는 방(annex.ts)은 사무실 왼쪽·뒤쪽이라 음수 — 사무실 상자는 늘 (0,0)부터라 저장 좌표가 레벨이 올라도 그대로다 */
  x0?: number
  y0?: number
  /** (gy − y0) * 폭 + (gx − x0) 순 (cellKey). 0 없음 · 1 실내 · 2 야외 (plan.ts CellKind) */
  cells?: Uint8Array
  /** 칸 크기 N×N 상자 — 1층 돌출부·테라스를 뺀 크기. 없으면 cols×rows (회의실·계단 자리는 이 상자 기준) */
  box?: { cols: number; rows: number }
  /** 출입구 칸. 없으면 상자 앞 가운데 */
  entrance?: { gx: number; gy: number }
  zones?: ZoneRect[]
  /** 1층 밖에 붙은 방 id (annex.ts ANNEX_ROOMS) — 열린 것만 */
  annexes?: readonly string[]
  /** 옥상 층 (roof.ts) — 모든 칸이 야외, 뒤 두 변은 콘크리트 난간, 바닥은 방수 바닥과 나무 데크 */
  roof?: true
}

export interface Cell {
  gx: number
  gy: number
}

/** 칸 좌표 → 세계 px. 한 칸의 바닥 중심은 toWorld(o, gx + 0.5, gy + 0.5). z는 바닥에서 띄운 높이(세계 px) */
export const toWorld = (o: Origin, gx: number, gy: number, z = 0) => ({ x: o.x + ((gx - gy) * TILE_W) / 2, y: o.y + ((gx + gy) * TILE_H) / 2 - z })

/** 세계 px → 그 점이 든 칸 */
export function toGrid(o: Origin, x: number, y: number): Cell {
  const a = (x - o.x) / (TILE_W / 2)
  const b = (y - o.y) / (TILE_H / 2)
  return { gx: Math.floor((a + b) / 2), gy: Math.floor((b - a) / 2) }
}

/** 미니 뷰가 앞쪽 두 변(+gx·+gy)에서 떨어뜨릴 칸 수 — 화면 아래 절반이 방 밖 허공이 되지 않게 */
export const MINI_EDGE = 1.5

/** 미니 뷰가 비출 칸 좌표 (실수). 입구·대기 칸처럼 앞 변에 붙은 곳은 방 안쪽으로 당긴다. 뒤 두 변은 벽이 보이니 그대로 */
export const miniFocus = (room: Room, x: number, y: number) => ({
  x: Math.min(x, Math.max(room.cols / 2, room.cols - MINI_EDGE)),
  y: Math.min(y, Math.max(room.rows / 2, room.rows - MINI_EDGE)),
})

/** 바닥인가 — 상자 안이고 (칸 표가 있으면) 바닥 없음(0)이 아님. 길찾기·놓기·자리 깔기가 모두 이 한 함수로 바닥을 본다 */
export const isInside = (room: Room, gx: number, gy: number) =>
  gx >= (room.x0 ?? 0) && gy >= (room.y0 ?? 0) && gx < room.cols && gy < room.rows && (!room.cells || room.cells[cellKey(room, gx, gy)] !== 0)
/** 칸 크기 상자 (돌출부·테라스·붙은 방 제외). 상자는 늘 (0,0)부터 */
export const boxOf = (room: Room) => room.box ?? room
/** 칸 표 폭·높이 (x0·y0부터 cols·rows까지) */
export const widthOf = (room: Room) => room.cols - (room.x0 ?? 0)
export const heightOf = (room: Room) => room.rows - (room.y0 ?? 0)
/** 칸 수 = cellKey 범위 (길 지도 배열 크기) */
export const cellCountOf = (room: Room) => widthOf(room) * heightOf(room)
export const cellKey = (room: Room, gx: number, gy: number) => (gy - (room.y0 ?? 0)) * widthOf(room) + gx - (room.x0 ?? 0)
export const cellOfKey = (room: Room, k: number): Cell => ({ gx: (k % widthOf(room)) + (room.x0 ?? 0), gy: Math.floor(k / widthOf(room)) + (room.y0 ?? 0) })
/** 칸 표의 모든 칸 (뒤 → 앞, 왼쪽 → 오른쪽). 바닥 없음 칸도 준다 */
export function* allCells(room: Room): Generator<Cell> {
  for (let gy = room.y0 ?? 0; gy < room.rows; gy++) for (let gx = room.x0 ?? 0; gx < room.cols; gx++) yield { gx, gy }
}
