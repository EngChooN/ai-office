// 3단계 재료: 하보 공식 걷기·앉기, 새 그림(4배·1배), 실루엣 차이 → step3/. 합치기는 make-step3.sh
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { draw3, W } from './gen3.mjs'
import { H } from './habbo-se-1c.mjs'
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export function toPng(cells, k, w = W, h = H) {
  const o = new Uint8ClampedArray(w * k * h * k * 4)
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) { const c = cells[(y / k | 0) * w + (x / k | 0)]; if (c) o.set([...rgb(c), 255], (y * w * k + x) * 4) }
  return png(w * k, h * k, o)
}
const g = draw3()
fs.mkdirSync('step3', { recursive: true })
const stats = []
for (const d of ['SE', 'NE']) for (const f of ['wlk0', 'wlk1', 'wlk2', 'wlk3', 'sit0', 'sit1']) {
  const fr = g[d][f]
  fs.writeFileSync(`step3/ref-${d}-${f}-4x.png`, toPng(fr.ref, 4))
  fs.writeFileSync(`step3/new-${d}-${f}-4x.png`, toPng(fr.c, 4))
  fs.writeFileSync(`step3/new-${d}-${f}-1x.png`, toPng(fr.c, 1))
  let diff = 0, blackIn = 0, edgeNB = 0
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!fr.c[y * W + x]
  for (let i = 0; i < W * H; i++) {
    if (!!fr.ref[i] !== !!fr.c[i]) diff++
    const x = i % W, y = i / W | 0
    if (!m(x, y)) continue
    const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b)), blk = fr.c[i] === '#000000'
    if (blk && !e) blackIn++; if (e && !blk) edgeNB++
  }
  let top = H, bot = 0; for (let i = 0; i < W * H; i++) if (fr.c[i]) { top = Math.min(top, i / W | 0); bot = Math.max(bot, i / W | 0) }
  stats.push({ d, f, diff, blackIn, edgeNB, dy: fr.dy ?? g[d].sitBase.dy, top, bot })
}
console.table(stats)
for (const d of ['SE', 'NE']) fs.writeFileSync(`step3/new-${d}-std-1x.png`, toPng(g[d].std.c, 1))
