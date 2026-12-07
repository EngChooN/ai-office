// 1단계 확인용: 지금 캐릭터(SE 서기)와 SD 시안(SE 서기)을 1x·4x PNG로. 앱 코드는 읽기만.
import fs from 'node:fs'
import { drawFigure } from '../../../app/src/renderer/map/iso/personArt.ts'
import { png } from '../v4/preview-v2.mjs'
import { drawSE_stand, W, H } from './sd.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function toPng(w, h, cells, k, bg) {
  const o = new Uint8ClampedArray(w * k * h * k * 4)
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
    const c = cells[(y / k | 0) * w + (x / k | 0)]
    const i = (y * w * k + x) * 4
    if (c) o.set([...rgb(c), 255], i)
    else if (bg) o.set([...rgb(bg), 255], i)
  }
  return png(w * k, h * k, o)
}
// 지금 캐릭터: 규격 팔레트와 비슷한 색 · 단발 + 정장
const cur = drawFigure({ h: '#7A482B', s: '#F8D5C2', c: '#364156', p: '#2B2E3B', b: '#2B2E3B', hair: 2, top: 4 }, 'stand', 'SE')
const sd = drawSE_stand()
fs.mkdirSync('step1', { recursive: true })
for (const k of [1, 4]) {
  fs.writeFileSync(`step1/cur-${k}x.png`, toPng(cur.w, cur.h, cur.p, k))
  fs.writeFileSync(`step1/sd-${k}x.png`, toPng(W, H, sd.c, k))
}
fs.writeFileSync('se-stand.png', toPng(W, H, sd.c, 1))
// 문자 그림 (검수용)
const keyOf = new Map()
let txt = ''
for (let y = 0; y < H; y++) {
  let r = ''
  for (let x = 0; x < W; x++) { const c = sd.c[y * W + x]; if (!c) { r += '.'; continue } if (!keyOf.has(c)) keyOf.set(c, String.fromCharCode(65 + keyOf.size)); r += keyOf.get(c) }
  txt += String(y).padStart(2) + ' ' + r + '\n'
}
console.log(txt, [...keyOf].map(([c, k]) => k + '=' + c).join(' '))
console.log('cur', cur.w, cur.h)
