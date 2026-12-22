import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { BrowserInput, BrowserSelect, BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useBackLayer } from '@/mobile/backStack'
import { keyInput, modifiersOf } from './keys'

// 중계 화면: 그림을 그리고, 대표 차례일 때만 누르기·글자를 크롬에 보낸다. 그림은 이 화면에만 있고 저장하지 않는다

const BUTTONS = ['left', 'middle', 'right'] as const
const IS_MAC = window.office?.platform === 'darwin'

/** 칸 크기를 재서 중계를 켠다. 보지 않으면 멈춘다 */
function useWatch(staffId: string, isOn: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !isOn) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const watch = () => {
      const { clientWidth: width, clientHeight: height } = el
      if (width > 0 && height > 0) void window.officeBrowser?.watch(staffId, { width, height, scale: window.devicePixelRatio })
    }
    watch()
    // 너비를 끄는 동안에는 기다렸다가 한 번만 페이지 크기를 바꾼다
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(watch, 200)
    })
    ro.observe(el)
    const off = window.officeWindow?.onShown((isShown) => (isShown ? watch() : void window.officeBrowser?.watch(null)))
    return () => {
      clearTimeout(timer)
      ro.disconnect()
      off?.()
      void window.officeBrowser?.watch(null)
    }
  }, [staffId, isOn])
  return ref
}

