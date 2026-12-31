import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { t } from '@shared/i18n'

// 직원 패널 (시안 report/a/staff-panel.js, ux10 10번 통일안): 머리(얼굴 48·이름·직무·상태·[＋][⋯][✕]) → 상태 띠(결재·진행) → 알약 탭 3개(대화·결재·정보) → 내용 → 입력줄.
// 직원 종류(고용·외부·빠른 대화)·패널 폭·기기와 상관없이 같은 순서·모양. 자리는 본문 오른쪽에 붙는 칸(끌어서 폭 조절), 자리가 모자라면 본문 위에 겹친다

const PANEL_WIDTH_KEY = 'office:staffPanelWidth'
const DEFAULT_PANEL_WIDTH = 400
const MIN_PANEL_WIDTH = 340
const MAX_PANEL_WIDTH = 1040
/** 패널 옆 본문(가운데 화면)은 이보다 좁아지면 안 된다 — 방 목록·표·검색칸이 서로 겹치지 않는 폭 (12-07 대표 4번) */
const BODY_MIN_WIDTH = 560
/** 3D 사무실은 좁아지면 모바일 사무실 배치로 바뀌므로(Office3dView NARROW_WIDTH) 휴대폰 폭까지 줄여도 된다 */
const OFFICE_MIN_WIDTH = 360
/** 겹침 모드에서 왼쪽에 남기는 여백 — compact:max-w-[calc(100%-3rem)]과 같게 */
const OVERLAY_GAP = 48

/** 패널이 본문 옆에 차지할 수 있는 폭: 창폭 − 메뉴판(오른쪽 가장자리까지) − 본문 최소. 메뉴판이 없는 폰 배치는 0으로 본다 */
function panelRoom() {
  const side = document.querySelector<HTMLElement>('.sidebar')
  const sidebarRight = side ? side.getBoundingClientRect().right : 0
  return window.innerWidth - sidebarRight - (document.querySelector('[data-office3d]') ? OFFICE_MIN_WIDTH : BODY_MIN_WIDTH)
}

/** 자리가 패널 최소 폭(340)보다 좁으면 옆에 둘 수 없다 → 본문 위에 겹친다 (index.css compact: 변형, <html data-panel-overlay>) */
const isOverlayRoom = (room: number) => room < MIN_PANEL_WIDTH

// 가운데 화면이 본문 최소 폭 아래로 눌리지 않게 자른다 — 창 크기가 바뀔 때마다 다시(usePanelFit). 겹칠 때는 창 폭 안에서만
function clampPanelWidth(width: number, room = panelRoom()) {
  const cap = isOverlayRoom(room) ? window.innerWidth - OVERLAY_GAP : room
  return Math.round(Math.min(Math.max(width, MIN_PANEL_WIDTH), MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, cap)))
}

// 패널 폭도 이 기기에서만 기억한다 (못 읽으면 기본 폭) — 사람이 고른 폭 그대로 두고, 창에 맞춰 자르는 건 보일 때(usePanelFit)
export function readPanelWidth() {
  try {
    const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY))
    return saved > 0 ? Math.round(Math.min(Math.max(saved, MIN_PANEL_WIDTH), MAX_PANEL_WIDTH)) : DEFAULT_PANEL_WIDTH
  } catch {
    return DEFAULT_PANEL_WIDTH
  }
}

/**
 * 창 크기가 바뀔 때마다 패널 자리를 다시 재서 보이는 폭과 겹침 여부를 돌려준다.
 * 자리가 모자라면(본문 560 미달) <html data-panel-overlay>를 붙여 compact: 변형(좁은 창과 같은 겹침)을 켠다 — 패널이 닫혀 있으면 떼어 둔다
 */
export function usePanelFit(width: number, isOpen: boolean) {
  const [room, setRoom] = useState(panelRoom)
  useEffect(() => {
    // 메뉴판 폭은 창 폭 구간(1024·1400)에 따라 바뀌므로 창 크기 변화만 보면 된다. 처음엔 메뉴판이 아직 안 그려졌을 수 있어 한 번 더 잰다
    const measure = () => setRoom(panelRoom())
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const isOverlay = isOpen && isOverlayRoom(room)
  useEffect(() => {
    if (!isOverlay) return
    document.documentElement.dataset.panelOverlay = ''
    return () => {
      delete document.documentElement.dataset.panelOverlay
    }
  }, [isOverlay])
  return { shown: clampPanelWidth(width, room), isOverlay }
}

export function writePanelWidth(width: number) {
  try {
    localStorage.setItem(PANEL_WIDTH_KEY, String(width))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}

interface ResizeHandleProps {
  width: number
  onResize: (width: number) => void
  /** 손을 뗐을 때의 폭을 적어 둔다 — 안 주면 직원 패널 폭 */
  onSave?: (width: number) => void
  /** 두 번 누르면 돌아갈 폭 */
  defaultWidth?: number
}

/** 패널 왼쪽 가장자리를 끌어 폭을 바꾼다. 더블클릭하면 기본 폭으로 (직원 패널·3D 사무실의 기능 칸이 함께 쓴다) */
export function ResizeHandle({ width, onResize, onSave = writePanelWidth, defaultWidth = DEFAULT_PANEL_WIDTH }: ResizeHandleProps) {
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    let latest = width
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    // 끄는 동안 창 크기는 안 바뀌니 자리는 한 번만 잰다
    const room = panelRoom()
    const handleMove = (ev: PointerEvent) => {
      latest = clampPanelWidth(startWidth + startX - ev.clientX, room)
      onResize(latest)
    }
    const handleUp = () => {
      handle.removeEventListener('pointermove', handleMove)
      handle.removeEventListener('pointerup', handleUp)
      handle.removeEventListener('pointercancel', handleUp)
      onSave(latest)
    }
    handle.addEventListener('pointermove', handleMove)
    handle.addEventListener('pointerup', handleUp)
    handle.addEventListener('pointercancel', handleUp)
  }
  const handleDoubleClick = () => {
    onResize(defaultWidth)
    onSave(defaultWidth)
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('staffPanel.resize.label')}
      title={t('staffPanel.resize.title')}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      className="hover:bg-primary/40 active:bg-primary/60 phone:hidden absolute inset-y-0 left-0 z-10 w-1.5 cursor-col-resize transition-colors"
    />
  )
}
