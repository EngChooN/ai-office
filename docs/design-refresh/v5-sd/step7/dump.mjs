import { fig } from '../look4.mjs'
import { W } from '../gen4.mjs'
const { CAND, parse } = await import('../' + (process.env.H || 'hair7') + '.mjs')
const [d, s] = process.argv.slice(2)
const F = fig({ d, k: 0, top: 4, hair: s == null ? null : +s, T: s == null ? null : parse(CAND[+s][d]) })
const ch = (g) => !g ? '.' : g.p === 'o' ? '#' : g.p === 'skin' ? 'sSk'[g.t] : g.p === 'hair' ? 'Hmd^'[g.t] : g.p === 'top' ? 't' : g.p === 'fix' ? 'f' : '?'
let s2 = '   ' + [...Array(W)].map((_, x) => x % 10).join('') + '\n'
for (let y = 0; y < 26; y++) s2 += String(y).padStart(2) + ' ' + [...Array(W)].map((_, x) => ch(F[y * W + x])).join('') + '\n'
console.log(s2)
