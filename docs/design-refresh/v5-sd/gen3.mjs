// 3단계: 걷기 4프레임·앉기 2프레임(SE·NE). 참고(하보) 프레임 실루엣 안을 채운다.
// ① 참고 색과 3×3 이웃이 서기와 똑같은 칸 → 확정된 서기 그림(1c·2단계) 칸을 그대로 옮김(머리 등, 세로 이동 dy 허용)
// ② 나머지 칸 → 참고 색으로 부위만 가려냄(피부·재킷·바지·구두·머리) → 우리 팔레트 3단(빛 왼쪽 위)으로 칠함.
//    참고 안쪽 검정 선은 그 부위의 어두운 경계색(재킷 M·바지 Q·구두 J·피부 k·머리 D). 바깥 1칸만 #000000(자동).
// ③ FIX[프레임]의 손 고침으로 마무리. 앉아 타자 2프레임은 앉기 그림에서 손 칸만 y−1로 번갈아 올림.
import { readPng, DX, DY } from './analyze-1c.mjs'
import { PAL, W as W0, H, drawSE_stand_1c } from './habbo-se-1c.mjs'
import { drawNE_stand_2 } from './habbo-ne-2.mjs'

// 셀 32×48, 발 앵커 (16,44). 서기(24칸 판)는 좌우 4칸씩 여백만 붙인다(그림은 그대로). 앉기 다리가 x26까지 나가서 넓힘.
export const W = 32, PAD = (W - W0) / 2, ANCHOR = [12 + PAD, 44]
const pad = (c) => { const o = new Array(W * H).fill(null); c.forEach((v, i) => { if (v) o[(i / W0 | 0) * W + PAD + i % W0] = v }); return o }
export const padFrame = (f) => ({ ...f, w: W, c: pad(f.c), ref: pad(f.ref) })
function R(f) {
  const r = readPng(new URL('./ref/' + f, import.meta.url).pathname), c = new Array(W * H).fill(null)
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const v = r.c[y * r.w + x]; if (!v) continue
    const X = x + DX + PAD, Y = y + DY
    if (X < 0 || Y < 0 || X >= W || Y >= H) throw new Error(f + ' 밖으로 나감 ' + x + ',' + y)
    c[Y * W + X] = v
  }
  return c
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
// 하보 색 → 부위. 소매 파랑과 치마(바지) 파랑은 색값으로 나눈다. 하보 맨다리 피부는 아래 HAND 규칙 밖이면 바지.
const PANTS = ['#0219a5', '#011279', '#010d58'], SHOE = ['#1e1e1e', '#181818', '#101010', '#0a0a0a', '#080808']
function part(v) {
  if (!v) return null
  if (v === '#000000') return 'line'
  if (PANTS.includes(v)) return 'pants'
  if (SHOE.includes(v)) return 'shoe'
  const [r, g, b] = hex(v)
  if (b > r + 30) return 'jacket' // 소매 파랑
  if (Math.abs(r - g) < 8 && Math.abs(g - b) < 8) return 'jacket' // 셔츠 흰·회색 줄무늬 → 재킷
  if (r > 0x90) return 'skin'
  return 'hair'
}
const TONE = { jacket: 'NnmM', pants: 'PpqQ', shoe: 'LKJJ', skin: 'Sskk', hair: 'HhdD' }

