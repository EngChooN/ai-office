// 4단계 확인용 격자: node look4.mjs <이름> <배율> '<칸 목록 JSON>'
// 칸: {d, k(열 번호), top, hair, face, head, pal?: 'preview'|{hair,skin,top,pants 기본색}}  — 한 줄에 cols개
import fs from 'node:fs'
import { W, H, PREVIEW, hexOf, bodyLayer, topLayer, hairLayer, itemLayer } from './gen4.mjs'
import { png } from '../v4/preview-v2.mjs'
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const over = (...ls) => { const o = new Array(W * H).fill(null); for (const l of ls) if (l) l.forEach((v, i) => { if (v) o[i] = v }); return o }
export const fig = (c) => over(bodyLayer(c.d, c.k), c.top == null ? null : topLayer(c.d, c.top, c.k), c.hair == null ? null : hairLayer(c.d, c.hair, c.k, c.T), c.face ? itemLayer('face', c.d, c.face, c.k) : null, c.head ? itemLayer('head', c.d, c.head, c.k) : null)
export function grid(list, cols, k, bg = '#DCDFE4', palOf = () => PREVIEW) {
  const rows = Math.ceil(list.length / cols), w = cols * (W + 2), h = rows * (H + 2)
  const o = new Uint8ClampedArray(w * k * h * k * 4)
  const put = (x, y, c) => { for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) o.set([...rgb(c), 255], ((y * k + b) * w * k + x * k + a) * 4) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, bg)
  list.forEach((c, n) => {
    const ox = (n % cols) * (W + 2) + 1, oy = ((n / cols) | 0) * (H + 2) + 1, F = fig(c), pal = palOf(c)
    F.forEach((g, i) => { const hx = hexOf(g, pal); if (hx) put(ox + (i % W), oy + ((i / W) | 0), hx) })
  })
  return png(w * k, h * k, o)
}
if (process.argv[1].endsWith('look4.mjs')) {
  const [name, k, json, cols] = process.argv.slice(2)
  const list = JSON.parse(json)
  fs.writeFileSync(`step4/${name}.png`, grid(list, +cols || list.length, +k))
}
