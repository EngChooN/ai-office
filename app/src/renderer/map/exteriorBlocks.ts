import type { TimeOfDay } from '@shared/dayNight'
import { LEVEL_TABLE, levelRowOf, MAX_LEVEL } from '../../shared/officeLevel.ts'
import { Cv } from './iso/isoArt.ts'
import { eveningTint, nightTint, type Pt } from './iso/exteriorArt.ts'
import { OFFICE_ART, officeSheet } from './iso/officeSprite.ts'

// 사무실 리뉴얼 바깥 — 땅 한 덩이 블록(128×128 PixelLab)을 바둑판으로 늘어놓은 동네 (2026-12-08, handoff.md 4절 4).
// 새 그림을 다 읽었을 때만 쓰고, 그 전에는 예전 거리(exteriorLayout)를 그린다. DOM 없이 Cv로 만든다

type Rect = { x: number; y: number; w: number; h: number }

/** 블록 한 칸의 화면 간격 — 윗면 마름모가 128×64 (칸 4×4) */
const STEP_X = 64
const STEP_Y = 32
const MARGIN = 24
/** 처음 화면에 다 보이게 맞추는 범위 — 우리 건물과 둘레 한 줄 (블록 3×3) */
const FRAME_BLOCKS = 3

const HQ = 'HQ'
/** 곧은 길 그림은 길이 ↙(j 방향)로 나 있어 세로 길에 그대로 쓰고, 큰길(↘)은 좌우로 뒤집는다 */
const ROAD_V = 'city-road-straight'
const ROAD = '~city-road-straight'
/**
 * 동네 배치 [j][i] — i는 화면 오른쪽 아래(↘), j는 왼쪽 아래(↙). j = 2 줄이 큰길,
 * 가게 블록(카페·편의점·서점·정류장)은 앞(↙) 가장자리에 길이 있어 큰길 뒤 j = 1 줄에 우리 건물과 나란히 선다. i = 1 세로 길과 교차로
 */
const GRID: readonly (readonly string[])[] = [
  ['city-apartment', ROAD_V, 'city-park', 'city-office-tower', 'city-houses', 'city-apartment'],
  ['city-cafe', ROAD_V, HQ, 'city-convenience-store', 'city-bookstore-bakery', 'city-bus-stop'],
  [ROAD, 'city-road-cross', ROAD, ROAD, ROAD, ROAD],
  ['city-parking', ROAD_V, 'city-river-bridge', 'city-park', 'city-houses', 'city-office-tower'],
]

/** 블록 한 칸 = 칸 4×4 */
const BLOCK = 4
/** 블록 윗면 꼭짓점 높이 − 윗면 기준 줄(grassEdgeY). 길 그림에서 잰 값(곧은 길 −40.75, 교차로 −39)의 가운데 */
const TOP_TO_EDGE = -40
/**
 * 길 그림 안 자리 (블록 안 칸 0~4, 곧은 길을 가로지르는 좌표 — 2026-12-08 그림에서 잼, 그림 윗면이 4% 작아 가운데 쪽으로 줄인 값).
 * 차선은 차 자리(폭 1칸)의 시작. 인도는 가로등·소화전·교차로 화단을 비켜 가는 줄
 */
const LANE = [1.07, 2.11]
const WALK = [0.68, 3.36]
/** 교차로 블록 안: 차 정지선(건널목 바깥) · 사람이 서는 연석 */
const STOP_LINE = [0.35, 3.85]
const CURB = [1.2, 2.95]

/** 큰길(j = 2 줄)과 세로 길(i = 1 줄). 차는 우측 통행 — 큰길 +x(↘)는 앞(칸 y 큰) 차선, 세로 길 +y(↙)는 왼쪽(칸 x 작은) 차선 */
function roadsOf(): BlockRoad[] {
  const mainJ = GRID.findIndex((row) => row.every((k) => k === ROAD || k === 'city-road-cross'))
  const sideI = GRID[0].findIndex((_, i) => GRID.every((row) => row[i] === ROAD_V || row[i] === 'city-road-cross'))
  const road = (isMain: boolean, at: number, len: number, crossAt: number): BlockRoad => ({
    isMain,
    from: 0,
    len,
    lanes: [
      { at: at + LANE[isMain ? 1 : 0], dir: 1 },
      { at: at + LANE[isMain ? 0 : 1], dir: -1 },
    ],
    walks: WALK.map((w) => at + w),
    cross: crossAt < 0 ? null : [crossAt + STOP_LINE[0], crossAt + STOP_LINE[1]],
    crossWalk: crossAt < 0 ? null : [crossAt + CURB[0], crossAt + CURB[1]],
  })
  const roads: BlockRoad[] = []
  if (mainJ >= 0) roads.push(road(true, mainJ * BLOCK, GRID[0].length * BLOCK, sideI * BLOCK))
  if (sideI >= 0) roads.push(road(false, sideI * BLOCK, GRID.length * BLOCK, mainJ * BLOCK))
  return roads
}

