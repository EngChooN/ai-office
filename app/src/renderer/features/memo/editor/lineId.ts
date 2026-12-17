// 줄 번호: 글이 든 칸(보통 글·제목)마다 바뀌지 않는 번호를 단다. 규칙은 memo.md 9-3 표.
import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Fragment, Slice, type Node } from '@tiptap/pm/model'

export const LINE_TYPES = ['paragraph', 'heading']
type Line = { pos: number; id: string | null; text: string }

// crypto.randomUUID는 http 주소(같은 와이파이의 휴대폰)에서 없을 수 있어 쓰지 않는다.
export const newLineId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')

export function linesOf(doc: Node): Line[] {
  const out: Line[] = []
  doc.descendants((node, pos) => {
    if (!LINE_TYPES.includes(node.type.name)) return true
    out.push({ pos, id: node.attrs.lineId, text: node.textContent })
    return false
  })
  return out
}

const mapIds = (f: Fragment, fn: (id: string | null) => string | null): Fragment => {
  const out: Node[] = []
  f.forEach((n) => {
    if (LINE_TYPES.includes(n.type.name)) out.push(n.type.create({ ...n.attrs, lineId: fn(n.attrs.lineId) }, n.content, n.marks))
    else out.push(n.isLeaf ? n : n.copy(mapIds(n.content, fn)))
  })
  return Fragment.from(out)
}

export const LineId = Extension.create({
  name: 'lineId',
  addGlobalAttributes() {
    return [{
      types: LINE_TYPES,
      attributes: {
        lineId: {
          default: null,
          parseHTML: (el: HTMLElement) => el.getAttribute('data-line-id'),
          renderHTML: (a: Record<string, unknown>) => (a.lineId ? { 'data-line-id': a.lineId } : {}),
        },
      },
    }]
  },
  onCreate() {
    const { state, view } = this.editor
    const tr = state.tr
    for (const l of linesOf(state.doc)) if (!l.id) tr.setNodeAttribute(l.pos, 'lineId', newLineId())
    if (tr.docChanged) view.dispatch(tr.setMeta('addToHistory', false))
  },
  addProseMirrorPlugins() {
    const known = new Set<string>() // 이 노트에 한 번이라도 있던 번호. 다른 노트에서 온 번호를 가려낸다
    let pasted: { id: string; text: string }[] = []
    return [new Plugin({
      key: new PluginKey('lineId'),
      props: {
        transformPasted: (slice) => {
          pasted = []
          const content = mapIds(slice.content, (id) => (id && known.has(id) ? id : null))
          content.descendants((n) => {
            if (n.attrs.lineId && n.textContent) pasted.push({ id: n.attrs.lineId, text: n.textContent })
          })
          return new Slice(content, slice.openStart, slice.openEnd)
        },
      },
      appendTransaction: (trs, oldState, state) => {
        if (!trs.some((t) => t.docChanged)) return null
        const before = linesOf(oldState.doc)
        for (const l of before) if (l.id) known.add(l.id)
        const now = linesOf(state.doc)
        const want = now.map((l) => l.id)
        const moved = new Map<string, { pos: number; text: string }>() // 옛 번호 → 지금 있어야 할 자리
        for (const l of before) if (l.id) moved.set(l.id, { pos: trs.reduce((p, t) => t.mapping.map(p, 1), l.pos), text: l.text })

        // 1) 번호가 겹치면 원래 자리의 줄이 가진다. 단, 원래 줄이 비고 글이 통째로 옆으로 갔으면 글을 따라간다.
        for (const id of new Set(want.filter((x): x is string => !!x))) {
          const same = now.flatMap((l, i) => (l.id === id ? [i] : []))
          if (same.length < 2) continue
          const old = moved.get(id)
          let keep = same.find((i) => now[i].pos === old?.pos) ?? same[0]
          if (!now[keep].text && old?.text) keep = same.find((i) => now[i].text === old.text) ?? keep
          for (const i of same) if (i !== keep) want[i] = null
        }
        // 2) 줄의 글만 잘라 빈 줄에 붙인 경우: 빈 줄 안으로 글만 들어가므로 번호를 글 쪽으로 옮긴다.
        if (trs.some((t) => t.getMeta('paste'))) {
          for (const p of pasted) {
            const holder = want.indexOf(p.id)
            if (holder >= 0 && now[holder].text) continue
            const wasEmpty = (l: Line) => !l.id || before.find((b) => b.id === l.id)?.text === ''
            const to = now.findIndex((l) => l.text === p.text && wasEmpty(l))
            if (to < 0) continue
            if (holder >= 0) want[holder] = null
            want[to] = p.id
          }
          pasted = []
        }
        // `# `처럼 글자로 모양을 바꾸면 그 글자가 지워져 앞뒤 글이 다르므로 자리만 본다.
        const byRule = trs.some((t) => t.getMeta('inputRule'))
        // 3) 모양을 바꾸다 번호가 떨어진 줄은 같은 자리의 옛 번호를 돌려받고, 나머지는 새 번호.
        for (let i = 0; i < now.length; i++) {
          if (want[i]) continue
          const back = now[i].id ? undefined : [...moved].find(([id, m]) => m.pos === now[i].pos && (byRule || m.text === now[i].text) && !want.includes(id))
          want[i] = back ? back[0] : newLineId()
        }
        const tr = state.tr
        now.forEach((l, i) => {
          if (l.id !== want[i]) tr.setNodeAttribute(l.pos, 'lineId', want[i])
        })
        if (!tr.docChanged) return null
        return tr.setStoredMarks(state.storedMarks) // 줄바꿈 뒤에도 굵게가 이어지게
      },
    })]
  },
})
