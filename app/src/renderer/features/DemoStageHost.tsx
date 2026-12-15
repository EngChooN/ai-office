// 데모데이 발표장을 앱 전체에 한 번 붙이는 자리 — 새 데모데이가 시작되면 발표장으로 옮긴다.
// 발표장 화면(DemoStage.tsx)은 Phaser를 쓰므로 발표장을 열 때만 불러온다 (첫 화면에 싣지 않게)
// 발표장은 본문 자리에만 덮는다 — PC 왼쪽 메뉴판·다른 PC 띠, 폰 위 막대·아래 탭은 그대로 보인다 (dev-plan dlg-system ③-②)
// '데모데이 열기'는 바로 시작하지 않고 확인 창을 먼저 띄운다: 결과물 수·직원·발표 순서 3줄·약 n분, 없으면 빈 상태 창 (시안 dlg-system demoday-open·demoday-empty)
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { create } from 'zustand'
import { MicIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { showToast } from '@/lib/toast'
import { useOffice, useWorkMode } from '@/store'
import { isMeetingLive, type DemoDayPreview, type Meeting } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { EmptyCard, Face, FailBox, LoadingNote } from './today/parts'

/** 진행 표시가 이만큼 멈춰 있으면 앱이 꺼졌다 켜진 옛 회의로 보고 발표장으로 부르지 않는다 */
const STALE_MS = 90_000
/** 확인 창에 보여 줄 발표 순서 줄 수 */
const ORDER_ROWS = 3
/** 열기를 누른 뒤 발표장이 생기기를 기다리는 시간 */
const START_WAIT_MS = 3_000
/** 폰 --phone-foot 중 탭 위 끝 밖 숨 간격 (PhoneShell PHONE_FOOT_BREATH와 같은 값) — 발표장은 탭 바로 위까지 */
const PHONE_FOOT_GAP = 10

const loadStage = () => lazy(() => import('./DemoStage').then((m) => ({ default: m.StageOverlay })))
/** 받지 못하면 "다시 시도"에서 새로 만든다 (lazy는 실패를 기억한다) */
let StageOverlay = loadStage()

/** 지금 진행 중인 데모데이 (오래 멈춘 옛 기록은 뺀다) */
export function liveDemoOf(meetings: Meeting[], now = Date.now()) {
  return meetings.find((m) => m.kind === 'demo' && m.demo && isMeetingLive(m) && now < m.demo.startedAt + m.demo.durationMs + STALE_MS) ?? null
}

/** 데모데이 열기 확인 창 (앱 어디서든 openDemoDay()로) */
const useDemoOpen = create<{ isOpen: boolean }>(() => ({ isOpen: false }))

/** '데모데이 열기' 버튼이 부르는 것: 진행 중이면 발표장으로 바로, 아니면 확인 창 (보고·결과물 머리·사무실 빠른 버튼) */
export function openDemoDay() {
  const s = useOffice.getState()
  const live = liveDemoOf(s.meetings)
  if (live) return s.setDemoStageId(live.id)
  useDemoOpen.setState({ isOpen: true })
}

/** 앱 전체에 한 번 붙는다: 새 데모데이가 시작되면 발표장으로 옮기고, 열려 있으면 발표장을 그린다. 열기 확인 창도 여기 */
export function DemoStage() {
  const stageId = useOffice((s) => s.demoStageId)
  const setStageId = useOffice((s) => s.setDemoStageId)
  const live = useOffice((s) => liveDemoOf(s.meetings))
  const isWorkMode = useWorkMode()
  // 한 회의는 한 번만 저절로 연다 — 사무실로 돌아간 뒤 다시 끌려오지 않게
  const autoOpenedRef = useRef<string | null>(null)
  useEffect(() => {
    if (!live || isWorkMode || autoOpenedRef.current === live.id) return
    autoOpenedRef.current = live.id
    if (Date.now() - live.createdAt < STALE_MS) setStageId(live.id)
  }, [live, isWorkMode, setStageId])
  return (
    <>
      <DemoDayOpenDialog />
      {stageId && <StageInContent stageId={stageId} onClose={() => setStageId(null)} />}
    </>
  )
}

function StageInContent({ stageId, onClose }: { stageId: string; onClose: () => void }) {
  const rect = useContentRect()
  return (
    <div className="fixed z-40" style={rect}>
      <LoadErrorBoundary key={stageId} onRetry={() => (StageOverlay = loadStage())} onClose={onClose} className="bg-background absolute inset-0 h-auto">
        {() => (
          <Suspense fallback={null}>
            <StageOverlay meetingId={stageId} onClose={onClose} />
          </Suspense>
        )}
      </LoadErrorBoundary>
    </div>
  )
}

/** 본문 자리 (화면 좌표): PC는 메뉴판 옆 본문 칸(main 안 마지막 칸 — 다른 PC 띠·알림 띠 아래), 폰은 위 막대와 아래 탭 사이. 못 찾으면 화면 전체 */
function contentRect(): CSSProperties {
  const main = document.querySelector<HTMLElement>('main.phone-main') ?? document.querySelector<HTMLElement>('#root main')
  if (!main) return { inset: 0 }
  if (main.classList.contains('phone-main')) {
    const r = main.getBoundingClientRect()
    const cs = getComputedStyle(main)
    const head = parseFloat(cs.getPropertyValue('--phone-head')) || 0
    const foot = Math.max(0, (parseFloat(cs.getPropertyValue('--phone-foot')) || 0) - PHONE_FOOT_GAP)
    return { top: r.top + head, left: r.left, width: r.width, height: Math.max(0, r.height - head - foot) }
  }
  const r = (main.lastElementChild ?? main).getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

function useContentRect() {
  const [rect, setRect] = useState<CSSProperties>(contentRect)
  useLayoutEffect(() => {
    const update = () => setRect(contentRect())
    update()
    const main = document.querySelector<HTMLElement>('#root main')
    const ro = new ResizeObserver(update)
    if (main) {
      ro.observe(main)
      if (main.lastElementChild) ro.observe(main.lastElementChild)
    }
    // 폰 위 막대 높이(--phone-head)가 바뀌는 것은 크기 변화로 오지 않아 창 크기·방향 변화 때 다시 잰다
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])
  return rect
}

type PreviewState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; preview: DemoDayPreview }

/** 데모데이 열기 확인 창: '지금 데모데이를 열까요?' + 발표 순서 3줄 + 약 n분 / 발표할 결과물이 없으면 빈 상태 창 */
function DemoDayOpenDialog() {
  const isOpen = useDemoOpen((s) => s.isOpen)
  const close = () => useDemoOpen.setState({ isOpen: false })
  const [state, setState] = useState<PreviewState>({ kind: 'loading' })
  const [isStarting, setIsStarting] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!isOpen) return
    let isLive = true
    setState({ kind: 'loading' })
    window.office
      .demoDayPreview()
      .then((preview) => {
        if (!isLive) return
        // 그 사이 다른 곳에서 열렸으면 발표장으로 바로 (확인 창은 닫는다)
        if (preview.state === 'running') {
          close()
          const live = liveDemoOf(useOffice.getState().meetings)
          if (live) useOffice.getState().setDemoStageId(live.id)
          return
        }
        setState({ kind: 'ready', preview })
      })
      .catch(() => isLive && setState({ kind: 'error' }))
    return () => {
      isLive = false
    }
  }, [isOpen, tick])

  const start = async () => {
    setIsStarting(true)
    try {
      await window.office.runDemoDayNow()
      close()
      // 시작되면 발표장으로 (업무 모드에서도 직접 연 것이니 연다). 시간 안에 안 생기면 그 사이 결과물이 빠진 것
      const live = await waitLiveDemo(START_WAIT_MS)
      if (live) useOffice.getState().setDemoStageId(live.id)
      else showToast(t('stage.empty'))
    } catch {
      showToast({ kind: 'err', title: t('v3demo.open.startFail'), desc: t('v3demo.open.startFailDesc') })
    } finally {
      setIsStarting(false)
    }
  }

  const preview = state.kind === 'ready' ? state.preview : null
  const isEmpty = preview?.state === 'empty'
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && close()}>
      <DialogContent isConfirm className="max-w-[min(480px,calc(100vw-32px))]">
        {isEmpty ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('v3demo.empty.title')}</DialogTitle>
              <DialogDescription className="sr-only">{t('v3demo.empty.head')}</DialogDescription>
            </DialogHeader>
            <EmptyCard className="bg-(--surface-2) px-5 py-6" face={<MicIcon aria-hidden className="text-muted-foreground size-8" />} title={t('v3demo.empty.head')} desc={t('v3demo.empty.desc')} />
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                {t('common.close')}
              </Button>
              <Button
                onClick={() => {
                  close()
                  useOffice.getState().setView('gallery')
                }}
              >
                {t('v3demo.empty.go')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('v3demo.open.title')}</DialogTitle>
              <DialogDescription>{preview ? summaryLine(preview) : t('v3demo.open.loading')}</DialogDescription>
            </DialogHeader>
            {state.kind === 'loading' && <LoadingNote text={t('v3demo.open.loading')} />}
            {state.kind === 'error' && (
              <FailBox title={t('v3demo.open.fail')}>
                <Button size="sm" variant="secondary" className="mt-2" onClick={() => setTick((n) => n + 1)}>
                  {t('pending.retry')}
                </Button>
              </FailBox>
            )}
            {preview && <OrderList preview={preview} />}
            {preview && <AiNote since={preview.since} />}
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                {t('common.close')}
              </Button>
              <Button disabled={!preview || isStarting} onClick={() => void start()}>
                <MicIcon /> {t('v3demo.open.go')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** '발표할 결과물 5개 · 직원 4명이 차례로 발표해요 · 약 10분' */
function summaryLine(p: DemoDayPreview) {
  return t('v3demo.open.desc', { n: p.entryCount, m: p.presenters.length, min: Math.max(1, Math.round(p.estimatedMs / 60_000)) })
}

/** 발표 순서: 앞 3명 (번호 · 얼굴 · 첫 결과물 제목 · 이름), 나머지는 '외 n명' */
function OrderList({ preview }: { preview: DemoDayPreview }) {
  const staff = useOffice((s) => s.staff)
  const rows = preview.presenters.slice(0, ORDER_ROWS)
  const rest = preview.presenters.length - rows.length
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="phone:text-base m-0 text-sm leading-5 font-semibold">{t('v3demo.open.order')}</h3>
      <ol className="m-0 flex list-none flex-col rounded-(--r-in) bg-(--surface-2) px-4 py-1">
        {rows.map((p, i) => (
          <li key={p.staffId} className={`phone:text-base flex min-w-0 items-center gap-2.5 py-2 text-sm leading-5 ${i > 0 ? 'border-t border-(--line)' : ''}`}>
            <b className="w-5 shrink-0 text-center tabular-nums">{i + 1}</b>
            <Face staff={staff.find((s) => s.id === p.staffId)} size={28} />
            <div className="min-w-0 flex-1">
              <b className="block truncate">{p.count > 1 ? t('v3demo.open.titleMore', { title: p.titles[0] ?? '', n: p.count - 1 }) : (p.titles[0] ?? '')}</b>
              <span className="text-muted-foreground phone:text-base text-xs">{p.staffName}</span>
            </div>
          </li>
        ))}
        {rest > 0 && <li className="text-muted-foreground phone:text-base border-t border-(--line) py-2 text-[13px]">{t('v3demo.open.restPeople', { n: rest })}</li>}
      </ol>
    </section>
  )
}

