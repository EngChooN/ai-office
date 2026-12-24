// 메모(노트) 공용 형식과 순수 함수 — docs/specs/memo.md 3·8·9절
// 노트 본문은 글 쓰는 부품(Tiptap)의 내부 형식이 아니라 아래 '줄 목록'으로 저장한다 (9-1·9-2). 상태는 저장하지 않고 업무 카드에서 읽어 온다 (3-6).
// 메인(main/memo.ts)과 화면(PC·휴대폰)이 같은 규칙을 쓰도록 판단 로직은 모두 여기 둔다.

import { t } from './i18n/index.ts'
import type { Task } from './types.ts'

export const MEMO_LIMITS = {
  /** 노트 한 장 글자 수 (제목 제외, 5절) */
  noteChars: 20_000,
  titleChars: 120,
  lines: 2_000,
  /** 업무 이름 길이 (3-5, '일 맡기기' 칸과 같음) */
  taskTitleChars: 80,
  /** 쓰는 기기 표시가 풀리는 시간 (3-11, 8절 D4) */
  claimTtlMs: 30_000,
  /** [여기서 쓰기]를 눌렀을 때 쓰던 기기가 마지막으로 저장할 시간 — 지나면 그냥 넘겨받는다 */
  handoffWaitMs: 3_000,
  /** 지운 메모 보관 (3-10) */
  trashDays: 30,
  /** 시킨 줄을 고친 뒤 멈춰서 보내기까지 · 보내기 직전 취소할 수 있는 시간 (3-7 — 화면이 쓴다) */
  editIdleMs: 10_000,
  editUndoMs: 5_000,
  /** 한 번에 시킬 수 있는 줄 */
  assignLines: 200,
} as const

// ── 노트·줄 ───────────────────────────────────────────

/** 줄 종류: 보통 글 · 제목(level 1=큰 제목, 2=작은 제목) · 목록(ordered=번호 목록) · 할 일 체크 줄 */
export type MemoLineKind = 'text' | 'heading' | 'list' | 'todo'

export interface MemoLine {
  /** 줄 번호 — 글자 위치가 아니라 이것에 업무를 잇는다 (9-3). 노트 안에서 겹치지 않는다 */
  id: string
  kind: MemoLineKind
  /** 들여쓰기 한 단계까지 (3-2). 할 일 줄 아래 들여 쓴 줄은 그 일의 딸린 설명 */
  indent: 0 | 1
  /** 글자 — 굵게는 `**글**`로 담는다 */
  text: string
  /** kind 'heading'일 때만 (기본 1) */
  level?: 1 | 2
  /** kind 'list'일 때만 */
  ordered?: boolean
  /** kind 'todo'일 때만 */
  checked?: boolean
}

export interface MemoNote {
  id: string
  title: string
  lines: MemoLine[]
  /** 저장할 때마다 1씩 오른다 — 저장 요청의 baseVersion과 다르면 거절 (9-6) */
  version: number
  createdAt: number
  updatedAt: number
  /** 지운 때 (없으면 null) — 30일 뒤 완전히 사라진다 */
  deletedAt: number | null
}

/** 쓰는 기기 한 곳 (3-11) — 메인 메모리에만 있고 저장하지 않는다 */
export interface MemoClaim {
  noteId: string
  deviceId: string
  /** 'PC에서 쓰는 중이에요' 같은 글을 고르는 값 */
  deviceKind: MemoDeviceKind
  /** 마지막으로 '계속 쓰는 중'을 알린 때 */
  seenAt: number
  /** 이 시각 뒤에는 풀린다 (seenAt + claimTtlMs) */
  expiresAt: number
  /** [여기서 쓰기]를 누른 기기 — 쓰던 기기가 저장하고 내려놓길 기다리는 중 */
  handoffTo?: { deviceId: string; deviceKind: MemoDeviceKind; at: number }
}

export type MemoDeviceKind = 'pc' | 'phone'

// ── 시킨 기록 ─────────────────────────────────────────

