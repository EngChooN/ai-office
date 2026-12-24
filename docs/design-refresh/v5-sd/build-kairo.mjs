// 시안 B(카이로소프트식) 한 장 만들기: node build-kairo.mjs  (필요: node 24+, magick)
// 앱 코드는 읽기만 한다(가구 픽셀: isoArt.ts artItem). 참고 이미지는 ref-kairo/에 있고 앱에는 넣지 않는다.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { png } from '../v4/preview-v2.mjs'
import { artItem } from '../../../app/src/renderer/map/iso/isoArt.ts'
import { drawFigure, flip, W, H, ANCHOR } from './kairo-se.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const OUT = 'step-kairo'
fs.mkdirSync(OUT, { recursive: true })

/** RGBA 버퍼 (w×h) */
const newBuf = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) })
const set = (b, x, y, c) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.d.set(c, (y * b.w + x) * 4) }
const savePng = (b, name, k = 1) => {
  const o = new Uint8ClampedArray(b.w * k * b.h * k * 4)
  for (let y = 0; y < b.h * k; y++) for (let x = 0; x < b.w * k; x++) o.set(b.d.subarray(((y / k | 0) * b.w + (x / k | 0)) * 4, ((y / k | 0) * b.w + (x / k | 0)) * 4 + 4), (y * b.w * k + x) * 4)
  fs.writeFileSync(`${OUT}/${name}`, png(b.w * k, b.h * k, o))
}
const figBuf = (f) => { const b = newBuf(f.w, f.h); f.c.forEach((c, i) => { if (c) b.d.set([...rgb(c), 255], i * 4) }); return b }
const blit = (dst, src, dx, dy) => { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const j = (y * src.w + x) * 4; if (src.d[j + 3]) { const a = src.d[j + 3] / 255, k = ((dy + y) * dst.w + dx + x) * 4; if (dx + x < 0 || dy + y < 0 || dx + x >= dst.w || dy + y >= dst.h) continue; for (let i = 0; i < 3; i++) dst.d[k + i] = dst.d[k + i] * (1 - a) + src.d[j + i] * a; dst.d[k + 3] = 255 } } }

// ── 캐릭터 (SE·SW·NE·NW 서기, SE 걷기 4프레임) ──
const se = drawFigure('SE', 'stand'), ne = drawFigure('NE', 'stand')
const dirs = { SE: se, SW: flip(se), NE: ne, NW: flip(ne) }
const walk = [0, 1, 2, 3].map((i) => drawFigure('SE', `walk${i}`))
for (const [n, f] of Object.entries(dirs)) { savePng(figBuf(f), `kairo-${n}-4x.png`, 4) }
walk.forEach((f, i) => savePng(figBuf(f), `kairo-walk${i}-4x.png`, 4))
savePng(figBuf(se), 'kairo-SE-8x.png', 8)
savePng(figBuf(se), 'kairo-SE-1x.png', 1)

// ── 1배 크기 장면: 32×16 바닥 칸 + 지금 앱 책상·의자 1개 + 캐릭터 ──
const SW_ = 150, SH_ = 90
const scene = newBuf(SW_, SH_)
for (let i = 0; i < SW_ * SH_; i++) scene.d.set([0xe9, 0xe3, 0xd6, 255], i * 4)
const O = [75, 14] // (0,0)칸 위 꼭짓점
const P = (gx, gy) => [O[0] + (gx - gy) * 16, O[1] + (gx + gy) * 8]
for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 5; gy++) {
  const [cx, cy] = P(gx, gy)
  const base = (gx + gy) % 2 ? [0xdc, 0xc7, 0xa4] : [0xd2, 0xbb, 0x96]
  for (let y = 0; y < 16; y++) {
    const half = y < 8 ? y * 2 + 1 : (15 - y) * 2 + 1
    for (let x = -half; x < half; x++) set(scene, cx + x, cy + y, [...base, 255])
  }
}
const item = (id, r, gx, gy) => { const a = artItem(id, r); const [x, y] = P(gx, gy); const b = newBuf(a.cv.w, a.cv.h); b.d.set(a.cv.px); blit(scene, b, x - a.o[0], y - a.o[1]) }
const person = (f, gx, gy) => { const [x, y] = P(gx, gy); blit(scene, figBuf(f), x - ANCHOR[0], y + 8 - ANCHOR[1] - 1) }
const sizes = {}
for (const id of ['desk', 'chair']) { const a = artItem(id, 0); sizes[id] = { w: a.cv.w, h: a.cv.h, tiles: [a.w, a.d] } }
console.log('가구 크기', JSON.stringify(sizes))
item('desk', 0, 1, 1)
item('chair', 0, 1, 3)
person(dirs.SE, 3, 3)
person(dirs.NW, 3, 1)
savePng(scene, 'scene-1x.png', 1)
savePng(scene, 'scene-3x.png', 3)

