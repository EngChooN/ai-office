// 연습 화면 — 시나리오 선택 · 단계 안내 상자(누를 곳 강조) · 위 막대 칩 · 축하 화면
// 진행은 main의 모의 진행 엔진(shared/tutorial.ts · main/tutorial.ts)이 정하고, 여기서는 스냅샷 tutorial을 그리고 입력만 보낸다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CheckIcon, ClipboardListIcon, PlayIcon, PlusIcon, PresentationIcon, SkipForwardIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useOffice, type View } from '@/store'
import { coinNum } from './shop/coin'
import { t, type TKey } from '@shared/i18n'
import { DONE_STEP, isTutorialRunning, mainProgress, type TutorialScenario, type TutorialSnapshot, type TutorialView } from '@shared/tutorial'
import { useTourTarget } from './CoachTour'
import { useIsOfficeOnly } from './officeOnly'
import { goToOffice, useShownView } from './officeWindow'
import { placeTip, TIP_MARGIN, type TipSide } from './coachTip'
import { navTourTarget } from './nav'
import { hasDoneFirstTask } from '@/lib/firstTaskDone'
import { useHeld } from '@/lib/motion'
import { DuoIcon } from '@/components/duo-icon'
import { useBackLayer } from '@/mobile/backStack'
import { askConfirm } from './settingsKit'
import { WorkDialog } from './work/WorkDialog'
import { useIslandUi } from './island/islandUi'

const PAD = 5
/** 단계별 강조 안쪽 여백 — 맡기기 묶음은 맨 위가 글자 줄('예시를 누르면…')이라 기본 5px면 글자가 테두리에 붙는다 */
const STEP_PAD: Record<string, number> = { x1: 12 }
/** 높이를 재기 전 첫 자리 계산에 쓰는 안내 상자 높이 */
const TIP_H_GUESS = 150
/** 튜토리얼 상태가 아직 없을 때의 빈 목록 — 선택자가 매번 새 배열을 돌려주면 zustand가 끝없이 다시 그린다 */
const NO_COMPLETED: TutorialScenario[] = []

const isRunning = isTutorialRunning

/** 앱 화면 → 엔진이 아는 화면 */
const TUTORIAL_VIEW: Partial<Record<View, TutorialView>> = { map: 'office', board: 'board', inbox: 'inbox', meeting: 'meeting' }

/**
 * 단계마다 눌러야 할 곳 (data-tour). 화면 열기 단계는 그 메뉴, 기다리는 단계는 없음.
 * 업무 연습: 오늘의 업무 맡기기 칸 → 화면 위 알림 줄 → 처리 대기의 연습 완료 보고
 */
const STEP_TARGET: Record<string, string> = {
  x1: 'today-ask-group',
  x2: 'island-line',
  x4: 'tut-result',
  b2: 'tut-meeting-start',
  b3: 'tut-todos',
  b5: 'tut-finish',
}
/** 안내 상자를 놓는 순서 — 맡기기는 예시~입력칸 묶음 아래, 낮은 창이면 오른쪽(위에 두면 '새 일을 맡겨 볼까요?' 제목·탭 줄을 가려 마지막에만), 허락은 알림 줄 옆(펼친 [허용]을 가리지 않게), 결과는 줄 아래(옆에 두면 결과 내용을 가린다) */
const STEP_SIDES: Record<string, readonly TipSide[]> = { x1: ['below', 'right', 'above'], x2: ['left', 'right', 'below'], x4: ['below', 'above', 'right'] }

/** 사무실 모드에서 대신 보여 줄 안내 글 — 적지 않은 단계는 두 모드가 같은 글을 쓴다 */
const OFFICE_HINT: Record<string, TKey> = {
  x1: 'og.tut.x1',
  x2: 'og.tut.x2',
  x2wait: 'og.tut.x2wait',
  x3wait: 'og.tut.x3wait',
  x4: 'og.tut.x4',
  b1: 'og.tut.b1',
  b4: 'og.tut.b4',
  b5: 'og.tut.b5',
}
/** 사무실 모드에서 화면을 여는 단계에 가리킬 물건 */
const OFFICE_VIEW_TARGET: Partial<Record<TutorialView, string>> = { meeting: 'office-prop-meeting', board: 'office-prop-today' }
/** 사무실에서 직원이 움직이는 것을 보여 줄 단계 — 열린 창을 닫는다 */
const OFFICE_WATCH = new Set(['x2', 'b1', 'b4'])
/** 사무실 옆 창(오른쪽 끝)에 있는 것을 가리킬 때는 사무실 쪽에 안내 상자를 놓는다 */
const OFFICE_SIDES: readonly TipSide[] = ['left', 'below', 'above']
/** 허락 단계: 직원을 눌러 여는 결재 판이 왼쪽이나 오른쪽 위에 뜨므로, 가운데 알림 줄 바로 아래에 */
const OFFICE_ASK_SIDES: readonly TipSide[] = ['below']
/** 결재 판을 연 뒤에는 판을 비추고 그 옆에 — 눌러야 할 [승인]이 어두워지거나 가려지지 않게 */
const OFFICE_ASK_OPEN_SIDES: readonly TipSide[] = ['left', 'right', 'below']
const ASK_PANEL_MIN_H = 120