/**
 * 시킨 기록의 끝난 모양 (9-2): none 없음 · cleaned 완료된 뒤 정리로 업무 카드가 사라짐 · cancelled 취소·삭제로 사라짐.
 * unmarked는 완료된 줄을 [표시 떼기]로 보통 줄로 되돌린 것 (3-8) — 줄은 다시 시킬 수 있고 '시킨 일' 목록에는 나오지 않는다
 */
export type MemoLinkEnd = 'none' | 'cleaned' | 'cancelled' | 'unmarked'

export interface MemoSentLine {
  id: string
  /** 시킬 때(또는 마지막으로 보낼 때)의 줄 글자 — '시킨 뒤 고침' 비교 기준 */
  text: string
}

export interface MemoLink {
  id: string
  noteId: string
  /** 만든 업무 카드 (맨 위 업무) */
  taskId: string
  /** 이 업무에 달린 줄 번호들 — 떨어져 있어도 된다 (9-3) */
  lineIds: string[]
  /** '한 일로 묶기'로 시킨 줄들 (3-5·3-6) */
  bundle: boolean
  /** 시킬 때 글 전체 (업무 내용 그대로) — 처음 값을 그대로 둔다 */
  sentText: string
  /** 줄마다 시킬 때 글자 — 고친 글을 보내면 새 값으로 바뀐다 (보낸 뒤 '시킨 뒤 고침'이 풀리는 기준) */
  baseLines: MemoSentLine[]
  sentAt: number
  end: MemoLinkEnd
  /** 그만두기로 닫은 때 — 되돌리면 지운다. 취소·삭제·그만두기는 읽을 때마다 계산하므로 이것만 저장한다 */
  quitAt: number | null
  /** 고친 글을 마지막으로 보낸 때 */
  editSentAt: number | null
}

// ── 상태 (3-6) ────────────────────────────────────────

/** 노트에 보이는 말: 차례 기다림 · 계획 확인 필요 · 진행 중 · 확인 필요 · 검토 대기 · 완료 · 실패 · 멈춤 */
export type MemoState = 'waitingTurn' | 'planReview' | 'working' | 'needsReply' | 'review' | 'done' | 'failed' | 'stopped'
/** 표시가 풀리는 까닭: 취소·삭제 → '시켰다가 취소됨', 그만두기 → '시켰다가 그만둠' */
export type MemoReleased = 'cancelled' | 'quit'

export interface MemoStatus {
  /** 업무가 살아 있거나 끝난 모양 (풀렸으면 null) */
  state: MemoState | null
  /** 표시가 풀렸으면 까닭 — 이때 줄은 다시 시킬 수 있다 */
  released: MemoReleased | null
  /** 업무 카드가 지금 없음 (완료 후 정리로 사라진 것은 state 'done' + taskGone) — '업무 보기'를 숨긴다 */
  taskGone: boolean
}

/** memoStateOf가 카드 말고 더 알아야 하는 것 */
export interface MemoStateCtx {
  /** 담당이 다른 일을 하는 중이라 줄 서 있음 (메인의 대기열) */
  isWaitingTurn?: boolean
  /**
   * 할 일 칸 카드가 아직 누군가의 손에 있음 — 인터넷 끊김·한도로 보관 중·대기 메시지로 이어질 카드·시키는 순간·하는 중.
   * 할 일 칸인데 이것도 아니고 줄에도 없으면 아무도 하지 않는 '멈춤'이다 (앱을 껐다 켠 뒤·손으로 멈춘 뒤)
   */
  isHeld?: boolean
  /** 연결 기록의 끝난 모양과 그만둠 표시 */
  end?: MemoLinkEnd
  quitAt?: number | null
}

type MemoTaskLike = Pick<Task, 'status' | 'work' | 'plan' | 'failure'> | undefined | null

/**
 * 시킨 줄의 상태 — 3-6 표를 그대로 옮긴 순수 함수. 업무 화면과 노트가 서로 다른 말을 하지 않게 이것 하나만 쓴다.
 * 우선순위: 카드 없음 → 그만둠 → 실패 → 완료 → 검토 대기 → 계획 확인 필요 → 확인 필요 → (진행 중 | 차례 기다림 | 멈춤)
 */
