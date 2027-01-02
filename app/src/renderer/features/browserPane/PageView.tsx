import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type InputEvent as ReactInputEvent, type CompositionEvent, type ClipboardEvent, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { KeyboardIcon } from 'lucide-react'
import type { BrowserInput, BrowserSelect, BrowserTyping, BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { IS_TOUCH } from '@/shell'
import { activeUrl, canUse, isMyTurn } from './browserStore'
import { isMac, keyInput, modifiersOf } from './keys'
import { ratioIn } from './mark'
import { createTouch } from './touch'

// 중계 화면: 그림을 그리고, 누르기·글자를 크롬에 보낸다 (직원이 쓰던 중이면 앱이 직원 도구를 잠깐 세운다). 그림은 이 화면에만 있고 저장하지 않는다

const BUTTONS = ['left', 'middle', 'right'] as const
/** 휴대폰 키보드는 빈 칸에서 지우기를 알려 주지 않아, 안 보이는 글자를 하나 넣어 두고 지워지는지 본다 */
const EMPTY = IS_TOUCH ? '\u200b' : ''

/** 셸이 알려 준 키보드 높이가 있으면 올라와 있는 것 (뒤로가기로 내려도 커서는 남아 있어 커서로는 모른다) */
const isKeyboardUp = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ime')) > 0

/** 칸 안에서 그림이 차지하는 자리 (모양이 다르면 가운데 맞춤으로 줄어든다). 화면 기준 px */
export function pictureBox(img: HTMLImageElement) {
  const r = img.getBoundingClientRect()
  const k = Math.min(r.width / (img.naturalWidth || r.width), r.height / (img.naturalHeight || r.height))
  const width = (img.naturalWidth || r.width) * k
  const height = (img.naturalHeight || r.height) * k
  return { left: r.left + (r.width - width) / 2, top: r.top, width, height }
}

/** 칸 크기를 끄는 동안 페이지 크기를 다시 맞추는 틈 */
const FOLLOW_MS = 200

/** 칸 크기를 재서 중계를 켠다. 보지 않으면 멈춘다. isHeld인 동안 바뀐 크기는 풀린 뒤에 전한다 */
function useWatch(staffId: string, isOn: boolean, isHeld: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const held = useRef({ isHeld, watch: null as (() => void) | null })
  useEffect(() => {
    held.current.isHeld = isHeld
    if (isHeld) return
    held.current.watch?.()
    held.current.watch = null
  }, [isHeld])
  useEffect(() => {
    const el = ref.current
    if (!el || !isOn) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const watch = () => {
      const { clientWidth: width, clientHeight: height } = el
      if (width > 0 && height > 0) void window.officeBrowser?.watch(staffId, { width, height, scale: window.devicePixelRatio })
    }
    watch()
    // 너비를 끄는 동안에도 페이지가 따라오되, 걸음마다 바꾸지는 않는다
    const ro = new ResizeObserver(() => {
      timer ??= setTimeout(() => {
        timer = undefined
        if (held.current.isHeld) held.current.watch = watch
        else watch()
      }, FOLLOW_MS)
    })
    ro.observe(el)
    const off = window.officeWindow?.onShown((isShown) => (isShown ? watch() : void window.officeBrowser?.watch(null)))
    return () => {
      clearTimeout(timer)
      held.current.watch = null
      ro.disconnect()
      off?.()
      void window.officeBrowser?.watch(null)
    }
  }, [staffId, isOn])
  return ref
}

/** isPicking: 요소를 고르는 동안 — 페이지에 누르기·글자를 보내지 않는다 (크기는 그대로 맞춘다).
 *  isHeld: 멈춘 그림에 표시하는 동안 — 페이지에 아무것도 보내지 않고 크기도 바꾸지 않는다 */
export function PageView({ staffId, state, imgRef, hasFrame, isHeld, isPicking, onFrame, children }: { staffId: string; state: BrowserViewState | undefined; imgRef: RefObject<HTMLImageElement | null>; hasFrame: boolean; isHeld: boolean; isPicking: boolean; onFrame: () => void; children?: ReactNode }) {
  const isInside = state?.place === 'inside'
  const isUsable = canUse(state) && !isHeld && !isPicking
  /** 태블릿·모바일 크기는 칸과 모양이 달라 옆이 남는다 — 페이지 끝이 보이게 바탕을 달리한다 */
  const isFixed = Boolean(state?.device && state.device !== 'desktop')
  const boxRef = useWatch(staffId, Boolean(isInside && state.status === 'live'), isHeld)
  const typeRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null)
  const pageWidth = useRef(0)
  /** 휴대폰: 지금 커서가 있는 칸 (kind가 null이면 키보드를 내린다). 같은 칸을 다시 눌러도 키보드가 다시 올라오게 매번 새로 담는다 */
  const [typing, setTyping] = useState<{ kind: BrowserTyping }>({ kind: null })
  const [select, setSelect] = useState<BrowserSelect | null>(null)
  const move = useRef<{ raf: number; input: BrowserInput | null }>({ raf: 0, input: null })
  const send = (input: BrowserInput) => window.officeBrowser?.input(staffId, input)

  const latestOnFrame = useRef(onFrame)
  latestOnFrame.current = onFrame
  useEffect(() => {
    const offFrame = window.officeBrowser?.onFrame((f) => {
      if (f.staffId !== staffId || !imgRef.current) return
      imgRef.current.src = `data:image/jpeg;base64,${f.data}`
      pageWidth.current = f.width
      latestOnFrame.current()
    })
    const offSelect = window.officeBrowser?.onSelect((s) => s.staffId === staffId && setSelect(s))
    const offTyping = window.officeBrowser?.onTyping?.((kind) => setTyping({ kind }))
    return () => {
      offFrame?.()
      offSelect?.()
      offTyping?.()
    }
  }, [staffId, imgRef])
  useEffect(() => {
    if (!isUsable) setTyping({ kind: null })
  }, [isUsable])
  // 다른 페이지로 갔으면 앞 페이지의 목록은 닫는다
  const pageKey = `${state?.activeId} ${activeUrl(state)}`
  useEffect(() => setSelect(null), [isUsable, pageKey])
  // 휴대폰 키보드: 글 받을 칸을 눌렀을 때만 올린다
  useLayoutEffect(() => {
    if (!IS_TOUCH || !typeRef.current) return
    typeRef.current.value = EMPTY
    typeRef.current.blur()
    if (typing.kind) typeRef.current.focus({ preventScroll: true })
  }, [typing])
  useEffect(() => () => cancelAnimationFrame(move.current.raf), [])

  /** 그림 안 비율 자리 */
  const at = (e: { clientX: number; clientY: number }) => ratioIn(pictureBox(imgRef.current!), e)
  const mouse = (e: PointerEvent, type: 'move' | 'down' | 'up'): BrowserInput => ({ kind: 'mouse', type, ...at(e), button: type === 'move' ? 'none' : (BUTTONS[e.button] ?? 'none'), buttons: e.buttons, clicks: type === 'move' ? 0 : clicks.current.n, modifiers: modifiersOf(e) })
  /** 두 번·세 번 누르기 세기 (pointer 이벤트에는 횟수가 없다) */
  const clicks = useRef({ n: 0, at: 0, x: 0, y: 0 })
  const flushMove = () => {
    cancelAnimationFrame(move.current.raf)
    move.current.raf = 0
    if (move.current.input) send(move.current.input)
    move.current.input = null
  }
  const latest = useRef({ at, send })
  latest.current = { at, send }
  const finger = useRef<number | null>(null)
  const touch = useMemo(() => createTouch({ at: (p) => latest.current.at(p), send: (i) => latest.current.send(i), pageScale: () => pageWidth.current / (pictureBox(imgRef.current!).width || 1) }), [])
  /** 손가락이면 여기서 끝낸다 (두 번째 손가락은 무시) */
  const isTouch = (e: PointerEvent) => e.pointerType === 'touch'
  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isUsable || !hasFrame) return
    e.preventDefault()
    if (isTouch(e) && finger.current !== null) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setSelect(null)
    if (isTouch(e)) {
      finger.current = e.pointerId
      return touch.down(e)
    }
    const c = clicks.current
    const isAgain = e.timeStamp - c.at < 500 && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 5
    clicks.current = { n: isAgain ? c.n + 1 : 1, at: e.timeStamp, x: e.clientX, y: e.clientY }
    // 한글 후보 창이 누른 자리 옆에 뜨게 글 받는 칸을 옮긴다
    const type = typeRef.current
    const box = boxRef.current?.getBoundingClientRect()
    if (type && box) {
      type.style.left = `${e.clientX - box.left}px`
      type.style.top = `${e.clientY - box.top}px`
      type.focus({ preventScroll: true })
    }
    flushMove()
    send(mouse(e, 'down'))
  }
  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isUsable || !hasFrame) return
    if (isTouch(e)) return void (e.pointerId === finger.current && touch.move(e))
    move.current.input = mouse(e, 'move')
    if (!move.current.raf) move.current.raf = requestAnimationFrame(flushMove)
  }
  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (isTouch(e)) {
      if (e.pointerId !== finger.current) return
      finger.current = null
      return touch.up(e, e.timeStamp)
    }
    if (!isUsable || !hasFrame) return
    flushMove()
    send(mouse(e, 'up'))
  }
  const handleCancel = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== finger.current) return
    finger.current = null
    touch.cancel()
  }
  const handleKey = (e: KeyboardEvent<HTMLElement>) => {
    // 이 칸의 키는 페이지 것이다 — 앱의 Esc·단축키가 함께 먹지 않게
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const type = e.type === 'keyup' ? 'up' : 'down'
    const key = e.key.toLowerCase()
    if (isMac() ? e.metaKey : e.ctrlKey) {
      if (key === 'v') return // 아래 onPaste가 받는다
      if (type === 'down' && (key === 'c' || key === 'x')) void window.officeBrowser?.copy(staffId)
      if (key === 'c') return e.preventDefault()
    }
    e.preventDefault()
    send(keyInput(e.nativeEvent, type, isMac()))
  }
  const press = (key: string, keyCode: number) => {
    for (const type of ['down', 'up'] as const) send(keyInput({ key, code: key, keyCode, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }, type, isMac()))
  }
  const typeProps = {
    ref: typeRef,
    'aria-label': t('browserView.input'),
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    spellCheck: false,
    className: 'pointer-events-none absolute top-0 left-0 h-5 w-px resize-none border-0 p-0 opacity-0 outline-none',
    onKeyDown: handleKey,
    onKeyUp: handleKey,
    onCompositionUpdate: (e: CompositionEvent) => send({ kind: 'compose', text: e.data }),
    onCompositionEnd: (e: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      send({ kind: 'text', text: e.data })
      e.currentTarget.value = EMPTY
    },
    onInput: (e: ReactInputEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { inputType, data, isComposing } = e.nativeEvent
      if (isComposing) return
      // 키로 못 받은 것(조합 끝의 빈칸·이모지 고르기·휴대폰 키보드) — 조합 글은 위에서 이미 보냈다
      if (inputType === 'insertText' && data) send({ kind: 'text', text: data })
      else if (inputType === 'insertLineBreak' || inputType === 'insertParagraph') press('Enter', 13)
      else if (inputType.startsWith('delete')) press('Backspace', 8)
      e.currentTarget.value = EMPTY
    },
    onPaste: (e: ClipboardEvent) => {
      e.preventDefault()
      const text = e.clipboardData.getData('text/plain')
      if (text) send({ kind: 'text', text })
    },
  }

  /** 칸 안에서 그림의 자리 — 고르기 목록을 그 위에 맞춘다 */
  const selectArea = () => {
    const box = boxRef.current!.getBoundingClientRect()
    const p = pictureBox(imgRef.current!)
    return { left: p.left - box.left, top: p.top - box.top, width: p.width, height: p.height, boxHeight: box.height }
  }

  return (
    <div ref={boxRef} className={cn('relative min-h-0 flex-1 overflow-hidden', isFixed ? 'bg-(--surface-2)' : 'bg-white')} data-browser-page>
      <div
        className={cn('absolute inset-0 touch-none select-none', !isUsable && 'cursor-default')}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
        onContextMenu={(e) => isUsable && e.preventDefault()}
        onWheel={(e) => isUsable && hasFrame && send({ kind: 'wheel', ...at(e), dx: e.deltaX, dy: e.deltaY, modifiers: modifiersOf(e) })}
      >
        <img ref={imgRef} alt={t('browserView.screen')} draggable={false} className={cn('block size-full object-contain object-top', !hasFrame && 'invisible', !state && 'opacity-60 grayscale')} />
      </div>
      {/* 비밀번호 칸은 휴대폰 키보드가 배우거나 추천하지 않게 비밀번호 키보드로 */}
      {isUsable && (typing.kind === 'password' ? <input type="password" {...typeProps} /> : <textarea {...typeProps} />)}
      {isUsable && IS_TOUCH && (
        <Button type="button" size="icon" variant="secondary" aria-label={t('browserView.phone.keyboard')} className="absolute right-3 bottom-3 z-[5] size-11 rounded-full shadow-(--shadow-card)" onPointerDown={(e) => e.preventDefault()} onClick={() => setTyping({ kind: isKeyboardUp() ? null : (typing.kind ?? 'text') })}>
          <KeyboardIcon />
        </Button>
      )}
      {isUsable && select && <SelectList select={select} area={selectArea()} onClose={() => (setSelect(null), !IS_TOUCH && typeRef.current?.focus())} />}
      {state?.dialog && <PageDialog staffId={staffId} dialog={state.dialog} isUsable={canUse(state) && !isHeld} hasFocus={isMyTurn(state)} />}
      {children}
    </div>
  )
}

