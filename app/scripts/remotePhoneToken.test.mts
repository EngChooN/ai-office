// 휴대폰 열쇠(토큰) 발급 규칙: 코드 짝짓기는 늘 새 열쇠 · 남은 시간 짧은 열쇠는 안 줌 · 마감 지난 승인은 안 됨 · 예전에 연결된 폰은 그대로 — pnpm test
import assert from 'node:assert/strict'
import https from 'node:https'
import net from 'node:net'
import { test } from 'node:test'
import { adoptConnectedPhone, APPROVAL_TIMEOUT_MS, AuthGuard, CLAIM_RETRY_MS, hashToken, newToken, QR_TTL_MS, type PhoneGateEvent } from '../src/main/remote/auth.ts'
import type { RemoteOfficePort } from '../src/main/remote/handler.ts'
import { DEFAULT_REMOTE_CONFIG, RemoteService, type RemoteConfig, type RemoteDeps } from '../src/main/remote/service.ts'
import { pairWithHost } from '../src/main/peer/pairing.ts'
import { createPairTransport } from '../src/main/peer/peerTransport.ts'

const NOW = 1_800_000_000_000
const IP = '192.168.0.20'

const office: RemoteOfficePort = { view: () => ({ staff: [], tasks: [] }), decide: () => false, answerQuestion: () => false, reviewPlan: () => false, instruct: () => {} }

function gated(isApproved = false, events: PhoneGateEvent[] = []) {
  const g = new AuthGuard({ tokenHash: null, revoked: [] }, () => {}, { isApproved, onEvent: (e) => void events.push(e) })
  return { g, events }
}

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => resolve(port))
    })
  })
}

function httpsGet(port: number, path: string, token?: string): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const req = https.get({ host: '127.0.0.1', port, path, rejectUnauthorized: false, headers: token ? { Authorization: `Bearer ${token}` } : {}, agent: false }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(Buffer.concat(chunks).toString() || '{}') }))
    })
    req.on('error', reject)
  })
}

const v2Deps: Partial<RemoteDeps> = {
  v2: { call: () => undefined, attachment: () => null, attachmentsRoot: () => '/x', saveUpload: () => ({ id: 'x', name: 'x', path: '/x', mime: '', size: 0 }) },
  peer: { ownName: () => 'B컴' },
}

function makeService(port: number, extra: Partial<RemoteDeps> = {}, saved: Partial<RemoteConfig> = {}, isRaw = false) {
  // isRaw: 저장값을 기본값으로 채우지 않고 그대로 읽힌다 (1.x 저장값에는 phones 칸이 없다)
  let config = (isRaw ? saved : { ...DEFAULT_REMOTE_CONFIG, port, mode: 'router', ...saved }) as RemoteConfig
  let keys: { keyPem: string; certPem: string } | null = null
  const alerts: string[] = []
  const svc = new RemoteService({
    office,
    serverVersion: '9.9.9',
    loadConfig: () => config,
    saveConfig: (c) => (config = c),
    loadKeys: () => keys,
    saveKeys: (k) => (keys = k),
    alert: (title) => void alerts.push(title),
    changed: () => {},
    upnp: null,
    listenHost: '127.0.0.1',
    phoneApproval: true,
    ...extra,
  })
  const inner = svc as unknown as { shownToken: { token: string } | null; guard: AuthGuard }
  const token = () => inner.shownToken?.token ?? ''
  const guard = () => inner.guard
  return { svc, config: () => config, alerts, token, guard }
}

const pairPhone = (port: number, code: string, clientName = '내 폰') => pairWithHost(createPairTransport('127.0.0.1', port), { code, clientName, kind: 'phone' })

// ── 1) 코드 짝짓기는 늘 새 열쇠 ─────────────────────────────

test('코드 짝짓기는 늘 새 열쇠: QR이 보이는 중에도 QR 토큰과 다르고, 두 번 짝지으면 서로 다르고 앞 토큰은 token_revoked · 승인 창 via code·이름', { timeout: 30_000 }, async () => {
  const port = await freePort()
  const { svc, token } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const qrToken = token()
    assert.ok(qrToken, 'QR이 보이는 중')
    const win = (await svc.openPairing('phone'))!
    const r1 = await pairPhone(port, win.code)
    assert.notEqual(r1.token, qrToken, '코드로 받은 토큰은 지금 QR 토큰과 달라야 한다')
    const r2 = await pairPhone(port, win.code)
    assert.notEqual(r2.token, r1.token, '두 번 짝지으면 두 토큰이 달라야 한다')
    const old = await httpsGet(port, '/v1/status', r1.token)
    assert.deepEqual([old.status, old.body.error], [401, 'token_revoked'], '앞 토큰은 이제 인증 안 됨')
    const first = await httpsGet(port, '/v1/status', r2.token)
    assert.deepEqual([first.status, first.body.error], [403, 'approval_pending'])
    const req = svc.status().deviceRequest!
    assert.ok(req, '승인 창이 떠야 한다')
    assert.deepEqual([req.via, req.label], ['code', '내 폰'])
  } finally {
    await svc.shutdown(10)
  }
})

