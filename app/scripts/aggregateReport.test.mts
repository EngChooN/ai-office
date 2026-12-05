// 기획 종합 보고 [보기] 대상: 취합을 맡긴 뒤 리더가 기획 방에 올린 마지막 보고 id를 카드(plan.reportChatId)에 적는다 (12-05 대표 요청)
// 첫 취합 보고 뒤 추가 검토를 맡기고 나중에 최종 보고를 다시 올리면(이어진 카드 없는 턴) 그 보고로 바뀐다.
// fireReturnsTasks.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aggregate-report-'))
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

/** Claude: 지시·세션 열기만 가짜, SDK 메시지를 결과 이벤트로 바꾸는 translate는 실제 코드 */
class FakeClaude extends ClaudeRuntime {
  disposed = 0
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
    this.disposed++
    this.open = false
  }
  override async interrupt() {}
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const runtimes = new Map<string, FakeClaude>()
let lastRuntime: FakeClaude | null = null

function boot() {
  office = new Office({
    makeRuntime: (_provider, onEvent) => (lastRuntime = new FakeClaude(onEvent)),
    isNetBack: async () => true,
  })
  office.start()
}

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  boot()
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

function hire(name: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const task = (id: string) => office.snapshot().tasks.find((x) => x.id === id) as Task

test('취합 보고가 올라오면 검토로 가며 그 보고 id를 적고, 다른 카드의 보고는 건너뛰며, 추가 검토 뒤 리더가 같은 방에 다시 보고하면 마지막 보고로 바뀐다', async () => {
  const lead = hire('리더')
  const member = hire('팀원')
  await settle()
  for (const id of [lead, member]) rt(id).sdk({ type: 'system', subtype: 'init', session_id: `sess-${id}`, terminal_slash_commands: [] })
  const parent = office.createTask({ title: '3단계', detail: '', teamId: null, assigneeId: lead })
  const plan = { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '하위 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).plan?.isAggregating, true, '리더가 취합 중')
  assert.equal(task(parent.id).plan?.reportChatId, undefined, '보고 전엔 없음')
  // 보고 종류 (대표 결정 12-06): 하위 단계 끝은 중간 보고 — 안 읽은 보고로 세지 않는다
  const memberReport = office.chatHistory().filter((m) => m.from === member && m.isReport).at(-1)!
  assert.equal(memberReport.reportKind, 'step')
  const unread = (id: string) => office.snapshot().staff.find((x) => x.id === id)?.unreadReports ?? 0
  assert.equal(unread(member), 0, '중간 보고는 안 읽은 보고 아님')

  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '첫 취합 보고', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  const leadReports = () => office.chatHistory().filter((m) => m.from === lead && m.isReport)
  const first = leadReports().at(-1)!
  assert.equal(first.text, '첫 취합 보고')
  assert.equal(task(parent.id).status, 'review', '보드에서 맡긴 기획은 검토로')
  assert.equal(task(parent.id).plan?.reportChatId, first.id)
  assert.equal(first.reportKind, 'final', '취합 뒤 리더 보고는 완료 보고')
  assert.equal(unread(lead), 1)

  // 확인 대기 중 리더가 다른 카드 일(대화 지시 카드 등)로 같은 방에 올린 보고는 적지 않는다
  const other = office.createTask({ title: '다른 질문', detail: '', teamId: null })
  office.assignTask(other.id, lead)
  await settle()
  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '다른 카드 답', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(leadReports().at(-1)!.text, '다른 카드 답')
  assert.equal(leadReports().at(-1)!.reportKind, 'final', '끝난 단발 카드의 보고도 완료 보고')
  assert.equal(task(parent.id).plan?.reportChatId, first.id, '다른 카드의 보고는 안 적음')

  // 추가 검토 결과를 받은 리더가 같은 방(전체 방)에 최종 보고 — 이어진 카드가 없는 턴
  ;(office as unknown as { instruct(id: string, text: string, origin: unknown): void }).instruct(lead, '추가 검토 결과', { kind: 'user', room: '' })
  await settle()
  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '최종 보고', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  const last = leadReports().at(-1)!
  assert.equal(last.text, '최종 보고')
  assert.equal(task(parent.id).plan?.reportChatId, last.id, '마지막 보고로 바뀜')
  assert.equal(last.reportKind, 'final', '카드 없는 턴이라도 확인 대기 기획 방의 리더 보고는 완료 보고')

  // 확인(완료) 뒤 리더의 다른 보고는 적지 않는다
  office.updateTask(parent.id, { status: 'done' })
  const unreadBefore = unread(lead)
  ;(office as unknown as { instruct(id: string, text: string, origin: unknown): void }).instruct(lead, '다른 일', { kind: 'user', room: '' })
  await settle()
  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '다른 보고', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).plan?.reportChatId, last.id, '완료 뒤엔 그대로')
  const reply = leadReports().at(-1)!
  assert.equal(reply.text, '다른 보고')
  assert.equal(reply.reportKind, 'reply', '카드 없는 턴의 답은 보고 카드 아님')
  assert.equal(unread(lead), unreadBefore, '답은 안 읽은 보고로 세지 않음')
})
