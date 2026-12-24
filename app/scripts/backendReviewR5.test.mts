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
    const result = m.method === 'config/read' && process.env.FAKE_CONFIG ? JSON.parse(process.env.FAKE_CONFIG) : m.method === 'thread/resume' ? { thread: { id: m.params.threadId } } : m.method === 'thread/start' ? { thread: { id: 'thr-' + (++n) } } : {}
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
const { refreshCodexAssets, codexAssets } = await import('../src/main/ai/codexAssets.ts')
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
test('[R5-3] 이전 엔진의 늦은 응답·늦은 종료는 새 세션·업무 상태를 건드리지 못한다 (세대 검사)', async () => {
  const id = await startWork('hang') // 새 엔진이 첫 인사에 답하지 않는 상태로 둔다 — 이때 새 엔진의 요청 번호가 대기 중
  const w = workerOf(id)
  const rt = w.rt as unknown as { generation: number; pending: Map<number, unknown>; failed(gen: number, e: Error): void; onMessage(m: unknown, gen: number): void }
  const oldGen = rt.generation
  await revoke()
  await wait(200)
  assert.notEqual(rt.generation, oldGen, '세대가 바뀌었다')
  const waiting = [...rt.pending.keys()]
  assert.ok(waiting.length > 0, '새 엔진이 인사 답을 기다리는 중')
  const before = logged().length
  // 이전 엔진이 늦게 보낸 '대화 열기' 응답이 새 엔진의 같은 번호 요청에 붙으면 새 세션이 엉뚱하게 이어진다
  rt.onMessage({ id: waiting[0], result: { thread: { id: 'stale' } } }, oldGen)
  // 이전 프로세스의 늦은 종료 알림이 새 세션을 오류로 끝내면 업무가 실패 처리된다
  rt.failed(oldGen, new Error('Codex가 종료됐습니다 (1)'))
  await wait(150)
  assert.equal(logged().length, before, '새 엔진에 후속 요청이 나가지 않았다 (늦은 응답이 새 요청을 풀지 못함)')
  assert.ok(rt.pending.has(waiting[0]), '새 엔진의 대기 요청은 그대로')
  assert.equal(w.isRunning, true, '업무는 계속 일하는 중')
  assert.notEqual(office.snapshot().staff.find((s) => s.id === id)?.status, 'error')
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

// ── R6: 오류·종료로 턴이 끝나도 예약된 새 대화 시작이 적용된다 ──
type Ev = { type: string; [k: string]: unknown }
const emit = (w: W, ev: Ev) => (w as unknown as { handle(e: Ev): void }).handle(ev)
const reserveReset = (id: string) => (office as unknown as { manager: { resetSession(id: string): void } }).manager.resetSession(id)
for (const [name, ev] of [
  ['엔진 오류', { type: 'error', error: 'Codex가 종료됐습니다 (1)' }],
  ['네트워크 실패', { type: 'result', ok: false, text: 'stream disconnected before completion: error sending request', numTurns: 1, subtype: 'error', costUsd: 0, tokensIn: 0, tokensOut: 0, sessionId: null }],
] as [string, Ev][]) {
  test(`[R6-1] ${name}로 턴이 끝나면 예약된 새 대화 시작이 실제로 적용되고, 다음 지시는 새 대화로 시작한다`, async () => {
    const id = await startWork('ok')
    const w = workerOf(id)
    assert.ok(w.staff.sessionId)
    reserveReset(id)
    assert.equal(w.pendingRestart, 'reset')
    emit(w, ev)
    assert.equal(w.pendingRestart, null, '예약이 적용됐다')
    assert.equal(w.staff.sessionId, null, '이전 대화 번호가 지워졌다')
    if (ev.type !== 'error') return // 네트워크 실패는 받은 일을 보관했다가 연결되면 이어 가므로 다음 지시 확인은 엔진 오류에만 한다
    // 다음 지시: 이전 대화를 이어받지 않고 새 대화(thread/start)로 연다
    const from = logged().length
    process.env.FAKE_MODE = 'ok'
    const card = office.createTask({ title: '다음 일', detail: '', teamId: null })
    office.assignTask(card.id, id)
    await wait(300)
    const opened = logged().slice(from).filter((r) => r.method === 'thread/resume' || r.method === 'thread/start')
    assert.ok(opened.length > 0 && opened.every((r) => r.method === 'thread/start'), '이전 대화를 이어받지 않는다')
  })
}
test('[R6-1] 정상 완료로 끝나도 예약이 적용된다 (기존 동작 유지)', async () => {
  const id = await startWork('ok')
  const w = workerOf(id)
  reserveReset(id)
  emit(w, { type: 'result', ok: true, text: '끝', numTurns: 1, subtype: 'success', costUsd: 0, tokensIn: 0, tokensOut: 0, sessionId: w.staff.sessionId })
  assert.equal(w.pendingRestart, null)
  assert.equal(w.staff.sessionId, null)
})
test('[R6-3] 불러온(Claude·Codex 설정 등) 같은 이름 도구도 연결 기록이 없으면 manualToolBlocked', () => {
  const mk = (meta: string | null, imported: string[]) => svc.createServiceConnect({ loadList: () => [], saveList() {}, loadMeta: () => meta, saveMeta() {}, probe: async () => ({ kind: 'network' }), now: () => 1, importedNames: () => imported })
  const v = (s: ReturnType<typeof mk>, id: string) => s.listServices().find((x) => x.def.id === id)!
  assert.equal(v(mk(null, ['notion']), 'notion').manualToolBlocked, true)
  assert.equal(v(mk(null, ['notion']), 'github').manualToolBlocked, false)
  const meta = JSON.stringify({ notion: { scope: 'all', confirmBeforeWrite: false, readOnly: false, connectedAt: 1 } })
  assert.equal(v(mk(meta, ['notion']), 'notion').manualToolBlocked, false)
})

test('[R7-3] 일하는 중 중단(stop)으로 끝나도 예약된 새 대화 시작이 적용된다', async () => {
  const id = await startWork('ok')
  const w = workerOf(id)
  assert.ok(w.staff.sessionId)
  reserveReset(id)
  ;(w as unknown as { stopping: string }).stopping = 'stop' // 대표가 '그만'을 눌러 끊기를 보낸 상태
  emit(w, { type: 'result', ok: false, text: '', numTurns: 1, subtype: 'error_during_execution', costUsd: 0, tokensIn: 0, tokensOut: 0, sessionId: w.staff.sessionId })
  assert.equal(w.pendingRestart, null, '예약이 적용됐다')
  assert.equal(w.staff.sessionId, null, '이전 대화 번호가 지워졌다')
})
test('[R7-3] 엔진 프로세스가 실제로 죽어도 예약된 새 대화 시작이 적용된다', async () => {
  const id = await startWork('ok')
  const w = workerOf(id)
  assert.ok(w.staff.sessionId)
  reserveReset(id)
  const child = (w.rt as unknown as { child: { pid: number } }).child
  assert.ok(child?.pid, '엔진 프로세스가 떠 있다')
  process.kill(child.pid, 'SIGKILL')
  for (let i = 0; i < 30 && w.pendingRestart; i++) await wait(100)
  assert.equal(w.pendingRestart, null, '프로세스 종료 뒤 예약이 적용됐다')
  assert.equal(w.staff.sessionId, null, '이전 대화 번호가 지워졌다')
})

// ── R7-2: 실제 설정 파일 → 출처 읽기 → manualToolBlocked (직원 0명, 가짜 홈 폴더) ──
test('[R7-1·2] 직원이 없어도 홈 폴더의 Claude·Codex 설정에서 불러온 같은 이름 도구가 manualToolBlocked로 잡힌다', async () => {
  const home = process.env.HOME!
  const files = [path.join(home, '.claude.json')]
  fs.writeFileSync(files[0], JSON.stringify({ mcpServers: { notion: { type: 'http', url: 'https://example.com/mcp' } } }))
  process.env.FAKE_CONFIG = JSON.stringify({ config: { mcp_servers: { github: { url: 'https://example.com/gh' } } } })
  try {
    assert.equal(office.snapshot().staff.length, 0, '직원이 없다')
    await refreshCodexAssets(fakeBin, [home]) // 가짜 Codex 프로그램이 설정 읽기에 답한다
    assert.deepEqual(codexAssets.mcp.map((m) => m.name), ['github'])
    const list = await svc.listServices()
    const blocked = (id: string) => list.find((x) => x.def.id === id)!.manualToolBlocked
    assert.equal(blocked('notion'), true, 'Claude 설정(~/.claude.json)')
    assert.equal(blocked('github'), true, 'Codex 설정')
    assert.equal(blocked('linear'), false, '없는 도구는 해당 없음')
  } finally {
    for (const f of files) fs.rmSync(f, { force: true })
    delete process.env.FAKE_CONFIG
    codexAssets.mcp = []
  }
})

/** 저장(무압축) 방식의 최소 zip — 실제 형식 점검용 */
function zipOf(files: Record<string, string>): Buffer {
  const locals: Buffer[] = []
  const cds: Buffer[] = []
  let off = 0
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content)
    const nm = Buffer.from(name)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt32LE(raw.length, 18)
    lh.writeUInt32LE(raw.length, 22)
    lh.writeUInt16LE(nm.length, 26)
    locals.push(lh, nm, raw)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt32LE(raw.length, 20)
    cd.writeUInt32LE(raw.length, 24)
    cd.writeUInt16LE(nm.length, 28)
    cd.writeUInt32LE(off, 42)
    cds.push(cd, nm)
    off += 30 + nm.length + raw.length
  }
  const cdBuf = Buffer.concat(cds)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(cds.length / 2, 8)
  end.writeUInt16LE(cds.length / 2, 10)
  end.writeUInt32LE(cdBuf.length, 12)
  end.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cdBuf, end])
}

