import test from 'node:test'
import assert from 'node:assert/strict'
import { bowLine, ERAS, eraOfStage, pathLength, pathToSeat, pathToStage, seatingOf, stageSeats, stageTop, VENUES, walkSpeed, type Spot } from '../src/renderer/map/office3d/stageVenues3d.ts'
import { DEMO_ENTER_MS } from '../src/shared/gallery.ts'
import { levelRowOf } from '../src/shared/officeLevel.ts'

test('회사 레벨을 따라 발표장이 일곱 번 바뀌고, 갈수록 화면과 꽃가루가 커진다', () => {
  const seen = new Set(Array.from({ length: 20 }, (_, i) => eraOfStage(levelRowOf(i + 1).exterior)))
  assert.deepEqual([...seen], [...ERAS])
  for (const e of ERAS.slice(1)) {
    const [a, b] = [VENUES[ERAS[e - 2]], VENUES[e]]
    assert.ok(b.screen > a.screen && b.party > a.party && b.width > a.width && b.perRow * b.rows >= a.perRow * a.rows)
  }
})

test('몇 명이든 모두 앉을 자리가 있고 서로 겹치지 않는다', () => {
  for (const e of ERAS)
    for (const n of [0, 1, 7, 20, 60]) {
      const seats = stageSeats(VENUES[e], n)
      assert.ok(seats.length >= n)
      assert.equal(seats.length, seatingOf(VENUES[e], n).perRow * seatingOf(VENUES[e], n).rows)
      seats.forEach((a, i) => seats.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.9)))
    }
})

test('발표자는 제 높이로 무대에 서고, 돌아갈 때는 제자리로 온다', () => {
  for (const e of ERAS)
    for (const seat of stageSeats(VENUES[e], 12)) {
      const path = pathToStage(e, seat)
      assert.deepEqual(path.at(-1), { ...VENUES[e].speaker, y: stageTop(VENUES[e]) })
      assert.deepEqual(pathToSeat(e, seat).at(-1), seat)
      assert.ok([...path, ...pathToSeat(e, seat)].every((p: Spot) => [p.x, p.y, p.z].every(Number.isFinite)))
    }
})

test('앞줄에서는 나오는 시간 안에 무대에 닿는다', () => {
  for (const e of ERAS) {
    const seat = stageSeats(VENUES[e], 4)[0]
    const path = pathToStage(e, seat)
    const seconds = pathLength(seat, path) / walkSpeed(seat, path)
    assert.ok(seconds <= DEMO_ENTER_MS / 1000, `${e}: ${seconds.toFixed(1)}초`)
  }
})

test('단체 인사는 무대 안에 다 선다', () => {
  for (const e of ERAS) for (const n of [1, 5, 20]) for (const p of bowLine(e, n)) assert.ok(Math.abs(p.x) < VENUES[e].width / 2)
})
