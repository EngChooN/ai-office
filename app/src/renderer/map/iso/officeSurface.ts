// 사무실 리뉴얼 바닥·벽지·창 — PixelLab 바닥 마름모(32×32)·벽 모서리(96×96)·창(64×64)에서 픽셀을 읽어 isoArt 칠하기 함수에 준다 (2026-12-08)
// 그림 규격: docs/design-refresh/office-renewal/handoff.md 2·3절. 새 그림을 아직 안 읽었으면 모두 null(= 코드 그림)
import { HW } from '../../../shared/iso/grid.ts'
import type { Cv } from './isoArt.ts'
import { OFFICE_ART, officeSheet } from './officeSprite.ts'

type RGBA = [number, number, number, number]

/** 레벨 기본 재질 → 새 그림. 상점 바닥재·벽지(floor-*·wall-*)는 id가 그림 이름 그대로 */
const FLOOR_ART: Record<string, string> = {
  concrete: 'floor-base-concrete',
  vinyl: 'floor-vinyl',
  tile: 'floor-hex',
  carpet: 'floor-carpet',
  wood: 'floor-base-wood',
  herring: 'floor-parquet',
  terrazzo: 'floor-terrazzo',
  marble: 'floor-marble',
  marbleGold: 'floor-gold',
}
const WALL_ART: Record<string, string> = {
  block: 'wall-concrete',
  paint: 'wall-base-blue',
  brick: 'wall-brick',
  panel: 'x-wall-wainscot',
  louver: 'wall-wood',
  glass: 'wall-glass',
  marble: 'x-wall-subway',
}

/** 그림의 (x, y) 픽셀. 비어 있으면(마름모 가장자리 반올림) 가운데 쪽으로 한 칸씩 옮겨 찾는다 */
function pick(cv: Cv, x: number, y: number, cx: number, cy: number): RGBA | null {
  for (let k = 0; k < 8; k++) {
    const px = Math.max(0, Math.min(cv.w - 1, x))
    const py = Math.max(0, Math.min(cv.h - 1, y))
    const i = py * cv.w + px
    if (cv.has(i)) return cv.read(i)
    x += Math.sign(cx - x)
    y += Math.sign(cy - y)
  }
  return null
}

const frac = (n: number) => n - Math.floor(n)

/** 바닥 한 점 — 칸 (gx, gy)의 소수 부분을 32×16 마름모(그림 y 8~24) 위 픽셀로. 칸마다 같은 무늬를 찍는다 */
export function renewalFloorPx(mat: string, gx: number, gy: number): RGBA | null {
  const cv = officeSheet(FLOOR_ART[mat] ?? mat)
  if (!cv) return null
  const u = frac(gx)
  const v = frac(gy)
  return pick(cv, Math.floor(HW + (u - v) * HW), Math.floor(8 + (u + v) * 8), HW, 16)
}

// 유리 칸막이 그림의 앞면 (그림 px): x0(왼쪽 끝 기둥)~x1(오른쪽 끝), top0 = x0에서 윗변, slope = 오른쪽으로 갈수록 올라가는 기울기, h = 면 높이, cells = 그림이 차지하는 칸.
// 칸 규격과 그림 크기가 달라(낮은 유리 3칸 = 56px) 그림을 그대로 세우지 않고, 유리 벽·난간 면에 칸마다 입힌다 (12-08 예전 그림 교체 2단계)
const GLASS_FACE = {
  'partition-low-glass': { x0: 6, x1: 62, top0: 33, slope: 0.5, h: 21, cells: 3 },
  'partition-wall-glass': { x0: 8, x1: 44, top0: 18, slope: 0.44, h: 34, cells: 2 },
}
export type GlassArt = keyof typeof GLASS_FACE
/** 유리 몸(청록) 픽셀은 반투명 — 원본은 불투명이라 그대로 두면 회의실 안·테라스 직원이 가린다. 틀·기둥은 그대로 */
const GLASS_ALPHA = 150
const isGlassBody = ([r, g, b]: RGBA) => g >= b - 12 && g > r + 15 && (r + g + b) / 3 > 95
export const hasGlassArt = (key: GlassArt) => !!officeSheet(key)

/**
 * 유리 벽·난간 면 한 점 — a = 이어진 벽의 시작에서 간 칸(0~n), v = 면 높이 0(아래)~1(위).
 * 첫 칸·끝 칸은 그림 양 끝(기둥 있는 칸), 가운데 칸들은 그림 가운데 칸을 되풀이한다 (2칸 그림은 번갈아). 한 칸짜리는 그림 전체를 줄여 넣는다
 */
