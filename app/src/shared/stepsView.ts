import type { ChatMessage, LogEntry, Staff } from './types'
import { arrangeSteps, type LiveSteps } from './workSteps.ts'

// 단계 카드를 어디에 보일지 — 단체방·업무 대화방·직원 패널·바탕화면 비서가 함께 쓴다 (폰·다른 PC 창도 같은 화면 코드).
// 진행 중인 카드는 직원 정보(Staff.liveSteps)에서 읽어 맨 아래에, 끝난 카드는 마지막으로 바뀐 자리에 하나만

type StepsStaff = Pick<Staff, 'id' | 'liveSteps'>
interface Live {
  staffId: string
  card: LiveSteps
}

const liveOf = (staff: readonly StepsStaff[]): Live[] => staff.flatMap((s) => (s.liveSteps ? [{ staffId: s.id, card: s.liveSteps }] : []))
const stepsOf = (list: readonly Live[]) => list.map((x) => ({ staffId: x.staffId, steps: x.card.steps }))

/** 대화방 글(단체방 또는 업무 대화방)에서 단계 카드를 정리한다. live는 맨 아래에 그릴 카드 (먼저 시작한 순서) */
export function chatSteps<T>(rows: readonly T[], staff: readonly StepsStaff[], at: { room: string } | { threadId: string; topOf: (id: string) => string }, messageOf: (row: T) => ChatMessage | null, moveTo: (row: T, ts: number) => T, tsOf: (row: T) => number): { rows: readonly T[]; live: ChatMessage[] } {
  const here = liveOf(staff).filter(({ card }) => ('room' in at ? card.room === at.room : card.taskId !== undefined && at.topOf(card.taskId) === at.threadId))
  const cardOf = (row: T) => {
    const m = messageOf(row)
    return m?.steps ? { staffId: m.from, steps: m.steps, taskId: m.taskId } : null
  }
  const live = here.map(({ staffId, card }): ChatMessage => ({ id: card.chatId, ts: card.steps.at ?? 0, from: staffId, text: '', steps: card.steps, ...(card.room ? { room: card.room } : {}), ...(card.taskId ? { taskId: card.taskId } : {}) }))
  return { rows: arrangeSteps(rows, stepsOf(here), { tsOf, cardOf, moveTo }), live: live.sort((a, b) => a.id - b.id) }
}

/** 직원 한 명의 기록에서 단계 카드를 정리한다. live는 맨 아래에 그릴 카드 */
export function logSteps(logs: readonly LogEntry[], staff: StepsStaff): { rows: readonly LogEntry[]; live: LogEntry | null } {
  const card = staff.liveSteps
  const rows = arrangeSteps(logs, stepsOf(liveOf([staff])), { tsOf: (l) => l.ts, cardOf: (l) => (l.steps ? { staffId: l.staffId, steps: l.steps } : null), moveTo: (l, ts) => ({ ...l, ts }) })
  return { rows, live: card ? { id: card.logId, staffId: staff.id, ts: card.steps.at ?? 0, type: 'tool', text: '', steps: card.steps } : null }
}
