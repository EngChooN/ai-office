// 6단계 머리 후보(대표 피드백 2026-12-07 "촌스럽다 · 요즘 유행 머리로"). 1단계: 앞모습(SE) 서기 칸만.
// 하보 칸은 쓰지 않는다. 윤곽과 가닥 사이 선을 손으로 그리고, 가닥 묶음 안은 규칙으로 칠한다(우리 32×48 칸 좌표).
// 줄 형식: 'y x0 무늬'  무늬 글자:
//   o 외곽선 · * 묶음 안(자동 명암) · | 가닥 사이 선(그림자) · H 하이라이트 · l m d 밝음·기본·그림자 직접 · . 건너뜀
//   몸 뒤로 가는 칸(몸이 있으면 안 그림): y 밝음 · x 기본 · z 그림자   고무줄(고정색): a b c
// 자동 명암(빛은 왼쪽 위): 묶음 첫 칸 밝음 · 가운데 기본 · 오른쪽 끝이 머리 바깥이면 그림자 · 오른쪽 가장자리(x ≥ 23)는 한 단계 어둡게
// 반환 형식은 gen4 hairLayer의 T와 같음: Map(칸 → {kind: 'o'} | {kind: 'in', t, back} | {kind: 'fix', c})
const W = 32
const TONE = { H: 3, l: 0, m: 1, d: 2, '|': 2, y: 0, x: 1, z: 2 }
const TIE = { a: '#F07870', b: '#D9443F', c: '#A82E2B' }

