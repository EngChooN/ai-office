// 사무실 보기 — A안 (대표 결정 12-06, 시안 renewal/office-view/mockup-v3.html). 화면 높이를 꽉 채우고 페이지는 길어지지 않는다.
// 지도 카드(층 칩 줄 + 회사 레벨 줄 + 지도(남는 폭·높이 전부) + 범례) + 오른쪽 높이 고정 직원 칸(목록만 칸 안에서 스크롤).
// 폰·좁은 창: 지도 카드(지도 160) → 남은 높이를 직원 칸이 쓴다 / 그보다 넓으면: 지도 + 직원 칸 290~310 / 넓은 PC(창 약 1600~): + 고른 직원 요약 260.
// 요약이 세 번째 칸에 없을 때는 머리(폰은 직원 칸 머리)의 [상세·오늘]로 띄운다.
// 건물 밖(외관)은 안내 상자 + [다음 확장 보기][들어가기], 꾸미기는 목록 자리를 서랍이 대신한다(폰은 아래 판).
// 지도를 못 그리면 지도 칸만 덮개 + [다시 시도], 직원 목록은 그대로 쓴다
import { drawLoop } from '@/lib/resting'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { ChevronLeftIcon, LockIcon, MaximizeIcon, MinusIcon, PanelRightIcon, PencilIcon, PlusIcon, RotateCcwIcon, SignpostIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PopMenu } from '@/components/pop-menu'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { CompanyCard } from '@/features/life/CompanyCard'
import { modKey } from '@/lib/platform'
import { IS_REMOTE_SCREEN, IS_TOUCH } from '@/shell'
import { useOffice, useViewLevel, viewLevelOf } from '@/store'
import { LEVEL_TABLE, MAX_LEVEL, officeOf, roofFloorOf, staffFloor } from '@shared/officeLevel'
import { COMPANY_LEVELS, isMeetingLive } from '@shared/types'
import { clampCamera, fitScale, isOnOffice, sharpScale, zoomCameraAt, type DioramaCamera } from './exteriorLayout'
import { blockLayout, type BlockLayout } from './exteriorBlocks'
import { isOfficeArtReady, subscribeOfficeArt } from './iso/officeSprite'
import { headcountOf, useFloorVisits } from './iso/floorVisits'
import { toCanvas } from './iso/isoArt'
import { BlockStreet } from './exteriorTraffic'
import { timeOfDay, type TimeOfDay } from '@shared/dayNight'
import { officeStage } from './officeStage'
import { DecorDrawer, DecorToolBar } from './DecorDrawer'
import { PhoneLayer } from '@/layout/PhoneLayer'
import { OfficeSettingsButton } from './OfficeSettings'
import { OfficeAskPanel } from './OfficeAskPanel'
import { OfficeAside, OfficeStaffList, SeatShortBand, toneCounts, useHeldStaffIds, useOfficeStaff, useStaffFloors } from './OfficeStaffList'
import { canExportScene, RecordingFrame, SceneExportButton, SceneExportNotice } from '@/features/sceneExport/SceneExport'
import { useSceneExport } from '@/features/sceneExport/useSceneExport'
import { Banner, EmptyCard, hhmm, LoadingNote, MoreLink, Pane } from '@/features/today/parts'
import { ToneMark } from '@/features/staffPanel/parts'
import { isReducedMotion } from '@/lib/reducedMotion'
import { useBackLayer } from '@/mobile/backStack'
import { t } from '@shared/i18n'
import { levelTitle } from '@shared/i18n/names'

const NIGHT_CHECK_MS = 60_000
/** 문 불빛이 켜지고 꺼지는 속도 (초당) */
const GLOW_SPEED = 5
/** 이만큼 기다려도 지도 장면이 첫 그림을 못 그리면 실패로 보고 덮개를 띄운다 */
const MAP_LOAD_TIMEOUT_MS = 20_000

/** 지도 확대·축소 손잡이 — 건물 안은 장면, 밖은 외관이 채운다 (폰 지도 아래 줄·PC 지도 위 버튼이 같이 쓴다) */
export interface ZoomHandle {
  zoom: (factor: number) => void
  fit: () => void
}

/** 낮밤 자동이면 1분마다 다시 본다 (외관을 켜 둔 채 저녁이 돼도 바뀌게) */
export function usePhase(): TimeOfDay {
  const dayNight = useOffice((s) => s.settings.dayNight)
  const [phase, setPhase] = useState(() => timeOfDay({ dayNight }))
  useEffect(() => {
    setPhase(timeOfDay({ dayNight }))
    const timer = setInterval(() => setPhase(timeOfDay({ dayNight })), NIGHT_CHECK_MS)
    return () => clearInterval(timer)
  }, [dayNight])
  return phase
}

const ZOOM_STEP = 1.25
/** 이만큼(CSS px) 움직여야 끌기로 본다 (그 전에 떼면 누르기) */
const DRAG_PX = 8

/** 지도 위 오른쪽 아래 확대·축소·전체 보기 (40px) — 폰도 지도 위에 둔다 (A안: 지도 아래 줄을 없애 지도 카드를 첫 화면에 넣는다).
 * 좁은 한 칸(지도 160)은 가로 한 줄 — 세로면 오른쪽 위 내보내기 단추와 겹친다.
 * 단추마다 작은 유리 (12-15 대표: 어두운 판 → 유리) — 뒤에 판을 깔지 않고 지도 위에 띄운다 */
