// 한리뷰 Round 4 백엔드 수정 5건의 재현 시험 — GPT '항상 물어보기' 제외·GPT 열린 세션 회수·끊은 서비스 거절·실제 어댑터(claude·codex) 통과
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import { serviceAccess, gptExcludedOf } from '../src/main/serviceConnect.ts'
import { MCP_ELICITATION_METHOD } from '../src/main/ai/codexEvents.ts'
import type { RuntimeStartOpts } from '../src/main/ai/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rf4-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const claudeMod = await import('../src/main/ai/claude.ts')
const { CodexRuntime } = await import('../src/main/ai/codex.ts')
const db = await import('../src/main/db.ts')
const svc = await import('../src/main/serviceConnect.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

// ── 가짜는 '밖'(프로세스·SDK)만: 어댑터(ClaudeRuntime·CodexRuntime) 코드는 진짜가 돈다 ──
type Json = Record<string, unknown>
/** Codex: 프로세스를 띄우지 않고 가짜 자식을 끼운다. 어댑터의 start 이후 처리(onItemStarted·onRequest·close)는 진짜 */
class RealCodex extends CodexRuntime {
  starts: RuntimeStartOpts[] = []
  writes: Json[] = []
  killed = 0
  override start(opts: RuntimeStartOpts) {
    this.starts.push(opts)
    const self = this as unknown as { opts: RuntimeStartOpts; child: unknown }
    self.opts = opts
    self.child = { stdin: { write: (s: string) => this.writes.push(JSON.parse(s)) }, kill: () => void this.killed++ }
  }
  get inboxTexts() {
    return (this as unknown as { inbox: { text: string }[] }).inbox.map((i) => i.text)
  }
  get gen() {
    return (this as unknown as { generation: number }).generation
  }
  begin() {
    ;(this as unknown as { turnActive: boolean }).turnActive = true
  }
  itemStarted(item: Json) {
    ;(this as unknown as { onItemStarted(i: Json): void }).onItemStarted(item)
  }
  request(id: number, method: string, params: Json) {
    return (this as unknown as { onRequest(i: number, m: string, p: Json, g: number): Promise<void> }).onRequest(id, method, params, this.gen)
  }
}
/** Claude: SDK의 query만 가짜로 갈아 끼워 어댑터가 SDK에 넘기는 옵션(허용 판단·실행 전 훅)을 잡는다 */
const sdkOptions: Json[] = []
;(claudeMod.sdk as unknown as { query: unknown }).query = (arg: { options: Json }) => {
  sdkOptions.push(arg.options)
  const never = () => new Promise<never>(() => {})
  return new Proxy({ [Symbol.asyncIterator]: () => ({ next: never }) }, { get: (t, k) => (k in t ? (t as never)[k] : (k === 'then' ? undefined : () => Promise.resolve([]))) })
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
let lastRuntime: unknown = null
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  sdkOptions.length = 0
  office = new Office({ makeRuntime: (provider, onEvent) => (lastRuntime = provider === 'codex' ? new RealCodex(onEvent) : new claudeMod.ClaudeRuntime(onEvent)) as never, isNetBack: async () => true })
  office.start()
})
afterEach(async () => {
  office.stop()
  await wait(80)
  await flush()
})
const SIG = () => new AbortController().signal
async function hire(name: string, provider: 'claude' | 'codex') {
  const s = office.hire({ name, role: '개발', avatar: 0, provider, model: provider === 'codex' ? 'gpt-5.5' : 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null })
  const rt = lastRuntime as RealCodex
  return { id: s.id, rt }
}
async function openSession(staffId: string) {
  office.setEquipment(staffId, { mcpServers: ['notion'], skills: 'all', allowedTools: ['notion', 'mcp__notion__create_page'], disallowedTools: [], monthlyBudgetUsd: 0 })
  await wait(80)
  const card = office.createTask({ title: '문서 만들기', detail: '', teamId: null })
  office.assignTask(card.id, staffId)
  await flush()
}
const connect = (scope: 'all' | string[], confirm: boolean) => svc.connectService({ id: 'notion', scope, confirmBeforeWrite: confirm })
const lastOpts = (rt: RealCodex) => rt.starts[rt.starts.length - 1]
const MCP_ITEM = { type: 'mcpToolCall', id: 'it1', server: 'notion', tool: 'create_page', arguments: {} }

