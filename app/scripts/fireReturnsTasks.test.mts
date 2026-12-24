// 진행 중인 업무가 있는 직원을 퇴사시키면 카드가 담당 없이 '진행 중'으로 남아 보드 어디에도 안 보이던 문제 (QA 실패 2)
// 퇴사 때 실행을 멈추고, 끝나지 않은 그의 카드는 모두 담당 없는 할 일로 돌리며 기록에 '담당자 퇴사'를 남긴다.
// 앱을 켤 때는 이미 그렇게 남은 옛 카드를 바로잡는다.
// stopRunningTask.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fire-returns-tasks-'))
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
const { orphanTasksOnStart } = await import('../src/shared/taskResume.ts')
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
const lastNote = (id: string) => task(id).history?.at(-1)

/** 할 일·담당 없음·기록 끝 줄에 '담당자 퇴사' */
function assertReleased(id: string, label: string) {
  const tk = task(id)
  assert.equal(tk.status, 'todo', `${label}: 할 일로`)
  assert.equal(tk.assigneeId, null, `${label}: 담당 없음`)
  assert.equal(tk.work?.state, 'queued', `${label}: 상태 보드도 할 일 칸`)
  assert.equal(lastNote(id)?.note, 'assigneeLeft', `${label}: 기록에 담당자 퇴사`)
  assert.equal(lastNote(id)?.state, 'queued')
}

test('일하는 중인 직원을 퇴사시키면 실행을 멈추고 하던·대기·검토·할 일 카드가 모두 담당 없는 할 일로 돌아온다', async () => {
  const id = hire('퇴사할 직원')
  await settle()
  const running = office.createTask({ title: 'sleep 90 같은 긴 업무', detail: '', teamId: null })
  office.assignTask(running.id, id)
  rt(id).sdk({ type: 'system', subtype: 'init', session_id: 'sess-a', terminal_slash_commands: [] })
  const queued = office.createTask({ title: '대기 업무', detail: '', teamId: null })
  office.assignTask(queued.id, id)
  const review = office.createTask({ title: '검토 업무', detail: '', teamId: null, assigneeId: id })
  office.updateTask(review.id, { status: 'review' })
  const todo = office.createTask({ title: '담당 정해 둔 할 일', detail: '', teamId: null, assigneeId: id })
  const done = office.createTask({ title: '끝난 업무', detail: '', teamId: null, assigneeId: id })
  office.updateTask(done.id, { status: 'done' })
  assert.equal(task(running.id).status, 'doing')
  assert.equal(task(queued.id).status, 'doing')
  assert.equal(task(review.id).status, 'review')

  office.fire(id)
  await settle()

  assert.ok(rt(id).disposed >= 1, '실행(엔진)을 끈다')
  assertReleased(running.id, '하던 카드')
  assertReleased(queued.id, '대기 카드')
  assertReleased(review.id, '검토 카드')
  assertReleased(todo.id, '할 일 카드')
  assert.equal(task(done.id).status, 'done', '완료 카드는 그대로')
  assert.equal(task(done.id).assigneeId, null)
  assert.equal(
    office.snapshot().tasks.filter((x) => x.status === 'doing').length,
    0,
    '담당 없는 진행 중 카드가 남지 않는다',
  )

  // 끈 엔진이 늦게 결과를 보내도 카드는 할 일에 그대로
  rt(id).sdk({ type: 'result', subtype: 'success', is_error: false, result: '늦은 보고', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(running.id).status, 'todo')
})

test('앱을 켤 때: 담당 없이 진행 중으로 남은 옛 카드·퇴사한 담당의 카드를 담당 없는 할 일로 바로잡는다', async () => {
  const keep = hire('남은 직원')
  await settle()
  const now = Date.now()
  const base = { detail: '', teamId: null, labId: null, result: '', createdAt: now, updatedAt: now }
  // 예전 퇴사 처리가 남긴 모양: 담당 없음·진행 중
  db.upsertTask({ ...base, id: 'old-doing', title: '옛 진행 중', status: 'doing', assigneeId: null, work: { state: 'working', waitingSince: null, reviewCommit: null } })
  // 담당 id는 남았는데 그 직원이 없는 카드
  db.upsertTask({ ...base, id: 'ghost-review', title: '유령 담당 검토', status: 'review', assigneeId: 'gone-staff', work: { state: 'review', waitingSince: null, reviewCommit: null } })
  // 손대지 않을 카드: 담당 없는 할 일·검토, 있는 직원의 검토, 완료
  db.upsertTask({ ...base, id: 'plain-todo', title: '그냥 할 일', status: 'todo', assigneeId: null })
  db.upsertTask({ ...base, id: 'plain-review', title: '담당 없는 검토', status: 'review', assigneeId: null })
  db.upsertTask({ ...base, id: 'live-review', title: '있는 직원 검토', status: 'review', assigneeId: keep })
  db.upsertTask({ ...base, id: 'old-done', title: '옛 완료', status: 'done', assigneeId: 'gone-staff' })

  office.stop()
  await settle()
  boot()
  await settle()

  assertReleased('old-doing', '옛 진행 중 카드')
  assertReleased('ghost-review', '퇴사한 담당의 카드')
  assert.equal(Boolean(task('plain-todo').history?.some((h) => h.note)), false, '그냥 할 일은 기록을 달지 않는다')
  assert.equal(task('plain-todo').status, 'todo')
  assert.equal(task('plain-review').status, 'review')
  assert.equal(task('live-review').status, 'review')
  assert.equal(task('live-review').assigneeId, keep)
  assert.equal(task('old-done').status, 'done')
})

test('리더 퇴사: 기획안·하위 연결은 남고, 하던 하위 업무는 끝까지 하되 다음 업무·취합은 새 담당을 정할 때까지 멈췄다가 이어 간다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  await settle()
  rt(member).sdk({ type: 'system', subtype: 'init', session_id: 'sess-m', terminal_slash_commands: [] })
  const parent = office.createTask({ title: '기획 업무', detail: '', teamId: null, assigneeId: lead })
  const now = Date.now()
  const subtasks = [
    { title: '첫 하위', detail: '', assigneeId: member },
    { title: '둘째 하위', detail: '', assigneeId: member },
  ]
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan: { spec: '설계', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: now } })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  const [first, second] = task(parent.id).plan!.childIds!
  assert.equal(task(first).status, 'doing', '첫 하위 업무가 시작됨')

  office.fire(lead)
  await settle()

  const p = task(parent.id)
  assert.equal(p.status, 'todo', '상위 카드는 할 일로')
  assert.equal(p.assigneeId, null, '상위 카드 담당 없음')
  assert.equal(p.plan?.status, 'approved', '기획안을 지우지 않는다')
  assert.deepEqual(p.plan?.childIds, [first, second], '하위 업무 연결 유지')
  assert.equal(p.plan?.awaitsHandover, true, '퇴사 인계 대기 표시')
  assert.equal(lastNote(parent.id)?.note, 'assigneeLeft')
  assert.equal(task(first).status, 'doing', '하던 하위 업무는 계속')

  // 첫 하위가 끝나도 담당 없는 기획은 다음 업무를 시작하지 않는다 — 결과는 하위 카드에 남는다
  rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '첫 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(first).status, 'review')
  assert.match(task(first).result, /첫 결과/)
  assert.equal(task(second).status, 'todo', '다음 하위 업무는 멈춰 둔다')
  assert.equal(task(parent.id).plan?.isAggregating, false)

  // 새 담당을 정하면 기획을 새로 세우지 않고 남은 단계(둘째 하위)부터 이어 간다
  const newLead = hire('새 리더')
  await settle()
  office.assignTask(parent.id, newLead)
  await settle()
  assert.equal(task(parent.id).status, 'doing')
  assert.equal(task(parent.id).assigneeId, newLead)
  assert.deepEqual(task(parent.id).plan?.childIds, [first, second], '기획안 그대로')
  assert.equal(task(parent.id).plan?.awaitsHandover, undefined, '넘겨받으면 인계 표시를 뗀다')
  // 끝난 첫 단계는 새 리더가 검토하고 넘긴다 (76절) — 검토가 끝나야 둘째 하위 업무 시작
  assert.equal(task(second).status, 'todo', '리더 검토 전엔 다음 단계를 시작하지 않는다')
  assert.equal(task(parent.id).plan?.handoffFor, second)
  rt(newLead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '검토했어요', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(second).status, 'doing', '둘째 하위 업무 시작')
  assert.equal(task(first).status, 'review', '끝난 하위 결과는 그대로')

  // 마지막 하위가 끝나면 새 리더에게 취합을 맡긴다 (첫 결과도 함께)
  rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '둘째 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).plan?.isAggregating, true, '새 리더가 취합')
  assert.equal((office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(newLead, parent.id), true)
})

