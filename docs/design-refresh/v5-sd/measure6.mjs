// 5단계 다시 그리기 검사: 하보 원본(우리 칸 위치에 맞춘 hair5.habboHair)과 우리 머리 레이어(서기 칸)를 겹쳐 같은 칸 비율을 센다.
// 같은 칸 = 같은 자리에 같은 값(외곽선끼리, 또는 같은 명암 단계). 분모 = 하보 머리 칸 수. node measure6.mjs
import { habboHair } from './hair5.mjs'
import { hairLayer } from './gen4.mjs'
const key = (v) => (v.kind === 'o' || v.p === 'o' ? 'o' : v.kind === 'in' ? 't' + v.t : v.p === 'hair' ? 't' + v.t : 'x')
const rows = []
for (let s = 0; s < 8; s++) {
  const r = { s }
  for (const d of ['SE', 'NE']) {
    const hb = habboHair(s, d), L = hairLayer(d, s, 0)
    let same = 0, occ = 0, ours = 0
    L.forEach((g) => g && ours++)
    for (const [i, v] of hb) { const g = L[i]; if (!g) continue; occ++; if (key(g) === key(v)) same++ }
    r[d] = { same, n: hb.size, pct: Math.round((100 * same) / hb.size), cover: Math.round((100 * occ) / hb.size) }
  }
  rows.push(r)
}
for (const r of rows) console.log(`머리${r.s}  SE 같은 칸 ${r.SE.same}/${r.SE.n} = ${r.SE.pct}% (자리만 겹침 ${r.SE.cover}%)  ·  NE 같은 칸 ${r.NE.same}/${r.NE.n} = ${r.NE.pct}% (자리만 겹침 ${r.NE.cover}%)`)