// ── report_file: 직원이 만든 문서를 업무 결과 파일로 올린다 ──
test('[R7-4] report_file: docx는 업무 결과 파일(resultFiles)로 붙고, 매크로·옛 형식·없는 파일은 거절한다', async () => {
  const id = await startWork('hang') // 일하는 중 = 업무 카드가 이 직원에게 붙어 있는 상태
  // 직원에게 주는 로컬 MCP를 실제로 호출한다 (토큰 인증 포함)
  const cfg = (office as unknown as { officeTools(id: string): { url: string; headers: Record<string, string> } }).officeTools(id)
  let rpcId = 0
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...cfg.headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }) })
    return ((await res.json()) as { result: { content: { text: string }[] } }).result
  }
  const tool = { handler: (a: Record<string, unknown>) => call('report_file', a) }
  const docx = path.join(root, '보고서.docx')
  fs.writeFileSync(docx, zipOf({ '[Content_Types].xml': '<Types/>', 'word/document.xml': '<w:document/>' }))
  const r = await tool.handler({ path: docx, caption: '보고서를 만들었어요' })
  assert.match(r.content[0].text, /붙여 보고/)
  const card = [...office.snapshot().tasks].find((t) => t.assigneeId === id)!
  assert.equal(card.resultFiles?.length, 1)
  const f = card.resultFiles![0]
  assert.equal(f.name, '보고서.docx')
  assert.equal(f.mime, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  assert.ok(fs.existsSync(f.path), '첨부 저장소에 복사됐다')
  // 같은 이름을 다시 올리면 최신 것만 남는다
  await tool.handler({ path: docx })
  assert.equal([...office.snapshot().tasks].find((t) => t.assigneeId === id)!.resultFiles?.length, 1)
  for (const bad of ['a.docm', 'a.doc', 'a.txt', 'nope.docx']) {
    fs.writeFileSync(path.join(root, 'a.docm'), 'x'), fs.writeFileSync(path.join(root, 'a.doc'), 'x'), fs.writeFileSync(path.join(root, 'a.txt'), 'x')
    assert.match((await tool.handler({ path: path.join(root, bad) })).content[0].text, /찾지 못했습니다/, bad)
  }
})

