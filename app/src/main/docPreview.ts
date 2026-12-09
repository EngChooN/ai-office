// 워드·엑셀·PPT 간단 미리보기 — zip(OOXML)을 직접 읽어 XML에서 글만 뽑아 정적 HTML로 바꾼다 (electron 없음, scripts/docPreview.test.mts)
// 안전: 매크로·스크립트·외부 링크·그림·DTD는 읽지도 따르지도 않는다. 출력은 아래 태그만(h1~h3·p·ul·ol·li·table·thead·tbody·tr·th·td·div·section·span) + 전부 이스케이프한 글
import fs from 'node:fs'
import path from 'node:path'
import { docKindOf, type DocFailReason, type DocKind } from '../shared/docKinds.ts'
import { looksLikeOle, OoxmlZip, ZipError } from './ooxmlZip.ts'

export interface PreviewOptions {
  /** 파일 크기 상한 (기본 25MB) */
  maxFileBytes?: number
  /** 워드: 보여 줄 글자 수 (앞 3쪽 분량, 기본 6000) */
  docxMaxChars?: number
  /** 엑셀: 보여 줄 행 수 (기본 50) */
  xlsxMaxRows?: number
  /** PPT: 보여 줄 슬라이드 수 (기본 60) */
  pptxMaxSlides?: number
}
export type PreviewResult = { ok: true; kind: DocKind; html: string; truncated: boolean; note?: string } | { ok: false; reason: DocFailReason }

export const PREVIEW_MAX_FILE = 25 * 1024 * 1024
const XML_PART_CAP = 4 * 1024 * 1024 // 한 XML 조각을 이만큼까지만 푼다
const CELL_CHARS = 200
const MAX_COLS = 30
const DOCX_PAGE_CHARS = 2000

export const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// ── 아주 작은 XML 훑기 (DOM 없음, DTD·엔티티 선언은 무시) ──────────────────

type Tok = { t: 'open' | 'close' | 'self'; name: string; attrs: string } | { t: 'text'; text: string }
const local = (n: string) => n.slice(n.indexOf(':') + 1)

function* tokens(xml: string): Generator<Tok> {
  let i = 0
  const n = xml.length
  while (i < n) {
    const lt = xml.indexOf('<', i)
    if (lt < 0) {
      yield { t: 'text', text: xml.slice(i) }
      return
    }
    if (lt > i) yield { t: 'text', text: xml.slice(i, lt) }
    if (xml.startsWith('<!--', lt)) {
      const e = xml.indexOf('-->', lt + 4)
      if (e < 0) return
      i = e + 3
    } else if (xml.startsWith('<![CDATA[', lt)) {
      const e = xml.indexOf(']]>', lt + 9)
      if (e < 0) return
      yield { t: 'text', text: xml.slice(lt + 9, e) }
      i = e + 3
    } else if (xml.startsWith('<?', lt)) {
      const e = xml.indexOf('?>', lt + 2)
      if (e < 0) return
      i = e + 2
    } else if (xml.startsWith('<!', lt)) {
      // DOCTYPE 등: 안쪽 [ ... ] 까지 건너뛴다
      const e = xml.indexOf('>', lt + 2)
      if (e < 0) return
      i = e + 1
    } else {
      // 속성 값 안의 '>'를 고려해 따옴표를 따라 끝을 찾는다
      let j = lt + 1
      let q = ''
      while (j < n) {
        const c = xml[j]
        if (q) {
          if (c === q) q = ''
        } else if (c === '"' || c === "'") q = c
        else if (c === '>') break
        j++
      }
      if (j >= n) return // 잘린 태그
      const inner = xml.slice(lt + 1, j)
      i = j + 1
      if (inner.startsWith('/')) yield { t: 'close', name: local(inner.slice(1).trim()), attrs: '' }
      else {
        const self = inner.endsWith('/')
        const body = self ? inner.slice(0, -1) : inner
        const sp = body.search(/\s/)
        const name = sp < 0 ? body : body.slice(0, sp)
        yield { t: self ? 'self' : 'open', name: local(name), attrs: sp < 0 ? '' : body.slice(sp) }
      }
    }
  }
}

function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)(?:[\\w.-]+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attrs)
  return m ? decodeEntities(m[1] ?? m[2] ?? '') : null
}

/** r:id 처럼 접두어가 붙은 관계 id (접두어 없는 id 속성과 구분) */
const relId = (attrs: string) => {
  const m = /\s[\w.-]+:id\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attrs)
  return m ? decodeEntities(m[1] ?? m[2] ?? '') : ''
}

function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) && (cp >= 32 || cp === 9 || cp === 10 || cp === 13) ? String.fromCodePoint(cp) : ''
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] ?? ''
  })
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max)}…` : s)
const squash = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[ \t\r\n]+/g, ' ').trim()

// ── 워드 ───────────────────────────────────────────

type DocBlock = { k: 'p' | 'h'; level: number; text: string; li?: boolean } | { k: 'table'; rows: string[][] }

function headingLevel(style: string | null): number {
  if (!style) return 0
  if (/^title$/i.test(style)) return 1
  const m = /^(?:heading|제목|見出し|标题|標題)\s*(\d)$/i.exec(style)
  return m ? Math.min(3, Math.max(1, Number(m[1]))) : 0
}

export function docxBlocks(xml: string, maxChars: number): { blocks: DocBlock[]; truncated: boolean } {
  const blocks: DocBlock[] = []
  let chars = 0
  let pages = 1
  let truncated = false
  let inBody = false
  let tblDepth = 0
  let rows: string[][] = []
  let cells: string[] = []
  let cell: string[] | null = null
  let p: { text: string; style: string | null; li: boolean } | null = null
  let inT = false
  let sinceBreak = 0
  const endPara = () => {
    if (!p) return
    const text = squash(p.text)
    const para = p
    p = null
    if (!text) return
    if (tblDepth > 0 && cell) {
      cell.push(text)
      return
    }
    if (tblDepth > 0) return
    const level = headingLevel(para.style)
    blocks.push(level ? { k: 'h', level, text } : { k: 'p', level: 0, text, li: para.li })
    chars += text.length
    sinceBreak += text.length
    while (sinceBreak >= DOCX_PAGE_CHARS) {
      sinceBreak -= DOCX_PAGE_CHARS
      pages++
    }
  }
  for (const tk of tokens(xml)) {
    if (truncated) break
    if (tk.t === 'text') {
      if (inT && p) p.text += decodeEntities(tk.text)
      continue
    }
    const nm = tk.name
    if (nm === 'body' && tk.t === 'open') inBody = true
    if (!inBody) continue
    if (tk.t === 'open' || tk.t === 'self') {
      if (nm === 'p') {
        if (tk.t === 'open') p = { text: '', style: null, li: false }
      } else if (nm === 'pStyle' && p) p.style = attr(tk.attrs, 'val')
      else if (nm === 'numPr' && p) p.li = true
      else if (nm === 't' && tk.t === 'open') inT = true
      else if ((nm === 'tab' || nm === 'br' || nm === 'cr') && p) {
        if (nm === 'br' && attr(tk.attrs, 'type') === 'page') {
          pages++
          sinceBreak = 0
        }
        p.text += nm === 'tab' ? ' ' : ' '
      } else if (nm === 'lastRenderedPageBreak' || nm === 'pageBreakBefore') {
        /* 쪽 나눔 표시 — 글자 수 추정이 더 믿을 만해 쓰지 않는다 */
      } else if (nm === 'tbl' && tk.t === 'open') {
        if (tblDepth === 0) rows = []
        tblDepth++
      } else if (nm === 'tr' && tblDepth === 1) cells = []
      else if (nm === 'tc' && tblDepth === 1) cell = []
    } else {
      if (nm === 't') inT = false
      else if (nm === 'p') endPara()
      else if (nm === 'tc' && tblDepth === 1) {
        if (cell) cells.push(cell.join(' / '))
        cell = null
      } else if (nm === 'tr' && tblDepth === 1) {
        if (cells.length) rows.push(cells.slice(0, MAX_COLS).map((c) => clip(c, CELL_CHARS)))
        cells = []
      } else if (nm === 'tbl') {
        tblDepth = Math.max(0, tblDepth - 1)
        if (tblDepth === 0 && rows.length) {
          blocks.push({ k: 'table', rows: rows.slice(0, 40) })
          chars += rows.slice(0, 40).reduce((s, r) => s + r.join('').length, 0)
          if (rows.length > 40) truncated = true
          rows = []
        }
      }
    }
    if (chars >= maxChars || pages > 3) truncated = true
  }
  return { blocks, truncated }
}

function renderDocx(blocks: DocBlock[]): string {
  const out: string[] = []
  let list = false
  const closeList = () => {
    if (list) out.push('</ul>')
    list = false
  }
  for (const b of blocks) {
    if (b.k === 'p' && b.li) {
      if (!list) out.push('<ul>')
      list = true
      out.push(`<li>${escHtml(b.text)}</li>`)
      continue
    }
    closeList()
    if (b.k === 'h') out.push(`<h${b.level}>${escHtml(b.text)}</h${b.level}>`)
    else if (b.k === 'table') out.push(tableHtml(b.rows, false))
    else out.push(`<p>${escHtml(b.text)}</p>`)
  }
  closeList()
  return out.join('')
}

function tableHtml(rows: string[][], header: boolean): string {
  const tr = (r: string[], tag: 'td' | 'th') => `<tr>${r.map((c) => `<${tag}>${escHtml(c)}</${tag}>`).join('')}</tr>`
  if (!header) return `<table><tbody>${rows.map((r) => tr(r, 'td')).join('')}</tbody></table>`
  return `<table><thead>${tr(rows[0], 'th')}</thead><tbody>${rows.slice(1).map((r) => tr(r, 'td')).join('')}</tbody></table>`
}

// ── 엑셀 ───────────────────────────────────────────

const colIndex = (ref: string) => {
  const m = /^([A-Za-z]+)/.exec(ref)
  if (!m) return -1
  let n = 0
  for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

function sharedStrings(xml: string, limit: number): string[] {
  const out: string[] = []
  let cur: string | null = null
  let inT = false
  for (const tk of tokens(xml)) {
    if (tk.t === 'text') {
      if (inT && cur !== null) cur += decodeEntities(tk.text)
    } else if (tk.t === 'open' && tk.name === 'si') cur = ''
    else if (tk.t === 'open' && tk.name === 't') inT = true
    else if (tk.t === 'close' && tk.name === 't') inT = false
    else if (tk.t === 'close' && tk.name === 'rPh') inT = false
    else if (tk.t === 'close' && tk.name === 'si') {
      out.push(clip(squash(cur ?? ''), CELL_CHARS))
      cur = null
      if (out.length >= limit) break
    } else if (tk.t === 'self' && tk.name === 'si') out.push('')
  }
  return out
}

/** 한 시트의 위쪽 maxRows행 (+ 더 있는지) */
export function sheetRows(xml: string, strings: string[], maxRows: number): { rows: string[][]; more: boolean } {
  const rows: string[][] = []
  let row: string[] | null = null
  let ref = ''
  let type = ''
  let val: string | null = null
  let inV = false
  let inT = false
  let isText = ''
  let col = 0
  let more = false
  const finishCell = () => {
    if (!row) return
    let text = ''
    if (type === 's') text = strings[Number(val)] ?? ''
    else if (type === 'inlineStr') text = isText
    else if (type === 'b') text = val === '1' ? 'TRUE' : val === '0' ? 'FALSE' : ''
    else text = val ?? ''
    text = clip(squash(text), CELL_CHARS)
    const idx = colIndex(ref)
    const at = idx >= 0 ? idx : col
    if (at < MAX_COLS) {
      while (row.length < at) row.push('')
      row[at] = text
    }
    col = at + 1
  }
  for (const tk of tokens(xml)) {
    if (tk.t === 'text') {
      if (inV) val = (val ?? '') + decodeEntities(tk.text)
      else if (inT) isText += decodeEntities(tk.text)
      continue
    }
    const nm = tk.name
    if (tk.t === 'open' || tk.t === 'self') {
      if (nm === 'row') {
        if (rows.length >= maxRows) {
          more = true
          break
        }
        row = []
        col = 0
        if (tk.t === 'self') {
          rows.push(row)
          row = null
        }
      } else if (nm === 'c' && row) {
        ref = attr(tk.attrs, 'r') ?? ''
        type = attr(tk.attrs, 't') ?? ''
        val = null
        isText = ''
        if (tk.t === 'self') finishCell()
      } else if (nm === 'v' && tk.t === 'open') inV = true
      else if (nm === 't' && tk.t === 'open') inT = true
    } else {
      if (nm === 'v') inV = false
      else if (nm === 't') inT = false
      else if (nm === 'c') finishCell()
      else if (nm === 'row' && row) {
        rows.push(row)
        row = null
      }
    }
  }
  return { rows, more }
}

const relTargets = (xml: string) => {
  const map = new Map<string, string>()
  for (const tk of tokens(xml)) if (tk.t === 'self' || tk.t === 'open') if (tk.name === 'Relationship') {
    const id = attr(tk.attrs, 'Id')
    const target = attr(tk.attrs, 'Target')
    const mode = attr(tk.attrs, 'TargetMode')
    if (id && target && mode !== 'External') map.set(id, target)
  }
  return map
}

/** 관계 Target → zip 안 절대 위치 (base = 관계를 건 파트의 폴더). 밖으로 나가는 경로는 null */
function resolvePart(base: string, target: string): string | null {
  const parts = target.startsWith('/') ? [] : base.split('/').filter(Boolean)
  for (const seg of target.split('/')) {
    if (seg === '' || seg === '.') continue
    if (seg === '..') {
      if (!parts.length) return null
      parts.pop()
    } else parts.push(seg)
  }
  return parts.join('/')
}

async function xlsxPreview(zip: OoxmlZip, o: Required<PreviewOptions>) {
  const wb = await zip.readText('xl/workbook.xml', XML_PART_CAP)
  if (!wb) throw new ZipError('broken', 'no workbook')
  const sheets: { name: string; rid: string }[] = []
  for (const tk of tokens(wb.text)) if ((tk.t === 'self' || tk.t === 'open') && tk.name === 'sheet') sheets.push({ name: attr(tk.attrs, 'name') ?? '', rid: relId(tk.attrs) })
  if (!sheets.length) throw new ZipError('broken', 'no sheets')
  const rels = relTargets((await zip.readText('xl/_rels/workbook.xml.rels', XML_PART_CAP))?.text ?? '')
  let sheetPath = resolvePart('xl', rels.get(sheets[0].rid) ?? '')
  if (!sheetPath || !zip.has(sheetPath)) sheetPath = zip.has('xl/worksheets/sheet1.xml') ? 'xl/worksheets/sheet1.xml' : null
  if (!sheetPath) throw new ZipError('broken', 'no first sheet')
  const ss = zip.has('xl/sharedStrings.xml') ? sharedStrings((await zip.readText('xl/sharedStrings.xml', XML_PART_CAP))!.text, 50000) : []
  const sh = await zip.readText(sheetPath, XML_PART_CAP)
  if (!sh) throw new ZipError('broken', 'no sheet')
  const { rows, more } = sheetRows(sh.text, ss, o.xlsxMaxRows)
  const width = Math.min(MAX_COLS, rows.reduce((m, r) => Math.max(m, r.length), 0))
  const grid = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
  const names = `<ul class="sheets">${sheets.slice(0, 50).map((s, i) => `<li${i === 0 ? ' class="active"' : ''}>${escHtml(clip(s.name, 60))}</li>`).join('')}</ul>`
  const body = grid.length && width ? tableHtml(grid, false) : '<p></p>'
  return { html: `${names}${body}`, truncated: more || sh.truncated || sheets.length > 50 }
}

// ── PPT ────────────────────────────────────────────

function slideContent(xml: string) {
  let title = ''
  const lines: string[] = []
  let inSp = false
  let isTitle = false
  let para: string | null = null
  let inT = false
  for (const tk of tokens(xml)) {
    if (tk.t === 'text') {
      if (inT && para !== null) para += decodeEntities(tk.text)
      continue
    }
    const nm = tk.name
    if (tk.t === 'open' || tk.t === 'self') {
      if (nm === 'sp' && tk.t === 'open') {
        inSp = true
        isTitle = false
      } else if (nm === 'ph' && inSp) isTitle = /^(title|ctrTitle)$/.test(attr(tk.attrs, 'type') ?? '')
      else if (nm === 'p' && inSp && tk.t === 'open') para = ''
      else if (nm === 't' && tk.t === 'open') inT = true
      else if (nm === 'br' && para !== null) para += ' '
    } else {
      if (nm === 't') inT = false
      else if (nm === 'p' && para !== null) {
        const text = squash(para)
        para = null
        if (text) {
          if (isTitle) title = title ? `${title} ${text}` : text
          else if (lines.length < 30) lines.push(clip(text, 300))
        }
      } else if (nm === 'sp') inSp = false
    }
  }
  return { title: clip(title, 200), lines }
}

async function pptxPreview(zip: OoxmlZip, o: Required<PreviewOptions>) {
  const all = zip.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
  if (!all.length) throw new ZipError('broken', 'no slides')
  const num = (n: string) => Number(/slide(\d+)\.xml$/.exec(n)![1])
  let order = all.slice().sort((a, b) => num(a) - num(b))
  // 발표 순서(presentation.xml)가 있으면 그대로 따른다
  try {
    const pres = await zip.readText('ppt/presentation.xml', XML_PART_CAP)
    const rels = relTargets((await zip.readText('ppt/_rels/presentation.xml.rels', XML_PART_CAP))?.text ?? '')
    if (pres) {
      const ids: string[] = []
      for (const tk of tokens(pres.text)) if ((tk.t === 'self' || tk.t === 'open') && tk.name === 'sldId') ids.push(relId(tk.attrs))
      const ordered = ids.map((id) => resolvePart('ppt', rels.get(id) ?? '')).filter((x): x is string => !!x && all.includes(x))
      if (ordered.length) order = ordered
    }
  } catch (e) {
    if (e instanceof ZipError && e.code === 'encrypted') throw e
  }
  const total = order.length
  const items: string[] = []
  for (const [i, part] of order.slice(0, o.pptxMaxSlides).entries()) {
    const x = await zip.readText(part, XML_PART_CAP)
    const c = x ? slideContent(x.text) : { title: '', lines: [] as string[] }
    items.push(`<section><h3>${i + 1}. ${escHtml(c.title || '')}</h3>${c.lines.length ? `<ul>${c.lines.map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul>` : ''}</section>`)
  }
  return { html: items.join(''), truncated: total > o.pptxMaxSlides, total }
}

// ── 입구 ───────────────────────────────────────────

/** 실제 위치(realpath)가 허용 폴더 안일 때만 그 실제 경로를 돌려준다. 폴더 밖을 가리키는 심볼릭 링크·없는 파일은 null */
export function realPathInside(p: string, roots: string[]): string | null {
  try {
    // native: 맥·윈도우에서 대소문자만 다른 경로도 디스크에 있는 실제 철자로 맞춘다 (대소문자 무시 비교 없이 비교)
    const real = fs.realpathSync.native(p)
    const ok = roots.some((r) => {
      try {
        const rel = path.relative(fs.realpathSync.native(r), real)
        return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
      } catch {
        return false
      }
    })
    return ok ? real : null
  } catch {
    return null
  }
}

export async function previewDocument(filePath: string, opts: PreviewOptions = {}): Promise<PreviewResult> {
  const o: Required<PreviewOptions> = { maxFileBytes: PREVIEW_MAX_FILE, docxMaxChars: 6000, xlsxMaxRows: 50, pptxMaxSlides: 60, ...opts }
  const kind = docKindOf(filePath)
  if (!kind) return { ok: false, reason: 'unsupported' }
  try {
    let st: fs.Stats
    try {
      st = fs.statSync(filePath)
    } catch {
      return { ok: false, reason: 'not-found' }
    }
    if (!st.isFile()) return { ok: false, reason: 'not-found' }
    // 이미 실제 위치로 풀어 온 경로만 받는다 — 심볼릭 링크는 다른 곳을 가리킬 수 있어 읽지 않는다
    if (fs.lstatSync(filePath).isSymbolicLink()) return { ok: false, reason: 'not-found' }
    if (st.size > o.maxFileBytes) return { ok: false, reason: 'too-large' }
    if (st.size === 0) return { ok: false, reason: 'broken' }
    const buf = fs.readFileSync(filePath)
    if (looksLikeOle(buf)) return { ok: false, reason: 'encrypted' } // 암호 건 OOXML(또는 옛 형식)은 OLE 상자에 담긴다
    const zip = new OoxmlZip(buf)
    let html: string
    let truncated = false
    let note: string | undefined
    if (kind === 'docx') {
      const main = await zip.readText('word/document.xml', XML_PART_CAP)
      // 본문이 문서 XML이 아니면(뿌리 요소가 없는 글 등) 빈 성공이 아니라 변환 실패
      if (!main || !/<(?:[\w-]+:)?document[\s>/]/.test(main.text.slice(0, 4000))) return { ok: false, reason: 'broken' }
      const r = docxBlocks(main.text, o.docxMaxChars)
      html = renderDocx(r.blocks)
      truncated = r.truncated || main.truncated
    } else if (kind === 'xlsx') {
      const r = await xlsxPreview(zip, o)
      html = r.html
      truncated = r.truncated
    } else {
      const r = await pptxPreview(zip, o)
      html = r.html
      truncated = r.truncated
      if (r.truncated) note = `${o.pptxMaxSlides}/${r.total}`
    }
    return { ok: true, kind, html: `<div class="doc-preview doc-${kind}">${html}</div>`, truncated, ...(note ? { note } : {}) }
  } catch (e) {
    if (e instanceof ZipError) return { ok: false, reason: e.code === 'too-large' ? 'too-large' : e.code === 'encrypted' ? 'encrypted' : 'broken' }
    return { ok: false, reason: 'broken' }
  }
}