test('코드 짝짓기 뒤 qr()을 다시 만들어도 코드로 받은 정보(phoneVia)가 엎어 쓰이지 않는다 — 코드 토큰 요청은 via code', { timeout: 30_000 }, async () => {
  const port = await freePort()
  const { svc } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const win = (await svc.openPairing('phone'))!
    const r = await pairPhone(port, win.code, '아내 폰')
    svc.qr()
    svc.status()
    const first = await httpsGet(port, '/v1/status', r.token)
    assert.deepEqual([first.status, first.body.error], [403, 'approval_pending'])
    const req = svc.status().deviceRequest!
    assert.ok(req)
    assert.deepEqual([req.via, req.label], ['code', '아내 폰'])
  } finally {
    await svc.shutdown(10)
  }
})

// ── 2) 남은 시간 짧은 토큰은 안 줌 ───────────────────────────

test('QR 남은 시간이 승인 대기 시간(2분)보다 짧을 때 코드로 짝지으면 지금 발급한 새 토큰 → approval_pending, qrExpiresAt ≈ now + QR_TTL_MS', { timeout: 30_000 }, async () => {
  const port = await freePort()
  let now = Date.now()
  const { svc, token } = makeService(port, { ...v2Deps, now: () => now })
  try {
    await svc.enable(port)
    const qrToken = token()
    const issuedAt = now
    // 남은 시간 = APPROVAL_TIMEOUT_MS - 1초 (아직 만료 전)
    now = issuedAt + QR_TTL_MS - APPROVAL_TIMEOUT_MS + 1000
    assert.ok(now < issuedAt + QR_TTL_MS)
    const win = (await svc.openPairing('phone'))!
    const r = await pairPhone(port, win.code)
    assert.notEqual(r.token, qrToken, '남은 시간이 짧은 QR 토큰을 주면 안 된다')
    const first = await httpsGet(port, '/v1/status', r.token)
    assert.deepEqual([first.status, first.body.error], [403, 'approval_pending'])
    const exp = svc.status().qrExpiresAt
    assert.ok(exp !== null && Math.abs(exp - (now + QR_TTL_MS)) <= 1000, `qrExpiresAt(${exp})가 now + QR_TTL_MS(${now + QR_TTL_MS}) 근처여야 한다`)
  } finally {
    await svc.shutdown(10)
  }
})

// ── 3) 마감 지난 승인은 안 됨 ────────────────────────────────

test('승인 단계: 마감(expiresAt) 시각 이후 decidePhone(true)는 false → 이후 approval_timeout, closed/approval_timeout 이벤트 한 번', () => {
  const { g, events } = gated()
  const { token } = g.rotate(NOW)
  const first = g.check(token, IP, NOW + 1000)
  assert.equal(first.ok, false)
  assert.equal(!first.ok && first.code, 'approval_pending')
  const req = g.phoneRequest!
  assert.equal(g.decidePhone(req.id, true, req.expiresAt), false, '마감 시각엔 승인할 수 없다')
  assert.deepEqual(g.check(token, IP, req.expiresAt + 1), { ok: false, code: 'approval_timeout' })
  assert.deepEqual(g.check(token, IP, req.expiresAt + 2), { ok: false, code: 'approval_timeout' })
  const closed = events.filter((e) => e.type === 'closed')
  assert.equal(closed.length, 1, 'closed 이벤트는 한 번')
  assert.equal(closed[0].type === 'closed' && closed[0].reason, 'approval_timeout')
  assert.equal(g.isTokenUsed, false)
})

test('승인 단계: 마감 1ms 전 decidePhone(true)는 true → 연결', () => {
  const { g } = gated()
  const { token } = g.rotate(NOW)
  g.check(token, IP, NOW + 1000)
  const req = g.phoneRequest!
  assert.equal(g.decidePhone(req.id, true, req.expiresAt - 1), true)
  assert.deepEqual(g.check(token, IP, req.expiresAt + 10), { ok: true, slot: 'phone' })
})

// ── 4) 예전에 연결된 폰은 업그레이드 뒤에도 그대로 ─────────────

test('AuthGuard: isApproved:true(저장된 isTokenUsed)면 승인 단계가 켜져 있어도 check가 바로 ok, 주소가 달라도', () => {
  const T = newToken()
  const g = new AuthGuard({ tokenHash: hashToken(T), revoked: [] }, () => {}, { isApproved: true })
  assert.deepEqual(g.check(T, IP, NOW), { ok: true, slot: 'phone' })
  assert.deepEqual(g.check(T, '10.0.0.99', NOW + 1), { ok: true, slot: 'phone' })
  assert.equal(g.phoneRequest, null)
})

