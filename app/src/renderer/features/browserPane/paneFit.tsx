import { useLayoutEffect, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { t } from '@shared/i18n'

// 브라우저 칸 자리: 본문(대화) 오른쪽에 나란히. 직원 패널까지 열려 자리가 모자라거나 창이 좁으면 본문을 덮는다 (접기로 돌아간다)

const RATIO_KEY = 'office:browserPaneRatio'
const DEFAULT_RATIO = 0.58
/** 나란히 둘 때 대화·브라우저가 이보다 좁아지면 안 된다 */
const MIN_CHAT = 480
const MIN_PANE = 400

export interface PaneFit {
  /** 본문 자리의 왼쪽 끝 (.app-body 기준)과 폭 */
  left: number
  room: number
  canSplit: boolean
}

/** 칸 폭 = 본문 자리 × 비율, 양쪽 최소 폭 안에서 */
export const paneWidth = (room: number, ratio: number) => Math.round(Math.min(room - MIN_CHAT, Math.max(MIN_PANE, room * ratio)))

export function readRatio() {
  try {
    const saved = Number(localStorage.getItem(RATIO_KEY))
    return saved > 0 && saved < 1 ? saved : DEFAULT_RATIO
  } catch {
    return DEFAULT_RATIO
  }
}

function writeRatio(ratio: number) {
  try {
    localStorage.setItem(RATIO_KEY, String(ratio))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

/** 본문이 쓸 수 있는 자리를 잰다 — 창 크기·메뉴판·직원 패널이 바뀔 때마다 */
export function usePaneFit(): PaneFit | null {
  const [fit, setFit] = useState<PaneFit | null>(null)
  useLayoutEffect(() => {
    const main = document.querySelector<HTMLElement>('.app-body > main')
    const body = main?.parentElement
    if (!main || !body) {
      // 폰 틀: 나란히 둘 본문이 없다 — 화면 전체
      const root = document.documentElement
      const ro = new ResizeObserver(() => setFit({ left: 0, room: root.clientWidth, canSplit: false }))
      ro.observe(root)
      return () => ro.disconnect()
    }
    const measure = () => {
      const box = body.getBoundingClientRect()
      const left = main.getBoundingClientRect().left - box.left
      // 직원 패널이 본문 위에 겹쳐 뜰 때는 자리를 차지하지 않는다
      const panel = body.querySelector<HTMLElement>('[data-staff-panel]') ?? body.querySelector<HTMLElement>('[data-office-window]')
      const right = panel && getComputedStyle(panel).position !== 'absolute' ? panel.getBoundingClientRect().left - box.left : box.width
      const room = Math.round(right - left)
      setFit((f) => (f && f.left === left && f.room === room ? f : { left, room, canSplit: room >= MIN_CHAT + MIN_PANE }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(main)
    ro.observe(body)
    return () => ro.disconnect()
  }, [])
  return fit
}

/** 브라우저 판 왼쪽 가장자리 손잡이: 끌거나 ←→ 키로 폭을 바꾸고, 두 번 누르면 처음 폭으로 */
export function PaneHandle({ room, ratio, onRatio }: { room: number; ratio: number; onRatio: (ratio: number) => void }) {
  const set = (width: number) => {
    const next = paneWidth(room, width / room) / room
    onRatio(next)
    return next
  }
  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const handle = e.currentTarget
    const startX = e.clientX
    const start = paneWidth(room, ratio)
    let latest = ratio
    handle.setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      latest = set(start + startX - ev.clientX)
    }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('lostpointercapture', up)
      writeRatio(latest)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('lostpointercapture', up)
  }
  const handleKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0
    if (!step) return
    e.preventDefault()
    writeRatio(set(paneWidth(room, ratio) + step))
  }
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={t('browserView.resize')}
      aria-valuenow={Math.round(ratio * 100)}
      title={t('browserView.resize')}
      onPointerDown={handleDown}
      onKeyDown={handleKey}
      onDoubleClick={() => (onRatio(DEFAULT_RATIO), writeRatio(DEFAULT_RATIO))}
      className="group z-10 -mr-3 flex w-3 shrink-0 cursor-col-resize touch-none items-center pl-px outline-none"
    >
      <span className="bg-(--text-3)/45 group-hover:bg-primary/60 group-focus-visible:bg-primary group-active:bg-primary h-9 w-1 rounded-full transition-colors" />
    </div>
  )
}