export function memoStateOf(task: MemoTaskLike, ctx: MemoStateCtx = {}): MemoStatus {
  if (!task) {
    // 완료된 뒤 정리로 사라진 업무는 취소가 아니다 (9-5)
    if (ctx.end === 'cleaned') return { state: 'done', released: null, taskGone: true }
    return { state: null, released: 'cancelled', taskGone: true }
  }
  if (ctx.quitAt || task.plan?.quitAt) return { state: null, released: 'quit', taskGone: false }
  const live = (state: MemoState): MemoStatus => ({ state, released: null, taskGone: false })
  if (task.failure) return live('failed')
  if (task.status === 'done' || task.work?.state === 'done') return live('done')
  if (task.status === 'review' || task.work?.state === 'review') return live('review')
  if (task.plan?.status === 'waiting') return live('planReview')
  if (task.work?.state === 'awaitingUser') return live('needsReply')
  // 할 일 칸 카드의 보드 상태는 늘 'queued'라 줄 선 증거가 아니다 — 진행 중 칸인데 보드만 '대기'인 카드와 메인의 대기열만 본다
  if (ctx.isWaitingTurn || (task.status !== 'todo' && task.work?.state === 'queued')) return live('waitingTurn')
  // 할 일 칸인데 줄에도 없고 보관 중도 아님 — 아무도 하지 않는다. 저절로 다시 시작하지 않으니 대표가 [다시 시도]로 같은 카드를 다시 맡긴다
  if (task.status === 'todo') return live(ctx.isHeld ? 'waitingTurn' : 'stopped')
  return live('working')
}

/** 아직 끝나지 않은 일인가 — '시킨 일 n'과 노트 목록의 숫자 (3-6) */
export function isMemoOpen(s: MemoStatus): boolean {
  return s.state !== null && s.state !== 'done'
}

/** '시킨 일' 목록 순서: 대표가 볼 것 → 진행 중·차례 기다림 → 완료 (3-6) */
export const MEMO_STATE_ORDER: Record<MemoState, number> = { needsReply: 0, planReview: 1, failed: 2, stopped: 3, review: 4, working: 5, waitingTurn: 6, done: 7 }

export interface MemoCounts {
  /** 끝나지 않은 시킨 일 수 */
  open: number
  byState: Partial<Record<MemoState, number>>
}

export function memoCountsOf(statuses: readonly MemoStatus[]): MemoCounts {
  const byState: Partial<Record<MemoState, number>> = {}
  let open = 0
  for (const s of statuses) {
    if (!s.state) continue
    byState[s.state] = (byState[s.state] ?? 0) + 1
    if (isMemoOpen(s)) open++
  }
  return { open, byState }
}

// ── 화면이 받는 모양 ──────────────────────────────────

export interface MemoNoteSummary {
  id: string
  title: string
  /** 제목이 비었으면 본문 첫 줄 (5절) */
  displayTitle: string
  /** 목록에 보일 미리 보기 한 줄 */
  preview: string
  version: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
  lineCount: number
  counts: MemoCounts
}

/** 시킨 기록 한 건 + 지금 상태 */
export interface MemoLinkView {
  link: MemoLink
  status: MemoStatus
  /** 업무 카드 이름·담당 (카드가 없으면 시킬 때 이름 쪽 null) */
  taskTitle: string | null
  /** 업무가 올라 있는 방 ('' = 전체 방, null = 카드 없음·방 정해지지 않음) — 시킨 기록에 '어느 방에 시켰는지' 보이려고 */
  room: string | null
  /** 그 방 이름 (전체 방·없어진 방은 null — 화면은 방 제목 칸을 뺀다) */
  roomName: string | null
  staffId: string | null
  staffName: string | null
  /** 달린 줄 가운데 지금 노트에 남은 것 — 비면 '글은 지워짐' (3-7) */
  presentLineIds: string[]
  isTextGone: boolean
  /** 시킨 뒤 글자가 달라졌음 ('시킨 뒤 고침' 표시, 굵게만 바뀐 것은 제외) */
  isEdited: boolean
  /** 고친 글을 보낼 수 있는지 — 완료된 업무·풀린 표시는 보내지 않는다 */
  canSendEdit: boolean
}

