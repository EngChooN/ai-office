// 밖에 붙은 방 쪽 바깥 벽 가림 (12-14 대표 지적: 휴게실 잔디가 사무실 벽 위로 그려짐) — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { artPlanRoom, finishOf, LOW_WALL_STEP } from '../src/renderer/map/iso/isoArt.ts'
import { annexById, lowWallOf } from '../src/shared/iso/annex.ts'
import { HH, HW, WALL_H } from '../src/shared/iso/grid.ts'
import { isoLevelOf, roomOf } from '../src/shared/iso/levels.ts'

const wallsOf = (lv: number, f: number) => {
  const art = artPlanRoom(roomOf(lv, f), finishOf(lv))
  return { art, walls: 'walls' in art ? art.walls : [] }
}

test('밖 방이 없는 층은 따로 세우는 바깥 벽 조각이 없다', () => {
  for (let lv = 1; lv <= 20; lv++)
    for (let f = 1; f <= isoLevelOf(lv).floors; f++) if (!roomOf(lv, f).annexes?.length) assert.equal(wallsOf(lv, f).walls.length, 0, `Lv.${lv} ${f}층`)
})

test('Lv.18 1층: 휴게실·주방 앞 사무실 왼쪽 벽과 카페테리아 앞 뒤 벽이 조각으로 선다', () => {
  const keys = new Set(wallsOf(18, 1).walls.map((p) => `${p.side}:${p.gx},${p.gy}`))
  // 휴게실 복도(gy 2~4) 옆 벽, 주방 복도(gy 9~13) 앞 벽
  for (const gy of [5, 6, 7, 8, 14, 15]) assert.ok(keys.has(`x-:0,${gy}`), `x=0 벽 gy=${gy}`)
  // 카페테리아 복도(gx 8~10) 오른쪽 뒤 벽
  for (const gx of [11, 12, 13]) assert.ok(keys.has(`y-:${gx},0`), `y=0 벽 gx=${gx}`)
  // 뚫린 복도 자리에는 벽이 없다
  for (const gy of [2, 3, 4, 9, 10, 11, 12, 13]) assert.ok(!keys.has(`x-:0,${gy}`), `복도 gy=${gy}`)
})

test('조각 픽셀은 구운 방 그림의 같은 자리 픽셀과 같다 (모습은 그대로, 앞뒤만 바뀐다)', () => {
  for (const [lv, f] of [
    [18, 1],
    [18, 2],
    [20, 5],
  ]) {
    const { art, walls } = wallsOf(lv, f)
    assert.ok(walls.length > 0)
    for (const p of walls) {
      // 조각 o = 칸 (gx, gy) 꼭짓점 → 방 그림 안 위치로 옮긴다
      const dx = art.o[0] + (p.gx - p.gy) * HW - p.o[0]
      const dy = art.o[1] + (p.gx + p.gy) * HH - p.o[1]
      let n = 0
      for (let y = 0; y < p.cv.h; y++)
        for (let x = 0; x < p.cv.w; x++) {
          const i = y * p.cv.w + x
          if (!p.cv.has(i)) continue
          assert.deepEqual(p.cv.read(i), art.cv.read((y + dy) * art.cv.w + x + dx), `Lv.${lv} ${f}층 ${p.key} (${x},${y})`)
          n++
        }
      assert.ok(n > 0, p.key)
      assert.deepEqual([p.kind, p.canFade], ['outerWall', false])
    }
  }
})

// 조각 그림의 세로줄마다 칠해진 픽셀 수 — 벽 높이를 잰다
const columnsOf = (p: { cv: { w: number; h: number; has: (i: number) => boolean } }) =>
  Array.from({ length: p.cv.w }, (_, x) => {
    let n = 0
    for (let y = 0; y < p.cv.h; y++) if (p.cv.has(y * p.cv.w + x)) n++
    return n
  })
const heightOf = (p: Parameters<typeof columnsOf>[0]) => Math.max(...columnsOf(p))

test('밖 방 입구 앞쪽 사무실 벽은 허리 높이 한 칸으로 반듯하고, 양 끝에 원래 높이 문기둥이 선다 (이디자 재검수 12-14)', () => {
  // 2층 게임방(왼쪽 벽 복도 gy 11~13 → gy 14만 낮음) · 서재(뒤 벽 복도 gx 7~9 → gx 10만 낮음)
  const { walls } = wallsOf(18, 2)
  const piece = (side: string, gx: number, gy: number) => {
    const ps = walls.filter((p) => p.side === side && p.gx === gx && p.gy === gy)
    assert.equal(ps.length, 1, `${side} ${gx},${gy} 조각 하나`)
    return ps[0]
  }
  for (const [side, low, next, step] of [
    ['x-', [0, 14], [0, 15], -1],
    ['y-', [10, 0], [11, 0], 1],
  ] as const) {
    const p = piece(side, low[0], low[1])
    const full = heightOf(piece(side, next[0], next[1]))
    const cols = columnsOf(p)
    // 칸 가운데는 허리 높이, 양 끝(복도 틈 옆 · 원래 벽과 만나는 곳)은 원래 높이 문기둥
    const mid = cols[Math.floor(cols.length / 2)]
    assert.equal(full - mid, WALL_H - LOW_WALL_STEP, `${side} 낮은 벽 ${mid} · 원래 벽 ${full}`)
    const ends = step < 0 ? [cols.slice(-4), cols.slice(0, 4)] : [cols.slice(0, 4), cols.slice(-4)]
    for (const e of ends) assert.ok(Math.max(...e) >= full - 1, `${side} 문기둥 ${e}`)
  }
})

test('벽 조각 key는 겹치지 않는다 (같은 칸의 낮은 벽·문기둥은 한 조각)', () => {
  for (const [lv, f] of [
    [18, 1],
    [18, 2],
    [18, 3],
    [20, 4],
    [20, 5],
  ]) {
    const keys = wallsOf(lv, f).walls.map((p) => p.key)
    assert.equal(new Set(keys).size, keys.length, `Lv.${lv} ${f}층`)
  }
})

test('낮출 벽 칸: 복도 바로 앞쪽 한 칸, 없앤 벽 자리는 뺀다', () => {
  assert.deepEqual(lowWallOf(annexById('game')!), [14])
  assert.deepEqual(lowWallOf(annexById('library')!), [10])
  // 1층 주방은 13번 벽을 없앴다 → 낮출 칸 없음
  assert.deepEqual(lowWallOf(annexById('kitchen')!), [])
})