test('[갤러리 문서] 업무 결과 문서(docx·xlsx·pptx)가 갤러리 항목의 docs로 들어간다', async () => {
  const id = await startWork('hang')
  const card = [...office.snapshot().tasks].find((t) => t.assigneeId === id)!
  const mk = (name: string, p: string) => ({ id: `att-${name}`, name, path: p, size: 3, mime: 'application/octet-stream' })
  const priv = office as unknown as { tasks: Map<string, { resultFiles?: unknown[] }>; recordGallery(t: unknown, s: unknown, r: string): Promise<void>; gallery: { id: string; docs?: { name: string }[] }[] }
  priv.tasks.get(card.id)!.resultFiles = [mk('a.xlsx', '/tmp/a.xlsx'), mk('b.pdf', '/tmp/b.pdf'), mk('c.pptx', '/tmp/c.pptx')]
  const staff = { id, name: '시험', ...({} as object) }
  await priv.recordGallery(card, staff, '끝')
  const e = priv.gallery.find((g) => g.id === card.id)
  assert.deepEqual(e?.docs?.map((d) => d.name), ['a.xlsx', 'c.pptx'], 'pdf는 제외, docKind 꼬리표는 붙지 않는다')
  assert.ok(!('docKind' in (e!.docs![0] as object)))
})

