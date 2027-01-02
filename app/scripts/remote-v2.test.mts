// 원격 프로토콜 v2 (docs/specs/remote-protocol-v2.md): /v2/call · /v2/events(SSE) · /v2/attachments · /v2/files/{id}
// 실제 HTTPS 서버(127.0.0.1)와 가짜 사무실로 돌린다. v1 회귀는 remote.test.mts가 그대로 지킨다

import { fileNameOf } from '../src/main/peer/peerTransport.ts'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import https from 'node:https'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import tls from 'node:tls'
import zlib from 'node:zlib'
import { test } from 'node:test'
import { OFFICE_METHODS } from '../src/shared/officeApiShape.ts'
import type { Attachment } from '../src/shared/types.ts'
import { hashToken, newToken } from '../src/main/remote/auth.ts'
import { handleRequest } from '../src/main/remote/handler.ts'
import { AuthGuard } from '../src/main/remote/auth.ts'
import { DEFAULT_REMOTE_CONFIG, RemoteService, type RemoteConfig } from '../src/main/remote/service.ts'
import { MAX_CONNECTIONS_PER_ADDRESS } from '../src/main/remote/server.ts'
import { EventHub } from '../src/main/remote/events.ts'
import { checkArgs, handleV2Call, pickFields, PORT_CHANGE_NOTICE, stripAttachmentPaths, V2_CALL_BODY_MAX, V2_FIELDS, V2_METHODS, type V2CallDeps } from '../src/main/remote/v2.ts'
import type { V2Office } from '../src/main/remote/v2routes.ts'
import { REMOTE_MARK, remoteMarked, runAsRemote } from '../src/main/remoteContext.ts'
import { BlockedError, InvalidArgsError } from '../src/shared/errors.ts'
import { acceptHello, clampCompanyLevel, parseCapabilities, shapeFor } from '../src/main/remote/capabilities.ts'
import { COMPANY_LEVELS } from '../src/shared/officeLevel.ts'

const NOW = 1_800_000_000_000
const ATT_ID = '11111111-2222-4333-8444-555555555555'
const ATT: Attachment = { id: ATT_ID, name: 'a.png', path: '/Users/me/Library/attachments/x__a.png', mime: 'image/png', size: 3 }

// ── 분류표 ─────────────────────────────────────────────

test('분류표: OfficeApi 메서드와 빠짐없이 같은 이름 (더하거나 빠진 것 없음)', () => {
  assert.deepEqual(Object.keys(V2_METHODS).sort(), [...OFFICE_METHODS].sort())
  assert.equal(new Set(OFFICE_METHODS).size, OFFICE_METHODS.length)
  const count: Record<string, number> = {}
  for (const s of Object.values(V2_METHODS)) count[s.cls] = (count[s.cls] ?? 0) + 1
  // R +7: scheduleRuns·stopScheduleRun·demoDayPreview·nearestRecordDay·archiveLab·unarchiveLab·releasePlanHoldItem
  // R +4·P +4: requestRevision·ackScheduleResults·refineInstruction·layoutUndoInfo / layoutSave·layoutPreview·layoutApply·layoutUndo(PC 앞에서만)
  // P +1: openKnowledgeDoc(지식 연결 문서 열기)
  // R +1: quitPlan('이 방의 업무' [그만두기] — 폰에서도)
  // R +1: retryFailed(오류·한도로 멈춘 직원 [다시 맡기기] — 폰에서도)
  // R +1: moveTaskRequest(말풍선 아래 [바꾸기] 업무 요청 연결 고치기 — 폰에서도)
  // R +3: quitTask·quitTasks·reopenQuitTasks(일반 업무 [그만두기]·되돌리기 — 폰에서도)
  // 2.0 새 기능 4가지: R +10(고장 도우미 5·능력 목록 2·서비스 목록·점검·문서 미리보기), P +9(능력 가져오기·서비스 키 저장·문서 저장은 PC에서만)
  // P +1: revokeRemotePhone(연결된 휴대폰 한 대 끊기 — PC에서만)
  // R -1: setAutoApprove(자동 승인 기간 고르기 없앰 — 완전 자율만, 12-11)
  // R +1: findTaskReport(하위 업무 줄 '보고로 가기' — 폰에서도)
  // P +1: openTailscaleApp(Tailscale 앱 열기 — PC에서만)
  // P +2: peerHoldViewAsk·peerDecideView(다른 PC의 화면 보기 요청을 창 안에서 묻기 — PC에서만)
  // R +3: previewChatTarget·taskThread·taskThreadUnread(업무 대화방 — 보내기 전 '받는 업무' 묻기·업무별 글·안 읽은 수, 폰에서도)
  // R +3: cancelSent·secretaryCancelAsk·secretaryStop(보낸 말 취소·비서 중지 — 폰에서도)
  // R +1: stopAllWork(모든 일 멈추기 — 비서 카드, 폰에서도)
  // R +2: saveOffice3d·office3dGift(3D 사무실 꾸미기 저장·손님 선물)
  // P +1: setTrust(어디까지 맡길까요 — PC에서만)
  // R +2: office3dAlbum·saveOffice3dPhoto(3D 사무실 회사 앨범)
  // R +2: startGoal·editGoalStep(목표 고르기 — 폰에서도)
  // R +2: office3dPapers·editOffice3dNews(주간 신문)
  // R +1: draftTeam(말로 적어 팀·직원 초안 — 폰에서도)
  // R +3: draftProject·draftGuide·draftStaffChange(프로젝트·지침·직원 설정 초안 — 저장하지 않는다)
  // R +6: prepareTalks·talkTold·replyWord·careAct·officeStory·draftCompany(직원 대화·비서 챙기기·회사 차리기 — 폰에서도)
  assert.deepEqual(count, { R: 181, S: 19, P: 58, C: 2, U: 1 })
  // PC 전용은 모두 대신할 길(alternative)을 알려 준다
  for (const [name, s] of Object.entries(V2_METHODS)) if (s.cls === 'P') assert.ok(s.alternative, name)
})

test('인자 검사: 개수·자리별 타입, 선택 자리는 생략·null, 남는 인자는 거절', () => {
  assert.equal(checkArgs('s s a?', ['kim', '하이']), null)
  assert.equal(checkArgs('s s a?', ['kim', '하이', null]), null)
  assert.equal(checkArgs('s s a?', ['kim', 3]), 'args[1]')
  assert.equal(checkArgs('s s a?', ['kim']), 'args[1]')
  assert.equal(checkArgs('s', ['a', 'b']), 'args[1]')
  assert.equal(checkArgs('s s ~s', ['a', 'b', null]), null)
  assert.equal(checkArgs('S', [['a', 1]]), 'args[0]')
  assert.equal(checkArgs('o', [[]]), 'args[0]')
  assert.equal(checkArgs('n', [Infinity]), 'args[0]')
})

// ── /v2/call 처리 (서버 없이) ─────────────────────────────

function callDeps(over: Partial<V2CallDeps> = {}) {
  const calls: { method: string; args: unknown[] }[] = []
  const deps: V2CallDeps = {
    call: (method, args) => {
      calls.push({ method, args })
      if (method === 'remoteStatus') return { isEnabled: true }
      if (method === 'decide') return args[0] === 'live'
      if (method === 'instruct') return undefined
      if (method === 'getRecord') return { logs: [{ attachments: [ATT] }], manual: { path: '/Users/me/manuals/a.md' } }
      return { ok: method }
    },
    attachment: (id) => (id === ATT_ID ? ATT : null),
    manualPaths: async () => ['/Users/me/manuals/a.md'],
    currentPort: () => 47900,
    now: NOW,
    ...over,
  }
  return { deps, calls }
}

const call = (body: unknown, over: Partial<V2CallDeps> = {}) => {
  const d = callDeps(over)
  return handleV2Call(body, d.deps).then((r) => ({ ...r, calls: d.calls }))
}

test('pc_only: PC 전용 동작은 부르지 않고 422와 대신할 길', async () => {
  for (const [method, alternative] of [
    ['pickFolder', 'enter_path'],
    ['pickFiles', 'enter_path'],
    ['openAttachment', 'download_file'],
    ['resumeInTerminal', 'open_on_pc'],
    ['openClaudeLogin', 'open_on_pc'],
    ['openCodexLogin', 'open_on_pc'],
    ['remoteQr', 'open_on_pc'],
    ['revertWork', 'open_on_pc'],
    ['setHooksInstalled', 'open_on_pc'],
    ['setAskHookInstalled', 'open_on_pc'],
  ]) {
    const r = await call({ method, args: [] })
    assert.deepEqual([r.response.status, r.response.body.error, r.response.body.alternative, r.calls.length], [422, 'pc_only', alternative, 0], method)
  }
})

test('없는 메서드·이상한 본문·올리기 전용·인자 틀림', async () => {
  for (const method of ['nope', '__proto__', 'constructor', 'toString']) assert.equal((await call({ method })).response.body.error, 'unknown_method', method)
  assert.equal((await call({ method: 'snapshot', args: {} })).response.body.error, 'invalid_args')
  assert.equal((await call([])).response.body.error, 'invalid_request')
  assert.equal((await call({ method: 'snapshot', confirm: 'yes' })).response.body.error, 'invalid_request')
  assert.equal((await call({ method: 'saveAttachments', args: [[]] })).response.body.error, 'use_upload')
  const bad = await call({ method: 'instruct', args: ['kim', 5] })
  assert.deepEqual([bad.response.status, bad.response.body.error, bad.calls.length], [400, 'invalid_args', 0])
})

test('첨부: id만 믿고 저장소 값으로 바꾼다 — 폰이 보낸 경로는 버리고, 없는 id·UUID 아닌 id는 거절', async () => {
  const r = await call({ method: 'instruct', args: ['kim', '봐 줘', [{ id: ATT_ID, path: '/etc/passwd', name: 'x', size: 1 }]] })
  assert.equal(r.response.status, 200)
  assert.deepEqual(r.calls[0].args[2], [ATT])
  const task = await call({ method: 'createTask', args: [{ title: 't', attachments: [{ id: ATT_ID, path: '/etc/passwd' }] }] })
  assert.deepEqual((task.calls[0].args[0] as { attachments: unknown }).attachments, [ATT])
  for (const id of ['../../etc/passwd', '99999999-2222-4333-8444-555555555555']) {
    const no = await call({ method: 'instruct', args: ['kim', 'x', [{ id }]] })
    assert.deepEqual([no.response.status, no.response.body.error, no.calls.length], [400, 'invalid_attachment', 0], id)
  }
})

