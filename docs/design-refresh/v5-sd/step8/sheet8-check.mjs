// 8단계 시트 확인: node step8/sheet8-check.mjs <출력png> [배율] — 8종 머리(정식 시트 경로) × 서기·걷기1~4·타자1·숙이기·컵 내려놓기, 위 SE · 아래 NE
import fs from 'node:fs'
import { grid } from '../look4.mjs'
const [out, k = 4] = process.argv.slice(2), L = [], COLS = [0, 1, 2, 3, 4, 5, 13, 23]
for (let s = 0; s < 8; s++) for (const d of ['SE', 'NE']) for (const c of COLS) L.push({ d, k: c, top: s % 5, hair: s })
fs.writeFileSync(out, grid(L, COLS.length * 2, +k))