/** 레벨 → 우리 건물 그림. 외관 단계(E1~E7) 안 앞 절반은 -1, 뒤 절반은 -2 (E6·E7은 -1만 있다) */
export function hqKeyOf(level: number): string {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level) || 1))
  const stage = levelRowOf(L).exterior
  const levels = LEVEL_TABLE.flatMap((r, i) => (r.exterior === stage ? [i + 1] : []))
  const late = `hq-E${stage}-2`
  return L >= levels[0] + Math.floor(levels.length / 2) && OFFICE_ART[late] ? late : `hq-E${stage}-1`
}

function flipped(src: Cv): Cv {
  const cv = new Cv(src.w, src.h)
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.has(y * src.w + x)) cv.write(y * src.w + src.w - 1 - x, src.read(y * src.w + x))
  return cv
}

/**
 * 블록 윗면 높이 기준 — 왼쪽 가장자리(x = 8) 세로줄을 아래에서 올라가며 처음 만나는 풀색 픽셀(흙 단면 바로 위 풀 테두리).
 * 블록마다 흙 두께·그림 위치가 달라 기준점(anchor) 대신 이 줄로 윗면을 맞춘다. 가장자리 위로 나무·가로등이 걸쳐도 아래에서 찾으므로 괜찮다
 */
export function grassEdgeY(cv: Cv, x = 8): number {
  let y = cv.h - 1
  while (y > 0 && !cv.has(y * cv.w + x)) y--
  for (; y > 0; y--) {
    const [r, g, b, a] = cv.read(y * cv.w + x)
    if (a && g > r + 10 && g > b + 10) return y
  }
  return Math.round(cv.h * 0.55)
}

function blit(dst: Cv, src: Cv, ox: number, oy: number) {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const i = y * src.w + x
      if (!src.has(i)) continue
      const c = src.read(i)
      if (c[3] === 255) {
        const X = ox + x
        const Y = oy + y
        if (X >= 0 && Y >= 0 && X < dst.w && Y < dst.h) dst.write(Y * dst.w + X, c)
      } else dst.set(ox + x, oy + y, c)
    }
}

/** 우리 건물 둘레 한 픽셀 (마우스 올림 빛) */
function outlineOf(src: Cv): Cv {
  const cv = new Cv(src.w + 2, src.h + 2)
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < src.w && y < src.h && src.has(y * src.w + x)
  for (let y = -1; y <= src.h; y++)
    for (let x = -1; x <= src.w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) cv.write((y + 1) * cv.w + x + 1, [255, 224, 138, 255])
  return cv
}

/**
 * 사람·차가 다니는 길 하나. 큰길(isMain)은 칸 x(↘)를 따라, 세로 길은 칸 y(↙)를 따라 간다.
 * 가로지르는 좌표(큰길은 칸 y, 세로 길은 칸 x)로 차선·인도 자리를 적는다. 교차로 구간은 길을 따라간 거리
 */
export interface BlockRoad {
  isMain: boolean
  /** 길이 시작하는 칸 좌표(따라가는 축)와 길이 */
  from: number
  len: number
  /** 차선: 차 자리(폭 1칸)의 시작 좌표, 달리는 방향 (우측 통행) */
  lanes: readonly { at: number; dir: 1 | -1 }[]
  /** 인도 두 줄의 걷는 자리 */
  walks: readonly number[]
  /** 차가 신호를 기다리는 교차로 구간 (정지선 포함) · 사람이 기다리는 건널목 구간 */
  cross: [number, number] | null
  crossWalk: [number, number] | null
}

export interface BlockLayout {
  kind: 'blocks'
  /** 논리 크기 (캔버스 W×H) */
  W: number
  H: number
  /** 처음 화면에 다 보이게 맞추는 범위의 왼쪽 위와 크기 (예전 거리의 부지 판 자리) */
  ox: number
  oy: number
  frame: { w: number; h: number }
  /** 블록 그림(낮밤 덧칠까지)을 뒤 → 앞 그릴 순서대로. 사이사이에 그 블록에 선 사람·차를 그린다 */
  pieces: readonly { cv: Cv; x: number; y: number }[]
  /** 칸 (gx, gy)가 놓인 블록의 pieces 순번 (동네 밖이면 가장 가까운 블록) */
  pieceAt: (gx: number, gy: number) => number
  /** 칸 (0, 0) 꼭짓점의 논리 px — exteriorArt P()에 넣는다 */
  O: Pt
  roads: readonly BlockRoad[]
  /** 우리 건물 블록 그림·자리, 둘레 빛 */
  building: { cv: Cv; x: number; y: number }
  outline: Cv
  body: Rect
  door: Rect
  pin: { x: number; y: number }
  hit: (x: number, y: number) => boolean
}