test('리더가 취합하다 퇴사하면 "새 담당을 정하면 이어 간다"고 알리고, 직접 멈출 때는 원래 "다시 진행" 안내를 띄운다', async () => {
  const lead = hire('퇴사할 리더')
  const other = hire('남는 리더')
  const member = hire('팀원')
  await settle()
  for (const id of [lead, other, member]) rt(id).sdk({ type: 'system', subtype: 'init', session_id: `sess-${id}`, terminal_slash_commands: [] })
  /** 하위 업무 하나짜리 기획을 승인하고 팀원이 끝내 리더가 취합하는 중으로 만든다 */
  const aggregating = async (title: string, leadId: string) => {
    const parent = office.createTask({ title, detail: '', teamId: null, assigneeId: leadId })
    const plan = { spec: '설계', subtasks: [{ title: `${title} 하위`, detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
    ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
    assert.equal(office.reviewPlan(parent.id, true, ''), true)
    rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '하위 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
    await settle()
    assert.equal(task(parent.id).plan?.isAggregating, true, `${title}: 리더가 취합 중`)
    return parent.id
  }
  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)

  const leftPlan = await aggregating('퇴사 기획', lead)
  let before = myChats().length
  office.fire(lead)
  await settle()
  let posted = myChats().slice(before).filter((x) => x.includes('퇴사 기획'))
  assert.deepEqual(posted, ['⏸ 담당 리더가 퇴사해 "퇴사 기획" 기획을 잠시 멈췄어요. 새 담당을 정하면 남은 단계부터 이어 가요.'])
  assert.equal(task(leftPlan).plan?.status, 'approved')

  const stoppedPlan = await aggregating('멈춘 기획', other)
  before = myChats().length
  office.stopTask(stoppedPlan)
  await settle()
  posted = myChats().slice(before).filter((x) => x.includes('멈춘 기획'))
  assert.deepEqual(posted, ['⏸ "멈춘 기획" 기획을 멈췄어요. 이 방의 업무 칸에서 [이어서 진행]을 누르거나, 업무 보드에서 "다시 진행"을 누르면 이어서 해요.'], '다른 멈춤은 원래 안내')
})

test('리더가 하위 업무를 맡겨 두고 쉬는 중에 퇴사해도 "새 담당을 정하면 이어 간다" 안내가 한 번 뜬다', async () => {
  const lead = hire('쉬는 리더')
  const member = hire('팀원')
  await settle()
  rt(member).sdk({ type: 'system', subtype: 'init', session_id: 'sess-m', terminal_slash_commands: [] })
  const parent = office.createTask({ title: '대기 기획', detail: '', teamId: null, assigneeId: lead })
  const plan = { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  const [child] = task(parent.id).plan!.childIds!
  assert.equal(task(child).status, 'doing', '팀원이 하위 업무 중')
  assert.equal((office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(lead, parent.id), false, '리더는 쉬는 중')
  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)

  const before = myChats().length
  office.fire(lead)
  await settle()

  const posted = myChats().slice(before).filter((x) => x.includes('대기 기획'))
  assert.deepEqual(posted, ['⏸ 담당 리더가 퇴사해 "대기 기획" 기획을 잠시 멈췄어요. 새 담당을 정하면 남은 단계부터 이어 가요.'])
  assert.equal(task(parent.id).plan?.awaitsHandover, true)

  // 인계를 기다리는 채로 앱을 다시 켜도 표시는 남고 안내는 다시 뜨지 않는다
  office.stop()
  await settle()
  boot()
  await settle()
  assert.equal(task(parent.id).plan?.awaitsHandover, true, '재시작 뒤에도 인계 표시 유지')
  assert.equal(myChats().filter((x) => x.includes('대기 기획') && x.includes('퇴사')).length, 1, '안내는 한 번만')
})

const restart = async () => {
  office.stop()
  await settle()
  boot()
  await settle()
}

test('취합 중에 앱을 다시 켜면 리더에게 취합을 다시 맡기고, 그 뒤 리더가 퇴사하면 인계 표시·안내 1회, 새 담당이 남은 취합을 잇는다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  await settle()
  rt(member).sdk({ type: 'system', subtype: 'init', session_id: 'sess-m', terminal_slash_commands: [] })
  const parent = office.createTask({ title: '재시작 취합 기획', detail: '', teamId: null, assigneeId: lead })
  const plan = { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '하위 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).plan?.isAggregating, true, '리더가 취합 중')

  await restart()
  await settle()
  assert.equal(task(parent.id).status, 'doing', '재시작해도 진행 중 그대로 (할 일로 돌리면 취합이 멈춘다)')
  assert.equal(task(parent.id).plan?.isAggregating, true, '취합을 다시 맡겼다')
  assert.equal((office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(lead, parent.id), true, '리더가 다시 취합한다')

  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)
  const before = myChats().length
  office.fire(lead)
  await settle()
  assert.equal(task(parent.id).plan?.awaitsHandover, true, '인계 표시')
  assert.deepEqual(myChats().slice(before).filter((x) => x.includes('재시작 취합 기획')), ['⏸ 담당 리더가 퇴사해 "재시작 취합 기획" 기획을 잠시 멈췄어요. 새 담당을 정하면 남은 단계부터 이어 가요.'])

  const newLead = hire('새 리더')
  await settle()
  office.assignTask(parent.id, newLead)
  await settle()
  const p = task(parent.id)
  assert.equal(p.status, 'doing')
  assert.equal(p.assigneeId, newLead)
  assert.equal(p.plan?.awaitsHandover, undefined, '넘겨받으면 인계 표시를 뗀다')
  assert.equal(p.plan?.isAggregating, true, '새 리더가 남은 취합을 맡는다')
  assert.equal((office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(newLead, parent.id), true)
})

test('하위 업무를 기다리는 중에 앱을 다시 켠 뒤 리더가 퇴사해도 인계 표시·안내 1회, 새 담당이 남은 단계부터 잇는다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  await settle()
  const parent = office.createTask({ title: '재시작 대기 기획', detail: '', teamId: null, assigneeId: lead })
  const subtasks = [
    { title: '첫 하위', detail: '', assigneeId: member },
    { title: '둘째 하위', detail: '', assigneeId: member },
  ]
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan: { spec: '설계', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  const childIds = task(parent.id).plan!.childIds!

  await restart()
  assert.equal(task(parent.id).status, 'doing', '하위를 기다리는 기획은 재시작해도 진행 중')

  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)
  const before = myChats().length
  office.fire(lead)
  await settle()
  assert.equal(task(parent.id).plan?.awaitsHandover, true, '인계 표시')
  assert.deepEqual(myChats().slice(before).filter((x) => x.includes('재시작 대기 기획') && x.includes('퇴사')), ['⏸ 담당 리더가 퇴사해 "재시작 대기 기획" 기획을 잠시 멈췄어요. 새 담당을 정하면 남은 단계부터 이어 가요.'])

  const newLead = hire('새 리더')
  await settle()
  office.assignTask(parent.id, newLead)
  await settle()
  const p = task(parent.id)
  assert.equal(p.status, 'doing')
  assert.equal(p.assigneeId, newLead)
  assert.equal(p.plan?.awaitsHandover, undefined)
  assert.deepEqual(p.plan?.childIds, childIds, '기획안을 새로 세우지 않는다')
})

/** 승인된 기획 + 끝난 하위 2개를 만든다 (하위 결과는 '첫 결과'·'둘째 결과') */
function finishedPlan(lead: string, member: string, parentStatus: Task['status']) {
  const parent = office.createTask({ title: '끝난 기획', detail: '', teamId: null, assigneeId: lead })
  const now = Date.now()
  const childIds = ['첫', '둘째'].map((n) => {
    const c = office.createTask({ title: `${n} 하위`, detail: '', teamId: null, assigneeId: member })
    ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(c.id), parentId: parent.id, status: 'done', result: `${n} 결과` })
    return c.id
  })
  const subtasks = childIds.map((id) => ({ title: task(id).title, detail: '', assigneeId: member, assigneeName: '팀원' }))
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: parentStatus, result: '취합 보고', plan: { spec: '설계', subtasks, status: 'approved', feedback: '', isAggregating: false, childIds, proposedAt: now } })
  return { parent: parent.id, childIds }
}

/** 끝난 업무를 다시 맡겼을 때: 기획을 새로 세우게 리더에게 일반 업무로 맡긴다 (퇴사 인계처럼 하위 결과를 다시 모으지 않는다) */
function assertRestartedFresh(parent: string, lead: string, childIds: string[]) {
  const p = task(parent)
  assert.equal(p.status, 'doing')
  assert.equal(p.assigneeId, lead)
  assert.equal(p.plan, null, '지난 기획안을 비우고 새로 기획한다 (퇴사 처리 전 동작)')
  assert.equal((office as unknown as { isWorkingOn(s: string, t: string): boolean }).isWorkingOn(lead, parent), true, '리더에게 업무로 맡김')
  for (const id of childIds) assert.equal(task(id).status, 'done', '끝난 하위 업무는 그대로')
}

test('끝난 기획 카드를 손으로 할 일로 옮겨 담당을 정하면 퇴사 인계가 아니라 새 업무로 다시 시작한다', async () => {
  const lead = hire('리더')
  const member = hire('팀원')
  await settle()
  const { parent, childIds } = finishedPlan(lead, member, 'done')

  office.updateTask(parent, { status: 'todo' })
  office.assignTask(parent, lead)
  await settle()

  assertRestartedFresh(parent, lead, childIds)
})

test('끝난 기획을 할 일로 옮긴 뒤 담당이 퇴사하면 인계 표시 없이, 새 담당이 새로 시작한다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  const newLead = hire('새 리더')
  await settle()
  // 실제 흐름처럼 취합 보고로 검토에 올라온 카드(취합 표시가 켜진 채)를 완료한 뒤 할 일로 옮긴다
  const { parent, childIds } = finishedPlan(lead, member, 'review')
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent), plan: { ...task(parent).plan!, isAggregating: true } })
  office.updateTask(parent, { status: 'done' })
  office.updateTask(parent, { status: 'todo' })
  assert.equal(task(parent).plan?.isAggregating, false, '끝난 기획을 옮기면 취합 표시를 뗀다')
  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)
  const before = myChats().length

  office.fire(lead)
  await settle()
  assert.equal(task(parent).status, 'todo')
  assert.equal(task(parent).assigneeId, null)
  assert.equal(task(parent).plan?.awaitsHandover, undefined, '진행 중이 아니었으니 인계 표시 없음')
  assert.deepEqual(myChats().slice(before).filter((x) => x.includes('끝난 기획')), [], '퇴사 인계 안내도 없음')

  office.assignTask(parent, newLead)
  await settle()
  assertRestartedFresh(parent, newLead, childIds)
})

