// 원격 보안 보강 (0.13.0): 원격에서 Bash·자동결재·작업 폴더를 못 넓히게 막은 경로와, 인증 전 연결·잠금의 IPv6 /64 묶음·인증 연결 전용 자리
import assert from 'node:assert/strict'
import https from 'node:https'
import net from 'node:net'
import { test } from 'node:test'
import { AuthGuard, ipKey, newToken } from '../src/main/remote/auth.ts'
import { createSelfSignedCert } from '../src/main/remote/cert.ts'
import { AUTHED_RESERVED, MAX_CONNECTIONS_PER_ADDRESS, RemoteServer } from '../src/main/remote/server.ts'
import { handleV2Call, pickFields, V2_METHODS, type V2CallDeps } from '../src/main/remote/v2.ts'
import { isRemoteAutoAllowed, isRemoteManualDeleteAllowed, isRemoteManualDirAllowed, isRemoteManualScopeAllowed, isRemoteRuleBlocked, remoteBlockedSettingKeys, restrictRemoteArgs } from '../src/main/remoteGuard.ts'
import { remoteSafeEquipment } from '../src/shared/staffPack.ts'
import { READ_ONLY_BASH, RISKY_BASH } from '../src/shared/bashPolicy.ts'

const callOf = (over: Partial<V2CallDeps> = {}) => {
  const calls: { method: string; args: unknown[] }[] = []
  const deps: V2CallDeps = { call: (method, args) => (calls.push({ method, args }), { ok: true }), attachment: () => null, manualPaths: async () => [], currentPort: () => 47900, now: 1, ...over }
  return { deps, calls }
}

// ── 1) 원격 장비: Bash 허용·금지 필드는 아예 받지 않는다 ─────────

test('setEquipment 허용 필드: MCP·스킬·예산만 — allowedTools·disallowedTools는 버린다', () => {
  // 브라우저 자동 허용(browserAuto)도 PC에서만 켠다 — 휴대폰 값은 버린다
  const [, picked] = pickFields('setEquipment', ['kim', { mcpServers: ['a'], skills: 'all', allowedTools: ['Bash'], disallowedTools: [], monthlyBudgetUsd: 5, lightModelOff: true, browserAuto: true }]) as [string, Record<string, unknown>]
  assert.deepEqual(Object.keys(picked).sort(), ['lightModelOff', 'mcpServers', 'monthlyBudgetUsd', 'skills'])
})

test('setEquipment: 원격이 Bash를 넣으려 해도 호출 인자에 도달하지 않는다', async () => {
  const d = callOf()
  await handleV2Call({ method: 'setEquipment', args: ['kim', { mcpServers: [], skills: 'all', allowedTools: ['Bash', 'Bash(rm:*)'], disallowedTools: [], monthlyBudgetUsd: 0 }] }, d.deps)
  assert.equal(d.calls.length, 1)
  assert.equal('allowedTools' in (d.calls[0].args[1] as object), false)
  assert.equal('disallowedTools' in (d.calls[0].args[1] as object), false)
})

test('PC 쪽 방어(remoteSafeEquipment): Bash·Bash(...)는 걸러 내고 읽기 전용 표식만 남긴다', () => {
  const cur = { mcpServers: [], skills: 'all' as const, allowedTools: [], disallowedTools: [RISKY_BASH], monthlyBudgetUsd: 0 }
  const r = remoteSafeEquipment(cur, { ...cur, allowedTools: ['Bash', 'bash(git:*)', 'Bash(rm:*)', READ_ONLY_BASH, 'WebFetch'] })
  assert.deepEqual(r.allowedTools, [READ_ONLY_BASH, 'WebFetch'])
})

test('PC 쪽 방어: 이미 켜 둔 "위험 명령 금지"는 원격이 빼지 못한다 (값이 없거나 비워도 유지)', () => {
  const cur = { mcpServers: [], skills: 'all' as const, allowedTools: [], disallowedTools: [RISKY_BASH, 'WebSearch'], monthlyBudgetUsd: 0 }
  assert.deepEqual(remoteSafeEquipment(cur, { monthlyBudgetUsd: 9 }).disallowedTools, [RISKY_BASH, 'WebSearch'])
  assert.deepEqual(remoteSafeEquipment(cur, { disallowedTools: [] }).disallowedTools, [RISKY_BASH])
  assert.equal(remoteSafeEquipment(cur, { monthlyBudgetUsd: 9 }).monthlyBudgetUsd, 9)
  // 금지를 켜 둔 적 없으면 원격이 새로 넣거나 비우는 값은 그대로 (늘리는 쪽은 막을 필요가 없다)
  assert.deepEqual(remoteSafeEquipment({ ...cur, disallowedTools: [] }, { disallowedTools: ['X'] }).disallowedTools, ['X'])
})

