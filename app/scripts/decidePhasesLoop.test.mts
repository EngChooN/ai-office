// 결재함·오늘의 업무에서 승인·반려를 누르면 'Maximum update depth exceeded' 오류 화면이 뜨던 것 (QA 실패 1)
// 원인: 상세 effect가 돌 때마다 같은 처리 상태를 배지 저장소에 다시 넣었고, zustand는 같은 값이어도 구독자를 깨워
// 저장소를 통째로 구독하는 부모가 다시 그려짐 → 새 onShowRecord → 상세 effect 다시 → 끝없이 반복
import assert from 'node:assert/strict'
import test from 'node:test'
import { noteDecidePhase, useDecidePhases } from '../src/renderer/features/today/decidePhases.ts'

test('같은 처리 상태를 여러 번 알려도 구독자는 한 번만 깨어난다 (부모 다시 그리기 → effect → 다시 알리기 반복이 끊김)', () => {
  useDecidePhases.setState({}, true)
  let wakes = 0
  const off = useDecidePhases.subscribe(() => wakes++)
  // 승인 누름 → 처리 중: 부모가 다시 그려질 때마다 상세 effect가 같은 값으로 다시 부른다
  for (let i = 0; i < 50; i++) noteDecidePhase('ap1', { phase: 'busy', allow: true, at: 100 })
  assert.equal(wakes, 1)
  assert.deepEqual(useDecidePhases.getState().ap1, { phase: 'busy', allow: true, at: 100 })
  off()
})

test('처리 상태가 바뀌면(처리 중 → 완료, 다시 누름) 배지 저장소에 그대로 알린다', () => {
  useDecidePhases.setState({}, true)
  let wakes = 0
  const off = useDecidePhases.subscribe(() => wakes++)
  noteDecidePhase('ap1', { phase: 'busy', allow: false, at: 100 })
  noteDecidePhase('ap1', { phase: 'done', allow: false, at: 100 })
  noteDecidePhase('ap1', { phase: 'done', allow: false, at: 100 })
  noteDecidePhase('ap1', { phase: 'busy', allow: false, at: 200 }) // 실패 뒤 다시 누름
  noteDecidePhase('ap2', { phase: 'busy', allow: true, at: 300 }) // 다른 결재
  assert.equal(wakes, 4)
  assert.equal(useDecidePhases.getState().ap1.at, 200)
  assert.equal(useDecidePhases.getState().ap2.phase, 'busy')
  off()
})
