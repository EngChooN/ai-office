// 7단계 확인: node step7/look8.mjs <출력png> [배율] [하이라이트톤] — 1·2번 지금 vs 새, 앞(SE)·뒤(NE)
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND as C7, parse as p7 } from '../hair7.mjs'
import { CAND as C8, parse as p8, setHL } from '../hair8.mjs'
const [out, k = 10, hl = 3] = process.argv.slice(2)
setHL(+hl)
const L = []
for (const d of ['SE', 'NE']) for (const s of [0, 1]) {
  L.push({ d, k: 0, top: 4, hair: s, T: p7(C7[s][d]) })
  L.push({ d, k: 0, top: 4, hair: s, T: p8(C8[s][d]) })
}
fs.writeFileSync(out, grid(L, 4, +k))