/** 자세히: 발표 글을 누가 쓰는지(AI 사용량) · 어느 결과물이 대상인지 */
function AiNote({ since }: { since: number }) {
  const isAi = useOffice((s) => s.settings.demoDay.isAi)
  return (
    <details className="group min-w-0 rounded-(--r-in) bg-(--surface-2)">
      <summary className="text-muted-foreground phone:min-h-12 phone:text-base flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
        <span className="text-foreground inline-flex h-[22px] shrink-0 items-center rounded-full bg-(--fill) px-2.5 text-xs">{t('common.more')}</span>
        <span className="min-w-0">{t(isAi ? 'v3demo.open.aiShort' : 'v3demo.open.noAiShort')}</span>
      </summary>
      <div className="phone:text-base flex flex-col gap-1 px-3.5 pb-3 text-[13px] leading-5">
        <p className="m-0">{t(isAi ? 'v3demo.open.ai' : 'v3demo.open.noAi')}</p>
        <p className="text-muted-foreground m-0">{t('v3demo.open.since', { date: fmtDate(since, { month: 'long', day: 'numeric' }) })}</p>
      </div>
    </details>
  )
}

/** 데모데이가 시작돼 store에 진행 중 회의가 올 때까지 (못 오면 null) */
function waitLiveDemo(ms: number): Promise<Meeting | null> {
  const now = liveDemoOf(useOffice.getState().meetings)
  if (now) return Promise.resolve(now)
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      off()
      resolve(null)
    }, ms)
    const off = useOffice.subscribe((s) => {
      const live = liveDemoOf(s.meetings)
      if (!live) return
      clearTimeout(timer)
      off()
      resolve(live)
    })
  })
}
