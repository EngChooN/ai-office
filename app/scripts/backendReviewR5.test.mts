// 한리뷰 Round 5 백엔드 수정 시험 — GPT 세션 회수 뒤 응답 없음 감시 재등록·예약된 새 대화 보존·직접 추가 도구 구분 값. 가짜는 Codex 프로그램(밖) 하나뿐, 시작 함수(start)는 진짜가 돈다
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rf5-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
// 가짜 Codex 프로그램: FAKE_MODE=hang이면 첫 인사에도 답하지 않고, ok면 대화를 열어 주며 받은 요청을 FAKE_LOG에 적는다
const codexDir = path.join(root, 'codex')
fs.mkdirSync(path.join(codexDir, 'bin'), { recursive: true })
const fakeBin = path.join(codexDir, 'bin', process.platform === 'win32' ? 'codex-app-server.exe' : 'codex-app-server')
fs.writeFileSync(fakeBin, `#!${process.execPath}
const fs = require('node:fs')
let buf = ''
let n = 0
process.stdin.on('data', (c) => {
  buf += c
  let i
  while ((i = buf.indexOf('\\n')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1)
    if (m.id === undefined) continue
    fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ method: m.method, params: m.params }) + '\\n')
    if (process.env.FAKE_MODE === 'hang') continue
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
const { stallTiming } = await import('../src/main/hired.ts')
const db = await import('../src/main/db.ts')
const svc = await import('../src/main/serviceConnect.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})


type OfficeT = InstanceType<typeof Office>
interface W { isRunning: boolean; pendingRestart: string | null; firstResponseTimer: unknown; staff: { sessionId: string | null }; rt: { generation: number; onMessage(m: unknown, gen: number): void } }
let office: OfficeT
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
const logged = () => (fs.existsSync(fakeLog) ? fs.readFileSync(fakeLog, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { method: string; params: Record<string, unknown> }) : [])
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  fs.rmSync(fakeLog, { force: true })
  stallTiming.firstResponseMs = 700
  office = new Office({ isNetBack: async () => true })
  office.start()
})
afterEach(async () => {
  office.stop()
  await wait(80)
  await flush()
})
const workerOf = (id: string) => (office as unknown as { manager: { workers: Map<string, W> } }).manager.workers.get(id)!
async function startWork(mode: 'ok' | 'hang') {
  process.env.FAKE_MODE = mode
  const s = office.hire({ name: '박코덱스', role: '개발', avatar: 0, provider: 'codex', model: 'gpt-5.5', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null })
  await svc.connectService({ id: 'notion', scope: 'all', confirmBeforeWrite: false })
  office.setEquipment(s.id, { mcpServers: ['notion'], skills: 'all', allowedTools: ['notion'], disallowedTools: [], monthlyBudgetUsd: 0 })
  await wait(80)
  const card = office.createTask({ title: '문서 만들기', detail: '', teamId: null })
  office.assignTask(card.id, s.id)
  await wait(200)
  return s.id
}
const revoke = () => svc.connectService({ id: 'notion', scope: ['someone-else'], confirmBeforeWrite: false })

test('[R5-1] 세션 재시작 뒤에도 응답 없음 감시가 다시 걸려, 새 엔진이 답이 없으면 업무가 지시 확인 중에 남지 않는다', async () => {
  const id = await startWork('hang')
  const w = workerOf(id)
  assert.equal(w.isRunning, true)
  await revoke() // 범위를 줄여 엔진을 닫고 다시 연다
  assert.ok(w.firstResponseTimer, '다시 연 뒤 감시가 등록돼 있다')
  assert.equal(w.isRunning, true)
  await wait(stallTiming.firstResponseMs + 400)
  assert.equal(w.isRunning, false, '감시 시간이 지나면 오류로 정리된다')
  assert.equal(office.snapshot().staff.find((s) => s.id === id)?.status, 'error')
})
test('[R5-2] 예약된 새 대화 시작은 범위 회수로 지워지지 않고, 같은 대화(이전 번호)로 다시 열린다', async () => {
  const id = await startWork('ok')
  const w = workerOf(id)
  const sid = w.staff.sessionId
  assert.ok(sid, '첫 엔진이 대화를 열었다')
  ;(office as unknown as { manager: { resetSession(id: string): void } }).manager.resetSession(id) // 일하는 중 초기화 예약 (작업 폴더 변경 등과 같은 경로)
  assert.equal(w.pendingRestart, 'reset')
  const opens = logged().length
  await revoke()
  await wait(200)
  assert.equal(w.pendingRestart, 'reset', '예약이 남아 있다 → 턴이 끝날 때 적용')
  const reopened = logged().slice(opens)
  assert.ok(reopened.some((r) => r.method === 'thread/resume' && r.params.threadId === sid), '실제 시작 함수를 거쳐 같은 대화를 다시 연다')
  assert.equal(w.isRunning, true)
})
test('[R5-3] 이전 엔진의 늦은 응답은 새 세션·업무 상태를 건드리지 못한다', async () => {
  const id = await startWork('ok')
  const w = workerOf(id)
  const oldGen = w.rt.generation
  const sid = w.staff.sessionId
  await revoke()
  await wait(200)
  assert.notEqual(w.rt.generation, oldGen, '세대가 바뀌었다')
  w.rt.onMessage({ method: 'turn/completed', params: { turn: { id: 't', status: 'completed' } } }, oldGen)
  w.rt.onMessage({ method: 'thread/started', params: { thread: { id: 'stale' } } }, oldGen)
  await flush()
  assert.equal(w.isRunning, true, '업무는 계속 일하는 중')
  assert.equal(w.staff.sessionId, sid, '세션 번호도 그대로')
})
test('[R5-4] 직접 추가한 같은 이름 도구: 연결 기록이 없으면 manualToolBlocked, 서비스로 연결하면 풀린다', async () => {
  const mcp = { name: 'notion', config: { url: 'https://mcp.notion.com/mcp' }, addedAt: 1 }
  const list = [mcp]
  const s = svc.createServiceConnect({ loadList: () => list as never, saveList() {}, loadMeta: () => null, saveMeta() {}, probe: async () => ({ kind: 'network' }), now: () => 1 })
  const v = s.listServices().find((x) => x.def.id === 'notion')!
  assert.equal(v.manualToolBlocked, true)
  assert.equal(svc.serviceAccess(null, 'notion', 's1', 'claude').allowed, false) // 차단은 그대로
  const meta = JSON.stringify({ notion: { scope: 'all', confirmBeforeWrite: false, readOnly: false, connectedAt: 1 } })
  const s2 = svc.createServiceConnect({ loadList: () => list as never, saveList() {}, loadMeta: () => meta, saveMeta() {}, probe: async () => ({ kind: 'network' }), now: () => 1 })
  assert.equal(s2.listServices().find((x) => x.def.id === 'notion')!.manualToolBlocked, false)
  assert.equal(s.listServices().find((x) => x.def.id === 'github')!.manualToolBlocked, false) // 아무것도 없으면 해당 없음
})
