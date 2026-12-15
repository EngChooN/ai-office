// 취합만 남은 기획은 리더 줄 맨 앞 (업무 보드 '취합만 남은 업무를 리더 줄 맨 앞으로'): 리더가 다른 카드 턴 중이면 지시를 그 턴에 섞지 않고
// 대기열 맨 앞에 세웠다가 턴이 끝나면 다른 업무 카드보다 먼저 취합한다. fireReturnsTasks.test.mts와 같은 방식(실제 Office, 엔진만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aggregate-first-'))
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
  /** 끊긴 턴의 결과 (엔진이 멈춤을 받았을 때 오는 것) */
  interrupted() {
    this.sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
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


const queuedOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)?.queuedTaskIds ?? []
const isWorkingOn = (staffId: string, taskId: string) => (office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(staffId, taskId)
const done = (id: string, result: string) => rt(id).sdk({ type: 'result', subtype: 'success', is_error: false, result, num_turns: 1, total_cost_usd: 0, modelUsage: {} })

/** 리더가 직접 하는 카드 하나 + 그 리더가 맡은 기획(하위 한 단계는 팀원) */
async function setup() {
  const lead = hire('리더')
  const member = hire('팀원')
  await settle()
  rt(lead).sdk({ type: 'system', subtype: 'init', session_id: 'sess-l', terminal_slash_commands: [] })
  rt(member).sdk({ type: 'system', subtype: 'init', session_id: 'sess-m', terminal_slash_commands: [] })
  const a = office.createTask({ title: 'A 하던 업무', detail: '', teamId: null, assigneeId: lead, start: true })
  const planCard = (title: string) => {
    const p = office.createTask({ title, detail: '', teamId: null, assigneeId: lead })
    const plan = { spec: '설계', subtasks: [{ title: `${title} 하위`, detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
    ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(p.id), status: 'doing', plan })
    return p.id
  }
  return { lead, member, a: a.id, planCard }
}

test('리더가 A를 하는 중 기획 B의 하위가 모두 끝나면, A의 턴이 끝난 직후 B 취합이 대기열의 업무 카드 C보다 먼저 시작된다', async () => {
  const { lead, member, a, planCard } = await setup()
  const c = office.createTask({ title: 'C 다음 업무', detail: '', teamId: null, assigneeId: lead, start: true })
  assert.deepEqual(queuedOf(lead), [c.id], 'C는 A 뒤에 줄 선다')
  const b = planCard('B 기획')
  assert.equal(office.reviewPlan(b, true, ''), true)
  await settle()
  done(member, 'B 하위 결과')
  await settle()
  assert.equal(task(b).plan?.isAggregating, true)
  assert.equal(isWorkingOn(lead, b), false, 'A의 턴에 섞지 않는다')
  assert.deepEqual(queuedOf(lead), [b, c.id], '취합은 C보다 앞')

  done(lead, 'A 끝')
  await settle()
  assert.equal(isWorkingOn(lead, b), true, 'A의 턴이 끝나자마자 B 취합')
  assert.equal(isWorkingOn(lead, a), false)
  assert.deepEqual(queuedOf(lead), [c.id])

  done(lead, 'B 최종 보고')
  await settle()
  assert.equal(task(b).status, 'review', '취합 보고로 검토에')
  assert.equal(isWorkingOn(lead, c.id), true, '그다음 C')
})

test('여러 취합이 쌓이면 먼저 끝난 순서대로, 리더가 쉬는 중이면 바로 취합', async () => {
  const { lead, member, planCard } = await setup()
  const b1 = planCard('B1 기획')
  const b2 = planCard('B2 기획')
  assert.equal(office.reviewPlan(b1, true, ''), true)
  await settle()
  done(member, 'B1 하위 결과')
  await settle()
  assert.equal(office.reviewPlan(b2, true, ''), true)
  await settle()
  done(member, 'B2 하위 결과')
  await settle()
  assert.deepEqual(queuedOf(lead), [b1, b2])
  done(lead, 'A 끝')
  await settle()
  assert.equal(isWorkingOn(lead, b1), true)
  done(lead, 'B1 보고')
  await settle()
  assert.equal(isWorkingOn(lead, b2), true)
  done(lead, 'B2 보고')
  await settle()

  // 쉬는 리더: 하위가 끝나면 바로 취합 (줄 서지 않음)
  const b3 = planCard('B3 기획')
  assert.equal(office.reviewPlan(b3, true, ''), true)
  await settle()
  done(member, 'B3 하위 결과')
  await settle()
  assert.equal(isWorkingOn(lead, b3), true)
  assert.deepEqual(queuedOf(lead), [])
})

test('줄 선 취합을 멈추면 대기열에서 빠지고, 다시 이으면 리더 차례에 취합한다', async () => {
  const { lead, member, a, planCard } = await setup()
  const b = planCard('B 기획')
  assert.equal(office.reviewPlan(b, true, ''), true)
  await settle()
  done(member, 'B 하위 결과')
  await settle()
  assert.deepEqual(queuedOf(lead), [b])
  office.stopTask(b)
  await settle()
  assert.equal(task(b).plan?.isPaused, true)
  assert.deepEqual(queuedOf(lead), [], '멈춘 취합은 대기열에서 뺀다')
  assert.equal(isWorkingOn(lead, a), true, '하던 A는 그대로')
  office.resumePlan(b)
  await settle()
  assert.deepEqual(queuedOf(lead), [b], '다시 이으면 다시 줄 선다')
  done(lead, 'A 끝')
  await settle()
  assert.equal(isWorkingOn(lead, b), true)
})

test('리더가 말을 걸려고 멈췄다가(Esc) 이야기를 마치면, 줄 서 있던 취합을 하던 카드보다 먼저 다시 잇는다', async () => {
  const { lead, member, a, planCard } = await setup()
  const b = planCard('B 기획')
  assert.equal(office.reviewPlan(b, true, ''), true)
  await settle()
  done(member, 'B 하위 결과')
  await settle()
  assert.deepEqual(queuedOf(lead), [b])
  void office.interrupt(lead)
  await settle()
  rt(lead).interrupted()
  await settle()
  assert.equal(task(b).plan?.isPaused, true, '멈출 때는 기획째 멈춘다')
  office.instruct(lead, '잠깐 질문')
  await settle()
  done(lead, '답')
  await settle()
  assert.equal(task(b).plan?.isPaused, false, '이야기가 끝나면 기획을 다시 잇는다')
  assert.equal(isWorkingOn(lead, b), true, '취합 먼저')
  assert.deepEqual(queuedOf(lead), [a], '하던 A는 그 뒤')
})

test('멈춤 표시 없이 할 일 칸에 남은 기획(예전 재시작이 내린 취합)도 [이어서 진행]이 받아 진행 중으로 돌리고 리더 차례에 취합한다 — 두 번 눌러도 한 번만', async () => {
  const { lead, member, a, planCard } = await setup()
  const b = planCard('B 기획')
  assert.equal(office.reviewPlan(b, true, ''), true)
  await settle()
  done(member, 'B 하위 결과')
  await settle()
  office.stopTask(b)
  await settle()
  assert.deepEqual(queuedOf(lead), [])
  // 실제 사례(7b23f10a·e1ae1bbd): 하위 모두 완료, 기획은 할 일 · 취합 표시 · 멈춤 표시 없음
  const save = (t: Task) => (office as unknown as { saveTask(t: Task): void }).saveTask(t)
  const { isPaused: _, ...plan } = task(b).plan!
  save({ ...task(b), status: 'todo', plan: { ...plan, isAggregating: true } })
  office.resumePlan(b)
  await settle()
  assert.equal(task(b).status, 'doing', '진행 중으로')
  assert.equal(task(b).plan?.isAggregating, true, 'advancePlan이 취합을 다시 맡긴다')
  assert.deepEqual(queuedOf(lead), [b], 'A 중이라 취합이 줄 선다')
  office.resumePlan(b)
  await settle()
  assert.deepEqual(queuedOf(lead), [b], '줄 선 기획은 다시 맡기지 않는다')
  assert.equal(isWorkingOn(lead, a), true)
  done(lead, 'A 끝')
  await settle()
  assert.equal(isWorkingOn(lead, b), true, 'A 다음 취합')
  office.resumePlan(b)
  await settle()
  assert.equal(isWorkingOn(lead, b), true)
  assert.deepEqual(queuedOf(lead), [], '하는 중인 취합도 다시 맡기지 않는다')
})
