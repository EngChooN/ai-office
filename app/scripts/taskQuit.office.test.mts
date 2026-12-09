// 일반 업무 [그만두기]·되돌리기 (quitTask·quitTasks·reopenQuitTasks) — 실제 Office로 (quitPlan.test.mts와 같은 방식, 엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'
import { isQuitTask } from '../src/shared/taskQuit.ts'
import officeMsg from '../src/shared/i18n/dict/officeMsg.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'task-quit-'))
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
const save = (t: Task) => (office as unknown as { saveTask(t: Task): void }).saveTask(t)
const chatTexts = () => office.chatHistory().map((m) => m.text)
const firstLine = (s: string) => s.split('\n')[0]
const QUIT_LINE = officeMsg['officeMsg.taskQuitResult'].ko
const PLAN_QUIT_LINE = officeMsg['officeMsg.planQuitResult'].ko
const done = (result: string) => ({ type: 'result', subtype: 'success', is_error: false, result, num_turns: 1, total_cost_usd: 0, modelUsage: {} })

async function readyStaff(name: string) {
  const id = hire(name)
  await settle()
  rt(id).sdk({ type: 'system', subtype: 'init', session_id: `sess-${id}`, terminal_slash_commands: [] })
  return id
}

/** 승인된 기획(하위 2개)을 만들어 첫 하위 업무가 진행 중인 상태로 */
async function runningPlan() {
  const lead = await readyStaff('리더')
  const a = await readyStaff('팀원가')
  const b = await readyStaff('팀원나')
  const parent = office.createTask({ title: '애니메이션 4종', detail: '', teamId: null, assigneeId: lead })
  const subtasks = [
    { title: '서류 전달', detail: '', assigneeId: a, assigneeName: '팀원가' },
    { title: '결재 대기 줄', detail: '', assigneeId: b, assigneeName: '팀원나' },
  ]
  save({ ...task(parent.id), status: 'doing', plan: { spec: '설계', subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.reviewPlan(parent.id, true, ''), true)
  await settle()
  const [c1, c2] = task(parent.id).plan!.childIds!
  assert.equal(task(c1).status, 'doing')
  return { lead, a, b, parentId: parent.id, c1, c2 }
}

test('할 일 카드 [그만두기]: 완료(그만둠)로 닫히고 결과 첫 줄에 그만둠 표시, 방 대화에 안내 한 줄', async () => {
  const card = office.createTask({ title: '로고 시안', detail: '', teamId: null })
  save({ ...task(card.id), result: '지난 메모' })
  const before = chatTexts().length
  assert.equal(office.quitTask(card.id), true)
  const t = task(card.id)
  assert.equal(t.status, 'done')
  assert.equal(isQuitTask(t), true)
  assert.equal(firstLine(t.result), QUIT_LINE)
  assert.match(t.result, /지난 메모/, '지난 결과는 아래에 남는다')
  const added = chatTexts().slice(before)
  assert.deepEqual(added, ['⏹ "로고 시안" 업무를 그만뒀어요. 대화 기록·결과물은 그대로 남아요.'])
})

test('진행 중 카드 [그만두기]: 직원을 멈추고 완료(그만둠), 실패 표시 없음 — 멈춘 직원의 턴이 늦게 끝나도 그대로', async () => {
  const a = await readyStaff('팀원가')
  const card = office.createTask({ title: '버튼 고치기', detail: '', teamId: null })
  office.assignTask(card.id, a)
  await settle()
  assert.equal(task(card.id).status, 'doing')
  assert.equal(office.quitTask(card.id), true)
  assert.equal(task(card.id).status, 'done')
  assert.equal(task(card.id).failure, undefined)
  assert.equal(isQuitTask(task(card.id)), true)
  // 가짜 엔진은 중단 신호에 반응하지 않는다 — 늦게 온 보고·멈춘 뒤 정리(onStopped)가 와도 닫힌 카드는 그대로
  rt(a).sdk(done('늦은 결과'))
  await settle()
  ;(office as unknown as { onStopped(id: string): void }).onStopped(a)
  await settle()
  assert.equal(task(card.id).status, 'done')
  assert.doesNotMatch(task(card.id).result, /늦은 결과/)
  assert.equal(isQuitTask(task(card.id)), true)
})

test('승인된 기획 [그만두기]: quitPlan과 같은 길 (기획 quitAt, 남은 하위 그만둠), 안내는 기획 그만둠 한 줄', async () => {
  const { parentId, c1, c2 } = await runningPlan()
  const before = chatTexts().length
  assert.equal(office.quitTask(parentId), true)
  await settle()
  const p = task(parentId)
  assert.equal(p.status, 'done')
  assert.ok(p.plan?.quitAt)
  assert.equal(firstLine(p.result), PLAN_QUIT_LINE)
  for (const c of [c1, c2]) assert.deepEqual([task(c).status, isQuitTask(task(c))], ['done', true], c)
  const added = chatTexts().slice(before)
  assert.equal(added.filter((x) => x.includes('"애니메이션 4종" 기획을 그만뒀어요')).length, 1)
  assert.ok(!added.some((x) => x.includes('기획을 멈췄어요')), '멈춤 안내는 없다')
})

test('승인 전 기획안(확인 대기) [그만두기]: 완료 + plan.quitAt, 더는 승인할 수 없다', async () => {
  const lead = await readyStaff('리더')
  const card = office.createTask({ title: '승인 전 기획', detail: '', teamId: null, assigneeId: lead })
  save({ ...task(card.id), status: 'doing', plan: { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: lead, assigneeName: '리더' }], status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.quitTask(card.id), true)
  const t = task(card.id)
  assert.equal(t.status, 'done')
  assert.ok(t.plan?.quitAt)
  assert.equal(t.plan?.status, 'waiting', '기획안 상태는 그대로 (지시서 판단) — 완료 카드라 결재에서 막는다')
  assert.equal(firstLine(t.result), PLAN_QUIT_LINE)
  assert.equal(isQuitTask(t), true)
  assert.equal(office.reviewPlan(card.id, true, ''), false, '그만둔 기획안은 승인되지 않는다')
  assert.equal(task(card.id).status, 'done')
  assert.equal(task(card.id).plan?.childIds, undefined, '하위 업무가 생기지 않았다')
})

test('거부: 하위 카드·이미 완료·없는 카드는 false (예외 없이)', async () => {
  const { c1 } = await runningPlan()
  assert.equal(office.quitTask(c1), false)
  assert.equal(task(c1).status, 'doing')
  const finished = office.createTask({ title: '끝난 일', detail: '', teamId: null })
  office.updateTask(finished.id, { status: 'done' })
  assert.equal(office.quitTask(finished.id), false)
  assert.equal(isQuitTask(task(finished.id)), false)
  assert.equal(office.quitTask('nope'), false)
  assert.equal(office.reopenQuitTasks([finished.id, 'nope']), 0)
})

test('quitTasks: 셋 중 완료 하나 빼고 2개 닫고, 같은 방엔 안내 한 줄만 ("업무 2개를")', async () => {
  const ids = ['가', '나', '다'].map((x) => office.createTask({ title: `일 ${x}`, detail: '', teamId: null }).id)
  office.updateTask(ids[2], { status: 'done' })
  const before = chatTexts().length
  assert.equal(office.quitTasks([...ids, ids[0]]), 2)
  assert.deepEqual(ids.map((id) => isQuitTask(task(id))), [true, true, false])
  const added = chatTexts().slice(before)
  assert.deepEqual(added, ['⏹ 업무 2개를 그만뒀어요. 대화 기록·결과물은 그대로 남아요.'])
  assert.throws(() => office.quitTasks('x' as never), /taskIds/)
  assert.equal(office.quitTasks([]), 0)
  assert.equal(chatTexts().length, before + 1, '닫은 게 없으면 안내도 없다')
})

test('reopenQuitTasks: 할 일 카드는 원래 모습으로, 진행 중이던 카드는 할 일로 — 두 번째는 0', async () => {
  const a = await readyStaff('팀원가')
  const plain = office.createTask({ title: '할 일', detail: '', teamId: null })
  save({ ...task(plain.id), result: '메모' })
  const orig = task(plain.id)
  const busy = office.createTask({ title: '하던 일', detail: '', teamId: null })
  office.assignTask(busy.id, a)
  await settle()
  assert.equal(office.quitTasks([plain.id, busy.id]), 2)
  assert.equal(office.reopenQuitTasks([plain.id, busy.id]), 2)
  const p = task(plain.id)
  assert.deepEqual([p.status, p.result, p.updatedAt], ['todo', '메모', orig.updatedAt], '상태·결과·마지막 바뀐 시각까지 그대로')
  assert.equal(isQuitTask(p), false)
  const b = task(busy.id)
  assert.equal(b.status, 'todo', '직원을 다시 시작시키지 않는다')
  assert.equal(isQuitTask(b), false)
  assert.equal(b.assigneeId, a)
  assert.equal(office.reopenQuitTasks([plain.id, busy.id]), 0)
})

test('reopenQuitTasks: 승인된 기획 — 하위 상태가 돌아오고 기획은 멈춘 채 진행 중, [이어서 진행]으로 재개', async () => {
  const { lead, a, b, parentId, c1, c2 } = await runningPlan()
  rt(a).sdk(done('서류 전달 결과'))
  await settle()
  assert.equal(task(c1).status, 'review')
  // 리더가 검토하고 넘긴다 (76절)
  rt(lead).sdk(done('검토했어요'))
  await settle()
  assert.equal(task(c2).status, 'doing')
  const absorbed = office.createTask({ title: '회의 할 일', detail: '', teamId: null })
  save({ ...task(absorbed.id), parentId })
  assert.equal(office.quitTask(parentId), true)
  await settle()
  assert.equal(task(absorbed.id).parentId ?? null, null, '묶은 카드는 그만둘 때 떨어진다')
  assert.equal(office.reopenQuitTasks([parentId]), 1)
  const p = task(parentId)
  assert.equal(p.status, 'doing')
  assert.equal(p.plan?.isPaused, true)
  assert.equal(p.plan?.quitAt, undefined)
  assert.equal(isQuitTask(p), false)
  assert.deepEqual([task(c1).status, task(c1).result], ['review', '서류 전달 결과'])
  assert.equal(task(c2).status, 'todo', '하던 하위 업무는 할 일로')
  assert.equal(isQuitTask(task(c2)), false)
  assert.equal(task(absorbed.id).parentId, parentId, '묶은 카드도 다시 붙는다')
  // 그만둘 때 멈춘 팀원의 턴을 끝내 두고 이어서 진행
  ;(office as unknown as { onStopped(id: string): void }).onStopped(b)
  await settle()
  office.resumePlan(parentId)
  await settle()
  assert.equal(task(c2).status, 'doing', '멈춘 차례부터 다시')
  assert.equal(office.reopenQuitTasks([parentId]), 0)
})

test('reopenQuitTasks: 리더 턴이 끝나기 전 그만둔 확인 대기 기획안 — 되돌린 뒤 멈춤이 끝나도 기획안은 확인 대기·진행 중 그대로', async () => {
  const lead = await readyStaff('리더')
  const card = office.createTask({ title: '늦게 멈춘 기획', detail: '', teamId: null })
  office.assignTask(card.id, lead)
  await settle()
  assert.equal(task(card.id).status, 'doing')
  // 리더가 기획안을 올려 확인 대기가 되었지만 그 턴은 아직 안 끝남
  save({ ...task(card.id), plan: { spec: '설계', subtasks: [{ title: '하위', detail: '', assigneeId: lead, assigneeName: '리더' }], status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now() } })
  assert.equal(office.quitTask(card.id), true)
  assert.equal(task(card.id).status, 'done')
  assert.equal(office.reopenQuitTasks([card.id]), 1)
  assert.deepEqual([task(card.id).status, task(card.id).plan?.status], ['doing', 'waiting'])
  // 이제야 리더 턴이 끝난다 — 중단 중이라 결과는 보고가 아니라 멈춤(onStopped → returnToTodo)으로 처리된다
  const before = chatTexts().length
  rt(lead).sdk(done('기획안 올렸어요'))
  await settle()
  assert.ok(chatTexts().slice(before).includes(officeMsg['officeMsg.stopped'].ko), '결과가 멈춤 길(onStopped)로 처리됐다')
  assert.equal((office as unknown as { reopenedWhileStopping: Set<string> }).reopenedWhileStopping.size, 0, '건너뛰기 표시는 한 번 쓰고 사라진다')
  const t = task(card.id)
  assert.equal(t.status, 'doing', '늦은 멈춤이 할 일로 접지 않는다')
  assert.equal(t.plan?.status, 'waiting', '기획안이 null로 접히지 않는다')
  assert.equal(isQuitTask(t), false)
  assert.equal(office.reviewPlan(card.id, true, ''), true, '되돌린 기획안은 승인할 수 있다')
})

test('deleteTask: 리더 퇴사로 할 일이 된 승인된 기획을 지우면 하던 하위 업무 직원도 멈춘다', async () => {
  const { lead, a, parentId, c1 } = await runningPlan()
  let interrupts = 0
  const ra = rt(a)
  const orig = ra.interrupt.bind(ra)
  ra.interrupt = async () => {
    interrupts++
    return orig()
  }
  office.fire(lead)
  await settle()
  assert.equal(task(parentId).status, 'todo', '퇴사로 기획은 담당 없는 할 일')
  assert.equal(task(c1).status, 'doing', '하위 업무는 아직 진행 중')
  office.deleteTask(parentId)
  await settle()
  assert.equal(interrupts, 1, '하위 담당 직원을 멈춘다')
  // 멈춤 중에 끝난 턴은 보고가 아니라 멈춤으로 — 하위 카드는 할 일로, 결과를 붙이지 않는다
  rt(a).sdk(done('계속 일한 결과'))
  await settle()
  assert.equal(task(parentId), undefined)
  assert.equal(task(c1).status, 'todo')
  assert.doesNotMatch(task(c1).result, /계속 일한 결과/)
})
