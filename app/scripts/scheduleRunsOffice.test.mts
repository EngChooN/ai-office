// 예약 업무 실행 기록을 실제 Office로 확인 — 시작·끝(보고 말풍선)·오류·멈추기·직원 없음·한도 보류·놓침·앱 꺼짐, 데모데이 미리보기·기록 있는 날
// roomRouting.test.mts와 같은 방식 (엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Schedule } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'schedule-runs-'))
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
const { InvalidArgsError } = await import('../src/shared/errors.ts')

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
const effectAsks: Promise<unknown>[] = []
const effectAsk = () => {
  const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
  effectAsks.push(p)
  return p
}
const makeOffice = () => new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = makeOffice()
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
  await Promise.allSettled(effectAsks.splice(0))
  await settle()
})

function hire(name: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const schedule = (staffId: string, over: Partial<Schedule> = {}) => {
  const s = { id: `sc-${Math.random().toString(36).slice(2)}`, staffId, label: '아침 브리핑', time: '09:00', weekdays: [0, 1, 2, 3, 4, 5, 6], instruction: '오늘 할 일 정리', enabled: true, ...over }
  office.saveSchedule(s)
  return s.id
}
const lastRun = (id: string) => office.snapshot().schedules.find((s) => s.id === id)?.lastRun

test('지금 실행: 실행 중 → 끝나면 끝남 + 보고 말풍선·방, 기록 조회는 최근 것부터', async () => {
  const a = hire('김예약')
  const id = schedule(a)
  office.runScheduleNow(id)
  const live = lastRun(id)
  assert.equal(live?.result, 'running')
  assert.equal(live?.trigger, 'manual')
  assert.equal(live?.endedAt, null)
  rt(a).init()
  rt(a).result('브리핑 끝')
  await settle()
  const done = lastRun(id)!
  assert.equal(done.result, 'done')
  assert.ok(done.endedAt)
  const report = db.recentChat(50).find((m) => m.id === done.reportChatId)
  assert.equal(report?.text, '브리핑 끝')
  assert.equal(done.room, report?.room ?? '')
  assert.deepEqual(office.scheduleRuns(id).map((r) => r.id), [done.id])
  assert.equal(office.snapshot().schedules.find((s) => s.id === id)?.lastRunDate !== null, true)
})

test('오류로 끝나면 실패(원인 글), 멈추기는 멈춤, 없는 기록 멈추기는 400', async () => {
  const a = hire('김예약')
  const id = schedule(a)
  office.runScheduleNow(id)
  rt(a).init()
  rt(a).sdk({ type: 'result', subtype: 'error_max_turns', is_error: true, result: '실행 횟수 초과', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  await settle()
  assert.equal(lastRun(id)?.result, 'failed')
  assert.equal(lastRun(id)?.reason, 'error')
  assert.ok(lastRun(id)?.detail)

  office.runScheduleNow(id)
  const runId = lastRun(id)!.id
  assert.equal(lastRun(id)?.result, 'running')
  office.stopScheduleRun(runId)
  await settle()
  assert.equal(lastRun(id)?.result, 'stopped')
  assert.equal(lastRun(id)?.reason, 'user_stop')
  office.stopScheduleRun(runId) // 이미 끝난 기록은 그대로
  assert.equal(office.scheduleRuns(id).length, 2)
  assert.throws(() => office.stopScheduleRun('nope'), InvalidArgsError)
})

test('맡은 직원이 없으면 조용히 넘기지 않고 실패(no_staff)로 남긴다', () => {
  const id = schedule('ghost')
  office.runScheduleNow(id)
  assert.equal(lastRun(id)?.result, 'failed')
  assert.equal(lastRun(id)?.reason, 'no_staff')
})

test('일정을 지우면 기록도 지운다', () => {
  const id = schedule('ghost')
  office.runScheduleNow(id)
  office.deleteSchedule(id)
  assert.deepEqual(office.scheduleRuns(id), [])
})

test('앱을 다시 켜면: 실행 중이던 기록은 멈춤(앱 꺼짐), 꺼져 있던 날의 차례는 놓침 — 몰아서 돌리지 않는다', async () => {
  const a = hire('김예약')
  const id = schedule(a, { time: '00:00' })
  office.runScheduleNow(id)
  const runId = lastRun(id)!.id
  office.stop()
  // 사흘 전에 마지막으로 살아 있었던 것으로
  db.scheduleRuns().saveAliveAt(Date.now() - 3 * 24 * 60 * 60 * 1000 - 60_000)
  office = makeOffice()
  office.start()
  const runs = office.scheduleRuns(id, 30)
  assert.equal(runs.find((r) => r.id === runId)?.result, 'stopped')
  assert.equal(runs.find((r) => r.id === runId)?.reason, 'app_quit')
  const missed = runs.filter((r) => r.result === 'missed')
  assert.ok(missed.length >= 2 && missed.length <= 3, String(missed.length))
  assert.ok(missed.every((r) => r.reason === 'missed' && r.startedAt < new Date().setHours(0, 0, 0, 0)))
  assert.equal(runs.filter((r) => r.result === 'running').length, 0, '놓친 차례를 바로 돌리지 않는다')
})

test('한도 보류면 건너뜀(held) 한 번만, 풀려 돌면 그 기록이 실행으로 바뀐다', async () => {
  const a = hire('김예약')
  const id = schedule(a, { time: '00:00' })
  const o = office as unknown as { holdJob: (j: unknown) => boolean; runDueSchedules: () => void; releasePlanHold: () => void }
  const orig = o.holdJob.bind(office)
  let isHeld = true
  o.holdJob = (j) => (isHeld ? true : orig(j))
  o.runDueSchedules()
  o.runDueSchedules()
  const held = office.scheduleRuns(id)
  assert.equal(held.length, 1)
  assert.deepEqual([held[0].result, held[0].reason], ['skipped', 'held'])
  isHeld = false
  o.runDueSchedules()
  const runs = office.scheduleRuns(id)
  assert.equal(runs.length, 1)
  assert.equal(runs[0].id, held[0].id)
  assert.equal(runs[0].result, 'running')
})

test('데모데이 미리보기: 결과물이 없으면 empty, 시작하지 않는다', () => {
  const p = office.demoDayPreview()
  assert.equal(p.state, 'empty')
  assert.equal(p.entryCount, 0)
  assert.equal(office.snapshot().meetings.filter((m) => m.kind === 'demo').length, 0)
})

test('기록 있는 날: 오늘 기록이 있으면 내일에서 앞으로 찾으면 오늘, 앞날엔 없음', async () => {
  const a = hire('김예약')
  office.instruct(a, '아무 일')
  const today0 = new Date().setHours(0, 0, 0, 0)
  const tomorrow = today0 + 36 * 60 * 60 * 1000
  assert.equal(office.nearestRecordDay(tomorrow, 'before'), today0)
  assert.equal(office.nearestRecordDay(today0 - 1, 'after'), today0)
  assert.equal(office.nearestRecordDay(today0, 'after'), null)
  assert.throws(() => office.nearestRecordDay(Number.NaN), InvalidArgsError)
})
