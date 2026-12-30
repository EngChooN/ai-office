// 업무 진행 순서 고정 + 일하는 중 새 지시 (dev-reference 76절, 대표 결정 12-09): 단계 넘기기·다시 결재·줄 서기·'이 일 먼저'·분류 대기를 실제 Office로
// taskRequests.office.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'work-order-'))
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
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
type Task = import('../src/shared/types.ts').Task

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
  saveTask(t: Task): void
  taskQueue: Map<string, { taskId: string }[]>
  cardForChatWork(id: string): void
  delegateFrom(l: string, m: string, i: string): string
  classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new' | 'question'): string
  isWorkingOn(staffId: string, taskId: string): boolean
  attachToTask(staffId: string, taskId: string, chatId: number): string
}
const priv = () => office as unknown as Priv

function hire(name: string, teamId: string | null) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: teamId as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const snap = () => office.snapshot()
const card = (id: string) => snap().tasks.find((x) => x.id === id) as Task
const chatIdOf = (text: string) => db.recentChat(300).filter((m) => m.from === 'me' && m.text === text).at(-1)!.id
const notices: { title: string; body: string; taskId?: string }[] = []
const noticeTitles = () => notices.map((n) => n.title)

let teamSeq = 0
/** 리더 a, 팀원 b·c가 있는 팀 (세 사람 모두 엔진이 열린 상태) */
async function team() {
  const tm = office.createTeam(`팀${++teamSeq}`, '#888')
  const a = hire('정리드', tm.id)
  const b = hire('최팀원', tm.id)
  const c = hire('박팀원', tm.id)
  office.updateTeam(tm.id, { leadId: a })
  await settle()
  for (const id of [a, b, c]) rt(id).init()
  await flush()
  office.on('notify', (n: { title: string; body: string; taskId?: string }) => notices.push(n))
  notices.length = 0
  return { tm, a, b, c }
}

/** 리더 a의 기획(단계마다 담당)을 승인한다 */
async function approvedPlan(a: string, steps: [string, string][], title = '결제 붙이기', room?: string) {
  const parent = office.createTask({ title, detail: '', teamId: null, assigneeId: a, ...(room !== undefined ? { room } : {}) })
  const subtasks = steps.map(([t, who]) => ({ title: t, detail: '', assigneeId: who, assigneeName: '' }))
  priv().saveTask({ ...card(parent.id), status: 'doing', plan: { spec: '기획서', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  await settle()
  return { id: parent.id, kids: card(parent.id).plan!.childIds! }
}

// ── 단계 넘기기: 리더가 검토한 뒤 다음 담당에게, 단계마다 중간 보고 알림 ──

test('단계가 끝나면 앱이 바로 넘기지 않고 리더에게 검토를 맡긴다 → 리더 턴이 끝나면 검토 메모와 함께 다음 담당에게, 단계마다 중간 보고 알림', async () => {
  const { a, b, c } = await team()
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c], ['개발', b]])
  const [k1, k2, k3] = kids
  assert.equal(card(k1).status, 'doing', '승인이 곧 시작 신호 — 첫 단계는 바로')
  rt(b).result('기획서 다 썼어요')
  await settle()
  assert.equal(card(k1).status, 'review')
  assert.equal(card(k2).status, 'todo', '리더 검토 전엔 다음 단계를 시작하지 않는다')
  assert.equal(card(id).plan?.handoffFor, k2)
  assert.ok(priv().isWorkingOn(a, id), '리더가 그 기획으로 검토 중')
  const review = rt(a).sent.at(-1)!
  assert.match(review, /\[단계 끝 — 검토\]/)
  assert.ok(review.includes('기획서 다 썼어요'), '검토할 결과가 함께 간다')
  assert.ok(noticeTitles().includes('기획 끝났어요'), '중간 보고 알림')
  assert.match(notices.find((n) => n.title === '기획 끝났어요')!.body, /정리드가 확인하고 박팀원에게 넘겨요/)
  // 리더 검토 끝 → 다음 담당에게 검토 메모와 함께
  rt(a).result('색은 기존 버튼과 맞춰 주세요')
  await settle()
  assert.equal(card(k2).status, 'doing')
  assert.equal(card(id).plan?.handoffFor, undefined)
  assert.deepEqual(card(id).plan?.handedOffIds, [k1, k2])
  const toC = rt(c).sent.at(-1)!
  assert.ok(toC.includes('리더 검토 메모') && toC.includes('색은 기존 버튼과 맞춰 주세요'), '리더 메모가 다음 담당에게')
  // 마지막 단계까지 — 끝나면 취합, 마지막 단계도 알림
  rt(c).result('시안 끝')
  await settle()
  rt(a).result('좋아요')
  await settle()
  assert.equal(card(k3).status, 'doing')
  rt(b).result('개발 끝')
  await settle()
  assert.equal(card(id).plan?.isAggregating, true)
  assert.match(rt(a).sent.at(-1)!, /\[하위 업무 완료\]/)
  assert.ok(noticeTitles().includes('개발 끝났어요'))
})

