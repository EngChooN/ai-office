// 단계 카드 · 보낸 말 취소 · 하는 일 중지 통합 시험
// netResumeFlow.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { SecretaryState } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cancel-stop-steps-'))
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
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { Secretary } = await import('../src/main/secretary.ts')
const { aiBackend } = await import('../src/main/ai/index.ts')
const { stallTiming } = await import('../src/main/hired.ts')
const { FallbackBackend } = await import('../src/main/ai/fallback.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

/** Claude: 지시·세션 열기만 가짜, SDK 메시지를 결과 이벤트로 바꾸는 translate는 실제 코드 */
class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
  interrupts = 0
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1], id?: string) {
    super.send(text, attachments, id)
    // SDK는 넘긴 지시를 바로 가져간다
    ;(this as unknown as { inbox: unknown[] }).inbox = []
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
  result(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
  /** 끼어들기로 끊긴 턴의 결과 */
  interrupted() {
    this.sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const runtimes = new Map<string, FakeClaude>()
let lastRuntime: FakeClaude | null = null

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({
    makeRuntime: (_provider, onEvent) => (lastRuntime = new FakeClaude(onEvent)),
    isNetBack: async () => true,
  })
  office.start()
})

const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
const settle = async () => {
  await new Promise((r) => setTimeout(r, 80))
  await flush()
}

afterEach(async () => {
  office.stop()
  await settle()
})

function hire(name: string, teamId: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const staff = (id: string) => office.snapshot().staff.find((s) => s.id === id)!
const setup = async () => {
  const team = office.createTeam('프론트', '#888')
  const a = hire('정리드', team.id)
  const b = hire('최팀원', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  return { a, b, team: team.id }
}
const init = (id: string) => rt(id).sdk({ type: 'system', subtype: 'init', session_id: `sess-${id}`, terminal_slash_commands: [] })
const steps = (id: string, ...status: string[]) =>
  (office as unknown as { onSteps(id: string, input: unknown): void }).onSteps(id, { todos: status.map((s, i) => ({ content: `단계 ${i + 1}`, activeForm: `단계 ${i + 1} 하는 중`, status: s })) })
/** 직원 패널에서 대표가 직접 보낸 말 */
const tell = (id: string, text: string) => office.instruct(id, text, { kind: 'user' }, [], '', true)
const chat = () => office.chatHistory()
const mine = (text: string) => chat().find((m) => m.from === 'me' && m.text.includes(text))
const logs = (id: string) => office.getRecord(id).logs
const instructionOf = (id: string, text: string) => logs(id).find((l) => l.type === 'instruction' && l.text.includes(text))

test('패널: 혼자 처리 중인 말을 취소하면 멈추고 취소됨으로 남으며, 다음 지시를 정상으로 받는다', async () => {
  const { a } = await setup()
  tell(a, '버튼 색 바꿔 주세요')
  init(a)
  const l = instructionOf(a, '버튼 색')!
  assert.deepEqual(staff(a).sent, [{ logId: l.id, isStarted: true }])
  const done = office.cancelSent(a, { logId: l.id })
  await flush()
  assert.equal(rt(a).interrupts, 1)
  rt(a).interrupted()
  assert.equal(await done, 'canceled')
  await settle()
  assert.equal(staff(a).status, 'idle')
  assert.equal(instructionOf(a, '버튼 색')?.isCanceled, true)
  assert.equal(staff(a).sent?.length ?? 0, 0)
  assert.equal(await office.cancelSent(a, { logId: l.id }), 'gone', '두 번 눌러도 다른 일을 건드리지 않는다')
  tell(a, '글자 크기 키워 주세요')
  assert.equal(staff(a).status, 'working')
  assert.match(rt(a).sent.at(-1)!, /글자 크기/)
})

test('끼어든 말만 취소하면 원래 하던 업무는 이어 간다', async () => {
  const { a, team } = await setup()
  const card = office.createTask({ title: '로그인 화면', detail: '', teamId: team })
  office.assignTask(card.id, a)
  init(a)
  void office.interrupt(a, '버튼부터 고쳐 주세요')
  await flush()
  rt(a).interrupted()
  await settle()
  init(a)
  const l = instructionOf(a, '버튼부터')!
  assert.ok(staff(a).sent?.some((x) => x.logId === l.id))
  const done = office.cancelSent(a, { logId: l.id })
  await flush()
  rt(a).interrupted()
  assert.equal(await done, 'canceled')
  await settle()
  assert.match(rt(a).sent.at(-1)!, /보낸 말 취소[\s\S]*버튼부터/)
  assert.equal(staff(a).status, 'working')
  assert.equal(office.snapshot().tasks.find((x) => x.id === card.id)?.status, 'doing')
  rt(a).result('로그인 화면을 고쳤습니다')
  await settle()
  assert.notEqual(office.snapshot().tasks.find((x) => x.id === card.id)?.status, 'doing', '원래 업무가 끝까지 간다')
})

test('단체방: 하던 일 끝나면 전할 말은 시작 전이라 말풍선째 회수된다', async () => {
  const { a, b, team } = await setup()
  tell(b, '먼저 하던 일')
  init(b)
  await office.sendChat('@최팀원 나중에 볼 것', undefined, team, 'wait')
  await settle()
  const m = mine('나중에 볼 것')!
  assert.deepEqual(staff(b).sent?.find((x) => x.chatId === m.id), { chatId: m.id, isStarted: false })
  assert.equal(await office.cancelSent(b, { chatId: m.id }), 'retracted')
  await settle()
  assert.equal(mine('나중에 볼 것'), undefined)
  assert.equal(rt(b).interrupts, 0, '하던 일은 끊지 않는다')
  assert.equal(staff(b).status, 'working')
  assert.equal(staff(a).status, 'idle')
})

test('단체방: 두 명에게 보낸 말은 한 명만 취소할 수 있고 다른 직원은 계속한다', async () => {
  const { a, b, team } = await setup()
  await office.sendChat('@정리드 @최팀원 둘 다 확인', undefined, team, 'wait')
  await settle()
  init(a)
  init(b)
  const m = mine('둘 다 확인')!
  const done = office.cancelSent(b, { chatId: m.id })
  await flush()
  rt(b).interrupted()
  assert.equal(await done, 'canceled')
  await settle()
  const d = mine('둘 다 확인')!.deliveries!
  assert.deepEqual([d.find((x) => x.staffId === b)?.state, d.find((x) => x.staffId === b)?.isStarted], ['canceled', true])
  assert.notEqual(d.find((x) => x.staffId === a)?.state, 'canceled')
  assert.equal(staff(a).status, 'working')
  assert.equal(rt(a).interrupts, 0)
})

test('단체방: 이미 끝난 말은 gone — 지금 하는 다른 일을 멈추지 않는다', async () => {
  const { b, team } = await setup()
  await office.sendChat('@최팀원 첫 번째', undefined, team, 'wait')
  await settle()
  init(b)
  rt(b).result('끝')
  await settle()
  const m = mine('첫 번째')!
  tell(b, '두 번째')
  init(b)
  assert.equal(await office.cancelSent(b, { chatId: m.id }), 'gone')
  assert.equal(rt(b).interrupts, 0)
  assert.equal(staff(b).status, 'working')
})

test('단계 카드: 목록이 바뀌면 같은 카드를 고치고, 끝나면 진행 표시가 멈춘다', async () => {
  const { a, team } = await setup()
  await office.sendChat('@정리드 화면 고치기', undefined, team, 'wait')
  await settle()
  init(a)
  steps(a, 'in_progress', 'pending', 'pending')
  steps(a, 'completed', 'in_progress', 'pending')
  const cards = chat().filter((m) => m.steps)
  assert.equal(cards.length, 1)
  assert.deepEqual(cards[0].steps!.items.map((x) => x.state), ['done', 'doing', 'todo'])
  assert.equal(cards[0].steps!.isLive, true)
  assert.equal(logs(a).filter((l) => l.steps).length, 1)
  rt(a).result('끝')
  await settle()
  assert.equal(chat().find((m) => m.steps)!.steps!.isLive, false)
  assert.equal(logs(a).find((l) => l.steps)!.steps!.isLive, false)
})

test('중지: 하는 일을 멈추고 단계 카드도 멈추며, 대화는 남고 다음 지시를 받는다', async () => {
  const { a, team } = await setup()
  await office.sendChat('@정리드 화면 고치기', undefined, team, 'wait')
  await settle()
  init(a)
  steps(a, 'completed', 'in_progress')
  const before = chat().length
  void office.interrupt(a)
  await flush()
  rt(a).interrupted()
  await settle()
  assert.equal(staff(a).status, 'idle')
  assert.equal(staff(a).approvals.length, 0)
  assert.equal(chat().find((m) => m.steps)!.steps!.isLive, false)
  assert.ok(chat().length >= before)
  tell(a, '다시 해 주세요')
  assert.equal(staff(a).status, 'working')
})

test('앱이 꺼지며 남은 진행 중 단계 카드는 다시 켤 때 멈춤으로 바뀐다', async () => {
  const { a, team } = await setup()
  await office.sendChat('@정리드 화면 고치기', undefined, team, 'wait')
  await settle()
  init(a)
  steps(a, 'in_progress', 'pending')
  db.settleLiveSteps()
  assert.equal(chat().find((m) => m.steps)!.steps!.isLive, false)
})

// ── 엔진의 회수 답이 늦을 때 ──

/** 회수 요청에 시험이 정한 때 답하는 엔진 */
function slowCancel(id: string) {
  const asks: { resolve(v: boolean): void; reject(e: Error): void }[] = []
  ;(rt(id) as unknown as { q: unknown }).q = { cancelAsyncMessage: () => new Promise<boolean>((resolve, reject) => asks.push({ resolve, reject })), close() {} }
  return asks
}
/** 먼저 하던 일 하나와, 엔진 줄에 선 말 하나 */
async function withQueued() {
  const { a } = await setup()
  tell(a, '먼저 하던 일')
  init(a)
  tell(a, '줄 선 말')
  const l = instructionOf(a, '줄 선 말')!
  assert.deepEqual(staff(a).sent?.find((x) => x.logId === l.id), { logId: l.id, isStarted: false })
  return { a, l, asks: slowCancel(a) }
}
const quickAnswer = async (run: () => Promise<void>) => {
  const before = stallTiming.cancelAnswerMs
  stallTiming.cancelAnswerMs = 20
  try {
    await run()
  } finally {
    stallTiming.cancelAnswerMs = before
  }
}

test('회수 답이 늦으면 unknown — 하던 일을 끊지 않고, 늦게 회수됐다고 오면 그때 말만 사라진다', () => quickAnswer(async () => {
  const { a, l, asks } = await withQueued()
  assert.equal(await office.cancelSent(a, { logId: l.id }), 'unknown')
  assert.equal(await office.cancelSent(a, { logId: l.id }), 'unknown', '다시 눌러도 같은 요청을 기다린다')
  assert.equal(asks.length, 1)
  assert.equal(rt(a).interrupts, 0)
  assert.ok(instructionOf(a, '줄 선 말'), '확인 전에는 화면에 남는다')
  asks[0].resolve(true)
  await settle()
  assert.equal(rt(a).interrupts, 0)
  assert.equal(staff(a).status, 'working')
  assert.equal(instructionOf(a, '줄 선 말'), undefined)
  assert.deepEqual(staff(a).sent?.map((x) => x.logId), [instructionOf(a, '먼저 하던 일')!.id])
  rt(a).result('끝')
  await settle()
  assert.equal(staff(a).status, 'idle', '회수한 말의 결과를 기다리며 멈춰 있지 않는다')
}))

test('회수 답이 늦게 "이미 처리 중"으로 오면 그때 그 말만 멈춘다', () => quickAnswer(async () => {
  const { a, l, asks } = await withQueued()
  assert.equal(await office.cancelSent(a, { logId: l.id }), 'unknown')
  assert.equal(rt(a).interrupts, 0)
  asks[0].resolve(false)
  await flush()
  assert.equal(rt(a).interrupts, 1)
  assert.equal(instructionOf(a, '줄 선 말')?.isCanceled, true)
}))

test('회수 요청이 실패하면 아무것도 끊지 않고 다시 누를 수 있다', async () => {
  const { a, l, asks } = await withQueued()
  const first = office.cancelSent(a, { logId: l.id })
  await flush()
  asks[0].reject(new Error('timeout'))
  assert.equal(await first, 'unknown')
  assert.equal(rt(a).interrupts, 0)
  const again = office.cancelSent(a, { logId: l.id })
  await flush()
  asks[1].resolve(true)
  assert.equal(await again, 'retracted')
  assert.equal(rt(a).interrupts, 0)
})

test('늦은 회수 답 전에 앞일이 끝났으면 손을 놓고 다음 지시를 받는다', () => quickAnswer(async () => {
  const { a, l, asks } = await withQueued()
  assert.equal(await office.cancelSent(a, { logId: l.id }), 'unknown')
  const head = (rt(a) as unknown as { pending: { head: string } }).pending.head
  rt(a).sdk({ type: 'result', subtype: 'success', is_error: false, result: '끝', num_turns: 1, total_cost_usd: 0, modelUsage: {}, user_message_uuids: [head] })
  await settle()
  asks[0].resolve(true)
  await settle()
  assert.equal(rt(a).interrupts, 0)
  assert.equal(staff(a).status, 'idle')
  tell(a, '새 지시')
  assert.equal(staff(a).status, 'working')
}))

test('단계 카드: 다른 방에서 끼어들면 앞 카드는 닫히고 새 지시의 방에 새 카드가 생긴다', async () => {
  const { a, team } = await setup()
  await office.sendChat('@정리드 화면 고치기', undefined, team, 'wait')
  await settle()
  init(a)
  steps(a, 'completed', 'in_progress')
  const old = chat().find((m) => m.steps)!
  assert.equal(old.room, team)
  await office.sendChat('@정리드 급한 문구부터', undefined, undefined, 'now')
  await flush()
  assert.equal(chat().find((m) => m.id === old.id)!.steps!.isLive, false, '끼어들면 앞 카드가 바로 닫힌다')
  rt(a).interrupted()
  await settle()
  init(a)
  steps(a, 'in_progress', 'pending', 'pending')
  steps(a, 'completed', 'in_progress', 'pending')
  const cards = chat().filter((m) => m.steps)
  assert.equal(cards.length, 2, '같은 처리 안에서는 한 장을 고친다')
  assert.deepEqual(cards.find((m) => m.id === old.id)!.steps, { ...old.steps!, isLive: false }, '앞 카드 내용은 덮이지 않는다')
  const fresh = cards.find((m) => m.id !== old.id)!
  assert.equal(fresh.room ?? undefined, mine('급한 문구부터')!.room ?? undefined)
  assert.equal(fresh.steps!.isLive, true)
  rt(a).result('끝')
  await settle()
  assert.ok(chat().filter((m) => m.steps).every((m) => !m.steps!.isLive))
})

// ── 비서 ──

interface FakeRun { prompt: string; push(e: unknown): void; end(): void; closed: boolean }
function secretarySetup() {
  const runs: FakeRun[] = []
  ;(aiBackend() as unknown as { secretary(o: { prompt: string }): unknown }).secretary = ({ prompt }) => {
    const items: unknown[] = []
    let wake: (() => void) | null = null
    let isEnd = false
    const run: FakeRun = {
      prompt,
      closed: false,
      push: (e) => (items.push(e), wake?.()),
      end: () => ((isEnd = true), wake?.()),
    }
    runs.push(run)
    return {
      events: (async function* () {
        for (;;) {
          while (items.length) yield items.shift()
          if (isEnd) return
          await new Promise<void>((r) => (wake = r))
        }
      })(),
      close: () => ((run.closed = true), run.end()),
    }
  }
  const sec = new Secretary(office, () => ({}) as never)
  return { sec, runs, state: () => sec.state() as SecretaryState }
}
const idOf = (s: SecretaryState, text: string) => s.messages.find((m) => m.role === 'me' && m.text === text)?.id ?? -1

test('비서: 답하는 질문을 취소하면 멈추고 취소됨, 기다리던 다음 질문에 바로 답한다', async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('첫 질문')
  await flush()
  sec.ask('둘째 질문')
  const first = idOf(state(), '첫 질문')
  assert.equal(state().answering, first)
  assert.equal(sec.cancelAsk(first), 'canceled')
  await settle()
  assert.equal(runs[0].closed, true)
  assert.equal(state().messages.find((m) => m.id === first)?.isCanceled, true)
  assert.equal(runs.length, 2, '다음 질문은 한 번만 시작한다')
  assert.equal(state().answering, idOf(state(), '둘째 질문'))
  assert.doesNotMatch(runs[1].prompt, /첫 질문/, '취소한 질문은 앞 대화로 넘기지 않는다')
  assert.equal(sec.cancelAsk(first), 'gone')
  assert.equal(state().isBusy, true)
  sec.stop()
})

test('비서: 막 시작한 순간 취소해도 답을 시작하지 않고, 기다리는 질문 취소는 말풍선째 빠진다', async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('바로 취소')
  sec.ask('기다리는 질문')
  const waiting = idOf(state(), '기다리는 질문')
  assert.equal(sec.cancelAsk(waiting), 'retracted')
  assert.equal(idOf(state(), '기다리는 질문'), -1)
  assert.equal(sec.cancelAsk(idOf(state(), '바로 취소')), 'canceled')
  await settle()
  assert.equal(runs.length, 0)
  assert.equal(state().isBusy, false)
  sec.stop()
})

test('비서: 중지하면 대화는 남고 단계 카드가 멈추며 다음 질문에 답한다', async () => {
  const { sec, runs, state } = secretarySetup()
  assert.equal(sec.stopAnswer(), false, '쉬는 중에는 아무 일도 없다')
  sec.ask('긴 질문')
  await flush()
  ;(sec as unknown as { showSteps(x: unknown): boolean }).showSteps({ steps: [{ text: '찾기', status: 'doing' }, { text: '정리', status: 'todo' }] })
  assert.equal(state().messages.find((m) => m.steps)?.steps?.isLive, true)
  assert.equal(sec.stopAnswer(), true)
  await settle()
  assert.equal(runs[0].closed, true)
  assert.equal(state().isBusy, false)
  assert.equal(state().messages.find((m) => m.steps)?.steps?.isLive, false)
  assert.ok(idOf(state(), '긴 질문') > 0, '대화가 지워지지 않는다')
  sec.ask('다음 질문')
  await flush()
  assert.equal(runs.length, 2)
  assert.equal(state().isBusy, true)
  sec.stop()
})

test('비서: 취소·중지한 뒤 온 결과는 답을 올리지 않고 사용량만 한 번 남긴다', async () => {
  const { sec, runs, state } = secretarySetup()
  const late = { type: 'result', subtype: 'error', costUsd: 0.02, tokensIn: 100, tokensOut: 7 }
  for (const [i, stop] of [() => sec.cancelAsk(idOf(state(), '질문 0')), () => sec.stopAnswer()].entries()) {
    sec.ask(`질문 ${i}`)
    await flush()
    // close 뒤에도 이미 나온 결과는 온다
    runs[i].push({ type: 'text', text: '늦은 답' })
    runs[i].push(late)
    runs[i].push(late)
    stop()
    await settle()
    assert.equal(state().usageTodayTokens, 107 * (i + 1))
    assert.ok(!state().messages.some((m) => m.text === '늦은 답' || m.isError))
  }
  sec.stop()
})

test("비서 '지금 끼어들기': 하던 답을 멈추고 먼저 답하며, 기다리던 질문은 그 뒤에 그대로. 끊긴 답의 사용량은 한 번", async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('첫 질문')
  await flush()
  // 줄이 꽉 차도(3개) 끼어들기는 받는다
  for (const q of ['둘째 질문', '셋째 질문', '넷째 질문']) assert.equal(sec.ask(q).ok, true)
  assert.deepEqual(sec.ask('넘치는 질문'), { ok: false, reason: 'full' })
  const late = { type: 'result', subtype: 'error', costUsd: 0.02, tokensIn: 100, tokensOut: 7 }
  runs[0].push({ type: 'text', text: '늦은 답' })
  runs[0].push(late)
  runs[0].push(late)
  const before = state().usageTodayTokens
  assert.equal(sec.ask('급한 질문', undefined, 'now').ok, true)
  await settle()
  assert.equal(runs[0].closed, true)
  assert.equal(runs.length, 2, '끼어든 질문만 시작한다')
  assert.match(runs[1].prompt, /대표의 새 질문: 급한 질문/)
  assert.doesNotMatch(runs[1].prompt, /둘째 질문|늦은 답/, '기다리는 질문은 앞 대화로 넘기지 않는다')
  assert.equal(state().answering, idOf(state(), '급한 질문'))
  assert.equal(state().usageTodayTokens - before, 107)
  assert.deepEqual(state().queued, ['둘째 질문', '셋째 질문', '넷째 질문'].map((q) => idOf(state(), q)))
  assert.equal(state().messages.find((m) => m.text === '첫 질문')?.isCanceled, undefined, '끊긴 질문은 대화에 그대로 남는다')
  // 끼어든 답이 끝나면 기다리던 질문으로 — 방금 한 답은 앞 대화에 들어간다
  runs[1].push({ type: 'text', text: '급한 답' })
  runs[1].push({ type: 'result', subtype: 'success', costUsd: 0, tokensIn: 1, tokensOut: 1 })
  runs[1].end()
  await settle()
  assert.equal(runs.length, 3)
  assert.match(runs[2].prompt, /대표의 새 질문: 둘째 질문/)
  assert.match(runs[2].prompt, /급한 답/)
  sec.stop()
})

