// 업무 대화방 (docs/specs/task-thread.md) 앱 뒤쪽 처리: '받는 업무' 지정·보내기 전 묻기·업무별 글·안 읽은 수·끝난 업무 다시 열기·분류 도구 충돌을 실제 Office로 확인한다
// taskRequests.office.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'task-thread-'))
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
const { t } = await import('../src/shared/i18n/index.ts')
const db = await import('../src/main/db.ts')
const { pendingQueue } = await import('../src/shared/todayQueue.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
const { pickFields } = await import('../src/main/remote/v2.ts')
type Task = import('../src/shared/types.ts').Task
type ChatReservationInput = import('../src/shared/types.ts').ChatReservationInput

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1]) {
    super.send(text, attachments)
    this.sent.push(text)
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
  init() {
    this.sdk({ type: 'system', subtype: 'init', session_id: `s-${Math.random()}`, terminal_slash_commands: [] })
  }
  result(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const runtimes = new Map<string, FakeClaude>()
let lastRuntime: FakeClaude | null = null
const effectAsks: Promise<unknown>[] = []
const effectAsk = () => {
  const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
  effectAsks.push(p)
  return p
}

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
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
  await Promise.allSettled(effectAsks.splice(0))
  await settle()
})

/** office 안쪽 (시험에서만 직접 부른다) */
type Priv = {
  tasks: Map<string, Task>
  waitingMsgs: { list(id: string): { text: string }[] }
  cardForChatWork(id: string): void
  delegateFrom(l: string, m: string, i: string): string
  checkRequest(staffId: string, requestId: string, state: 'done' | 'skipped' | 'doing', note?: string): string
  classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new' | 'question'): string
  attachToTask(staffId: string, taskId: string, chatId: number): string
  postMidReply(staffId: string, text: string): void
  addApproval(a: Record<string, unknown>): void
  cancelLinkedRequest(staffId: string, origin: Record<string, unknown>): void
  postReports(staffId: string, name: string, summary: string, short: string, origins: Record<string, unknown>[], rooms: string[], reportTaskId: string | undefined, isAutoCheckTurn: boolean): void
}
const priv = () => office as unknown as Priv

function hire(name: string, teamId: string | null) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: teamId as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const snap = () => office.snapshot()
const card = (id: string) => snap().tasks.find((x) => x.id === id)
const chat = (id: number) => db.getChat(id)
const chatIdOf = (text: string) => db.recentChat(300).filter((m) => m.from === 'me' && m.text === text).at(-1)!.id
const delivery = (chatId: number, staffId: string) => chat(chatId)?.deliveries?.find((d) => d.staffId === staffId)
const waiting = (id: string) => priv().waitingMsgs.list(id)
const reqOfChat = (taskId: string, chatId: number) => card(taskId)?.requests?.find((r) => r.chatId === chatId)
const DAY = 24 * 60 * 60 * 1000

