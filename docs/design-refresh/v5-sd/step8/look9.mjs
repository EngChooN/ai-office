// 8단계 확인: node step8/look9.mjs <출력png> [배율] — 포니테일·울프컷 hair8 vs hair9, 앞(SE)·뒤(NE) + 참고 댄디
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND as C8, parse as p8 } from '../hair8.mjs'
import { CAND as C9, parse as p9 } from '../hair9.mjs'
const [out, k = 10] = process.argv.slice(2), L = []
for (const d of ['SE', 'NE']) for (const s of [3, 4]) {
  L.push({ d, k: 0, top: 4, hair: s, T: p8(C8[s][d]) })
  L.push({ d, k: 0, top: 4, hair: s, T: p9(C9.find((c) => c.slot === s)[d]) })
}
fs.writeFileSync(out, grid(L, 4, +k))
