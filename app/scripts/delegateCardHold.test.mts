// 리더가 팀원에게 맡기고 턴을 끝내도 카드는 진행 중·답은 중간 보고, 팀원 보고를 받아 낸 마지막 답만 완료 보고 (대표 지적 12-06)
// roomRouting.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delegate-card-hold-'))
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

let teamSeq = 0
/** 리더 a와 팀원 b·c, 대표가 팀 방에서 리더에게 지시 → 리더가 일을 시작(카드 생김)한 상태 */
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
  const chatId = db.recentChat(200).find((m) => m.from === 'me' && m.text === text)!.id
  return { team, a, b, c, chatId }
}
/** 리더 첫 턴에서 만든 대화 지시 카드 */
const cardOfChat = (chatId: number) => snap().tasks.find((x) => x.fromChat?.chatId === chatId)

test('맡기고 턴을 끝내면: 카드는 진행 중, 첫 답은 착수 보고(버튼 없음), 말풍선은 작업 중, 안 읽은 보고·완료 없음 → 팀원 보고 뒤 마지막 답만 완료 보고', async () => {
  const { a, b, chatId } = await start()
  delegate(a, '최팀원', '로그인 버튼 고쳐 주세요')
  const id = cardOfChat(chatId)?.id
  assert.ok(id, '위임 전에 리더의 카드가 생긴다')
  rt(b).init()
  rt(a).result('최팀원에게 맡겼어요. 끝나면 정리해 보고드릴게요.')
  await settle()
  assert.equal(card(id)?.status, 'doing', '팀원이 일하는 동안 카드는 진행 중')
  assert.equal(lastKind(a), 'start', '맡기고 끝낸 첫 답은 착수 보고')
  assert.equal(delivery(chatId, a)?.state, 'working', '지시 말풍선은 완료가 아니라 작업 중')
  assert.equal(unread(a), 0, '중간 보고는 안 읽은 보고로 세지 않는다')
  assert.equal(snap().staff.find((s) => s.id === a)?.awaitingTeam, true)

  rt(b).result('로그인 버튼 고쳤습니다')
  await settle()
  assert.ok(rt(a) && card(id)?.status === 'doing', '팀원 보고를 받은 리더가 정리하는 동안도 진행 중')
  rt(a).result('최팀원이 로그인 버튼을 고쳤습니다. 끝났어요.')
  await settle()
  assert.equal(card(id)?.status, 'done', '남은 위임이 없으면 그때 완료')
  assert.equal(lastKind(a), 'final', '마지막 답만 완료 보고')
  assert.equal(leadReports(a).at(-1)?.taskId, id, '같은 카드에 이어진다')
  assert.equal(delivery(chatId, a)?.state, 'done', '지시 말풍선도 그때 완료')
  assert.equal(delivery(chatId, a)?.reportId, leadReports(a).at(-1)?.id)
  assert.equal(unread(a), 1)
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === chatId).length, 1, '카드는 하나')
})

test('여러 팀원에게 맡기면 마지막 팀원 보고를 받은 답에서만 완료', async () => {
  const { a, b, c, chatId } = await start()
  delegate(a, '최팀원', '화면')
  delegate(a, '박팀원', '서버')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(c).init()
  rt(a).result('둘에게 나눠 맡겼어요')
  await settle()
  assert.equal(lastKind(a), 'start')
  rt(b).result('화면 끝')
  await settle()
  rt(a).result('최팀원 끝, 박팀원 기다리는 중')
  await settle()
  assert.equal(card(id)?.status, 'doing', '한 명이 남았으면 아직 진행 중')
  assert.equal(lastKind(a), 'reply', '팀원 보고를 받아 기다리는 동안의 답은 보통 답 (단계 끝은 팀원의 중간 보고)')
  assert.equal(delivery(chatId, a)?.state, 'working')
  assert.equal(unread(a), 0)
  rt(c).result('서버 끝')
  await settle()
  rt(a).result('둘 다 끝났습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
  assert.equal(unread(a), 1)
})

test('팀원 보고를 받은 턴에서 또 맡기면 같은 카드로 이어지고, 그 팀원이 끝나야 완료', async () => {
  const { a, b, c, chatId } = await start()
  delegate(a, '최팀원', '1차')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  rt(b).result('1차 끝')
  await settle()
  delegate(a, '박팀원', '검토해 주세요')
  rt(c).init()
  rt(a).result('검토를 맡겼어요')
  await settle()
  assert.equal(card(id)?.status, 'doing')
  assert.equal(lastKind(a), 'reply', '착수 보고는 첫 답 하나뿐')
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === chatId).length, 1, '새 카드를 만들지 않는다')
  rt(c).result('검토 끝')
  await settle()
  rt(a).result('검토까지 끝났습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
})

test('리더 턴이 끝나기 전에 팀원이 먼저 끝내도(보고가 줄 서 있음) 그 턴은 중간 보고, 보고를 처리한 턴이 완료', async () => {
  const { a, b, chatId } = await start()
  delegate(a, '최팀원', '빠른 일')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(b).result('빠른 일 끝')
  await settle()
  rt(a).result('맡겼어요')
  await settle()
  assert.equal(card(id)?.status, 'doing', '아직 읽지 않은 팀원 보고가 남았다')
  assert.equal(lastKind(a), 'start')
  rt(a).result('정리 끝')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
})

test('팀원이 오류로 못 끝내면 리더가 같은 카드로 통보를 받고, 그 답에서 카드가 닫힌다 (진행 중에 갇히지 않음)', async () => {
  const { a, b, chatId } = await start()
  delegate(a, '최팀원', '일')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  rt(b).sdk({ type: 'result', subtype: 'error_max_turns', is_error: true, result: '실행 횟수 초과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(card(id)?.status, 'doing')
  rt(a).result('최팀원이 못 끝내 제가 정리했습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
  assert.equal(delivery(chatId, a)?.state, 'done')
})

test('팀원이 멈추면(중단) 리더가 같은 카드로 통보를 받고, 그 답에서 카드가 닫힌다', async () => {
  const { a, b, chatId } = await start()
  delegate(a, '최팀원', '일')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  ;(office as unknown as { onStopped(id: string): void }).onStopped(b)
  await settle()
  rt(a).result('최팀원이 멈춰서 여기까지만 했습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
})

test('위임이 실패하면(없는 팀원) 기다릴 일이 없어 지금처럼 바로 완료 보고', async () => {
  const { a, chatId } = await start()
  ;(office as unknown as { cardForChatWork(id: string): void }).cardForChatWork(a)
  assert.match(delegate(a, '없는사람', '일'), /없는사람/)
  const id = cardOfChat(chatId)!.id
  rt(a).result('직접 고쳤습니다')
  await settle()
  assert.equal(card(id)?.status, 'done')
  assert.equal(lastKind(a), 'final')
  assert.equal(unread(a), 1)
})

test('대표가 기다리던 카드를 멈추면(할 일로) 팀원 보고 뒤 리더 답은 그냥 답 — 카드를 다시 완료로 바꾸지 않는다', async () => {
  const { a, b, chatId } = await start()
  delegate(a, '최팀원', '일')
  const id = cardOfChat(chatId)!.id
  rt(b).init()
  rt(a).result('맡겼어요')
  await settle()
  office.stopTask(id)
  await settle()
  assert.equal(card(id)?.status, 'todo')
  rt(b).result('끝')
  await settle()
  rt(a).result('정리했습니다')
  await settle()
  assert.equal(card(id)?.status, 'todo')
  assert.equal(lastKind(a), 'reply')
})
