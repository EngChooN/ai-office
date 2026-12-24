// 5단계: 하보 공식 머리(축소 s 크기)를 우리 칸(32×48)으로 옮긴다. 출처 ref5/ (SOURCES.md)
// 하보 s 좌표 (x, y) → 우리 칸 (x+2, y−10)  (3단계까지 몸을 맞춘 이동값: analyze-1c DX −2·DY −10 + 칸 여백 4)
// 머리 = 하보 머리 그림과 같은 성별 민머리 그림이 다른 칸(피부색 칸은 뺌).
// 색: 머리 색들을 밝기로 4단(하이라이트·밝음·기본·그림자)에 나눔. 검정은 바깥(빈 칸에 닿음) = 외곽선, 안쪽 = 그림자 선.
import { readPng } from './analyze-1c.mjs'

const W = 32, H = 48, DXH = 2, DYH = -10
const dir = new URL('./ref5/', import.meta.url).pathname
export const HABBO_HAIR = { 0: ['105', 'M'], 1: ['891', 'F'], 2: ['890', 'F'], 3: ['834', 'F'], 4: ['165', 'M'], 5: ['575', 'F'], 6: ['145', 'M'], 7: ['125', 'M'] }
const DN = { SE: 2, NE: 0 }
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.3 * r + 0.59 * g + 0.11 * b }
const isSkin = (c) => lum(c) > 110
const isBlack = (c) => lum(c) < 12 // #060403 같은 거의 검정도 선으로
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const toCell = (x, y) => { const X = x + DXH, Y = y + DYH; return X >= 0 && Y >= 0 && X < W && Y < H ? Y * W + X : -1 }
const cache = {}
const load = (f) => (cache[f] ??= readPng(dir + f))

// 하보 민머리(여자, 기준 몸과 같은 얼굴) → Map(칸 → {kind: 'in'|'line', t})  t: 하보 피부색 단계
export function habboBald(d) {
  const b = load(`bald-F-d${DN[d]}-s.png`), out = new Map()
  const at = (x, y) => (x >= 0 && y >= 0 && x < b.w && y < b.h ? b.c[y * b.w + x] : null)
  for (let y = 0; y <= 28; y++) for (let x = 0; x < b.w; x++) {
    const c = at(x, y); if (!c) continue
    const j = toCell(x, y); if (j < 0) continue
    if (c === '#000000') {
      if (N4.some(([a, q]) => !at(x + a, y + q))) continue // 바깥 외곽선은 몸 쪽 close()가 다시 그림
      out.set(j, { kind: 'line' })
    } else if (isSkin(c)) out.set(j, { kind: 'in', t: c === '#ffcb98' ? 1 : lum(c) > lum('#ffcb98') ? 0 : 2 })
  }
  return out
}

// 밝기 4묶음(1차원 k-평균). 반환: 색 → 단계 (3 하이라이트 · 0 밝음 · 1 기본 · 2 그림자)
function toneMap(cols) {
  const u = [...new Set(cols)].sort((a, b) => lum(a) - lum(b))
  const rank = [2, 1, 0, 3]
  if (u.length <= 4) { const r = u.length === 2 ? [2, 1] : u.length === 3 ? [2, 1, 0] : rank; return Object.fromEntries(u.map((c, i) => [c, r[i]])) }
  // 색이 많으면(겹친 그림) 칸 수 비율로: 어두운 쪽부터 35% 그림자 · 30% 기본 · 23% 밝음 · 나머지(약 12%) 하이라이트
  const n = {}; for (const c of cols) n[c] = (n[c] || 0) + 1
  const cut = [0.35, 0.65, 0.88], out = {}; let acc = 0
  for (const c of u) { const mid = (acc + n[c] / 2) / cols.length; acc += n[c]; out[c] = rank[cut.filter((v) => mid > v).length] }
  return out
}
// 하이라이트(t3)가 없는 머리: 정수리(맨 위 외곽선 아래 3줄)의 밝음 칸 → 하이라이트. 밝음도 없으면(짧게 민 머리) 정수리 기본 칸 → 밝음
function crownLight(out) {
  const ts = new Set([...out.values()].filter((v) => v.kind === 'in').map((v) => v.t))
  if (ts.has(3)) return
  const top = Math.min(...[...out.keys()].map((j) => (j / W) | 0))
  const [from, to] = ts.has(0) ? [0, 3] : [1, 0]
  for (const [j, v] of out) { const y = (j / W) | 0; if (v.kind === 'in' && !v.line && v.t === from && y >= top + 1 && y <= top + 3) v.t = to }
}

// 하보 머리 s번 → Map(칸 → {kind: 'o'|'in', t})  'o' = 바깥 외곽선, 'in' = 머리 칸(안쪽 검정은 그림자 t2)
export function habboHair(s, d) {
  const [id, g] = HABBO_HAIR[s]
  const a = load(`hair${s}-hr${id}-d${DN[d]}-s.png`), b = load(`bald-${g}-d${DN[d]}-s.png`)
  const at = (x, y) => (x >= 0 && y >= 0 && x < a.w && y < a.h ? a.c[y * a.w + x] : null)
  const px = []
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = y * a.w + x, c = a.c[i]
    if (!c || c === b.c[i] || isSkin(c)) continue
    px.push([x, y, c])
  }
  const tm = toneMap(px.filter((p) => !isBlack(p[2])).map((p) => p[2]))
  const out = new Map()
  for (const [x, y, c] of px) {
    const j = toCell(x, y); if (j < 0) continue
    if (isBlack(c)) out.set(j, N4.some(([p, q]) => !at(x + p, y + q)) ? { kind: 'o' } : { kind: 'in', t: 2, line: true })
    else out.set(j, { kind: 'in', t: tm[c] })
  }
  crownLight(out)
  return out
}
