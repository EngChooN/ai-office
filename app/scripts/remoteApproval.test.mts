// 새 휴대폰 연결 승인·QR 5분 만료·연결 실패 알림·연결 통로 자동으로 고치기 — pnpm test
import assert from 'node:assert/strict'
import https from 'node:https'
import net from 'node:net'
import { test } from 'node:test'
import { APPROVAL_TIMEOUT_MS, AuthGuard, phoneGateDecision, QR_TTL_MS, type PhoneGateEvent } from '../src/main/remote/auth.ts'
import { handleRequest, type RemoteOfficePort } from '../src/main/remote/handler.ts'
import { AUTO_PORT_RANGE, DEFAULT_REMOTE_CONFIG, isPortFree, portCandidates, RemoteService, type RemoteConfig, type RemoteDeps } from '../src/main/remote/service.ts'
import { V2_METHODS } from '../src/main/remote/v2.ts'
import { pairWithHost, type PairFailure } from '../src/main/peer/pairing.ts'
import { createPairTransport } from '../src/main/peer/peerTransport.ts'
import { METHOD_ACCESS } from '../src/shared/workspace.ts'
import { SECRETARY_TOOLS } from '../src/shared/secretaryTools.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'

const NOW = 1_800_000_000_000
const IP = '192.168.0.20'

const office: RemoteOfficePort = { view: () => ({ staff: [], tasks: [] }), decide: () => false, answerQuestion: () => false, reviewPlan: () => false, instruct: () => {} }

function gated(isApproved = false, events: PhoneGateEvent[] = []) {
  const g = new AuthGuard({ tokenHash: null, revoked: [] }, () => {}, { isApproved, onEvent: (e) => void events.push(e) })
  return { g, events }
}

// ── 순수 판단 ──────────────────────────────────────────

test('phoneGateDecision: 승인됨 → ok, 반려·시간 초과는 그대로, 대기는 마감 전후, QR은 5분·발급 시각 모름은 만료', () => {
  const base = { approved: false, closed: null, pending: null, issuedAt: NOW } as const
  assert.equal(phoneGateDecision({ ...base, approved: true }, NOW, QR_TTL_MS), 'ok')
  assert.equal(phoneGateDecision({ ...base, closed: 'approval_denied' }, NOW, QR_TTL_MS), 'denied')
  assert.equal(phoneGateDecision({ ...base, closed: 'approval_timeout' }, NOW, QR_TTL_MS), 'timeout')
  const pending = { id: 'x', ip: IP, requestedAt: NOW, expiresAt: NOW + 1000 }
  assert.equal(phoneGateDecision({ ...base, pending }, NOW + 999, QR_TTL_MS), 'pending')
  assert.equal(phoneGateDecision({ ...base, pending }, NOW + 1000, QR_TTL_MS), 'pending_timeout')
  assert.equal(phoneGateDecision(base, NOW + QR_TTL_MS, QR_TTL_MS), 'request', '딱 5분까지는 받는다')
  assert.equal(phoneGateDecision(base, NOW + QR_TTL_MS + 1, QR_TTL_MS), 'expired')
  assert.equal(phoneGateDecision({ ...base, issuedAt: null }, NOW, QR_TTL_MS), 'expired')
  assert.equal(QR_TTL_MS, 5 * 60_000)
})

test('portCandidates: 지금 번호 다음부터 범위를 한 바퀴, 지금 번호·skip은 빼고, 범위 밖 번호면 처음부터', () => {
  const r = { from: 100, to: 104 }
  assert.deepEqual(portCandidates(102, r), [103, 104, 100, 101])
  assert.deepEqual(portCandidates(104, r, new Set([100])), [101, 102, 103])
  assert.deepEqual(portCandidates(5000, r), [100, 101, 102, 103, 104])
  assert.equal(portCandidates(AUTO_PORT_RANGE.from).length, AUTO_PORT_RANGE.to - AUTO_PORT_RANGE.from)
})

test('isPortFree: 누가 쓰는 번호는 false, 비면 true (실제로 열어 본다)', async () => {
  const s = net.createServer()
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()))
  const used = (s.address() as net.AddressInfo).port
  assert.equal(await isPortFree(used, '127.0.0.1'), false)
  await new Promise<void>((r) => s.close(() => r()))
  assert.equal(await isPortFree(used, '127.0.0.1'), true)
})

