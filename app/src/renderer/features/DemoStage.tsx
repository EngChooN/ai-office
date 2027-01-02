// 데모데이 발표장 화면 (PC·휴대폰): 데모데이가 시작되면 막이 닫혔다 열리며 이 화면으로 옮겨 오고, 직원이 차례로 연단에 나와 발표한다.
// 무대·사람·이펙트는 3D 장면(map/office3d/demoStage3d), 스크린 슬라이드·하단 대화창·반응 버튼·전환 막은 여기 DOM이 그린다.
// 발표 진행은 PC(main)가 하고 이 화면은 보여 주기만 해서, 사무실로 돌아가도 발표는 계속된다 (회의실 기록에서 다시 볼 수 있다)
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { isReducedMotion } from '@/lib/reducedMotion'
import { useOffice } from '@/store'
import { DemoStage3d, type StageLayout } from '@/map/office3d/demoStage3d'
import { eraOfStage, VENUES, type Era, type Opening } from '@/map/office3d/stageVenues3d'
import { levelRowOf } from '@shared/officeLevel'
import { attachmentUrl, isImageAttachment, isMeetingLive, type Attachment, type Meeting } from '@shared/types'
import { DEMO_COMMENT_MAX, plainSpeech, speechPageAt, wrapSpeech, type DemoReaction, type DemoStage as DemoProgress } from '@shared/gallery'
import { useNow } from './status'
import { useOfficeWindow } from './officeWindow'
import { usePortrait3d } from '@/map/office3d/usePortrait3d'
import { t } from '@shared/i18n'
import { friendlyToastText } from '@shared/ipcError'
import { DuoIcon } from '@/components/duo-icon'
import { useBackLayer } from '@/mobile/backStack'

/** 발표장 위 떠 있는 줄: 화면 모드와 상관없이 어두운 유리(.lg-dark) + 흰 글자 — 안의 버튼·한마디 칸이 머리 유리 규칙(FloatLayer)으로 칠해진다 */
const STAGE_GLASS = 'lg-dark [--text:#fff] [--foreground:#fff] [--muted-foreground:rgba(255,255,255,.72)]'

const SLIDE_MS = 3_000
const TYPING_MS_PER_CHAR = 45
const NOTE_MS = 2_500
const ERROR_MS = 3_000
/** 전환 (명세 6절): 어두워지며 막이 닫히고 → "🎤 데모데이" → 막이 열린다 / 돌아갈 땐 막 없이 페이드 */
const CURTAIN_CLOSE_AT = 100
const TITLE_AT = 600
const CURTAIN_OPEN_AT = 1_100
const LEAVE_MS = 300
/** 대화창 한 쪽에 들어가는 줄 수 */
const DIALOG_LINES = 3

/** 대화창·키보드에서 Enter/Space를 가로채면 안 되는 곳 (한마디 입력·버튼) */
const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && !!el.closest('input, textarea, select, button, [contenteditable="true"]')

/** 지금 스크린에 떠 있는 사진 (SLIDE_MS마다 다음 장) */
function slideAt(demo: DemoProgress, now: number) {
  const images = demo.slides.filter(isImageAttachment)
  return { images, index: Math.floor(Math.max(0, now - demo.startedAt) / SLIDE_MS) % Math.max(1, images.length) }
}

type Curtain = 'open' | 'closed'

/** 3D 없이 보여 줄 때의 스크린 자리 */
function flatLayout(w: number, h: number): StageLayout {
  const sw = Math.min(w * 0.7, ((h * 0.62) * 16) / 9)
  const [x, y] = [(w - sw) / 2, h * 0.1]
  const sh = (sw * 9) / 16
  return { quad: [{ x, y }, { x: x + sw, y }, { x: x + sw, y: y + sh }, { x, y: y + sh }], head: { x: w / 2, y: y + sh } }
}

