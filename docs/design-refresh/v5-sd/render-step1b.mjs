// 1b단계: 하보식 SE 서기를 1x·4x PNG로. 비교 합성은 magick으로 (make-step1b.sh). 앱 코드는 읽기만.
import fs from 'node:fs'
import { drawFigure } from '../../../app/src/renderer/map/iso/personArt.ts'
import { png } from '../v4/preview-v2.mjs'
import { drawSE_stand, W, H } from './habbo-se.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function toPng(w, h, cells, k) {
  const o = new Uint8ClampedArray(w * k * h * k * 4)
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
    const c = cells[(y / k | 0) * w + (x / k | 0)]
    if (c) o.set([...rgb(c), 255], (y * w * k + x) * 4)
  }
  return png(w * k, h * k, o)
}
fs.mkdirSync('step1b', { recursive: true })
const g = drawSE_stand()
for (const k of [1, 4]) fs.writeFileSync(`step1b/habbo-${k}x.png`, toPng(W, H, g.c, k))
fs.writeFileSync('habbo-se-stand.png', toPng(W, H, g.c, 1))
// 지금 캐릭터(규격 팔레트에 가까운 색 · 단발 + 정장)
const cur = drawFigure({ h: '#7A482B', s: '#F8D5C2', c: '#364156', p: '#2B2E3B', b: '#2B2E3B', hair: 2, top: 4 }, 'stand', 'SE')
for (const k of [1, 4]) fs.writeFileSync(`step1b/cur-${k}x.png`, toPng(cur.w, cur.h, cur.p, k))
// 키·머리 비율
let top = H, bot = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g.c[y * W + x]) { top = Math.min(top, y); bot = Math.max(bot, y) }
console.log('키', bot - top + 1, '위', top, '아래', bot)
