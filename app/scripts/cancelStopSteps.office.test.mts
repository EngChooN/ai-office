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
const { chatSteps, logSteps } = await import('../src/shared/stepsView.ts')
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

/** 회수 답을 기다리는 사이 세션이 닫히고, 줄 선 말이 새 번호로 새 세션에 넘어갔다 */
async function sessionSwapped() {
  const { a, l, asks: old } = await withQueued()
  const run = rt(a) as unknown as { inbox: { uuid: string }[]; closeKeepingQueued(): void; start(): void }
  const canceled = office.cancelSent(a, { logId: l.id })
  await flush()
  run.closeKeepingQueued()
  run.start()
  // 앞에 다른 지시가 있어 새 세션에서도 이 말은 줄 서 있다
  const uuid = run.inbox[0].uuid
  run.inbox = []
  ;(run as unknown as { pending: { replace(ids: string[]): void } }).pending.replace(['앞 지시', uuid])
  const asked: string[] = []
  const answers: ((v: boolean) => void)[] = []
  ;(run as unknown as { q: unknown }).q = { cancelAsyncMessage: (id: string) => (asked.push(id), new Promise<boolean>((r) => answers.push(r))), close() {} }
  return { a, old, canceled, uuid, asked, answers }
}

for (const [name, late] of [['성공', true], ['실패', false]] as const)
  test(`회수 답을 기다리는 사이 세션이 바뀌면 옛 세션의 늦은 ${name} 답은 버리고 새 번호로 다시 확인한다`, async () => {
    const { a, old, canceled, uuid, asked, answers } = await sessionSwapped()
    old[0].resolve(late)
    await flush()
    assert.deepEqual(asked, [uuid], '새 세션에 새 번호로 묻는다')
    assert.ok(instructionOf(a, '줄 선 말'), '새 세션이 답하기 전에는 지우지 않는다')
    assert.equal(rt(a).interrupts, 0, '옛 답으로 하던 일을 끊지 않는다')
    answers[0](true)
    assert.equal(await canceled, 'retracted')
    assert.equal(instructionOf(a, '줄 선 말'), undefined)
    assert.equal(rt(a).interrupts, 0)
  })

test('세션이 바뀐 뒤 새 세션이 이미 그 말을 처리 중이면 회수가 아니라 멈춘다', async () => {
  const { a, old, canceled, answers } = await sessionSwapped()
  old[0].resolve(true)
  await flush()
  answers[0](false)
  await flush()
  assert.equal(rt(a).interrupts, 1)
  assert.equal(await canceled, 'canceled')
  assert.equal(instructionOf(a, '줄 선 말')?.isCanceled, true, '지우지 않고 취소됨으로 남긴다')
})

/** 단체방·직원 패널이 실제로 그리는 순서: 글, 그다음 맨 아래 진행 중 카드 */
const roomView = (room: string) => {
  const { rows, live } = chatSteps(chat().filter((m) => (m.room ?? '') === room && (!m.threadOnly || m.steps)), office.snapshot().staff, { room }, (m) => m, (m, ts) => ({ ...m, ts }), (m) => m.ts)
  return [...rows, ...live]
}
const panelView = (id: string) => {
  const { rows, live } = logSteps(logs(id), staff(id))
  return live ? [...rows, live] : [...rows]
}
const stepsIn = (list: readonly { steps?: { items: { text: string; state: string }[]; isLive: boolean } }[]) => list.flatMap((x) => (x.steps ? [x.steps] : []))
/** 두 화면에 카드가 하나씩, 같은 내용으로, (진행 중이면) 맨 아래에 있는지 */
function assertSameCard(id: string, room: string, states: string[], isLive: boolean) {
  for (const [where, list] of [['단체방', roomView(room)], ['직원 패널', panelView(id)]] as const) {
    const cards = stepsIn(list)
    assert.equal(cards.length, 1, `${where}: 카드는 하나`)
    assert.deepEqual([cards[0].items.map((x) => x.state), cards[0].isLive], [states, isLive], where)
    if (isLive) assert.ok(list.at(-1)!.steps, `${where}: 진행 중이면 맨 아래`)
  }
}
const steer = async (lead: string, name: string, id: string, text: string) => {
  ;(office as unknown as { delegateFrom(a: string, b: string, c: string, d: string): string }).delegateFrom(lead, name, text, 'continue')
  await flush()
  rt(id).interrupted()
  await settle()
  init(id)
}

