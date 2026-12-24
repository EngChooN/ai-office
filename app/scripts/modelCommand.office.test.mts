// /model 명령 — 실제 Office로 (taskQuit.office.test.mts와 같은 방식, 엔진 프로세스만 가짜). GPT 목록은 촬영용 상태(main/demoLive.ts)를 쓴다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'model-cmd-'))
process.env.HOME = path.join(root, 'home')
process.env.CLAUDE_OFFICE_DEMO = '1'
fs.mkdirSync(process.env.HOME)
;(globalThis as unknown as { __electron: unknown }).__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const { providerStatus } = await import('../src/main/setup.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

/** 지시가 엔진까지 가면 실패 — /model은 앱이 처리해야 한다 */
class FakeRuntime extends ClaudeRuntime {
  override get isOpen() {
    return false
  }
  override start() {}
  override close() {}
  override dispose() {}
  override async interrupt() {}
}

await startLocalMcp()
db.openDb()
await providerStatus()
const office = new Office({ makeRuntime: (_p, onEvent) => new FakeRuntime(onEvent), isNetBack: async () => true })
office.start()
after(() => {
  office.stop()
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

const hire = (provider: 'claude' | 'codex') => office.hire({ name: provider, role: '개발', avatar: 0, provider, model: 'default', cwd: root, systemPrompt: '', approvalMode: 'ask', teamId: null }).id
const modelOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)!.model
/** 명령을 치고 앱이 남긴 안내 글을 돌려준다 */
const say = (id: string, text: string) => {
  office.instruct(id, text)
  return db.logsSince(id, 0).filter((l) => l.type === 'status').at(-1)!.text
}

test('GPT 직원: /model 6.2-sol은 저장값이 id로 바뀌고 새 이름으로 답한다, /model opus는 모르는 이름', () => {
  const id = hire('codex')
  assert.match(say(id, '/model 6.2-sol'), /GPT-6\.2 Sol/)
  assert.equal(modelOf(id), 'gpt-6.2-sol')
  const reply = say(id, '/model opus')
  assert.match(reply, /opus/)
  assert.match(reply, /gpt-6\.3-astra/)
  assert.equal(modelOf(id), 'gpt-6.2-sol')
})

test('Claude 직원: /model opus는 저장값 opus, 답은 Opus 5.6', () => {
  const id = hire('claude')
  assert.match(say(id, '/model opus'), /Opus 5\.6/)
  assert.equal(modelOf(id), 'opus')
})