// ── 한 장으로 합치기 (magick) ──
const FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
const BG = '#E8E8E8'
const sh = (args) => execFileSync('magick', args, { stdio: 'inherit' })
const label = (text, size = 18, color = '#222') => ['(', '-background', BG, '-fill', color, '-font', FONT, '-pointsize', String(size), `label:${text}`, ')']
const tile = (file, cap) => ['(', ...['(', file, ')'], ...label(cap, 15, '#444'), '-background', BG, '-gravity', 'center', '-append', ')']
const sty = (file, cap, bg = '#D8D8D8') => ['(', '(', file, '-background', bg, '-alpha', 'remove', '-bordercolor', bg, '-border', '14', ')', ...label(cap, 15, '#444'), '-background', BG, '-gravity', 'center', '-append', ')']

const ref = `ref-kairo/gamedev-crop-4x.png`
sh(['ref-kairo/gamedev-screen.png', '-crop', '100x90+100+125', '+repage', '-filter', 'point', '-resize', '400%', ref])

const rowRef = [
  ...sty(ref, '참고: 게임 개발 스토리 화면 일부 (4배, 직원이 사무실 안에서 일하는 모습)', '#222'),
  ...sty(`${OUT}/kairo-SE-4x.png`, 'SE 서기 4배 (22×32)'),
  ...sty(`${OUT}/kairo-SE-8x.png`, 'SE 서기 8배 (확대)'),
]
sh([...rowRef, '-background', BG, '-gravity', 'north', '+append', `${OUT}/row1.png`])
sh([...['SE', 'SW', 'NE', 'NW'].flatMap((n) => sty(`${OUT}/kairo-${n}-4x.png`, `${n} 서기 4배` + (n === 'SW' || n === 'NW' ? ' (좌우 반전)' : ''))), '-background', BG, '-gravity', 'north', '+append', `${OUT}/row2.png`])
sh([...[0, 1, 2, 3].flatMap((i) => sty(`${OUT}/kairo-walk${i}-4x.png`, `걷기 ${i + 1}/4 (SE)`)), '-background', BG, '-gravity', 'north', '+append', `${OUT}/row3.png`])
sh([
  ...sty(`${OUT}/scene-1x.png`, '1배: 32×16 바닥 칸 · 앱 책상·의자 · 캐릭터 2명', '#D8D8D8'),
  ...sty(`${OUT}/scene-3x.png`, '같은 장면 3배 (눈으로 보기용)', '#D8D8D8'),
  '-background', BG, '-gravity', 'north', '+append', `${OUT}/row4.png`,
])
sh([
  ...label('시안 B — 카이로소프트식', 34),
  ...label('캐릭터 22×32칸(머리 15칸 ≈ 2.1등신) · 같은 색 계열 외곽선 · 3단 명암 · 눈 2점+볼터치 · 앱 캐릭터·가구와 맞추지 않음', 15, '#555'),
  `${OUT}/row1.png`, `${OUT}/row2.png`, `${OUT}/row3.png`, `${OUT}/row4.png`,
  '-background', BG, '-gravity', 'west', '-splice', '24x0', '-append', '-bordercolor', BG, '-border', '20', 'mockup-kairo.png',
])