test('단계 카드: 리더가 같은 일에 두 번 끼어들어도 단체방과 직원 패널에 같은 최신 카드 하나가 맨 아래에 있다', async () => {
  const { a, b, team } = await setup()
  const card = office.createTask({ title: '브라우저 속도', detail: '', teamId: team })
  office.assignTask(card.id, b)
  init(b)
  steps(b, 'in_progress', 'pending')
  assertSameCard(b, team, ['doing', 'todo'], true)
  await steer(a, '최팀원', b, '탭바도 넣어 주세요')
  assertSameCard(b, team, ['doing', 'todo'], true) // 새 목록이 오기 전에도 멈춤으로 보이지 않는다
  steps(b, 'completed', 'in_progress', 'pending')
  assertSameCard(b, team, ['done', 'doing', 'todo'], true)
  await steer(a, '최팀원', b, '닫기 버튼도 넣어 주세요')
  steps(b, 'completed', 'completed', 'in_progress', 'pending')
  await office.sendChat('@정리드 잘 되고 있나요', undefined, team, 'wait')
  await settle()
  assertSameCard(b, team, ['done', 'done', 'doing', 'todo'], true)
  rt(b).result('다 고쳤습니다')
  await settle()
  assertSameCard(b, team, ['done', 'done', 'doing', 'todo'], false)
})

test('단계 카드: 대표 말로 리더에게 새 업무 카드가 생긴 뒤 끼어들어도 팀원의 카드는 하던 업무 하나로 이어진다', async () => {
  const { a, b, team } = await setup()
  const card = office.createTask({ title: '브라우저 속도', detail: '', teamId: team })
  office.assignTask(card.id, b)
  init(b)
  steps(b, 'in_progress', 'pending')
  await office.sendChat('@정리드 탭바도 넣어 줘', undefined, team, 'wait')
  await settle()
  init(a)
  ;(office as unknown as { cardForChatWork(id: string): void }).cardForChatWork(a)
  assert.ok(office.snapshot().tasks.some((x) => x.assigneeId === a), '리더 카드가 따로 생긴 상황')
  await steer(a, '최팀원', b, '탭바도 넣어 주세요')
  steps(b, 'completed', 'in_progress', 'pending')
  assert.equal(chat().filter((m) => m.steps).length, 1)
  assertSameCard(b, team, ['done', 'doing', 'todo'], true)
})

test('단계 카드: 중지한 뒤 같은 업무를 다시 시키면 저장된 두 장 중 새 카드만 보인다', async () => {
  const { b, team } = await setup()
  const card = office.createTask({ title: '로그인 화면', detail: '', teamId: team })
  office.assignTask(card.id, b)
  init(b)
  steps(b, 'in_progress', 'pending')
  void office.interrupt(b)
  await flush()
  rt(b).interrupted()
  await settle()
  assertSameCard(b, team, ['doing', 'todo'], false)
  office.assignTask(card.id, b)
  init(b)
  steps(b, 'completed', 'in_progress')
  assert.equal(chat().filter((m) => m.steps).length, 2, '기록은 지우지 않는다')
  assertSameCard(b, team, ['done', 'doing'], true)
})

test('단계 카드: 여러 직원이 하는 중이면 단체방 맨 아래에 모두 모인다', async () => {
  const { a, b, team } = await setup()
  await office.sendChat('@정리드 @최팀원 둘 다 확인', undefined, team, 'wait')
  await settle()
  init(a)
  init(b)
  steps(a, 'in_progress')
  steps(b, 'in_progress', 'pending')
  rt(a).sdk({ type: 'assistant', message: { content: [{ type: 'text', text: '보고 있습니다' }] } })
  await settle()
  assert.deepEqual(roomView(team).slice(-2).map((m) => [m.from, Boolean(m.steps)]), [[a, true], [b, true]])
  assert.equal(stepsIn(roomView(team)).length, 2)
})

