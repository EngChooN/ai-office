// 3단계 스프라이트 시트: sheet/habbo-sheet.png (1배). 행 = SE, NE / 열 = 서기·걷기0~3·앉기(타자)0~1. 셀 32×48, 발 앵커 (16,44).
import fs from 'node:fs'
import { draw3, W, ANCHOR } from './gen3.mjs'
import { PAL, H } from './habbo-se-1c.mjs'
import { toPng } from './render-step3.mjs'
const g = draw3(), COLS = ['std', 'wlk0', 'wlk1', 'wlk2', 'wlk3', 'sit0', 'sit1'], ROWS = ['SE', 'NE']
const SW = W * COLS.length, SH = H * ROWS.length, out = new Array(SW * SH).fill(null)
ROWS.forEach((d, r) => COLS.forEach((f, k) => g[d][f].c.forEach((v, i) => { if (v) out[(r * H + (i / W | 0)) * SW + k * W + i % W] = v })))
fs.mkdirSync('sheet', { recursive: true })
fs.writeFileSync('sheet/habbo-sheet.png', toPng(out, 1, SW, SH))
fs.writeFileSync('step3/sheet-4x.png', toPng(out, 4, SW, SH))
// 앉기 수치: 머리 꼭대기, 몸(구두 제외) 맨 아래 칸(테두리 포함), 구두 맨 아래
const shoe = [PAL.L, PAL.K, PAL.J]
for (const d of ROWS) {
  const c = g[d].sit0.c
  let top = H, body = 0, low = 0
  for (let i = 0; i < W * H; i++) {
    if (!c[i]) continue
    const y = i / W | 0; top = Math.min(top, y); low = Math.max(low, y)
    if (c[i] !== PAL.o && !shoe.includes(c[i])) body = Math.max(body, y)
  }
  const s = g[d].std.c; let stop = H; for (let i = 0; i < W * H; i++) if (s[i]) { stop = Math.min(stop, i / W | 0) }
  console.log(d, { 서기정수리: stop, 앉기정수리: top, 앵커y: ANCHOR[1], 앉은키: ANCHOR[1] - top, 몸맨아래_테두리포함: body + 1, 뜨는칸: ANCHOR[1] - (body + 1), 그림맨아래: low })
}