/** 페이지의 고르기 목록 — 숨긴 크롬은 목록 창을 그림에 담지 않아 앱이 그린다 */
function SelectList({ select, area, onClose }: { select: BrowserSelect; area: { left: number; top: number; width: number; height: number; boxHeight: number }; onClose: () => void }) {
  useBackLayer(true, onClose)
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = listRef.current
    const current = el?.querySelector<HTMLElement>('[aria-selected=true]') ?? el?.querySelector<HTMLElement>('[role=option]')
    current?.focus()
  }, [select])
  const pick = (i: number) => {
    void window.officeBrowser?.choose(select.staffId, i)
    onClose()
  }
  const handleKey = (e: KeyboardEvent) => {
    e.stopPropagation()
    if (e.key === 'Escape') return onClose()
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const options = [...(listRef.current?.querySelectorAll<HTMLElement>('[role=option]:not(:disabled)') ?? [])]
    options[Math.min(options.length - 1, Math.max(0, options.indexOf(document.activeElement as HTMLElement) + step))]?.focus()
  }
  // 아래 자리가 모자라면 위로 연다
  const isUp = select.y + select.height > 0.6
  const top = area.top + select.y * area.height
  const style: CSSProperties = { left: Math.max(0, area.left + select.x * area.width), minWidth: select.width * area.width, ...(isUp ? { bottom: area.boxHeight - top } : { top: top + select.height * area.height }) }
  return (
    <div ref={listRef} role="listbox" style={style} onKeyDown={handleKey} className="bg-popover text-popover-foreground absolute z-10 max-h-[40%] max-w-full overflow-y-auto rounded-(--r-in) p-1 text-sm shadow-(--shadow-dialog)">
      {select.options.map((o, i) => (
        <Button key={i} type="button" size="sm" variant="ghost" role="option" aria-selected={i === select.selected} disabled={o.isDisabled} onClick={() => pick(i)} className={cn('focus-visible:bg-fill block h-auto w-full truncate rounded-(--r-menu-item) px-3 py-1.5 text-left font-normal focus-visible:outline-none disabled:bg-transparent', i === select.selected ? 'font-semibold' : 'text-popover-foreground')}>
          {o.label || ' '}
        </Button>
      ))}
    </div>
  )
}

