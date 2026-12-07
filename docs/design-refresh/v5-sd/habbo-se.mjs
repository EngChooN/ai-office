// 하보 호텔식 SE 서기 1프레임 시안 (1단계 다시 그리기) — 참고: ref/bob-std-d2-s.png(하보 축소 화면용 작은 아바타)
// 하보 방식: 순수 검정 1px 외곽선을 바깥과 부위 사이(팔/몸, 머리/얼굴, 재킷/치마, 다리/신발)에 모두 두른다.
// 얼굴은 3/4로 돌아 오른쪽을 보고, 눈 1개(검정 1×2)·입(검정 2px)·코는 얼굴 윤곽이 1칸 튀어나와 표현. 명암은 재질마다 2~3단, 빛은 왼쪽 위.
// 크기: 우리 바닥 한 칸(그림 기준 32×16칸)이 하보 축소 화면 칸과 같아서, 하보 작은 아바타 비율(키 42~45, 머리 약 16~18)을 그대로 쓴다.
export const W = 24
export const H = 48
export const ANCHOR = [12, 44] // 발바닥 중심(구두 밑 외곽선 줄)
const OY = 2 // 위 여유

export const PAL = {
  o: '#000000', // 외곽선(하보는 순수 검정)
  G: '#86603F', D: '#6A4A33', F: '#563B28', J: '#3A2618', // 갈색 머리: 기본·중간·결 줄(하보식 세로 결)
  s: '#FFCB98', k: '#CCA27A', // 피부: 하보 기본 피부와 그 그늘(×0.8)
  E: '#000000', // 눈·입
  n: '#3A4C86', m: '#2C3A6A', M: '#1F2A4E', // 남색 재킷·치마: 기본·그늘·밑단
  w: '#EEEEEE', W: '#C4C4C4', // 흰 셔츠
  r: '#D8353F', R: '#A02631', // 빨간 리본
  t: '#34343C', T: '#24242A', // 검은 스타킹
  K: '#26262C', L: '#4A4A54', // 구두·구두 윗면 빛
}

// 글자 그림 (폭 24). '.' = 빈칸
export const ROWS = [
  '.........oooooo.........', // 0 정수리
  '.......ooGGDDDDoo.......',
  '......oDGGFDDDDDDo......',
  '.....oDGFDGGDFDDDDo.....',
  '....oDGFDDGFDDDDDFDo....',
  '....oDFDDDFDDDDDDDDo....',
  '...oDFDDJFDDDFDDDDDDo...',
  '...oDFDJFDDDFDDDDDDDo...',
  '...oFDJFDDFDDDDDDDDDo...',
  '...oFJFDJFooooooooFFo...', // 9 앞머리 끝선(검정)
  '...oFJFDJFossssssoFFo...', // 10 이마
  '...oFJFJJFosssssskoFo...',
  '...oFJFJJFosssEskoFo....', // 12 눈(1×2)
  '...oJFJJFJosssEskoFo....',
  '...oJFJJFJossssssso.....', // 14 코: 얼굴이 오른쪽으로 1칸
  '...oJFJJFJosssEEsko.....', // 15 입
  '...oFJJFJFoossssko......',
  '....oFJFJFFooooooo......', // 17 턱·머리 끝
  '.....ooooooooskooooo....', // 18 어깨선·목
  '.....onnmonnwrrwmoMo....', // 19 가까운 팔(3칸) · 깃 + 리본 · 먼 팔(1칸)
  '.....onnmonnwRRwmoMo....',
  '.....onnmonnwwwwmoMo....',
  '.....onnmonnnwwWmoMo....',
  '.....onnmonnnnWmmoMo....',
  '.....onnmonnnnmmmoMo....',
  '.....onnmonnnnmmmoMo....',
  '.....onnmonnnnmmmoMo....',
  '.....onnmonnnnmmmoMo....',
  '.....onnmoMMMMMMMoMo....', // 28 재킷 밑단 그늘
  '.....osskonnnnnmmoko....', // 29 손(3줄) + 치마
  '.....osskonnnnnmmoko....',
  '.....osskonnnnnmmoko....',
  '.....ooooonnnnnmmooo....',
  '.........onnnnnmmo......',
  '.........oMMMMMMMo......', // 34 치마 밑단
  '.........ooooooooo......',
  '.........otTootTo.......', // 36 짧은 다리
  '.........otToooooo......', // 37 먼 발 구두 윗선(오른쪽 위) — 발은 몸 아래에 모은다
  '.........oooooLLLLo.....', // 38 가까운 발 구두 윗선(왼쪽 아래, 앞)
  '........oLLLLLoKKKKo....', // 39 구두 윗면 빛 · 끝이 오른쪽 아래로 둥글게
  '........oKKKKKKoKKKo....',
  '........oKKKKKKoooo.....',
  '.........oooooo.........',
]

export function drawSE_stand() {
  const c = new Array(W * H).fill(null)
  ROWS.forEach((r, y) => {
    if (r.length !== W) throw new Error(`row ${y} len ${r.length}`)
    ;[...r].forEach((ch, x) => { if (ch !== '.') c[(y + OY) * W + x] = PAL[ch] })
  })
  return { w: W, h: H, c }
}
