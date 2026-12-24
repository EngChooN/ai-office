import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'
import { collectDocArtifacts, docKindOf, previewKindOf, DOC_MIME } from '../src/shared/docKinds.ts'
import { previewDocument } from '../src/main/docPreview.ts'
import { isSafeZipName } from '../src/main/ooxmlZip.ts'
import { openDocForRemote, prepareDocForRemote, resolveAllowedDoc } from '../src/main/docDelivery.ts'
import { listBuiltinSkills } from '../src/main/builtinSkills.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'docprev-')))

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (b: Buffer) => {
  let c = 0xffffffff
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
/** 시험용 zip 만들기 (deflate, 이름은 그대로 — zip-slip 이름도 넣을 수 있다) */
function zip(files: Record<string, string | Buffer>, opts: { flags?: number } = {}): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let off = 0
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8')
    const comp = zlib.deflateRawSync(data)
    const nm = Buffer.from(name)
    const flags = opts.flags ?? 0
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(flags, 6)
    lh.writeUInt16LE(8, 8)
    lh.writeUInt32LE(crc32(data), 14)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(nm.length, 26)
    locals.push(lh, nm, comp)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(flags, 8)
    ch.writeUInt16LE(8, 10)
    ch.writeUInt32LE(crc32(data), 16)
    ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(nm.length, 28)
    ch.writeUInt32LE(off, 42)
    central.push(ch, nm)
    off += 30 + nm.length + comp.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 8)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cd, end])
}
const write = (name: string, b: Buffer) => {
  const f = path.join(tmp, name)
  fs.writeFileSync(f, b)
  return f
}

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const para = (t: string, style?: string) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`
const docx = (body: string) => zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>` })

test('docKindOf·collectDocArtifacts', () => {
  assert.equal(docKindOf('보고서.DOCX'), 'docx')
  assert.equal(docKindOf('a.xlsx'), 'xlsx')
  assert.equal(docKindOf('a.pptx'), 'pptx')
  for (const n of ['a.docm', 'a.xls', 'a.ppt', 'a', 'docx', 'a.pdf']) assert.equal(docKindOf(n), null, n)
  assert.ok(DOC_MIME.docx.includes('wordprocessingml'))
  const got = collectDocArtifacts([
    { id: '1', name: 'a.docx', path: '/x/a.docx' },
    { id: '2', name: 'a.docx', path: '/x/a.docx' },
    { id: '3', name: 'b.png', path: '/x/b.png' },
    { id: '4', name: 'c.xlsx', path: '/x/c.xlsx' },
    { id: '5', name: 'r.md', path: '/x/r.md', artifact: {} },
  ])
  assert.deepEqual(got.map((f) => [f.id, f.docKind]), [['1', 'docx'], ['4', 'xlsx']])
  assert.deepEqual(collectDocArtifacts(undefined), [])
})

test('docx: 제목·문단·표·목록, 이스케이프', async () => {
  const f = write('a.docx', docx(`${para('제목 &amp; 1', 'Heading1')}${para('본문 문단')}<w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>목록1</w:t></w:r></w:p><w:tbl><w:tr><w:tc>${para('A')}</w:tc><w:tc>${para('B')}</w:tc></w:tr></w:tbl>`))
  const r = await previewDocument(f)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.kind, 'docx')
  assert.match(r.html, /<h1>제목 &amp; 1<\/h1>/)
  assert.match(r.html, /<p>본문 문단<\/p>/)
  assert.match(r.html, /<li>목록1<\/li>/)
  assert.match(r.html, /<td>A<\/td><td>B<\/td>/)
  assert.equal(r.truncated, false)
})

test('docx: <script>·태그·이벤트 속성은 글자로만', async () => {
  const f = write('xss.docx', docx(para('&lt;script&gt;alert(1)&lt;/script&gt;<![CDATA[<img src=x onerror=alert(2)>]]>', 'Heading2')))
  const r = await previewDocument(f)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.ok(!/<script|<img/i.test(r.html))
  assert.match(r.html, /&lt;script&gt;/)
  // 출력에 쓰인 태그는 허용 목록뿐
  const tags = new Set([...r.html.matchAll(/<\/?([a-z0-9]+)/g)].map((m) => m[1]))
  for (const t of tags) assert.ok(['div', 'h1', 'h2', 'h3', 'p', 'ul', 'li', 'table', 'tbody', 'thead', 'tr', 'td', 'th', 'section'].includes(t), t)
})