test('단계 카드: 카드 뒤로 글이 많이 쌓이면 새로 올려, 최근 기록만 불러와도 끝난 카드가 보인다', async () => {
  const { b, team } = await setup()
  const card = office.createTask({ title: '긴 일', detail: '', teamId: team })
  office.assignTask(card.id, b)
  init(b)
  steps(b, 'in_progress', 'pending')
  const first = chat().find((m) => m.steps)!.id
  for (let i = 0; i < 101; i++) db.insertLog(b, 'tool', `도구 ${i}`)
  steps(b, 'completed', 'in_progress')
  const cards = chat().filter((m) => m.steps)
  assert.deepEqual(cards.map((m) => [m.id === first, m.steps!.isLive]), [[true, false], [false, true]])
  assertSameCard(b, team, ['done', 'doing'], true)
})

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

const done = { type: 'result', subtype: 'success', costUsd: 0, tokensIn: 1, tokensOut: 1 }
const byText = (s: SecretaryState, text: string) => s.messages.find((m) => m.role === 'me' && m.text === text)

test('비서: 연달아 끼어들어 답 없이 밀려난 말은 표시만 남고 다음 답·요약에 들어가지 않는다 (앱을 다시 켜도)', async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('첫 질문')
  await flush()
  for (const q of ['밀린 하나', '밀린 둘', '마지막 말']) sec.ask(q, undefined, 'now')
  await settle()
  for (const q of ['첫 질문', '밀린 하나', '밀린 둘']) assert.equal(byText(state(), q)?.stopped, 'none', q)
  assert.equal(byText(state(), '마지막 말')?.stopped, undefined)
  assert.doesNotMatch(runs.at(-1)!.prompt, /첫 질문|밀린/)
  runs.at(-1)!.push({ type: 'text', text: '마지막 답' })
  runs.at(-1)!.push(done)
  runs.at(-1)!.end()
  await settle()
  sec.stop()

  const again = secretarySetup()
  assert.equal(byText(again.state(), '밀린 하나')?.stopped, 'none')
  again.sec.ask('다시 켠 뒤 질문')
  await flush()
  assert.match(again.runs[0].prompt, /마지막 답/)
  assert.doesNotMatch(again.runs[0].prompt, /첫 질문|밀린/)
  // 요약도 같은 앞 대화(prior)에서 고른다
  const prior = (again.sec as unknown as { prior(): { text: string }[] }).prior()
  assert.deepEqual(prior.map((m) => m.text), ['마지막 말', '마지막 답'])
  again.sec.stop()
})