// ── 1) GPT에는 '항상 물어보기' 서비스를 주지 않는다 ──
test('[R4-1] serviceAccess: GPT + 물어보기 = 거절(gpt-confirm), Claude + 물어보기·GPT + 안 물어보기는 허용', () => {
  const m = JSON.stringify({ notion: { scope: 'all', confirmBeforeWrite: true, readOnly: false, connectedAt: 1 } })
  assert.deepEqual(serviceAccess(m, 'notion', 's1', 'codex'), { allowed: false, confirm: true, reason: 'gpt-confirm' })
  assert.deepEqual(serviceAccess(m, 'notion', 's1', 'claude'), { allowed: true, confirm: true })
  const open = JSON.stringify({ notion: { scope: 'all', confirmBeforeWrite: false, readOnly: false, connectedAt: 1 } })
  assert.deepEqual(serviceAccess(open, 'notion', 's1', 'codex'), { allowed: true, confirm: false })
})
test('[R4-1] 저장 때 돌려주는 정보: gptExcludedStaff — 범위 안 GPT 직원만, 물어보기가 꺼지면 빈 배열', async () => {
  const gpt = await hire('박코덱스', 'codex')
  const cl = await hire('김클로드', 'claude')
  const r = await connect('all', true)
  assert.ok(r.ok)
  assert.deepEqual(r.ok && r.gptExcludedStaff, [gpt.id])
  const r2 = await connect([cl.id], true) // GPT가 범위 밖이면 안내할 게 없다
  assert.deepEqual(r2.ok && r2.gptExcludedStaff, [])
  const view = (await svc.listServices()).find((v) => v.def.id === 'notion')!
  assert.deepEqual(view.gptExcludedStaff, [])
  const r3 = await connect('all', false)
  assert.deepEqual(r3.ok && r3.gptExcludedStaff, [])
  assert.deepEqual(gptExcludedOf('all', true, [{ id: 'a', provider: 'codex' }, { id: 'b', provider: 'claude' }]), ['a'])
})
test('[R4-1] 실제 Codex 어댑터: 물어보기 서비스는 지급 제외, 실행하려 하면 승인 요청에 거절 응답', async () => {
  const gpt = await hire('박코덱스', 'codex')
  await connect('all', true)
  await openSession(gpt.id)
  const o = lastOpts(gpt.rt)
  assert.equal(Object.hasOwn(o.mcpServers, 'notion'), false) // 지급 안 함
  gpt.rt.begin()
  gpt.rt.itemStarted(MCP_ITEM) // 설정에 같은 이름이 있어 실행됐다고 가정
  await gpt.rt.request(7, MCP_ELICITATION_METHOD, { itemId: 'it1', serverName: 'notion', message: 'Allow the notion MCP server to run tool "create_page"?', _meta: { codex_approval_kind: 'mcp_tool_call', tool_params: {} } })
  assert.deepEqual(gpt.rt.writes.at(-1), { id: 7, result: { action: 'decline', content: null } })
})

// ── 2) GPT 열린 세션: 범위를 줄이면 엔진을 닫고 새 설정으로 다시 열어 이어 간다 ──
test('[R4-2] 범위를 줄이면 일하던 GPT 세션을 닫고, 하던 일을 이어 가라는 안내를 줄 세워 새 설정으로 다시 연다', async () => {
  const gpt = await hire('박코덱스', 'codex')
  await connect('all', false)
  await openSession(gpt.id)
  assert.equal(Object.hasOwn(lastOpts(gpt.rt).mcpServers, 'notion'), true)
  assert.equal(gpt.rt.killed, 0)
  const before = gpt.rt.starts.length
  await connect(['someone-else'], false) // 이 직원을 범위에서 뺀다 — 서비스 요청이 나가기 전에 엔진을 닫는다
  assert.ok(gpt.rt.killed >= 1, '엔진 프로세스를 닫는다')
  assert.ok(gpt.rt.starts.length > before, '같은 대화를 새 설정으로 다시 연다')
  assert.equal(Object.hasOwn(lastOpts(gpt.rt).mcpServers, 'notion'), false) // 새 설정엔 서비스가 없다
  assert.ok(gpt.rt.inboxTexts.some((t) => t.includes('[시스템]')), '하던 일을 이어 가라는 안내')
})
test('[R4-2] 쉬는 중인 직원은 업무 없이 조용히 닫는다 (다음 지시 때 새 설정)', async () => {
  const gpt = await hire('박코덱스', 'codex')
  await connect('all', false)
  await openSession(gpt.id)
  ;(office as unknown as { manager: { workers: Map<string, { isRunning: boolean }> } }).manager.workers.get(gpt.id)!.isRunning = false
  const before = gpt.rt.starts.length
  await connect(['someone-else'], false)
  assert.ok(gpt.rt.killed >= 1)
  assert.equal(gpt.rt.starts.length, before) // 다시 열지 않는다
})

