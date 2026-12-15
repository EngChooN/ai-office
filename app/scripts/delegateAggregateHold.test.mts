// 취합 중인 기획 카드에서 리더가 팀원에게 맡기면 카드를 잇고 닫지 않는다 — 팀원 보고 뒤 리더 턴 끝에 완료 (delegateCardHold.test.mts 방식)
// 기획 카드라도 확인 대기·하위 업무 진행 중에는 잇지 않는다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delegate-aggregate-hold-'))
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

/** 리더의 대화 지시 카드 승인된 기획의 취합 중 카드로 바꾼다 (하위 업무는 모두 끝난 상태) */
function toPlan(a: string, chatId: number, isAggregating: boolean) {
  ;(office as unknown as { cardForChatWork(id: string): void }).cardForChatWork(a)
  const t = cardOfChat(chatId)!
  const plan = { spec: '설계', subtasks: [], status: 'approved', feedback: '', isAggregating, proposedAt: Date.now(), childIds: [], absorbedIds: [] }
  ;(office as unknown as { saveTask(t: unknown): void }).saveTask({ ...t, status: 'doing', plan })
  return t.id
}

test('취합 중 기획 카드: 위임에 이어지고, 리더 턴이 끝나도 진행 중 → 팀원 보고 뒤 리더 턴 끝에 완료', async () => {
  const { a, b, chatId } = await start()
  const id = toPlan(a, chatId, true)
  delegate(a, '최팀원', '창 통일 적용해 주세요')
  rt(b).init()
  rt(a).result('최팀원에게 맡겼어요. 끝나면 정리할게요.')
  await settle()
  assert.equal(card(id)?.status, 'doing', '팀원이 일하는 동안 기획 카드는 진행 중')
  assert.equal(snap().staff.find((s) => s.id === a)?.awaitingTeam, true)
  rt(b).result('적용했습니다')
  await settle()
  assert.equal(card(id)?.status, 'doing', '팀원 보고를 받아 정리하는 동안도 진행 중')
  rt(a).result('최팀원이 적용을 끝냈어요.')
  await settle()
  assert.notEqual(card(id)?.status, 'doing', '남은 위임이 없으면 닫힌다')
  assert.equal(snap().tasks.filter((x) => x.fromChat?.chatId === chatId).length, 1, '카드는 하나')
})

test('취합 중이 아닌 기획 카드(하위 업무 진행 중)는 위임에 잇지 않는다', async () => {
  const { a, b, chatId } = await start()
  const id = toPlan(a, chatId, false)
  delegate(a, '최팀원', '일부 먼저 해 주세요')
  rt(b).init()
  const origins = (office as unknown as { origins: Map<string, { parentCardId?: string }[]> }).origins.get(b) ?? []
  assert.ok(origins.every((o) => o.parentCardId !== id), '기획 카드에 잇지 않는다')
})