export interface MemoNoteDetail {
  note: MemoNote
  /** 표시가 떼어진(unmarked) 기록은 빠진다. 풀린 것(취소·그만둠)은 상태에 released로 남는다 */
  links: MemoLinkView[]
  claim: MemoClaim | null
}

// ── 메서드 입력·결과 (OfficeApi memo*) ────────────────

export interface MemoDeviceRef {
  /** 화면을 연 기기·창마다 처음 한 번 만드는 임의 문자열 (휴대폰은 앱을 열 때마다 새로 만들어도 된다) */
  deviceId: string
  deviceKind: MemoDeviceKind
}

export interface MemoSaveInput extends MemoDeviceRef {
  /** 새 노트면 화면이 만든 id와 baseVersion 0 */
  id: string
  title: string
  lines: MemoLine[]
  /** 이 글을 고치기 시작할 때 읽은 버전 */
  baseVersion: number
}

export type MemoSaveResult =
  | { ok: true; note: MemoNote }
  /** 다른 기기에서 먼저 고쳤다 — 지금 화면 글은 버리지 말고 '내 글 보관 / 새 글 받기'를 고르게 한다 */
  | { ok: false; reason: 'conflict'; note: MemoNote }
  /** 다른 기기가 쓰는 중이다 (표시가 풀린 사이 저장이 와도 버전으로 한 번 더 막는다) */
  | { ok: false; reason: 'claimed'; note: MemoNote; claim: MemoClaim }
  | { ok: false; reason: 'deleted'; note: MemoNote }
  | { ok: false; reason: 'gone' | 'invalid' | 'tooLong' }

export interface MemoClaimInput extends MemoDeviceRef {
  noteId: string
  /** [여기서 쓰기]: 쓰던 기기에 저장해 달라고 알린 뒤 넘겨받는다 (handoffWaitMs 안에 내려놓지 않으면 그냥 넘겨받음) */
  takeOver?: boolean
}

export type MemoClaimResult =
  /** 이 기기가 쓰는 중 — 몇 초마다 다시 불러 '계속 쓰는 중'을 알린다 (note는 넘겨받은 순간의 최신 글) */
  | { ok: true; claim: MemoClaim; note: MemoNote }
  /** 다른 기기가 쓰는 중 (읽기만). isHandoff면 내가 넘겨받으려고 기다리는 중 — 잠시 뒤 다시 부른다 */
  | { ok: false; claim: MemoClaim; isHandoff: boolean }
  | { ok: false; reason: 'gone' | 'deleted' }

export type MemoAssignMode = 'each' | 'bundle'

export interface MemoAssignInput {
  noteId: string
  /** 고른 줄 번호 (할 일 줄의 딸린 설명은 저절로 함께 간다) */
  lineIds: string[]
  /**
   * 받을 직원. room이 없을 때 쓴다. room이 오면 뒤쪽이 그 방의 지금 리더를 찾아 담당으로 삼으므로 무시한다
   * (예전 PC 앱에 새 휴대폰 화면이 붙어 둘 다 와도 오류 없이 처리하려고 함께 받는다)
   */
  staffId?: string
  /** 단체방에 시킬 때 고른 방 (팀 방 · 'lab:<id>' · 'group:<id>') — 그 방의 지금 리더가 받고 카드는 이 방에 실린다 */
  room?: string
  /** 할 일 줄이 2개 이상일 때만 뜻이 있다 (3-5) */
  mode: MemoAssignMode
  /** 업무가 한 장일 때 고친 이름 (없으면 규칙대로) */
  title?: string
  /** 화면이 본 버전 — 있으면 다르면 거절한다 (고르는 사이 다른 기기가 고친 경우) */
  baseVersion?: number
  /** '지시문으로 다듬기'에서 [이걸로 바꾸기]로 고른 본문 — 업무가 한 장일 때만 '어디서 온 글' 줄 아래 본문을 이것으로 보낸다 (메모 원문은 그대로) */
  detail?: string
}

