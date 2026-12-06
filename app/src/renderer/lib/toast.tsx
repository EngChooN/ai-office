import { useEffect, type FocusEvent } from 'react'
import { create } from 'zustand'
import { CheckIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { useLayout } from '@/layout/useLayout'
import { useOffice } from '@/store'
import { openWorkCard } from '@/features/work/workUi'
import { EXIT_MS, useHeld } from '@/lib/motion'

// 앱 안 알림 (window.alert 대신). 12-06 1·2단계 A안: PC는 창 머리 가운데 알약(Island)이 늘어나며, 폰은 화면 맨 위 가운데 알약으로 보인다.
// 성공·일반 알림(글 한 줄, kind 'ok'·없음)은 4초 뒤 저절로 닫히고, 오류(kind 'err')만 대표가 닫을 때까지 남는다
// (directions.md §알림 '성공4초+기록 연결, 오류는 닫을 때까지'). 마우스를 올리거나 초점이 들어가 있으면 닫히지 않고 기다린다 — 버튼을 누르기 전에 사라지지 않게
const TOAST_MS = 4000

/** 이 알림이 저절로 닫히기까지의 시간(ms). 오류는 null = 닫을 때까지 남는다 */
export const toastAutoCloseMs = (toast: Pick<ToastInput, 'kind'>): number | null => (toast.kind === 'err' ? null : TOAST_MS)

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

/**
 * 폰 알림 (12-06 1단계 A안): 화면 맨 위 가운데에서 늘어나는 어두운 알약. 폰은 평소 작은 알약을 두지 않는다(머리 자리가 좁다).
 * PC·태블릿은 창 맨 위 줄(WindowTopBar)의 Island가 알림을 받으므로 여기서는 타이머만 돈다
 */
export function ToastHost() {
  useToastTimer()
  const { toast: live, id, clear } = useToast()
  // 닫히면 작아지며 흐려진 뒤 지운다 (29절 17번)
  const { held: toast, isOpen } = useHeld(live, EXIT_MS.toast)
  const isPhone = useLayout() === 'phone'
  if (!toast || !isPhone) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+8px)] z-[100] flex justify-center px-3">
      <IslandCard key={id} toast={toast} onClose={clear} className={cn('w-full max-w-[440px]', isOpen ? 'pointer-events-auto' : 'mo-toast-out')} />
    </div>
  )
}

/**
 * 창 머리 가운데 알약 (12-06 1·2단계: 다이나믹 아일랜드식). 평소엔 작은 알약에 일하는 직원 수,
 * 알림이 오면 늘어나 내용을 보이고(아래로 넘쳐도 된다), 누르면 그 업무로 간다. 오류는 닫을 때까지 남는다
 */
export function Island() {
  const { toast: live, id, clear } = useToast()
  // 닫히면 작아지며 흐려진 뒤 작은 알약으로 돌아간다 (29절 17번)
  const { held: toast, isOpen } = useHeld(live, EXIT_MS.toast)
  const working = useOffice((s) => s.staff.filter((m) => m.status === 'working').length)
  const setView = useOffice((s) => s.setView)
  return (
    <div className="absolute top-1.5 left-1/2 z-[100] flex -translate-x-1/2 justify-center [-webkit-app-region:no-drag]">
      {toast ? (
        <IslandCard key={id} toast={toast} onClose={clear} className={cn('w-[min(440px,calc(100vw-220px))]', !isOpen && 'mo-toast-out')} />
      ) : (
        <button
          type="button"
          onClick={() => setView('board')}
          aria-label={`${working > 0 ? t('island.working', { n: working }) : t('island.idle')} · ${t('island.toBoard')}`}
          className="island focus-ring flex h-8 items-center gap-2 rounded-full px-3.5 text-xs font-semibold"
        >
          <span aria-hidden className={cn('size-1.5 rounded-full', working > 0 ? 'animate-pulse bg-(--island-progress)' : 'bg-white/45')} />
          {working > 0 ? t('island.working', { n: working }) : t('island.idle')}
        </button>
      )}
    </div>
  )
}

function IslandCard({ toast, onClose, className }: { toast: ToastItem; onClose(): void; className?: string }) {
  const isErr = toast.kind === 'err'
  const open = openOf(toast)
  return (
    <div
      {...pauseHandlers}
      role={isErr ? 'alert' : 'status'}
      aria-live={isErr ? 'assertive' : 'polite'}
      className={cn('island island-grow flex items-start gap-2.5 rounded-[22px] py-1 pr-1 pl-3.5 shadow-(--shadow-win)', className)}
    >
      <span aria-hidden className={cn('mt-[9px] inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-black/80', isErr ? 'bg-(--island-err)' : toast.kind === 'ok' ? 'bg-(--island-ok)' : 'bg-(--island-progress)')}>
        {isErr ? '!' : <CheckIcon className="size-3.5" strokeWidth={3} />}
      </span>
      <div className="min-w-0 flex-1 py-1.5">
        {open ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              open()
            }}
            className="focus-ring block w-full rounded-md text-left"
          >
            <IslandText toast={toast} />
          </button>
        ) : (
          <IslandText toast={toast} />
        )}
        {toast.actions && toast.actions.length > 0 && (
          <div className="mt-1 -ml-2.5 flex flex-wrap gap-1">
            {toast.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  onClose()
                  a.onClick()
                }}
                className="focus-ring min-h-9 rounded-full px-2.5 text-[13px] font-semibold text-(--island-link) hover:bg-white/10 phone:min-h-11 phone:text-sm"
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label={t('toast.close')} className="focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white phone:size-11">
        <XIcon className="size-4" />
      </button>
    </div>
  )
}

function IslandText({ toast }: { toast: ToastItem }) {
  return (
    <>
      <b className="block text-[13px] leading-5 font-semibold phone:text-[15px] phone:leading-[22px]">{toast.title}</b>
      {toast.desc && <span className="block truncate text-xs leading-[18px] text-white/65 phone:text-[13px] phone:leading-5">{toast.desc}</span>}
    </>
  )
}

/** 올려 두면·초점이 있으면 멈춤 (나가면 다시 4초) */
const pauseHandlers = {
  onMouseEnter: () => useToast.getState().setPaused(true),
  onMouseLeave: () => useToast.getState().setPaused(false),
  onFocus: () => useToast.getState().setPaused(true),
  onBlur: (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) useToast.getState().setPaused(false)
  },
}
