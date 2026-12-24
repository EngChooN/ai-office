// 한리뷰 Round 3 백엔드 수정 7건의 재현 시험 — 준비→승인→설치 분리·직원 범위(실행 시점)·항상 물어보기(실행 전 훅)·서비스 점검 본문·깨진 XML·포트 유지·키 재저장
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import http from 'node:http'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import { createSkillImporter } from '../src/main/skillImport.ts'
import { runAsRemote } from '../src/main/remoteContext.ts'
import { faultOfProbe, probeHttp, readInitializeReply, createServiceConnect, type ServiceDeps } from '../src/main/serviceConnect.ts'
import { previewDocument } from '../src/main/docPreview.ts'
import { xmlProblem } from '../src/main/ooxmlZip.ts'
import { resolveGithubZip } from '../src/shared/skillImport.ts'
import { V2_METHODS } from '../src/main/remote/v2.ts'
import { OFFICE_METHODS } from '../src/shared/officeApiShape.ts'
import { SECRETARY_TOOLS } from '../src/shared/secretaryTools.ts'
import type { RuntimeStartOpts } from '../src/main/ai/types.ts'
import type { CustomMcp } from '../src/shared/customMcp.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rf3-'))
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
const { CodexRuntime } = await import('../src/main/ai/codex.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

const mk = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rf3-t-')))
const SKILL = (name: string, body = 'Write a polite reply.') => `---\nname: ${name}\ndescription: Replies politely\n---\n${body}\n`
const code = async (f: () => unknown) => {
  try {
    await f()
  } catch (e) {
    return (e as { code?: string }).code ?? (e as Error).name
  }
  return 'no-error'
}
const tree = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).map(String) : [])
function skillFolder(name: string, extra: Record<string, string> = {}) {
  const dir = mk()
  fs.writeFileSync(path.join(dir, 'SKILL.md'), SKILL(name))
  for (const [n, c] of Object.entries(extra)) fs.writeFileSync(path.join(dir, n), c)
  return dir
}
const setup = () => {
  const home = mk()
  const tmp = mk()
  return { home, tmp, imp: createSkillImporter({ home, tmpdir: tmp }) }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (b: Buffer) => {
  let c = 0xffffffff
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = []
  const cds: Buffer[] = []
  let off = 0
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content)
    const comp = zlib.deflateRawSync(raw)
    const nm = Buffer.from(name)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(8, 8)
    lh.writeUInt32LE(crc32(raw), 14)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(raw.length, 22)
    lh.writeUInt16LE(nm.length, 26)
    locals.push(lh, nm, comp)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(20, 4)
    cd.writeUInt16LE(20, 6)
    cd.writeUInt16LE(8, 10)
    cd.writeUInt32LE(crc32(raw), 16)
    cd.writeUInt32LE(comp.length, 20)
    cd.writeUInt32LE(raw.length, 24)
    cd.writeUInt16LE(nm.length, 28)
    cd.writeUInt32LE(off, 42)
    cds.push(cd, nm)
    off += 30 + nm.length + comp.length
  }
  const cdBuf = Buffer.concat(cds)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 8)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cdBuf.length, 12)
  end.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cdBuf, end])
}

