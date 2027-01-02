// 앱을 보고 있지 않을 때 그림이 쉬는지 (01-03 대표): 다른 앱을 쓰면 1초에 4장, 가려지면 0장, 돌아오면 바로
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

const src = readFileSync(new URL('../src/renderer/lib/resting.ts', import.meta.url), 'utf8')
const js = stripTypeScriptTypes(src)
  .replace(/import \{ IS_TOUCH \} from '@\/shell'/, '')
  .replace(/if \(import\.meta\.hot\)[\s\S]*$/, '')
  .replace(/^export /gm, '')

function open(isTouch = false) {
  const on: Record<string, () => void> = {}
  const timers: { f: () => void; ms: number }[] = []
  const frames: ((ms: number) => void)[] = []
  let shown: (v: boolean) => void = () => {}
  const page = { hidden: false, isFocused: true }
  const doc = { get hidden() { return page.hidden }, hasFocus: () => page.isFocused, getAnimations: () => [], addEventListener: (k: string, f: () => void) => (on[k] = f) }
  const win = { addEventListener: (k: string, f: () => void) => (on[k] = f), officeWindow: { onShown: (f: (v: boolean) => void) => ((shown = f), () => {}) } }
  const api = new Function('IS_TOUCH', 'window', 'document', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', `${js}\nreturn { drawLoop, restNow }`)(
    isTouch, win, doc,
    (f: () => void, ms = 0) => (ms ? timers.push({ f, ms }) : f()),
    (n?: number) => n && timers.splice(n - 1, 1),
    (f: (ms: number) => void) => frames.push(f),
    (n?: number) => n && frames.splice(n - 1, 1),
  ) as { drawLoop: (f: () => void, o?: { isFast?: () => boolean; isOff?: () => boolean }) => { wake: () => void; stop: () => void }; restNow: () => string }
  return {
    ...api, timers, frames,
    focus: (v: boolean) => ((page.isFocused = v), on[v ? 'focus' : 'blur']()),
    show: (v: boolean) => shown(v),
  }
}

test('다른 앱을 쓰면 드물게, 가려지면 멈추고, 돌아오면 바로 그린다', () => {
  const a = open()
  a.drawLoop(() => {})
  assert.deepEqual([a.restNow(), a.frames.length, a.timers.length], ['on', 1, 0])
  a.focus(false)
  assert.deepEqual([a.restNow(), a.frames.length, a.timers.map((x) => x.ms)], ['away', 0, [250]])
  a.show(false)
  assert.deepEqual([a.restNow(), a.frames.length, a.timers.length], ['off', 0, 0])
  a.show(true)
  a.focus(true)
  assert.deepEqual([a.restNow(), a.frames.length, a.timers.length], ['on', 1, 0])
})

test('이 그림만 가려졌으면 멈췄다가 걷히면 다시 그리고, 만지는 중이면 쉬지 않는다', () => {
  const a = open()
  let isOff = true
  const loop = a.drawLoop(() => {}, { isOff: () => isOff, isFast: () => true })
  assert.equal(a.frames.length, 0)
  isOff = false
  loop.wake()
  assert.equal(a.frames.length, 1)
  a.focus(false)
  assert.deepEqual([a.frames.length, a.timers.length], [1, 0])
  loop.stop()
  a.focus(true)
  assert.equal(a.frames.length, 0)
})

test('휴대폰은 초점이 없어도 쉬지 않는다 — 숨길 때만', () => {
  const a = open(true)
  a.focus(false)
  assert.equal(a.restNow(), 'on')
})

test('3D 사무실은 이 반복으로만 그리고, 전체화면 창 뒤에서는 멈춘다', () => {
  const read = (p: string) => readFileSync(new URL(`../src/renderer/map/office3d/${p}`, import.meta.url), 'utf8')
  assert.doesNotMatch(read('scene3d.ts'), /requestAnimationFrame/)
  assert.match(read('Office3dView.tsx'), /setCovered\(isCovered\)/)
})
