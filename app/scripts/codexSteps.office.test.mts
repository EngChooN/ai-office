// GPT(Codex) 직원의 단계 카드: 계획 알림(turn/plan/updated) → 카드 뜸·갱신·끝·중지, 지시마다 붙는 안내
// 가짜는 Codex 프로그램(밖) 하나뿐, Office·HiredStaffManager·CodexRuntime은 진짜가 돈다. 알림 모양은 실제 Codex 0.178.0 응답을 옮긴 것

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-steps-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
// 가짜 Codex 프로그램: 대화를 열어 주며 실행 인자와 받은 요청을 FAKE_LOG에 적는다
const codexDir = path.join(root, 'codex')
fs.mkdirSync(path.join(codexDir, 'bin'), { recursive: true })
const fakeBin = path.join(codexDir, 'bin', process.platform === 'win32' ? 'codex-app-server.exe' : 'codex-app-server')
fs.writeFileSync(fakeBin, `#!${process.execPath}
const fs = require('node:fs')
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ method: 'argv', params: process.argv.slice(2) }) + '\\n')
let buf = ''
let n = 0
process.stdin.on('data', (c) => {
  buf += c
  let i
  while ((i = buf.indexOf('\\n')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1)
    if (m.id === undefined) continue
    fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ method: m.method, params: m.params }) + '\\n')
    const result = m.method === 'thread/resume' ? { thread: { id: m.params.threadId } } : m.method === 'thread/start' ? { thread: { id: 'thr-' + (++n) } } : {}
    process.stdout.write(JSON.stringify({ id: m.id, result }) + '\\n')
  }
})
`)
fs.chmodSync(fakeBin, 0o755)
process.env.AI_OFFICE_CODEX_DIR = codexDir
const fakeLog = path.join(root, 'fake.log')
process.env.FAKE_LOG = fakeLog
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  safeStorage: { isEncryptionAvailable: () => false },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const db = await import('../src/main/db.ts')
const { translateNotification, newCodexState, PLAN_TOOL_ARGS } = await import('../src/main/ai/codexEvents.ts')
const { parseSteps } = await import('../src/shared/workSteps.ts')
const { stripLanguageTurn, withLanguageTurn } = await import('../src/main/ai/languageRule.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { DICT } = await import('../src/shared/i18n/dict/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

type OfficeT = InstanceType<typeof Office>
interface Rt { generation: number; threadId: string; onMessage(m: unknown, gen: number): void }
let office: OfficeT
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const logged = () => (fs.existsSync(fakeLog) ? fs.readFileSync(fakeLog, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { method: string; params: any }) : [])
const turns = () => logged().filter((r) => r.method === 'turn/start').map((r) => r.params.input[0].text as string)
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 100 && !ok(); i++) await wait(30)
  assert.ok(ok(), '기다리던 상태가 오지 않았다')
}
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  fs.rmSync(fakeLog, { force: true })
  office = new Office({ isNetBack: async () => true })
  office.start()
})
afterEach(async () => {
  office.stop()
  await wait(80)
})

const hire = (provider: 'claude' | 'codex' = 'codex') => office.hire({ name: '박코덱스', role: '개발', avatar: 0, provider, model: provider === 'codex' ? 'gpt-6-luna' : 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null }).id
const rt = (id: string) => (office as unknown as { manager: { workers: Map<string, { rt: Rt }> } }).manager.workers.get(id)!.rt
const notify = (id: string, method: string, params: object) => rt(id).onMessage({ method, params: { threadId: rt(id).threadId, ...params } }, rt(id).generation)
const plan = (id: string, status: string[], extra: object = {}) => notify(id, 'turn/plan/updated', { turnId: 't1', explanation: null, plan: status.map((s, i) => ({ step: `단계 ${i + 1}`, status: s })), ...extra })
const end = (id: string, status: string) => notify(id, 'turn/completed', { turn: { id: 't1', status, items: [] } })
const cards = () => office.chatHistory().filter((m) => m.steps)
/** 카드의 목록과 진행 표시만 (어느 일인지·바뀐 시각은 뺀다) */
const shown = (m: { steps?: { items: unknown; isLive: boolean } }) => ({ items: m.steps!.items, isLive: m.steps!.isLive })
const logCards = (id: string) => office.getRecord(id).logs.filter((l) => l.steps)
async function tell(id: string, text: string) {
  const n = turns().length
  office.instruct(id, text, { kind: 'user' }, [], '', true)
  await until(() => turns().length > n)
  notify(id, 'turn/started', { turn: { id: 't1' } })
}

