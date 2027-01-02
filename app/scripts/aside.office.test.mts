// 일하는 중에 대표가 한 말: 하던 일을 끊지 않고 들려주고(takeAside), answer_owner로 바로 답한다 — 실제 Office·저장소, 엔진만 가짜
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aside-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime, asideHook } = await import('../src/main/ai/claude.ts')
const { CodexRuntime } = await import('../src/main/ai/codex.ts')
const db = await import('../src/main/db.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
const { AskQueue } = await import('../src/shared/secretaryQueue.ts')
type StartOpts = Parameters<InstanceType<typeof ClaudeRuntime>['start']>[0]

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
  opts: StartOpts | null = null
  interrupts = 0
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(o: StartOpts) {
    this.opts = o
    this.open = true
  }
  override send(text: string, attachments: Parameters<InstanceType<typeof ClaudeRuntime>['send']>[1], id?: string) {
    super.send(text, attachments, id)
    this.sent.push(text)
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {
    this.interrupts++
  }
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
  init() {
    this.sdk({ type: 'system', subtype: 'init', session_id: `s-${Math.random()}`, terminal_slash_commands: [] })
  }
  finish(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, usage: {}, modelUsage: {} })
  }
}

let office: InstanceType<typeof Office>
let last: FakeClaude
const asks: Promise<unknown>[] = []
type Waiting = { id: string; isHeard?: boolean; isPromised?: boolean }
type Priv = { answerAside(id: string, aside: string, text: string, later: boolean): string; waitingMsgs: { list(id: string): Waiting[] }; origins: Map<string, unknown[]> }
const priv = () => office as unknown as Priv
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  const effectAsk = () => {
    const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
    asks.push(p)
    return p
  }
  office = new Office({ makeRuntime: (_p, onEvent) => (last = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
})
const settle = async () => {
  await new Promise((r) => setTimeout(r, 80))
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
afterEach(async () => {
  office.stop()
  await Promise.allSettled(asks.splice(0))
  await settle()
})

const hire = (name: string) => {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  return { id: s.id, rt: last }
}
const logs = (id: string, type: string) => db.logsPage(id, 50).logs.filter((l) => l.type === type).map((l) => l.text)
const idIn = (aside: string) => /id (\S+?)\]/.exec(aside)![1]

test('직원 패널: 일하는 중에 한 말은 끊지 않고 한 번 들려주고, 답은 바로 기록에 남고, 일이 끝나도 다시 가지 않는다', async () => {
  const { id, rt } = hire('가')
  office.instructFromPanel(id, '로그인 화면을 고쳐 줘')
  await settle()
  rt.init()
  assert.equal(rt.opts!.takeAside!(), null, '온 말이 없으면 아무것도 넣지 않는다')
  office.instructFromPanel(id, '점심 뭐 먹을까?')
  const aside = rt.opts!.takeAside!()!
  assert.ok(aside.includes('점심 뭐 먹을까?') && aside.includes(t('staff.msg.asideHow')))
  assert.equal(rt.opts!.takeAside!(), null, '같은 말은 한 번만')
  assert.equal(office.snapshot().staff.find((s) => s.id === id)?.progress?.waiting?.[0].heard, 'now')
  assert.equal(priv().answerAside(id, 'nope', '답', false), t('staff.tool.answerOwner.gone'), '모르는 번호는 대표 말이 아니다')
  assert.equal(priv().answerAside(id, idIn(aside), '김밥 어때요?', false), t('staff.tool.answerOwner.done'))
  assert.deepEqual(priv().waitingMsgs.list(id), [])
  assert.ok(logs(id, 'instruction').includes('점심 뭐 먹을까?') && logs(id, 'reply').includes('김밥 어때요?'))
  assert.equal(rt.interrupts, 0)
  rt.finish('로그인 화면을 고쳤어요')
  await settle()
  assert.equal(rt.sent.length, 1, '답한 말을 지시로 또 보내지 않는다')
  assert.equal(office.snapshot().staff.find((s) => s.id === id)?.status, 'idle')
})

test('듣고도 답하지 않고 끝나면·하던 일 끝나고 하겠다고 했으면 일이 끝난 뒤 지시로 간다 (말이 사라지지 않는다)', async () => {
  const { id, rt } = hire('가')
  office.instructFromPanel(id, '첫 일')
  await settle()
  rt.init()
  office.instructFromPanel(id, '보고서도 새로 써 줘')
  const aside = rt.opts!.takeAside!()!
  assert.equal(priv().answerAside(id, idIn(aside), '이 일 끝나고 할게요', true), t('staff.tool.answerOwner.later'))
  office.instructFromPanel(id, '오늘 며칠이야?')
  assert.ok(rt.opts!.takeAside!()!.includes('오늘 며칠이야?'))
  assert.deepEqual(priv().waitingMsgs.list(id).map((w) => [w.isHeard, Boolean(w.isPromised)]), [[true, true], [true, false]])
  rt.finish('첫 일 끝')
  await settle()
  assert.equal(rt.sent.length, 2)
  assert.ok(rt.sent[1].includes('보고서도 새로 써 줘'))
  // 새 일을 하는 동안 답하지 못한 말을 다시 들려준다
  assert.ok(rt.opts!.takeAside!()!.includes('오늘 며칠이야?'))
})

test('대화방: 답이 그 말에 답장으로 방에 올라가고, 말풍선은 끝남으로', async () => {
  const { id, rt } = hire('가나다')
  office.sendChat('@가나다 첫 일 해 줘', [], undefined, 'wait')
  await settle()
  rt.init()
  office.sendChat('@가나다 지금 몇 시야?', [], undefined, 'wait')
  const aside = rt.opts!.takeAside!()!
  priv().answerAside(id, idIn(aside), '세 시예요', false)
  const posted = db.roomChatBefore(undefined, Number.MAX_SAFE_INTEGER, 20).find((m) => m.text === '세 시예요')
  assert.equal(posted?.from, id)
  const asked = db.getChat(posted!.replyTo!.id)
  assert.ok(asked?.text.includes('지금 몇 시야?'))
  assert.deepEqual(asked?.deliveries?.map((d) => [d.state, d.reportId]), [['done', posted!.id]])
})

test('멈추고 바로 듣기: 하던 일이 있었으면 답한 뒤 이어서 하라고 함께 전한다 (답만 하고 하던 일이 끝난 것으로 닫히지 않게)', async () => {
  const { id, rt } = hire('가')
  office.instructFromPanel(id, '첫 일')
  await settle()
  rt.init()
  void office.interrupt(id, '잠깐 이것부터')
  await settle()
  rt.finish('')
  await settle()
  assert.equal(rt.interrupts, 1)
  assert.ok(rt.sent.at(-1)!.includes('잠깐 이것부터') && rt.sent.at(-1)!.includes(t('staff.msg.resumeWork')))
  const b = hire('나')
  await office.interrupt(b.id, '쉬고 있을 때')
  assert.ok(!b.rt.sent.at(-1)!.includes(t('staff.msg.resumeWork')), '하던 일이 없으면 붙이지 않는다')
})

test('Claude: 본인이 쓴 도구 뒤에만 붙이고 도우미가 쓴 도구 뒤에는 붙이지 않는다', async () => {
  const hook = asideHook(() => '말')
  const run = (input: object) => hook(input as never, undefined, {} as never)
  assert.deepEqual(await run({ hook_event_name: 'PostToolUse' }), { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: '말' } })
  assert.deepEqual(await run({ hook_event_name: 'PostToolUse', agent_id: 'h' }), {})
  assert.deepEqual(await asideHook(() => null)({ hook_event_name: 'PostToolUse' } as never, undefined, {} as never), {})
})

