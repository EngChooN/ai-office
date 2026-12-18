// 휴대폰 '연결 직후 한 장' (처음 안내 2.0 5단계, 기획 11-4·13-5): 새 폰만 한 번 · 쓰던 폰은 본 것으로 · 새로워진 점과 연달아 안 뜸 · PC를 바꿔도 기록 유지 — npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { bootPhoneIntro, isNewPhoneSession, isPhoneIntroPending, markPhoneIntroSeen, PHONE_INTRO_KEY, resetPhoneIntroForTest } from '../src/renderer/lib/phoneIntro.ts'
import { whatsNewAction } from '../src/renderer/lib/whatsNew.ts'
import { cleanForOwner, DEVICE_KEYS, OWNER_KEY } from '../src/renderer/lib/webOwner.ts'

const src = (path: string) => readFileSync(new URL(`../src/renderer/${path}`, import.meta.url), 'utf8')

function fakeStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
  }
}

test('새 폰(기기 기록 없음): 켤 때 pending으로 적고, 띄운 뒤 seen — 다시 켜면 안 뜬다', () => {
  resetPhoneIntroForTest()
  const s = fakeStore()
  assert.equal(bootPhoneIntro(s, false), true)
  assert.equal(isNewPhoneSession(), true)
  assert.equal(isPhoneIntroPending(s), true)
  markPhoneIntroSeen(s)
  resetPhoneIntroForTest()
  assert.equal(bootPhoneIntro(s, false), false, '다시 켬')
  assert.equal(isPhoneIntroPending(s), false)
})

test('연결 전에 앱을 껐다 켜도 pending이 남아 다음 첫 연결에 뜬다', () => {
  resetPhoneIntroForTest()
  const s = fakeStore()
  bootPhoneIntro(s, false)
  // 연결 못 하는 사이 새로워진 점 기록이 생겨도 (pending이 먼저 적혀 있으므로) 새 폰으로 남는다
  s.setItem('office:lastSeenVersion', '2.0.0')
  resetPhoneIntroForTest()
  assert.equal(bootPhoneIntro(s, false), true)
  assert.equal(isPhoneIntroPending(s), true)
})

test('이미 쓰던 폰: 지난 소식 버전이나 주인 PC 기록이 있으면 본 것으로 넣어 새로 뜨지 않는다', () => {
  for (const [init, hadOwner] of [[{ 'office:lastSeenVersion': '1.10.1' }, false], [{}, true]] as const) {
    resetPhoneIntroForTest()
    const s = fakeStore(init)
    assert.equal(bootPhoneIntro(s, hadOwner), false)
    assert.equal(isNewPhoneSession(), false)
    assert.equal(s.getItem(PHONE_INTRO_KEY), 'seen')
  }
})

test('새 폰이면 새로워진 점은 본 것으로 (두 창이 연달아 안 뜸), 쓰던 폰은 그대로', () => {
  const base = { isLoaded: true, isOnboarded: true, isBusy: false, seen: null, version: '2.0.0', hasRelease: true }
  assert.equal(whatsNewAction({ ...base, isNewPhone: true }), 'markSeen')
  assert.equal(whatsNewAction({ ...base, isNewPhone: false }), 'open')
})

test('기기 기록은 PC를 바꿔도 남는다 (DEVICE_KEYS)', () => {
  assert.ok(DEVICE_KEYS.has(PHONE_INTRO_KEY))
  const s = fakeStore({ [PHONE_INTRO_KEY]: 'seen', [OWNER_KEY]: 'pcA', 'ui:theme': 'dark' })
  cleanForOwner(s, 'pcB', ['pcB'])
  assert.equal(s.getItem(PHONE_INTRO_KEY), 'seen')
  assert.equal(s.getItem('ui:theme'), null)
})

test('연결 고리: 처음 연결 순간(wasOpen 거짓→참)에 한 장을 열고, 주인 PC 기록은 청소 전에 본다', () => {
  const install = src('mobile/install.ts')
  assert.match(install, /const isFirstOpen = msg\.state === 'open' && !s\.wasOpen/)
  assert.match(install, /if \(isFirstOpen\) openPhoneIntroOnce\(\)/)
  assert.match(install, /openWays\('phone'\)/)
  assert.match(install, /bootPhoneIntro\(localStorage, hadOwnerAtBoot\)/)
  const owner = src('lib/webOwner.ts')
  assert.ok(owner.indexOf('hadOwnerAtBoot = localStorage.getItem(OWNER_KEY)') < owner.indexOf('cleanForOwner(localStorage, pc, pcs)'))
  // 레벨 축하도 새 폰이면 첫 실행처럼 넘긴다
  assert.match(src('features/LevelUp.tsx'), /useRef\(isNewPhoneSession\(\)\)/)
  assert.match(src('features/WhatsNew.tsx'), /isNewPhone: isNewPhoneSession\(\)/)
})

test('폰 한 장 모양: 되는 일·PC에서만 묶음 + 폰 카드 3장 + 작은 줄 + [알겠어요]', () => {
  const w = src('features/WaysIntro.tsx')
  for (const k of ['phoneIntro.title', 'phoneIntro.can.title', 'phoneIntro.pc.title', 'phoneIntro.pcEasier', 'firstHint.ok']) assert.ok(w.includes(`'${k}'`), k)
  for (let i = 1; i <= 4; i++) assert.ok(w.includes(`'phoneIntro.can.${i}'`) && w.includes(`'phoneIntro.pc.${i}'`))
})