// ── AuthGuard 승인 단계 ──────────────────────────────────

test('승인 단계: 새 토큰 첫 연결은 대기 → 요청 이벤트 한 번, 승인하면 연결, 등록된 기기 토큰은 그대로', () => {
  const { g, events } = gated()
  const { token } = g.rotate(NOW)
  assert.equal(g.qrExpiresAt, NOW + QR_TTL_MS)
  const first = g.check(token, IP, NOW + 1000)
  assert.deepEqual(first, { ok: false, code: 'approval_pending', expiresAt: NOW + 1000 + APPROVAL_TIMEOUT_MS })
  assert.equal(g.isTokenUsed, false, '승인 전에는 붙은 적 없음')
  assert.equal(g.check(token, IP, NOW + 2000).ok, false)
  assert.equal(events.filter((e) => e.type === 'request').length, 1, '다시 물어도 요청은 한 번')
  const req = g.phoneRequest!
  assert.equal(g.decidePhone('other', true), false, '다른 id는 무시')
  assert.equal(g.decidePhone(req.id, true), true)
  assert.deepEqual(g.check(token, IP, NOW + 3000), { ok: true, slot: 'phone' })
  assert.equal(g.isTokenUsed, true)
  assert.equal(g.qrExpiresAt, null, '승인되면 만료 없음')
  // 5분이 지나도 승인된 휴대폰은 계속
  assert.equal(g.check(token, IP, NOW + QR_TTL_MS * 10).ok, true)
  // 이미 등록된 기기(저장된 isTokenUsed)는 승인 없이 — 토큰을 다시 내기 전까지
  const reg = new AuthGuard({ tokenHash: g.current.tokenHash, revoked: [] }, () => {}, { isApproved: true })
  assert.equal(reg.check(token, IP, NOW).ok, true)
})

test('승인 단계: 반려 → approval_denied, 시간 초과 → approval_timeout, QR 5분 지남 → qr_expired (이벤트는 한 번씩)', () => {
  const denied = gated()
  const t1 = denied.g.rotate(NOW).token
  denied.g.check(t1, IP, NOW)
  assert.equal(denied.g.decidePhone(denied.g.phoneRequest!.id, false, NOW + 5), true)
  assert.deepEqual(denied.g.check(t1, IP, NOW + 10), { ok: false, code: 'approval_denied' })
  assert.deepEqual(denied.events.at(-1), { type: 'closed', reason: 'approval_denied', ip: IP, at: NOW + 5 })

  const late = gated()
  const t2 = late.g.rotate(NOW).token
  late.g.check(t2, IP, NOW)
  assert.deepEqual(late.g.check(t2, IP, NOW + APPROVAL_TIMEOUT_MS), { ok: false, code: 'approval_timeout' })
  assert.equal(late.g.phoneRequest, null)
  assert.equal(late.events.filter((e) => e.type === 'closed' && e.reason === 'approval_timeout').length, 1)
  // 타이머로 끝내기: 마감 전엔 그대로, 지나면 한 번
  const timer = gated()
  const t3 = timer.g.rotate(NOW).token
  timer.g.check(t3, IP, NOW)
  assert.equal(timer.g.expirePhoneRequest(NOW + 10), false)
  assert.equal(timer.g.expirePhoneRequest(NOW + APPROVAL_TIMEOUT_MS), true)
  assert.equal(timer.g.expirePhoneRequest(NOW + APPROVAL_TIMEOUT_MS * 2), false)

  const old = gated()
  const t4 = old.g.rotate(NOW).token
  assert.deepEqual(old.g.check(t4, IP, NOW + QR_TTL_MS + 1), { ok: false, code: 'qr_expired' })
  old.g.check(t4, IP, NOW + QR_TTL_MS + 2)
  assert.equal(old.events.filter((e) => e.type === 'closed' && e.reason === 'qr_expired').length, 1)
  // 새 QR(rotate)이면 다시 처음부터
  const t5 = old.g.rotate(NOW + QR_TTL_MS + 3).token
  assert.equal(old.g.check(t5, IP, NOW + QR_TTL_MS + 4).ok, false)
  assert.ok(old.g.phoneRequest)
})

