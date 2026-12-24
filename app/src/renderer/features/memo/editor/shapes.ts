// 글자로 모양 바꾸기 보충, 들여쓰기 한 단계, 줄 맨 앞 지우기.
import { Extension, InputRule, type Editor } from '@tiptap/core'
import { Fragment, type Node, type ResolvedPos } from '@tiptap/pm/model'
import { Plugin, TextSelection } from '@tiptap/pm/state'

const ITEMS = ['listItem', 'taskItem']
const isList = (name?: string) => !!name && ['bulletList', 'orderedList', 'taskList'].includes(name)
const itemDepths = ($p: ResolvedPos) => {
  const out: number[] = []
  for (let d = $p.depth; d > 0; d--) if (ITEMS.includes($p.node(d).type.name)) out.push(d)
  return out
}

export function indent(editor: Editor): boolean {
  const { $from } = editor.state.selection
  const depths = itemDepths($from)
  if (depths.length > 1) return true // 한 단계까지만
  if (depths.length === 1) {
    const item = $from.node(depths[0])
    let nested = false
    item.forEach((c) => { if (isList(c.type.name)) nested = true })
    if (nested) return true
    if ($from.index(depths[0]) > 0) return true
    if ($from.index(depths[0] - 1) > 0) return editor.commands.sinkListItem(item.type.name)
  }
  // 위쪽이 다른 종류의 목록이면(할 일 아래 보통 글·목록) 그 마지막 줄의 딸린 설명으로 넣는다
  return editor.commands.command(({ tr, dispatch }) => {
    const top = depths.length ? depths[0] - 1 : $from.depth
    const index = $from.index(top - 1)
    const prev = index > 0 ? $from.node(top - 1).child(index - 1) : null
    if (!isList(prev?.type.name)) return false
    const start = depths.length ? $from.before(depths[0]) : $from.before(top)
    const block = depths.length ? $from.node(depths[0]) : $from.node(top)
    const list = $from.node(top)
    const removeAll = !depths.length || list.childCount === 1
    const from = removeAll ? $from.before(top) : start
    const to = removeAll ? $from.after(top) : start + block.nodeSize
    const target = $from.before(top) - 2 // 윗목록의 마지막 항목 안쪽 끝
    const node = depths.length ? list.type.create(list.attrs, Fragment.from(block)) : block
    if (dispatch) {
      tr.delete(from, to).insert(target, node)
      const inner = target + ($from.pos - start) + (depths.length ? 1 : 0)
      tr.setSelection(TextSelection.create(tr.doc, inner)).scrollIntoView()
    }
    return true
  })
}

export function outdent(editor: Editor): boolean {
  const { $from } = editor.state.selection
  const depths = itemDepths($from)
  if (!depths.length) return true
  const outer = depths[depths.length - 1]
  const child = $from.index(outer)
  const own = $from.node(depths[0]).type
  if (!child || (depths.length > 1 && own === $from.node(outer).type)) return editor.commands.liftListItem(own.name)
  // 다른 종류의 줄에 딸린 글·목록: 이 줄부터 그 항목 끝까지를 목록 밖으로 꺼낸다 (부품의 기본 동작은 윗줄까지 풀어 버린다)
  return editor.commands.command(({ tr, dispatch }) => {
    if (!dispatch) return true
    const item = $from.node(outer), block = $from.node(outer + 1), inList = isList(block.type.name)
    const start = $from.before(inList ? outer + 2 : outer + 1)
    const k = inList ? $from.index(outer + 1) : 0
    const out: Node[] = []
    item.forEach((c, _o, i) => { if (i > child || (i === child && !k)) out.push(c) })
    if (k) {
      const rest: Node[] = []
      block.forEach((c, _o, i) => { if (i >= k) rest.push(c) })
      out.unshift(block.type.create(block.attrs, rest))
      tr.delete($from.after(outer + 1), $from.end(outer)).delete(start, $from.end(outer + 1))
    } else tr.delete($from.before(outer + 1), $from.end(outer))
    const end = tr.mapping.map($from.after(outer))
    if ($from.index(outer - 1) < $from.node(outer - 1).childCount - 1) tr.split(end)
    tr.insert(end + 1, out)
    tr.setSelection(TextSelection.create(tr.doc, end + 1 + (inList ? 1 : 0) + $from.pos - start)).scrollIntoView()
    return true
  })
}

export const Shapes = Extension.create({
  name: 'memoShapes',
  priority: 1000,
  addInputRules() {
    // `- `가 먼저 목록이 되므로, 목록 줄 맨 앞의 `[] `·`[ ] `는 그 줄을 할 일로 바꾼다
    return [new InputRule({
      find: /^\[ ?\]\s$/,
      handler: ({ state, range, chain }) => {
        const $p = state.doc.resolve(range.from)
        if ($p.node(-1)?.type.name !== 'listItem') return null
        chain().deleteRange(range).toggleTaskList().run()
        return undefined
      },
    })]
  },
  addProseMirrorPlugins() {
    // 조합을 취소했을 때 부품이 모양 규칙을 다시 돌려, 일부러 남긴 `# ` 글자가 바뀌는 것을 막는다
    let cancelled = false
    const reset = () => { cancelled = false; return false }
    return [new Plugin({
      props: { handleDOMEvents: { compositionend: (_v, e) => { cancelled = !e.data; return false }, compositionstart: reset, keydown: reset } },
      filterTransaction: (tr) => !(cancelled && tr.getMeta('inputRule')),
    })]
  },
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => indent(editor) || true,
      'Shift-Tab': ({ editor }) => outdent(editor) || true,
      Backspace: ({ editor }) => {
        const { empty, $from } = editor.state.selection
        if (!empty || $from.parentOffset > 0 || $from.parent.type.name !== 'heading') return false
        return editor.commands.undoInputRule() || editor.commands.setParagraph()
      },
    }
  },
})
