// 비밀번호 칸 값이 결재 카드·결재 기록·활동 기록·대화방·알림·저장 파일 어디에도 남지 않는지 — 실제 Office·sqlite, 엔진만 가짜 (approvalRecord.test.mts와 같은 방식)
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
/** 화면·알림으로 나간 것 전부 */
const sent: { name: string; body: string }[] = []

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  sent.length = 0
  office = new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true, effectAsk: async () => assert.fail('브라우저 결재는 AI에 묻지 않는다') })
  for (const name of ['log', 'chat', 'notify', 'approvalRecord'] as const) office.on(name, (v: unknown) => sent.push({ name, body: JSON.stringify(v) }))
  office.start()
})
afterEach(async () => {
  office.stop()
  clearTimeout((office as unknown as { autoSaveTimer: NodeJS.Timeout | null }).autoSaveTimer ?? undefined)
  await new Promise((r) => setTimeout(r, 80))
})

function work() {
  const { id } = office.hire({ name: '심부름', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  office.instruct(id, '로그인해 줘')
  return id
}
/** 엔진이 도구를 부를 때와 같은 순서: 실행 전 훅 → 결재 */
function call(tool: string, input: Record<string, unknown>): Promise<ToolDecision> {
  started.onToolUse(tool, input, false)
  return started.canUseTool(tool, input, new AbortController().signal)
}
const approvalsOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)!.approvals
/** 화면 상태·나간 이벤트·자동 처리 목록·저장 파일(sqlite·WAL)을 통째로 뒤진다 */
function assertNowhere(secret: string, why: string) {
  assert.ok(!JSON.stringify(office.snapshot()).includes(secret), `${why}: 화면 상태`)
  assert.ok(!JSON.stringify(office.autoApproveLog()).includes(secret), `${why}: 자동 처리 목록`)
  for (const e of sent) assert.ok(!e.body.includes(secret), `${why}: ${e.name}`)
  const files = fs.readdirSync(userData, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  assert.ok(files.length > 0)
  for (const f of files) assert.ok(!fs.readFileSync(path.join(f.parentPath, f.name)).includes(secret), `${why}: 저장 파일 ${f.name}`)
}

const B = BROWSER_TOOL_PREFIX
const SECRET = 'Zx9qTest'
const CASES: [string, string, Record<string, unknown>][] = [
  ['짧은 비밀번호', 'browser_type', { element: '비밀번호', ref: 'e1', text: SECRET }],
  ['글자씩 입력', 'browser_press_sequentially', { element: 'Password', ref: 'e1', text: `${SECRET}\n` }],
  ['65자 이상', 'browser_type', { element: '비밀번호', ref: 'e1', text: SECRET + 'aB3$'.repeat(20) }],
  ['폼', 'browser_fill_form', { fields: [{ name: '이메일', value: 'a@b.c' }, { name: '비밀번호', value: SECRET }] }],
  // 80자에서 자르면 값 한가운데가 잘리는 자리
  ['80자 경계', 'browser_type', { element: '비밀번호', ref: 'e'.repeat(80 - '{"element":"비밀번호","ref":"","text":"'.length - 4), text: SECRET }],
]

for (const [why, tool, input] of CASES) {
  test(`${why}: 결재를 올리고 승인해도 비밀번호가 어디에도 안 남는다`, async () => {
    const id = work()
    const decision = call(B + tool, input)
    const [a] = approvalsOf(id)
    assert.ok(a.sendText?.includes('***'))
    // 80자 경계에서는 *** 도 잘릴 수 있어 값의 앞 네 글자까지 없는지 본다
    const secret = SECRET.slice(0, 4)
    assertNowhere(secret, `${why} 대기 중`)
    assert.equal(office.decide(a.id, true), true)
    assert.equal((await decision).behavior, 'allow')
    assertNowhere(secret, `${why} 승인 뒤`)
    for (const name of ['log', 'chat', 'notify', 'approvalRecord']) assert.ok(sent.some((e) => e.name === name && e.body.includes(tool)), `${name}이 실제로 나갔다`)
  })
  test(`${why}: 완전 자율의 자동 승인 기록에도 안 남는다`, async () => {
    work()
    office.setAutoFull(true)
    assert.equal((await call(B + tool, input)).behavior, 'allow')
    assert.equal(office.autoApproveLog().length, 1)
    assertNowhere(SECRET.slice(0, 4), why)
  })
}

test('긴 문의 글은 결재 카드에서 그대로 읽힌다', () => {
  const id = work()
  const text = '비밀번호를 잊어버려서 로그인이 안 됩니다. 가입한 메일로 재설정 안내를 다시 보내 주실 수 있을까요? 어제부터 세 번 시도했지만 메일이 오지 않았습니다.'
  void call(`${B}browser_type`, { element: '비밀번호 재설정 문의', ref: 'e1', text })
  const [a] = approvalsOf(id)
  assert.equal(a.sendText, text)
  assert.match(a.summary, /비밀번호를 잊어버려서/)
})

test('복원 결재의 한 번 허용은 비밀번호 입력에 쓰지 않는다 — 가린 요약이 같아도 다른 비밀번호가 묻지 않고 지나가지 않게', async () => {
  const id = work()
  const { oneShot } = office as unknown as { oneShot: { grant(id: string, tool: string, summary: string): void } }
  const typing = (element: string, text: string) => ({ element, ref: 'e1', text })
  oneShot.grant(id, `${B}browser_type`, JSON.stringify(typing('비밀번호', '***')))
  void call(`${B}browser_type`, typing('비밀번호', 'other-pw'))
  assert.equal(approvalsOf(id).length, 1, '다시 묻는다')
  // 평소 입력은 예전처럼 한 번 지나간다
  oneShot.grant(id, `${B}browser_type`, JSON.stringify(typing('제목', '안녕')))
  assert.equal((await call(`${B}browser_type`, typing('제목', '안녕'))).behavior, 'allow')
  assert.equal(approvalsOf(id).length, 1)
})
