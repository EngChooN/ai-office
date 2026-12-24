// 메모 화면의 표시 계산 (memo.md 3-3~3-8) — 화면 없이 도는 순수 함수. 시험: scripts/memoView.test.mts
import { MEMO_STATE_ORDER, busyLineIds, isMemoOpen, memoPlain, planMemoAssign, type MemoAssignMode, type MemoCounts, type MemoLine, type MemoLinkView, type MemoReleased, type MemoState, type MemoTaskDraft } from '../../../shared/memo.ts'
import { editedIn } from './session.ts'

/** 못 불러온 까닭: error 잠깐의 실패(다시 하면 될 수 있다) · needsRestart 켜져 있는 앱 뒤쪽이 예전 것 · oldPc 연결한 PC의 앱이 예전 것 */
export type MemoLoadFailure = 'error' | 'needsRestart' | 'oldPc'

/** 메모를 모르는 예전 앱 뒤쪽이면 다시 눌러도 안 풀리므로 보통 실패와 나눈다 — 업무 대화방과 같은 방식 (roomWork/thread.ts) */
export function loadFailureOf(e: unknown): MemoLoadFailure {
  if ((e as { code?: string } | null)?.code === 'unknown_method') return 'oldPc'
  return e instanceof Error && e.message.includes("No handler registered for 'office:memo") ? 'needsRestart' : 'error'
}

export type MemoTone = 'ok' | 'wait' | 'err' | 'info' | 'neutral'

/** 상태 색: 대표가 볼 것은 주황, 끝난 것은 초록, 실패는 빨강 (시안 s-*) */
export const STATE_TONE: Record<MemoState, MemoTone> = { needsReply: 'wait', planReview: 'wait', review: 'wait', failed: 'err', stopped: 'wait', working: 'info', waitingTurn: 'neutral', done: 'ok' }

export interface LineMark {
  view: MemoLinkView
  /** 색 띠의 위·아래 끝 (이어진 줄은 한 띠로) */
  isFirst: boolean
  isLast: boolean
  /** 이 줄 아래에 상태 한 줄을 보이나 */
  hasRow: boolean
  /** '묶음 번호 · n줄' — 한 일로 묶었거나 떨어져 있는 줄에만 */
  group: { no: number; n: number } | null
  isEdited: boolean
}

export interface LineMarks {
  marks: Map<string, LineMark>
  /** 표시가 풀린 줄 ('시켰다가 취소됨'·'그만둠') — 다시 시킬 수 있다 */
  released: Map<string, MemoReleased>
}

const isBlank = (l: MemoLine) => !memoPlain(l.text).trim()

/** 줄마다 무엇을 보일지 (3-6): 이어진 줄은 맨 마지막에 한 번, 떨어져 있으면 줄마다 */
export function lineMarks(links: readonly MemoLinkView[], lines: readonly MemoLine[]): LineMarks {
  const marks = new Map<string, LineMark>()
  const released = new Map<string, MemoReleased>()
  const at = new Map(lines.map((l, i) => [l.id, i]))
  let no = 0
  for (const view of [...links].sort((a, b) => a.link.sentAt - b.link.sentAt)) {
    const here = view.link.lineIds.flatMap((id) => (at.has(id) ? [at.get(id) as number] : [])).sort((a, b) => a - b)
    if (view.status.released) {
      for (const i of here) released.set(lines[i].id, view.status.released)
      continue
    }
    const isApart = here.some((i, n) => n > 0 && i !== here[n - 1] + 1)
    const group = (view.link.bundle || isApart) && view.link.lineIds.length > 1 ? { no: ++no, n: here.length } : null
    const edited = new Set(editedIn(view, lines))
    here.forEach((i, n) => {
      const id = lines[i].id
      marks.set(id, { view, isFirst: here[n - 1] !== i - 1, isLast: here[n + 1] !== i + 1, hasRow: isApart || n === here.length - 1, group, isEdited: isApart ? edited.has(id) : edited.size > 0 })
    })
  }
  for (const id of marks.keys()) released.delete(id)
  return { marks, released }
}

/** 이 줄을 시킬 수 있나: 빈 줄·이미 시킨 줄·체크한 할 일은 못 시킨다 (3-3) */
export function canAssignLine(l: MemoLine, busy: ReadonlySet<string>): boolean {
  return !isBlank(l) && !busy.has(l.id) && !(l.kind === 'todo' && l.checked)
}

