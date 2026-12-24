import test from 'node:test'
import assert from 'node:assert/strict'
import { KeepAwake, type PowerBlocker } from '../src/main/keepAwake.ts'
import { isKeepAwakeActive } from '../src/shared/keepAwake.ts'
import { DEFAULT_SETTINGS, withSettingsDefaults } from '../src/shared/types.ts'

/** 가짜 powerSaveBlocker: 시작·해제 횟수와 살아 있는 막이 몇 개인지 센다 */
function fakePower() {
  let next = 1
  const live = new Set<number>()
  const log: string[] = []
  const power: PowerBlocker = {
    start: (type) => {
      log.push(`start:${type}`)
      const id = next++
      live.add(id)
      return id
    },
    stop: (id) => {
      log.push(`stop:${id}`)
      live.delete(id)
    },
    isStarted: (id) => live.has(id),
  }
  return { power, live, log }
}
const on = { isEnabled: true, isListening: true }

test('기본값은 꺼짐 — 설정이 없는 옛 저장본도 꺼짐', () => {
  assert.equal(DEFAULT_SETTINGS.isKeepAwakeOn, false)
  assert.equal(withSettingsDefaults({}).isKeepAwakeOn, false)
})

test('스위치와 폰 연결이 둘 다 켜져야만 막는다', () => {
  assert.equal(isKeepAwakeActive(true, on), true)
  assert.equal(isKeepAwakeActive(false, on), false)
  assert.equal(isKeepAwakeActive(true, { isEnabled: false, isListening: false }), false)
  assert.equal(isKeepAwakeActive(true, { isEnabled: true, isListening: false }), false)
  assert.equal(isKeepAwakeActive(true, null), false)
})

test('스위치를 꺼 두면 아무것도 막지 않는다 (기존 동작과 같다)', () => {
  const { power, log } = fakePower()
  const k = new KeepAwake(power)
  assert.equal(k.sync(false, on), false)
  assert.deepEqual(log, [])
})

test('폰 연결이 켜진 동안만 막고, 연결이 꺼지면 스위치가 켜져 있어도 자동으로 푼다', () => {
  const { power, live, log } = fakePower()
  const k = new KeepAwake(power)
  assert.equal(k.sync(true, { isEnabled: false, isListening: false }), false, '폰 연결이 꺼져 있으면 시작 안 함')
  assert.equal(k.sync(true, on), true)
  assert.equal(live.size, 1)
  k.sync(true, on)
  assert.equal(live.size, 1, '같은 상태를 다시 알려도 막이 늘지 않는다')
  assert.equal(k.sync(true, { isEnabled: true, isListening: false }), false, '연결이 끊기면 자동 해제')
  assert.equal(live.size, 0)
  assert.equal(k.sync(true, on), true, '다시 연결되면 다시 막는다')
  assert.equal(log.filter((x) => x.startsWith('start')).length, 2)
})

test('스위치를 끄면 바로 푼다 · 끝낼 때 푼다 · 앱 시작 때는 저장된 스위치로 복원된다', () => {
  const { power, live } = fakePower()
  const k = new KeepAwake(power)
  // 앱 시작: 저장된 설정(켜짐)과 폰 연결 상태로 첫 동기화
  assert.equal(k.sync(withSettingsDefaults({ isKeepAwakeOn: true }).isKeepAwakeOn, on), true)
  k.sync(false, on)
  assert.equal(live.size, 0)
  k.sync(true, on)
  k.dispose()
  assert.equal(live.size, 0)
  assert.equal(k.isActive, false)
})

test('시스템이 막을 풀어 버렸어도 다음 동기화에서 다시 건다', () => {
  const { power, live } = fakePower()
  const k = new KeepAwake(power)
  k.sync(true, on)
  live.clear()
  assert.equal(k.isActive, false)
  assert.equal(k.sync(true, on), true)
})