/** 발표장 화면 (DemoStageHost가 발표장을 열 때 불러와 그린다) */
export function StageOverlay({ meetingId, onClose }: { meetingId: string; onClose: () => void }) {
  const meeting = useOffice((s) => s.meetings.find((m) => m.id === meetingId))
  const staff = useOffice((s) => s.staff)
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<DemoStage3d | null>(null)
  /** 회사 건물 단계에 맞는 발표장 — 발표 중에 레벨이 올라도 이번에는 그대로 */
  const [era] = useState<Era>(() => eraOfStage(levelRowOf(useOffice.getState().company.level).exterior))
  const venue = VENUES[era]
  /** 사무실 모드의 아래 메뉴는 발표장 위에도 남는다 — 그만큼 무대와 말풍선을 올린다 */
  const foot = useOfficeWindow((s) => s.stage?.bottom ?? 0)
  const footRef = useRef(foot)
  useEffect(() => {
    footRef.current = foot
    sceneRef.current?.setFoot(foot)
  }, [foot])
  const [layout, setLayout] = useState<StageLayout | null>(null)
  const [isShown, setIsShown] = useState(false)
  const [curtain, setCurtain] = useState<Curtain>('open')
  const [isTitleShown, setIsTitleShown] = useState(false)
  const [note, setNote] = useState<{ text: string; key: number } | null>(null)
  const [zoomed, setZoomed] = useState<Attachment | null>(null)
  const isStill = useMemo(() => isReducedMotion(), [])
  // 화면을 닫으면 남은 타이머도 함께 치운다 (늦게 온 onClose가 새로 연 발표장을 닫지 않게)
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>())
  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer)
      fn()
    }, ms)
    timersRef.current.add(timer)
  }
  useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach(clearTimeout)
  }, [])

  const leave = () => {
    setIsShown(false)
    later(onClose, LEAVE_MS)
  }

  useBackLayer(isShown, leave, 'page')

  // 들어오는 전환
  useEffect(() => {
    const timers = [setTimeout(() => setIsShown(true), 0)]
    if (!isStill)
      timers.push(
        setTimeout(() => setCurtain('closed'), CURTAIN_CLOSE_AT),
        setTimeout(() => setIsTitleShown(true), TITLE_AT),
        setTimeout(() => {
          setIsTitleShown(false)
          setCurtain('open')
        }, CURTAIN_OPEN_AT),
      )
    return () => timers.forEach(clearTimeout)
  }, [isStill])

  // 장면은 이 화면이 떠 있는 동안만 돈다. 밑에 깔린 사무실은 그동안 쉰다 (Office3dView)
  useEffect(() => {
    const host = hostRef.current!
    const handleFinale = () => {
      if (isReducedMotion()) return leave()
      setCurtain('closed')
      later(leave, 700)
    }
    try {
      const scene = new DemoStage3d(host, era, setLayout, handleFinale)
      sceneRef.current = scene
      scene.setFoot(footRef.current)
      return () => {
        sceneRef.current = null
        scene.destroy()
      }
    } catch (e) {
      // 이 기기에서 3D를 못 그린다 — 슬라이드와 발표 글만으로 진행한다
      console.error('[DemoStage]', e)
      const fit = () => setLayout(flatLayout(host.clientWidth, host.clientHeight))
      fit()
      const observer = new ResizeObserver(fit)
      observer.observe(host)
      return () => observer.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 장면은 처음 한 번만 만든다. leave는 매번 새로 만들지만 하는 일이 같다
  }, [])

  const demo = meeting?.demo
  const isDone = !meeting || !isMeetingLive(meeting)
  // 객석 = 참석자 + (참석자가 아닌) 총평하는 리드
  const cast = useMemo(() => {
    const ids = [...(meeting?.participantIds ?? [])]
    if (demo?.presenterId && !ids.includes(demo.presenterId)) ids.push(demo.presenterId)
    return ids.flatMap((id) => {
      const s = staff.find((x) => x.id === id)
      return s ? [{ id, avatar: s.avatar, name: s.name }] : []
    })
  }, [meeting?.participantIds, demo?.presenterId, staff])

  useEffect(() => {
    if (!demo) return
    sceneRef.current?.sync({ cast, presenterId: demo.presenterId, phase: demo.phase, mvpId: demo.mvpId, isDone })
  }, [cast, demo, isDone])

  if (!meeting || !demo) return null
  const presenter = cast.find((c) => c.id === demo.presenterId) ?? null
  const isSpeaking = !isDone && !!presenter && (demo.phase === 'present' || demo.phase === 'remark')
  const isBlankScreen = !demo.presenterId || demo.phase === 'remark'
  const speech = isSpeaking ? ([...meeting.messages].reverse().find((m) => m.staffId === demo.presenterId) ?? meeting.messages.at(-1))?.text ?? '' : ''
  // 진행 상태가 없거나 끝났으면 진행 표시를 숨긴다 (앱을 다시 켰을 때 옛 '3/7'이 남지 않게)
  const status = isDone || !presenter ? '' : demo.phase === 'remark' ? t('stage.remark', { name: presenter.name }) : t('stage.progress', { index: demo.index, total: demo.total, name: presenter.name })

  const handleReacted = (kind: DemoReaction, text?: string) => {
    sceneRef.current?.react(kind)
    if (kind !== 'comment' || !text) return
    const key = Date.now()
    setNote({ text, key })
    later(() => setNote((n) => (n?.key === key ? null : n)), NOTE_MS)
  }

  return (
    // 본문 자리에만 (DemoStageHost가 메뉴판·폰 위 막대·아래 탭을 뺀 칸에 둔다)
    <div className={cn('absolute inset-0 overflow-hidden transition-opacity duration-500', !isShown && 'opacity-0')} style={{ backgroundColor: venue.sky, '--stage-foot': `${Math.max(16, foot + 4)}px` } as CSSProperties}>
      {/* 무대 상자: 본문 자리를 꽉 채운다. 캔버스·슬라이드·대화창이 같은 상자 좌표를 쓴다 */}
      <div className="absolute inset-0 flex">
        <div className="relative size-full">
          {layout && <Slide layout={layout} meeting={meeting} name={presenter?.name ?? ''} />}
          <div ref={hostRef} className="absolute inset-0" />
          {layout && !isBlankScreen && slideAt(demo, Date.now()).images.length > 0 && <ScreenZoomButton layout={layout} onOpen={() => {
            const { images, index } = slideAt(demo, Date.now())
            setZoomed(images[index] ?? null)
          }} />}
          {isSpeaking && speech && <StageDialog key={`${demo.presenterId}-${demo.startedAt}`} avatar={presenter.avatar} name={presenter.name} text={speech} startedAt={demo.startedAt} durationMs={demo.durationMs} isPaused={!!zoomed} />}
          {layout && note && <NoteBubble key={note.key} at={layout.head} text={note.text} />}
        </div>
      </div>

      {/* 늘 어두운 무대 위 떠 있는 버튼 = 어두운 유리 + 흰 글자(86절 B2b — 밝은 화면 파란 글자 2.52 미달 해소) */}
      <FloatLayer className={cn('absolute inset-x-0 top-0 flex items-center gap-3 p-3', STAGE_GLASS)}>
        <div className="rounded-full bg-black/50 p-1">
          <Button size="sm" variant="secondary" className="rounded-full" onClick={leave}>
            <ArrowLeftIcon /> {t('stage.back')}
          </Button>
        </div>
        {status && <span className="truncate rounded-full bg-black/50 px-3.5 py-2 text-sm text-white">{status}</span>}
      </FloatLayer>
      {!isDone && presenter && demo.phase !== 'remark' && <ReactionBar meeting={meeting} presenterId={presenter.id} onReacted={handleReacted} />}

      {zoomed && <ZoomedSlide image={zoomed} onClose={() => setZoomed(null)} />}
      {!isStill && <Curtains opening={venue.opening} curtain={curtain} isTitleShown={isTitleShown} />}
    </div>
  )
}

