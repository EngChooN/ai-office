import { isInstantQuestion } from '@shared/questionAnswer'
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ExternalLinkIcon, GaugeIcon, LockIcon, MessageCircleIcon, PauseIcon, RotateCwIcon, Undo2Icon, XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getLang, t } from '@shared/i18n'
import { isShownWorking } from '@shared/delegation'
import { approvalHeadline } from '@shared/approvalEffect'
import { formatElapsed } from '@shared/dashboard'
import { clampPage, isRiskyApproval, islandAlerts, lineAlert, lineMore, pillCounts, sortAlerts, topPlanUsage, usageLevelOf, type IslandAlert } from '@shared/island'
import { currentTaskOf } from '@shared/todayQueue'
import { isTutorialRunning } from '@shared/tutorial'
import { summaryLine } from '@shared/deskPet'
import type { Approval, Staff, Task } from '@shared/types'
import { useOffice } from '@/store'
import { EXIT_MS, useHeld } from '@/lib/motion'
import { openWorkCard } from '@/features/work/workUi'
import { Avatar } from '../StaffCard'
import { useNow } from '../status'
import { useDecide } from '../useDecide'
import { useDecidePhases } from '../today/decidePhases'
import { resetTime } from '../AlertBar'
import { approvalImpactItems } from '../staffPanel/parts'
import { shownHold, staffStatusText, staffTone } from '../staffPanel/staffTone'
import { holdText, useHeldOfStaff } from '@/components/hold-badge'
import { useBackLayer } from '@/mobile/backStack'
import { UNDO_MS, useIslandUi, type PendingStop } from './islandUi'
import { AutoApproveBadge, AutoApproveChip } from '../AutoApproveMark'
import { FirstHint } from '../FirstHint'
import type { IslandBand } from '../islandBand'

// 다이나믹 아일랜드 (34절, 시안 renewal/island/mockup.html · 대표 결정 B안).
// 평소 알약 → 새 일이 생기면 한 줄 알림(자동) → 누를 때만 크게 펼친 카드. PC는 창 맨 위 줄 가운데, 폰은 화면 맨 위 가운데.
// 결재·질문·완료 확인·멈추기는 결재함·업무 보드와 같은 함수를 그대로 부른다

/** 앱 안 일반 알림(showToast) — lib/toast.tsx가 넘긴다. 사용자가 방금 한 일의 결과라 다른 한 줄 알림보다 먼저 보인다 */
export interface IslandNote {
  key: string
  kind?: 'ok' | 'err'
  title: string
  desc?: string
  actions?: { label: string; onClick(): void }[]
  /** 알림을 누르면 갈 곳 */
  open?: () => void
  close(): void
}

/** 저절로 닫히는 완료 한 줄 알림 시간 (지금 알림 규칙과 같음) */
const DONE_MS = 4000
/** 폰: 결재·질문·오류·사용량 한 줄도 이만큼 보이면 접는다 — 머리 위에 덮어 뜨므로(12-11 대표 지시) 계속 남으면 '뒤로'·설정 버튼을 막는다.
 *  할 일은 아래 탭 숫자와 결재함·업무에 그대로 남는다. PC는 창 맨 위 줄이라 가리지 않아 닫을 때까지 남긴다 */
const PHONE_LINE_MS = 6000
/** 허용 직후 "허용했어요"를 보이는 시간 */
const ALLOWED_MS = 2000
/** 이 시각 전에 끝난 일은 한 줄로 늘어나지 않는다(앱을 켜기 전 일) */
const SHOWN_SINCE = Date.now()
/** 펼친 카드 직원 줄 — 이만큼만 보이고 나머지는 '더 보기'. 폰은 위에 할 일·경고·완료 칸이 있을 때만 3명 (시안 4번) */
const ROWS_MAX = { pc: 5, phone: 5, phoneBusy: 3 } as const

type Variant = 'pc' | 'phone'

/** 다른 PC 창: 한 줄 알림 왼쪽 끝에 늘 붙는 연결 칸 (features/PcIsland) — 이 PC 창은 없음 */
const LeadContext = createContext<ReactNode>(null)

const lastHangul = (name: string) => {
  const c = name.charCodeAt(name.length - 1)
  return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : -1
}
/** 한국어일 때만 이름 뒤 조사 (한리뷰가·강백엔이 / 강백엔을·이디자를) */
const subj = (name: string) => (getLang() === 'ko' ? name + (lastHangul(name) > 0 ? '이' : '가') : name)
const obj = (name: string) => (getLang() === 'ko' ? name + (lastHangul(name) > 0 ? '을' : '를') : name)

/** 직원 줄 순서: 결재 기다림 → 오류 → 일하는 중 → 쉬는 중 */
const rowOrder = (s: Staff) => {
  const tone = staffTone(s)
  return tone === 'wait' ? 0 : tone === 'err' ? 1 : tone === 'info' ? 2 : 3
}
const canStop = (s: Staff) => s.kind === 'hired' && (s.status === 'working' || s.status === 'waiting' || s.status === 'netWait')

