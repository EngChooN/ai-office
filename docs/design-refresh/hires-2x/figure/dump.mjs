// 지금 32x48 합성 그림을 의미(부위·단계) 그대로 JSON으로 꺼내기: (cd ../../v5-sd && node ../hires-2x/figure/dump.mjs)
import fs from 'node:fs'
import { fig } from '../../v5-sd/look4.mjs'
import { W, H, PREVIEW, hexOf } from '../../v5-sd/gen4.mjs'
const cases = { SE_h0t2: { d: 'SE', k: 0, top: 2, hair: 0 }, NE_h0t2: { d: 'NE', k: 0, top: 2, hair: 0 }, SE_h1t0: { d: 'SE', k: 0, top: 0, hair: 1 }, SE_bare: { d: 'SE', k: 0 }, NE_bare: { d: 'NE', k: 0 } }
const out = { W, H, PREVIEW, cells: {} }
for (const [n, c] of Object.entries(cases)) out.cells[n] = fig(c).map((g) => (g ? { ...g, hex: hexOf(g, PREVIEW) } : null))
fs.writeFileSync(new URL('./src-dump.json', import.meta.url), JSON.stringify(out))
console.log(W, H, JSON.stringify(PREVIEW))