export const CAND = [
  { slot: 0, key: 'dandy', name: '투블럭 댄디컷', who: '남',
    SE: `
1 14 ooooo
2 12 oo*HH|*oo
3 10 oo*HH*|**|*oo
4 9 o*H*|***|**|**o
5 8 o*H|***|***|**|*o
6 8 o*H|***|***|**|**o
7 8 o**|***|***|**|**o
8 8 o**|***|***|**|**o
9 8 o**|***|***|**|**o
10 9 o*d|**|*d|**|*d*o
11 11 d
11 15 d
11 23 *o
12 11 d
13 11 d` },
  { slot: 1, key: 'layered', name: '레이어드 롱 + 커튼뱅', who: '여',
    SE: `
1 13 ooooooo
2 11 oo*HH|*|*oo
3 10 o*H|***d**|*o
4 9 o*H|***|*d**|**o
5 9 oH|***|**d**|***o
6 8 o*H|***|**d.d**|*o
7 8 o*H|***|*d...d*|*o
8 8 o**|***|d.....d|*o
9 8 o**|***d.......d*o
10 8 o**|**|d.......*do
11 8 o**|**|d.......*do
12 7 o***|**|d.......*do
13 7 o***|**|d.......*do
14 7 o*H*|**|d.......**do
15 7 o***|**|d.......**do
16 7 o***|**|d.......**do
17 7 o***|**d........**do
18 7 o***|*d.........**do
19 7 o***|*d.........**do
20 7 o**|*d..........**do
21 8 o*|*d..........*do
22 8 oddo............do
23 9 oo.............o` },
  { slot: 2, key: 'seethrough-bob', name: '시스루뱅 단발', who: '여',
    SE: `
1 13 ooooooo
2 11 oo*HH*|**oo
3 10 o*HH*|***|**o
4 9 o*H*|***|***|*o
5 9 oH*|***|***|***o
6 8 o*H|***|***|****o
7 8 o*H|***|***|**|**o
8 8 o**|***|***|**|**o
9 8 o*H|***|*d.*d.d**o
10 8 o*l|***|d..d...**o
11 8 o*l|***d.......**o
12 8 o*l|***d.......**o
13 8 o**|***d.......**o
14 8 o**|***d.......**o
15 8 o**|**dd.......*do
16 8 o**|*dd........ddo
17 8 odddddo........oo
18 9 ooooo` },
  { slot: 3, key: 'low-pony', name: '낮은 포니테일', who: '여',
    SE: `
2 13 ooooooo
3 11 oo*HHH*|*oo
4 10 o*HH**|**|**o
5 9 o*H*|**|***ddo
6 9 o**|**|**dd
7 9 o*|**|*dd
8 9 o*|*|*dd
8 22 d
9 9 o*|*|dd
9 22 d
10 9 o*||d
10 22 d
11 9 o*|d
12 9 o*d
13 9 o*d
14 8 abbc
15 7 oyxzo
16 6 oyxxzo
17 6 oyxzzo
18 6 oyzxzo
19 6 oyxzo
20 6 oyxzo
21 7 oyzo
22 7 ozo` },
  { slot: 4, key: 'wolf', name: '울프컷', who: '공용',
    SE: `
1 13 oo.ooo
2 11 oo*Ho**|*oo
3 10 o*H*|*H*|**|*o
4 9 o*H|**|**|**|**o
5 8 o*H|***|**|**|**o
6 8 o**|***|**|***|**o
7 8 o**|***|**|***|**o
8 7 oo*|***|**|***|**|o
9 7 o*|**|*|*
9 16 *d.d*d.
9 23 *do
10 7 o*|**|*dd
10 16 d..d.d.
10 23 *do
11 8 o|**|dd
11 23 *do
12 7 o*|*|d
12 23 *do
13 7 o*|*d
13 23 ddo
14 8 o*|d
15 7 o*|d
16 6 o*|do
17 6 o*do
18 7 odo` },
  { slot: 5, key: 'as-perm', name: '애즈펌', who: '남',
    SE: `
1 13 ooooooo
2 11 oo*H|**|*oo
3 10 o*HH*|**|***o
4 9 o*H*|**|***|**o
5 8 oo*H|**|***|***o
6 8 o**|**|***|***|*o
7 8 o*|**|***|***|***o
8 8 o**|**|***|***|**o
9 8 o*|**|*d
9 16 *|*d.*d
9 23 *do
10 8 o**|*dd
10 17 dd..d
10 23 *do
11 9 o*|d
11 23 do
12 9 o*d` },
  { slot: 6, key: 'part-perm', name: '가르마펌', who: '남',
    SE: `
1 14 oooooo
2 12 oo*HHH*oo
3 11 o*d*HH**|*oo
4 10 o*d*H**|**|*o
5 9 o*d|*H**|**|**o
6 9 o*d**|*H**|**|*do
7 9 o*d*|**|***|**|do
8 9 o*d*|dd
8 21 d**do
9 9 o*d*d
9 22 d*do
10 9 o*d
10 23 d*o
11 9 od
11 23 do` },
  { slot: 7, key: 'crop-fade', name: '텍스처 크롭 + 페이드', who: '남',
    SE: `
2 13 ooooooo
3 11 oo*H*H**oo
4 10 o*H|*H|**|**o
5 9 o*H|**|**|**|*o
6 9 o**|**|**|**|*do
7 9 o*|**|**|**|**do
8 9 o*d|d*d|d*d|d*do
9 9 o*|dd
9 15 d.d.d.d
10 11 d.d
11 11 d
12 11 d` },
]

export function parse(src) {
  const rows = new Map() // y → Map(x → 글자)
  for (const line of src.trim().split('\n')) {
    const [y, x0, pat] = line.trim().split(/\s+/)
    if (!rows.has(+y)) rows.set(+y, new Map())
    ;[...pat].forEach((ch, k) => { if (ch !== '.') rows.get(+y).set(+x0 + k, ch) })
  }
  const m = new Map(), isFill = (ch) => ch === '*' || ch === 'H'
  for (const [y, R] of rows) {
    for (const [x, ch] of R) {
      const i = y * W + x
      if (ch === 'o') { m.set(i, { kind: 'o' }); continue }
      if (TIE[ch]) { m.set(i, { kind: 'fix', c: TIE[ch] }); continue }
      if (ch !== '*') { m.set(i, { kind: 'in', t: TONE[ch], back: 'xyz'.includes(ch) }); continue }
      let a = x, b = x
      while (isFill(R.get(a - 1))) a--
      while (isFill(R.get(b + 1))) b++
      const n = b - a + 1, p = x - a, right = R.get(b + 1)
      let t = n === 1 ? 1 : p === 0 ? 0 : p === n - 1 && (right === 'o' || right == null) && x >= 17 ? 2 : 1
      if (x >= 23 && t < 2) t++
      m.set(i, { kind: 'in', t })
    }
  }
  return m
}
