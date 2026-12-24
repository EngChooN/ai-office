// 7단계 머리 다시 그리기(대표 피드백 2026-12-07 "픽셀 노이즈 많고 가발 같다"). 1번·2번만 먼저.
// 규칙: 1px 세로 가닥선·바둑판 금지 → 큰 덩어리로 칠함 · 3톤만(하이라이트 / 기본 / 그림자)
//   하이라이트 = 왼쪽 위 빛을 받는 정수리 초승달 띠(2~3칸) · 그림자 = 귀 뒤·목덜미·아래 끝에만
//   앞머리는 2~3갈래로 높낮이 · 앞머리 바로 아래 이마에 1칸 짙은 피부 · 긴 머리는 어깨·턱선 따라 곡선
// 줄 형식: 'y x0 무늬' (우리 32×48 칸 좌표). 자동 명암 없음 — 칸마다 톤을 직접 지정한다.
//   o 외곽선 · h 하이라이트 · m 기본 · d 그림자 · s 이마 그림자(짙은 피부) · . 건너뜀
//   몸 뒤로 가는 칸(몸이 있으면 안 그림): y 하이라이트 · x 기본 · z 그림자   고무줄(고정색): a b c
// 반환 형식은 hair7.mjs parse와 같음 + {kind: 'sk'}(짙은 피부)
const W = 32
const TIE = { a: '#F07870', b: '#D9443F', c: '#A82E2B' } // 포니테일 고무줄(고정색)
export let HL = 3 // 하이라이트 톤 번호(gen4 hair 팔레트: 0 밝음 · 1 기본 · 2 그림자 · 3 하이라이트)
export const setHL = (t) => { HL = t }

