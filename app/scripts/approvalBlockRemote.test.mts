// 결재 승인 막힘(BlockedError: recipient_unknown·detail_truncated)이 원격·폰·트레이에서 어떻게 보이는지
// v1 POST /v1/decisions → 422 blocked + reason (409 already_decided와 구분) · v2 /v2/call decide·approveAlways → 422 blocked + reason
// 폰 통로(createBridge)가 셸이 준 reason을 화면까지 넘김 · 트레이는 막힌 결재에 승인 줄을 두지 않고, 던져도 앱을 깨뜨리지 않음
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { MenuItemConstructorOptions } from 'electron'
import { AuthGuard } from '../src/main/remote/auth.ts'
import { handleRequest, type RemoteOfficePort } from '../src/main/remote/handler.ts'
import type { RemoteResponse } from '../src/main/remote/protocol.ts'
import { handleV2Call, type V2CallDeps } from '../src/main/remote/v2.ts'
import { createBridge } from '../src/renderer/mobile/bridge.ts'
import { RemoteCallError } from '../src/renderer/mobile/remoteOffice.ts'
import { buildTrayMenu, isApproveBlocked, type TrayMenuActions } from '../src/main/trayMenu.ts'
import { BlockedError } from '../src/shared/errors.ts'
import { approvalDetailOf, approvalBlockReason } from '../src/shared/approvalDetail.ts'
import { t } from '../src/shared/i18n/index.ts'
import { AUTO_APPROVE_OFF, type Approval, type OfficeSnapshot, type Staff } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const IP = '203.0.113.7'
const LOCK_TEXT = '받는 사람을 확인하지 못해 허락할 수 없어요'

// ── v1 ─────────────────────────────────────────────────

function v1(decide: RemoteOfficePort['decide']) {
  const staff = [{ id: 'kim', kind: 'hired', name: '김기획', role: '', avatar: 0, status: 'waiting', statusSince: NOW, activity: '', labIds: [], teamId: null, approvals: [{ id: 'kim:ap1', staffId: 'kim', toolName: 'mcp__gmail__send_email', summary: '{}', createdAt: NOW - 1 }] }] as unknown as Staff[]
  const calls: string[] = []
  const port: RemoteOfficePort = {
    view: () => ({ staff, tasks: [] }),
    decide: (id, allow) => (calls.push(`decide:${id}:${allow}`), decide(id, allow)),
    answerQuestion: () => false,
    reviewPlan: () => false,
    instruct: () => {},
  }
  const guard = new AuthGuard({ tokenHash: null, revoked: [] })
  const { token } = guard.rotate()
  const post = (action: string) =>
    handleRequest(
      { method: 'POST', url: '/v1/decisions/a.kim%3Aap1', authorization: `Bearer ${token}`, contentType: 'application/json', ip: IP, body: Buffer.from(JSON.stringify({ action })) },
      { guard, office: port, serverVersion: '0.0.0', now: NOW, isReady: true },
    ) as RemoteResponse
  return { post, calls }
}

test('v1: 승인이 막히면 500이 아니라 422 blocked + reason + Office 문장(첫 줄), 반려는 그대로 200', () => {
  const s = v1((_id, allow) => {
    if (allow) throw new BlockedError('recipient_unknown', `${LOCK_TEXT}\n둘째 줄은 싣지 않는다`)
    return true
  })
  const r = s.post('approve')
  assert.equal(r.status, 422)
  assert.equal(r.body.error, 'blocked')
  assert.equal(r.body.reason, 'recipient_unknown')
  assert.equal(r.body.message, LOCK_TEXT)
  const rej = s.post('reject')
  assert.deepEqual([rej.status, rej.body.result], [200, 'rejected'])
  assert.deepEqual(s.calls, ['decide:kim:ap1:true', 'decide:kim:ap1:false'])
})

test('v1: 이미 처리된 결재(false)는 409 already_decided — blocked와 구분, 문장 없는 BlockedError는 기본 문장', () => {
  assert.deepEqual([v1(() => false).post('approve').status, v1(() => false).post('approve').body.error], [409, 'already_decided'])
  const r = v1(() => {
    throw new BlockedError('detail_truncated', '')
  }).post('approve')
  assert.deepEqual([r.status, r.body.error, r.body.reason], [422, 'blocked', 'detail_truncated'])
  assert.ok(String(r.body.message).length > 0)
})

test('v1: BlockedError가 아닌 오류는 그대로 던진다 (서버가 500 internal_error로)', () => {
  assert.throws(() => v1(() => assert.fail('boom')).post('approve'), /boom/)
})

// ── v2 /v2/call ─────────────────────────────────────────

function v2(call: V2CallDeps['call']) {
  const deps: V2CallDeps = { call, attachment: () => null, manualPaths: async () => [], currentPort: () => 47900, now: NOW }
  return (method: string, args: unknown[]) => handleV2Call({ method, args }, deps).then((r) => r.response)
}

test('v2: decide(id, true)·approveAlways가 막히면 422 blocked + reason, decide false는 409', async () => {
  const send = v2((method, args) => {
    if (method === 'decide' && args[1] === true) throw new BlockedError('recipient_unknown', LOCK_TEXT)
    if (method === 'approveAlways') throw new BlockedError('detail_truncated', '목록이 잘려 허락할 수 없어요')
    return false
  })
  const d = await send('decide', ['a1', true])
  assert.deepEqual([d.status, d.body.error, d.body.reason, d.body.message, d.body.method], [422, 'blocked', 'recipient_unknown', LOCK_TEXT, 'decide'])
  const a = await send('approveAlways', ['a1'])
  assert.deepEqual([a.status, a.body.error, a.body.reason], [422, 'blocked', 'detail_truncated'])
  const gone = await send('decide', ['a1', false])
  assert.deepEqual([gone.status, gone.body.error, 'reason' in gone.body], [409, 'already_decided', false])
})

// ── 폰 통로 ─────────────────────────────────────────────

test('폰 통로: 셸이 준 reason을 버리지 않고 화면(RemoteCallError)까지 넘긴다', async () => {
  const port = { onmessage: null as ((e: { data: string }) => void) | null, sent: [] as Record<string, unknown>[], postMessage(text: string) { this.sent.push(JSON.parse(text)) } }
  const bridge = createBridge(port)
  const p = bridge.request({ type: 'call', method: 'decide', args: ['a1', true] })
  port.onmessage!({ data: JSON.stringify({ type: 'result', id: port.sent[0].id, ok: false, error: { status: 422, code: 'blocked', message: LOCK_TEXT, reason: 'recipient_unknown' } }) })
  const err = await p.then(
    () => assert.fail('막혀야 한다'),
    (e) => e,
  )
  assert.deepEqual(err, { status: 422, code: 'blocked', message: LOCK_TEXT, reason: 'recipient_unknown' })
  const wrapped = new RemoteCallError('decide', err)
  assert.deepEqual([wrapped.code, wrapped.status, wrapped.reason, wrapped.message], ['blocked', 422, 'recipient_unknown', LOCK_TEXT])
})

// ── 트레이 ──────────────────────────────────────────────

const approval = (id: string, o: Partial<Approval> = {}): Approval => ({ id, staffId: 's1', toolName: 'x', summary: 'y', createdAt: 1, ...o })

function trayNeed(a: Approval, decide: TrayMenuActions['decide'] = () => true) {
  const calls: string[] = []
  const log = (name: string) => (...args: unknown[]) => void calls.push([name, ...args].join(':'))
  const actions: TrayMenuActions = {
    open: log('open'),
    openView: log('view'),
    installUpdate: log('update'),
    decide: (id, allow) => (calls.push(`decide:${id}:${allow}`), decide(id, allow)),
    setAutoFull: log('full'),
    askAutoFull: log('askFull'),
    stopAll: log('stopAll'),
    quickTask: log('quickTask'),
    talkToSecretary: log('secretary'),
    setRemoteEnabled: log('remote'),
  }
  const staff = [{ id: 's1', name: '김직원', kind: 'hired', status: 'waiting', statusSince: 0, labIds: [], teamId: null, approvals: [a] }] as unknown as Staff[]
  const snap = { staff, teams: [], labs: [], settings: { isDeskPetOn: false }, autoApprove: AUTO_APPROVE_OFF } as unknown as OfficeSnapshot
  const menu = buildTrayMenu(snap, { now: NOW, version: '1.0.0', update: null, today: { done: 0, costUsd: 0 }, remote: null }, actions)
  const need = menu.find((i) => i.label === t('tray.need', { n: 1 }))?.submenu as MenuItemConstructorOptions[]
  const click = (label: string) => (need.find((i) => i.label === label)!.click as () => void)()
  return { labels: need.map((i) => i.label), click, calls }
}