function useIslandData() {
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const planUsage = useOffice((s) => s.planUsage)
  // 연습 중에는 직원 줄·'n명 일하는 중'도 연습 직원만 — 오늘의 업무 '연습 업무만 보여요'와 같게. 진짜 결재·오류 알림은 놓치지 않게 그대로 둔다
  const isPractice = useOffice((s) => isTutorialRunning(s.tutorial))
  return useMemo(() => {
    const reviews = tasks.filter((tk) => tk.status === 'review').sort((a, b) => b.updatedAt - a.updatedAt)
    const listed = isPractice ? staff.filter((s) => s.isPractice) : staff
    // 연습 직원 알림을 앞에 — 안내가 누르라는 [허용]이 밀린 진짜 결재 뒤로 숨지 않게
    const firstIds = isPractice ? new Set(listed.map((s) => s.id)) : undefined
    const alerts = sortAlerts(islandAlerts({ staff, planUsage, doneTasks: reviews }), firstIds)
    const people = listed.filter((s) => !s.isQuick && s.status !== 'offline').sort((a, b) => rowOrder(a) - rowOrder(b))
    const working = listed.filter(isShownWorking).length
    return { staff, tasks, reviews, alerts, firstIds, people, working, usage: topPlanUsage(planUsage) }
  }, [staff, tasks, planUsage, isPractice])
}
/** 앱이 앞에 보이는 중인지 */
const useIsPageVisible = () =>
  useSyncExternalStore(
    (onChange) => (document.addEventListener('visibilitychange', onChange), () => document.removeEventListener('visibilitychange', onChange)),
    () => document.visibilityState === 'visible',
  )

type IslandData = ReturnType<typeof useIslandData>

/**
 * 아일랜드 전체 — 평소 알약 / 한 줄 알림 / 펼친 카드 중 하나를 그린다.
 * 다른 PC 창(features/PcIsland)은 lead(연결 칸)를 한 줄 알림 앞에 붙이고, 평소 알약 대신 idle을, 알림 줄보다 먼저 status(다시 연결·끊김)를 그린다.
 * band(features/islandBand)는 이어지는 상태(브라우저 열어 둠 등) 한 줄 — 알림이 없을 때 평소 알약 자리에
 */
export function IslandView({ variant, note, lead, idle, status, band }: { variant: Variant; note: IslandNote | null; band?: IslandBand | null; lead?: ReactNode; idle?: ReactNode; status?: ReactNode }) {
  const data = useIslandData()
  const { isOpen, dismissed, stops, open, dismiss } = useIslandUi()
  const { held: isCardHeld, isOpen: isCardOpen } = useHeld(isOpen || null, EXIT_MS.island)
  const counts = pillCounts(data.alerts)
  const line = isOpen ? null : lineAlert(data.alerts, dismissed, SHOWN_SINCE, data.firstIds)
  const stop = Object.values(stops)[0]
  const pillRef = useRef<HTMLButtonElement>(null)

  // 완료 한 줄 알림은 4초 뒤 저절로 닫힘 (마우스를 올리면 기다림)
  const [isHover, setHover] = useState(false)
  const lineKey = line?.isTransient ? line.key : null
  useEffect(() => {
    if (!lineKey || isHover) return
    const timer = setTimeout(() => dismiss(lineKey), DONE_MS)
    return () => clearTimeout(timer)
  }, [lineKey, isHover, dismiss])

  // 폰: 저절로 안 닫히는 한 줄도 6초 뒤 접는다. ✕를 누른 것처럼 지금 있는 알림을 모두 본 것으로 — 하나씩 이어서 뜨지 않게. 새 알림이 오면 다시 6초.
  // 다른 알림(note·멈춤)이 앞에 있거나 앱이 뒤에 가 있는 동안은 아직 못 본 것이라 세지 않는다. 연습은 이 줄을 눌러야 넘어가므로 남긴다
  const isPracticing = useOffice((s) => isTutorialRunning(s.tutorial))
  const isVisible = useIsPageVisible()
  const foldKeys = variant === 'phone' && line && !line.isTransient && !stop && !note && !status && !isPracticing && isVisible ? data.alerts.map((a) => a.key).join('\n') : null
  useEffect(() => {
    if (!foldKeys || isHover) return
    const timer = setTimeout(() => dismiss(...foldKeys.split('\n')), PHONE_LINE_MS)
    return () => clearTimeout(timer)
  }, [foldKeys, isHover, dismiss])

  // 카드를 열면 지금 있는 알림은 본 것으로 — 닫은 뒤 같은 알림이 다시 한 줄로 늘어나지 않게
  const openCard = () => {
    dismiss(...data.alerts.map((a) => a.key))
    open()
  }
  // 카드가 닫히면(닫힘 움직임까지 끝나면) 초점을 알약으로 돌려준다 — 카드 안에 초점이 있었을 때만
  const hadFocus = useRef(false)
  useEffect(() => {
    if (isCardHeld) {
      const onFocus = () => (hadFocus.current = !!document.activeElement?.closest('.isl-card'))
      onFocus()
      document.addEventListener('focusin', onFocus)
      return () => document.removeEventListener('focusin', onFocus)
    }
    if (hadFocus.current) pillRef.current?.focus({ preventScroll: true })
    hadFocus.current = false
  }, [isCardHeld])

  // 처음 한 번 힌트: 허락 묻기·일 끝남 한 줄 알림이 실제로 떠 있을 때만 띄워 아일랜드 자리를 가리킨다 (사용량 경고·일반 알림·연결 상태 줄에는 안 띄운다).
  // 가리키는 자리(data-tour)는 늘 달아 둔다 — 완료 줄이 4초 뒤 알약으로 돌아가도 말풍선이 화면 아래로 튀지 않게
  const isAlertLine = !isCardHeld && !stop && !note && !status && !band?.isUrgent && (line?.kind === 'ask' || line?.kind === 'done')

  let body: ReactNode
  if (isCardHeld)
    body = <IslandCard variant={variant} data={data} isClosing={!isCardOpen} />
  else if (stop) body = <StopLine variant={variant} stop={stop} />
  else if (note) body = <NoteLine variant={variant} note={note} more={lineMore(data.alerts, null)} />
  else if (status) body = status
  else if (band?.isUrgent) body = band.node
  else if (line) body = <AlertLine variant={variant} alert={line} data={data} more={lineMore(data.alerts, line)} onOpen={openCard} />
  else if (band) body = band.node
  else if (idle) body = idle
  // 폰은 평소 알약을 그리지 않는다 — 알림이 올 때만 섬이 뜨고, 평소엔 위 자리도 비우지 않는다 (12-11 대표 지시). 태블릿 가로·PC는 그대로
  else if (variant === 'pc')
    body = (
      <>
        <Pill ref={pillRef} variant={variant} working={data.working} asks={counts.asks} more={counts.more} onOpen={openCard} />
        {/* 완전 자율 켜짐 칩은 알약 안이 아니라 옆 형제 버튼 — 버튼 중첩·클릭 겹침 방지 */}
        <AutoApproveChip />
      </>
    )
  else body = null

  // 폰: 알림(과 그 알림에서 연 카드)은 머리 줄 위에 덮어 뜬다 — 알림이 와도 화면을 내리지 않는다 (12-11 대표 지시). 위 여백은 늘 상태 표시줄 자리(--island-top)만

  return (
    <div onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)} onPointerLeave={() => setHover(false)} data-tour="island-line" className={cn('flex items-center justify-center gap-1.5', variant === 'phone' && 'w-full')}>
      <LeadContext value={lead}>{body}</LeadContext>
      {/* 말풍선은 body로 — 아일랜드를 감싼 틀이 가운데 맞춤 transform(PC)·손가락 통과(폰)라 그 안에서는 자리도 누르기도 틀어진다 */}
      {createPortal(<FirstHint id="island" target="island-line" sides={['below']} isOn={isAlertLine} />, document.body)}
    </div>
  )
}

/* ---------- 평소 알약 ---------- */
function Pill({ ref, variant, working, asks, more, onOpen }: { ref: React.Ref<HTMLButtonElement>; variant: Variant; working: number; asks: number; more: number; onOpen(): void }) {
  const label = working > 0 ? t('island.working', { n: working }) : t('island.idle')
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      aria-label={[label, asks > 0 && t('island.asksN', { n: asks }), more > 0 && t('island.more', { n: more }), t('island.expand')].filter(Boolean).join(' · ')}
      className={cn('island isl-pill focus-ring', variant === 'phone' && 'isl-ph')}
    >
      <i aria-hidden className={cn('isl-dot', working > 0 && 'on')} />
      {label}
      {asks > 0 && (
        <span className="isl-cnt">
          <b>{asks}</b>
          {t('island.asks')}
        </span>
      )}
      {more > 0 && <span className="isl-more">{t('island.more', { n: more })}</span>}
    </button>
  )
}

/* ---------- 한 줄 알림 ---------- */
type Tone = 'ok' | 'err' | 'prog' | 'wait'

export function LineShell({ variant, tone, icon, title, sub, more, second, act, onAct, onBody, onClose, timer, role = 'status' }: {
  variant: Variant
  tone: Tone
  icon?: ReactNode
  title: string
  sub?: string
  more?: number
  /** act 앞에 놓는 덜 중요한 버튼 */
  second?: { label: string; run(): void }
  act?: ReactNode
  onAct?: () => void
  onBody?: () => void
  /** 없으면 ✕가 없다 (상태가 끝나야 사라지는 줄) */
  onClose?: () => void
  /** 남은 시간 줄 (ms) */
  timer?: number
  role?: 'status' | 'alert'
}) {
  const lead = useContext(LeadContext)
  const text = (
    <>
      {title}
      {sub && <span> {sub}</span>}
    </>
  )
  return (
    <div role={role} aria-live={role === 'alert' ? 'assertive' : 'polite'} className={cn('island isl-line island-grow', variant === 'phone' && 'isl-ph', !!lead && 'has-lead')}>
      {lead}
      <span aria-hidden className={cn('isl-ico', tone)}>
        {icon ?? toneIcon(tone)}
      </span>
      {onBody ? (
        <button type="button" onClick={onBody} className="isl-tt focus-ring text-left">
          {text}
        </button>
      ) : (
        <div className="isl-tt">{text}</div>
      )}
      {!!more && <span className="isl-more">{t('island.more', { n: more })}</span>}
      {second && (
        <button type="button" onClick={second.run} className="isl-lk is-second focus-ring">
          {second.label}
        </button>
      )}
      {act && (
        <button type="button" onClick={onAct} className="isl-lk focus-ring">
          {act}
        </button>
      )}
      {/* 폰은 평소 알약이 없어 완전 자율 칩을 알림 줄 닫기 앞에 둔다 */}
      {variant === 'phone' && <AutoApproveChip />}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('toast.close')} className="isl-xb focus-ring">
          <XIcon className={variant === 'phone' ? 'size-[18px]' : 'size-[15px]'} strokeWidth={2.2} />
        </button>
      )}
      {timer && <i aria-hidden className="isl-timer" style={{ '--t': `${timer}ms` } as React.CSSProperties} />}
    </div>
  )
}

