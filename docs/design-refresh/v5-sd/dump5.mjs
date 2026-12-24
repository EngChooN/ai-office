// 5단계 확인용: 참고 png를 글자 격자로. node dump5.mjs <파일> [y0 y1]
import { readPng } from './analyze-1c.mjs'
const [f, y0 = 10, y1 = 32] = process.argv.slice(2)
const b = readPng(f), cnt = {}, keys = {}
const lum = (h) => { const [r, g, bb] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * bb }
for (const c of b.c) if (c) cnt[c] = (cnt[c] || 0) + 1
Object.keys(cnt).sort((a, c) => lum(c) - lum(a)).forEach((c, i) => (keys[c] = c === '#000000' ? '#' : 'abcdefghijklmnopqrstuvwxyz'[i]))
console.log(Object.entries(keys).map(([c, k]) => k + '=' + c + '(' + cnt[c] + ')').join(' '))
for (let y = +y0; y < +y1; y++) { let r = ''; for (let x = 0; x < b.w; x++) { const c = b.c[y * b.w + x]; r += c ? keys[c] : '.' } console.log(String(y).padStart(2), r) }