/** 네모 W×H를 네 꼭짓점에 맞추는 변환 (멀어지는 쪽이 좁아지는 것까지) */
function quadTransform([a, b, c, d]: StageLayout['quad'], W: number, H: number): string {
  const [dx1, dx2, sx] = [b.x - c.x, d.x - c.x, a.x - b.x + c.x - d.x]
  const [dy1, dy2, sy] = [b.y - c.y, d.y - c.y, a.y - b.y + c.y - d.y]
  const det = dx1 * dy2 - dx2 * dy1 || 1
  const g = (sx * dy2 - dx2 * sy) / det
  const h = (dx1 * sy - sx * dy1) / det
  const m = [(b.x - a.x + g * b.x) / W, (b.y - a.y + g * b.y) / W, 0, g / W, (d.x - a.x + h * d.x) / H, (d.y - a.y + h * d.y) / H, 0, h / H, 0, 0, 1, 0, a.x, a.y, 0, 1]
  return `matrix3d(${m.map((n) => n.toFixed(8)).join(',')})`
}

/** 스크린: 작업물 사진을 차례로 (없으면 업무 제목 카드). 그림판 뒤에서 뚫린 스크린 자리에 맞춘다 */
function Slide({ layout, meeting, name }: { layout: StageLayout; meeting: Meeting; name: string }) {
  const now = useNow(SLIDE_MS / 3)
  const demo = meeting.demo!
  const [W, H] = [640, 360]
  const { images, index: shownIndex } = slideAt(demo, now)
  const isBlank = !demo.presenterId || demo.phase === 'remark'
  return (
    <div className="absolute top-0 left-0 overflow-hidden bg-white" style={{ width: W, height: H, transformOrigin: '0 0', transform: quadTransform(layout.quad, W, H) }}>
      {/* 사진은 모두 한 번만 올려 두고 보이는 것만 바꾼다 (넘길 때마다 다시 불러오지 않게) */}
      {/* 캡처 비율은 제각각이라 잘라 내거나 늘리지 않는다(contain) */}
      {isBlank ? (
        <div className="flex size-full items-center justify-center bg-[#1a6dff] text-5xl font-bold text-white">{t('stage.title')}</div>
      ) : images.length ? (
        images.map((image, i) => <img key={image.id} src={attachmentUrl(image)} alt={image.name} decoding="async" className={cn('absolute inset-0 size-full object-contain', i !== shownIndex && 'invisible')} />)
      ) : (
        <div className="flex size-full flex-col justify-center gap-4 border-t-8 border-[#1a6dff] px-14 text-[#14203a]">
          <span className="line-clamp-3 text-4xl leading-tight font-bold">{demo.cardTitle}</span>
          <span className="text-2xl text-[#5b6b88]">{name}</span>
        </div>
      )}
    </div>
  )
}

/** 스크린 위 투명 버튼: 누르면 지금 사진을 크게 (캔버스가 위에 덮여 있어 슬라이드 자체는 클릭을 못 받는다) */
function ScreenZoomButton({ layout, onOpen }: { layout: StageLayout; onOpen: () => void }) {
  const xs = layout.quad.map((p) => p.x)
  const ys = layout.quad.map((p) => p.y)
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  // 스크린이 원근으로 조금 기울어 있어 네모 버튼을 스크린 모양으로 잘라 낸다
  const clipPath = `polygon(${layout.quad.map((p) => `${p.x - left}px ${p.y - top}px`).join(', ')})`
  const style: CSSProperties = { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top, clipPath }
  return <button type="button" aria-label={t('stage.zoom')} title={t('stage.zoom')} onClick={onOpen} className="absolute cursor-zoom-in" style={style} />
}

/** 크게 보기: 발표장 전체를 덮는다. 다시 누르거나 Esc로 닫는다 */
function ZoomedSlide({ image, onClose }: { image: Attachment; onClose: () => void }) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])
  useBackLayer(true, onClose, 'page')
  return (
    <button type="button" aria-label={t('stage.zoomClose')} title={t('stage.zoomClose')} onClick={onClose} className="absolute inset-0 z-10 flex cursor-zoom-out items-center justify-center bg-black/85 p-6">
      <img src={attachmentUrl(image)} alt={image.name} className="max-h-full max-w-full rounded-(--r-card) object-contain" />
    </button>
  )
}

/**
 * 하단 대화창: 왼쪽 발표자 얼굴, 이름, 마크다운을 걷은 본문을 2~3줄씩 쪽으로 나눠 타이핑한다.
 * PC가 준 단계 시작 시각·길이로 쪽을 저절로 넘겨 발표 진행과 맞추고(늦게 열어도 지난 쪽은 넘어가 있다),
 * 클릭·Enter·Space면 치는 중엔 그 쪽을 다 보이고, 다 쳤으면 다음 쪽으로 넘긴다
 */