test('대표의 요청 원문이 단계 담당·리더 검토·취합 지시에 그대로 간다 — 붙은 추가 요청도, 건너뛴·안 가른 요청은 빼고', async () => {
  const { a, b, c } = await team()
  const words = '결제를 붙여 줘. 단, 예전 쿠폰 화면은 그대로 둬.'
  const parent = office.createTask({ title: '결제', detail: words, teamId: null, assigneeId: a })
  const req = (id: string, text: string, over = {}) => ({ id, kind: 'add' as const, text, at: 1, toStaffId: a, state: 'todo' as const, ...over })
  const subtasks = [['개발', b], ['품질 확인', c]].map(([title, who]) => ({ title, detail: '', assigneeId: who, assigneeName: '' }))
  const cur = card(parent.id)
  priv().saveTask({ ...cur, status: 'doing', requests: [...cur.requests!, req('r1', '환불 버튼도'), req('r2', '안 할 말', { state: 'skipped' }), req('r3', '아직 모르는 말', { isUnsorted: true })], plan: { spec: '리더가 줄인 기획서', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  await settle()
  const hasWords = (text: string) => {
    assert.ok(text.includes(words), text)
    assert.ok(text.includes('환불 버튼도'))
    assert.ok(!text.includes('안 할 말') && !text.includes('아직 모르는 말'))
  }
  hasWords(rt(b).sent.at(-1)!)
  rt(b).result('개발 끝')
  await settle()
  hasWords(rt(a).sent.at(-1)!)
  rt(a).result('넘깁니다')
  await settle()
  hasWords(rt(c).sent.at(-1)!)
  rt(c).result('확인 끝')
  await settle()
  assert.match(rt(a).sent.at(-1)!, /\[하위 업무 완료\]/)
  hasWords(rt(a).sent.at(-1)!)
})

test('리더가 검토하는 중에 앱이 꺼졌다 켜지면 검토를 다시 맡긴다 (다음 단계를 몰래 시작하지 않는다)', async () => {
  const { a, b, c } = await team()
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c]])
  rt(b).result('기획 끝')
  await settle()
  assert.equal(card(id).plan?.handoffFor, kids[1])
  office.stop()
  await settle()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  assert.equal(card(kids[1]).status, 'todo', '켜자마자 넘기지 않는다')
  assert.equal(card(id).plan?.handoffFor, kids[1])
  assert.ok(priv().isWorkingOn(a, id), '리더에게 검토를 다시 맡긴다')
})

// ── 범위가 바뀌는 수정: 다시 결재, 그동안 다음 단계 멈춤 ──

test('진행 중 기획을 고쳐 다시 올리면 승인 전까지 다음 단계가 멈추고, 승인하면 끝난 단계는 잇고 새 단계부터 시작한다', async () => {
  const { a, b, c } = await team()
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c]])
  const [k1, k2] = kids
  // 리더가 범위가 바뀐 계획을 다시 올림 (propose_plan과 같은 모양: 결재 대기 + isRevision + 앞 회차 하위 유지)
  const prev = card(id).plan!
  priv().saveTask({ ...card(id), plan: { ...prev, status: 'waiting', isRevision: true, proposedAt: Date.now(), subtasks: [prev.subtasks[0], { title: '디자인 2안', detail: '', assigneeId: c, assigneeName: '' }] } })
  rt(b).result('기획 끝')
  await settle()
  assert.equal(card(k1).status, 'review', '진행 중이던 단계는 끝까지 한다')
  assert.equal(card(k2).status, 'todo', '승인 전엔 다음 단계 시작 안 함')
  assert.equal(card(id).plan?.handoffFor, undefined, '결재 대기 중엔 검토도 맡기지 않는다')
  assert.equal(office.reviewPlan(id, true, ''), true)
  await settle()
  const next = card(id).plan!
  assert.equal(next.isRevision, undefined)
  assert.equal(next.childIds![0], k1, '끝난 같은 단계는 다시 하지 않고 잇는다')
  assert.notEqual(next.childIds![1], k2)
  assert.equal(card(next.childIds![1]).status, 'doing', '승인했으니 새 단계는 바로 시작')
  assert.equal(card(k2).status, 'done', '앞 회차의 시작 안 한 단계는 대체됨')
  assert.match(card(k2).result, /대체됨/)
})

// ── 줄 서기 알림·'이 일 먼저' ──

test('담당이 다른 업무 중이면 줄 섬 알림이 가고, [이 일 먼저]를 고르면 대기열 맨 앞으로 간다 (하던 일은 끝까지)', async () => {
  const { a, b, c } = await team()
  // b는 다른 업무 카드를 하는 중, 그 뒤에 다른 카드도 줄 서 있다
  const busy = office.createTask({ title: '로그인 고치기', detail: '', teamId: null })
  office.assignTask(busy.id, b)
  const other = office.createTask({ title: '먼저 줄 선 일', detail: '', teamId: null })
  office.assignTask(other.id, b)
  await settle()
  notices.length = 0
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c]])
  assert.deepEqual(priv().taskQueue.get(b)?.map((q) => q.taskId), [other.id, kids[0]], '기본은 먼저 온 순서')
  const queued = notices.find((n) => n.title === '순서를 기다리고 있어요 · 기획')
  assert.ok(queued, '줄 섬 알림')
  assert.equal(queued.body, "지금 최팀원가 '로그인 고치기'를 하는 중이라 그 뒤에 시작해요.")
  assert.equal(await office.prioritizePlan(id, true), true)
  assert.equal(card(id).plan?.isFirst, true)
  assert.deepEqual(priv().taskQueue.get(b)?.map((q) => q.taskId), [kids[0], other.id], '이 일 먼저 → 맨 앞')
  assert.ok(priv().isWorkingOn(b, busy.id), '하던 일은 그대로')
  // 하던 일이 끝나면 이 기획의 단계부터
  rt(b).result('로그인 고쳤어요')
  await settle()
  assert.ok(priv().isWorkingOn(b, kids[0]))
})