test('트레이: 보낼 글 없는 서비스 도구(채널만) 결재는 status unknown → 막힘, 승인·반려 줄 없이 사무실에서 열기만', () => {
  const detail = approvalDetailOf('mcp__slack__post_message', { channel: 'C123' })!
  assert.equal(detail.status, 'unknown')
  assert.equal(approvalBlockReason(detail), 'recipient_unknown')
  const a = approval('a1', { toolName: 'mcp__slack__post_message', summary: '{"channel":"C123"}', detail })
  assert.equal(isApproveBlocked(a), true)
  const m = trayNeed(a)
  assert.ok(!m.labels.includes(t('tray.approve')))
  assert.ok(!m.labels.includes(t('tray.reject')))
  m.click(t('tray.openInOffice'))
  assert.deepEqual(m.calls, ['open:s1'])
})

test('트레이: 받는 사람 201명(목록 생략) 결재도 막힘, 질문 카드·detail 없는 결재는 막지 않음', () => {
  const to = Array.from({ length: 201 }, (_, i) => `u${i}@x.com`)
  const detail = approvalDetailOf('mcp__gmail__send_email', { to, subject: 's', body: 'b' })!
  assert.equal(isApproveBlocked(approval('a1', { detail })), true)
  assert.equal(isApproveBlocked(approval('a1')), false)
  assert.equal(isApproveBlocked(approval('a1', { detail, questions: [{ question: 'q', header: 'h', options: [], multiSelect: false }] })), false)
})

test('트레이: 메뉴를 연 사이 막히게 된 결재 — decide가 던져도(동기·비동기) 앱을 깨뜨리지 않고 사무실을 연다', async () => {
  const sync = trayNeed(approval('a1'), () => {
    throw new BlockedError('recipient_unknown', LOCK_TEXT)
  })
  assert.doesNotThrow(() => sync.click(t('tray.approve')))
  assert.deepEqual(sync.calls, ['decide:a1:true', 'open:s1'])
  const asyncFail = trayNeed(approval('a1'), () => Promise.reject(new BlockedError('detail_truncated', 'x')))
  asyncFail.click(t('tray.approve'))
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(asyncFail.calls, ['decide:a1:true', 'open:s1'])
  // 평소 결재는 그대로 승인·반려
  const ok = trayNeed(approval('a1'))
  ok.click(t('tray.approve'))
  ok.click(t('tray.reject'))
  assert.deepEqual(ok.calls, ['decide:a1:true', 'decide:a1:false'])
})

test('main 연결: 트레이 decide는 막힘 오류를 삼키지 않는다 (safeDecide가 사무실을 연다). 비서 작은 창은 앱과 같은 통로·화면을 쓴다', () => {
  const src = fs.readFileSync(new URL('../src/main/index.ts', import.meta.url), 'utf8')
  const tray = src.slice(src.indexOf('decide: (approvalId, allow) => {'), src.indexOf('setAutoFull: (isFull)'))
  assert.match(tray, /office\.decide\(approvalId, allow\)/)
  assert.doesNotMatch(tray, /catch/)
  const pet = src.slice(src.indexOf('const pet = new PetWindows'), src.indexOf('const petSource = createPetSource'))
  assert.match(pet, /panelPreloadPath: path\.join\(__dirname, 'preload\.cjs'\)/)
  assert.doesNotMatch(pet, /decide/)
})
