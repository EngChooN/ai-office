// 그만둔 기획 '그만둠' 판정 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'
import { isDoneNotQuit, isQuitTask, stripQuitNote } from '../src/shared/taskQuit.ts'

const plan = { spec: '', subtasks: [], status: 'approved' as const, feedback: '', isAggregating: false, proposedAt: 0 }

test('그만둔 기획 카드(plan.quitAt)는 그만둠, 그냥 끝난 기획은 완료', () => {
  assert.equal(isQuitTask({ status: 'done', plan: { ...plan, quitAt: 5 }, result: '' }), true)
  assert.equal(isDoneNotQuit({ status: 'done', plan: { ...plan, quitAt: 5 }, result: '' }), false)
  assert.equal(isQuitTask({ status: 'done', plan, result: '종합 보고' }), false)
  assert.equal(isDoneNotQuit({ status: 'done', plan, result: '종합 보고' }), true)
})

test('함께 닫힌 하위 업무는 결과 글 첫 줄로 알아본다 — 그만둘 때의 언어가 무엇이든', () => {
  for (const line of Object.values(officeMsg['officeMsg.planQuitChild'])) {
    assert.equal(isQuitTask({ status: 'done', result: line }), true, line)
    assert.equal(isQuitTask({ status: 'done', result: `${line}\n하던 중간 결과` }), true, line)
  }
})

test('이미 보고까지 내고 끝난 하위 업무·끝나지 않은 카드는 그만둠이 아니다', () => {
  assert.equal(isQuitTask({ status: 'done', result: '보고: 다 했어요' }), false)
  assert.equal(isQuitTask({ status: 'done' }), false)
  // 손으로 다시 할 일로 옮긴 카드는 끝난 게 아니니 그만둠도 아니다
  assert.equal(isQuitTask({ status: 'todo', plan: { ...plan, quitAt: 5 }, result: officeMsg['officeMsg.planQuitChild'].ko }), false)
  // 본문 중간에 그 문구가 있어도 첫 줄이 아니면 아니다
  assert.equal(isQuitTask({ status: 'done', result: `보고\n${officeMsg['officeMsg.planQuitChild'].ko}` }), false)
})

test('stripQuitNote는 맨 앞 안내 줄만 걷는다', () => {
  const ko = officeMsg['officeMsg.planQuitResult'].ko
  assert.equal(stripQuitNote(`${ko}\n종합 보고 본문`), '종합 보고 본문')
  assert.equal(stripQuitNote(ko), '')
  assert.equal(stripQuitNote(`${officeMsg['officeMsg.planQuitChild'].ja}\n途中`), '途中')
  assert.equal(stripQuitNote('그냥 보고'), '그냥 보고')
})
