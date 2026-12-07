// hair7 윤곽 → hair8 초안 무늬(기본색 덩어리 + 왼쪽 위 하이라이트 띠 + 아래 끝 그림자)
import { CAND, parse } from '../hair7.mjs'
const W = 32
const out = []
for (const c of CAND.slice(2)) {
  out.push(`  // ${c.slot} ${c.name}`)
  for (const d of ['SE', 'NE']) {
    const M = parse(c[d]); const g = new Map()
    for (const [i, r] of M) g.set(i, r.kind === 'o' ? 'o' : r.kind === 'fix' ? ({ '#F07870': 'a', '#D9443F': 'b', '#A82E2B': 'c' }[r.c]) : r.back ? 'x' : 'm')
    const g0 = new Map(g), isH = (x, y) => { const v = g0.get(y * W + x); return v === "m" || v === "x" }
    const ys = [...g.keys()].map((i) => (i / W) | 0), top = Math.min(...ys)
    const xs = [...g.keys()].map((i) => i % W), x0 = Math.min(...xs), x1 = Math.max(...xs)
    const cx = x0 + (x1 - x0) * 0.62
    for (const [i, v] of [...g]) {
      if (v !== 'm' && v !== 'x') continue
      const x = i % W, y = (i / W) | 0
      let du = 0; while (isH(x, y - du - 1)) du++
      let dl = 0; while (isH(x - dl - 1, y)) dl++
      const dm = Math.min(du, dl)
      const hl = dm >= 1 && dm <= 2 && y <= top + 6 && x <= cx && !(dl >= 1 && du >= 3)
      const bottom = !isH(x, y + 1) && y > top + 6
      g.set(i, hl ? (v === 'x' ? 'y' : 'h') : bottom ? (v === 'x' ? 'z' : 'd') : v)
    }
    const rows = new Map()
    for (const [i, v] of g) { const y = (i / W) | 0; if (!rows.has(y)) rows.set(y, new Map()); rows.get(y).set(i % W, v) }
    const lines = []
    for (const y of [...rows.keys()].sort((a, b) => a - b)) {
      const R = rows.get(y), a = Math.min(...R.keys()), b = Math.max(...R.keys())
      let s = ''; for (let x = a; x <= b; x++) s += R.get(x) || '.'
      lines.push(`${y} ${a} ${s}`)
    }
    out.push(`  ${d}:\n` + lines.join('\n'))
  }
}
console.log(out.join('\n'))
