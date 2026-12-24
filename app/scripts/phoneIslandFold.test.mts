// 2.0 점검: 폰 알림이 '뒤로'·설정 버튼을 계속 가리던 것, 알림 ✕가 뒤의 새 업무 창까지 닫던 것
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { isToastPress, markToastPress } from '../src/renderer/lib/toastHost.ts'

const read = (path: string) => fs.readFileSync(new URL(`../src/renderer/${path}`, import.meta.url), 'utf8')
/** closest만 있는 가짜 화면 조각. inHost = 아직 알림 판 안에 붙어 있음 */
const fakeEl = (inHost: boolean) => Object.assign(new EventTarget(), { closest: () => (inHost ? {} : null) })

test('알림 판 안을 누르면 알림 누름이다', () => {
  assert.equal(isToastPress(fakeEl(true)), true)
})

test('누른 뒤 알림이 사라져 화면에서 떨어져도 알림 누름으로 남는다', () => {
  const el = fakeEl(false)
  markToastPress(el)
  assert.equal(isToastPress(el), true)
})

test('창 바깥 어둠을 누른 것은 알림 누름이 아니다 — 창은 그대로 닫힌다', () => {
  assert.equal(isToastPress(fakeEl(false)), false)
  assert.equal(isToastPress(null), false)
})

test('알림을 눌렀을 때는 창마다 둔 닫기 확인도 부르지 않는다', () => {
  assert.match(read('components/ui/dialog.tsx'), /if \(isToastPress\(e\.target\)\) return e\.preventDefault\(\)\s+onInteractOutside\?\.\(e\)/)
})

test('폰 한 줄 알림은 저절로 접히고, 연습 중에는 남는다', () => {
  const view = read('features/island/IslandView.tsx')
  assert.match(view, /const PHONE_LINE_MS = \d+/)
  assert.match(view, /foldKeys = variant === 'phone' &&[^\n]*!isPracticing && isVisible/)
})
