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
  classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new'): string
  isWorkingOn(staffId: string, taskId: string): boolean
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
const notices: { title: string; body: string }[] = []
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
  office.on('notify', (n: { title: string; body: string }) => notices.push(n))
  notices.length = 0
  return { tm, a, b, c }
}

/** 리더 a의 기획(단계마다 담당)을 승인한다 */
async function approvedPlan(a: string, steps: [string, string][], title = '결제 붙이기') {
  const parent = office.createTask({ title, detail: '', teamId: null, assigneeId: a })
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
})

// ── 리더 지시문 ──

test('리더 지시문: 작은 일 예외가 빠지고 분류 규칙이 4개 언어 모두에 있다', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    const text = t('staff.leadGuide', {}, lang)
    assert.ok(text.includes('classify_request'), lang)
    assert.ok(['add', 'change', 'new'].every((k) => text.includes(`- ${k}`)), lang)
  }
  assert.doesNotMatch(t('staff.leadGuide', {}, 'ko'), /기획안 없이 직접 처리해도/)
  assert.doesNotMatch(t('staff.leadGuide', {}, 'en'), /without a plan\./)
})
