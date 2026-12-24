// 줄마다 겉모양 이름(class)을 붙인다 — 상태 한 줄이 들어갈 자리를 비우는 데만 쓴다. 글과 줄 번호는 건드리지 않아 한글 조합·되돌리기에 영향이 없다.
import { Extension, type Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node } from '@tiptap/pm/model'
import { LINE_TYPES } from './lineId'

type Classes = ReadonlyMap<string, string>
interface StyleState {
  classes: Classes
  set: DecorationSet
}
const key = new PluginKey<StyleState>('memoLineStyle')

function draw(doc: Node, classes: Classes): DecorationSet {
  if (!classes.size) return DecorationSet.empty
  const out: Decoration[] = []
  doc.descendants((n, pos) => {
    if (!LINE_TYPES.includes(n.type.name)) return true
    const c = classes.get(n.attrs.lineId)
    if (c) out.push(Decoration.node(pos, pos + n.nodeSize, { class: c }))
    return false
  })
  return DecorationSet.create(doc, out)
}

export const LineStyle = Extension.create({
  name: 'memoLineStyle',
  addProseMirrorPlugins: () => [
    new Plugin<StyleState>({
      key,
      state: {
        init: () => ({ classes: new Map(), set: DecorationSet.empty }),
        apply: (tr, old) => {
          const next = tr.getMeta(key) as Classes | undefined
          return next || tr.docChanged ? { classes: next ?? old.classes, set: draw(tr.doc, next ?? old.classes) } : old
        },
      },
      props: { decorations: (s) => key.getState(s)?.set },
    }),
  ],
})

export function setLineClasses(editor: Editor, classes: Classes) {
  const now = key.getState(editor.state)?.classes
  if (now && now.size === classes.size && [...classes].every(([id, c]) => now.get(id) === c)) return
  editor.view.dispatch(editor.state.tr.setMeta(key, classes).setMeta('addToHistory', false))
}
