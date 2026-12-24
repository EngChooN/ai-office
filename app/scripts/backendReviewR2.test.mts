// 한리뷰 Round 2 백엔드 수정 9건의 재현 시험 — 설치 승인 표·서비스 권한·내부망·문서 경계·오류 출력·점검 구분·깨진 문서·키 보관·임시 폴더 정리
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { test } from 'node:test'
import { createSkillImporter, sweepImportTmp } from '../src/main/skillImport.ts'
import { runAsRemote } from '../src/main/remoteContext.ts'
import { createServiceConnect, faultOfStatus, serviceAccess, serviceOfTool, type ServiceDeps } from '../src/main/serviceConnect.ts'
import { SecretVaultError, sealMcpRaw, sealMcpRawStrict, type SecretBox } from '../src/main/mcpSecret.ts'
import { previewDocument, realPathInside } from '../src/main/docPreview.ts'
import { InvalidArgsError } from '../src/shared/errors.ts'
import { StderrRing, faultInfoOf } from '../src/shared/faultTriage.ts'
import { isPrivateHost } from '../src/shared/skillImport.ts'
import type { CustomMcp } from '../src/shared/customMcp.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { LANGS } from '../src/shared/i18n/index.ts'

const mk = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rf-test-')))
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

function makeSkillFolder(files: Record<string, string>) {
  const dir = mk()
  for (const [n, c] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true })
    fs.writeFileSync(path.join(dir, n), c)
  }
  return dir
}
/** 승인(grant)을 거쳐 1회용 표를 받는다 — 준비(prepare)는 표를 주지 않는다 */
const tk = (s: { imp: ReturnType<typeof createSkillImporter> }, r: { importId: string }, names: string[], ack = false) => s.imp.grantSkillImport({ importId: r.importId, names, acknowledgedRisks: ack }).approvalTicket
function setup(clock = { t: 1_000_000 }) {
  const home = mk()
  const tmp = mk()
  const imp = createSkillImporter({ home, tmpdir: tmp, now: () => clock.t })
  return { home, tmp, imp, clock }
}