export const CAND = [
  { slot: 0, key: 'dandy', name: '투블럭 댄디컷', who: '남',
    SE: `
1 14 ooooo
2 12 oommmmmoo
3 11 ommmhhhhmmo
4 10 omhhhhhmmmmmo
5 9 omhhhmmmmmmmmmo
6 9 ohhmmmmmmmmmmmmo
7 9 ohmmmmmmmmmmmmmo
8 9 odmmmmmmmmmmmmmo
9 9 oddmmmmmmdmmmmdo
10 10 oddmmmdssmmmmdo
11 11 dsssds..ss.d
12 11 d...s`,
    NE: `
1 15 mmmmm
2 13 mmmmmmmmm
3 12 mmhhhhmmmmm
4 11 mhhhhhmmmmmmm
5 10 mhhhmmmmmmmmmm
6 10 hhmmmmmmmmmmmmm
7 10 hmmmmmmmmmmmmmm
8 10 mmmmmmmmmmmmmmm
9 10 mmmmmmmmmmmmmmm
10 10 dmmmmmmmmmmmmdd
11 11 ddmmmmmmmdd
12 12 dmmmmmmmd
13 13 ddmmmdd
14 14 ddddd` },
  { slot: 1, key: 'layered', name: '레이어드 롱 + 앞머리', who: '여',
    SE: `
1 13 ooooooo
2 11 oommmmmmmoo
3 10 ommhhhhhmmmmo
4 9 omhhhhmmmmmmmmo
5 9 ohhhmmmmmmmmmmmo
6 8 ohhmmmmmmmmmmmmmmo
7 8 ohmmmmmmmmmmmmmmmo
8 8 ommmmmmmmmmmmmmmmo
9 8 ommmmmmmmmmmmmmmmo
10 8 ommmmmmmmmsmmmmmmo
11 8 ommmmmmmsm.ssm.mmo
12 8 ommmmmms.s...s.mmo
13 7 ommmmmmm........mmo
14 7 ommmmmmm........mmo
15 7 ommmmmmm........mmo
16 7 ommmmmmm........mmo
17 7 ommmmdmm........mmo
18 7 odmmmddm........mdo
19 7 oddmmddd........mdo
20 8 oddmdd.........ddo
21 8 odd.do.........do
22 9 oo.o..........o`,
    NE: `
1 14 mmmmmm
2 12 mmmmmmmmmm
3 11 mmhhhhhmmmmm
4 10 mhhhhhmmmmmmmm
5 9 mhhhmmmmmmmmmmmm
6 9 hhmmmmmmmmmmmmmm
7 9 hmmmmmmmmmmmmmmm
8 9 mmmmmmmmmmmmmmmm
9 9 mmmmmmmmmmmmmmmm
10 9 mmmmmmmmmmmmmmmm
11 9 mmmmmmmmmmmmmmmm
12 9 mmmmmmmmmmmmmmmm
13 10 mmmmmmmmmmmmmm
14 10 mmmmmmmmmmmmmm
15 10 mmmmmmmmmmmmmm
16 10 mmmmmmmmmmmmmm
17 10 mmmmmmmmmmmmmm
18 10 mmmmdmmmmmdmmm
19 9 dmmmddmmmmddmmmd
20 9 ddmmddmmmmddmmdd
21 9 dd.dddmmmd.dddd
22 15 dddd` },
  { slot: 2, key: 'seethrough-bob', name: '시스루뱅 단발', who: '여',
    SE: `
1 13 ooooooo
2 11 oommmmmmmoo
3 10 ommhhhhhhmmmo
4 9 omhhhhhhhhmmmmo
5 9 omhhmmmmmmmmmmmo
6 8 omhmmmmmmmmmmmmmo
7 8 ommmmmmmmmmmmmmmmo
8 8 ommmmmmmmmmmmmmmmo
9 8 ommmmmmmmmsmsmsmmo
10 8 ommmmmmmmm.s...mmo
11 8 ommmmmmmms.....mmo
12 8 ommmmmmm.......mmo
13 8 ommmmmmm.......mmo
14 8 ommmmmmm.......mmo
15 8 ommmmmmd.......mmo
16 8 ommmmmd........ddo
17 8 odddddo........oo
18 9 ooooo`,
    NE: `
1 14 mmmmmm
2 12 mmhhhhhmmm
3 11 mhhhhhhhmmmm
4 10 mhhhmmmmmmmmmmm
5 9 mhhmmmmmmmmmmmmmm
6 9 mhmmmmmmmmmmmmmmm
7 9 mmmmmmmmmmmmmmmmm
8 9 mmmmmmmmmmmmmmmmm
9 9 mmmmmmmmmmmmmmmmm
10 9 mmmmmmmmmmmmmmmmm
11 9 mmmmmmmmmmmmmmmmm
12 9 mmmmmmmmmmmmmmmmm
13 10 mmmmmmmmmmmmmmm
14 10 mmmmmmmmmmmmmmm
15 10 dmmmmmmmmmmmmmd
16 11 dmmmmmmmmmmmd
17 12 ddddddddddd` },
  { slot: 3, key: 'low-pony', name: '낮은 포니테일', who: '여',
    SE: `
2 13 ooooooo
3 11 oommmmmmmoo
4 10 ommhhhmmmmmmo
5 9 omhhhhhmmmmmmo
6 9 omhhmmmmmmmm
7 9 ommmmmmmmmms
8 9 ommmmmmmmss
9 9 ommmmmmmss
10 9 ommmdss
11 9 ommd
12 9 omm
13 9 odd
14 8 abbc
15 7 oxxxo
16 6 oxxxxo
17 6 oxxxxo
18 6 oxxxzo
19 6 oxxxo
20 6 ozxxo
21 7 oxzo
22 7 ozo`,
    NE: `
1 14 mmmmmm
2 12 mmhhhhhhmm
3 11 mhhhhhhhhmm
4 10 mhhhmmmmmmmmm
5 10 mhmmmmmmmmmmm
6 10 mmmmmmmmmmmmmm
7 10 mmmmmmmmmmmmmm
8 10 mmmmmmmmmmmmmm
9 10 mmmmmmmmmmmmd
10 10 dmmmmmmmmmmd
11 11 dmmmmmmmmd
12 13 dmmmmmd
13 14 dmmmmd
14 15 dmmmd
15 16 abbc
16 16 mmmm
17 16 mmmm
18 16 mmmm
19 16 mmmd
20 16 dmm
21 17 md
22 17 d` },
  { slot: 4, key: 'wolf', name: '울프컷', who: '공용',
    SE: `
1 13 oooooo
2 11 oommmmmmmoo
3 10 ommhhhhhhmmmmo
4 9 omhhhhhhhhmmmmmo
5 8 omhhhmmmmmmmmmmmo
6 8 omhmmmmmmmmmmmmmmo
7 8 ommmmmmmmmmmmmmmmo
8 7 oommmmmmmmmmmmmmmmo
9 7 ommmmmmmmmmsmmmsmmo
10 7 ommmmmmmmmm.s...mmo
11 7 ommmmmm.sss.....mmo
12 7 ommmmm..........mmo
13 7 ommmm...........ddo
14 7 ommd
15 7 omd
16 7 oo`,
    NE: `
1 14 mmmmmm
2 12 mmhhhhmmmmm
3 11 mhhhhhhhmmmmm
4 10 mhhhmmmmmmmmmmm
5 9 mhhmmmmmmmmmmmmm
6 9 mhmmmmmmmmmmmmmm
7 9 mmmmmmmmmmmmmmmm
8 9 mmmmmmmmmmmmmmmm
9 9 mmmmmmmmmmmmmmmd
10 9 dmmmmmmmmmmmddd
11 10 mmmmmmmmmmd
12 10 dmmmmmmmmmd
13 11 mmmmmmmmmd
14 11 dmmmmmmmmd
15 12 dmmmmmmmd
16 13 dmmdmmd
17 14 d..dd` },
  { slot: 5, key: 'as-perm', name: '애즈펌', who: '남',
    SE: `
1 13 ooooooo
2 11 oommmmmmmoo
3 10 ommhhhhhhmmmo
4 9 omhhhhhhhhmmmmo
5 8 oomhhmmmmmmmmmmo
6 8 omhmmmmmmmmmmmmmo
7 8 ommmmmmmmmmmmmmmmo
8 8 ommmmmmmmmmmmmmmmo
9 8 ommmmmmmmmmmsmmmmo
10 8 odmmmmmmmmmm.mmmdo
11 9 ommd..sssmm...do
12 9 odd`,
    NE: `
1 14 mmmmmm
2 12 mmhhhhhmm
3 11 mhhhhhhhmmm
4 10 mhhhmmmmmmmmmmm
5 9 mhhmmmmmmmmmmmmmm
6 9 mhmmmmmmmmmmmmmmm
7 9 mmmmmmmmmmmmmmmmm
8 9 mmmmmmmmmmmmmmmmm
9 9 mmmmmmmmmmmmmmmmm
10 9 dmmmmmmmmmmmddddd
11 10 mmmmmmmmmmd
12 10 dmmmmmmmmd
13 11 ddmmmmdd
14 13 ddddd` },
  { slot: 6, key: 'part-perm', name: '가르마펌', who: '남',
    SE: `
1 14 oooooo
2 12 oommmmmoo
3 11 ommhhhhhmmoo
4 10 omhhhhhhhmmmo
5 9 omhhhmmmmmmmmmo
6 9 omhmmmmmmmmmmmmmo
7 9 ommmmmmmmmmmmmmmo
8 9 ommmmmmmmmsmmmmmo
9 9 ommmmmmmmm.sssmmo
10 9 omd..mmmmms...mdo
11 9 od...ssmmms...do
12 16 sm
13 17 s`,
    NE: `
1 14 mmmmmm
2 12 mmhhhhhmmm
3 11 mhhhhhhhmmmm
4 10 mhhhmmmmmmmmmmm
5 9 mhhmmmmmmmmmmmmmm
6 9 mhmmmmmmmmmmmmmmm
7 9 mmmmmmmmmmmmmmmmm
8 9 mmmmmmmmmmmmmmmmm
9 9 mmmmmmmmmmmmmmmmm
10 9 dmmmmmmmmmmmddddd
11 10 mmmmmmmmmmd
12 10 dmmmmmmmmd
13 11 dmmmmmmm
14 12 ddmmmdd
15 13 dddd` },
  { slot: 7, key: 'crop-fade', name: '텍스처 크롭 + 페이드', who: '남',
    SE: `
2 13 ooooooo
3 11 oommmmmmoo
4 10 ommhhhhhhmmmo
5 9 omhhhhhhhhmmmmo
6 9 omhhmmmmmmmmmmmo
7 9 ommmmmmmmmmmmmmo
8 9 ommmmmmmmmmmmmmo
9 9 odmmmmmmmsmmms
10 11 m..smms.s
11 11 m...ss
12 11 d`,
    NE: `
1 15 mmmm
2 13 mmhhhhmm
3 11 mmhhhhhhmmmmm
4 10 mhhhhmmmmmmmmm
5 10 mhhmmmmmmmmmmmm
6 10 mmmmmmmmmmmmmmm
7 10 mmmmmmmmmmmmm
8 10 dmmmmmmmmmm
9 11 ddmmmmmmmd
10 12 ddmmmdd
11 13 ddddd` },
]

export function parse(src) {
  const m = new Map()
  for (const line of src.trim().split('\n')) {
    const [y, x0, pat] = line.trim().split(/\s+/)
    ;[...pat].forEach((ch, k) => {
      if (ch === '.') return
      const i = +y * W + (+x0 + k)
      if (ch === 'o') m.set(i, { kind: 'o' })
      else if (ch === 's') m.set(i, { kind: 'sk' })
      else if (TIE[ch]) m.set(i, { kind: 'fix', c: TIE[ch] })
      else {
        const t = { h: HL, m: 1, d: 2, y: HL, x: 1, z: 2 }[ch]
        if (t == null) throw new Error(`모르는 글자 ${ch} (${line})`)
        m.set(i, { kind: 'in', t, back: 'xyz'.includes(ch) })
      }
    })
  }
  return m
}