export function ZoomButtons({ zoom, isDisabled, className, children }: { zoom: RefObject<ZoomHandle | null>; isDisabled?: boolean; className?: string; /** 같은 줄에 놓는 다른 단추 */ children?: ReactNode }) {
  const btn = 'glass-field flex size-10 items-center justify-center rounded-full text-foreground disabled:opacity-50'
  return (
    <div role="group" aria-label={t('v3office.zoom.group')} className={cn('absolute right-2 bottom-2 z-10 flex flex-col gap-2 @max-[639px]/page:flex-row', className)}>
      {children}
      <button type="button" disabled={isDisabled} onClick={() => zoom.current?.zoom(ZOOM_STEP)} className={btn} aria-label={t('v3office.zoom.in')}>
        <PlusIcon className="size-5" />
      </button>
      <button type="button" disabled={isDisabled} onClick={() => zoom.current?.zoom(1 / ZOOM_STEP)} className={btn} aria-label={t('v3office.zoom.out')}>
        <MinusIcon className="size-5" />
      </button>
      <button type="button" disabled={isDisabled} onClick={() => zoom.current?.fit()} className={btn} aria-label={t('v3office.zoom.fit')} title={t('v3office.zoom.fit')}>
        <MaximizeIcon className="size-5" />
      </button>
    </div>
  )
}

/** 사무실 외관 거리. 새 그림(png)을 다 읽기 전에는 빈 바탕 + '불러오는 중'만 — 예전 그림이 잠깐 보였다 바뀌지 않게 (12-08 대표 지적) */
function OfficeExterior({ zoomRef }: { zoomRef: RefObject<ZoomHandle | null> }) {
  const level = useViewLevel()
  const phase = usePhase()
  // 그리기와 누르기 판정이 같은 배치를 쓴다 (낮밤까지 같은 값 — 판정만 옛 배치로 남지 않게). 화면 크기와는 상관없다
  const isArtReady = useSyncExternalStore(subscribeOfficeArt, isOfficeArtReady)
  const layout = useMemo(() => (isArtReady ? blockLayout(level, phase) : null), [isArtReady, level, phase])
  if (!layout)
    return (
      <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-[#1b1e25] text-[13px] text-white/70">
        <span aria-hidden className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-white/80 motion-reduce:animate-none" />
        {t('v3office.loading')}
      </div>
    )
  return <ExteriorStreet layout={layout} level={level} phase={phase} zoomRef={zoomRef} />
}

/** 새 그림 동네(블록 바둑판): 건물을 누르면 1층으로 들어간다. 사람·차가 지나가고, 우리 건물에 마우스를 올리면 둘레가 빛난다.
 * 거리 크기는 화면과 상관없이 정해져 있고, 건물 안처럼 스크롤·핀치로 확대·축소, 끌어서 둘러본다 */
function ExteriorStreet({ layout, level, phase, zoomRef }: { layout: BlockLayout; level: number; phase: TimeOfDay; zoomRef: RefObject<ZoomHandle | null> }) {
  const setInside = useOffice((s) => s.setInside)
  const setViewFloor = useOffice((s) => s.setViewFloor)
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [host, setHost] = useState<{ w: number; h: number } | null>(null)
  const [isHover, setIsHover] = useState(false)

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const measure = () => setHost((v) => (v && v.w === el.clientWidth && v.h === el.clientHeight ? v : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const frame = layout.frame
  const fit = host ? fitScale(frame, host.w, host.h) : 1
  // 처음 자리: 땅 판 가운데(위 핀 자리 몫으로 살짝 위), 땅 판이 다 보이는 배율
  const home = useMemo(() => ({ x: layout.ox + frame.w / 2, y: layout.oy + frame.h * 0.45 }), [layout, frame])
  // 배율은 '처음 배율의 몇 배'로 둔다 — 창 크기가 바뀌어도 보이는 범위가 같은 비율로 유지된다
  const [cam, setCam] = useState<{ x: number; y: number; rel: number } | null>(null)
  useEffect(() => setCam(null), [level])
  const view = host ? clampCamera({ ...(cam ?? home), zoom: fit * (cam?.rel ?? 1) }, fit, layout.W, layout.H, host.w, host.h) : null
  const viewRef = useRef(view)
  viewRef.current = view
  const commit = (v: DioramaCamera) => {
    if (host) setCam({ ...clampCamera(v, fit, layout.W, layout.H, host.w, host.h), rel: v.zoom / fit })
  }
  const commitRef = useRef(commit)
  commitRef.current = commit
  const zoomAt = (factor: number, sx: number, sy: number) => {
    const v = viewRef.current
    if (v && host) commitRef.current(zoomCameraAt(v, v.zoom * factor, sx, sy, host.w, host.h))
  }
  const zoomAtRef = useRef(zoomAt)
  zoomAtRef.current = zoomAt
  const hostSizeRef = useRef(host)
  hostSizeRef.current = host
  // 그림 점을 정수 K배로 키워 그린 뒤 화면 크기로는 부드럽게 줄인다 — 소수점 배율로 바로 늘리면 점이 3칸·4칸으로 섞여 계단이 들쭉날쭉하다
  const dpr = window.devicePixelRatio || 1
  const k = view ? sharpScale(view.zoom * dpr, layout.W, layout.H) : 1
  const kRef = useRef(k)
  kRef.current = k

  // 지도 칸의 확대·축소 버튼이 외관을 움직이게 손잡이를 건다 (나가면 비운다)
  useEffect(() => {
    zoomRef.current = {
      zoom: (f) => {
        const h = hostSizeRef.current
        if (h) zoomAtRef.current(f, h.w / 2, h.h / 2)
      },
      fit: () => setCam(null),
    }
    return () => {
      zoomRef.current = null
    }
  }, [zoomRef])

  // 휠·트랙패드 핀치로 확대·축소 (건물 안과 같은 비율). 페이지가 같이 스크롤되지 않게 passive를 끈다
  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAtRef.current(e.deltaY > 0 ? 0.9 : 1.1, e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // 끌어서 이동 · 두 손가락 핀치. 끌다가 뗀 것은 누르기(들어가기)로 치지 않는다
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ x: number; y: number; cam: DioramaCamera; moved: boolean } | null>(null)
  const pinch = useRef<{ dist: number; midX: number; midY: number } | null>(null)
  const wasDrag = useRef(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const pinchOf = () => {
    const [a, b] = [...pointers.current.values()]
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 }
  }
  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // 거리 그림 위에서만 (버튼·안내 칸은 그대로 눌리게)
    if (e.button !== 0 || !view || !stageRef.current?.contains(e.target as Node)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    wasDrag.current = false
    if (pointers.current.size === 2) {
      pinch.current = pinchOf()
      drag.current = null
      wasDrag.current = true
    } else drag.current = { x: e.clientX, y: e.clientY, cam: view, moved: false }
  }
  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const v = viewRef.current
    if (!v || !host) return
    if (pinch.current && pointers.current.size === 2) {
      const now = pinchOf()
      const r = e.currentTarget.getBoundingClientRect()
      const zoomed = zoomCameraAt(v, (v.zoom * now.dist) / Math.max(1, pinch.current.dist), now.midX - r.left, now.midY - r.top, host.w, host.h)
      commit({ ...zoomed, x: zoomed.x - (now.midX - pinch.current.midX) / zoomed.zoom, y: zoomed.y - (now.midY - pinch.current.midY) / zoomed.zoom })
      pinch.current = now
      return
    }
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_PX) {
      d.moved = true
      wasDrag.current = true
      // 끌기가 시작된 뒤에만 붙잡는다 (처음부터 잡으면 클릭이 거리 그림에 가지 않는다)
      e.currentTarget.setPointerCapture(e.pointerId)
      setIsHover(false)
    }
    if (d.moved) commit({ ...d.cam, x: d.cam.x - (e.clientX - d.x) / d.cam.zoom, y: d.cam.y - (e.clientY - d.y) / d.cam.zoom })
  }
  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    // 핀치에서 한 손가락만 남으면 그 손가락으로 이어서 끈다
    const rest = [...pointers.current.values()][0]
    drag.current = rest && viewRef.current ? { ...rest, cam: viewRef.current, moved: true } : null
  }

  // 블록 그림은 레벨·낮밤이 바뀔 때만 다시 만들고, 사람·차·마우스 올림 빛은 매 프레임
  const hoverRef = useRef(false)
  hoverRef.current = isHover
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { W, H } = layout
    // 내부 해상도는 K가 바뀔 때만 다시 잡는다 (휠 한 칸마다 캔버스를 새로 만들지 않게). 크기를 바꾸면 그리기 설정이 풀려 다시 건다
    const fitCanvas = (c: CanvasRenderingContext2D) => {
      const scale = kRef.current
      if (canvas.width !== W * scale || canvas.height !== H * scale) {
        canvas.width = W * scale
        canvas.height = H * scale
        c.imageSmoothingEnabled = false
      }
      c.setTransform(scale, 0, 0, scale, 0, 0)
    }
    // 블록을 뒤 → 앞으로 그리며 그 블록에 선 사람·차를 바로 뒤에 + 우리 건물 마우스 올림 빛
    const pieces = layout.pieces.map((p) => ({ img: toCanvas(p.cv, 1), x: p.x, y: p.y }))
    const outline = toCanvas(layout.outline, 1)
    const street = new BlockStreet(layout, phase, isReducedMotion())
    const c = canvas.getContext('2d')!
    c.imageSmoothingEnabled = false
    let glow = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
      last = now
      street.step(dt)
      glow = Math.max(0, Math.min(1, glow + (hoverRef.current ? 1 : -1) * GLOW_SPEED * dt))
      fitCanvas(c)
      c.clearRect(0, 0, W, H)
      const movers = street.byPiece()
      pieces.forEach((p, k) => {
        c.drawImage(p.img, p.x, p.y)
        const list = movers.get(k)
        if (list) street.draw(c, list)
      })
      if (glow > 0) {
        c.globalAlpha = glow
        c.drawImage(outline, layout.building.x - 1, layout.building.y - 1)
        c.globalAlpha = 1
      }
    }
    return drawLoop(tick).stop
  }, [layout, phase])

  const handleEnter = () => {
    setViewFloor(1)
    setInside(true)
  }
  const at = (x: number) => (view ? x * view.zoom : 0)
  // 내 건물(그림·부지) 위에서만 손 모양·외곽선 빛, 누르면 들어간다. 이웃 건물·잔디·길은 반응 없다
  const isOnBuilding = (e: MouseEvent<HTMLDivElement>) => isOnOffice(layout, e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY)

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 touch-none overflow-hidden bg-[#1b1e25]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* 캔버스는 처음부터 붙여 둔다 (그리기가 배치만 보고 돌기 때문 — 화면 크기를 재기 전엔 숨김) */}
      <div
        ref={stageRef}
        className={cn('absolute', isHover && 'cursor-pointer', !view && 'invisible')}
        style={view && host ? { left: host.w / 2 - view.x * view.zoom, top: host.h / 2 - view.y * view.zoom, width: layout.W * view.zoom, height: layout.H * view.zoom } : undefined}
        onMouseMove={(e) => !drag.current?.moved && setIsHover(isOnBuilding(e))}
        onMouseLeave={() => setIsHover(false)}
        onClick={(e) => !wasDrag.current && isOnBuilding(e) && handleEnter()}
      >
        {/* K배로 그린 것을 줄여 보이면 부드럽게, 캔버스 한도에 걸려 아직 늘려야 하면 점 그대로 */}
        <canvas ref={canvasRef} className="block size-full" style={{ imageRendering: view && k * (1 + 1e-3) < view.zoom * dpr ? 'pixelated' : 'auto' }} />
        <button
          type="button"
          onClick={handleEnter}
          onFocus={() => setIsHover(true)}
          onBlur={() => setIsHover(false)}
          aria-label={t('map.enterOffice')}
          className="pointer-events-none absolute rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#ffe08a]"
          style={{ left: at(layout.body.x), top: at(layout.body.y), width: at(layout.body.w), height: at(layout.body.h) }}
        />
        {isHover && view && (
          <span
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-(--r-pill) bg-(--surface) px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-foreground shadow-lg"
            style={{ left: at(layout.door.x + layout.door.w / 2), top: at(layout.door.y) - 10 }}
          >
            {t('v3office.out.enter')}
          </span>
        )}
      </div>
    </div>
  )
}

