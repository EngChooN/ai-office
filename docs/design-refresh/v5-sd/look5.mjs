// 5단계 확인: node look5.mjs <출력png> [열 k] — 윗줄 하보 SE·NE(4배), 아랫줄 우리 8종 SE·NE(4배, 정장+미리보기 색)
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import { grid } from './look4.mjs'
import { HABBO_HAIR } from './hair5.mjs'
const [out, k = 0] = process.argv.slice(2)
const t = 'step5/tmp-look'; fs.mkdirSync(t, { recursive: true })
const L = []; for (const d of ['SE', 'NE']) for (let s = 0; s < 8; s++) L.push({ d, k: +k, top: 4, hair: s })
fs.writeFileSync(`${t}/ours.png`, grid(L, 16, 4))
const refs = []; for (const dn of [2, 0]) for (let s = 0; s < 8; s++) refs.push(`ref5/hair${s}-hr${HABBO_HAIR[s][0]}-d${dn}-s.png`)
// 하보 33×56 → 우리 칸 위치(+2, −10)에 맞춰 34×50 칸으로
execSync(`magick ${refs.map((f) => `\\( ${f} -background '#DCDFE4' -flatten -crop 32x48-2+10 +repage -background '#DCDFE4' -extent 32x48 -bordercolor '#DCDFE4' -border 1 \\)`).join(' ')} +append -scale 400% ${t}/ref.png`)
execSync(`magick ${t}/ref.png ${t}/ours.png -background white -append ${out}`)
