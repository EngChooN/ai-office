// 8단계 포니테일·울프컷 다시 그리기(대표 피드백 2026-12-07 "여전히 가발 같고 조잡하다")
// 원인: 두상보다 2~3칸 부풀어 모자처럼 얹힘 · 한 톤 평면 · 이마 경계가 직선
// 규칙: 두상에서 1칸만 띄움 · 결 방향(포니=고무줄 쪽으로 모임, 울프=층 끝 뾰족)으로 덩어리 명암
//   관자놀이·귀 앞 잔머리로 얼굴과 이어지게 · 바깥 테두리는 자동(ring)
// 줄 형식: 'y 칸32개' (x0=0 고정, 왼쪽부터 그대로 읽음)
//   h 하이라이트 · l 밝음 · m 기본 · d 그림자 · s 이마 그림자(짙은 피부) · . 건너뜀 · 몸 뒤: x 기본 · z 그림자 · 고무줄 a b c
import { HL, setHL } from './hair8.mjs'
const W = 32, TIE = { a: '#F07870', b: '#D9443F', c: '#A82E2B' }
const B = (src) => src.trim().split('\n').map((l) => { const [y, row] = l.trim().split(/\s+/); return `${y} 0 ${row}` }).join('\n')
export { setHL }
export const CAND = [
  { slot: 3, key: 'low-pony', name: '낮은 포니테일', who: '여',
    SE: B(`
3 ..............mmmmm
4 ............mmhhhhmmm
5 ...........mhhhhlmmmmm
6 ..........mhhllmmmmmmmm
7 ..........mhlmmmmmmmmmmm
8 .........mmlmmmmdssssmmd
9 .........dmmmmmd.....smd
10 .........dmmmmds.......d
11 .........ddmmdd
12 ..........dd..d
13 ..........dd
14 ........abbc
15 .......yxxx
16 ......yxxxz
17 ......xxxxz
18 ......xxxzz
19 ......xxxz
20 ......zxxz
21 .......xz
22 .......z`),
    NE: B(`
3 ................mmmmmm
4 ..............mmhhhhmmm
5 .............mhhhhlmmmmm
6 ............mhhllmmmmmmmm
7 ...........mhlmmmmmmmmmmm
8 ...........mllmmmmmmmmmmd
9 ..........mlmmmmmmmmmmmmd
10 ..........dmmmlmmmmmmmdd
11 ..........ddmmmlmmmmmdd
12 ...........ddmmmlmmmd
13 ............ddmmmmmdd
14 ..............ddmmdd
15 ...............abbc
16 ...............mmmd
17 ...............mlmd
18 ...............mmmd
19 ...............dmmd
20 ................md
21 ................md
22 ................d`) },
  { slot: 4, key: 'wolf', name: '울프컷', who: '공용',
    SE: B(`
2 ...............mmmm
3 .............mmhhhmmm
4 ...........mhhhhllmmmm
5 ..........mhhhllmmmmmmm
6 .........mhhlmmmmmmmmmm
7 .........mhlmmmmmmmmmmmm
8 .........dmlmmmmmmmssmmm
9 .........dmmmmmmmms..smd
10 .........dmmmmmmds.....d
11 .........ddmmmmd
12 .........ddd..d
13 ........dmmd
14 ........dmmd
15 ........dmd
16 ........d.d`),
    NE: B(`
2 ................mmmmm
3 ..............mmhhhhmmm
4 .............mhhhhllmmmm
5 ............mhhllmmmmmmmm
6 ...........mhlmmmmmmmmmmmm
7 ..........mhlmmmmmmmmmmmmd
8 ..........mllmmmmmmmmmmmmd
9 ..........mlmmmmmmmmmmmmd
10 ..........dmmdmmmmdmmmddd
11 ..........dmmmmmmmmmmmd
12 ..........dmmmmmmmmmd
13 ...........dmmmmmmmmd
14 ............dmmmmmmmd
15 .............dmmmmmd
16 .............dmmmmmd
17 ..............dmdmd
18 ..............d...d`) },
]
export function parse(src) {
  const m = new Map()
  for (const line of src.trim().split('\n')) {
    const [y, x0, pat] = line.trim().split(/\s+/)
    ;[...pat].forEach((ch, k) => {
      if (ch === '.') return
      const i = +y * W + (+x0 + k)
      if (ch === 's') m.set(i, { kind: 'sk' })
      else if (TIE[ch]) m.set(i, { kind: 'fix', c: TIE[ch] })
      else {
        const t = { h: HL, l: 0, m: 1, d: 2, y: 0, x: 1, z: 2 }[ch]
        if (t == null) throw new Error(`모르는 글자 ${ch} (${line})`)
        m.set(i, { kind: 'in', t, back: 'xyz'.includes(ch) })
      }
    })
  }
  return m
}
