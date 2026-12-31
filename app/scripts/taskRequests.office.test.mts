// 업무 요청 목록 (dev-reference 49절, 대표 확정 12-07 '리더가 총괄'): 실제 Office로 요청 자동 연결·다시 요청·체크·가르기·다시 열기·옮기기를 확인한다
// delegateCardHold.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'task-requests-'))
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
  waitingMsgs: { list(id: string): { text: string }[] }
  cardForChatWork(id: string): void
  delegateFrom(l: string, m: string, i: string): string
  checkRequest(staffId: string, requestId: string, state: 'done' | 'skipped' | 'doing', note?: string): string
  classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new' | 'question'): string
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

// ── 1. 리더 자기 카드에 추가 요청 ──

test('리더가 대화 지시 카드로 일하는 중 대표가 리더에게 더 말하면: 그 카드에 add 요청·말풍선 linkedTask·지시 글에 요청 id, 리더 알림·새 카드 없음', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const req = reqOfChat(id, addId)
  assert.ok(req, '카드 requests에 붙는다')
  assert.equal(req.kind, 'add')
  assert.equal(req.toStaffId, a)
  assert.equal(req.state, 'todo')
  assert.match(req.text, /파랗게/)
  assert.deepEqual(chat(addId)?.linkedTask, { taskId: id, requestId: req.id, kind: 'add', isUnsorted: true }, '일하는 중 온 말은 분류 대기 (76절)')
  assert.equal(req.isUnsorted, true)
  assert.equal(delivery(addId, a)?.state, 'waiting', '일하는 중이라 대기 메시지')
  const held = waiting(a)
  assert.equal(held.length, 1, '리더에게 별도 알림이 가지 않는다 (대기 메시지는 그 말 하나)')
  assert.ok(held[0].text.includes(req.id), '리더에게 간 지시 글에 요청 id')
  assert.ok(held[0].text.includes('classify_request'), '먼저 가르라는 안내')
  // 지금 턴이 끝나고 대기 메시지를 받아 도구를 써도 그 말로 새 카드가 생기지 않는다
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  assert.ok(rt(a).sent.some((s) => s.includes(req.id)), '대기 메시지가 전해진다')
  rt(a).init()
  await flush()
  priv().cardForChatWork(a)
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === addId).length, 0, '새 카드 없음')
})

// ── 2. 팀원에게 직접 말하면 맨 위(리더) 카드에, 리더에게 알림 ──