test('docx: 긴 글은 앞부분만 (truncated)', async () => {
  const f = write('long.docx', docx(Array.from({ length: 400 }, (_, i) => para(`문단 ${i} ${'가'.repeat(60)}`)).join('')))
  const r = await previewDocument(f)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.truncated, true)
  assert.ok(r.html.length < 40_000)
  assert.ok(!r.html.includes('문단 399'))
})

const S = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
function xlsx(rowCount: number, sheetBody?: string) {
  const rows = sheetBody ?? Array.from({ length: rowCount }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>0</v></c><c r="C${i + 1}"><v>${i}</v></c></row>`).join('')
  return zip({
    'xl/workbook.xml': `<workbook ${S}><sheets><sheet name="매출 &amp; 비용" sheetId="1" r:id="rId1"/><sheet name="둘째" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
    'xl/sharedStrings.xml': `<sst ${S}><si><t>&lt;b&gt;이름</t></si></sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet ${S}><sheetData>${rows}</sheetData></worksheet>`,
    'xl/worksheets/sheet2.xml': `<worksheet ${S}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>두번째시트</t></is></c></row></sheetData></worksheet>`,
  })
}

test('xlsx: 첫 시트 50행·시트 이름·빈 칸', async () => {
  const r = await previewDocument(write('a.xlsx', xlsx(120)))
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.truncated, true)
  assert.equal((r.html.match(/<tr>/g) ?? []).length, 50)
  assert.match(r.html, /<li class="active">매출 &amp; 비용<\/li><li>둘째<\/li>/)
  assert.match(r.html, /<td>&lt;b&gt;이름<\/td><td><\/td><td>0<\/td>/)
  assert.ok(!r.html.includes('두번째시트'))
  const small = await previewDocument(write('s.xlsx', xlsx(3)))
  assert.ok(small.ok && !small.truncated)
})

const P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
const slide = (title: string, ...lines: string[]) => `<p:sld ${P}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:txBody>${lines.map((l) => `<a:p><a:r><a:t>${l}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>`
test('pptx: 슬라이드 제목+글, 발표 순서 따름', async () => {
  const f = write('a.pptx', zip({
    'ppt/presentation.xml': `<p:presentation ${P} xmlns:r="x"><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': '<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/><Relationship Id="rId2" Target="slides/slide2.xml"/><Relationship Id="rId9" Target="http://evil" TargetMode="External"/></Relationships>',
    'ppt/slides/slide1.xml': slide('첫', '내용 &lt;i&gt;1'),
    'ppt/slides/slide2.xml': slide('둘', '내용2', '내용3'),
  }))
  const r = await previewDocument(f)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.match(r.html, /<h3>1\. 둘<\/h3><ul><li>내용2<\/li><li>내용3<\/li><\/ul><\/section><section><h3>2\. 첫<\/h3><ul><li>내용 &lt;i&gt;1<\/li>/)
  const many = await previewDocument(f, { pptxMaxSlides: 1 })
  assert.ok(many.ok && many.truncated)
})

test('실패 사유: 없음·지원안함·암호(OLE)·깨짐·빈 파일·zip 암호 플래그', async () => {
  assert.deepEqual(await previewDocument(path.join(tmp, 'nope.docx')), { ok: false, reason: 'not-found' })
  assert.deepEqual(await previewDocument(path.join(tmp, 'a.pdf')), { ok: false, reason: 'unsupported' })
  const ole = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(600)])
  assert.deepEqual(await previewDocument(write('enc.docx', ole)), { ok: false, reason: 'encrypted' })
  assert.deepEqual(await previewDocument(write('junk.xlsx', Buffer.from('not a zip at all'))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(write('empty.pptx', Buffer.alloc(0))), { ok: false, reason: 'broken' })
  const cut = docx(para('x')).subarray(0, 60)
  assert.deepEqual(await previewDocument(write('cut.docx', cut)), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(write('nomain.docx', zip({ 'foo.txt': 'x' }))), { ok: false, reason: 'broken' })
  assert.deepEqual(await previewDocument(write('zipenc.docx', zip({ 'word/document.xml': 'x' }, { flags: 1 }))), { ok: false, reason: 'encrypted' })
  // 다른 형식의 zip을 xlsx로 이름만 바꿈
  assert.deepEqual(await previewDocument(write('wrongkind.xlsx', docx(para('x')))), { ok: false, reason: 'broken' })
})