// ── 1) 준비 → 승인 → 설치 ──
test('[1] 준비만 호출해서는 표가 없고 설치로 갈 수 없다 (어떤 인자로도)', async () => {
  const s = setup()
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: skillFolder('only-prep') })
  assert.deepEqual(Object.keys(r).sort(), ['importId', 'skills', 'sourceTrust'])
  for (const approvalTicket of [undefined, '', 'x'.repeat(48), r.importId]) {
    assert.equal(await code(() => s.imp.approveSkillImport({ importId: r.importId, ...(approvalTicket === undefined ? {} : { approvalTicket }), names: ['only-prep'], scope: 'user', acknowledgedRisks: true, onExists: 'skip' })), 'ticket-invalid')
  }
  assert.deepEqual(tree(s.home), [])
})
test('[1] 승인 통로: 위험(red)은 승인에서 체크 값을 받고, 설치 요청의 체크 값은 무시된다', async () => {
  const s = setup()
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: skillFolder('risky-one', { 'run.sh': 'echo hi\n' }) })
  assert.equal(r.skills[0].level, 'red')
  assert.equal(await code(() => s.imp.grantSkillImport({ importId: r.importId, names: ['risky-one'], acknowledgedRisks: false })), 'needs-acknowledge')
  const { approvalTicket } = s.imp.grantSkillImport({ importId: r.importId, names: ['risky-one'], acknowledgedRisks: true })
  assert.ok(approvalTicket.length >= 32)
  // 승인하지 않은 이름은 같은 표로도 설치되지 않는다
  assert.equal(await code(() => s.imp.approveSkillImport({ importId: r.importId, approvalTicket, names: ['other'], scope: 'user', onExists: 'skip' })), 'unknown-skill')
  assert.equal(s.imp.approveSkillImport({ importId: r.importId, approvalTicket, names: ['risky-one'], scope: 'user', onExists: 'skip' }).installed.length, 1)
})
test('[1] 위험 없는 능력은 체크 없이 승인되고, 승인한 이름만 설치된다', async () => {
  const s = setup()
  const dir = mk()
  for (const n of ['a-one', 'b-two']) {
    fs.mkdirSync(path.join(dir, n))
    fs.writeFileSync(path.join(dir, n, 'SKILL.md'), SKILL(n))
  }
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: dir })
  const { approvalTicket } = s.imp.grantSkillImport({ importId: r.importId, names: ['a-one'], acknowledgedRisks: false })
  assert.equal(await code(() => s.imp.approveSkillImport({ importId: r.importId, approvalTicket, names: ['a-one', 'b-two'], scope: 'user', onExists: 'skip' })), 'ticket-invalid')
  assert.equal(s.imp.approveSkillImport({ importId: r.importId, approvalTicket, names: ['a-one'], scope: 'user', onExists: 'skip' }).installed[0].name, 'a-one')
})
test('[1] 승인은 PC 창에서만: 원격·직원 도구 호출은 pc-only, 원격 차단표·직원 도구 제외표에 등록', async () => {
  const s = setup()
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: skillFolder('remote-grant') })
  assert.equal(await code(() => runAsRemote(() => s.imp.grantSkillImport({ importId: r.importId, names: ['remote-grant'], acknowledgedRisks: true }))), 'pc-only')
  assert.equal(V2_METHODS.skillGrant.cls, 'P') // 폰(원격 v2)에서는 'PC에서만'
  assert.ok((OFFICE_METHODS as readonly string[]).includes('skillGrant'))
  assert.equal(SECRETARY_TOOLS.skillGrant.kind, 'exclude')
  assert.deepEqual(tree(s.home), [])
})