// ── 2) 규칙·자동결재·매뉴얼 ─────────────────────────────

test('원격 자동결재는 끄기·N시간만, 항상 승인 규칙은 Bash 제외, 매뉴얼은 랩 폴더만', () => {
  assert.equal(isRemoteAutoAllowed({ mode: 'off' }), true)
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 1 }), true, '지금부터 N시간은 휴대폰에서도')
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 12 }), true, '12시간까지')
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 12.01 }), false, '12시간 넘으면 거절')
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 24 }), false, 'PC 최대치 24시간도 원격에선 거절')
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: 0 }), false)
  assert.equal(isRemoteAutoAllowed({ mode: 'hours', hours: Number.NaN }), false)
  assert.equal(isRemoteAutoAllowed({ mode: 'hours' }), false, '시간이 없으면 거절')
  assert.equal(isRemoteAutoAllowed({ mode: 'daily' }), false, '매일 시간대는 PC에서만')
  assert.equal(isRemoteRuleBlocked('Bash'), true)
  assert.equal(isRemoteRuleBlocked(' bash '), true)
  assert.equal(isRemoteRuleBlocked('Edit'), false)
  assert.equal(isRemoteManualDirAllowed('/work/lab', ['/work/lab/'], null), true)
  assert.equal(isRemoteManualDirAllowed('/work/lab/../other', ['/work/lab'], null), false)
  assert.equal(isRemoteManualDirAllowed('/etc', ['/work/lab'], null), false)
  assert.equal(isRemoteManualDirAllowed('/work/own', ['/work/lab'], '/work/own'), true)
  assert.equal(isRemoteManualDirAllowed(null, ['/work/lab'], null), false)
  assert.equal(isRemoteManualDirAllowed('', [], null), false)
})

test('원격 매뉴얼 범위: 프로젝트만, 전역 매뉴얼 생성·수정·옮기기는 막는다', () => {
  assert.equal(isRemoteManualScopeAllowed('project'), true)
  assert.equal(isRemoteManualScopeAllowed('project', 'project'), true)
  assert.equal(isRemoteManualScopeAllowed('user'), false)
  assert.equal(isRemoteManualScopeAllowed('user', 'user'), false)
  assert.equal(isRemoteManualScopeAllowed('project', 'user'), false)
  assert.equal(isRemoteManualDeleteAllowed('project'), true)
  assert.equal(isRemoteManualDeleteAllowed('user'), false, '전역 매뉴얼 삭제는 PC에서만')
})

// ── 3) S 분류: hire·updateStaff·recruitExternal ─────────

test('기본 작업 폴더는 원격에서 바꾸지 못한다 (다른 설정은 그대로 통과)', () => {
  const [patch] = pickFields('updateSettings', [{ defaultCwd: '/etc', language: 'ko' }]) as [Record<string, unknown>]
  assert.equal('defaultCwd' in patch, false)
  assert.equal(patch.language, 'ko')
})

test('화면 모드·색 테마는 원격(휴대폰)에서도 바꾼다 — 모르는 값만 버린다', () => {
  const [kept] = pickFields('updateSettings', [{ uiMode: 'dark', uiTheme: 'retro', isDeskPetOn: true }]) as [Record<string, unknown>]
  assert.deepEqual(kept, { uiMode: 'dark', uiTheme: 'retro' })
  const ok = restrictRemoteArgs('updateSettings', [{ uiMode: 'light', uiTheme: 'christmas', language: 'ko' }], { defaultCwd: '' })
  assert.deepEqual(ok, [{ uiMode: 'light', uiTheme: 'christmas', language: 'ko' }])
  const bad = restrictRemoteArgs('updateSettings', [{ uiMode: 'x', uiTheme: 'nope', language: 'ko' }], { defaultCwd: '' })
  assert.deepEqual(bad, [{ language: 'ko' }])
})

test('로그인 시 자동 실행·메뉴 막대는 PC에서만 — 원격 설정 바꾸기·비서 카드 모두 막는다', () => {
  const [kept] = pickFields('updateSettings', [{ launchAtLogin: true, isTrayOn: false, uiMode: 'dark' }]) as [Record<string, unknown>]
  assert.deepEqual(kept, { uiMode: 'dark' })
  assert.deepEqual(remoteBlockedSettingKeys([{ launchAtLogin: true, isTrayOn: false }]), ['isTrayOn', 'launchAtLogin'])
})

