// 2단계 비교 그림 재료: 하보 공식 4방향(d2·d4·d0·d6)·새 4방향·NE 겹침 → step2/. 합치기는 make-step2.sh
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { draw4, refOnCanvasOf, W, H } from './habbo-ne-2.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function toPng(cells, k) {
  const o = new Uint8ClampedArray(W * k * H * k * 4)
  for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) {
    const c = cells[(y / k | 0) * W + (x / k | 0)]
    if (c) o.set([...rgb(c), 255], (y * W * k + x) * 4)
  }
  return png(W * k, H * k, o)
}
const g = draw4()
const D = { SE: 2, SW: 4, NE: 0, NW: 6 }
fs.mkdirSync('step2', { recursive: true })
for (const [k, d] of Object.entries(D)) {
  const ref = refOnCanvasOf(`ref/bob-std-d${d}-s.png`, d === 4 || d === 6 ? -7 : undefined)
  fs.writeFileSync(`step2/ref-${k}-4x.png`, toPng(ref, 4))
  fs.writeFileSync(`step2/new-${k}-4x.png`, toPng(g[k].c, 4))
  fs.writeFileSync(`step2/new-${k}-1x.png`, toPng(g[k].c, 1))
  // 반전한 새 그림 실루엣이 하보 공식 반전 그림과 몇 칸 다른가(가로 이동 허용)
  let best = null
  for (let dx = -6; dx <= 6; dx++) {
    let diff = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x - dx, a = !!ref[y * W + x], b = X >= 0 && X < W && !!g[k].c[y * W + X]
      if (a !== b) diff++
    }
    if (!best || diff < best.diff) best = { dx, diff }
  }
  console.log(k, '하보 d' + d + '와 실루엣 차이', best)
}
// NE 겹침: 둘 다 = 회색, 참고에만 = 빨강, 새 그림에만 = 파랑
const ne = g.NE
let both = 0, onlyR = 0, onlyN = 0
const ov = ne.c.map((v, i) => {
  const a = !!ne.ref[i], b = !!v
  if (a && b) { both++; return '#8A8F99' }
  if (a) { onlyR++; return '#E0322F' }
  if (b) { onlyN++; return '#2F6FE0' }
  return null
})
fs.writeFileSync('step2/overlay-NE-2x.png', toPng(ov, 2))
// 규칙 1 검사
const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!ne.c[y * W + x]
let blackIn = 0, edgeNotBlack = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!m(x, y)) continue
  const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b))
  const blk = ne.c[y * W + x] === '#000000'
  if (blk && !edge) blackIn++
  if (edge && !blk) edgeNotBlack++
}
console.log('NE', { both, onlyR, onlyN, blackIn, edgeNotBlack, colors: new Set(ne.c.filter(Boolean)).size })
