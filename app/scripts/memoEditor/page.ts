// 메모 편집기 시험용 화면 — 앱과 같은 확장 묶음으로 노트 A·B를 띄우고 window.poc로 시험에 내준다
import { Editor, type JSONContent } from '@tiptap/core'
import { memoExtensions } from '../../src/renderer/features/memo/editor/extensions.ts'
import { fromLines, toLines } from '../../src/renderer/features/memo/editor/doc.ts'
import type { MemoLine } from '../../src/shared/memo.ts'

export interface Poc {
  A: { editor: Editor }
  B: { editor: Editor }
  toLines: typeof toLines
  fromLines: typeof fromLines
  /** 처음부터 이 줄 목록으로 연 편집기에서 다시 읽은 줄 목록 */
  reopen: (lines: MemoLine[]) => MemoLine[]
}

const make = (element: HTMLElement | null, content: string | JSONContent) => new Editor({ element, content, extensions: memoExtensions() })

function note(name: 'A' | 'B', content: string) {
  const root = document.querySelector<HTMLElement>(`[data-note=${name}]`)!
  const editor = make(root.querySelector<HTMLElement>('.paper'), content)
  const heading = () => {
    const c = editor.chain().focus()
    if (editor.isActive('heading', { level: 1 })) return c.setHeading({ level: 2 }).run()
    if (editor.isActive('heading', { level: 2 })) return c.setParagraph().run()
    return c.clearNodes().setHeading({ level: 1 }).run()
  }
  const bar = root.querySelector<HTMLElement>('.bar')!
  bar.addEventListener('mousedown', (e) => e.preventDefault()) // 누를 때 편집칸에서 초점이 빠지지 않게
  const items: [string, () => void][] = [
    ['제목', heading],
    ['목록', () => editor.chain().focus().toggleBulletList().run()],
    ['번호', () => editor.chain().focus().toggleOrderedList().run()],
    ['할 일', () => editor.chain().focus().toggleTaskList().run()],
  ]
  for (const [label, run] of items) {
    const b = document.createElement('button')
    b.textContent = b.dataset.shape = label
    b.onclick = run
    bar.append(b)
  }
  return { editor }
}

for (const tab of document.querySelectorAll<HTMLElement>('[data-tab]'))
  tab.onclick = () => document.querySelectorAll<HTMLElement>('[data-note]').forEach((n) => { n.hidden = n.dataset.note !== tab.dataset.tab })

const poc: Poc = {
  A: note('A', '<p>첫째 줄입니다</p><p></p>'),
  B: note('B', '<p>다른 노트 첫 줄</p><p></p>'),
  toLines,
  fromLines,
  reopen: (lines) => {
    const e = make(document.createElement('div'), fromLines(lines))
    e.state.doc.check()
    const out = toLines(e.state.doc)
    e.destroy()
    return out
  },
}
Object.assign(window, { poc })
