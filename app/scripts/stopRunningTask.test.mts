// '멈추기'가 실제로 실행 중인 업무를 멈추는지 (코드 리뷰 필수 수정 ①)
// 직원이 업무 A를 하는 중에 업무 B를 맡기면 B도 진행 중(doing)으로 대기열에 들어간다.
// 화면의 '지금 하는 업무'(currentTaskOf)는 대기 중인 B가 아니라 실행 중인 A를 골라야 하고, 그걸 멈추면 A가 멈춘다.
// delegateInterrupt.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-running-task-'))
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
const { currentTaskOf } = await import('../src/shared/todayQueue.ts')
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
  interrupts = 0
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
  override async interrupt() {
    this.interrupts++
  }
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
  /** 중단으로 끊긴 턴의 결과 */
  interrupted() {
    this.sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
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
  office = new Office({
    makeRuntime: (_provider, onEvent) => (lastRuntime = new FakeClaude(onEvent)),
    isNetBack: async () => true,
  })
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

function hire(name: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const staff = (id: string) => office.snapshot().staff.find((s) => s.id === id)!
const task = (id: string) => office.snapshot().tasks.find((x) => x.id === id) as Task
const queueOf = (id: string) => ((office as unknown as { taskQueue: Map<string, { taskId: string }[]> }).taskQueue.get(id) ?? []).map((q) => q.taskId)

/** 직원이 업무 A를 하는 중(세션 init까지 받음)에 업무 B를 맡긴다 — B는 진행 중 칸이지만 대기열에 있다 */
async function setup() {
  const id = hire('검토 직원')
  await settle()
  const a = office.createTask({ title: '실행 중 A', detail: '', teamId: null })
  office.assignTask(a.id, id)
  rt(id).sdk({ type: 'system', subtype: 'init', session_id: 'sess-a', terminal_slash_commands: [] })
  assert.equal(staff(id).status, 'working')
  // B가 A보다 나중에 바뀐 카드가 되게 (updatedAt이 더 크다)
  await new Promise((r) => setTimeout(r, 5))
  const b = office.createTask({ title: '대기 B', detail: '', teamId: null })
  office.assignTask(b.id, id)
  assert.equal(task(a.id).status, 'doing')
  assert.equal(task(b.id).status, 'doing', '대기 카드도 진행 중 칸에 있다')
  assert.deepEqual(queueOf(id), [b.id], 'B는 대기열에 있다')
  assert.ok(task(b.id).updatedAt > task(a.id).updatedAt)
  return { id, a: a.id, b: b.id }
}

test('지금 하는 업무는 대기 중인 B가 아니라 실행 중인 A다', async () => {
  const { id, a, b } = await setup()
  assert.deepEqual(staff(id).queuedTaskIds, [b], '스냅숏에 대기 카드가 실린다')
  const picked = currentTaskOf(staff(id), office.snapshot().tasks)
  assert.equal(picked?.id, a)
})

test('멈추기: 고른 업무(A)를 멈추면 실행 중인 턴을 끊고 A는 할 일로, 대기 B도 함께 내려놓는다(직접 중단 규칙)', async () => {
  const { id, a, b } = await setup()
  const picked = currentTaskOf(staff(id), office.snapshot().tasks)!
  office.stopTask(picked.id)
  await flush()
  assert.equal(rt(id).interrupts, 1, '실행 중인 턴을 끊는다')
  // 엔진이 끊긴 턴의 결과를 보낸다
  rt(id).interrupted()
  await settle()
  assert.equal(task(a).status, 'todo', 'A가 멈춰 할 일로')
  assert.equal(staff(id).status, 'idle', '직원은 손을 놓는다')
  // 직접 중단(hardStop)은 받은 일을 모두 내려놓는다(dropWork) — 대기 카드도 할 일로, 대기열은 빈다
  assert.equal(task(b).status, 'todo')
  assert.deepEqual(queueOf(id), [])
})

test('대기 중인 B만 골라 멈추면 B만 대기열에서 빠지고 A는 계속한다', async () => {
  const { id, a, b } = await setup()
  office.stopTask(b)
  await settle()
  assert.equal(rt(id).interrupts, 0)
  assert.equal(task(b).status, 'todo')
  assert.equal(task(a).status, 'doing')
  assert.equal(staff(id).status, 'working')
  assert.deepEqual(queueOf(id), [])
})