function targetOf(tut: TutorialSnapshot, isOffice: boolean, view: View): string | null {
  if (isOffice && tut.until === 'view' && tut.view) {
    // 상황판(오늘의 업무)까지 열었으면 이제 위쪽 [보드] 탭
    if (tut.view === 'board' && view === 'today') return 'office-tabs'
    return [OFFICE_VIEW_TARGET[tut.view], navTourTarget(tut.view === 'office' ? 'map' : tut.view)].filter(Boolean).join('|')
  }
  if (isOffice && tut.step === 'x2') return ['tut-ask', STEP_TARGET.x2].filter(Boolean).join('|')
  // 회의록이 남는 곳을 가리킨다 (마무리 단추는 안내 상자 안에 있어 따로 가리키지 않는다)
  if (isOffice && tut.step === 'b5') return 'office-prop-meeting'
  // 탭이 보이면 탭, 아니면 사이드바(폰은 아래 탭·더보기) 묶음을 가리킨다
  if (tut.until === 'view' && tut.view) return navTourTarget(tut.view === 'office' ? 'map' : tut.view)
  return (tut.step && STEP_TARGET[tut.step]) ?? null
}

/** 지금 튜토리얼이 이 카드·회의를 다루는지 — 화면이 누를 곳에 data-tour를 붙일 때 쓴다 */
export function useTutorialStep(): string | null {
  return useOffice((s) => (isRunning(s.tutorial) ? s.tutorial.step : null))
}
export const useTutorialTaskId = () => useOffice((s) => s.tutorial?.taskId ?? null)
export const useTutorialMeetingId = () => useOffice((s) => s.tutorial?.meetingId ?? null)
/** 연습이 진행 중인지 (처음 힌트·업데이트 소식은 기다린다) */
export const useIsTutorialRunning = () => useOffice((s) => isRunning(s.tutorial))
/** 업무 연습의 맡기기 걸음인지 — 오늘의 업무가 맡기기 칸을 열고 받는 사람을 연습 직원으로 고정한다 */
export const useIsPracticeAsk = () => useOffice((s) => isRunning(s.tutorial) && s.tutorial.step === 'x1')
/** 업무 연습의 연습 직원 (받는 사람 고정) */
export const usePracticeLeadId = () => useOffice((s) => (isRunning(s.tutorial) && s.tutorial.scenario === 'task' ? (s.tutorial.cast?.leadId ?? null) : null))

/** 결과를 다 읽을 틈 — 결과를 열고 이만큼 지나면(또는 그 전에 닫으면) '결과 받기' 걸음을 넘긴다. 바로 넘기면 끝 창이 결과를 덮는다 */
const RESULT_READ_MS = 2_500

/**
 * 업무 연습의 연습 카드 결과(처리 대기 검토·카드 창)를 열었을 때 엔진에 알린다 — '결과 받기' 걸음에서만 받는다.
 * taskId: 지금 연 카드 (연습 카드가 아니면 아무 일도 하지 않는다)
 */
export function useTutorialResultOpened(taskId: string | null | undefined) {
  const isMine = useOffice((s) => isRunning(s.tutorial) && s.tutorial.step === 'x4' && Boolean(taskId) && s.tutorial.taskId === taskId)
  useEffect(() => {
    if (!isMine) return
    let isSent = false
    const send = () => {
      if (isSent) return
      isSent = true
      void window.office.tutorialAct({ type: 'resultOpened' })
    }
    const timer = setTimeout(send, RESULT_READ_MS)
    return () => {
      clearTimeout(timer)
      send()
    }
  }, [isMine])
}