test("비서 '지금 끼어들기': 막 시작한 순간·연달아 눌러도 마지막 말에만 답하고, 쉬는 중이면 그냥 보낸다", async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('쉬는 중 질문', undefined, 'now')
  assert.ok(!state().messages.some((m) => m.role === 'notice'), '멈춘 답이 없으면 안내도 없다')
  sec.ask('급한 하나', undefined, 'now')
  sec.ask('급한 둘', undefined, 'now')
  await settle()
  assert.equal(runs.length, 1)
  assert.match(runs[0].prompt, /대표의 새 질문: 급한 둘/)
  assert.equal(state().answering, idOf(state(), '급한 둘'))
  sec.stop()
})

test('비서: 닫은 뒤 온 오류 결과도 다른 AI로 넘어가지 않고 사용량이 전해진다', async () => {
  const used: string[] = []
  let push = (_e: unknown) => {}
  const engine = (name: string) => ({
    secretary: () => {
      used.push(name)
      return { events: (async function* () { yield await new Promise((r) => (push = r)) })(), close() {} }
    },
  })
  const run = new FallbackBackend((() => ['claude', 'codex']) as never, ((p: string) => engine(p)) as never).secretary({} as never)
  const got: unknown[] = []
  const done = (async () => { for await (const e of run.events) got.push(e) })()
  await flush()
  run.close()
  const result = { type: 'result', subtype: 'error', costUsd: 0.01, tokensIn: 5, tokensOut: 1 }
  push(result)
  await done
  assert.deepEqual([used, got], [['claude'], [result]])
})
