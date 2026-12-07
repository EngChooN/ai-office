// 1c단계: 하보 참고(ref/bob-std-d2-s.png) 실루엣 템플릿 안에 회사원 복장(정장·넥타이·단발)을 채운 SE 서기 1프레임.
// 규칙: ① #000000은 최외곽 1칸에만(자동) — 안쪽 경계는 그 부위의 어두운 톤 ② SE 3/4: 앞(왼쪽) 어깨는 한 줄 낮게, 뒤(오른쪽) 팔은 1칸만
// ③ 눈 1×2 세로, 얼굴·턱은 참고 자리 그대로 ④ 빛은 왼쪽 위, 부위마다 밝음·기본·그늘 3단.
import { refOnCanvas } from './analyze-1c.mjs'
export const W = 24, H = 48, ANCHOR = [12, 44]

export const PAL = {
  o: '#000000',
  H: '#A9774C', h: '#7E5536', d: '#5A3A24', D: '#3E2716', // 머리: 밝음·기본·그늘·안쪽 경계
  S: '#FFE1C0', s: '#FFCB98', k: '#D9A577', e: '#2B1A12', u: '#B4604E', // 피부 3단 · 눈 · 입
  N: '#4E6299', n: '#34467A', m: '#253259', M: '#182141', // 재킷 3단 · 안쪽 경계(팔/몸, 밑단)
  w: '#FFFFFF', v: '#E4E7EE', W: '#B5BBCA', // 셔츠 3단
  t: '#F06A70', r: '#D3313C', R: '#9A222C', // 넥타이 3단
  P: '#44568C', p: '#2F3C66', q: '#222C4C', Q: '#151C33', // 바지 3단 · 다리 사이
  L: '#5C5C66', K: '#34343B', J: '#1E1E23', // 구두 3단
}
// 줄마다 [안쪽 시작 x, 안쪽 칸]. 바깥 테두리 칸은 자동으로 검정.
export const IN = {
  1: [10, 'HHHhh'],
  2: [9, 'DHHHHhhh'], // 가르마 선(D)이 x9→x13으로 내려가며 앞머리를 나눈다
  3: [7, 'HHhDHHHHhhd'],
  4: [6, 'HHhhhDHHhhhd'],
  5: [6, 'HhhhhhDHhhhdd'],
  6: [5, 'HhhhhhhhDhhhdd'],
  7: [5, 'HhhdhhhhDhhdddd'],
  8: [5, 'hhhdhhhhDDhhhdhd'],
  9: [5, 'hhhdhhdDSsDDDDhd'], // 앞머리 끝(D) · 이마
  10: [5, 'hhhdhdDSssskkDhd'],
  11: [5, 'hhhdhdDSsssskDhd'],
  12: [5, 'hhhdhdDSskkskDhd'], // 눈썹(피부 그늘색)
  13: [5, 'hhhdhdDSsesskDhd'], // 눈 1×2 (x14, 13~14줄)
  14: [5, 'hhhdhdDssessskd'], // 코: 얼굴이 x18까지 1칸
  15: [4, 'dhhhdddDssssskDd'],
  16: [3, 'ddhhddddDssssskk'],
  17: [5, 'dhddddDsssuuk'], // 입 2칸
  18: [7, 'dddDDssskkk'], // 턱
  19: [8, 'ddDkkkkvvmn'], // 목 그늘 · 깃 · 뒤 어깨(x18)는 이 줄부터, 앞 어깨는 다음 줄부터
  20: [7, 'NNnMnwvtvWmmm'], // 앞팔 x7~9 | 팔/몸 경계 x10 | 몸 x11~17 | 뒤팔 x18~19
  21: [7, 'NnnMNwvRvWmmm'],
  22: [7, 'NnnMNnwrRWmMm'],
  23: [7, 'NnnMNnwrRmmMm'],
  24: [7, 'NnnMNnnrRmmMm'],
  25: [7, 'NnnMNnnRmmmMm'],
  26: [7, 'NnnMNnnnMmmMm'], // 단추
  27: [7, 'NnnMNnnnmmmMm'],
  28: [7, 'NnmMNnnnmmmMm'],
  29: [7, 'NnmMnnnmmmmMm'],
  30: [7, 'nnmMmmmmmmmMk'], // 뒤 손(x19)
  31: [7, 'wvWMMMMMMMMm'], // 셔츠 소맷부리 · 재킷 밑단
  32: [7, 'SskqPppppqq'], // 앞 손
  33: [7, 'sskqPpppqqq'],
  34: [8, 'kkqPppQpqq'],
  35: [9, 'PpppQpqq'],
  36: [9, 'PppqQpqq'],
  37: [10, 'PpqQpqq'],
  38: [10, 'ppqQqLLK'], // 뒤 구두가 먼저(위) 보인다
  39: [9, 'pppqJKLLKJ'],
  40: [9, 'LLLLKKJJKKJ'],
  41: [9, 'KKKKKKJJJKJ'],
  42: [10, 'KKKKJJJJ'],
  43: [12, 'JJJJ'],
}

export function drawSE_stand_1c() {
  const ref = refOnCanvas()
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