test('리더가 취합 보고를 올려 카드가 검토로 넘어간 뒤 퇴사하면 인계 표시 없이, 새 담당이 새로 시작한다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  const newLead = hire('새 리더')
  await settle()
  rt(member).sdk({ type: 'system', subtype: 'init', session_id: 'sess-m', terminal_slash_commands: [] })
  rt(lead).sdk({ type: 'system', subtype: 'init', session_id: 'sess-l', terminal_slash_commands: [] })
  const parent = office.createTask({ title: '검토 넘어간 기획', detail: '', teamId: null, assigneeId: lead })
  const plan = { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: member }], status: 'waiting' as const, feedback: '', isAggregating: false, proposedAt: Date.now() }
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent.id), status: 'doing', plan })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  const childIds = task(parent.id).plan!.childIds!
  rt(member).sdk({ type: 'result', subtype: 'success', is_error: false, result: '하위 결과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).plan?.isAggregating, true, '리더가 취합 중')
  rt(lead).sdk({ type: 'result', subtype: 'success', is_error: false, result: '취합 보고', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(task(parent.id).status, 'review', '취합 보고로 검토에')
  assert.equal(task(parent.id).plan?.isAggregating, true, '자동 검토는 취합 표시를 그대로 둔다')

  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)
  const before = myChats().length
  office.fire(lead)
  await settle()
  assert.equal(task(parent.id).status, 'todo')
  assert.equal(task(parent.id).plan?.awaitsHandover, undefined, '끝난 기획이라 인계 표시 없음')
  assert.deepEqual(myChats().slice(before).filter((x) => x.includes('검토 넘어간 기획')), [], '퇴사 인계 안내도 없음')

  office.assignTask(parent.id, newLead)
  await settle()
  assertRestartedFresh(parent.id, newLead, childIds)
})

/** 예전 버전처럼 끝난 기획을 할 일로 옮기며 취합 표시를 남긴 카드 (updateTask를 거치지 않고 칸만 바꾼다) */
function legacyReopened(lead: string, member: string) {
  const { parent, childIds } = finishedPlan(lead, member, 'review')
  const save = (patch: Partial<Task>) => (office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent), ...patch })
  save({ plan: { ...task(parent).plan!, isAggregating: true } })
  save({ status: 'done' })
  save({ status: 'todo' })
  assert.equal(task(parent).plan?.isAggregating, true, '예전 방식: 취합 표시가 남음')
  return { parent, childIds }
}

test('예전 방식으로 취합 표시가 남은 채 할 일로 옮긴 기획: 담당이 퇴사해도 인계 없이, 새 담당이 새로 시작한다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  const newLead = hire('새 리더')
  await settle()
  const { parent, childIds } = legacyReopened(lead, member)
  const myChats = () => office.chatHistory().filter((m) => m.from === 'me').map((m) => m.text)
  const before = myChats().length

  office.fire(lead)
  await settle()
  assert.equal(task(parent).plan?.awaitsHandover, undefined, '단계 기록상 끝난 기획이라 인계 표시 없음')
  assert.deepEqual(myChats().slice(before).filter((x) => x.includes('끝난 기획')), [], '퇴사 인계 안내도 없음')

  office.assignTask(parent, newLead)
  await settle()
  assertRestartedFresh(parent, newLead, childIds)
})

test('앱을 켤 때: 예전 방식으로 할 일에 옮긴 끝난 기획의 남은 취합 표시를 뗀다 (취합 중 재시작한 기획의 표시는 위 재시작 시험에서 남는지 본다)', async () => {
  const lead = hire('리더')
  const member = hire('팀원')
  await settle()
  const { parent } = legacyReopened(lead, member)
  await restart()
  assert.equal(task(parent).plan?.isAggregating, false, '끝난 기획의 남은 표시는 뗀다')
  assert.equal(task(parent).status, 'todo')
  assert.equal(task(parent).assigneeId, lead, '담당은 그대로')
})

test('앱을 켤 때: 예전 버전이 끝난 기획을 잘못 인계 처리해 인계 표시만 남은 카드는 표시를 떼고, 새 담당이 새로 시작한다', async () => {
  const lead = hire('퇴사한 리더')
  const member = hire('팀원')
  const newLead = hire('새 리더')
  await settle()
  // 취합 보고로 검토에 넘어간 뒤 예전 버전에서 퇴사: 할 일·담당 없음·취합 표시는 꺼지고 인계 표시만 남았다
  const { parent, childIds } = finishedPlan(lead, member, 'review')
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(parent), status: 'todo', assigneeId: null, plan: { ...task(parent).plan!, isAggregating: false, awaitsHandover: true } })
  // 검토 칸에 인계 표시만 남은 카드도 함께 본다 (그 칸의 취합 표시는 정상이라 남긴다)
  const { parent: inReview } = finishedPlan(lead, member, 'review')
  ;(office as unknown as { saveTask(t: Task): void }).saveTask({ ...task(inReview), plan: { ...task(inReview).plan!, isAggregating: true, awaitsHandover: true } })

  await restart()
  assert.equal(task(parent).plan?.awaitsHandover, undefined, '끝난 기획의 인계 표시를 뗀다')
  assert.equal(task(parent).plan?.isAggregating, false)
  assert.equal(task(inReview).plan?.awaitsHandover, undefined, '검토 칸도 인계 표시를 뗀다')
  assert.equal(task(inReview).plan?.isAggregating, true, '검토 칸의 취합 표시는 그대로')

  office.assignTask(parent, newLead)
  await settle()
  assertRestartedFresh(parent, newLead, childIds)
})

test('퇴사 인계를 기다리던 기획을 손으로 완료했다가 다시 맡기면 인계 대신 새 업무로 시작한다', async () => {
  const lead = hire('퇴사할 리더')
  const member = hire('팀원')
  const newLead = hire('새 리더')
  await settle()
  const { parent, childIds } = finishedPlan(lead, member, 'doing')
  office.fire(lead)
  await settle()
  assert.equal(task(parent).plan?.awaitsHandover, true, '퇴사로 풀린 기획에는 인계 표시')

  office.updateTask(parent, { status: 'done' })
  assert.equal(task(parent).plan?.awaitsHandover, undefined, '손으로 완료하면 인계 표시를 뗀다')
  office.updateTask(parent, { status: 'todo' })
  office.assignTask(parent, newLead)
  await settle()

  assertRestartedFresh(parent, newLead, childIds)
})

test('앱을 켤 때: 담당 없이 매뉴얼로 진행 중인 정상 카드에는 퇴사 기록을 달지 않는다', async () => {
  const now = Date.now()
  const base = { detail: '', teamId: null, labId: null, result: '', createdAt: now, updatedAt: now }
  db.upsertTask({ ...base, id: 'manual-doing', title: '매뉴얼 카드', status: 'doing', assigneeId: null, work: { state: 'working', waitingSince: null, reviewCommit: null } })
  db.saveRun({ id: 'run-1', manualName: 'm', manualTitle: '매뉴얼', steps: [], scope: { kind: 'team', id: 't', name: '팀' }, input: '', taskId: 'manual-doing', status: 'running', stepIndex: 0, currentStaffId: null, history: [], loops: {}, pendingOutput: '', createdAt: now, updatedAt: now })

  office.stop()
  await settle()
  boot()
  await settle()

  assert.equal(Boolean(task('manual-doing').history?.some((h) => h.note === 'assigneeLeft')), false, '퇴사 기록 없음')
})

test('orphanTasksOnStart: 살아 있는 매뉴얼 실행에 이어진 카드는 고르지 않는다', () => {
  const cards = [
    { id: 'm', status: 'doing' as const, assigneeId: null },
    { id: 'o', status: 'doing' as const, assigneeId: null },
  ]
  assert.deepEqual(orphanTasksOnStart(cards, new Set(), new Set(['m'])), ['o'])
})

test('orphanTasksOnStart: 바로잡을 카드 고르기', () => {
  const staff = new Set(['a'])
  const cards = [
    { id: '1', status: 'doing' as const, assigneeId: null },
    { id: '2', status: 'doing' as const, assigneeId: 'a' },
    { id: '3', status: 'review' as const, assigneeId: 'x' },
    { id: '4', status: 'todo' as const, assigneeId: null },
    { id: '5', status: 'done' as const, assigneeId: 'x' },
    { id: '6', status: 'doing' as const, assigneeId: null, isPractice: true },
  ]
  assert.deepEqual(orphanTasksOnStart(cards, staff), ['1', '3'])
})