test('승인 단계가 꺼진 AuthGuard(예전 동작)는 토큰이 맞으면 바로 연결', () => {
  const g = new AuthGuard({ tokenHash: null, revoked: [] })
  const { token } = g.rotate(NOW)
  assert.equal(g.isPhoneGateOn, false)
  assert.equal(g.qrExpiresAt, null)
  assert.equal(g.check(token, IP, NOW + QR_TTL_MS * 3).ok, true)
})

test('휴대폰 응답: 대기 403 approval_pending(+retryAfterSec·expiresAt·Retry-After), 반려 403, 만료 401 qr_expired', () => {
  const { g } = gated()
  const { token } = g.rotate(NOW)
  const req = (now: number) => handleRequest({ method: 'GET', url: '/v1/status', authorization: `Bearer ${token}`, ip: IP } as never, { guard: g, office, serverVersion: '9', now, isReady: true }) as { status: number; headers: Record<string, string>; body: Record<string, unknown> }
  const r = req(NOW)
  assert.equal(r.status, 403)
  assert.equal(r.body.error, 'approval_pending')
  assert.equal(r.body.retryAfterSec, 2)
  assert.equal(r.headers['Retry-After'], '2')
  assert.equal(r.body.expiresAt, NOW + APPROVAL_TIMEOUT_MS)
  g.decidePhone(g.phoneRequest!.id, false)
  assert.deepEqual([req(NOW + 1).status, req(NOW + 1).body.error], [403, 'approval_denied'])
  const { g: g2 } = gated()
  const t2 = g2.rotate(NOW).token
  const r2 = handleRequest({ method: 'GET', url: '/v1/status', authorization: `Bearer ${t2}`, ip: IP } as never, { guard: g2, office, serverVersion: '9', now: NOW + QR_TTL_MS + 1, isReady: true }) as { status: number; body: Record<string, unknown> }
  assert.deepEqual([r2.status, r2.body.error], [401, 'qr_expired'])
})

// ── RemoteService ───────────────────────────────────────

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

function makeService(port: number, extra: Partial<RemoteDeps> = {}, saved: Partial<RemoteConfig> = {}) {
  let config: RemoteConfig = { ...DEFAULT_REMOTE_CONFIG, port, mode: 'router', ...saved }
  let keys: { keyPem: string; certPem: string } | null = null
  const alerts: string[] = []
  let changes = 0
  const svc = new RemoteService({
    office,
    serverVersion: '9.9.9',
    loadConfig: () => config,
    saveConfig: (c) => (config = c),
    loadKeys: () => keys,
    saveKeys: (k) => (keys = k),
    alert: (title) => void alerts.push(title),
    changed: () => void changes++,
    upnp: null,
    listenHost: '127.0.0.1',
    phoneApproval: true,
    ...extra,
  })
  const token = () => (svc as unknown as { shownToken: { token: string } | null }).shownToken?.token ?? ''
  return { svc, config: () => config, alerts, changes: () => changes, token }
}

test('RemoteService: 새 휴대폰은 PC 승인 창(deviceRequest) → 승인하면 연결되고 QR을 거둔다, 이미 등록된 기기는 다시 켜도 그대로', async () => {
  const port = await freePort()
  const { svc, config, alerts, token } = makeService(port)
  await svc.enable(port)
  const st = svc.status()
  assert.ok(st.qrExpiresAt && st.qrExpiresAt > Date.now() && st.qrExpiresAt <= Date.now() + QR_TTL_MS)
  assert.equal(svc.qr()?.expiresAt, st.qrExpiresAt)
  const tk = token()
  const r = await httpsGet(port, '/v1/status', tk)
  assert.deepEqual([r.status, r.body.error], [403, 'approval_pending'])
  const req = svc.status().deviceRequest!
  assert.deepEqual([req.via, req.label, req.ip.replace(/^::ffff:/, '')], ['qr', null, '127.0.0.1'])
  assert.equal(alerts.length, 1, 'PC 알림 한 번')
  assert.equal(svc.status().isQrReady, true, '승인 전에는 QR이 그대로')
  assert.equal(svc.decideDevice('nope', true), false)
  assert.equal(svc.decideDevice(req.id, true), true)
  assert.equal(svc.status().deviceRequest, null)
  const ok = await httpsGet(port, '/v1/status', tk)
  assert.equal(ok.status, 200)
  assert.equal(svc.status().isQrReady, false, '붙으면 QR을 거둔다')
  assert.equal(svc.status().qrExpiresAt, null)
  assert.equal(config().isTokenUsed, true)
  await svc.shutdown(10)
  // 앱을 다시 켜도 등록된 휴대폰은 승인 없이
  const again = makeService(port, {}, { ...config(), isEnabled: true })
  await again.svc.init()
  assert.equal((await httpsGet(port, '/v1/status', tk)).status, 200)
  await again.svc.shutdown(10)
})

