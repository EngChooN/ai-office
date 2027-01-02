import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isToastPress } from '@/lib/toastHost'
import { t } from '@shared/i18n'
import { useTallSheet } from '@/components/use-tall-sheet'
import { useSheetDrag, useSheetMark } from '@/components/use-sheet-drag'
import { WindowLights } from '@/components/window-lights'
import { LayerProvider } from '@/components/ui/layer'
import { useBackLayer } from '@/mobile/backStack'
import { isAskingLeave, useLeaveLayer } from '@/lib/leaveLayers'
import { dragWindow, passedEsc, pressedWindow, useWindowFrame, windowEl, WindowHost } from '@/features/officeFloat'
import { closeWindow, growWindow, holdWindow, nameWindow, raiseWindow, useOfficeWindow, type WindowSize } from '@/features/officeWindow'

/** 3D 사무실에서 뜨는 방식. host가 있으면 그 창 안에서 올라오는 판, 없으면 혼자 떠 있는 창 */
interface Float {
  key: string
  size: WindowSize
  host: string | null
  isAsk: boolean
}
/** 이 창이 떠 있는 창·창 안 판이면 그 이름과 크기 (모달이면 null) */
const FloatContext = React.createContext<Float | null>(null)
/** 이 내용을 담은 사무실 창 이름 — 누른 곳을 모를 때(글쇠로 연 것 등) 여기에 붙인다 */
const InWindow = React.createContext<string | null>(null)

/** 떠 있는 창의 크기. h가 없으면 내용만큼. isAlone: 혼자서도 쓸모 있는 것(문서·결과물 보기, 직원 설정)이라 부른 창에 붙이지 않고 따로 띄운다 */
export type DialogWin = (WindowSize & { isAlone?: boolean }) | 'ask'
const ASK_SIZE: WindowSize = { w: 360 }

/** win: 3D 사무실에서는 앱 전체를 막는 모달 대신 이렇게 연다 (01-02 대표, 시안 docs/design-refresh/feedback-0102/windows/child.html 1안).
 *  - 크기만: 부른 창에 딸린 일(새 업무·직원 추가) — 그 창 안에서 판이 올라오고 그 창만 어두워진다. 부른 창이 없으면(사무실에서 바로) 떠 있는 창
 *  - isAlone: 늘 따로 떠 있는 창
 *  - 'ask': 확인 — 묻는 창만 막는다. 부른 창이 없으면 원래대로 모달
 *  앱 전체에 뜨는 안내(처음 안내·앱 업데이트·기기 요청)에는 주지 않는다. 업무 모드·폰과, 모달이 이미 떠 있을 때는 늘 모달이다 */
