// 결재함 상세 QA 결함 2건
// (2) '앞으로 묻지 않기'로 승인해도 상세에 승인 버튼이 그대로 남던 것 — approveAlways가 useDecide를 거치지 않아 처리 상태가 없었고,
//     목록에서 빠진 줄도 상세가 계속 붙잡고 있었다. 이제 '앞으로 묻지 않기'도 runDecide(via='rule')로 완료 상태를 남기고,
//     누르지 않았는데 목록에서 빠진 결재(다른 곳에서 처리됨)는 상세가 놓아 다음 줄로 간다 (keepsGoneItem)
// (3) 처리 실패 상자가 사라지던 것 — 실패 상태가 상세 컴포넌트 안에만 있어 다시 그려지면 처음 상태가 됐다.
//     이제 결재 id마다 저장소에 남아 다시 누를 때까지 그대로다
import assert from 'node:assert/strict'
import test from 'node:test'
import { keepsGoneItem, runDecide, useDecidePhases, type DecidePhaseEntry } from '../src/renderer/features/today/decidePhases.ts'
import type { Approval } from '../src/shared/types.ts'
import type { PendingItem } from '../src/shared/todayQueue.ts'

const approvalItem = (id: string): PendingItem => ({ kind: 'approval', key: `ap:${id}`, since: 0, staffId: 's1', approval: { id } as Approval })

test('누르지 않았는데 목록에서 빠진 결재는 상세가 놓는다 (다른 곳에서 처리됨 → 다음 줄로)', () => {
  assert.equal(keepsGoneItem(approvalItem('a1'), {}), false)
  assert.equal(keepsGoneItem(undefined, {}), false)
})

test('여기서 눌러 처리 중·완료·실패인 결재는 목록에서 빠져도 상세에 남는다', () => {
  for (const phase of ['busy', 'done', 'failed'] as const) {
    const phases: Record<string, DecidePhaseEntry> = { a1: { phase, allow: true, at: 1 } }
    assert.equal(keepsGoneItem(approvalItem('a1'), phases), true, phase)
  }
})

test('결재가 아닌 줄(기획 확인 등)은 예전처럼 빠져도 남긴다 (상세가 스스로 완료 상자를 그림)', () => {
  const plan = { kind: 'plan', key: 'plan:t1', since: 0, staffId: null, task: { id: 't1' } } as unknown as PendingItem
  assert.equal(keepsGoneItem(plan, {}), true)
})

test("'앞으로 묻지 않기'(via=rule)도 승인과 같은 흐름 — 응답 true면 완료 상태가 남아 상세가 완료 상자로 바뀐다", async () => {
  useDecidePhases.setState({}, true)
  let calls = 0
  await runDecide('rule1', true, 'rule', async () => (calls++, true), () => 500)
  const e = useDecidePhases.getState().rule1
  assert.equal(e.phase, 'done')
  assert.equal(e.allow, true)
  assert.equal(e.via, 'rule')
  assert.equal(keepsGoneItem(approvalItem('rule1'), useDecidePhases.getState()), true)
  // 끝난 결재는 다시 보내지 않는다
  await runDecide('rule1', true, 'rule', async () => (calls++, true))
  assert.equal(calls, 1)
})

test('처리 실패는 저장소에 남는다 (상세가 다시 그려져도 실패 상자·다시 시도가 그대로) — false는 stale, 오류는 error', async () => {
  useDecidePhases.setState({}, true)
  let t = 100
  await runDecide('f1', true, undefined, async () => false, () => t++)
  assert.deepEqual(useDecidePhases.getState().f1, { phase: 'failed', allow: true, at: 100, settledAt: 101, failKind: 'stale', via: undefined })
  await runDecide('f2', false, undefined, async () => {
    throw new Error('disconnected')
  })
  assert.equal(useDecidePhases.getState().f2.phase, 'failed')
  assert.equal(useDecidePhases.getState().f2.failKind, 'error')
  // 목록 새로고침 등으로 다른 결재 상태가 바뀌어도 실패 상태는 그대로
  useDecidePhases.setState({ other: { phase: 'done', allow: true, at: 1 } })
  assert.equal(useDecidePhases.getState().f1.phase, 'failed')
})

test('실패 뒤 다시 시도하면 다시 보낼 수 있고, 성공하면 완료로 바뀐다', async () => {
  useDecidePhases.setState({}, true)
  await runDecide('r1', true, undefined, async () => false)
  assert.equal(useDecidePhases.getState().r1.phase, 'failed')
  const seen: string[] = []
  const off = useDecidePhases.subscribe((s) => seen.push(s.r1.phase))
  await runDecide('r1', true, undefined, async () => true)
  off()
  assert.deepEqual(seen, ['busy', 'done'])
  assert.equal(useDecidePhases.getState().r1.failKind, null)
})

test('보내는 중에 또 눌러도 한 번만 보낸다', async () => {
  useDecidePhases.setState({}, true)
  let calls = 0
  let release: (v: boolean) => void = () => {}
  const first = runDecide('b1', true, undefined, () => (calls++, new Promise<boolean>((r) => (release = r))))
  await runDecide('b1', false, undefined, async () => (calls++, true))
  assert.equal(useDecidePhases.getState().b1.phase, 'busy')
  release(true)
  await first
  assert.equal(calls, 1)
  assert.equal(useDecidePhases.getState().b1.phase, 'done')
})
