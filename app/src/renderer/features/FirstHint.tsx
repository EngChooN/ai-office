// 화면을 처음 열 때 한 번만 뜨는 짧은 힌트 (handoff onboarding-shorten ②)
// 띄울지는 shared/firstHints.ts 규칙, 본 기록은 앱 설정(seenHints·isHintsOff) — 뜨는 순간 본 것으로 저장하고, 화면에서는 닫을 때까지 둔다
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { countsAsStaff } from '@shared/quickChat'
import { hasDoneFirstTask } from '@/lib/firstTaskDone'
import { shouldShowHint, type FirstHintId } from '@shared/firstHints'
import { DONE_STEP } from '@shared/tutorial'
import { t, type TKey } from '@shared/i18n'
import { useTourTarget } from './CoachTour'
import { placeTip, TIP_MARGIN, type TipSide } from './coachTip'
import { IS_REMOTE_SCREEN } from '@/shell'

const HINT_W = 300
const HINT_H_GUESS = 140
/** 떠 있는 말풍선을 띄우기 전 기다리는 시간 — 그사이 창이 열리면 창이 닫힌 뒤로 미룬다 */
const FLOAT_DELAY_MS = 1000
// 휴대폰·원격 화면에는 연습이 없어 회의 힌트에서 '? › 회의 열기' 연습 안내를 뺀다
// 메모도 휴대폰에서는 글쓰기가 없어 '할 일 줄 [시키기]'만 알린다
const TEXT: Record<FirstHintId, TKey> = {
  hire: 'firstHint.hire',
  board: 'firstHint.board',
  meeting: IS_REMOTE_SCREEN ? 'firstHint.meeting.remote' : 'firstHint.meeting',
  chat: 'firstHint.chat',
  inbox: 'firstHint.inbox',
  today: 'firstHint.today',
  island: 'firstHint.island',
  memo: IS_REMOTE_SCREEN ? 'firstHint.memo.remote' : 'firstHint.memo',
  results: 'firstHint.results',
  office: 'og.hint.office',
}

/** 지금 화면에 붙어 있는(isOn) 힌트 — 같은 화면 두 힌트의 순서(shared/firstHints SHOW_AFTER)에 쓴다 */
let onScreen: readonly FirstHintId[] = []
const onScreenListeners = new Set<() => void>()
const subscribeOnScreen = (fn: () => void) => {
  onScreenListeners.add(fn)
  return () => onScreenListeners.delete(fn)
}
const setOnScreen = (next: readonly FirstHintId[]) => {
  onScreen = next
  for (const fn of onScreenListeners) fn()
}
function useOnScreen(id: FirstHintId, isOn: boolean) {
  useEffect(() => {
    if (!isOn) return
    setOnScreen([...onScreen, id])
    return () => {
      const i = onScreen.indexOf(id)
      if (i >= 0) setOnScreen([...onScreen.slice(0, i), ...onScreen.slice(i + 1)])
    }
  }, [id, isOn])
  return useSyncExternalStore(subscribeOnScreen, () => onScreen)
}

/**
 * 띄웠지만 '본 것'이 아직 설정에 돌아오지 않은 힌트. 휴대폰 원격은 저장이 PC를 거쳐 늦게 돌아와서,
 * 그 사이 바깥을 눌러 닫으면(예: ＋ 새 업무) 같은 힌트가 곧바로 다시 떠 막 열린 시트·창 위를 덮었다. 설정에 들어오면 지운다(힌트 다시 보기가 되게)
 */
const savingSeen = new Set<FirstHintId>()