/** hasFocus: 대표가 만지다 뜬 창이면 바로 답하게. 직원이 쓰다 뜬 창은 대화 입력칸의 커서를 빼앗지 않는다 */
function PageDialog({ staffId, dialog, isUsable, hasFocus }: { staffId: string; dialog: NonNullable<BrowserViewState['dialog']>; isUsable: boolean; hasFocus: boolean }) {
  const [value, setValue] = useState(dialog.value)
  const answer = (isAccepted: boolean) => void window.officeBrowser?.dialog(staffId, isAccepted, dialog.type === 'prompt' ? value : undefined)
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-(--overlay-bg) p-4">
      <form
        role="alert"
        className="bg-popover text-popover-foreground flex w-full max-w-[340px] flex-col gap-3 rounded-(--r-card) p-5 shadow-(--shadow-dialog)"
        onSubmit={(e) => {
          e.preventDefault()
          answer(true)
        }}
      >
        <p className="text-muted-foreground text-xs">{t('browserView.dialog')}</p>
        <p className="max-h-40 overflow-y-auto text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">{dialog.type === 'beforeunload' ? t('browserView.dialog.leave') : dialog.message}</p>
        {dialog.type === 'prompt' && <Input aria-label={dialog.message} value={value} disabled={!isUsable} onChange={(e) => setValue(e.target.value)} />}
        {isUsable && (
          <div className="flex justify-end gap-2">
            {dialog.type !== 'alert' && (
              <Button type="button" size="sm" variant="secondary" onClick={() => answer(false)}>
                {t('browserView.dialog.cancel')}
              </Button>
            )}
            <Button type="submit" size="sm" autoFocus={hasFocus}>
              {t('browserView.dialog.ok')}
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}
