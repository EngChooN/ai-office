// 기획 [멈추기]·[이어서 진행]·[그만두기] ('이 방의 업무', 12-05 대표 결정 B안) — 실제 Office로 (aggregateReport.test.mts와 같은 방식)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'
import { isQuitTask } from '../src/shared/taskQuit.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'quit-plan-'))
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


/** 승인된 기획(하위 2개 — 팀원 둘)을 만들어 첫 하위 업무가 진행 중인 상태로 */
async function runningPlan() {
  const lead = hire('리더')
  const a = hire('팀원가')
  const b = hire('팀원나')
  await settle()
  for (const id of [lead, a, b]) rt(id).sdk({ type: 'system', subtype: 'init', session_id: `sess-${id}`, terminal_slash_commands: [] })
  const parent = office.createTask({ title: '애니메이션 4종', detail: '', teamId: null, assigneeId: lead })
  const subtasks = [
    { title: '서류 전달', detail: '', assigneeId: a, assigneeName: '팀원가' },
    { title: '결재 대기 줄', detail: '', assigneeId: b, assigneeName: '팀원나' },
  ]
  const plan = { spec: '설계', subtasks, status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now(), overview: { summary: '움직임 4가지', why: '지도만 봐도 보이게' } }
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  await settle()
  const [c1, c2] = task(parent.id).plan!.childIds!
  assert.equal(task(c1).status, 'doing')
  return { lead, a, b, parentId: parent.id, c1, c2 }
}
const chatTexts = () => office.chatHistory().map((m) => m.text)

test('[멈추기] → [이어서 진행]: 기획 전체가 멈췄다가 멈춘 차례부터 다시 맡겨진다', async () => {
  const { a, parentId, c1 } = await runningPlan()
  office.stopTask(parentId)
  // 가짜 엔진은 중단 신호에 반응하지 않는다 — 실제로 턴이 끊긴 뒤 앱이 하는 정리(onStopped)를 부른다
  ;(office as unknown as { onStopped(id: string): void }).onStopped(a)
  await settle()
  assert.equal(task(parentId).plan?.isPaused, true)
  assert.equal(task(parentId).status, 'doing', '기획 카드는 진행 중 칸에 멈춘 채')
  assert.equal(task(c1).status, 'todo', '하던 하위 업무는 할 일로')
  office.resumePlan(parentId)
  await settle()
  assert.equal(task(parentId).plan?.isPaused, false)
  assert.equal(task(c1).status, 'doing', '멈춘 차례부터 다시')
})

test('[멈추기] → [그만두기]: 남은 하위 업무와 기획이 닫히고(그만둠 표시) 끝난 하위 보고는 남는다, 멈춘 직원의 턴이 늦게 끝나도 다시 열리지 않는다', async () => {
  const { lead, a, b, parentId, c1, c2 } = await runningPlan()
  rt(a).sdk({ type: 'result', subtype: 'success', is_error: false, result: '서류 전달 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(c1).status, 'review', '첫 하위는 보고하고 검토로')
  // 단계가 끝나면 리더가 검토하고 넘긴다 (76절)
  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '검토했어요', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(c2).status, 'doing', '다음 차례가 진행 중')
  office.stopTask(parentId)
  await settle()
  const pausedMsgs = chatTexts().filter((x) => x.includes('기획을 멈췄어요')).length
  office.quitPlan(parentId)
  await settle()
  const p = task(parentId)
  assert.equal(p.status, 'done')
  assert.ok(p.plan?.quitAt, '그만둔 시각')
  assert.equal(p.plan?.isPaused, false)
  assert.equal(p.plan?.overview?.summary, '움직임 4가지', '개요는 남는다')
  assert.equal(task(c1).status, 'done')
  assert.equal(task(c1).result, '서류 전달 결과', '보고까지 끝낸 하위 업무는 그만둠 표시 없이 보고 그대로')
  assert.doesNotMatch(task(c1).result, /그만둠/)
  assert.equal(task(c2).status, 'done')
  assert.match(task(c2).result, /그만둠/)
  assert.equal(task(c2).failure, undefined)
  assert.ok(chatTexts().some((x) => x.includes('"애니메이션 4종" 기획을 그만뒀어요')), '그만둠 안내')
  assert.equal(chatTexts().filter((x) => x.includes('기획을 멈췄어요')).length, pausedMsgs, '그만두며 멈춤 안내를 또 띄우지 않는다')
  // '그만둠' 표시 (12-06): 기획·진행 못 한 하위는 그만둠, 보고까지 낸 하위는 완료 — 일일 보고 글도 같은 기준
  assert.deepEqual([isQuitTask(p), isQuitTask(task(c1)), isQuitTask(task(c2))], [true, false, true])
  const report = office.dailyReport(Date.now())
  assert.match(report, /- \[그만둠\] 애니메이션 4종/)
  assert.ok(report.includes(`- [완료] ${task(c1).title}`), '보고까지 낸 하위는 완료')
  assert.ok(report.includes(`- [그만둠] ${task(c2).title}`))
  // 멈추기 전부터 돌던 직원 턴이 늦게 끝나도 닫힌 카드는 그대로
  rt(b).sdk({ type: 'result', subtype: 'success', is_error: false, result: '늦은 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(c2).status, 'done')
  assert.doesNotMatch(task(c2).result, /늦은 결과/, '그만둔 뒤 온 보고는 카드에 안 붙는다')
  // 닫힌 하위 카드를 손으로 할 일로 옮겨도 그만둔 기획은 다음 차례를 맡기지 않는다
  office.updateTask(c2, { status: 'todo' })
  await settle()
  assert.equal(task(c2).status, 'todo')
  assert.equal(task(parentId).status, 'done')
  assert.equal(task(parentId).status, 'done')
})

test('[그만두기]는 진행 중(멈추지 않은) 기획도 바로 닫고 멈춤 안내 없이 그만둠 안내만 — 승인 전 기획·끝난 기획엔 아무것도 안 한다', async () => {
  const { parentId, c2 } = await runningPlan()
  const before = chatTexts().length
  office.quitPlan(parentId)
  await settle()
  assert.equal(task(parentId).status, 'done')
  assert.equal(task(c2).status, 'done')
  const added = chatTexts().slice(before)
  assert.ok(added.some((x) => x.includes('그만뒀어요')))
  assert.ok(!added.some((x) => x.includes('기획을 멈췄어요')))
  const quitAt = task(parentId).plan?.quitAt
  office.quitPlan(parentId)
  assert.equal(task(parentId).plan?.quitAt, quitAt, '이미 닫힌 기획은 그대로')

  const waiting = office.createTask({ title: '승인 전', detail: '', teamId: null })
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(waiting.id), plan: { spec: '', subtasks: [], status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  office.quitPlan(waiting.id)
  assert.equal(task(waiting.id).status, 'todo')
})

test('[그만두기]: 기획이 대신 처리하기로 묶은 보드 카드는 닫지 않고 원래 할 일로 돌려놓는다', async () => {
  const { parentId } = await runningPlan()
  const absorbed = office.createTask({ title: '회의 할 일', detail: '', teamId: null })
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(absorbed.id), parentId })
  office.quitPlan(parentId)
  await settle()
  assert.equal(task(absorbed.id).status, 'todo')
  assert.equal(task(absorbed.id).parentId ?? null, null)
  assert.doesNotMatch(task(absorbed.id).result, /그만둠/)
})