test('RemoteService: 반려·시간 초과는 lastConnectFail로 PC 화면에, 새 QR이면 다시 처음부터', async () => {
  const port = await freePort()
  const { svc, token } = makeService(port, { phoneApproval: { approvalTimeoutMs: 60 } })
  try {
    await svc.enable(port)
    const denied = token()
    await httpsGet(port, '/v1/status', denied)
    svc.decideDevice(svc.status().deviceRequest!.id, false)
    assert.equal(svc.status().lastConnectFail?.reason, 'denied')
    // 반려되면 새 QR을 바로 만든다 — 반려된 휴대폰에는 끝난 이유를 그대로 알려 준다
    assert.notEqual(token(), denied)
    assert.equal((await httpsGet(port, '/v1/status', denied)).body.error, 'approval_denied')
    // 시간 초과: 휴대폰이 다시 묻지 않아도 타이머가 끝낸다
    await svc.regenerate()
    const late = token()
    assert.equal((await httpsGet(port, '/v1/status', late)).body.error, 'approval_pending')
    await new Promise((r) => setTimeout(r, 150))
    assert.equal(svc.status().deviceRequest, null)
    assert.equal(svc.status().lastConnectFail?.reason, 'approval_timeout')
    assert.equal((await httpsGet(port, '/v1/status', late)).body.error, 'approval_timeout')
    // 새 QR이면 다시 처음부터
    assert.equal((await httpsGet(port, '/v1/status', token())).body.error, 'approval_pending')
  } finally {
    await svc.shutdown(10)
  }
})

test('RemoteService: QR 5분이 지나면 qr_expired + 연결 실패 띠', async () => {
  const port = await freePort()
  let now = Date.now()
  const { svc, token } = makeService(port, { now: () => now })
  await svc.enable(port)
  now += QR_TTL_MS + 1
  const r = await httpsGet(port, '/v1/status', token())
  assert.deepEqual([r.status, r.body.error], [401, 'qr_expired'])
  assert.equal(svc.status().lastConnectFail?.reason, 'qr_expired')
  await svc.shutdown(10)
})

test('autoFixPort: 통로가 겹쳐(port_in_use) 못 켰으면 빈 번호로 바꿔 다시 켜고 새 번호를 돌려준다, 꺼져 있으면 not_enabled', async () => {
  const blocker = net.createServer()
  await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', () => r()))
  const used = (blocker.address() as net.AddressInfo).port
  const next = await freePort()
  const { svc, config } = makeService(used, { isPortFree: async (p) => p === next, portRange: { from: next - 1, to: next } })
  assert.equal((await svc.autoFixPort()).ok, false)
  await svc.enable(used)
  assert.equal(svc.status().error, 'port_in_use')
  try {
    const r = await svc.autoFixPort()
    assert.equal(r.ok, true)
    assert.equal(r.ok && r.port, next)
    assert.deepEqual([svc.status().isListening, svc.status().error, svc.status().port, config().port], [true, null, next, next])
  } finally {
    await svc.shutdown(10)
    await new Promise<void>((r) => blocker.close(() => r()))
  }
  const none = makeService(await freePort(), { isPortFree: async () => false })
  await none.svc.enable(none.config().port)
  const r = await none.svc.autoFixPort()
  assert.deepEqual([r.ok, !r.ok && r.reason], [false, 'no_free_port'])
  await none.svc.shutdown(10)
})