test('일하는 팀원을 @로 부르면: 팀원 대기 메시지에 줄 서고, 리더 카드에 toStaffId=팀원 분류 대기 요청, 일하는 리더는 끊지도 줄 세우지도 않고 다음 지시에 알림 (규칙표 C, 대표 결정 12-09)', async () => {
  const { team, a, b, id } = await start()
  priv().delegateFrom(a, '최팀원', '로그인 버튼 고쳐 주세요')
  rt(b).init()
  await flush()
  const sentA = rt(a).sent.length
  const text = '@최팀원 글자도 키워 주세요'
  office.sendChat(text, [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf(text)
  const req = reqOfChat(id, chatId)
  assert.ok(req, '맨 위(리더) 카드에 붙는다')
  assert.equal(req.kind, 'add')
  assert.equal(req.toStaffId, b)
  assert.deepEqual(chat(chatId)?.linkedTask, { taskId: id, requestId: req.id, kind: 'add', isUnsorted: true })
  // 말은 팀원에게 그대로 — 일하는 중이니 대기 메시지
  assert.ok(waiting(b).some((w) => w.text.includes('글자도 키워')), '팀원 대기 메시지에 줄 선다')
  assert.equal(delivery(chatId, b)?.state, 'waiting')
  assert.equal(delivery(chatId, a), undefined, '리더는 받는 사람이 아니다')
  // 리더는 깨우지 않는다 — 대기 메시지도, 새로 보낸 지시도 없다
  assert.equal(waiting(a).length, 0)
  assert.equal(rt(a).sent.length, sentA)
  assert.ok(!db.recentChat(50).some((m) => m.from === a && m.ts >= chat(chatId)!.ts), '리더 글이 대화방에 생기지 않는다')
  // 리더가 다음 지시를 받을 때 알림이 함께 간다 (한 번만)
  office.instruct(a, '다음 지시')
  const next = rt(a).sent.at(-1)!
  assert.ok(next.startsWith('다음 지시'))
  assert.ok(next.includes('[분류 대기]') && next.includes(req.id) && next.includes('최팀원'))
  assert.ok(next.includes('이미 최팀원에게 전해졌어요'))
  office.instruct(a, '그다음 지시')
  assert.ok(!rt(a).sent.at(-1)!.includes('[분류 대기]'), '알림은 한 번만')
  // 완료 보고 전 체크에 그 요청이 남아 있다
  assert.ok(card(id)!.requests!.some((r) => r.id === req.id && r.isUnsorted))
})

test('위임받은 팀원에게 직접 말할 때 리더가 쉬는 중(맡기고 턴 끝)이어도 리더를 깨우지 않고, 다음에 깨어날 때 알림', async () => {
  const { team, a, b, id } = await start()
  priv().delegateFrom(a, '최팀원', '로그인 버튼 고쳐 주세요')
  rt(b).init()
  rt(a).result('최팀원에게 맡겼어요')
  await settle()
  assert.notEqual(snap().staff.find((s) => s.id === a)?.status, 'working')
  const before = rt(a).sent.length
  const text = '@최팀원 글자도 키워 주세요'
  office.sendChat(text, [], team.id, 'wait')
  await flush()
  const req = reqOfChat(id, chatIdOf(text))
  assert.ok(req)
  assert.equal(req.toStaffId, b)
  assert.equal(rt(a).sent.length, before, '쉬는 리더에게 턴을 새로 시작하지 않는다')
  assert.equal(waiting(a).length, 0)
  assert.notEqual(snap().staff.find((s) => s.id === a)?.status, 'working')
  assert.ok(waiting(b).some((w) => w.text.includes('글자도 키워')), '일하는 팀원 대기 메시지에')
  // 팀원 보고 등으로 리더가 깨어나면 함께 전한다
  office.instruct(a, '[팀원 보고] 끝났어요')
  assert.ok(rt(a).sent.at(-1)!.includes(req.id))
})

test('쉬는 팀원을 @로 부르면 그 팀원이 바로 받고, 리더는 깨우지 않는다 (붙을 업무 없음 → 다음 지시에 대화 번호로 알림)', async () => {
  const team = office.createTeam(`팀${++teamSeq}`, '#888')
  const a = hire('정리드', team.id)
  const b = hire('최팀원', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  const sentA = rt(a).sent.length
  const text = '@최팀원 오늘 몇 시에 끝나요?'
  office.sendChat(text, [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf(text)
  assert.ok(rt(b).sent.some((m) => m.includes('오늘 몇 시에 끝나요')), '팀원이 바로 받는다')
  assert.equal(delivery(chatId, b)?.state, 'received')
  assert.equal(rt(a).sent.length, sentA, '리더 턴 없음')
  assert.equal(waiting(a).length, 0)
  office.instruct(a, '다음 지시')
  assert.ok(rt(a).sent.at(-1)!.includes(`requestId: "${chatId}"`), '다음 지시에 대화 번호로 알림')
  // 묻는 말로 가르면 기록만 — 팀원에게 다시 전하지 않는다
  const n = rt(b).sent.length
  assert.match(priv().classifyRequest(a, String(chatId), 'question'), /이미 받아/)
  await flush()
  assert.equal(rt(b).sent.length, n)
  assert.equal(waiting(b).length, 0)
})

// ── 3. 제외 ──

test('제외: 직원이 쉬는 중이면 연결 없음', async () => {
  const { team, a, id } = await start()
  rt(a).result('끝났어요')
  await settle()
  const n = card(id)!.requests!.length
  office.sendChat('@정리드 하나 더 해 주세요', [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf('@정리드 하나 더 해 주세요')
  assert.equal(chat(chatId)?.linkedTask, undefined)
  assert.equal(card(id)!.requests!.length, n)
})

test('제외: 연습 카드면 연결 없음', async () => {
  const { team, a, id } = await start()
  const cur = priv().tasks.get(id)!
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...cur, isPractice: true })
  const addId = await sayMore(team.id)
  assert.equal(chat(addId)?.linkedTask, undefined)
  assert.equal(reqOfChat(id, addId), undefined)
  assert.equal(waiting(a).length, 1)
})

test('제외: 빠른 대화 방이면 연결 없음', async () => {
  const s = office.startQuickChat({ provider: 'claude', approvalMode: 'default' })
  runtimes.set(s.id, lastRuntime!)
  const room = `quick:${s.id}`
  office.sendChat('첫 말', [], room)
  await flush()
  rt(s.id).init()
  await flush()
  office.sendChat('둘째 말', [], room, 'wait')
  await flush()
  const chatId = chatIdOf('둘째 말')
  assert.equal(chat(chatId)?.linkedTask, undefined)
  assert.ok(!snap().tasks.some((x) => x.requests?.some((r) => r.chatId === chatId)))
})

test('제외: /명령이면 연결 없음', async () => {
  const { team, id } = await start()
  office.sendChat('@정리드 /compact', [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf('@정리드 /compact')
  assert.equal(chat(chatId)?.linkedTask, undefined)
  assert.equal(reqOfChat(id, chatId), undefined)
  assert.equal(card(id)!.requests!.length, 1)
})

// ── 4. 다시 요청 → 수정 요청 ──

test('reworkTask(검토 카드): change 요청, 고칠 점이 없으면 reworkRequestText', async () => {
  const { a, id } = await start()
  rt(a).result('끝났어요')
  await settle()
  office.updateTask(id, { status: 'review' })
  office.reworkTask(id, '버튼 색 바꿔')
  const change = card(id)!.requests!.filter((r) => r.kind === 'change')
  assert.equal(change.length, 1)
  assert.equal(change[0].text, '버튼 색 바꿔')
  assert.equal(change[0].toStaffId, a)
  assert.equal(change[0].state, 'todo')
  rt(a).init()
  rt(a).result('바꿨어요')
  await settle()
  office.updateTask(id, { status: 'review' })
  office.reworkTask(id, '  ')
  const after = card(id)!.requests!.filter((r) => r.kind === 'change')
  assert.equal(after.length, 2)
  assert.equal(after[1].text, t('officeMsg.reworkRequestText'))
})

test('다시 요청하며 적은 고칠 점은 지식 창고에 남고, 비슷한 다음 일을 맡길 때 함께 간다', async () => {
  const { a, id } = await start()
  rt(a).result('끝났어요')
  await settle()
  office.updateTask(id, { status: 'review' })
  office.reworkTask(id, '표에 전주 대비 칸을 넣어 줘')
  const kept = () => office.knowledgeList().filter((e) => e.kind === 'feedback')
  assert.deepEqual(kept().map((e) => [e.title, e.body]), [[card(id)!.title, '표에 전주 대비 칸을 넣어 줘']])
  rt(a).init()
  rt(a).result('넣었어요')
  await settle()
  office.updateTask(id, { status: 'review' })
  office.reworkTask(id, ' ')
  assert.equal(kept().length, 1, '적은 말이 없으면 남기지 않는다')
  rt(a).init()
  rt(a).result('끝')
  await settle()
  const next = office.createTask({ title: card(id)!.title, detail: '', teamId: null })
  office.assignTask(next.id, a)
  await settle()
  assert.ok(rt(a).sent.some((x) => String((x as { text?: string }).text ?? x).includes('전주 대비 칸')))
})

test('reworkTask(하위 카드): 맨 위 카드에 change 요청 (toStaffId = 하위 담당)', async () => {
  const team = office.createTeam('기획팀', '#888')
  const a = hire('정리드', team.id)
  const b = hire('최팀원', team.id)
  office.updateTeam(team.id, { leadId: a })
  const top = office.createTask({ title: '기획', detail: '기획 업무', teamId: team.id, assigneeId: a })
  const child = office.createTask({ title: '하위', detail: '하위 업무', teamId: team.id, assigneeId: b, parentId: top.id })
  assert.equal(child.parentId, top.id)
  office.updateTask(child.id, { status: 'review' })
  office.reworkTask(child.id, '버튼 색 바꿔')
  const reqs = card(top.id)!.requests!
  const change = reqs.find((r) => r.kind === 'change')
  assert.ok(change, '맨 위 카드에 붙는다')
  assert.equal(change.text, '버튼 색 바꿔')
  assert.equal(change.toStaffId, b)
  assert.ok(!card(child.id)!.requests?.some((r) => r.kind === 'change'), '하위 카드에는 붙지 않는다')
})

// ── 5. 반영 체크·가르기 ──

test('완료로 간 카드에 todo 추가 요청이 남으면 unresolvedRequests, check_request done이면 사라짐', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const req = reqOfChat(id, addId)!
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  // 같은 카드로 이어질 대기 메시지(붙은 추가 요청)가 남아 있으면 카드를 먼저 닫지 않는다
  assert.equal(card(id)!.status, 'doing', '이어진 말을 기다리는 동안 진행 중')
  assert.ok(rt(a).sent.some((x) => x.includes(req.id)), '대기 메시지가 전해진다')
  rt(a).init()
  await flush()
  rt(a).result('파랗게도 바꿨어요')
  await settle()
  const c = card(id)!
  assert.ok(c.status === 'done' || c.status === 'review', `완료 보고 상태 (${c.status})`)
  assert.equal(c.unresolvedRequests, 1)
  priv().checkRequest(a, req.id, 'done', '반영함')
  const after = card(id)!
  assert.equal(after.unresolvedRequests, undefined)
  const r = after.requests!.find((x) => x.id === req.id)!
  assert.equal(r.state, 'done')
  assert.equal(r.note, '반영함')
  assert.equal(typeof r.checkedAt, 'number')
})

test('대기 중인 이어진 말을 대표가 취소하면: 요청을 떼고 표시를 지우며, 턴이 끝나면 카드는 그대로 닫힌다', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  assert.ok(reqOfChat(id, addId))
  const held = waiting(a)
  assert.equal(held.length, 1)
  await office.waitingAction(a, held[0].id, 'cancel')
  assert.equal(reqOfChat(id, addId), undefined, '요청을 뗀다')
  assert.equal(chat(addId)?.linkedTask, undefined)
  assert.equal(card(id)!.status, 'doing', '하던 턴은 계속')
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  const c = card(id)!
  assert.ok(c.status === 'done' || c.status === 'review', `이어질 말이 없으니 닫힌다 (${c.status})`)
  assert.equal(c.unresolvedRequests, undefined)
})

test('classifyRequest change: 요청 kind와 말풍선 linkedTask.kind가 change로', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const req = reqOfChat(id, addId)!
  priv().classifyRequest(a, req.id, 'change')
  assert.equal(reqOfChat(id, addId)?.kind, 'change')
  assert.deepEqual(chat(addId)?.linkedTask, { taskId: id, requestId: req.id, kind: 'change' })
})

test('classifyRequest new: 요청을 떼고 새 카드(fromChat 같은 말), linkedTask는 새 카드 initial', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const req = reqOfChat(id, addId)!
  priv().classifyRequest(a, req.id, 'new')
  assert.equal(reqOfChat(id, addId), undefined, '원래 카드에서 떨어진다')
  const fresh = snap().tasks.find((x) => x.id !== id && x.fromChat?.chatId === addId)
  assert.ok(fresh, '새 카드')
  assert.equal(fresh.requests?.[0]?.kind, 'initial')
  assert.equal(fresh.requests?.[0]?.chatId, addId)
  assert.deepEqual(chat(addId)?.linkedTask, { taskId: fresh.id, requestId: `${fresh.id}:initial`, kind: 'initial' })
})

test('classify·check를 담당이 아닌 직원이 부르면 notYours', async () => {
  const { team, b, id } = await start()
  const addId = await sayMore(team.id)
  const req = reqOfChat(id, addId)!
  assert.equal(priv().classifyRequest(b, req.id, 'change'), t('staff.tool.request.notYours'))
  assert.equal(priv().checkRequest(b, req.id, 'done'), t('staff.tool.request.notYours'))
  assert.equal(reqOfChat(id, addId)?.kind, 'add')
  assert.equal(reqOfChat(id, addId)?.state, 'todo')
})

// ── 6. attach_to_task ──

async function doneLeaderCard() {
  const s = await start()
  rt(s.a).result('끝났어요')
  await settle()
  assert.equal(card(s.id)?.status, 'done')
  return s
}

test('attachToTask: 2일 전 끝난 리더 카드에 같은 방 말을 붙이면 doing으로 다시 열림·요청·linkedTask', async () => {
  const { team, a, id } = await doneLeaderCard()
  ageDone(id, 2 * DAY)
  const text = '@정리드 아까 그거 색만 바꿔 주세요'
  office.sendChat(text, [], team.id)
  await flush()
  rt(a).init()
  await flush()
  const chatId = chatIdOf(text)
  assert.equal(chat(chatId)?.linkedTask, undefined, '쉬는 중에 받은 말은 자동 연결 안 됨')
  priv().attachToTask(a, id, chatId)
  assert.equal(card(id)?.status, 'doing')
  const req = reqOfChat(id, chatId)
  assert.ok(req)
  assert.equal(req.kind, 'add')
  assert.deepEqual(chat(chatId)?.linkedTask, { taskId: id, requestId: req.id, kind: 'add' })
  assert.equal(delivery(chatId, a)?.taskId, id)
})

test('attachToTask: 4일 전 끝난 카드면 tooOld, 변화 없음', async () => {
  const { team, a, id } = await doneLeaderCard()
  ageDone(id, 4 * DAY)
  const text = '@정리드 아까 그거 색만 바꿔 주세요'
  office.sendChat(text, [], team.id)
  await flush()
  const chatId = chatIdOf(text)
  const n = card(id)!.requests!.length
  assert.equal(priv().attachToTask(a, id, chatId), t('staff.tool.attach.tooOld'))
  assert.equal(card(id)?.status, 'done')
  assert.equal(card(id)!.requests!.length, n)
  assert.equal(chat(chatId)?.linkedTask, undefined)
})

test('attachToTask: 다른 방 말이면 noChat', async () => {
  const { a, id } = await doneLeaderCard()
  const text = '@정리드 전체 방에서 하는 말'
  office.sendChat(text)
  await flush()
  const chatId = chatIdOf(text)
  assert.equal(priv().attachToTask(a, id, chatId), t('staff.tool.attach.noChat'))
  assert.equal(card(id)?.status, 'done')
  assert.equal(reqOfChat(id, chatId), undefined)
})

// ── 7. 대표가 연결 바꾸기 ──

test("moveTaskRequest 'none': 요청을 떼고 linkedTask 없어짐", async () => {
  const { team, id } = await start()
  const addId = await sayMore(team.id)
  const m = office.moveTaskRequest(addId, 'none')
  assert.ok(m)
  assert.equal(m.linkedTask, undefined)
  assert.equal(chat(addId)?.linkedTask, undefined)
  assert.equal(reqOfChat(id, addId), undefined)
})

test('moveTaskRequest(하위 카드 id): 맨 위 카드로 옮겨 붙음', async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const top = office.createTask({ title: '다른 업무', detail: '다른 업무', teamId: team.id, assigneeId: a })
  const child = office.createTask({ title: '하위', detail: '하위', teamId: team.id, parentId: top.id })
  office.moveTaskRequest(addId, child.id)
  assert.equal(reqOfChat(id, addId), undefined, '원래 카드에서 떨어진다')
  const moved = reqOfChat(top.id, addId)
  assert.ok(moved, '맨 위 카드에 붙는다')
  assert.equal(moved.state, 'todo')
  assert.equal(moved.toStaffId, a)
  assert.equal(reqOfChat(child.id, addId), undefined)
  assert.deepEqual(chat(addId)?.linkedTask, { taskId: top.id, requestId: moved.id, kind: 'add' })
})

test("moveTaskRequest(같은 카드, 'change'): 표시만 수정 요청으로 바뀜", async () => {
  const { team, id } = await start()
  const addId = await sayMore(team.id)
  const before = reqOfChat(id, addId)
  assert.ok(before)
  const m = office.moveTaskRequest(addId, id, 'change')
  const after = reqOfChat(id, addId)
  assert.equal(after?.id, before.id, '같은 요청 그대로')
  assert.equal(after?.kind, 'change')
  assert.deepEqual(m?.linkedTask, { taskId: id, requestId: before.id, kind: 'change' })
  office.moveTaskRequest(addId, id, 'add')
  assert.equal(reqOfChat(id, addId)?.kind, 'add')
  assert.equal(chat(addId)?.linkedTask?.kind, 'add')
})

test("moveTaskRequest(다른 카드, 'change'): 수정 요청으로 옮겨 붙음", async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  const other = office.createTask({ title: '다른 업무', detail: '다른 업무', teamId: team.id, assigneeId: a })
  office.moveTaskRequest(addId, other.id, 'change')
  const moved = reqOfChat(other.id, addId)
  assert.equal(moved?.kind, 'change')
  assert.equal(chat(addId)?.linkedTask?.kind, 'change')
  assert.equal(reqOfChat(id, addId), undefined)
})

test("moveTaskRequest 'new': 새 카드로", async () => {
  const { team, id } = await start()
  const addId = await sayMore(team.id)
  const m = office.moveTaskRequest(addId, 'new')
  assert.equal(reqOfChat(id, addId), undefined)
  const fresh = snap().tasks.find((x) => x.id !== id && x.fromChat?.chatId === addId)
  assert.ok(fresh)
  assert.deepEqual(m?.linkedTask, { taskId: fresh.id, requestId: `${fresh.id}:initial`, kind: 'initial' })
})

// ── 이 방의 업무 [그만두기]: 대화 지시 카드 ──

test('일하는 중인 대화 지시 카드를 그만두면 닫히고, 멈춘 턴이 늦게 끝나도 그만둠 그대로', async () => {
  const { a, id } = await start()
  assert.equal(card(id)?.status, 'doing')
  assert.equal(office.quitTasks([id]), 1)
  assert.equal(card(id)?.status, 'done')
  rt(a).result('멈췄어요')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.match(card(id)?.result ?? '', /그만/)
})

test('결재함 [이 일 멈추기]로 할 일로 돌아온 대화 지시 카드도 그만두면 닫힌다', async () => {
  const { a, id } = await start()
  await office.interrupt(a)
  rt(a).result('멈췄어요')
  await settle()
  assert.equal(card(id)?.status, 'todo')
  assert.equal(office.quitTasks([id]), 1)
  assert.equal(card(id)?.status, 'done')
})

// ── 새 업무로 바꾼 말을 받은 직원의 업무로 잇기 ──

const cardsOfChat = (chatId: number) => snap().tasks.filter((x) => x.fromChat?.chatId === chatId)

test("바꾸기 'new': 일하던 리더가 받은 말 → 새 카드는 리더 담당·진행 중, 턴이 끝나면 닫히고 옛 업무는 그대로", async () => {
  const { team, a, id } = await start()
  const text = '@정리드 버튼도 파랗게 해 주세요'
  office.sendChat(text, [], team.id, 'now')
  await flush()
  const addId = chatIdOf(text)
  assert.ok(reqOfChat(id, addId), '일하던 카드에 붙었다')
  office.moveTaskRequest(addId, 'new')
  const fresh = cardsOfChat(addId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, a)
  assert.equal(fresh[0].status, 'doing')
  assert.equal(delivery(addId, a)?.taskId, fresh[0].id)
  assert.equal(reqOfChat(id, addId), undefined)
  assert.equal(card(id)?.status, 'doing', '하던 일은 끊기지 않는다')
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  if (card(fresh[0].id)?.status === 'doing') {
    rt(a).result('버튼도 고쳤어요')
    await settle()
  }
  assert.ok(['done', 'review'].includes(card(id)!.status), '옛 업무도 닫힌다')
  assert.ok(['done', 'review'].includes(card(fresh[0].id)!.status), `새 카드가 진행 중에 갇히지 않는다 (${card(fresh[0].id)?.status})`)
  assert.equal(cardsOfChat(addId).length, 1)
})

test("바꾸기 'new': 팀원이 직접 받은 말(리더 카드에 붙음) → 새 카드는 그 팀원 담당·진행 중, 팀원 턴이 끝나면 닫힘", async () => {
  const { team, a, b, id } = await start()
  priv().delegateFrom(a, '최팀원', '로그인 버튼 고쳐 주세요')
  rt(b).init()
  await flush()
  const text = '@최팀원 글자도 키워 주세요'
  office.sendChat(text, [], team.id)
  await flush()
  const chatId = chatIdOf(text)
  assert.ok(reqOfChat(id, chatId), '리더 카드에 붙었다')
  office.moveTaskRequest(chatId, 'new')
  const fresh = cardsOfChat(chatId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, b)
  assert.equal(fresh[0].status, 'doing')
  assert.equal(reqOfChat(id, chatId), undefined)
  assert.equal(delivery(chatId, b)?.taskId, fresh[0].id)
  rt(b).result('버튼 고쳤어요')
  await settle()
  rt(b).result('글자도 키웠어요')
  await settle()
  assert.ok(['done', 'review'].includes(card(fresh[0].id)!.status), `(${card(fresh[0].id)?.status})`)
  assert.equal(cardsOfChat(chatId).length, 1)
})

test("바꾸기 'new': 대기 중인 말 → 담당만 두고, 시작할 때 진행 중", async () => {
  const { team, a } = await start()
  const addId = await sayMore(team.id)
  assert.equal(waiting(a).length, 1)
  office.moveTaskRequest(addId, 'new')
  const fresh = cardsOfChat(addId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, a)
  assert.equal(fresh[0].status, 'todo', '아직 시작 전')
  rt(a).result('끝났어요')
  await settle()
  assert.equal(card(fresh[0].id)?.status, 'doing', '시작하면 진행 중')
  assert.equal(cardsOfChat(addId).length, 1)
})

test("바꾸기 'new': 이미 끝낸 말 → 그 직원 담당, 그 보고를 이어 확인 대기", async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  rt(a).result('버튼도 파랗게 했어요')
  await settle()
  const d = delivery(addId, a)
  assert.equal(d?.state, 'done')
  assert.ok(d?.reportId)
  office.moveTaskRequest(addId, 'new')
  const fresh = cardsOfChat(addId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, a)
  assert.equal(fresh[0].status, 'review')
  assert.equal(fresh[0].reportChat?.chatId, d.reportId)
  assert.notEqual(fresh[0].id, id)
})

