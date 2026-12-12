import { createContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, MessageSquareIcon, MinusIcon, PlusIcon, XIcon } from 'lucide-react'
import { create } from 'zustand'
import { cn } from '@/lib/utils'
import { keyName } from '@/lib/keyName'
import { attachmentUrl, type Attachment } from '@shared/types'
import { t } from '@shared/i18n'
import { IS_REMOTE_SCREEN } from '@/shell'
import { reindexViewer } from './viewerList'

// 사진 크게 보기 (12-06 4단계 A안: 어두운 바탕 가운데 사진 + 아래 도구, 5단계: 같은 방 사진 이전·다음 + 원래 메시지로 가기).
// 대화 말풍선·직원 패널·결과물 상세·방 사진함이 모두 이 창 하나를 연다 (openImageViewer). 그리는 곳은 App의 ImageViewerHost 하나

export interface ViewerItem {
  attachment: Attachment
  /** 사진 아래 작은 글 — 보낸 사람 · 날짜 */
  meta?: string
  /** 이 사진이 올라온 메시지 — '원래 메시지로 가기'에 쓴다 */
  messageId?: number
}

interface ViewerState {
  items: ViewerItem[]
  index: number
  /** 머리 둘째 줄 — 방 이름 등 */
  place?: string
  onGoto?: (item: ViewerItem) => void
  /** 연 목록 (대화방 등) — 열어 둔 채 그 목록이 바뀌면 따라간다 (syncImageViewer) */
  listId?: string
  /** 아직 안 불러온 이전 대화가 있다 — 첫 사진 가까이 가면 loadOlder로 더 불러온다 */
  hasOlder?: boolean
  loadOlder?: () => void
  /** 막 열었을 때만: 누른 작은 사진의 화면 자리 — 거기서 커지며 열린다 (29절 18번). 첫 그림을 그리면 비운다 */
  entry: { from: DOMRect | null } | null
  open(items: ViewerItem[], index: number, opts?: ViewerOpts): void
  move(delta: number): void
  close(): void
}

/** 누른 작은 사진: 화면에 보이는 같은 사진(data-attach-id) 중 첫째 */
const thumbRectOf = (attachmentId: string): DOMRect | null => {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-attach-id="${CSS.escape(attachmentId)}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return r
  }
  return null
}

const useViewer = create<ViewerState>((set) => ({
  items: [],
  index: 0,
  entry: null,
  open: (items, index, opts) => {
    const i = Math.max(0, Math.min(items.length - 1, index))
    set({ items, index: i, place: opts?.place, onGoto: opts?.onGoto, listId: opts?.listId, hasOlder: opts?.hasOlder, loadOlder: opts?.loadOlder, entry: { from: thumbRectOf(items[i].attachment.id) } })
  },
  move: (delta) => set((s) => ({ index: Math.max(0, Math.min(s.items.length - 1, s.index + delta)) })),
  close: () => set({ items: [], index: 0, place: undefined, onGoto: undefined, listId: undefined, hasOlder: undefined, loadOlder: undefined, entry: null }),
}))

type ViewerOpts = Omit<ViewerList, 'items'>

export const openImageViewer = (items: ViewerItem[], index = 0, opts?: ViewerOpts) => {
  if (items.length) useViewer.getState().open(items, index, opts)
}

/** 사진 목록을 가진 곳(대화방·직원 대화): 그 안의 사진을 누르면 이 목록 안에서 이전·다음으로 넘긴다 */
export interface ViewerList {
  items: ViewerItem[]
  place?: string
  onGoto?: (item: ViewerItem) => void
  /** 이 목록의 이름표 (예: 방) — 있으면 열어 둔 창이 목록 변화를 따라간다 */
  listId?: string
  hasOlder?: boolean
  loadOlder?: () => void
}
export const ViewerListContext = createContext<ViewerList | null>(null)

/** 이 목록으로 연 창이 떠 있으면 새 목록으로 바꾸고 보던 사진에 머문다 (이전 대화를 더 불러와 앞에 사진이 붙을 때 — #24) */
export function syncImageViewer(list: ViewerList) {
  const s = useViewer.getState()
  if (!list.listId || s.listId !== list.listId || !s.items.length) return
  const at = reindexViewer(list.items, s.items[s.index])
  if (at < 0) return
  useViewer.setState({ items: list.items, index: at, onGoto: list.onGoto, hasOlder: list.hasOlder, loadOlder: list.loadOlder })
}

/** 원래 메시지로 가기 (말풍선 id가 없는 곳 — 직원 대화): 그 사진 썸네일(data-attach-id)로 스크롤하고 잠깐 테두리로 강조 */
export function flashAttachment(root: ParentNode | null | undefined, attachmentId: string) {
  const el = root?.querySelector<HTMLElement>(`[data-attach-id="${CSS.escape(attachmentId)}"]`)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.classList.add('ring-primary', 'ring-2', 'ring-offset-2')
  setTimeout(() => el.classList.remove('ring-primary', 'ring-2', 'ring-offset-2'), 1600)
}

const ZOOM_STEP = 1.25
const ZOOM_MAX = 8
/** 화면 맞춤보다 이만큼 더 작게까지만 */
const ZOOM_MIN_RATIO = 0.5
/** 한 손가락으로 이만큼 옆으로 밀면 이전·다음 (맞춤 크기일 때) */
const SWIPE_PX = 60

type View = { scale: number; x: number; y: number }

export function ImageViewerHost() {
  const { items, index } = useViewer()
  if (!items.length) return null
  return createPortal(<Viewer key={`${items[index].attachment.id}-${items[index].messageId ?? ''}`} />, document.body)
}

function Viewer() {
  const { items, index, place, onGoto, hasOlder, loadOlder, move, close } = useViewer()
  const item = items[index]
  const a = item.attachment
  const stageRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null)
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [view, setView] = useState<View | null>(null)
  // 막 열었으면(넘겨 온 게 아니면) 바탕은 서서히, 사진은 누른 작은 사진 자리에서 커진다
  const [entry] = useState(() => useViewer.getState().entry)
  useEffect(() => useViewer.setState({ entry: null }), [])
  const growRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    const wrap = growRef.current
    const img = imgRef.current
    if (!natural || !entry?.from || !wrap || !img) return
    const to = img.getBoundingClientRect()
    const from = entry.from
    if (!to.width) return
    wrap.style.setProperty('--mo-from-x', `${from.left + from.width / 2 - (to.left + to.width / 2)}px`)
    wrap.style.setProperty('--mo-from-y', `${from.top + from.height / 2 - (to.top + to.height / 2)}px`)
    wrap.style.setProperty('--mo-from-s', String(Math.min(1, from.width / to.width)))
    wrap.style.transformOrigin = `${to.left + to.width / 2 - wrap.getBoundingClientRect().left}px ${to.top + to.height / 2 - wrap.getBoundingClientRect().top}px`
    wrap.classList.add('mo-image')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 사진 크기를 처음 알았을 때 한 번
  }, [natural])
  const hasMany = items.length > 1 || Boolean(hasOlder)
  // 맨 앞 가까이 오면 이전 대화를 더 불러와 앞 사진을 이어 붙인다 (스크롤하지 않아도 끝까지 넘겨 보게)
  useEffect(() => {
    if (index <= 1 && hasOlder) loadOlder?.()
  }, [index, hasOlder, loadOlder])
  const canGoto = Boolean(onGoto && item.messageId != null)

  // 사진 칸은 창 전체 — 머리·아래 도구는 그 위에 떠 있다 (바탕 띠로 가리지 않음, 12-11 대표).
  // 맞춤 크기·가운데는 두 막대 사이(growRef)로 잡고, 확대하면 막대 뒤로도 보인다
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [insets, setInsets] = useState({ top: 0, bottom: 0 })
  useLayoutEffect(() => {
    const el = growRef.current
    const top = topRef.current
    const bottom = bottomRef.current
    if (!el || !top || !bottom) return
    const read = () => {
      setInsets({ top: top.offsetHeight, bottom: bottom.offsetHeight })
      setBox({ w: el.clientWidth, h: el.clientHeight })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    ro.observe(top)
    ro.observe(bottom)
    return () => ro.disconnect()
  }, [])
  const fit = natural && box.w ? Math.min(1, (box.w - 32) / natural.w, (box.h - 32) / natural.h) : 1
  const cur: View = view ?? { scale: fit, x: 0, y: 0 }
  const isFit = !view
  const zoomTo = (scale: number, at?: { x: number; y: number }) => {
    const s = Math.max(fit * ZOOM_MIN_RATIO, Math.min(ZOOM_MAX, scale))
    // 가리킨 곳(at: 칸 가운데 기준)이 그 자리에 머물게
    const k = s / cur.scale
    const x = at ? at.x - (at.x - cur.x) * k : cur.x * k
    const y = at ? at.y - (at.y - cur.y) * k : cur.y * k
    setView(Math.abs(s - fit) < 0.001 ? null : { scale: s, x, y })
  }

  // 열 때 닫기에 초점, 닫으면 원래 자리로 (키보드 사용자)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => before?.focus?.()
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyName(e)
      if (k === 'Escape') close()
      else if (k === 'ArrowLeft') move(-1)
      else if (k === 'ArrowRight') move(1)
      else if (k === '+' || k === '=') zoomTo(cur.scale * ZOOM_STEP)
      else if (k === '-') zoomTo(cur.scale / ZOOM_STEP)
      else if (k === '0') setView(null)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // 끌기·두 손가락 확대·밀어서 넘기기
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ startX: number; startY: number; view: View; dist?: number; moved: boolean } | null>(null)
  const center = (e: { clientX: number; clientY: number }) => {
    const r = growRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
  }
  const onPointerDown = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    gesture.current = { startX: e.clientX, startY: e.clientY, view: cur, dist: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : undefined, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    const g = gesture.current
    if (!g || !pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    if (pts.length === 2 && g.dist) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      const mid = center({ clientX: (pts[0].x + pts[1].x) / 2, clientY: (pts[0].y + pts[1].y) / 2 })
      const s = Math.max(fit * ZOOM_MIN_RATIO, Math.min(ZOOM_MAX, (g.view.scale * d) / g.dist))
      const k = s / g.view.scale
      setView({ scale: s, x: mid.x - (mid.x - g.view.x) * k, y: mid.y - (mid.y - g.view.y) * k })
      g.moved = true
      return
    }
    const dx = e.clientX - g.startX
    const dy = e.clientY - g.startY
    if (Math.hypot(dx, dy) > 4) g.moved = true
    if (!isFit) setView({ scale: g.view.scale, x: g.view.x + dx, y: g.view.y + dy })
  }
  const onPointerUp = (e: ReactPointerEvent) => {
    const g = gesture.current
    pointers.current.delete(e.pointerId)
    if (pointers.current.size > 0) return
    gesture.current = null
    if (!g) return
    const dx = e.clientX - g.startX
    if (isFit && hasMany && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - g.startY)) move(dx < 0 ? 1 : -1)
    // 사진 밖 어두운 곳을 그냥 누르면 닫는다 (사진 위·끌기·확대 중엔 아님)
    else if (!g.moved && isFit && e.target === e.currentTarget) close()
  }
  const onWheel = (e: ReactWheelEvent) => {
    // 트랙패드 두 손가락 벌리기는 ctrlKey 휠로 온다 — 휠·벌리기 모두 가리킨 곳을 기준으로 확대
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025))
    zoomTo(cur.scale * k, center(e))
  }

  const percent = Math.round(cur.scale * 100)
  const tool = 'focus-ring inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-white/90 hover:bg-white/12 disabled:opacity-35 disabled:hover:bg-transparent phone:min-h-12 phone:text-sm'
  // 사진 위에 뜬 버튼·도구 막대는 바텀시트 어둠 값 유리 (.lg-viewer, 112절)
  const floatGlass = 'glass-field lg-dark lg-viewer'
  const round = cn(floatGlass, 'focus-ring inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white phone:size-12')
  return (
    <div role="dialog" aria-modal="true" aria-label={t('viewer.label')} className={cn('viewer fixed inset-0 z-[110] bg-[#0d0f14]/95 text-white', entry && 'mo-viewer')}>
      {/* 사진 칸: 휠·두 손가락으로 확대, 끌어서 옮기기, 맞춤 크기에선 옆으로 밀어 넘기기 */}
      <div ref={stageRef} className="absolute inset-0 touch-none overflow-hidden select-none" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onWheel={onWheel} onDoubleClick={(e) => (isFit ? zoomTo(Math.max(1, fit * 2), center(e)) : setView(null))}>
        {/* 두 막대 사이 칸 — 맞춤 크기·가운데 기준이자 열 때 커지는 움직임만 맡는다 (누르기는 사진만 받는다 — 빈 곳 누르면 닫기는 그대로) */}
        <div ref={growRef} className="pointer-events-none absolute inset-x-0" style={{ top: insets.top, bottom: insets.bottom }}>
        <img
          ref={imgRef}
          src={attachmentUrl(a)}
          alt={a.name}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className={cn('pointer-events-auto absolute top-1/2 left-1/2 max-w-none rounded-sm shadow-[0_12px_40px_rgba(0,0,0,.5)]', !isFit && 'cursor-grab active:cursor-grabbing', !natural && 'invisible')}
          style={natural ? { width: natural.w * cur.scale, height: natural.h * cur.scale, transform: `translate(calc(-50% + ${cur.x}px), calc(-50% + ${cur.y}px))` } : undefined}
        />
        </div>
        {hasMany && (
          <>
            <button type="button" onClick={() => (index === 0 ? loadOlder?.() : move(-1))} disabled={index === 0 && !hasOlder} aria-label={t('viewer.prev')} className={cn(round, 'absolute top-1/2 left-4 size-12 -translate-y-1/2 disabled:opacity-0 phone:left-2')}>
              <ChevronLeftIcon className="size-6" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={index === items.length - 1} aria-label={t('viewer.next')} className={cn(round, 'absolute top-1/2 right-4 size-12 -translate-y-1/2 disabled:opacity-0 phone:right-2')}>
              <ChevronRightIcon className="size-6" />
            </button>
          </>
        )}
      </div>
      {/* 위 — 바탕 없이 사진 위에 뜬다. 빈 곳 누르기는 사진 칸으로 넘긴다 */}
      <div ref={topRef} className="pointer-events-none absolute inset-x-0 top-0">
      {/* PC: 창 맨 위 44px 줄(신호등·윈도우 창 버튼 자리)은 비워 두고 창 끌기로 — 머리는 그 아래에서 */}
      <div aria-hidden className="pointer-events-auto h-11 [-webkit-app-region:drag] phone:hidden" />
      {/* 머리: 파일 이름 · 방 이름 / 보낸 사람 — 오른쪽 열기·닫기 */}
      <div className="flex items-center gap-3 px-5 pb-3 phone:px-3 phone:pt-[max(14px,env(safe-area-inset-top))] [&>button]:pointer-events-auto">
        {/* 파일 이름도 같은 유리 알약에 — 밝은 사진 위에서도 읽히게 (112절 후속, 12-11 대표) */}
        <div className="min-w-0 flex-1">
          <div className={cn(floatGlass, 'inline-block max-w-full rounded-[26px] px-4 py-1.5')}>
            <b className="block truncate text-[15px] leading-[22px] font-semibold">{a.name}</b>
            {(place || item.meta) && <span className="block truncate text-xs leading-[18px] text-white/75 phone:text-[13px]">{[place, item.meta].filter(Boolean).join(' · ')}</span>}
          </div>
        </div>
        <button type="button" onClick={() => window.office.openAttachment(a.id).catch(() => {})} className={cn(tool, floatGlass)} title={IS_REMOTE_SCREEN ? undefined : t('attach.openDefault')}>
          <ExternalLinkIcon className="size-4" />
          {IS_REMOTE_SCREEN ? t('artifact.download') : t('viewer.open')}
        </button>
        <button ref={closeRef} type="button" onClick={close} aria-label={t('viewer.close')} className={round}>
          <XIcon className="size-5" />
        </button>
      </div>
      </div>
      {/* 아래 도구 (4단계 A안): − 100% ＋ · 화면 맞춤 · 원래 크기 | 3 / 6 · 원래 메시지로 가기 — 유리 막대만 뜨고 바탕 띠는 없다 */}
      <div ref={bottomRef} className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-3 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div role="toolbar" aria-label={t('viewer.tools')} className={cn(floatGlass, 'pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-[26px] p-1')}>
          <button type="button" onClick={() => zoomTo(cur.scale / ZOOM_STEP)} aria-label={t('viewer.zoomOut')} className={cn(tool, 'w-10 px-0 phone:w-12')}>
            <MinusIcon className="size-4" />
          </button>
          <span aria-live="polite" className="min-w-12 text-center text-[13px] text-white/80 tabular-nums phone:text-sm">
            {percent}%
          </span>
          <button type="button" onClick={() => zoomTo(cur.scale * ZOOM_STEP)} aria-label={t('viewer.zoomIn')} className={cn(tool, 'w-10 px-0 phone:w-12')}>
            <PlusIcon className="size-4" />
          </button>
          <button type="button" onClick={() => setView(null)} disabled={isFit} className={tool}>
            {t('viewer.fit')}
          </button>
          <button type="button" onClick={() => zoomTo(1)} disabled={!natural || Math.abs(cur.scale - 1) < 0.001} className={tool}>
            {t('viewer.actual')}
          </button>
          {(hasMany || canGoto) && <span aria-hidden className="mx-1 h-5 w-px bg-white/15 phone:hidden" />}
          {hasMany && <span className="px-2 text-[13px] text-white/70 tabular-nums phone:text-sm">{t('viewer.count', { n: index + 1, total: items.length })}</span>}
          {canGoto && (
            <button
              type="button"
              onClick={() => {
                const go = onGoto!
                close()
                go(item)
              }}
              className={tool}
            >
              <MessageSquareIcon className="size-4" />
              {t('viewer.goto')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