test('응답: 첨부의 PC 경로는 빼고, 매뉴얼 경로처럼 첨부가 아닌 path는 그대로', async () => {
  const r = await call({ method: 'getRecord', args: ['kim'] })
  const result = r.response.body.result as any
  assert.deepEqual(result.logs[0].attachments[0], { id: ATT_ID, name: 'a.png', mime: 'image/png', size: 3 })
  assert.equal(result.manual.path, '/Users/me/manuals/a.md')
  assert.deepEqual(stripAttachmentPaths([ATT]), [{ id: ATT_ID, name: 'a.png', mime: 'image/png', size: 3 }])
})

test('사무실 파일 폴더 밖: 매뉴얼은 지금 있는 매뉴얼 경로만 지우고 덮어쓴다', async () => {
  const del = await call({ method: 'deleteManual', args: ['/Users/me/.ssh/id_ed25519'] })
  assert.deepEqual([del.response.body.error, del.calls.length], ['invalid_args', 0])
  const save = await call({ method: 'saveManual', args: [{ title: 'x' }, '/etc/hosts'] })
  assert.deepEqual([save.response.body.error, save.calls.length], ['invalid_args', 0])
  assert.equal((await call({ method: 'deleteManual', args: ['/Users/me/manuals/a.md'] })).response.status, 200)
  // 새 매뉴얼(경로 없음)은 그대로 만든다
  assert.equal((await call({ method: 'saveManual', args: [{ title: 'x' }] })).response.status, 200)
  // 표시 이름·자동 이름 필드는 허용 목록을 통과해 office까지 전달된다
  const titled = await call({ method: 'saveManual', args: [{ name: '', title: '주간 보고', autoName: true, extra: 1 }] })
  assert.deepEqual(titled.calls[0].args[0], { name: '', title: '주간 보고', autoName: true })
})

test('연결이 끊기는 설정은 confirm이 있어야 하고, 응답을 보낸 뒤에 바꾼다', async () => {
  for (const body of [{ method: 'regenerateRemoteQr' }, { method: 'setRemoteEnabled', args: [false] }, { method: 'setRemoteEnabled', args: [true, 50000] }]) {
    const r = await call(body)
    assert.deepEqual([r.response.status, r.response.body.error, r.calls.length], [400, 'confirm_required', 0], body.method)
    const yes = await call({ ...body, confirm: true })
    assert.equal(yes.response.status, 200)
    assert.deepEqual(yes.calls.map((c) => c.method), ['remoteStatus'])
    assert.ok(yes.after)
  }
  // 같은 포트로 켜기는 끊기지 않으니 바로 처리한다
  const same = await call({ method: 'setRemoteEnabled', args: [true, 47900] })
  assert.deepEqual([same.response.status, same.after, same.calls.map((c) => c.method)], [200, undefined, ['setRemoteEnabled']])
})

test('처리 함수가 InvalidArgsError를 던지면 400 invalid_args (휴대폰에서 완전 자율 켜기, QA)', async () => {
  // office.setAutoFull과 같은 검증: 원격에서 켜기는 InvalidArgsError → 400 (500 아님)
  const setAutoFull = (isFull: unknown) => {
    if (isFull) throw new InvalidArgsError('PC에서만 켤 수 있어요')
    return { ok: true }
  }
  const bad = await call({ method: 'setAutoFull', args: [true] }, { call: (m, a) => (m === 'setAutoFull' ? setAutoFull((a as unknown[])[0]) : null) })
  assert.deepEqual([bad.response.status, bad.response.body.error], [400, 'invalid_args'])
  // 끄기는 정상 처리
  const ok = await call({ method: 'setAutoFull', args: [false] }, { call: (m, a) => (m === 'setAutoFull' ? setAutoFull((a as unknown[])[0]) : null) })
  assert.equal(ok.response.status, 200)
  // 일반 예외는 그대로 500 call_failed
  const boom = await call({ method: 'snapshot' }, { call: () => { throw new Error('boom') } })
  assert.deepEqual([boom.response.status, boom.response.body.error], [500, 'call_failed'])
})

test('결정: 이미 끝난 결정은 409, 실패는 경로·긴 토큰을 가린 첫 줄만, 오래 걸리면 504', async () => {
  assert.equal((await call({ method: 'decide', args: ['live', true] })).response.status, 200)
  assert.equal((await call({ method: 'decide', args: ['gone', true] })).response.body.error, 'already_decided')
  const failed = await call(
    { method: 'snapshot' },
    {
      call: () => {
        throw new Error(`열 수 없어요 /Users/me/secret/a.txt ${'x'.repeat(40)}\n    at stack`)
      },
    },
  )
  assert.equal(failed.response.status, 500)
  assert.equal(failed.response.body.message, '열 수 없어요 … …')
  const slow = await call({ method: 'snapshot' }, { call: () => new Promise(() => {}), timeoutMs: 20 })
  assert.deepEqual([slow.response.status, slow.response.body.error], [504, 'call_timeout'])
})

test('원격 표시: 원격 호출 안의 지시·결재 기록에만 📱 원격을 붙인다', () => {
  assert.equal(remoteMarked('instruction', '하이'), '하이')
  runAsRemote(() => {
    assert.equal(remoteMarked('instruction', '하이'), `${REMOTE_MARK} 하이`)
    assert.equal(remoteMarked('approval', '✅ 허용'), `${REMOTE_MARK} ✅ 허용`)
    // 직원이 남기는 기록과 이미 붙은 기록은 그대로
    assert.equal(remoteMarked('tool', 'Read'), 'Read')
    assert.equal(remoteMarked('instruction', `${REMOTE_MARK} 하이`), `${REMOTE_MARK} 하이`)
  })
})

// ── 실제 서버 ──────────────────────────────────────────

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => resolve(port))
    })
  })
}

type Res = { status: number; headers: Record<string, unknown>; text: string; body: any }

function req(port: number, opts: { method?: string; path: string; token?: string | null; headers?: Record<string, string | number>; body?: Buffer | string; chunked?: boolean }): Promise<Res> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string | number> = { ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}), ...opts.headers }
    const r = https.request({ host: '127.0.0.1', port, path: opts.path, method: opts.method ?? 'GET', rejectUnauthorized: false, agent: false, headers }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString()
        let body: any = null
        try {
          body = JSON.parse(text)
        } catch {}
        resolve({ status: res.statusCode ?? 0, headers: res.headers, text, body })
      })
    })
    r.on('error', reject)
    if (opts.body !== undefined) r.write(opts.body)
    r.end()
  })
}

const v2call = (port: number, token: string | null, body: unknown, headers: Record<string, string> = {}) =>
  req(port, { method: 'POST', path: '/v2/call', token, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })

type SseEvent = { id?: string; event: string; data: any }

/** SSE 연결: 받은 이벤트를 모으고, 조건이 맞을 때까지 기다릴 수 있다 */
function openSse(port: number, token: string | null, lastEventId?: string, extraHeaders: Record<string, string> = {}) {
  const events: SseEvent[] = []
  let status = 0
  let isClosed = false
  let buf = ''
  let error: any = null
  const r = https.get({ host: '127.0.0.1', port, path: '/v2/events', rejectUnauthorized: false, agent: false, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(lastEventId ? { 'Last-Event-ID': lastEventId } : {}), ...extraHeaders } }, (res) => {
    status = res.statusCode ?? 0
    res.setEncoding('utf8')
    res.on('data', (chunk: string) => {
      buf += chunk
      let at: number
      while ((at = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, at)
        buf = buf.slice(at + 2)
        const e: Partial<SseEvent> = {}
        for (const line of block.split('\n')) {
          if (line.startsWith('id: ')) e.id = line.slice(4)
          else if (line.startsWith('event: ')) e.event = line.slice(7)
          else if (line.startsWith('data: ')) e.data = JSON.parse(line.slice(6))
        }
        if (e.event) events.push(e as SseEvent)
        else if (status >= 400 && block.startsWith('{')) error = JSON.parse(block)
      }
      if (status >= 400) error ??= (() => {
        try {
          return JSON.parse(buf)
        } catch {
          return null
        }
      })()
    })
    res.on('end', () => (isClosed = true))
    res.on('close', () => (isClosed = true))
  })
  r.on('error', () => (isClosed = true))
  const until = async (cond: () => boolean, ms = 3000) => {
    const end = Date.now() + ms
    while (!cond()) {
      if (Date.now() > end) throw new Error(`SSE 기다리다 시간 초과: ${JSON.stringify(events.map((e) => e.event))}`)
      await new Promise((r) => setTimeout(r, 10))
    }
  }
  return { events, until, status: () => status, isClosed: () => isClosed, error: () => error, close: () => r.destroy() }
}

