// 절차(프로세스) 실행과 이어진 업무 카드 — 카드를 지우면 절차·단계 직원도 멈추고,
// 실패한 절차의 [다시 시도]는 카드를 이미 다른 직원이 맡았으면 거절한다 (taskFailure.test.mts와 같은 방식, 엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-task-link-'))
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
  interrupts = 0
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
  override async interrupt() {
    this.interrupts++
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

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => false })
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
  await settle()
})

function hire(name: string, teamId: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const card = (id: string) => office.snapshot().tasks.find((x) => x.id === id)
type Run = { id: string; status: string; stepIndex: number; currentStaffId: string | null; taskId: string | null }
const priv = () => office as unknown as { runs: Run[]; origins: Map<string, unknown[]> }

/** 팀 직원 b가 카드에 이어진 2단계 절차의 1단계를 하는 중 */
async function runningStep({ needsMyCheck = false } = {}) {
  const team = office.createTeam('개발팀', '#888')
  const b = hire('최팀원', team.id)
  const c = hire('김팀원', team.id)
  await settle()
  const task = office.createTask({ title: '절차 카드', detail: '', teamId: team.id })
  const now = Date.now()
  const run = {
    id: 'linked-run',
    manualName: '검증',
    manualTitle: '검증',
    steps: [
      { id: 's1', title: '하나', role: '개발', instruction: '1단계', needsMyCheck, maxLoops: 0 },
      { id: 's2', title: '둘', role: '개발', instruction: '2단계', needsMyCheck: false, maxLoops: 0 },
    ],
    scope: { kind: 'team', id: team.id, name: '개발팀' },
    input: '',
    taskId: task.id,
    status: 'running',
    stepIndex: 0,
    currentStaffId: b,
    history: [],
    loops: {},
    pendingOutput: '',
    createdAt: now,
    updatedAt: now,
  }
  priv().runs.unshift(run as unknown as Run)
  office.instruct(b, '1단계', { kind: 'process', runId: run.id, stepId: 's1' })
  rt(b).init()
  await flush()
  return { b, c, taskId: task.id, run: run as unknown as Run }
}

test('절차에 이어진 카드를 지우면 절차가 멈추고, 단계를 하던 직원도 멈추며, 다음 단계가 시작되지 않는다', async () => {
  const { b, taskId, run } = await runningStep()
  office.deleteTask(taskId)
  await flush()
  assert.equal(card(taskId), undefined)
  assert.equal(run.status, 'stopped')
  assert.ok(rt(b).interrupts > 0, '단계를 하던 직원을 멈춘다')
  // 멈추기 전에 끝난 단계 결과가 와도 다음 단계로 넘어가지 않는다
  rt(b).result('1단계 결과')
  await settle()
  assert.equal(run.status, 'stopped')
  assert.equal(run.stepIndex, 0)
  assert.deepEqual(priv().origins.get(b) ?? [], [])
})

test('실패한 절차 다시 시도: 카드를 다른 직원이 맡아 진행 중이거나 카드가 지워졌으면 거절, 그대로면 이어서 시작', async () => {
  const { b, c, taskId, run } = await runningStep()
  // 1단계 실패로 끝난 상태
  run.status = 'failed'
  run.currentStaffId = null
  priv().origins.set(b, [])
  // 그 사이 대표가 카드를 다른 직원에게 맡겼다
  office.assignTask(taskId, c)
  await flush()
  assert.equal(card(taskId)?.status, 'doing')
  assert.throws(() => office.retryRun(run.id), /다른 직원/)
  assert.equal(run.status, 'failed', '두 직원이 같은 카드를 하지 않게 시작하지 않는다')
  assert.ok(!(priv().origins.get(b) ?? []).length)

  // 다른 직원이 끝내 검토로 넘어간 카드도 거절
  rt(c).init()
  await flush()
  rt(c).result('다 했어요')
  await settle()
  assert.notEqual(card(taskId)?.status, 'doing')
  assert.throws(() => office.retryRun(run.id), /다른 직원/)

  // 카드가 (다른 길로) 사라졌으면 거절
  ;(office as unknown as { tasks: Map<string, unknown> }).tasks.delete(taskId)
  assert.throws(() => office.retryRun(run.id), /지워져서/)
  assert.equal(run.status, 'failed')
})

test('실패한 절차 다시 시도: 카드가 할 일에 그대로 있으면 실패한 단계부터 다시 시작', async () => {
  const { b, taskId, run } = await runningStep()
  rt(b).sdk({ type: 'result', subtype: 'error_max_turns', is_error: true, result: '실행 횟수 초과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(run.status, 'failed')
  assert.equal(card(taskId)?.status, 'todo')
  office.retryRun(run.id)
  assert.equal(run.status, 'running')
  assert.equal(card(taskId)?.status, 'doing')
})

test('완전 자율이면 "내 확인" 단계도 대표 확인을 기다리지 않고 다음 단계로, 대화방에 한 줄 — 꺼져 있으면 지금처럼 확인 대기', async () => {
  const passLines = () => db.recentChat(300).filter((m) => m.text.includes('단계 확인을 자동으로 넘겼어요'))
  const off = await runningStep({ needsMyCheck: true })
  rt(off.b).result('1단계 결과')
  await settle()
  assert.equal(off.run.status, 'checking', '자율이 꺼져 있으면 대표 확인 대기')
  assert.equal(passLines().length, 0)
  office.stop()
  await settle()

  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => false })
  office.start()
  office.setAutoFull(true)
  const on = await runningStep({ needsMyCheck: true })
  rt(on.b).result('1단계 결과')
  await settle()
  assert.equal(on.run.status, 'running', '확인 대기 없이')
  assert.equal(on.run.stepIndex, 1, '다음 단계로')
  assert.equal(passLines().length, 1)
})