export const busyOf = (links: readonly MemoLinkView[]) => busyLineIds(links)

/** 안 시킨 할 일 줄 (줄 고르기의 빠른 단추) */
export function unsentTodoIds(lines: readonly MemoLine[], busy: ReadonlySet<string>): string[] {
  return lines.filter((l) => l.kind === 'todo' && canAssignLine(l, busy)).map((l) => l.id)
}

export interface AssignPreview {
  drafts: MemoTaskDraft[]
  /** 할 일 줄이 둘 이상이라 따로따로 / 한 일로 묶기를 고를 수 있나 */
  canSplit: boolean
  /** 실제로 들어가는 줄 (딸린 설명 포함, 노트 순서) */
  sentLines: MemoLine[]
  /** 고른 것 가운데 뺀 줄 수 (이미 시킴·체크함) */
  dropped: number
  mode: MemoAssignMode
}

/** '일 시키기' 창에 보일 것 — 뒤쪽이 실제로 만드는 것과 같은 함수로 계산한다. mode를 안 주면 고른 것에 따라 (D2) */
export function assignPreview(input: { noteTitle: string; lines: readonly MemoLine[]; lineIds: readonly string[]; links: readonly MemoLinkView[]; mode?: MemoAssignMode; title?: string }): AssignPreview {
  const busy = busyOf(input.links)
  const byId = new Map(input.lines.map((l) => [l.id, l]))
  const picked = input.lineIds.filter((id) => byId.has(id) && !isBlank(byId.get(id) as MemoLine))
  const plan = (mode: MemoAssignMode) => planMemoAssign({ noteTitle: input.noteTitle, lines: input.lines, lineIds: picked, mode, busy, title: input.title })
  const each = plan('each')
  const canSplit = each.drafts.length > 1
  const hasText = each.drafts.some((d) => d.alongLineIds?.length)
  const mode = input.mode ?? (canSplit && hasText ? 'bundle' : 'each')
  const used = mode === 'each' ? each : plan('bundle')
  const sent = new Set(used.drafts.flatMap((d) => d.lineIds))
  const pickedSet = new Set(picked)
  return { drafts: used.drafts, canSplit, sentLines: input.lines.filter((l) => sent.has(l.id)), dropped: used.rejected.filter((r) => pickedSet.has(r.lineId) && r.reason !== 'missing').length, mode }
}

/** 업무 내용에서 '어디서 온 글인지' 줄을 뺀 글 — 같은 글을 이미 시켰는지 견줄 때 (3-8) */
export const bodyOf = (detail: string) => detail.slice(detail.indexOf('\n\n') + 2).trim()

/** 글자가 완전히 같은 안 끝난 일 */
export function sameSent(drafts: readonly MemoTaskDraft[], links: readonly MemoLinkView[]): MemoLinkView | null {
  const bodies = new Set(drafts.map((d) => bodyOf(d.detail)))
  return links.find((v) => isMemoOpen(v.status) && bodies.has(bodyOf(v.link.sentText))) ?? null
}

/** '시킨 일' 목록: 대표가 볼 것 → 진행 → 완료, 같으면 최근 것 위 (3-6) */
export function sentList(links: readonly MemoLinkView[]): MemoLinkView[] {
  return links.filter((v) => v.status.state).sort((a, b) => MEMO_STATE_ORDER[a.status.state as MemoState] - MEMO_STATE_ORDER[b.status.state as MemoState] || b.link.sentAt - a.link.sentAt)
}

/** 노트 목록의 요약: 대표가 볼 것(확인 필요·계획 확인) · 실패 · 검토 대기 · 진행(차례 기다림 포함) */
export function countChips(c: MemoCounts): { key: 'need' | 'failed' | 'stopped' | 'review' | 'working'; n: number; tone: MemoTone }[] {
  const n = (...s: MemoState[]) => s.reduce((sum, k) => sum + (c.byState[k] ?? 0), 0)
  return (
    [
      { key: 'need', n: n('needsReply', 'planReview'), tone: 'wait' },
      { key: 'failed', n: n('failed'), tone: 'err' },
      { key: 'stopped', n: n('stopped'), tone: 'wait' },
      { key: 'review', n: n('review'), tone: 'wait' },
      { key: 'working', n: n('working', 'waitingTurn'), tone: 'info' },
    ] as const
  ).filter((x) => x.n > 0)
}