test('예전에 연결된 폰: 저장된 isTokenUsed:true + tokenHash로 init하면 승인 창 없이 통과, 토큰 그대로, 다른 IP도 통과', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const T = newToken()
  const saved = { isEnabled: true, tokenHash: hashToken(T), isTokenUsed: true, revoked: [] }
  const { svc, config, guard } = makeService(port, {}, saved)
  try {
    await svc.init()
    const r = await httpsGet(port, '/v1/status', T)
    assert.equal(r.status, 200, `바로 통과해야 한다 (got ${r.status} ${r.body.error})`)
    assert.equal(svc.status().deviceRequest, null)
    assert.deepEqual(config().phones!.map((p) => p.tokenHash), [hashToken(T)], '토큰이 바뀌지 않음 (휴대폰 슬롯으로 옮겨짐)')
    assert.deepEqual(guard().check(T, '10.0.0.99', Date.now()), { ok: true, slot: 'phone', phoneId: config().phones![0].id }, '예전 폰은 주소에 묶이지 않음')
    assert.equal((await httpsGet(port, '/v1/status', T)).status, 200)
    assert.deepEqual(config().phones!.map((p) => p.tokenHash), [hashToken(T)])
  } finally {
    await svc.shutdown(10)
  }
})

test('예전에 연결된 폰: 꺼 둔 상태에서 enable로 켜도 토큰 그대로·승인 없이 통과', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const T = newToken()
  const saved = { isEnabled: false, tokenHash: hashToken(T), isTokenUsed: true, revoked: [] }
  const { svc, config, guard } = makeService(port, {}, saved)
  try {
    await svc.enable(port)
    assert.deepEqual([config().tokenHash, config().phones!.map((p) => p.tokenHash)], [null, [hashToken(T)]], '켜도 새 토큰을 내지 않음')
    const r = await httpsGet(port, '/v1/status', T)
    assert.equal(r.status, 200, `바로 통과해야 한다 (got ${r.status} ${r.body.error})`)
    assert.equal(svc.status().deviceRequest, null)
    assert.deepEqual(guard().check(T, '172.16.5.5', Date.now()), { ok: true, slot: 'phone', phoneId: config().phones![0].id })
    assert.deepEqual(config().phones!.map((p) => p.tokenHash), [hashToken(T)])
  } finally {
    await svc.shutdown(10)
  }
})

// ── 승인은 요청한 그 휴대폰에만 · 기기 토큰으로 바꿔 받기 · 끝난 QR은 새것으로 ─────────

const IP2 = '10.0.0.99'

function httpsPost(port: number, path: string, token: string, body: unknown): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body)
    const req = https.request({ host: '127.0.0.1', port, path, method: 'POST', rejectUnauthorized: false, agent: false, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(Buffer.concat(chunks).toString() || '{}') }))
    })
    req.on('error', reject)
    req.end(data)
  })
}

function issuedGuard(events: PhoneGateEvent[] = []) {
  const { g } = gated(false, events)
  const { token } = g.rotate(NOW)
  return { g, token }
}

test('승인 대기 중 다른 주소가 같은 토큰으로 오면 거절 — 기다리던 요청은 그대로', () => {
  const events: PhoneGateEvent[] = []
  const { g, token } = issuedGuard(events)
  const first = g.check(token, IP, NOW)
  assert.equal(first.ok ? 'ok' : first.code, 'approval_pending')
  const id = g.phoneRequest!.id
  const other = g.check(token, IP2, NOW + 1)
  assert.equal(other.ok ? 'ok' : other.code, 'approval_denied')
  assert.equal(g.phoneRequest?.id, id, '요청이 바뀌지 않는다')
  assert.equal(events.filter((e) => e.type === 'request').length, 1)
  const again = g.check(token, IP, NOW + 2)
  assert.equal(again.ok ? 'ok' : again.code, 'approval_pending')
})

test('승인은 그 요청자에게만: 기기 토큰으로 바꾸기 전에는 첫 연결 뒤에도 다른 주소 거절, 바꾼 뒤에는 주소가 바뀌어도 통과', () => {
  const { g, token } = issuedGuard()
  g.check(token, IP, NOW)
  assert.equal(g.decidePhone(g.phoneRequest!.id, true, NOW + 10), true)
  const stranger = g.check(token, IP2, NOW + 20)
  assert.equal(stranger.ok ? 'ok' : stranger.code, 'approval_denied')
  assert.equal(g.isTokenUsed, false, '거절된 요청은 붙은 것으로 치지 않는다')
  assert.deepEqual(g.check(token, IP, NOW + 30), { ok: true, slot: 'phone' })
  const after = g.check(token, IP2, NOW + 40)
  assert.equal(after.ok ? 'ok' : after.code, 'approval_denied', '첫 연결 뒤라도 기기 토큰 전에는 같은 QR을 가진 다른 주소를 들이지 않는다')
  const device = g.claimPhoneToken(token, IP, NOW + 50)!
  assert.ok(device)
  assert.equal(g.check(device, IP2, NOW + 60).ok, true, '와이파이→LTE처럼 주소가 바뀌어도 끊기지 않는다')
})