// ── 3) 연결 해제 뒤: 기록이 없어도 거절 + 열린 세션 회수 ──
test('[R4-3] 기록이 없는 카탈로그 서비스는 거절(허용 아님)', () => {
  assert.deepEqual(serviceAccess(null, 'notion', 's1', 'claude'), { allowed: false, confirm: false, reason: 'disconnected' })
  assert.deepEqual(serviceAccess('{}', 'notion', 's1', 'codex'), { allowed: false, confirm: false, reason: 'disconnected' })
  assert.deepEqual(serviceAccess('깨진 JSON', 'notion', 's1'), { allowed: false, confirm: false, reason: 'disconnected' })
})
test('[R4-3] 끊은 뒤 Claude 열린 세션: 실행 전 훅·허용 판단 모두 거절 (실제 Claude 어댑터가 SDK에 넘긴 옵션으로)', async () => {
  const cl = await hire('김클로드', 'claude')
  await connect('all', false)
  await openSession(cl.id)
  const opts = sdkOptions.at(-1) as { canUseTool: (n: string, i: Json, o: { signal: AbortSignal }) => Promise<{ behavior: string }>; hooks: { PreToolUse: { hooks: ((i: Json) => Promise<Json>)[] }[] } }
  const pre = (name: string) => opts.hooks.PreToolUse[0].hooks[0]({ hook_event_name: 'PreToolUse', tool_name: name, tool_input: {} })
  assert.deepEqual(await pre('mcp__notion__create_page'), {}) // 연결 중엔 통과
  await svc.disconnectService('notion')
  const out = (await pre('mcp__notion__create_page')) as { hookSpecificOutput?: { permissionDecision?: string } }
  assert.equal(out.hookSpecificOutput?.permissionDecision, 'deny')
  assert.equal((await opts.canUseTool('mcp__notion__create_page', {}, { signal: SIG() })).behavior, 'deny')
  assert.deepEqual(await pre('mcp__other__thing'), {}) // 다른 도구는 영향 없음
})
test('[R4-3] 끊으면 Claude·GPT 세션의 연결을 회수하고, GPT는 승인 요청도 거절한다 (실제 Codex 어댑터)', async () => {
  const gpt = await hire('박코덱스', 'codex')
  await connect('all', false)
  await openSession(gpt.id)
  await svc.disconnectService('notion')
  assert.ok(gpt.rt.killed >= 1)
  assert.equal(Object.hasOwn(lastOpts(gpt.rt).mcpServers, 'notion'), false)
  gpt.rt.begin()
  gpt.rt.itemStarted(MCP_ITEM)
  await gpt.rt.request(9, MCP_ELICITATION_METHOD, { itemId: 'it1', serverName: 'notion', message: 'Allow the notion MCP server to run tool "create_page"?', _meta: { codex_approval_kind: 'mcp_tool_call', tool_params: {} } })
  assert.deepEqual(gpt.rt.writes.at(-1), { id: 9, result: { action: 'decline', content: null } })
})
test('[R4-4] 실제 Claude 어댑터: 물어보기 서비스는 실행 전 훅이 ask(허용 규칙보다 앞), 범위 밖은 deny', async () => {
  const cl = await hire('김클로드', 'claude')
  await connect('all', true)
  await openSession(cl.id)
  const opts = sdkOptions.at(-1) as { hooks: { PreToolUse: { hooks: ((i: Json) => Promise<Json>)[] }[] } }
  const pre = (name: string) => opts.hooks.PreToolUse[0].hooks[0]({ hook_event_name: 'PreToolUse', tool_name: name, tool_input: {} }) as Promise<{ hookSpecificOutput?: { permissionDecision?: string } }>
  assert.equal((await pre('mcp__notion__create_page')).hookSpecificOutput?.permissionDecision, 'ask')
  await connect(['someone-else'], true)
  assert.equal((await pre('mcp__notion__create_page')).hookSpecificOutput?.permissionDecision, 'deny')
})
