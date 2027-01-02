// 어디까지 맡길까요?: 단계마다 실제로 무엇을 묻고 무엇을 바로 하는지 (엔진이 부르는 순서 그대로) · 화면 찍기 설정 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import { BROWSER_TOOL_PREFIX } from '../src/shared/browserTools.ts'
import type { RuntimeStartOpts, ToolDecision } from '../src/main/ai/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'password-mask-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
let userData = ''
;(globalThis as unknown as { __electron: unknown }).__electron = {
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
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
})

let started: RuntimeStartOpts
class FakeClaude extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(o: RuntimeStartOpts) {
    this.open = true
    started = o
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

let office: InstanceType<typeof Office>
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true, effectAsk: async () => '' })
  office.start()
})
afterEach(async () => {
  office.stop()
  clearTimeout((office as unknown as { autoSaveTimer: NodeJS.Timeout | null }).autoSaveTimer ?? undefined)
  await new Promise((r) => setTimeout(r, 80))
})

type Trust = 'ask' | 'normal' | 'free'
function work(trust: Trust) {
  const { id } = office.hire({ name: '심부름', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'ask', teamId: null as unknown as string })
  office.setTrust(id, trust)
  office.instruct(id, '해 줘')
  return id
}
const approvalsOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)!.approvals
/** 바로 하면 true, 결재함에 올라가면 false */
async function goes(id: string, tool: string, input: Record<string, unknown>) {
  const before = approvalsOf(id).length
  const d = started.canUseTool(tool, input, new AbortController().signal)
  const r = await Promise.race([d, new Promise<null>((done) => setTimeout(() => done(null), 60))])
  if (r === null) assert.equal(approvalsOf(id).length, before + 1, `${tool}: 결재함에 올라간다`)
  return r?.behavior === 'allow'
}
const bash = (command: string) => ['Bash', { command }] as const
const edit = ['Edit', { file_path: path.join(root, 'a.md'), old_string: 'a', new_string: 'b' }] as const

test('단계마다 묻는 일이 다르다', async () => {
  const expected: Record<Trust, [boolean, boolean, boolean]> = { ask: [false, false, false], normal: [true, false, false], free: [true, true, true] }
  for (const [trust, [web, run, file]] of Object.entries(expected) as [Trust, [boolean, boolean, boolean]][]) {
    const id = work(trust)
    assert.equal(await goes(id, 'WebSearch', { query: 'x' }), web, `${trust} 검색`)
    assert.equal(await goes(id, ...bash('npm run build')), run, `${trust} 프로그램 실행`)
    assert.equal(await goes(id, ...edit), file, `${trust} 파일 고치기 (보통은 엔진이 폴더 안만 바로 고친다)`)
  }
})

test('많이 맡겨도 지우기·외부로 보내기·설치·직접 짠 프로그램·위험한 곳 쓰기는 물어본다', async () => {
  const id = work('free')
  for (const c of ['rm -rf build', 'rm a.md', 'cd x && rm b.md', 'python3 made-by-me.py', 'git push origin main', 'curl -X POST https://example.com -d @a.md', 'npm install left-pad']) assert.equal(await goes(id, ...bash(c)), false, c)
  assert.equal(await goes(id, 'Write', { file_path: path.join(root, '.git/hooks/pre-commit'), content: 'x' }), false)
})

test('파일 수정 자동이어도 지우기는 실행 전에 결재 판단으로 보낸다', () => {
  work('normal')
  assert.deepEqual(started.onToolUse('Bash', { command: 'rm a.md' }, false), { ask: true })
  assert.equal(started.onToolUse('Bash', { command: 'ls' }, false), null)
})

test('화면 찍기: 물어보기(기본)·알아서·못 찍게', async () => {
  const id = work('free')
  const tool = 'mcp__office__capture_screen'
  assert.equal(await goes(id, tool, {}), false)
  office.updateSettings({ staffCapture: 'auto' })
  assert.equal(await goes(id, tool, {}), true)
  office.updateSettings({ staffCapture: 'never' })
  assert.equal((await started.canUseTool(tool, {}, new AbortController().signal)).behavior, 'deny')
})
