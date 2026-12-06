// 연속 메시지 묶기 (shared/chatRun.ts): 같은 사람이 5분 안에 이어 보낸 글만 묶는다 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { continuesRun, RUN_GAP_MS } from '../src/shared/chatRun.ts'

const at = (from: string, minute: number) => ({ from, ts: minute * 60_000 })

test('같은 사람이 5분 안에 이어 보내면 묶는다 (딱 5분까지)', () => {
  assert.equal(continuesRun(at('a', 0), at('a', 1)), true)
  assert.equal(continuesRun(at('me', 0), at('me', 0)), true)
  assert.equal(continuesRun({ from: 'a', ts: 0 }, { from: 'a', ts: RUN_GAP_MS }), true)
})

test('다른 사람·5분 넘게 벌어짐·앞 글 없음(시스템 줄·날짜선 뒤)·시각이 거꾸로면 새 묶음', () => {
  assert.equal(continuesRun(at('a', 0), at('b', 1)), false)
  assert.equal(continuesRun({ from: 'a', ts: 0 }, { from: 'a', ts: RUN_GAP_MS + 1 }), false)
  assert.equal(continuesRun(null, at('a', 1)), false)
  assert.equal(continuesRun(undefined, at('a', 1)), false)
  assert.equal(continuesRun(at('a', 5), at('a', 1)), false)
})
