// 옥상 층 뒤 배경 (2026-12-15 옥상 A안 — 도시 내려다보기): 하늘(위는 앱 바탕색으로 녹는다) · 먼 스카이라인 · 아래 도시 · 옥상 판 아래로 내려가는 건물 외벽.
// 하늘·스카이라인·외벽은 1배 아트 점(세계 2px)으로, 도시는 '밖으로' 화면과 같은 블록 그림(exterior-city)을 원래 선·색 그대로 세계 1px에 놓는다(멀리 보여 반 크기).
// DOM 없이 Cv로 만든다 (장면이 텍스처로 올린다). 그림 원본: /tmp/rooftop/A/make.py draw_sky·draw_skyline·draw_city·draw_facade
import { HH, HW, PIXEL } from '../../../shared/iso/grid.ts'
import { Cv } from './isoArt.ts'
import { officeSheet } from './officeSprite.ts'
import { grassEdgeY } from '../exteriorBlocks.ts'

type RGB = readonly [number, number, number]

/** 앱 사무실 바탕색 (officeStage backgroundColor) — 하늘 위쪽·배경 가장자리가 이 색으로 녹는다 */
const BG: RGB = [0x1b, 0x1e, 0x25]
const SKY: readonly RGB[] = [
  [78, 140, 212],
  [92, 154, 220],
  [108, 166, 226],
  [126, 180, 232],
  [146, 194, 236],
  [166, 206, 238],
  [184, 216, 240],
]
const HAZE: RGB = [176, 200, 220]
const GROUND: RGB = [150, 174, 190]
/** 외벽 한 층 높이 (아트 px) */
const STORY = 30
/** 블록 윗면 꼭짓점 높이 − 윗면 기준 줄 (exteriorBlocks TOP_TO_EDGE) */
const TOP_TO_EDGE = -40
const CITY_LOTS = ['apartment', 'office-tower', 'park', 'houses', 'cafe', 'convenience-store', 'bookstore-bakery', 'parking', 'apartment', 'office-tower', 'houses', 'park']
/** 4×4 순서 디더 — 띠 경계·가장자리 녹임을 점 무늬로 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const dither = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16

const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]
const mul = (c: RGB, f: number): RGB => [Math.min(255, Math.round(c[0] * f)), Math.min(255, Math.round(c[1] * f)), Math.min(255, Math.round(c[2] * f))]

/** 늘 같은 배경이 나오게 고정 씨앗 난수 */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export interface RoofBackdrop {
  cv: Cv
  /** 옥상 칸 (0,0) 꼭짓점의 배경 안 자리 (세계 px) */
  o: { x: number; y: number }
}

/**
 * 한 변 size칸 옥상의 배경. 크기는 옥상 판의 약 4배 폭 — 가장 멀리 줄여도 가장자리가 바탕색으로 녹아 네모 판으로 보이지 않는다.
 * withCity = 도시 블록 그림을 읽었는가 (안 읽었으면 땅 안개색만)
 */
