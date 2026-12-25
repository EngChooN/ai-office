import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isToastPress } from '@/lib/toastHost'
import { t } from '@shared/i18n'
import { useTallSheet } from '@/components/use-tall-sheet'
import { useSheetDrag, useSheetMark } from '@/components/use-sheet-drag'
import { LayerProvider } from '@/components/ui/layer'
import { useBackLayer } from '@/mobile/backStack'
import { isAskingLeave, useLeaveLayer } from '@/lib/leaveLayers'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

/** 창 (시안 .overlay/.dlg, 80절 모달 글래스 A안 — index.css ⑤): PC·태블릿은 가운데 유리 판(판 공용 .dialog-surface, 모서리 --r-dialog 30 superellipse, 여백 24),
 *  폰 짧은 창은 사방 14 띄운 떠 있는 판(data-float), 화면 70% 이상(data-tall)이거나 isFloatOff면 아래에서 올라오는 시트(위쪽만 둥글게, 최대 92%, 맨 위 손잡이).
 *  isConfirm: 확인 창 — 버튼 줄(DialogFooter·WorkDialog 줄)을 판 폭 세로 알약으로.
 *  열고 닫을 때: PC는 가운데서 92→100%, 폰은 아래에서 올라옴 (index.css .mo-dialog — bottom은 키보드 몫이라 transform만).
 *  옆·아래 여백은 --dlg-px·--dlg-pb로 둔다 — 버튼 줄(DialogFooter)이 같은 값만큼 밖으로 나가 창 아래에 붙어 있게 */
