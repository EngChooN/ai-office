// node step7/final.mjs <출력png> — 지금(hair7) vs 새(hair8), 앞(SE)·뒤(NE) 4줄 × 8종
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND as C7, parse as p7 } from '../hair7.mjs'
import { CAND as C8, parse as p8 } from '../hair8.mjs'
const [out, k = 8] = process.argv.slice(2), L = []
for (const d of ['SE', 'NE']) for (const [C, P] of [[C7, p7], [C8, p8]]) for (const c of C) L.push({ d, k: 0, top: 4, hair: c.slot, T: P(c[d]) })
fs.writeFileSync(out, grid(L, 8, +k))