function StageDialog({ avatar, name, text, startedAt, durationMs, isPaused }: { avatar: number; name: string; text: string; startedAt: number; durationMs: number; isPaused: boolean }) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<string[]>([])
  const [skip, setSkip] = useState<{ page: number; at: number } | null>(null)
  const [revealedPage, setRevealedPage] = useState(-1)
  const [now, setNow] = useState(() => Date.now())
  const plain = useMemo(() => plainSpeech(text), [text])

  // 본문 칸의 폭·글꼴로 줄을 나눠 쪽을 만든다 (창 크기가 바뀌면 다시)
  useEffect(() => {
    const body = bodyRef.current!
    const ctx = document.createElement('canvas').getContext('2d')!
    const paginate = () => {
      ctx.font = getComputedStyle(body).font
      const lines = wrapSpeech(plain, body.clientWidth, (s) => ctx.measureText(s).width)
      const next: string[] = []
      for (let i = 0; i < lines.length; i += DIALOG_LINES) next.push(lines.slice(i, i + DIALOG_LINES).join('\n'))
      setPages(next.length ? next : [''])
    }
    paginate()
    const observer = new ResizeObserver(paginate)
    observer.observe(body)
    return () => observer.disconnect()
  }, [plain])

  const at = speechPageAt(
    pages.map((p) => p.length),
    { startedAt, durationMs, now, msPerChar: TYPING_MS_PER_CHAR, skip },
  )
  const isTyped = at.shown >= (pages[at.page]?.length ?? 0) || revealedPage === at.page
  const shown = isTyped ? (pages[at.page] ?? '') : (pages[at.page] ?? '').slice(0, at.shown)

  // 발표 단계가 끝날 때까지만 시계를 돌린다 (쪽이 저절로 넘어가야 해서 다 쳐도 멈추지 않는다)
  useEffect(() => {
    const endAt = startedAt + durationMs
    if (Date.now() >= endAt) return
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= endAt) clearInterval(timer)
    }, TYPING_MS_PER_CHAR)
    return () => clearInterval(timer)
  }, [startedAt, durationMs])

  const handleNext = () => {
    if (!isTyped) return setRevealedPage(at.page)
    if (!at.isLast) setSkip({ page: at.page + 1, at: Date.now() })
  }
  const nextRef = useRef(handleNext)
  nextRef.current = handleNext
  useEffect(() => {
    if (isPaused) return
    const handleKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || isTyping(e.target)) return
      e.preventDefault()
      nextRef.current()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isPaused])

  return (
    <button
      type="button"
      aria-label={t('stage.next')}
      onClick={handleNext}
      // 세로 폰: 무대 상자가 낮아 글이 넘치므로 상자 안이 아니라 바로 아래에 쌓는다
      className={cn('portrait:bottom-20 portrait:w-[calc(100%-24px)] absolute bottom-(--stage-foot) left-1/2 flex w-[calc(100%-32px)] max-w-3xl -translate-x-1/2 items-center gap-4 rounded-(--r-card) border border-white/20 bg-[rgba(18,28,56,.86)] px-4 py-3 text-left text-white backdrop-blur-md', STAGE_GLASS)}
    >
      <Face3d avatar={avatar} />
      <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-bold">{name}</span>
        {/* 3줄 높이를 늘 잡아 두어 쪽이 바뀌어도 창이 출렁이지 않는다 */}
        <div ref={bodyRef} className="text-base leading-[1.45] whitespace-pre-wrap" style={{ minHeight: `${DIALOG_LINES * 1.45}em` }}>
          {shown}
        </div>
        {isTyped && !at.isLast && <span className="absolute right-0 bottom-0 animate-bounce text-xs text-white/80 motion-reduce:animate-none">▼</span>}
      </div>
    </button>
  )
}

/** 발표자 얼굴 — 예전 사무실로 보는 사람에게도 무대와 같은 3D 모습으로 */
function Face3d({ avatar }: { avatar: number }) {
  const shot = usePortrait3d(avatar, true, true)
  return <span className="size-16 shrink-0 overflow-hidden rounded-full bg-white/15">{shot && shot !== 'pixel' && <img src={shot} alt="" draggable={false} className="size-full object-contain" />}</span>
}

/** 대표 한마디: 발표자 머리 위에 잠깐 (마크다운 기호는 걷는다) */
function NoteBubble({ at, text }: { at: { x: number; y: number }; text: string }) {
  return (
    <div className="pointer-events-none absolute w-max max-w-[16rem] -translate-x-1/2 -translate-y-full rounded-2xl bg-white px-3.5 py-2 text-sm text-[#14203a] shadow-lg" style={{ left: at.x, top: at.y - 12 }}>
      <span className="line-clamp-3 whitespace-pre-line">💬 {plainSpeech(text)}</span>
    </div>
  )
}

