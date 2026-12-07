// 1c단계 비교 그림 재료: 참고(우리 캔버스로 옮김)·마스크 겹침·새 SE 서기 → step1c/. 합치기는 make-step1c.sh
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { drawSE_stand_1c, W, H } from './habbo-se-1c.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
function toPng(cells, k) {
  const o = new Uint8ClampedArray(W * k * H * k * 4)
  for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) {
    const c = cells[(y / k | 0) * W + (x / k | 0)]
    if (c) o.set([...rgb(c), 255], (y * W * k + x) * 4)
  }
  return png(W * k, H * k, o)
}
const g = drawSE_stand_1c()
// 겹침: 둘 다 = 회색, 참고에만 = 빨강, 새 그림에만 = 파랑
let both = 0, onlyR = 0, onlyN = 0
const ov = g.c.map((v, i) => {
  const a = !!g.ref[i], b = !!v
  if (a && b) { both++; return '#8A8F99' }
  if (a) { onlyR++; return '#E0322F' }
  if (b) { onlyN++; return '#2F6FE0' }
  return null
})
fs.mkdirSync('step1c', { recursive: true })
fs.writeFileSync('step1c/ref-4x.png', toPng(g.ref, 4))
fs.writeFileSync('step1c/overlay-4x.png', toPng(ov, 4))
fs.writeFileSync('step1c/new-4x.png', toPng(g.c, 4))
fs.writeFileSync('step1c/new-1x.png', toPng(g.c, 1))
// 규칙 1 검사: 검정은 모두 바깥 테두리인가
const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!g.c[y * W + x]
let blackIn = 0, edgeNotBlack = 0
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!m(x, y)) continue
  const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b))
  const blk = g.c[y * W + x] === '#000000'
  if (blk && !edge) blackIn++
  if (edge && !blk) edgeNotBlack++
}
console.log({ both, onlyR, onlyN, blackIn, edgeNotBlack, colors: new Set(g.c.filter(Boolean)).size })
