// 4단계 시트 저장 + 검사. node sheet4.mjs → sheet/*.png, step4/*.png
// 저장: 순수 RGBA png(IHDR·IDAT·IEND만, 색 정보 덩어리 없음), 투명 배경, 1배. 칸 32×48, 행 0 SE · 1 NE, 26열.
import fs from 'node:fs'
import { png } from '../v4/preview-v2.mjs'
import { W, H, N, DIRS, COLS, CELLS, KEY, PREVIEW, hexOf, bodyLayer, topLayer, hairLayer, itemLayer, protrude } from './gen4.mjs'
import { PAL } from './habbo-se-1c.mjs'
import { draw3 } from './gen3.mjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const SW = W * COLS.length, SH = H * 2
// layer(d, k) → 부위 픽셀 배열. 반환: hex 배열(시트 크기)
function sheetOf(layer, pal = KEY) {
  const out = new Array(SW * SH).fill(null)
  DIRS.forEach((d, r) => COLS.forEach((_, k) => layer(d, k).forEach((g, i) => { const h = hexOf(g, pal); if (h) out[(r * H + ((i / W) | 0)) * SW + k * W + (i % W)] = h })))
  return out
}
export function toPng(cells, w, h, k = 1) {
  const o = new Uint8ClampedArray(w * k * h * k * 4)
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) { const c = cells[((y / k) | 0) * w + ((x / k) | 0)]; if (c) o.set([...rgb(c), 255], (y * w * k + x) * 4) }
  return png(w * k, h * k, o)
}
// 겹치기(위 레이어가 덮음)
const over = (...ls) => { const o = new Array(ls[0].length).fill(null); for (const l of ls) if (l) l.forEach((v, i) => { if (v) o[i] = v }); return o }

fs.mkdirSync('sheet', { recursive: true }); fs.mkdirSync('step4', { recursive: true })
const files = {}
files['habbo-sheet.png'] = sheetOf(bodyLayer)
for (let t = 0; t < 5; t++) files[`habbo-top-${t}.png`] = sheetOf((d, k) => topLayer(d, t, k))
for (let s = 0; s < 8; s++) files[`habbo-hair-${s}.png`] = sheetOf((d, k) => hairLayer(d, s, k))
for (let f = 1; f <= 4; f++) files[`habbo-face-${f}.png`] = sheetOf((d, k) => itemLayer('face', d, f, k))
for (let h = 1; h <= 5; h++) files[`habbo-head-${h}.png`] = sheetOf((d, k) => itemLayer('head', d, h, k))

// ── 검사 ──
const keySet = new Set(Object.values(KEY).flat())
const partOfKey = Object.fromEntries(Object.entries(KEY).flatMap(([p, a]) => a.map((c) => [c, p])))
// 머리 파일의 skin = 7단계부터 앞머리 아래 이마 그림자(피부 그림자색, 몸 피부 위에만)
const allowed = { 'habbo-sheet.png': ['skin', 'pants'], top: ['top', 'skin'], hair: ['hair', 'skin'], face: ['hair'], head: [] }
const problems = []
for (const [f, cells] of Object.entries(files)) {
  const kind = f === 'habbo-sheet.png' ? f : f.split('-')[1]
  const x0 = new Set()
  cells.forEach((c, i) => {
    if (!c) return
    const x = i % SW, y = (i / SW) | 0
    if (x % W === 0) x0.add(`${(x / W) | 0}열 ${y < H ? 'SE' : 'NE'}`)
    if (keySet.has(c) && !allowed[kind].includes(partOfKey[c])) problems.push(`${f}: ${partOfKey[c]} 지정색이 들어감 (${x},${y})`)
  })
  if (x0.size) problems.push(`${f}: x=0줄 사용 ${[...x0].join(', ')}`)
  fs.writeFileSync('sheet/' + f, toPng(cells, SW, SH))
}
// 고정색이 지정색과 겹치지 않는지
const fixed = new Set(); for (const cells of Object.values(files)) cells.forEach((c) => c && !keySet.has(c) && fixed.add(c))
for (const c of fixed) if (keySet.has(c)) problems.push('고정색 겹침 ' + c)

// 확정 그림(3단계 7칸)과 같은지: 몸 + 정장 + 단발을 미리보기 색으로 겹친 결과 vs 확정 그림(3단 색으로 맞춤)
const g3 = draw3(), F3 = ['std', 'wlk0', 'wlk1', 'wlk2', 'wlk3', 'sit0', 'sit1']
const to3 = { [PAL.M]: PAL.m, [PAL.D]: PAL.d, [PAL.Q]: PAL.q }
const diffs = []
for (const d of DIRS) F3.forEach((f, k) => {
  const comp = over(bodyLayer(d, k), topLayer(d, 4, k), hairLayer(d, 2, k)).map((g) => hexOf(g, PREVIEW))
  const ref = g3[d][f].c.map((c) => (c ? to3[c] ?? c : null))
  let n = 0; const where = []
  for (let i = 0; i < N; i++) if ((comp[i] || null) !== (ref[i] || null)) { n++; if (where.length < 6) where.push(`${i % W},${(i / W) | 0}:${ref[i]}→${comp[i]}`) }
  diffs.push(`${d} ${f} ${n}${n ? ' ' + where.join(' ') : ''}`)
})
console.log('확정 그림과 다른 칸:', diffs.join(' | '))

// 미리보기 시트(지금 확정 색, 정장+단발) — 앱 화면과 같은 겹치기 순서
const full = (d, k, look) => over(bodyLayer(d, k), topLayer(d, look.top, k), hairLayer(d, look.hair, k), look.face ? itemLayer('face', d, look.face, k) : null, look.head ? itemLayer('head', d, look.head, k) : null)
const prevSheet = new Array(SW * SH).fill(null)
DIRS.forEach((d, r) => COLS.forEach((_, k) => full(d, k, { top: 4, hair: 2 }).forEach((g, i) => { const h = hexOf(g, PREVIEW); if (h) prevSheet[(r * H + ((i / W) | 0)) * SW + k * W + (i % W)] = h })))
fs.writeFileSync('sheet/habbo-sheet-preview.png', toPng(prevSheet, SW, SH))
fs.writeFileSync('step4/sheet-preview-4x.png', toPng(prevSheet, SW, SH, 4))

// 모자 삐져나옴 표
const pr = []; for (let s = 0; s < 8; s++) pr.push(`머리${s}: 모자${protrude(s, 2)} 비니${protrude(s, 3)} 베레${protrude(s, 5)} 헤드셋${protrude(s, 1)}`)
console.log('삐져나오는 머리 칸(SE+NE 서기):', pr.join(' | '))
console.log(problems.length ? '문제:\n' + problems.join('\n') : '문제 없음: x=0줄 비움 · 지정색은 제 부위에만 · 고정색과 겹침 없음')
export { full, over }
