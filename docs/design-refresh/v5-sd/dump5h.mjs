// 5단계: 옮긴 머리 격자 출력. node dump5h.mjs <s> <SE|NE>  (o 외곽선 · 3 하이라이트 · 0 밝음 · 1 기본 · 2 그림자 · L 안쪽선)
import { habboHair } from './hair5.mjs'
const [s, d] = process.argv.slice(2), m = habboHair(+s, d)
for (let y = 0; y < 30; y++) { let r = ''; for (let x = 0; x < 32; x++) { const v = m.get(y * 32 + x); r += !v ? '.' : v.kind === 'o' ? 'o' : v.line ? 'L' : String(v.t) } console.log(String(y).padStart(2), r) }
