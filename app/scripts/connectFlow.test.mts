// 연결 안내 창의 순서(건너뛰기·같은 와이파이)와 입구 상태 판단
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doneBefore, entryOf, isViewRefused, linkOf, maskAccount, needsModeChange, otherDevices, pageOfStep, pagesOf, phonePortToShow, popupAskOf, settleDraft, shownStep, totalSteps } from '../src/shared/connectFlow.ts'
import { finishStep, sanitizeConnectGuide, startDraft } from '../src/shared/connectGuide.ts'
import { DEFAULT_REMOTE_PORT } from '../src/main/remote/service.ts'
import type { ConnectDevice } from '../src/shared/connectModel.ts'
import type { TsDevice } from '../src/shared/types.ts'

const t0 = Date.UTC(2026, 11, 16, 12, 0, 0)
const phone = (o: Partial<Extract<ConnectDevice, { kind: 'phone' }>> = {}): ConnectDevice => ({ kind: 'phone', id: 'p', label: '', seenAt: t0, isOnline: true, ...o })
const ts = (kind: TsDevice['kind'], isOnline: boolean, name = kind): TsDevice => ({ name, os: '', kind, isOnline })

test('순서: 이 PC에서 이미 끝난 Tailscale 설치·로그인은 건너뛴다', () => {
  const of = (tsState: 'notInstalled' | 'needsLogin' | 'stopped' | 'running') => pagesOf({ target: 'phone', method: 'tailscale', isFromPick: false, tsState })
  assert.deepEqual(of('notInstalled'), ['phoneStart', 'tsInstall', 'tsLogin', 'otherInstall', 'otherLogin', 'appGet', 'appAllow', 'link', 'done'])
  assert.deepEqual(of('needsLogin').slice(0, 2), ['phoneStart', 'tsLogin'])
  assert.deepEqual(of('stopped').slice(0, 2), ['phoneStart', 'tsLogin'])
  assert.deepEqual(of('running').slice(0, 2), ['phoneStart', 'otherInstall'])
})

test('순서: 같은 와이파이는 앱 받기·연결 두 단계, 다른 PC는 설치 허용 화면이 없다', () => {
  assert.deepEqual(pagesOf({ target: 'phone', method: 'lan', isFromPick: true, tsState: 'notInstalled' }), ['pick', 'phoneStart', 'appGet', 'appAllow', 'link', 'done'])
  assert.deepEqual(pagesOf({ target: 'pc', method: 'lan', isFromPick: false, tsState: 'running' }), ['pcStart', 'appGet', 'link', 'done'])
  assert.equal(totalSteps('lan'), 2)
  assert.equal(totalSteps('tailscale'), 5)
  assert.equal(shownStep(4, 'lan'), 1)
  assert.equal(shownStep(5, 'lan'), 2)
  assert.equal(shownStep(4, 'tailscale'), 4)
})

test('끝낸 단계: 첫 단계에서는 0이라 저장할 것이 없다(같은 와이파이의 앱 받기도)', () => {
  assert.equal(doneBefore('tsInstall', 'tailscale'), 0)
  assert.equal(doneBefore('tsLogin', 'tailscale'), 1)
  assert.equal(doneBefore('otherLogin', 'tailscale'), 2)
  assert.equal(doneBefore('link', 'tailscale'), 4)
  assert.equal(doneBefore('appAllow', 'lan'), 0)
  assert.equal(doneBefore('link', 'lan'), 4)
  for (const step of [1, 2, 3, 4, 5]) assert.equal(doneBefore(pageOfStep(step), 'tailscale'), step - 1, '이어서 열 화면은 끝낸 단계 바로 다음')
})

