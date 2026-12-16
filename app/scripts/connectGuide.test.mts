// 휴대폰·PC 연결 안내 — 저장값·카드 조건 순수 함수, Tailscale 계정·기기 읽기, 휴대폰으로 나가는 응답에서 계정 빼기, Tailscale 앱 열기 명령
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARD_SNOOZE_MS, clearDraft, connectCardOf, DEFAULT_CONNECT_GUIDE, finishStep, markConnected, markDisconnected, noteDecision, recordCardShown, resumableDraft, resumeStep, sanitizeConnectGuide, snoozeCard, startDraft, type ConnectCardFacts } from '../src/shared/connectGuide.ts'
import { DEFAULT_SETTINGS, withSettingsDefaults } from '../src/shared/types.ts'
import { openTailscaleApp, parseTailscaleDevices, tailscaleOpenCommand, tsDeviceKind } from '../src/main/remote/lan.ts'
import { stripAttachmentPaths } from '../src/main/remote/v2.ts'
import { EventHub } from '../src/main/remote/events.ts'
import { REMOTE_BLOCKED_SETTINGS } from '../src/main/remoteGuard.ts'

const fresh = () => sanitizeConnectGuide(undefined)
const t0 = Date.UTC(2026, 11, 16, 12, 0, 0)
const facts = (o: Partial<ConnectCardFacts> = {}): ConnectCardFacts => ({ isOnboarded: true, staffCount: 1, pendingDecisions: 1, hasPhone: false, isRemoteScreen: false, ...o })

test('저장값: 없거나 깨져도 기본값, 일부만 깨지면 그 부분만', () => {
  for (const bad of [undefined, null, 5, 'x', [], { connected: 'phone', draft: 7, card: [] }]) assert.deepEqual(sanitizeConnectGuide(bad), DEFAULT_CONNECT_GUIDE)
  const g = sanitizeConnectGuide({ connected: ['phone', 'phone', 'tv', 'pc'], draft: { target: 'pc', direction: 'x', method: 'wat', doneStep: 99.7, updatedAt: 'a' }, card: { shownCount: -3, snoozedAt: [1, 'b', 2, 3], hasSeenDecision: 'yes' } })
  assert.deepEqual(g.connected, ['phone', 'pc'])
  assert.deepEqual(g.draft, { target: 'pc', direction: 'out', method: 'tailscale', doneStep: 5, updatedAt: 0 })
  assert.deepEqual(g.card, { shownCount: 0, lastShownDay: null, snoozedAt: [1, 2], hasSeenDecision: false })
  assert.equal(sanitizeConnectGuide({ draft: { target: 'phone', direction: 'in', method: 'lan', doneStep: -4 } }).draft?.direction, null)
  // 기본값을 돌려줄 때 공유 객체를 내주지 않는다 (한 번 바꿔도 다음 호출에 새지 않게)
  fresh().card.snoozedAt.push(1)
  assert.deepEqual(fresh().card.snoozedAt, [])
})

test('설정: 기본값·옛 설정(connectGuide 없음)·깨진 값이 안전하게 채워지고, 휴대폰은 바꿀 수 없다', () => {
  assert.deepEqual(DEFAULT_SETTINGS.connectGuide, DEFAULT_CONNECT_GUIDE)
  assert.deepEqual(withSettingsDefaults({ isOnboarded: true }).connectGuide, DEFAULT_CONNECT_GUIDE)
  assert.deepEqual(withSettingsDefaults({ connectGuide: 'x' as never }).connectGuide, DEFAULT_CONNECT_GUIDE)
  assert.ok((REMOTE_BLOCKED_SETTINGS as readonly string[]).includes('connectGuide'))
})

