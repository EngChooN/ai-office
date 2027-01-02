// 2.2 새 기능 안내: 누구에게 언제 뜨는지, [나중에]는 한 번만 더, 4개 언어 글 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeWhatsNew, openNewsTour, openWhatsNewAgain, showTourStep, useWhatsNewStore } from '../src/renderer/features/whatsNewStore.ts'
import { afterLater, isBefore22, SEEN_AFTER_21, tourItems } from '../src/renderer/lib/newsTour.ts'
import { isBefore21, whatsNewAction } from '../src/renderer/lib/whatsNew.ts'
import dict from '../src/shared/i18n/dict/whatsNew22.ts'

const base = { isLoaded: true, isOnboarded: true, isBusy: false, version: '2.2.0', hasRelease: true }

test('2.1에서 올라온 사람에게만: 더 앞선 버전은 새 사무실 안내가 먼저, 그다음에 켤 때 이어서', () => {
  for (const seen of ['2.1.0', '2.1.3']) assert.equal(isBefore22(seen, '2.2.0'), true, seen)
  assert.equal(isBefore22('2.1.0', '2.3.1'), true, '2.2를 건너뛰고 바로 올라옴')
  assert.equal(isBefore22('2.1.0', '2.10.0'), true)
  for (const seen of [null, '1.10.1', '2.0.1', '2.2.0']) assert.equal(isBefore22(seen, '2.2.0'), false, String(seen))
  assert.equal(isBefore22('2.1.0', '2.1.1'), false)
  // 새 사무실 안내를 닫으면서 적는 값으로 다음 실행에 이 안내가 뜬다
  assert.equal(isBefore21(SEEN_AFTER_21, '2.2.0'), false)
  assert.equal(isBefore22(SEEN_AFTER_21, '2.2.0'), true)
  assert.equal(whatsNewAction({ ...base, seen: SEEN_AFTER_21 }), 'open')
  assert.equal(whatsNewAction({ ...base, version: '2.2.1', hasRelease: false, seen: '2.1.0' }), 'open', '소식 글이 없는 버전에서도')
  assert.equal(whatsNewAction({ ...base, version: '2.2.1', hasRelease: false, seen: '2.2.0' }), 'markSeen')
  assert.equal(whatsNewAction({ ...base, seen: null, isOnboarded: false }), 'markSeen', '새로 설치한 사람에게는 뜨지 않는다')
})

test('[나중에]: 다음에 켤 때 한 번만 더 묻는다', () => {
  assert.equal(afterLater(false), 'askAgain')
  assert.equal(afterLater(true), 'stop')
})

test('먼저 묻고 하나씩, 다시 보기는 묻지 않고 첫 항목부터', () => {
  openNewsTour()
  const s = useWhatsNewStore.getState
  assert.deepEqual([s().isOpen, s().edition, s().step, s().isIntro], [true, '2.2', null, false])
  showTourStep(1)
  assert.equal(s().step, 1)
  closeWhatsNew()
  openWhatsNewAgain('2.2')
  assert.deepEqual([s().isOpen, s().isReplay, s().step], [true, true, 0])
  closeWhatsNew()
})

test('글: 항목마다 4개 언어로 있고 다른 언어에 한글이 없다. 업무 모드에는 사무실 이야기가 없다', () => {
  const words = dict as Record<string, Record<string, string>>
  const items = new Set([...tourItems(false), ...tourItems(true)])
  for (const item of items) for (const part of ['title', 'desc', 'go']) for (const lang of ['ko', 'en', 'ja', 'zh']) assert.ok(words[`wn22.${item}.${part}`]?.[lang], `${item}.${part}.${lang}`)
  for (const [key, entry] of Object.entries(words)) for (const lang of ['en', 'ja', 'zh']) assert.doesNotMatch(entry[lang], /[가-힣]/, `${key}.${lang}`)
  assert.ok(!tourItems(true).some((x) => x === 'mood' || x === 'stage'))
})
