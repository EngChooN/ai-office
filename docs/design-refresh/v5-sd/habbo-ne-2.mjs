// 2단계: 하보 참고(ref/bob-std-d0-s.png, direction 0) 실루엣 안에 SE(habbo-se-1c.mjs)와 같은 회사원 복장을 채운 NE 서기 1프레임.
// SW·NW는 SE·NE를 캔버스 안에서 좌우 반전(하보 d4·d6도 d2·d0을 그대로 뒤집은 것 — 픽셀 차이 0칸, 빛 방향도 함께 뒤집힘).
// 규칙: ① #000000은 최외곽 1칸에만(자동) ② NE 3/4: 가까운(오른쪽) 팔 4칸·손 3칸, 먼(왼쪽) 팔 1칸, 가까운 어깨는 한 줄 낮게
// ③ 정수리 둥근 실루엣 그대로, 뒷머리 결 3줄 · 목덜미 ④ 빛은 왼쪽 위, 부위마다 밝음·기본·그늘 3단.
import { readPng, DX, DY } from './analyze-1c.mjs'
import { PAL, W, H, ANCHOR, drawSE_stand_1c } from './habbo-se-1c.mjs'
export { PAL, W, H, ANCHOR }

// dx: 가로 이동. d2·d0은 DX(−2). d4·d6은 반전 짝이라 −7(33칸 판 반전 = 우리 24칸 판 반전 + 7칸).
export function refOnCanvasOf(file, dx = DX) {
  const r = readPng(file)
  const c = new Array(W * H).fill(null)
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const v = r.c[y * r.w + x]; if (!v) continue
    const X = x + dx, Y = y + DY
    if (X < 0 || Y < 0 || X >= W || Y >= H) throw new Error('밖으로 나감 ' + x + ',' + y)
    c[Y * W + X] = v
  }
  return c
}

// 줄마다 [안쪽 시작 x, 안쪽 칸]. 바깥 테두리 칸은 자동으로 검정.
export const IN = {
  2: [11, 'HHHhh'],
  3: [7, 'HHDHHhhhhhd'], // 가르마(D): SE와 같은 왼쪽 위 가르마가 뒤에서 보이는 자리(x9→x8)
  4: [6, 'HHDHHHhhhhhdd'],
  5: [6, 'HHDHhhhhhdhdd'], // 정수리 가마(x15 d)
  6: [6, 'HhDhhhhhhdhhdd'],
  7: [6, 'HHhdhhhhhdhhdd'], // 뒷머리 결: x9 · x13 · x16 (그늘색)
  8: [6, 'HHhdhhhdhdhhdd'],
  9: [6, 'Hhhdhhhdhhdhdd'],
  10: [6, 'Hhhdhhhdhhdhdd'],
  11: [6, 'hhhdhhhdhhdhdd'],
  12: [6, 'hhhdhhhdhhdhdd'],
  13: [6, 'hhhdhhhdhhdddd'],
  14: [6, 'hhhdhhhdhhdddd'],
  15: [5, 'hhhhdhhhdhhdddd'],
  16: [4, 'Hhhhhdhhhdhhddddd'], // 단발 끝이 바깥으로 퍼짐
  17: [4, 'dhhhhDhhhDhhdddDdd'], // 머리끝 갈라짐(D)
  18: [5, 'dhhddDdhhdDddDd'],
  19: [7, 'ddDkskkDdddd'], // 목덜미(피부, 머리 그늘) x10~13
  20: [8, 'NNMvvWWMnmmm'], // 셔츠 깃 뒤 · 가까운(오른쪽) 어깨는 이 줄 그늘, 다음 줄부터 밝음
  21: [8, 'NNNnnnnnNnnm'],
  22: [8, 'NMNnnnnMNnnm'], // 먼 팔 x8 | 경계 x9 | 등 x10~14 | 경계 x15 | 가까운 팔 x16~20
  23: [8, 'NMNnnnnMNnnmm'],
  24: [8, 'NMNnmnnMNnnmm'], // 등 솔기(x12 그늘)
  25: [8, 'NMNnmnnMnnnmm'],
  26: [8, 'NMNnmnnMnnnmm'],
  27: [8, 'NMNnmnnMnnmm'],
  28: [8, 'nMNnmnnMnnmm'],
  29: [8, 'nMnnmnmMnnmm'],
  30: [8, 'MMnnmmmMnmmm'], // 먼 팔 끝
  31: [9, 'MMMMMMMwvWM'], // 재킷 밑단 · 가까운 팔 셔츠 소맷부리
  32: [9, 'PPpppppqqSsk'], // 가까운 손 x18~20
  33: [9, 'PPpppQppqssk'],
  34: [10, 'PppqQpppqq'], // 다리 사이(Q) x14
  35: [10, 'PppqQppqq'],
  36: [10, 'PpqqQpqq'],
  37: [9, 'PppqqQpqq'],
  38: [9, 'LKKQpppqLK'], // 먼(왼쪽) 구두 뒤꿈치가 먼저(위) 보인다
  39: [9, 'KKJQpppqLLK'],
  40: [9, 'JJJJpqqqKKKJ'],
  41: [11, 'JLLKKKKKJJ'], // 가까운 구두 뒤꿈치
  42: [13, 'KKKKJJ'],
  43: [15, 'JJ'],
}

export function drawNE_stand_2() {
  const ref = refOnCanvasOf(new URL('./ref/bob-std-d0-s.png', import.meta.url).pathname)
  const m = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!ref[y * W + x]
  const edge = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m(x + a, y + b))
  const c = new Array(W * H).fill(null)
  for (let y = 0; y < H; y++) {
    const ins = []
    for (let x = 0; x < W; x++) if (m(x, y)) { if (edge(x, y)) c[y * W + x] = PAL.o; else ins.push(x) }
    const row = IN[y]
    if (!ins.length) { if (row) throw new Error(`줄 ${y}: 안쪽 칸 없음`); continue }
    if (!row) throw new Error(`줄 ${y}: 안쪽 ${ins[0]}~${ins.at(-1)} 비어 있음`)
    const [x0, s] = row
    if (x0 !== ins[0] || s.length !== ins.length || ins.at(-1) - ins[0] + 1 !== ins.length) throw new Error(`줄 ${y}: 안쪽 ${ins[0]}~${ins.at(-1)}(${ins.length}) ≠ ${x0}+${s.length}`)
    ;[...s].forEach((ch, i) => { if (!PAL[ch] || ch === 'o') throw new Error(`줄 ${y}: 안쪽에 ${ch}`); c[y * W + x0 + i] = PAL[ch] })
  }
  return { w: W, h: H, c, ref }
}

// 캔버스(24칸) 안에서 좌우 반전. 앵커 x12 → x11이 되므로 앱에 넣을 때 1칸 보정 필요(개발 전달 사항).
export const flip = (c) => c.map((_, i) => c[(i / W | 0) * W + (W - 1 - i % W)])
export function draw4() {
  const se = drawSE_stand_1c(), ne = drawNE_stand_2()
  return { SE: se, NE: ne, SW: { c: flip(se.c), ref: flip(se.ref) }, NW: { c: flip(ne.c), ref: flip(ne.ref) } }
}