export function PageView({ staffId, state, onFrame, children }: { staffId: string; state: BrowserViewState | undefined; onFrame: () => void; children?: ReactNode }) {
  const isInside = state?.place === 'inside'
  const isMine = isInside && state.owner === 'user'
  const boxRef = useWatch(staffId, Boolean(isInside && state.status === 'live'))
  const imgRef = useRef<HTMLImageElement>(null)
  const typeRef = useRef<HTMLTextAreaElement>(null)
  const [hasFrame, setHasFrame] = useState(false)
  const [select, setSelect] = useState<BrowserSelect | null>(null)
  const move = useRef<{ raf: number; input: BrowserInput | null }>({ raf: 0, input: null })
  const send = (input: BrowserInput) => window.officeBrowser?.input(staffId, input)

  const latestOnFrame = useRef(onFrame)
  latestOnFrame.current = onFrame
  useEffect(() => {
    const offFrame = window.officeBrowser?.onFrame((f) => {
      if (f.staffId !== staffId || !imgRef.current) return
      imgRef.current.src = `data:image/jpeg;base64,${f.data}`
      setHasFrame(true)
      latestOnFrame.current()
    })
    const offSelect = window.officeBrowser?.onSelect((s) => s.staffId === staffId && setSelect(s))
    return () => {
      offFrame?.()
      offSelect?.()
    }
  }, [staffId])
  useEffect(() => {
    if (!isMine) setSelect(null)
    else typeRef.current?.focus()
  }, [isMine])
  useEffect(() => () => cancelAnimationFrame(move.current.raf), [])

  /** 그림 안 비율 자리 */
  const at = (e: { clientX: number; clientY: number }) => {
    const r = imgRef.current!.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }
  const mouse = (e: PointerEvent, type: 'move' | 'down' | 'up'): BrowserInput => ({ kind: 'mouse', type, ...at(e), button: type === 'move' ? 'none' : (BUTTONS[e.button] ?? 'none'), buttons: e.buttons, clicks: type === 'move' ? 0 : clicks.current.n, modifiers: modifiersOf(e) })
  /** 두 번·세 번 누르기 세기 (pointer 이벤트에는 횟수가 없다) */
  const clicks = useRef({ n: 0, at: 0, x: 0, y: 0 })
  const flushMove = () => {
    cancelAnimationFrame(move.current.raf)
    move.current.raf = 0
    if (move.current.input) send(move.current.input)
    move.current.input = null
  }
  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isMine || !hasFrame) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setSelect(null)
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
    if (!isMine || !hasFrame) return
    move.current.input = mouse(e, 'move')
    if (!move.current.raf) move.current.raf = requestAnimationFrame(flushMove)
  }
  const handleUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!isMine || !hasFrame) return
    flushMove()
    send(mouse(e, 'up'))
  }
  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 이 칸의 키는 페이지 것이다 — 앱의 Esc·단축키가 함께 먹지 않게
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const type = e.type === 'keyup' ? 'up' : 'down'
    const key = e.key.toLowerCase()
    if (IS_MAC ? e.metaKey : e.ctrlKey) {
      if (key === 'v') return // 아래 onPaste가 받는다
      if (type === 'down' && (key === 'c' || key === 'x')) void window.officeBrowser?.copy(staffId)
      if (key === 'c') return e.preventDefault()
    }
    e.preventDefault()
    send(keyInput(e.nativeEvent, type, IS_MAC))
  }

  return (
    <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden bg-white" data-browser-page>
      <div
        className={cn('absolute inset-0 touch-none select-none', !isMine && 'cursor-default')}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onContextMenu={(e) => isMine && e.preventDefault()}
        onWheel={(e) => isMine && hasFrame && send({ kind: 'wheel', ...at(e), dx: e.deltaX, dy: e.deltaY, modifiers: modifiersOf(e) })}
      >
        <img ref={imgRef} alt={t('browserView.screen')} draggable={false} className={cn('block h-auto w-full', !hasFrame && 'invisible', !state && 'opacity-60 grayscale')} />
      </div>
      {isMine && (
        <textarea
          ref={typeRef}
          aria-label={t('browserView.input')}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="pointer-events-none absolute top-0 left-0 h-5 w-px resize-none border-0 p-0 opacity-0 outline-none"
          onKeyDown={handleKey}
          onKeyUp={handleKey}
          onCompositionUpdate={(e) => send({ kind: 'compose', text: e.data })}
          onCompositionEnd={(e) => {
            send({ kind: 'text', text: e.data })
            e.currentTarget.value = ''
          }}
          onInput={(e) => {
            const { inputType, data, isComposing } = e.nativeEvent as InputEvent
            if (isComposing) return
            // 키로 못 받은 글자(조합 끝의 빈칸·이모지 고르기) — 조합 글은 위에서 이미 보냈다
            if (inputType === 'insertText' && data) send({ kind: 'text', text: data })
            e.currentTarget.value = ''
          }}
          onPaste={(e) => {
            e.preventDefault()
            const text = e.clipboardData.getData('text/plain')
            if (text) send({ kind: 'text', text })
          }}
        />
      )}
      {isMine && select && <SelectList select={select} onClose={() => (setSelect(null), typeRef.current?.focus())} />}
      {state?.dialog && <PageDialog staffId={staffId} dialog={state.dialog} isMine={isMine} />}
      {children}
    </div>
  )
}

/** 페이지의 고르기 목록 — 숨긴 크롬은 목록 창을 그림에 담지 않아 앱이 그린다 */
function SelectList({ select, onClose }: { select: BrowserSelect; onClose: () => void }) {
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
  const style: CSSProperties = { left: `${Math.max(0, select.x) * 100}%`, minWidth: `${select.width * 100}%`, ...(isUp ? { bottom: `${(1 - select.y) * 100}%` } : { top: `${(select.y + select.height) * 100}%` }) }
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

function PageDialog({ staffId, dialog, isMine }: { staffId: string; dialog: NonNullable<BrowserViewState['dialog']>; isMine: boolean }) {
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
        {dialog.type === 'prompt' && <Input aria-label={dialog.message} value={value} disabled={!isMine} onChange={(e) => setValue(e.target.value)} />}
        {isMine && (
          <div className="flex justify-end gap-2">
            {dialog.type !== 'alert' && (
              <Button type="button" size="sm" variant="secondary" onClick={() => answer(false)}>
                {t('browserView.dialog.cancel')}
              </Button>
            )}
            <Button type="submit" size="sm" autoFocus>
              {t('browserView.dialog.ok')}
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}
