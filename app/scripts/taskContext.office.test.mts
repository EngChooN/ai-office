// 업무 대화방에서 한 말에는 그 업무방의 앞 글이 붙는다 — 실제 Office·저장소로 확인한다 (엔진만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'task-ctx-'))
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
const { t } = await import('../src/shared/i18n/index.ts')
const { bubbleTextOf } = await import('../src/shared/replyQuote.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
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
  override async interrupt() {}
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
let lastRuntime: FakeClaude | null = null
const effectAsks: Promise<unknown>[] = []
const effectAsk = () => {
  const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
  effectAsks.push(p)
  return p
}

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
})
const settle = async () => {
  await new Promise((r) => setTimeout(r, 80))
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
afterEach(async () => {
  office.stop()
  await Promise.allSettled(effectAsks.splice(0))
  await settle()
})

const hire = (name: string) => {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  const runtime = () => lastRuntime!
  return { id: s.id, sent: () => runtime().sent.at(-1)! }
}
type Priv = { postChat(from: string, text: string, a?: unknown, r?: unknown, room?: string, isReport?: boolean, meta?: Record<string, unknown>): { id: number }; patch(id: string, p: Record<string, unknown>): void }
const priv = () => office as unknown as Priv
const post = (from: string, text: string, meta: Record<string, unknown> = {}) => priv().postChat(from, text, undefined, undefined, undefined, false, meta)
const addTask = (assigneeId: string, title: string) => office.createTask({ title, detail: '', teamId: null, assigneeId, start: false }).id
const ask = async (taskId: string, text: string, replyToId?: number) => {
  office.sendChat(text, [], undefined, 'wait', replyToId, undefined, { kind: 'task', taskId, inThread: true })
  await settle()
}

test('업무 대화방의 "요점"에는 그 업무의 제목·보고가 가고, 다른 업무 글과 최근 글은 가지 않는다', async () => {
  const a = hire('가')
  const mine = addTask(a.id, '화면 안내 쓰기')
  const other = addTask(a.id, '기록 파일 보기')
  // 받는 직원 자신의 '업무 대화방에만' 보고 — 방의 앞 글 규칙으로는 빠지던 글
  post(a.id, '화면 안내 단락을 추가했습니다.\n\n목록과 쓰기 화면을 적었습니다.', { taskId: mine, threadOnly: true })
  post(a.id, 'history.txt의 마지막 줄은 4입니다.', { taskId: other })
  await ask(mine, '그래서 요점이 뭐야?')

  const sent = a.sent()
  assert.ok(sent.includes(t('staff.msg.taskContext', { title: '화면 안내 쓰기' })), sent)
  assert.ok(sent.includes('화면 안내 단락을 추가했습니다.\n목록과 쓰기 화면을 적었습니다.'), sent)
  assert.ok(!sent.includes('history.txt') && !sent.includes(t('staff.msg.roomContext.plain')), sent)
  assert.ok(!bubbleTextOf(sent).includes('업무방의 앞 글'), bubbleTextOf(sent))
})

test('업무 대화방에서 특정 글에 답장하면 인용이 가리키는 글이고, 다른 보고 본문은 덧붙이지 않는다', async () => {
  const a = hire('가')
  const mine = addTask(a.id, '화면 안내 쓰기')
  const old = post(a.id, '첫 보고입니다.', { taskId: mine, threadOnly: true })
  post(a.id, '둘째 보고입니다.', { taskId: mine, threadOnly: true })
  await ask(mine, '이건 무슨 말이야?', old.id)

  const sent = a.sent()
  assert.ok(sent.includes('첫 보고입니다.') && !sent.includes('둘째 보고입니다.'), sent)
  assert.ok(sent.includes(t('staff.msg.taskContext', { title: '화면 안내 쓰기' })), sent)
})