function makeV2Service(port: number, saved: Partial<RemoteConfig> = {}, over: Partial<V2Office> = {}) {
  const token = newToken()
  let config: RemoteConfig = { ...DEFAULT_REMOTE_CONFIG, port, tokenHash: hashToken(token), isTokenUsed: true, ...saved }
  let keys: { keyPem: string; certPem: string } | null = null
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-v2-'))
  const store = new Map<string, Attachment>()
  const calls: { method: string; args: unknown[]; isRemote: boolean }[] = []
  const office: V2Office = {
    call: (method, args) => {
      calls.push({ method, args, isRemote: remoteMarked('instruction', '') !== '' })
      if (method === 'snapshot') return { staff: [{ id: 'kim', name: '김기획' }], tasks: [] }
      if (method === 'listManuals') return []
      if (method === 'remoteStatus') return svc.status()
      if (method === 'instruct') return undefined
      return { called: method }
    },
    attachment: (id) => store.get(id) ?? null,
    attachmentsRoot: () => dir,
    saveUpload: (name, mime, data) => {
      const id = crypto.randomUUID()
      const file = path.join(dir, `${id}__${name.replace(/[/\\]/g, '_')}`)
      fs.writeFileSync(file, data)
      const a = { id, name, path: file, mime: mime || 'application/octet-stream', size: data.length }
      store.set(id, a)
      return a
    },
    ...over,
  }
  const svc = new RemoteService({
    office: { view: () => ({ staff: [], tasks: [] }), decide: () => true, answerQuestion: () => true, reviewPlan: () => true, instruct: () => {} },
    serverVersion: '0.9.0',
    loadConfig: () => config,
    saveConfig: (c) => (config = c),
    loadKeys: () => keys,
    saveKeys: (k) => (keys = k),
    alert: () => {},
    changed: () => {},
    upnp: null,
    listenHost: '127.0.0.1',
    v2: { ...office, call: (m, a) => runAsRemote(() => office.call(m, a)) },
  })
  const cleanup = async () => {
    await svc.disable()
    fs.rmSync(dir, { recursive: true, force: true })
  }
  return { svc, token, calls, store, dir, config: () => config, cleanup }
}

test('/v2/call: PC 화면과 같은 처리 함수를 원격 표시 안에서 부르고, pc_only·404·405·415', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const snap = await v2call(port, t.token, { method: 'snapshot', args: [] })
    assert.deepEqual([snap.status, snap.body.ok, snap.body.protocolVersion, snap.body.result.staff[0].id], [200, true, 2, 'kim'])
    const ins = await v2call(port, t.token, { method: 'instruct', args: ['kim', '휴대폰에서'] })
    assert.equal(ins.status, 200)
    assert.deepEqual(t.calls.at(-1), { method: 'instruct', args: ['kim', '휴대폰에서'], isRemote: true })
    const pc = await v2call(port, t.token, { method: 'pickFolder' })
    assert.deepEqual([pc.status, pc.body.error, pc.body.alternative], [422, 'pc_only', 'enter_path'])
    // 없앤 전체 기능 스위치는 이제 없는 메서드
    assert.equal((await v2call(port, t.token, { method: 'setRemoteFullAccess', args: [false] })).body.error, 'unknown_method')
    assert.equal((await req(port, { method: 'POST', path: '/v2/other', token: t.token, headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 404)
    assert.equal((await req(port, { path: '/v2/call', token: t.token })).status, 405)
    assert.equal((await req(port, { method: 'POST', path: '/v2/call', token: t.token, headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status, 415)
    assert.equal((await req(port, { method: 'POST', path: '/v2/call', token: t.token, headers: { 'Content-Type': 'application/json' }, body: '{' })).body.error, 'invalid_request')
  } finally {
    await t.cleanup()
  }
})

test('/v2/call: 같은 Idempotency-Key는 한 번만 처리하고 같은 응답, 다른 본문이면 400', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const body = { method: 'instruct', args: ['kim', '한 번만'] }
    const a = await v2call(port, t.token, body, { 'Idempotency-Key': 'k1' })
    const b = await v2call(port, t.token, body, { 'Idempotency-Key': 'k1' })
    assert.deepEqual([a.status, b.status], [200, 200])
    assert.equal(t.calls.filter((c) => c.method === 'instruct').length, 1)
    const other = await v2call(port, t.token, { ...body, args: ['kim', '다른 글'] }, { 'Idempotency-Key': 'k1' })
    assert.equal(other.status, 400)
    await v2call(port, t.token, body, { 'Idempotency-Key': 'k2' })
    assert.equal(t.calls.filter((c) => c.method === 'instruct').length, 2)
  } finally {
    await t.cleanup()
  }
})

test('/v2/events: hello → snapshot → remoteStatus, PC 이벤트를 그대로 보내고, 다시 붙으면 놓친 것을 따라잡는다', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const s = openSse(port, t.token)
    await s.until(() => s.events.length >= 3)
    assert.equal(s.status(), 200)
    assert.deepEqual(s.events.slice(0, 3).map((e) => e.event), ['hello', 'snapshot', 'remoteStatus'])
    const hello = s.events[0].data
    assert.equal(hello.protocolVersion, 2)
    assert.equal(s.events[1].data.staff[0].id, 'kim')

    t.svc.publish('log', { id: 1, staffId: 'kim', type: 'instruction', text: '하이', attachments: [ATT] })
    t.svc.publish('chat', { id: 2, text: '안녕' })
    t.svc.publish('focus', 'kim')
    await s.until(() => s.events.some((e) => e.event === 'focus'))
    const log = s.events.find((e) => e.event === 'log')!
    assert.match(log.id!, new RegExp(`^${hello.epoch}:\\d+$`))
    // 첨부의 PC 경로는 이벤트에서도 뺀다
    assert.deepEqual(log.data.attachments, [{ id: ATT_ID, name: 'a.png', mime: 'image/png', size: 3 }])
    // snapshot은 묶어서 마지막 값만
    t.svc.publish('snapshot', { n: 1 })
    t.svc.publish('snapshot', { n: 2 })
    await s.until(() => s.events.some((e) => e.event === 'snapshot' && e.data.n === 2))
    assert.deepEqual(s.events.filter((e) => e.event === 'snapshot').at(-1)!.data, { n: 2 })
    s.close()

    // 로그 이후를 놓친 상태로 다시 붙기 → chat·focus를 먼저 받는다
    const again = openSse(port, t.token, log.id)
    await again.until(() => again.events.some((e) => e.event === 'remoteStatus'))
    assert.deepEqual(again.events.slice(0, 3).map((e) => e.event), ['hello', 'chat', 'focus'])
    assert.equal(again.events[0].data.resync, false)
    // 모르는 epoch이면 resync
    const other = openSse(port, t.token, 'deadbeef:1')
    await other.until(() => other.events.length >= 1)
    assert.equal(other.events[0].data.resync, true)
    other.close()

    // 원격을 끄면 bye(remote_disabled)로 닫는다
    await t.svc.disable()
    await again.until(() => again.isClosed())
    assert.deepEqual(again.events.at(-1), { event: 'bye', data: { reason: 'remote_disabled' } })
  } finally {
    await t.cleanup()
  }
})

test('/v2/events: 인증 실패는 401, QR을 다시 만들어도 연결된 휴대폰은 다시 붙고, 그 휴대폰을 끊으면 bye(token_revoked)', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const none = openSse(port, null)
    await none.until(() => none.isClosed())
    assert.deepEqual([none.status(), none.events.length], [401, 0])
    const bad = openSse(port, newToken())
    await bad.until(() => bad.isClosed())
    assert.equal(bad.status(), 401)
    const s = openSse(port, t.token)
    await s.until(() => s.events.length >= 3)
    await t.svc.regenerate()
    // 서버가 다시 열리며 연결은 끊기지만 열쇠는 그대로다 — 다시 붙는다
    await s.until(() => s.isClosed())
    assert.equal(snapEvents(s, 'bye').some((e) => e.data.reason === 'token_revoked'), false)
    const again = openSse(port, t.token)
    await again.until(() => again.events.length >= 3)
    t.svc.revokePhoneSlot(t.svc.status().phones[0].id)
    await again.until(() => again.isClosed())
    assert.equal(again.events.at(-1)!.data.reason, 'token_revoked')
    // 옛 토큰으로는 다시 못 붙는다
    assert.equal((await v2call(port, t.token, { method: 'snapshot' })).body.error, 'token_revoked')
  } finally {
    await t.cleanup()
  }
})