test('하던 안내: 시작·단계 기록·이어서 하기·연결되면 지움', () => {
  let g = startDraft(fresh(), { target: 'phone' }, t0)
  assert.deepEqual(g.draft, { target: 'phone', direction: null, method: 'tailscale', doneStep: 0, updatedAt: t0 })
  assert.equal(resumableDraft(g), null, '끝낸 단계가 없으면 이어서 하기 없음')
  g = finishStep(g, 2, t0 + 1)
  assert.equal(g.draft?.doneStep, 2)
  assert.equal(finishStep(g, 1, t0 + 2).draft?.doneStep, 2, '뒤로 가도 줄지 않는다')
  assert.equal(resumeStep(g.draft!), 3)
  assert.equal(resumeStep({ doneStep: 5 }), 5)
  assert.equal(resumableDraft(g)?.target, 'phone')
  // 같은 대상으로 다시 시작하면 이어받고, 방식이 바뀌면 처음부터
  assert.equal(startDraft(g, { target: 'phone' }, t0 + 3).draft?.doneStep, 2)
  assert.equal(startDraft(g, { target: 'phone', method: 'lan' }, t0 + 3).draft?.doneStep, 0)
  assert.equal(startDraft(g, { target: 'pc', direction: 'in' }, t0 + 3).draft?.doneStep, 0)
  const empty = fresh()
  assert.equal(finishStep(empty, 3, t0), empty, '하던 안내가 없으면 그대로')
  assert.equal(finishStep(fresh(), 3, t0).draft, null)
  assert.equal(clearDraft(g).draft, null)
  // 연결된 기기와 하던 안내는 따로
  const c = markConnected(g, 'phone')
  assert.deepEqual(c.connected, ['phone'])
  assert.equal(c.draft, null)
  const other = markConnected(startDraft(markConnected(fresh(), 'phone'), { target: 'pc', direction: 'out' }, t0), 'phone')
  assert.equal(other.draft?.target, 'pc', '휴대폰이 연결돼 있어도 다른 PC 하던 안내는 남는다')
  assert.deepEqual(markDisconnected(markDisconnected(c, 'phone'), 'phone').connected, [])
  assert.deepEqual(markConnected(c, 'phone').connected, ['phone'], '두 번 눌러도 한 번만')
})

test('카드 조건: 첫 설정·직원 1명·결재/질문 생긴 적 모두 있어야', () => {
  assert.deepEqual(connectCardOf(fresh(), facts(), t0), { kind: 'intro' })
  assert.equal(connectCardOf(fresh(), facts({ isOnboarded: false }), t0).kind, 'none')
  assert.equal(connectCardOf(fresh(), facts({ staffCount: 0 }), t0).kind, 'none')
  assert.equal(connectCardOf(fresh(), facts({ pendingDecisions: 0 }), t0).kind, 'none')
  // 한 번 생기면 굳는다 — 처리해서 0건이 돼도 계속 조건 충족
  const noted = noteDecision(fresh(), 2)
  assert.equal(noted.card.hasSeenDecision, true)
  assert.equal(connectCardOf(noted, facts({ pendingDecisions: 0 }), t0).kind, 'intro')
  assert.equal(noteDecision(noted, 0), noted, '이미 굳었으면 같은 객체')
  assert.equal(noteDecision(fresh(), 0).card.hasSeenDecision, false)
  // 휴대폰이 연결됐거나 휴대폰·원격 화면이면 없음
  assert.equal(connectCardOf(fresh(), facts({ hasPhone: true }), t0).kind, 'none')
  assert.equal(connectCardOf(fresh(), facts({ isRemoteScreen: true }), t0).kind, 'none')
})

test('카드 [나중에]: 7일 뒤 한 번 더, 두 번째면 영구히 끝', () => {
  let g = snoozeCard(fresh(), t0)
  assert.equal(connectCardOf(g, facts(), t0 + 1000).kind, 'none')
  assert.equal(connectCardOf(g, facts(), t0 + CARD_SNOOZE_MS - 1).kind, 'none')
  assert.equal(connectCardOf(g, facts(), t0 + CARD_SNOOZE_MS).kind, 'intro')
  g = snoozeCard(g, t0 + CARD_SNOOZE_MS)
  assert.equal(connectCardOf(g, facts(), t0 + 100 * CARD_SNOOZE_MS).kind, 'none')
  assert.equal(snoozeCard(g, t0 + 5), g, '세 번째는 기록하지 않는다')
  assert.equal(g.card.snoozedAt.length, 2)
})

test('카드: 하던 안내가 있으면 이어서 하기 (첫 설정·직원·결재 조건은 안 봄), 연결되면 사라짐', () => {
  const g = finishStep(startDraft(fresh(), { target: 'phone' }, t0), 2, t0)
  const c = connectCardOf(g, facts({ isOnboarded: false, staffCount: 0, pendingDecisions: 0 }), t0)
  assert.equal(c.kind, 'resume')
  assert.equal(connectCardOf(g, facts({ hasPhone: true }), t0).kind, 'none')
  assert.equal(connectCardOf(startDraft(fresh(), { target: 'phone' }, t0), facts(), t0).kind, 'intro', '끝낸 단계 0이면 소개 카드')
})

