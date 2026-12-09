// 대화방 보고 흐름: 착수 보고 → 단계마다 중간 보고(몇/몇 단계) → 완료 보고 (대표 결정 12-06)
// roomRouting.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import type { Task } from '../src/shared/types.ts'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'report-flow-'))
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
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
  sent: string[] = []
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1]) {
    super.send(text, attachments)
    this.sent.push(text)
  }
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
/** 결재 카드 AI 추정은 가짜로 — 진짜 AI를 부르지 않고, 부른 것은 시험이 끝나기 전에 다 기다린다 (임시 폴더를 지운 뒤 늦게 DB에 쓰지 않게) */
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
  // 남은 AI 추정(가짜)과 그 뒤 저장까지 끝낸 다음 정리한다
  await Promise.allSettled(effectAsks.splice(0))
  await settle()
})

function hire(name: string, teamId: string | null) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: teamId as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const snap = () => office.snapshot()
const delegate = (leadId: string, member: string, instruction: string) => (office as unknown as { delegateFrom(l: string, m: string, i: string): string }).delegateFrom(leadId, member, instruction)
const leadReports = (id: string) => db.recentChat(200).filter((m) => m.from === id && m.isReport)
const lastKind = (id: string) => leadReports(id).at(-1)?.reportKind
const unread = (id: string) => snap().staff.find((s) => s.id === id)?.unreadReports ?? 0
const card = (id: string) => snap().tasks.find((x) => x.id === id)
const delivery = (chatId: number, staffId: string) => db.recentChat(200).find((m) => m.id === chatId)?.deliveries?.find((d) => d.staffId === staffId)


type Priv = {
  postMidReply(id: string, text: string): void
  cardForChatWork(id: string): void
  saveTask(t: Task): void
}
const priv = () => office as unknown as Priv
const notifies: string[] = []
beforeEach(() => {
  notifies.length = 0
  office.on('notify', (n: { title: string }) => notifies.push(n.title))
})
/** 그 카드에 이어진 보고 순서 (종류·단계) — 기다리는 동안 리더의 보통 답(reply)은 빼고 본다 */
const flow = (cardId: string) =>
  db
    .recentChat(500)
    .filter((m) => m.isReport && m.taskId === cardId && m.reportKind !== 'reply')
    .map((m) => (m.reportStep ? `${m.reportKind} ${m.reportStep.index}/${m.reportStep.total}` : m.reportKind))
const reportNotifies = () => notifies.filter((x) => x.includes('보고')).length

let teamSeq = 0
const cardOfChat = (chatId: number) => snap().tasks.find((x) => x.fromChat?.chatId === chatId)
async function team(names: string[]) {
  const tm = office.createTeam(`팀${++teamSeq}`, '#888')
  const ids = names.map((n) => hire(n, tm.id))
  office.updateTeam(tm.id, { leadId: ids[0] })
  await settle()
  return { tm, ids }
}
/** 대표가 방에서 그 직원에게 지시 → 직원이 일을 시작한 상태 */
async function order(roomId: string, staffId: string, text: string) {
  office.sendChat(text, [], roomId)
  await flush()
  rt(staffId).init()
  await flush()
  return db.recentChat(200).find((m) => m.from === 'me' && m.text === text)!.id
}

test('리더가 3명에게 나눠 맡긴 일: 착수 1 → 중간 1/3·2/3·3/3 → 완료 1, 착수·중간은 안 읽은 보고·보고 알림에 안 셈', async () => {
  const { tm, ids } = await team(['정리드', '최팀원', '박팀원', '이팀원'])
  const [a, b, c, d] = ids
  const chatId = await order(tm.id, a, '@정리드 회원 가입 만들어 주세요')
  delegate(a, '최팀원', '화면')
  delegate(a, '박팀원', '서버')
  delegate(a, '이팀원', '시험')
  const id = cardOfChat(chatId)!.id
  for (const x of [b, c, d]) rt(x).init()
  rt(a).result('세 명에게 나눠 맡겼어요: 화면 최팀원, 서버 박팀원, 시험 이팀원')
  await settle()
  assert.deepEqual(flow(id), ['start'])
  assert.equal(unread(a), 0)
  assert.equal(reportNotifies(), 0, '착수 보고는 보고 알림 없음')

  rt(b).result('화면 끝')
  await settle()
  rt(a).result('최팀원 끝, 나머지 기다리는 중')
  await settle()
  rt(c).result('서버 끝')
  await settle()
  rt(a).result('박팀원 끝')
  await settle()
  rt(d).result('시험 끝')
  await settle()
  assert.equal(card(id)?.status, 'doing', '리더가 정리하기 전엔 진행 중')
  rt(a).result('세 단계 모두 끝났습니다')
  await settle()
  assert.deepEqual(flow(id), ['start', 'step 1/3', 'step 2/3', 'step 3/3', 'final'])
  assert.deepEqual(leadReports(a).map((m) => m.reportKind), ['start', 'reply', 'reply', 'final'], '기다리는 동안 리더의 답은 보통 답')
  assert.equal(card(id)?.status, 'done')
  assert.equal(unread(a) + unread(b) + unread(c) + unread(d), 1, '안 읽은 보고는 완료 보고 하나')
  assert.equal(reportNotifies(), 1, '보고 알림도 완료 보고 때 한 번')
  const steps = db.recentChat(500).filter((m) => m.reportKind === 'step')
  assert.deepEqual(steps.map((m) => m.from), [b, c, d], '중간 보고는 그 단계를 끝낸 팀원이 올린다')
})