export type MemoRejectReason = 'missing' | 'duplicate' | 'checked'

export interface MemoAssigned {
  linkId: string
  taskId: string
  title: string
  lineIds: string[]
}

/** 단체방에 시킬 때 방이 거절되는 까닭 — 없는 방(전체 방 포함) · 리더 없음 · 연습 방 · 리더에게 요금제 한도로 보류된 일이 있음 */
export type MemoRoomReject = 'noRoom' | 'noLeader' | 'practiceRoom' | 'leaderOverBudget'

/** 시킨 결과로 실제 받은 직원과 업무가 실린 방 */
export interface MemoAssignedTo {
  staffId: string
  staffName: string
  /** 카드가 실린 방 ('' = 전체 방) */
  room: string
  /** 방 이름 (전체 방이면 null) */
  roomName: string | null
}

export interface MemoAssignFailure {
  lineIds: string[]
  /** 'error' = 업무를 만들지 못함 · 'notStarted' = 앞의 실패로 시도하지 않음 */
  reason: 'error' | 'notStarted'
  message?: string
}

export type MemoAssignResult =
  | {
      /** 한 장이라도 만들었고 실패가 없음 */
      ok: boolean
      created: MemoAssigned[]
      /** 못 만든 것 — "n개 중 k개만 시켰어요"를 보여 주고, 남은 줄은 그대로 시킬 수 있다 */
      failed: MemoAssignFailure[]
      /** 시킬 수 없어 뺀 줄 (이미 시킨 줄·체크한 줄·없는 줄) */
      rejected: { lineId: string; reason: MemoRejectReason }[]
      /** 업무 수 (만든 것 + 못 만든 것) */
      total: number
      note: MemoNote
      /** 실제로 받은 직원과 방 — 완료 알림에 쓴다 */
      to: MemoAssignedTo
    }
  | { ok: false; reason: 'conflict'; note: MemoNote }
  | { ok: false; reason: 'noNote' | 'noStaff' | 'practice' | 'noLines' | 'tooMany' | 'allRejected' | MemoRoomReject; rejected?: { lineId: string; reason: MemoRejectReason }[] }

export interface MemoSendEditInput {
  noteId: string
  /** 고친 줄이 달린 시킨 기록들 — 같은 업무면 요청 하나로 모은다 */
  linkIds: string[]
}

export type MemoSendEditSkip = 'unchanged' | 'done' | 'released' | 'noLink' | 'noTask' | 'noAssignee'

export interface MemoSendEditResult {
  /** 요청을 붙이고 담당에게 전한 것 */
  sent: { taskId: string; linkIds: string[]; requestId: string }[]
  skipped: { linkId: string; reason: MemoSendEditSkip }[]
}

export type MemoUnmarkResult = { ok: true } | { ok: false; reason: 'noLink' | 'notDone' }

/** onMemoChanged로 오는 알림 — 본문은 싣지 않는다. 받은 쪽이 그 노트만 다시 가져간다 (9-6) */
export interface MemoChangedEvent {
  /** 목록 전체가 바뀔 수 있으면 null (예: 지운 메모 정리) */
  noteId: string | null
  version: number | null
  /** saved 글 저장 · claim 쓰는 기기 바뀜(넘겨받기 요청 포함) · deleted · restored · purged · links 시킨 기록·상태 바뀜 */
  kind: 'saved' | 'claim' | 'deleted' | 'restored' | 'purged' | 'links'
  /** 이 바뀜을 만든 기기 (자기 알림은 무시하는 데 쓴다) */
  deviceId?: string
}

// ── 글 다듬기 ─────────────────────────────────────────

/** 굵게 표시를 뺀 글자 — '시킨 뒤 고침' 비교와 업무 이름에 쓴다 (모양만 바뀐 것은 고친 것이 아니다, 5절) */
export function memoPlain(text: string): string {
  // 글자로 쓴 별표는 안 보이는 글자(U+2060)로 감싸 저장한다 (화면 쪽 memo/editor/doc.ts) — 굵게 표시만 빼고 그 글자도 걷어 낸다
  return text.replace(/\*\*/g, '').replaceAll('\u2060', '')
}

