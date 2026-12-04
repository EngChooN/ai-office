import { useEffect } from 'react'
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
  show(input: string | ToastInput): void
  clear(): void
}

export const useToast = create<ToastState>((set) => ({
  toast: null,
  id: 0,
  show: (input) => set((s) => ({ toast: typeof input === 'string' ? { title: input, isSticky: false } : { ...input, isSticky: true }, id: s.id + 1 })),
  clear: () => set({ toast: null }),
}))

export const showToast = (input: string | ToastInput) => useToast.getState().show(input)

export function ToastHost() {
  const { toast, id, clear } = useToast()
  useEffect(() => {
    if (!toast || toast.isSticky) return
    const timer = setTimeout(clear, TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast, id, clear])
  if (!toast) return null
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
      // PC: 오른쪽 아래 360 카드 / 폰: 머리 막대 아래 띠(버튼을 가리지 않게 위쪽)
      className="fixed right-6 bottom-6 z-[100] w-[360px] max-w-[calc(100vw-32px)] phone:inset-x-4 phone:top-[calc(env(safe-area-inset-top,0px)+72px)] phone:right-4 phone:bottom-auto phone:w-auto phone:max-w-none"
    >
      <div className="bg-card rounded-card flex items-start gap-2.5 p-3 shadow-(--shadow-win)">
        <span aria-hidden className={cn('mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-background', isErr ? 'bg-(--err)' : 'bg-(--ok)')}>
          {isErr ? '!' : <CheckIcon className="size-3.5" strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1 text-sm leading-5 phone:text-base phone:leading-6">
          <b className="block font-semibold">{toast.title}</b>
          {toast.desc && <span className="text-muted-foreground block text-xs leading-[18px] phone:text-sm phone:leading-5">{toast.desc}</span>}
          {toast.actions && toast.actions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {toast.actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => {
                    clear()
                    a.onClick()
                  }}
                  className="text-primary hover:bg-fill focus-ring min-h-9 rounded-full px-3 text-sm font-semibold phone:min-h-12"
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={clear} aria-label={t('toast.close')} className="text-muted-foreground hover:bg-fill focus-ring -mt-2 -mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full phone:size-12">
          <XIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}