/** 대표 반응: 👏 박수 · 🏆 오늘의 MVP(데모데이당 1명) · 💬 한마디 (지식 창고 피드백) — AI를 부르지 않는다 */
function ReactionBar({ meeting, presenterId, onReacted }: { meeting: Meeting; presenterId: string; onReacted: (kind: DemoReaction, text?: string) => void }) {
  const [isBusy, setIsBusy] = useState(false)
  const [isWriting, setIsWriting] = useState(false)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const mvpId = meeting.demo?.mvpId ?? null

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(''), ERROR_MS)
    return () => clearTimeout(timer)
  }, [error])

  const send = async (kind: DemoReaction, text?: string) => {
    setIsBusy(true)
    try {
      await window.office.demoReact(meeting.id, presenterId, kind, text)
      onReacted(kind, text)
      if (kind === 'comment') {
        setComment('')
        setIsWriting(false)
      }
    } catch (e) {
      setError(friendlyToastText(e, t('common.errorTryAgain'), 'DemoStage.react'))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    // 오른쪽 위: 하단 대화창·한마디 말풍선과 겹치지 않게. 세로 폰은 위쪽 돌아가기 줄과 겹치므로 화면 아래(키보드 위)로
    <div className="portrait:top-auto portrait:bottom-[var(--ime,0px)] portrait:left-0 portrait:items-center absolute top-0 right-0 flex flex-col items-end gap-2 p-3">
      <FloatLayer className={cn('portrait:max-w-full portrait:flex-wrap portrait:justify-center portrait:rounded-3xl flex items-center gap-2 rounded-full bg-black/50 p-1.5 shadow-lg', STAGE_GLASS)}>
        <Button size="sm" variant="secondary" className="rounded-full" disabled={isBusy} onClick={() => void send('clap')}>
          👏 {t('stage.react.clap')}
        </Button>
        <Button size="sm" variant="secondary" className="rounded-full" disabled={isBusy || !!mvpId} onClick={() => void send('mvp')} title={mvpId ? t('stage.react.mvpDone') : undefined}>
          <DuoIcon name="trophy" size={16} className="mr-1" />{t('stage.react.mvp')}
        </Button>
        {isWriting ? (
          <form
            className="portrait:basis-full flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              if (comment.trim()) void send('comment', comment.trim())
            }}
          >
            <Input autoFocus value={comment} maxLength={DEMO_COMMENT_MAX} onChange={(e) => setComment(e.target.value)} placeholder={t('stage.react.placeholder')} className="portrait:w-auto portrait:min-w-0 portrait:flex-1 h-8 w-64 rounded-full text-xs" />
            <Button size="sm" type="submit" className="rounded-full" disabled={isBusy || !comment.trim()}>
              {t('stage.react.send')}
            </Button>
          </form>
        ) : (
          <Button size="sm" variant="secondary" className="rounded-full" disabled={isBusy} onClick={() => setIsWriting(true)}>
            💬 {t('stage.react.comment')}
          </Button>
        )}
      </FloatLayer>
      {error && <span className="rounded-md bg-black/60 px-3 py-1 text-xs text-white">{error}</span>}
    </div>
  )
}

const PANEL = 'absolute inset-y-0 transition-transform duration-500 ease-in-out'
const SHUTTER: CSSProperties = { background: 'repeating-linear-gradient(180deg, #dfe4ea 0 34px, #b9c0ca 34px 37px, #cdd3db 37px 44px)' }
const DRAPE: CSSProperties = { background: 'repeating-linear-gradient(90deg, #2d66d6 0, #4a86f2 26px, #2458bd 52px, #2d66d6 60px)' }

/** 여는 장면과 가운데 글자 — 차고는 셔터가 올라가고, 강당은 막이 열리고, 나머지는 불이 켜진다 */
function Curtains({ opening, curtain, isTitleShown }: { opening: Opening; curtain: Curtain; isTitleShown: boolean }) {
  const isOpen = curtain === 'open'
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {opening === 'shutter' && <div className={cn(PANEL, 'inset-x-0 shadow-2xl', isOpen && '-translate-y-full')} style={SHUTTER} />}
      {opening === 'curtain' && (
        <>
          <div className={cn(PANEL, 'left-0 w-1/2', isOpen && '-translate-x-full')} style={DRAPE} />
          <div className={cn(PANEL, 'right-0 w-1/2', isOpen && 'translate-x-full')} style={DRAPE} />
        </>
      )}
      {opening === 'light' && <div className={cn('absolute inset-0 bg-[#0c1226] transition-opacity duration-500', isOpen && 'opacity-0')} />}
      <div className={cn('absolute inset-0 flex items-center justify-center text-4xl font-bold transition-opacity duration-300', opening === 'shutter' ? 'text-[#14203a]' : 'text-white drop-shadow-lg', !isTitleShown && 'opacity-0')}>{t('stage.title')}</div>
    </div>
  )
}