/** 시킬 때 글과 지금 글이 같은가 (굵게 표시·바깥 공백은 무시) */
export function isSameMemoText(a: string, b: string): boolean {
  return memoPlain(a).trim() === memoPlain(b).trim()
}

export function memoLineMarkdown(line: MemoLine): string {
  const pad = line.indent ? '  ' : ''
  switch (line.kind) {
    case 'heading':
      return `${pad}${'#'.repeat(line.level === 2 ? 2 : 1)} ${line.text}`
    case 'list':
      return `${pad}${line.ordered ? '1. ' : '- '}${line.text}`
    case 'todo':
      return `${pad}- [${line.checked ? 'x' : ' '}] ${line.text}`
    default:
      return `${pad}${line.text}`
  }
}

export function memoLinesMarkdown(lines: readonly MemoLine[]): string {
  return lines.map(memoLineMarkdown).join('\n')
}

/** 목록에 보일 제목: 비워 두면 본문 첫 줄 (5절) */
export function memoDisplayTitle(note: Pick<MemoNote, 'title' | 'lines'>): string {
  const own = note.title.trim()
  if (own) return own
  const first = note.lines.find((l) => memoPlain(l.text).trim())
  return first ? memoPlain(first.text).trim().replace(/\s+/g, ' ').slice(0, MEMO_LIMITS.titleChars) : ''
}

export function memoNoteChars(lines: readonly MemoLine[]): number {
  return lines.reduce((n, l) => n + l.text.length, 0)
}

/**
 * 화면에서 온 줄 목록을 믿을 수 있는 모양으로 — 모양이 틀리거나 줄 번호가 겹치면 null (거절).
 * 번호를 몰래 새로 매기지 않는다: 시킨 줄의 연결이 엉뚱한 줄로 옮겨 가면 안 되기 때문이다
 */
export function sanitizeMemoLines(raw: unknown): MemoLine[] | null {
  if (!Array.isArray(raw)) return null
  const seen = new Set<string>()
  const out: MemoLine[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') return null
    const o = r as Record<string, unknown>
    if (typeof o.id !== 'string' || !o.id || o.id.length > 64 || seen.has(o.id)) return null
    if (o.kind !== 'text' && o.kind !== 'heading' && o.kind !== 'list' && o.kind !== 'todo') return null
    if (o.indent !== 0 && o.indent !== 1) return null
    if (typeof o.text !== 'string') return null
    seen.add(o.id)
    out.push({
      id: o.id,
      kind: o.kind,
      indent: o.indent,
      text: o.text,
      ...(o.kind === 'heading' ? { level: o.level === 2 ? (2 as const) : (1 as const) } : {}),
      ...(o.kind === 'list' && o.ordered === true ? { ordered: true } : {}),
      ...(o.kind === 'todo' ? { checked: o.checked === true } : {}),
    })
  }
  return out
}

// ── 일 시키기: 어떤 업무가 만들어지나 (3-5 표) ────────

export interface MemoTaskDraft {
  title: string
  detail: string
  /** 이 업무에 달 줄 번호 (노트 순서) */
  lineIds: string[]
  bundle: boolean
  /** 업무 내용에만 들어가고 줄에는 달리지 않는 '함께 고른 글' 줄 번호 — 따로따로 시킬 때 첫 업무 아닌 업무들 (3-7: 그 글을 고치면 이 업무에도 전한다) */
  alongLineIds?: string[]
}

export interface MemoPlanInput {
  noteTitle: string
  lines: readonly MemoLine[]
  lineIds: readonly string[]
  mode: MemoAssignMode
  /** 이미 시킨 줄 (업무가 살아 있거나 끝난 것) — 뒤쪽에서도 두 번 시키지 못하게 막는다 (3-8) */
  busy: ReadonlySet<string>
  /** 업무가 한 장일 때만 쓰는 고친 이름 */
  title?: string
}

export interface MemoPlanResult {
  drafts: MemoTaskDraft[]
  rejected: { lineId: string; reason: MemoRejectReason }[]
}

