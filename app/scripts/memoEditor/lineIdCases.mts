// memo.md 9-3 표의 줄 번호 시험 (부품 시험 때의 lineId.mjs를 옮긴 것 — 기대값은 그대로)
import assert from 'node:assert/strict'
import { wait, type Line, type MemoPage } from './launch.mts'
import type { Check } from '../memoEditor.test.mts'

declare const window: Record<string, any>

export function lineIdCases(page: () => MemoPage, check: Check) {
  const t = new Proxy({} as MemoPage, { get: (_, k) => page()[k as keyof MemoPage] })
  const k = (s: string) => t.press(s)
  const P = '<p>가나다라</p><p>마바사</p><p>아자차</p><p></p><p>끝줄</p>'
  const reset = async (h = P, n: 'A' | 'B' = 'A') => { await t.set('<p></p>', n); await t.set(h, n); return t.lines(n) }
  const ids = (l: Line[]) => l.map((x) => x.id), texts = (l: Line[]) => l.map((x) => x.text)
  const sound = (l: Line[]) => { assert(ids(l).every(Boolean), '번호 없는 줄'); assert.equal(new Set(ids(l)).size, l.length, '번호 겹침') }
  const isNew = (id: string, before: Line[]) => assert(!ids(before).includes(id), '새 번호여야 함')
  const run = (name: string, fn: () => Promise<string | void>) => check(name, async () => { const r = await fn(); sound(await t.lines()); return r })

  run('1 나누기: 줄 중간 엔터 → 위쪽 유지, 아래쪽 새 번호', async () => {
    const b = await reset(); await t.caret(0, 2); await k('Enter'); const a = await t.lines()
    assert.deepEqual(texts(a).slice(0, 3), ['가나', '다라', '마바사']); assert.equal(a[0].id, b[0].id); isNew(a[1].id, b); assert.equal(a[2].id, b[1].id)
  })
  run('1-1 나누기: 할 일 줄 중간 엔터', async () => {
    const b = await reset('<ul data-type="taskList"><li data-type="taskItem"><p>하나둘</p></li><li data-type="taskItem"><p>셋</p></li></ul>')
    await t.caret(0, 2); await k('Enter'); const a = await t.lines()
    assert.deepEqual(texts(a), ['하나', '둘', '셋']); assert.equal(a[0].id, b[0].id); isNew(a[1].id, b); assert.equal(a[2].id, b[1].id)
  })
  run('1-2 나누기: 줄 맨 끝 엔터 → 원래 줄 유지', async () => {
    const b = await reset(); await t.caret(0, -1); await k('Enter'); const a = await t.lines(); assert.equal(a[0].id, b[0].id); isNew(a[1].id, b)
  })
  run('1-3 나누기: 줄 맨 앞 엔터 → 번호는 글을 따라감(표에 없는 경우)', async () => {
    const b = await reset(); await t.caret(1, 0); await k('Enter'); const a = await t.lines(); assert.equal(a[2].text, '마바사'); assert.equal(a[2].id, b[1].id); isNew(a[1].id, b)
  })
  run('2 합치기: 줄 맨 앞 지우기 → 윗줄 유지, 아랫줄 사라짐', async () => {
    const b = await reset(); await t.caret(1, 0); await k('Backspace'); const a = await t.lines()
    assert.equal(a[0].text, '가나다라마바사'); assert.equal(a[0].id, b[0].id); assert(!ids(a).includes(b[1].id))
  })
  run('2-1 합치기: 윗줄이 빈 줄이면 글이 있는 아랫줄 번호가 남음(표에 없는 경우)', async () => {
    const b = await reset(); await t.caret(4, 0); await k('Backspace'); const a = await t.lines(); assert.equal(a[3].text, '끝줄'); assert.equal(a[3].id, b[4].id)
  })
  run('3 복사해 붙이기: 아래쪽에 → 붙은 줄만 새 번호', async () => {
    const b = await reset(); await t.caret(0, 0, 1, -1); await t.clip('copy'); await t.caret(3, 0); await t.clip('paste'); const a = await t.lines()
    assert.deepEqual(texts(a), ['가나다라', '마바사', '아자차', '가나다라', '마바사', '끝줄']); assert.deepEqual(ids(a).slice(0, 3), ids(b).slice(0, 3)); isNew(a[4].id, b); assert(![b[0].id, b[1].id].includes(a[3].id))
  })
  run('3-1 복사해 붙이기: 원래 줄보다 위쪽에 → 원래 줄이 번호 유지', async () => {
    const b = await reset('<p></p><p>가나</p><p>다라</p><p>마바</p>'); await t.caret(1, 0, 2, -1); await t.clip('copy'); await t.caret(0, 0); await t.clip('paste'); const a = await t.lines()
    assert.deepEqual(texts(a), ['가나', '다라', '가나', '다라', '마바']); assert.deepEqual(ids(a).slice(2), ids(b).slice(1))
  })
  run('3-2 복사해 붙이기: 할 일 두 줄', async () => {
    const b = await reset('<ul data-type="taskList"><li data-type="taskItem"><p>하나</p></li><li data-type="taskItem"><p>둘</p></li></ul><p></p>')
    await t.caret(0, 0, 1, -1); await t.clip('copy'); await t.caret(2, 0); await t.clip('paste'); const a = await t.lines()
    assert.deepEqual(texts(a).filter(Boolean), ['하나', '둘', '하나', '둘']); assert.deepEqual(ids(a).slice(0, 2), ids(b).slice(0, 2))
  })
  run('4 잘라 옮기기: 두 줄 → 번호 유지', async () => {
    const b = await reset(); await t.caret(0, 0, 1, -1); await t.clip('cut'); const mid = await t.lines(); await t.caret(mid.length - 2, 0); await t.clip('paste'); const a = await t.lines()
    const find = (s: string) => a.find((x) => x.text === s)?.id
    assert.equal(find('마바사'), b[1].id, '둘째 줄'); assert.equal(find('가나다라'), b[0].id, '첫 줄')
  })
  run('4-1 잘라 옮기기: 한 줄의 글만 잘라 빈 줄에', async () => {
    const b = await reset(); await t.caret(1, 0, 1, -1); await t.clip('cut'); await t.caret(3, 0); await t.clip('paste'); const a = await t.lines()
    assert.equal(a[3].text, '마바사'); assert.equal(a[3].id, b[1].id); assert.notEqual(a[1].id, b[1].id)
  })
  run('4-2 잘라 옮기고 두 번 붙이기 → 처음 것만 유지', async () => {
    const b = await reset(); await t.caret(1, 0, 1, -1); await t.clip('cut'); await t.caret(3, 0); await t.clip('paste'); await k('Enter'); await t.clip('paste'); const a = await t.lines()
    assert.equal(a[3].id, b[1].id); assert.equal(a[4].text, '마바사'); isNew(a[4].id, b)
  })
  run('5 다른 노트로 잘라 붙이기 → 새 번호', async () => {
    const b = await reset(); const bb = await reset('<p>비 노트</p><p></p>', 'B')
    await t.caret(0, 0, 1, -1); await t.clip('cut'); await t.click('[data-tab=B]'); await t.caret(1, 0, 1, 0, 'B'); await t.clip('paste', 'B')
    const a = await t.lines('B'); await t.click('[data-tab=A]')
    assert.deepEqual(texts(a), ['비 노트', '가나다라', '마바사']); sound(a); assert(!ids(a).some((x) => ids(b).includes(x))); assert.equal(a[0].id, bb[0].id)
  })
  const undoCase = (name: string, html: string, act: () => Promise<void>) => run(name, async () => {
    const b = await reset(html); await wait(600); await act(); const mid = await t.lines(); assert.notDeepEqual(mid, b, '바뀐 것이 없음')
    for (let i = 0; i < 6 && JSON.stringify(await t.lines()) !== JSON.stringify(b); i++) await k('Mod+z')
    assert.deepEqual(await t.lines(), b)
    for (let i = 0; i < 6 && JSON.stringify(await t.lines()) !== JSON.stringify(mid); i++) await k('Mod+Shift+z')
    assert.deepEqual(await t.lines(), mid, '다시 하기')
  })
  undoCase('6 되돌리기: 여러 줄 지움 → 원래 번호 그대로', P, async () => { await t.caret(0, 2, 2, 1); await k('Backspace') })
  undoCase('6-1 되돌리기: 나누기', P, async () => { await t.caret(0, 2); await k('Enter') })
  undoCase('6-2 되돌리기: 합치기', P, async () => { await t.caret(1, 0); await k('Backspace') })
  undoCase('6-3 되돌리기: 복사해 붙이기', P, async () => { await t.caret(0, 0, 1, -1); await t.clip('copy'); await t.caret(3, 0); await t.clip('paste') })
  undoCase('6-4 되돌리기: 잘라 옮기기', P, async () => { await t.caret(0, 0, 1, -1); await t.clip('cut'); await t.caret((await t.lines()).length - 2, 0); await t.clip('paste') })
  undoCase('6-5 되돌리기: 전부 지움', P, async () => { await k('Mod+a'); await t.evaluate(() => { window.poc.A.editor.commands.focus() }); await k('Mod+a'); await k('Backspace') })
  for (const [label, n] of [['제목', 1], ['제목', 2], ['제목', 3], ['목록', 1], ['번호', 1], ['할 일', 1], ['할 일', 2]] as const)
    run(`7 모양 바꾸기: ${label} 단추 ${n}번 → 번호 유지`, async () => {
      const b = await reset(); await t.caret(1, 1); for (let i = 0; i < n; i++) await t.click(`[data-note=A] [data-shape="${label}"]`)
      const a = await t.lines(); assert.deepEqual(ids(a), ids(b)); return (await t.html()).match(/<[^>]+>(?:<[^>]+>|<\/?label.*?<div>)*마바사/)?.[0].slice(0, 60)
    })
  run('7-1 들여쓰기·내어쓰기(할 일 아래 할 일·보통 글·목록) → 번호 유지, 한 단계까지만', async () => {
    const T = (s: string) => `<li data-type="taskItem"><p>${s}</p></li>`
    for (const h of [`<ul data-type="taskList">${T('하나')}${T('둘')}</ul>`, `<ul data-type="taskList">${T('하나')}</ul><p>둘</p>`, `<ul data-type="taskList">${T('하나')}</ul><ul><li><p>둘</p></li></ul>`]) {
      const b = await reset(h); const flat = await t.html(); await t.caret(1, 1); await k('Tab'); const once = await t.html(); assert.notEqual(once, flat, '들여쓰기가 안 됨: ' + h)
      assert.deepEqual(ids(await t.lines()), ids(b)); await t.typeKeys('X'); assert.equal((await t.lines())[1].text, '둘X', '커서 자리'); await k('Backspace')
      await k('Tab'); assert.equal(await t.html(), once, '두 단계'); await k('Shift+Tab'); assert.equal(await t.html(), flat, '내어쓰기'); assert.deepEqual(ids(await t.lines()), ids(b))
    }
  })
  run('7-1b 내어쓰기: 딸린 줄이 여럿이고 뒤에 다른 할 일이 있어도 순서·번호 유지', async () => {
    const T = (s: string, x = '') => `<li data-type="taskItem"><p>${s}</p>${x}</li>`
    for (const sub of ['<p>가</p><p>나</p>', '<ul><li><p>가</p></li><li><p>나</p></li></ul>', '<p>가</p><ul><li><p>나</p></li></ul>']) for (const at of [1, 2]) {
      const b = await reset(`<ul data-type="taskList">${T('하나', sub)}${T('둘')}</ul>`); await t.caret(at, 1); await k('Shift+Tab'); const a = await t.lines()
      assert.deepEqual(texts(a), ['하나', '가', '나', '둘']); assert.deepEqual(ids(a), ids(b)); assert.equal(a[0].parent, 'taskItem'); assert.equal(a[3].parent, 'taskItem')
      await t.typeKeys('X'); assert.equal((await t.lines())[at].text, (at === 1 ? '가' : '나') + 'X')
    }
  })
  run('7-2 줄 맨 앞 지우기 → 제목·할 일 모양만 풀리고 번호 유지', async () => {
    for (const h of ['<p>위</p><h1>제목</h1>', '<p>위</p><ul data-type="taskList"><li data-type="taskItem"><p>할일</p></li></ul>', '<p>위</p><ul><li><p>목록</p></li></ul>']) {
      const b = await reset(h); await t.caret(1, 0); await k('Backspace'); const a = await t.lines(); assert.equal(a.length, 2, '합쳐져 버림: ' + h); assert.equal(a[1].type + a[1].parent, 'paragraphdoc'); assert.deepEqual(ids(a), ids(b))
    }
  })
  run('7-3 굵게 켜고 엔터 → 굵게 이어짐', async () => {
    await reset('<p></p>'); await t.caret(0, 0); await k('Mod+b'); await t.typeKeys('ab'); await k('Enter'); await t.typeKeys('cd'); assert.equal(await t.html(), '<p><strong>ab</strong></p><p><strong>cd</strong></p>')
  })
  run('7-4 "1. "은 번호 목록, "3. "은 쓴 글자 그대로 (저장하면 시작 번호가 사라지므로)', async () => {
    for (const [n, html] of [['1', '<ol><li><p>ab</p></li></ol>'], ['3', '<p>3. ab</p>']]) {
      await reset('<p></p>'); await t.caret(0, 0); await t.typeKeys(n); await t.send('Input.insertText', { text: '.' }); await t.send('Input.dispatchKeyEvent', { type: 'char', text: ' ', key: ' ' }); await t.typeKeys('ab'); assert.equal(await t.html(), html)
    }
  })
  check('화면 오류 없음', () => assert.deepEqual(t.errors, []))
}
