// GPT 직원의 예고 줄(commentary): 대표의 말에 답만 하면 올리지 않고, 일을 시작하면 착수 보고로 남기는지
// backgroundWaiting.test.mts와 같은 방식: 실제 Office·HiredStaffManager·ClaudeRuntime.translate를 그대로 타고 엔진 프로세스만 가짜로 바꾼다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-staff-preamble-'))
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
  sent: string[] = []
  interrupts = 0
  private open = false
  override get isOpen() {
    return this.open
  }
  tool: ((name: string, input: unknown) => unknown) | null = null
  override start(o: Parameters<ClaudeRuntime['start']>[0]) {
    this.open = true
    this.tool = (name, input) => o.onToolUse(name, input, false, 'c1')
  }
  /** Codex 글 이벤트 — 도구를 부르기 전 말이면 phase 'commentary' */
  say(text: string, phase?: 'commentary') {
    ;(this as unknown as { onEvent(e: unknown): void }).onEvent({ type: 'text', text, ...(phase ? { phase } : {}) })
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
  result(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
  }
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

const PRE = '단추 색에 대한 질문으로 분류하고, 추천드리겠습니다.'

/** 직원에게 말을 걸고(또는 업무를 맡기고) 예고 줄을 낸다. 올라간 답 글 목록을 돌려준다 */
async function begin(how: 'talk' | 'task') {
  const id = hire('GPT 직원')
  await settle()
  const replies: string[] = []
  office.on('log', (e: { type: string; text: string }) => e.type === 'reply' && replies.push(e.text))
  if (how === 'talk') office.instructFromPanel(id, '단추 색은 뭐가 좋아?')
  else office.instruct(id, '단추 색을 바꿔 주세요', { kind: 'task', taskId: 't1' })
  rt(id).init()
  rt(id).say(PRE, 'commentary')
  return { id, replies }
}

test('답만 하고 끝나면 예고 줄은 올리지 않는다', async () => {
  const { id, replies } = await begin('talk')
  rt(id).tool!('Bash', { command: 'cat README.md' })
  rt(id).say('파란색을 추천합니다.')
  rt(id).result('파란색을 추천합니다.')
  await settle()
  assert.deepEqual(replies, ['파란색을 추천합니다.'])
})

test('파일을 고치기 시작하면 예고 줄을 착수 보고로 먼저 올린다', async () => {
  const { id, replies } = await begin('talk')
  assert.deepEqual(replies, [])
  rt(id).tool!('Edit', { file_path: path.join(root, 'a.txt') })
  assert.deepEqual(replies, [PRE])
})

test('답 없이 예고만 하고 끝나면 빈 화면이 되지 않게 올린다', async () => {
  const { id, replies } = await begin('talk')
  rt(id).result('')
  await settle()
  assert.deepEqual(replies, [PRE])
})

test('업무 카드로 맡긴 일의 첫 말은 붙잡지 않는다', async () => {
  const { replies } = await begin('task')
  assert.deepEqual(replies, [PRE])
})

test('긴 진행 글이 오면 붙잡은 줄을 앞에 올리고, 일을 시작한 뒤 진행 글은 붙잡지 않는다', async () => {
  const { id, replies } = await begin('talk')
  rt(id).say('첫 줄\n둘째 줄', 'commentary')
  assert.deepEqual(replies, [PRE, '첫 줄\n둘째 줄'])
  rt(id).say('고쳤고 확인 중입니다', 'commentary')
  assert.equal(replies.at(-1), '고쳤고 확인 중입니다')
})

test('중단한 턴의 예고는 다음 지시로 넘어가지 않는다', async () => {
  const { id, replies } = await begin('talk')
  rt(id).result('')
  await settle()
  replies.length = 0
  office.instructFromPanel(id, '하나 더 물을게')
  rt(id).say(PRE, 'commentary')
  office.interrupt(id)
  rt(id).interrupted()
  await settle()
  office.instructFromPanel(id, '파일을 고쳐 줘')
  rt(id).tool!('Edit', { file_path: path.join(root, 'a.txt') })
  assert.deepEqual(replies, [])
})
