// 빠른 대화의 앱 안 브라우저(2.0): 새로 연 대화도, 브라우저를 갖추기 전에 만든 대화도 세션에 브라우저가 붙는다 — 결재 규칙은 그대로
// 실제 Office를 쓰고 엔진 프로세스만 가짜로 둔다 (taskRequests.office.test.mts와 같은 방식)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-browser-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
;(globalThis as unknown as { __electron: unknown }).__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { BROWSER_EQUIPMENT, BROWSER_TOOL_PREFIX } = await import('../src/shared/browserTools.ts')
const { quickRoomId } = await import('../src/shared/quickChat.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

type Start = Parameters<InstanceType<typeof ClaudeRuntime>['start']>[0]
const starts: Start[] = []
class FakeRuntime extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(o: Start) {
    this.open = true
    starts.push(o)
  }
  override close() {
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
}
const effectAsk = () => Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
const make = () => {
  const o = new Office({ makeRuntime: (_p, onEvent) => new FakeRuntime(onEvent), isNetBack: async () => true, effectAsk })
  o.start()
  return o
}

await startLocalMcp()
db.openDb()
let office = make()
after(async () => {
  office.stop()
  stopLocalMcp()
  await new Promise((r) => setTimeout(r, 80))
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

/** 빠른 대화에 글을 보내 세션을 열고, 그 세션을 연 값을 돌려준다 */
const open = async (id: string) => {
  const n = starts.length
  office.sendChat('안녕', [], quickRoomId(id))
  for (let i = 0; i < 50 && starts.length === n; i++) await new Promise((r) => setTimeout(r, 10))
  assert.equal(starts.length, n + 1, '세션이 열린다')
  return starts[n]
}

for (const provider of ['claude', 'codex'] as const)
  test(`새 빠른 대화(${provider}): 브라우저를 갖추고, 이동·누르기는 결재함으로 간다`, async () => {
    const s = office.startQuickChat({ provider, cwd: '' })
    assert.deepEqual(s.equipment.mcpServers, [BROWSER_EQUIPMENT])
    assert.notEqual(s.equipment.browserAuto, true)
    const o = await open(s.id)
    assert.ok(o.selectedMcp?.includes(BROWSER_EQUIPMENT))
    assert.ok(o.mcpServers[BROWSER_EQUIPMENT], '세션에 브라우저 도구가 붙는다')
    const signal = new AbortController().signal
    assert.equal((await o.canUseTool(`${BROWSER_TOOL_PREFIX}browser_snapshot`, {}, signal)).behavior, 'allow')
    void o.canUseTool(`${BROWSER_TOOL_PREFIX}browser_navigate`, { url: 'https://example.com' }, signal)
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(office.snapshot().staff.find((x) => x.id === s.id)?.approvals.length, 1)
  })

test('예전에 만든 빠른 대화: 앱을 다시 켜면 브라우저가 생긴다 (일반 직원은 그대로)', async () => {
  const plain = office.startQuickChat({ provider: 'claude', cwd: '' })
  const saved = office.startQuickChat({ provider: 'codex', cwd: '' })
  const hired = office.hire({ name: '가', role: '개발', avatar: 0, model: 'default', cwd: '', systemPrompt: '', approvalMode: 'ask', teamId: null })
  office.stop()
  // 브라우저를 갖추기 전 모습: 장비를 저장한 적 없거나, 브라우저 없이 저장됨
  db.closeDb()
  const raw = new DatabaseSync(fs.readdirSync(root).map((f) => path.join(root, f)).find((f) => f.endsWith('.db'))!)
  raw.prepare('UPDATE staff SET equipment = NULL WHERE id = ?').run(plain.id)
  raw.prepare('UPDATE staff SET equipment = ? WHERE id = ?').run(JSON.stringify({ mcpServers: ['docs'], skills: [] }), saved.id)
  raw.close()
  db.openDb()
  office = make()
  const eq = (id: string) => office.snapshot().staff.find((x) => x.id === id)!.equipment.mcpServers
  assert.deepEqual(eq(plain.id), [BROWSER_EQUIPMENT])
  assert.deepEqual(eq(saved.id), [BROWSER_EQUIPMENT, 'docs'])
  assert.deepEqual(eq(hired.id), [])
  assert.ok((await open(plain.id)).mcpServers[BROWSER_EQUIPMENT])
})
