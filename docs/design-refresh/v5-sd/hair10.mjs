// 8단계 2차: hair9에서 포니테일·울프컷 손질(대표 피드백 2026-12-07, 이디자 인계)
//   울프컷 NE: 가운데 점(10줄 d 2칸) 지움 · 포니테일 NE: 두상 폭 양쪽 1칸씩 줄임(두상 윤곽에 밀착)
//   울프컷 SE: 이마 틈(8줄)에서 정수리 쪽으로 올라가는 중앙 가르마(s, 두상 안쪽 5~8줄만) + 가르마 왼쪽 밝음(l)
//     4줄 x18은 두상 밖이라 s 대신 그림자(d)로 가르마 시작만 표시
//   포니테일 SE는 hair9 그대로. 줄 형식·글자는 hair9와 같음
import { CAND as C9, parse, setHL } from './hair9.mjs'
const W = 32
const B = (src) => src.trim().split('\n').map((l) => { const [y, row] = l.trim().split(/\s+/); return `${y} 0 ${row}` }).join('\n')
const p9 = C9.find((c) => c.slot === 3)
export { parse, setHL, W }
export const CAND = [
  { slot: 3, key: 'low-pony', name: '낮은 포니테일', who: '여',
    SE: p9.SE,
    NE: B(`
3 ................mmmmm
4 ..............mmhhhhmm
5 .............mhhhhlmmmm
6 .............mhhllmmmmmm
7 ............mhlmmmmmmmmm
8 ............mllmmmmmmmmd
9 ...........mlmmmmmmmmmmd
10 ...........dmmlmmmmmmmdd
11 ...........dmmmlmmmmmdd
12 ............dmmmlmmmd
13 .............dmmmmmdd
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
4 ...........mhhhhlldmmm
5 ..........mhhhllmlsmmmm
6 .........mhhlmmmmmlsmmm
7 .........mhlmmmmmmlsmmmm
8 .........dmlmmmmmmlssmmm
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
10 ..........dmmmmmmmmmmmddd
11 ..........dmmmmmmmmmmmd
12 ..........dmmmmmmmmmd
13 ...........dmmmmmmmmd
14 ............dmmmmmmmd
15 .............dmmmmmd
16 .............dmmmmmd
17 ..............dmdmd
18 ..............d...d`) },
]