let teamSeq = 0
/** 리더 a와 팀원 b·c, 대표가 팀 방에서 리더에게 지시 → 리더가 일을 시작해 대화 지시 카드가 생긴 상태 */
async function start(text = '@정리드 로그인 화면 고쳐 주세요') {
  const team = office.createTeam(`팀${++teamSeq}`, '#888')
  const a = hire('정리드', team.id)
  const b = hire('최팀원', team.id)
  const c = hire('박팀원', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  office.sendChat(text, [], team.id)
  await flush()
  rt(a).init()
  await flush()
  const chatId = chatIdOf(text)
  priv().cardForChatWork(a)
  const id = snap().tasks.find((x) => x.fromChat?.chatId === chatId)?.id
  assert.ok(id, '대화 지시 카드가 생긴다')
  return { team, a, b, c, chatId, id }
}
/** 일하는 리더에게 대표가 같은 방에서 한 마디 더 (앱 대화방 대기 방식) */
async function sayMore(teamId: string, text = '@정리드 버튼도 파랗게 해 주세요') {
  office.sendChat(text, [], teamId, 'wait')
  await flush()
  return chatIdOf(text)
}
/** 끝난 시각을 과거로 (history 'done' at · updatedAt) */
function ageDone(id: string, ms: number) {
  const cur = priv().tasks.get(id)!
  const at = Date.now() - ms
  assert.ok(cur.history?.some((h) => h.state === 'done'), '완료 기록이 있어야 한다')
  const next: Task = { ...cur, updatedAt: at, history: (cur.history ?? []).map((h) => (h.state === 'done' ? { ...h, at } : h)) }
  priv().tasks.set(id, next)
  db.upsertTask(next)
}

// ── 1. 대표가 겪은 경우: 진행 중 업무 1개일 때 새 일 ──

test('진행 중 업무가 1개여도 보내기 전에 받는 업무가 보이고, 새 일을 고르면 기존 업무에 붙지 않는다', async () => {
  const { team, a, id } = await start()
  const text = '@정리드 메모 기능을 만들어 주세요'
  const pv = office.previewChatTarget(text, team.id)
  assert.equal(pv.show, true, '업무가 1개여도 표시')
  assert.equal(pv.recipientId, a)
  assert.deepEqual(pv.target, { kind: 'task', taskId: id }, '앱이 고른 값')
  assert.equal(pv.source, 'working')
  assert.ok(pv.candidates.some((c) => c.taskId === id && c.group === 'active' && c.isPicked))
  const before = card(id)?.requests?.length
  office.sendChat(text, [], team.id, 'wait', undefined, undefined, { kind: 'new' })
  await flush()
  const cid = chatIdOf(text)
  assert.equal(card(id)?.requests?.length, before, '기존 업무에 요청이 붙지 않는다')
  assert.equal(chat(cid)?.linkedTask, undefined)
  assert.deepEqual(chat(cid)?.taskRoute, { kind: 'new' }, '고른 값은 따로 남는다')
  const held = waiting(a)
  assert.equal(held.length, 1)
  assert.ok(!held[0].text.includes('attach_to_task'), '붙이기 안내를 빼고')
  assert.ok(held[0].text.includes(t('staff.msg.chatPlanFirst', { chatId: cid })), '새 일은 계획부터 안내')
})

test('기록 안 함: 업무에도 안 붙고 계획 안내도 없다. 업무를 지정하면 짐작 규칙보다 우선한다', async () => {
  const { team, a, id } = await start()
  office.sendChat('@정리드 잠깐 물어볼게요', [], team.id, 'wait', undefined, undefined, { kind: 'none' })
  await flush()
  const none = chatIdOf('@정리드 잠깐 물어볼게요')
  assert.equal(chat(none)?.linkedTask, undefined)
  assert.equal(chat(none)?.taskRoute?.kind, 'none')
  assert.ok(!waiting(a)[0].text.includes(t('staff.msg.chatPlanFirst', { chatId: none })))
  assert.equal(card(id)?.requests?.length, 1)
  // 지정한 업무는 일하는 중인 다른 업무보다 우선 (업무 2개)
  const other = priv().tasks.get(id)!
  const second: Task = { ...other, id: 'second-task', title: '두 번째 업무', fromChat: undefined, requests: undefined, plan: undefined, updatedAt: Date.now() - 1000 }
  priv().tasks.set(second.id, second)
  db.upsertTask(second)
  office.sendChat('@정리드 두 번째 건 말이에요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: 'second-task' })
  await flush()
  const c2 = chatIdOf('@정리드 두 번째 건 말이에요')
  assert.equal(chat(c2)?.linkedTask?.taskId, 'second-task')
  assert.equal(card(id)?.requests?.length, 1, '하던 업무에는 붙지 않는다')
  assert.equal(waiting(a).length, 2)
  assert.ok(!waiting(a)[1].text.includes('attach_to_task'))
})

// ── 2. 업무 2개 동시 진행: 대화방 글이 섞이지 않는다 ──

test('업무 2개가 함께 진행돼도 각 업무 대화방의 글이 섞이지 않고, 업무 대화방 말은 단체방에서 숨는다', async () => {
  const { team, a, id } = await start()
  const base = priv().tasks.get(id)!
  const second: Task = { ...base, id: 'task-two', title: '두 번째 업무', fromChat: undefined, requests: undefined, plan: undefined, updatedAt: Date.now() - 1000 }
  priv().tasks.set(second.id, second)
  db.upsertTask(second)
  office.sendChat('첫 업무 얘기', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  office.sendChat('두 번째 업무 얘기', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: 'task-two', inThread: true })
  await flush()
  const one = chatIdOf('첫 업무 얘기')
  const two = chatIdOf('두 번째 업무 얘기')
  assert.equal(chat(one)?.threadOnly, true)
  assert.equal(chat(one)?.room, team.id)
  assert.equal(chat(one)?.linkedTask?.taskId, id)
  assert.equal(chat(two)?.linkedTask?.taskId, 'task-two')
  // 받는 직원: 부르는 사람이 없으면 업무의 리더 (둘 다 정리드)
  assert.equal(chat(one)?.deliveries?.[0]?.staffId, a)
  const threadOne = office.taskThread(id)
  const threadTwo = office.taskThread('task-two')
  assert.ok(threadOne.messages.some((m) => m.id === one))
  assert.ok(!threadOne.messages.some((m) => m.id === two), '첫 업무 대화방에 두 번째 말이 없다')
  assert.ok(threadTwo.messages.some((m) => m.id === two) && !threadTwo.messages.some((m) => m.id === one))
  assert.equal(threadOne.task?.assigneeId, a)
  // 단체방(방 글 목록)에서는 업무 대화방에서 한 말이 숨는 표시가 붙어 있다
  assert.ok(db.recentChat(300).filter((m) => m.id === one || m.id === two).every((m) => m.threadOnly))
})

// ── 3. 예약된 말: 지정값을 끝까지 ──

test('예약한 말은 만들 때 보인 받는 업무를 보낼 때도 그대로 쓰고, 그 업무가 3일 넘게 끝났으면 새 일로 보낸다', async () => {
  const { team, id } = await start()
  office.saveChatReservation({ id: 'res-1', kind: 'once', text: '예약 말 하나', room: team.id, at: Date.now() + 60_000, enabled: true, taskTarget: { kind: 'task', taskId: id } })
  office.saveChatReservation({ id: 'res-2', kind: 'once', text: '예약 말 둘', room: team.id, at: Date.now() + 60_000, enabled: true, taskTarget: { kind: 'new' } })
  office.chatReservationAction('res-1', 'send')
  office.chatReservationAction('res-2', 'send')
  await flush()
  const r1 = chat(chatIdOf('예약 말 하나'))
  const r2 = chat(chatIdOf('예약 말 둘'))
  assert.equal(r1?.linkedTask?.taskId, id)
  assert.equal(r1?.scheduled?.reservationId, 'res-1')
  assert.equal(r2?.taskRoute?.kind, 'new')
  assert.equal(r2?.linkedTask, undefined)
  // 끝난 지 3일 넘은 업무를 가리킨 예약은 새 일
  const old = priv().tasks.get(id)!
  const next: Task = { ...old, status: 'done', updatedAt: Date.now() - 4 * DAY, history: [...(old.history ?? []), { state: 'done', at: Date.now() - 4 * DAY }] as Task['history'] }
  priv().tasks.set(id, next)
  db.upsertTask(next)
  office.saveChatReservation({ id: 'res-3', kind: 'once', text: '예약 말 셋', room: team.id, at: Date.now() + 60_000, enabled: true, taskTarget: { kind: 'task', taskId: id } })
  office.chatReservationAction('res-3', 'send')
  await flush()
  assert.equal(chat(chatIdOf('예약 말 셋'))?.taskRoute?.kind, 'new')
})

/** 예약을 만들고 보낸다 — 휴대폰 원격 통로의 허용 값 거르기를 거쳐도 같은지 함께 본다 */
async function reserveAndSend(input: ChatReservationInput, viaPhone = false) {
  const [arg] = viaPhone ? (pickFields('saveChatReservation', [input]) as [ChatReservationInput]) : [input]
  office.saveChatReservation(arg)
  // 저장소에도 남아야 앱을 껐다 켠 뒤에도 같은 곳으로 간다
  assert.deepEqual(db.loadChatReservations().find((r) => r.id === input.id)?.taskTarget, input.taskTarget)
  office.chatReservationAction(input.id, 'send')
  await flush()
  return chat(chatIdOf(input.text))!
}
const once = (id: string, text: string, room: string, taskTarget: ChatReservationInput['taskTarget']): ChatReservationInput => ({ id, kind: 'once', text, room, at: Date.now() + 60_000, enabled: true, taskTarget })

for (const viaPhone of [false, true])
  test(`업무 대화방에서 예약한 말은 한 번·반복 모두 그 업무 대화방에만 보이고 그 업무의 리더가 받는다 (${viaPhone ? '휴대폰' : 'PC'})`, async () => {
    const { team, a, b, id } = await start()
    // 업무의 리더를 방의 리더와 다르게 — 방이 아니라 업무를 보고 받는 직원을 정하는지
    office.updateTeam(team.id, { leadId: b })
    const target = { kind: 'task', taskId: id, inThread: true } as const
    const sent = [
      await reserveAndSend(once('th-1', '업무방 예약 한 번', team.id, target), viaPhone),
      await reserveAndSend({ id: 'th-2', kind: 'repeat', text: '업무방 예약 반복', room: team.id, time: '09:00', weekdays: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== new Date().getDay()), enabled: true, taskTarget: target }, viaPhone),
    ]
    for (const m of sent) {
      assert.equal(m.threadOnly, true, m.text)
      assert.deepEqual(m.taskRoute, target)
      assert.equal(m.linkedTask?.taskId, id)
      assert.deepEqual(m.deliveries?.map((d) => d.staffId), [a])
      assert.ok(office.taskThread(id).messages.some((x) => x.id === m.id))
    }
    assert.deepEqual(db.loadChatReservations().find((r) => r.id === 'th-2')?.taskTarget, target, '반복은 보낸 뒤에도 값이 남는다')
  })

test('받는 업무 없이 예약을 고치면(비서) 같은 방에서는 예전 업무를 지키고, 방을 옮기면 푼다', async () => {
  const { team, id } = await start()
  const target = { kind: 'task', taskId: id, inThread: true } as const
  const saved = (rid: string) => db.loadChatReservations().find((r) => r.id === rid)
  office.saveChatReservation(once('ed-1', '고칠 예약', team.id, target))
  office.saveChatReservation(once('ed-2', '옮길 예약', team.id, target))
  // 비서는 받는 업무 칸을 모른다 — 시간만 바꿔 같은 id로 저장
  const at = Date.now() + 120_000
  office.saveChatReservation({ id: 'ed-1', kind: 'once', text: '고칠 예약', room: team.id, at, enabled: true })
  assert.equal(saved('ed-1')?.at, at)
  assert.deepEqual(saved('ed-1')?.taskTarget, target)
  office.chatReservationAction('ed-1', 'send')
  await flush()
  const m = chat(chatIdOf('고칠 예약'))!
  assert.equal(m.threadOnly, true)
  assert.equal(m.linkedTask?.taskId, id)
  office.saveChatReservation({ id: 'ed-2', kind: 'once', text: '옮길 예약', room: null, at, enabled: true })
  assert.equal(saved('ed-2')?.taskTarget, undefined)
  // 값을 직접 주면 그 값으로 바뀐다
  office.saveChatReservation(once('ed-3', '바꿀 예약', team.id, target))
  office.saveChatReservation(once('ed-3', '바꿀 예약', team.id, { kind: 'new' }))
  assert.deepEqual(saved('ed-3')?.taskTarget, { kind: 'new' })
})

test('단체방에서 업무를 골라 예약한 말은 단체방에도 보인다', async () => {
  const { team, id } = await start()
  const m = await reserveAndSend(once('rm-1', '단체방 예약', team.id, { kind: 'task', taskId: id }), true)
  assert.equal(m.threadOnly, undefined)
  assert.deepEqual(m.taskRoute, { kind: 'task', taskId: id })
  assert.ok(office.taskThread(id).messages.some((x) => x.id === m.id))
})

for (const gone of ['끝난 지 3일 지남', '지워짐'] as const)
  test(`업무 대화방에서 예약한 말은 보낼 때 업무가 ${gone}이면 새 일로 단체방에 보인다`, async () => {
    const { team, a, id } = await start()
    office.saveChatReservation(once('gone-1', '갈 곳 잃은 예약', team.id, { kind: 'task', taskId: id, inThread: true }))
    rt(a).result('끝')
    await settle()
    if (gone === '지워짐') office.deleteTask(id)
    else ageDone(id, 4 * DAY)
    office.chatReservationAction('gone-1', 'send')
    await flush()
    const m = chat(chatIdOf('갈 곳 잃은 예약'))!
    assert.deepEqual(m.taskRoute, { kind: 'new' })
    assert.equal(m.threadOnly, undefined)
    assert.equal(m.room, team.id)
    assert.ok(m.deliveries?.length, '받는 직원이 있다')
  })

// ── 4. 답장 ──

test('답장하면 앱이 고른 값이 답장한 말의 업무가 되고, 표시가 보인 말은 기존 짐작으로 안 바뀐다', async () => {
  const { team, a, id } = await start()
  const rep = db.insertChat(a, '시안 올렸어요', undefined, undefined, team.id, true, { taskId: id, reportKind: 'step' })
  const pv = office.previewChatTarget('좋아요', team.id, { replyTo: rep.id })
  assert.equal(pv.source, 'reply')
  assert.deepEqual(pv.target, { kind: 'task', taskId: id })
  assert.equal(pv.recipientId, a, '답장한 직원이 받는다')
  // 보고(start/step)는 업무 확실 → 단체방에서 숨김
  assert.equal(rep.threadOnly, true)
  const fin = db.insertChat(a, '끝났어요', undefined, undefined, team.id, true, { taskId: id, reportKind: 'final' })
  assert.equal(fin.threadOnly, undefined, '완료 보고는 단체방에도')
})

// ── 5. 끝난 업무 ──

test('끝난 지 3일 안인 업무에 말하면 바로 다시 열리고, 대기를 취소하면 원래 상태(완료)로 돌아간다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  assert.equal(card(id)?.status, 'done')
  ageDone(id, DAY)
  office.sendChat('@정리드 한 가지만 더요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const cid = chatIdOf('@정리드 한 가지만 더요')
  assert.equal(card(id)?.status, 'doing', '바로 다시 열린다')
  const req = reqOfChat(id, cid)
  assert.equal(req?.reopenedFrom, 'done')
  // 리더가 질문으로 가르면 업무가 진행 중에 갇히지 않고 원래 상태로
  const msg = priv().classifyRequest(a, req!.id, 'question')
  assert.ok(msg)
  assert.equal(card(id)?.status, 'done')
  // 옛 요청 id로 다시 불러도 같은 말을 찾는다 (찾지 못했어요가 아니다)
  assert.notEqual(priv().classifyRequest(a, req!.id, 'question'), t('staff.tool.request.notFound'))
})

test('끝난 지 3일이 지난 업무를 고르면 새 일로 보낸다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  ageDone(id, 4 * DAY)
  office.sendChat('@정리드 옛 업무 건이요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const cid = chatIdOf('@정리드 옛 업무 건이요')
  assert.equal(chat(cid)?.taskRoute?.kind, 'new')
  assert.equal(card(id)?.status, 'done')
})

// ── 6. 옛 대화·300개 넘는 방 ──

test('표시가 없는 옛 글도 단체방에서 숨지 않고, 글이 300개가 넘어도 업무 대화방은 저장소에서 빠짐없이 찾는다', async () => {
  const { team, a, id } = await start()
  const old = db.insertChat(a, '옛 중간 보고', undefined, undefined, team.id, true, { taskId: id, reportKind: 'reply' })
  assert.equal(old.threadOnly, undefined)
  for (let i = 0; i < 330; i++) db.insertChat(a, `잡담 ${i}`, undefined, undefined, team.id)
  for (let i = 0; i < 5; i++) db.insertChat(a, `진행 ${i}`, undefined, undefined, team.id, true, { taskId: id, reportKind: 'step' })
  assert.ok(!office.chatHistory().some((m) => m.id === old.id), '단체방 불러오기(300개)에는 옛 글이 밀려나 있다')
  const page = office.taskThread(id, { limit: 3 })
  assert.equal(page.messages.length, 3)
  assert.equal(page.hasMore, true)
  const rest = office.taskThread(id, { beforeId: page.messages[0].id, limit: 100 })
  assert.ok(rest.messages.some((m) => m.id === old.id), '이전 글 더 보기로 옛 글까지')
  assert.equal(rest.hasMore, false)
  // 안 읽은 수: 업무 대화방에만 보이는 직원 글 5개 (한도와 무관)
  assert.deepEqual(office.taskThreadUnread({}, old.id), { [id]: 5 })
  assert.deepEqual(office.taskThreadUnread({ [id]: page.messages[1].id }, 0), { [id]: 1 })
})

// ── 7. 여러 명에게 보낸 말은 기록 한 번 ──

test('받는 직원이 여럿이어도 말은 업무에 한 번만 기록한다', async () => {
  const { team, a, b, id } = await start()
  rt(b).init()
  await flush()
  office.sendChat('@정리드 @최팀원 같이 봐 주세요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const cid = chatIdOf('@정리드 @최팀원 같이 봐 주세요')
  assert.equal(card(id)?.requests?.filter((r) => r.chatId === cid).length, 1)
  assert.ok(chat(cid)?.deliveries?.some((d) => d.staffId === a) && chat(cid)?.deliveries?.some((d) => d.staffId === b))
})

// ── 8. 중간 글·결재 글에 업무 번호 ──

test('중간 글과 결재·질문 글에 지금 하는 일의 업무가 적히고, 중간 글은 업무 대화방에만 보인다', async () => {
  const { team, a, id } = await start()
  priv().postMidReply(a, '지금 두 번째 단계를 하고 있어요')
  const mid = db.recentChat(300).findLast((m) => m.from === a)!
  assert.equal(mid.taskId, id)
  assert.equal(mid.threadOnly, true)
  priv().addApproval({ id: 'ap-1', staffId: a, toolName: 'Bash', summary: 'ls', createdAt: Date.now(), taskId: id })
  const ap = db.recentChat(300).findLast((m) => m.approval?.id === 'ap-1')!
  assert.equal(ap.taskId, id)
  assert.equal(ap.threadOnly, undefined, '결재·질문은 단체방에도')
  assert.ok(office.taskThread(id).messages.some((m) => m.id === ap.id))
  assert.equal(team.id, mid.room)
})

// ── 9. 분류 도구와 대표 지정이 부딪치지 않는다 ──

test('[바꾸기]로 먼저 떼어 낸 요청을 리더가 나중에 분류해도 찾고, 같은 일이 카드 두 개로 중복되지 않는다', async () => {
  const { team, a, id } = await start()
  const cid = await sayMore(team.id)
  const oldReq = reqOfChat(id, cid)!
  office.moveTaskRequest(cid, 'new')
  const made = snap().tasks.filter((x) => x.fromChat?.chatId === cid)
  assert.equal(made.length, 1, '대표가 새 업무로 뗀 카드 하나')
  assert.equal(card(id)?.requests?.some((r) => r.id === oldReq.id), false)
  const msg = priv().classifyRequest(a, oldReq.id, 'new')
  assert.notEqual(msg, t('staff.tool.request.notFound'), '옛 요청 id로도 말을 찾는다')
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === cid).length, 1, '카드가 둘로 늘지 않는다')
  assert.equal(card(made[0].id)?.assigneeId, a, '리더가 그 카드를 받아 계획부터')
  // 대표가 기록 안 함으로 정한 말은 리더가 새 일로 가르려 해도 카드를 만들지 않는다
  const c2 = await sayMore(team.id, '@정리드 이건 기록하지 마세요')
  const r2 = reqOfChat(id, c2)!
  office.moveTaskRequest(c2, 'none')
  const before = snap().tasks.length
  assert.equal(priv().classifyRequest(a, r2.id, 'new'), t('staff.tool.request.recordNone'))
  assert.equal(snap().tasks.length, before)
  // 업무를 정해 보낸 말은 새 일로 떼지 않는다 (추가·수정·질문만)
  office.sendChat('@정리드 이 업무에 더해 주세요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const c3 = chatIdOf('@정리드 이 업무에 더해 주세요')
  const r3 = reqOfChat(id, c3)!
  assert.equal(priv().classifyRequest(a, r3.id, 'new'), t('staff.tool.request.pinned'))
  assert.equal(card(id)?.requests?.some((r) => r.id === r3.id), true)
})

test('업무가 없는 방은 표시를 보이지 않는다 (예전처럼 동작)', async () => {
  const team = office.createTeam('빈 팀', '#888')
  const a = hire('정리드', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  const pv = office.previewChatTarget('안녕하세요', team.id)
  assert.equal(pv.show, false)
  assert.deepEqual(pv.target, { kind: 'new' })
})

test('다시 연 업무의 대기를 취소하면 원래 상태로 돌아간다 — 완료도 확인 대기도, 리더가 아닌 직원이 받아도 진행 중에 갇히지 않는다', async () => {
  const { team, a, b, id } = await start()
  rt(a).result('끝')
  await settle()
  ageDone(id, DAY)
  // 확인 대기였던 업무
  const base = priv().tasks.get(id)!
  const rv: Task = { ...base, id: 'review-task', title: '검토 업무', fromChat: undefined, requests: undefined, plan: undefined, status: 'review', updatedAt: Date.now() }
  priv().tasks.set(rv.id, rv)
  db.upsertTask(rv)
  // 팀원이 받는다 (리더가 아닌 직원)
  rt(b).init()
  await flush()
  office.sendChat('@최팀원 완료 업무 다시 봐 주세요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  office.sendChat('@최팀원 검토 업무도요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: 'review-task' })
  await flush()
  assert.equal(card(id)?.status, 'doing')
  assert.equal(card('review-task')?.status, 'doing')
  const c1 = chatIdOf('@최팀원 완료 업무 다시 봐 주세요')
  const c2 = chatIdOf('@최팀원 검토 업무도요')
  assert.equal(reqOfChat(id, c1)?.reopenedFrom, 'done')
  assert.equal(reqOfChat('review-task', c2)?.reopenedFrom, 'review')
  priv().cancelLinkedRequest(b, { kind: 'chat', room: team.id, chatId: c1, cardId: id })
  priv().cancelLinkedRequest(b, { kind: 'chat', room: team.id, chatId: c2, cardId: 'review-task' })
  assert.equal(card(id)?.status, 'done')
  assert.equal(card('review-task')?.status, 'review')
  assert.equal(reqOfChat(id, c1), undefined)
})

// ── 취소 뒤에도 보고 시각 지키기 (staff-chat 24절) ──

const lastReviewAt = (id: string) => card(id)?.history?.filter((h) => h.state === 'review').at(-1)?.at

/** 10분 전에 보고가 온 확인 대기 카드 + 리더가 질문으로 다시 받은 상태 (대기 말) */
async function reopenReviewed() {
  const s = await start()
  rt(s.a).result('끝')
  await settle()
  const base = priv().tasks.get(s.id)!
  const at = Date.now() - 10 * 60_000
  const rv: Task = { ...base, status: 'review', needsReview: true, updatedAt: at, work: { ...base.work!, state: 'review' }, history: [{ state: 'working', at: at - 1000 }, { state: 'review', at }] }
  priv().tasks.set(rv.id, rv)
  db.upsertTask(rv)
  // 리더는 다른 일로 바쁘다 — 다음 말은 대기한다
  office.sendChat('@정리드 다른 일 해 주세요', [], s.team.id, 'wait', undefined, undefined, { kind: 'new' })
  await flush()
  rt(s.a).init()
  await flush()
  office.sendChat('@정리드 하나만 더요', [], s.team.id, 'wait', undefined, undefined, { kind: 'task', taskId: s.id })
  await flush()
  assert.equal(card(s.id)?.status, 'doing')
  return { ...s, at, msg: waiting(s.a).at(-1) as unknown as { id: string } }
}

test('다시 연 확인 대기 카드의 말을 보내기 전에 취소하면 보고 시각이 그대로다', async () => {
  const { a, id, at, msg } = await reopenReviewed()
  await office.waitingAction(a, msg.id, 'cancel')
  assert.equal(card(id)?.status, 'review')
  assert.equal(lastReviewAt(id), at)
  assert.equal(card(id)?.history?.at(-1)?.state, 'review')
  assert.equal(pendingQueue({ staff: [], tasks: [card(id)!], runs: [], meetings: [] }).find((i) => i.kind === 'review')?.since, at)
})

test('되돌릴 원래 상태 없이 확인 대기로 닫혀도 새 보고가 없으면 보고 시각이 그대로다', async () => {
  const { a, id, at, msg } = await reopenReviewed()
  const cur = priv().tasks.get(id)!
  priv().tasks.set(id, { ...cur, requests: cur.requests?.map((r) => ({ ...r, reopenedFrom: undefined })) })
  await office.waitingAction(a, msg.id, 'cancel')
  assert.equal(card(id)?.status, 'review')
  assert.equal(lastReviewAt(id), at)
})

test('다시 연 사이에 담당의 새 보고가 있었으면 취소 뒤 보고 시각은 새 시각이다', async () => {
  const { team, a, id, at, msg } = await reopenReviewed()
  db.insertChat(a, '그사이 고쳤어요', undefined, undefined, team.id, true, { taskId: id, reportKind: 'reply' })
  await office.waitingAction(a, msg.id, 'cancel')
  assert.equal(card(id)?.status, 'review')
  assert.ok(lastReviewAt(id)! > at)
})

// ── 10. 뒤쪽 보완 4가지 ──

test('업무 대화방 말을 [기록 안 함]으로 바꾸면 단체방에 보이고, 다시 업무로 옮기면 업무 대화방에만 보인다', async () => {
  const { team, id } = await start()
  office.sendChat('업무방에서 한 말', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  await flush()
  const c = chatIdOf('업무방에서 한 말')
  assert.equal(chat(c)?.threadOnly, true)
  const none = office.moveTaskRequest(c, 'none')
  assert.equal(none?.threadOnly, undefined, '이어진 업무가 없으니 단체방에 보인다')
  assert.equal(chat(c)?.linkedTask, undefined)
  assert.equal(chat(c)?.taskRoute?.kind, 'none')
  assert.ok(db.recentChat(300).some((m) => m.id === c && !m.threadOnly))
  const back = office.moveTaskRequest(c, id)
  assert.equal(back?.linkedTask?.taskId, id)
  assert.equal(back?.threadOnly, true, '다시 업무에 이어지면 업무 대화방에만')
  assert.ok(office.taskThread(id).messages.some((m) => m.id === c))
})

test('업무 대화방 말에서 이어진 업무가 떨어지면(질문으로 가름·대기 취소) 볼 곳이 남은 말만 숨고 나머지는 단체방에 보인다', async () => {
  const { team, a, id } = await start()
  const other: Task = { ...priv().tasks.get(id)!, id: 'other-task', title: '다른 업무', fromChat: undefined, requests: undefined, plan: undefined, updatedAt: Date.now() }
  const say = async (text: string, taskId = id) => {
    office.sendChat(text, [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId, inThread: true })
    await flush()
    return chatIdOf(text)
  }
  const updates: { id: number; threadOnly?: true }[] = []
  office.on('chatUpdate', (m: { id: number; threadOnly?: true }) => updates.push(m))
  const question = (c: number, taskId = id) => priv().classifyRequest(a, reqOfChat(taskId, c)!.id, 'question')
  const cancel = (c: number) => priv().cancelLinkedRequest(a, { kind: 'chat', room: team.id, chatId: c })
  const isShownInRoom = (c: number, why: string) => {
    assert.equal(chat(c)?.linkedTask, undefined, why)
    assert.equal(chat(c)?.threadOnly, undefined, why)
    const last = updates.filter((m) => m.id === c).at(-1)
    assert.ok(last && !last.threadOnly, `${why} — 화면에도 알린다`)
  }
  // 기록 안 함 → 다시 업무로 옮긴 말 (taskRoute.kind는 'none'인 채 threadOnly가 다시 붙는다)
  for (const [name, drop] of [['질문으로 가름', question], ['대기 취소', cancel]] as const) {
    const c = await say(`되돌린 말 ${name}`)
    office.moveTaskRequest(c, 'none')
    assert.equal(office.moveTaskRequest(c, id)?.threadOnly, true)
    drop(c)
    isShownInRoom(c, name)
  }
  // 고른 업무가 남아 있으면 업무 대화방에 계속 보이니 그대로 숨는다
  const kept = await say('고른 업무가 남은 말')
  question(kept)
  assert.equal(chat(kept)?.linkedTask, undefined)
  assert.equal(chat(kept)?.threadOnly, true)
  assert.ok(office.taskThread(id).messages.some((m) => m.id === kept))
  // 처음 고른 업무를 지운 뒤 옮겨 간 업무에서도 떨어지면 볼 곳이 없다
  priv().tasks.set(other.id, other)
  db.upsertTask(other)
  const moved = await say('처음 업무가 지워진 말', other.id)
  office.moveTaskRequest(moved, id)
  office.deleteTask(other.id)
  assert.equal(chat(moved)?.threadOnly, true, '옮겨 간 업무 대화방에 보인다')
  question(moved)
  isShownInRoom(moved, '처음 고른 업무가 지워짐')
})

test('업무를 지우면 그 업무에만 보이던 글이 단체방에 보이고 안 읽은 수에서 빠진다 — 하위 카드만 지워도, 한꺼번에 지워도 같다', async () => {
  const { a, id } = await start()
  const base = priv().tasks.get(id)!
  const child: Task = { ...base, id: 'child-1', title: '하위', parentId: id, fromChat: undefined, requests: undefined, plan: undefined, updatedAt: Date.now() }
  priv().tasks.set(child.id, child)
  db.upsertTask(child)
  const m1 = db.insertChat(a, '부모 중간 글', undefined, undefined, undefined, true, { taskId: id, reportKind: 'step' })
  const m2 = db.insertChat(a, '하위 중간 글', undefined, undefined, undefined, true, { taskId: 'child-1', reportKind: 'step' })
  assert.equal(m1.threadOnly, true)
  assert.equal(m2.threadOnly, true)
  assert.equal(office.taskThreadUnread({}, 0)[id], 2, '하위 글도 맨 위 업무 줄에 센다')
  office.deleteTask('child-1')
  assert.equal(chat(m2.id)?.threadOnly, undefined)
  assert.equal(chat(m1.id)?.threadOnly, true)
  office.deleteTask(id)
  assert.equal(chat(m1.id)?.threadOnly, undefined)
  assert.deepEqual(office.taskThreadUnread({}, 0), {})
  // 한꺼번에 지우기
  const t2: Task = { ...base, id: 'old-done', title: '오래된 업무', fromChat: undefined, requests: undefined, plan: undefined, status: 'done', updatedAt: Date.now() - 10 * DAY, history: [{ state: 'done', at: Date.now() - 10 * DAY }] as Task['history'] }
  priv().tasks.set(t2.id, t2)
  db.upsertTask(t2)
  const m3 = db.insertChat(a, '오래된 글', undefined, undefined, undefined, true, { taskId: 'old-done', reportKind: 'step' })
  assert.equal(m3.threadOnly, true)
  const n = office.deleteTasks({ olderThanDays: 3 } as Parameters<typeof office.deleteTasks>[0])
  assert.ok(n >= 1)
  assert.equal(priv().tasks.has('old-done'), false)
  assert.equal(chat(m3.id)?.threadOnly, undefined)
})

test('[기록 안 함]으로 보낸 말은 직원이 도구를 써도 업무 카드를 만들지 않고, [새 일]은 만든다', async () => {
  const team = office.createTeam('팀N', '#888')
  const a = hire('정리드', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  const before = snap().tasks.length
  office.sendChat('@정리드 기록하지 말고 해 주세요', [], team.id, 'wait', undefined, undefined, { kind: 'none' })
  await flush()
  rt(a).init()
  await flush()
  priv().cardForChatWork(a)
  assert.equal(snap().tasks.length, before, '기록 안 함이면 카드가 안 생긴다')
})

test('새 일로 보낸 말은 직원이 도구를 쓰면 카드가 생긴다', async () => {
  const team = office.createTeam('팀M', '#888')
  const a = hire('정리드', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  office.sendChat('@정리드 새로 해 주세요', [], team.id, 'wait', undefined, undefined, { kind: 'new' })
  await flush()
  rt(a).init()
  await flush()
  priv().cardForChatWork(a)
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === chatIdOf('@정리드 새로 해 주세요')).length, 1)
})

for (const mode of ['now', 'wait', undefined] as const) {
  test(`단체방에서 이미 있는 업무에 대해 물은 말(${mode ?? '값 없음'})의 끝 답은 단체방에도 보이고, 업무 대화방에서 물었거나 그 말로 시작된 일은 숨는다`, async () => {
    const { team, b, id } = await start()
    const base = priv().tasks.get(id)!
    const child: Task = { ...base, id: `child-${mode}`, title: '하위', parentId: id, assigneeId: b, fromChat: undefined, requests: undefined, plan: undefined, updatedAt: Date.now() }
    priv().tasks.set(child.id, child)
    db.upsertTask(child)
    const origin = (chatId: number) => [{ kind: 'chat', room: team.id, chatId }]
    // 단체방에서 물음
    const q = `@최팀원 진행 어때요 ${mode}`
    office.sendChat(q, [], team.id, mode)
    await flush()
    priv().postReports(b, '최팀원', '하는 중이에요', '하는 중', origin(chatIdOf(q)), [team.id], child.id, false)
    const shown = db.recentChat(300).findLast((m) => m.from === b && m.text === '하는 중이에요')!
    assert.equal(shown.reportKind, 'step')
    assert.equal(shown.threadOnly, undefined, '물은 곳(단체방)에도 보인다')
    // 업무 대화방에서 물음: 숨김
    const q2 = `@최팀원 업무방 질문 ${mode}`
    office.sendChat(q2, [], team.id, mode, undefined, undefined, { kind: 'task', taskId: id, inThread: true })
    await flush()
    priv().postReports(b, '최팀원', '업무방 답이에요', '답', origin(chatIdOf(q2)), [team.id], child.id, false)
    assert.equal(db.recentChat(300).findLast((m) => m.text === '업무방 답이에요')!.threadOnly, true)
    // 그 말로 새로 시작된 일: 숨김
    const fresh: Task = { ...base, id: `fresh-${mode}`, title: '새로 시작', parentId: id, fromChat: { room: team.id, chatId: chatIdOf(q) }, requests: undefined, plan: undefined, updatedAt: Date.now() }
    priv().tasks.set(fresh.id, fresh)
    db.upsertTask(fresh)
    priv().postReports(b, '최팀원', '새 일 착수해요', '착수', origin(chatIdOf(q)), [team.id], fresh.id, false)
    assert.equal(db.recentChat(300).findLast((m) => m.text === '새 일 착수해요')!.threadOnly, true)
  })
}

test('방이 없는 업무(보드에서 만든 카드)의 착수·중간 보고는 갈 업무 줄이 없으니 올린 방에도 보인다', async () => {
  const { team, a, id } = await start()
  const base = priv().tasks.get(id)!
  const card: Task = { ...base, id: 'roomless', title: '보드 카드', parentId: null, fromChat: undefined, room: undefined, labId: null, requests: undefined, plan: undefined, updatedAt: Date.now() }
  priv().tasks.set(card.id, card)
  db.upsertTask(card)
  priv().postReports(a, '정리드', '보드 카드 착수해요', '착수', [{ kind: 'card', cardId: card.id }], [team.id], card.id, false)
  const m = db.recentChat(300).findLast((x) => x.text === '보드 카드 착수해요')!
  assert.equal(m.taskId, card.id)
  assert.equal(m.threadOnly, undefined)
})

test('대화로 시작한 업무의 처음 말은 그 업무 대화방 첫 글로 보이고, 예전 카드도 열 때 이어진다', async () => {
  const { id } = await start()
  const chatId = priv().tasks.get(id)!.fromChat!.chatId
  assert.deepEqual(db.getChat(chatId)!.linkedTask, { taskId: id, requestId: `${id}:initial`, kind: 'initial' })
  assert.equal(office.taskThread(id).messages[0].id, chatId)
  // 이 기능 전에 생긴 카드
  db.updateChatMeta(chatId, (meta) => ({ ...meta, linkedTask: undefined }))
  assert.equal(office.taskThread(id).messages[0].id, chatId)
  // '기록 안 함'으로 정한 말은 잇지 않는다
  db.updateChatMeta(chatId, (meta) => ({ ...meta, linkedTask: undefined, taskRoute: { kind: 'none' } }))
  assert.equal(office.taskThread(id).messages.some((m) => m.id === chatId), false)
})

test('업무 대화방에서 @이름 없이 한 말의 "받았어요" 안내는 그 업무 대화방에만 남는다', async () => {
  const { team, id } = await start()
  office.sendChat('업무방에서 이름 없이', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  await flush()
  const line = t('officeMsg.sendReceived', { name: '정리드' })
  const inThread = office.taskThread(id).messages.filter((m) => m.text === line)
  assert.equal(inThread.length, 1)
  assert.equal(inThread[0].threadOnly, true)
})

/** 끝난 업무에 답만 하고 남은 요청(반영 안 됨)이 있는 상태에서, 업무 대화방에서 새 일을 시키고 새 카드로 뗀다 */
async function splitFromDoneThread(leader: boolean) {
  const made = await start('@정리드 메모 삭제 기능 만들어 주세요')
  if (!leader) office.updateTeam(made.team.id, { leadId: made.b })
  const { a, team, id } = made
  rt(a).result('삭제 기능을 만들었습니다.')
  await settle()
  const base = priv().tasks.get(id)!
  const left = { id: `left-${id}`, kind: 'add' as const, text: '지금 메모는 어디에 저장돼?', at: Date.now() - 1000, state: 'todo' as const }
  const done: Task = { ...base, status: 'done', result: '삭제 기능을 만들었습니다.', requests: [...(base.requests ?? []), left] }
  priv().tasks.set(id, done)
  db.upsertTask(done)
  const text = `이번엔 새 일이야. 메모 고치기 기능 만들어 줘 ${id}`
  office.sendChat(text, [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  await flush()
  const cid = chatIdOf(text)
  assert.equal(card(id)?.status, 'doing', '업무 대화방 말로 다시 열린다')
  rt(a).init()
  await flush()
  priv().classifyRequest(a, reqOfChat(id, cid)!.id, 'new')
  const next = snap().tasks.find((x) => x.fromChat?.chatId === cid)!
  assert.ok(next && next.id !== id)
  return { ...made, cid, next }
}

test('반영 안 된 옛 요청이 남은 끝난 업무에서 새 일을 떼면, 옛 카드는 원래 상태·결과 그대로다 (리더)', async () => {
  const { a, id } = await splitFromDoneThread(true)
  assert.equal(card(id)?.status, 'done')
  rt(a).result('새 일을 받았습니다.')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(card(id)?.result, '삭제 기능을 만들었습니다.')
})

test('다시 연 뒤에 붙인 예전 말이 남아 있으면 진행 중이다 (말한 시각이 아니라 붙은 순서)', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  office.sendChat('@정리드 업무방 말', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const req = reqOfChat(id, chatIdOf('@정리드 업무방 말'))!
  const cur = priv().tasks.get(id)!
  priv().tasks.set(id, { ...cur, requests: [...cur.requests!, { id: `old-${id}`, kind: 'add', text: '먼저 한 말', at: req.at - 5000, state: 'todo' }] })
  priv().classifyRequest(a, req.id, 'question')
  assert.equal(card(id)?.status, 'doing')
})

test('다시 연 뒤에 온 다른 요청이 남아 있으면 계속 진행 중이고, 그 요청까지 떼면 원래 상태로 돌아간다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  const ids: string[] = []
  for (const text of ['@정리드 첫 번째 더', '@정리드 두 번째 더']) {
    office.sendChat(text, [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
    await flush()
    ids.push(reqOfChat(id, chatIdOf(text))!.id)
  }
  priv().classifyRequest(a, ids[0], 'question')
  assert.equal(card(id)?.status, 'doing')
  priv().classifyRequest(a, ids[1], 'question')
  assert.equal(card(id)?.status, 'done')
})

test('대화 번호로 추가·수정을 갈라도 분류가 저장되고 말의 연결은 요청 id를 가리킨다', async () => {
  for (const kind of ['add', 'change'] as const) {
    const { team, a, id } = await start()
    const cid = await sayMore(team.id)
    const before = reqOfChat(id, cid)!
    assert.equal(before.isUnsorted, true)
    priv().classifyRequest(a, String(cid), kind)
    const after = reqOfChat(id, cid)!
    assert.equal(after.kind, kind)
    assert.equal(after.isUnsorted, undefined)
    assert.equal(chat(cid)?.linkedTask?.requestId, before.id)
  }
})

test('완료 뒤 다시 맡긴 카드는 예전에 다시 열었던 말을 떼어도 옛 상태로 닫히지 않는다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  office.sendChat('@정리드 한 가지만 더요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const req = reqOfChat(id, chatIdOf('@정리드 한 가지만 더요'))!
  assert.equal(req.reopenedFrom, 'done')
  rt(a).init()
  await flush()
  rt(a).result('더 했습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  office.reworkTask(id, '다시 해 주세요')
  const rework = card(id)!.requests!.at(-1)!
  priv().checkRequest(a, rework.id, 'done')
  priv().classifyRequest(a, req.id, 'question')
  assert.equal(card(id)?.status, 'doing')
})

test('다시 연 카드를 중지하고 다시 맡기면 옛 원래 상태를 지운다 — 그 말을 질문으로 갈라도 일하는 카드가 닫히지 않는다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  office.sendChat('@정리드 한 가지만 더요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const req = reqOfChat(id, chatIdOf('@정리드 한 가지만 더요'))!
  assert.equal(req.reopenedFrom, 'done')
  office.stopTask(id)
  rt(a).result('')
  await settle()
  assert.equal(card(id)?.status, 'todo')
  office.assignTask(id, a)
  await flush()
  assert.equal(reqOfChat(id, chatIdOf('@정리드 한 가지만 더요'))?.reopenedFrom, undefined)
  priv().classifyRequest(a, req.id, 'question')
  assert.equal(card(id)?.status, 'doing')
})

test('다시 연 카드를 그만뒀다가 되돌려도 말에 남긴 원래 상태는 지워지지 않는다', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝')
  await settle()
  office.sendChat('@정리드 한 가지만 더요', [], team.id, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const cid = chatIdOf('@정리드 한 가지만 더요')
  assert.equal(office.quitTask(id), true)
  await settle()
  assert.equal(office.reopenQuitTasks([id]), 1)
  assert.equal(reqOfChat(id, cid)?.reopenedFrom, 'done')
})

for (const leader of [true, false]) {
  test(`업무 대화방 말이 새 카드로 가면 옛 업무방에만 새 업무 제목을 알린다 (${leader ? '리더' : '팀원 없는 직원'})`, async () => {
    const { id, next } = await splitFromDoneThread(leader)
    const line = t('chat.threadMoved', { title: next.title })
    const notes = db.recentChat(300).filter((m) => m.text === line)
    assert.equal(notes.length, 1)
    assert.equal(notes[0].taskId, id)
    assert.equal(notes[0].threadOnly, true)
  })
}
