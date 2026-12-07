import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { useTallSheet } from '@/components/use-tall-sheet'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

/** 창 (시안 .overlay/.dlg): PC·태블릿은 가운데 흰 창(모서리 --r-card, 여백 24),
 *  폰은 아래에서 올라오는 시트(위쪽만 둥글게, 최대 92%, 맨 위 손잡이).
 *  열고 닫을 때: PC는 가운데서 92→100%, 폰은 아래에서 올라옴 (index.css .mo-dialog — bottom은 키보드 몫이라 transform만).
 *  옆·아래 여백은 --dlg-px·--dlg-pb로 둔다 — 버튼 줄(DialogFooter)이 같은 값만큼 밖으로 나가 창 아래에 붙어 있게 */
function DialogContent({ className, children, isPhoneCloseHidden, ref, onInteractOutside, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & { /** 폰에서 오른쪽 위 ×를 숨긴다 — 아래에 '닫기' 버튼이 따로 있는 시트 (시안 R.win은 × 없음) */ isPhoneCloseHidden?: boolean }) {
  // 판은 진한 유리(45절 ④). 폰 시트가 화면 70% 이상이면 더 불투명
  const [el, setEl] = React.useState<HTMLDivElement | null>(null)
  useTallSheet(el)
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setEl(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="mo-overlay fixed inset-0 z-50 bg-overlay" />
      <DialogPrimitive.Content
        ref={setRef}
        data-slot="dialog"
        className={cn(
          // grid-cols-1: 칸이 긴 한 줄 글(오류 기록 등)만큼 넓어져 가로 스크롤이 생기지 않게 창 폭에 맞춘다
          'mo-dialog glass-panel text-foreground fixed top-1/2 left-1/2 z-50 grid max-h-[85vh] w-full max-w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 grid-cols-1 gap-4 overflow-y-auto rounded-(--r-card) border-0 px-(--dlg-px) pt-6 pb-(--dlg-pb) shadow-(--shadow-win) outline-none [--dlg-pb:1.5rem] [--dlg-px:1.5rem]',
          // 휴대폰 앱(태블릿 배치): 키보드가 덮지 않게 키보드 위 영역의 가운데에
          'mobile:top-[calc((100%-var(--ime,0px))/2)] mobile:max-h-[calc(85dvh-var(--ime,0px))]',
          // 폰: 아래에서 올라오는 시트 (내용·버튼은 그대로), 키보드가 열리면 그 위로. 위 여백 25 = 손잡이(8+5+12)
          'phone:top-auto phone:bottom-[var(--ime,0px)] phone:left-0 phone:max-h-[calc(92dvh-var(--ime,0px))] phone:max-w-none phone:translate-x-0 phone:translate-y-0 phone:rounded-t-(--r-card) phone:rounded-b-none phone:pt-[25px] phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))] phone:[--dlg-pb:max(1.5rem,env(safe-area-inset-bottom))] phone:[--dlg-px:1rem] short:max-h-[calc(96dvh-var(--ime,0px))] short:[--dlg-pb:1rem]',
          className,
        )}
        // 알림 판([되돌리기] 등)을 눌러도 창은 닫지 않는다 (51절 — 시트 안에서 그만둔 뒤 되돌리기)
        onInteractOutside={(e) => {
          if ((e.target as Element | null)?.closest?.('[data-toast-host]')) e.preventDefault()
          onInteractOutside?.(e)
        }}
        {...props}
      >
        <div aria-hidden className="phone:block absolute top-2 left-1/2 hidden h-[5px] w-9 -translate-x-1/2 rounded-[3px] bg-(--grabber)" />
        {children}
        <DialogPrimitive.Close className={cn('hit-44 text-primary phone:size-10 phone:top-2 phone:right-2 absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-transparent hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2', isPhoneCloseHidden && 'phone:hidden')}>
          <XIcon className="size-5" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1', className)} {...props} />
}

/** 버튼 줄: PC는 오른쪽 정렬, 폰은 버튼이 줄을 나눠 채운다(시안 .dlg .da).
 *  창이 화면보다 길면 내용만 스크롤하고 버튼 줄은 창 아래에 붙어 있다(sticky, 스크롤 칸의 안쪽 여백만큼 아래로 — 크롬은 여백 안쪽에 붙인다) — 창 여백만큼 밖으로 넓혀 그 밑으로 지나가는 내용을 가리고,
 *  위쪽 12px은 흐려지는 띠로 내용이 버튼 줄 밑으로 들어가는 것을 보여 준다 */
function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'phone:[&>button]:flex-auto flex flex-wrap justify-end gap-2',
        'sticky -bottom-(--dlg-pb) z-[1] -mx-(--dlg-px) -mb-(--dlg-pb) bg-(--surface) px-(--dlg-px) pt-2 pb-(--dlg-pb)',
        'before:pointer-events-none before:absolute before:inset-x-0 before:-top-3 before:h-3 before:bg-linear-to-t before:from-(--surface) before:to-transparent',
        className,
      )}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-xl leading-7 font-semibold [overflow-wrap:anywhere]', className)} {...props} />
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-muted-foreground phone:text-base text-sm', className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription }
