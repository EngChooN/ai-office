// 4단계: 연출 자세 15종(걷기류 4장) + 부위 레이어(몸·윗옷·머리·얼굴·장식) 시트. 26칸 × (SE, NE).
// 생각 단위 = "부위 픽셀" {p: o|hair|skin|top|pants|fix, t: 0밝음 1기본 2그림자, c: 고정색}. 마지막에 지정색 또는 미리보기 색으로 칠한다.
// 확정 그림(서기·걷기·타자, gen3)은 칸 그대로 쓰고, 연출 자세는 서기에서 팔만 지우고 팔·손·소품을 새로 그린다(하보 팔 규칙: 소매 3칸 굵기, 손 3×3).
import { draw3, W } from './gen3.mjs'
import { PAL, H } from './habbo-se-1c.mjs'
import { habboBald } from './hair5.mjs'
import { ownHair } from './hair6.mjs'
import { CAND as HAIR7, parse as parse7 } from './hair7.mjs' // 6단계 요즘 유행 머리(대표 확정 2026-12-07)
import { CAND as HAIR8, parse as parse8 } from './hair8.mjs' // 7단계 다시 그리기(3톤 덩어리)
import { CAND as HAIR10, parse as parse10 } from './hair10.mjs' // 8단계 포니테일·울프컷(대표 확정 2026-12-07, step8/v2.png)

export { W, H }
export const N = W * H
const X = (i) => i % W, Y = (i) => (i / W) | 0
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H
const ix = (x, y) => y * W + x
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const nb = (G, x, y) => (inb(x, y) ? G[ix(x, y)] : null)

// ── 확정 그림 색 → 부위 픽셀 ──
const inv = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [v, k]))
const CLS = { H: ['hair', 0], h: ['hair', 1], d: ['hair', 2], D: ['hair', 2], S: ['skin', 0], s: ['skin', 1], k: ['skin', 2], N: ['top', 0], n: ['top', 1], m: ['top', 2], M: ['top', 2], P: ['pants', 0], p: ['pants', 1], q: ['pants', 2], Q: ['pants', 2] }
const SUB = { e: 'eye', u: 'mouth', w: 'shirt', v: 'shirt', W: 'shirt', t: 'tie', r: 'tie', R: 'tie', L: 'shoe', K: 'shoe', J: 'shoe' }
const T3 = { w: 0, v: 1, W: 2, t: 0, r: 1, R: 2 }
function sem(hex) {
  if (!hex) return null
  const ch = inv[hex]
  if (ch === 'o') return { p: 'o' }
  if (CLS[ch]) return { p: CLS[ch][0], t: CLS[ch][1] }
  return { p: 'fix', c: hex, sub: SUB[ch], t: T3[ch] }
}
const same = (a, b) => (!a && !b) || (a && b && a.p === b.p && (a.p === 'fix' ? a.c === b.c : a.p === 'o' || a.t === b.t))
const topish = (g) => g && (g.p === 'top' || (g.p === 'fix' && ['shirt', 'tie', 'cuff', 'string', 'inner', 'button'].includes(g.sub)))

// 지정색 (apply-plan.md "이디자에게" 1번) — 이 13색은 그 부위에만 쓴다. 머리만 4단(t3 = 하이라이트, 5단계 추가)
export const HAIR_HL = '#C99A6C' // 미리보기 하이라이트 = 밝음 #A9774C를 흰색 쪽으로 약 20%
export const KEY = {
  hair: ['#FFFF80', '#FFFF00', '#C0C000', '#FFFFC0'], skin: ['#FF8080', '#FF0000', '#C00000'],
  top: ['#80FF80', '#00FF00', '#00C000'], pants: ['#8080FF', '#0000FF', '#0000C0'],
}
// 미리보기(지금 확정 색) — 3단만 쓰므로 경계색 M·D·Q는 그림자색으로 합쳐 보인다(앱에서 보일 모습 그대로)
export const PREVIEW = { hair: [PAL.H, PAL.h, PAL.d, HAIR_HL],skin: [PAL.S, PAL.s, PAL.k], top: [PAL.N, PAL.n, PAL.m], pants: [PAL.P, PAL.p, PAL.q] }
export const hexOf = (g, pal = KEY) => (!g ? null : g.p === 'o' ? '#000000' : pal[g.p] ? pal[g.p][g.t] : g.c)

// ── 공통 손질 ──
function close(G) { // 빈 칸이 색 칸에 닿으면 바깥 검정 1칸
  const add = []
  for (let i = 0; i < N; i++) if (!G[i]) { const x = X(i), y = Y(i); if (N4.some(([a, b]) => { const n = nb(G, x + a, y + b); return n && n.p !== 'o' })) add.push(i) }
  for (const i of add) G[i] = { p: 'o' }
}
function innerLine(n) {
  if (['hair', 'skin', 'top', 'pants'].includes(n.p)) return { p: n.p, t: 2 }
  if (n.sub === 'shoe') return { p: 'fix', c: PAL.J, sub: 'shoe' }
  if (n.sub === 'eye' || n.sub === 'mouth') return { p: 'skin', t: 2 }
  return { p: 'top', t: 2 }
}
function fixInner(G) { // 안쪽(사방이 색)으로 들어간 검정 → 이웃 부위의 그림자 선 (규칙: 검정은 맨 바깥만). 소품 테두리는 그대로
  const ch = []
  for (let i = 0; i < N; i++) {
    const g = G[i]; if (!g || g.p !== 'o' || g.keep) continue
    const x = X(i), y = Y(i), ns = N4.map(([a, b]) => nb(G, x + a, y + b))
    if (ns.some((n) => !n)) continue
    const parts = ns.filter((n) => n.p !== 'o' && n.sub !== 'prop'); if (parts.length < 2) continue
    const cnt = {}; for (const n of parts) { const k = n.p === 'fix' ? n.sub : n.p; cnt[k] = (cnt[k] || 0) + 1 }
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0]
    ch.push([i, { ...innerLine(parts.find((n) => (n.p === 'fix' ? n.sub : n.p) === best)), late: g.late }])
  }
  for (const [i, v] of ch) G[i] = v
}

// ── 확정 그림 불러오기, 머리 떼기 ──
const g3 = draw3()
export const DIRS = ['SE', 'NE']
const COL = { SE: [14, 22], NE: [13, 19] } // 몸통 세로줄 범위(경계선 포함), 줄 19~31
const inCol = (d, x, y) => x >= COL[d][0] && x <= COL[d][1] && y >= 19 && y <= 31
function frameSem(d, f) { return g3[d][f].c.map(sem) }
function headMask(G) { // 0~18줄 전부 + 19줄의 머리카락과 그 테두리
  const m = new Array(N).fill(false)
  for (let i = 0; i < N; i++) {
    const g = G[i]; if (!g) continue
    const x = X(i), y = Y(i)
    if (y <= 18) m[i] = true
    else if (y === 19 && (g.p === 'hair' || (g.p === 'o' && N4.some(([a, b]) => nb(G, x + a, y + b)?.p === 'hair')))) m[i] = true
  }
  return m
}
const STD = Object.fromEntries(DIRS.map((d) => [d, frameSem(d, 'std')]))

// 확정 칸 → 머리 뗀 몸(부위 표시 붙임)
function existingCell(d, f) {
  const G = frameSem(d, f), hm = headMask(G), std = STD[d]
  const head = G.map((g, i) => (hm[i] ? g : null))
  const B = G.map((g, i) => {
    if (!g || hm[i]) return null
    const x = X(i), y = Y(i), o = { ...g }
    const isTop = g.p === 'top' || g.sub === 'shirt'
    if (isTop && (!inCol(d, x, y) || y >= 32)) { o.arm = 'x'; o.at = y - 20; if (g.sub === 'shirt') o.sub = 'cuff' }
    else if (inCol(d, x, y) && same(g, std[i]) && (g.p === 'top' || g.p === 'fix')) o.torso = true
    return o
  })
  close(B)
  return { B, head, off: [0, 0], late: new Set() }
}

// ── 대머리(몸 시트의 머리) ──
function spans(str) { // '3:13-19 4:11-21 9:9-15,19-23' → [[x,y]...]
  const out = []
  for (const tok of str.trim().split(/\s+/)) {
    const [y, rs] = tok.split(':')
    for (const r of rs.split(',')) { const [a, b] = r.split('-').map(Number); for (let x = a; x <= (b ?? a); x++) out.push([x, +y]) }
  }
  return out
}
const pts = (str) => str.trim().split(/\s+/).map((p) => p.split(',').map(Number))
function autoTone(set, x, y) { // 빛 왼쪽 위: 왼·위가 바깥이면 밝음, 오른·아래가 바깥이면 그림자
  const has = (a, b) => set.has(ix(a, b))
  const lt = !has(x - 1, y) || !has(x, y - 1), dk = !has(x + 1, y) || !has(x, y + 1)
  return lt && !dk ? 0 : dk && !lt ? 2 : 1
}
const SKULL = {
  SE: { s: '3:13-19 4:11-21 5:10-22 6:10-22 7:10-23 8:10-23 9:10-23 10:10-23 11:10-23 12:10-23 13:10-23 14:11-22 15:11-22 16:12-22 17:13-21 18:14-21', ear: '12,12:2 13,12:2 12,13:2 13,13:0 12,14:2 13,14:2' },
  NE: { s: '3:14-19 4:12-21 5:11-22 6:11-23 7:11-23 8:11-23 9:11-23 10:11-23 11:11-23 12:11-23 13:11-23 14:11-23 15:11-23 16:12-22 17:13-21 18:14-19', ear: '21,11:2 22,11:2 21,12:2 22,12:1 21,13:2 22,13:2' },
}
function skull(d) {
  const P = spans(SKULL[d].s), set = new Set(P.map(([x, y]) => ix(x, y))), m = new Map()
  for (const [x, y] of P) m.set(ix(x, y), { p: 'skin', t: autoTone(set, x, y) })
  if (d === 'SE') for (let y = 9; y <= 18; y++) for (let x = 16; x <= 22; x++) { // 얼굴은 확정 그림 그대로
    // 눈·입, 그리고 12줄 아래의 그늘(눈썹·코·턱 오른쪽)만 옮긴다. 이마·왼쪽 밝은 줄은 단발 앞머리 때문에 생긴 것이라 대머리에선 자동 명암
    const g = STD.SE[ix(x, y)]; if (!g || !set.has(ix(x, y))) continue
    if (g.sub === 'eye' || g.sub === 'mouth' || (g.p === 'skin' && g.t === 2 && y >= 12 && x >= 17)) m.set(ix(x, y), g)
  }
  for (const e of SKULL[d].ear.split(' ')) { const [xy, t] = e.split(':'); const [x, y] = xy.split(',').map(Number); m.set(ix(x, y), { p: 'skin', t: +t }) }
  return m
}
// 5단계: 민머리 = 하보 민머리 윤곽(머리 그림이 정확히 얹히게). 확정 그림에서 맨살·눈·입으로 보이던 칸은 확정 그림 그대로(얼굴 불변),
// 단발에 가려 있던 칸만 하보 민머리 색(대부분 기본 피부, 안쪽 선은 피부 그림자)
function skull5(d) {
  const m = new Map(), std = STD[d]
  for (const [i, v] of habboBald(d)) m.set(i, v.kind === 'line' ? { p: 'skin', t: 2 } : { p: 'skin', t: v.t })
  for (let i = 0; i < N; i++) {
    const g = std[i]; if (!g || Y(i) > 18) continue
    if (g.p === 'skin' || g.sub === 'eye' || g.sub === 'mouth') m.set(i, g)
  }
  // 5단계 눈 수정: 확정 그림은 가까운 눈(18,13~14)만 있었다. 하보처럼 먼 눈(하보 19,12~13 → 우리 21,12~13)도 그린다. 눈썹 그늘(20~21,11)은 이미 있음
  if (d === 'SE') for (const y of [12, 13]) m.set(ix(21, y), { p: 'fix', c: PAL.e, sub: 'eye' })
  return m
}
const SK = { SE: skull5('SE'), NE: skull5('NE') }

// ── 팔 그리기 ──
const SHIRT = [PAL.w, PAL.v, PAL.W]
function drawArm(G, a, late) {
  const m = new Map(); let L = 0
  for (let k = 0; k < a.pts.length - 1; k++) {
    const [x0, y0] = a.pts[k], [x1, y1] = a.pts[k + 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len * 4))
    for (let j = 0; j <= n; j++) {
      const u = j / n, cx = Math.round(x0 + (x1 - x0) * u), cy = Math.round(y0 + (y1 - y0) * u), s = L + len * u
      for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const x = cx + c, y = cy + b; if (!inb(x, y)) continue; const i = ix(x, y); if (!m.has(i) || m.get(i) > s) m.set(i, s) }
    }
    L += len
  }
  const [ex, ey] = a.pts.at(-1), [px, py] = a.pts.at(-2), hand = new Set()
  if (a.hand !== false) {
    const dx = ex - px, dy = ey - py
    const cut = [[-1, -1], [1, -1], [-1, 1], [1, 1]].sort((p, q) => q[0] * dx + q[1] * dy - (p[0] * dx + p[1] * dy) || p[0] - q[0])[0]
    for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (!(c === cut[0] && b === cut[1])) hand.add(ix(ex + c, ey + b))
  }
  const own = (i) => m.has(i) || hand.has(i), back = a.z === 'back', tag = { arm: a.side, late }
  const tube = new Set([...m.keys()].filter((i) => !hand.has(i)))
  for (const i of tube) {
    if (back && G[i]) continue
    const s = m.get(i), x = X(i), y = Y(i), t = autoTone(tube, x, y)
    G[i] = a.hand !== false && s >= L - 2.6 ? { p: 'fix', c: SHIRT[t], sub: 'cuff', t, at: s, ...tag } : { p: 'top', t, at: s, ...tag }
  }
  for (const i of tube) {
    if (back && G[i]?.arm !== a.side) continue
    const x = X(i), y = Y(i)
    for (const [c, b] of N4) {
      const xx = x + c, yy = y + b; if (!inb(xx, yy)) continue
      const j = ix(xx, yy); if (own(j)) continue
      if (!G[j]) G[j] = { p: 'o', at: m.get(i), ...tag }
      else if (!back && G[j].p !== 'o' && G[j].arm !== a.side && G[j].sub !== 'prop') G[j] = { p: 'top', t: 2, at: m.get(i), line: true, ...tag }
    }
  }
  for (const i of hand) {
    if (back && G[i]) continue
    const c = X(i) - ex, b = Y(i) - ey
    G[i] = { p: 'skin', t: c === 1 || b === 1 ? 2 : c === -1 && b === -1 ? 0 : 1, hand: true, ...tag }
  }
  for (const i of hand) for (const [c, b] of N4) { const xx = X(i) + c, yy = Y(i) + b; if (inb(xx, yy) && !own(ix(xx, yy)) && !G[ix(xx, yy)]) G[ix(xx, yy)] = { p: 'o', ...tag } }
}

// ── 소품 (실제 색, 바깥 검정) ──
const PROP = {
  paper: { pal: { w: '#F6F4EC', s: '#D6D4E2', l: '#A9B0C8' }, rows: ['ooooooo', 'owwwwso', 'owlllso', 'owwwwso', 'owlllso', 'owwwwso', 'osssssо'.replace('о', 'o'), 'ooooooo'] },
  cup: { pal: { c: '#6A4030', w: '#FFFFFF', v: '#E4E7EE', W: '#B5BBCA' }, rows: ['oooooo..', 'occcco..', 'owwvWoo.', 'owwvWoWo', 'owwvWoo.', 'oWWWWo..', 'oooooo..'] },
  burst: { pal: { Y: '#F5C43A', y: '#FFE9A0', w: '#FFFFFF' }, rows: ['..Y..', 'Y.y.Y', '.ywy.', 'Y.y.Y', '..Y..'], flat: true },
}
function drawProp(G, kind, x0, y0, late) {
  const P = PROP[kind]
  P.rows.forEach((r, b) => [...r].forEach((ch, c) => {
    if (ch === '.') return
    const x = x0 + c, y = y0 + b; if (!inb(x, y)) throw new Error(`${kind} 칸 밖 ${x},${y}`)
    G[ix(x, y)] = ch === 'o' ? { p: 'o', keep: true, sub: 'prop', late } : { p: 'fix', c: P.pal[ch], sub: 'prop', late }
  }))
}

// ── 팔 지우기 (서기 → 팔 없는 몸통) ──
function eraseArm(G, d, side) {
  const kill = (x, y) => { if (inb(x, y)) G[ix(x, y)] = null }
  const set = (x, y, v) => { G[ix(x, y)] = v }
  if (d === 'SE' && side === 'near') {
    for (let y = 20; y <= 33; y++) for (let x = 10; x <= 13; x++) kill(x, y)
    for (let x = 11; x <= 13; x++) kill(x, 34)
    for (let y = 32; y <= 34; y++) set(13, y, { p: 'pants', t: 0 })
  }
  if (d === 'SE' && side === 'far') for (let y = 19; y <= 31; y++) for (let x = 23; x <= 24; x++) kill(x, y)
  if (d === 'NE' && side === 'near') {
    for (let y = 19; y <= 33; y++) for (let x = 20; x <= 25; x++) if (y >= 20 || G[ix(x, y)]?.p !== 'hair') kill(x, y)
    for (let y = 31; y <= 33; y++) for (let x = 20; x <= 21; x++) set(x, y, { p: 'pants', t: x === 21 ? 2 : 1 })
    set(22, 32, { p: 'pants', t: 2 }); set(22, 33, { p: 'pants', t: 2 }); set(23, 33, { p: 'pants', t: 2 })
  }
  if (d === 'NE' && side === 'far') for (let y = 20; y <= 31; y++) for (let x = 10; x <= 12; x++) kill(x, y)
  for (let i = 0; i < N; i++) if (G[i]?.p === 'o' && !N4.some(([a, b]) => { const n = nb(G, X(i) + a, Y(i) + b); return n && n.p !== 'o' })) G[i] = null
}

// ── 연출 자세 (SE: 가까운 팔 = 그림 왼쪽, 얼굴·앞쪽 = 오른쪽 / NE: 가까운 팔 = 오른쪽) ──
// ops: arm {side, z: back|front|late, pts, hand} · prop {kind, x, y, late} · hand만 {handAt}
const SN = [12, 21], SF = [23, 21], NN = [21, 21], NF = [12, 21]
export const ACT = {
  SE: {
    carry: { erase: ['near', 'far'], ops: [{ side: 'far', z: 'back', pts: [SF, [24, 25], [24, 27]], hand: false }, { prop: 'paper', x: 18, y: 21 }, { side: 'far', z: 'front', pts: [[24, 26], [25, 26]] }, { side: 'near', z: 'front', pts: [SN, [12, 26], [17, 28]] }] },
    handOver: { erase: ['far'], ops: [{ side: 'far', z: 'back', pts: [SF, [26, 23], [27, 23]], hand: false }, { prop: 'paper', x: 25, y: 16 }, { side: 'far', z: 'front', pts: [[26, 23], [27, 23]] }] },
    peek: { erase: ['near'], lean: true, ops: [{ side: 'near', z: 'late', pts: [SN, [14, 27], [21, 21]] }] },
    highFive1: { erase: ['far'], ops: [{ side: 'far', z: 'late', pts: [SF, [26, 16], [27, 9]] }] },
    highFive2: { erase: ['far'], ops: [{ side: 'far', z: 'late', pts: [SF, [26, 16], [28, 7]] }, { prop: 'burst', x: 26, y: 0, late: true }] },
    clap1: { erase: ['near', 'far'], ops: [{ side: 'far', z: 'back', pts: [SF, [24, 24], [26, 24]], hand: false }, { side: 'far', z: 'front', pts: [[26, 24], [27, 24]] }, { side: 'near', z: 'front', pts: [SN, [13, 26], [19, 25]] }] },
    clap2: { erase: ['near', 'far'], ops: [{ side: 'far', z: 'back', pts: [SF, [24, 24]], hand: false }, { side: 'far', z: 'front', pts: [[23, 24], [24, 24]] }, { side: 'near', z: 'front', pts: [SN, [13, 26], [21, 25]] }] },
    cup: { erase: ['near'], ops: [{ prop: 'cup', x: 15, y: 21 }, { side: 'near', z: 'front', pts: [SN, [13, 27], [18, 29]] }] },
    cupPut: { erase: ['near'], lean: true, ops: [{ prop: 'cup', x: 22, y: 24 }, { side: 'near', z: 'front', pts: [SN, [15, 27], [22, 30]] }] },
    wave1: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [SN, [9, 16], [8, 9]] }] },
    wave2: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [SN, [9, 16], [6, 10]] }] },
  },
  NE: {
    carry: { erase: ['near', 'far'], ops: [{ side: 'far', z: 'back', pts: [NF, [12, 26]], hand: false }, { prop: 'paper', x: 23, y: 21 }, { side: 'near', z: 'front', pts: [NN, [22, 26], [24, 27]] }] },
    handOver: { erase: ['near'], ops: [{ prop: 'paper', x: 25, y: 14 }, { side: 'near', z: 'front', pts: [NN, [25, 22], [27, 21]] }] },
    peek: { erase: ['near', 'far'], lean: true, ops: [{ side: 'far', z: 'front', pts: [NF, [13, 26], [15, 29]] }, { side: 'near', z: 'front', pts: [NN, [20, 26], [18, 29]] }] },
    highFive1: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [NN, [24, 16], [26, 9]] }] },
    highFive2: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [NN, [24, 16], [27, 7]] }, { prop: 'burst', x: 25, y: 0, late: true }] },
    clap1: { erase: ['near', 'far'], ops: [{ side: 'near', z: 'back', pts: [NN, [25, 24], [20, 27]], hand: false }, { side: 'far', z: 'back', pts: [NF, [9, 24], [14, 27]], hand: false }] },
    clap2: { erase: ['near', 'far'], ops: [{ side: 'near', z: 'back', pts: [NN, [22, 26], [19, 27]], hand: false }, { side: 'far', z: 'back', pts: [NF, [12, 26], [15, 27]], hand: false }] },
    cup: { erase: ['near'], ops: [{ prop: 'cup', x: 23, y: 20 }, { side: 'near', z: 'front', pts: [NN, [23, 26], [25, 27]] }] },
    cupPut: { erase: ['near'], lean: true, ops: [{ prop: 'cup', x: 24, y: 20 }, { side: 'near', z: 'front', pts: [NN, [24, 25], [26, 27]] }] },
    wave1: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [NN, [24, 16], [25, 9]] }] },
    wave2: { erase: ['near'], ops: [{ side: 'near', z: 'late', pts: [NN, [24, 16], [27, 10]] }] },
  },
}
const STD_HEADLESS = Object.fromEntries(DIRS.map((d) => [d, existingCell(d, 'std')]))
function actCell(d, pose) {
  const A = ACT[d][pose], base = STD_HEADLESS[d]
  const G = base.B.map((g) => (g ? { ...g } : null)), late = new Set()
  for (const s of A.erase) eraseArm(G, d, s)
  close(G)
  for (const op of A.ops) {
    const isLate = op.z === 'late' || op.late
    const before = G.slice()
    if (op.prop) drawProp(G, op.prop, op.x, op.y, isLate)
    else drawArm(G, op, isLate)
    if (isLate) for (let i = 0; i < N; i++) if (G[i] !== before[i]) late.add(i)
  }
  close(G); fixInner(G)
  return { B: G, head: STD_HEADLESS[d].headStd, off: A.lean ? [1, 1] : [0, 0], late }
}
for (const d of DIRS) { const G = STD[d], hm = headMask(G); STD_HEADLESS[d].headStd = G.map((g, i) => (hm[i] ? g : null)) }

// 걷기류: 윗몸(0~31줄)은 연출 자세, 다리(32줄~)는 확정 걷기. 컵 걷기는 먼 팔도 걷기 그림에서(흔들림 유지)
function walkCombo(d, pose, f) {
  const up = actCell(d, pose), wk = existingCell(d, 'wlk' + f)
  const G = up.B.map((g, i) => {
    const x = X(i), y = Y(i)
    if (y <= 31) {
      if (pose === 'cup' && (d === 'SE' ? x >= 23 : x <= 12) && y >= 19) return wk.B[i]
      return g
    }
    const w = wk.B[i]; if (!w) return null
    if (w.p === 'skin' || w.sub === 'cuff' || w.arm) return inCol(d, x, 31) && w.p === 'top' ? { p: 'pants', t: 2 } : null
    return w
  })
  for (let i = 0; i < N; i++) if (G[i]?.p === 'o' && !N4.some(([a, b]) => { const n = nb(G, X(i) + a, Y(i) + b); return n && n.p !== 'o' })) G[i] = null
  close(G); fixInner(G)
  return { B: G, head: up.head, off: [0, 0], late: up.late }
}

export const COLS = ['std', 'wlk0', 'wlk1', 'wlk2', 'wlk3', 'sit0', 'sit1', 'carry', 'carryWalk0', 'carryWalk1', 'carryWalk2', 'carryWalk3', 'handOver', 'peek', 'highFive1', 'highFive2', 'clap1', 'clap2', 'cup', 'cupWalk0', 'cupWalk1', 'cupWalk2', 'cupWalk3', 'cupPut', 'wave1', 'wave2']
export const COL_LABEL = ['서기', '걷기1', '걷기2', '걷기3', '걷기4', '타자1', '타자2', 'carry 서류 들기', 'carryWalk1', 'carryWalk2', 'carryWalk3', 'carryWalk4', 'handOver 내밀기', 'peek 들여다보기', 'highFive1', 'highFive2', 'clap1', 'clap2', 'cup 컵 들기', 'cupWalk1', 'cupWalk2', 'cupWalk3', 'cupWalk4', 'cupPut 내려놓기', 'wave1', 'wave2']
function cellOf(d, c) {
  if (/^(std|wlk\d|sit\d)$/.test(c)) return existingCell(d, c)
  const m = c.match(/^(carry|cup)Walk(\d)$/); if (m) return walkCombo(d, m[1], +m[2])
  return actCell(d, c)
}
export const CELLS = Object.fromEntries(DIRS.map((d) => [d, COLS.map((c) => cellOf(d, c))]))

// ── 몸 레이어: 윗옷 자리는 맨살(피부 지정색), 머리는 대머리 ──
function toSkin(g) {
  if (!g || !topish(g)) return g
  return { ...g, p: 'skin', t: g.t ?? 1, c: undefined, sub: undefined }
}
const shift = (i, [dx, dy]) => { const x = X(i) + dx, y = Y(i) + dy; return inb(x, y) ? ix(x, y) : -1 }
function skullAt(d, off) { const m = new Map(); for (const [i, v] of SK[d]) { const j = shift(i, off); if (j >= 0) m.set(j, v) } return m }
export function bodyLayer(d, k) {
  const C = CELLS[d][k], G = C.B.map(toSkin), sk = skullAt(d, C.off)
  for (const [i, v] of sk) if (!C.late.has(i)) G[i] = v
  close(G)
  return G
}

// ── 윗옷 5종 (look.ts TOPS: 0 티셔츠 · 1 후드티 · 2 셔츠·넥타이 · 3 카디건 · 4 정장) ──
const INNER = ['#F4F2EC', '#DCD8CE', '#B9B4A8'] // 카디건 안 티셔츠(고정색)
const toneX = { SE: (x) => (x <= 15 ? 0 : x <= 18 ? 1 : 2), NE: (x) => (x <= 14 ? 0 : x <= 17 ? 1 : 2) }
const DETAIL = { // 몸통 칸(서기 그대로인 칸)에만. 값: 0·1·2 = 윗옷 톤, 문자열 = 고정색 종류
  SE: {
    0: { '19,19': 0, '20,19': 0 },
    1: { '19,19': 0, '20,19': 0, '21,19': 0, '15,20': 0, '16,20': 0, '20,20': 0, '21,20': 0, '17,21': 'string', '17,22': 'string', '17,23': 'string', '19,21': 'string', '19,22': 'string', '19,23': 'string', '15,26': 2, '16,26': 2, '17,26': 2, '18,26': 2, '19,26': 2, '20,26': 2, '20,27': 2, '20,28': 2, '20,29': 2 },
    2: { '19,19': 0, '20,19': 0, '16,20': 0, '20,20': 0, '19,26': 1 },
    3: { '19,25': 2, '19,26': 'button', '19,27': 2, '19,28': 'button', '19,29': 2, '18,25': 'inner1', '18,26': 'inner1', '18,27': 'inner1', '18,28': 'inner1', '18,29': 'inner2' },
  },
  NE: {
    0: { '15,20': 0, '16,20': 0, '17,20': 0, '18,20': 0 },
    1: { '14,20': 0, '15,20': 0, '16,20': 0, '17,20': 0, '18,20': 0, '14,21': 2, '15,21': 1, '16,21': 1, '17,21': 1, '18,21': 2, '14,22': 2, '15,22': 1, '16,22': 0, '17,22': 1, '18,22': 2, '15,23': 2, '16,23': 1, '17,23': 2, '16,24': 2 },
    2: { '15,20': 0, '16,20': 0, '17,20': 0, '18,20': 0, '14,22': 2, '15,22': 2, '16,22': 2, '17,22': 2, '18,22': 2 },
    3: { '15,20': 0, '16,20': 0, '17,20': 0, '18,20': 0 },
  },
}
const FIXC = { string: '#F4F4F4', button: '#4A2E1E', inner0: INNER[0], inner1: INNER[1], inner2: INNER[2] }
export function styleTop(d, B, k) {
  if (k === 4) return B.map((g) => g && { ...g })
  const D = DETAIL[d][k]
  return B.map((g, i) => {
    if (!g) return null
    const x = X(i), y = Y(i), o = { ...g }
    if (g.torso) {
      if (g.sub === 'tie' && k === 2) return o
      if (g.sub === 'shirt' || g.sub === 'tie') {
        if (k === 3) return { p: 'fix', c: INNER[g.t ?? 1], sub: 'inner', torso: true }
        Object.assign(o, { p: 'top', t: toneX[d](x), c: undefined, sub: undefined })
      }
      if (d === 'NE' && x === 16 && y >= 24 && y <= 30 && o.p === 'top') o.t = 1 // 정장 등 가운데 솔기 없앰
      if (d === 'SE' && x === 19 && y === 26 && k !== 3) o.t = 1 // 정장 단추 없앰
      const v = D[`${x},${y}`]
      if (v !== undefined) return typeof v === 'number' ? { p: 'top', t: v, torso: true } : { p: 'fix', c: FIXC[v], sub: v.startsWith('inner') ? 'inner' : v, torso: true }
      return o
    }
    if (g.sub === 'cuff') return { ...o, p: 'top', t: k === 1 || k === 3 ? 2 : g.t, c: undefined, sub: undefined, cuffed: true }
    return o
  })
}
const sleeveCut = (g) => g.arm && g.at !== undefined && g.at > 4.5 // 티셔츠: 어깨에서 4.5칸 넘는 팔은 맨살
export function topLayer(d, k, s) {
  const C = CELLS[d][s], T = styleTop(d, C.B, k), sk = skullAt(d, C.off), out = new Array(N).fill(null)
  const hidden = (i) => sk.has(i) && !C.late.has(i)
  const take = (g) => topish(g) && !(k === 0 && sleeveCut(g))
  for (let i = 0; i < N; i++) {
    const g = T[i]; if (!g || hidden(i) || !take(g)) continue
    out[i] = k === 0 && g.arm && g.at > 3.5 && g.p === 'top' ? { ...g, t: 2 } : g // 티셔츠 소매 끝 한 줄 그림자
  }
  const ring = []
  for (let i = 0; i < N; i++) {
    const g = T[i]; if (!g || g.p !== 'o' || hidden(i) || out[i]) continue
    if (N4.some(([a, b]) => { const x = X(i) + a, y = Y(i) + b; return inb(x, y) && out[ix(x, y)] })) ring.push(i)
  }
  for (const i of ring) out[i] = T[i]
  return out
}

// ── 머리모양 8종 (look.ts HAIR_STYLES 0~7). F = 머리 앞(몸 위), B = 몸 뒤로 가는 부분(몸이 없는 칸에만 보임) ──
const HAIR = {
  0: { SE: { F: '1:13-19 2:11-21 3:10-22 4:9-23 5:9-23 6:9-23 7:9-23 8:9-22 9:9-15 10:9-11,14-15 11:9-11,14-15 12:9-11,15 13:9-11 14:10-11', D: '14,2 13,3 17,6 18,7 21,7 12,9' },
       NE: { F: '2:13-20 3:11-22 4:10-23 5:10-24 6:10-24 7:10-24 8:10-24 9:10-24 10:10-24 11:10-24 12:10-24 13:10-24 14:10-24 15:10-24 16:11-14,19-23 17:12-13,20-22', D: '15,3 14,4 19,4 13,9 20,9 16,12' } },
  1: { SE: { bob: true, F: '17:9-13 18:9-13 19:7-12', B: '19:7-13 20:7-10 21:7-10 22:7-10 23:7-10 24:7-10 25:7-10 26:7-9 27:8-9', D: '10,20 9,23 10,25' },
       NE: { bob: true, F: '19:11-22 20:12-20 21:12-20 22:12-20 23:12-20 24:12-20 25:12-19 26:12-19 27:13-19 28:14-18', D: '14,21 14,22 14,23 14,24 14,25 17,20 17,21 17,22 17,23 17,24 17,25 17,26 17,27' } },
  2: { SE: { bob: true }, NE: { bob: true } },
  3: { SE: { F: '1:13-19 2:11-21 3:10-22 4:9-23 5:9-23 6:9-23 7:8-23 8:7-22 9:6-15 10:5-14 11:5-13 12:5-13 13:5-13 14:5-7,10-13 15:5-7,11-13 16:6-7 17:6-7 18:6', D: '14,2 13,3 17,6 18,7 21,7 8,9 8,10 9,9 9,10 6,13 7,16' },
       NE: { F: '2:13-20 3:11-22 4:10-23 5:10-24 6:10-24 7:10-24 8:10-24 9:10-24 10:10-24 11:10-24 12:10-24 13:10-24 14:10-24 15:10-24 16:11-22 17:13-21 19:15-18 20:15-18 21:15-18 22:16-17 23:16-17', D: '15,7 16,7 17,7 18,7 15,8 18,8 15,9 18,9 15,10 18,10 15,11 18,11 15,12 18,12 15,13 18,13 15,14 18,14 15,15 18,15 15,16 18,16', L: '16,8 16,9 16,10 16,11 16,12 16,13 16,14 16,15 16,16 16,17 16,19 16,20' } },
  4: { SE: { F: '1:12,16,20 2:11-13,15-17,19-21 3:10-23 4:9-24 5:8-25 6:7-23 7:8-24 8:9-22 9:9-15 10:8-15 11:9-11,14-15 12:9-11,15 13:9-11 14:10-11', D: '14,3 18,3 22,4 13,6 17,6 21,6 12,8' },
       NE: { F: '1:13,17,21 2:12-14,16-18,20-22 3:11-23 4:10-24 5:9-25 6:10-24 7:9-25 8:10-24 9:10-24 10:9-25 11:10-24 12:10-24 13:10-24 14:10-24 15:10-24 16:11-14,19-23 17:12-13,20-22', D: '15,3 19,3 13,6 17,6 21,6 15,10 19,10 13,13 21,13' } },
  5: { SE: { F: '1:13-19 2:10-22 3:9-23 4:8-24 5:7-25 6:7-25 7:6-25 8:6-24 9:6-16,22-25 10:6-15,23-25 11:6-15,23-25 12:6-14,23-25 13:6-14,23-24 14:6-14 15:6-14 16:7-13 17:8-12', curl: true },
       NE: { F: '1:13-20 2:10-23 3:9-24 4:8-25 5:7-26 6:7-26 7:7-26 8:7-26 9:7-26 10:7-26 11:7-26 12:7-26 13:7-26 14:7-26 15:7-26 16:8-25 17:9-24 18:11-14,19-22', curl: true } },
  6: { SE: { F: '1:13-19 2:11-21 3:10-22 4:9-23 5:9-23 6:9-24 7:9-24 8:9-23 9:9-15,19-23 10:9-15,21-23 11:9-11,14-15,23 12:9-11,15,23 13:9-11 14:10-11', D: '14,1 14,2 13,3 13,4 17,5 18,6 19,7 20,8 12,9' },
       NE: { F: '2:13-20 3:11-22 4:10-23 5:10-24 6:10-24 7:10-24 8:10-24 9:10-24 10:10-24 11:10-24 12:10-24 13:10-24 14:10-24 15:10-24 16:11-15,18-23 17:12-14,19-22', D: '17,2 16,3 16,4 15,5 15,6 14,7 19,9 20,12' } },
  7: { SE: { F: '3:13-19 4:11-21 5:10-22 6:10-22 7:10-21 8:10-15 9:10-15 10:10-14 11:10-13 12:10-11 13:10-11', buzz: true },
       NE: { F: '3:14-19 4:12-21 5:11-22 6:11-23 7:11-23 8:11-23 9:11-23 10:11-23 11:11-20,23 12:11-20,23 13:11-20,23 14:11-23 15:11-23 16:12-22', buzz: true } },
}
// 단발(확정 그림)의 머리카락: 서기 칸 머리에서 대머리와 다른 칸
function bobPixels(d, head, B, off) {
  const out = new Map()
  for (let i = 0; i < N; i++) {
    const h = head[i]; if (!h) continue
    const j = shift(i, off); if (j < 0) continue
    if (h.p === 'hair' || h.p === 'o') out.set(j, h)
  }
  return out
}
function hairShape(d, s) {
  const H = HAIR[s][d], F = new Map(), B = new Set()
  if (H.bob) for (const [i, g] of bobPixels(d, STD_HEADLESS[d].headStd, null, [0, 0])) if (g.p === 'hair') F.set(i, g.t)
  if (H.F && !(s === 2)) for (const [x, y] of spans(H.F)) if (!F.has(ix(x, y))) F.set(ix(x, y), null)
  if (H.B) for (const [x, y] of spans(H.B)) if (!F.has(ix(x, y))) B.add(ix(x, y))
  const all = new Set([...F.keys(), ...B])
  const tone = new Map()
  for (const i of all) {
    const forced = F.get(i)
    let t = forced ?? autoTone(all, X(i), Y(i))
    const hsh = (X(i) * 7 + Y(i) * 13) % 11
    if (H.buzz) t = forced ?? (autoTone(all, X(i), Y(i)) === 0 ? 0 : hsh === 0 || hsh === 5 ? 2 : 1) // 짧은 털: 기본색에 그늘 점
    if (H.curl && forced == null && t === 1 && (hsh === 0 || hsh === 1)) t = 2 // 곱슬: 2칸짜리 짧은 그늘 조각
    tone.set(i, t)
  }
  if (H.D) for (const [x, y] of pts(H.D)) if (all.has(ix(x, y))) tone.set(ix(x, y), 2)
  if (H.L) for (const [x, y] of pts(H.L)) if (all.has(ix(x, y))) tone.set(ix(x, y), 0)
  return { F: new Set(F.keys()), B, tone, buzz: H.buzz }
}
const SHAPES = Object.fromEntries(DIRS.map((d) => [d, Object.fromEntries(Object.keys(HAIR).map((s) => [s, hairShape(d, +s)]))]))
// 5단계: 하보 머리 8종(hair5.mjs) + 모양별 손질(HAIR_FIX)
// 'x,y:t' 목록 (t: 0~3 머리 단계 · o 외곽선 · 색 이름 = 고정색). back = 몸이 있으면 안 그림(몸 뒤로 넘어가는 머리)
const TIE = { a: '#F07870', b: '#D9443F', c: '#A82E2B' } // 포니테일 고무줄(고정색, 모자 빨강과 같은 계열)
function put(m, str, back = false) {
  for (const e of str.trim().split(/\s+/)) {
    const [xy, v] = e.split(':'); const [x, y] = xy.split(',').map(Number)
    m.set(ix(x, y), v === 'o' ? { kind: 'o' } : TIE[v] ? { kind: 'fix', c: TIE[v] } : { kind: 'in', t: +v, back })
  }
}
const row = (y, x0, tones) => [...tones].map((t, i) => `${x0 + i},${y}:${t}`).join(' ')
function hairFix(d, s, m) {
  if (s === 1 && d === 'SE') { // 긴 머리: 하보 891(어깨 길이)에서 등 뒤로 가닥을 이어 내림(몸 뒤, 보이는 곳만)
    put(m, [16, 17, 18, 19, 20, 21, 22, 23].map((y) => row(y, 7, y % 3 === 0 ? '312' : '012')).join(' ') + ' ' + row(24, 8, '12') + ' ' + row(25, 8, '2'), true)
  }
  if (s === 1 && d === 'NE') { // 등 위로 흐르는 가닥: 15줄 결을 그대로 내리고 끝은 들쭉날쭉
    const pat = '22032313222'
    for (let y = 16; y <= 22; y++) put(m, row(y, 11, pat))
    put(m, row(23, 12, '203231322') + ' ' + row(24, 13, '2.2.2.2').replace(/\d+,24:\.\s?/g, ''))
  }
  if (s === 3 && d === 'SE') put(m, '8,9:a 8,10:b 8,11:b 8,12:c') // 포니테일 묶은 자리(꼬리가 머리에서 나오는 곳)
  if (s === 3 && d === 'NE') put(m, '17,15:a 18,15:b 19,15:b 20,15:c')
  // 옆가르마: 가르마 선(그림자) · 넘긴 쪽 첫 줄 하이라이트 · 반대쪽 기본색 · 넘긴 쪽 사선 결 2줄
  if (s === 6 && d === 'SE') put(m, '15,4:2 14,5:2 13,6:2 13,7:2 12,8:2 16,4:3 15,5:3 14,6:3 14,7:0 13,8:0 14,4:1 13,5:1 12,6:1 12,7:1 11,8:1 17,5:2 18,6:2 19,7:2 20,8:2 19,5:2 20,6:2 21,7:2 18,5:0 19,6:0 20,7:0')
  if (s === 6 && d === 'NE') put(m, '18,4:2 17,5:2 16,6:2 15,7:2 15,8:2 19,4:3 18,5:3 17,6:3 16,7:0 16,8:0 17,4:1 16,5:1 15,6:1 14,7:1 14,8:1 20,5:2 21,6:2 22,7:2 19,6:2 20,7:2 21,8:2 20,6:0 21,7:0')
  return m
}
// 칸마다 머리가 서기보다 몇 줄 내려갔는지(걷기 등): 확정 그림 머리(단발)를 위아래로 맞춰 봄
// 5단계 다시 그리기(hair6.mjs): 하보는 윤곽·구성 참고만, 칸 그림은 자체 제작(단발 포함 8종)
const ownOf = (d, s) => ownHair(s, d)
// 6단계: hair7.mjs 그림을 그대로 씀(포니 끈·가닥 등은 그림에 포함, hairFix 안 씀). 5단계는 아래 줄
// 8단계 시트: 포니테일(3)·울프컷(4) = hair10, 나머지 6종 = hair8(7단계). 6단계(hair7) 시트는 sheet-v6bak/
const HAIR_FINAL = [0, 1, 2, 3, 4, 5, 6, 7].map((s) => [3, 4].includes(s) ? [HAIR10.find((c) => c.slot === s), parse10] : [HAIR8.find((c) => c.slot === s), parse8])
const TRACE = Object.fromEntries(DIRS.map((d) => [d, Object.fromEntries(HAIR_FINAL.map(([c, P]) => [c.slot, P(c[d])]))]))
// const TRACE = Object.fromEntries(DIRS.map((d) => [d, Object.fromEntries(HAIR7.map((c) => [c.slot, parse7(c[d])]))])) // 6단계
// const TRACE = Object.fromEntries(DIRS.map((d) => [d, Object.fromEntries(Object.keys(HAIR).map((s) => [s, hairFix(d, +s, ownOf(d, +s))]))]))
const HEAD_DY = Object.fromEntries(DIRS.map((d) => [d, COLS.map((_, k) => {
  const C = CELLS[d][k], a = STD_HEADLESS[d].headStd, b = C.head
  if (b === a) return 0
  let best = 0, bs = -1
  for (let dy = -2; dy <= 2; dy++) { let sc = 0; for (let i = 0; i < N; i++) if (a[i]?.p === 'hair') { const j = shift(i, [0, dy]); if (j >= 0 && b[j]?.p === 'hair') sc++ } if (sc > bs) { bs = sc; best = dy } }
  return best
})]))
export function hairLayer(d, s, k, Tover) { // Tover = 시안 머리(hair7.mjs 등) 끼워 보기
  const C = CELLS[d][k], body = bodyLayer(d, k), out = new Array(N).fill(null), sk = skullAt(d, C.off)
  const T = Tover || TRACE[d][s]
  if (!Tover && s === 2 && !TRACE[d][s]) { // (예전) 단발 = 확정 그림 모양 그대로(그 칸의 머리). 5단계: 색 단계만 하보 890 그대로(하이라이트 포함)
    const dy = HEAD_DY[d][k]
    for (const [j, g] of bobPixels(d, C.head, C.B, C.off)) {
      if (C.late.has(j)) continue
      if (g.p === 'o') { if (!body[j] || body[j].p === 'o') out[j] = g; continue }
      const r = T.get(shift(j, [-C.off[0], -C.off[1] - dy]))
      out[j] = r && r.kind === 'in' ? { p: 'hair', t: r.t } : g
    }
    return out
  }
  if (T) { // 5단계: 하보 공식 머리를 옮긴 그림
    const dy = HEAD_DY[d][k]
    for (const [i, r] of T) {
      const j = shift(i, [C.off[0], C.off[1] + dy]); if (j < 0 || C.late.has(j)) continue
      if (r.kind === 'o') { if (!body[j] || body[j].p === 'o') out[j] = { p: 'o' }; else out[j] = { p: 'hair', t: 2 }; continue }
      if (r.back && body[j]) continue
      if (r.kind === 'sk') { if (body[j]?.p === 'skin') out[j] = { p: 'skin', t: 2 }; continue } // 7단계: 앞머리 아래 이마 그림자(피부 위에만)
      out[j] = r.kind === 'fix' ? { p: 'fix', c: r.c, sub: 'item' } : { p: 'hair', t: r.t }
    }
    const ring = []
    for (let j = 0; j < N; j++) {
      if (out[j] || (body[j] && body[j].p !== 'o') || C.late.has(j)) continue
      if (body[j]?.p === 'o') continue
      if (N4.some(([a, b]) => { const x = X(j) + a, y = Y(j) + b; return inb(x, y) && out[ix(x, y)] && out[ix(x, y)].p !== 'o' && out[ix(x, y)].p !== 'skin' })) ring.push(j)
    }
    for (const j of ring) out[j] = { p: 'o' }
    return out
  }
  const S = SHAPES[d][s]
  for (const i of [...S.F, ...S.B]) {
    const j = shift(i, C.off); if (j < 0 || C.late.has(j)) continue
    if (S.B.has(i) && body[j]) continue
    let t = S.tone.get(i)
    const x = X(j), y = Y(j) // 얼굴 살에 닿는 머리 끝은 그림자
    if (!S.buzz && N4.some(([a, b]) => { const n = nb(body, x + a, y + b); const q = shift(ix(x + a, y + b), [-C.off[0], -C.off[1]]); return n?.p === 'skin' && sk.has(ix(x + a, y + b)) && !(S.F.has(q) || S.B.has(q)) })) t = 2
    out[j] = { p: 'hair', t }
  }
  const ring = []
  for (let j = 0; j < N; j++) {
    if (out[j] || body[j] || C.late.has(j)) continue
    if (N4.some(([a, b]) => { const x = X(j) + a, y = Y(j) + b; return inb(x, y) && out[ix(x, y)] })) ring.push(j)
  }
  for (const j of ring) out[j] = { p: 'o' }
  return out
}

