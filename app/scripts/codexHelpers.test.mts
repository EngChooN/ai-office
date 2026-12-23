// GPT(Codex) 직원의 도우미(하위 에이전트) — 실제 Codex 0.164 app-server에서 받은 알림(fixtures/codex-subagents-0.164.json, 도우미 2명이 APPLE·BANANA를 답함)을
// 실제 CodexRuntime.onMessage에 그대로 흘려, 도우미 답·턴 끝이 직원 것으로 새지 않고 도우미 목록·토큰 합계가 맞는지 본다 — pnpm test

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { register } from 'node:module'
import { test } from 'node:test'
import type { RuntimeEvent } from '../src/main/ai/types.ts'

const g = globalThis as unknown as { __electron: unknown }
g.__electron = { app: { getPath: () => '', getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} } }
register('./officeLoaderHooks.mjs', import.meta.url)

const { CodexRuntime } = await import('../src/main/ai/codex.ts')

const MAIN = '01a259fe-66f0-7a11-8f30-039184182245'
const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/codex-subagents-0.164.json', import.meta.url), 'utf8')) as { method: string; params: Record<string, unknown> }[]

/** 지시를 보낸 뒤(턴 진행 중)의 런타임에 알림을 차례로 넣고 이벤트를 모은다 */
function replay() {
  const events: RuntimeEvent[] = []
  const rt = new CodexRuntime((e) => events.push(e))
  const self = rt as unknown as { onMessage(m: unknown, gen: number): void; generation: number; threadId: string; turnActive: boolean }
  self.threadId = MAIN
  self.turnActive = true
  const activeAt: boolean[] = []
  for (const m of FIXTURE) {
    self.onMessage(m, self.generation)
    activeAt.push(self.turnActive)
  }
  return { events, activeAt }
}

test('도우미 답·도우미 턴 끝은 직원 것으로 나가지 않고, 직원 턴 끝에 한 번만 결과가 나간다', () => {
  const { events, activeAt } = replay()
  const results = events.filter((e) => e.type === 'result')
  assert.equal(results.length, 1)
  assert.equal(results[0].type === 'result' && results[0].text, 'APPLE BANANA')
  assert.deepEqual(events.filter((e) => e.type === 'text').map((e) => e.type === 'text' && e.text), ['APPLE BANANA'], '도우미의 APPLE·BANANA는 따로 나가지 않는다')
  assert.deepEqual(activeAt.slice(0, -1).filter((x) => !x), [], '직원 턴은 마지막 알림 전까지 계속 진행 중')
  assert.equal(activeAt[activeAt.length - 1], false)
})

test('도우미 목록: 2명 시작 → 둘 다 끝남 → 직원 턴이 끝나면 비운다', () => {
  const lists = replay().events.flatMap((e) => (e.type === 'helpers' ? [e.helpers] : []))
  const running = lists.map((l) => l.filter((h) => h.endedAt === undefined).length)
  assert.equal(Math.max(...running), 2)
  assert.deepEqual(lists.find((l) => l.length === 2)?.map((h) => h.title), ['agent a', 'agent b'])
  assert.equal(lists.some((l) => l.length === 2 && l.every((h) => h.endedAt !== undefined)), true, '둘 다 끝남이 한 번은 보인다')
  assert.deepEqual(lists[lists.length - 1], [])
})

test('결과 토큰은 직원 대화와 도우미 대화를 합친 값', () => {
  const last = (thread: string) => FIXTURE.filter((m) => m.method === 'thread/tokenUsage/updated' && m.params.threadId === thread).pop()
  const inOf = (thread: string) => ((last(thread)?.params.tokenUsage as { total: { inputTokens: number } }).total.inputTokens)
  const threads = [...new Set(FIXTURE.filter((m) => m.method === 'thread/tokenUsage/updated').map((m) => String(m.params.threadId)))]
  assert.equal(threads.length, 3, '직원 1 + 도우미 2')
  const r = replay().events.find((e) => e.type === 'result')
  assert.equal(r?.type === 'result' && r.tokensIn, threads.reduce((sum, th) => sum + inOf(th), 0))
})

test('도우미 대화에서 부른 도구는 도우미 것으로 판정한다 (사무실 도구를 막을 수 있게)', () => {
  const seen: [string, boolean][] = []
  const rt = new CodexRuntime(() => {})
  const self = rt as unknown as { onMessage(m: unknown, gen: number): void; generation: number; threadId: string; turnActive: boolean; opts: unknown }
  self.threadId = MAIN
  self.turnActive = true
  self.opts = { onToolUse: (name: string, _input: unknown, fromHelper: boolean) => void seen.push([name, fromHelper]) }
  const call = (threadId: string, id: string) => ({ method: 'item/started', params: { threadId, item: { type: 'mcpToolCall', id, server: 'office', tool: 'report', arguments: {} } } })
  self.onMessage(call('child-1', 'i1'), self.generation)
  self.onMessage(call(MAIN, 'i2'), self.generation)
  assert.deepEqual(seen, [['mcp__office__report', true], ['mcp__office__report', false]])
})

test('브라우저 도구가 끝나면 성공·실패를 알린다 (실패 표시 없이 글로만 온 실패도), 다른 도구는 알리지 않는다', () => {
  const done: [string, boolean][] = []
  const rt = new CodexRuntime(() => {})
  const self = rt as unknown as { onMessage(m: unknown, gen: number): void; generation: number; threadId: string; turnActive: boolean; opts: unknown }
  self.threadId = MAIN
  self.turnActive = true
  self.opts = { onBrowserToolDone: (id: string, error: string | null) => void done.push([id, error === null]) }
  const end = (id: string, item: object, threadId = MAIN) => self.onMessage({ method: 'item/completed', params: { threadId, item: { type: 'mcpToolCall', id, server: 'office-browser', tool: 'browser_snapshot', arguments: {}, error: null, ...item } } }, self.generation)
  const text = (s: string) => ({ content: [{ type: 'text', text: s }], structuredContent: null })
  end('ok', { status: 'completed', result: text('### Page\nhello') })
  end('helper', { status: 'completed', result: text('### Page') }, 'child-1')
  end('text', { status: 'completed', result: text('### Error\nlocked') })
  end('failed', { status: 'failed', result: null, error: { message: 'x' } })
  end('other', { status: 'completed', server: 'office', result: text('') })
  assert.deepEqual(done, [['ok', true], ['helper', true], ['text', false], ['failed', false]])
})