test('기기 토큰 받기: 승인받은 주소에서만 · QR 토큰은 그 자리에서 폐기 · 기기 토큰은 다시 못 바꾼다', () => {
  const events: PhoneGateEvent[] = []
  const { g, token } = issuedGuard(events)
  assert.equal(g.claimPhoneToken(token, IP, NOW), null, '승인 전에는 못 받는다')
  g.check(token, IP, NOW)
  g.decidePhone(g.phoneRequest!.id, true, NOW + 10)
  assert.equal(g.claimPhoneToken(token, IP2, NOW + 20), null, '다른 주소는 못 받는다')
  assert.equal(g.claimPhoneToken('wrong', IP, NOW + 20), null)
  const device = g.claimPhoneToken(token, IP, NOW + 30)!
  assert.ok(device && device !== token)
  assert.equal(g.current.tokenHash, null, '대표 열쇠 자리는 비어 새 휴대폰이 또 붙을 수 있다')
  assert.deepEqual(g.current.phones!.map((p) => p.tokenHash), [hashToken(device)])
  assert.deepEqual(events.filter((e) => e.type === 'claimed').map((e) => e.type), ['claimed'])
  const old = g.check(token, IP2, NOW + 40)
  assert.equal(old.ok ? 'ok' : old.code, 'token_revoked', 'QR 토큰은 일회용 (다른 주소는 다시 받기도 안 된다)')
  assert.equal(g.check(device, IP2, NOW + 50).ok, true)
  assert.equal(g.claimPhoneToken(device, IP, NOW + 60), null, '기기 토큰은 다시 바꿔 받지 못한다')
  assert.equal(g.isTokenUsed, true)
})

test('기기 토큰 다시 받기: 응답이 끊겨도 2분 안·같은 주소·기기 토큰 첫 사용 전이면 같은 기기 토큰 — 그 밖의 QR 토큰은 거절', () => {
  const { g, token } = issuedGuard()
  g.check(token, IP, NOW)
  g.decidePhone(g.phoneRequest!.id, true, NOW + 10)
  const device = g.claimPhoneToken(token, IP, NOW + 20)!
  assert.ok(device)
  const retry = g.check(token, IP, NOW + 30)
  assert.deepEqual(retry, { ok: true, slot: 'phone', isClaimRetry: true }, '같은 주소의 QR 토큰은 다시 받기로만 통과')
  assert.equal(g.claimPhoneToken(token, IP, NOW + 30), device, '같은 기기 토큰을 다시 준다 (새로 만들지 않는다)')
  assert.equal(g.current.phones!.length, 1, '슬롯도 하나뿐')
  assert.equal(g.claimPhoneToken(token, IP2, NOW + 40), null, '다른 주소는 못 받는다')
  const stranger = g.check(token, IP2, NOW + 40)
  assert.equal(stranger.ok ? 'ok' : stranger.code, 'token_revoked')
  // 시간이 지나면 끝
  assert.equal(g.claimPhoneToken(token, IP, NOW + 20 + CLAIM_RETRY_MS), null, '2분이 지나면 못 받는다')
  const late = g.check(token, IP, NOW + 20 + CLAIM_RETRY_MS)
  assert.equal(late.ok ? 'ok' : late.code, 'token_revoked')
  assert.equal(g.check(device, IP, NOW + 20 + CLAIM_RETRY_MS + 1).ok, true)
})

test('기기 토큰이 처음 쓰이면 QR 토큰은 완전히 폐기 — 2분 안·같은 주소라도 다시 받기 안 됨', () => {
  const { g, token } = issuedGuard()
  g.check(token, IP, NOW)
  g.decidePhone(g.phoneRequest!.id, true, NOW + 10)
  const device = g.claimPhoneToken(token, IP, NOW + 20)!
  assert.equal(g.check(device, IP, NOW + 30).ok, true)
  assert.equal(g.claimPhoneToken(token, IP, NOW + 40), null)
  const old = g.check(token, IP, NOW + 40)
  assert.equal(old.ok ? 'ok' : old.code, 'token_revoked')
})

