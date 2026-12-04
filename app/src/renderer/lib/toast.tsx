import { useEffect, type ReactNode } from 'react'
import { create } from 'zustand'
import { CheckIcon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

// 앱 안 알림 (window.alert 대신). 시안 R.toast: 넓은 PC는 오른쪽 아래에 뜨는 카드, 폰은 본문 맨 위 띠.
// 글 한 줄(showToast('…'))은 예전처럼 4초 뒤 저절로 닫히고,
// 제목·설명·버튼이 있는 알림(showToast({ title, … }))은 대표가 닫을 때까지 남는다 — 결과를 놓치지 않게 (dev-plan §2 공통 알림)
const TOAST_MS = 4000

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
}

interface ToastItem extends ToastInput {
  isSticky: boolean
}

interface ToastState {
  toast: ToastItem | null
  id: number
  /** 본문 맨 위 띠(ToastBand)를 그리는 화면 수 — 1 이상이면 떠 있는 알림 대신 그 띠에 보인다 (업무 보드: 카드 버튼·⋯를 가리지 않게) */
  bandHosts: number
  show(input: string | ToastInput): void
  clear(): void
}

export const useToast = create<ToastState>((set) => ({
  toast: null,
  id: 0,
  bandHosts: 0,
  show: (input) => set((s) => ({ toast: typeof input === 'string' ? { title: input, isSticky: false } : { ...input, isSticky: true }, id: s.id + 1 })),
  clear: () => set({ toast: null }),
}))

export const showToast = (input: string | ToastInput) => useToast.getState().show(input)

export function ToastHost() {
  const { toast, id, clear, bandHosts } = useToast()
  useEffect(() => {
    if (!toast || toast.isSticky) return
    const timer = setTimeout(clear, TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast, id, clear])
  if (!toast || bandHosts > 0) return null
  // 글 한 줄은 예전 모양(아래 가운데 어두운 알약)
  if (!toast.isSticky)
    return (
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4 phone:top-[calc(env(safe-area-inset-top,0px)+72px)] phone:bottom-auto">
        <div className="bg-foreground text-background dark:bg-(--surface-2) dark:text-foreground dark:ring-1 dark:ring-(--line) pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm shadow-lg">{toast.title}</div>
      </div>
    )
  const isErr = toast.kind === 'err'
  return (
    <div
      role={isErr ? 'alert' : 'status'}
      aria-live={isErr ? 'assertive' : 'polite'}
      // PC: 오른쪽 아래 360 카드 / 폰: 머리 막대 아래 띠(버튼을 가리지 않게 위쪽).
      // 넓은 PC(1400 이상)에서 오른쪽 요약 칸(data-toast-narrow, 보고·결과물)이 있는 화면은 그 칸 폭 240에 맞춘다 (시안 theme.css .app:has(.split.has-aside)~.toast-host)
      className="fixed right-6 bottom-6 z-[100] w-[360px] max-w-[calc(100vw-32px)] min-[1400px]:[body:has([data-toast-narrow])_&]:w-[240px] phone:inset-x-4 phone:top-[calc(env(safe-area-inset-top,0px)+72px)] phone:right-4 phone:bottom-auto phone:w-auto phone:max-w-none"
    >
      <ToastBody toast={toast} onClose={clear} isFloating />
    </div>
  )
}

/**
 * 본문 맨 위 알림 띠 (시안 board.js .toast-band): 이 띠가 화면에 있는 동안은 떠 있는 알림 대신 여기에 보인다.
 * 넓은 PC에서도 카드 버튼·⋯ 메뉴를 가리지 않게 — 업무 보드가 쓴다
 */
export function ToastBand({ className }: { className?: string }) {
  const { toast, clear } = useToast()
  useEffect(() => {
    useToast.setState((s) => ({ bandHosts: s.bandHosts + 1 }))
    return () => useToast.setState((s) => ({ bandHosts: Math.max(0, s.bandHosts - 1) }))
  }, [])
  if (!toast) return null
  const isErr = toast.kind === 'err'
  return (
    <div role={isErr ? 'alert' : 'status'} aria-live={isErr ? 'assertive' : 'polite'} className={className}>
      <ToastBody toast={toast} onClose={clear} icon={toast.isSticky ? undefined : null} />
    </div>
  )
}

function ToastBody({ toast, onClose, icon, isFloating }: { toast: ToastItem; onClose(): void; icon?: ReactNode; isFloating?: boolean }) {
  const isErr = toast.kind === 'err'
  return (
    // 띠 모양(본문 띠·폰 띠)은 시안 .toast-band .toast: 여백 위4·오른4·아래8·왼12, 글은 위 12 띄우고, 닫기 48칸을 모서리에 붙인다
    <div
      className={cn(
        'bg-card rounded-card flex items-start gap-2.5',
        isFloating ? 'phone:pt-1 phone:pr-1 phone:pb-2 phone:pl-3 p-3 shadow-(--shadow-win)' : 'pt-1 pr-1 pb-2 pl-3 shadow-(--shadow-card)',
      )}
    >
      {icon !== null && (
        <span aria-hidden className={cn(isFloating ? 'phone:mt-[14px] mt-px' : 'mt-[13px] phone:mt-[14px]', 'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-background', isErr ? 'bg-(--err)' : 'bg-(--ok)')}>
          {isErr ? '!' : <CheckIcon className="size-3.5" strokeWidth={3} />}
        </span>
      )}
      <div className={cn('min-w-0 flex-1 text-sm leading-5 phone:text-base phone:leading-6', isFloating ? 'phone:pt-3 phone:pb-1' : 'pt-3 pb-1')}>
        <b className="block font-semibold">{toast.title}</b>
        {toast.desc && <span className="text-muted-foreground block text-xs leading-[18px] phone:text-sm phone:leading-5">{toast.desc}</span>}
        {toast.actions && toast.actions.length > 0 && (
          <div className={cn('flex flex-wrap', isFloating ? 'phone:mt-2 phone:gap-2 mt-1.5 gap-1' : 'mt-2 gap-2')}>
            {toast.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  onClose()
                  a.onClick()
                }}
                // 시안 btn ghost: 높이 40·좌우 10·파란 글자 (폰 48)
                className="text-primary hover:bg-fill focus-ring min-h-10 rounded-full px-2.5 text-sm font-semibold phone:min-h-12 phone:px-3"
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label={t('toast.close')} className={cn('text-muted-foreground hover:bg-fill focus-ring inline-flex shrink-0 items-center justify-center rounded-full', isFloating ? 'phone:m-0 -mt-2 -mr-2 size-10 phone:size-12' : 'size-12')}>
        <XIcon className="size-4" />
      </button>
    </div>
  )
}