test('계획 알림 → 단계 목록: inProgress는 진행 중, 빈 계획·다른 모양은 카드를 만들지 않는다', () => {
  const [e] = translateNotification('turn/plan/updated', { threadId: 'a', turnId: 'b', explanation: null, plan: [{ step: '하나', status: 'completed' }, { step: '둘', status: 'inProgress' }, { step: '셋', status: 'pending' }] }, newCodexState())
  assert.equal(e.type, 'steps')
  assert.deepEqual(e.type === 'steps' && parseSteps(e.input), [{ text: '하나', state: 'done' }, { text: '둘', state: 'doing' }, { text: '셋', state: 'todo' }])
  assert.equal(parseSteps({ plan: [] }), null)
  assert.equal(parseSteps({ plan: undefined }), null)
})

test('안내 문구: GPT용은 4개 언어 모두 update_plan만, Claude용은 TodoWrite만 가리킨다', () => {
  for (const l of ['ko', 'en', 'ja', 'zh'] as const) {
    assert.match(DICT['staff.stepsGuide.codex'][l], /update_plan/)
    assert.match(DICT['staff.stepsTurn.codex'][l], /update_plan/)
    assert.doesNotMatch(DICT['staff.stepsGuide.codex'][l], /TodoWrite/)
    assert.match(DICT['staff.stepsGuide'][l], /TodoWrite/)
  }
})

test('새 대화: 계획 도구를 켜고 GPT용 안내를 지침에 넣는다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  assert.ok(logged().some((r) => r.method === 'argv' && r.params.includes(PLAN_TOOL_ARGS[1])))
  const start = logged().find((r) => r.method === 'thread/start')!
  assert.ok(start.params.developerInstructions.includes(t('staff.stepsGuide.codex')))
  assert.ok(!start.params.developerInstructions.includes('TodoWrite'))
})

test('카드가 뜨고 같은 카드가 갱신되며, 턴이 끝나면 진행 표시가 멈춘다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  plan(id, ['inProgress', 'pending', 'pending'])
  plan(id, ['completed', 'inProgress', 'pending'])
  assert.equal(cards().length, 1)
  assert.deepEqual(shown(cards()[0]), { items: [{ text: '단계 1', state: 'done' }, { text: '단계 2', state: 'doing' }, { text: '단계 3', state: 'todo' }], isLive: true })
  assert.equal(logCards(id).length, 1)
  end(id, 'completed')
  assert.equal(cards()[0].steps!.isLive, false)
  assert.equal(logCards(id)[0].steps!.isLive, false)
})

test('중지: 카드가 멈추고, 끊는 중에 늦게 온 계획은 버리며, 다음 지시는 새 카드로 시작한다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  plan(id, ['inProgress', 'pending', 'pending'])
  void office.interrupt(id)
  await until(() => logged().some((r) => r.method === 'turn/interrupt'))
  plan(id, ['completed', 'completed', 'completed'])
  end(id, 'interrupted')
  assert.equal(cards().length, 1)
  assert.deepEqual(shown(cards()[0]), { items: [{ text: '단계 1', state: 'doing' }, { text: '단계 2', state: 'todo' }, { text: '단계 3', state: 'todo' }], isLive: false })
  await tell(id, '이어서 해 주세요')
  plan(id, ['inProgress', 'pending'])
  assert.deepEqual(cards().map((m) => m.steps!.isLive), [false, true])
})

test('도우미(하위 에이전트)의 계획은 직원의 카드가 되지 않는다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  plan(id, ['inProgress', 'pending', 'pending'], { threadId: 'helper-1' })
  assert.equal(cards().length, 0)
})

test('이어받은 대화도 지시마다 안내가 붙고, 기록 화면에서는 안내가 떼어지며, /명령에는 붙지 않는다', async () => {
  const id = hire()
  const s = (office as unknown as { hired: Map<string, { sessionId: string | null }> }).hired.get(id)!
  s.sessionId = 'old-thread'
  await tell(id, '첫 지시')
  assert.ok(logged().some((r) => r.method === 'thread/resume' && r.params.threadId === 'old-thread'))
  end(id, 'completed')
  await tell(id, '다음 지시')
  for (const text of turns()) {
    assert.ok(text.includes(t('staff.stepsTurn.codex')))
    assert.ok(!stripLanguageTurn(text).includes('update_plan'))
  }
  assert.equal(withLanguageTurn('/skill x', '안내'), '/skill x')
})

test('Claude 직원에게는 지시마다 붙는 안내가 없고 Claude용 안내를 그대로 쓴다', async () => {
  const id = hire('claude')
  const opts: { systemPromptAppend: string; turnNote?: string }[] = []
  const r = rt(id) as unknown as { start(o: (typeof opts)[0]): void; send(): void }
  r.start = (o) => void opts.push(o)
  r.send = () => {}
  office.instruct(id, '화면 고치기', { kind: 'user' }, [], '', true)
  assert.equal(opts[0].turnNote, undefined)
  assert.ok(opts[0].systemPromptAppend.includes(t('staff.stepsGuide')))
  assert.ok(!opts[0].systemPromptAppend.includes('update_plan'))
})