// ── 얼굴 장식 4종 (look.ts FACE_ITEMS 1~4) · 머리 장식 5종 (HEAD_ITEMS 1~5). NE에서 안 보이는 것은 빈 칸 ──
// px: 'x,y:문자' 목록. 문자 → pal. auto: 영역을 3단 자동 명암(빛 왼쪽 위) + 바깥 검정
const GL = '#2E2A36'
const FACE = {
  1: { SE: { pal: { g: GL, l: '#CFE3F7' }, px: '17,12:g 18,12:g 19,12:g 20,12:g 17,13:g 17,14:g 20,13:g 20,14:g 17,15:g 18,15:g 19,15:g 20,15:g 19,13:l 19,14:l 21,13:g 22,13:g 22,14:g 16,13:g 15,13:g 14,13:g' }, NE: null },
  2: { SE: { pal: { g: GL, z: '#1B1F2E', h: '#7E8CAE' }, px: '17,12:g 18,12:g 19,12:g 20,12:g 21,12:g 17,13:g 18,13:h 19,13:z 20,13:z 17,14:g 18,14:z 19,14:z 20,14:z 18,15:g 19,15:g 20,15:g 21,13:g 22,13:z 22,14:z 16,13:g 15,13:g 14,13:g' }, NE: null },
  3: { SE: { hairTone: true, auto: '15:16 16:16-17,21-22 17:16-18,21 18:15-21 19:16-20' }, NE: null },
  4: { SE: { hairTone: true, auto: '16:18-21 17:18,21' }, NE: null },
}
const HEADI = {
  1: { // 헤드셋
    SE: { pal: { b: '#3A3A44', c: '#2E2E36', C: '#6A6A78', r: '#E0574F' }, px: '14,1:b 15,1:b 16,1:b 17,1:b 18,1:b 12,2:b 13,2:b 19,2:b 20,2:b 11,3:b 21,3:b 10,4:b 22,4:b 10,5:b 10,6:b 10,7:b 10,8:b 10,9:b 11,10:o 12,10:o 13,10:o 10,11:o 11,11:c 12,11:c 13,11:c 14,11:o 10,12:o 11,12:c 12,12:C 13,12:c 14,12:o 10,13:o 11,13:c 12,13:C 13,13:c 14,13:o 10,14:o 11,14:c 12,14:c 13,14:c 14,14:o 11,15:o 12,15:o 13,15:o 14,15:b 15,16:b 16,16:b 17,17:b 18,17:r' },
    NE: { pal: { b: '#3A3A44', c: '#2E2E36', C: '#6A6A78' }, px: '11,8:b 11,7:b 11,6:b 12,5:b 12,4:b 13,3:b 14,2:b 15,2:b 16,2:b 17,2:b 18,2:b 19,2:b 20,2:b 21,3:b 22,4:b 23,5:b 23,6:b 23,7:b 23,8:b 23,9:b 21,10:o 22,10:o 23,10:o 24,10:o 20,11:o 21,11:c 22,11:C 23,11:c 24,11:c 25,11:o 20,12:o 21,12:c 22,12:C 23,12:c 24,12:c 25,12:o 20,13:o 21,13:c 22,13:c 23,13:c 24,13:c 25,13:o 21,14:o 22,14:o 23,14:o 24,14:o' },
  },
  2: { // 모자(야구모자): 챙은 보는 쪽
    SE: { pal3: ['#F06A62', '#D9443F', '#A82E2B'], auto: '1:13-19 2:11-21 3:10-22 4:9-22 5:9-23 6:8-23 7:8-23 8:8-22,23-29 9:21-29', force: '8,8:2 9,8:2 10,8:2 11,8:2 12,8:2 13,8:2 14,8:2 15,8:2 16,8:2 17,8:2 18,8:2 19,8:2 20,8:2 21,8:2 22,8:2 23,8:0 24,8:0 25,8:0 26,8:0 27,8:0 28,8:0 29,8:0 21,9:#6E1F1C 22,9:#6E1F1C 23,9:#6E1F1C 24,9:#6E1F1C 25,9:#6E1F1C 26,9:#6E1F1C 27,9:#6E1F1C 28,9:#6E1F1C 29,9:#6E1F1C 16,1:#FFFFFF' },
    NE: { pal3: ['#F06A62', '#D9443F', '#A82E2B'], auto: '2:13-20 3:11-22,23-27 4:10-23,24-28 5:10-24 6:10-24 7:10-24 8:10-24 9:10-24', force: '23,3:0 24,3:0 25,3:0 26,3:0 27,3:0 24,4:#6E1F1C 25,4:#6E1F1C 26,4:#6E1F1C 27,4:#6E1F1C 28,4:#6E1F1C 16,9:#6E1F1C 17,9:#6E1F1C 18,9:#6E1F1C 16,2:#FFFFFF' },
  },
  3: { // 비니: 접은 단에 골지
    SE: { pal3: ['#F2C766', '#E2A93B', '#B8832A'], auto: '1:13-19 2:11-21 3:10-22 4:9-23 5:9-23 6:8-24 7:8-24 8:8-24 9:8-24', rib: [7, 9] },
    NE: { pal3: ['#F2C766', '#E2A93B', '#B8832A'], auto: '2:13-20 3:11-22 4:10-23 5:9-25 6:9-25 7:9-25 8:9-25 9:9-25 10:9-25', rib: [8, 10] },
  },
  4: { // 머리핀(꽃)
    SE: { pal: { P: '#FF7FA8', p: '#FFD0E0', R: '#B03A62' }, px: '21,5:P 20,6:P 21,6:p 22,6:P 21,7:R' },
    NE: { pal: { P: '#FF7FA8', p: '#FFD0E0', R: '#B03A62' }, px: '22,6:P 21,7:P 22,7:p 23,7:P 22,8:R' },
  },
  5: { // 베레모: 꼭지 + 뒤로 처진 챙
    SE: { pal3: ['#C9566A', '#A33A4A', '#7A2735'], auto: '0:16 1:12-19 2:9-21 3:7-22 4:6-23 5:6-22 6:7-12', force: '16,0:2' },
    NE: { pal3: ['#C9566A', '#A33A4A', '#7A2735'], auto: '0:16 1:13-19 2:10-22 3:8-24 4:7-25 5:8-24 6:20-25', force: '16,0:2' },
  },
}
function itemShape(spec) { // → Map(i → {p,t,c}) + 바깥선 여부
  const m = new Map()
  if (!spec) return { m, ring: false }
  if (spec.px) for (const e of spec.px.split(' ')) { const [xy, ch] = e.split(':'); const [x, y] = xy.split(',').map(Number); m.set(ix(x, y), ch === 'o' ? { p: 'o', keep: true } : { p: 'fix', c: spec.pal[ch], sub: 'item' }) }
  if (spec.auto) {
    const P = spans(spec.auto), set = new Set(P.map(([x, y]) => ix(x, y)))
    for (const [x, y] of P) {
      let t = autoTone(set, x, y)
      if (spec.rib && y >= spec.rib[0] && y <= spec.rib[1]) t = y === spec.rib[0] ? 0 : x % 2 ? 2 : 1
      m.set(ix(x, y), spec.hairTone ? { p: 'hair', t } : { p: 'fix', c: spec.pal3[t], sub: 'item' })
    }
    if (spec.force) for (const e of spec.force.split(' ')) { const [xy, v] = e.split(':'); const [x, y] = xy.split(',').map(Number); m.set(ix(x, y), v.startsWith('#') ? { p: 'fix', c: v, sub: 'item' } : spec.hairTone ? { p: 'hair', t: +v } : { p: 'fix', c: spec.pal3[+v], sub: 'item' }) }
  }
  return { m, ring: !!spec.auto, hairTone: !!spec.hairTone }
}
export function itemLayer(kind, d, n, k) {
  const spec = (kind === 'face' ? FACE : HEADI)[n][d], C = CELLS[d][k], out = new Array(N).fill(null)
  if (!spec) return out
  const { m, ring, hairTone } = itemShape(spec), body = bodyLayer(d, k)
  for (const [i, g] of m) { const j = shift(i, C.off); if (j >= 0 && !C.late.has(j)) out[j] = g }
  if (ring) for (let j = 0; j < N; j++) {
    if (out[j] || C.late.has(j)) continue
    if (!N4.some(([a, b]) => { const x = X(j) + a, y = Y(j) + b; return inb(x, y) && out[ix(x, y)] && out[ix(x, y)].p !== 'o' })) continue
    if (hairTone ? !body[j] : body[j]?.p !== 'skin') out[j] = { p: 'o' } // 수염은 빈 칸만, 모자류는 맨살 위만 빼고 테두리
  }
  return out
}
// 덮이는 모자(모자·비니·베레모)에서 삐져나오는 머리 칸 수(서기 SE·NE)
export function protrude(s, h) {
  let n = 0
  for (const d of DIRS) {
    const hat = itemLayer('head', d, h, 0), hair = hairLayer(d, s, 0)
    let bottom = 0; for (let i = 0; i < N; i++) if (hat[i]) bottom = Math.max(bottom, Y(i))
    for (let i = 0; i < N; i++) if (hair[i] && !hat[i] && Y(i) < bottom - 1) {
      // 모자 실루엣 위·옆 바깥(같은 줄에서 모자 왼쪽 끝~오른쪽 끝 밖, 또는 모자 위)인 칸
      const y = Y(i), x = X(i); let l = 99, r = -1, top = 99
      for (let xx = 0; xx < W; xx++) if (hat[ix(xx, y)]) { l = Math.min(l, xx); r = Math.max(r, xx) }
      for (let yy = 0; yy < H; yy++) if (hat[ix(x, yy)]) { top = Math.min(top, yy) }
      if (x < l || x > r || y < top) n++
    }
  }
  return n
}
export { HEAD_DY }
