// 6단계 확인: node look7.mjs <출력png> [배율] — 윗줄 지금 8종 SE · 아랫줄 후보(hair7.mjs) SE, 정장 + 미리보기 색
import fs from 'node:fs'
import { grid } from './look4.mjs'
import { CAND, parse } from './hair7.mjs'
const [out, k = 8] = process.argv.slice(2)
const L = []
for (let s = 0; s < 8; s++) L.push({ d: 'SE', k: 0, top: 4, hair: s })
for (const c of CAND) L.push({ d: 'SE', k: 0, top: 4, hair: c.slot, T: parse(c.SE) })
fs.writeFileSync(out, grid(L, 8, +k))