/** 설정 › 안내 › 연습 튜토리얼 해 보기에서 띄우는 연습 고르기 */
export function TutorialPicker({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const completed = useOffice((s) => s.tutorial?.completed ?? NO_COMPLETED)
  const setView = useOffice((s) => s.setView)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  // 예전 첫 실행 안내에서 첫 업무를 실제로 맡겨 봤으면 '업무 맡기기' 연습은 이미 해 본 것으로 표시한다
  const isTaskDoneForReal = isOpen && hasDoneFirstTask()
  const start = (scenario: TutorialScenario) => {
    onClose()
    void window.office.tutorialStart(scenario)
  }
  const skip = () => {
    onClose()
    setView('dashboard')
    setHireOpen(true)
  }
  const options: { id: TutorialScenario | 'skip'; icon: React.ReactNode; title: TKey; desc: TKey; onClick: () => void }[] = [
    { id: 'task', icon: <ClipboardListIcon />, title: 'tutorial.picker.task', desc: 'tutorial.picker.taskDesc', onClick: () => start('task') },
    { id: 'meeting', icon: <PresentationIcon />, title: 'tutorial.picker.meeting', desc: 'tutorial.picker.meetingDesc', onClick: () => start('meeting') },
    { id: 'skip', icon: <SkipForwardIcon />, title: 'tutorial.picker.skip', desc: 'tutorial.picker.skipDesc', onClick: skip },
  ]
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('tutorial.picker.title')}</DialogTitle>
          <DialogDescription>{t('tutorial.picker.desc')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={o.onClick}
              className={cn('flex min-h-12 items-center gap-3 rounded-(--r-in) p-3 text-left transition-colors [&_svg]:size-5', o.id === 'skip' ? 'text-muted-foreground bg-transparent hover:bg-(--fill)' : 'bg-(--surface-2) hover:bg-(--fill)')}
            >
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', o.id === 'skip' ? 'bg-(--fill)' : 'bg-(--sel) text-primary')}>{o.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-foreground phone:text-base text-sm font-semibold">{t(o.title)}</span>
                <span className="text-muted-foreground phone:text-base text-xs">{t(o.desc)}</span>
              </span>
              {o.id !== 'skip' && (completed.includes(o.id) || (o.id === 'task' && isTaskDoneForReal)) && (
                <span className="text-(--ok) phone:text-sm flex shrink-0 items-center gap-0.5 text-xs font-semibold [&_svg]:size-3.5">
                  <CheckIcon /> {t(completed.includes(o.id) ? 'tutorial.picker.tried' : 'tutorial.picker.triedForReal')}
                </span>
              )}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** 연습 표시 배지 (시안 practice-run 머리 '▶ 연습 중 · 1/3'). 마우스를 올리면 'AI 사용량 없음' */
export function TutorialChip() {
  const tut = useOffice((s) => s.tutorial)
  if (!isRunning(tut)) return null
  const { n, total } = mainProgress(tut.scenario, tut.step)
  return (
    <span title={t('tutorial.chip')} className="inline-flex h-6 min-w-0 shrink items-center gap-1 truncate rounded-full bg-(--sel) px-2.5 text-xs font-semibold text-(--primary-press) tabular-nums [-webkit-app-region:no-drag] dark:text-primary">
      <PlayIcon aria-hidden className="size-3 shrink-0 fill-current" />
      {t('v3onb.practice.chip', { n, total })}
    </span>
  )
}

/** 진행 중: 누를 곳을 밝게 비추고 옆에 안내 상자 (폰·대상 없는 단계는 화면 아래). 사용자가 연 화면을 엔진에 알린다 */
export function TutorialGuide() {
  const tut = useOffice((s) => s.tutorial)
  const isOffice = useIsOfficeOnly()
  // 사무실 모드에서는 옆 창에 연 화면이 '지금 화면'이다
  const view = useShownView()
  const setMeetingPreset = useOffice((s) => s.setMeetingPreset)
  const leadName = useOffice((s) => s.staff.find((x) => x.id === s.tutorial?.cast?.leadId)?.name ?? '')
  const running = isRunning(tut)
  const step = running ? tut.step : null
  const rect = useTourTarget(running ? targetOf(tut, isOffice, view) : null)
  const now = useNow(running && tut.until === 'timer')
  const tipRef = useRef<HTMLDivElement>(null)
  const [tipH, setTipH] = useState(TIP_H_GUESS)
  const [viewSize, setViewSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))

  // 화면을 열면(또는 그 화면에서 단계가 바뀌면) 알린다 — 엔진이 지금 단계와 맞을 때만 넘긴다
  const tutorialView = TUTORIAL_VIEW[view]
  useEffect(() => {
    if (step && tutorialView) void window.office.tutorialAct({ type: 'view', view: tutorialView })
  }, [step, tutorialView])

  // 단계에 들어올 때 보여 줄 화면: 업무 연습은 맡기기·결과 받기 걸음에서 오늘의 업무 (대화에서 보기로 다른 화면에 갔어도 돌아온다).
  // 사무실로 가는 걸음은 없다 — 업무 모드에도 같은 길. 회의 시작 단계는 주제·참석자를 미리 채운다
  const cast = running ? tut.cast : null
  useEffect(() => {
    if (!step) return
    const s = useOffice.getState()
    if (isOffice) {
      useOffice.setState({ selectedId: null, isInside: true, isDecorating: false })
      if (OFFICE_WATCH.has(step)) goToOffice()
    }
    if (step === 'x1' || step === 'x4') s.setView('today')
    // 허락할 때 펼친 알림 카드가 눌러야 할 완료 보고 줄을 덮지 않게 접는다
    if (step === 'x4') useIslandUi.getState().close()
    if (step === 'b2' && cast) setMeetingPreset({ topic: t('tutorial.meeting.topic'), participantIds: [cast.leadId, cast.designerId, cast.devId].filter((id): id is string => Boolean(id)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 단계가 바뀔 때만
  }, [step])

  // Esc: 튜토리얼 끝내기 (다른 창 안에서 누른 Esc는 그 창만 닫는다)
  useEffect(() => {
    if (!running) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || document.activeElement?.closest('[role="dialog"]')) return
      void window.office.tutorialAct({ type: 'end' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [running])
  // 휴대폰 뒤로 가기: 화면은 그대로 두고 끝낼지 묻는다 (안내 도중 연 창·직원 패널은 그것부터 닫는다)
  useBackLayer(
    running,
    () =>
      void askConfirm({ title: t('v3onb.practice.endAsk'), confirmLabel: t('v3onb.practice.end'), cancelLabel: t('v3onb.practice.keep') }).then((ok) => {
        if (ok) void window.office.tutorialAct({ type: 'end' })
      }),
    'guide',
  )

  useLayoutEffect(() => {
    const el = tipRef.current
    if (!running || !el) return
    const measure = () => {
      setTipH(el.offsetHeight)
      setViewSize({ w: window.innerWidth, h: window.innerHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [running])

  if (!running) return null
  const { n, total } = mainProgress(tut.scenario, tut.step)
  const hint = (isOffice && OFFICE_HINT[tut.step]) || tut.hint
  const act = (input: Parameters<typeof window.office.tutorialAct>[0]) => void window.office.tutorialAct(input)
  const left = tut.until === 'timer' && tut.waitMs !== null ? Math.max(0, Math.ceil((tut.waitMs - (now - tut.stepAt)) / 1000)) : null
  // 대상 옆에 둔다. 대상 없는 단계는 화면 아래 가운데, 폰은 언제나 아래 탭 위 (phone: 변형이 자리 변수보다 뒤에 와서 이긴다)
  const pad = STEP_PAD[tut.step] ?? PAD
  // 여백을 넓힌 단계는 늘어난 만큼 대상을 키워 자리를 잡는다 (강조 테두리와 안내 상자 사이 간격은 다른 단계와 같게)
  const extra = pad - PAD
  const placeRect = rect && extra ? { left: rect.left - extra, top: rect.top - extra, width: rect.width + extra * 2, height: rect.height + extra * 2 } : rect
  const tip = placeRect ? placeTip(placeRect, tipH, viewSize.w, viewSize.h, isOffice ? (tut.step !== 'x2' ? OFFICE_SIDES : placeRect.height > ASK_PANEL_MIN_H ? OFFICE_ASK_OPEN_SIDES : OFFICE_ASK_SIDES) : STEP_SIDES[tut.step]) : null

  return (
    <>
      {rect && (
        <div
          aria-hidden
          className="border-primary pointer-events-none fixed z-[84] rounded-lg border-2 transition-all duration-300"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 9999px var(--overlay-bg)' }}
        />
      )}
      <div
        ref={tipRef}
        data-tutorial-guide
        role="dialog"
        aria-label={t('v3onb.practice.label')}
        className={cn(
          'fixed z-[85] flex flex-col gap-2 overflow-y-auto rounded-(--r-card) border-2 border-primary glass-panel px-4 py-3 shadow-(--shadow-win) transition-all duration-300 motion-reduce:transition-none',
          tip ? 'top-(--tip-top) left-(--tip-left) w-(--tip-w)' : cn('left-1/2 w-[min(400px,calc(100vw-24px))] -translate-x-1/2', isOffice ? 'bottom-24' : 'bottom-4'),
          'phone:top-auto phone:bottom-[calc(98px+env(safe-area-inset-bottom,0px))] phone:left-1/2 phone:w-[min(400px,calc(100vw-24px))] phone:-translate-x-1/2',
        )}
        style={tip ? ({ '--tip-top': `${tip.top}px`, '--tip-left': `${tip.left}px`, '--tip-w': `${tip.width}px`, maxHeight: viewSize.h - TIP_MARGIN * 2 } as React.CSSProperties) : undefined}
      >
        {/* 진행 막대: 'n/전체 · 연습' */}
        <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} aria-hidden className={cn('inline-block h-1 w-5 rounded-full', i < n ? 'bg-primary' : 'bg-(--line)')} />
          ))}
          <span className="ml-1 tabular-nums">{t('v3onb.practice.pos', { n, total })}</span>
        </div>
        {hint && <b className="phone:text-base text-sm leading-5">{t(hint, { lead: leadName, example: t('today.try.ex1') })}</b>}
        {tut.note && <p className="text-muted-foreground phone:text-base text-xs">{t(tut.note)}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button size="sm" variant="ghost" className="mr-auto" onClick={() => act({ type: 'end' })}>
            {t('v3onb.practice.end')}
          </Button>
          {/* 업무 연습의 보고 기다림: 착수·중간 보고가 올라간 방을 연다 */}
          {tut.scenario === 'task' && tut.until === 'timer' && tut.chatRoom !== null && (
            <Button size="sm" variant="ghost" onClick={() => useOffice.getState().openChatRoom(tut.chatRoom || null)}>
              {t('tutorial.task.openChat')}
            </Button>
          )}
          {tut.until === 'timer' ? (
            <Button size="sm" variant="secondary" onClick={() => act({ type: 'showNow' })}>
              {t('tutorial.common.showNow')}
              {left !== null && <span className="text-muted-foreground tabular-nums">{t('tutorial.guide.wait', { sec: left })}</span>}
            </Button>
          ) : tut.until === 'finish' ? (
            <Button size="sm" data-tour="tut-finish" onClick={() => act({ type: 'finish' })}>
              {t('tutorial.common.finish')}
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => act({ type: 'skipStep' })}>
              {t('tutorial.common.skipStep')}
            </Button>
          )}
        </div>
      </div>
    </>
  )
}

/** 시나리오를 끝냈을 때 (시안 practice-done과 같은 모양): 축하·코인 보상 + 첫 직원 데려오기 / 다른 연습 / 연습 회사 정리 */
export function TutorialDone() {
  const liveTut = useOffice((s) => s.tutorial)
  const setView = useOffice((s) => s.setView)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  // 첫 실행 안내 안의 연습은 안내의 끝 화면(첫 직원 추가)이 대신한다. 끝내면 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: tut, isOpen } = useHeld(liveTut?.scenario && liveTut.step === DONE_STEP && isOnboarded ? liveTut : null)
  if (!tut?.scenario) return null
  const scenario = tut.scenario
  const other: TutorialScenario = scenario === 'task' ? 'meeting' : 'task'
  const end = () => void window.office.tutorialAct({ type: 'end' })
  const goReal = () => {
    end()
    setView('dashboard')
    setHireOpen(true)
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(open) => !open && end()}
      isAppWide size="confirm"
      isVertical
      title={t('v3onb.done.title')}
      left={
        <Button variant="ghost" onClick={() => void window.office.tutorialCleanup()}>
          {t('tutorial.done.cleanup')}
        </Button>
      }
      actions={
        <>
          <Button variant="secondary" onClick={() => void window.office.tutorialStart(other)}>
            {tut.completed.includes(other) && <CheckIcon />}
            {t(other === 'task' ? 'v3onb.done.task' : 'v3onb.done.meeting')}
          </Button>
          <Button onClick={goReal}>
            <PlusIcon /> {t('v3onb.done.hire')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-1.5 py-1 text-center">
        <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-(--ok-bg) text-(--ok)">
          <CheckIcon className="size-7" strokeWidth={3} />
        </span>
        <p className="phone:text-base text-sm">{t(scenario === 'task' ? 'tutorial.done.task' : 'tutorial.done.meeting')}</p>
        {tut.reward > 0 && (
          <span className="mt-1 inline-flex items-center rounded-full bg-(--fill) px-3 py-1 text-sm font-semibold tabular-nums">
            <DuoIcon name="money" size={14} className="mr-1" />
            {t('v3onb.done.coin', { amount: coinNum(tut.reward) })}
          </span>
        )}
      </div>
    </WorkDialog>
  )
}

/** 기다리는 단계의 남은 초를 1초마다 다시 그린다 */
function useNow(isOn: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!isOn) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isOn])
  return now
}