test("상대 기기: 모름(null)과 없음([])을 나누고, 있는데 꺼진 것도 구분한다", () => {
  assert.deepEqual(otherDevices(null, 'phone'), { online: [], isOff: false, isUnknown: true })
  assert.deepEqual(otherDevices(undefined, 'pc'), { online: [], isOff: false, isUnknown: true })
  assert.deepEqual(otherDevices([], 'phone'), { online: [], isOff: false, isUnknown: false })
  assert.deepEqual(otherDevices([ts('phone', false), ts('pc', true)], 'phone'), { online: [], isOff: true, isUnknown: false })
  assert.deepEqual(otherDevices([ts('phone', true, '예시 휴대폰'), ts('phone', false)], 'phone'), { online: ['예시 휴대폰'], isOff: false, isUnknown: false })
})

test('계정 가리기: 짧은 이름도 통째로 드러내지 않는다', () => {
  assert.equal(maskAccount('minji.example@example.com'), 'minji●●●@example.com')
  assert.equal(maskAccount('abc@example.com'), 'ab●●●@example.com')
  assert.equal(maskAccount('a@example.com').includes('●'), true)
  assert.equal(maskAccount('githubname'), 'githu●●●')
})

test('입구 상태: 하던 안내 → 지금 연결됨 → 꺼짐 → N분 전 → 아직', () => {
  const g = sanitizeConnectGuide(undefined)
  const none = { kind: 'none' } as const
  assert.equal(entryOf(g, none, none).kind, 'none')
  const on = linkOf([phone()], 'phone', true, t0)
  assert.deepEqual(entryOf(g, on, none), { kind: 'on', who: 'phone' })
  assert.deepEqual(entryOf(g, on, { kind: 'on' }), { kind: 'on', who: 'both' })
  assert.deepEqual(entryOf(g, none, { kind: 'on' }), { kind: 'on', who: 'pc' })
  assert.equal(linkOf([phone()], 'phone', false, t0).kind, 'off', '연결을 끄면 방금 접속했어도 꺼짐')
  const away = linkOf([phone({ isOnline: false, seenAt: t0 - 3 * 60_000 })], 'phone', true, t0)
  assert.deepEqual(away, { kind: 'away', seen: { key: 'connect.seen.min', n: 3 } })
  assert.deepEqual(linkOf([phone({ isOnline: false, seenAt: null })], 'phone', true, t0), { kind: 'away', seen: null })
  const mid = finishStep(startDraft(g, { target: 'pc', direction: 'in' }, t0), 2, t0)
  assert.equal(entryOf(mid, on, none).kind, 'draft')
})

test('휴대폰 허락은 늘 한 곳에서: 안내의 마지막 단계가 묻는 동안만 공용 창이 비킨다', () => {
  const req = { id: 'r1' }
  const of = (o: Partial<Parameters<typeof popupAskOf<typeof req>>[0]>) => popupAskOf({ req, ended: null, hiddenId: null, isGuideAsking: false, ...o })
  assert.equal(of({}), req, '기기 고르기·설치·그만두기 확인에서는 안내가 열려 있어도 뜬다')
  assert.equal(of({ isGuideAsking: true }), null)
  assert.equal(of({ hiddenId: 'r1' }), null, '닫은 요청은 다시 뜨지 않는다')
  assert.equal(of({ hiddenId: 'r0' }), req)
  const ended = { id: 'r0' }
  assert.equal(of({ ended }), ended)
  assert.equal(of({ req: null }), null)
})

test('다른 PC 거절: 기다리던 PC가 목록에 남아 있는데 허락되지 않았을 때만', () => {
  const slot = (id: string, view: boolean, viewPending: boolean) => ({ id, view, viewPending })
  assert.equal(isViewRefused('a', [slot('a', false, false)]), true)
  assert.equal(isViewRefused('a', [slot('a', true, false)]), false)
  assert.equal(isViewRefused('a', [slot('a', false, true)]), false)
  assert.equal(isViewRefused('a', [slot('b', false, false)]), false, '목록에서 뺀 PC는 거절이 아니다')
  assert.equal(isViewRefused(null, [slot('a', false, false)]), false, '들어올 때부터 허락 없던 PC는 거절로 보지 않는다')
})

