// 회의를 처음부터 끝까지 가짜 AI로 — 이야기가 정리되면 알아서 끝내고, 할 일이 있으면 결재함에 올린다 — pnpm test

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'meeting-auto-'))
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
const { ClaudeBackend, ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
type Meeting = import('../src/shared/types.ts').Meeting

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
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true })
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

const inner = () => office as unknown as { meetings: Meeting[]; officeMcp: Map<string, { config: { url: string; headers: Record<string, string> } }> }
const task = (id: string) => office.snapshot().tasks.find((x) => x.id === id)!
const meeting = (id: string) => inner().meetings.find((x) => x.id === id)!


type Ask = { system?: string; prompt: string }
async function hold(say: (o: Ask, n: number) => string, minutes: string) {
  let n = 0
  const asked: Ask[] = []
  ;(ClaudeBackend.prototype as unknown as { ask: unknown }).ask = async (o: Ask) => {
    asked.push(o)
    return { text: o.system?.includes('회의록 작성자') ? minutes : say(o, n++), costUsd: 0, tokensIn: 0, tokensOut: 0 }
  }
  const team = office.createTeam('가팀', '#888')
  const hire = (name: string) => office.hire({ name, role: '개발자', avatar: 0, provider: 'claude', model: 'default', cwd: '', systemPrompt: '', approvalMode: 'default', teamId: team.id }).id
  const ids = [hire('가직원'), hire('나직원')]
  const { id } = office.startMeeting({ topic: '출시 준비', participantIds: ids, rounds: 3 })
  for (let i = 0; i < 60 && ['running', 'waiting'].includes(meeting(id).status); i++) await settle()
  return { m: meeting(id), asked }
}
const plans = () => office.snapshot().tasks.filter((x) => x.plan?.status === 'waiting')

test('두 번째 바퀴에서 모두 더할 말이 없으면 거기서 끝내고, 할 일은 결재함에 올린다', async () => {
  const { m, asked } = await hold((_o, n) => (n < 2 ? '의견이에요.' : '[더할 말 없음]'), '결론: 간다\n할 일:\n- [할 일] 문서 정리 (담당: 나직원)')
  assert.equal(m.status, 'done')
  assert.equal(m.messages.length, 4, '세 번째 바퀴는 돌지 않는다')
  assert.ok(m.messages.every((x) => !x.text.includes('[더할 말 없음]')), '표시는 화면에 보이지 않는다')
  assert.ok(!asked[0].system!.includes('[더할 말 없음]') && asked[2].system!.includes('[더할 말 없음]'), '첫 바퀴는 모두 말한다')
  assert.equal(m.outcome?.state, 'plan')
  assert.equal(plans().length, 1, '승인 전이라 결재함에서 기다린다')
})

test('할 말이 계속 있으면 세 바퀴까지, 할 일이 없으면 회의록만. 나중에 결과물로 바꿀 수 있다', async () => {
  const { m } = await hold(() => '새 의견이에요.', '결론: 간다\n할 일: 없음')
  assert.equal(m.messages.length, 6)
  assert.equal(m.outcome?.state, 'skipped')
  assert.equal(plans().length, 0)
  assert.equal(office.resolveMeetingOutcome(m.id, { kind: 'plan' }), true)
  assert.equal(meeting(m.id).outcome?.state, 'plan')
})
