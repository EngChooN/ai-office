// 메모 화면 시험용 가짜 앱 뒤쪽 — 화면 코드가 불러지기 전에 window.office를 채운다. 답을 붙잡거나 실패시킬 수 있다
import { MEMO_STATE_ORDER, type MemoLine, type MemoLinkView, type MemoNoteDetail, type MemoNoteSummary, type MemoState } from '../../src/shared/memo.ts'

type Call = { method: string; args: unknown[] }
/** handler 앱 뒤쪽이 예전 것 · unknown_method 연결한 PC가 예전 것 · down 보통 실패 */
export type Failure = 'handler' | 'unknown_method' | 'down'

const line = (id: string, text: string): MemoLine => ({ id, kind: 'todo', indent: 0, text, checked: false })
const link = (id: string, lineId: string, state: MemoState, baseText: string): MemoLinkView => ({
  link: { id, noteId: 'n1', taskId: `task-${id}`, lineIds: [lineId], bundle: false, sentText: baseText, baseLines: [{ id: lineId, text: baseText }], sentAt: 1, end: null, quitAt: null, editSentAt: null },
  status: { state, released: null, taskGone: false }, taskTitle: `${id} 업무`, staffId: 's1', staffName: '김직원', presentLineIds: [lineId], isTextGone: false, isEdited: false, canSendEdit: state !== 'done',
})
const detail = (id: string, title: string, lines: MemoLine[], links: MemoLinkView[] = []): MemoNoteDetail => ({ note: { id, title, lines, version: 1, createdAt: 1, updatedAt: 1, deletedAt: null }, links, claim: null })

const notes = new Map<string, MemoNoteDetail>([
  ['n1', detail('n1', '첫째 노트', [line('a', '멈춘 일'), line('b', '끝난 일'), line('c', '고친 뒤의 글')], [link('stop', 'a', 'stopped', '멈춘 일'), link('done', 'b', 'done', '끝난 일'), link('edit', 'c', 'working', '고치기 전 글')])],
  ['n2', detail('n2', '둘째 노트', [line('d', '둘째 노트의 글')])],
])
const summary = (d: MemoNoteDetail): MemoNoteSummary => ({
  id: d.note.id, title: d.note.title, displayTitle: d.note.title, preview: d.note.lines[0].text, version: 1, createdAt: 1, updatedAt: d.note.id === 'n1' ? 2 : 1, deletedAt: null,
  counts: { open: d.links.length, byState: Object.fromEntries(Object.keys(MEMO_STATE_ORDER).map((s) => [s, d.links.filter((v) => v.status.state === s).length])) } as unknown as MemoNoteSummary['counts'],
})

const held = new Map<string, (() => void)[]>()
const failures = new Map<string, Failure>()
export const fake = {
  calls: [] as Call[],
  isEmpty: false,
  /** 이 부탁의 답을 release 할 때까지 붙잡는다 */
  hold: (method: string) => void held.set(method, []),
  release(method: string) {
    const list = held.get(method) ?? []
    held.delete(method)
    list.forEach((go) => go())
  },
  fail: (method: string, how: Failure | null) => void (how ? failures.set(method, how) : failures.delete(method)),
}

const errorOf = (method: string, how: Failure) =>
  how === 'handler' ? new Error(`Error invoking remote method 'office:${method}': Error: No handler registered for 'office:${method}'`)
  : how === 'unknown_method' ? Object.assign(new Error('없는 기능이에요'), { code: how, status: 404 })
  : new Error('database is locked')

const answers: Record<string, (...a: never[]) => unknown> = {
  memoList: () => (fake.isEmpty ? [] : [...notes.values()].map(summary)),
  memoGet: (id: string) => structuredClone(notes.get(id) ?? null),
  memoUnmark: () => ({ ok: true }),
  memoSendEdit: () => ({ sent: [], skipped: [] }),
}
window.office = new Proxy({ platform: 'darwin' } as unknown as typeof window.office, {
  get(target, key: string) {
    if (key in target) return target[key as keyof typeof target]
    if (key.startsWith('on')) return () => () => {}
    return async (...args: unknown[]) => {
      fake.calls.push({ method: key, args })
      const list = held.get(key)
      if (list) await new Promise<void>((go) => list.push(go))
      const how = failures.get(key)
      if (how) throw errorOf(key, how)
      return answers[key]?.(...(args as never[]))
    }
  },
})
