// 메모에서 쓰는 글 모양 묶음 (memo.md 3-2) — 화면과 시험(scripts/memoEditor)이 같은 것을 쓴다
import { wrappingInputRule } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list'
import { LineId } from './lineId.ts'
import { Shapes } from './shapes.ts'

/** 번호는 늘 1부터 — 줄 목록에는 시작 번호가 없다. `3. `처럼 치면 글자 그대로 둬서 쓴 번호가 바뀌지 않게 한다 */
const FromOne = OrderedList.extend({
  addAttributes: () => ({ start: { default: 1, parseHTML: () => 1, rendered: false }, type: { default: null, parseHTML: () => null, rendered: false } }),
  addInputRules() {
    return [wrappingInputRule({ find: /^1\.\s$/, type: this.type })]
  },
})

export const memoExtensions = (checkLabel?: (text: string) => string) => [
  StarterKit.configure({ heading: { levels: [1, 2] }, blockquote: false, code: false, codeBlock: false, horizontalRule: false, italic: false, strike: false, underline: false, link: false, trailingNode: false, orderedList: false }),
  FromOne,
  TaskList,
  // 체크 칸을 화면 읽기 프로그램에 읽어 줄 말 — 안 주면 부품의 영어 글이 나온다
  TaskItem.configure({ nested: true, ...(checkLabel && { a11y: { checkboxLabel: (node) => checkLabel(node.firstChild?.textContent ?? '') } }) }),
  Shapes,
  LineId,
]
