// 사무실 위에 떠 있는 창의 틀: 제목 줄을 끌어 옮기고, 가장자리를 끌어 크기를 바꾸고, 판 끝으로 끌면 반쪽에 붙는다.
// 기능 창(Office3dWindow)·직원 패널·브라우저·작은 창(ui/dialog)이 함께 쓴다. 끄는 동안은 칸만 바로 움직이고, 손을 떼면 자리를 적는다.
// 배치가 바뀌는 폭(breaks)을 넘을 때만 화면을 다시 그린다 — 끄는 중에도 배치가 바로 바뀌고, 매 걸음 그리지는 않는다
import { createContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react'
import { create } from 'zustand'
import { moveWindow, raiseWindow, seatWindow, setWindowFull, setWindowWide, useOfficeWindow, type WindowSize } from './officeWindow'
import { fitRect, maxRect, MIN_H, resizeRect, snapRect, snapSide, type Edge, type Rect, type Side, type Stage } from './windowRects'

const Z_BASE = 21
/** 이만큼 움직여야 끌기 — 제목 줄의 단추는 그대로 눌린다 */
const DRAG_FROM = 4
/** 제목 줄 안에서 끌기를 시작하지 않는 것 (스스로 끌거나 글을 고르는 것) */
const NO_DRAG = 'input, textarea, select, [role="tablist"], [role="radiogroup"], [role="menu"]'

/** 놓으면 붙을 반쪽 (끄는 동안만) */
const useSnap = create<{ side: Side | null }>(() => ({ side: null }))

const put = (el: HTMLElement, r: Rect) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` })

/** 폭이 몇 번째 배치에 드는지 */
export const bandOf = (w: number, breaks: readonly number[]) => breaks.filter((b) => w >= b).length

/** 끈 뒤에 단추가 눌린 것으로 치지 않게 바로 다음 누름 하나를 막는다 */
function eatClick() {
  const stop = (e: MouseEvent) => (e.stopPropagation(), e.preventDefault())
  window.addEventListener('click', stop, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', stop, true))
}

/** 끄는 동안 부른다. onMove는 처음 누른 곳에서 움직인 거리 */
function drag(e: ReactPointerEvent<HTMLElement>, from: number, onMove: (dx: number, dy: number, e: PointerEvent) => void, onEnd: (isCancelled: boolean) => void) {
  const handle = e.currentTarget
  const { pointerId, clientX, clientY } = e
  let isOn = false
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return
    const dx = ev.clientX - clientX
    const dy = ev.clientY - clientY
    if (!isOn) {
      if (Math.hypot(dx, dy) < from) return
      isOn = true
      handle.setPointerCapture(pointerId)
    }
    onMove(dx, dy, ev)
  }
  const end = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    if (!isOn) return
    eatClick()
    onEnd(ev.type === 'pointercancel')
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}

/** 모서리 손잡이는 둥근 모서리(r-card)에 잘리고도 잡힐 만큼 크게 */
const EDGES: { edge: Edge; className: string }[] = [
  { edge: 'l', className: 'inset-y-0 left-0 w-1.5 cursor-ew-resize' },
  { edge: 'r', className: 'inset-y-0 right-0 w-1.5 cursor-ew-resize' },
  { edge: 'b', className: 'inset-x-0 bottom-0 h-1.5 cursor-ns-resize' },
  { edge: 'bl', className: 'bottom-0 left-0 size-7 cursor-nesw-resize' },
  { edge: 'br', className: 'right-0 bottom-0 size-7 cursor-nwse-resize' },
]

/** 이 화면이 그려진 기능 창 번호 — 여기서 띄운 작은 창이 열려 있는 동안 그 창의 화면을 살려 둔다 */
export const WindowHost = createContext<number | null>(null)

/** 맨 위 작은 창이 '내 것이 아니다'며 막기만 한 Esc — 초점이 있는 창이 마저 받는다 (ui/dialog) */
export const passedEsc = new WeakSet<Event>()

/** 창 칸마다 붙이는 이름 — 딸린 판이 들어갈 창을 찾는다 (ui/dialog). 브라우저 칸은 웹 화면이 판을 가려 붙이지 않는다 */
export const WIN_KEY = 'data-win-key'
export const windowEl = (key: string) => document.querySelector<HTMLElement>(`[${WIN_KEY}="${CSS.escape(key)}"]`)

/** 마지막으로 누른 창과 그 때. 창 밖(사무실·아래 메뉴)을 눌렀으면 key가 null */
let pressed: { key: string | null; at: number } = { key: null, at: 0 }
/** 누르고 이만큼 안에 열린 것만 그 창에서 부른 것으로 본다 — 저절로 뜨는 창이 엉뚱한 창에 붙지 않게 */
const PRESS_MS = 5000
function notePress(e: Event) {
  const at = Date.now()
  const el = e.target instanceof Element ? e.target : null
  // 글 밖에서 누른 단축키, 창에서 띄운 메뉴를 고른 것은 그 창에서 이어진 일이다
  if (!el || (e.type === 'keydown' && el === document.body) || el.closest('[role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], [role="alertdialog"]')) return void (pressed = { ...pressed, at })
  pressed = { key: el.closest(`[${WIN_KEY}]`)?.getAttribute(WIN_KEY) ?? null, at }
}
/** 지금 여는 판이 딸릴 창 — 방금 누른, 아직 보이는 창 (없으면 null) */
export function pressedWindow(): string | null {
  const { key, at } = pressed
  return key !== null && Date.now() - at < PRESS_MS && useOfficeWindow.getState().order.includes(key) && windowEl(key) ? key : null
}

/** 창마다 끌기를 시작하는 함수 — 딸린 판의 머리를 끌어도 그 창이 따라온다 */
const bars = new Map<string, (e: ReactPointerEvent<HTMLElement>) => void>()
export const dragWindow = (key: string, e: ReactPointerEvent<HTMLElement>) => bars.get(key)?.(e)

export interface WindowFrame {
  ref: RefObject<HTMLElement | null>
  /** 창 칸에 붙인다 (isOn이 아니면 빈 값) */
  frame: { style?: CSSProperties; onPointerDownCapture?: () => void; [WIN_KEY]?: string }
  /** 끌어 옮길 제목 줄에 붙인다 */
  bar: { onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void; onDoubleClick?: (e: ReactMouseEvent<HTMLElement>) => void }
  /** 크기를 바꾸는 가장자리 — 창 칸 안 맨 뒤에 둔다 */
  edges: ReactNode
  /** 지금 폭 (아직 자리를 못 정했으면 0). 끄는 동안에는 breaks를 넘을 때만 바뀐다 */
  width: number
  /** 최대화 — 제목 줄을 두 번 누르거나 위로 끌어 바꾼다 */
  isWide: boolean
  isFull: boolean
}

const NO_BREAKS: readonly number[] = []

/** size: 작은 창(ui/dialog)의 처음 크기 — 자리를 기억하지 않는다. breaks: 배치가 바뀌는 폭 (이 폭보다 좁으면 다른 배치) */
export function useWindowFrame(key: string, { isOn = true, size, breaks = NO_BREAKS }: { isOn?: boolean; size?: WindowSize; breaks?: readonly number[] } = {}): WindowFrame {
  const ref = useRef<HTMLElement>(null)
  /** 끄는 중의 폭 (끌지 않으면 null) */
  const [dragW, setDragW] = useState<number | null>(null)
  const stage = useOfficeWindow((s) => s.stage)
  const saved = useOfficeWindow((s) => s.rects[key])
  const z = useOfficeWindow((s) => s.order.indexOf(key))
  const isLow = useOfficeWindow((s) => s.low.includes(key))
  const isFull = useOfficeWindow((s) => s.full === key)
  const isWide = useOfficeWindow((s) => s.wides.includes(key))
  useLayoutEffect(() => {
    if (isOn && stage && !saved) seatWindow(key, size)
  }, [isOn, key, stage, saved, size])
  const barRef = useRef<((e: ReactPointerEvent<HTMLElement>) => void) | null>(null)
  useEffect(() => {
    if (!isOn) return
    const start = (e: ReactPointerEvent<HTMLElement>) => barRef.current?.(e)
    bars.set(key, start)
    return () => void (bars.get(key) === start && bars.delete(key))
  }, [isOn, key])
  if (!isOn) return { ref, frame: {}, bar: {}, edges: null, width: 0, isWide: false, isFull: false }

  const rect = saved && stage ? fitRect(saved, stage) : null
  const zIndex = Z_BASE + Math.max(0, z)
  const isAuto = saved?.isAuto ?? false
  const max = isWide && stage ? maxRect(stage) : null
  const style: CSSProperties = isLow
    ? { display: 'none' }
    : isFull
    ? { left: 0, top: 0, width: stage?.w, height: stage?.h, zIndex }
    : max
    ? { left: max.x, top: max.y, width: max.w, height: max.h, zIndex }
    : rect && stage
      ? { left: rect.x, top: rect.y, width: rect.w, height: isAuto ? 'auto' : rect.h, maxHeight: isAuto ? Math.max(MIN_H, stage.h - stage.bottom - rect.y) : undefined, zIndex }
      : { visibility: 'hidden' }
  const width = isFull ? (stage?.w ?? 0) : (dragW ?? (max ?? rect)?.w ?? 0)
  /** 끄기의 공통: 손을 떼면 마지막 자리를 적고, 끊기면 처음 자리로. isTall: 높이를 바꾸는 끌기 */
  const track = (e: ReactPointerEvent<HTMLElement>, from: number, isTall: boolean, base: Rect | null, next: (r: Rect, dx: number, dy: number, ev: PointerEvent, s: Stage) => Rect) => {
    const el = ref.current
    if (e.button !== 0 || !el || !rect || !stage) return
    const start = base ?? (isAuto ? { ...rect, h: el.offsetHeight } : rect)
    const isStillAuto = isAuto && !isTall
    const place = (r: Rect) => {
      const { height, maxHeight } = el.style
      put(el, r)
      if (isStillAuto) Object.assign(el.style, { height, maxHeight })
      else el.style.maxHeight = ''
    }
    let last: Rect = start
    let band = bandOf(width, breaks)
    const show = (r: Rect) => {
      place(r)
      if (bandOf(r.w, breaks) === band) return
      band = bandOf(r.w, breaks)
      setDragW(r.w)
    }
    drag(
      e,
      from,
      (dx, dy, ev) => show((last = next(start, dx, dy, ev, stage))),
      (isCancelled) => {
        setDragW(null)
        const { side } = useSnap.getState()
        useSnap.setState({ side: null })
        if (isCancelled ? max !== null : side === 'top') {
          place(maxRect(stage))
          return setWindowWide(key, true)
        }
        const to = isCancelled ? start : side ? snapRect(side, stage) : last
        // 값이 그대로면 화면이 다시 그려지지 않아 끌던 자리에 남는다 — 칸도 같이 맞춘다
        place(to)
        setWindowWide(key, false)
        if (!isCancelled) moveWindow(key, { ...to, isAuto: isStillAuto && !side }, size === undefined)
      },
    )
  }
  const handleBar = (e: ReactPointerEvent<HTMLElement>) => {
    if (isFull || (e.target instanceof Element && e.target.closest(NO_DRAG))) return
    const left = ref.current?.offsetParent?.getBoundingClientRect().left ?? 0
    const top = document.querySelector('.app-top')?.getBoundingClientRect().bottom ?? 0
    // 최대화한 창을 끌어 내리면 원래 크기로 돌아와 잡은 곳을 따라온다
    const px = e.clientX - left
    const base = max && rect ? { ...rect, x: px - (px / max.w) * rect.w, y: 0 } : null
    track(e, DRAG_FROM, false, base, (r, dx, dy, ev, s) => {
      useSnap.setState({ side: isAuto && ev.clientY - top <= 8 ? null : snapSide(ev.clientX - left, ev.clientY - top, s) })
      return fitRect({ ...r, x: r.x + dx, y: r.y + dy }, s)
    })
  }
  barRef.current = handleBar
  return {
    ref,
    frame: { [WIN_KEY]: key, style, onPointerDownCapture: () => raiseWindow(key) },
    bar: {
      onPointerDown: handleBar,
      onDoubleClick: (e) => {
        if (isAuto || (e.target instanceof Element && e.target.closest(`button, a, ${NO_DRAG}`))) return
        if (isFull) setWindowFull(key, false)
        else setWindowWide(key, !isWide)
      },
    },
    isWide,
    isFull,
    edges: !isWide && !isFull && EDGES.map(({ edge, className }) => <div key={edge} aria-hidden data-edge={edge} className={`hover:bg-primary/30 absolute z-30 touch-none ${className}`} onPointerDown={(e) => (e.preventDefault(), track(e, 0, edge.includes('b'), null, (r, dx, dy, _ev, s) => resizeRect(r, edge, dx, dy, s)))} />),
    width,
  }
}

/** 끄는 동안 붙을 자리를 비춘다 */
export function SnapGhost() {
  const side = useSnap((s) => s.side)
  const stage = useOfficeWindow((s) => s.stage)
  if (!side || !stage) return null
  const r = snapRect(side, stage)
  return <div aria-hidden className="border-primary bg-primary/20 pointer-events-none absolute z-20 rounded-(--r-card) border-2" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />
}

const EDGE_GAP = 8
/** 창이 떠 있을 판을 잰다 — 창 맨 윗줄 바로 아래부터 (사무실 위 단추 줄은 창이 덮는다, 01-02 대표) */
function measureStage(body: HTMLElement): Stage {
  const box = body.getBoundingClientRect()
  const top = document.querySelector('.app-top')?.getBoundingClientRect().bottom ?? box.top
  const dock = body.querySelector('[data-tour="office-dock"]')?.getBoundingClientRect()
  return { w: Math.round(box.width), h: Math.round(box.bottom - top), top: EDGE_GAP, bottom: dock?.height ? Math.round(box.bottom - dock.top) + EDGE_GAP : EDGE_GAP }
}
export function useStage(isOn: boolean) {
  useEffect(() => {
    if (!isOn) return
    window.addEventListener('pointerdown', notePress, true)
    window.addEventListener('keydown', notePress, true)
    return () => {
      window.removeEventListener('pointerdown', notePress, true)
      window.removeEventListener('keydown', notePress, true)
      pressed = { key: null, at: 0 }
    }
  }, [isOn])
  useEffect(() => {
    const body = document.querySelector<HTMLElement>('.app-body')
    if (!isOn || !body) return
    const measure = () => {
      const next = measureStage(body)
      const now = useOfficeWindow.getState().stage
      if (!now || (Object.keys(next) as (keyof Stage)[]).some((k) => now[k] !== next[k])) useOfficeWindow.setState({ stage: next })
    }
    const sizes = new ResizeObserver(measure)
    /** 아래 메뉴는 나중에 생기고 없어진다 */
    const watch = () => {
      sizes.disconnect()
      for (const el of [body, body.querySelector('[data-tour="office-dock"]')]) if (el) sizes.observe(el)
      measure()
    }
    watch()
    const parts = new MutationObserver(watch)
    parts.observe(body, { childList: true })
    // 사무실 화면은 늦게 불러와 아래 메뉴가 더 안쪽에 나중에 생긴다
    const late = setTimeout(watch, 1500)
    return () => {
      sizes.disconnect()
      parts.disconnect()
      clearTimeout(late)
      useOfficeWindow.setState({ stage: null })
    }
  }, [isOn])
}