/** 이 힌트를 지금 띄워도 되는지 (다른 힌트·연습·둘러보기·첫 실행 안내가 떠 있으면 기다린다) */
function useCanShow(id: FirstHintId, isOn: boolean) {
  const shown = useOnScreen(id, isOn)
  return useOffice((s) => {
    if (!isOn) return false
    const tut = s.tutorial
    // 첫 직원이 생기기 전에는 '직원 추가' 힌트만 — 나머지는 직원이 생긴 뒤 한 번에 하나씩 (B3)
    const hasStaff = s.staff.some((x) => x.kind === 'hired' && countsAsStaff(x))
    const isBusy = (id !== 'hire' && !hasStaff) || Boolean(tut?.scenario) || s.isCoachTourOpen || (s.activeHint !== null && s.activeHint !== id)
    const hasPracticedTask = Boolean(tut?.completed.includes('task')) || (tut?.scenario === 'task' && tut.step === DONE_STEP)
    // 이미 진짜 일을 맡겨 본 사람(기존 사용자 포함)에게는 '새 일' 칸 힌트를 띄우지 않는다 (11-3) — 알림 줄 힌트가 그 힌트를 기다릴지도 이것으로 정한다
    const hasRealTask = s.tasks.some((x) => !x.isPractice)
    return shouldShowHint(id, { isOnboarded: s.settings.isOnboarded, seenHints: s.settings.seenHints, isHintsOff: s.settings.isHintsOff, hasPracticedTask: hasPracticedTask || hasDoneFirstTask(), isBusy, hasRealTask, onScreen: shown })
  })
}

/**
 * 처음 한 번 힌트. inline이면 그 자리(창 안 칸 아래)에 한 줄 상자로, 아니면 target(data-tour) 옆에 떠 있는 말풍선으로 (폰은 화면 아래 한 줄).
 * isOn: 화면이 정한 추가 조건 (예: 진짜 결재가 왔을 때만)
 */
export function FirstHint({ id, target, sides, inline = false, isOn = true }: { id: FirstHintId; target?: string; sides?: readonly TipSide[]; inline?: boolean; isOn?: boolean }) {
  const canShow = useCanShow(id, isOn)
  const [isShowing, setIsShowing] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // 띄우는 순간 본 것으로 저장한다 (바깥을 누르거나 다른 화면으로 가도 다시 안 뜬다)
  const isSaved = useOffice((s) => s.settings.seenHints.includes(id))
  useEffect(() => {
    if (isSaved) savingSeen.delete(id)
  }, [isSaved, id])
  useEffect(() => {
    if (!canShow || isShowing || savingSeen.has(id)) return
    const show = () => {
      if (savingSeen.has(id)) return
      // 떠 있는 말풍선은 다른 창(업데이트 소식·레벨업 등)이 열려 있으면 기다린다
      if (!inline && document.querySelector('[role="dialog"]')) return
      const s = useOffice.getState()
      // 기다리는 사이 다른 힌트가 먼저 떴으면 그 힌트가 닫힐 때까지 (한 번에 하나)
      if (s.activeHint !== null && s.activeHint !== id) return
      s.setActiveHint(id)
      savingSeen.add(id)
      setIsShowing(true)
      void window.office.updateSettings({ seenHints: [...new Set([...s.settings.seenHints, id])] })
    }
    if (inline) return show()
    // 떠 있는 말풍선은 잠깐 기다렸다 띄운다 — 첫 직원을 데려온 순간 레벨업 창이 바로 다음 그리기에서 열려,
    // 먼저 뜬 힌트가 곧바로 닫히고 '본 것'으로만 남았다 (12-19 처음 안내 2.0 확인)
    // 창이 떠 있으면 닫힐 때까지 같은 간격으로 다시 본다 (창이 닫혀도 이 힌트의 조건 값은 바뀌지 않아 다시 불리지 않는다)
    const timer = setInterval(show, FLOAT_DELAY_MS)
    return () => clearInterval(timer)
  }, [canShow, isShowing, inline, id])

  const close = () => {
    setIsShowing(false)
    if (useOffice.getState().activeHint === id) useOffice.getState().setActiveHint(null)
  }
  // 화면을 떠나면 자리를 비운다
  useEffect(
    () => () => {
      if (useOffice.getState().activeHint === id) useOffice.getState().setActiveHint(null)
    },
    [id],
  )
  // 바깥을 누르면 닫는다 (본 것으로 이미 저장됐다)
  useEffect(() => {
    if (!isShowing) return
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 떠 있는 동안만
  }, [isShowing])
  // 떠 있는 말풍선은 시트·창(새 업무·업무 창 등)이 열리면 닫는다 — 창의 아래 버튼을 가리지 않게 (이미 본 것으로 저장됐다).
  // 창 안에 붙은 힌트(inline)는 그 창의 일부라 그대로
  useEffect(() => {
    if (!isShowing || inline) return
    const check = () => {
      if (document.querySelector('[role="dialog"]')) close()
    }
    const observer = new MutationObserver(check)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 떠 있는 동안만
  }, [isShowing, inline])

  if (!isShowing) return null
  const turnOff = () => {
    void window.office.updateSettings({ isHintsOff: true })
    close()
  }
  // 시안 onboarding · hint: '처음 한 번만 보여요' + 설명 + [힌트 모두 끄기] [닫기].
  // 판은 모달과 같은 큰 판 유리(.glass-panel), 안은 내용층 — 버튼은 모달 버튼처럼 유리 없이 단색 (12-15 대표)
  const body = (
    <LayerProvider value="content">
      <b className="phone:text-base flex items-center gap-1.5 text-[13px] leading-5">
        <SparklesIcon aria-hidden className="size-4 shrink-0" />
        {t('firstHint.badge')}
      </b>
      <p className="phone:text-base text-sm leading-5">{t(TEXT[id])}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={turnOff}>
          {t('firstHint.allOff')}
        </Button>
        <Button size="sm" onClick={close}>
          {t('common.close')}
        </Button>
      </div>
    </LayerProvider>
  )
  if (inline)
    return (
      <div ref={boxRef} role="note" data-first-hint={id} className="first-hint glass-panel flex flex-col gap-2 rounded-(--r-card) px-4 py-3 text-foreground">
        {body}
      </div>
    )
  return <FloatingHint id={id} target={target} sides={sides} boxRef={boxRef}>{body}</FloatingHint>
}

