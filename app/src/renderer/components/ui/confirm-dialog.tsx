import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

// 확인·경고 창 공용 부품 (기준: 업무 그만두기 창 TidyConfirm, 시안 .cfm) — askConfirm(ConfirmHost)·TidyConfirm·각 화면의 확인 창이 같이 쓴다.
// 판 유리는 DialogContent의 창 판 공용(.dialog-surface — 이 창 값이 기준) 그대로(새 값 없음). 폰도 아래 시트가 아니라 가운데 작은 창(애플 경고 창처럼)

/** 확인 창 판: × 없음, 폭 300, 둥글기 30(--r-dialog), 폰은 가운데 작은 창(손잡이 없음) */
export function ConfirmDialogContent({ className, onOpenAutoFocus, onKeyDown, ...props }: ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent
      isFloatOff
      // 열 때 초점은 실수 방지로 취소에 두되 테두리는 숨긴다(코드로 옮긴 초점도 Chromium은 :focus-visible로 본다). 키를 누르면 다시 보인다
      onOpenAutoFocus={(e) => {
        onOpenAutoFocus?.(e)
        const cancel = e.defaultPrevented ? null : (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[data-confirm-cancel]:not(:disabled)')
        if (!cancel) return
        e.preventDefault()
        cancel.dataset.quietFocus = ''
        cancel.addEventListener('blur', () => delete cancel.dataset.quietFocus, { once: true })
        cancel.focus({ focusVisible: false } as FocusOptions)
      }}
      onKeyDown={(e) => {
        e.currentTarget.querySelector<HTMLElement>('[data-quiet-focus]')?.removeAttribute('data-quiet-focus')
        onKeyDown?.(e)
      }}
      className={cn(
        'mo-alert gap-0 px-[18px] pt-5 pb-3.5 [--dlg-pb:14px] [--dlg-px:18px] max-w-[min(300px,calc(100vw-32px))] [&>button:last-child]:hidden',
        'phone:top-1/2 phone:bottom-auto phone:left-1/2 phone:w-[calc(100%-48px)] phone:max-w-[320px] phone:-translate-x-1/2 phone:-translate-y-1/2 phone:rounded-(--r-dialog) phone:px-[18px] phone:pt-5 phone:pb-3.5 phone:[--dlg-pb:14px] phone:[--dlg-px:18px] phone:[&>div:first-child]:hidden',
        className,
      )}
      {...props}
    />
  )
}

/** 창 제목 (굵게 17, 폰 19) */
export function ConfirmTitle({ className, ...props }: ComponentProps<typeof DialogTitle>) {
  return <DialogTitle className={cn('m-0 mb-2.5 text-[17px] leading-[1.35] font-bold [text-wrap:balance] break-keep phone:text-[19px]', className)} {...props} />
}

/** 제목 아래 짧은 설명 (회색 13, 폰 15) */
export function ConfirmDesc({ className, ...props }: ComponentProps<typeof DialogDescription>) {
  return <DialogDescription className={cn('text-muted-foreground m-0 mb-3.5 text-[13px] leading-[1.5] break-keep phone:text-[15px]', className)} {...props} />
}

export type ConfirmPoint = { Mark: LucideIcon | string; color?: string; text: string }

/** 바뀌는 점 목록: 줄마다 앞에 아이콘(또는 글자 마크) 하나. DialogDescription asChild로 감쌀 수 있게 나머지 속성은 ul에 */
export function ConfirmPoints({ items, className, ...props }: { items: ConfirmPoint[] } & ComponentProps<'ul'>) {
  return (
    <ul className={cn('text-muted-foreground m-0 mb-3.5 flex list-none flex-col p-0 text-[13px] leading-[1.5] phone:text-[15px]', className)} {...props}>
      {items.map(({ Mark, color, text }) => (
        <li key={text} className="flex gap-2 py-[3px]">
          <span aria-hidden className={cn('flex h-[1.5em] w-3.5 shrink-0 items-center justify-center font-bold', color)}>
            {typeof Mark === 'string' ? Mark : <Mark className="size-3.5" strokeWidth={3} />}
          </span>
          <span className="min-w-0 break-keep">{text}</span>
        </li>
      ))}
    </ul>
  )
}

/** 버튼 세로 두 줄: 위 주 버튼(위험한 일이면 destructive), 아래 회색 취소. 기본 초점이 취소에 가도록 취소를 먼저 놓고 뒤집어 그린다 */
export function ConfirmActions({
  confirmLabel,
  onConfirm,
  onCancel,
  cancelLabel,
  isDanger,
  disabled,
  isCancelDisabled,
}: {
  confirmLabel: ReactNode
  onConfirm: () => void
  onCancel: () => void
  cancelLabel?: ReactNode
  isDanger?: boolean
  /** 주 버튼만 막기 (처리 중) */
  disabled?: boolean
  isCancelDisabled?: boolean
}) {
  const btn = 'h-11 text-[15px] font-bold phone:h-12 phone:text-base'
  return (
    <div className="flex flex-col-reverse gap-2">
      <Button type="button" variant="secondary" disabled={isCancelDisabled} onClick={onCancel} data-confirm-cancel className={cn('text-foreground data-quiet-focus:outline-none!', btn)}>
        {cancelLabel ?? t('common.cancel')}
      </Button>
      <Button type="button" variant={isDanger ? 'destructive' : 'default'} disabled={disabled} onClick={onConfirm} className={btn}>
        {confirmLabel}
      </Button>
    </div>
  )
}
