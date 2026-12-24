// 멈춘 뒤 다시 시켜도 사무실 도구(파일 붙이기·보고)가 된다 — 멈춰도 세션은 열린 채라 처음 받은 토큰을 계속 쓴다 (2.0 QA)
// 실제 Office·Worker·로컬 도구 서버를 쓰고 엔진 프로세스만 가짜로 둔다 (cancelStopSteps.office.test.mts와 같은 방식)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-keeps-tools-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
;(globalThis as unknown as { __electron: unknown }).__electron = {
  app: { getPath: () => root, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const { stallTiming } = await import('../src/main/hired.ts')
const db = await import('../src/main/db.ts')
const { quickRoomId } = await import('../src/shared/quickChat.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

type Start = Parameters<InstanceType<typeof ClaudeRuntime>['start']>[0]
class FakeRuntime extends ClaudeRuntime {
  /** 세션을 연 값 — 세션은 여기 든 토큰을 닫힐 때까지 쓴다 */
  starts: Start[] = []
  sent = 0
  isStuck = false
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(o: Start) {
    this.open = true
    this.starts.push(o)
  }
  override send(...a: Parameters<InstanceType<typeof ClaudeRuntime>['send']>) {
    super.send(...a)
    ;(this as unknown as { inbox: unknown[] }).inbox = []
    this.sent++
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override interrupt(): Promise<void> {
    if (this.isStuck) return new Promise(() => {})
    // 엔진은 끊긴 턴의 결과를 보내고 세션은 열어 둔다
    setImmediate(() => (this as unknown as { translate(m: unknown): void }).translate({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 1, total_cost_usd: 0, modelUsage: {} }))
    return Promise.resolve()
  }
}

await startLocalMcp()
db.openDb()
let last: FakeRuntime
const office = new Office({ makeRuntime: (_p, onEvent) => (last = new FakeRuntime(onEvent)), isNetBack: async () => true, effectAsk: () => Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 }) })
office.start()
after(async () => {
  office.stop()
  stopLocalMcp()
  await new Promise((r) => setTimeout(r, 80))
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

const until = async (what: string, isDone: () => boolean) => {
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < 200, what)
    await new Promise((r) => setTimeout(r, 10))
  }
}
const statusOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)!.status
/** 그 세션이 쥔 토큰으로 사무실 도구를 부른다 */
const callTool = (s: Start, name: string, args: object) => {
  const cfg = s.mcpServers.office as { url: string; headers: Record<string, string> }
  return fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', ...cfg.headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })
}
let teams = 0
const hire = () => {
  const team = office.createTeam(`팀${++teams}`, '#888')
  const s = office.hire({ name: '가', role: '개발', avatar: 0, model: 'default', cwd: root, systemPrompt: '', approvalMode: 'ask', teamId: team.id })
  return { id: s.id, team: team.id, rt: last }
}
const quick = (provider: 'claude' | 'codex') => {
  const s = office.startQuickChat({ provider, cwd: root })
  return { id: s.id, rt: last }
}

type Case = { name: string; open: () => { id: string; rt: FakeRuntime; tell: (text: string) => unknown; stop: () => unknown; room?: string } }
const cases: Case[] = [
  ...(['claude', 'codex'] as const).map((p): Case => ({ name: `빠른 대화(${p}) 닫기`, open: () => { const q = quick(p); const room = quickRoomId(q.id); return { ...q, room, tell: (x) => office.sendChat(x, [], room, 'wait'), stop: () => office.closeQuickChat(q.id) } } })),
  { name: '직원 패널 멈춤', open: () => { const h = hire(); return { ...h, tell: (x) => office.instruct(h.id, x, { kind: 'user' }, [], '', true), stop: () => office.interrupt(h.id) } } },
  { name: '단체방에서 시킨 일 멈춤', open: () => { const h = hire(); return { ...h, room: h.team, tell: (x) => office.sendChat(`@가 ${x}`, [], h.team), stop: () => office.interrupt(h.id) } } },
]
for (const c of cases)
  test(`${c.name} 뒤 다시 시키면 만든 파일이 대화에 붙는다`, async () => {
    const o = c.open()
    o.tell('파일 만들어 줘')
    await until('일을 시작한다', () => o.rt.sent === 1)
    o.stop()
    await until('멈춘다', () => statusOf(o.id) === 'idle')
    o.tell('다시 만들어 줘')
    await until('다시 시작한다', () => o.rt.sent === 2 && statusOf(o.id) === 'working')
    assert.equal(o.rt.starts.length, 1, '같은 세션을 이어 쓴다')
    const file = path.join(root, `r-${o.id}.csv`)
    fs.writeFileSync(file, 'a,b\n1,2\n')
    const res = await callTool(o.rt.starts[0], 'report_file', { path: file, caption: '만든 파일' })
    assert.equal(res.status, 200)
    const posted = office.chatHistory().filter((m) => m.from === o.id && m.attachments?.some((a) => a.name === path.basename(file)))
    assert.equal(posted.length, 1, await res.text())
    if (o.room) assert.equal(posted[0].room, o.room)
    office.fire(o.id)
    assert.equal((await callTool(o.rt.starts[0], 'team', {})).status, 401, '떠난 직원의 토큰은 폐기한다')
  })

test('답이 없어 세션을 강제로 닫은 멈춤: 옛 토큰은 폐기하고 새 세션은 새 토큰을 받는다', async () => {
  const before = stallTiming.interruptMs
  stallTiming.interruptMs = 20
  try {
    const { id, rt } = hire()
    office.instruct(id, '일', { kind: 'user' }, [], '', true)
    await until('일을 시작한다', () => rt.sent === 1)
    rt.isStuck = true
    await office.interrupt(id)
    await until('멈춘다', () => statusOf(id) === 'idle')
    assert.equal((await callTool(rt.starts[0], 'team', {})).status, 401)
    office.instruct(id, '다시', { kind: 'user' }, [], '', true)
    await until('다시 시작한다', () => rt.starts.length === 2)
    assert.equal((await callTool(rt.starts[1], 'team', {})).status, 200)
  } finally {
    stallTiming.interruptMs = before
  }
})
