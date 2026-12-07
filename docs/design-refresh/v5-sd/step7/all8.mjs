// node step7/all8.mjs <출력png> [배율] — 새 8종: 윗줄 앞(SE) · 아랫줄 뒤(NE)
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND, parse } from '../hair8.mjs'
const [out, k = 8] = process.argv.slice(2), L = []
for (const d of ['SE', 'NE']) for (const c of CAND) L.push({ d, k: 0, top: 4, hair: c.slot, T: parse(c[d]) })
fs.writeFileSync(out, grid(L, 8, +k))
