import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

/** 창 (시안 .overlay/.dlg): PC·태블릿은 가운데 흰 창(모서리 --r-card, 여백 24),
 *  폰은 아래에서 올라오는 시트(위쪽만 둥글게, 최대 92%, 맨 위 손잡이) */
function DialogContent({ className, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/36" />
      <DialogPrimitive.Content
        data-slot="dialog"
        className={cn(
          'bg-(--surface) text-foreground fixed top-1/2 left-1/2 z-50 grid max-h-[85vh] w-full max-w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-(--r-card) border-0 p-6 shadow-(--shadow-win)',
          // 휴대폰 앱(태블릿 배치): 키보드가 덮지 않게 키보드 위 영역의 가운데에
          'mobile:top-[calc((100%-var(--ime,0px))/2)] mobile:max-h-[calc(85dvh-var(--ime,0px))]',
          // 폰: 아래에서 올라오는 시트 (내용·버튼은 그대로), 키보드가 열리면 그 위로. 위 여백 25 = 손잡이(8+5+12)
          'phone:top-auto phone:bottom-[var(--ime,0px)] phone:left-0 phone:max-h-[calc(92dvh-var(--ime,0px))] phone:max-w-none phone:translate-x-0 phone:translate-y-0 phone:rounded-t-(--r-card) phone:rounded-b-none phone:px-4 phone:pt-[25px] phone:pb-[max(1.5rem,env(safe-area-inset-bottom))] phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))] short:max-h-[calc(96dvh-var(--ime,0px))] short:pb-4',
          className,
        )}
        {...props}
      >
        <div aria-hidden className="phone:block absolute top-2 left-1/2 hidden h-[5px] w-9 -translate-x-1/2 rounded-[3px] bg-(--grabber)" />
        {children}
        <DialogPrimitive.Close className="hit-44 text-muted-foreground phone:size-10 phone:top-2 phone:right-2 absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-(--fill) hover:bg-(--fill-hover) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2">
          <XIcon className="size-4" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1', className)} {...props} />
}

/** 버튼 줄: PC는 오른쪽 정렬, 폰은 버튼이 줄을 나눠 채운다(시안 .dlg .da) */
function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('phone:[&>button]:flex-auto flex flex-wrap justify-end gap-2', className)} {...props} />
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-xl leading-7 font-semibold [overflow-wrap:anywhere]', className)} {...props} />
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-muted-foreground phone:text-base text-sm', className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription }
