// 카이로소프트식(게임 개발 스토리·던전 마을 풍) 직원 시안 — 참고: ref-kairo/kairo-ref.md
// 방식: 안쪽 색만 글자로 칠하고, 바깥 외곽선은 이웃 색을 어둡게 한 "같은 색 계열 외곽선"을 자동으로 두른다(카이로소프트는 검정이 아니라 진한 갈색·남색 선).
// 머리가 몸의 절반(약 2등신), 눈은 세로 2칸 검은 점 둘, 볼터치 분홍, 입은 작은 두 칸. 앱의 personArt.ts·가구와 맞추지 않는다.
export const W = 22
export const H = 32
export const ANCHOR = [11, 30] // 발바닥 중심(구두 밑 줄)
const OY = 1

export const PAL = {
  H: '#B98350', h: '#8E5C34', d: '#6B4026', // 갈색 단발: 빛·기본·그늘
  s: '#FFE2CB', k: '#F2B999', q: '#B8705A', // 피부: 기본·그늘·머리 아래 안쪽 선
  E: '#2A1A1E', B: '#FF8E96', M: '#C2505A', // 눈·볼터치·입
  J: '#3F63C4', j: '#2C458F', S: '#2F4A9C', // 남색 재킷: 기본·밑단·오른쪽 그늘
  I: '#5C80DC', // 재킷 빛(왼쪽)
  w: '#F6F6FA', R: '#E2495A', // 셔츠·리본
  N: '#3A3F78', n: '#2B2F5C', m: '#1F2347', p: '#51579A', // 치마(재킷과 구분되는 짙은 보라 남색): 기본·그늘·밑단·주름 빛
  t: '#4B4B58', T: '#34343F', // 검은 스타킹
  K: '#2C2C38', L: '#5C5C70', // 구두·구두 윗면 빛
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
/** 같은 색 계열로 어둡게 (외곽선용) */
const darken = (h, f = 0.4) => hex(rgb(h).map((v, i) => v * f + (i === 2 ? 6 : 0)))

const HEAD_SE = [
  [7, 'HHhhhhhh'],
  [5, 'HHHhhhhhhhhh'],
  [4, 'HHHhhhhhhhhhhh'],
  [3, 'HHHhhhhhhhhhhhhd'],
  [3, 'HHhhhhhhhhhhhhhd'],
  [3, 'Hhhhhhhhhhhhhhdd'],
  [3, 'hhhhhhhhhhhhhhdd'],
  [3, 'hhhhhssssssssssd'],
  [3, 'hhhhdssssssssshd'],
  [3, 'hhhhdssEssssEshd'],
  [3, 'hhhhdssEssssEshd'],
  [3, 'hhhhdsBBsssBBshd'],
  [3, 'hhhhdssssMMssshd'],
  [4, 'hhhhdkssssskdd'],
  [5, 'hhhdkkkkkkdh'],
]
const HEAD_NE = [
  [7, 'HHhhhhhh'],
  [5, 'HHHhhhhhhhhh'],
  [4, 'HHHhhhhhhhhhhh'],
  [3, 'HHHhhHhhhhhhhhhd'],
  [3, 'HHhhHhhhhhhhhhhd'],
  [3, 'HhhhHhhhhhhhhhdd'],
  [3, 'hhhhHhhhhhhhhhdd'],
  [3, 'hhhhhhhhhhhhhhdd'],
  [3, 'hhhhhhhhhhhhhhsd'],
  [3, 'hhhhhhhhhhhhhssd'],
  [3, 'hhhhhhhhhhhhhskd'],
  [3, 'hhhhhhhhhhhhhssd'],
  [3, 'hhhhhhhhhhhhhhsd'],
  [4, 'hhdhhhhhhhhhdd'],
  [5, 'hddddddddddd'],
]
const TORSO_SE = [
  [6, 'IJJJwRRwJJS'],
  [6, 'IJJJwwwwJJS'],
  [6, 'IJJJJwwJJJS'],
  [6, 'IJJJJJJJJJS'],
  [6, 'IJJJJJJJJJS'],
  [6, 'jjjjjjjjjjj'],
]
const TORSO_NE = TORSO_SE.map(([x, t]) => [x, t.replace(/[wR]/g, 'J')])

function newGrid() { return new Array(W * H).fill(null) }
function put(g, x, y, text, dy = 0) {
  ;[...text].forEach((ch, i) => {
    if (ch === '.') return
    const col = PAL[ch]
    if (!col) throw new Error('팔레트에 없는 글자 ' + ch)
    const yy = y + dy + OY
    if (yy >= 0 && yy < H && x + i >= 0 && x + i < W) g[yy * W + x + i] = col
  })
}
const at = (g, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : g[y * W + x])

/** pose: stand | walk0..walk3 (0·2 = 발 벌린 순간, 1·3 = 한 발로 지나는 순간 + 몸이 1칸 올라감) */
export function drawFigure(dir, pose) {
  const back = dir === 'NE'
  const walk = pose.startsWith('walk') ? +pose[4] : -1
  const bob = walk === 1 || walk === 3 ? 1 : 0
  // 다리: 앞(forward)·뒤(back)·딛음(plant)·들림(lift)
  const legs = { L: 'plant', R: 'plant' }
  const arm = { L: 0, R: 0 }
  if (walk === 0) { legs.L = 'fwd'; legs.R = 'back'; arm.L = -1; arm.R = 1 }
  if (walk === 2) { legs.R = 'fwd'; legs.L = 'back'; arm.R = -1; arm.L = 1 }
  if (walk === 1) { legs.L = 'plant'; legs.R = 'lift' }
  if (walk === 3) { legs.R = 'plant'; legs.L = 'lift' }
  const g = newGrid()
  const up = -bob
  // 머리·목·몸통
  ;(back ? HEAD_NE : HEAD_SE).forEach(([x, t], i) => put(g, x, i, t, up))
  put(g, 11, 15, 'kk', up)
  ;(back ? TORSO_NE : TORSO_SE).forEach(([x, t], i) => put(g, x, 16 + i, t, up))
  // 팔(소매 + 손): 재킷과 한 칸 띄워 사이에 외곽선이 생기게
  for (const [side, x] of [['L', 3], ['R', 18]]) {
    const d = arm[side]
    for (let r = 17; r <= 21 + d; r++) put(g, x, r, side === 'L' ? 'IJ' : 'JS', up)
    put(g, x, 22 + d, side === 'L' ? 'ss' : 'ss', up)
    put(g, x, 23 + d, side === 'L' ? 'sk' : 'ks', up)
  }
  // 치마
  put(g, 6, 22, 'NNpNNNpNNNN', up)
  put(g, 6, 23, 'NNpNNNpNNNn', up)
  put(g, 5, 24, 'NNpNNNpNNNNnn', up)
  put(g, 5, 25, 'mmmmmmmmmmmmm', up)
  // 다리·구두 (땅은 29줄 고정)
  for (const [side, x0] of [['L', 8], ['R', 12]]) {
    const st = legs[side]
    const lift = st === 'lift' ? 2 : st === 'back' ? 1 : 0
    const dx = st === 'fwd' ? 2 : st === 'back' ? -2 : 0
    for (let r = 26 + up; r <= 27 - lift; r++) put(g, x0 + dx, r, side === 'L' ? 'tT' : 'tT', 0)
    put(g, x0 - 1 + dx, 28 - lift, 'LLKK')
    put(g, x0 - 2 + dx, 29 - lift, 'KKKKK')
    // 앞쪽 발은 코가 한 칸 더 나온다
    if (side === 'R' || st === 'fwd') put(g, x0 + 3 + dx, 29 - lift, 'K')
  }
  // 얼굴 위쪽 안쪽 선(머리카락 바로 아래 피부 첫 줄을 진한 살색으로)
  if (!back) for (let x = 0; x < W; x++) {
    const y = 7 + OY + up
    const c = at(g, x, y), a = at(g, x, y - 1)
    if ((c === PAL.s) && (a === PAL.h || a === PAL.H || a === PAL.d)) g[y * W + x] = PAL.q
  }
  // 바깥 외곽선: 이웃(위·왼·오른·아래 순) 색을 어둡게
  const out = g.slice()
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y * W + x]) continue
    const nb = [at(g, x, y - 1), at(g, x - 1, y), at(g, x + 1, y), at(g, x, y + 1)].find(Boolean)
    if (nb) out[y * W + x] = darken(nb)
  }
  return { w: W, h: H, c: out }
}

/** 좌우 반전 (SW = SE 뒤집기, NW = NE 뒤집기) */
export function flip(f) {
  const c = new Array(W * H).fill(null)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c[y * W + x] = f.c[y * W + (W - 1 - x)]
  return { w: W, h: H, c }
}