function Dialog({ win, modal, ...props }: React.ComponentProps<typeof DialogPrimitive.Root> & { win?: DialogWin }) {
  const id = React.useId()
  const isOffice = useOfficeWindow((s) => s.stage !== null)
  // 열리는 순간에 정한다 — 모달 뒤에 깔려 누를 수 없는 창이 되지 않게
  const underModal = React.useRef(false)
  const host = React.useRef<string | null>(null)
  const inWindow = React.useContext(InWindow)
  const wasOpen = React.useRef(false)
  if (props.open && !wasOpen.current) {
    // 메뉴의 폰 전용 덮개는 PC에서 그려지지 않는다 — 보이는 덮개만 센다
    underModal.current = [...document.querySelectorAll('.mo-overlay[data-state="open"]')].some((el) => el.getClientRects().length > 0)
    host.current = !isOffice || (typeof win === 'object' && win.isAlone) ? null : (pressedWindow() ?? inWindow)
  }
  wasOpen.current = Boolean(props.open)
  const isAsk = win === 'ask'
  const isFloat = win !== undefined && isOffice && !underModal.current && !(isAsk && host.current === null)
  const { w, h } = isAsk || !win ? ASK_SIZE : win
  const float = React.useMemo(() => (isFloat ? { key: `dialog${id}`, size: { w, h }, host: host.current, isAsk } : null), [isFloat, id, w, h, isAsk])
  return (
    <FloatContext.Provider value={float}>
      <DialogPrimitive.Root modal={isFloat ? false : modal} {...props} />
    </FloatContext.Provider>
  )
}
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
  onEscapeKeyDown,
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
  const float = React.useContext(FloatContext)
  useTallSheet(el)
  useMoreBelow(el)
  useSheetMark(el)
  // 닫기는 숨은 ✕를 눌러 Radix 닫기 흐름(onOpenChange)을 그대로 탄다
  useSheetDrag(el, () => closeRef.current?.click())
  // 휴대폰 뒤로 가기: 이 창에 Esc를 보내 창마다 정한 닫기 길(묻고 닫기·앞 단계로·막기)을 그대로 탄다. bubbles를 꺼 뒤에 열린 다른 것의 Esc는 울리지 않는다
  useBackLayer(el !== null, () => (el?.dataset.state === 'open' ? void el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true })) : false))
  // 글 속 화면 링크로 다른 화면에 갈 때 이 창을 닫는다 (lib/openView)
  const hasTyped = useHasTyped(el)
  useLeaveLayer(el !== null, { isCovering: () => !float && el?.dataset.state === 'open', isDirty: () => !leave?.isStuck && (Boolean(leave?.isDirty) || hasTyped()), close: () => (leave?.isStuck ? undefined : leave?.close ? leave.close() : closeRef.current?.click()) })
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setEl(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  /** 이 창에 온 Esc를 창마다 정한 길(묻고 닫기 등)로 */
  const closeByEsc = () => {
    const ask = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    onEscapeKeyDown?.(ask)
    if (!ask.defaultPrevented) closeRef.current?.click()
  }
  const content = (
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
          // 떠 있는 창: 자리·크기는 바깥 틀(FloatFrame)이 정한다
          float && 'static h-auto max-h-none min-h-0 w-full max-w-none flex-1 translate-none rounded-none',
        )}
        onEscapeKeyDown={(e) => {
          // 떠 있는 창이 여럿이면 맨 위 창이 Esc를 먼저 받는다 — 초점이 다른 곳에 있으면 넘긴다
          const isFront = e.target === document.body && useOfficeWindow.getState().order.at(-1) === (el?.closest('[data-win-key]')?.getAttribute('data-win-key') ?? float?.key)
          if (!float || isFront || el?.contains(e.target as Node)) return onEscapeKeyDown?.(e)
          e.preventDefault()
          passedEsc.add(e)
        }}
        // 알림 판([되돌리기] 등)을 눌러도 창은 닫지 않는다 (51절 — 시트 안에서 그만둔 뒤 되돌리기)
        onInteractOutside={(e) => {
          // 떠 있는 창은 다른 창을 만져도 그대로 둔다
          if (float) return e.preventDefault()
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
        <DialogPrimitive.Close
          ref={closeRef}
          data-dialog-close
          // 떠 있는 창은 ✕로 닫는 일이 잦다 — 쓰던 글이 있으면 Esc처럼 먼저 묻는다. 코드가 누른 것(끌어 닫기·이미 물은 뒤)은 바로 닫는다
          onClick={(e) => {
            if (!float || !e.nativeEvent.isTrusted) return
            const ask = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
            onEscapeKeyDown?.(ask)
            if (ask.defaultPrevented) e.preventDefault()
          }}
          className={cn('mat-plate hit-44 text-primary phone:size-10 phone:top-(--dlg-close-top,0.5rem) phone:right-2 absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-transparent hover:bg-(--fill) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2', isPhoneCloseHidden && 'phone:hidden', isConfirm && 'hidden')}>
          <XIcon className="size-5" />
          <span className="sr-only">{t('common.close')}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
  )
  if (float)
    return (
      <FloatPortal float={float} onEsc={closeByEsc}>
        {content}
      </FloatPortal>
    )
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="mo-overlay fixed inset-0 z-50 bg-overlay" />
      {content}
    </DialogPrimitive.Portal>
  )
}

/** 창 위쪽 이만큼은 어디를 잡아도 끌린다 (제목 줄) */
const BAR_H = 64
/** 떠 있는 창은 그 위에 창 단추 줄이 더 있다 */
const WINDOW_BAR_H = 84

/** 판 위로 남기는 창의 머리 — 어느 창에 딸렸는지 보이게 */
const SHEET_TOP = 44
const SHEET_GAP = 10
/** 창이 이보다 작으면 판이 떠 있는 동안 넓힌다 */
const SHEET_MIN = { w: 480, h: 620 }
const ASK_MIN = { w: 340, h: 320 }

