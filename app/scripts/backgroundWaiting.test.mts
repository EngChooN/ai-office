// 턴은 끝났지만 세션에 백그라운드 작업이 남은 직원: 상태는 idle 그대로, 화면만 '일하는 중'(backgroundWaiting)으로 보이는지
// stopRunningTask.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'background-waiting-'))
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
const { isAwaitingTeam, isAwaitingBackground } = await import('../src/shared/delegation.ts')
const { t } = await import('../src/shared/i18n/index.ts')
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
  sent: string[] = []
  interrupts = 0
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1]) {
    super.send(text, attachments)
    this.sent.push(text)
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
    this.sdk({ type: 'system', subtype: 'init', session_id: 'sess-bg', terminal_slash_commands: [] })
  }
  /** SDK background_tasks_changed — 목록을 통째로 보낸다 (ambient는 활동이 아니라 빠진다) */
  background(descriptions: string[], ambient: string[] = []) {
    const tasks = [
      ...descriptions.map((description, i) => ({ task_id: `bg-${i}`, task_type: 'local_bash', description })),
      ...ambient.map((description, i) => ({ task_id: `amb-${i}`, task_type: 'monitor', description, ambient: true })),
    ]
    this.sdk({ type: 'system', subtype: 'background_tasks_changed', tasks, uuid: 'u', session_id: 'sess-bg' })
  }
  result(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
  failed(text: string) {
    this.sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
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
const waitText = (n: number) => t('staff.backgroundWaiting', { n })

/** 화면상 기다리는 중이 아님 (backgroundWaiting 0) */
function assertNotWaiting(id: string, msg: string) {
  const s = staff(id)
  assert.equal(s.backgroundWaiting ?? 0, 0, `${msg}: backgroundWaiting`)
  assert.equal(isAwaitingBackground(s), false, `${msg}: isAwaitingBackground`)
  assert.equal(isAwaitingTeam(s), false, `${msg}: isAwaitingTeam`)
}

/** 직원에게 지시 → 턴 도중 백그라운드 작업 2개 → 성공 결과. 손은 비었지만 작업 2개를 기다린다 */
async function finishWithBackground() {
  const id = hire('배경 직원')
  await settle()
  office.instructFromPanel(id, '빌드 돌려 두고 정리해 주세요')
  rt(id).init()
  assert.equal(staff(id).status, 'working')
  rt(id).background(['npm run build', '도우미: 문서 조사'], ['파일 감시'])
  await settle()
  assertNotWaiting(id, '일하는 중에는 기다림 숫자를 걸지 않는다')
  await finishTurn(id, '빌드는 백그라운드로 돌려 두었습니다')
  return id
}

/**
 * 턴을 성공으로 끝낸다. 백그라운드 작업이 남으면 office가 한 번 자동 점검 지시(staff.msg.backgroundNudge)를 다시 보낸다 (checkStall·shouldNudgeBackground) —
 * 그 점검 턴도 끝나야 손이 비고 기다림이 보인다
 */
async function finishTurn(id: string, text: string) {
  const before = rt(id).sent.length
  rt(id).result(text)
  await settle()
  const nudge = rt(id).sent.slice(before).find((x) => x.startsWith('[자동 점검]'))
  assert.ok(nudge, '남은 작업이 있으면 자동 점검을 한 번 보낸다')
  assert.equal(staff(id).status, 'working', '자동 점검 턴은 일하는 중')
  assertNotWaiting(id, '자동 점검 턴 동안')
  rt(id).result('기다렸다가 마무리하겠습니다')
  await settle()
  assert.equal(rt(id).sent.filter((x) => x.startsWith('[자동 점검]')).length, rt(id).sent.slice(0, before).filter((x) => x.startsWith('[자동 점검]')).length + 1, '점검 턴 뒤에는 또 점검하지 않는다')
}

test('1) 정상 종료 뒤 백그라운드 2개: status idle, backgroundWaiting 2, 기다림 문구, 화면상 일하는 중', async () => {
  const id = await finishWithBackground()
  const s = staff(id)
  assert.equal(s.status, 'idle', '실제 상태는 idle 그대로')
  assert.equal(s.backgroundWaiting, 2, 'ambient 작업은 세지 않는다')
  assert.equal(s.activity, waitText(2))
  assert.match(s.activity, /기다리는 중 \(2개\)/)
  assert.equal(isAwaitingBackground(s), true)
  assert.equal(isAwaitingTeam(s), true, '화면은 일하는 중으로 그린다')
})

test('2) 이어서 백그라운드 목록이 비면 backgroundWaiting 0, activity 비움, 화면상 쉬는 중', async () => {
  const id = await finishWithBackground()
  rt(id).background(['npm run build'])
  await settle()
  assert.equal(staff(id).backgroundWaiting, 1, '목록이 줄면 숫자도 준다')
  assert.equal(staff(id).activity, waitText(1))
  rt(id).background([])
  await settle()
  assertNotWaiting(id, '목록이 비면')
  assert.equal(staff(id).activity, '')
  assert.equal(staff(id).status, 'idle')
})

test('3) 백그라운드가 남은 채 일하는 중 멈추기 → 끊긴 결과 뒤 0, 이후 목록 변경이 와도 0', async () => {
  // 먼저 정상 턴으로 기다림이 보이는 상태(2개)에서 업무 카드를 받아 다시 일하는 중이 된다 — 그 뒤 멈춤이 기다림을 다시 켜지 않아야 한다
  const id = await finishWithBackground()
  assert.equal(staff(id).backgroundWaiting, 2)
  const card = office.createTask({ title: '빌드 확인', detail: '', teamId: null })
  office.assignTask(card.id, id)
  await flush()
  assert.equal(staff(id).status, 'working')
  assertNotWaiting(id, '카드를 받아 일하는 중')
  office.stopTask(card.id)
  await flush()
  assert.equal(rt(id).interrupts, 1, '실행 중인 턴을 끊는다')
  rt(id).interrupted()
  await settle()
  assert.equal(staff(id).status, 'idle')
  assertNotWaiting(id, '멈춘 뒤')
  assert.equal(staff(id).activity, '')
  rt(id).background(['npm run build'])
  await settle()
  assertNotWaiting(id, '멈춘 뒤 목록 변경')
  assert.notEqual(staff(id).activity, waitText(1))
})

test('4) 백그라운드 기다리는 중(idle) 앱 대화방 wait 지시는 대기로 붙잡히지 않고 바로 전달된다', async () => {
  const id = await finishWithBackground()
  assert.equal(staff(id).backgroundWaiting, 2)
  const before = rt(id).sent.length
  office.sendChat('@배경 직원 빌드 결과도 정리해 주세요', [], undefined, 'wait')
  await settle()
  assert.equal(rt(id).sent.length, before + 1, '엔진에 바로 보낸다')
  assert.match(rt(id).sent.at(-1)!, /빌드 결과도 정리해 주세요/)
  assert.deepEqual(staff(id).waiting ?? [], [], '대기 메시지로 들고 있지 않다')
  assert.equal(staff(id).status, 'working')
  assertNotWaiting(id, '새 지시를 받으면')
  // 패널 지시도 같다
  await finishTurn(id, '정리했습니다')
  assert.equal(staff(id).status, 'idle')
  assert.equal(staff(id).backgroundWaiting, 2, '다시 손이 비면 남은 작업을 기다린다')
  const held = office.instructFromPanel(id, '하나 더 해 주세요')
  assert.equal(held, false, '패널 지시도 붙잡히지 않는다')
  await settle()
  assert.equal(staff(id).status, 'working')
  assertNotWaiting(id, '패널 지시 뒤')
})

test('5) 오류 결과 뒤에는 남은 백그라운드가 있어도 0', async () => {
  // 정상 턴으로 기다림(2개)이 보인 뒤 새 지시가 오류로 끝난다
  const id = await finishWithBackground()
  assert.equal(staff(id).backgroundWaiting, 2)
  office.instructFromPanel(id, '빌드 다시 돌려 주세요')
  await flush()
  assert.equal(staff(id).status, 'working')
  rt(id).failed('도구 실행 실패')
  await settle()
  assert.equal(staff(id).status, 'error')
  assertNotWaiting(id, '오류 뒤')
  rt(id).background(['npm run build', 'tail -f log'])
  await settle()
  assertNotWaiting(id, '오류 뒤 목록 변경')
})
