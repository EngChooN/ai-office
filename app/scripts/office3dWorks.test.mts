// 3D 사무실 공사: 시간이 걸리고, 그동안 예전 모습이고, 되돌리면 없어진다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkDoc, EMPTY_OFFICE_3D, type Office3dDoc } from '../src/shared/office3d.ts'
import { leftMs, nextChange, percentOf, shownDoc, shownLevel, stepOf, withDocWorks, withLevelWork, WORK_MS, workOf } from '../src/shared/office3dWorks.ts'

const T0 = 1_800_000_000_000
const doc = (o: Partial<Office3dDoc> = {}): Office3dDoc => ({ ...EMPTY_OFFICE_3D, ...o })
const room = { id: 'built:a', floor: 1, kind: 'lounge' as const, r: [0, 0, 4, 5] as [number, number, number, number] }

test('레벨이 오르면 공사가 끝날 때까지 예전 레벨로 보인다', () => {
  const d = withLevelWork(doc(), 5, 6, T0)
  const w = d.works!.level
  assert.equal(shownLevel(6, d, T0), 5)
  assert.equal(shownLevel(6, d, T0 + w.ms - 1), 5)
  assert.equal(shownLevel(6, d, T0 + w.ms), 6)
  assert.equal(shownLevel(6, doc(), T0), 6)
  assert.equal(shownLevel(6, null, T0), 6)
})
test('층이 늘거나 겉모습이 바뀌는 레벨은 더 오래 걸린다', () => {
  const all = Array.from({ length: 19 }, (_, i) => withLevelWork(doc(), i + 1, i + 2, T0).works!.level.ms)
  assert.ok(all.includes(WORK_MS.level) && all.includes(WORK_MS.building))
})
test('공사 중에 또 오르면 처음 모습에서 이어 짓는다', () => {
  const once = withLevelWork(doc(), 5, 6, T0)
  const twice = withLevelWork(once, 6, 7, T0 + 1000)
  assert.equal(shownLevel(7, twice, T0 + 2000), 5)
  // 앞선 공사가 끝난 뒤라면 그 모습에서
  assert.equal(withLevelWork(once, 6, 7, T0 + WORK_MS.building).works!.level.from, 6)
})
test('네 단계로 나뉘고 다음에 바뀔 때를 안다', () => {
  const w = { at: T0, ms: 4000 }
  assert.deepEqual([0, 999, 1000, 2500, 3999, 9999].map((n) => stepOf(w, T0 + n)), [0, 0, 1, 2, 3, 3])
  assert.equal(nextChange({ a: w }, T0 + 1500), T0 + 2000)
  assert.equal(nextChange({ a: w }, T0 + 4000), null)
  assert.equal(nextChange(undefined, T0), null)
  // 시계가 늦은 기기
  assert.deepEqual([stepOf(w, T0 - 500), percentOf(w, T0 - 500), leftMs(w, T0 - 500)], [0, 0, 4000])
})
test('방·땅·방 단계는 늘어난 것만 공사한다', () => {
  const next = withDocWorks(doc(), doc({ rooms: [room], land: 2, grades: { lobby: 2 } }), T0)
  assert.deepEqual(Object.keys(next.works!).sort(), ['grade:lobby', 'land:1', 'land:2', 'room:built:a'])
  const same = withDocWorks(next, next, T0 + 1000)
  assert.deepEqual(same.works, next.works)
  assert.equal(withDocWorks(next, next, T0 + WORK_MS.land).works, undefined)
})
test('공사 중인 땅과 방 단계는 예전 모습으로 보인다', () => {
  const next = withDocWorks(doc({ land: 1, grades: { lobby: 2 } }), doc({ land: 2, grades: { lobby: 3, boss: 2 } }), T0)
  const now = shownDoc(next, T0 + 1)
  assert.deepEqual([now.land, now.grades], [1, { lobby: 2 }])
  assert.equal(shownDoc(next, T0 + WORK_MS.land), next)
})
test('허물거나 되돌리면 공사도 사라지고 하던 다른 공사는 남는다', () => {
  const busy = withLevelWork(withDocWorks(doc(), doc({ rooms: [room], land: 1, grades: { lobby: 2 } }), T0), 5, 6, T0)
  const back = withDocWorks(busy, doc({ works: busy.works }), T0 + 1000)
  assert.deepEqual(Object.keys(back.works!), ['level'])
  // 끝난 이사는 아직 못 본 장면을 위해 남지만, 모습은 새 레벨이다
  const later = T0 + busy.works!.level.ms + 1
  const kept = withDocWorks(back, back, later)
  assert.equal(kept.works!.level.from, busy.works!.level.from)
  assert.equal(shownLevel(9, kept, later), 9)
  assert.equal(workOf(back, 'room:built:a', T0 + 1000), null)
})
test('화면이 보낸 공사 기록은 쓰지 않는다', () => {
  const works = { level: { at: T0, ms: 1000, from: 3 } }
  assert.deepEqual(checkDoc({ ...doc(), works: {} }, doc({ works }), { owned: {} })?.works, works)
  assert.equal(checkDoc({ ...doc(), works }, doc(), { owned: {} })?.works, undefined)
})
