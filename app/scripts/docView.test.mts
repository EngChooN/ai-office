// 문서로 받기 화면 계산 (renderer/features/doc/docView.ts) — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { docFilesOf, docGroups, previewDocument, sizeLabel } from '../src/renderer/features/doc/docView.ts'
import { docFailKey } from '../src/shared/docKinds.ts'

const att = (id: string, name: string, extra = {}) => ({ id, name, path: `/a/${id}`, mime: '', size: 1000, ...extra })

test('업무의 문서: 결과 파일 + 첨부 중 워드·엑셀·PPT만, 같은 파일은 한 번, html 결과물은 뺀다', () => {
  const r = att('r1', '보고서.docx')
  const files = docFilesOf({ resultFiles: [r, att('r2', '표.XLSX')], attachments: [r, att('a1', '사진.png'), att('a2', '옛.doc'), att('a3', '발표.pptx'), att('a4', 'x.docx', { artifact: { id: 'z' } })] } as never)
  assert.deepEqual(files.map((f) => [f.id, f.docKind]), [['r1', 'docx'], ['r2', 'xlsx'], ['a3', 'pptx']])
  assert.deepEqual(docFilesOf({ attachments: undefined }), [])
})

test('리뷰 R1-4: 지시에 붙인 첨부는 "만들었어요"로 세지 않는다 — 결과 파일과 지시 첨부를 나눈다', () => {
  const r = att('r1', '보고서.docx')
  const files = docFilesOf({ resultFiles: [r], attachments: [r, att('a1', '자료.xlsx'), att('a2', '양식.pptx')] } as never)
  assert.deepEqual(files.map((f) => [f.id, f.isInput]), [['r1', false], ['a1', true], ['a2', true]], '결과 파일과 같은 첨부는 결과 파일로')
  assert.deepEqual(docGroups(files).map((g) => [g.kind, g.files.map((f) => f.id)]), [['made', ['r1']], ['input', ['a1', 'a2']]])
  assert.deepEqual(docGroups(docFilesOf({ attachments: [att('a1', '자료.xlsx')] } as never)).map((g) => g.kind), ['input'], '첨부만 있으면 만든 문서 칸은 없다')
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.ok(DICT['docUi.inputs']?.[lang]?.includes('{n}'), lang)
})

test('크기 표기', () => {
  assert.equal(sizeLabel(48 * 1024), '48KB')
  assert.equal(sizeLabel(300), '1KB')
  assert.equal(sizeLabel(2.4 * 1024 * 1024), '2.4MB')
  assert.equal(sizeLabel(25 * 1024 * 1024), '25MB')
  assert.equal(sizeLabel(undefined), '')
})

test('미리보기 문서: 스크립트를 막는 CSP, 받은 html은 본문에 그대로, 어두운 화면 색', () => {
  const doc = previewDocument('<div class="doc-preview doc-xlsx"><table></table></div>', true)
  assert.match(doc, /default-src 'none'; style-src 'unsafe-inline'/)
  assert.ok(!/<script/i.test(doc))
  assert.ok(doc.includes('<body><div class="doc-preview doc-xlsx">'))
  assert.match(doc, /color-scheme:dark/)
  assert.match(previewDocument('', false), /color-scheme:light/)
})

test('문서 화면 글자 4개 언어', () => {
  for (const k of ['made', 'preview', 'open', 'download', 'openNote', 'phoneNote', 'saved', 'openFail', 'loading', 'fixRequest', 'fixButton']) assert.ok((DICT as Record<string, unknown>)[`docUi.${k}`], k)
})

test('미리보기 안내: 폰 문구는 [열기] 대신 [내려받기]를 가리킨다 (4개 언어)', () => {
  const D = DICT as Record<string, Record<'ko' | 'en' | 'ja' | 'zh', string>>
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    const phone = D['doc.noticePhone'][lang]
    assert.ok(phone.includes(D['docUi.download'][lang]), `${lang} 내려받기`)
    assert.ok(!phone.includes(D['docUi.open'][lang]), `${lang} 열기 없음`)
    assert.ok(D['doc.notice'][lang].includes(D['docUi.open'][lang]), `${lang} PC는 열기`)
  }
})

test('미리보기 실패: 폰은 [열기] 대신 [내려받기]만 안내, PC 문구와 다른 까닭은 그대로 (4개 언어)', () => {
  const D = DICT as Record<string, Record<'ko' | 'en' | 'ja' | 'zh', string>>
  assert.equal(docFailKey('too-large', false), 'doc.fail.tooLarge')
  assert.equal(docFailKey('too-large', true), 'doc.fail.tooLargePhone')
  assert.equal(docFailKey('unsupported', true), 'doc.fail.brokenPhone')
  assert.equal(docFailKey(undefined, true), 'doc.fail.brokenPhone')
  assert.equal(docFailKey(undefined, false), 'doc.fail.broken')
  assert.equal(docFailKey('encrypted', true), 'doc.fail.encrypted')
  assert.equal(docFailKey('not-found', true), 'doc.fail.notFound')
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    for (const k of ['doc.fail.tooLargePhone', 'doc.fail.brokenPhone']) {
      assert.ok(D[k][lang].includes(D['docUi.download'][lang]), `${k} ${lang} 내려받기`)
      assert.ok(!D[k][lang].includes(D['docUi.open'][lang]), `${k} ${lang} 열기 없음`)
    }
  }
})
