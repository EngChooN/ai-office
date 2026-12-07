// 지금 직원(댄디컷+셔츠) SE·NE 서기 1배 png: node ../hires-2x/auto/base.mjs (v5-sd 폴더에서)
import fs from 'node:fs'
import { grid } from '../../v5-sd/look4.mjs'
for (const d of ['SE', 'NE']) fs.writeFileSync(`../hires-2x/auto/now-${d}.png`, grid([{ d, k: 0, top: 2, hair: 0 }], 1, 1))
