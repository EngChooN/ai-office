// 연결 안내 창의 순서(건너뛰기·같은 와이파이)와 입구 상태 판단
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doneBefore, entryOf, linkOf, maskAccount, otherDevices, pageOfStep, pagesOf, shownStep, totalSteps } from '../src/shared/connectFlow.ts'
import { finishStep, sanitizeConnectGuide, startDraft } from '../src/shared/connectGuide.ts'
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