function DialogContent({
  className,
  children,
  isPhoneCloseHidden,
  isConfirm,
  isFloatOff,
  leave,
  ref,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  /** 폰에서 오른쪽 위 ×를 숨긴다 — 아래에 '닫기' 버튼이 따로 있는 시트 (시안 R.win은 × 없음) */
  isPhoneCloseHidden?: boolean
  /** 확인 창(버튼 2~3개 + 짧은 글) — 버튼을 판 폭 세로 알약으로 쌓는다 */
  isConfirm?: boolean
  /** 폰에서 떠 있는 판 대신 아래 시트 그대로 (전체 화면 판·자체 모양 창) */
  isFloatOff?: boolean
  /** 글 속 화면 링크로 이 창을 떠날 때 (없으면: 글 칸에 쓴 것이 있을 때만 묻고 ✕와 같은 길로 닫는다) */
  leave?: DialogLeave
}) {
  // 판은 진한 유리(45절 ④). 폰 시트가 화면 70% 이상이면 더 불투명
  const [el, setEl] = React.useState<HTMLDivElement | null>(null)
  const closeRef = React.useRef<HTMLButtonElement>(null)
  useTallSheet(el)
  useMoreBelow(el)
  useSheetMark(el)
  // 닫기는 숨은 ✕를 눌러 Radix 닫기 흐름(onOpenChange)을 그대로 탄다
  useSheetDrag(el, () => closeRef.current?.click())
  // 휴대폰 뒤로 가기: 이 창에 Esc를 보내 창마다 정한 닫기 길(묻고 닫기·앞 단계로·막기)을 그대로 탄다. bubbles를 꺼 뒤에 열린 다른 것의 Esc는 울리지 않는다
  useBackLayer(el !== null, () => (el?.dataset.state === 'open' ? void el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true })) : false))
  // 글 속 화면 링크로 다른 화면에 갈 때 이 창을 닫는다 (lib/openView)
  const hasTyped = useHasTyped(el)
  useLeaveLayer(el !== null, { isCovering: () => el?.dataset.state === 'open', isDirty: () => !leave?.isStuck && (Boolean(leave?.isDirty) || hasTyped()), close: () => (leave?.isStuck ? undefined : leave?.close ? leave.close() : closeRef.current?.click()) })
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
        data-float={isFloatOff ? undefined : ''}
        data-dlg-confirm={isConfirm ? '' : undefined}
        className={cn(
          // grid-cols-1: 칸이 긴 한 줄 글(오류 기록 등)만큼 넓어져 가로 스크롤이 생기지 않게 창 폭에 맞춘다
          'mo-dialog glass-panel dialog-surface text-foreground fixed top-1/2 left-1/2 z-50 grid max-h-[85vh] w-full max-w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 grid-cols-1 gap-4 overflow-y-auto rounded-(--r-dialog) border-0 px-(--dlg-px) pt-6 pb-(--dlg-pb) outline-none [--dlg-pb:1.5rem] [--dlg-px:1.5rem]',
          // 휴대폰 앱(태블릿 배치): 키보드가 덮지 않게 키보드 위 영역의 가운데에
          'mobile:top-[calc((100%-var(--ime,0px))/2)] mobile:max-h-[calc(85dvh-var(--ime,0px))]',
          // 폰: 아래에서 올라오는 시트 (내용·버튼은 그대로), 키보드가 열리면 그 위로. 위 여백 25 = 손잡이(8+5+12)
          'phone:top-auto phone:bottom-[var(--ime,0px)] phone:left-0 phone:max-h-[calc(92dvh-var(--ime,0px))] phone:max-w-none phone:translate-x-0 phone:translate-y-0 phone:rounded-t-(--r-card) phone:rounded-b-none phone:pt-[25px] phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))] phone:[--dlg-pb:max(1.5rem,env(safe-area-inset-bottom))] phone:[--dlg-px:1rem] short:max-h-[calc(96dvh-var(--ime,0px))] short:[--dlg-pb:1rem]',
          className,
        )}
        // 알림 판([되돌리기] 등)을 눌러도 창은 닫지 않는다 (51절 — 시트 안에서 그만둔 뒤 되돌리기)
        onInteractOutside={(e) => {
          // '닫을까요?'를 묻는 창이 초점을 가져간 것은 바깥 누름이 아니다
          if (isAskingLeave()) return e.preventDefault()
          if (isToastPress(e.target)) return e.preventDefault()
          onInteractOutside?.(e)
        }}
        {...props}
      >
        {/* 손잡이: 위 25px 띠 전체가 끌기 자리, 막대는 그 안 가운데 (12-10 폰 피드백 4번). 첫 자식이어야 한다 — 전체 화면 창이 [&>div:first-child]:hidden으로 숨긴다 */}
        <div aria-hidden data-grabber className="phone:block absolute inset-x-0 top-0 hidden h-[25px] touch-none before:absolute before:top-2 before:left-1/2 before:h-[5px] before:w-9 before:-translate-x-1/2 before:rounded-[3px] before:bg-(--grabber)" />
        {/* 판 안은 본문·버튼 줄 모두 내용층(86절 A5·A9, 12-15 모달 통일: 창 버튼도 유리 없이 단색) — 머리 막대 등 바깥 층을 여기서 끊는다 */}
        <LayerProvider value="content">{children}</LayerProvider>
        {/* 닫기 ✕: 판 위 버튼과 같은 흐림 없는 유리 질감 동그라미(.mat-plate) — 시트·도움말 서랍 ✕도 같은 모양(86절 후속). 게임 테마는 투명 동그라미 그대로.
            확인 창은 아래 취소 버튼이 있어 ✕를 숨긴다(12-15 대표) — 지우지 않는다: 시트 끌어 닫기가 숨은 ✕를 누른다 */}
        <DialogPrimitive.Close ref={closeRef} data-dialog-close className={cn('mat-plate hit-44 text-primary phone:size-10 phone:top-(--dlg-close-top,0.5rem) phone:right-2 absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-transparent hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2', isPhoneCloseHidden && 'phone:hidden', isConfirm && 'hidden')}>
          <XIcon className="size-5" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

/** 창 머리 — 폰 시트에서는 손잡이처럼 끌어 내려 닫는 자리(data-sheet-drag) */
function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-sheet-drag className={cn('flex flex-col gap-1', className)} {...props} />
}

