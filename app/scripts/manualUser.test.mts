// 새 매뉴얼을 쓸 사람을 앱이 고르기 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickManualUser } from '../src/shared/manualUser.ts'

const person = (id: string, role: string, teamId: string | null = null, skills: 'all' | string[] = []) => ({ id, name: id, role, status: 'idle', teamId, equipment: { skills } }) as never
const manual = (over = {}) => ({ name: 'm1', title: '디자인 시안 만들기', description: '', body: '', kind: 'personal', ...over }) as never
const team = (id: string, leadId: string, manuals: string[] = []) => ({ id, name: id, leadId, manuals }) as never

test('내용에 맞는 직무 한 명만 고른다', () => {
  const r = pickManualUser(manual(), [person('마', '마케터'), person('디', '디자이너')], [], [])
  assert.deepEqual(r, { user: { kind: 'staff', ids: ['디'], names: ['디'] }, isNew: true })
})

test('이미 쓰는 직원이 있으면 새로 주지 않는다', () => {
  const r = pickManualUser(manual(), [person('마', '마케터', null, 'all'), person('디', '디자이너')], [], [])
  assert.deepEqual(r, { user: { kind: 'staff', ids: ['마'], names: ['마'] }, isNew: false })
})

test('단계 매뉴얼은 팀이 쓴다. 이미 쓰는 팀이 있으면 그 팀', () => {
  const staff = [person('마', '마케터', 't1'), person('디', '디자이너', 't2')]
  assert.deepEqual(pickManualUser(manual({ kind: 'process' }), staff, [team('t1', '마'), team('t2', '디')], [])?.user, { kind: 'team', id: 't2', name: 't2' })
  assert.deepEqual(pickManualUser(manual({ kind: 'process' }), staff, [team('t1', '마', ['m1']), team('t2', '디')], []), { user: { kind: 'team', id: 't1', name: 't1' }, isNew: false })
})

test('직원도 팀도 없으면 고르지 않는다 (고르는 창을 연다)', () => {
  assert.equal(pickManualUser(manual(), [], [], []), null)
  assert.equal(pickManualUser(manual({ kind: 'process' }), [person('디', '디자이너')], [], []), null)
})
