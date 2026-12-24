// 글 쓰는 부품 안 모양 ↔ 저장하는 줄 목록(shared/memo.ts). 부품을 바꿔도 저장 모양은 그대로이게 여기 한 곳에서만 바꾼다 (memo.md 9-2).
import type { JSONContent } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'
import type { MemoLine, MemoLineKind } from '../../../../shared/memo.ts'

const KIND: Record<string, MemoLineKind> = { bulletList: 'list', orderedList: 'list', taskList: 'todo' }

/** 굵게는 `**글**` — 바깥 공백은 표시 밖에 둔다 (`**글 **`은 다시 읽을 때 굵게로 안 읽힌다) */
function bold(text: string): string {
  const core = text.trim()
  if (!core) return text
  const at = text.indexOf(core)
  return `${text.slice(0, at)}**${core}**${text.slice(at + core.length)}`
}

/** 글자로 쓴 별표 양옆에 넣는 안 보이는 글자 — 굵게 표시(`**`)와 헷갈릴 때만 쓰고, 다시 읽을 때 뺀다 */
const GUARD = '⁠'

function inlineText(n: Node): string {
  const runs: { text: string; isBold: boolean }[] = []
  n.forEach((c) => {
    runs.push(c.isText ? { text: c.text ?? '', isBold: c.marks.some((m) => m.type.name === 'bold') } : { text: '\n', isBold: false })
  })
  const write = (guard: (s: string) => string) => runs.map((r) => (r.isBold ? bold(guard(r.text)) : guard(r.text))).join('')
  const out = write((s) => s)
  if (!out.includes('*')) return out
  // 다시 읽어 굵은 글자가 달라지면 별표를 감싼다. 굵은 공백은 저장하지 않으므로 견주지 않는다
  const shape = (list: typeof runs) => list.flatMap((r) => [...r.text].filter((ch) => ch.trim()).map((ch) => (r.isBold ? 1 : 0) + ch)).join('')
  const isSame = shape(inlineContent(out).map((c) => ({ text: c.text ?? '', isBold: Boolean(c.marks) }))) === shape(runs)
  return isSame ? out : write((s) => s.replaceAll('*', `${GUARD}*${GUARD}`))
}

/** 지금 글 → 줄 목록. 들여쓰기는 한 단계까지라 더 깊은 것(붙여 넣은 글)은 한 단계로 눌러 담는다 */
export function toLines(doc: Node): MemoLine[] {
  const out: MemoLine[] = []
  const walk = (node: Node, list: Node | null, item: Node | null, depth: number) =>
    node.forEach((c, _pos, i) => {
      if (KIND[c.type.name]) {
        c.forEach((it) => walk(it, c, it, depth + 1))
        return
      }
      const isItemHead = list && item && i === 0
      const level = isItemHead ? depth - 1 : item ? depth : 0
      const base = { id: String(c.attrs.lineId ?? ''), indent: (level > 0 ? 1 : 0) as 0 | 1, text: inlineText(c) }
      if (isItemHead) {
        const kind = KIND[list.type.name]
        if (kind === 'todo') out.push({ ...base, kind, checked: Boolean(item.attrs.checked) })
        else out.push({ ...base, kind, ...(list.type.name === 'orderedList' ? { ordered: true } : {}) })
      } else if (c.type.name === 'heading') out.push({ ...base, kind: 'heading', level: c.attrs.level === 2 ? 2 : 1 })
      else out.push({ ...base, kind: 'text' })
    })
  walk(doc, null, null, 0)
  return out
}

function inlineContent(text: string): JSONContent[] {
  const out: JSONContent[] = []
  const push = (s: string, isBold: boolean) =>
    s.replaceAll(GUARD, '').split('\n').forEach((part, i) => {
      if (i) out.push({ type: 'hardBreak' })
      if (part) out.push({ type: 'text', text: part, ...(isBold ? { marks: [{ type: 'bold' }] } : {}) })
    })
  let from = 0
  for (const m of text.matchAll(/\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*/g)) {
    push(text.slice(from, m.index), false)
    push(m[1], true)
    from = m.index + m[0].length
  }
  push(text.slice(from), false)
  return out
}

/** 줄 목록 → 부품에 넣을 글. 이어진 같은 종류의 목록 줄은 한 목록으로, 들여 쓴 줄은 바로 위 목록 줄 안으로 넣는다 */
export function fromLines(lines: readonly MemoLine[]): JSONContent {
  const top: JSONContent[] = []
  let item: JSONContent | null = null // 들여 쓴 줄이 들어갈 바로 위 목록 줄
  const add = (into: JSONContent[], l: MemoLine): JSONContent | null => {
    const content = inlineContent(l.text)
    const block = (type: string, attrs: Record<string, unknown> = {}): JSONContent => ({ type, attrs: { ...attrs, lineId: l.id || null }, ...(content.length ? { content } : {}) })
    if (l.kind === 'text') into.push(block('paragraph'))
    else if (l.kind === 'heading') into.push(block('heading', { level: l.level === 2 ? 2 : 1 }))
    else {
      const type = l.kind === 'todo' ? 'taskList' : l.ordered ? 'orderedList' : 'bulletList'
      const last = into.at(-1)
      const list = last?.type === type ? last : { type, content: [] as JSONContent[] }
      if (list !== last) into.push(list)
      const li: JSONContent = { type: l.kind === 'todo' ? 'taskItem' : 'listItem', ...(l.kind === 'todo' ? { attrs: { checked: Boolean(l.checked) } } : {}), content: [block('paragraph')] }
      list.content?.push(li)
      return li
    }
    return null
  }
  for (const l of lines) {
    if (l.indent && item) add(item.content as JSONContent[], l)
    else item = add(top, l)
  }
  if (!top.length) top.push({ type: 'paragraph' })
  return { type: 'doc', content: top }
}