export interface DialogLeave {
  /** 쓰던 내용이 있음 — 먼저 묻는다 */
  isDirty?: boolean
  /** ✕가 따로 묻는 창이면 묻지 않고 바로 닫는 길 */
  close?(): void
  /** 답을 꼭 받아야 하는 창 — 닫지 않고, 이동하지 않는다 */
  isStuck?: boolean
}

const TEXT_FIELDS = 'textarea, [contenteditable="true"], input:not([type]), input:is([type="text"], [type="url"], [type="email"], [type="number"], [type="password"])'
const fieldText = (f: Element) => (f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement ? f.value : (f.textContent ?? ''))

/** 이 창에서 글 칸에 직접 쓴 글이 아직 남아 있는지 */
function useHasTyped(el: HTMLElement | null) {
  const typed = React.useRef(new Set<Element>())
  React.useEffect(() => {
    if (!el) return
    const fields = typed.current
    const onInput = (e: Event) => {
      const field = e.target instanceof Element ? e.target.closest(TEXT_FIELDS) : null
      if (field) fields.add(field)
    }
    el.addEventListener('input', onInput)
    return () => {
      el.removeEventListener('input', onInput)
      fields.clear()
    }
  }, [el])
  // 단계가 넘어가 화면에서 빠진 칸도 센다 (직원 추가의 앞 단계에 쓴 이름)
  return () => [...typed.current].some((f) => fieldText(f).trim() !== '')
}

/** 창 안이 스크롤되고 아래에 더 있으면 data-more — 그때만 버튼 줄에 판의 불투명 색 띠(--panel-band)를 깐다(애플 스크롤 가장자리처럼, 평소엔 판 위에 버튼만).
 *  내용 높이는 창 높이가 막혀도 바뀌므로 자식들 크기도 본다 */
function useMoreBelow(el: HTMLElement | null) {
  React.useEffect(() => {
    if (!el) return
    const check = () => el.toggleAttribute('data-more', el.scrollHeight - el.scrollTop - el.clientHeight > 1)
    const ro = new ResizeObserver(check)
    const observeAll = () => {
      ro.disconnect()
      ro.observe(el)
      for (const child of el.children) ro.observe(child)
      check()
    }
    const mo = new MutationObserver(observeAll)
    observeAll()
    mo.observe(el, { childList: true })
    el.addEventListener('scroll', check, { passive: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
      el.removeEventListener('scroll', check)
    }
  }, [el])
}

/** 버튼 줄: PC는 오른쪽 정렬, 폰은 버튼이 줄을 나눠 채운다(시안 .dlg .da). 확인 창은 판 폭 세로 알약(index.css ⑤ data-dlg-actions).
 *  창이 화면보다 길면 내용만 스크롤하고 버튼 줄은 창 아래에 붙어 있다(sticky, 스크롤 칸의 안쪽 여백만큼 아래로 — 크롬은 여백 안쪽에 붙인다).
 *  평소엔 띠 없이 판 위에 버튼만(80절 A안), 내용이 밑으로 지나갈 때만(창 data-more) 창 여백만큼 넓힌 판 색 띠로 가리고
 *  위쪽 12px은 흐려지는 띠로 내용이 버튼 줄 밑으로 들어가는 것을 보여 준다 */
function DialogFooter({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      data-dlg-actions
      className={cn(
        'phone:[&>button]:flex-auto flex flex-wrap justify-end gap-2',
        'sticky -bottom-(--dlg-pb) z-[1] -mx-(--dlg-px) -mb-(--dlg-pb) px-(--dlg-px) pt-2 pb-(--dlg-pb) in-data-more:bg-(--panel-band,var(--surface)) in-data-more:backdrop-filter-(--panel-blur)',
        'before:pointer-events-none before:absolute before:inset-x-0 before:-top-3 before:h-3 before:bg-linear-to-t before:from-(--panel-band,var(--surface)) before:to-transparent before:opacity-0 in-data-more:before:opacity-100',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-xl leading-7 font-semibold [overflow-wrap:anywhere]', className)} {...props} />
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-muted-foreground phone:text-base text-sm', className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription }
