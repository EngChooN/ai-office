// 새 사무실 0단계: 파티션 ㄴ자 이음(비트마스크) 규칙과 시험 그림 이음매 검사 (tech-design 6절, design-spec 4-4)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  affectedCells,
  BIT,
  DIRS,
  joinMask,
  neutralEdgesOf,
  piecesOf,
  shapeOf,
  solve,
  STEP,
  worldOf,
  type Partition,
  type PartHeight,
} from '../src/shared/iso/partitionJoin.ts'
import { AX, AY, Buf, drawPieces, MATERIALS, PANEL_H, PART_H, PART_W } from '../src/renderer/map/iso/partitionArt.ts'

const low = (gx: number, gy: number, material = 'fabric'): Partition => ({ gx, gy, height: 'low', material })
const tall = (gx: number, gy: number, material = 'wood'): Partition => ({ gx, gy, height: 'tall', material })

test('16가지 숫자가 모두 나오고 모양 수가 맞다 (혼자1·끝4·일자2·ㄴ자4·T4·십자1)', () => {
  const count: Record<string, number> = {}
  for (let mask = 0; mask < 16; mask++) {
    const list = [low(0, 0), ...DIRS.filter((d) => mask & BIT[d]).map((d) => low(STEP[d][0], STEP[d][1]))]
    assert.equal(joinMask(worldOf(list), list[0]), mask)
    count[shapeOf(mask)] = (count[shapeOf(mask)] ?? 0) + 1
  }
  assert.deepEqual(count, { single: 1, end: 4, straight: 2, corner: 4, tee: 4, cross: 1 })
})

test('대각선은 이웃이 아니다', () => {
  const list = [low(0, 0), low(1, 1)]
  assert.equal(joinMask(worldOf(list), list[0]), 0)
})

test('높이가 다르면 이어지지 않고 각자 끝/혼자가 된다', () => {
  const list = [low(0, 0), tall(1, 0)]
  const w = worldOf(list)
  assert.equal(joinMask(w, list[0]), 0)
  assert.equal(joinMask(w, list[1]), 0)
})

test('재질이 달라도 높이가 같으면 이어지고, 만나는 변에 중립 기둥이 정확히 한 번 그려진다', () => {
  const list = [low(0, 0, 'fabric'), low(1, 0, 'glass')]
  const w = worldOf(list)
  assert.equal(joinMask(w, list[0]), BIT.e)
  assert.equal(joinMask(w, list[1]), BIT.w)
  const solved = solve(w, list, 'layered')
  const neutral = solved.flatMap((s) => s.pieces.filter((p) => p.kind === 'post' && p.neutral))
  assert.equal(neutral.length, 1, '두 칸 중 한 곳에서만')
  // 앞쪽 칸(1,0)이 자기 서쪽 변에 그린다 → 뒤쪽 칸보다 나중에 그려져 가려지지 않는다
  assert.deepEqual(solved[1].pieces.at(-1), { kind: 'post', at: 'w', neutral: true })
  assert.deepEqual(neutralEdgesOf(w, list[0]), ['e'])
})

test('방 벽도 이웃으로 친다 (그 쪽에 파티션이 없을 때)', () => {
  const wallAt = (gx: number, gy: number, d: string) => d === 'w' && gx === 0
  const list = [tall(0, 3), tall(1, 3)]
  const w = worldOf(list, wallAt)
  assert.equal(joinMask(w, list[0]), BIT.w | BIT.e)
  assert.equal(shapeOf(joinMask(w, list[0])), 'straight')
})

test('빼면 이웃이 다시 계산된다: ㄴ자에서 한쪽을 빼면 남은 쪽은 끝 조각', () => {
  const full = [low(0, 0), low(1, 0), low(0, 1)]
  assert.equal(shapeOf(joinMask(worldOf(full), full[0])), 'corner')
  const after = full.filter((p) => !(p.gx === 1 && p.gy === 0))
  assert.equal(shapeOf(joinMask(worldOf(after), after[0])), 'end')
  // 다시 계산할 칸 = 그 칸 + 네 이웃
  const cells = affectedCells(1, 0).map((c) => c.join(','))
  assert.deepEqual(cells.sort(), ['0,0', '1,-1', '1,0', '1,1', '2,0'].sort())
})

test('그리는 순서: 위쪽 팔(북·서) → 아래쪽 팔(동·남) → 기둥 (기둥이 팔에 덮여 사라지지 않게)', () => {
  const p = piecesOf(15, 'layered')
  assert.deepEqual(p, [
    { kind: 'arm', dir: 'n' },
    { kind: 'arm', dir: 'w' },
    { kind: 'arm', dir: 'e' },
    { kind: 'arm', dir: 's' },
    { kind: 'post', at: 'c' },
  ])
  // 일자 가운데 칸은 기둥 없음, 끝 조각은 빈 쪽 끝에 기둥 + 한 칸을 꽉 채운 판
  assert.ok(!piecesOf(BIT.n | BIT.s, 'layered').some((x) => x.kind === 'post'))
  assert.deepEqual(piecesOf(BIT.n, 'layered'), [{ kind: 'arm', dir: 'n' }, { kind: 'arm', dir: 's' }, { kind: 'post', at: 's' }])
  // 혼자면 돌린 방향으로 판 + 양 끝 기둥
  assert.deepEqual(
    piecesOf(0, 'layered', 1).map((x) => (x.kind === 'arm' ? x.dir : x.kind === 'post' ? `post-${x.at}` : 'full')),
    ['w', 'e', 'post-e', 'post-w'],
  )
  // 십자 가운데 기둥이 실제로 보인다(덮이지 않음): 기둥 가운데 열의 판 높이 중간 픽셀이 기둥 색
  const cross = drawPieces(piecesOf(15, 'layered'), 'low', MATERIALS.fabric)
  // 기둥 왼쪽 테두리 열(AX-2)은 면 색을 0.85배 어둡게 한 색 — 판에는 없는 색이라 기둥이 덮이면 걸린다
  const j = ((AY - 10) * PART_W + AX - 2) * 4
  const want = MATERIALS.fabric.faceNS.slice(0, 3).map((v) => v * 0.85)
  assert.ok([...cross.px.slice(j, j + 3)].every((v, i) => Math.abs(v - want[i]) <= 1), `기둥 테두리 색이어야 함: ${cross.px.slice(j, j + 3)}`)
})

/** 목록 전체를 큰 버퍼에 그린다(시험 화면과 같은 순서·좌표) */
function render(list: Partition[], mode: 'layered' | 'full16', ox = 200, oy = 120): Buf {
  const big = new Buf(400, 260)
  for (const s of solve(worldOf(list), list, mode)) {
    const sx = ox + (s.p.gx - s.p.gy) * 32
    const sy = oy + (s.p.gx + s.p.gy) * 16
    big.blit(drawPieces(s.pieces, s.p.height, MATERIALS[s.p.material]), sx - AX, sy - AY)
  }
  return big
}

for (const [material, height] of [['glass', 'low'], ['wood', 'tall']] as [string, PartHeight][]) {
  for (const axis of ['ns', 'ew'] as const) {
    test(`일자 이음매에 빈 열·겹친 열이 없다 (${material}·${axis === 'ns' ? '남북' : '동서'} 줄 4칸)`, () => {
      const list = [0, 1, 2, 3].map((i) => ({ ...(axis === 'ns' ? { gx: 0, gy: -i } : { gx: i, gy: 0 }), height, material }) as Partition)
      const b = render(list, 'layered')
      // 가운데 두 칸(일자)과 그 사이 이음매: 모든 열이 판 높이만큼 칠해져 있고(빈 열 없음),
      // 열 색 배열이 16px마다 똑같다 — 칸 경계(가운데±16)와 칸 안쪽이 번갈아 오므로, 경계에서 무늬가 끊기면 여기서 걸린다
      const x0 = 200 + 32 - 16
      const col = (x: number) => Array.from({ length: b.h }, (_, y) => b.px.slice((y * b.w + x) * 4, (y * b.w + x) * 4 + 4).join(',')).filter((s) => !s.endsWith(',0'))
      for (let x = x0; x < x0 + 64; x++) assert.equal(col(x).length, PANEL_H[height], `열 ${x}: 높이`)
      for (let x = x0; x < x0 + 48; x++) assert.deepEqual(col(x + 16), col(x), `열 ${x}와 ${x + 16}의 색이 다름 = 이음매가 보임`)
    })
  }
}

test('유리 일자: 이음매 열(칸 경계)의 투명도가 칸 안쪽 열과 같다', () => {
  const list = [low(0, 0, 'glass'), low(1, 0, 'glass'), low(2, 0, 'glass')]
  const b = render(list, 'layered')
  // 두 번째 칸 가운데(x=232) 주변과 경계(x=216·217, 248·249)의 투명도 비교 — 윗변에서 4번째 줄(덮개 아래, 빛줄기 무늬 위)
  const alphaAt = (x: number) => {
    let top = -1
    for (let y = 0; y < b.h && top < 0; y++) if (b.alpha(x, y)) top = y
    return b.alpha(x, top + 3)
  }
  const inner = alphaAt(236)
  for (const x of [215, 216, 217, 218, 247, 248, 249, 250]) assert.equal(alphaAt(x), inner, `경계 열 ${x}`)
})

test('full16 방식은 16모양 모두 layered와 같은 그림을 낸다 (방식 전환 스위치)', () => {
  for (const material of ['fabric', 'glass', 'wood']) {
    const height: PartHeight = material === 'wood' ? 'tall' : 'low'
    for (let mask = 0; mask < 16; mask++)
      for (const rot of [0, 1] as const) {
        const a = drawPieces(piecesOf(mask, 'layered', rot), height, MATERIALS[material])
        const b = drawPieces(piecesOf(mask, 'full16', rot), height, MATERIALS[material])
        assert.deepEqual(b.px, a.px, `${material} ${mask}/${rot}`)
      }
  }
})

test('조각이 그림 칸 밖으로 잘리지 않는다', () => {
  for (const height of ['low', 'tall'] as PartHeight[]) {
    const b = drawPieces(piecesOf(0, 'layered', 0).concat(piecesOf(15, 'layered')), height, MATERIALS.wood)
    for (let x = 0; x < PART_W; x++) assert.equal(b.alpha(x, 0), 0)
    for (let y = 0; y < PART_H; y++) assert.equal(b.alpha(0, y) + b.alpha(PART_W - 1, y), 0)
  }
})