/** 새 그림 동네 배치. 그림을 아직 안 읽었으면 null (예전 거리를 쓴다) */
export function blockLayout(level: number, phase: TimeOfDay): BlockLayout | null {
  const hq = officeSheet(hqKeyOf(level))
  if (!hq) return null
  const placed: { cv: Cv; x: number; y: number; i: number; j: number }[] = []
  GRID.forEach((row, j) =>
    row.forEach((key, i) => {
      const src = key === HQ ? hq : officeSheet(key.replace(/^~/, ''))
      if (!src) return
      const cv = key.startsWith('~') ? flipped(src) : src
      // 블록 가운데 세로줄(x = 64)과 윗면 기준 줄을 바둑판 칸 자리에
      placed.push({ cv, x: (i - j) * STEP_X - cv.w / 2, y: (i + j) * STEP_Y - grassEdgeY(cv), i, j })
    }),
  )
  const x0 = Math.min(...placed.map((p) => p.x)) - MARGIN
  const y0 = Math.min(...placed.map((p) => p.y)) - MARGIN
  const W = Math.max(...placed.map((p) => p.x + p.cv.w)) + MARGIN - x0
  const H = Math.max(...placed.map((p) => p.y + p.cv.h)) + MARGIN - y0
  // 뒤(i + j 작은 것) → 앞
  const order = [...placed].sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - b.i)
  const pieces = order.map((p) => {
    const cv = new Cv(p.cv.w, p.cv.h)
    blit(cv, p.cv, 0, 0)
    if (phase === 'night') nightTint(cv)
    else if (phase === 'evening') eveningTint(cv)
    return { cv, x: p.x - x0, y: p.y - y0 }
  })
  const pieceAt = (gx: number, gy: number) => {
    const i = Math.max(0, Math.min(GRID[0].length - 1, Math.floor(gx / BLOCK)))
    const j = Math.max(0, Math.min(GRID.length - 1, Math.floor(gy / BLOCK)))
    return Math.max(0, order.findIndex((p) => p.i === i && p.j === j))
  }

  const me = placed.find((p) => p.cv === hq)!
  const bx = me.x - x0
  const by = me.y - y0
  // 누르기 판정: 우리 건물 블록 중 앞 블록(큰길 등)에 가리지 않고 보이는 픽셀만
  const seen = new Uint8Array(hq.w * hq.h)
  for (let i = 0; i < seen.length; i++) seen[i] = hq.has(i) ? 1 : 0
  for (const p of order.slice(order.indexOf(me) + 1))
    for (let y = 0; y < hq.h; y++)
      for (let x = 0; x < hq.w; x++) {
        const sx = x + me.x - p.x
        const sy = y + me.y - p.y
        if (sx >= 0 && sy >= 0 && sx < p.cv.w && sy < p.cv.h && p.cv.has(sy * p.cv.w + sx)) seen[y * hq.w + x] = 0
      }
  const cx = Math.floor(hq.w / 2)
  let top = 0
  while (top < hq.h - 1 && !hq.has(top * hq.w + cx)) top++
  const edge = grassEdgeY(hq)
  const frame = { w: FRAME_BLOCKS * STEP_X * 2, h: FRAME_BLOCKS * STEP_Y * 2 + (edge - top) }
  return {
    kind: 'blocks',
    W,
    H,
    ox: Math.round(bx + cx - frame.w / 2),
    // 처음 화면 가운데(OfficeMap home = 범위 높이 0.45 지점)가 우리 건물 윗면 가운데에 오게
    oy: Math.round(by + edge - frame.h * 0.45),
    frame,
    pieces,
    pieceAt,
    // 블록 (i, j)의 윗면 왼쪽 꼭짓점 = 칸 (4i, 4j + 4) — 바둑판 자리에서 거꾸로 구한다
    O: [-x0, TOP_TO_EDGE - y0],
    roads: roadsOf(),
    building: { cv: hq, x: bx, y: by },
    outline: outlineOf(hq),
    pin: { x: bx + cx, y: by + top },
    body: { x: bx, y: by + top, w: hq.w, h: hq.h - top },
    // 들어가기 말풍선 자리: 건물 앞 윗면 가운데
    door: { x: bx + cx - 6, y: by + edge - 8, w: 12, h: 8 },
    hit: (x, y) => {
      const px = Math.floor(x - bx)
      const py = Math.floor(y - by)
      return px >= 0 && py >= 0 && px < hq.w && py < hq.h && seen[py * hq.w + px] === 1
    },
  }
}
