// 단계 카드: 직원이 쓰는 업무 단계 목록(Claude는 TodoWrite, GPT는 update_plan)과 비서의 steps 도구를 같은 모양으로 바꾸고 센다. 화면은 features/StepsCard.tsx

/** Claude 직원이 단계 목록을 통째로 넘기는 도구 */
export const STEPS_TOOL = 'TodoWrite'
const STEPS_MAX = 30
const STEP_TEXT_MAX = 200

/** done = 완료 · doing = 진행 중 · todo = 대기 */
export type WorkStepState = 'done' | 'doing' | 'todo'
export interface WorkStep {
  text: string
  state: WorkStepState
}
export interface WorkSteps {
  items: WorkStep[]
  /** 지금 하는 중 — 끝나거나 멈추면 false (진행 표시가 계속 돌지 않게) */
  isLive: boolean
  /** 어느 일의 목록인지 (맨 위 업무 id, 업무 카드가 없는 일이면 그 지시) — 화면은 직원+일마다 최신 하나만 보인다. 옛 기록엔 없다 */
  workId?: string
  /** 목록이 마지막으로 바뀐 시각 — 끝난 카드는 이 자리에 보인다. 옛 기록엔 없다 */
  at?: number
}

/** 직원이 지금 하는 일의 단계 카드 (Staff.liveSteps) — 대화방·직원 패널은 이것을 맨 아래에 그린다. 카드를 올린 글이 아직 안 불러온 옛 글이어도 보인다 */
export interface LiveSteps {
  /** 카드를 올린 글과 그 방 ('' = 전체 방) */
  chatId: number
  room: string
  logId: number
  /** 맨 위 업무 id (업무 대화방에서 고르는 데 쓴다) */
  taskId?: string
  steps: WorkSteps
}

/** 보낸 말 하나를 가리키는 값: 대화방 메시지 id 또는 직원 패널 기록 id */
export interface SentRef {
  chatId?: number
  logId?: number
}
/** 취소할 수 있는 보낸 말 (Staff.sent) — isStarted면 처리 중이라 멈추고, 아니면 회수한다 */
export type SentItem = SentRef & { isStarted: boolean }
/** retracted = 시작 전에 회수함 · canceled = 처리 중에 멈춤 · gone = 이미 끝났거나 없는 말 (아무것도 멈추지 않음) · unknown = 엔진 답이 아직 없어 확인 못 함 (아무것도 멈추지 않음 — 늦게 답이 오면 그때 마무리한다) */
export type CancelSentResult = 'retracted' | 'canceled' | 'gone' | 'unknown'

const STATE_OF: Record<string, WorkStepState> = { completed: 'done', done: 'done', in_progress: 'doing', inProgress: 'doing', doing: 'doing', pending: 'todo', todo: 'todo' }

/** 도구 입력(todos·steps) 또는 Codex 계획 알림(plan) → 단계 목록. 모양이 다르거나 빈 목록이면 null (카드를 만들지 않는다) */
export function parseSteps(input: unknown): WorkStep[] | null {
  const o = input && typeof input === 'object' ? (input as { todos?: unknown; steps?: unknown; plan?: unknown }) : {}
  const raw = o.todos ?? o.steps ?? o.plan
  if (!Array.isArray(raw)) return null
  const items = raw.slice(0, STEPS_MAX).flatMap((x): WorkStep[] => {
    if (!x || typeof x !== 'object') return []
    const { content, text, step, status, state } = x as Record<string, unknown>
    const label = String(content ?? text ?? step ?? '').replace(/\s+/g, ' ').trim()
    return label ? [{ text: label.slice(0, STEP_TEXT_MAX), state: STATE_OF[String(status ?? state)] ?? 'todo' }] : []
  })
  return items.length ? items : null
}

export const doneCount = (items: readonly WorkStep[]) => items.filter((x) => x.state === 'done').length

/** 대화방 메시지(chatId)나 기록(logId)이 같은 말인지 — 둘 중 온 값으로만 본다 */
export const isSameSent = (a: SentRef, ref: SentRef) => (ref.chatId !== undefined ? a.chatId === ref.chatId : ref.logId !== undefined && a.logId === ref.logId)

/** 줄(대화방 글·직원 기록)에서 시각과 단계 카드를 읽는 법 */
export interface StepsRows<T> {
  tsOf(row: T): number
  /** 단계 카드가 실린 줄이면 그 카드 */
  cardOf(row: T): { staffId: string; steps: WorkSteps; taskId?: string } | null
  /** 같은 줄을 다른 시각으로 */
  moveTo(row: T, ts: number): T
}

/**
 * 줄 목록에서 단계 카드를 직원+일마다 최신 하나만 남기고, 끝난 카드는 마지막으로 바뀐 자리로 옮긴다 (저장된 기록은 그대로).
 * live = 지금 진행 중인 카드 — 화면이 맨 아래에 따로 그리므로 줄에서는 뺀다.
 * 어느 일인지 안 적힌 옛 카드는 멈춘 채 남았고 그 직원의 더 새 카드가 있으면 지난 것으로 본다
 */
export function arrangeSteps<T>(rows: readonly T[], live: readonly { staffId: string; steps: WorkSteps }[], { tsOf, cardOf, moveTo }: StepsRows<T>): readonly T[] {
  const keyOf = (staffId: string, workId: string) => `${staffId}\n${workId}`
  const shown = new Set(live.flatMap((x) => (x.steps.workId ? [keyOf(x.staffId, x.steps.workId)] : [])))
  const hasNewer = new Set(live.map((x) => x.staffId))
  const stale = new Set<T>()
  const moved: { row: T; at: number }[] = []
  for (let i = rows.length - 1; i >= 0; i--) {
    const card = cardOf(rows[i])
    if (!card) continue
    const { staffId, steps } = card
    const workId = steps.workId ?? card.taskId
    const isStale = workId ? shown.has(keyOf(staffId, workId)) : hasNewer.has(staffId) && !steps.isLive && steps.items.some((x) => x.state === 'doing')
    if (isStale) stale.add(rows[i])
    else if (steps.at !== undefined && steps.at > tsOf(rows[i])) moved.push({ row: rows[i], at: steps.at })
    if (workId) shown.add(keyOf(staffId, workId))
    hasNewer.add(staffId)
  }
  if (stale.size === 0 && moved.length === 0) return rows
  const leaving = new Set([...stale, ...moved.map((x) => x.row)])
  const out = rows.filter((r) => !leaving.has(r))
  for (const { row, at } of moved) {
    const i = out.findIndex((r) => tsOf(r) > at)
    out.splice(i < 0 ? out.length : i, 0, moveTo(row, at))
  }
  return out
}