/** 다음 위층이 열리는 레벨 (지금이 가장 높은 층수면 null) */
export function nextFloorUnlock(level: number): { floor: number; level: number } | null {
  const floors = officeOf(level).floors
  const i = LEVEL_TABLE.findIndex((r, idx) => idx + 1 > level && r.floors > floors)
  return i < 0 ? null : { floor: floors + 1, level: i + 1 }
}

/** 층 칩 이름: '1층'만 — 팀 이름은 아래 안내 줄(FloorNote)에 (12-15 대표: 층 칩·층 카드 중복) */
export function floorName(f: { floor: number }) {
  return t('v3office.floorTab', { floor: f.floor })
}

/** 층 안내 줄의 팀 이름: 그 층에 앉은 팀 중 첫 팀, 없으면 '사무실' */
function floorTeamName(f: { teams: { kind: string; name: string }[] }) {
  return f.teams.find((x) => x.kind === 'hired')?.name ?? t('v3office.floorOffice')
}

/** 층 칩 줄: [‹ 밖으로] → 층 칩(많으면 가로로 밀어 봄) → 잠긴 위층 → (오른쪽) 꾸미기 · 사무실 설정 */
function FloorRow() {
  const level = useViewLevel()
  const viewFloor = useOffice((s) => s.viewFloor)
  const setViewFloor = useOffice((s) => s.setViewFloor)
  const setInside = useOffice((s) => s.setInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const setDecorating = useOffice((s) => s.setDecorating)
  const isRecording = useSceneExport((s) => s.phase === 'recording')
  const { floors } = useStaffFloors()
  const lock = nextFloorUnlock(level)
  // 옥상(Lv.18~)은 사무실 층 맨 끝 칩 — 팀이 앉지 않는 쉬는 층이라 꾸미기는 잠근다
  const roof = roofFloorOf(level)
  const isRoof = viewFloor === roof
  return (
    // @container/floorbar: 줄이 좁으면 '사무실 설정'은 톱니만 (잠긴 위층 글자가 밀려 잘리지 않게)
    // 폰은 두 줄 (15번): 1줄 [‹ 밖으로] ··· [연필][톱니] / 2줄 층 칩(폭 꽉 차게 가로로 밀어 봄) + 잠긴 위층 작은 칩. PC는 한 줄 그대로
    <div className="@container/floorbar phone:flex-wrap flex min-w-0 items-center gap-2">
      {/* 폰 1줄 왼쪽 '밖으로' — PC는 층 칩 줄 안의 것을 쓴다 (둘 중 하나만 보인다) */}
      <button type="button" className={cn(filterPillClass(), 'phone:inline-flex hidden')} onClick={() => setInside(false)}>
        <ChevronLeftIcon /> {t('v3office.outside')}
      </button>
      <nav aria-label={t('v3office.floors')} className="phone:order-last phone:basis-full -my-1 flex min-w-0 flex-1 flex-nowrap items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* 지도 위 단추는 유리 (25절): 밖으로는 유리 알약, 층 고르기는 유리 묶음 — 가로로 밀어 보게 줄이지 않는다 */}
        <button type="button" className={cn(filterPillClass(), 'phone:hidden')} onClick={() => setInside(false)}>
          <ChevronLeftIcon /> {t('v3office.outside')}
        </button>
        <Segmented
          className="max-w-none shrink-0"
          value={String(viewFloor)}
          onValueChange={(v) => setViewFloor(Number(v))}
          options={[...floors.map((f) => ({ value: String(f.floor), label: floorName(f) })), ...(roof ? [{ value: String(roof), label: t('v3office.floorRoof') }] : [])]}
        />
        {lock && (
          // 폰: 큰 글자 줄 대신 자물쇠 작은 칩 (층 칩 뒤에 붙어 같이 밀린다)
          <span aria-label={t('v3office.floorLockAria', lock)} className="text-muted-foreground phone:min-h-8 phone:rounded-(--r-pill) phone:bg-(--fill) phone:px-2.5 phone:text-[13px] inline-flex min-h-10 shrink-0 items-center gap-1 px-1 text-[13px] whitespace-nowrap">
            <LockIcon aria-hidden className="size-3.5" /> <span className="phone:hidden">{t('v3office.floorLock', lock)}</span>
            <span className="phone:inline hidden">{t('v3office.floorLockShort', lock)}</span>
          </span>
        )}
      </nav>
      {/* 폰처럼 줄이 아주 좁으면 연필만 (층 칩 글자가 밀려 잘리지 않게) — 글자는 화면 읽기용으로 남긴다 */}
      <Button variant="secondary" className="phone:ml-auto shrink-0 @max-[479px]/floorbar:w-12 @max-[479px]/floorbar:px-0" disabled={isRecording || isRoof} aria-pressed={isDecorating} title={isRoof ? t('v3office.roofNoDecor') : isDecorating ? t('v3office.decorOn') : t('v3office.decor')} onClick={() => setDecorating(!isDecorating)}>
        <PencilIcon /> <span className="@max-[479px]/floorbar:sr-only">{isDecorating ? t('v3office.decorOn') : t('v3office.decor')}</span>
      </Button>
      <OfficeSettingsButton />
    </div>
  )
}

/** 다음 확장 설명 상자 (글자 버튼을 눌러야 열린다 — 마우스 올림만으로 열지 않음) */
export function NextBox() {
  const level = useOffice((s) => s.company.level)
  if (level >= MAX_LEVEL) return null
  const next = level + 1
  const row = COMPANY_LEVELS[next - 1]
  const floors = officeOf(next).floors
  return (
    <div role="note" className="text-primary phone:text-base rounded-(--r-in) bg-(--sel) px-3 py-2 text-[13px] leading-5 dark:text-foreground">
      {t('v3office.lv.nextBox', { level: next, title: levelTitle(next, row.title), unlock: row.unlock })}
      {floors > officeOf(level).floors && ` · ${t('v3office.lv.nextFloors', { floors })}`}
    </div>
  )
}

/** 회사 레벨 줄: 회사 Lv.n · 이름 · 진행 막대 · 다음 확장까지 경험치 · [다음 확장 보기] (경험치 기준) */
export function LevelRow({ isNextOpen, onToggleNext }: { isNextOpen: boolean; onToggleNext: () => void }) {
  const company = useOffice((s) => s.company)
  const previewLevel = useOffice((s) => s.previewLevel)
  const pct = Math.round(Math.min(1, Math.max(0, company.progress)) * 100)
  const isMax = company.level >= MAX_LEVEL || company.progress >= 1
  return (
    <div className="text-muted-foreground phone:text-base phone:leading-6 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5">
      <b className="text-foreground">
        {company.badge && <span className="text-primary mr-1">[{company.badge}]</span>}
        {t('v3office.lv.name', { level: company.level, title: levelTitle(company.level, company.title) })}
      </b>
      {!isMax && (
        // 칸이 좁으면 막대가 먼저 줄어든다 (최소 24)
        <div role="progressbar" aria-label={t('v3office.lv.progress')} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-[72px] min-w-6 shrink overflow-hidden rounded-full bg-(--fill) @max-[639px]/page:hidden">
          <i className="bg-primary block h-full" style={{ width: `${pct}%` }} />
        </div>
      )}
      {/* '다음 확장까지 …'와 [다음 확장 보기]는 한 덩어리 — 넘치면 둘이 같이 다음 줄로 가고 글자 중간에서 꺾이지 않는다 (시안 office 레벨 줄) */}
      <span className="inline-flex flex-wrap items-center gap-x-2">
        {/* 좁은 한 칸 배치는 막대·남은 경험치 글을 빼 한 줄로 (직원 칸 자리를 남긴다 — 자세한 것은 [다음 확장 보기]) */}
        <span className={cn('whitespace-nowrap', !isMax && '@max-[639px]/page:hidden')}>{isMax ? t('v3office.lv.max') : t('v3office.lv.left', { xp: Math.max(0, company.nextXp - company.xp).toLocaleString() })}</span>
        {!isMax && (
          <button type="button" aria-expanded={isNextOpen} onClick={onToggleNext} className="text-primary phone:min-h-10 phone:text-base cursor-pointer bg-transparent text-[13px] font-semibold whitespace-nowrap hover:underline">
            {t('v3office.lv.next')}
          </button>
        )}
      </span>
      {previewLevel !== null && <span className="text-(--wait)">{t('map.previewDev', { level: previewLevel })}</span>}
    </div>
  )
}

/** 고른 층 안내 한 줄 (단추 아님): 팀 이름 · 일하는 중 n · 확인 필요 n · 쉬는 중 n · 회의.
 * 층 고르기는 위 층 칩만 (12-15 대표: 층 카드 단추가 층 칩과 겹친다). 층이 하나여도, 폰에서도 보인다 — 팀 이름은 여기에만 있다 */
function FloorNote() {
  const viewFloor = useOffice((s) => s.viewFloor)
  const { floors } = useStaffFloors()
  const held = useHeldStaffIds()
  const roof = roofFloorOf(useViewLevel())
  // 옥상: 앉는 직원이 없어 놀러 올라온 쉬는 직원 수만 센다
  const roofVisitors = useFloorVisits((s) => (roof ? headcountOf(roof, [], s.visits) : 0))
  const f = floors.find((x) => x.floor === viewFloor)
  let name: string
  let parts: (string | false)[]
  let isMeeting = false
  if (roof && viewFloor === roof) {
    name = t('v3office.floorRoof')
    parts = [roofVisitors > 0 && t('v3office.legend.idle', { n: roofVisitors })]
  } else if (f) {
    const c = toneCounts(f.staff, held)
    name = floorTeamName(f)
    parts = [c.info > 0 && t('v3office.legend.working', { n: c.info }), c.wait > 0 && t('v3office.legend.waiting', { n: c.wait }), c.err > 0 && t('v3office.legend.error', { n: c.err }), c.held > 0 && t('planHold.count', { n: c.held }), c.neutral > 0 && t('v3office.legend.idle', { n: c.neutral })]
    isMeeting = f.meetingRoom.meetings.length > 0
  } else return null
  const rest = parts.filter(Boolean).join(' · ') || t('v3office.mini.empty')
  return (
    <p className="text-muted-foreground phone:text-base phone:leading-6 m-0 min-w-0 truncate text-[13px] leading-5">
      <b className="text-foreground">{name}</b> · {rest}
      {isMeeting && <span className="text-primary"> · {t('v3office.mini.meeting')}</span>}
    </p>
  )
}

/** 지도 아래: 조작 안내 한 줄 + 범례(상태별 수 · 회의 · 누르면 직원 패널) */
export function MapFoot({ className }: { className?: string }) {
  const staff = useOfficeStaff()
  const running = useOffice((s) => s.meetings.find(isMeetingLive))
  const c = toneCounts(staff, useHeldStaffIds())
  const item = 'inline-flex items-center gap-1'
  return (
    <div className={cn('text-muted-foreground phone:text-base phone:leading-6 flex flex-col gap-1 text-xs leading-[18px]', className)}>
      <p className="m-0 @max-[639px]/page:hidden">{IS_TOUCH ? t('v3office.gest.touch') : t('v3office.gest.desktop', { mod: modKey() })}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {c.err > 0 && (
          <span className={cn(item, 'text-(--err)')}>
            <ToneMark tone="err" /> {t('v3office.legend.error', { n: c.err })}
          </span>
        )}
        <span className={item}>
          <ToneMark tone="info" className="text-primary" /> {t('v3office.legend.working', { n: c.info })}
        </span>
        <span className={item}>
          <ToneMark tone="wait" className="text-(--wait)" /> {t('v3office.legend.waiting', { n: c.wait })}
        </span>
        {c.held > 0 && (
          <span className={cn(item, 'font-semibold text-(--wait)')}>
            <ToneMark tone="wait" /> {t('planHold.count', { n: c.held })}
          </span>
        )}
        <span className={item}>
          <ToneMark tone="neutral" /> {t('v3office.legend.idle', { n: c.neutral })}
        </span>
        {running && <span className={cn(item, running.status === 'waiting' ? 'text-(--wait)' : 'text-primary')}>{running.status === 'waiting' ? t('v3office.meeting.waiting') : t('v3office.meeting.running', { topic: running.topic })}</span>}
        <span className="@max-[639px]/page:hidden">{t('v3office.legend.tip')}</span>
      </div>
    </div>
  )
}

/** 빈 사무실: 지도 대신 중립 빈 면 + 안내 하나 (직원 추가 입구인 직원·조직 화면으로 — 12-09 B4) */
export function EmptyStage({ onStart }: { onStart?: () => void }) {
  const setView = useOffice((s) => s.setView)
  return (
    <Pane pad aria-label={t('v3office.empty.label')} className="flex flex-col gap-3">
      <EmptyCard
        className="@min-[640px]/page:aspect-[16/10] min-h-60 justify-center bg-(--surface-2)"
        title={t('v3office.empty.title')}
        desc={t('v3office.empty.desc')}
        action={
          <div className="flex flex-col items-center gap-1">
            <div className="mb-2 flex w-full flex-col">
              <CompanyCard />
            </div>
            {onStart && (
              <Button size="lg" onClick={onStart}>
                <SignpostIcon /> {t('d3.start.title')}
              </Button>
            )}
            <Button size="lg" variant={onStart ? 'secondary' : 'default'} onClick={() => setView('dashboard')}>
              <UsersIcon /> {t('shell.goHire')}
            </Button>
            {!IS_REMOTE_SCREEN && <MoreLink onClick={() => void window.office.updateSettings({ isOnboarded: false })}>{t('v3office.empty.guide')} ›</MoreLink>}
          </div>
        }
      />
    </Pane>
  )
}

/** 지도 덮개: 지도를 그리지 못했을 때 (직원 목록은 그대로) */
function MapCover({ failedAt, onRetry }: { failedAt: number; onRetry: () => void }) {
  return (
    <div role="alert" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-(--surface-2)/90 p-4 text-center @max-[639px]/page:gap-1 @max-[639px]/page:p-2">
      <b className="text-base leading-6">! {t('v3office.fail.title')}</b>
      <span className="text-muted-foreground phone:text-base text-[13px] leading-5 @max-[639px]/page:hidden">{t('v3office.fail.desc', { time: hhmm(failedAt) })}</span>
      <Button onClick={onRetry}>
        <RotateCcwIcon /> {t('v3office.retry')}
      </Button>
    </div>
  )
}

/** 칸 나누기: 좁으면 지도 카드(제 높이) 아래 직원 칸이 남은 높이를 쓴다. 넓으면 한 줄 — 칸 높이가 모두 같고, 창이 아주 낮으면 본문이 스크롤한다 */
const GRID =
  'grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(200px,1fr)] gap-4 @min-[640px]/page:min-h-[480px] @min-[640px]/page:grid-cols-[minmax(0,1fr)_290px] @min-[640px]/page:grid-rows-[minmax(0,1fr)] @min-[1200px]/page:grid-cols-[minmax(0,1fr)_310px] @min-[1320px]/page:grid-cols-[minmax(0,1fr)_310px_260px]'
/** 세 번째 칸(고른 직원 요약)이 보이는 폭 — 이보다 좁으면 [상세·오늘]로 띄운다 */
const ASIDE_HIDDEN = '@min-[1320px]/page:hidden'

/** [상세·오늘]: 고른 직원 요약 + 오늘 사무실을 띄운다 (넓은 PC는 세 번째 칸에 늘 보여 숨긴다) */
function AsideMenu({ className, buttonClassName }: { className?: string; buttonClassName?: string }) {
  return (
    <PopMenu
      opens="down"
      label={t('v3office.asideOpen')}
      menuWidth={300}
      className={cn(ASIDE_HIDDEN, className)}
      buttonClassName={cn('size-auto h-10 gap-1.5 px-4', buttonClassName)}
      icon={
        <>
          <PanelRightIcon /> {t('v3office.asideOpen')}
        </>
      }
    >
      {(close) => <OfficeAside className="flex flex-col [&>section]:rounded-(--r-menu-item)" onAction={close} />}
    </PopMenu>
  )
}

export function OfficeMap() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const isInsideWanted = useOffice((s) => s.isInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const viewFloor = useOffice((s) => s.viewFloor)
  const setInside = useOffice((s) => s.setInside)
  const setViewFloor = useOffice((s) => s.setViewFloor)
  const setView = useOffice((s) => s.setView)
  const company = useOffice((s) => s.company)
  const level = useViewLevel()
  const staff = useOfficeStaff()
  const hasMap = isLoaded && staff.length > 0
  const [isStageReady, setStageReady] = useState(false)
  const [failedAt, setFailedAt] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [isNextOpen, setIsNextOpen] = useState(false)
  // 장면이 준비되기 전에는 안으로 들어가도 바깥 화면을 그대로 둔다 (준비되면 바로 들어간다)
  const isInside = isInsideWanted && isStageReady
  // 휴대폰 뒤로 가기: 꾸미기 → 층 화면 → 건물 밖
  useBackLayer(isInsideWanted, () => useOffice.getState().setInside(false), 'page')
  useBackLayer(isInsideWanted && isDecorating, () => useOffice.getState().setDecorating(false), 'page')
  // 그림을 읽는 동안은 지도 가운데 '불러오는 중'이 이미 있다 — 위 줄 안내까지 두 번 띄우지 않는다
  const isArtReady = useSyncExternalStore(subscribeOfficeArt, isOfficeArtReady)
  const hostRef = useRef<HTMLDivElement>(null)
  /** 사무실 그림 칸 — 대기 표시를 누르면 뜨는 질문·결재 판(OfficeAskPanel)이 이 칸 위에 자리를 잡는다 */
  const mapBoxRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<ZoomHandle | null>(null)
  const isRecording = useSceneExport((s) => s.phase === 'recording')
  // 장면 내보내기는 건물 안 장면만 (외관은 아직 범위 밖), 꾸미는 동안은 숨긴다
  const canExport = !IS_REMOTE_SCREEN && canExportScene() && isInside && !isDecorating

  // 게임은 앱 전체가 함께 쓴다 (직원 프로필·대시보드 카드의 실시간 미니 뷰도 같은 장면) — 지도는 캔버스를 빌려 와 붙인다.
  // 정해진 시간 안에 첫 그림이 안 나오거나 붙이다 오류가 나면 지도 칸에 덮개 + [다시 시도] (다시 시도 = 떼었다 다시 붙이기)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let isDone = false
    const timer = window.setTimeout(() => !isDone && setFailedAt(Date.now()), MAP_LOAD_TIMEOUT_MS)
    try {
      officeStage.attachMap(host, () => {
        isDone = true
        window.clearTimeout(timer)
        setFailedAt(null)
        setStageReady(true)
      })
    } catch {
      window.clearTimeout(timer)
      setFailedAt(Date.now())
    }
    return () => {
      window.clearTimeout(timer)
      officeStage.detachMap(host)
    }
  }, [attempt, hasMap])

  // 건물 안이면 확대·축소 버튼이 장면을 움직인다 (밖이면 외관이 손잡이를 건다)
  useEffect(() => {
    if (!isInside) return
    zoomRef.current = { zoom: (f) => officeStage.mainScene()?.zoomBy(f), fit: () => officeStage.mainScene()?.fitView() }
    return () => {
      zoomRef.current = null
    }
  }, [isInside])

  // 다른 층 직원을 고르면(카드·알림 등) 그 층으로 옮겨 보여 준다
  const selectedId = useOffice((s) => s.selectedId)
  useEffect(() => {
    const st = useOffice.getState()
    const s = st.staff.find((x) => x.id === selectedId)
    // 빠른 대화 임시 직원은 사무실에 없으니 층을 옮기지 않는다
    // 다른 층(옥상 포함)에 놀러 가 있으면 그 층으로 — 자리 층으로 옮기면 그 직원이 없는 층이 보인다
    const visit = useFloorVisits.getState().visits[s?.id ?? '']
    if (s && !s.isQuick) st.setViewFloor(visit?.floor ?? staffFloor(s, st.teams, viewLevelOf(st), undefined, st.staff.filter((x) => !x.isQuick)))
  }, [selectedId])

  const handleRetry = () => {
    setFailedAt(null)
    setStageReady(false)
    setAttempt((n) => n + 1)
  }
  const isFailedInside = failedAt !== null && isInsideWanted

  const actions = (
    <>
      {hasMap && <AsideMenu />}
      {/* 직원 추가는 직원·조직 머리 한 곳 (12-09 B4) — 여기서는 그 화면으로 */}
      <Button variant="secondary" onClick={() => setView('dashboard')}>
        <UsersIcon /> {t('v3office.toStaffList')}
      </Button>
    </>
  )
  const isRoofView = viewFloor === roofFloorOf(level)
  const description = !isLoaded ? undefined : isInsideWanted ? (isRoofView ? t('v3office.subRoof', { n: staff.length }) : t('v3office.sub', { floor: viewFloor, n: staff.length })) : t('v3office.subOutside', { n: staff.length })

  function stageBox() {
    if (!isLoaded)
      return (
        <Pane aria-hidden className="flex flex-1 flex-col gap-3 p-3">
          <div className="flex gap-2">
            <span className="block h-10 w-24 rounded-(--r-pill) bg-(--surface-2)" />
            <span className="block h-10 w-24 rounded-(--r-pill) bg-(--surface-2)" />
          </div>
          <span className="block min-h-[200px] w-full flex-1 rounded-(--r-in) bg-(--surface-2) @max-[639px]/page:h-[160px] @max-[639px]/page:min-h-0 @max-[639px]/page:flex-none" />
        </Pane>
      )
    if (!hasMap) return <EmptyStage />
    return (
      <Pane aria-label={isInsideWanted ? t('v3office.mapLabel') : t('v3office.exteriorLabel')} className="flex flex-1 flex-col gap-3 p-3 @min-[640px]/page:min-h-0 @max-[639px]/page:gap-2" data-tour="hud">
        {isInsideWanted ? (
          <>
            <FloorRow />
            <LevelRow isNextOpen={isNextOpen} onToggleNext={() => setIsNextOpen((v) => !v)} />
            {isNextOpen && <NextBox />}
            <FloorNote />
          </>
        ) : (
          <div className="flex shrink-0 flex-col gap-0.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 @max-[639px]/page:py-1.5">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
              <b className="text-lg leading-[26px]">{t('v3office.out.title', { level: company.level, title: levelTitle(company.level, company.title) })}</b>
              {/* 좁은 한 칸 배치: 설명 줄 대신 '다음 확장 보기'를 제목 옆 글자 단추로 (지도 아래 줄을 한 줄로 줄여 직원 칸 자리를 만든다) */}
              {company.level < MAX_LEVEL && (
                <button type="button" aria-expanded={isNextOpen} onClick={() => setIsNextOpen((v) => !v)} className="text-primary phone:min-h-10 phone:text-base min-h-9 cursor-pointer bg-transparent text-[13px] font-semibold hover:underline @min-[640px]/page:hidden">
                  {t('v3office.lv.next')} ›
                </button>
              )}
            </div>
            <span className="text-muted-foreground phone:text-base text-[13px] leading-5 @max-[639px]/page:hidden">{t('v3office.out.desc', { floors: officeOf(level).floors })}</span>
          </div>
        )}
        {isInsideWanted && !isStageReady && isArtReady && failedAt === null && <LoadingNote text={t('v3office.loading')} />}
        {/* 지도는 카드의 남는 높이를 다 쓴다 (좁은 한 칸 배치는 160 고정 — 그 아래 직원 칸이 첫 화면에 들어오게) */}
        <div ref={mapBoxRef} className="relative min-h-[200px] w-full min-w-0 flex-1 overflow-hidden rounded-(--r-in) bg-[#1b1e25] @max-[639px]/page:h-[160px] @max-[639px]/page:min-h-0 @max-[639px]/page:flex-none">
          <div ref={hostRef} className="absolute inset-0 touch-none overflow-hidden" />
          {!isInside && <OfficeExterior zoomRef={zoomRef} />}
          <RecordingFrame />
          <SceneExportNotice />
          {/* 데모데이 지금 열기는 지도 위에 두지 않는다 (시안 office-outside) — 결과물 화면 머리·⋯ 메뉴에서 연다 */}
          {!isDecorating && !isFailedInside && canExport && (
            <div className="absolute top-2 right-2 z-10 flex items-start gap-2">
              <SceneExportButton />
            </div>
          )}
          {isInside && isDecorating && <DecorToolBar />}
          <ZoomButtons zoom={zoomRef} isDisabled={isFailedInside || isRecording} />
          {isFailedInside && <MapCover failedAt={failedAt} onRetry={handleRetry} />}
        </div>
        {/* 직원 머리 위 대기 표시를 누르면 사무실을 떠나지 않고 그림 위에 질문·결재 판 (화면 맨 바깥에 그리고 자리만 이 칸에 맞춘다) */}
        {isInside && <OfficeAskPanel mapRef={mapBoxRef} />}
        {!isInsideWanted && isNextOpen && <NextBox />}
        {/* 범례와 밖 화면 버튼은 한 줄 (좁으면 버튼이 다음 줄 오른쪽으로) */}
        <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <MapFoot className="min-w-0 flex-[1_1_16rem] @max-[639px]/page:flex-[1_1_10rem]" />
          {!isInsideWanted && (
            <div className="flex flex-wrap justify-end gap-2">
              {company.level < MAX_LEVEL && (
                <Button variant="secondary" aria-expanded={isNextOpen} onClick={() => setIsNextOpen((v) => !v)} className="@max-[639px]/page:hidden">
                  {t('v3office.lv.next')}
                </Button>
              )}
              <Button
                onClick={() => {
                  setViewFloor(1)
                  setInside(true)
                }}
              >
                {t('v3office.out.enter')}
              </Button>
            </div>
          )}
        </div>
      </Pane>
    )
  }

  return (
    // 폰: 머리 버튼 줄을 그리지 않아 지도 칸이 맨 위 (시안 office-outside-390). 직원 목록은 더보기 › 직원·조직, 새 직원은 그 화면 위 막대 ＋
    <Page title={t('v3office.title')} description={description} actions={actions} fill className="phone:pt-2 phone:pb-2 flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain pb-6" isPhoneHeadHidden>
      <>
        {isFailedInside && (
          <Banner
            tone="err"
            title={`! ${t('v3office.fail.banner')}`}
            desc={t('v3office.fail.bannerDesc')}
            actions={
              <Button variant="secondary" onClick={handleRetry}>
                <RotateCcwIcon /> {t('v3office.retry')}
              </Button>
            }
          />
        )}
        <div className={cn(GRID, !hasMap && 'grid-rows-[auto]')}>
          <div className="flex min-w-0 flex-col @min-[640px]/page:min-h-0">{stageBox()}</div>
          <div className="flex min-h-0 min-w-0 flex-col gap-4">
            {/* 자리 부족 띠: 좁은 한 칸 배치는 직원 칸을 줄이지 않게 목록 맨 끝(내려서 봄)으로 옮긴다 */}
            <div className="empty:hidden @max-[639px]/page:hidden">
              <SeatShortBand />
            </div>
            {isDecorating && isInside ? (
              <div className="flex min-h-0 flex-1 flex-col @min-[640px]/page:*:max-h-full">
                {/* 폰: 아래에서 올라오는 판은 화면 맨 바깥으로 (스크롤 칸 @container에 갇혀 아래 탭 밑에 깔렸다, 12-10) */}
                <PhoneLayer isOn>
                  <DecorDrawer />
                </PhoneLayer>
              </div>
            ) : (
              // 폰은 머리 버튼 줄이 없어 [상세·오늘]을 직원 칸 머리에 둔다
              <OfficeStaffList
                isLoading={!isLoaded}
                className="flex-1"
                headExtra={hasMap ? <AsideMenu className="phone:block hidden" buttonClassName={cn(filterPillClass(), 'phone:min-h-10')} /> : undefined}
                footer={
                  <div className="p-3 empty:hidden @min-[640px]/page:hidden">
                    <SeatShortBand />
                  </div>
                }
              />
            )}
          </div>
          {hasMap && <OfficeAside className="hidden min-h-0 flex-col overflow-y-auto @min-[1320px]/page:flex" />}
        </div>
      </>
    </Page>
  )
}
