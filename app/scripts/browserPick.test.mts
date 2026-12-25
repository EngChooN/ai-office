// 브라우저에서 고른 요소: 페이지가 준 값 다듬기 · 대화 입력칸에 넣을 글 · 쓰던 글 뒤에 붙이기
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readElement } from '../src/main/browserLive/element.ts'
import { elementNote } from '../src/renderer/features/browserPane/pick.ts'
import { appendText } from '../src/renderer/lib/drafts.ts'

const raw = { left: 100, top: -50, width: 200, height: 100, name: 'a.link', selector: '#nav > a', text: ' 더\n 보기 ' }

test('화면 밖은 잘라 내고 실제 크기는 그대로, 모양이 다른 값은 버린다', () => {
  assert.deepEqual(readElement(raw, { width: 400, height: 200 }), { box: { x: 0.25, y: 0, width: 0.5, height: 0.25 }, size: { width: 200, height: 100 }, name: 'a.link', selector: '#nav > a', text: '더 보기' })
  assert.equal(readElement({ ...raw, text: 'ㄱ'.repeat(900) }, { width: 400, height: 200 })?.text.length, 161)
  for (const bad of [null, 'x', { ...raw, left: '1' }, { ...raw, width: NaN }]) assert.equal(readElement(bad, { width: 400, height: 200 }), null)
  assert.equal(readElement(raw, { width: 0, height: 0 }), null)
})

test('대화에 넣을 글: 주소의 물음표 뒤는 빼고, 쓰던 글 뒤에 붙는다', () => {
  const el = readElement(raw, { width: 400, height: 200 })!
  const note = elementNote(el, { title: '홈', url: 'https://a.com/list?token=secret9#x' })
  assert.equal(note, '[브라우저에서 고른 요소]\n- 페이지: 홈 · https://a.com/list\n- 요소: a.link "더 보기" (200×100)\n- 위치(선택자): #nav > a\n')
  assert.equal(appendText('', note), note)
  assert.equal(appendText('이거 고쳐줘 ', note), `이거 고쳐줘\n${note}`)
  assert.equal(appendText(`${note}이거`, note), `${note}이거`)
})
