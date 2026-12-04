// 직원의 '일하는 곳'을 바꾼 직후 맡긴 일이 옛 폴더에서 돌던 문제 (오큐에이 QA)
// 폴더 변경은 화면 갱신(50ms 뒤)이나 손이 빈 뒤의 갱신 때에야 반영돼, 그 전에 시작한 일 — 바꾸자마자 맡긴 일,
// 하던 일이 끝나자마자 이어 받은 다음 업무 — 은 옛 폴더의 세션에서 돌았다.
// 바꾸는 순간(쉬는 중이면)과 지시를 넘기기 직전에 맞춘다. 하던 일은 옛 폴더에서 끝내고 다음 일부터 새 폴더.
// fireReturnsTasks.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Task } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'work-dir-change-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const oldDir = fs.mkdtempSync(path.join(root, 'old-'))
const newDir = fs.mkdtempSync(path.join(root, 'new-'))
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

/** Claude: 세션을 연 폴더만 적어 두는 가짜, SDK 메시지를 결과 이벤트로 바꾸는 translate는 실제 코드 */
class FakeClaude extends ClaudeRuntime {
  /** 세션을 열 때마다 그 폴더 */
  startedIn: string[] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(opts: { cwd: string }) {
    this.startedIn.push(opts.cwd)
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
let lastRuntime: FakeClaude | null = null

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({
    makeRuntime: (_provider, onEvent) => (lastRuntime = new FakeClaude(onEvent as never)),
    isNetBack: async () => true,
  })
  office.start()
})

const settle = async () => {
  await new Promise((r) => setTimeout(r, 80))
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}

afterEach(async () => {
  office.stop()
  await settle()
})

function hire() {
  const s = office.hire({ name: '폴더 바꿀 직원', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: oldDir, systemPrompt: '', approvalMode: 'default', teamId: null })
  return { id: s.id, rt: lastRuntime! }
}
const task = (id: string) => office.snapshot().tasks.find((x) => x.id === id) as Task
const done = (rt: FakeClaude, text: string) => rt.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })

test('쉬는 직원: 일하는 곳을 바꾸고 곧바로 맡긴 일부터 새 폴더에서 한다', async () => {
  const { id, rt } = hire()
  await settle()
  // 옛 폴더에서 한 번 일해 세션을 열어 둔다
  const first = office.createTask({ title: '옛 폴더 업무', detail: '', teamId: null })
  office.assignTask(first.id, id)
  rt.sdk({ type: 'system', subtype: 'init', session_id: 'sess-old', terminal_slash_commands: [] })
  done(rt, '끝')
  await settle()
  assert.deepEqual(rt.startedIn, [oldDir])

  // 바꾸자마자(화면 갱신을 기다리지 않고) 맡긴다
  office.updateStaff(id, { cwd: newDir })
  const next = office.createTask({ title: '새 폴더 업무', detail: '', teamId: null })
  office.assignTask(next.id, id)
  assert.equal(task(next.id).status, 'doing')
  assert.deepEqual(rt.startedIn, [oldDir, newDir], '새 폴더에서 새 세션으로 연다')
})

test('일하는 중에 바꾸면 하던 일은 옛 폴더에서 끝내고, 끝나자마자 이어 받은 다음 업무부터 새 폴더에서 한다', async () => {
  const { id, rt } = hire()
  await settle()
  const running = office.createTask({ title: '하던 업무', detail: '', teamId: null })
  office.assignTask(running.id, id)
  rt.sdk({ type: 'system', subtype: 'init', session_id: 'sess-old', terminal_slash_commands: [] })
  const queued = office.createTask({ title: '다음 업무', detail: '', teamId: null })
  office.assignTask(queued.id, id)

  office.updateStaff(id, { cwd: newDir })
  await settle()
  assert.deepEqual(rt.startedIn, [oldDir], '하던 세션은 그대로 (옛 폴더에서 마저 한다)')

  done(rt, '하던 업무 끝')
  assert.equal(task(queued.id).status, 'doing', '다음 업무를 바로 이어 받는다')
  assert.deepEqual(rt.startedIn, [oldDir, newDir], '다음 업무는 새 폴더의 새 세션에서')
})