test('비서: 답하던 중 끼어들면 답한 데까지는 멈춘 말로 적어 참고하고, 다 답한 뒤면 표시하지 않는다', async () => {
  const { sec, runs, state } = secretarySetup()
  sec.ask('반쯤 답한 질문')
  await flush()
  runs[0].push({ type: 'text', text: '앞부분 답' })
  await flush()
  sec.ask('끼어든 말', undefined, 'now')
  await settle()
  assert.equal(byText(state(), '반쯤 답한 질문')?.stopped, 'partial')
  assert.match(runs[1].prompt, /반쯤 답한 질문 \(대표가 끼어들어 답을 멈춘 말[^\n]*\n[^\n]*앞부분 답/)
  runs[1].push({ type: 'text', text: '다 한 답' })
  runs[1].push(done)
  await flush()
  sec.ask('또 끼어든 말', undefined, 'now')
  await settle()
  assert.equal(byText(state(), '끼어든 말')?.stopped, undefined)
  sec.stop()
})

/** 한도에 걸려 멈춘 뒤 [이어서 하기]로 다시 시작한 비서 */
async function resumed() {
  const s = secretarySetup()
  const tool = (name: string) => ({ type: 'tool', name: `mcp__secretary__${name}`, input: {} })
  s.sec.ask('팀별로 정리해 줘')
  await flush()
  s.runs[0].push(tool('overview'))
  s.runs[0].push({ ...done, subtype: 'max_turns' })
  s.runs[0].end()
  await settle()
  const lastNotice = () => s.state().messages.filter((m) => m.role === 'notice').at(-1)!
  const press = async () => {
    assert.deepEqual(s.sec.resume(lastNotice().id), { ok: true })
    await flush()
  }
  await press()
  const inner = s.sec as unknown as {
    showSteps(x: unknown): boolean
    add(m: unknown): void
    desk: { propose(x: unknown): { card: { id: string; status: string } } }
  }
  // 지금 값과 같거나 빈 설정은 카드가 되지 않으므로 매번 다른 값으로
  let budget = 700
  const card = (title: string) => {
    const r = inner.desk.propose({ title, steps: [{ method: 'updateSettings', args: [{ monthlyBudgetUsd: ++budget }] }] })
    assert.ok(r.card, JSON.stringify(r))
    inner.add({ role: 'secretary', text: '', card: r.card })
    return r.card
  }
  return { ...s, tool, lastNotice, press, inner, card }
}

test('비서: 시작한 이어 하기에 끼어들면 한 일·닫은 카드·남은 일을 알리고, 다시 이어 하면 한 일은 되풀이하지 않는다', async () => {
  const { sec, runs, state, tool, lastNotice, press, inner, card } = await resumed()
  runs[1].push(tool('propose'))
  await flush()
  const ran = card('이미 실행한 카드')
  sec.cancel(ran.id) // 대표가 이미 처리한 카드 (대기 중이 아님)
  card('못 누른 카드')
  inner.showSteps({ steps: [{ text: '조회', status: 'done' }, { text: '표로 정리', status: 'doing' }, { text: '보고', status: 'todo' }] })
  sec.ask('급한 말', undefined, 'now')
  await settle()
  const n = lastNotice()
  assert.match(n.text, /사무실 조회 1번 · 확인 카드 만들기 1번 했어요/)
  assert.match(n.text, /실행되지 않았어요: 못 누른 카드/)
  assert.match(n.text, /남은 일: 표로 정리 · 보고/)
  assert.deepEqual([n.resume?.cards, n.resume?.closed, n.resume?.round], [['이미 실행한 카드'], ['못 누른 카드'], 2])
  assert.match(runs[2].prompt, /대표의 새 질문: 급한 말/)
  runs[2].push({ type: 'text', text: '급한 답' })
  runs[2].push(done)
  runs[2].end()
  await settle()
  assert.equal(state().isBusy, false)
  await press()
  assert.match(runs[3].prompt, /이미 만든 확인 카드: "이미 실행한 카드" — 같은 카드를 다시 만들지 않습니다/)
  assert.match(runs[3].prompt, /닫혀서 실행되지 않은 확인 카드: "못 누른 카드"/)
  assert.match(runs[3].prompt, /끝나지 않은 단계: 표로 정리 · 보고/)
  // 이어 하기를 다 썼으면 버튼 없이 안내만
  runs[3].push({ type: 'text', text: '이어서 볼게요' })
  await flush()
  assert.equal(sec.stopAnswer(), true)
  await settle()
  assert.equal(lastNotice().resume, undefined)
  assert.match(lastNotice().text, /남은 일: 팀별로 정리해 줘\n남은 일은 나눠서/)
  sec.stop()
})

test('비서: 시작한 이어 하기를 중지해도 안내와 버튼이 남고, 시작 전이면 원래 버튼이 그대로다', async () => {
  const { sec, runs, state, lastNotice, press } = await resumed()
  const first = state().messages.find((m) => m.resume)!
  assert.equal(sec.stopAnswer(), true)
  await settle()
  assert.equal(state().messages.find((m) => m.id === first.id)?.resume?.used, undefined)
  assert.equal(lastNotice().resume, undefined, '시작 전에 멈추면 일반 안내만')
  assert.deepEqual(sec.resume(first.id), { ok: true })
  await flush()
  runs.at(-1)!.push({ type: 'text', text: '이어서 볼게요' })
  await flush()
  sec.stopAnswer()
  await settle()
  assert.match(lastNotice().text, /지금까지 사무실 조회 1번 했어요\.\n남은 일: 팀별로 정리해 줘/)
  await press()
  assert.match(runs.at(-1)!.prompt, /대표의 중지나 끼어들기로 중간에 멈췄습니다/)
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