// ── 1) 설치 승인 우회 ──
test('[1] 승인 표 없이는 설치되지 않는다 (빨간 항목 포함) — 위험 체크는 승인 통로에서만 받는다', async () => {
  const s = setup()
  const src = makeSkillFolder({ 'SKILL.md': SKILL('risky'), 'run.sh': '#!/bin/sh\necho hi\n' })
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: src })
  assert.equal(r.skills[0].level, 'red')
  assert.equal((r as { approvalTicket?: string }).approvalTicket, undefined) // 준비는 표를 주지 않는다
  const base = { importId: r.importId, names: ['risky'], scope: 'user' as const, acknowledgedRisks: true, onExists: 'skip' as const }
  assert.equal(await code(() => s.imp.approveSkillImport(base)), 'ticket-invalid') // 표 없음 (설치 요청의 체크 값은 무시)
  assert.equal(await code(() => s.imp.approveSkillImport({ ...base, approvalTicket: 'x'.repeat(48) })), 'ticket-invalid') // 틀린 표
  assert.equal(await code(() => tk(s, r, ['risky'], false)), 'needs-acknowledge')
  assert.deepEqual(tree(s.home), [])
  const out = s.imp.approveSkillImport({ ...base, approvalTicket: tk(s, r, ['risky'], true) })
  assert.equal(out.installed.length, 1)
  const tag = JSON.parse(fs.readFileSync(path.join(s.home, '.claude', 'skills', 'risky', '.ai-office-import.json'), 'utf8').toString())
  assert.equal(tag.acknowledged, true) // 체크 여부가 설치 기록에 남는다
})
test('[1] 표는 1회용: 설치 뒤 같은 표로 다시 못 쓴다 / 10분 지나면 만료', async () => {
  const s = setup()
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: makeSkillFolder({ 'SKILL.md': SKILL('plain-one') }) })
  const req = { importId: r.importId, approvalTicket: tk(s, r, ['plain-one']), names: ['plain-one'], scope: 'user' as const, onExists: 'skip' as const }
  s.imp.approveSkillImport(req)
  assert.equal(await code(() => s.imp.approveSkillImport(req)), 'unknown-import')
  const r2 = await s.imp.prepareSkillImport({ kind: 'folder', path: makeSkillFolder({ 'SKILL.md': SKILL('late-one') }) })
  const late = tk(s, r2, ['late-one'])
  s.clock.t += 11 * 60 * 1000
  assert.equal(await code(() => s.imp.approveSkillImport({ ...req, importId: r2.importId, approvalTicket: late, names: ['late-one'] })), 'ticket-invalid')
  assert.equal(fs.existsSync(path.join(s.home, '.claude', 'skills', 'late-one')), false)
})
test('[1] 준비 뒤 임시 폴더 내용을 바꾸면 표가 무효가 되고 가져오기를 버린다', async () => {
  const s = setup()
  const r = await s.imp.prepareSkillImport({ kind: 'folder', path: makeSkillFolder({ 'SKILL.md': SKILL('swap-one') }) })
  const ticket = tk(s, r, ['swap-one'])
  const staged = tree(s.tmp).find((f) => f.endsWith('SKILL.md'))!
  fs.appendFileSync(path.join(s.tmp, staged), '\nrm -rf ~\n')
  const req = { importId: r.importId, approvalTicket: ticket, names: ['swap-one'], scope: 'user' as const, onExists: 'skip' as const }
  assert.equal(await code(() => s.imp.approveSkillImport(req)), 'ticket-invalid')
  assert.deepEqual(tree(s.home), [])
  assert.equal(await code(() => s.imp.approveSkillImport(req)), 'unknown-import')
})
test('[1] 원격(폰)·직원 도구 경로(runAsRemote)에서는 승인도 설치도 안 된다', async () => {
  const s = setup()
  const src = makeSkillFolder({ 'SKILL.md': SKILL('remote-one') })
  const remotePrep = await runAsRemote(() => s.imp.prepareSkillImport({ kind: 'folder', path: src }))
  assert.equal(await code(() => runAsRemote(() => s.imp.grantSkillImport({ importId: remotePrep.importId, names: ['remote-one'], acknowledgedRisks: true }))), 'pc-only')
  assert.equal(await code(() => s.imp.approveSkillImport({ importId: remotePrep.importId, names: ['remote-one'], scope: 'user', acknowledgedRisks: true, onExists: 'skip' })), 'ticket-invalid')
  // PC에서 받은 표를 가지고 있어도 원격 호출이면 설치가 막힌다
  const pc = await s.imp.prepareSkillImport({ kind: 'folder', path: src })
  const ticket = tk(s, pc, ['remote-one'])
  assert.equal(await code(() => runAsRemote(() => s.imp.approveSkillImport({ importId: pc.importId, approvalTicket: ticket, names: ['remote-one'], scope: 'user', acknowledgedRisks: true, onExists: 'skip' }))), 'pc-only')
  assert.deepEqual(tree(s.home), [])
})

// ── 2) 서비스 권한 설정 적용 ──
test('[2] serviceAccess: 고른 직원만 허용, 범위 밖은 지급 안 함, 보내기 전 확인 표시', () => {
  const meta = JSON.stringify({ slack: { scope: ['s1'], confirmBeforeWrite: true }, github: { scope: 'all', confirmBeforeWrite: false } })
  assert.deepEqual(serviceAccess(meta, 'slack', 's1'), { allowed: true, confirm: true })
  assert.deepEqual(serviceAccess(meta, 'slack', 's2'), { allowed: false, confirm: true, reason: 'scope' })
  assert.deepEqual(serviceAccess(meta, 'github', 'anyone'), { allowed: true, confirm: false })
  assert.deepEqual(serviceAccess(meta, 'notion', 's2'), { allowed: false, confirm: false, reason: 'disconnected' }) // R4: 기록 없는 카탈로그 서비스는 허용이 아니라 거절
  assert.deepEqual(serviceAccess('{bad', 'slack', 's1'), { allowed: false, confirm: false, reason: 'disconnected' })
  assert.deepEqual(serviceAccess(meta, '__proto__', 's1'), { allowed: false, confirm: false, reason: 'disconnected' })
})
test('[2] serviceOfTool: 서비스 도구 이름만 서비스로 본다', () => {
  assert.equal(serviceOfTool('mcp__slack__post_message'), 'slack')
  assert.equal(serviceOfTool('mcp__google-drive__read'), 'google-drive')
  assert.equal(serviceOfTool('mcp__office__add_task'), null)
  assert.equal(serviceOfTool('Bash'), null)
})
test('[2] 연결 화면에서 저장한 범위가 serviceAccess로 그대로 읽힌다', async () => {
  const store = { list: [] as CustomMcp[], meta: null as string | null }
  const api = createServiceConnect({ loadList: () => store.list, saveList: (l) => void (store.list = l), loadMeta: () => store.meta, saveMeta: (j) => void (store.meta = j), probe: async () => ({ kind: 'status', status: 200, rpc: 'ok' as const }), now: () => 1 })
  await api.connectService({ id: 'linear', token: 'k', scope: ['staff-a'], confirmBeforeWrite: true })
  assert.deepEqual(serviceAccess(store.meta, 'linear', 'staff-a'), { allowed: true, confirm: true })
  assert.equal(serviceAccess(store.meta, 'linear', 'staff-b').allowed, false)
})

// ── 3) 내부망 내려받기 ──
test('[3] isPrivateHost: 사설·루프백·링크로컬·IPv4를 감싼 IPv6', () => {
  for (const h of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', '::', '[::1]', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a00:1', '::ffff:169.254.169.254', '64:ff9b::7f00:1', '::127.0.0.1', 'localhost', 'a.internal', 'ff02::1', 'not:valid:::'])
    assert.equal(isPrivateHost(h), true, h)
  for (const h of ['140.82.112.3', '8.8.8.8', 'github.com', '2606:4700:4700::1111', '::ffff:8.8.8.8', '172.32.0.1'])
    assert.equal(isPrivateHost(h), false, h)
})
test('[3] 이름 풀이 결과가 내부 주소면 접속하지 않는다 (이동 주소마다 다시 검사)', async () => {
  const s = setup()
  let fetched = 0
  const fetchFn = async () => {
    fetched++
    return new Response(null, { status: 302, headers: { location: 'https://rebind.example.org/a.zip' } })
  }
  const resolver = (map: Record<string, string[]>) => async (h: string) => map[h] ?? ['8.8.8.8']
  const link = { kind: 'link' as const, url: 'https://example.org/pack.zip' }
  // 처음 주소가 내부 주소로 풀림 → 요청 자체를 안 함
  const a = createSkillImporter({ home: s.home, tmpdir: s.tmp, fetch: fetchFn, resolveHost: resolver({ 'example.org': ['10.0.0.5'] }) })
  assert.equal(await code(() => a.prepareSkillImport(link)), 'bad-source')
  assert.equal(fetched, 0)
  // 여러 주소 중 하나만 내부여도 거부 / IPv4를 감싼 IPv6도 거부
  for (const bad of [['8.8.8.8', '127.0.0.1'], ['::ffff:10.0.0.1'], ['fe80::1']]) {
    const b = createSkillImporter({ home: s.home, tmpdir: s.tmp, fetch: fetchFn, resolveHost: resolver({ 'example.org': bad }) })
    assert.equal(await code(() => b.prepareSkillImport(link)), 'bad-source', bad.join())
  }
  // 이동 주소가 내부 주소로 풀림 → 두 번째 요청 전에 거부
  fetched = 0
  const c = createSkillImporter({ home: s.home, tmpdir: s.tmp, fetch: fetchFn, resolveHost: resolver({ 'rebind.example.org': ['192.168.0.9'] }) })
  assert.equal(await code(() => c.prepareSkillImport(link)), 'bad-source')
  assert.equal(fetched, 1)
  assert.deepEqual(tree(s.tmp), [])
})

// ── 4) 문서 읽기 경계 ──
test('[4] realPathInside: 저장소 밖을 가리키는 심볼릭 링크 거부, 안쪽·실제 파일은 통과', () => {
  const root = mk()
  const outside = mk()
  fs.writeFileSync(path.join(outside, 'secret.docx'), 'x')
  fs.writeFileSync(path.join(root, 'ok.docx'), 'x')
  fs.symlinkSync(path.join(outside, 'secret.docx'), path.join(root, 'link.docx'))
  fs.symlinkSync(outside, path.join(root, 'dirlink'))
  fs.symlinkSync(path.join(root, 'ok.docx'), path.join(root, 'inner.docx'))
  assert.equal(realPathInside(path.join(root, 'ok.docx'), [root]), path.join(root, 'ok.docx'))
  assert.equal(realPathInside(path.join(root, 'inner.docx'), [root]), path.join(root, 'ok.docx'))
  assert.equal(realPathInside(path.join(root, 'link.docx'), [root]), null)
  assert.equal(realPathInside(path.join(root, 'dirlink', 'secret.docx'), [root]), null)
  assert.equal(realPathInside(path.join(root, 'nope.docx'), [root]), null)
  assert.equal(realPathInside(path.join(root, '..', path.basename(outside), 'secret.docx'), [root]), null)
})
test('[4] previewDocument는 심볼릭 링크 경로를 읽지 않는다', async () => {
  const root = mk()
  fs.writeFileSync(path.join(root, 'a.docx'), 'x')
  fs.symlinkSync(path.join(root, 'a.docx'), path.join(root, 'b.docx'))
  assert.deepEqual(await previewDocument(path.join(root, 'b.docx')), { ok: false, reason: 'not-found' })
})

// ── 5) 오류 출력 보관 ──
test('[5] StderrRing: 줄 수와 별도로 전체 글자 수 상한 (긴 줄·줄바꿈 없는 출력 포함)', () => {
  const r = new StderrRing(20, 1000)
  for (let i = 0; i < 20; i++) r.push('x'.repeat(480) + '\n')
  assert.ok(r.tail().length <= 1000, String(r.tail().length))
  const r2 = new StderrRing(20, 1000)
  for (let i = 0; i < 2000; i++) r2.push('y'.repeat(1000)) // 줄바꿈이 영영 없는 출력
  assert.ok(r2.tail().length <= 1000)
  const d = new StderrRing()
  for (let i = 0; i < 20; i++) d.push('z'.repeat(500) + '\n')
  assert.ok(d.tail().length <= 8000)
  assert.ok(faultInfoOf({ exitCode: 1, stderrTail: 'q'.repeat(100_000) }).lastLines.length <= 8000)
})

// ── 6) 서비스 점검 ──
test('[6] 점검: 404·405·429를 성공으로 보지 않고 이유를 나눈다', () => {
  assert.equal(faultOfStatus(200), null)
  assert.equal(faultOfStatus(204), null)
  assert.equal(faultOfStatus(404), 'bad-url')
  assert.equal(faultOfStatus(405), 'bad-method')
  assert.equal(faultOfStatus(415), 'bad-method')
  assert.equal(faultOfStatus(429), 'rate-limit')
  assert.equal(faultOfStatus(401), 'login-expired')
  assert.equal(faultOfStatus(403), 'permission')
  assert.equal(faultOfStatus(502), 'server')
  assert.equal(faultOfStatus(302), 'bad-url')
  for (const k of ['badUrl', 'badMethod', 'rateLimit']) for (const l of LANGS) assert.ok((DICT as Record<string, Record<string, string>>)[`service.fault.${k}`]?.[l]?.trim(), `${k}:${l}`)
})
test('[6] 점검 응답이 404면 서비스는 오류 상태로 표시된다', async () => {
  const store = { list: [] as CustomMcp[], meta: null as string | null, status: 200 }
  const api = createServiceConnect({ loadList: () => store.list, saveList: (l) => void (store.list = l), loadMeta: () => store.meta, saveMeta: (j) => void (store.meta = j), probe: async () => ({ kind: 'status', status: store.status, rpc: 'ok' as const }), now: () => 1 })
  await api.connectService({ id: 'linear', token: 'k', scope: 'all', confirmBeforeWrite: true })
  for (const [status, fault] of [[404, 'bad-url'], [405, 'bad-method'], [429, 'rate-limit']] as const) {
    store.status = status
    assert.deepEqual(await api.checkService('linear'), { ok: false, fault, checkedAt: 1 })
    assert.equal(api.listServices().find((x) => x.def.id === 'linear')?.state, 'error')
  }
})

// ── 7) 깨진 문서 ──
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
test('[7] XML이 아닌 본문은 빈 성공이 아니라 변환 실패(broken)', async () => {
  const d = mk()
  const w = (name: string, b: Buffer) => {
    const p = path.join(d, name)
    fs.writeFileSync(p, b)
    return p
  }
  const good = '<?xml version="1.0"?><w:document xmlns:w="x"><w:body><w:p><w:r><w:t>안녕</w:t></w:r></w:p></w:body></w:document>'
  const ok = await previewDocument(w('good.docx', zip({ 'word/document.xml': good })))
  assert.equal(ok.ok, true)
  assert.deepEqual(await previewDocument(w('junk.docx', zip({ 'word/document.xml': 'this is not xml at all' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(w('bin.docx', zip({ 'word/document.xml': '\u0000\u0001\u0002binary' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(w('other.docx', zip({ 'word/document.xml': '<?xml version="1.0"?><root><a/></root>' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(w('junk.pptx', zip({ 'ppt/slides/slide1.xml': 'plain text, not xml' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(w('junk.xlsx', zip({ 'xl/workbook.xml': 'plain text' }))), { ok: false, reason: 'broken' })
})

// ── 8) 새 서비스 키 보관 ──
const box = (available: boolean, fail = false): SecretBox => ({
  available: () => available,
  encrypt: (t) => {
    if (fail) throw new Error('boom')
    return Buffer.from(`E:${t}`)
  },
  decrypt: (b) => b.toString().slice(2),
})
test('[8] 보관함을 못 쓰거나 암호화가 실패하면 새 키는 평문 저장 없이 멈춘다 (기존 MCP 동작은 그대로)', async () => {
  assert.throws(() => sealMcpRawStrict('{"k":1}', box(false), () => {}), SecretVaultError)
  assert.throws(() => sealMcpRawStrict('{"k":1}', box(true, true), () => {}), SecretVaultError)
  assert.ok(sealMcpRawStrict('{"k":1}', box(true), () => {}).startsWith('enc1:'))
  // 기존 경로: 여전히 평문으로 저장 (건드리지 않음)
  assert.equal(sealMcpRaw('{"k":1}', box(false), () => {}), '{"k":1}')
  assert.equal(sealMcpRaw('{"k":1}', box(true, true), () => {}), '{"k":1}')
  // 서비스 연결: 저장이 막히면 쉬운 안내 오류, 목록·부가 정보는 하나도 안 바뀐다
  const store = { list: [] as CustomMcp[], meta: null as string | null }
  const deps: ServiceDeps = {
    loadList: () => store.list,
    saveList: (l, o) => {
      if (o?.requireEncrypted) sealMcpRawStrict(JSON.stringify(l), box(false), () => {})
      store.list = l
    },
    loadMeta: () => store.meta,
    saveMeta: (j) => void (store.meta = j),
    probe: async () => ({ kind: 'status', status: 200, rpc: 'ok' as const }),
    now: () => 1,
  }
  const api = createServiceConnect(deps)
  const err = await api.connectService({ id: 'linear', token: 'SECRET-KEY', scope: 'all', confirmBeforeWrite: true }).then(() => null, (e: unknown) => e)
  assert.ok(err instanceof InvalidArgsError)
  assert.deepEqual(store.list, [])
  assert.equal(store.meta, null)
  assert.ok(!JSON.stringify(store).includes('SECRET-KEY'))
  for (const l of LANGS) assert.ok((DICT as Record<string, Record<string, string>>)['service.err.vault']?.[l]?.trim())
})

// ── 9) 남은 임시 폴더 정리 ──
test('[9] 앱 시작 정리: 한 시간 넘은 가져오기 임시 폴더만 지우고, 최근 것·다른 폴더는 둔다', () => {
  const base = mk()
  const old = path.join(base, 'ai-office-skill-import-old')
  const fresh = path.join(base, 'ai-office-skill-import-new')
  const other = path.join(base, 'something-else')
  for (const d of [old, fresh, other]) fs.mkdirSync(path.join(d, 'src'), { recursive: true })
  const past = new Date(Date.now() - 2 * 3600 * 1000)
  fs.utimesSync(old, past, past)
  fs.utimesSync(other, past, past)
  assert.equal(sweepImportTmp(base, Date.now()), 1)
  assert.equal(fs.existsSync(old), false)
  assert.equal(fs.existsSync(fresh), true)
  assert.equal(fs.existsSync(other), true)
  assert.equal(sweepImportTmp(path.join(base, 'missing'), Date.now()), 0)
})
