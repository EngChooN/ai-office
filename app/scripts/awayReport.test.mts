// 자리를 비운 동안의 보고(실제 자료로만) · 간단히 보기가 저절로 열리는 때
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AWAY_MIN_MS, awayReport, awaySpan } from '../src/shared/awayReport.ts'
import { isNewCompany, isSimpleBy } from '../src/shared/simpleView.ts'
import type { PendingItem } from '../src/shared/todayQueue.ts'
import type { Task } from '../src/shared/types.ts'

const task = (id: string, x: object) => ({ id, title: id, updatedAt: 0, ...x }) as Task
const pend = (kind: string, since: number) => ({ kind, key: `${kind}${since}`, since }) as unknown as PendingItem

test('오래 비웠을 때만, 처음 켠 앱은 아니다', () => {
  assert.equal(awaySpan(null, 1e9), null)
  assert.equal(awaySpan(1000, 1000 + AWAY_MIN_MS - 1), null)
  assert.equal(awaySpan(5000, 1000), null)
  assert.deepEqual(awaySpan(1000, 1000 + AWAY_MIN_MS), { from: 1000, to: 1000 + AWAY_MIN_MS })
})

test('비운 동안 끝난 일만, 단계·연습은 빼고 센다', () => {
  const at = (n: number) => [{ state: 'review', at: n }]
  const r = awayReport({ from: 100, to: 200 }, [
    task('a', { status: 'review', history: at(150) }),
    task('b', { status: 'done', history: at(180) }),
    task('before', { status: 'done', history: at(50) }),
    task('after', { status: 'review', history: at(250) }),
    task('step', { status: 'done', history: at(150), parentId: 'a' }),
    task('practice', { status: 'done', history: at(150), isPractice: true }),
  ], [pend('failed', 120), pend('approval', 30), pend('review', 150)])!
  assert.deepEqual(r.done.map((x) => x.id), ['b', 'a'])
  assert.equal(r.stuck.length, 1)
  assert.equal(r.decide.length, 1, '검토는 끝난 일로 이미 셌다')
})

test('새로 생긴 것이 없으면 보고하지 않는다', () => {
  assert.equal(awayReport({ from: 100, to: 200 }, [], [pend('approval', 30)]), null)
})

test('간단히 보기: 새 회사는 저절로, 고른 것이 먼저', () => {
  const done = (n: number) => Array.from({ length: n }, () => ({ status: 'done' as const }))
  assert.equal(isNewCompany(done(2), 1), true)
  assert.equal(isNewCompany(done(3), 1), false)
  assert.equal(isNewCompany([], 2), false)
  assert.equal(isSimpleBy(null, true), true)
  assert.equal(isSimpleBy('off', true), false)
  assert.equal(isSimpleBy('on', false), true)
})
