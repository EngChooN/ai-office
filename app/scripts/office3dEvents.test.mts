// 3D 사무실의 하루: 손님 선물 수, 깜짝 사건 날짜, 창립 기념일, 축하할 날
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { todayKey } from '../src/shared/economy.ts'
import { GIFTS, GUESTS } from '../src/shared/office3d.ts'
import { eventsOf, giftsLeft, hasGot, isGift3d, isPartyDay, rewardOf, withGot, yearOf } from '../src/shared/office3dEvents.ts'

const DAY = '2026-12-30'
const daysFrom = (start: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10))

test('평판이 오르면 손님과 선물이 늘고, 날이 바뀌면 다시 온다', () => {
  for (let tier = 1; tier < GUESTS.length; tier++) assert.ok(GUESTS[tier] > GUESTS[tier - 1] && GIFTS[tier] > GIFTS[tier - 1])
  const one = withGot({}, 'gift', DAY)
  assert.deepEqual([giftsLeft({}, 2, DAY), giftsLeft(one, 2, DAY), giftsLeft(one, 0, DAY)], [3, 2, 0])
  assert.equal(giftsLeft(one, 2, '2026-12-31'), 3)
  assert.deepEqual(withGot(one, 'parcel', '2026-12-31').today, { day: '2026-12-31', got: ['parcel'] })
  assert.equal(hasGot(withGot(one, 'parcel', DAY), 'parcel', DAY), true)
})

test('택배와 견학단은 며칠에 한 번 오고, 견학단은 알려진 회사부터 온다', () => {
  const days = daysFrom('2026-01-01', 365)
  const count = (kind: string, tier: number) => days.filter((day) => eventsOf({ day, tier, isParty: false }).includes(kind as 'tour')).length
  assert.ok(count('parcel', 0) > 80 && count('parcel', 0) < 165, String(count('parcel', 0)))
  assert.ok(count('tour', 1) > 45 && count('tour', 1) < 105, String(count('tour', 1)))
  assert.equal(count('tour', 0), 0)
  // 같은 날은 늘 같은 답
  assert.deepEqual(eventsOf({ day: DAY, tier: 3, isParty: true }), eventsOf({ day: DAY, tier: 3, isParty: true }))
})

test('창립 기념일은 해마다, 그리고 100일마다', () => {
  assert.equal(yearOf(undefined, DAY), null)
  assert.equal(yearOf(DAY, DAY), null)
  assert.deepEqual(yearOf('2024-12-30', DAY), { years: 2 })
  assert.deepEqual(yearOf('2026-09-21', DAY), { days: 100 })
  assert.equal(yearOf('2026-09-22', DAY), null)
  assert.ok(rewardOf('year', { day: DAY, tier: 0, founded: '2024-12-30' }) > rewardOf('year', { day: DAY, tier: 0, founded: '2026-09-21' }))
})

test('큰 업무를 끝냈거나 열 건을 끝낸 날 축하한다', () => {
  const now = new Date(2026, 11, 30, 15)
  assert.equal(todayKey(now), DAY)
  const at = now.getTime() - 1000
  const kids = [1, 2, 3].map((n) => ({ id: `k${n}`, status: 'done' as const, updatedAt: at, parentId: 'top' }))
  const top = { id: 'top', status: 'done' as const, updatedAt: at, parentId: null }
  assert.equal(isPartyDay([], 9, now), false)
  assert.equal(isPartyDay([], 10, now), true)
  assert.equal(isPartyDay([top, ...kids], 0, now), true)
  assert.equal(isPartyDay([top, ...kids.slice(1)], 0, now), false)
  assert.equal(isPartyDay([{ ...top, updatedAt: at - 86_400_000 }, ...kids], 0, now), false)
})

test('모르는 이름은 선물이 아니다', () => {
  assert.deepEqual(['gift', 'parcel', 'nope', undefined].map(isGift3d), [true, true, false, false])
})