test('결과물 받기: id·버전으로만, 저장소 밖·잘못된 id·5MB 초과는 거절, 항상 내려받기 형식', async () => {
  const port = await freePort()
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-art-'))
  const outside = path.join(os.tmpdir(), `office-art-out-${crypto.randomUUID()}.html`)
  fs.writeFileSync(outside, 'SECRET')
  const id = crypto.randomUUID()
  const f1 = path.join(root, 'a.html')
  fs.writeFileSync(f1, '<h1>안녕</h1>')
  const big = path.join(root, 'big.html')
  fs.writeFileSync(big, Buffer.alloc(5 * 1024 * 1024 + 1, 97))
  const link = path.join(root, 'link.html')
  fs.symlinkSync(outside, link)
  const one = { file: f1, name: '보고서.html', size: 13 }
  const bigId = crypto.randomUUID()
  const linkId = crypto.randomUUID()
  const files: Record<string, { file: string; name: string; size: number }> = {
    [`${id}:1`]: one,
    [`${id}:`]: one,
    [`${bigId}:`]: { file: big, name: 'big.html', size: 5 * 1024 * 1024 + 1 },
    [`${linkId}:`]: { file: link, name: 'link.html', size: 6 },
  }
  const t = makeV2Service(port, {}, { artifactFile: (i, v) => files[`${i}:${v ?? ''}`] ?? null })
  try {
    await t.svc.enable(port)
    const ok = await req(port, { path: `/v2/artifacts/${id}/1`, token: t.token })
    assert.deepEqual([ok.status, ok.text, ok.headers['x-content-type-options']], [200, '<h1>안녕</h1>', 'nosniff'])
    assert.match(String(ok.headers['content-type']), /^text\/plain/)
    assert.match(String(ok.headers['content-disposition']), /^attachment; filename\*=UTF-8''/)
    // 캐시: 버전 없는 주소(최신)는 저장 금지, 버전을 붙인 주소는 길게
    assert.equal(ok.headers['cache-control'], 'private, max-age=3600')
    const latest = await req(port, { path: `/v2/artifacts/${id}`, token: t.token })
    assert.deepEqual([latest.text, latest.headers['cache-control']], ['<h1>안녕</h1>', 'no-store'])
    for (const p of ['/v2/artifacts/..%2F..%2Fetc%2Fpasswd', '/v2/artifacts/%2Fetc%2Fpasswd', '/v2/artifacts/../../etc/passwd', `/v2/artifacts/${id}/0`]) {
      const r = await req(port, { path: p, token: t.token })
      assert.ok([400, 404].includes(r.status), `${p} → ${r.status}`)
      assert.ok(!r.text.includes('SECRET'))
    }
    assert.equal((await req(port, { path: `/v2/artifacts/${crypto.randomUUID()}`, token: t.token })).body.error, 'file_not_found')
    assert.equal((await req(port, { path: `/v2/artifacts/${id}/2`, token: t.token })).body.error, 'file_not_found')
    assert.equal((await req(port, { path: `/v2/artifacts/${bigId}`, token: t.token })).body.error, 'payload_too_large')
    // 목록에는 있지만 실제로는 밖을 가리키는 링크는 보내지 않는다
    const l = await req(port, { path: `/v2/artifacts/${linkId}`, token: t.token })
    assert.notEqual(l.status, 200)
    assert.ok(!l.text.includes('SECRET'))
    assert.equal((await req(port, { path: `/v2/artifacts/${id}` })).status, 401)
    assert.equal((await req(port, { method: 'POST', path: `/v2/artifacts/${id}`, token: t.token })).body.error, 'method_not_allowed')
  } finally {
    await t.cleanup()
    fs.rmSync(outside, { force: true })
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('첨부 올리기·받기: 201로 id를 주고(경로 없음), id로만 받는다 — 사무실 파일 폴더 밖 경로는 거절', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const data = Buffer.from('hello phone')
    const up = await req(port, { method: 'POST', path: '/v2/attachments', token: t.token, headers: { 'Content-Type': 'text/plain', 'Content-Length': data.length, 'X-File-Name': encodeURIComponent('메모.txt') }, body: data })
    assert.equal(up.status, 201)
    const a = up.body.attachment
    assert.deepEqual(Object.keys(a).sort(), ['id', 'mime', 'name', 'size'])
    assert.deepEqual([a.name, a.size], ['메모.txt', data.length])

    const got = await req(port, { path: `/v2/files/${a.id}`, token: t.token })
    assert.equal(got.headers['cache-control'], 'private, max-age=3600')
    assert.deepEqual([got.status, got.text, got.headers['x-content-type-options']], [200, 'hello phone', 'nosniff'])
    // 올린 첨부를 지시에 붙이면 저장소 값(PC 경로 포함)으로 바뀌어 처리 함수에 간다
    await v2call(port, t.token, { method: 'instruct', args: ['kim', '파일', [{ id: a.id }]] })
    assert.equal((t.calls.at(-1)!.args[2] as Attachment[])[0].path, t.store.get(a.id)!.path)

    for (const p of ['/v2/files/..%2F..%2Fetc%2Fpasswd', '/v2/files/%2Fetc%2Fpasswd', '/v2/files/../../etc/passwd', `/v2/files/${a.id}.txt`]) {
      const r = await req(port, { path: p, token: t.token })
      assert.ok([400, 404].includes(r.status), `${p} → ${r.status}`)
      assert.notEqual(r.text, 'hello phone')
    }
    assert.equal((await req(port, { path: `/v2/files/${crypto.randomUUID()}`, token: t.token })).body.error, 'file_not_found')
    assert.equal((await req(port, { path: `/v2/files/${a.id}` })).status, 401)
  } finally {
    await t.cleanup()
  }
})

test('첨부 받기: 화면에 바로 그리는 종류(PDF·그림·글)도 파일 이름을 싣는다 — 받는 쪽이 그 이름으로 저장한다', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    for (const [name, mime, how] of [['분기 보고서 (최종).pdf', 'application/pdf', 'inline'], ['화면.png', 'image/png', 'inline'], ['메모.txt', 'text/plain', 'inline'], ['표.xlsx', 'application/octet-stream', 'attachment']]) {
      const file = path.join(t.dir, `f-${crypto.randomUUID()}`)
      fs.writeFileSync(file, 'x')
      const id = crypto.randomUUID()
      t.store.set(id, { id, name, path: file, mime, size: 1 })
      const r = await req(port, { path: `/v2/files/${id}`, token: t.token })
      const header = String(r.headers['content-disposition'])
      assert.deepEqual([r.status, header.split(';')[0], fileNameOf(header)], [200, how, name])
    }
  } finally {
    await t.cleanup()
  }
})

test('첨부 올리기: 길이를 밝히지 않으면 411, 20MB를 넘으면 본문을 읽지 않고 413, GET은 405', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const chunked = await req(port, { method: 'POST', path: '/v2/attachments', token: t.token, headers: { 'Content-Type': 'text/plain', 'Transfer-Encoding': 'chunked' }, body: 'abc' })
    assert.deepEqual([chunked.status, chunked.body.error], [411, 'length_required'])
    const big = await req(port, { method: 'POST', path: '/v2/attachments', token: t.token, headers: { 'Content-Type': 'text/plain', 'Content-Length': 21 * 1024 * 1024 } })
    assert.deepEqual([big.status, big.body.error], [413, 'payload_too_large'])
    assert.equal((await req(port, { path: '/v2/attachments', token: t.token })).status, 405)
    assert.equal(t.store.size, 0)
  } finally {
    await t.cleanup()
  }
})

test('v1 회귀: v2 처리기가 붙어 있어도 v1 경로·판단 순서는 그대로', () => {
  const guard = new AuthGuard({ tokenHash: null, revoked: [] })
  const { token } = guard.rotate()
  const office = { view: () => ({ staff: [], tasks: [] }), decide: () => true, answerQuestion: () => true, reviewPlan: () => true, instruct: () => {} }
  const r = (url: string, method = 'GET') => handleRequest({ method, url, authorization: `Bearer ${token}`, ip: '203.0.113.7', body: null }, { guard, office, serverVersion: '0.9.0', now: NOW, isReady: true })
  assert.equal(r('/v1/status').status, 200)
  assert.equal(r('/v1/decisions').status, 200)
  assert.equal(r('/v1/status', 'POST').status, 405)
  assert.equal(r('/v1/nothing').status, 404)
  assert.equal(r('/v4/status').status, 426)
  // v2 경로를 v1 처리기로 보내도 v1 기능은 열리지 않는다
  assert.equal(r('/v2/call', 'GET').body.error, 'not_found')
  // 전체 기능 스위치는 없앴다 — 1.0.x·1.1 앱 호환을 위해 fullAccess는 항상 true
  assert.equal(r('/v1/status').body.fullAccess, true)
})

// ── 보안 리뷰(한리뷰) · QA 1.1 반영 ─────────────────────────

/** TLS로 머리만 보내고(본문 없이) 서버가 무엇을 하는지 본다 */
function rawTls(port: number, head: string, body?: Buffer): Promise<{ text: string; isClosed: boolean }> {
  return new Promise((resolve) => {
    const sock = tls.connect({ host: '127.0.0.1', port, rejectUnauthorized: false }, () => {
      sock.write(head)
      if (body) sock.write(body)
    })
    let text = ''
    sock.on('data', (c) => (text += c.toString()))
    sock.on('error', () => {})
    sock.on('close', () => resolve({ text, isClosed: true }))
    setTimeout(() => (sock.destroy(), resolve({ text, isClosed: false })), 3000).unref()
  })
}

test('M1: /v2/call은 본문보다 인증이 먼저 — 토큰 없이 1MB를 밝히면 본문을 읽지 않고 401 + 연결 닫기, 인증된 요청만 1MB까지', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    // 본문은 한 바이트도 보내지 않는다 — 서버가 본문을 기다리면 응답이 오지 않는다
    for (const auth of ['', 'Authorization: Bearer wrongwrongwrongwrongwrongwrongwrongwrong\r\n']) {
      const r = await rawTls(port, `POST /v2/call HTTP/1.1\r\nHost: x\r\n${auth}Content-Type: application/json\r\nContent-Length: ${V2_CALL_BODY_MAX}\r\n\r\n`)
      assert.match(r.text, /^HTTP\/1\.1 401/, auth || '토큰 없음')
      assert.match(r.text, /connection: close/i)
      assert.match(r.text, /"protocolVersion":2/)
      assert.equal(r.isClosed, true)
    }
    // 길이를 밝히지 않고 나눠 보내도 같다
    const chunked = await rawTls(port, 'POST /v2/call HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n')
    assert.match(chunked.text, /^HTTP\/1\.1 401/)
    assert.equal(chunked.isClosed, true)
    assert.equal(t.calls.length, 0)
    // 인증된 요청은 1MB 가까운 본문도 받는다, 넘으면 413(v2 본문)
    const big = await v2call(port, t.token, { method: 'instruct', args: ['kim', 'a'.repeat(V2_CALL_BODY_MAX - 200)] })
    assert.equal(big.status, 200)
    const over = await rawTls(port, `POST /v2/call HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${t.token}\r\nContent-Type: application/json\r\nContent-Length: ${V2_CALL_BODY_MAX + 1}\r\n\r\n`)
    assert.match(over.text, /^HTTP\/1\.1 413/)
    assert.match(over.text, /"protocolVersion":2/)
    // 앞단을 서버에서 한 번만 센다 — 요청 1번이 속도 제한 2번으로 세어지지 않는다(정상 응답이 이어서 온다)
    assert.equal((await v2call(port, t.token, { method: 'snapshot' })).status, 200)
  } finally {
    await t.cleanup()
  }
})

test('M2: 한 주소에서 SSE 2개를 연 채로 동시 호출 5개가 모두 200 (주소당 연결 8개)', async () => {
  assert.equal(MAX_CONNECTIONS_PER_ADDRESS, 8)
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const a = openSse(port, t.token)
    const b = openSse(port, t.token)
    await a.until(() => a.events.length >= 3)
    await b.until(() => b.events.length >= 3)
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => v2call(port, t.token, { method: 'instruct', args: ['kim', `동시 ${i}`] })))
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200, 200])
    assert.equal(a.isClosed() || b.isClosed(), false)
    a.close()
    b.close()
  } finally {
    await t.cleanup()
  }
})

