// GPT(Codex) 직원의 질문: 사무실 도구 ask_user → 선택지 카드(AskUserQuestion) → 답이 도구 결과로 돌아감
// 가짜는 Codex 프로그램(밖) 하나뿐, Office·HiredStaffManager·CodexRuntime·로컬 도구 서버는 진짜가 돈다

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ask-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
// 가짜 Codex 프로그램: 대화를 열어 주며 실행 인자와 받은 요청을 FAKE_LOG에 적는다
const codexDir = path.join(root, 'codex')
fs.mkdirSync(path.join(codexDir, 'bin'), { recursive: true })
const fakeBin = path.join(codexDir, 'bin', process.platform === 'win32' ? 'codex-app-server.exe' : 'codex-app-server')
fs.writeFileSync(fakeBin, `#!${process.execPath}
const fs = require('node:fs')
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ method: 'argv', params: { args: process.argv.slice(2), token: process.env.AI_OFFICE_MCP_OFFICE_TOKEN } }) + '\\n')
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
const { NATIVE_ASK_OFF_ARGS } = await import('../src/main/ai/codexEvents.ts')
const { stripLanguageTurn } = await import('../src/main/ai/languageRule.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { DICT } = await import('../src/shared/i18n/dict/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

type Approval = import('../src/shared/types.ts').Approval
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
const end = (id: string, status: string, text = '') => notify(id, 'turn/completed', { turn: { id: 't1', status, items: text ? [{ type: 'agentMessage', phase: 'final_answer', text }] : [] } })
async function tell(id: string, text: string) {
  const n = turns().length
  office.instruct(id, text, { kind: 'user' }, [], '', true)
  await until(() => turns().length > n)
  notify(id, 'turn/started', { turn: { id: 't1' } })
}
/** 직원의 Codex가 받은 주소·토큰으로 사무실 도구를 부른다 (진짜 Codex와 같은 길) */
async function mcp(method: string, params: object = {}) {
  const { args, token } = logged().filter((r) => r.method === 'argv').at(-1)!.params as { args: string[]; token: string }
  const url = JSON.parse(args.find((a) => a.startsWith('mcp_servers.office.url='))!.split('url=')[1]) as string
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  return ((await res.json()) as { result: any }).result
}
const Q = { question: '어느 색으로 할까요?', header: '색', options: [{ label: '파랑', description: '앱과 같은 색' }, { label: '회색' }] }
const askUser = async (questions: object[] = [Q]) => (await mcp('tools/call', { name: 'ask_user', arguments: { questions } })).content[0].text as string
const staffOf = (id: string) => (office as unknown as { hired: Map<string, { approvals: Approval[]; status: string }> }).hired.get(id)!
const cards = (id: string) => staffOf(id).approvals
const LANGS = ['ko', 'en', 'ja', 'zh'] as const

test('안내: GPT 직원에게는 ask_user만, Claude 직원에게는 AskUserQuestion만 알리고 빈칸이 남지 않는다', async () => {
  for (const l of LANGS) {
    assert.match(DICT['staff.askTurn.codex'][l], /mcp__office__ask_user/)
    for (const k of ['staff.ctx.askGuide', 'staff.ctx.leaderGuide', 'staff.ctx.autonomyGuide', 'staff.ctx.fullAutonomyGuide'] as const) assert.match(DICT[k][l], /\{tool\}/)
  }
  const id = hire()
  await tell(id, '화면 고치기')
  const guide = logged().find((r) => r.method === 'thread/start')!.params.developerInstructions as string
  assert.match(guide, /mcp__office__ask_user/)
  assert.doesNotMatch(guide, /AskUserQuestion|\{tool\}/)
  assert.ok(turns()[0].includes(t('staff.askTurn.codex')))
  assert.ok(!stripLanguageTurn(turns()[0]).includes('ask_user'))
  assert.ok(logged()[0].params.args.includes(NATIVE_ASK_OFF_ARGS[1]))
  assert.ok((await mcp('tools/list')).tools.some((x: { name: string }) => x.name === 'ask_user'))

  const claude = hire('claude')
  const opts: { systemPromptAppend: string }[] = []
  const r = rt(claude) as unknown as { start(o: (typeof opts)[0]): void; send(): void }
  r.start = (o) => void opts.push(o)
  r.send = () => {}
  office.instruct(claude, '화면 고치기', { kind: 'user' }, [], '', true)
  assert.match(opts[0].systemPromptAppend, /AskUserQuestion/)
  assert.doesNotMatch(opts[0].systemPromptAppend, /ask_user|\{tool\}/)
})

test('질문이 선택지 카드로 뜨고 고른 답이 결과로 돌아가며, 글 질문 카드가 겹쳐 뜨지 않는다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  const reply = askUser()
  await until(() => cards(id).length === 1)
  const [a] = cards(id)
  assert.equal(a.toolName, 'AskUserQuestion')
  assert.deepEqual(a.questions, [{ ...Q, options: [Q.options[0], { label: '회색', description: '' }], multiSelect: false }])
  assert.equal(staffOf(id).status, 'waiting')
  assert.equal(office.answerQuestion(a.id, { [Q.question]: '회색' }), true)
  assert.equal(await reply, `${Q.question} → 회색`)
  assert.equal(cards(id).length, 0)
  end(id, 'completed', '회색으로 바꿨어요. 다른 곳도 회색으로 바꿀까요?')
  assert.equal(cards(id).length, 0)
})

test('여러 질문의 답을 모두 돌려주고, 넘기면 알아서 정하라고 알린다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  const two = askUser([Q, { question: '어디에 넣을까요?', options: [{ label: '위' }, { label: '아래' }], multiSelect: true }])
  await until(() => cards(id).length === 1)
  office.answerQuestion(cards(id)[0].id, { [Q.question]: '파랑', '어디에 넣을까요?': '위, 아래' })
  assert.equal(await two, `${Q.question} → 파랑\n어디에 넣을까요? → 위, 아래`)
  const skipped = askUser([{ ...Q, question: '글꼴은 무엇으로 할까요?' }])
  await until(() => cards(id).length === 1)
  office.decide(cards(id)[0].id, false)
  assert.equal(await skipped, t('staff.deny.skipped'))
})

test('기다리다 일이 중지되거나 끝나면 카드를 거두고, 끝난 뒤의 질문은 카드로 뜨지 않는다', async () => {
  const id = hire()
  await tell(id, '화면 고치기')
  const reply = askUser()
  await until(() => cards(id).length === 1)
  void office.interrupt(id)
  await until(() => logged().some((r) => r.method === 'turn/interrupt'))
  end(id, 'interrupted')
  assert.equal(typeof (await reply), 'string')
  assert.equal(cards(id).length, 0)
  assert.equal(await askUser(), t('staff.deny.cancelled'))
  assert.equal(cards(id).length, 0)
})

test('대신 답하기를 기다리는 사이 일이 끝나면 카드를 올리지 않는다', async () => {
  const id = hire()
  office.setAutoFull(true)
  let release = () => {}
  office.answerWhileAway = () => new Promise((_, reject) => (release = () => reject(new Error('x'))))
  await tell(id, '화면 고치기')
  const reply = askUser()
  await wait(60)
  office.setAutoFull(false)
  end(id, 'completed')
  release()
  await reply
  assert.equal(cards(id).length, 0)
})

test('완전 자율: 묻지 않고 추천안으로 바로 답한다', async () => {
  const id = hire()
  office.setAutoFull(true)
  office.answerWhileAway = async () => null
  await tell(id, '화면 고치기')
  assert.match(await askUser(), /파랑/)
  assert.equal(cards(id).length, 0)
})
