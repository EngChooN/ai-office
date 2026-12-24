// 3단계 보조: 새 그림을 팔레트 글자 지도로 출력 (node dump3.mjs SE wlk1)
import { draw3, W } from './gen3.mjs'
import { PAL, H } from './habbo-se-1c.mjs'
const inv = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [v, k]))
const g = draw3(), [d, f] = process.argv.slice(2), c = g[d][f].c
for (let y = 0; y < H; y++) { const s = Array.from({ length: W }, (_, x) => c[y * W + x] ? inv[c[y * W + x]] : '.').join(''); if (s.replace(/\./g, '')) console.log(String(y).padStart(2), s) }
