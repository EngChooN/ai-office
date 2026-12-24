// 메모 화면의 표시 계산 (memo.md 3-3~3-8): 색 띠·상태 줄·묶음 번호·시킬 수 있는 줄·창의 처음 값
import test from 'node:test'
import assert from 'node:assert/strict'
import { assignPreview, busyOf, canAssignLine, countChips, lineMarks, sameSent, sentList, unsentTodoIds } from '../src/renderer/features/memo/memoView.ts'
import type { MemoLine, MemoLinkView, MemoState } from '../src/shared/memo.ts'

const line = (id: string, kind: MemoLine['kind'], x: Partial<MemoLine> = {}): MemoLine => ({ id, kind, indent: 0, text: id, ...(kind === 'todo' ? { checked: false } : {}), ...x })
const LINES = [line('제목', 'heading', { level: 1 }), line('글', 'text'), line('하나', 'todo'), line('설명', 'text', { indent: 1 }), line('둘', 'todo'), line('끝낸', 'todo', { checked: true }), line('빈', 'text', { text: ' ' }), line('셋', 'todo')]
const link = (id: string, lineIds: string[], state: MemoState | null, x: { bundle?: boolean; sentAt?: number; sentText?: string; released?: 'quit' | 'cancelled' } = {}): MemoLinkView => ({
  link: { id, noteId: 'n', taskId: id, lineIds, bundle: x.bundle ?? false, sentText: x.sentText ?? '', baseLines: lineIds.map((l) => ({ id: l, text: l })), sentAt: x.sentAt ?? 1, end: null, quitAt: null, editSentAt: null },
  status: { state, released: x.released ?? null, taskGone: false }, taskTitle: id, staffId: 's', staffName: '직원', presentLineIds: lineIds, isTextGone: false, isEdited: false, canSendEdit: true,
})

test('이어진 줄은 한 띠로, 상태는 맨 마지막 줄 아래 한 번', () => {
  const { marks } = lineMarks([link('A', ['하나', '설명'], 'working')], LINES)
  assert.deepEqual([marks.get('하나')?.isFirst, marks.get('하나')?.isLast, marks.get('하나')?.hasRow], [true, false, false])
  assert.deepEqual([marks.get('설명')?.isFirst, marks.get('설명')?.isLast, marks.get('설명')?.hasRow], [false, true, true])
  assert.equal(marks.get('설명')?.group, null, '할 일 하나에는 묶음 번호가 없다')
})

test('떨어진 묶음은 줄마다 상태가 붙고 번호가 같다', () => {
  const { marks } = lineMarks([link('뒤', ['셋'], 'working', { sentAt: 3 }), link('A', ['하나', '둘'], 'working', { bundle: true, sentAt: 2 })], LINES)
  for (const id of ['하나', '둘']) assert.deepEqual([marks.get(id)?.hasRow, marks.get(id)?.group], [true, { no: 1, n: 2 }])
})

test('시킨 뒤 고친 줄 표시, 굵게만 바꾸면 없음', () => {
  const edit = (text: string) => LINES.map((l) => (l.id === '하나' ? { ...l, text } : l))
  const isEdited = (text: string) => lineMarks([link('A', ['하나'], 'working')], edit(text)).marks.get('하나')?.isEdited
  assert.deepEqual([isEdited('하나 더'), isEdited('**하나**')], [true, false])
})

test('취소된 줄은 표시가 풀리고 다시 시킬 수 있다', () => {
  const links = [link('A', ['하나'], null, { released: 'cancelled' })]
  const r = lineMarks(links, LINES)
  assert.equal(r.released.get('하나'), 'cancelled'); assert.equal(r.marks.size, 0)
  assert.equal(canAssignLine(LINES[2], busyOf(links)), true)
  const again = lineMarks([...links, link('B', ['하나'], 'working', { sentAt: 2 })], LINES)
  assert.equal(again.released.size, 0, '다시 시키면 꼬리가 사라진다')
})

test('이미 시킨 줄·체크한 줄·빈 줄은 못 시킨다', () => {
  const busy = busyOf([link('A', ['하나', '설명'], 'working')])
  assert.deepEqual(LINES.filter((l) => canAssignLine(l, busy)).map((l) => l.id), ['제목', '글', '둘', '셋'])
  assert.deepEqual(unsentTodoIds(LINES, busy), ['둘', '셋'])
})

test('처음 값: 할 일뿐이면 따로따로, 글이 섞이면 묶기 (D2)', () => {
  const p = (lineIds: string[], links: MemoLinkView[] = []) => assignPreview({ noteTitle: '노트', lines: LINES, lineIds, links })
  const each = p(['하나', '둘'])
  assert.deepEqual([each.mode, each.canSplit, each.drafts.map((d) => d.title)], ['each', true, ['하나', '둘']])
  assert.deepEqual(each.sentLines.map((l) => l.id), ['하나', '설명', '둘'], '딸린 설명도 함께')
  const mixed = p(['글', '하나', '둘'])
  assert.deepEqual([mixed.mode, mixed.drafts.length], ['bundle', 1])
  assert.equal(p(['하나']).canSplit, false)
  assert.equal(p(['하나', '끝낸', '빈', '둘'], [link('A', ['둘'], 'working')]).dropped, 2, '이미 시킨 줄 1 + 체크한 줄 1 (빈 줄은 안 센다)')
  assert.equal(p(['끝낸']).drafts.length, 0)
})

test('같은 글을 이미 시켰으면 찾는다 — 끝난 일·한 글자 다른 글은 아님', () => {
  const { drafts } = assignPreview({ noteTitle: '노트', lines: LINES, lineIds: ['둘'], links: [] })
  const of = (state: MemoState, sentText: string) => sameSent(drafts, [link('A', ['옛'], state, { sentText })])
  const other = drafts[0].detail.replace('노트', '다른 노트')
  assert.equal(of('working', other)?.link.id, 'A', '노트가 달라도 글이 같으면')
  assert.equal(of('done', other), null); assert.equal(of('working', `${other}!`), null)
})

test('시킨 일 순서와 목록 요약', () => {
  const list = sentList([link('완료', ['a'], 'done'), link('진행', ['b'], 'working'), link('확인', ['c'], 'needsReply'), link('풀림', ['d'], null, { released: 'quit' }), link('실패', ['e'], 'failed')])
  assert.deepEqual(list.map((v) => v.link.id), ['확인', '실패', '진행', '완료'])
  assert.deepEqual(countChips({ open: 5, byState: { working: 1, waitingTurn: 1, needsReply: 1, planReview: 1, done: 3, review: 1 } } as never).map((c) => [c.key, c.n]), [['need', 2], ['review', 1], ['working', 2]])
})