test('예전에 승인된 토큰(업그레이드 전 연결된 폰)도 기기 토큰으로 바꿔 받을 수 있고, 안 바꿔도 계속 통과', () => {
  const t = newToken()
  const g = new AuthGuard({ tokenHash: hashToken(t), revoked: [] }, () => {}, { isApproved: true })
  assert.deepEqual(g.check(t, IP2, NOW), { ok: true, slot: 'phone' })
  const device = g.claimPhoneToken(t, IP, NOW + 1)!
  assert.ok(device)
  assert.equal(g.check(device, IP, NOW + 2).ok, true)
})

test('반려되면 새 QR을 바로 만들고, 그 휴대폰이 다시 물으면 token_revoked 대신 approval_denied', { timeout: 20_000 }, async () => {
  const port = await freePort()
  let now = NOW
  const { svc, token, guard } = makeService(port, { now: () => now })
  try {
    await svc.enable(port)
    const first = token()
    guard().check(first, IP, now)
    const before = svc.status().qrExpiresAt
    now += 30_000
    assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, false), true)
    const s = svc.status()
    assert.notEqual(token(), first, '새 QR 토큰')
    assert.equal(s.isQrReady, true)
    assert.equal(s.qrExpiresAt, now + QR_TTL_MS, '남은 시간도 새로 5분')
    assert.notEqual(s.qrExpiresAt, before)
    assert.equal(s.deviceRequest, null)
    assert.equal(s.lastConnectFail?.reason, 'denied')
    const again = guard().check(first, IP, now + 1)
    assert.equal(again.ok ? 'ok' : again.code, 'approval_denied')
    const fresh = guard().check(token(), IP, now + 2)
    assert.equal(fresh.ok ? 'ok' : fresh.code, 'approval_pending', '새 QR로는 다시 승인 요청')
  } finally {
    await svc.shutdown(10)
  }
})

test('승인 시간이 지나면(늦게 누른 승인 포함) 새 QR을 바로 만들고, 그 휴대폰에는 approval_timeout', { timeout: 20_000 }, async () => {
  const port = await freePort()
  let now = NOW
  const { svc, token, guard } = makeService(port, { now: () => now })
  try {
    await svc.enable(port)
    const first = token()
    guard().check(first, IP, now)
    const id = svc.status().deviceRequest!.id
    now += APPROVAL_TIMEOUT_MS
    assert.equal(svc.decideDevice(id, true), false, '마감이 지난 승인은 안 된다')
    assert.notEqual(token(), first)
    assert.equal(svc.status().qrExpiresAt, now + QR_TTL_MS)
    assert.equal(svc.status().lastConnectFail?.reason, 'approval_timeout')
    const again = guard().check(first, IP, now + 1)
    assert.equal(again.ok ? 'ok' : again.code, 'approval_timeout')
  } finally {
    await svc.shutdown(10)
  }
})

test('/v2/call claimDeviceToken: 승인받은 휴대폰이 새 토큰을 받으면 QR이 거둬지고 새 해시가 저장된다 · hello가 device-token을 알린다', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const { svc, token, config } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const qrToken = token()
    const hello = await httpsPost(port, '/v2/call', qrToken, { method: 'hello', args: [{ capabilities: ['device-token'] }] })
    assert.equal(hello.body.error, 'approval_pending')
    assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, true), true)
    const ok = await httpsPost(port, '/v2/call', qrToken, { method: 'hello', args: [{ capabilities: ['device-token'] }] })
    assert.deepEqual(ok.body.result.capabilities, ['device-token'])
    const claimed = await httpsPost(port, '/v2/call', qrToken, { method: 'claimDeviceToken', args: [] })
    assert.equal(claimed.status, 200)
    const device: string = claimed.body.result.token
    assert.ok(device && device !== qrToken)
    assert.deepEqual(config().phones!.map((p) => p.tokenHash), [hashToken(device)], '휴대폰 슬롯으로 저장 — 앱을 다시 켜도 그대로')
    assert.equal(config().tokenHash, null)
    assert.equal(config().isTokenUsed, true)
    assert.equal(svc.status().isQrReady, false, 'QR을 거둔다')
    const old = await httpsGet(port, '/v1/status', qrToken)
    assert.equal(old.body.error, 'token_revoked')
    const now = await httpsGet(port, '/v1/status', device)
    assert.equal(now.status, 200)
    const twice = await httpsPost(port, '/v2/call', device, { method: 'claimDeviceToken', args: [] })
    assert.equal(twice.body.error, 'scope_denied')
  } finally {
    await svc.shutdown(10)
  }
})

test('/v2/call claimDeviceToken 끊김 대비: 같은 QR 토큰으로 다시 부르면 같은 기기 토큰, 다른 메서드·경로는 token_revoked, 기기 토큰을 쓰면 끝', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const { svc, token } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const qrToken = token()
    await httpsPost(port, '/v2/call', qrToken, { method: 'hello', args: [{ capabilities: ['device-token'] }] })
    assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, true), true)
    const first = await httpsPost(port, '/v2/call', qrToken, { method: 'claimDeviceToken', args: [] })
    const device: string = first.body.result.token
    const again = await httpsPost(port, '/v2/call', qrToken, { method: 'claimDeviceToken', args: [] })
    assert.equal(again.status, 200)
    assert.equal(again.body.result.token, device, '응답을 못 받은 휴대폰이 다시 물으면 같은 기기 토큰')
    const otherMethod = await httpsPost(port, '/v2/call', qrToken, { method: 'hello', args: [{ capabilities: [] }] })
    assert.equal(otherMethod.body.error, 'token_revoked')
    const otherPath = await httpsGet(port, '/v1/status', qrToken)
    assert.equal(otherPath.body.error, 'token_revoked')
    assert.equal((await httpsGet(port, '/v1/status', device)).status, 200)
    const closed = await httpsPost(port, '/v2/call', qrToken, { method: 'claimDeviceToken', args: [] })
    assert.equal(closed.body.error, 'token_revoked', '기기 토큰이 쓰인 뒤에는 QR 토큰 완전 폐기')
  } finally {
    await svc.shutdown(10)
  }
})

// ── 기기 토큰은 앱을 다시 켜도 다시 바꿔 받지 못한다 · 새 QR을 내면 다시 받을 수 있다 ─────────

/** 승인받은 휴대폰이 /v2/call claimDeviceToken으로 기기 토큰을 받고 끈다 — 저장된 설정과 기기 토큰을 돌려준다 */
async function claimedConfig() {
  const port = await freePort()
  const { svc, token, config } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const qrToken = token()
    await httpsPost(port, '/v2/call', qrToken, { method: 'hello', args: [{ capabilities: ['device-token'] }] })
    assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, true), true)
    const claimed = await httpsPost(port, '/v2/call', qrToken, { method: 'claimDeviceToken', args: [] })
    const device: string = claimed.body.result.token
    assert.ok(device)
    return { saved: config(), device }
  } finally {
    await svc.shutdown(10)
  }
}

test('기기 토큰을 받은 뒤 앱을 다시 켜면(저장된 설정으로 다시 만들기) 기기 토큰을 또 바꿔 받지 못한다', { timeout: 20_000 }, async () => {
  const { saved, device } = await claimedConfig()
  assert.equal(saved.phones!.length, 1, '기기 토큰을 받은 휴대폰이 슬롯으로 저장된다')
  const port = await freePort()
  const { svc, guard } = makeService(port, v2Deps, { ...saved, port })
  try {
    assert.equal(guard().current.phones!.length, 1, '다시 켠 guard도 그 휴대폰을 안다')
    assert.equal(guard().check(device, IP, Date.now()).ok, true, '기기 토큰은 그대로 통과')
    assert.equal(guard().claimPhoneToken(device, IP, Date.now()), null, '다시 켠 뒤에도 기기 토큰은 다시 바꿔 받지 못한다')
    await svc.enable(port)
    const twice = await httpsPost(port, '/v2/call', device, { method: 'claimDeviceToken', args: [] })
    assert.equal(twice.body.error, 'scope_denied')
  } finally {
    await svc.shutdown(10)
  }
})

test('기기 토큰을 받은 뒤 새 QR을 다시 만들면 isDeviceToken이 지워지고, 새 QR 토큰은 승인 뒤 다시 기기 토큰으로 바꿔 받을 수 있다 (다시 켜도 그대로)', { timeout: 20_000 }, async () => {
  const { saved } = await claimedConfig()
  const port = await freePort()
  const first = makeService(port, v2Deps, { ...saved, port })
  let reopenedSaved!: RemoteConfig
  try {
    await first.svc.regenerate()
    assert.equal(first.config().phones!.length, 1, '새 QR을 내도 연결된 휴대폰은 그대로 남는다')
    assert.ok(first.config().tokenHash, '새 QR 열쇠가 생긴다')
    reopenedSaved = first.config()
  } finally {
    await first.svc.shutdown(10)
  }
  // 새 QR을 낸 뒤 다시 켜도 기기 토큰으로 잘못 알지 않는다
  const { svc, token, guard } = makeService(port, v2Deps, reopenedSaved)
  try {
    assert.equal(guard().current.phones!.length, 1)
    await svc.regenerate()
    const qrToken = token()
    const pending = guard().check(qrToken, IP, Date.now())
    assert.equal(pending.ok ? 'ok' : pending.code, 'approval_pending')
    assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, true), true)
    const device = guard().claimPhoneToken(qrToken, IP, Date.now())
    assert.ok(device && device !== qrToken, '새 QR 토큰은 다시 기기 토큰으로 바꿔 받는다')
    assert.equal(guard().current.phones!.length, 2, '두 번째 휴대폰이 붙어도 첫 휴대폰은 그대로 (총 2대)')
  } finally {
    await svc.shutdown(10)
  }
})