test('이어서 하기: 그사이 연결 방식이 바뀌었으면 확인을 거친다 — 다른 PC를 여기서 볼 때는 상관없다', () => {
  assert.equal(needsModeChange({ target: 'phone', direction: null, method: 'tailscale' }, 'lan'), true)
  assert.equal(needsModeChange({ target: 'phone', direction: null, method: 'lan' }, 'lan'), false)
  assert.equal(needsModeChange({ target: 'pc', direction: 'out', method: 'tailscale' }, 'router'), true)
  assert.equal(needsModeChange({ target: 'pc', direction: 'in', method: 'tailscale' }, 'lan'), false)
})

test('휴대폰용 주소: 포트는 기본값이 아닐 때만 따로 보인다', () => {
  assert.equal(phonePortToShow(DEFAULT_REMOTE_PORT), null)
  assert.equal(phonePortToShow(47901), 47901)
})

test('안내를 닫은 채 연결: 하던 동안 새로 들어온 기기만 하던 안내를 지운다', () => {
  const draftOf = (target: 'phone' | 'pc', direction?: 'in' | 'out') => finishStep(startDraft(sanitizeConnectGuide(undefined), { target, direction }, t0), 4, t0)
  // 처음 볼 때는 이미 있던 휴대폰을 적어 두기만 한다 → 두 번째 휴대폰을 안내하던 기록이 남는다
  const second = settleDraft(draftOf('phone'), { phones: [{ id: 'old' }] })
  assert.deepEqual(second.draft?.knownIds, ['old'])
  assert.equal(settleDraft(second, { phones: [{ id: 'old' }] }), second, '그대로면 저장하지 않는다')
  assert.equal(settleDraft(second, { phones: [] }), second, '있던 휴대폰을 끊어도 남는다')
  const done = settleDraft(second, { phones: [{ id: 'old' }, { id: 'new' }] })
  assert.equal(done.draft, null)
  assert.deepEqual(done.connected, ['phone'])
  // 앱을 껐다 켜도(저장했다 읽어도), 같은 안내를 다시 시작해도 적어 둔 기기는 그대로
  assert.deepEqual(sanitizeConnectGuide(JSON.parse(JSON.stringify(second))).draft?.knownIds, ['old'])
  assert.deepEqual(startDraft(second, { target: 'phone', method: 'lan' }, t0).draft?.knownIds, ['old'])
  assert.equal(startDraft(second, { target: 'pc', direction: 'out' }, t0).draft?.knownIds, undefined, '대상이 바뀌면 새로 적는다')

  // 이 PC를 보여 주기: 짝만 맺고 허락 전이면 아직 아니다
  const out = settleDraft(draftOf('pc', 'out'), { slots: [{ id: 'a', view: true }, { id: 'b', view: false }] })
  assert.deepEqual(out.draft?.knownIds, ['a'])
  assert.equal(settleDraft(out, { slots: [{ id: 'a', view: true }, { id: 'c', view: false }] }), out)
  assert.equal(settleDraft(out, { slots: [{ id: 'a', view: true }, { id: 'b', view: true }] }).draft, null)
  // 다른 PC를 보기: 꺼져 있던 PC가 다시 켜진 것은 새 연결이 아니다
  const into = settleDraft(draftOf('pc', 'in'), { workspaces: [{ id: 'a', status: 'offline' }, { id: 'b', status: 'grantDenied' }] })
  assert.deepEqual(into.draft?.knownIds, ['a'])
  assert.equal(settleDraft(into, { workspaces: [{ id: 'a', status: 'ready' }, { id: 'c', status: 'grantPending' }] }), into)
  assert.equal(settleDraft(into, { workspaces: [{ id: 'b', status: 'ready' }] }).draft, null)

  // 종류·방향이 다르면 건드리지 않는다
  assert.equal(settleDraft(out, { phones: [{ id: 'new' }], workspaces: [{ id: 'new', status: 'ready' }] }), out)
  assert.equal(settleDraft(second, { slots: [{ id: 'new', view: true }] }), second)
  const none = sanitizeConnectGuide(undefined)
  assert.equal(settleDraft(none, { phones: [{ id: 'new' }] }), none)
})
