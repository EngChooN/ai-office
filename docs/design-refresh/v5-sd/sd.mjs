// SD(2.2등신) 직원 그림 시안 원본 — 규격: docs/specs/sd-character-pixel-spec.md
// 1단계: SE 서기 1프레임만. 부위(파츠)를 뒤→앞으로 겹쳐 칠한 뒤, 마지막에 빈 칸 둘레를 "닿은 부위의 외곽선 색"으로 두른다.
// 캔버스 24×32, 앵커(발바닥 중심) (12,30). 명암은 기본+그림자 2단. 순수 검정 금지.

export const W = 24
export const H = 32
export const ANCHOR = [12, 30]

// 4절 고정 팔레트 (이 외 색 금지)
export const PAL = {
  skin: { s: '#F8D5C2', k: '#E3B29B', out: '#9C6F5C' },
  hair: { h: '#7A482B', d: '#542F1B', out: '#381E12' }, // 하이라이트 #A86B43는 2단 명암 규칙 때문에 쓰지 않음
  navy: { n: '#364156', m: '#242B3A', out: '#161B26' },
  shirt: { w: '#F2F4F8', W: '#CFD6E3' },
  ribbon: { r: '#C93B4B' },
  leg: { b: '#2B2E3B', out: '#14161F' },
  eye: '#2B1E1A',
  blush: '#E89B9B',
}
// 칸 키 → [색, 재질(외곽선 고르기용)]
const KEY = {
  h: [PAL.hair.h, 'hair'], d: [PAL.hair.d, 'hair'],
  s: [PAL.skin.s, 'skin'], k: [PAL.skin.k, 'skin'], e: [PAL.eye, 'skin'], p: [PAL.blush, 'skin'],
  n: [PAL.navy.n, 'navy'], m: [PAL.navy.m, 'navy'], N: [PAL.navy.out, 'navy'],
  w: [PAL.shirt.w, 'navy'], r: [PAL.ribbon.r, 'navy'],
  b: [PAL.leg.b, 'leg'],
}
// 외곽선이 겹치면 앞(위) 부위 색이 이긴다
const OUT_ORDER = ['hair', 'skin', 'navy', 'leg']
const OUT_COL = { hair: PAL.hair.out, skin: PAL.skin.out, navy: PAL.navy.out, leg: PAL.leg.out }

class Grid {
  constructor() { this.c = new Array(W * H).fill(null); this.mat = new Array(W * H).fill(null) }
  tpl(rows, x0, y0) {
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '.' || !KEY[ch]) return
      const X = x0 + x, Y = y0 + y
      if (X < 0 || Y < 0 || X >= W || Y >= H) return
      this.c[Y * W + X] = KEY[ch][0]; this.mat[Y * W + X] = KEY[ch][1]
    }))
  }
  outline() {
    const add = []
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (this.c[y * W + x]) continue
      const near = new Set()
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy
        if (X >= 0 && Y >= 0 && X < W && Y < H && this.mat[Y * W + X]) near.add(this.mat[Y * W + X])
      }
      const m = OUT_ORDER.find((o) => near.has(o))
      if (m) add.push([x, y, OUT_COL[m]])
    }
    for (const [x, y, c] of add) this.c[y * W + x] = c
    return this
  }
}

// ── 부위 (SE = 오른쪽 아래를 본다. 빛은 왼쪽 위 → 오른쪽이 그림자) ──
// 다리+신발 y26~30: 치마 밑단 선(26) · 스타킹(27~28) · 구두(29, 발끝 오른쪽 1칸) · 바닥 외곽선(30)
function legs(g) {
  g.tpl(['bb..bb', 'bb..bb', 'bbb.bbb'], 9, 27)
}
// 몸통 y17~25: 재킷(17~22) + 치마(23~25). 팔은 몸통 양옆 1칸, 진한 선으로 몸과 나눈다. 손은 소매 끝 1칸(손가락 없음)
function torso(g) {
  g.tpl([
    '.nwrrwm.', // 17 흰 깃 + 빨간 리본
    'nnnrrnmm', // 18
    'nNnnnmNm', // 19 팔/몸 구분선
    'nNnnnmNm', // 20
    'nNnnnmNm', // 21
    'sNnnnmNk', // 22 손
  ], 8, 17)
  g.tpl([
    'mmmmmmmm', // 23 재킷 밑단 그늘 = 재킷/치마 경계
    'nnnnnmmm', // 24 치마
    'nnnnnmmm', // 25
  ], 8, 23) // 치마는 재킷과 같은 폭(외곽선 포함 10px) — 규격 1절 몸통 폭 8~10
}
// 머리 y3~16(외곽선 포함), 폭 14. 앞머리는 일자(y9까지), 얼굴 y10~15, 눈 y11~12 · 간격 4, 볼터치는 눈 바깥 아래
function head(g) {
  g.tpl([
    '..hhhhhhhh..', // 4
    '.hhhhhhhhhd.', // 5
    'hhhhhhhhhhdd', // 6
    'hhhhhhhhhhdd', // 7
    'hhhhhhhhhhhd', // 8
    'dhhhhhhhhhhh', // 9 앞머리 끝
    'dhhkssssssss', // 10
    'ddhkssessses', // 11 눈 (x12 · x16 = 간격 4)
    'ddhkssessses', // 12
    'ddhkspsssssp', // 13 볼터치 (눈 바깥 아래)
    'dddkssssssss', // 14
    '.ddkkssssss.', // 15 턱
  ], 6, 4)
}

export function drawSE_stand() {
  const g = new Grid()
  legs(g)
  torso(g)
  head(g)
  return g.outline()
}