// ── 휴대폰 여러 대 동시 연결 (12-11 대표 지시 2번) ─────────

test('휴대폰 두 대가 동시에 붙고, 한 대만 끊어도 다른 한 대는 그대로 — 새 QR도 붙은 휴대폰을 끊지 않는다', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const { svc, token } = makeService(port, v2Deps)
  try {
    await svc.enable(port)
    const pair = async (qr: string) => {
      const hello = await httpsPost(port, '/v2/call', qr, { method: 'hello', args: [{ capabilities: ['device-token'] }] })
      assert.equal(hello.body.error, 'approval_pending', JSON.stringify(hello.body))
      assert.equal(svc.decideDevice(svc.status().deviceRequest!.id, true), true)
      const claimed = await httpsPost(port, '/v2/call', qr, { method: 'claimDeviceToken', args: [] })
      return claimed.body.result.token as string
    }
    const a = await pair(token())
    assert.equal(svc.status().phones.length, 1)
    assert.equal(svc.status().isQrReady, false, '붙은 뒤에는 QR을 거둔다')
    await svc.regenerate()
    assert.equal((await httpsGet(port, '/v1/status', a)).status, 200, '새 QR을 만들어도 첫 휴대폰은 끊기지 않는다')
    const b = await pair(token())
    assert.equal(svc.status().phones.length, 2)
    assert.equal((await httpsGet(port, '/v1/status', a)).status, 200)
    assert.equal((await httpsGet(port, '/v1/status', b)).status, 200, '두 대가 동시에 통과')
    const [first, second] = svc.status().phones
    assert.notEqual(first.id, second.id)
    svc.revokePhoneSlot(first.id)
    assert.equal((await httpsGet(port, '/v1/status', a)).body.error, 'token_revoked', '끊은 휴대폰만 거절')
    assert.equal((await httpsGet(port, '/v1/status', b)).status, 200, '다른 휴대폰은 그대로')
    assert.equal(svc.status().phones.length, 1)
    assert.equal(svc.revokePhoneSlot('없는id').phones.length, 1, '없는 id는 아무 일도 없다')
  } finally {
    await svc.shutdown(10)
  }
})

test('예전 저장값(대표 자리의 기기 토큰 1대)은 휴대폰 슬롯으로 옮겨져 그대로 붙는다', () => {
  const device = newToken()
  const g = new AuthGuard({ tokenHash: hashToken(device), revoked: [], isDeviceToken: true }, () => {}, { isApproved: true })
  assert.equal(g.current.tokenHash, null)
  assert.equal(g.current.isDeviceToken, undefined)
  assert.equal(g.current.phones!.length, 1)
  assert.equal(g.check(device, IP, NOW).ok, true)
})

test('휴대폰은 8대까지 — 가득 차면 새 휴대폰은 기기 토큰을 못 받는다', () => {
  const full = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, label: '', tokenHash: hashToken(newToken()), createdAt: 0, lastSeenAt: null }))
  const g = new AuthGuard({ tokenHash: null, revoked: [], phones: full }, () => {}, { isApproved: false })
  const { token } = g.rotate(NOW)
  g.check(token, IP, NOW)
  g.decidePhone(g.phoneRequest!.id, true, NOW + 10)
  assert.equal(g.claimPhoneToken(token, IP, NOW + 20), null)
})

// ── 1.x에서 연결한 휴대폰 옮기기 (2.0.0으로 올린 뒤 새 QR을 내도 끊기지 않게) ─────────

/** 1.10.1이 저장한 모양 그대로 (git show v1.10.1:app/src/main/remote/service.ts의 save) — phones·isDeviceToken 칸이 없다 */
const saved1x = (port: number, tokenHash: string | null, isTokenUsed: boolean) =>
  ({ isEnabled: true, port, host: '', tokenHash, revoked: [], peers: [], isTokenUsed, lanOnly: false, isLanNoticeSeen: true, isTsNoticeSeen: true, mode: 'router' }) as Partial<RemoteConfig>