test('zip-slip 이름 거절', async () => {
  for (const bad of ['../evil.xml', 'a/../../evil', '/abs.xml', 'C:/x', 'a\\b', '']) assert.equal(isSafeZipName(bad), false, bad)
  assert.equal(isSafeZipName('word/document.xml'), true)
  const f = write('slip.docx', zip({ 'word/document.xml': `<w:document ${W}><w:body>${para('x')}</w:body></w:document>`, '../../evil.txt': 'pwn' }))
  assert.deepEqual(await previewDocument(f), { ok: false, reason: 'broken' })
  assert.ok(!fs.existsSync(path.join(tmp, '..', '..', 'evil.txt')))
})

test('거대 파일·zip 폭탄: 한도에서 자르고 멈추지 않는다', async () => {
  assert.deepEqual(await previewDocument(write('big.docx', docx(para('x'))), { maxFileBytes: 100 }), { ok: false, reason: 'too-large' })
  // 압축하면 작지만 풀면 300MB인 문서 본문
  const bomb = `<w:document ${W}><w:body>${para('앞부분 글')}<w:p><w:r><w:t>${'A'.repeat(300 * 1024 * 1024)}</w:t></w:r></w:p></w:body></w:document>`
  const f = write('bomb.docx', zip({ 'word/document.xml': bomb }))
  assert.ok(fs.statSync(f).size < 2 * 1024 * 1024)
  const t0 = Date.now()
  const r = await previewDocument(f)
  assert.ok(Date.now() - t0 < 2000, `took ${Date.now() - t0}ms`)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.truncated, true)
  assert.match(r.html, /앞부분 글/)
  assert.ok(r.html.length < 50_000)
  // 엑셀 시트가 거대해도 50행에서 끊긴다
  const huge = Array.from({ length: 200_000 }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}"><v>${i}</v></c></row>`).join('')
  const x = await previewDocument(write('huge.xlsx', xlsx(0, huge)))
  assert.ok(x.ok && x.truncated)
})

test('전달: 결과물 목록에 없는 경로·심볼릭 링크는 거절, 있으면 미리보기+스트림', async () => {
  const f = write('d.docx', docx(para('안녕')))
  const other = write('o.docx', docx(para('다른')))
  const link = path.join(tmp, 'link.docx')
  fs.symlinkSync(other, link)
  assert.equal(resolveAllowedDoc(other, [f]), null)
  assert.equal(await prepareDocForRemote(other, [f]), null)
  assert.equal(resolveAllowedDoc(path.join(tmp, '..', path.basename(tmp), 'd.docx'), [f]), fs.realpathSync(f))
  assert.equal(resolveAllowedDoc('/etc/passwd', ['/etc/passwd']), null)
  assert.equal(openDocForRemote(link, [f]), null)
  const info = await prepareDocForRemote(f, [f])
  assert.ok(info)
  assert.equal(info!.name, 'd.docx')
  assert.equal(info!.mime, DOC_MIME.docx)
  assert.match(info!.previewHtml ?? '', /안녕/)
  const o = openDocForRemote(f, [f])!
  const chunks: Buffer[] = []
  for await (const c of o.stream) chunks.push(c as Buffer)
  assert.equal(Buffer.concat(chunks).length, o.size)
})

test('기본 제공 스킬 3개: 폴더 형식·이름·설명', () => {
  const base = path.join(import.meta.dirname, '..', 'src', 'main', 'builtinSkills')
  const list = listBuiltinSkills(base)
  assert.deepEqual(list.map((s) => s.name), ['make-docx', 'make-xlsx', 'make-pptx'])
  for (const s of list) {
    assert.ok(s.description.length > 10, s.name)
    assert.ok(fs.readFileSync(s.file, 'utf8').startsWith(`---\nname: ${s.name}\ndescription: `))
  }
})

test('4언어 문구가 모두 있다', () => {
  const keys = Object.keys(DICT).filter((k) => k.startsWith('doc.'))
  assert.ok(keys.length >= 8)
  for (const k of keys) for (const l of ['ko', 'en', 'ja', 'zh'] as const) assert.ok((DICT as Record<string, Record<string, string>>)[k][l], `${k}.${l}`)
})

test('previewKindOf: 대화 첨부는 PDF까지 미리 본다 — 업무의 문서 결과물(docKindOf)은 그대로', () => {
  assert.deepEqual(['a.docx', 'b.XLSX', 'c.pptx', '보고서.PDF'].map(previewKindOf), ['docx', 'xlsx', 'pptx', 'pdf'])
  for (const n of ['a.zip', 'a.hwp', 'a.doc', 'pdf', 'a.pdf.exe', 'a.csv']) assert.equal(previewKindOf(n), null, n)
  assert.equal(docKindOf('a.pdf'), null)
})