const toneIcon = (tone: Tone) =>
  tone === 'ok' ? <CheckIcon className="size-[13px]" strokeWidth={3} /> : tone === 'err' ? <b>!</b> : tone === 'prog' ? <b>?</b> : <HandGlyph />

/** 손 든 모양 (결재 기다림) — 시안 아이콘 그대로 */
function HandGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </svg>
  )
}

function AlertLine({ variant, alert, data, more, onOpen }: { variant: Variant; alert: IslandAlert; data: IslandData; more: number; onOpen(): void }) {
  const dismiss = useIslandUi((s) => s.dismiss)
  const setView = useOffice((s) => s.setView)
  // 닫으면 지금 있는 알림을 모두 본 것으로 — 다음 결재가 이어서 늘어나지 않고 알약(승인 대기 n · 외 n건)으로 돌아간다 (시안 9번)
  const close = () => dismiss(...data.alerts.map((x) => x.key))
  const who = data.staff.find((s) => s.id === alert.staffId)
  const name = who?.name ?? ''
  const common = { variant, more, onBody: onOpen, onClose: close, act: t('island.open'), onAct: onOpen }
  if (alert.kind === 'ask') {
    const a = who?.approvals.find((x) => x.id === alert.approvalId)
    return alert.isQuestion ? (
      <LineShell {...common} tone="prog" title={t('island.line.question', { who: subj(name) })} sub={a?.questions?.[0]?.question} />
    ) : (
      <LineShell {...common} tone="wait" title={t('island.line.ask', { who: subj(name) })} sub={a ? approvalHeadline(a) : undefined} />
    )
  }
  if (alert.kind === 'error') return <LineShell {...common} role="alert" tone="err" title={t('island.line.error', { who: subj(name) })} sub={who?.activity} />
  if (alert.kind === 'usage')
    return (
      <LineShell
        {...common}
        tone={alert.level === 'over' ? 'err' : 'wait'}
        icon={<GaugeIcon className="size-[13px]" strokeWidth={2.6} />}
        title={t('island.line.usage', { n: alert.percent ?? 0 })}
        sub={t(alert.level === 'over' ? 'island.usage.over' : 'island.usage.warn')}
        act={t('island.usage.view')}
        onAct={() => {
          close()
          setView('payroll')
        }}
      />
    )
  const task = data.tasks.find((tk) => tk.id === alert.taskId)
  return <LineShell {...common} tone="ok" title={t('island.line.done', { who: subj(name) })} sub={task?.title} timer={DONE_MS} />
}

function NoteLine({ variant, note, more }: { variant: Variant; note: IslandNote; more: number }) {
  const isErr = note.kind === 'err'
  const action = note.actions?.[0]
  const run = (fn: () => void) => () => {
    note.close()
    fn()
  }
  return (
    <LineShell
      variant={variant}
      role={isErr ? 'alert' : 'status'}
      tone={isErr ? 'err' : note.kind === 'ok' ? 'ok' : 'prog'}
      icon={isErr ? undefined : <CheckIcon className="size-[13px]" strokeWidth={3} />}
      title={note.title}
      sub={note.desc}
      more={more}
      onBody={note.open && run(note.open)}
      act={action?.label}
      onAct={action && run(action.onClick)}
      onClose={note.close}
      timer={isErr ? undefined : DONE_MS}
    />
  )
}

/** 카드를 닫은 채 멈췄을 때: 같은 내용을 한 줄로 5초 */
function StopLine({ variant, stop }: { variant: Variant; stop: PendingStop }) {
  const { undoStop, flushStop } = useIslandUi()
  const left = useSecondsLeft(stop.at, UNDO_MS)
  return (
    <LineShell
      variant={variant}
      tone="prog"
      icon={<PauseIcon className="size-3" strokeWidth={2.6} />}
      title={t('island.stopped', { whom: obj(stop.name) })}
      sub={t('island.stoppedSub')}
      act={
        <>
          {t('island.undo')} <b className="opacity-60">{left}</b>
        </>
      }
      onAct={() => undoStop(stop.staffId)}
      onClose={() => flushStop(stop.staffId)}
      timer={UNDO_MS}
    />
  )
}

function useSecondsLeft(at: number, ms: number) {
  const now = useNow(250)
  return Math.max(1, Math.ceil((at + ms - now) / 1000))
}

/* ---------- 펼친 카드 (B안) ---------- */
function IslandCard({ variant, data, isClosing }: { variant: Variant; data: IslandData; isClosing: boolean }) {
  const close = useIslandUi((s) => s.close)
  const stops = useIslandUi((s) => s.stops)
  const setView = useOffice((s) => s.setView)
  const ref = useRef<HTMLDivElement>(null)
  const foldRef = useRef<HTMLButtonElement>(null)
  const [showAll, setShowAll] = useState(false)
  const [allowed, setAllowed] = useState<{ name: string; at: number } | null>(null)
  const isPhone = variant === 'phone'

  const asks = data.alerts.filter((a) => a.kind === 'ask')
  const errors = data.alerts.filter((a) => a.kind === 'error')
  const usage = data.alerts.find((a) => a.kind === 'usage')
  const counts = pillCounts(data.alerts)

  // 펼치면 [접기]에 초점 (엔터로 실수 허용이 없게). 닫힌 뒤 알약으로 돌려주는 일은 IslandView가 한다
  useEffect(() => {
    foldRef.current?.focus({ preventScroll: true })
  }, [])

  // 바깥을 누르면 닫힘 (PC — 폰은 뒤 가림막이 받는다)
  useEffect(() => {
    if (isPhone || isClosing) return
    const onDown = (e: globalThis.PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [isPhone, isClosing, close])

  useEffect(() => {
    if (!allowed) return
    const timer = setTimeout(() => setAllowed(null), ALLOWED_MS)
    return () => clearTimeout(timer)
  }, [allowed])

  useBackLayer(!isClosing, close)
  // Esc는 언제나 닫기, Tab은 카드 안에서만 돈다
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  // 폰: 카드를 위로 쓸어 올리면 닫힘 (손잡이·머리줄에서)
  const swipe = useRef<number | null>(null)
  const swipeHandlers = isPhone
    ? {
        onPointerDown: (e: PointerEvent) => {
          swipe.current = e.clientY
        },
        onPointerUp: (e: PointerEvent) => {
          if (swipe.current != null && swipe.current - e.clientY > 40) close()
          swipe.current = null
        },
      }
    : {}

  const go = (fn: () => void) => () => {
    close()
    fn()
  }
  // 오류로 멈춘 직원은 위 경고 칸에 있으니 직원 목록에서는 뺀다 (시안 9번)
  const people = data.people.filter((s) => !errors.some((e) => e.staffId === s.id))
  const hasTop = asks.length > 0 || !!allowed
  const hasUpper = hasTop || errors.length > 0 || !!usage || data.reviews.length > 0
  const rowsMax = isPhone && hasUpper ? ROWS_MAX.phoneBusy : ROWS_MAX[variant]
  const shownPeople = showAll ? people : people.slice(0, rowsMax)

  return (
    <>
      {isPhone && <div aria-hidden onClick={close} className={cn('isl-scrim', isClosing && 'out')} />}
      <div
        ref={ref}
        role="dialog"
        aria-modal={isPhone || undefined}
        aria-label={t('island.cardLabel')}
        onKeyDown={onKeyDown}
        className={cn('island isl-card', isPhone && 'isl-ph', isClosing ? 'isl-card-out' : 'isl-card-in')}
      >
        <div className="isl-hd" {...swipeHandlers}>
          <i aria-hidden className={cn('isl-dot', data.working > 0 && 'on')} />
          {data.working > 0 ? t('island.working', { n: data.working }) : t('island.idle')}
          {counts.asks > 0 && <span className="isl-hcnt">{t('island.asksN', { n: counts.asks })}</span>}
          <span className="flex-1" />
          <button ref={foldRef} type="button" onClick={close} className="isl-ib focus-ring">
            <ChevronUpIcon className="size-3.5" strokeWidth={2.4} />
            {t('island.fold')}
          </button>
        </div>
        <AutoApproveBadge variant="island" className="isl-auto" />

        <div className="isl-body">
          {hasTop && (
            <>
              <SectionHead title={t('island.sec.todo')} right={asks.length > 0 ? t('island.count', { n: asks.length }) : undefined} />
              {allowed && <AllowedRow name={allowed.name} at={allowed.at} />}
              {asks.length > 0 && <AskPager asks={asks} data={data} onAllowed={(name) => setAllowed({ name, at: Date.now() })} onGo={go} />}
            </>
          )}

          {(errors.length > 0 || usage) && (
            <>
              <SectionHead title={t('island.sec.warn')} right={t('island.count', { n: errors.length + (usage ? 1 : 0) })} />
              <div className="isl-rows">
                {errors.map((e) => {
                  const s = data.staff.find((x) => x.id === e.staffId)
                  return s ? <ErrorRow key={e.key} staff={s} onChat={go(() => useOffice.getState().select(s.id))} /> : null
                })}
                {usage && <UsageRow alert={usage} resetsAt={data.usage?.resetsAt ?? null} onView={go(() => setView('payroll'))} />}
              </div>
            </>
          )}

          {data.reviews.length > 0 && (
            <>
              <SectionHead title={t('island.sec.done')} right={t('island.count', { n: data.reviews.length })} />
              <DonePager tasks={data.reviews} data={data} onGo={go} />
            </>
          )}

          <SectionHead title={t('island.sec.staff')} right={t('island.people', { n: people.length })} />
          <div className="isl-rows">
            {shownPeople.map((s) =>
              stops[s.id] ? (
                <UndoRow key={s.id} stop={stops[s.id]} staff={s} />
              ) : (
                <StaffRow key={s.id} staff={s} task={currentTaskOf(s, data.tasks)} onChat={go(() => useOffice.getState().select(s.id))} />
              ),
            )}
          </div>
          {!showAll && people.length > rowsMax && (
            <button type="button" onClick={() => setShowAll(true)} className="isl-morerow focus-ring">
              {t('island.moreStaff', { n: people.length - rowsMax })}
              <ChevronDownIcon className="size-[13px]" strokeWidth={2.4} />
            </button>
          )}
          <button type="button" onClick={go(() => setView('board'))} className="isl-fb focus-ring">
            {t('island.toBoardBtn')}
            <ChevronRightIcon className="size-3.5" strokeWidth={2.4} />
          </button>
        </div>
        {isPhone && <div aria-hidden className="isl-grab" {...swipeHandlers} />}
      </div>
    </>
  )
}

function SectionHead({ title, right }: { title: string; right?: string }) {
  return (
    <div className="isl-sh">
      {title}
      <span className="flex-1" />
      {right && <span className="isl-n">{right}</span>}
    </div>
  )
}

function Pager({ i, n, onMove }: { i: number; n: number; onMove(i: number): void }) {
  if (n < 2) return null
  return (
    <span className="isl-pager">
      <button type="button" aria-label={t('island.prev')} disabled={i === 0} onClick={() => onMove(i - 1)} className="focus-ring">
        <ChevronLeftIcon className="size-3.5" strokeWidth={2.4} />
      </button>
      <span>
        {i + 1}/{n}
      </span>
      <button type="button" aria-label={t('island.next')} disabled={i === n - 1} onClick={() => onMove(i + 1)} className="focus-ring">
        <ChevronRightIcon className="size-3.5" strokeWidth={2.4} />
      </button>
    </span>
  )
}

/** 결재·질문 묶음: 한 장씩, [이전][다음]. 처리하면 같은 자리 다음 것이 올라온다 */
function AskPager({ asks, data, onAllowed, onGo }: { asks: IslandAlert[]; data: IslandData; onAllowed(name: string): void; onGo(fn: () => void): () => void }) {
  const [page, setPage] = useState(0)
  const i = clampPage(page, asks.length)
  const alert = asks[i]
  const staff = data.staff.find((s) => s.id === alert.staffId)
  const a = staff?.approvals.find((x) => x.id === alert.approvalId)
  if (!staff || !a) return null
  const pager = <Pager i={i} n={asks.length} onMove={setPage} />
  return a.questions ? (
    <QuestionBox key={a.id} a={a} staff={staff} pager={pager} onGo={onGo} />
  ) : (
    <ApprovalBox key={a.id} a={a} staff={staff} pager={pager} onAllowed={() => onAllowed(staff.name)} onGo={onGo} />
  )
}

function Who({ staff, label, pager }: { staff: Pick<Staff, 'avatar' | 'name' | 'teamId'>; label: string; pager?: ReactNode }) {
  return (
    <div className="isl-who">
      <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="isl-av sm" />
      <b>{staff.name}</b>
      {label}
      <span className="flex-1" />
      {pager}
    </div>
  )
}

function ApprovalBox({ a, staff, pager, onAllowed, onGo }: { a: Approval; staff: Staff; pager: ReactNode; onAllowed(): void; onGo(fn: () => void): () => void }) {
  const now = useNow(30_000)
  const { decide, isBusy, isFailed } = useDecide(a.id)
  const isRisky = isRiskyApproval(a)
  // 업무 연습의 허락은 [허용]만 — 펼친 알림 줄에서는 토스트가 접을 때까지 미뤄지므로 상자 안에 바로 한 줄 띄운다
  const [isRejectBlocked, setIsRejectBlocked] = useState(false)
  const reject = () => (staff.isPractice ? setIsRejectBlocked(true) : void decide(false))
  const allow = async () => {
    await decide(true)
    // 성공이면 결재가 목록에서 빠지며 이 상자도 사라진다 — 그 자리에 "허용했어요" 2초
    if (useDecidePhases.getState()[a.id]?.phase === 'done') onAllowed()
  }
  return (
    <div className="isl-box">
      <Who staff={staff} label={t('island.who.ask', { time: formatElapsed(now - a.createdAt) })} pager={pager} />
      <p className="isl-sent">{approvalHeadline(a)}</p>
      <ul className="isl-imp">
        {approvalImpactItems(a).map((it) => (
          <li key={it} className={cn('isl-chip', isRisky ? 'danger' : 'safe')}>
            {it}
          </li>
        ))}
      </ul>
      {isRisky && (
        <div className="isl-why">
          <LockIcon className="size-[15px] shrink-0" strokeWidth={2.2} />
          <span>{t('island.riskyWhy')}</span>
        </div>
      )}
      {isFailed && <p className="isl-fail">{t('island.failed')}</p>}
      {isRejectBlocked && (
        <div className="isl-why" role="status">
          <LockIcon className="size-[15px] shrink-0" strokeWidth={2.2} />
          <span>{t('tutorial.task.approval.rejectBlocked')}</span>
        </div>
      )}
      <div className="isl-btns">
        <button type="button" disabled={isBusy} onClick={reject} className="isl-b2 focus-ring">
          {t('island.reject')}
        </button>
        {isRisky ? (
          <button type="button" onClick={onGo(() => useOffice.getState().openApprovalInInbox(a.id))} className="isl-b1 w focus-ring">
            {t('island.details')}
            <ExternalLinkIcon className="size-3.5" strokeWidth={2.4} />
          </button>
        ) : (
          <button type="button" disabled={isBusy} onClick={() => void allow()} className="isl-b1 focus-ring">
            {t('island.allow')}
          </button>
        )}
      </div>
    </div>
  )
}

/** 질문: 한 질문·하나 고르기·선택지 2~4개면 버튼으로 바로 답, 아니면 [대화에서 답하기]만 */
function QuestionBox({ a, staff, pager, onGo }: { a: Approval; staff: Staff; pager: ReactNode; onGo(fn: () => void): () => void }) {
  const now = useNow(30_000)
  const [busy, setBusy] = useState<string | null>(null)
  const [isFailed, setFailed] = useState(false)
  const q = a.questions?.[0]
  if (!q) return null
  const isQuick = isInstantQuestion(a.questions)
  const toChat = onGo(() => useOffice.getState().select(staff.id))
  const answer = async (label: string) => {
    setBusy(label)
    setFailed(false)
    const ok = await window.office.answerQuestion(a.id, { [q.question]: label }).catch(() => false)
    setBusy(null)
    if (!ok) setFailed(true)
  }
  return (
    <div className="isl-box">
      <Who staff={staff} label={t('island.who.question', { time: formatElapsed(now - a.createdAt) })} pager={pager} />
      <p className="isl-sent">{q.question}</p>
      {isQuick ? (
        <>
          <div className="isl-opts">
            {q.options.map((o) => (
              <button key={o.label} type="button" disabled={busy !== null} onClick={() => void answer(o.label)} className="isl-opt focus-ring">
                {o.label}
                {o.description && <small>{o.description}</small>}
              </button>
            ))}
          </div>
          {isFailed && <p className="isl-fail">{t('island.failed')}</p>}
          <button type="button" onClick={toChat} className="isl-tl focus-ring">
            <MessageCircleIcon className="size-3.5" strokeWidth={2.4} />
            {t('island.answerInChat')}
          </button>
        </>
      ) : (
        <>
          <p className="isl-note">{t('island.answerInChatWhy')}</p>
          <div className="isl-btns">
            <button type="button" onClick={toChat} className="isl-b1 focus-ring">
              <MessageCircleIcon className="size-3.5" strokeWidth={2.4} />
              {t('island.answerInChat')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function AllowedRow({ name, at }: { name: string; at: number }) {
  return (
    <div className="isl-done-row" key={at}>
      <span aria-hidden className="isl-ico ok lg">
        <CheckIcon className="size-[15px]" strokeWidth={3} />
      </span>
      <div>
        <b>{t('island.allowed')}</b>
        <span>{t('island.allowedSub', { name })}</span>
      </div>
      <i aria-hidden className="isl-bar ok" style={{ '--t': `${ALLOWED_MS}ms` } as React.CSSProperties} />
    </div>
  )
}

/** 완료 보고 묶음: [결과 보기][확인했어요] — 확인했어요는 업무 보드·직원 패널의 '검토 완료'와 같은 동작 */
function DonePager({ tasks, data, onGo }: { tasks: Task[]; data: IslandData; onGo(fn: () => void): () => void }) {
  const now = useNow(30_000)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [isFailed, setFailed] = useState(false)
  const i = clampPage(page, tasks.length)
  const task = tasks[i]
  const staff = data.staff.find((s) => s.id === task.assigneeId)
  const confirm = async () => {
    setBusy(true)
    setFailed(false)
    const ok = await window.office
      .updateTask(task.id, { status: 'done' })
      .then(() => true)
      .catch(() => false)
    setBusy(false)
    if (!ok) setFailed(true)
  }
  const summary = summaryLine(task.result ?? '')
  return (
    <div className="isl-box">
      <div className="isl-who">
        <span aria-hidden className="isl-ico ok">
          <CheckIcon className="size-[13px]" strokeWidth={3} />
        </span>
        {staff && <b>{staff.name}</b>}
        {t('island.who.done', { time: formatElapsed(now - task.updatedAt) })}
        <span className="flex-1" />
        <Pager i={i} n={tasks.length} onMove={setPage} />
      </div>
      <p className="isl-sent">{t('island.doneSentence', { title: task.title })}</p>
      {summary && <p className="isl-note line-clamp-2">{summary}</p>}
      {isFailed && <p className="isl-fail">{t('island.failed')}</p>}
      <div className="isl-btns">
        <button type="button" onClick={onGo(() => openWorkCard(task.id))} className="isl-b2 focus-ring">
          {t('island.seeResult')}
        </button>
        <button type="button" disabled={busy} onClick={() => void confirm()} className="isl-b1 focus-ring">
          {t('island.confirmDone')}
        </button>
      </div>
    </div>
  )
}

const ST_CLASS: Record<ReturnType<typeof staffTone>, string> = { wait: 'wait', question: 'wait', err: 'err', info: 'work', ok: 'work', neutral: 'idle', pause: 'idle' }

function StaffRow({ staff, task, onChat }: { staff: Staff; task: Task | null; onChat(): void }) {
  const stopLater = useIslandUi((s) => s.stopLater)
  const now = useNow(30_000)
  const tone = staffTone(staff)
  // 쉬는 중인데 한도로 보류된 일이 있으면 '한도로 보류 · 오후 6:30 시작' (주황)
  const held = shownHold(staff, useHeldOfStaff(staff.id))
  const doing = task?.title ?? (staff.status === 'idle' ? '' : staff.activity)
  const since = tone === 'info' || tone === 'wait' ? formatElapsed(now - staff.statusSince) : ''
  const stop = () =>
    stopLater({ staffId: staff.id, name: staff.name, taskTitle: task?.title }, () => {
      // 업무 보드 카드 멈추기·직원 멈추기와 같은 길 (StaffProfile과 같음: 진행 중 카드가 있으면 그 카드, 없으면 직원이 하던 것)
      void (task ? window.office.stopTask(task.id) : window.office.interrupt(staff.id))
    })
  return (
    <div className="isl-row">
      <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="isl-av" />
      <div className="isl-rt">
        <b>
          {staff.name}
          <em className={cn('isl-st', held ? 'wait' : ST_CLASS[tone])}>{held ? holdText(held) : staffStatusText(staff)}</em>
        </b>
        {(doing || since) && <span>{[doing, since].filter(Boolean).join(' · ')}</span>}
      </div>
      <button type="button" onClick={onChat} className="isl-sb focus-ring">
        <MessageCircleIcon className="size-3.5" strokeWidth={2.2} />
        {t('island.chat')}
      </button>
      {canStop(staff) && (
        <button type="button" onClick={stop} className="isl-sb focus-ring">
          <PauseIcon className="size-[13px]" strokeWidth={2.2} />
          {t('island.stop')}
        </button>
      )}
    </div>
  )
}

function UndoRow({ stop, staff }: { stop: PendingStop; staff: Staff }) {
  const undoStop = useIslandUi((s) => s.undoStop)
  const left = useSecondsLeft(stop.at, UNDO_MS)
  return (
    <div className="isl-undo-row">
      <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="isl-av" />
      <div className="isl-rt">
        <b>{t('island.stopped', { whom: obj(stop.name) })}</b>
        <span>{[stop.taskTitle, t('island.stoppedSub')].filter(Boolean).join(' · ')}</span>
      </div>
      <button type="button" onClick={() => undoStop(stop.staffId)} className="isl-sb link focus-ring">
        <Undo2Icon className="size-3.5" strokeWidth={2.4} />
        {t('island.undo')} <b className="opacity-60">{left}</b>
      </button>
      <i aria-hidden className="isl-bar" style={{ '--t': `${UNDO_MS}ms` } as React.CSSProperties} />
    </div>
  )
}

function ErrorRow({ staff, onChat }: { staff: Staff; onChat(): void }) {
  return (
    <div className="isl-row err">
      <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="isl-av" />
      <div className="isl-rt">
        <b>
          {staff.name}
          <em className="isl-st err">{t('island.errState')}</em>
        </b>
        {staff.activity && <span>{staff.activity}</span>}
      </div>
      {/* 한도·오류가 풀린 뒤 못 끝낸 일(카드·대화 지시)을 같은 내용으로 다시 보낸다 — 일일이 다시 묻지 않게 (12-07 대표) */}
      <button type="button" onClick={() => void window.office.retryFailed(staff.id)} className="isl-sb focus-ring">
        <RotateCwIcon className="size-3.5" strokeWidth={2.2} />
        {t('island.retry')}
      </button>
      <button type="button" onClick={onChat} className="isl-sb focus-ring">
        <MessageCircleIcon className="size-3.5" strokeWidth={2.2} />
        {t('island.chat')}
      </button>
    </div>
  )
}

function UsageRow({ alert, resetsAt, onView }: { alert: IslandAlert; resetsAt: number | null; onView(): void }) {
  const isOver = alert.level === 'over'
  return (
    <div className={cn('isl-row', isOver ? 'err' : 'warn')}>
      <span aria-hidden className={cn('isl-ico lg', isOver ? 'err' : 'wait')}>
        <GaugeIcon className="size-[15px]" strokeWidth={2.4} />
      </span>
      <div className="isl-rt">
        <b>{t('island.line.usage', { n: alert.percent ?? 0 })}</b>
        <span>{resetsAt ? t('v3onb.alert.planDesc', { time: resetTime(resetsAt) }) : t(isOver ? 'island.usage.over' : 'island.usage.warn')}</span>
      </div>
      <button type="button" onClick={onView} className="isl-sb focus-ring">
        {t('island.usage.view')}
      </button>
    </div>
  )
}