export function renewalGlassPx(key: GlassArt, a: number, n: number, v: number): RGBA | null {
  const cv = officeSheet(key)
  if (!cv) return null
  const f = GLASS_FACE[key]
  const k = Math.max(0, Math.min(n - 1, Math.floor(a)))
  const s = Math.max(0, Math.min(0.999, a - k))
  const cell = k === 0 ? 0 : k === n - 1 ? f.cells - 1 : f.cells === 2 ? k % 2 : 1
  const p = n === 1 ? s * f.cells : cell + s
  // 벽을 따라 가는 쪽이 화면에서 그림의 오른쪽 → 왼쪽 (E면은 그대로, S면은 뒤집어 그린 것과 같다)
  const x = Math.round(f.x1 - (p * (f.x1 - f.x0)) / f.cells)
  const top = f.top0 - (x - f.x0) * f.slope
  const y = Math.round(top + (1 - Math.max(0, Math.min(1, v))) * f.h)
  const px = pick(cv, x, y, x, Math.round(top + f.h / 2))
  return px && isGlassBody(px) ? [px[0], px[1], px[2], Math.min(px[3], GLASS_ALPHA)] : px
}

// 벽 모서리 그림: 두 벽이 x = 48에서 만난다. 각 면 가운데 한 칸(16px)을 잘라 칸마다 반복한다 — 모서리 기둥·바깥 끝은 피한다.
// 윗면 띠는 맨 위 불투명 픽셀부터 CAP줄, 그 아래가 벽면(42줄). 앱 벽은 48줄이라 가운데 6줄을 한 번 더 쓴다
const CORNER_X = 48
const CAP = 8
const FACE_ROWS = 42
const KEEP = 18
const wallKey = (mat: string) => WALL_ART[mat] ?? mat
const capTop = (cv: Cv, x: number) => {
  let y = 0
  while (y < cv.h - 1 && !cv.has(y * cv.w + x)) y++
  return y
}
/** 벽 면을 따라 a칸(소수 부분만 씀) 가는 자리의 그림 x. S = 오른쪽 뒤 벽(gy = 0, gx 쪽으로), E = 왼쪽 뒤 벽(gx = 0, gy 쪽으로) */
const faceX = (face: 'S' | 'E', a: number) => {
  const i = Math.floor(frac(a) * HW)
  return face === 'S' ? CORNER_X + 8 + i : CORNER_X - 9 - i
}

/** 벽면 한 점 — z는 바닥에서 높이(아트 px, 0~48). 그늘은 그림에 이미 있다 (isoArt가 면 그늘을 되돌려 넣는다) */
export function renewalWallPx(mat: string, face: 'S' | 'E', a: number, z: number): RGBA | null {
  const cv = officeSheet(wallKey(mat))
  if (!cv) return null
  const x = faceX(face, a)
  const t = Math.max(0, Math.min(47, 47 - Math.floor(z)))
  const row = t < KEEP ? t : t >= 48 - KEEP ? t - (48 - FACE_ROWS) : KEEP + ((t - KEEP) % (48 - FACE_ROWS))
  return pick(cv, x, capTop(cv, x) + CAP + row, x, capTop(cv, x) + CAP + FACE_ROWS / 2)
}

/** 벽 윗면 띠 색 (그림 모서리 띠 가운데) */
export function renewalWallCap(mat: string): RGBA | null {
  const cv = officeSheet(wallKey(mat))
  if (!cv) return null
  const x = CORNER_X + 16
  return pick(cv, x, capTop(cv, x) + CAP / 2, x, capTop(cv, x) + CAP / 2)
}

/** 창 그림 가운데를 벽 밑변에서 띄우는 높이 — 창틀(약 44줄)이 벽 48줄 안에 들어온다 */
const WINDOW_LIFT = 25
/** 창 한 점 — da = 창 가운데에서 벽을 따라 떨어진 칸. 창틀 밖(빈 픽셀)이면 null(= 벽지) */
export function renewalWindowPx(face: 'S' | 'E', da: number, z: number): RGBA | null {
  const key = face === 'S' ? 'window-R' : 'window-L'
  const cv = officeSheet(key)
  if (!cv) return null
  const [x0, y0, x1, y1] = OFFICE_ART[key].bbox
  const u = da * HW
  const x = Math.floor((x0 + x1) / 2 + (face === 'S' ? u : -u))
  const y = Math.floor((y0 + y1) / 2 + u / 2 - (z - WINDOW_LIFT))
  if (x < 0 || y < 0 || x >= cv.w || y >= cv.h) return null
  const i = y * cv.w + x
  return cv.has(i) ? cv.read(i) : null
}
