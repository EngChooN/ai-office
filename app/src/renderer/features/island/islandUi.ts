import { create } from 'zustand'

// 다이나믹 아일랜드 화면 상태 (34절). 평소 알약·한 줄 알림은 데이터로 정해지고, 크게 펼침은 대표가 눌렀을 때만 연다

/** 멈추기를 되돌릴 수 있는 시간 — 이 시간이 지나야 실제로 멈춘다(그 전에 [되돌리기]면 아무 일도 없던 것) */
export const UNDO_MS = 5000

export interface PendingStop {
  staffId: string
  name: string
  /** 멈출 업무 제목 (대화 지시처럼 업무 카드가 없으면 없음) */
  taskTitle?: string
  /** 누른 시각 — 남은 시간 줄 */
  at: number
}

interface IslandUiState {
  /** 펼친 카드가 열려 있음 */
  isOpen: boolean
  /** 대표가 닫았거나 펼친 카드에서 이미 본 한 줄 알림 (알림 key) — 같은 알림은 다시 한 줄로 늘어나지 않는다. 알약 숫자·펼친 카드에는 남는다 */
  dismissed: ReadonlySet<string>
  /** 되돌리기를 기다리는 멈추기 (직원 id별) */
  stops: Readonly<Record<string, PendingStop>>
  open(): void
  close(): void
  dismiss(...keys: string[]): void
  /** 멈추기: 5초 뒤 commit을 부른다. 그 전에 undoStop이면 부르지 않는다 */
  stopLater(stop: Omit<PendingStop, 'at'>, commit: () => void): void
  undoStop(staffId: string): void
  /** 되돌리기 시간을 기다리지 않고 지금 멈춘다 (멈춤 한 줄 알림을 닫을 때) */
  flushStop(staffId: string): void
}

const timers = new Map<string, ReturnType<typeof setTimeout>>()
const commits = new Map<string, () => void>()

export const useIslandUi = create<IslandUiState>((set, get) => ({
  isOpen: false,
  dismissed: new Set(),
  stops: {},
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  dismiss: (...keys) => set((s) => ({ dismissed: new Set([...s.dismissed, ...keys]) })),
  stopLater: (stop, commit) => {
    clearTimeout(timers.get(stop.staffId))
    commits.set(stop.staffId, commit)
    timers.set(stop.staffId, setTimeout(() => get().flushStop(stop.staffId), UNDO_MS))
    set((s) => ({ stops: { ...s.stops, [stop.staffId]: { ...stop, at: Date.now() } } }))
  },
  undoStop: (staffId) => {
    clearTimeout(timers.get(staffId))
    timers.delete(staffId)
    commits.delete(staffId)
    set((s) => ({ stops: without(s.stops, staffId) }))
  },
  flushStop: (staffId) => {
    const commit = commits.get(staffId)
    get().undoStop(staffId)
    commit?.()
  },
}))

function without<T>(map: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const next = { ...map }
  delete next[key]
  return next
}
