// 업데이트 소식 창: 새로 설치하면 띄우지 않고, 업데이트한 사람에게만 · 튜토리얼과 겹치지 않게 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBefore21, whatsNewAction, type WhatsNewInput } from '../src/renderer/lib/whatsNew.ts'

const base: WhatsNewInput = { isLoaded: true, isOnboarded: true, isBusy: false, seen: '0.12.1', version: '0.13.0', hasRelease: true }

test('업데이트 소식 창: 새 설치는 본 것으로 적고, 업데이트한 사람은 튜토리얼이 끝난 뒤 띄운다', () => {
  assert.equal(whatsNewAction({ ...base, isLoaded: false }), 'wait', '상태를 읽기 전')
  // 새 설치: 시작 마법사 중 — 지금 버전을 본 것으로 적어 마법사·튜토리얼이 끝나도 뜨지 않는다
  assert.equal(whatsNewAction({ ...base, isOnboarded: false, seen: null }), 'markSeen')
  assert.equal(whatsNewAction({ ...base, seen: '0.13.0' }), 'markSeen', '마법사를 마친 뒤엔 이미 본 버전')
  // 업데이트한 사람
  assert.equal(whatsNewAction(base), 'open')
  assert.equal(whatsNewAction({ ...base, seen: null }), 'open', '본 버전 기록이 없던 옛 버전에서 올라옴')
  assert.equal(whatsNewAction({ ...base, isBusy: true }), 'wait', '코치마크·튜토리얼 중엔 미룬다')
  assert.equal(whatsNewAction({ ...base, hasRelease: false }), 'markSeen', '이번 버전 소식이 없으면 띄우지 않는다')
})

test('1.10.1 → 2.0.0: 첫 실행에 한 번 뜨고, 닫아서 2.0.0을 본 것으로 적으면 다시 안 뜬다', () => {
  const v2 = { ...base, version: '2.0.0', hasRelease: true }
  assert.equal(whatsNewAction({ ...v2, seen: '1.10.1' }), 'open')
  assert.equal(whatsNewAction({ ...v2, seen: '2.0.0' }), 'markSeen')
})

test('소식 글이 없는 버전: 새 사무실을 처음 보는 사람에게는 2.1 안내를 띄우고, 2.1을 본 사람에게는 띄우지 않는다', () => {
  const v = { ...base, version: '2.1.1', hasRelease: false }
  assert.equal(whatsNewAction({ ...v, seen: '1.10.1' }), 'open')
  assert.equal(whatsNewAction({ ...v, seen: '2.0.1' }), 'open')
  assert.equal(whatsNewAction({ ...v, seen: null }), 'open')
  assert.equal(whatsNewAction({ ...v, seen: '2.0.1', isBusy: true }), 'wait')
  assert.equal(whatsNewAction({ ...v, seen: '2.1.0' }), 'markSeen')
  assert.equal(whatsNewAction({ ...v, seen: null, isOnboarded: false }), 'markSeen', '새로 설치')
})

test('2.1 안내: 2.1보다 앞선 버전에서 올라온 사람만 — 이미 본 사람은 그 버전 소식 글을 본다', () => {
  for (const seen of [null, '0.19.3', '1.10.1', '2.0.0', '2.0.1']) assert.equal(isBefore21(seen, '2.1.0'), true, String(seen))
  assert.equal(isBefore21('2.0.1', '2.3.0'), true, '2.1을 건너뛰고 바로 올라옴')
  assert.equal(isBefore21('2.1.0', '2.1.1'), false)
  assert.equal(isBefore21('2.1.0', '2.2.0'), false)
  assert.equal(isBefore21('2.0.0', '2.0.1'), false, '2.0 안에서의 업데이트')
})
