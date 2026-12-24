// 시안 A(하보 호텔식) 한 장 만들기: 칸별 PNG를 mockup-a/에 쓰고, 글씨·배치는 magick(make-mockup-habbo.sh)으로 합친다.
// 실행(이 폴더에서): node render-mockup.mjs && sh make-mockup-habbo.sh   — 앱 코드는 읽기만 한다. 하보 공식 이미지는 이 시안 폴더 안에서만 쓴다.
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { artItem } from '../../../app/src/renderer/map/iso/isoArt.ts'
import { drawFigure } from '../../../app/src/renderer/map/iso/personArt.ts'
import { drawStand, drawWalkSE, W, H } from './habbo-dirs.mjs'

const ANCHOR = [12, 44]
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const OUT = 'mockup-a'
fs.mkdirSync(OUT, { recursive: true })

// 그림 여러 개를 가로로 나란히 k배로 (투명 배경)
function strip(grids, k, gap = 6) {
  const TW = grids.reduce((s, g) => s + g.w, 0) + gap * (grids.length - 1)
  const h = Math.max(...grids.map((g) => g.h))
  const o = new Uint8ClampedArray(TW * k * h * k * 4)
  let ox = 0
  for (const g of grids) {
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const c = g.c[y * g.w + x]
      if (!c) continue
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) o.set([...rgb(c), 255], ((y * k + dy) * TW * k + (ox + x) * k + dx) * 4)
    }
    ox += g.w + gap
  }
  return png(TW * k, h * k, o)
}

const stands = ['SE', 'SW', 'NE', 'NW'].map(drawStand)
fs.writeFileSync(`${OUT}/se-4x.png`, strip([stands[0]], 4))
fs.writeFileSync(`${OUT}/dirs-4x.png`, strip(stands, 4))
fs.writeFileSync(`${OUT}/walk-4x.png`, strip([0, 1, 2, 3].map(drawWalkSE), 4))

// ── 바닥 크기 비교: 32×16 칸 4×3, 지금 앱 책상·의자, 하보식 새 직원(서기 SE), 지금 앱 직원 ──
const HW = 16, HH = 8
const CW = 200, CH = 120
const px = new Uint8ClampedArray(CW * CH * 4)
const setPx = (x, y, [r, g, b], a = 255) => {
  x = Math.round(x); y = Math.round(y)
  if (x < 0 || y < 0 || x >= CW || y >= CH) return
  const i = (y * CW + x) * 4, t = a / 255
  px[i] = px[i] * (1 - t) + r * t; px[i + 1] = px[i + 1] * (1 - t) + g * t; px[i + 2] = px[i + 2] * (1 - t) + b * t; px[i + 3] = 255
}
const O = [CW / 2 - 8, 40] // (0,0) 칸 위 꼭짓점
const P = (gx, gy) => [O[0] + (gx - gy) * HW, O[1] + (gx + gy) * HH]
for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) setPx(x, y, [226, 228, 232])
// 바닥 칸: 칸마다 마름모를 칠하고 테두리를 그린다
const GX = 4, GY = 3
for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
  const [tx, ty] = P(gx, gy)
  for (let y = 0; y <= 2 * HH; y++) {
    const half = (y <= HH ? y : 2 * HH - y) * 2
    for (let x = -half; x < half; x++) {
      const edge = x === -half || x === half - 1
      setPx(tx + x, ty + y, edge ? [168, 150, 122] : (gx + gy) % 2 ? [214, 196, 164] : [206, 187, 154])
    }
  }
}
const blitCv = (cv, x0, y0) => {
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
    const i = (y * cv.w + x) * 4
    if (cv.px[i + 3]) setPx(x0 + x, y0 + y, [cv.px[i], cv.px[i + 1], cv.px[i + 2]], cv.px[i + 3])
  }
}
const blitGrid = (g, ax, ay, at) => {
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.c[y * g.w + x]; if (c) setPx(at[0] - ax + x, at[1] - ay + y, rgb(c)) }
}
const shadow = ([x, y]) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -7; dx <= 7; dx++) if ((dx / 7.5) ** 2 + (dy / 2.6) ** 2 <= 1) setPx(x + dx, y + dy, [0, 0, 0], 60) }
const item = (id, gx, gy, role) => { const a = artItem(id, 0, role); const [x, y] = P(gx, gy); blitCv(a.cv, x - a.o[0], y - a.o[1]) }
const center = (gx, gy) => { const [x, y] = P(gx + 0.5, gy + 0.5); return [x, y] }
// 뒤에서 앞으로 그린다
item('chair', 2, 0)
const hb = drawStand('SE')
const c1 = center(1, 1); shadow(c1); blitGrid(hb, ANCHOR[0], ANCHOR[1], c1) // 책상 왼쪽 칸
item('desk', 2, 1)
const cur = drawFigure({ h: '#7A482B', s: '#F8D5C2', c: '#364156', p: '#2B2E3B', b: '#2B2E3B', hair: 2, top: 4 }, 'stand', 'SE')
let bot = 0
for (let y = 0; y < cur.h; y++) for (let x = 0; x < cur.w; x++) if (cur.p[y * cur.w + x]) bot = y
const c2 = center(0, 2); shadow(c2)
blitGrid({ w: cur.w, h: cur.h, c: cur.p }, Math.floor(cur.w / 2), bot, c2)
fs.writeFileSync(`${OUT}/floor-1x.png`, png(CW, CH, px))
console.log('바닥 그림', CW, CH, '하보 직원 위치', c1, '지금 직원 위치', c2, '지금 직원 크기', cur.w, cur.h)
