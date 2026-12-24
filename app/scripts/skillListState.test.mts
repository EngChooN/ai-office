// 능력 추가 ① 업무 방법 목록: 불러오는 중·실패·진짜 빈 상태를 나누는지 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { settleSkillLists, skillListStatus } from '../src/renderer/features/capability/skillListState.ts'

const ok = <T,>(value: T): PromiseSettledResult<T> => ({ status: 'fulfilled', value })
const no = (reason: unknown = new Error('x')): PromiseSettledResult<never> => ({ status: 'rejected', reason })

test('둘 다 받으면 목록 그대로·실패 아님', () => {
  assert.deepEqual(settleSkillLists(ok(['a']), ok(['b', 'c'])), { imported: ['a'], builtins: ['b', 'c'], isFailed: false })
  assert.deepEqual(settleSkillLists(ok([]), ok([])), { imported: [], builtins: [], isFailed: false })
})

test('하나라도 못 받으면 실패 — 빈 목록으로 숨기지 않는다', () => {
  assert.equal(settleSkillLists(no(), ok(['b'])).isFailed, true)
  assert.equal(settleSkillLists(ok(['a']), no()).isFailed, true)
  assert.equal(settleSkillLists(no(), no()).isFailed, true)
  // 받은 쪽은 남겨 둔다
  assert.deepEqual(settleSkillLists(no(), ok(['b'])).builtins, ['b'])
})

test('화면 상태: 불러오는 중 → 실패 → 빈 상태 → 목록 순으로 판단', () => {
  assert.equal(skillListStatus({ isLoading: true, isFailed: false, count: 0 }), 'loading')
  // 다시 시도 중에도 불러오는 중으로
  assert.equal(skillListStatus({ isLoading: true, isFailed: true, count: 0 }), 'loading')
  assert.equal(skillListStatus({ isLoading: false, isFailed: true, count: 0 }), 'failed')
  assert.equal(skillListStatus({ isLoading: false, isFailed: true, count: 2 }), 'failed')
  assert.equal(skillListStatus({ isLoading: false, isFailed: false, count: 0 }), 'empty')
  assert.equal(skillListStatus({ isLoading: false, isFailed: false, count: 3 }), 'list')
})

test('새 문구는 네 언어 모두 있다', () => {
  for (const key of ['capa.sk.loading', 'capa.sk.loadFailed', 'capa.sk.retry', 'capa.sk.pickFailed']) {
    const e = (DICT as Record<string, Record<string, string>>)[key]
    assert.ok(e, key)
    for (const lang of ['ko', 'en', 'ja', 'zh']) assert.ok(e[lang]?.trim(), `${key}.${lang}`)
  }
})
