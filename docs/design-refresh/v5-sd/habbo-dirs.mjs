// 하보 호텔식 시안 A — NE(뒤보기) 서기, 4방향, SE 걷기 4프레임. SE 서기는 habbo-se.mjs.
// 참고: ref/bob-std-d0-s.png(하보 방향 0 = NE 뒤보기), ref/bob-wlk-d2-fr0~3-s.png(SE 걷기). 모두 하보 축소 화면용 작은 아바타.
// 반전: 하보는 방향 4(SW)=방향 2(SE)의 픽셀 그대로 좌우 반전, 방향 6(NW)=방향 0(NE) 반전이다(공식 이미지 비교 결과 다른 픽셀 0개).
//       가르마·리본·재킷 깃·빛 방향까지 그대로 뒤집으므로 우리도 따로 고치지 않고 통째로 반전한다.
import { W, H, PAL, ROWS as SE_ROWS } from './habbo-se.mjs'

export { W, H, PAL }
const OY = 2

// NE 머리: 하보 뒤보기 머리를 밝기 4단(G·D·F·J)으로 옮긴 것. 정수리 빛(왼쪽 위)만 G로 남긴다.
const NE_ROWS = [
  '........................', // 0 (SE보다 정수리 1줄 낮다 — 하보도 같음)
  '..........ooooo.........',
  '......ooooGGGGGoo.......',
  '.....oDFoFFFFFFGGo......',
  '....oFFoFDGGGGDFGDo.....',
  '....oFFoFFFFFDDFFDo.....',
  '....oDDoFFFDDDDDFFDo....',
  '....oDFFFFDDDDDDDFDo....',
  '....oJFDFDDFDDFDDFDo....',
  '....oJFDDDDDDDFJJFFo....',
  '....oJFJFDDDDFJJJJDo....',
  '....oJFJFDFDDFJDJJDo....',
  '....oJJJFDFFDFJFJJDo....',
  '....oJJJJFJFDFJFJFDo....',
  '..ooDJJJJFJFDFJFJFJo....',
  '..oFFFJJJFJFDFJFJJJJoo..',
  '..oDFFFJJFoFFJJJJJJFDo..',
  '...oDFJFFFoFJJJJFFFoo...',
  '....ooDDDFoDoDFFFoo.....', // 18 머리 끝(머리카락 사이 검은 틈 = 하보 그대로)
  // 몸: 가까운 팔이 오른쪽(x16~18), 등판 x7~14. 빛은 왼쪽 위 → 오른쪽이 그늘(m)
  '......ooooooooooonno....', // 19 어깨선
  '......onnnnnnmmnnnmo....',
  '......onnnnnnmmnnnmo....',
  '......onnnnnnmmnnnmoo...',
  '......onnnnnnmonnnmoo...', // 23 어깨에서 팔 경계가 시작
  '......onnnnnnmmonnmoo...',
  '......onnnnnnmmonnmoo...',
  '......onnnnnnmmonnmo....',
  '......ooMMnnmmmonnmo....', // 27 재킷 밑단(왼쪽이 먼저 끝남 — 하보처럼 비스듬히)
  '......ooooMMMMMonnmo....',
  '.......onnooMMMoMooo....', // 29 치마 시작 · 팔 끝
  '.......onnnnooMoosso....', // 30 손(재킷 아래까지, 3줄)
  '.......onnnnmmooossko...',
  '........oonnnnmmmooo....',
  '........otooMMMMMMo.....', // 33 치마 밑단
  '........otToooMMoo......',
  '.......ootTotTooo.......', // 35 다리: 왼쪽 = 먼 다리(짧게), 오른쪽 = 가까운 다리(4칸, 비스듬히)
  '.......oLoootttTooo.....', // 36 먼 구두 뒤꿈치 윗면 빛
  '.......oKKKotttToLLo....', // 37 가까운 구두 앞코가 오른쪽 위로(먼 쪽을 향함)
  '.......oKKKoootToKKKo...',
  '........ooKoLLooKKKKo...', // 39 가까운 구두 뒤꿈치
  '..........ooKKKKKKoo....',
  '............ooKKoo......',
  '..............oo........', // 42 바닥(앵커 줄, SE와 같은 높이)
]

// SE 걷기: 머리·몸통은 서기와 같고(하보 축소 아바타도 걸을 때 머리가 흔들리지 않음) 팔·다리만 바뀐다.
// 4프레임 = 하보 wlk frame 0~3처럼 '내딛기 → 지나가기 → 반대 발 내딛기 → 지나가기'. 팔은 다리와 반대로 흔든다.
// 구두는 서기 SE의 가까운 구두 모양을 그대로 도장처럼 찍는다(먼 발 먼저, 가까운 발이 위에).
const SHOE = [
  '.ooooo..',
  'oLLLLLo.',
  'oKKKKKKo',
  'oKKKKKKo',
  '.oooooo.',
]
// [다리 x(외곽선 포함 4칸 'otTo'의 왼쪽), 구두 윗줄 y]. 서기: 가까운 (9,38) · 먼 (13,37)
const STEP = [
  { far: [6, 36], near: [13, 38] }, // 0 가까운 발 앞(오른쪽 아래) · 먼 발 뒤(왼쪽 위)
  { far: [12, 36], near: [9, 38] }, // 1 가까운 발로 서고 먼 발은 들어 올려 지나감
  { far: [15, 38], near: [5, 36] }, // 2 먼 발 앞 · 가까운 발 뒤
  { far: [12, 38], near: [10, 36] }, // 3 먼 발로 서고 가까운 발을 들어 올림
]

const put = (rows, y, x, s) => {
  const r = rows[y]
  rows[y] = r.slice(0, x) + s + r.slice(x + s.length)
}

function seWalkRows(f) {
  const R = SE_ROWS.slice()
  // 가까운 팔(x5~9 'onnmo', 손 'ssk', 밑 외곽선)을 통째로 옮긴다. 몸통 쪽 외곽선 x9는 남긴다
  // 어깨는 그대로 두고 손 쪽으로 갈수록 많이 옮겨 팔을 비스듬히 흔든다(어깨 0 → 손 dx)
  const near = (dx) => {
    const block = []
    for (let y = 19; y <= 32; y++) block.push(SE_ROWS[y].slice(5, 10))
    for (let y = 19; y <= 32; y++) put(R, y, 3, '......')
    block.forEach((s, i) => {
      const off = Math.round((dx * Math.max(0, i - 3)) / 10)
      const cur = R[19 + i].split('')
      ;[...s].forEach((ch, j) => { if (ch !== '.') cur[5 + off + j] = ch })
      if (off < 0) for (let x = 5 + off + 5; x < 9; x++) if (cur[x] === '.') cur[x] = '.' // 팔과 몸 사이 틈(배경)은 비워 둔다
      R[19 + i] = cur.join('')
    })
  }
  // 먼 팔을 앞으로 흔들면 손이 몸 오른쪽 밖으로 1칸 나온다
  const farSwing = () => {
    put(R, 18, 20, 'o')
    for (let y = 22; y <= 31; y++) put(R, y, 19, y < 29 ? 'Mo' : 'ko')
    put(R, 32, 19, 'oo')
  }
  if (f === 0) { near(-2); farSwing() } // 가까운 발 앞 → 가까운 팔 뒤, 먼 팔 앞
  if (f === 2) near(2) // 먼 발 앞 → 가까운 팔 앞(몸 쪽으로)
  // 다리·구두 (줄 35~42 새로)
  for (let y = 35; y <= 42; y++) R[y] = '.'.repeat(W)
  R[35] = '.........ooooooooo......' // 치마 밑 외곽선
  const stamp = (lx, top) => {
    for (let y = 36; y < top + 1; y++) put(R, y, lx, 'otTo')
    SHOE.forEach((s, i) => {
      const cur = R[top + i].split('')
      ;[...s].forEach((ch, j) => { if (ch !== '.') cur[lx - 1 + j] = ch })
      R[top + i] = cur.join('')
    })
  }
  const st = STEP[f]
  stamp(...st.far)
  stamp(...st.near)
  return R
}

const toGrid = (rows) => {
  const c = new Array(W * H).fill(null)
  rows.forEach((r, y) => {
    if (r.length !== W) throw new Error(`row ${y} len ${r.length}: ${r}`)
    ;[...r].forEach((ch, x) => {
      if (ch === '.') return
      if (!PAL[ch]) throw new Error(`색 없음 ${ch} (row ${y})`)
      c[(y + OY) * W + x] = PAL[ch]
    })
  })
  return { w: W, h: H, c }
}
const mirror = (g) => {
  const c = new Array(W * H).fill(null)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c[y * W + (W - 1 - x)] = g.c[y * W + x]
  return { w: W, h: H, c }
}

export const drawStand = (dir) => {
  if (dir === 'SE') return toGrid(SE_ROWS)
  if (dir === 'NE') return toGrid(NE_ROWS)
  if (dir === 'SW') return mirror(toGrid(SE_ROWS))
  if (dir === 'NW') return mirror(toGrid(NE_ROWS))
  throw new Error(dir)
}
export const drawWalkSE = (f) => toGrid(seWalkRows(f))
