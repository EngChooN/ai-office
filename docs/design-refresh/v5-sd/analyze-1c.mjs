// 1c단계 1: 하보 참고(ref/bob-std-d2-s.png)에서 실루엣·비율을 뽑고, 지난 그림(habbo-se.mjs)과 줄마다 폭을 비교한다.
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { png } from '../v4/preview-v2.mjs'
import { drawSE_stand, W, H } from './habbo-se.mjs'

export function readPng(f) {
  const t = execSync(`magick ${f} -depth 8 txt:-`).toString().split('\n')
  const [, w, h] = t[0].match(/(\d+),(\d+)/).map(Number)
  const c = new Array(w * h).fill(null)
  for (const l of t.slice(1)) {
    const m = l.match(/^(\d+),(\d+): \((\d+),(\d+),(\d+),(\d+)/)
    if (!m) continue
    const [, x, y, r, g, b, a] = m.map(Number)
    if (a >= 128) c[y * w + x] = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
  }
  return { w, h, c }
}
// 참고를 우리 캔버스(24×48)로 옮긴다: 발 밑줄 y54→44, 가로 -2 (발 중심 ≈ x14, 지난 그림과 같은 자리)
export const DX = -2, DY = -10
export function refOnCanvas() {
  const r = readPng('ref/bob-std-d2-s.png')
  const c = new Array(W * H).fill(null)
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const v = r.c[y * r.w + x]; if (!v) continue
    const X = x + DX, Y = y + DY
    if (X < 0 || Y < 0 || X >= W || Y >= H) throw new Error('밖으로 나감 ' + x + ',' + y)
    c[Y * W + X] = v
  }
  return c
}
const span = (c, y) => { let l = -1, r = -1; for (let x = 0; x < W; x++) if (c[y * W + x]) { if (l < 0) l = x; r = x } return l < 0 ? null : [l, r] }
const bbox = (c) => { let t = H, b = -1; for (let y = 0; y < H; y++) if (span(c, y)) { t = Math.min(t, y); b = y } const xs = []; for (let y = t; y <= b; y++) xs.push(...span(c, y)); return { t, b, l: Math.min(...xs), r: Math.max(...xs) } }

if (process.argv[1].endsWith('analyze-1c.mjs')) {
  const ref = refOnCanvas()
  const old = drawSE_stand().c
  // 템플릿 마스크 png (검정 = 실루엣)
  const o = new Uint8ClampedArray(W * H * 4)
  ref.forEach((v, i) => v && o.set([0, 0, 0, 255], i * 4))
  fs.mkdirSync('step1c', { recursive: true })
  fs.writeFileSync('step1c/template-mask.png', png(W, H, o))
  const rb = bbox(ref), ob = bbox(old)
  console.log('참고 bbox', rb, '폭', rb.r - rb.l + 1, '키', rb.b - rb.t + 1)
  console.log('지난 bbox', ob, '폭', ob.r - ob.l + 1, '키', ob.b - ob.t + 1)
  // 지난 그림을 발 밑줄 맞춰 세로 정렬, 가로는 겹침 최대
  const sh = rb.b - ob.b
  let best = null
  for (let dx = -4; dx <= 4; dx++) {
    let on = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x - dx, Y = y - sh; if (X >= 0 && X < W && Y >= 0 && Y < H && old[Y * W + X] && ref[y * W + x]) on++ }
    if (!best || on > best.on) best = { dx, on }
  }
  const al = new Array(W * H).fill(null)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x - best.dx, Y = y - sh; if (X >= 0 && X < W && Y >= 0 && Y < H) al[y * W + x] = old[Y * W + X] }
  console.log('정렬', sh, best)
  let onlyR = 0, onlyO = 0
  for (let y = rb.t; y <= rb.b; y++) {
    const a = span(ref, y), b = span(al, y)
    let oR = 0, oO = 0; for (let x = 0; x < W; x++) { const p = !!ref[y * W + x], q = !!al[y * W + x]; if (p && !q) oR++; if (q && !p) oO++ }
    onlyR += oR; onlyO += oO
    console.log(y, 'ref', a && a.join('-'), a ? a[1] - a[0] + 1 : 0, '| old', b && b.join('-'), b ? b[1] - b[0] + 1 : 0, '| 차', (b ? b[1] - b[0] + 1 : 0) - (a ? a[1] - a[0] + 1 : 0), '참고만', oR, '지난만', oO)
  }
  console.log('합계 참고만', onlyR, '지난만', onlyO)
}
