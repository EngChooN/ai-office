// 8단계 2차 확인: node step8/look10.mjs <출력png> [배율] — 포니테일·울프컷 hair9(이전) vs hair10(새안), 위 앞(SE)·아래 뒤(NE)
import fs from 'node:fs'
import { grid } from '../look4.mjs'
import { CAND as C9, parse as p9 } from '../hair9.mjs'
import { CAND as C10, parse as p10 } from '../hair10.mjs'
const [out, k = 10] = process.argv.slice(2), L = []
for (const d of ['SE', 'NE']) for (const s of [3, 4]) {
  L.push({ d, k: 0, top: 4, hair: s, T: p9(C9.find((c) => c.slot === s)[d]) })
  L.push({ d, k: 0, top: 4, hair: s, T: p10(C10.find((c) => c.slot === s)[d]) })
}
fs.writeFileSync(out, grid(L, 4, +k))