test('GPT: 도는 턴에 turn/steer로 넣고, 못 넣으면 되돌리며 그 턴에는 다시 시도하지 않는다', async () => {
  const rt = new CodexRuntime(() => {})
  const calls: { method: string; params: Record<string, unknown> }[] = []
  let asides = ['말1']
  let missed = 0
  let error: object | undefined
  Object.assign(rt, { threadId: 'th', turnId: 'tu', turnActive: true, opts: { takeAside: () => asides.shift() ?? null, onAsideMissed: () => missed++ }, call: async (method: string, params: Record<string, unknown>) => (calls.push({ method, params }), { error }) })
  rt.poke()
  await settle()
  assert.deepEqual(calls.map((c) => [c.method, c.params.expectedTurnId]), [['turn/steer', 'tu']])
  error = { message: 'no' }
  asides = ['말2', '말3']
  rt.poke()
  await settle()
  rt.poke()
  await settle()
  assert.equal(missed, 1)
  assert.equal(calls.length, 2)
})

test('비서 줄: 같은 곳에서 온 글만 한 번 들려주고, 먼저 답한 말만 줄에서 빠진다', () => {
  const q = new AskQueue()
  q.push({ msgId: 1, text: 'a', remote: false })
  q.push({ msgId: 2, text: 'b', remote: true })
  q.push({ msgId: 3, text: 'c', remote: false })
  assert.deepEqual(q.hear(false).map((x) => x.msgId), [1, 3])
  assert.deepEqual(q.hear(false), [])
  assert.equal(q.answered(2), null, '들려주지 않은 말에는 답할 수 없다')
  assert.equal(q.answered(3)?.text, 'c')
  assert.deepEqual(q.ids(), [1, 2])
  q.unhear()
  assert.deepEqual(q.hear(false).map((x) => x.msgId), [1])
})
