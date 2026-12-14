// 회의실 배치표 (office-iso-spaces.md 1-5·3-4절): 정원 = 의자 수, 모든 레벨에서 평면 안, 의자·문이 출입구에서 닿는다
import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_LEVEL, meetingRoomOf } from '../src/shared/officeLevel.ts'
import { meetingLayoutOf, meetingLayoutOfTier, type MeetingTier } from '../src/shared/iso/meeting.ts'
import { isoLevelOf } from '../src/shared/iso/levels.ts'
import { roomOf } from '../src/shared/iso/levels.ts'
import { fixedTiles } from '../src/shared/iso/place.ts'
import { buildWalkMap, reachable } from '../src/shared/iso/path.ts'
import { isInside, boxOf, cellKey } from '../src/shared/iso/grid.ts'

const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1)
const floorsOf = (lv: number) => Array.from({ length: isoLevelOf(lv).floors }, (_, i) => i + 1)

test('단계별 크기·정원: 의자 수가 곧 정원이다', () => {
  const want: Record<MeetingTier, [number, number, number]> = { folding: [4, 4, 8], wood: [6, 4, 10], oak: [9, 6, 12], walnut: [10, 6, 14], board: [11, 6, 16], hall: [7, 7, 20] }
  for (const [tier, [w, d, cap]] of Object.entries(want) as [MeetingTier, number[]][]) {
    const l = meetingLayoutOfTier(tier)
    assert.deepEqual([l.w, l.d, l.capacity, l.seats.length], [w, d, cap, cap], tier)
  }
  assert.equal(meetingLayoutOfTier('hall').podium?.w, 5)
  assert.equal(meetingLayoutOfTier('folding').door, null)
  assert.deepEqual(meetingLayoutOfTier('oak').door, { gx: 4, gy: 5 })
  // 벽 있는 회의실은 둘레 한 칸이 통로(69절) — 의자·테이블이 가장자리 줄·열에 없다
  for (const tier of ['oak', 'walnut', 'board'] as MeetingTier[]) {
    const l = meetingLayoutOfTier(tier)
    assert.ok([...l.seats, ...l.solid].every((c) => c.gx > 0 && c.gx < l.w - 1 && c.gy > 0 && c.gy < l.d - 2), tier)
  }
})

test('의자는 r0·r3만 — 테이블 뒤·왼쪽은 테이블을 보고, 앞·오른쪽은 등지고 화면 쪽을 본다. 강당은 단상을 본다', () => {
  const oak = meetingLayoutOfTier('oak')
  for (const s of oak.seats) assert.equal(s.face, s.gy === 1 || s.gy === 3 ? 0 : 3, `(${s.gx},${s.gy})`)
  for (const tier of ['folding', 'wood', 'oak', 'walnut', 'board'] as MeetingTier[]) assert.ok(meetingLayoutOfTier(tier).seats.every((s) => s.face === 0 || s.face === 3), tier)
  assert.ok(meetingLayoutOfTier('hall').seats.every((s) => s.face === 2))
  assert.equal(meetingLayoutOfTier('hall').focus.y, 3)
})

test('모든 레벨·층에서 회의실이 평면 안에 들어가고, 의자·문이 출입구에서 걸어서 닿는다', () => {
  for (const lv of LEVELS) {
    const l = meetingLayoutOf(lv)
    assert.equal(l.capacity, meetingRoomOf(lv).capacity, `Lv.${lv} 정원`)
    for (const f of floorsOf(lv)) {
      const room = roomOf(lv, f)
      const fixed = fixedTiles(lv, f)
      const entrance = fixed.find((t) => t.kind === 'entrance')!
      const x0 = boxOf(room).cols - l.w
      for (let y = 0; y < l.d; y++) for (let x = 0; x < l.w; x++) assert.ok(isInside(room, x0 + x, y), `Lv.${lv} ${f}층 (${x0 + x},${y}) 바닥`)
      // 계단과 겹치지 않는다
      assert.ok(!fixed.some((t) => t.kind === 'stairs' && t.gx >= x0 && t.gy < l.d), `Lv.${lv} 계단`)
      const m = buildWalkMap(room, [], fixed)
      const seen = reachable(m, entrance)
      for (const s of l.seats) assert.equal(seen[cellKey(room, x0 + s.gx, s.gy)], 1, `Lv.${lv} ${f}층 의자 (${s.gx},${s.gy})`)
      if (l.door) assert.equal(seen[cellKey(room, x0 + l.door.gx, l.door.gy)], 1, `Lv.${lv} ${f}층 문`)
      for (const c of l.solid) assert.equal(m.blocked[cellKey(room, x0 + c.gx, c.gy)], 1, `Lv.${lv} 테이블 칸`)
    }
  }
})