test('중간에 더 맡기면 전체 단계 수가 늘어난다 (1/1 → 2/2)', async () => {
  const { tm, ids } = await team(['정리드', '최팀원', '박팀원'])
  const [a, b, c] = ids
  const chatId = await order(tm.id, a, '@정리드 로그인 고쳐 주세요')
  delegate(a, '최팀원', '고치기')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  rt(b).result('고침')
  await settle()
  delegate(a, '박팀원', '검토')
  rt(c).init()
  rt(a).result('검토를 맡겼어요')
  await settle()
  rt(c).result('검토 끝')
  await settle()
  rt(a).result('끝났습니다')
  await settle()
  assert.deepEqual(flow(id), ['start', 'step 1/1', 'step 2/2', 'final'])
})

test('리더가 맡기기 전에 쓴 첫 글이 착수 보고 — 같은 턴 끝 답은 보통 답 (착수는 첫 글 자리에 한 번)', async () => {
  const { tm, ids } = await team(['정리드', '최팀원'])
  const [a, b] = ids
  const chatId = await order(tm.id, a, '@정리드 정리해 주세요')
  priv().postMidReply(a, '착수합니다. 최팀원에게 정리를 맡길게요.')
  delegate(a, '최팀원', '정리')
  const id = cardOfChat(chatId)!.id
  assert.deepEqual(flow(id), ['start'], '카드가 생기면 첫 중간 글이 착수 보고로')
  rt(b).init()
  rt(a).result('최팀원에게 정리를 맡겼어요')
  await settle()
  assert.deepEqual(flow(id), ['start'])
  const start = db.recentChat(200).find((m) => m.reportKind === 'start')!
  assert.equal(start.text, '착수합니다. 최팀원에게 정리를 맡길게요.')
  const end = db.recentChat(200).find((m) => m.text === '최팀원에게 정리를 맡겼어요')!
  assert.equal(end.reportKind, 'reply', '같은 턴 끝 답은 보통 답')
  rt(b).result('정리 끝')
  await settle()
  rt(a).result('정리했습니다')
  await settle()
  assert.deepEqual(flow(id), ['start', 'step 1/1', 'final'])
})

test('끝 글이 곧 착수 글이면 보통 답으로 덮지 않고 착수 보고로 둔다', async () => {
  const { tm, ids } = await team(['정리드', '최팀원'])
  const [a, b] = ids
  const chatId = await order(tm.id, a, '@정리드 정리해 주세요')
  priv().postMidReply(a, '착수합니다. 최팀원에게 맡겼어요.')
  delegate(a, '최팀원', '정리')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('착수합니다. 최팀원에게 맡겼어요.')
  await settle()
  assert.deepEqual(flow(id), ['start'])
  assert.equal(db.recentChat(200).filter((m) => m.text === '착수합니다. 최팀원에게 맡겼어요.').length, 1)
})