test("'이 일 먼저'를 승인 전에 고르면 줄 설 때 바로 맨 앞에 선다", async () => {
  const { a, b, c } = await team()
  const busy = office.createTask({ title: '로그인 고치기', detail: '', teamId: null })
  office.assignTask(busy.id, b)
  const other = office.createTask({ title: '먼저 줄 선 일', detail: '', teamId: null })
  office.assignTask(other.id, b)
  await settle()
  const parent = office.createTask({ title: '급한 일', detail: '', teamId: null, assigneeId: a })
  priv().saveTask({ ...card(parent.id), status: 'doing', plan: { spec: '기획서', subtasks: [{ title: '기획', detail: '', assigneeId: b, assigneeName: '' }], status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(await office.prioritizePlan(parent.id, true), true)
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  await settle()
  const kid = card(parent.id).plan!.childIds![0]
  assert.deepEqual(priv().taskQueue.get(b)?.map((q) => q.taskId), [kid, other.id])
  assert.equal(await office.prioritizePlan('없는 카드', true), false)
})

// ── 일하는 중 온 말: 분류 대기 → 리더가 가름 ──

test('일하는 리더에게 온 말은 분류 대기 → add로 가르면 표시가 떨어지고 "계획은 그대로" 알림', async () => {
  const { tm, a } = await team()
  office.sendChat('@정리드 로그인 화면 고쳐 주세요', [], tm.id)
  await flush()
  priv().cardForChatWork(a)
  const text = '@정리드 버튼도 파랗게'
  office.sendChat(text, [], tm.id, 'wait')
  await flush()
  const chatId = chatIdOf(text)
  const top = snap().tasks.find((x) => x.requests?.some((r) => r.chatId === chatId))!
  const req = top.requests!.find((r) => r.chatId === chatId)!
  assert.equal(req.isUnsorted, true)
  assert.equal(db.getChat(chatId)?.linkedTask?.isUnsorted, true, '말풍선에도 분류 대기')
  notices.length = 0
  priv().classifyRequest(a, req.id, 'add')
  assert.equal(card(top.id).requests!.find((r) => r.id === req.id)!.isUnsorted, undefined)
  assert.equal(db.getChat(chatId)?.linkedTask?.isUnsorted, undefined)
  assert.ok(notices.some((n) => n.title.includes('추가했어요. 계획은 그대로예요')))
  // 수정으로 가르면 범위가 바뀌면 다시 결재하라는 안내
  assert.match(priv().classifyRequest(a, req.id, 'change'), /propose_plan/)
})

test('팀원이 직접 받은 말도 분류 대기 → 리더가 new로 가르면 리더 카드로 떼어 계획부터 올리게 한다 (승인 전엔 시작 안 함)', async () => {
  const { tm, a, b } = await team()
  office.sendChat('@정리드 로그인 화면 고쳐 주세요', [], tm.id)
  await flush()
  priv().cardForChatWork(a)
  priv().delegateFrom(a, '최팀원', '로그인 버튼 고쳐 주세요')
  await flush()
  const text = '@최팀원 회사 소개 페이지도 새로 만들어 줘'
  office.sendChat(text, [], tm.id, 'wait')
  await flush()
  const chatId = chatIdOf(text)
  const top = snap().tasks.find((x) => x.requests?.some((r) => r.chatId === chatId))!
  const req = top.requests!.find((r) => r.chatId === chatId)!
  assert.equal(req.isUnsorted, true)
  assert.equal(req.toStaffId, b)
  notices.length = 0
  const msg = priv().classifyRequest(a, req.id, 'new')
  assert.match(msg, /propose_plan\(task: "/)
  const split = snap().tasks.find((x) => x.fromChat?.chatId === chatId)!
  assert.ok(split, '새 카드')
  assert.equal(split.assigneeId, a, '리더 카드로 받아 계획을 올리게')
  assert.ok(!split.plan, '계획 전 — 하위 업무 없음')
  assert.ok(priv().isWorkingOn(a, split.id), 'propose_plan(task)이 이 카드를 고를 수 있다')
  assert.ok(noticeTitles().includes('새 일로 보고 계획을 만들고 있어요. 승인하시면 시작해요.'))
  assert.equal(card(top.id).requests!.some((r) => r.id === req.id), false, '하던 업무에서는 뗀다')
  // 말은 팀원이 이미 받았다 (규칙표 C, 대표 결정 12-09) — 가른 뒤 다시 전하지 않는다
  const heldB = (office as unknown as { waitingMsgs: { list(id: string): { text: string }[] } }).waitingMsgs.list(b)
  assert.equal(heldB.filter((w) => w.text.includes('회사 소개 페이지')).length + rt(b).sent.filter((m) => m.includes('회사 소개 페이지')).length, 1, '팀원에게 한 번 전해진다')
})

// ── QA 12-09 검수 실패 고치기 ──

const plansOf = () => snap().tasks.filter((x) => !x.parentId)

test('(1) 계획 진행 중 리더가 쉴 때 온 말도 그 기획에 분류 대기로 붙고, 대화 번호로 가르면 "계획은 그대로" 알림 — 고아 카드 없음', async () => {
  const { tm, a, b } = await team()
  const { id } = await approvedPlan(a, [['기획', b]], '결제 붙이기', tm.id)
  assert.notEqual(office.snapshot().staff.find((s) => s.id === a)?.status, 'working', '리더는 쉬는 중')
  const before = plansOf().length
  const text = '@정리드 결제 버튼 글자도 키워 주세요'
  office.sendChat(text, [], tm.id, 'wait')
  await settle()
  const chatId = chatIdOf(text)
  const req = card(id).requests!.find((r) => r.chatId === chatId)!
  assert.ok(req?.isUnsorted, '진행 중 기획에 분류 대기로')
  assert.match(rt(a).sent.at(-1)!, new RegExp(`요청 id: ${req.id}`), '리더 안내에 요청 id')
  notices.length = 0
  const added = priv().classifyRequest(a, String(chatId), 'add')
  assert.match(added, /add/, '대화 번호로도 찾는다')
  assert.match(added, /propose_plan을 다시 부르지 말고/, '승인된 계획엔 다시 결재하지 않게 안내 (실제 시험에서 리더가 다시 올림)')
  assert.ok(noticeTitles().includes("'결제 붙이기'에 추가했어요. 계획은 그대로예요."))
  assert.equal(notices.find((n) => n.title.includes('계획은 그대로예요'))?.taskId, id, '알림을 누르면 그 업무의 계획 카드를 연다 (대표 결정 12-09)')
  assert.equal(db.getChat(chatId)?.linkedTask?.isUnsorted, undefined)
  assert.equal(plansOf().length, before, '새 카드가 따로 생기지 않는다')
})

test('(2) 리더가 다른 일 중이어도 대표가 답장한 업무에 붙고, 묻는 말은 question으로 가르면 새 카드가 안 생긴다', async () => {
  const { tm, a, b } = await team()
  const { id } = await approvedPlan(a, [['기획', b]], '결제 붙이기', tm.id)
  // 리더는 다른 업무 O(방 없는 보드 카드)를 하는 중
  const other = office.createTask({ title: '로그인 고치기', detail: '', teamId: null })
  office.assignTask(other.id, a)
  await settle()
  assert.ok(priv().isWorkingOn(a, other.id))
  // 기획 P의 결재 말풍선(plan 메타)에 답장
  const planChat = db.recentChat(300).filter((m) => m.plan?.taskId === id).at(-1)
  const quoted = planChat ?? db.insertChat(a, '보고', undefined, undefined, tm.id, true, { taskId: id, reportKind: 'step' })
  const text = '결제 수단에 카카오페이도 넣어 주세요'
  office.sendChat(text, [], tm.id, 'wait', quoted.id)
  await flush()
  const chatId = chatIdOf(text)
  assert.ok(card(id).requests!.some((r) => r.chatId === chatId && r.isUnsorted), '답장한 업무(P)에 붙는다')
  assert.ok(!card(other.id).requests?.some((r) => r.chatId === chatId), '지금 하던 다른 일(O)에는 안 붙는다')
  // 묻는 말
  const q = '지금 어디까지 했어요?'
  office.sendChat(q, [], tm.id, 'wait', quoted.id)
  await flush()
  const qId = chatIdOf(q)
  const before = plansOf().length
  assert.match(priv().classifyRequest(a, String(qId), 'question'), /답만/)
  assert.equal(plansOf().length, before, '묻는 말은 새 카드가 되지 않는다')
  assert.ok(!card(id).requests!.some((r) => r.chatId === qId), '요청 목록에서도 뗀다')
  assert.equal(db.getChat(qId)?.linkedTask, undefined)
})

test('(2) 이번 턴에 받지 않은 기획도 제목을 정확히 적으면 고쳐 다시 올릴 수 있게 그 카드를 고른다', async () => {
  const src = fs.readFileSync(new URL('../src/main/office.ts', import.meta.url), 'utf8')
  assert.match(src, /namedOwn/, 'propose_plan이 내 진행 중 업무 제목을 찾는다')
})

test('(3) 팀원이 쉬는 중 직접 받은 말: 팀원이 바로 받고 리더는 깨우지 않음 → 다음 지시에 대화 번호로 알림, new면 리더 카드로 계획부터, question이면 기록만 (규칙표 C, 대표 결정 12-09)', async () => {
  const { tm, a, b } = await team()
  const sentA = rt(a).sent.length
  const text = '@최팀원 q.txt 파일 만들어 줘'
  office.sendChat(text, [], tm.id, 'wait')
  await settle()
  const chatId = chatIdOf(text)
  assert.ok(rt(b).sent.some((m) => m.includes('q.txt 파일 만들어 줘')), '팀원이 바로 받는다')
  assert.equal(rt(a).sent.length, sentA, '리더 턴을 새로 시작하지 않는다')
  assert.ok(!db.recentChat(50).some((m) => m.from !== 'me' && m.text.includes('먼저 확인해요')), '리더가 먼저 확인한다는 안내 없음')
  office.instruct(a, '다음 지시')
  const toLead = rt(a).sent.at(-1)!
  assert.match(toLead, /\[분류 대기\]/)
  assert.ok(toLead.includes(`requestId: "${chatId}"`), '리더 안내에 대화 번호')
  const sentB = rt(b).sent.length
  const before = plansOf().length
  assert.match(priv().classifyRequest(a, String(chatId), 'new'), /propose_plan\(task: "/)
  const made = plansOf().filter((x) => x.fromChat?.chatId === chatId)
  assert.equal(made.length, 1, '카드 하나만')
  assert.equal(plansOf().length, before + 1)
  assert.equal(made[0].assigneeId, a, '리더 카드로 받아 계획부터')
  assert.ok(priv().isWorkingOn(a, made[0].id))
  assert.equal(rt(b).sent.length, sentB, '가른 뒤 팀원에게 다시 전하지 않는다')
  // 묻는 말이면 기록만 — 팀원은 이미 받아 답한다
  rt(b).result('네 만들게요')
  await settle()
  const q = '@최팀원 오늘 몇 시에 끝나요?'
  office.sendChat(q, [], tm.id, 'wait')
  await settle()
  assert.ok(rt(b).sent.some((m) => m.includes('오늘 몇 시에 끝나요')), '팀원이 바로 받는다')
  const n = rt(b).sent.length
  assert.match(priv().classifyRequest(a, String(chatIdOf(q)), 'question'), /이미 받아/)
  await settle()
  assert.equal(rt(b).sent.length, n, '다시 전하지 않는다')
  assert.ok(!rt(b).sent.some((m) => m.includes('[대표 질문]')))
})

test('(3) 리더 기획이 결재 대기 중일 때 팀원에게 온 말은 그 기획에 분류 대기로 붙고 팀원이 받는다', async () => {
  const { tm, a, b } = await team()
  const parent = office.createTask({ title: '시험 일 Q', detail: '', teamId: null, assigneeId: a, room: tm.id })
  priv().saveTask({ ...card(parent.id), status: 'doing', plan: { spec: '기획서', subtasks: [{ title: '개발', detail: '', assigneeId: b, assigneeName: '' }], status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  await settle()
  const sentB = rt(b).sent.length
  const text = "@최팀원 시험 일 Q 말인데요, q.txt에 '큐' 뒤에 느낌표도 붙여 주세요"
  office.sendChat(text, [], tm.id, 'wait')
  await settle()
  const req = card(parent.id).requests?.find((r) => r.chatId === chatIdOf(text))
  assert.ok(req?.isUnsorted, '결재 대기 기획에 분류 대기')
  assert.equal(req.toStaffId, b)
  assert.ok(rt(b).sent.slice(sentB).some((m) => m.includes('느낌표도')), '팀원이 바로 받는다 (규칙표 C, 대표 결정 12-09)')
  assert.ok(!rt(a).sent.some((m) => m.includes(req.id)), '리더는 깨우지 않는다')
  office.instruct(a, '다음 지시')
  assert.ok(rt(a).sent.at(-1)!.includes(req.id), '리더 다음 지시에 요청 id와 함께 알림')
})

test('(4) 대화로 리더에게 일을 시키면 "계획부터" 안내가 붙고, 대화 번호로 new를 가르면 이미 생긴 카드를 쓴다 (카드 둘 안 생김)', async () => {
  const { tm, a } = await team()
  const text = '@정리드 a.txt 파일 만들어 줘'
  office.sendChat(text, [], tm.id)
  await settle()
  const msg = rt(a).sent.at(-1)!
  assert.match(msg, /\[새 지시\]/)
  assert.match(msg, /propose_plan/)
  const chatId = chatIdOf(text)
  priv().cardForChatWork(a)
  const before = plansOf().length
  assert.match(priv().classifyRequest(a, String(chatId), 'new'), /propose_plan/)
  assert.equal(plansOf().length, before, '도구를 쓰며 생긴 그 카드로 계획 — 새 카드 없음')
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.match(t('staff.leadGuide', {}, lang), /- question/, lang)
  // 12-30: 작은 일은 계획·결재 없이 바로 — 대화 안내와 리더 지침이 같은 말을 한다
  assert.match(msg, /작은 일이면 계획 없이 바로/)
  assert.match(t('staff.ctx.leaderGuide', {}, 'ko'), /작은 일.*계획·결재 없이 바로/)
  assert.match(t('staff.ctx.leaderGuide', {}, 'en'), /small jobs.*no plan or approval/)
})

test('이어서 한 말을 앞 업무에 붙이면 방금 저절로 생긴 빈 카드는 거둔다 (진행 중으로 남지 않게)', async () => {
  const { tm, a } = await team()
  const first = '@정리드 합계 버그 고쳐 줘'
  office.sendChat(first, [], tm.id)
  await settle()
  const log = (text: string) => (office as unknown as { log(id: string, type: string, text: string): void }).log(a, 'tool', text)
  log('ToolSearch select:x')
  log('mcp__office__team {}')
  const mine = () => office.snapshot().tasks.filter((x) => x.assigneeId === a)
  const n = mine().length
  log('Read src/a.js')
  assert.equal(mine().length, n + 1, '파일을 읽기 시작하면 카드가 생기고, 도구 찾기·팀 확인으로는 생기지 않는다')
  const top = mine().find((x) => x.fromChat?.chatId === chatIdOf(first))!
  rt(a).result('고쳤습니다.')
  await settle()
  const next = '@정리드 방금 그거 5개로 올려 줘'
  office.sendChat(next, [], tm.id)
  await settle()
  log('Read src/a.js')
  assert.equal(mine().length, n + 2)
  priv().attachToTask(a, top.id, chatIdOf(next))
  assert.equal(mine().length, n + 1, '빈 카드는 거두고')
  rt(a).result('5개로 올렸습니다.')
  await settle()
  assert.notEqual(card(top.id)?.status, 'doing', '붙인 업무가 이번 턴의 보고로 닫힌다')
})

// ── 리더 지시문 ──

test('리더 지시문: 작은 일은 바로, 되돌리기 어려운 일은 작아도 계획부터 — 분류 규칙이 4개 언어 모두에 있다', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    const text = t('staff.leadGuide', {}, lang)
    assert.ok(text.includes('classify_request'), lang)
    assert.ok(['add', 'change', 'new'].every((k) => text.includes(`- ${k}`)), lang)
  }
  assert.match(t('staff.leadGuide', {}, 'ko'), /작은 일.*계획·결재 없이/)
  assert.match(t('staff.leadGuide', {}, 'ko'), /자료 삭제·이전.*작아 보여도 계획부터/)
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) for (const k of ['staff.leadGuide', 'staff.ctx.leaderGuide', 'staff.msg.chatPlanFirst', 'staff.tool.request.splitPlan'] as const) assert.doesNotMatch(t(k, {}, lang), /크기와 상관없이 (?:새 )?(?:계획|mcp)|예외 없이|no exceptions|[Ww]hatever its size|例外なく|没有例外|不论大小[要，]/, `${k} ${lang}`)
})

test("'계획은 그대로예요' 알림·말풍선에서 계획 카드 열기 (대표 결정 12-09): 알림 표시·[계획 다시 보기] 조건", async () => {
  const { PLAN_FOCUS_PREFIX, planFromFocus, viewFromFocus } = await import('../src/shared/types.ts')
  const { showsPlanLink } = await import('../src/shared/taskRequests.ts')
  assert.equal(planFromFocus(`${PLAN_FOCUS_PREFIX}abc`), 'abc')
  assert.equal(planFromFocus('직원-id'), null)
  assert.equal(planFromFocus(PLAN_FOCUS_PREFIX), null)
  assert.equal(viewFromFocus(`${PLAN_FOCUS_PREFIX}abc`), null, '뷰 이동 표시와 겹치지 않는다')
  assert.equal(showsPlanLink({ kind: 'add' }, true), true)
  assert.equal(showsPlanLink({ kind: 'add', isUnsorted: true }, true), false, '분류 대기 중엔 아직')
  assert.equal(showsPlanLink({ kind: 'change' }, true), false, '수정은 다시 결재로 가므로 버튼 없음')
  assert.equal(showsPlanLink({ kind: 'add' }, false), false, '계획 없는 업무')
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(t('rh.note.viewPlan', {}, lang))
  const main = fs.readFileSync(new URL('../src/main/index.ts', import.meta.url), 'utf8')
  assert.match(main, /showWindow\(taskId \? PLAN_FOCUS_PREFIX \+ taskId : staffId\)/, 'OS 알림 클릭 → 계획 카드')
  const dialogs = fs.readFileSync(new URL('../src/renderer/features/work/WorkDialogs.tsx', import.meta.url), 'utf8')
  assert.match(dialogs, /openWorkCard\(taskId, 'plan'\)/)
})

// ── 완전 자율: 검토 자동 통과 (업무 보드 '자율 모드 검토 자동 통과') ──

/** 대화방에 남은 '검토를 자동으로 넘겼어요' 줄 */
const autoPassLines = () => db.recentChat(300).filter((m) => m.text.includes('검토를 자동으로 넘겼어요')).map((m) => m.text)

test('완전 자율이면 단계 카드가 검토 칸에 서지 않고 완료로 — 대표 클릭 없이 마지막 완료 보고까지, 넘길 때마다 대화방에 한 줄 (두 번 넘기지 않는다)', async () => {
  const { a, b, c } = await team()
  office.setAutoFull(true)
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c], ['개발', b]])
  const [k1, k2, k3] = kids
  rt(b).result('기획 끝')
  await settle()
  assert.equal(card(k1).status, 'done', '검토 칸을 거치지 않는다')
  assert.equal(card(id).plan?.handoffFor, k2, '리더 단계 검토는 그대로 (대표 버튼 없음)')
  rt(a).result('좋아요')
  await settle()
  assert.equal(card(k2).status, 'doing')
  rt(c).result('디자인 끝')
  await settle()
  assert.equal(card(k2).status, 'done')
  rt(a).result('좋아요')
  await settle()
  assert.equal(card(k3).status, 'doing')
  rt(b).result('개발 끝')
  await settle()
  assert.equal(card(id).plan?.isAggregating, true, '마지막 단계 뒤 리더 취합')
  rt(a).result('최종 보고')
  await settle()
  assert.equal(card(id).status, 'done', '기획 카드도 검토 없이 완료')
  assert.equal(card(id).result, '최종 보고')
  assert.ok(kids.every((k) => card(k).status === 'done'))
  const lines = autoPassLines()
  assert.equal(lines.length, 4, '단계 3개 + 기획 1개 — 한 번씩만')
  assert.ok(['기획', '디자인', '개발', '결제 붙이기'].every((title) => lines.filter((l) => l.includes(`"${title}"`)).length === 1))
  // 끝난 단계를 다시 움직여도 다시 넘기지 않는다
  office.updateTask(k1, { status: 'done' })
  await settle()
  assert.equal(autoPassLines().length, 4)
})

test('자율이 꺼져 있으면 지금처럼 단계 카드·기획 카드가 검토 칸에서 대표를 기다리고, 자동 통과 줄도 없다', async () => {
  const { a, b, c } = await team()
  const { id, kids } = await approvedPlan(a, [['기획', b], ['디자인', c]])
  rt(b).result('기획 끝')
  await settle()
  assert.equal(card(kids[0]).status, 'review', '대표 검토를 기다린다')
  rt(a).result('좋아요')
  await settle()
  rt(c).result('디자인 끝')
  await settle()
  assert.equal(card(kids[1]).status, 'review')
  rt(a).result('최종 보고')
  await settle()
  assert.equal(card(id).status, 'review', '기획 카드도 검토 칸에')
  assert.deepEqual(autoPassLines(), [])
})