test("바꾸기 'new': 여러 명이 받은 말 → 첫 직원이 담당, 카드는 하나", async () => {
  const { team, a, b } = await start()
  const text = '@정리드 @최팀원 문구도 다듬어 주세요'
  office.sendChat(text, [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf(text)
  const first = chat(chatId)!.deliveries![0].staffId
  assert.ok([a, b].includes(first))
  office.moveTaskRequest(chatId, 'new')
  const fresh = cardsOfChat(chatId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, first)
})

test("바꾸기 'new': 받은 직원이 없으면 담당 없는 할 일", async () => {
  const { team, a } = await start()
  rt(a).result('끝났어요')
  await settle()
  // 쉬는 직원에게 한 말은 업무에 안 붙는다 → 직원 몫 표시를 지워 받은 직원이 없는 말로
  office.sendChat('@정리드 문서 정리', [], team.id, 'wait')
  await flush()
  const chatId = chatIdOf('@정리드 문서 정리')
  db.updateChatMeta(chatId, (m) => ({ ...m, deliveries: undefined }))
  office.moveTaskRequest(chatId, 'new')
  const fresh = cardsOfChat(chatId)
  assert.equal(fresh.length, 1)
  assert.ok(!fresh[0].assigneeId)
  assert.equal(fresh[0].status, 'todo')
})

test("바꾸기 'new': 그 말로 이미 생긴 카드가 있는데 linkedTask가 없는 옛 글 → 카드를 또 만들지 않고 잇는다 (끝난 카드도)", async () => {
  const { a, chatId, id } = await start()
  db.updateChatMeta(chatId, (m) => ({ ...m, linkedTask: undefined }))
  office.moveTaskRequest(chatId, 'new')
  assert.equal(cardsOfChat(chatId).length, 1)
  assert.deepEqual(chat(chatId)?.linkedTask, { taskId: id, requestId: `${id}:initial`, kind: 'initial' })
  rt(a).result('끝났어요')
  await settle()
  assert.ok(['done', 'review'].includes(card(id)!.status))
  db.updateChatMeta(chatId, (m) => ({ ...m, linkedTask: undefined }))
  office.moveTaskRequest(chatId, 'new')
  assert.equal(cardsOfChat(chatId).length, 1, '끝난 카드도 같은 기준')
  assert.equal(chat(chatId)?.linkedTask?.taskId, id)
})

test("바꾸기 'new' 뒤 리더가 classify_request('new')·propose_plan을 불러도 같은 카드", async () => {
  const { team, a, id } = await start()
  const addId = await sayMore(team.id)
  office.moveTaskRequest(addId, 'new')
  const fresh = cardsOfChat(addId)[0]
  priv().classifyRequest(a, `${fresh.id}:initial`, 'new')
  priv().classifyRequest(a, String(addId), 'new')
  assert.equal(cardsOfChat(addId).length, 1)
  assert.equal(card(fresh.id)?.assigneeId, a)
  assert.notEqual(fresh.id, id)
  // propose_plan은 이 턴의 카드 목록에서 고른다 — 새 카드가 리더의 카드 목록에 있다
  const cardIds = ((office as unknown as { origins: Map<string, { cardId?: string; taskId?: string }[]> }).origins.get(a) ?? []).map((o) => o.cardId ?? o.taskId)
  assert.ok(cardIds.includes(fresh.id))
})

test("바꾸기 'new': 리더가 그 말로 팀원에게 맡긴 뒤 바꿈 → 맡긴 일의 리더 카드도 새 카드, 팀원 보고로 새 카드가 닫힘", async () => {
  const { team, a, b, id } = await start()
  const addId = await sayMore(team.id, '@정리드 팝업도 고쳐 주세요')
  rt(a).result('로그인 화면 고쳤어요')
  await settle()
  assert.equal(chat(addId) && delivery(addId, a)?.state, 'received')
  priv().delegateFrom(a, '최팀원', '팝업 고쳐 주세요')
  const origins = (office as unknown as { origins: Map<string, { kind: string; parentCardId?: string; parentChatId?: number }[]> }).origins
  const o = origins.get(b)?.find((x) => x.kind === 'delegate')
  assert.ok(o, '맡긴 일 출처')
  o.parentChatId = addId
  office.moveTaskRequest(addId, 'new')
  const fresh = cardsOfChat(addId)
  assert.equal(fresh.length, 1)
  assert.equal(fresh[0].assigneeId, a)
  assert.equal(fresh[0].status, 'doing', '팀원이 끝낼 때까지 진행 중')
  assert.equal(o.parentCardId, fresh[0].id)
  assert.notEqual(fresh[0].id, id)
})