test('카드: 이어서 하기도 [나중에]를 따른다 — 한 번이면 7일 뒤, 두 번이면 끝 (소개 카드와 기록을 같이 쓴다)', () => {
  const g = finishStep(startDraft(fresh(), { target: 'phone' }, t0), 2, t0)
  const once = snoozeCard(g, t0)
  assert.equal(connectCardOf(once, facts(), t0 + CARD_SNOOZE_MS - 1).kind, 'none')
  assert.equal(connectCardOf(once, facts(), t0 + CARD_SNOOZE_MS).kind, 'resume')
  assert.equal(connectCardOf(snoozeCard(once, t0 + CARD_SNOOZE_MS), facts(), t0 + 10 * CARD_SNOOZE_MS).kind, 'none')
  assert.equal(resumableDraft(once)?.doneStep, 2, '카드가 없어져도 메뉴판 줄이 쓸 하던 안내는 남는다')
})

test('카드: 휴대폰이 있어도 다른 PC를 하던 중이면 이어서 하기', () => {
  const g = finishStep(startDraft(fresh(), { target: 'pc', direction: 'in' }, t0), 3, t0)
  assert.equal(connectCardOf(g, facts({ hasPhone: true }), t0).kind, 'resume')
})

test('카드 본 횟수: 하루에 한 번만 센다', () => {
  const g = recordCardShown(fresh(), t0)
  assert.equal(g.card.shownCount, 1)
  assert.equal(recordCardShown(g, t0 + 60_000), g)
  assert.equal(recordCardShown(g, t0 + 2 * 86_400_000).card.shownCount, 2)
})

// ── Tailscale 계정·기기 읽기 ─────────────────────────────

const statusJson = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    BackendState: 'Running',
    Self: { UserID: 111, HostName: 'this-pc', DNSName: 'this-pc.tail1.ts.net.', OS: 'macOS', Online: true },
    User: { '111': { LoginName: 'a@example.com', DisplayName: '예시' }, '222': { LoginName: 'other@example.com', DisplayName: '남' } },
    Peer: {
      k1: { UserID: 111, HostName: 'phone-1', OS: 'android', Online: true },
      k2: { UserID: 111, HostName: 'ios-1', OS: 'iOS', Online: false },
      k3: { UserID: 111, HostName: 'laptop', OS: 'windows', Online: true },
      k4: { UserID: 222, HostName: 'shared-phone', OS: 'android', Online: true },
      k5: { UserID: 111, DNSName: 'nas.tail1.ts.net.', OS: 'weirdOS' },
    },
    ...over,
  })

test('Tailscale 상태 읽기: 계정·같은 계정 기기만, 휴대폰/PC 구분, 다른 계정·이 PC는 뺀다', () => {
  const r = parseTailscaleDevices(statusJson())
  assert.deepEqual(r.account, { loginName: 'a@example.com', displayName: '예시' })
  assert.deepEqual(r.devices, [
    { name: 'phone-1', os: 'android', kind: 'phone', isOnline: true },
    { name: 'ios-1', os: 'iOS', kind: 'phone', isOnline: false },
    { name: 'laptop', os: 'windows', kind: 'pc', isOnline: true },
    { name: 'nas', os: 'weirdOS', kind: 'other', isOnline: false },
  ])
  assert.deepEqual(['android', 'IOS', 'ipados', 'macOS', 'Windows', 'linux', 'freebsd', ''].map(tsDeviceKind), ['phone', 'phone', 'phone', 'pc', 'pc', 'pc', 'other', 'other'])
})