export function drawRoofBackdrop(size: number, withCity = true): RoofBackdrop {
  const P = PIXEL
  // 아트 px 단위 크기 (세계 px = ×P)
  const halfW = size * HW // 옥상 마름모 반폭
  const diamondH = size * HH * 2
  const aw = Math.round(halfW * 4.4)
  const top = Math.round(halfW * 1.3)
  const ah = top + diamondH + Math.round(halfW * 1.4)
  const ox = Math.round(aw / 2)
  const art = new Cv(aw, ah)
  const put = (x: number, y: number, c: RGB) => {
    if (x >= 0 && y >= 0 && x < aw && y < ah) art.set(x, y, [c[0], c[1], c[2], 255])
  }
  const horizon = top + Math.round(diamondH * 0.2)
  const rand = rng(7)

  // 1. 하늘: 위 45%는 앱 바탕색에서 하늘색으로 점 무늬로 녹고, 그 아래는 띠 (띠 경계 2줄은 바둑판)
  const fadeEnd = Math.round(top * 0.55)
  for (let y = 0; y < horizon + 40; y++) {
    const f = Math.min(0.999, Math.max(0, (y - fadeEnd) / (horizon + 10 - fadeEnd)))
    const k = Math.floor(f * SKY.length)
    const frac = f * SKY.length - k
    const c = SKY[Math.min(k, SKY.length - 1)]
    const c2 = SKY[Math.min(k + 1, SKY.length - 1)]
    const fade = y < fadeEnd ? y / fadeEnd : 1
    for (let x = 0; x < aw; x++) {
      if (fade < 1) put(x, y, fade > dither(x, y) ? SKY[0] : BG)
      else put(x, y, frac > 0.8 && (x + y) % 2 === 0 ? c2 : c)
    }
  }
  // 구름 (평평한 밑면) — 하늘이 다 드러난 줄 아래에만
  const cloud = (cx: number, cy: number, parts: [number, number, number, number][]) => {
    const pts = new Map<number, RGB>()
    for (const [dx, dy, rx, ry] of parts)
      for (let y = Math.floor(cy + dy - ry); y <= cy + dy + ry; y++)
        for (let x = Math.floor(cx + dx - rx); x <= cx + dx + rx; x++)
          if (x >= 0 && x < aw && ((x - cx - dx) / rx) ** 2 + ((y - cy - dy) / ry) ** 2 <= 1 && y <= cy + 3) pts.set(y * aw + x, [250, 252, 255])
    for (const [i] of pts) {
      const x = i % aw
      const y = Math.floor(i / aw)
      const isShade = y >= cy || (!pts.has(i + 2 * aw) && y > cy - 2)
      put(x, y, isShade ? [216, 230, 244] : [250, 252, 255])
    }
  }
  const sky0 = fadeEnd + 24
  for (let n = 0; n < Math.round(aw / 160); n++) {
    const cx = Math.round((n + 0.3 + rand() * 0.5) * 160)
    const cy = sky0 + Math.round(rand() * (horizon - sky0 - 40))
    const s = 0.7 + rand() * 0.6
    cloud(cx, cy, [
      [0, 0, 18 * s, 8 * s],
      [14 * s, -6 * s, 14 * s, 10 * s],
      [30 * s, 0, 16 * s, 7 * s],
      [-16 * s, 2 * s, 10 * s, 5 * s],
    ])
  }

  // 2. 먼 스카이라인 + 땅 안개
  const base = horizon + 12
  for (let x = -4; x < aw; ) {
    const w = 8 + Math.floor(rand() * 15)
    let h = 8 + Math.floor(rand() * 27)
    if (rand() < 0.18) h += 12 + Math.floor(rand() * 15)
    const col: RGB = ([[150, 178, 206], [142, 170, 200], [158, 184, 210]] as const)[Math.floor(rand() * 3)]
    for (let yy = base - h; yy < base; yy++) for (let xx = x; xx < x + w; xx++) put(xx, yy, col)
    for (let xx = x; xx < x + w; xx++) put(xx, base - h, mix(col, [220, 232, 244], 0.5))
    for (let yy = base - h + 3; yy < base - 2; yy += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) if (rand() < 0.6) put(xx, yy, mix(col, [205, 222, 240], 0.45))
    x += w + Math.floor(rand() * 6) - 3
  }
  for (let y = base; y < ah; y++) for (let x = 0; x < aw; x++) put(x, y, GROUND)

  // 세계 px 판에 아트 점을 P배로
  const W = aw * P
  const H = ah * P
  const cv = new Cv(W, H)
  // 한 아트 줄을 세계 한 줄로 늘려 P줄에 그대로 복사한다 (점마다 배열을 만들지 않게)
  for (let ay = 0; ay < ah; ay++) {
    const row = (ay * P) * W * 4
    for (let x = 0; x < W; x++) {
      const si = (ay * aw + Math.floor(x / P)) * 4
      cv.px[row + x * 4] = art.px[si]
      cv.px[row + x * 4 + 1] = art.px[si + 1]
      cv.px[row + x * 4 + 2] = art.px[si + 2]
      cv.px[row + x * 4 + 3] = art.px[si + 3]
    }
    for (let k = 1; k < P; k++) cv.px.copyWithin(row + k * W * 4, row, row + W * 4)
  }

  // 3. 아래 도시: '밖으로' 화면의 블록 그림을 원래 크기(세계 1px)로 — 블록 하나가 옥상 칸 2×2쯤으로 작게 내려다보인다.
  // 위(지평선 쪽)일수록 하늘빛 안개를 조금만 (옅게 바래지 않게 — 리더 검토 3)
  if (withCity) {
    const tiles = new Map<string, { cv: Cv; top: number; flip: boolean }>()
    const tileOf = (name: string) => {
      const hit = tiles.get(name)
      if (hit) return hit
      const flip = name.startsWith('~')
      const sheet = officeSheet(`city-${flip ? name.slice(1) : name}`)
      if (!sheet) return null
      const t = { cv: sheet, top: grassEdgeY(sheet) + TOP_TO_EDGE, flip }
      tiles.set(name, t)
      return t
    }
    const hy = horizon * P
    const cx0 = ox * P + 20
    const cy0 = hy - 300
    const cells: { k: number; a: number; x: number; y: number; name: string }[] = []
    for (let a = -60; a < 60; a++)
      for (let b = -60; b < 60; b++) {
        const x = cx0 + (a - b) * 64
        const y = cy0 + (a + b) * 32
        if (y < hy - 2 || y > H + 140 || x < -80 || x > W + 80) continue
        const ra = ((a % 4) + 4) % 4 === 0
        const rb = ((b % 3) + 3) % 3 === 0
        let name = ra && rb ? 'road-cross' : ra ? 'road-straight' : rb ? '~road-straight' : CITY_LOTS[Math.floor(rand() * CITY_LOTS.length)]
        if (!ra && !rb && rand() < 0.5) name = `~${name}`
        if (a === 5 && b === 7) name = 'river-bridge'
        cells.push({ k: a + b, a, x, y, name })
      }
    cells.sort((p, q) => p.k - q.k || p.a - q.a)
    for (const c of cells) {
      const t = tileOf(c.name)
      if (!t) continue
      const x0 = c.x - Math.floor(t.cv.w / 2)
      const y0 = c.y - t.top
      for (let ty = 0; ty < t.cv.h; ty++) {
        const Y = y0 + ty
        if (Y < 0 || Y >= H) continue
        const haze = Math.round((0.08 + 0.27 * Math.max(0, Math.min(1, (H - Y) / (H - hy)))) * 20) / 20
        for (let tx = 0; tx < t.cv.w; tx++) {
          const X = x0 + tx
          if (X < 0 || X >= W) continue
          const i = ty * t.cv.w + (t.flip ? t.cv.w - 1 - tx : tx)
          if (!t.cv.has(i)) continue
          const p = t.cv.read(i)
          const m = mix([p[0], p[1], p[2]], HAZE, haze)
          cv.write(Y * W + X, [m[0], m[1], m[2], 255])
        }
      }
    }
  }

  // 4. 건물 외벽: 옥상 판 앞 두 변에서 아래로 (왼쪽 면이 밝다). 층마다 띠 창, 아래층일수록 안개
  const O = { x: ox, y: top }
  const L = { x: O.x - halfW, y: O.y + size * HH }
  const F = { x: O.x, y: O.y + diamondH }
  const R = { x: O.x + halfW, y: O.y + size * HH }
  // 외관 E6(5층 타워)과 같은 짙은 남색 유리 외벽 + 군데군데 불 켜진 창 — '밖으로' 화면의 건물과 같은 건물로 읽히게
  const facade = (u: number, v: number, lit: number): RGB => {
    let c: RGB
    if (v < 3) return mul(v < 1 ? [104, 118, 128] : [62, 72, 81], lit)
    if (v < 6) return [22, 27, 39]
    const fv = v - 6
    const fl = Math.floor(fv / STORY)
    const vl = fv - fl * STORY
    const pane = Math.floor(u / 2)
    if (u > size - 0.6 || u < 0.5) c = (u > size - 0.6 && u < size - 0.55) || (u > 0.45 && u < 0.5) ? [22, 27, 39] : [48, 56, 66]
    else if (vl >= 7 && vl < 25) {
      if ((u * 16) % 32 < 1.2) c = [22, 27, 39]
      else if ((pane * 7 + fl * 13 + (lit < 1 ? 5 : 0)) % 9 < 3) c = vl < 10 ? [231, 148, 92] : [249, 184, 105]
      else {
        c = mix([76, 97, 119], [52, 66, 84], (vl - 7) / 18)
        if ((Math.floor(u * 16) + Math.floor(vl) * 2) % 41 < 4) c = mix(c, [150, 176, 196], 0.5)
      }
      if (vl < 8) c = [22, 27, 39]
    } else c = vl < 1 ? [22, 27, 39] : [62, 72, 81]
    return mix(mul(c, lit), HAZE, Math.min(0.6, fl * 0.1 + (vl > 15 ? 0.04 : 0)))
  }
  for (let x = L.x; x < R.x; x++) {
    const isLeft = x < F.x
    const edgeY = isLeft ? L.y + (x - L.x) / 2 : F.y - (x - F.x) / 2
    const u = isLeft ? (x - L.x + 0.5) / HW : (R.x - x - 0.5) / HW
    for (let y = Math.ceil(edgeY); y < ah; y++) {
      const c = x === F.x ? ([22, 27, 39] as RGB) : facade(u, y - edgeY, isLeft ? 1 : 0.8)
      for (let dy = 0; dy < P; dy++) for (let dx = 0; dx < P; dx++) cv.write((y * P + dy) * W + x * P + dx, [c[0], c[1], c[2], 255])
    }
  }

  // 5. 가장자리(왼·오른·아래 7%)를 바탕색으로 점 무늬로 녹인다 — 줄여 봐도 네모 판이 보이지 않게
  const edge = Math.round(aw * 0.07)
  for (let y = 0; y < ah; y++)
    for (let x = 0; x < aw; x++) {
      const d = Math.min(x, aw - 1 - x, ah - 1 - y)
      if (d >= edge) continue
      if (d / edge > dither(x, y)) continue
      for (let dy = 0; dy < P; dy++) for (let dx = 0; dx < P; dx++) cv.write((y * P + dy) * W + x * P + dx, [BG[0], BG[1], BG[2], 255])
    }
  return { cv, o: { x: O.x * P, y: O.y * P } }
}