test('L1: 파일 받기 — 폴더·지워진 파일·읽을 수 없는 파일은 404로 답하고 서버는 계속 돈다', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const put = (name: string, file: string) => {
      const id = crypto.randomUUID()
      t.store.set(id, { id, name, path: file, mime: 'text/plain', size: 1 })
      return id
    }
    const folder = put('폴더', t.dir)
    const gone = put('지운 파일', path.join(t.dir, 'gone.txt'))
    const lockedFile = path.join(t.dir, 'locked.txt')
    fs.writeFileSync(lockedFile, 'secret')
    fs.chmodSync(lockedFile, 0o000)
    const locked = put('못 읽는 파일', lockedFile)
    for (const id of [folder, gone, ...(process.getuid?.() === 0 || process.platform === 'win32' ? [] : [locked])]) {
      const r = await req(port, { path: `/v2/files/${id}`, token: t.token })
      assert.deepEqual([r.status, r.body?.error, r.body?.protocolVersion], [404, 'file_not_found', 2], id)
    }
    // 서버는 살아 있다
    assert.equal((await v2call(port, t.token, { method: 'snapshot' })).status, 200)
  } finally {
    await t.cleanup()
  }
})

test('첨부 받기: 실제 위치가 첨부 폴더 밖이면(링크·폴더 링크·바깥 경로) 404 — O_NOFOLLOW가 없는 윈도우에서도', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'office-v2-out-'))
  try {
    await t.svc.enable(port)
    const secret = path.join(outside, 'secret.txt')
    fs.writeFileSync(secret, 'secret')
    fs.symlinkSync(secret, path.join(t.dir, 'link.txt'))
    // 폴더 링크는 O_NOFOLLOW(마지막 조각만 봄)로 못 막는다 — 실제 위치 검사가 막는지 맥에서도 드러난다
    fs.symlinkSync(outside, path.join(t.dir, 'dirlink'), 'junction')
    fs.writeFileSync(path.join(t.dir, 'ok.txt'), 'ok')
    const get = (file: string) => {
      const id = crypto.randomUUID()
      t.store.set(id, { id, name: 'a.txt', path: file, mime: 'text/plain', size: 1 })
      return req(port, { path: `/v2/files/${id}`, token: t.token })
    }
    for (const file of [path.join(t.dir, 'link.txt'), path.join(t.dir, 'dirlink', 'secret.txt'), secret]) {
      const r = await get(file)
      assert.deepEqual([r.status, r.body?.error], [404, 'file_not_found'], file)
    }
    const ok = await get(path.join(t.dir, 'ok.txt'))
    assert.deepEqual([ok.status, ok.text], [200, 'ok'])
  } finally {
    await t.cleanup()
    fs.rmSync(outside, { recursive: true, force: true })
  }
})

test('L1: 첨부 올리기 — 저장하다 실패하면(디스크 가득 참) 500으로 답하고 경로는 보내지 않는다', async () => {
  const port = await freePort()
  const t = makeV2Service(port, {}, {
    saveUpload: () => {
      throw Object.assign(new Error('ENOSPC: no space left on device, write /Users/me/Library/attachments/x'), { code: 'ENOSPC' })
    },
  })
  try {
    await t.svc.enable(port)
    const data = Buffer.from('hello')
    const up = await req(port, { method: 'POST', path: '/v2/attachments', token: t.token, headers: { 'Content-Type': 'text/plain', 'Content-Length': data.length }, body: data })
    assert.deepEqual([up.status, up.body.error, up.body.protocolVersion], [500, 'call_failed', 2])
    assert.doesNotMatch(up.text, /\/Users/)
    assert.equal((await v2call(port, t.token, { method: 'snapshot' })).status, 200)
  } finally {
    await t.cleanup()
  }
})

test('L2: 객체 인자는 메서드별 허용 필드만 — updateTask에 id·첨부 path를 끼워도 버린다', async () => {
  const r = await call({ method: 'updateTask', args: ['t1', { title: '새 제목', status: 'done', id: 'other', attachments: [{ id: ATT_ID, path: '/etc/passwd' }], plan: { status: 'approved' } }] })
  assert.equal(r.response.status, 200)
  assert.deepEqual(r.calls[0].args, ['t1', { title: '새 제목', status: 'done' }])
  // 첨부를 받는 자리는 남기되 id로 저장소 값으로 바뀐다
  const task = await call({ method: 'createTask', args: [{ title: 't', detail: '', teamId: null, id: 'x', attachments: [{ id: ATT_ID, path: '/etc/passwd' }] }] })
  assert.deepEqual(task.calls[0].args[0], { title: 't', detail: '', teamId: null, attachments: [ATT] })
  assert.deepEqual(pickFields('updateSettings', [{ dayNight: 'night', remote: { isEnabled: true } }]), [{ dayNight: 'night' }])
  // 효과 없는 옛 설정(화분·사무실 색·수다)은 폰에서 받지 않는다
  assert.deepEqual(pickFields('updateSettings', [{ theme: 'night', plants: 2, isChatterOn: false }]), [{}])
  // 객체를 받는 자리는 모두 허용 필드 표가 있다 (answerQuestion은 질문 → 답 표라 제외, PC 전용 P는 폰에서 실행되지 않아 제외)
  for (const [name, spec] of Object.entries(V2_METHODS)) {
    if (spec.cls === 'P') continue
    spec.args.split(' ').forEach((slot, i) => {
      if (slot.replace(/[?~]/g, '') !== 'o' || name === 'answerQuestion') return
      assert.ok((V2_FIELDS as Record<string, Record<number, string[]>>)[name]?.[i], `${name} args[${i}]`)
    })
  }
  // 자율 진행은 휴대폰에서도 켜고 끈다 (켜면 office가 PC에 알린다)
  assert.deepEqual(V2_FIELDS.updateTask![1].sort(), ['assigneeId', 'detail', 'isAutonomous', 'labId', 'status', 'teamId', 'title'])
  assert.ok(V2_FIELDS.createTask![0].includes('isAutonomous'), '카드 만들기에서 자율 켜기')
  assert.deepEqual([...V2_FIELDS.instruct![3]].sort(), ['isAutonomous', 'replyTo'], '지시창 자율 진행 + 직원 패널 답장')
  assert.equal(V2_FIELDS.setAutoApprove, undefined, '자동 승인 기간 고르기는 없어졌다 (완전 자율만 — setAutoFull)')
})

test('L3: remoteStatus도 snapshot처럼 첫 값은 바로, 뒤따르는 값은 500ms로 묶어 마지막 값만 보낸다', async () => {
  const hub = new EventHub({ snapshot: () => ({}), remoteStatus: () => ({ n: 0 }), isTokenValid: () => true })
  const writes: string[] = []
  const res = { destroyed: false, writableLength: 0, writeHead: () => {}, write: (t: string) => (writes.push(t), true), on: () => {}, end: () => {} }
  hub.open(res as never, 'h', undefined)
  writes.length = 0
  for (let n = 1; n <= 20; n++) hub.publish('remoteStatus', { n })
  hub.publish('log', { id: 1 })
  // 첫 remoteStatus(n=1)·log는 바로, 나머지는 아직
  assert.deepEqual(writes.map((w) => w.match(/event: (\w+)/)?.[1]), ['remoteStatus', 'log'])
  assert.match(writes[0], /data: \{"n":1\}/)
  await new Promise((r) => setTimeout(r, 650))
  const status = writes.filter((w) => w.includes('event: remoteStatus'))
  assert.equal(status.length, 2)
  assert.match(status[1], /data: \{"n":20\}/)
  hub.closeAll('shutdown')
})

test('snapshot: 조용하던 뒤 첫 값은 바로 나가고, 묶인 마지막 값은 반드시 나가며, 그 뒤 새 변화는 또 바로 나간다', async () => {
  const hub = new EventHub({ snapshot: () => ({}), remoteStatus: () => ({}), isTokenValid: () => true })
  const got: number[] = []
  const res = { destroyed: false, writableLength: 0, writeHead: () => {}, write: (t: string) => (t.includes('event: snapshot') && got.push(JSON.parse(t.split('data: ')[1]).n), true), on: () => {}, end: () => {} }
  hub.open(res as never, 'h', undefined)
  got.length = 0
  hub.publish('snapshot', { n: 1 })
  assert.deepEqual(got, [1], '첫 값은 기다리지 않는다')
  hub.publish('snapshot', { n: 2 })
  hub.publish('snapshot', { n: 3 })
  assert.deepEqual(got, [1])
  await new Promise((r) => setTimeout(r, 650))
  assert.deepEqual(got, [1, 3], '중간 값은 건너뛰고 마지막 값은 나간다')
  hub.publish('snapshot', { n: 4 })
  assert.deepEqual(got, [1, 3, 4], '창이 닫힌 뒤 새 변화는 바로')
  hub.closeAll('shutdown')
})

test('/v2/call: 1KB 이상 응답은 gzip을 받는 쪽에만 압축하고, 작은 응답·gzip 미지원은 그대로 보낸다', async () => {
  const port = await freePort()
  const big = { rows: Array.from({ length: 60 }, (_, i) => ({ id: i, text: '안녕하세요 반복되는 글 '.repeat(4) })) }
  const t = makeV2Service(port, {}, { call: (m) => (m === 'listManuals' ? big.rows : { called: m }) })
  try {
    await t.svc.enable(port)
    const raw = await v2call(port, t.token, { method: 'listManuals' })
    assert.equal(raw.headers['content-encoding'], undefined, 'gzip을 안 받는 쪽은 그대로')
    assert.ok(raw.text.length >= 1024 && raw.body.ok)
    const zipped = await new Promise<{ enc: unknown; vary: unknown; len: number; text: string }>((resolve, reject) => {
      const body = JSON.stringify({ method: 'listManuals' })
      const r = https.request({ host: '127.0.0.1', port, path: '/v2/call', method: 'POST', rejectUnauthorized: false, agent: false, headers: { Authorization: `Bearer ${t.token}`, 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip, deflate' } }, (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          const b = Buffer.concat(chunks)
          resolve({ enc: res.headers['content-encoding'], vary: res.headers.vary, len: b.length, text: zlib.gunzipSync(b).toString() })
        })
      })
      r.on('error', reject)
      r.end(body)
    })
    assert.equal(zipped.enc, 'gzip')
    assert.match(String(zipped.vary), /Accept-Encoding/)
    assert.ok(zipped.len < raw.text.length / 2, '크게 줄어든다')
    assert.deepEqual(JSON.parse(zipped.text).result, raw.body.result, '풀면 같은 내용')
    // 작은 응답은 gzip을 받아도 압축하지 않는다
    const small = await new Promise<unknown>((resolve, reject) => {
      const r = https.request({ host: '127.0.0.1', port, path: '/v2/call', method: 'POST', rejectUnauthorized: false, agent: false, headers: { Authorization: `Bearer ${t.token}`, 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip' } }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.headers['content-encoding']))
      })
      r.on('error', reject)
      r.end(JSON.stringify({ method: 'instruct' }))
    })
    assert.equal(small, undefined)
  } finally {
    await t.cleanup()
  }
})

test('연결 유지: 서버는 놀고 있는 연결을 60초 붙든다 (기본 5초가 아니다)', async () => {
  const port = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    const agent = new https.Agent({ keepAlive: true, rejectUnauthorized: false })
    const once = () => new Promise<number>((resolve, reject) => {
      const r = https.request({ host: '127.0.0.1', port, path: '/v2/call', method: 'POST', agent, headers: { Authorization: `Bearer ${t.token}`, 'Content-Type': 'application/json' } }, (res) => {
        const port = res.socket.localPort ?? 0
        res.resume()
        res.on('end', () => resolve(port))
      })
      r.on('error', reject)
      r.end(JSON.stringify({ method: 'listManuals' }))
    })
    const first = await once()
    await new Promise((r) => setTimeout(r, 6000))
    assert.equal(await once(), first, '5초 넘게 쉬어도 같은 연결을 쓴다')
    agent.destroy()
  } finally {
    await t.cleanup()
  }
})

test('전체 기능 스위치 없음: 원격이 켜져 있으면 v2를 바로 쓰고(저장된 옛 isFullAccess:false도 무시), 끄면 v1·v2 모두 포트가 닫힌다', async () => {
  const port = await freePort()
  const t = makeV2Service(port, { isFullAccess: false } as Partial<RemoteConfig>)
  try {
    await t.svc.enable(port)
    assert.equal('isFullAccess' in t.config(), false)
    assert.equal(t.svc.status().isFullAccess, true)
    const snap = await v2call(port, t.token, { method: 'snapshot' })
    assert.deepEqual([snap.status, snap.body.ok], [200, true])
    const s = openSse(port, t.token)
    await s.until(() => s.events.length >= 3)
    assert.equal(s.status(), 200)
    const status = await req(port, { path: '/v1/status', token: t.token })
    assert.deepEqual([status.status, status.body.supportedProtocols, status.body.fullAccess], [200, [1, 2], true])
    assert.equal((await req(port, { path: '/v3/status', token: t.token })).status, 426)

    await t.svc.disable()
    await s.until(() => s.isClosed())
    for (const p of ['/v1/status', '/v2/events']) await assert.rejects(req(port, { path: p, token: t.token }), /ECONNREFUSED/, p)
    await assert.rejects(v2call(port, t.token, { method: 'snapshot' }), /ECONNREFUSED/)
  } finally {
    await t.cleanup()
  }
})

test('포트 바꾸기: 휴대폰에서는 확인 문구와 함께 confirm을 받고, 바꾼 포트는 저장되어 다시 켜도 그 포트로 연다', async () => {
  const ask = await call({ method: 'setRemoteEnabled', args: [true, 50000] })
  assert.deepEqual([ask.response.status, ask.response.body.error, ask.response.body.message], [400, 'confirm_required', PORT_CHANGE_NOTICE])
  // 끄기는 포트 안내 없이 기본 문구
  assert.notEqual((await call({ method: 'setRemoteEnabled', args: [false] })).response.body.message, PORT_CHANGE_NOTICE)

  const port = await freePort()
  const next = await freePort()
  const t = makeV2Service(port)
  try {
    await t.svc.enable(port)
    await t.svc.enable(next)
    assert.deepEqual([t.config().port, t.config().isEnabled, t.svc.status().port], [next, true, next])
    await assert.rejects(req(port, { path: '/v1/status', token: t.token }), /ECONNREFUSED/)
    // 앱을 다시 켠 것처럼: 저장된 설정으로 새 서비스를 만들어 init
    await t.svc.shutdown(0)
    const again = new RemoteService({
      office: { view: () => ({ staff: [], tasks: [] }), decide: () => true, answerQuestion: () => true, reviewPlan: () => true, instruct: () => {} },
      serverVersion: '0.9.0',
      loadConfig: () => t.config(),
      saveConfig: () => {},
      loadKeys: () => null,
      saveKeys: () => {},
      alert: () => {},
      changed: () => {},
      upnp: null,
      listenHost: '127.0.0.1',
    })
    await again.init()
    try {
      assert.deepEqual([again.status().isListening, again.status().port], [true, next])
      assert.equal((await req(next, { path: '/v1/status', token: t.token })).status, 200)
    } finally {
      await again.disable()
    }
  } finally {
    await t.cleanup()
  }
})

// ── 칸 배치 메서드 · 예전 폰 화면 호환 (docs/specs/office-iso-tech.md 4절) ──

test('칸 배치: placeGridItem·moveGridItem은 표에 R(s n n n n), 놓기 검사가 막으면 422 blocked + reason', async () => {
  assert.deepEqual(V2_METHODS.placeGridItem, { cls: 'R', args: 's n n n n' })
  assert.deepEqual(V2_METHODS.moveGridItem, { cls: 'R', args: 's n n n n' })
  assert.equal(checkArgs(V2_METHODS.placeGridItem.args, ['fern', 1, 2, 3]), 'args[4]')
  assert.equal(checkArgs(V2_METHODS.placeGridItem.args, ['fern', 1, 2, 3, 0]), null)
  const placed = await call({ method: 'placeGridItem', args: ['fern', 1, 2, 3, 0] }, { call: () => ({ uid: 'u1' }) })
  assert.deepEqual([placed.response.status, placed.response.body.result], [200, { uid: 'u1' }])
  const no = await call({ method: 'moveGridItem', args: ['u1', 1, 9, 9, 0] }, { call: () => { throw new BlockedError('overlap') } })
  assert.deepEqual([no.response.status, no.response.body.error, no.response.body.reason, no.response.body.method], [422, 'blocked', 'overlap', 'moveGridItem'])
  // 예전 placeItem: 자리가 없으면 같은 422 blocked (no_space)
  const full = await call({ method: 'placeItem', args: ['fern'] }, { call: () => { throw new BlockedError('no_space', '1층에 놓을 빈자리가 없어요') } })
  assert.deepEqual([full.response.status, full.response.body.reason, full.response.body.message], [422, 'no_space', '1층에 놓을 빈자리가 없어요'])
})

test('capabilities: 헤더에서 아는 능력만 받고, hello는 저장 없이 확인만, 회사 레벨 11 이상은 레벨·칭호·문턱·진행률을 Lv.10 기준으로', () => {
  assert.deepEqual([...parseCapabilities('iso-office')], ['iso-office'])
  assert.deepEqual([...parseCapabilities(' ISO-Office , future-x')], ['iso-office'])
  assert.deepEqual([...parseCapabilities(['future-x', 'iso-office'])], ['iso-office'])
  assert.deepEqual([...parseCapabilities(undefined)], [])
  assert.deepEqual([...parseCapabilities('')], [])
  assert.deepEqual(acceptHello([{ capabilities: ['iso-office', 'future-x'] }]), ['iso-office'])
  assert.equal(acceptHello([{ capabilities: 'iso-office' }]), null)
  assert.equal(acceptHello([]), null)
  assert.equal(acceptHello([{ capabilities: [1] }]), null)
  assert.deepEqual(acceptHello([{ capabilities: [] }]), [])

  const snap = { staff: [], company: { level: 14, xp: 999_999, progress: 0.5, nextXp: 1_000_000, title: '20단계 칭호' } }
  const row10 = COMPANY_LEVELS[9]
  assert.deepEqual(clampCompanyLevel(snap), { ...snap, company: { level: 10, xp: 999_999, progress: 1, nextXp: row10.xp, title: row10.title } })
  assert.equal(snap.company.level, 14)
  const low = { company: { level: 10, title: 'x' } }
  assert.equal(clampCompanyLevel(low), low)
  assert.equal(clampCompanyLevel(null), null)
  assert.deepEqual(clampCompanyLevel({ uid: 'u1' }), { uid: 'u1' })
  assert.equal(shapeFor(parseCapabilities('iso-office'), snap), snap)
  assert.equal(shapeFor(parseCapabilities(undefined), snap).company.level, 10)
})

test('capabilities: 같은 토큰으로 예전 폰과 새 폰이 함께 붙어도 예전 폰은 끝까지 Lv.10 이하, 새 폰은 실제 레벨 (한리뷰 1-1)', async () => {
  const port = await freePort()
  let level = 14
  const company = () => ({ level, xp: 1, progress: 0.3, nextXp: 2, title: '20단계 칭호' })
  const t = makeV2Service(port, {}, { call: (method) => (method === 'snapshot' ? { staff: [], company: company() } : method === 'listManuals' ? [] : { called: method }) })
  const NEW = { 'X-Office-Capabilities': 'iso-office' }
  const snaps = (s: ReturnType<typeof openSse>) => s.events.filter((e) => e.event === 'snapshot').map((e) => e.data.company)
  try {
    await t.svc.enable(port)
    const old = openSse(port, t.token)
    const neu = openSse(port, t.token, undefined, NEW)
    await old.until(() => snaps(old).length >= 1)
    await neu.until(() => snaps(neu).length >= 1)
    assert.deepEqual([snaps(old)[0].level, snaps(old)[0].title, snaps(old)[0].progress], [10, COMPANY_LEVELS[9].title, 1])
    assert.equal(snaps(neu)[0].level, 14)

    // 새 폰이 hello를 보내도 아무것도 저장하지 않는다 — 예전 폰의 스트림·응답은 그대로 줄어든다
    const hello = await v2call(port, t.token, { method: 'hello', args: [{ capabilities: ['iso-office', 'zzz'] }] }, NEW)
    // 전용 모드 필드(lo·lan)가 함께 온다 — 값은 이 PC의 카드에 달려 있어 모양만 본다
    assert.deepEqual([hello.status, hello.body.protocolVersion, hello.body.result.capabilities, typeof hello.body.result.lo], [200, 2, ['iso-office'], 'boolean'])
    assert.equal((await v2call(port, t.token, { method: 'hello', args: ['iso-office'] })).body.error, 'invalid_args')
    assert.equal((await v2call(port, t.token, { method: 'snapshot' })).body.result.company.level, 10)
    assert.equal((await v2call(port, t.token, { method: 'snapshot' }, NEW)).body.result.company.level, 14)

    t.svc.publish('snapshot', { company: { ...company(), level: 16 } })
    await old.until(() => snaps(old).length >= 2)
    await neu.until(() => snaps(neu).length >= 2)
    assert.equal(snaps(neu).at(-1)!.level, 16)
    // 예전 폰이 받은 모든 레벨이 10 이하
    assert.ok(snaps(old).every((c) => c.level <= 10 && c.title === COMPANY_LEVELS[9].title), JSON.stringify(snaps(old)))
    assert.equal(snaps(old).length, 2)

    // 새 폰이 다시 붙어도(재연결) 헤더를 실으면 실제 레벨, 예전 폰은 계속 10
    neu.close()
    const neu2 = openSse(port, t.token, undefined, NEW)
    await neu2.until(() => snaps(neu2).length >= 1)
    assert.equal(snaps(neu2)[0].level, 14)
    // 레벨 10 이하는 헤더가 없어도 그대로
    level = 7
    assert.deepEqual((await v2call(port, t.token, { method: 'snapshot' })).body.result.company, company())
    old.close()
    neu2.close()
  } finally {
    await t.cleanup()
  }
})

test('capabilities: 이벤트 스트림은 연결마다 모양을 따로 — 같은 값이면 문자열을 한 번만 만든다', async () => {
  const hub = new EventHub({
    snapshot: () => ({ company: { level: 15 } }),
    remoteStatus: () => ({}),
    isTokenValid: () => true,
    shape: (event, data, capabilities) => (event === 'snapshot' ? shapeFor(capabilities, data) : data),
  })
  const sink = () => {
    const out: string[] = []
    const res = { writeHead: () => {}, write: (c: string) => (out.push(c), true), on: () => {}, end: () => {}, destroyed: false, writableLength: 0 }
    return { res, out }
  }
  const a = sink()
  const b = sink()
  // 같은 토큰, 다른 연결
  hub.open(a.res as never, 'same', undefined)
  hub.open(b.res as never, 'same', undefined, parseCapabilities('iso-office'))
  const levelOf = (out: string[]) => out.filter((c) => c.includes('event: snapshot')).map((c) => JSON.parse(c.split('data: ')[1]).company.level)
  assert.deepEqual([levelOf(a.out), levelOf(b.out)], [[10], [15]])
  hub.publish('snapshot', { company: { level: 16 } })
  await new Promise((r) => setTimeout(r, 600))
  assert.deepEqual([levelOf(a.out), levelOf(b.out)], [[10, 10], [15, 16]])
  // log처럼 레벨이 없는 이벤트는 그대로
  hub.publish('log', { id: 1 })
  assert.ok(a.out.at(-1)!.includes('"id":1') && b.out.at(-1)!.includes('"id":1'))
  hub.closeAll('shutdown')
})

// ── 워크스페이스 0단계: 기기별 열쇠 · 화면 보기 권한 ─────────────────

import { restrictRemoteArgs } from '../src/main/remoteGuard.ts'

const peerSlot = (id: string, over: Record<string, unknown> = {}) => {
  const token = newToken()
  return { token, slot: { id, label: id, tokenHash: hashToken(token), createdAt: NOW, lastSeenAt: null, ...over } }
}
const withKeys = () => ({ pcOnly: peerSlot('pc-a'), viewA: peerSlot('view-a', { view: true }), viewB: peerSlot('view-b', { view: true }) })
const ks = withKeys
const snapEvents = (s: ReturnType<typeof openSse>, name: string) => s.events.filter((e) => e.event === name)

test('0단계 1·2: 열쇠를 기기마다 따로 끊는다 — 끊으면 그 열쇠의 연결 2줄이 바로 bye(token_revoked), 다른 열쇠·휴대폰은 그대로', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot, k.viewB.slot] })
  try {
    await t.svc.enable(port)
    // 한 열쇠로 연결 2줄 (휴대폰과 같은 한도), 세 번째는 가장 오래된 줄을 밀어낸다
    const a1 = openSse(port, k.viewA.token)
    const a2 = openSse(port, k.viewA.token)
    const b1 = openSse(port, k.viewB.token)
    const phone = openSse(port, t.token)
    for (const s of [a1, a2, b1, phone]) await s.until(() => snapEvents(s, 'snapshot').length >= 1)
    assert.deepEqual([a1.status(), a2.status(), b1.status()], [200, 200, 200])
    const a3 = openSse(port, k.viewA.token)
    await a3.until(() => snapEvents(a3, 'snapshot').length >= 1)
    await a1.until(() => a1.isClosed())
    assert.equal(a1.events.at(-1)!.data.reason, 'replaced')
    assert.equal(a2.isClosed(), false)

    // 화면 보기 열쇠 A만 끊는다 → A의 두 줄은 즉시 닫히고 B·휴대폰은 계속 이벤트를 받는다
    assert.equal(t.svc.revokePeerSlot('view-a'), true)
    await a2.until(() => a2.isClosed())
    await a3.until(() => a3.isClosed())
    assert.equal(a2.events.at(-1)!.event, 'bye')
    assert.equal(a2.events.at(-1)!.data.reason, 'token_revoked')
    assert.equal(a3.events.at(-1)!.data.reason, 'token_revoked')
    assert.equal(b1.isClosed(), false)
    assert.equal(phone.isClosed(), false)
    t.svc.publish('log', { id: 7 })
    await b1.until(() => snapEvents(b1, 'log').length >= 1)
    await phone.until(() => snapEvents(phone, 'log').length >= 1)
    // 끊긴 열쇠로 다시 붙거나 부르면 token_revoked
    assert.equal((await v2call(port, k.viewA.token, { method: 'snapshot' })).body.error, 'token_revoked')
    assert.equal((await v2call(port, k.viewB.token, { method: 'snapshot' })).status, 200)
    for (const s of [b1, phone]) s.close()
  } finally {
    await t.cleanup()
  }
})

test('0단계 1: 휴대폰을 끊으면 그 휴대폰에만 token_revoked bye가 가고 기기 열쇠에는 가지 않는다', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot] })
  try {
    await t.svc.enable(port)
    const a = openSse(port, k.viewA.token)
    const phone = openSse(port, t.token)
    await a.until(() => snapEvents(a, 'snapshot').length >= 1)
    await phone.until(() => snapEvents(phone, 'snapshot').length >= 1)
    t.svc.revokePhoneSlot(t.svc.status().phones[0].id)
    await phone.until(() => phone.isClosed())
    assert.equal(snapEvents(a, 'bye').some((e) => e.data.reason === 'token_revoked'), false)
    assert.equal(snapEvents(phone, 'bye')[0].data.reason, 'token_revoked')
    a.close()
  } finally {
    await t.cleanup()
  }
})

test('0단계 2: 화면 보기 열쇠가 받는 이벤트는 휴대폰과 같은 모양 (snapshot·log·remoteStatus 그대로), 일반 PC 열쇠는 사영만', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot, k.pcOnly.slot] })
  try {
    await t.svc.enable(port)
    const phone = openSse(port, t.token)
    const view = openSse(port, k.viewA.token)
    const plain = openSse(port, k.pcOnly.token)
    for (const s of [phone, view, plain]) await s.until(() => snapEvents(s, 'hello').length >= 1)
    for (const s of [phone, view]) await s.until(() => snapEvents(s, 'snapshot').length >= 1 && snapEvents(s, 'remoteStatus').length >= 1)
    t.svc.publish('chat', { id: 'c1', text: 'hi' })
    t.svc.publish('log', { id: 'l1' })
    for (const s of [phone, view]) await s.until(() => snapEvents(s, 'chat').length >= 1 && snapEvents(s, 'log').length >= 1)
    const names = (s: ReturnType<typeof openSse>) => s.events.map((e) => e.event).filter((e) => e !== 'hello')
    assert.deepEqual(names(view), names(phone))
    assert.deepEqual(snapEvents(view, 'snapshot')[0].data, snapEvents(phone, 'snapshot')[0].data)
    assert.deepEqual(snapEvents(view, 'chat')[0].data, snapEvents(phone, 'chat')[0].data)
    assert.equal(snapEvents(view, 'hello')[0].data.protocolVersion, 2)
    // 일반 PC 열쇠에는 사영 함수가 없어 이 이벤트들이 가지 않는다 (예전 그대로)
    assert.equal(snapEvents(plain, 'chat').length, 0)
    assert.equal(snapEvents(plain, 'remoteStatus').length, 0)
    for (const s of [phone, view, plain]) s.close()
  } finally {
    await t.cleanup()
  }
})