for (const [name, extra] of [['1.10.1 저장값', {}], ['2.0.0-beta.1이 한 번 저장한 1.x 저장값', { phones: [] }]] as const) {
  test(`${name}: 연결된 휴대폰은 새 QR을 거듭 내고 앱을 다시 켜도 같은 열쇠로 통과한다`, { timeout: 20_000 }, async () => {
    const port = await freePort()
    const T = newToken()
    const first = makeService(port, v2Deps, { ...saved1x(port, hashToken(T), true), ...extra }, true)
    let saved!: RemoteConfig
    let slotId = ''
    try {
      assert.equal(first.config().tokenHash, null, '켜자마자 옮긴 값이 저장된다')
      assert.equal(first.config().phones!.length, 1)
      slotId = first.config().phones![0].id
      await first.svc.init()
      assert.equal((await httpsGet(port, '/v1/status', T)).status, 200)
      await first.svc.regenerate()
      await first.svc.regenerate()
      assert.equal((await httpsGet(port, '/v1/status', T)).status, 200, '새 QR을 내도 끊기지 않는다')
      assert.ok(first.token() && first.token() !== T)
      assert.equal((await httpsGet(port, '/v1/status', first.token())).body.error, 'approval_pending', '새 QR은 승인부터')
      saved = first.config()
    } finally {
      await first.svc.shutdown(10)
    }
    const again = makeService(port, v2Deps, saved, true)
    try {
      await again.svc.init()
      assert.equal((await httpsGet(port, '/v1/status', T)).status, 200, '다시 켜도 통과')
      assert.deepEqual(again.svc.status().phones.map((p) => p.id), [slotId], '휴대폰은 한 대 그대로 (승인 전 QR 열쇠가 더해지지 않는다)')
      again.svc.revokePhoneSlot(slotId)
      assert.equal((await httpsGet(port, '/v1/status', T)).body.error, 'token_revoked', '기기 목록에서 끊을 수 있다')
    } finally {
      await again.svc.shutdown(10)
    }
  })
}

for (const isAsked of [false, true]) {
  test(`2.0.0의 승인 전 QR 열쇠(${isAsked ? '승인 요청까지 함' : 'QR만 만듦'})는 앱을 다시 켜도 휴대폰으로 옮겨지지 않고, 승인 없이는 통과하지 못한다`, { timeout: 20_000 }, async () => {
    const port = await freePort()
    const first = makeService(port, v2Deps)
    let qr = ''
    try {
      await first.svc.enable(port)
      qr = first.token()
      if (isAsked) assert.equal((await httpsGet(port, '/v1/status', qr)).body.error, 'approval_pending')
      first.svc.setHost('') // 승인 전 상태로 저장이 한 번 더 일어나도
    } finally {
      await first.svc.shutdown(10)
    }
    const saved = first.config()
    assert.deepEqual([saved.tokenHash, saved.isTokenUsed, saved.phones], [hashToken(qr), false, []])
    const again = makeService(port, v2Deps, saved, true)
    try {
      await again.svc.init()
      assert.deepEqual(again.svc.status().phones, [])
      assert.equal((await httpsGet(port, '/v1/status', qr)).body.error, 'qr_expired')
      await again.svc.regenerate()
      assert.equal((await httpsGet(port, '/v1/status', qr)).body.error, 'token_revoked')
      assert.deepEqual(again.svc.status().phones, [])
    } finally {
      await again.svc.shutdown(10)
    }
  })
}

test('연결된 휴대폰이 있는 채로 낸 승인 전 QR 열쇠도 다시 켤 때 옮겨지지 않는다', { timeout: 20_000 }, async () => {
  const { saved, device } = await claimedConfig()
  assert.equal(saved.isTokenUsed, true, '붙은 적 있음이 저장된 상태에서 새 QR을 낸다')
  const port = await freePort()
  const first = makeService(port, v2Deps, { ...saved, port }, true)
  await first.svc.regenerate()
  const qr = first.token()
  assert.equal(first.guard().check(device, IP, Date.now()).ok, true)
  first.svc.setHost('')
  const again = makeService(port, v2Deps, first.config(), true)
  assert.equal(again.guard().current.phones!.length, 1)
  const r = again.guard().check(qr, IP, Date.now())
  assert.equal(r.ok ? 'ok' : r.code, 'qr_expired')
  assert.equal(again.guard().check(device, IP, Date.now()).ok, true)
})

test('1.x에서 QR만 만들고 연결하지 않은 열쇠는 옮기지 않는다 — 2.0.0에서는 만료로 답하고 새 QR이 필요하다', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const T = newToken()
  const { svc } = makeService(port, v2Deps, saved1x(port, hashToken(T), false), true)
  try {
    await svc.init()
    assert.deepEqual(svc.status().phones, [])
    assert.equal((await httpsGet(port, '/v1/status', T)).body.error, 'qr_expired')
  } finally {
    await svc.shutdown(10)
  }
})

test('adoptConnectedPhone: 열쇠가 없거나 붙은 적이 없거나 8대가 가득 차면 그대로 둔다', () => {
  const full = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, label: '', tokenHash: hashToken(newToken()), createdAt: 0, lastSeenAt: null }))
  const T = hashToken(newToken())
  for (const [state, isUsed] of [[{ tokenHash: null, revoked: [] }, true], [{ tokenHash: T, revoked: [] }, false], [{ tokenHash: T, revoked: [], phones: full }, true]] as const) {
    const s = state as Parameters<typeof adoptConnectedPhone>[0]
    assert.equal(adoptConnectedPhone(s, isUsed), s)
  }
})