// ── 2·3) 직원 범위(실행 시점)·항상 물어보기(실행 전 훅) ──
class FakeClaude extends ClaudeRuntime {
  starts: RuntimeStartOpts[] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(opts: RuntimeStartOpts) {
    this.starts.push(opts)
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
class FakeCodex extends CodexRuntime {
  starts: RuntimeStartOpts[] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(opts: RuntimeStartOpts) {
    this.starts.push(opts)
    this.open = true
  }
  override send() {}
  override close() {
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
}
type OfficeT = InstanceType<typeof Office>
let office: OfficeT
let lastRuntime: (FakeClaude | FakeCodex) | null = null
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({ makeRuntime: (provider, onEvent) => (lastRuntime = provider === 'codex' ? new FakeCodex(onEvent) : new FakeClaude(onEvent)), isNetBack: async () => true })
  office.start()
})
afterEach(async () => {
  office.stop()
  await wait(80)
  await flush()
})
async function hireAndOpen(name: string, provider: 'claude' | 'codex' = 'claude') {
  const s = office.hire({ name, role: '개발', avatar: 0, provider, model: provider === 'codex' ? 'gpt-5.5' : 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null })
  const rt = lastRuntime!
  office.setEquipment(s.id, { mcpServers: ['linear'], skills: 'all', allowedTools: ['linear', 'mcp__linear__create_issue'], disallowedTools: [], monthlyBudgetUsd: 0 })
  await wait(80)
  const card = office.createTask({ title: '이슈 만들기', detail: '', teamId: null })
  office.assignTask(card.id, s.id)
  await flush()
  return { id: s.id, rt, opts: () => rt.starts[rt.starts.length - 1] }
}
const setMeta = (m: Record<string, unknown>) => db.saveServiceMeta(JSON.stringify(m))
const meta = (scope: 'all' | string[], confirm: boolean) => ({ linear: { scope, confirmBeforeWrite: confirm, readOnly: false, connectedAt: 1 } })
const pending = async (p: Promise<unknown>) => (await Promise.race([p.then(() => 'settled'), wait(60).then(() => 'pending')])) as 'settled' | 'pending'

test('[2] 도구를 부르는 순간 현재 범위를 다시 본다: 범위를 줄이면 열린 세션에서도 거절', async () => {
  const a = await hireAndOpen('김범위')
  setMeta(meta([a.id], false))
  const o = a.opts()
  assert.equal(o.onToolUse('mcp__linear__create_issue', {}, false), null) // 범위 안: 통과
  assert.deepEqual(await o.canUseTool('mcp__linear__create_issue', {}, new AbortController().signal), { behavior: 'allow' })
  setMeta(meta(['someone-else'], false)) // 열린 세션을 그대로 두고 범위만 줄인다
  const verdict = o.onToolUse('mcp__linear__create_issue', {}, false)
  assert.ok(verdict && 'deny' in verdict)
  const d = await o.canUseTool('mcp__linear__create_issue', {}, new AbortController().signal)
  assert.equal(d.behavior, 'deny')
  // 서비스가 아닌 도구는 영향 없음
  assert.equal(o.onToolUse('mcp__other__thing', {}, false), null)
})
test('[2] GPT 직원도 같은 검사를 받는다 (같은 이름이 Codex 설정에 있을 때 범위 밖이면 끄는 설정을 만든다)', async () => {
  const c = await hireAndOpen('박코덱스', 'codex')
  setMeta(meta(['someone-else'], false))
  const o = c.opts()
  const verdict = o.onToolUse('mcp__linear__create_issue', {}, false)
  assert.ok(verdict && 'deny' in verdict)
  // 지급 제외된 서비스: 세션에 넘기는 MCP 목록에 없다
  assert.equal(Object.hasOwn(o.mcpServers, 'linear'), false)
  // Codex 설정에 같은 이름이 있어도 끄는 인자가 생긴다
  const { codexMcpConfig, codexDisabledMcp } = await import('../src/main/ai/codexMcp.ts')
  const { serviceById } = await import('../src/shared/serviceCatalog.ts')
  const isSvc = (n: string) => serviceById(n) !== undefined
  // 장비로 골랐지만 범위 밖이라 지급에서 빠진 서비스(linear)는 끄고, 직접 쓰는 Codex 전용 MCP(mine)는 그대로 둔다
  const off = codexDisabledMcp(['linear', 'mine', 'unselected'], ['linear', 'mine'], {}, isSvc)
  assert.deepEqual(off, ['linear', 'unselected'])
  assert.deepEqual(codexDisabledMcp(['linear'], ['linear'], { linear: {} }, isSvc), []) // 범위 안이면 지급된 설정을 쓴다
  const cfg = codexMcpConfig({}, off)
  assert.ok(cfg.args.join(' ').includes('mcp_servers.linear'))
  assert.ok(cfg.args.join(' ').includes('enabled=false') || cfg.args.join(' ').includes('enabled = false'))
})
test('[3] 항상 물어보기: 허용 목록에 있어도 실행 전 훅이 ask를 내고, 결재 판단도 묻는다', async () => {
  const a = await hireAndOpen('이물어')
  setMeta(meta('all', true))
  const o = a.opts()
  assert.deepEqual(o.onToolUse('mcp__linear__create_issue', {}, false), { ask: true }) // 장비 allowedTools에 넣어 둔 도구인데도
  assert.equal(await pending(o.canUseTool('mcp__linear__create_issue', {}, new AbortController().signal)), 'pending') // 결재함으로 올라가 기다림
  setMeta(meta('all', false))
  assert.equal(o.onToolUse('mcp__linear__create_issue', {}, false), null) // 끄면 허용 규칙대로
  assert.deepEqual(await o.canUseTool('mcp__linear__create_issue', {}, new AbortController().signal), { behavior: 'allow' })
})
test('[3] Claude 어댑터: 실행 전 훅의 ask는 허용 규칙보다 앞선 permissionDecision ask로 전달된다', () => {
  const body = fs.readFileSync(new URL('../src/main/ai/claude.ts', import.meta.url), 'utf8')
  assert.match(body, /PreToolUse/)
  assert.match(body, /'ask' in verdict\) return \{ hookSpecificOutput: \{ hookEventName: 'PreToolUse', permissionDecision: 'ask' \}/)
})

// ── 4) 서비스 점검: 본문까지 읽는다 ──
test('[4] readInitializeReply: result만 성공, error·빈 본문·다른 id는 실패 (JSON·이벤트 스트림 모두)', () => {
  assert.equal(readInitializeReply('{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-03-26","capabilities":{}}}'), 'ok')
  assert.equal(readInitializeReply('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"capabilities":{}}}\n\n'), 'ok')
  assert.equal(readInitializeReply('{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"nope"}}'), 'error')
  assert.equal(readInitializeReply('{"jsonrpc":"2.0","id":1,"error":{"code":-32601,"message":"x"}}'), 'method-not-found')
  assert.equal(readInitializeReply('data: {"jsonrpc":"2.0","id":1,"error":{"code":-1}}\n'), 'error')
  assert.equal(readInitializeReply(''), 'invalid')
  assert.equal(readInitializeReply('<html>ok</html>'), 'invalid')
  assert.equal(readInitializeReply('{"jsonrpc":"2.0","id":2,"result":{}}'), 'invalid')
})
test('[4] 200 응답이어도 JSON-RPC error면 실패, initialize 결과가 있어야 성공', async () => {
  const body = (b: string) => (async () => new Response(b, { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch
  const cfg = { type: 'http' as const, url: 'https://svc.example/mcp' }
  const ok = await probeHttp(cfg, body('{"jsonrpc":"2.0","id":1,"result":{"capabilities":{}}}'))
  assert.equal(faultOfProbe(ok), null)
  const err = await probeHttp(cfg, body('{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"unauthorized"}}'))
  assert.equal(faultOfProbe(err), 'server')
  assert.equal(faultOfProbe(await probeHttp(cfg, body(''))), 'server')
  assert.equal(faultOfProbe(await probeHttp(cfg, body('<html>login</html>'))), 'server')
  assert.equal(faultOfProbe({ kind: 'status', status: 200 }), 'server') // 본문을 안 읽은 200은 성공으로 안 본다
  // 연결 화면에서도 오류 상태로 표시
  const store = { list: [] as CustomMcp[], meta: null as string | null }
  const deps: ServiceDeps = { loadList: () => store.list, saveList: (l) => void (store.list = l), loadMeta: () => store.meta, saveMeta: (j) => void (store.meta = j), probe: (c) => probeHttp(c, body('{"jsonrpc":"2.0","id":1,"error":{"code":-1}}')), now: () => 1 }
  const api = createServiceConnect(deps)
  await api.connectService({ id: 'linear', token: 'k', scope: 'all', confirmBeforeWrite: true })
  assert.deepEqual({ ok: (await api.checkService('linear')).ok }, { ok: false })
})

// ── 5) 깨진 XML ──
test('[5] xmlProblem: 닫는 태그 없음·어긋남·뿌리 둘·따옴표 깨짐은 문제, 정상은 통과', () => {
  assert.equal(xmlProblem('<?xml version="1.0"?><w:document xmlns:w="x"><w:body><w:p><w:t>안녕</w:t></w:p></w:body></w:document>'), null)
  assert.equal(xmlProblem('<a x="1"><b/><!-- c --><![CDATA[<z>]]></a>'), null)
  assert.ok(xmlProblem('<a><b></a>'))
  assert.ok(xmlProblem('<a><b>'))
  assert.ok(xmlProblem('<a></a><b></b>'))
  assert.ok(xmlProblem('<a x="1></a>'))
  assert.ok(xmlProblem('<a>text'))
  assert.ok(xmlProblem('plain text'))
  assert.equal(xmlProblem('<a><b>', true), null) // 상한에서 잘린 앞부분은 열려 있어도 허용
  assert.ok(xmlProblem('<a><b></a>', true)) // 이미 어긋났으면 잘렸어도 문제
})
test('[5] 앞부분만 멀쩡하고 뒤가 깨진 문서는 변환 실패(broken)', async () => {
  const d = mk()
  const w = (name: string, b: Buffer) => {
    const p = path.join(d, name)
    fs.writeFileSync(p, b)
    return p
  }
  const head = '<?xml version="1.0"?><w:document xmlns:w="x"><w:body><w:p><w:r><w:t>안녕</w:t></w:r></w:p>'
  assert.deepEqual(await previewDocument(w('cut.docx', zip({ 'word/document.xml': head }))), { ok: false, reason: 'broken' }) // 닫는 태그 없음
  assert.deepEqual(await previewDocument(w('bad.docx', zip({ 'word/document.xml': head + '</w:body></w:wrong>' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(w('cut.pptx', zip({ 'ppt/slides/slide1.xml': '<p:sld xmlns:p="x"><p:cSld><p:spTree>' }))), { ok: false, reason: 'broken' })
  assert.equal((await previewDocument(w('ok.docx', zip({ 'word/document.xml': head + '</w:body></w:document>' })))).ok, true)
})

// ── 6) 포트 유지 ──
test('[6] 링크의 포트: 처음 주소·이동 주소 모두 포트를 그대로 접속한다 / 다른 포트는 공식 주소가 아니다', async () => {
  const seen: string[] = []
  const server = http.createServer((req, res) => {
    seen.push(req.url ?? '')
    res.statusCode = 404
    res.end()
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as { port: number }).port
  // 요청이 어느 주소로 가는지를 가짜 fetch로 기록 — 처음 주소의 포트가 그대로 전달돼야 한다
  const urls: string[] = []
  const fetchFn = async (u: string) => {
    urls.push(u)
    return urls.length === 1 ? new Response(null, { status: 302, headers: { location: `https://cdn.example.org:8443/b.zip` } }) : new Response(null, { status: 404 })
  }
  const imp = createSkillImporter({ home: mk(), tmpdir: mk(), fetch: fetchFn, resolveHost: async () => ['8.8.8.8'] })
  await code(() => imp.prepareSkillImport({ kind: 'link', url: 'https://example.org:9443/a.zip' }))
  assert.deepEqual(urls, ['https://example.org:9443/a.zip', 'https://cdn.example.org:8443/b.zip'])
  // 기본 접속 함수(검사한 IP로 접속)도 포트를 쓴다: 로컬 포트에 TLS가 아니라서 실패하지만, 포트가 맞아야 서버에 닿는다
  const imp2 = createSkillImporter({ home: mk(), tmpdir: mk(), resolveHost: async () => ['127.0.0.1'] })
  // 내부 주소로 풀리면 아예 막힘 — 접속 시도가 없어야 한다
  assert.equal(await code(() => imp2.prepareSkillImport({ kind: 'link', url: `https://example.org:${port}/a.zip` })), 'bad-source')
  assert.deepEqual(seen, [])
  server.close()
  assert.match(fs.readFileSync(new URL('../src/main/skillImport.ts', import.meta.url), 'utf8'), /port: u\.port \? Number\(u\.port\) : 443/) // 검사한 IP로 접속할 때도 포트 유지
  // 공식 주소 판정은 포트가 없을 때만
  const pr = createSkillImporter({ home: mk(), tmpdir: mk(), fetch: (async () => new Response(null, { status: 404 })) as never, resolveHost: async () => ['8.8.8.8'] })
  assert.equal(await code(() => pr.prepareSkillImport({ kind: 'link', url: 'https://github.com:8443/o/r' })), 'not-found')
  assert.equal(resolveGithubZip(new URL('https://github.com:8443/o/r')), null)
  assert.ok(resolveGithubZip(new URL('https://github.com/o/r')))
})

// ── 7) 저장된 키를 둔 채 범위만 바꿀 때도 평문 재저장 금지 ──
test('[7] 키 유지 재연결·다른 저장 경로도 서비스 키가 든 목록은 암호화를 요구한다', async () => {
  const store = { list: [] as CustomMcp[], meta: null as string | null }
  const calls: (boolean | undefined)[] = []
  const deps: ServiceDeps = {
    loadList: () => store.list,
    saveList: (l, o) => {
      calls.push(o?.requireEncrypted)
      store.list = l
    },
    loadMeta: () => store.meta,
    saveMeta: (j) => void (store.meta = j),
    probe: async () => ({ kind: 'status', status: 200, rpc: 'ok' as const }),
    now: () => 1,
  }
  const api = createServiceConnect(deps)
  await api.connectService({ id: 'linear', token: 'SECRET', scope: 'all', confirmBeforeWrite: true })
  await api.connectService({ id: 'linear', scope: ['a'], confirmBeforeWrite: true }) // 키 없이 범위만 바꿈 — 저장된 키 유지
  assert.deepEqual(calls, [true, true])
  assert.ok(JSON.stringify(store.list).includes('SECRET')) // 키는 그대로
  // 저장소 쪽(equipment.saveCustomMcpList)도 같은 규칙인지 소스에서 확인
  const body = fs.readFileSync(new URL('../src/main/equipment.ts', import.meta.url), 'utf8')
  assert.match(body, /holdsServiceKey/)
  assert.match(body, /opts\.requireEncrypted \|\| holdsServiceKey/)
})