export function fill(refFile, base, hand, fix = {}) {
  const ref = R(refFile), sref = base.ref, sc = base.c
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!ref[y * W + x]
  const sm = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!sref[y * W + x]
  const edge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b))
  // 머리 세로 이동: 0~12줄 참고 색이 가장 많이 같은 dy
  let dy = 0, best = -1
  for (let d = -3; d <= 12; d++) {
    let s = 0
    for (let y = 0; y < 22; y++) for (let x = 0; x < W; x++) { const Y = y - d; if (Y >= 0 && Y < H && ref[y * W + x] && ref[y * W + x] === sref[Y * W + x]) s++ }
    if (s > best) { best = s; dy = d }
  }
  const c = new Array(W * H).fill(null), P = new Array(W * H).fill(null), line = new Array(W * H).fill(false)
  let copied = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m(x, y)) continue
    const i = y * W + x
    if (edge(x, y)) { c[i] = PAL.o; continue }
    let same = true
    for (let b = -1; b <= 1 && same; b++) for (let a = -1; a <= 1; a++) {
      const X = x + a, Y = y + b, Ys = Y - dy
      const rv = m(X, Y) ? ref[Y * W + X] : null, sv = sm(X, Ys) ? sref[Ys * W + X] : null
      if (rv !== sv) { same = false; break }
    }
    if (same) { c[i] = sc[(y - dy) * W + x]; copied++; continue }
    P[i] = part(ref[i])
    if (P[i] === 'skin' && !hand(x, y)) P[i] = 'pants' // 맨다리 → 바지
    if (P[i] === 'jacket' && y >= 32 && hand.walk) P[i] = 'pants' // 걷기: 재킷 밑단 아래는 바지
    if (P[i] === 'pants' && y <= 31 && hand.walk) P[i] = 'jacket' // 걷기: 밑단 위는 재킷
  }
  // 안쪽 검정 → 이웃 부위의 경계
  for (let it = 0; it < 4; it++) for (let i = 0; i < W * H; i++) if (P[i] === 'line') {
    const x = i % W, y = i / W | 0, cnt = {}
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const j = (y + b) * W + x + a; const p = P[j] && P[j] !== 'line' ? P[j] : null
      if (p) cnt[p] = (cnt[p] || 0) + 1
    }
    const k = Object.entries(cnt).sort((p, q) => q[1] - p[1])[0]
    if (k) { P[i] = k[0]; line[i] = true }
  }
  // 옮긴 칸의 부위(칠하기 이웃 판단용)
  const inv = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [v, k]))
  const partOf = (ch) => 'NnmMwvWtrR'.includes(ch) ? 'jacket' : 'PpqQ'.includes(ch) ? 'pants' : 'LKJ'.includes(ch) ? 'shoe' : 'SskeuS'.includes(ch) ? 'skin' : 'HhdD'.includes(ch) ? 'hair' : null
  const Pa = (x, y) => { const i = y * W + x; if (!m(x, y) || edge(x, y)) return null; return P[i] ?? partOf(inv[c[i]]) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = P[i]
    if (!p || c[i]) continue
    if (p === 'line') { c[i] = PAL.M; continue }
    const t = TONE[p]
    let k
    // 바지 선은 양옆이 바지인 세로 선(다리 사이)만 Q, 가로 선(하보 치마 밑단)은 그늘 q
    if (line[i]) k = p === 'pants' && !(Pa(x - 1, y) === 'pants' && Pa(x + 1, y) === 'pants' && Pa(x, y - 1) !== 'pants' + '' && !(Pa(x - 1, y) === 'pants' && line[i - 1]) && !line[i + 1]) ? t[2] : t[3]
    else {
      const lt = Pa(x - 1, y) !== p || Pa(x, y - 1) !== p, dk = Pa(x + 1, y) !== p || Pa(x, y + 1) !== p
      k = lt && !dk ? t[0] : dk && !lt ? t[2] : t[1]
    }
    c[i] = PAL[k]
  }
  // 재킷 경계선이 가로로 2칸 겹치면 왼쪽 칸은 그늘 m(경계 1칸만)
  for (let i = 0; i < W * H; i++) if (c[i] === PAL.M && c[i + 1] === PAL.M && P[i]) c[i] = PAL.m
  for (const [xy, ch] of Object.entries(fix)) { const [x, y] = xy.split(',').map(Number); c[y * W + x] = PAL[ch] }
  return { w: W, h: H, c, ref, dy, copied }
}

// 앉아 타자: 하보 앉기는 SE·NE 모두 손이 한쪽(가까운 손)만 보인다(먼 손은 다리·몸에 가림).
// 그래서 1프레임 = 앉기 그대로, 2프레임 = 보이는 손(y≥24 피부)과 그 둘레 검정을 1칸 위로(y−1). 번갈아 재생하면 손끝이 ±1 오르내림.
export function liftHand(fr) {
  const skin = [PAL.S, PAL.s, PAL.k], c = [...fr.c], sel = new Set()
  for (let i = 0; i < W * H; i++) if ((i / W | 0) >= 24 && skin.includes(fr.c[i]))
    for (const d of [0, 1, -1, W, -W]) if (d === 0 || fr.c[i + d] === PAL.o) sel.add(i + d)
  for (const j of sel) c[j] = null
  for (const j of sel) { const t = j - W; if (!c[t] || c[t] === PAL.o || sel.has(t)) c[t] = fr.c[j] }
  // 손이 비운 칸: 옆이나 위가 몸이면 바깥 테두리로 닫는다
  for (const j of sel) if (!c[j] && [1, -1, -W].some((d) => c[j + d] && c[j + d] !== PAL.o)) c[j] = PAL.o
  return { ...fr, c }
}

// 손 고침: 'x,y': 팔레트 글자
const FIX = {}

export function draw3() {
  const se = padFrame(drawSE_stand_1c()), ne = padFrame(drawNE_stand_2())
  const out = { SE: {}, NE: {} }
  for (const [k, base, d] of [['SE', se, 2], ['NE', ne, 0]]) {
    out[k].std = base
    // 손(피부로 남길 칸): 걷기는 y35까지, 앉기 SE는 x14 이하(오른쪽은 허벅지), 앉기 NE는 y31부터(위는 무릎)
    const walkHand = Object.assign((x, y) => y <= 35, { walk: true })
    for (let f = 0; f < 4; f++) out[k]['wlk' + f] = fill(`bob-wlk-d${d}-fr${f}-s.png`, base, walkHand, FIX[k + 'wlk' + f])
    const sit = fill(`bob-sit-d${d}-s.png`, base, k === 'SE' ? (x) => x <= 14 : (x, y) => y >= 31, FIX[k + 'sit'])
    out[k].sit0 = sit; out[k].sit1 = liftHand(sit); out[k].sitBase = sit
  }
  return out
}
// 셀(32칸) 안에서 좌우 반전 → 앵커 x16이 x15로 옮겨짐(SW·NW만 1칸 보정)
export const flip = (c) => c.map((_, i) => c[(i / W | 0) * W + (W - 1 - i % W)])
