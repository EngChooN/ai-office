// 한글 조합 입력이 깨지지 않는가 (부품 시험 때의 ime.mjs를 옮긴 것 — 기대값은 그대로). CDP로 두벌식 조합을 흉내 낸다.
import assert from 'node:assert/strict'
import { wait, type MemoPage } from './launch.mts'
import { isHan, steps } from './hangul.mts'
import type { Check } from '../memoEditor.test.mts'

declare const window: Record<string, any>
interface Rec { events: { k: string; data: string | null; type?: string; composing?: boolean; trusted: boolean }[]; idBroken: string[][]; shapeBroken: string[][] }

export function imeCases(page: () => MemoPage, check: Check) {
  const t = new Proxy({} as MemoPage, { get: (_, k) => page()[k as keyof MemoPage] })
  // 같은 통로로만 보내야 기다리지 않고 보내도 순서가 지켜진다
  const VK: Record<string, number> = { '#': 51, '-': 189, '.': 190, '[': 219, ']': 221, '*': 56, ' ': 32, Enter: 13, Backspace: 8 }
  const key = (k: string) => {
    const text = k === 'Enter' ? '\r' : k.length === 1 ? k : undefined
    const base = { key: k, code: k === ' ' ? 'Space' : k.length > 1 ? k : '', windowsVirtualKeyCode: VK[k] ?? k.toUpperCase().charCodeAt(0) }
    return Promise.all([
      t.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text, commands: k === 'Backspace' ? ['deleteBackward'] : k === 'Enter' ? ['insertNewline'] : [] }),
      t.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }),
    ])
  }
  const process229 = () => t.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Process', code: '', windowsVirtualKeyCode: 229 })
  const comp = (s: string) => Promise.all([process229(), t.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length })])
  const commit = (s: string) => t.send('Input.insertText', { text: s })
  /** 글을 친다. 한글은 조합, '\n' 엔터, '⌫' 지우기, 나머지는 자판. gap=0이면 기다리지 않고 몰아 보낸다 */
  async function type(s: string, { gap = 0 } = {}) {
    const jobs: Promise<unknown>[] = []
    const go = async (f: () => Promise<unknown>) => { const p = f(); if (gap) { await p; await wait(gap) } else jobs.push(p) }
    for (const [part] of s.matchAll(/[가-힣]+|[^가-힣]/gu)) {
      if (isHan(part[0])) for (const [op, c] of steps(part)) await go(() => (op === 'set' ? comp(c) : commit(c)))
      else await go(() => key(part === '\n' ? 'Enter' : part === '⌫' ? 'Backspace' : part))
    }
    await Promise.all(jobs)
  }

  const state = () => t.evaluate(() => {
    const { editor } = window.poc.A, dom: string[] = []
    editor.view.dom.querySelectorAll('p,h1,h2').forEach((e: Element) => { const c = e.cloneNode(true) as Element; c.querySelectorAll('.ProseMirror-trailingBreak,img').forEach((x) => x.remove()); dom.push(c.textContent!.replace(/\u00a0/g, ' ')) })
    return { dom, composing: editor.view.composing, rec: window.__rec as Rec }
  })
  /** 새로 연 화면에서 시작해 앞 경우의 조합·되돌리기 기록이 섞이지 않게 한다 */
  async function begin(html = '<p></p>', ...caret: number[]) {
    await t.reload()
    await t.set(html)
    await t.evaluate(() => {
      const ed = window.poc.A.editor, rec: Rec = (window.__rec = { events: [], idBroken: [], shapeBroken: [] })
      const snap = () => { const ids: string[] = [], shape: string[] = []; ed.state.doc.descendants((n: any, _p: number, par: any) => { if (n.isTextblock) { ids.push(n.attrs.lineId); shape.push(par.type.name + '/' + n.type.name + (n.attrs.level ?? '')) } }); return { ids: ids.join(), shape: shape.join() } }
      let at: ReturnType<typeof snap> | null = null
      for (const k of ['compositionstart', 'compositionupdate', 'compositionend', 'beforeinput', 'input'])
        document.addEventListener(k, (e: any) => {
          if (k === 'compositionstart') at = snap()
          if (k === 'compositionend') at = null
          rec.events.push({ k, data: e.data, type: e.inputType, composing: e.isComposing, trusted: e.isTrusted })
        }, true)
      ed.on('transaction', () => { if (!at) return; const n = snap(); if (n.ids !== at.ids) rec.idBroken.push([at.ids, n.ids]); if (n.shape !== at.shape) rec.shapeBroken.push([at.shape, n.shape]) })
    })
    await t.caret(...((caret.length ? caret : [0, -1]) as [number, number]))
    return t.lines()
  }
  /** 글·번호·화면·오류를 한꺼번에 본다 */
  async function same(texts: string[], { merge = false, shape }: { merge?: boolean; shape?: string[] } = {}) {
    await wait(80) // 확정 뒤 늦게 도는 일까지 기다린다
    const l = await t.lines(), s = await state()
    assert.deepEqual(l.map((x) => x.text), texts, '글')
    assert.deepEqual(s.dom, texts, '화면 글이 문서와 다름')
    if (shape) assert.deepEqual(l.map((x) => `${x.parent}/${x.type}`), shape, '모양')
    assert.ok(l.every((x) => x.id), '번호 없는 줄'); assert.equal(new Set(l.map((x) => x.id)).size, l.length, '번호 겹침')
    if (!merge) { assert.deepEqual(s.rec.idBroken, [], '조합 중 번호 바뀜'); assert.deepEqual(s.rec.shapeBroken, [], '조합 중 모양 바뀜') }
    assert.equal(s.composing, false, '조합이 안 끝남'); assert.deepEqual(t.errors, [], '화면 오류')
    return l
  }
  const P = 'doc/paragraph', H1 = 'doc/heading1', H2 = 'doc/heading2', LI = 'listItem/paragraph', TI = 'taskItem/paragraph'
  const undo = () => t.press('Mod+z'), redo = () => t.press('Mod+Shift+z')
  const texts = async () => (await t.lines()).map((l) => l.text)

  // ── 흉내 자체
  check('흉내: 자모 단계', () => {
    const f = (w: string) => steps(w).map(([o, c]) => (o === 'commit' ? c + '|' : c)).join(' ')
    assert.equal(f('한'), 'ㅎ 하 한 한|'); assert.equal(f('하나'), 'ㅎ 하 한 하| 나 나|')
    assert.equal(f('각시'), 'ㄱ 가 각 갃 각| 시 시|'); assert.equal(f('과'), 'ㄱ 고 과 과|'); assert.equal(f('닭이'), 'ㄷ 다 달 닭 닭| ㅇ 이 이|')
  })
  check('흉내: 실제 조합 이벤트가 뜬다', async () => {
    await begin(); await type('하나', { gap: 20 }); await same(['하나'])
    const e = (await state()).rec.events, n = (k: string) => e.filter((x) => x.k === k).length
    assert.equal(n('compositionstart'), 2); assert.equal(n('compositionend'), 2); assert.ok(n('compositionupdate') >= 4)
    const mid = e.filter((x) => x.k === 'input' && x.type === 'insertCompositionText'); assert.ok(mid.length && mid.every((x) => x.composing)); // insertText로 확정한 compositionend는 부품 없는 빈 편집칸에서도 isTrusted=false다(Chromium 156에서 확인한 흉내의 특성)
    assert.deepEqual(e.filter((x) => !x.trusted && x.k !== 'compositionend'), [], '가짜 이벤트')
    return e.map((x) => `${x.k.replace('composition', 'c-')}${x.data == null ? '' : `(${x.data})`}${x.composing ? '*' : ''}`).join(' ') + '  (*=isComposing)'
  })

  // ── 치기
  const LONG = '관악산 꼭대기에 올라가서 하나하나 값을 닦고 읽었다 괜찮은 의자에 앉아 없는 것을 찾았습니다'
  check('빠르게 긴 한글 문장(대기 없이)', async () => { await begin(); await type(LONG); await same([LONG]) })
  check('긴 한글 문장(한 단계마다 글·조합 상태 확인)', async () => {
    await begin('<p>앞</p><p></p><p>뒤</p>', 1, 0); let want = ''
    for (const c of ['하나', '없는', '의자']) for (const [op, s] of steps(c)) { await (op === 'set' ? comp(s) : commit(s)); if (op === 'commit') want += s; await wait(25); assert.deepEqual(await texts(), ['앞', want + (op === 'set' ? s : ''), '뒤']); assert.equal((await state()).composing, op === 'set') }
    await same(['앞', '하나없는의자', '뒤'])
  })
  check('영문·숫자 섞기', async () => { const s = 'Tiptap3은 2026년 iPhone17에서 OK인가 abc가나123다라'; await begin(); await type(s); await same([s]) })
  for (const gap of [0, 30]) {
    const how = gap ? '(천천히)' : '(바로)'
    check('확정 직후 엔터' + how, async () => { await begin(); await type('첫줄\n둘째\n\n셋째', { gap }); await same(['첫줄', '둘째', '', '셋째']) })
    check('확정 직후 스페이스' + how, async () => { await begin(); await type('가 나 다  라 ', { gap }); await same(['가 나 다  라 ']) })
    check('확정 직후 Backspace' + how, async () => { await begin(); await type('안녕하⌫⌫세', { gap }); await same(['안세']) })
    check('줄 가운데서 확정 직후 엔터' + how, async () => { const b = await begin('<p>앞뒤</p>', 0, 1); await type('한\n글', { gap }); const l = await same(['앞한', '글뒤']); assert.equal(l[0].id, b[0].id) })
    check('할 일 줄에서 여러 줄 이어 치기' + how, async () => { const b = await begin('<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p></p></li></ul>'); await type('우유 사기\n빨래 하기\n전화', { gap }); const l = await same(['우유 사기', '빨래 하기', '전화'], { shape: [TI, TI, TI] }); assert.equal(l[0].id, b[0].id) })
    check('제목 줄에서 이어 치기' + how, async () => { await begin('<h1></h1>'); await type('큰 제목\n본문 글\n다음', { gap }); await same(['큰 제목', '본문 글', '다음'], { shape: [H1, P, P] }) })
    check('글 중간에 끼워 치기' + how, async () => { const b = await begin('<p>가나다</p><p>라마</p>', 0, 1); await type('하나 없이', { gap }); const l = await same(['가하나 없이나다', '라마']); assert.deepEqual(l.map((x) => x.id), b.map((x) => x.id)) })
    check('굵게 켠 빈 줄에서 조합, 엔터 뒤에도' + how, async () => {
      await begin(); await t.press('Mod+b'); await type('하나 둘\n셋', { gap }); await same(['하나 둘', '셋']); assert.equal(await t.html(), '<p><strong>하나 둘</strong></p><p><strong>셋</strong></p>')
    })
    check('글 중간에서 굵게 켜고 조합, 끄고 조합' + how, async () => {
      await begin('<p>가나</p>', 0, 1); await t.press('Mod+b'); await type('하나', { gap }); await wait(40); await t.press('Mod+b'); await type('두리', { gap }); await same(['가하나두리나']); assert.equal(await t.html(), '<p>가<strong>하나</strong>두리나</p>')
    })
  }

  // ── 여러 줄 고르고 조합
  const MULTI = '<h1>하나</h1><p>둘둘</p><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>셋셋</p></li></ul><p>끝</p>'
  check('보통 글 여러 줄을 고른 채 조합(바로)', async () => { await begin('<p>하나</p><p>둘둘</p><p>셋셋</p><p>끝</p>', 0, 1, 2, 1); await type('한글 없이\n새'); await same(['하한글 없이', '새셋', '끝'], { merge: true }) })
  check('보통 글 여러 줄을 고른 채 조합', async () => { const b = await begin('<p>하나</p><p>둘둘</p><p>셋셋</p><p>끝</p>', 0, 1, 2, 1); await type('한글', { gap: 20 }); const l = await same(['하한글셋', '끝'], { merge: true }); assert.deepEqual(l.map((x) => x.id), [b[0].id, b[3].id]) })
  check('여러 줄 통째로 고른 채 조합', async () => { const b = await begin('<p>하나</p><p>둘둘</p><p>셋셋</p><p>끝</p>', 0, 0, 2, -1); await type('한글', { gap: 20 }); const l = await same(['한글', '끝'], { merge: true }); assert.deepEqual(l.map((x) => x.id), [b[0].id, b[3].id]) })
  check('제목~할 일(종류가 다른 줄)을 고른 채 조합', async () => { const b = await begin(MULTI, 0, 1, 2, 1); await type('한글', { gap: 20 }); const l = await same(['하한글셋', '끝'], { merge: true, shape: [H1, P] }); assert.deepEqual(l.map((x) => x.id), [b[0].id, b[3].id]) })
  check('여러 줄을 고른 채 조합을 시작했다 취소', async () => { const b = await begin('<p>하나</p><p>둘둘</p><p>끝</p>', 0, 1, 1, 1); await comp('ㅎ'); await wait(30); await comp(''); const l = await same(['하둘', '끝'], { merge: true }); assert.equal(l[0].id, b[0].id) })
  check('여러 줄 고른 채 조합 → 되돌리기', async () => {
    const b = await begin('<p>하나</p><p>둘둘</p><p>끝</p>', 0, 1, 1, 1); await wait(600); await type('한', { gap: 20 }); await wait(50); await undo(); const l = await same(['하나', '둘둘', '끝'], { merge: true }); assert.deepEqual(l.map((x) => x.id), b.map((x) => x.id))
  })

  // ── 취소
  check('조합 취소(빈 글): 빈 줄', async () => { await begin(); for (const s of ['ㅎ', '하', 'ㅎ', '']) { await comp(s); await wait(20) } await same(['']); await type('다시'); await same(['다시']) })
  check('조합 취소(빈 글): 글 중간', async () => { const b = await begin('<p>가나</p><p>다</p>', 0, 1); for (const s of ['ㅎ', '하', 'ㅎ', '']) { await comp(s); await wait(20) } const l = await same(['가나', '다']); assert.deepEqual(l.map((x) => x.id), b.map((x) => x.id)); await type('하'); await same(['가하나', '다']) })

  // ── 글자로 모양 바꾸기
  const MARKS = [['# ', H1], ['## ', H2], ['- ', LI], ['1. ', LI], ['[] ', TI], ['[ ] ', TI], ['- [] ', TI], ['- [ ] ', TI]]
  for (const [m, shape] of MARKS) for (const gap of [0, 30])
    check(`'${m}' 뒤 한글 조합${gap ? '(천천히)' : '(바로)'}`, async () => { const b = await begin('<p>위</p><p></p><p>아래</p>', 1, 0); await type(m + '하나 값', { gap }); const l = await same(['위', '하나 값', '아래'], { shape: [P, shape, P] }); assert.deepEqual(l.map((x) => x.id), b.map((x) => x.id), '모양 바꾼 줄의 번호') })
  for (const gap of [0, 30]) check(`**굵게**${gap ? '(천천히)' : '(바로)'}`, async () => { await begin(); await type('앞 **굵게**뒤', { gap }); await same(['앞 굵게뒤']); assert.equal(await t.html(), '<p>앞 <strong>굵게</strong>뒤</p>') })

  // ── 바뀌면 안 되는 때
  for (const s of ['가 # 나', '가- 나', '가 - 나', '가[] 나', '가 1. 나']) check(`줄 중간 '${s}'는 그대로`, async () => { await begin(); await type(s, { gap: 10 }); await same([s], { shape: [P] }) })
  // 모양 바뀜을 되돌려 기호 글자가 남은 줄
  const undone = async (m: string, how: string) => { await begin(); await type(m, { gap: 20 }); await wait(40); await (how === 'Backspace' ? key('Backspace') : undo()); await wait(80) }
  for (const [m, how] of [['# ', 'Cmd+Z'], ['- ', 'Cmd+Z'], ['- ', 'Backspace'], ['1. ', 'Cmd+Z'], ['[] ', 'Cmd+Z']]) {
    check(`되돌린 '${m}'(${how}) 줄에서 조합 확정`, async () => { await undone(m, how); await same([m], { shape: [P] }); await type('하나', { gap: 20 }); await same([m + '하나'], { shape: [P] }) })
    check(`되돌린 '${m}'(${how}) 줄에서 조합 취소`, async () => { await undone(m, how); await same([m], { shape: [P] }); await comp('ㅎ'); await wait(40); await same0(m + 'ㅎ'); await comp(''); await same([m], { shape: [P] }) })
  }
  async function same0(text: string) { assert.deepEqual(await texts(), [text], '조합 중 글'); assert.equal((await t.lines())[0].type, 'paragraph', '조합 중 모양') }
  check(`'# ' 뒤에 글이 있는 보통 줄, 기호 바로 뒤에서 조합 취소`, async () => { await undone('# ', 'Cmd+Z'); await type('제목'); await wait(40); await t.caret(0, 2); await comp('ㅎ'); await wait(40); await comp(''); await same(['# 제목'], { shape: [P] }) })
  check(`되돌린 '**굵게**' 끝에서 조합 취소`, async () => { await begin(); await type('**굵게**', { gap: 20 }); await wait(40); await undo(); await wait(80); await same(['**굵게**']); await comp('ㅎ'); await wait(40); await comp(''); await same(['**굵게**']) })
  check(`관찰: '# '를 Backspace로 되돌리면`, async () => { await undone('# ', 'Backspace'); const l = await t.lines(); await type('하나', { gap: 20 }); await same([l[0].text + '하나'], { shape: [P] }); return `글 '${l[0].text}', ${l[0].type}` })

  // ── 조합 글 자체에 기호가 든 경우(안드로이드 글자판 흉내)
  for (const m of ['# ', '- ', '1. ', '[] ', '- [] ', '# 하나']) check(`관찰: 조합 글이 '${m}'`, async () => {
    const b = await begin()
    for (let i = 1; i <= m.length; i++) { await comp(m.slice(0, i)); await wait(30); await same0(m.slice(0, i)) }
    await commit(m); await wait(80); const l = await t.lines(); await type('두리', { gap: 20 }); const z = await same([l[0].text + '두리']); assert.equal(z[0].id, b[0].id)
    return `확정 뒤 글 '${l[0].text}', ${l[0].parent}/${l[0].type}`
  })

  // ── 되돌리기
  const JAMO = /[ᄀ-ᇿㄱ-ㆎ]/
  for (const gap of [0, 30, 560]) check(`되돌리기·다시 하기에 반쪽 자모 없음(단계 간격 ${gap}ms)`, async () => {
    const s = gap > 500 ? '하나 각시' : '하나 없는 의자\n값을 각시'; await begin(); await wait(600); await type(s, { gap }); await wait(60)
    const end = await texts(), seen: string[] = []
    for (let i = 0; i < 40; i++) { await undo(); await wait(10); const x = (await texts()).join('\n'); seen.push(x); if (!x) break }
    assert.equal(seen.at(-1), '', '처음까지 안 돌아감')
    for (const x of seen) { assert.ok(!JAMO.test(x), `반쪽 자모: ${JSON.stringify(x)}`); assert.ok(s.startsWith(x), `친 적 없는 글: ${JSON.stringify(x)}`) }
    for (let i = 0; i < seen.length; i++) await redo(); await same(end)
    return `${seen.length}번: ${JSON.stringify(seen)}`
  })
  check('되돌린 뒤 이어 조합', async () => { await begin('<p>처음</p>'); await wait(600); await type('하나', { gap: 10 }); await wait(50); await undo(); await type('두리', { gap: 10 }); await same(['처음두리']) })
  check('마지막까지 화면 오류 없음', () => assert.deepEqual(t.errors, []))
}
