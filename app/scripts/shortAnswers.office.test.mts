// 묻는 말·업무 대화방의 흠 4가지 (answer-quality/staff-chat.md 19절) — 실제 Office로 확인한다 (엔진만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'short-ans-'))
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

const { withAnswerGuide } = await import('../src/main/hired.ts')
const { isAskingOnly } = await import('../src/shared/leadNudge.ts')

test('묻는 말 지시문: 짧게 답해도 결정에 영향 주는 주의점·다음 걸음은 한 줄 (Claude·GPT 모두)', async () => {
  const a = hire('정리드', null)
  const staff = snap().staff.find((x) => x.id === a)!
  for (const provider of ['claude', 'codex'] as const) assert.ok(withAnswerGuide({ ...staff, provider }, '').includes('주의할 점이나 다음 걸음이 있으면 합쳐서 한 줄만'))
})

test('묻기만 한 말: 물음표로 끝나도 부탁하는 말투면 일로 본다', () => {
  assert.ok(isAskingOnly('지금 메모는 어디에 저장돼?'))
  assert.ok(!isAskingOnly('이 버그 고쳐 줄래?'))
  assert.ok(!isAskingOnly('저장 개수를 보여 주게 해 줘.'))
})

test('일하면서 물은 말에 답하려고 읽기만 하면 카드가 생기지 않고, 일을 시작하는 도구를 쓰면 생긴다', async () => {
  const team = office.createTeam('질문 팀', '#888')
  const a = hire('정리드', team.id)
  office.updateTeam(team.id, { leadId: a })
  await settle()
  const text = '@정리드 지금 메모는 어디에 저장돼?'
  office.sendChat(text, [], team.id)
  await flush()
  rt(a).init()
  await flush()
  priv().cardForChatWork(a)
  assert.equal(snap().tasks.length, 0)
  ;(priv().cardForChatWork as (id: string, isWork: boolean) => void).call(office, a, true)
  assert.equal(snap().tasks.length, 1)
})

test('묻는 말의 답에 "확인하겠습니다"가 있어도 남은 일 점검으로 다시 깨우지 않는다 (지시면 지금처럼 깨운다)', async () => {
  for (const [text, nudged] of [['@정리드 휴대폰에서 보는 방법이 있어?', false], ['@정리드 휴대폰에서 보이게 해', true]] as const) {
    const team = office.createTeam(`점검 팀 ${nudged}`, '#888')
    const a = hire('정리드', team.id)
    hire('최팀원', team.id)
    office.updateTeam(team.id, { leadId: a })
    await settle()
    office.sendChat(text, [], team.id)
    await flush()
    rt(a).init()
    rt(a).result('방법은 두 가지입니다. 요금은 정할 때 다시 확인하겠습니다.')
    await settle()
    assert.equal(rt(a).sent.includes(t('staff.msg.leadNudge')), nudged, text)
  }
})

test('업무 대화방에서 시킨 새 일은 새 카드로 떼고, 끝난 옛 업무는 그대로 둔다', async () => {
  const { a, id } = await start('@정리드 메모 삭제 기능 만들어 주세요')
  rt(a).result('삭제 기능을 만들었습니다.')
  await settle()
  const done: Task = { ...priv().tasks.get(id)!, status: 'done' }
  priv().tasks.set(id, done)
  db.upsertTask(done)
  const text = '저장된 메모 개수를 화면 위에 보여 주게 해 줘'
  office.sendChat(text, [], done.fromChat!.room ?? undefined, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  await flush()
  const cid = chatIdOf(text)
  assert.equal(card(id)?.status, 'doing', '업무 대화방 말로 다시 열린다')
  assert.notEqual(priv().classifyRequest(a, reqOfChat(id, cid)!.id, 'new'), t('staff.tool.request.pinned'))
  const made = snap().tasks.find((x) => x.fromChat?.chatId === cid)!
  assert.ok(made && made.id !== id)
  assert.equal(made.assigneeId, a)
  assert.equal(card(id)?.status, 'done', '옛 업무는 원래 상태로')
  assert.equal(chat(cid)?.linkedTask?.taskId, made.id)
  const origins = (office as unknown as { origins: Map<string, { chatId?: number; cardId?: string }[]> }).origins.get(a)!
  assert.ok(origins.every((o) => o.cardId !== id), '이 턴이 옛 카드의 일로 남지 않는다')
})

test('대화 기록 저장: 앱 안내는 대표가 아니라 사무실 안내로 적는다', async () => {
  const a = hire('정리드', null)
  db.insertLog(a, 'instruction', `[${t('staff.msg.boardMark')}] 메모 앱 고치기`)
  db.insertLog(a, 'instruction', '내가 쓴 말')
  const text = office.staffChatLog(a)!.text
  assert.equal(text.split(t('chatLog.office')).length - 1, 1, text)
  assert.ok(text.includes(t('chatLog.me')), text)
})

test('팀원 없는 직원: 업무 대화방에서 가른 새 일은 그 직원 담당, 턴이 끝나면 확인 대기 · 옛 카드는 원래 상태', async () => {
  const a = hire('강백엔', null)
  office.sendChat('메모 삭제 기능 만들어 줘', [], `dm:${a}`)
  await flush()
  rt(a).init()
  await flush()
  priv().cardForChatWork(a)
  const id = snap().tasks[0].id
  rt(a).result('삭제 기능을 만들었습니다.')
  await settle()
  const text = '저장된 메모 개수를 화면 위에 보여 주게 해 줘'
  office.sendChat(text, [], card(id)!.fromChat!.room ?? undefined, 'wait', undefined, undefined, { kind: 'task', taskId: id, inThread: true })
  await flush()
  const cid = chatIdOf(text)
  const answer = priv().classifyRequest(a, reqOfChat(id, cid)!.id, 'new')
  const made = snap().tasks.find((x) => x.id !== id)!
  assert.equal(answer, t('staff.tool.request.split', { title: made.title }))
  assert.equal(made.assigneeId, a)
  assert.equal(made.status, 'doing')
  assert.equal(card(id)?.status, 'done')
  rt(a).result('개수를 보여 주게 했습니다.')
  await settle()
  assert.equal(card(made.id)?.status, 'review')
  assert.equal(card(id)?.status, 'done')
  assert.equal(chat(cid)?.linkedTask?.taskId, made.id)
})

test('팀원 없는 직원: 일반 대화 말을 대화 번호로 새 일로 가르면 그 직원 담당, 턴이 끝나면 확인 대기', async () => {
  const a = hire('강백엔', null)
  const text = '저장된 메모 개수를 화면 위에 보여 주게 해 줘'
  office.sendChat(text, [], `dm:${a}`)
  await flush()
  rt(a).init()
  await flush()
  const answer = priv().classifyRequest(a, String(chatIdOf(text)), 'new')
  assert.equal(snap().tasks.length, 1)
  const made = snap().tasks[0]
  assert.equal(answer, t('staff.tool.request.split', { title: made.title }))
  assert.equal(made.assigneeId, a)
  assert.equal(made.status, 'doing')
  rt(a).result('개수를 보여 주게 했습니다.')
  await settle()
  assert.equal(card(made.id)?.status, 'review')
  assert.equal(snap().tasks.length, 1)
})

const restart = async () => {
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
}

/** 팀원 없는 직원이 일반 대화 말을 '새 일'로 가른 직후 */
async function splitAlone() {
  const a = hire('강백엔', null)
  const text = '저장된 메모 개수를 화면 위에 보여 주게 해 줘'
  office.sendChat(text, [], `dm:${a}`)
  await flush()
  rt(a).init()
  await flush()
  priv().classifyRequest(a, String(chatIdOf(text)), 'new')
  return { a, id: snap().tasks[0].id }
}

test('재시작: 팀원 없는 직원의 새 일 카드는 확인 대기로 남고, 대표가 완료하면 표시를 지운다', async () => {
  const { a, id } = await splitAlone()
  rt(a).result('개수를 보여 주게 했습니다.')
  await settle()
  assert.equal(card(id)?.status, 'review')
  await restart()
  assert.equal(card(id)?.status, 'review')
  await restart()
  assert.equal(card(id)?.status, 'review')
  office.updateTask(id, { status: 'done' })
  assert.equal(card(id)?.needsReview, undefined)
  assert.equal(db.loadTasks().find((x) => x.id === id)?.needsReview, undefined)
})

test('재시작: 새 일을 하는 도중에 껐다 켜고 다시 맡겨도 끝나면 확인 대기', async () => {
  const { a, id } = await splitAlone()
  await restart()
  assert.equal(card(id)?.status, 'todo')
  office.assignTask(id, a)
  await flush()
  runtimes.set(a, lastRuntime!) // 다시 켠 앱의 엔진
  rt(a).init()
  await flush()
  rt(a).result('개수를 보여 주게 했습니다.')
  await settle()
  assert.equal(card(id)?.status, 'review')
})

test('직원 창에서 묻기만 한 턴도 남은 일 점검을 하지 않는다 (직원 창에서 시키면 지금처럼 깨운다)', async () => {
  for (const [text, nudged] of [['휴대폰에서도 같은 메모가 보이게 하려면 어떤 방법이 있어?', false], ['휴대폰에서도 보이게 해', true]] as const) {
    const team = office.createTeam(`직원 창 팀 ${nudged}`, '#888')
    const a = hire('정리드', team.id)
    hire('최팀원', team.id)
    office.updateTeam(team.id, { leadId: a })
    await settle()
    office.instructFromPanel(a, text)
    await flush()
    rt(a).init()
    rt(a).result('방법은 두 가지입니다. 요금은 정할 때 다시 확인하겠습니다.')
    await settle()
    assert.equal(rt(a).sent.includes(t('staff.msg.leadNudge')), nudged, text)
  }
})

test('팀원 없는 직원의 새 일에 덧붙인 말을 [새 업무]로 옮겨도, 남은 옛 카드는 확인 대기로 닫힌다', async () => {
  const { a, id } = await splitAlone()
  office.sendChat('색도 파랗게 해 줘', [], `dm:${a}`, 'wait', undefined, undefined, { kind: 'task', taskId: id })
  await flush()
  const cid = chatIdOf('색도 파랗게 해 줘')
  rt(a).result('개수를 보여 주게 했습니다.')
  await settle()
  assert.equal(card(id)?.status, 'doing')
  office.moveTaskRequest(cid, 'new')
  await flush()
  assert.equal(card(id)?.status, 'review')
})
