import { useEffect, type FocusEvent, type PointerEvent, type ReactNode } from 'react'
import { create } from 'zustand'
import { useLayout } from '@/layout/useLayout'
import { IslandView, type IslandNote } from '@/features/island/IslandView'
import { useAwayBand } from '@/features/away/awayBand'
import type { IslandBand } from '@/features/islandBand'
import { openWorkCard } from '@/features/work/workUi'
import { EXIT_MS, useHeld } from '@/lib/motion'
import { markToastPress } from '@/lib/toastHost'

// 앱 안 알림 (window.alert 대신). 34절 다이나믹 아일랜드의 한 줄 알림으로 보인다(PC 창 머리 가운데·폰 화면 맨 위 가운데).
// 성공·일반 알림(글 한 줄, kind 'ok'·없음)은 4초 뒤 저절로 닫히고, 오류(kind 'err')만 대표가 닫을 때까지 남는다
// (directions.md §알림 '성공4초+기록 연결, 오류는 닫을 때까지'). 마우스를 올리거나 초점이 들어가 있으면 닫히지 않고 기다린다 — 버튼을 누르기 전에 사라지지 않게
const TOAST_MS = 4000

/** 이 알림이 저절로 닫히기까지의 시간(ms). 오류는 null = 닫을 때까지 남는다 */
export const toastAutoCloseMs = (toast: Pick<ToastInput, 'kind' | 'ms'>): number | null => (toast.kind === 'err' ? null : (toast.ms ?? TOAST_MS))

export interface ToastAction {
  label: string
  onClick(): void
}

export interface ToastInput {
  /** ok = 끝남(초록 ✓) · err = 실패(빨강 !) */
  kind?: 'ok' | 'err'
  title: string
  desc?: string
  actions?: ToastAction[]
  /** 이 알림이 가리키는 업무 카드 — 알림을 누르면 그 카드를 연다 */
  taskId?: string
  /** 저절로 닫히기까지 시간(ms) — 없으면 4초 ([되돌리기]처럼 누를 틈이 더 필요한 알림) */
  ms?: number
}

interface ToastItem extends ToastInput {
  /** 제목·설명·버튼이 있는 카드 모양 (showToast({ … })). false = 글 한 줄 알약 */
  isSticky: boolean
}

interface ToastState {
  toast: ToastItem | null
  id: number
  /** 마우스가 올라가 있거나 초점이 안에 있음 — 그동안은 저절로 닫지 않는다 */
  isPaused: boolean
  setPaused(isPaused: boolean): void
  show(input: string | ToastInput): void
  clear(): void
}

export const useToast = create<ToastState>((set) => ({
  toast: null,
  id: 0,
  isPaused: false,
  setPaused: (isPaused) => set({ isPaused }),
  show: (input) => set((s) => ({ toast: typeof input === 'string' ? { title: input, isSticky: false } : { ...input, isSticky: true }, id: s.id + 1 })),
  clear: () => set({ toast: null, isPaused: false }),
}))

export const showToast = (input: string | ToastInput) => useToast.getState().show(input)

/** 알림을 누르면 갈 곳: 업무 카드(taskId)가 있으면 그 카드, 없으면 버튼이 하나뿐일 때 그 버튼 */
const openOf = (toast: ToastItem): (() => void) | undefined => {
  if (toast.taskId) {
    const taskId = toast.taskId
    return () => openWorkCard(taskId)
  }
  return toast.actions?.length === 1 ? toast.actions[0].onClick : undefined
}

/** 알림 타이머 — 머리 알약(Island)·폰 알약 어느 쪽이 그려도 이 하나로 닫는다 */
function useToastTimer() {
  const { toast, id, clear, isPaused } = useToast()
  useEffect(() => {
    if (!toast || isPaused) return
    const ms = toastAutoCloseMs(toast)
    if (ms == null) return
    const timer = setTimeout(clear, ms)
    return () => clearTimeout(timer)
  }, [toast, id, clear, isPaused])
}

/** 일반 알림 → 아일랜드 한 줄 알림 */
function useIslandNote(): IslandNote | null {
  const { toast: live, id, clear } = useToast()
  const { held: toast } = useHeld(live, EXIT_MS.toast)
  if (!toast) return null
  return { key: `note:${id}`, kind: toast.kind, title: toast.title, desc: toast.desc, actions: toast.actions, open: openOf(toast), close: clear }
}

/**
 * 폰 아일랜드 (34절): 화면 맨 위 가운데. 평소엔 숨기고 알림이 올 때만 한 줄로 뜬다(12-11 대표 지시), 누르면 크게 펼침.
 * PC·태블릿은 창 맨 위 줄(WindowTopBar)의 Island가 그리므로 여기서는 타이머만 돈다
 */
export function ToastHost() {
  useToastTimer()
  const note = useIslandNote()
  const isPhone = useLayout() === 'phone'
  // PC·태블릿은 창 머리 줄이 그린다
  const band = useAwayBand(isPhone ? 'phone' : 'pc')
  if (!isPhone) return null
  return (
    // 띠·알약·펼친 카드(와 그 뒤 어둠)만 눌린다 — 감싼 틀은 손가락을 통과시켜 맨 위 줄의 '뒤로'·도움말이 눌리게 (12-09)
    <div {...hostHandlers} data-toast-host className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+8px)] z-[100] flex justify-center px-3 [&_.isl-scrim]:pointer-events-auto [&_.island]:pointer-events-auto">
      <IslandView variant="phone" note={note} band={band} />
    </div>
  )
}

/**
 * 창 머리 가운데 아일랜드 (34절, 12-06 1·2단계 자리 그대로). 평소 알약 → 한 줄 알림 → 누르면 크게 펼친 카드(features/island)
 * 다른 PC 창은 features/PcIsland가 연결 칸(lead)·돌아가기(idle)·연결 상태(status)를 넘긴다
 */
export function Island({ lead, idle, status, band }: { lead?: ReactNode; idle?: ReactNode; status?: ReactNode; band?: IslandBand | null }) {
  const note = useIslandNote()
  return (
    // 창(Dialog)이 열려 바탕이 눌리지 않을 때도 알림 버튼([되돌리기] 등)은 눌리게 (pointer-events-auto, 창 쪽은 components/ui/dialog.tsx)
    <div {...hostHandlers} data-toast-host className="pointer-events-auto absolute top-1.5 left-1/2 z-[100] flex -translate-x-1/2 justify-center [-webkit-app-region:no-drag]">
      <IslandView variant="pc" note={note} lead={lead} idle={idle} status={status} band={band} />
    </div>
  )
}

/** 올려 두면·초점이 있으면 멈춤 (나가면 다시 4초). 누른 자리는 적어 둔다 — 뒤에 열린 창이 닫히지 않게 */
const hostHandlers = {
  onPointerDownCapture: (e: PointerEvent<HTMLElement>) => markToastPress(e.target),
  onMouseEnter: () => useToast.getState().setPaused(true),
  onMouseLeave: () => useToast.getState().setPaused(false),
  onFocus: () => useToast.getState().setPaused(true),
  onBlur: (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) useToast.getState().setPaused(false)
  },
}