function FloatingHint({ id, target, sides, boxRef, children }: { id: FirstHintId; target?: string; sides?: readonly TipSide[]; boxRef: React.RefObject<HTMLDivElement | null>; children: React.ReactNode }) {
  const rect = useTourTarget(target ?? null)
  const [boxH, setBoxH] = useState(HINT_H_GUESS)
  const [view, setView] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      setBoxH(el.offsetHeight)
      setView({ w: window.innerWidth, h: window.innerHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [boxRef])
  // 대상 옆 (못 찾으면 화면 아래 가운데). 폰은 언제나 화면 아래 한 줄 (phone: 변형이 자리 변수보다 뒤에 와서 이긴다)
  const place = rect ? placeTip(rect, boxH, view.w, view.h, sides, HINT_W) : null
  return (
    <div
      ref={boxRef}
      role="note"
      data-first-hint={id}
      className={cn(
        'first-hint glass-panel fixed z-[80] flex flex-col gap-2 rounded-(--r-card) px-4 py-3 text-foreground shadow-(--shadow-win)',
        place ? 'top-(--tip-top) left-(--tip-left) w-(--tip-w)' : 'bottom-4 left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2',
        'phone:top-auto phone:bottom-[calc(90px+env(safe-area-inset-bottom,0px))] phone:left-1/2 phone:w-[min(360px,calc(100vw-24px))] phone:-translate-x-1/2',
      )}
      style={place ? ({ '--tip-top': `${place.top}px`, '--tip-left': `${place.left}px`, '--tip-w': `${place.width}px`, maxHeight: view.h - TIP_MARGIN * 2 } as React.CSSProperties) : undefined}
    >
      {children}
    </div>
  )
}
