// 작업 확인용: 참고(위)와 새 그림(아래)을 4배로 한 줄씩. 결과는 /tmp에만.
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { drawStand, drawWalkSE, W, H } from './habbo-dirs.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const out = process.argv[2] ?? '/tmp/hb/preview'
const grids = [...['SE', 'SW', 'NE', 'NW'].map(drawStand), ...[0, 1, 2, 3].map(drawWalkSE)]
const k = 4, gap = 4
const TW = grids.length * (W + gap)
const o = new Uint8ClampedArray(TW * k * H * k * 4)
grids.forEach((g, n) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = g.c[y * W + x]
    const [r, gg, b] = c ? rgb(c) : (x + y) % 2 ? [210, 214, 220] : [200, 204, 210]
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) o.set([r, gg, b, 255], ((y * k + dy) * TW * k + (n * (W + gap) + x) * k + dx) * 4)
  }
})
fs.writeFileSync(out + '.png', png(TW * k, H * k, o))
// 실루엣(검정) 버전 — 참고와 윤곽 비교용
const s = new Uint8ClampedArray(TW * H * 4)
grids.forEach((g, n) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g.c[y * W + x]) s.set([0, 0, 0, 255], (y * TW + n * (W + gap) + x) * 4) })
fs.writeFileSync(out + '-sil.png', png(TW, H, s))