test('위임받은 팀원도 첫 글이 리더 카드의 착수 보고 — 사람마다 한 번, 끝 보고는 중간 보고', async () => {
  const { tm, ids } = await team(['정리드', '최팀원', '박팀원'])
  const [a, b, c] = ids
  const chatId = await order(tm.id, a, '@정리드 소개 문구 써 주세요')
  priv().postMidReply(a, '착수합니다. 둘에게 나눠 맡길게요.')
  delegate(a, '최팀원', '초안')
  delegate(a, '박팀원', '검토 기준')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(c).init()
  rt(a).result('둘에게 맡겼어요')
  await settle()
  priv().postMidReply(b, '초안 쓰기 착수합니다.')
  priv().postMidReply(b, '반쯤 썼어요')
  priv().postMidReply(c, '검토 기준 착수합니다.')
  rt(b).result('초안 3줄')
  await settle()
  rt(a).result('초안을 받았어요')
  await settle()
  rt(c).result('기준 3가지')
  await settle()
  rt(a).result('최종 문구입니다')
  await settle()
  const starts = db.recentChat(500).filter((m) => m.taskId === id && m.reportKind === 'start')
  assert.deepEqual(starts.map((m) => [m.from, m.text]), [[a, '착수합니다. 둘에게 나눠 맡길게요.'], [b, '초안 쓰기 착수합니다.'], [c, '검토 기준 착수합니다.']])
  assert.deepEqual(flow(id).filter((k) => k !== 'start'), ['step 1/2', 'step 2/2', 'final'])
  assert.equal(db.recentChat(500).find((m) => m.text === '반쯤 썼어요')?.isReport, undefined, '뒤 글은 보통 글')
  assert.equal(unread(a) + unread(b) + unread(c), 1)
})

test('혼자 하는 일: 첫 중간 글이 착수 보고 → 완료 보고 1, 뒤 글은 착수 보고에 붙지 않는다', async () => {
  const { tm, ids } = await team(['최팀원'])
  const [b] = ids
  const chatId = await order(tm.id, b, '@최팀원 버튼 색 바꿔 주세요')
  priv().postMidReply(b, '버튼 색 바꾸기 시작합니다. 파일 찾기 → 고치기 → 확인, 5분쯤.')
  priv().cardForChatWork(b) // 도구를 처음 쓰면 카드가 생긴다
  const id = cardOfChat(chatId)!.id
  assert.deepEqual(flow(id), ['start'])
  priv().postMidReply(b, '찾았어요')
  const start = db.recentChat(200).find((m) => m.reportKind === 'start')!
  assert.equal(start.text, '버튼 색 바꾸기 시작합니다. 파일 찾기 → 고치기 → 확인, 5분쯤.', '짧은 뒤 글을 착수 보고에 이어 붙이지 않는다')
  rt(b).result('버튼 색을 바꿨습니다')
  await settle()
  assert.deepEqual(flow(id), ['start', 'final'])
  assert.equal(unread(b), 1)
  assert.equal(reportNotifies(), 1)
})

test('혼자 하는 일인데 착수 글 없이 끝나면 착수 보고를 만들지 않는다 (완료 보고만)', async () => {
  const { tm, ids } = await team(['최팀원'])
  const [b] = ids
  const chatId = await order(tm.id, b, '@최팀원 오타 고쳐 주세요')
  priv().cardForChatWork(b)
  const id = cardOfChat(chatId)!.id
  rt(b).result('오타 고쳤습니다')
  await settle()
  assert.deepEqual(flow(id), ['final'])
})

test('업무 카드 없는 단순 대화는 중간 글을 써도 착수 보고 없이 답(reply)', async () => {
  const { tm, ids } = await team(['최팀원'])
  const [b] = ids
  await order(tm.id, b, '@최팀원 오늘 뭐 했어요?')
  priv().postMidReply(b, '잠시만요')
  rt(b).result('로그인 화면을 고쳤어요')
  await settle()
  const mine = db.recentChat(200).filter((m) => m.from === b)
  assert.equal(mine.some((m) => m.reportKind === 'start'), false)
  assert.equal(mine.filter((m) => m.isReport).at(-1)?.reportKind, 'reply')
})

