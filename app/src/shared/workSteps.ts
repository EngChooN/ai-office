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
