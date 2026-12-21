import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keepAwakeView } from '../src/shared/keepAwakeUi.ts'
import { isKeepAwakeActive } from '../src/shared/keepAwake.ts'

const on = { isEnabled: true, isListening: true }
const off = { isEnabled: false, isListening: false }
const notOpen = { isEnabled: true, isListening: false }
const view = (isOn: boolean, r: typeof on) => keepAwakeView(isOn, r, isKeepAwakeActive(isOn, r))

test('기본 꺼짐 + 폰 연결 켜짐: 누를 수 있고 설명만', () => {
  assert.deepEqual(view(false, on), { isLocked: false, descKey: 'keepAwake.desc', noteKey: null })
})
test('폰 연결 꺼짐 + 스위치 꺼짐: 흐리게, 폰 연결을 켜면 쓸 수 있어요', () => {
  assert.deepEqual(view(false, off), { isLocked: true, descKey: 'keepAwake.needPhone', noteKey: null })
})
test('켜짐 + 실제로 막는 중: 배터리 주의', () => {
  assert.equal(view(true, on).noteKey, 'keepAwake.battery')
})
test('켜 뒀는데 폰 연결이 꺼졌거나 안 열림: 지금은 막지 않아요, 끌 수는 있다', () => {
  assert.deepEqual(view(true, off), { isLocked: false, descKey: 'keepAwake.desc', noteKey: 'keepAwake.paused' })
  assert.equal(view(true, notOpen).noteKey, 'keepAwake.paused')
})