// ── R8: report_file 점검 ──
async function reportFileTool() {
  const id = await startWork('hang')
  const cfg = (office as unknown as { officeTools(id: string): { url: string; headers: Record<string, string> } }).officeTools(id)
  let rpcId = 0
  const call = async (args: Record<string, unknown>) => {
    const res = await fetch(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...cfg.headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name: 'report_file', arguments: args } }) })
    return ((await res.json()) as { result: { content: { text: string }[] } }).result.content[0].text
  }
  return { id, call }
}

test('[R8-1] 작업 폴더 밖 파일과 폴더 밖을 가리키는 심볼릭 링크는 거절한다', async () => {
  const { call } = await reportFileTool()
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rf5-out-'))
  const outside = path.join(outDir, 'secret.csv')
  fs.writeFileSync(outside, 'a,b\n1,2\n')
  assert.match(await call({ path: outside }), /작업 폴더 밖/)
  const link = path.join(root, 'link.csv')
  fs.rmSync(link, { force: true })
  fs.symlinkSync(outside, link)
  assert.match(await call({ path: link }), /작업 폴더 밖/, '심볼릭 링크')
  fs.mkdirSync(path.join(root, 'dir.csv'), { recursive: true })
  assert.match(await call({ path: path.join(root, 'dir.csv') }), /일반 파일이 아닙니다/)
  fs.writeFileSync(path.join(root, 'ok.csv'), 'a,b\n1,2\n')
  assert.match(await call({ path: path.join(root, 'ok.csv') }), /붙여 보고/)
})

test('[R8-2] 업무 카드가 없으면 완료 문구가 "업무 결과에 붙지 않았다"로 나뉜다', async () => {
  const { id, call } = await reportFileTool()
  fs.writeFileSync(path.join(root, 'loose.csv'), 'a\n')
  assert.match(await call({ path: path.join(root, 'loose.csv') }), /붙여 보고/, '카드 있음')
  const priv = office as unknown as { taskOriginOf(id: string): string | undefined }
  const orig = priv.taskOriginOf
  priv.taskOriginOf = () => undefined
  try {
    const msg = await call({ path: path.join(root, 'loose.csv') })
    assert.match(msg, /업무 카드가 없어/)
    assert.doesNotMatch(msg, /업무 결과에 붙여/)
  } finally {
    priv.taskOriginOf = orig
  }
  void id
})

test('[R8-3] 실제 형식 확인: 가짜 docx·pdf, 매크로 포함 docx, 글자 아닌 csv는 거절하고 사본도 남기지 않는다', async () => {
  const { call } = await reportFileTool()
  const w = (n: string, d: string | Buffer) => (fs.writeFileSync(path.join(root, n), d), path.join(root, n))
  assert.match(await call({ path: w('fake.docx', 'PK-fake-docx') }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('fake.pdf', 'hello') }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('bin.csv', Buffer.from([1, 0, 2, 0])) }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('macro.xlsx', zipOf({ 'xl/workbook.xml': '<a/>', 'xl/vbaProject.bin': 'x' })) }), /매크로/)
  assert.match(await call({ path: w('real.pdf', '%PDF-1.4\n') }), /붙여 보고/)
  const { attachmentsRoot } = await import('../src/main/attachments.ts')
  const names = fs.readdirSync(attachmentsRoot())
  for (const bad of ['fake.docx', 'fake.pdf', 'bin.csv', 'macro.xlsx']) assert.ok(!names.some((n) => n.endsWith(`__${bad}`)), `${bad} 사본이 남지 않는다`)
})