test('기획안: 올리고 끝낸 첫 답이 착수 보고 → 하위 3단계 중간 보고 1/3·2/3·3/3 → 취합이 완료 보고', async () => {
  const { tm, ids } = await team(['정리드', '최팀원', '박팀원'])
  const [a, b, c] = ids
  const chatId = await order(tm.id, a, '@정리드 결제 붙여 주세요')
  priv().cardForChatWork(a)
  const id = cardOfChat(chatId)!.id
  const subtasks = [
    { title: '설계', detail: '', assigneeId: b },
    { title: '구현', detail: '', assigneeId: c },
    { title: '검토', detail: '', assigneeId: b },
  ]
  priv().saveTask({ ...card(id)!, status: 'doing', plan: { spec: '설계', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  rt(a).result('3단계 기획안을 올렸어요. 확인해 주시면 시작할게요.')
  await settle()
  assert.equal(office.reviewPlan(id, true, ''), true)
  await settle()
  for (const [i, x] of [b, c, b].entries()) {
    rt(x).init()
    await flush()
    rt(x).result('단계 끝')
    await settle()
    // 단계가 끝나면 리더가 검토하고 다음 담당에게 넘긴다 (76절) — 마지막 단계 뒤엔 취합
    if (i < 2) {
      rt(a).result('검토했어요')
      await settle()
    }
  }
  const children = card(id)!.plan!.childIds!
  const childFlow = children.flatMap((cid) => flow(cid))
  assert.deepEqual(childFlow, ['step 1/3', 'step 2/3', 'step 3/3'])
  rt(a).result('결제를 붙였습니다')
  await settle()
  assert.deepEqual(flow(id), ['start', 'final'])
  assert.equal(unread(a) + unread(b) + unread(c), 1)
})

/** 리더가 팀원 한 명에게 맡기고 팀원 보고를 받아 '앞으로 ~하겠습니다'가 든 완료 보고를 낸 상태 — 자동 점검 지시가 간다 */
async function finishWithPromise() {
  const { tm, ids } = await team(['정리드', '최팀원', '박팀원'])
  const [a, b] = ids
  const chatId = await order(tm.id, a, '@정리드 소개 문구 써 주세요')
  delegate(a, '최팀원', '초안 쓰기')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  rt(b).result('초안 3줄')
  await settle()
  const sentBefore = rt(a).sent.length
  rt(a).result('최종 문구 3줄입니다. 앞으로 이 폴더에서 작업하겠습니다.')
  await settle()
  assert.equal(lastKind(a), 'final')
  assert.ok(rt(a).sent.slice(sentBefore).some((x) => x.includes('[자동 점검]')), '완료 보고 뒤 자동 점검 지시가 가야 한다')
  const finalId = leadReports(a).at(-1)!.id
  const after = () => db.recentChat(500).filter((m) => m.from === a && m.id > finalId)
  return { ids, id, after }
}

test('완료 보고 뒤 자동 점검에 할 일 없이 답만 하면 대화방에 덧붙는 글이 없다 (중간 글도 안 올림)', async () => {
  const { ids, id, after } = await finishWithPromise()
  const [a] = ids
  priv().postMidReply(a, '남은 일은 없습니다.')
  rt(a).result('남은 일은 없습니다. 대표님의 다음 지시를 기다리고 있습니다.')
  await settle()
  assert.deepEqual(after(), [])
  assert.deepEqual(flow(id), ['start', 'step 1/1', 'final'])
  assert.equal(unread(a), 1)
  // 다음 턴은 평소대로 — 대표가 다시 말을 걸면 답이 올라간다
  const sentNow = rt(a).sent.length
  rt(a).result('네, 알겠습니다.')
  await settle()
  assert.equal(rt(a).sent.length, sentNow, '자동 점검 턴 뒤에는 다시 점검하지 않는다')
})

test('완료 보고 뒤 자동 점검에서 실제로 일을 맡기면 지금처럼 답이 올라간다', async () => {
  const { ids, after } = await finishWithPromise()
  const [a, , c] = ids
  delegate(a, '박팀원', '검토하기')
  rt(c).init()
  rt(a).result('검토를 박팀원에게 맡겼습니다.')
  await settle()
  assert.ok(after().some((m) => m.text.includes('박팀원에게 맡겼습니다')), '맡긴 일이 있으면 답을 올린다')
  // 뒤늦게 온 팀원 보고로 깨운 턴도 평소대로 올라간다
  rt(c).result('검토 끝')
  await settle()
  rt(a).result('검토까지 마쳤습니다.')
  await settle()
  assert.ok(after().some((m) => m.text.includes('검토까지 마쳤습니다')))
})

test('완료 보고가 아닌 턴의 자동 점검은 지금처럼 답을 올린다', async () => {
  const { tm, ids } = await team(['정리드', '최팀원'])
  const [a] = ids
  await order(tm.id, a, '@정리드 안녕하세요')
  const sentBefore = rt(a).sent.length
  rt(a).result('네, 확인하겠습니다.')
  await settle()
  assert.notEqual(lastKind(a), 'final')
  assert.ok(rt(a).sent.slice(sentBefore).some((x) => x.includes('[자동 점검]')))
  const last = db.recentChat(500).filter((m) => m.from === a).at(-1)!.id
  rt(a).result('대표님 결정을 기다리고 있습니다.')
  await settle()
  assert.ok(db.recentChat(500).some((m) => m.from === a && m.id > last && m.text.includes('결정을 기다리고')))
})
