// 안드로이드 셸의 PC 전환: 다른 PC 설정은 지우고 글은 PC별로 남긴다 (lib/webOwner)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cleanForOwner, draftKey, memoUnsavedKey, noticeSeenKey, ownerFromSearch, OWNER_KEY } from '../src/renderer/lib/webOwner.ts'

function fakeStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  return {
    m,
    get length() { return m.size },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

test('주소의 pc·pcs를 읽고, 없으면 데스크톱 키', () => {
  assert.deepEqual(ownerFromSearch('?pc=a&pcs=a,b'), { pc: 'a', pcs: ['a', 'b'] })
  assert.equal(draftKey(''), 'ai-office:drafts:v1')
  assert.equal(draftKey('a'), 'ai-office:drafts:v1:a')
})

test('A→B→A: 설정은 PC마다 초기화되고 A의 글은 돌아온다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1:a': 'A글', 'ui:theme': 'dark', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'b', ['a', 'b'])
  assert.equal(s.getItem('ui:theme'), null)
  assert.equal(s.getItem('ai-office:drafts:v1:a'), 'A글')
  s.setItem('ai-office:drafts:v1:b', 'B글')
  cleanForOwner(s, 'a', ['a', 'b'])
  assert.equal(s.getItem('ai-office:drafts:v1:a'), 'A글')
  assert.equal(s.getItem('ai-office:drafts:v1:b'), 'B글')
})

test('PC를 바꿔도 본 업데이트 소식 버전은 남는다 (전환마다 소식 창이 다시 뜨지 않게)', () => {
  const s = fakeStore({ 'office:lastSeenVersion': '1.9.0', 'ui:theme': 'dark', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'b', ['a', 'b'])
  assert.equal(s.getItem('office:lastSeenVersion'), '1.9.0')
  assert.equal(s.getItem('ui:theme'), null)
})

test('같은 PC로 다시 열면 설정을 지우지 않고, 끊은 PC의 글은 지운다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1:a': 'A', 'ai-office:drafts:v1:x': 'X', 'ui:theme': 'dark', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ui:theme'), 'dark')
  assert.equal(s.getItem('ai-office:drafts:v1:x'), null)
  assert.equal(s.getItem('ai-office:drafts:v1:a'), 'A')
})

test('pc가 없으면(데스크톱) 아무것도 지우지 않는다', () => {
  const s = fakeStore({ 'ui:theme': 'dark' })
  cleanForOwner(s, '', [])
  assert.equal(s.getItem('ui:theme'), 'dark')
})

test('이전 버전 글: 첫 실행에 새 PC 보관함으로 옮긴 뒤 지운다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1': '옛글', 'ui:theme': 'dark' })
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ai-office:drafts:v1:a'), '옛글')
  assert.equal(s.getItem('ai-office:drafts:v1'), null)
})

test('옮기기가 실패하면 원본·주인 표시를 그대로 두고, 다음 실행에서 다시 옮긴다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1': '옛글' })
  const real = s.setItem
  s.setItem = () => { throw new Error('quota') }
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ai-office:drafts:v1'), '옛글')
  assert.equal(s.getItem(OWNER_KEY), null)
  s.setItem = real
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ai-office:drafts:v1:a'), '옛글')
  assert.equal(s.getItem('ai-office:drafts:v1'), null)
  assert.equal(s.getItem(OWNER_KEY), 'a')
})

test('새 보관함에 다른 글이 이미 있으면 원본을 지우지도 덮지도 않는다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1': '옛글', 'ai-office:drafts:v1:a': '새글' })
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ai-office:drafts:v1'), '옛글')
  assert.equal(s.getItem('ai-office:drafts:v1:a'), '새글')
})

test('새 보관함에 같은 내용이 이미 있으면 원본만 지운다', () => {
  const s = fakeStore({ 'ai-office:drafts:v1': '글', 'ai-office:drafts:v1:a': '글' })
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem('ai-office:drafts:v1'), null)
  assert.equal(s.getItem('ai-office:drafts:v1:a'), '글')
})

test('저장 못 한 메모: 데스크톱 키는 그대로, 폰은 PC별 키', () => {
  assert.equal(memoUnsavedKey('n1'), 'office.memo.unsaved:n1')
  assert.notEqual(memoUnsavedKey('n1', 'a'), memoUnsavedKey('n1', 'b'))
})

test('저장 못 한 메모: A→B→A로 돌아와도 남고, 같은 노트 id라도 B 글과 섞이지 않는다', () => {
  const s = fakeStore({ [memoUnsavedKey('n1', 'a')]: 'A메모', 'office.memo.open': 'n1', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'b', ['a', 'b'])
  assert.equal(s.getItem(memoUnsavedKey('n1', 'b')), null)
  assert.equal(s.getItem('office.memo.open'), null)
  s.setItem(memoUnsavedKey('n1', 'b'), 'B메모')
  cleanForOwner(s, 'a', ['a', 'b'])
  assert.equal(s.getItem(memoUnsavedKey('n1', 'a')), 'A메모')
  assert.equal(s.getItem(memoUnsavedKey('n1', 'b')), 'B메모')
})

test('저장 못 한 메모: 연결 끊은 PC의 글만 지운다 (식별자 앞부분이 같은 PC도 구분)', () => {
  const s = fakeStore({ [memoUnsavedKey('n1', 'a')]: 'A', [memoUnsavedKey('n1', 'ab')]: 'AB', [memoUnsavedKey('n2', 'ab')]: 'AB2', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'a', ['a'])
  assert.equal(s.getItem(memoUnsavedKey('n1', 'a')), 'A')
  assert.equal(s.getItem(memoUnsavedKey('n1', 'ab')), null)
  assert.equal(s.getItem(memoUnsavedKey('n2', 'ab')), null)
})

test('안드로이드의 삭제 스크립트가 웹과 같은 키 이름을 쓴다', () => {
  const kt = readFileSync(new URL('../../android/app/src/main/java/com/claudeoffice/remote/store/PcBook.kt', import.meta.url), 'utf8')
  assert.ok(kt.includes(`"${draftKey('$pcId')}"`))
  assert.ok(kt.includes(`"${memoUnsavedKey('', '$pcId')}"`))
})

test('본 앱 안내 번호는 PC별로 남고, 연결을 끊은 PC 것은 지운다', () => {
  const s = fakeStore({ [noticeSeenKey('a')]: '500', [noticeSeenKey('gone')]: '1', [OWNER_KEY]: 'a' })
  cleanForOwner(s, 'b', ['a', 'b'])
  s.setItem(noticeSeenKey('b'), '900')
  cleanForOwner(s, 'a', ['a', 'b'])
  assert.deepEqual([s.getItem(noticeSeenKey('a')), s.getItem(noticeSeenKey('b')), s.getItem(noticeSeenKey('gone'))], ['500', '900', null])
})