test('0단계 3: hello가 프로토콜 버전·허락 상태를 준다 — 기존 짝은 저쪽이 허락하기 전까지 view를 얻지 못한다', async () => {
  const port = await freePort()
  const k = ks()
  const asked: { id: string; label: string }[] = []
  const t = makeV2Service(port, { peers: [k.pcOnly.slot, k.viewA.slot] })
  // 짝짓기 때 허락된 열쇠가 아닌 기존 짝: hello만으로는 none, 요청하면 pending(결재 카드 1번), 자동 허락 없음
  ;(t.svc as any).deps.peer = { host: {}, ownName: () => 'A', shapePeer: () => null, onViewRequest: (s: { id: string; label: string }) => asked.push(s) }
  try {
    await t.svc.enable(port)
    const perms = async (token: string, arg: object = {}) => (await v2call(port, token, { method: 'hello', args: [{ capabilities: [], ...arg }] })).body.result
    assert.deepEqual([(await perms(t.token)).protocol, (await perms(t.token)).permissions], [2, { key: 'phone', view: 'granted' }])
    assert.deepEqual((await perms(k.viewA.token)).permissions, { key: 'peer', view: 'granted' })
    // 화면 보기 허락을 받은 PC 열쇠는 파일·결과물 받기 길까지 닿는다 (예전엔 허용 목록에 없어 403 → 사진 깨짐·내려받기 실패)
    for (const u of ['/v2/files/11111111-2222-4333-8444-555555555555', '/v2/artifacts/11111111-2222-4333-8444-555555555555']) assert.equal((await req(port, { path: u, token: k.viewA.token })).body.error, 'file_not_found', u)
    // 첨부 올리기도 (예전엔 허용 목록에 없어 403 → 다른 PC 창에서 사진을 붙이면 보내지지 않음)
    const pic = Buffer.from('png')
    assert.equal((await req(port, { method: 'POST', path: '/v2/attachments', token: k.viewA.token, headers: { 'Content-Type': 'image/png', 'Content-Length': pic.length, 'X-File-Name': 'a.png' }, body: pic })).status, 201)
    assert.deepEqual((await perms(k.pcOnly.token)).permissions, { key: 'peer', view: 'none' })
    assert.deepEqual(asked, [])
    assert.deepEqual((await perms(k.pcOnly.token, { requestView: true })).permissions, { key: 'peer', view: 'pending' })
    await perms(k.pcOnly.token, { requestView: true })
    assert.deepEqual(asked, [{ id: 'pc-a', label: 'pc-a' }]) // 되풀이해도 카드는 한 번
    // 허락 대기 중에도 OfficeApi는 못 부른다 (scope_denied), 파일·첨부도 못 건드린다
    assert.equal((await v2call(port, k.pcOnly.token, { method: 'snapshot' })).body.error, 'scope_denied')
    assert.equal((await req(port, { path: '/v2/files/11111111-2222-4333-8444-555555555555', token: k.pcOnly.token })).body.error, 'scope_denied')
    assert.equal((await req(port, { method: 'POST', path: '/v2/attachments', token: k.pcOnly.token, headers: { 'Content-Length': 1 }, body: 'x' }).catch(() => ({ body: { error: 'scope_denied' } }))).body.error, 'scope_denied')
    // 허락(저쪽 PC 앞) → 그 열쇠가 휴대폰 길로 부른다. 거절·회수하면 다시 막힌다
    assert.equal(t.svc.setPeerView('pc-a', true), true)
    assert.deepEqual((await perms(k.pcOnly.token)).permissions, { key: 'peer', view: 'granted' })
    assert.equal((await v2call(port, k.pcOnly.token, { method: 'snapshot' })).status, 200)
    assert.equal(t.config().peers!.find((p) => p.id === 'pc-a')!.view, true)
    assert.equal(t.svc.setPeerView('pc-a', false), true)
    assert.equal((await v2call(port, k.pcOnly.token, { method: 'snapshot' })).body.error, 'scope_denied')
    // 화면 보기 열쇠로 짝지으면 처음부터 view
    assert.equal(t.svc.setPeerView('nope', true), false)
  } finally {
    await t.cleanup()
  }
})

test('화면 보기 요청을 창 안에서 정하기: 요청·결정 때 화면에 알리고, 기다리는 요청만 한 번 정한다', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.pcOnly.slot] })
  let changes = 0
  try {
    await t.svc.enable(port)
    const inner = (t.svc as any).deps
    const before = inner.changed
    inner.changed = () => (changes++, before())
    const ask = () => v2call(port, k.pcOnly.token, { method: 'hello', args: [{ capabilities: [], requestView: true }] })
    const slot = () => t.svc.peerSlots().find((p) => p.id === 'pc-a')!
    assert.equal(t.svc.decidePeerView('pc-a', true), false) // 요청 전
    await ask()
    assert.ok(changes > 0)
    assert.deepEqual([slot().view, slot().viewPending], [false, true])
    for (const bad of [['pc-a', 'yes'], [1, true], ['nope', true]] as never[][]) assert.equal(t.svc.decidePeerView(bad[0], bad[1]), false)
    assert.equal(slot().viewPending, true)
    changes = 0
    assert.equal(t.svc.decidePeerView('pc-a', true), true)
    assert.ok(changes > 0)
    assert.deepEqual([slot().view, slot().viewPending], [true, false])
    assert.equal(t.svc.decidePeerView('pc-a', false), false) // 이미 정했으면 뒤집지 않는다
    assert.equal(slot().view, true)
  } finally {
    await t.cleanup()
  }
})

test('0단계 3: 허락·회수하면 그 열쇠의 열린 연결이 닫혀 새 모양으로 다시 붙는다 (다른 열쇠는 그대로)', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.pcOnly.slot, k.viewA.slot] })
  try {
    await t.svc.enable(port)
    const plain = openSse(port, k.pcOnly.token)
    const other = openSse(port, k.viewA.token)
    await plain.until(() => snapEvents(plain, 'hello').length >= 1)
    await other.until(() => snapEvents(other, 'snapshot').length >= 1)
    t.svc.setPeerView('pc-a', true)
    await plain.until(() => plain.isClosed())
    assert.equal(plain.events.at(-1)!.data.reason, 'permission_changed')
    assert.equal(other.isClosed(), false)
    const again = openSse(port, k.pcOnly.token)
    await again.until(() => snapEvents(again, 'snapshot').length >= 1 && snapEvents(again, 'remoteStatus').length >= 1)
    again.close()
    other.close()
  } finally {
    await t.cleanup()
  }
})

test('0단계 4: 화면 보기 열쇠에도 휴대폰과 같은 서버 허용 목록 — defaultCwd·승인 방식·자율 진행(isFull)·PC 전용은 똑같이 막힌다', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot] }, { restrict: (m, a) => restrictRemoteArgs(m, a, { defaultCwd: '/safe/default' }) })
  try {
    await t.svc.enable(port)
    const run = async (token: string) => {
      const before = t.calls.length
      const bodies = [
        { method: 'updateSettings', args: [{ defaultCwd: '/etc', staffCapture: 'auto', uiMode: 'x', language: 'ko' }] },
        { method: 'hire', args: [{ name: 'k', cwd: '/etc', approvalMode: 'auto-edit' }] },
      ]
      const out: unknown[] = []
      for (const b of bodies) out.push((await v2call(port, token, b)).status)
      const pc = (await v2call(port, token, { method: 'pickFolder' })).body.error
      return { status: out, pc, forwarded: t.calls.slice(before).map((c) => ({ method: c.method, args: c.args, isRemote: c.isRemote })) }
    }
    const phone = await run(t.token)
    const view = await run(k.viewA.token)
    assert.deepEqual(view, phone) // 휴대폰과 한 글자도 다르지 않다
    assert.equal(view.pc, 'pc_only')
    const [upd, hire] = view.forwarded
    assert.deepEqual(upd.args, [{ staffCapture: undefined, language: 'ko' }].map(() => ({ language: 'ko' })))
    assert.deepEqual(hire.args, [{ name: 'k', cwd: '/safe/default', approvalMode: 'ask' }])
    assert.ok(view.forwarded.every((c) => c.isRemote))
  } finally {
    await t.cleanup()
  }
})

test('0단계 5: 동시 결재는 먼저 누른 쪽만 처리하고 늦은 쪽은 409 already_decided', async () => {
  const port = await freePort()
  const k = ks()
  let decided = false
  const t = makeV2Service(port, { peers: [k.viewA.slot] }, {
    call: (method) => {
      if (method === 'decide') {
        const first = !decided
        decided = true
        return first
      }
      return { called: method }
    },
  })
  try {
    await t.svc.enable(port)
    const [a, b] = await Promise.all([v2call(port, t.token, { method: 'decide', args: ['ap1', true] }), v2call(port, k.viewA.token, { method: 'decide', args: ['ap1', false] })])
    assert.deepEqual([a.status, b.status].sort(), [200, 409])
    const loser = a.status === 409 ? a : b
    assert.equal(loser.body.error, 'already_decided')
  } finally {
    await t.cleanup()
  }
})

test('0단계 5: 재연결 때 같은 요청 id(Idempotency-Key)로 다시 보낸 지시는 한 번만 처리 — 화면 보기 열쇠 포함', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot] })
  try {
    await t.svc.enable(port)
    const send = (token: string, key: string, text = 'hi') => v2call(port, token, { method: 'instruct', args: ['kim', text] }, { 'Idempotency-Key': key })
    const first = await send(k.viewA.token, 'req-1')
    assert.equal(first.status, 200)
    const again = await send(k.viewA.token, 'req-1') // 연결이 끊겼다 붙어 같은 요청을 다시 보냈다
    assert.deepEqual([again.status, again.body], [first.status, first.body]) // 처음 응답을 그대로 돌려준다
    assert.equal(t.calls.filter((c) => c.method === 'instruct').length, 1)
    assert.equal((await send(k.viewA.token, 'req-1', '다른 글')).body.error, 'invalid_request') // 같은 id에 다른 내용은 거절
    // 다른 열쇠는 같은 id를 써도 서로 영향이 없다
    assert.equal((await send(t.token, 'req-1')).status, 200)
    assert.equal(t.calls.filter((c) => c.method === 'instruct').length, 2)
  } finally {
    await t.cleanup()
  }
})

test('브라우저 상태 소식: 휴대폰에는 모두, 화면 보기를 허락한 다른 PC에는 방 브라우저만', async () => {
  const port = await freePort()
  const k = ks()
  const t = makeV2Service(port, { peers: [k.viewA.slot] })
  try {
    await t.svc.enable(port)
    const peer = openSse(port, k.viewA.token)
    const phone = openSse(port, t.token)
    for (const s of [peer, phone]) await s.until(() => snapEvents(s, 'snapshot').length >= 1)
    t.svc.publish('browserState', [{ staffId: 's1' }, { staffId: 'room:a' }])
    for (const s of [peer, phone]) await s.until(() => snapEvents(s, 'browserState').length >= 1)
    const ids = (s: typeof peer) => snapEvents(s, 'browserState').at(-1)!.data.map((b: { staffId: string }) => b.staffId)
    assert.deepEqual([ids(phone), ids(peer)], [['s1', 'room:a'], ['room:a']])
    for (const s of [peer, phone]) s.close()
  } finally {
    await t.cleanup()
  }
})