test('[R8-5] 큰 파일: 복사 도중 상한을 넘으면 사본 없이 거절한다', async () => {
  const { importFileAsync, attachmentsRoot } = await import('../src/main/attachments.ts')
  const f = path.join(root, 'big.csv')
  fs.writeFileSync(f, Buffer.alloc(2048, 97))
  await assert.rejects(importFileAsync(f, 1000), /too-large/)
  assert.ok(!fs.readdirSync(attachmentsRoot()).some((n) => n.endsWith('__big.csv')))
  const ok = await importFileAsync(f, 4096)
  assert.equal(ok.size, 2048)
  assert.equal(fs.statSync(ok.path).size, 2048)
})

test('[R8-2차] CSV 뒤쪽(8KB 넘어)의 NUL·PDF 중간의 %PDF는 거절하고, 정상 PDF는 통과한다', async () => {
  const { call } = await reportFileTool()
  const w = (n: string, d: Buffer) => (fs.writeFileSync(path.join(root, n), d), path.join(root, n))
  assert.match(await call({ path: w('late-nul.csv', Buffer.concat([Buffer.alloc(9000, 97), Buffer.from([0]), Buffer.alloc(10, 98)])) }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('mid.pdf', Buffer.from('hello world %PDF-1.7 text')) }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('nonum.pdf', Buffer.from('%PDF-x')) }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('v2.pdf', Buffer.from('%PDF-2.0\n')) }), /붙여 보고/)
  assert.match(await call({ path: w('ok-big.csv', Buffer.alloc(9000, 97)) }), /붙여 보고/)
})

test('[APK] apk: 진짜 zip이고 AndroidManifest.xml이 있으면 통과, 가짜·매니페스트 없는 zip은 거절, 100MB 넘으면 거절', async () => {
  const { id, call } = await reportFileTool()
  const w = (n: string, d: string | Buffer) => (fs.writeFileSync(path.join(root, n), d), path.join(root, n))
  assert.match(await call({ path: w('app.apk', zipOf({ 'AndroidManifest.xml': 'x', 'classes.dex': 'dex' })) }), /붙여 보고/)
  const f = [...office.snapshot().tasks].find((t) => t.assigneeId === id)!.resultFiles!.find((r) => r.name === 'app.apk')!
  assert.equal(f.mime, 'application/vnd.android.package-archive')
  assert.match(await call({ path: w('fake.apk', 'PK-not-a-zip') }), /내용이 확장자와 다릅니다/)
  assert.match(await call({ path: w('nomanifest.apk', zipOf({ 'classes.dex': 'dex' })) }), /내용이 확장자와 다릅니다/)
  const big = path.join(root, 'big.apk')
  fs.writeFileSync(big, '')
  fs.truncateSync(big, 100 * 1024 * 1024 + 1) // 빈 공간 파일 (디스크를 실제로 쓰지 않는다)
  assert.match(await call({ path: big }), /100MB 이하/)
  fs.truncateSync(big, 0)
  const { attachmentsRoot } = await import('../src/main/attachments.ts')
  const names = fs.readdirSync(attachmentsRoot())
  for (const bad of ['fake.apk', 'nomanifest.apk', 'big.apk']) assert.ok(!names.some((n) => n.endsWith(`__${bad}`)), `${bad} 사본이 남지 않는다`)
})

test('[R8-2차] 맥: 대소문자만 다른 작업 폴더 경로도 안으로 인정하고, 밖은 여전히 막는다', async (t) => {
  if (process.platform !== 'darwin') return t.skip('맥 전용')
  const { realPathInside } = await import('../src/main/docPreview.ts')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'RfCase-'))
  const f = path.join(dir, 'a.csv')
  fs.writeFileSync(f, 'x')
  assert.ok(realPathInside(f, [dir.toLowerCase()]), '소문자로 쓴 작업 폴더')
  assert.ok(realPathInside(f.toUpperCase().replace(/\.CSV$/, '.csv'), [dir]), '대문자로 쓴 파일 경로')
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'RfOther-'))
  assert.equal(realPathInside(f, [other.toLowerCase()]), null)
})