test('Tailscale 상태 읽기: 항목이 없거나 모양이 달라도 던지지 않고 그 부분만 모름(null)', () => {
  const unknown = { account: null, devices: null }
  for (const bad of ['', 'garbage', 'null', '5', '[]', '{}', JSON.stringify({ Self: {} }), JSON.stringify({ Self: { UserID: 1 }, Peer: 'x' }).replace('"x"', '[]')]) {
    const r = parseTailscaleDevices(bad)
    assert.ok(r.account === null, bad)
    // UserID가 있고 Peer가 배열이면 모양이 달라 모름, UserID가 없으면 전부 모름
    if (bad.includes('UserID') || !bad.includes('Self')) assert.equal(r.devices, null, bad)
  }
  assert.deepEqual(parseTailscaleDevices('{}'), unknown)
  // 계정 칸(User)이 없어도 기기는 읽는다
  const noUser = parseTailscaleDevices(statusJson({ User: undefined }))
  assert.equal(noUser.account, null)
  assert.equal(noUser.devices?.length, 4)
  // LoginName이 비었거나 타입이 틀리면 계정만 모름
  assert.equal(parseTailscaleDevices(statusJson({ User: { '111': { LoginName: 5 } } })).account, null)
  // Peer 없음/null이면 '다른 기기 없음'([])
  assert.deepEqual(parseTailscaleDevices(statusJson({ Peer: null })).devices, [])
  assert.deepEqual(parseTailscaleDevices(JSON.stringify({ Self: { UserID: 1 }, User: { '1': { LoginName: 'b@example.com' } } })), { account: { loginName: 'b@example.com', displayName: '' }, devices: [] })
  // Peer 값 하나가 깨져 있어도 나머지는 읽는다
  const mixed = parseTailscaleDevices(statusJson({ Peer: { a: null, b: 7, c: { UserID: 111, HostName: 'ok', OS: 'linux', Online: true } } }))
  assert.deepEqual(mixed.devices, [{ name: 'ok', os: 'linux', kind: 'pc', isOnline: true }])
  // Online이 문자열 등이면 꺼짐으로
  assert.equal(parseTailscaleDevices(statusJson({ Peer: { a: { UserID: 111, HostName: 'x', OS: 'android', Online: 'true' } } })).devices?.[0].isOnline, false)
})

// ── 이 PC 화면에서만 쓰는 값 ───────────────────────────────

test('휴대폰·다른 PC로 나가는 응답은 계정·기기 이름을 뺀다 (v2 응답·SSE 연결 직후·SSE 갱신)', () => {
  const status = { isEnabled: true, tsState: 'running', tsAccount: { loginName: 'a@example.com', displayName: '예시' }, tsDevices: [{ name: 'phone-1' }], phones: [] }
  const out = stripAttachmentPaths(status)
  assert.equal('tsAccount' in out, false)
  assert.equal('tsDevices' in out, false)
  assert.equal(out.tsState, 'running')
  // 감싼 응답({ ok, status })·목록 안에서도
  const wrapped = stripAttachmentPaths({ ok: true, status, list: [status] })
  assert.doesNotMatch(JSON.stringify(wrapped), /a@example\.com|phone-1|tsAccount|tsDevices/)

  const hub = new EventHub({ snapshot: () => ({}), remoteStatus: () => status, isTokenValid: () => true })
  const writes: string[] = []
  const res = { destroyed: false, writableLength: 0, writeHead: () => {}, write: (t: string) => (writes.push(t), true), on: () => {}, end: () => {} }
  hub.open(res as never, 'h', undefined)
  hub.publish('remoteStatus', status)
  const all = writes.join('')
  assert.match(all, /event: remoteStatus/)
  assert.doesNotMatch(all, /a@example\.com|phone-1|tsAccount|tsDevices/)
  hub.closeAll('shutdown')
})

// ── Tailscale 앱 열기 ──────────────────────────────────────

test('Tailscale 앱 열기: 고정 대상만, 지원 안 하는 OS·없는 파일은 실패 이유를 돌려준다', async () => {
  assert.deepEqual(tailscaleOpenCommand('darwin'), { cmd: 'open', args: ['-a', 'Tailscale'] })
  assert.deepEqual(tailscaleOpenCommand('win32', { ProgramFiles: 'D:\\Programs' }), { cmd: 'D:\\Programs\\Tailscale\\tailscale-ipn.exe', args: [] })
  assert.equal(tailscaleOpenCommand('linux'), null)
  assert.deepEqual(await openTailscaleApp('linux'), { ok: false, reason: 'unsupported' })
  assert.deepEqual(await openTailscaleApp('win32', { ProgramFiles: 'D:\\Programs' }, () => false), { ok: false, reason: 'not_installed' })
})