/** 판이 들어갈 자리를 만들어 붙인다. 부른 창이 닫히거나 다른 화면으로 바뀌면 판만 떼어 떠 있는 창으로 남긴다 — 자리를 통째로 옮겨 쓰던 글이 그대로다 */
function FloatPortal({ float, onEsc, children }: { float: Float; onEsc: () => void; children: React.ReactNode }) {
  // 부른 창이 닫히며 화면에서 빠지면 초점도 사라진다 — 쓰던 칸을 기억해 두었다가 돌려준다 (첫 초점부터 들으려고 만들 때 붙인다)
  const focused = React.useRef<HTMLElement | null>(null)
  const [slot] = React.useState(() => {
    const el = Object.assign(document.createElement('div'), { className: 'contents' })
    el.setAttribute('data-win-slot', '')
    el.addEventListener('focusin', (e) => void (focused.current = e.target as HTMLElement))
    return el
  })
  const [host, setHost] = React.useState(float.host)
  // 안쪽부터 붙는 차례라 먼저 자리를 넣어 둔다 — 첫 칸에 초점이 가려면 화면에 있어야 한다
  const [hostEl] = React.useState(() => (float.host === null ? null : windowEl(float.host)))
  if (!slot.isConnected && slot.parentElement === null) (hostEl ?? document.querySelector('.app-body'))?.append(slot)
  React.useLayoutEffect(() => {
    if (host !== null || slot.parentElement?.matches('.app-body')) return
    document.querySelector('.app-body')?.append(slot)
    // 자리를 잡기 전에는 숨겨져 있어 초점을 받지 못한다
    requestAnimationFrame(() => document.activeElement === document.body && focused.current?.focus())
  }, [host, slot])
  React.useEffect(() => {
    // 개발 모드의 두 번 붙이기에서도 남아 있게 떼어 낸 것은 다시 넣는다
    if (!slot.isConnected) (hostEl?.isConnected ? hostEl : document.querySelector('.app-body'))?.append(slot)
    return () => slot.remove()
  }, [slot, hostEl])
  React.useEffect(() => {
    if (host === null) return
    const check = () => {
      const { order, low } = useOfficeWindow.getState()
      if ((!order.includes(host) && !low.includes(host)) || windowEl(host) !== hostEl) setHost(null)
    }
    // 창이 바뀐 것이 화면에 그려진 뒤에 본다
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(check)
    }
    const stop = useOfficeWindow.subscribe(later)
    return () => {
      stop()
      cancelAnimationFrame(frame)
    }
  }, [host, hostEl])
  return (
    <DialogPrimitive.Portal container={slot}>
      <FloatFrame float={float} host={host} onEsc={onEsc}>
        {children}
      </FloatFrame>
    </DialogPrimitive.Portal>
  )
}