/** 업무 이름: 모양 기호를 뺀 글자만, 80자까지 */
export function memoTaskTitle(text: string, suffix = ''): string {
  const flat = memoPlain(text).replace(/\s+/g, ' ').trim()
  const room = Math.max(1, MEMO_LIMITS.taskTitleChars - suffix.length)
  return (flat.length > room ? flat.slice(0, room) : flat) + suffix
}

/** 그 줄 바로 아래 들여 쓴 줄들 = 할 일의 딸린 설명 (할 일 줄이 아니어야 하고, 들여 쓰지 않은 줄이나 다음 할 일에서 끝난다) */
function dependentsOf(lines: readonly MemoLine[], todoIndex: number): number[] {
  const out: number[] = []
  for (let i = todoIndex + 1; i < lines.length; i++) {
    const l = lines[i]
    if (l.indent === 0 || l.kind === 'todo') break
    out.push(i)
  }
  return out
}

/** '메모 「노트 제목」 › 가까운 위 제목' 한 줄 (3-5) — 업무 내용 맨 위 */
export function memoSourceLine(noteTitle: string, lines: readonly MemoLine[], firstIndex: number): string {
  let heading = ''
  for (let i = firstIndex - 1; i >= 0; i--) {
    if (lines[i].kind === 'heading' && memoPlain(lines[i].text).trim()) {
      heading = ` › ${memoPlain(lines[i].text).trim()}`
      break
    }
  }
  return t('officeMsg.memoSource', { title: noteTitle || t('officeMsg.memoUntitled'), heading })
}

/**
 * 고른 줄로 만들 업무를 정한다 (3-5 표) — 순수 함수.
 * 규칙: 할 일 줄 1개=1장 · 글만=1장 · 할 일 여러 개는 따로따로(줄마다 1장, 함께 고른 글은 모든 업무에 붙고 달린 줄은 첫 업무에 둠)
 * 또는 한 일로 묶기(1장). 시킨 줄·체크한 줄·없는 줄은 뺀다.
 */
export function planMemoAssign(input: MemoPlanInput): MemoPlanResult {
  const { lines, busy } = input
  const rejected: MemoPlanResult['rejected'] = []
  const indexOf = new Map(lines.map((l, i) => [l.id, i]))
  const picked = new Set<number>()
  for (const id of new Set(input.lineIds)) {
    const i = indexOf.get(id)
    if (i === undefined) rejected.push({ lineId: id, reason: 'missing' })
    else picked.add(i)
  }
  // 고른 할 일 줄과 딸린 설명 (딸린 설명은 고르지 않아도 함께 간다)
  const todos: { index: number; deps: number[] }[] = []
  const consumed = new Set<number>()
  for (const i of [...picked].sort((a, b) => a - b)) {
    const l = lines[i]
    if (l.kind !== 'todo') continue
    const reason: MemoRejectReason | null = busy.has(l.id) ? 'duplicate' : l.checked ? 'checked' : null
    const deps = dependentsOf(lines, i)
    if (reason) {
      rejected.push({ lineId: l.id, reason })
      // 이 줄과 함께 가려던 딸린 설명도 같이 뺀다
      for (const d of deps) {
        consumed.add(d)
        if (picked.has(d)) rejected.push({ lineId: lines[d].id, reason })
      }
      consumed.add(i)
      continue
    }
    const free = deps.filter((d) => !busy.has(lines[d].id))
    todos.push({ index: i, deps: free })
    consumed.add(i)
    for (const d of deps) consumed.add(d)
  }
  // 나머지 = 함께 고른 글 (이미 시킨 줄은 뺀다)
  const extra: number[] = []
  for (const i of [...picked].sort((a, b) => a - b)) {
    if (consumed.has(i)) continue
    if (busy.has(lines[i].id)) rejected.push({ lineId: lines[i].id, reason: 'duplicate' })
    else extra.push(i)
  }
  if (!todos.length && !extra.length) return { drafts: [], rejected }

  const idsOf = (idx: number[]) => [...new Set(idx)].sort((a, b) => a - b)
  const make = (idx: number[], title: string, body: number[], isBundle: boolean, tail = ''): MemoTaskDraft => {
    const ordered = idsOf(idx)
    const head = memoSourceLine(input.noteTitle, lines, ordered[0])
    const text = memoLinesMarkdown(idsOf(body).map((i) => lines[i]))
    return { title, detail: `${head}\n\n${text}${tail}`, lineIds: ordered.map((i) => lines[i].id), bundle: isBundle }
  }
  /** 고른 것의 맨 위가 제목 줄이면 그 제목, 아니면 맨 윗줄 */
  const topTitle = (idx: number[]) => memoTaskTitle(lines[idsOf(idx)[0]].text) || t('officeMsg.memoUntitled')
  const withDeps = (x: { index: number; deps: number[] }) => [x.index, ...x.deps]
  let drafts: MemoTaskDraft[]

  if (!todos.length) {
    drafts = [make(extra, topTitle(extra), extra, false)]
  } else if (todos.length === 1) {
    const one = todos[0]
    const all = [...withDeps(one), ...extra]
    drafts = [make(all, memoTaskTitle(lines[one.index].text) || t('officeMsg.memoUntitled'), all, false)]
  } else if (input.mode === 'bundle') {
    const all = [...todos.flatMap(withDeps), ...extra]
    if (extra.length) drafts = [make(all, topTitle(all), all, true)]
    else {
      // '첫 할 일 외 n건' — 80자를 넘으면 앞 글자를 줄인다
      const suffix = t('officeMsg.memoMore', { first: '', n: todos.length - 1 })
      const title = memoTaskTitle(lines[todos[0].index].text, suffix) || t('officeMsg.memoUntitled')
      drafts = [make(all, title, all, true)]
    }
  } else {
    const along = extra.length ? `\n\n${t('officeMsg.memoAlong')}\n${memoLinesMarkdown(extra.map((i) => lines[i]))}` : ''
    drafts = todos.map((x, n) => {
      const d = make(n === 0 ? [...withDeps(x), ...extra] : withDeps(x), memoTaskTitle(lines[x.index].text) || t('officeMsg.memoUntitled'), withDeps(x), false, along)
      return n > 0 && extra.length ? { ...d, alongLineIds: idsOf(extra).map((i) => lines[i].id) } : d
    })
  }
  // 업무가 한 장일 때만 고친 이름을 쓴다
  const custom = input.title?.trim()
  if (drafts.length === 1 && custom) drafts[0] = { ...drafts[0], title: memoTaskTitle(custom) || drafts[0].title }
  return { drafts, rejected }
}

// ── 시킨 뒤 고침 (3-7) ────────────────────────────────

/** 시킨 뒤 글자가 달라진 줄 — 지워진 줄은 세지 않는다 (줄을 지운 것은 보내지 않는다) */
export function editedLineIds(link: Pick<MemoLink, 'baseLines'>, lines: readonly MemoLine[]): string[] {
  const now = new Map(lines.map((l) => [l.id, l.text]))
  return link.baseLines.filter((b) => now.has(b.id) && !isSameMemoText(b.text, now.get(b.id) ?? '')).map((b) => b.id)
}

/** 고친 글로 보낼 본문 — 그 업무에 달린 줄 가운데 지금 남아 있는 줄 전체를 쓴 모양 그대로 */
export function memoEditBody(link: Pick<MemoLink, 'lineIds'>, lines: readonly MemoLine[]): string {
  const keep = new Set(link.lineIds)
  return memoLinesMarkdown(lines.filter((l) => keep.has(l.id)))
}

/** 한 노트에서 지금 이미 시킨 줄 번호 (두 번 시키기 막기, 3-8): 풀린 표시·표시 뗀 기록의 줄은 다시 시킬 수 있다 */
export function busyLineIds(views: readonly { link: Pick<MemoLink, 'lineIds' | 'end'>; status: MemoStatus }[]): Set<string> {
  const busy = new Set<string>()
  for (const v of views) {
    if (v.link.end === 'unmarked' || v.status.released) continue
    for (const id of v.link.lineIds) busy.add(id)
  }
  return busy
}
