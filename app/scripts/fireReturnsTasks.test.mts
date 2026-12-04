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