/** 떠 있는 창·창 안 판의 틀 (features/officeFloat) — 내용은 그대로 DialogContent가 그린다. 열려 있는 동안만 있다 */
function FloatFrame({ float, host, onEsc, children, ref: portalRef, ...props }: { float: Float; host: string | null; onEsc: () => void } & React.ComponentProps<'div'>) {
  const { key, size, isAsk } = float
  const isSheet = host !== null
  const { ref, frame, bar, edges } = useWindowFrame(key, { size, isOn: !isSheet })
  const page = React.useContext(WindowHost)
  React.useEffect(() => {
    if (isSheet) return
    raiseWindow(key)
    return () => closeWindow(key)
  }, [key, isSheet])
  React.useEffect(() => (page === null ? undefined : holdWindow(page)), [page])
  React.useLayoutEffect(() => {
    if (host === null) return
    const min = isAsk ? ASK_MIN : SHEET_MIN
    return growWindow(host, min.w, size.h ? Math.max(min.h, Math.min(size.h, 720)) : min.h)
  }, [host, isAsk, size])
  // 판 뒤의 창 내용은 누르거나 글쇠로 들어갈 수 없다
  React.useEffect(() => {
    const slot = ref.current?.parentElement
    if (!isSheet || !slot?.parentElement) return
    const behind = [...slot.parentElement.children].filter((el) => el !== slot && !el.hasAttribute('inert'))
    for (const el of behind) el.setAttribute('inert', '')
    return () => {
      for (const el of behind) el.removeAttribute('inert')
    }
  }, [isSheet, ref])
  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      ref.current = node
      if (typeof portalRef === 'function') portalRef(node)
      else if (portalRef) portalRef.current = node
    },
    [ref, portalRef],
  )
  // 판 위에 또 올라온 판이면 덜 어둡게 — 두 번 겹쳐 뒤가 새까매지지 않게
  const [isStacked] = React.useState(() => host !== null && (windowEl(host)?.querySelectorAll('[data-window-sheet]').length ?? 0) > 0)
  const isMine = (e: React.SyntheticEvent) => ref.current?.contains(e.target as Node) ?? false
  return (
    <div
      {...props}
      ref={setRef}
      data-dialog-window
      {...(isSheet ? { 'data-window-sheet': '' } : { 'data-win-key': key, style: frame.style })}
      onPointerDownCapture={(e) => isMine(e) && raiseWindow(host ?? key)}
      onPointerDown={(e) => {
        // 안에서 연 창(React로는 자식)에서 온 누름은 그 창의 것이다
        if (!isMine(e)) return
        const panel = isSheet ? ref.current?.lastElementChild : ref.current
        const isScrim = isSheet && e.target === ref.current?.firstElementChild
        const top = (isScrim ? ref.current : panel)?.getBoundingClientRect().top ?? 0
        if (e.clientY - top < (isSheet ? BAR_H : WINDOW_BAR_H)) return isSheet ? dragWindow(host, e) : bar.onPointerDown?.(e)
      }}
      onDoubleClick={(e) => !isSheet && isMine(e) && e.clientY - (ref.current?.getBoundingClientRect().top ?? 0) < WINDOW_BAR_H && bar.onDoubleClick?.(e)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !passedEsc.has(e.nativeEvent) || !isMine(e)) return
        passedEsc.delete(e.nativeEvent)
        onEsc()
      }}
      className={isSheet ? 'absolute inset-0 z-40 flex flex-col items-center justify-end overflow-hidden' : 'glass-panel panel-opaque border-line absolute flex flex-col overflow-hidden rounded-(--r-card) border shadow-(--shadow-dialog)'}
    >
      {isSheet ? (
        // 어두운 곳을 누르면 닫는다 (쓰던 글이 있으면 먼저 묻는다). 맨 위는 잡고 끌면 창이 움직인다
        <div aria-hidden data-sheet-scrim="" className={cn('bg-overlay absolute inset-0', isStacked && 'opacity-40')} onClick={onEsc} />
      ) : (
        // 창 단추 줄. 내용의 ✕는 숨긴다 (index.css [data-own-close]) — 닫기는 Esc와 같은 길로 (쓰던 글이 있으면 먼저 묻는다)
        <div className="relative z-20 -mb-3 flex h-10 shrink-0 cursor-grab touch-none items-center justify-end px-4 pt-1 active:cursor-grabbing">
          <WindowLights winKey={key} onClose={onEsc} canGrow={size.h !== undefined} />
        </div>
      )}
      <div
        data-sheet-panel={isSheet ? '' : undefined}
        className={isSheet ? 'panel-opaque glass-panel border-line relative flex min-h-0 flex-col overflow-hidden rounded-3xl border shadow-(--shadow-dialog)' : 'contents'}
        style={isSheet ? { width: `calc(100% - ${SHEET_GAP * 2}px)`, maxWidth: size.w + 120, height: size.h, maxHeight: `calc(100% - ${SHEET_TOP + SHEET_GAP}px)`, marginBottom: SHEET_GAP } : undefined}
      >
        <InWindow.Provider value={host ?? key}>{children}</InWindow.Provider>
      </div>
      {edges}
    </div>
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
  const float = React.useContext(FloatContext)
  const ref = React.useRef<HTMLHeadingElement>(null)
  // 떠 있는 창이면 아래 메뉴에 이 제목으로 보인다 (단계마다 제목이 바뀌기도 한다)
  React.useEffect(() => {
    if (float) nameWindow(float.key, ref.current?.textContent ?? '')
  })
  return <DialogPrimitive.Title ref={ref} className={cn('text-xl leading-7 font-semibold [overflow-wrap:anywhere]', className)} {...props} />
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-muted-foreground phone:text-base text-sm', className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription }
