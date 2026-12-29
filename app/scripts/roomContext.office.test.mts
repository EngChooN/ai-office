// 새 대화 인수인계의 '대표가 최근에 한 말' — 실제 Office·저장소로 확인한다 (엔진만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

import { DatabaseSync } from 'node:sqlite'
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'room-ctx-'))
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
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
  init() {
    this.sdk({ type: 'system', subtype: 'init', session_id: `s-${Math.random()}`, terminal_slash_commands: [] })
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

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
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


type Worker = { isRunning: boolean; contextTokens: number | null; staff: { sessionId: string | null } }
const priv = () => office as unknown as { manager: { workers: Map<string, Worker> }; patch(id: string, p: Record<string, unknown>): void; releaseWaiting(id: string): boolean }
/** 턴을 끝내고, 다음 지시에서 새 대화로 넘어갈 만큼 대화가 길어진 상태로 만든다 */
const makeLong = (id: string) => {
  const w = priv().manager.workers.get(id)!
  w.isRunning = false
  w.contextTokens = 10_000_000
  w.staff.sessionId = 'old-session'
  priv().patch(id, { status: 'idle' })
}
const hire = () => {
  const s = office.hire({ name: '가', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
/** 인수인계의 '대표가 최근에 한 말' 줄 */
const recentLines = (sent: string) => sent.slice(sent.indexOf(t('staff.rotate.owner')), sent.indexOf(t('staff.rotate.now'))).split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2))

test('인수인계: 멘션을 붙여 보낸 이번 말은 최근 말에 없고 앞선 말 3개는 그대로다 (대기 모드·바로 보내기·모드 없음)', async () => {
  for (const mode of ['wait', 'now', undefined] as const) {
    const a = hire()
    for (const text of ['@가 첫째', '@가 둘째', '@가 셋째']) {
      office.sendChat(text, [], undefined, 'wait')
      await settle()
      priv().manager.workers.get(a)!.isRunning = false
      priv().patch(a, { status: 'idle' })
    }
    makeLong(a)
    office.sendChat('@가 저거 왜 그래', [], undefined, mode)
    await settle()
    assert.deepEqual(recentLines(runtimes.get(a)!.sent.at(-1)!), ['@가 첫째', '@가 둘째', '@가 셋째'], String(mode))
    office.fire(a)
    db.closeDb()
    db.openDb()
  }
})

test('인수인계: 뒤에 대기 중인 말은 최근 말에 섞이지 않는다', async () => {
  const a = hire()
  office.sendChat('@가 앞선 말', [], undefined, 'wait')
  await settle()
  priv().patch(a, { status: 'working' })
  office.sendChat('@가 먼저 대기', [], undefined, 'wait')
  office.sendChat('@가 뒤에 대기', [], undefined, 'wait')
  await settle()
  makeLong(a)
  priv().releaseWaiting(a)
  await settle()
  const sent = runtimes.get(a)!.sent.at(-1)!
  assert.ok(sent.includes('먼저 대기'))
  assert.deepEqual(recentLines(sent), ['@가 앞선 말'])
})