test('autoFixPort: 자동 점검(checkNetwork·refreshTailscale)과 겹쳐도 켜진 채 오류가 남지 않고, 켜는 중에 끄면 꺼진 채로 끝난다', async () => {
  const blocker = net.createServer()
  await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', () => r()))
  const used = (blocker.address() as net.AddressInfo).port
  const cli = JSON.stringify({ BackendState: 'Running', Self: { HostName: 'b', DNSName: 'b.t.ts.net.', TailscaleIPs: ['100.64.0.9'] } })
  const slow = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 5))
  try {
    for (const mode of ['tailscale', 'lan'] as const) {
      const next = await freePort()
      const { svc } = makeService(
        used,
        {
          isPortFree: async (p) => p === next,
          portRange: { from: next - 1, to: next },
          tailscaleCli: () => slow({ kind: 'ok' as const, out: cli }),
          gateway: () => slow(null),
          networkInterfaces: () => ({ en0: [{ address: '192.168.0.10', family: 'IPv4', internal: false, netmask: '255.255.255.0', mac: '00:00:00:00:00:01', cidr: '192.168.0.10/24' }], utun3: [{ address: '100.64.0.9', family: 'IPv4', internal: false, netmask: '255.255.255.255', mac: '00:00:00:00:00:00', cidr: '100.64.0.9/32' }] }),
        },
        { mode, lanOnly: mode === 'lan' },
      )
      await svc.enable(used)
      assert.equal(svc.status().error, 'port_in_use', mode)
      const [fixed] = await Promise.all([svc.autoFixPort(), svc.checkNetwork(), svc.refreshTailscale()])
      assert.equal(fixed.ok, true, mode)
      assert.deepEqual([svc.status().isListening, svc.status().error, svc.status().port], [true, null, next], mode)
      await svc.disable()
      await Promise.all([svc.enable(next), svc.checkNetwork(), svc.disable()])
      assert.deepEqual([svc.status().isListening, svc.status().isEnabled], [false, false], mode)
      await svc.shutdown(10)
    }
  } finally {
    await new Promise<void>((r) => blocker.close(() => r()))
  }
})

test('연결 코드(휴대폰): 틀리면 lastConnectFail wrong_code(남은 기회), 맞히면 토큰을 받지만 PC 승인 전엔 approval_pending · via code·휴대폰 이름', { timeout: 20_000 }, async () => {
  const port = await freePort()
  const { svc } = makeService(port, {
    v2: { call: () => undefined, attachment: () => null, attachmentsRoot: () => '/x', saveUpload: () => ({ id: 'x', name: 'x', path: '/x', mime: '', size: 0 }) },
    peer: { ownName: () => 'B컴' },
  })
  try {
    await svc.enable(port)
    const win = (await svc.openPairing('phone'))!
    await assert.rejects(pairWithHost(createPairTransport('127.0.0.1', port), { code: '2222-2222-2222', clientName: '내 폰', kind: 'phone' }), (e: PairFailure) => e.code === 'wrong_code')
    const fail = svc.status().lastConnectFail!
    assert.equal(fail.reason, 'wrong_code')
    assert.equal(fail.remaining, 2)
    const r = await pairWithHost(createPairTransport('127.0.0.1', port), { code: win.code, clientName: '내 폰', kind: 'phone' })
    const first = await httpsGet(port, '/v1/status', r.token)
    assert.deepEqual([first.status, first.body.error], [403, 'approval_pending'])
    const req = svc.status().deviceRequest!
    assert.deepEqual([req.via, req.label], ['code', '내 폰'])
    svc.decideDevice(req.id, true)
    assert.equal((await httpsGet(port, '/v1/status', r.token)).status, 200)
  } finally {
    await svc.shutdown(10)
  }
})

// ── 등록·문구 ───────────────────────────────────────────

test('새 메서드 등록: 원격 v2는 PC 전용(open_on_pc), 워크스페이스 write, 비서 도구 제외, 문구는 4개 언어', () => {
  for (const m of ['remoteAutoFixPort', 'remoteDecideDevice'] as const) {
    assert.equal(V2_METHODS[m].cls, 'P', m)
    assert.equal(METHOD_ACCESS[m], 'write', m)
    assert.equal(SECRETARY_TOOLS[m].kind, 'exclude', m)
  }
  for (const k of ['connect.device.askTitle', 'connect.device.askBody', 'connect.fail.wrong_code', 'connect.fail.qr_expired', 'connect.fail.denied', 'connect.fail.approval_timeout']) {
    const e = (DICT as Record<string, Record<string, string>>)[k]
    assert.ok(e && e.ko && e.en && e.ja && e.zh, k)
  }
})