test('랩 작업 폴더는 원격에서 정하지 못한다', () => {
  const [lab] = pickFields('createLab', [{ name: 'a', goal: '', cwd: '/etc', leadId: null, memberIds: [], color: 'x' }]) as [Record<string, unknown>]
  assert.equal('cwd' in lab, false)
  const [, patch] = pickFields('updateLab', ['lab1', { name: 'b', cwd: '/etc' }]) as [string, Record<string, unknown>]
  assert.equal('cwd' in patch, false)
  const [restricted] = restrictRemoteArgs('createLab', [{ name: 'a' }], { defaultCwd: '/home' }) as [Record<string, unknown>]
  assert.equal(restricted.cwd, null)
})

test('hire·updateStaff 허용 필드에서 작업 폴더·승인 방식을 뺀다', () => {
  const [hired] = pickFields('hire', [{ name: 'a', role: 'b', avatar: 1, model: 'default', systemPrompt: '', teamId: null, cwd: '/', approvalMode: 'acceptEdits' }]) as [Record<string, unknown>]
  assert.equal('cwd' in hired || 'approvalMode' in hired, false)
  const [, patch] = pickFields('updateStaff', ['kim', { name: 'a', cwd: '/etc', approvalMode: 'acceptEdits' }]) as [string, Record<string, unknown>]
  assert.deepEqual(patch, { name: 'a' })
})

test('S 분류는 restrict를 거친다: 새 직원은 기본 폴더와 ask, R 분류는 거치지 않는다', async () => {
  const seen: string[] = []
  const restrict: V2CallDeps['restrict'] = (method, args) => (seen.push(method), restrictRemoteArgs(method, args, { defaultCwd: '/work/default' }))
  const d = callOf({ restrict })
  await handleV2Call({ method: 'hire', args: [{ name: 'a', role: 'b', avatar: 1, model: 'default', systemPrompt: '', teamId: null, cwd: '/etc', approvalMode: 'acceptEdits' }] }, d.deps)
  assert.deepEqual(d.calls[0].args[0], { name: 'a', role: 'b', avatar: 1, model: 'default', systemPrompt: '', teamId: null, cwd: '/work/default', approvalMode: 'ask' })
  await handleV2Call({ method: 'recruitExternal', args: ['ext', { role: 'r', model: 'default', teamId: null, approvalMode: 'acceptEdits' }] }, d.deps)
  assert.equal((d.calls[1].args[1] as { approvalMode: string }).approvalMode, 'ask')
  await handleV2Call({ method: 'snapshot', args: [] }, d.deps)
  assert.deepEqual(seen, ['hire', 'recruitExternal'])
  assert.equal(V2_METHODS.hire.cls, 'S')
})

test('PC 전용(P): 훅 설치는 휴대폰에서 부르지 않는다', async () => {
  for (const method of ['setHooksInstalled', 'setAskHookInstalled']) {
    const d = callOf()
    const r = await handleV2Call({ method, args: [true] }, d.deps)
    assert.deepEqual([r.response.status, r.response.body.error, d.calls.length], [422, 'pc_only', 0], method)
  }
})

// ── 4) IPv6 /64 묶음 ────────────────────────────────

test('ipKey: IPv4는 그대로, IPv4-매핑은 풀고, IPv6는 앞 64비트로 묶는다', () => {
  assert.equal(ipKey('203.0.113.7'), '203.0.113.7')
  assert.equal(ipKey('::ffff:203.0.113.7'), '203.0.113.7')
  assert.equal(ipKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), '2001:0db8:0001:0002::/64')
  assert.equal(ipKey('2001:db8:1:2::1'), ipKey('2001:DB8:1:2:ffff::9'))
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'))
  assert.equal(ipKey('::1'), '0000:0000:0000:0000::/64')
  assert.equal(ipKey('fe80::1%en0'), 'fe80:0000:0000:0000::/64')
  assert.equal(ipKey(ipKey('2001:db8:1:2::1')), '2001:0db8:0001:0002::/64')
  assert.equal(ipKey('not-an-ip'), 'not-an-ip')
})

test('잠금: 같은 /64 안에서 주소를 바꿔도 실패가 합쳐져 잠기고, 다른 /64는 영향 없다', () => {
  const guard = new AuthGuard({ tokenHash: null, revoked: [] })
  guard.rotate()
  const now = 1_800_000_000_000
  for (let i = 0; i < 5; i++) guard.check(newToken(), `2001:db8:1:2:${i}::${i + 1}`, now)
  assert.ok(guard.lockedUntil('2001:db8:1:2:ffff::1', now))
  assert.equal(guard.lockedUntil('2001:db8:1:3::1', now), null)
  assert.equal(guard.lockedIps, 1)
})

// ── 5) 연결 슬롯: 인증된 연결은 인증 전 한도와 따로 ───────────

test('인증을 마친 연결은 인증 전 연결 한도(주소당 8개)에서 빠진다', async () => {
  const { certPem, keyPem } = createSelfSignedCert()
  const server = new RemoteServer()
  const ok = { status: 200, headers: {}, body: { ok: true } }
  const port = await server.start({
    keyPem,
    certPem,
    port: 0,
    host: '127.0.0.1',
    handle: () => ok,
    precheck: (req) => (req.authorization === 'Bearer good' ? { bodyLimit: 100 } : { blocked: { status: 401, headers: {}, body: { error: 'unauthorized' } } }),
  })
  const agent = new https.Agent({ keepAlive: true, maxSockets: 1 })
  try {
    assert.ok(AUTHED_RESERVED > 0)
    const status = await new Promise<number>((resolve, reject) => {
      const r = https.request({ host: '127.0.0.1', port, path: '/v2/call', method: 'POST', rejectUnauthorized: false, agent, headers: { Authorization: 'Bearer good', 'Content-Type': 'application/json', 'Content-Length': 2 } }, (res) => (res.resume(), res.on('end', () => resolve(res.statusCode ?? 0))))
      r.on('error', reject)
      r.end('{}')
    })
    assert.equal(status, 200)
    // 인증된 연결 1개가 살아 있어도, 인증 전 연결은 주소당 8개를 모두 쓸 수 있다
    const held: net.Socket[] = []
    for (let i = 0; i < 20; i++) {
      const s = net.connect(port, '127.0.0.1')
      s.on('error', () => {})
      held.push(s)
    }
    await new Promise((r) => setTimeout(r, 300))
    assert.equal(held.filter((x) => !x.destroyed && x.readyState === 'open').length, MAX_CONNECTIONS_PER_ADDRESS)
    for (const s of held) s.destroy()
  } finally {
    agent.destroy()
    await server.stop()
  }
})

test('휴대폰 마지막 접속: 휴대폰 열쇠 성공만 기록, 다른 PC·틀린 열쇠·잠금은 기록 안 함, 새 QR이면 비움', () => {
  const guard = new AuthGuard({ tokenHash: null, revoked: [] })
  const { token } = guard.rotate()
  assert.equal(guard.phoneSeenAt, null)
  const peer = guard.addPeerSlot('작업 PC', 1000)
  assert.ok(peer)
  assert.equal(guard.check(peer.token, '10.0.0.2', 2000).ok, true)
  assert.equal(guard.phoneSeenAt, null)
  assert.equal(guard.check(newToken(), '10.0.0.3', 3000).ok, false)
  assert.equal(guard.phoneSeenAt, null)
  assert.equal(guard.check(token, '10.0.0.4', 4000).ok, true)
  assert.equal(guard.phoneSeenAt, 4000)
  guard.rotate()
  assert.equal(guard.phoneSeenAt, null)
})

test('빠른 대화: 휴대폰에서 시작하면 승인은 ask·기본 폴더로 고정, 닫기·삭제는 그대로 통과', async () => {
  const restrict: V2CallDeps['restrict'] = (method, args) => restrictRemoteArgs(method, args, { defaultCwd: '/work/default' })
  const d = callOf({ restrict })
  await handleV2Call({ method: 'startQuickChat', args: [{ provider: 'codex', cwd: '/etc', approvalMode: 'acceptEdits' }] }, d.deps)
  assert.deepEqual(d.calls[0].args[0], { provider: 'codex', cwd: '/work/default', approvalMode: 'ask' })
  await handleV2Call({ method: 'closeQuickChat', args: ['q1'] }, d.deps)
  await handleV2Call({ method: 'deleteQuickChat', args: ['q1'] }, d.deps)
  assert.deepEqual(d.calls.slice(1).map((c) => c.method), ['closeQuickChat', 'deleteQuickChat'])
  assert.deepEqual([V2_METHODS.startQuickChat.cls, V2_METHODS.closeQuickChat.cls, V2_METHODS.deleteQuickChat.cls], ['S', 'R', 'R'])
})
