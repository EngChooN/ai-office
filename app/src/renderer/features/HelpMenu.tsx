// ? 도움말(폰 더보기 시트 · PC 왼쪽 메뉴판 아래): 지금 화면 설명 · 연습(AI 사용량 없음) · 화면 둘러보기 · 처음 힌트 다시 보기 · 처음 안내 다시 보기 (handoff onboarding-shorten ②)
//  · 단축키(PC만, 12-09 C7) · 지원 — 의견·후원 (메뉴판 맨 아래 링크에서 옮김, 12-09 E3)
// 모양은 시안 dlg-system · help: PC 오른쪽 서랍 340, 폰 아래 시트(손잡이 · 위 모서리 --r-card · 글자 16 · 줄 48)
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, HeartIcon, HelpCircleIcon, MessageSquareIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { EXIT_MS, useExit } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { useOffice, useWorkMode } from '@/store'
import { hasDoneFirstTask } from '@/lib/firstTaskDone'
import { useTallSheet } from '@/components/use-tall-sheet'
import type { TutorialScenario } from '@shared/tutorial'
import { t, type TKey } from '@shared/i18n'
import { isWindows, modKey } from '@/lib/platform'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { moreTourCount, screenHelp } from './CoachTour'
import { menuTitle } from './nav'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useFeedback } from './FeedbackButton'
import { ConnectHelpRow } from './connect/ConnectEntry'
import { openConnectGuide } from './connect/guideStore'
import { openDonate } from './DonateButton'
import { LayerProvider } from '@/components/ui/layer'
import { PRACTICE_MINUTES, waysCount } from '@/lib/waysIntro'
import { useBackLayer } from '@/mobile/backStack'
import { openWays } from './waysStore'
import { useIsOfficeOnly } from './officeOnly'
import { useShownView } from './officeWindow'

const NO_COMPLETED: TutorialScenario[] = []

/** 맥 ⌘K · 윈도우 Ctrl+K */
const withMod = (key: string) => (isWindows() ? `${modKey()}+${key}` : `${modKey()}${key}`)
/** 도움말 '단축키'에 펼치는 목록 — 실제로 처리하는 키만 둔다 (⌘K: App.tsx, ⌘F: ChatExtras useFindShortcut, scripts/helpShortcuts.test.mts가 확인) */
export const SHORTCUTS: readonly { keys: string; labelKey: TKey }[] = [
  { keys: withMod('K'), labelKey: 'helpMenu.shortcut.quickSecretary' },
  { keys: withMod('F'), labelKey: 'helpMenu.shortcut.chatSearch' },
]

/** 사무실 모드 도움말의 '사무실 조작' — 3D 사무실(scene3d·Office3dView)이 실제로 받는 조작만 둔다 */
const OFFICE_CONTROLS: readonly { key: TKey | null; keys?: string; labelKey: TKey }[] = [
  { key: 'og.ctrl.drag', labelKey: 'og.ctrl.dragDo' },
  { key: 'og.ctrl.scroll', labelKey: 'og.ctrl.scrollDo' },
  { key: 'og.ctrl.click', labelKey: 'og.ctrl.clickDo' },
  { key: null, keys: 'Esc', labelKey: 'og.ctrl.escDo' },
  { key: null, keys: 'R', labelKey: 'og.ctrl.rotateDo' },
  { key: null, keys: withMod('Z'), labelKey: 'og.ctrl.undoDo' },
]

/** 도움말 여는 버튼 + 서랍 (PC는 오른쪽, 폰은 아래에서 올라오는 시트). 12-07 대표: '?'만 있는 동그라미는 눈에 안 띄어 글자를 같이 둔다
 *  - row: PC 메뉴판 아래 묶음 첫 줄 '? 도움말' (다른 메뉴 항목과 같은 모양)
 *  - pill: 창 맨 위 44px 끌기 줄 오른쪽 끝 작은 알약 '? 도움말' (끌기 띠 위라 no-drag 필수)
 *  - icon: 접힌 메뉴판(72)·폰 위 막대의 ? 동그라미 */
export function HelpButton({ variant = 'icon', className }: { variant?: 'icon' | 'row' | 'pill'; className?: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const shape =
    variant === 'row'
      ? 'text-foreground hover:bg-fill flex min-h-10 w-full shrink-0 items-center gap-3 rounded-full px-3 text-left text-sm font-medium'
      : variant === 'pill'
        ? // 떠 있는 층(App 맨 위 줄 FloatLayer)이면 머리 버튼과 같은 B안 유리 — index.css 머리 유리 규칙의 .help-button (86절 B4)
          'help-button text-foreground hover:bg-fill flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold'
        : 'help-button border-border text-primary hover:bg-accent flex size-[26px] shrink-0 items-center justify-center rounded-full border text-sm font-bold'
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title={t('helpMenu.open')}
        aria-label={t('helpMenu.open')}
        aria-expanded={isOpen}
        data-tour="help"
        className={cn(shape, '[-webkit-app-region:no-drag]', className)}
      >
        {variant === 'icon' ? (
          '?'
        ) : (
          <>
            <HelpCircleIcon className={cn('shrink-0', variant === 'row' ? 'text-primary size-5' : 'size-3.5')} strokeWidth={variant === 'row' ? 1.8 : 2.2} aria-hidden />
            <span className="min-w-0 truncate">{t('helpMenu.open')}</span>
          </>
        )}
      </button>
      {/* 메뉴판(유리 판, isolation) 안에 둬도 본문 위에 덮이게 body에 띄운다 */}
      <HelpDrawer isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}

/** 도움말 서랍 — 폰은 더보기 시트의 '도움말'에서도 연다 (PhoneShell).
 *  열고 닫을 때 PC는 오른쪽에서, 폰은 아래에서 밀려 나온다(29절 5번, index.css .mo-drawer). 닫히는 동안에도 그려 두고 누르기는 받지 않는다 */
export function HelpDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const exit = useExit(isOpen, EXIT_MS.sheet)
  // 피드백 창은 서랍을 닫은 뒤에도 남아야 해서 서랍 밖(늘 그려지는 이 자리)에 둔다
  const feedback = useFeedback()
  return (
    <>
      {/* 서랍은 판(내용층) — 여는 버튼이 놓인 층(맨 위 줄 float)을 끊는다 */}
      {exit.isMounted && createPortal(<LayerProvider value="content"><HelpDrawerBody state={exit.state} onClose={onClose} onFeedback={feedback.start} /></LayerProvider>, document.body)}
      {feedback.dialog}
    </>
  )
}

function HelpDrawerBody({ state, onClose, onFeedback }: { state: 'open' | 'closed'; onClose: () => void; onFeedback: () => void }) {
  const isWorkMode = useWorkMode()
  const isOffice = useIsOfficeOnly()
  const view = useShownView()
  const completed = useOffice((s) => s.tutorial?.completed ?? NO_COMPLETED)
  const here = screenHelp(view, isOffice)

  useEffect(() => {
    if (state === 'closed') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
      e.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, state])

  useBackLayer(state === 'open', onClose)

  const run = (fn: () => void) => () => {
    onClose()
    fn()
  }
  const practice = (scenario: TutorialScenario) => run(() => void window.office.tutorialStart(scenario))
  const isTried = (scenario: TutorialScenario) => completed.includes(scenario) || (scenario === 'task' && hasDoneFirstTask())
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const resetHints = run(() => {
    void window.office.updateSettings({ seenHints: [], isHintsOff: false })
    showToast(t('helpMenu.hintsResetToast'))
  })
  // 서랍 판은 진한 유리(45절 ④), 폰 시트가 화면 70% 이상이면 더 불투명
  const [drawerEl, setDrawerEl] = useState<HTMLDivElement | null>(null)
  useTallSheet(drawerEl)
  // 시안 dlg-system · help: 줄은 얼굴(아이콘) · 제목 + 보조 줄 · 오른쪽 표시, PC 44 / 폰 48 높이, 폰 글자 16
  const row = 'hover:bg-(--fill) focus-visible:outline-(--focus) phone:min-h-10 phone:text-base flex min-h-11 w-full min-w-0 items-center gap-3 rounded-(--r-in) px-2.5 py-2 text-left text-sm leading-5 outline-none focus-visible:outline-3 focus-visible:outline-solid'
  const sub = 'text-muted-foreground phone:text-base block text-xs leading-[18px]'
  const label = 'text-muted-foreground phone:text-base px-2.5 pb-1 text-xs leading-[18px] font-semibold'
  const icon = 'flex size-8 shrink-0 items-center justify-center rounded-full bg-(--surface-2)'

  return (
    // 덮개·서랍 모두 no-drag: 창 맨 위 44px(App)가 끌기 띠라 그 위에 놓인 제목 줄·X가 창 끌기로 먹혔다(12-07 3번)
    <div className={cn('fixed inset-0 z-[95] [-webkit-app-region:no-drag]', state === 'closed' && 'pointer-events-none')} onPointerDown={onClose}>
      <div data-state={state} className="mo-shade absolute inset-0 bg-overlay" />
      <div
        role="dialog"
        aria-modal
        aria-label={t('helpMenu.open')}
        ref={setDrawerEl}
        data-help-drawer
        data-state={state}
        onPointerDown={(e) => e.stopPropagation()}
        // PC는 오른쪽 서랍 — 창 맨 위 44px 끌기 줄 아래(top-11)에서 시작. 폰은 아래에서 올라오는 시트(위쪽 모서리 --r-card · 맨 위 손잡이, 끌기 줄이 없어 top-auto)
        className="mo-drawer phone:top-auto phone:left-0 phone:w-full phone:max-h-[85%] phone:rounded-t-(--r-card) phone:rounded-b-none phone:px-4 phone:pt-[25px] phone:pb-[max(16px,env(safe-area-inset-bottom))] absolute top-11 right-0 bottom-0 flex w-[340px] max-w-full flex-col gap-4 overflow-y-auto glass-panel p-4 shadow-(--shadow-win) [-webkit-app-region:no-drag]"
      >
        <div aria-hidden className="phone:block absolute top-2 left-1/2 hidden h-[5px] w-9 -translate-x-1/2 rounded-[3px] bg-(--grabber)" />
        <div className="flex items-center justify-between gap-2 pl-2.5">
          <h2 className="m-0 text-lg leading-[26px] font-semibold">{t('helpMenu.open')}</h2>
          {/* 눌리는 영역이 보이는 채운 동그라미 — 유리 동그라미(glass-field)는 끌기 띠와 겹쳐 안 눌리는 것처럼 보였다. 모달 ✕와 같은 판 위 질감(.mat-plate, 86절 후속) */}
          <Button size="icon" variant="ghost" onClick={onClose} aria-label={t('helpMenu.close')} className="mat-plate text-primary size-9 phone:size-10 rounded-full bg-(--fill) hover:bg-(--fill-hover)">
            <XIcon className="size-5" />
          </Button>
        </div>
        {here && (
          <div className="flex flex-col gap-1 rounded-(--r-in) bg-(--surface-2) p-3.5">
            <span className="text-muted-foreground phone:text-base text-xs leading-[18px] font-semibold">{t('helpMenu.here', { view: menuTitle(view) })}</span>
            <p className="phone:text-base m-0 text-sm leading-[22px]">{here}</p>
          </div>
        )}
        {isOffice && !IS_REMOTE_SCREEN && (
          <div className="phone:hidden flex flex-col">
            <div className={label}>{t('og.ctrl.title')}</div>
            <dl className="m-0 flex flex-col gap-1.5 px-2.5 py-1">
              {OFFICE_CONTROLS.map((c) => (
                <div key={c.labelKey} className="flex items-center gap-2 text-[13px] leading-5">
                  <dt className="w-14 shrink-0">
                    <kbd className="rounded-md bg-(--fill) px-1.5 py-0.5 font-sans text-xs font-semibold">{c.key ? t(c.key) : c.keys}</kbd>
                  </dt>
                  <dd className="text-muted-foreground m-0 min-w-0">{t(c.labelKey)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {/* 연습은 PC에서만 — 휴대폰·원격 화면은 맨 아래에 한 줄로 알린다 */}
        {!IS_REMOTE_SCREEN && (
          <div className="flex flex-col">
            <div className={label}>{t('v3desk.help.practice')}</div>
            {(['task', 'meeting'] as const).map((scenario) => (
              <button key={scenario} type="button" className={row} onClick={practice(scenario)}>
                <span className={icon}>{scenario === 'task' ? <IconText text="💬" size={16} /> : <DuoIcon name="meeting" size={16} />}</span>
                <span className="min-w-0 flex-1">
                  <b className="block font-semibold">{t(scenario === 'task' ? 'tutorial.picker.task' : 'tutorial.picker.meeting')}</b>
                  <span className={sub}>{t('helpMenu.min', { n: PRACTICE_MINUTES[scenario] })}</span>
                </span>
                {isTried(scenario) ? (
                  <Badge variant="ok" className="phone:h-7 phone:text-sm">
                    <CheckIcon /> {t('v3desk.help.tried')}
                  </Badge>
                ) : (
                  <span aria-hidden className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                    {t('v3desk.help.start')}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-col">
          <div className={label}>{t('helpMenu.more')}</div>
          {!IS_REMOTE_SCREEN && <ConnectHelpRow row={row} icon={icon} sub={sub} onOpen={run(() => openConnectGuide('pick'))} />}
          {/* 이런 방법도 있어요 — 처음 안내 끝 창 뒤 한 장을 다시 본다 (화면 둘러보기 위, 12-2) */}
          <button type="button" className={row} onClick={run(() => openWays('help'))}>
            <span className={icon}><IconText text="🧩" size={16} /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('helpMenu.ways')}</b>
              {/* 한 장이 폰 배치면 3장, 그 밖은 PC 카드 수 — 같은 phone: 변형으로 나눈다 (WaysIntro) */}
              <span className={cn(sub, 'phone:hidden')}>{t('helpMenu.waysSub', { n: waysCount({ isWorkMode, isOffice, isPhone: false }) })}</span>
              <span className={cn(sub, 'phone:block hidden')}>{t('helpMenu.waysSub', { n: waysCount({ isWorkMode, isOffice, isPhone: true }) })}</span>
            </span>
            <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </button>
          <button type="button" className={row} onClick={run(() => useOffice.getState().requestTour())}>
            <span className={icon}><IconText text="🧭" size={16} /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('v3desk.help.tour')}</b>
              <span className={sub}>{t('v3desk.help.tourSub', { n: moreTourCount({ isWorkMode, isOffice }) })}</span>
            </span>
            <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </button>
          <button type="button" className={row} onClick={resetHints}>
            <span className={icon}><IconText text="💡" size={16} /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('helpMenu.hintsReset')}</b>
              <span className={sub}>{t('v3desk.help.hintsSub')}</span>
            </span>
            <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </button>
          {/* 처음 안내는 연습이 중심이라 PC에서만 다시 연다 */}
          {!IS_REMOTE_SCREEN && (
            <button type="button" className={row} onClick={run(() => void window.office.updateSettings({ isOnboarded: false }))}>
              <span className={icon} aria-hidden>↺</span>
              <span className="min-w-0 flex-1">
                <b className="block font-semibold">{t('settingsPage.guide.onboarding')}</b>
                <span className={sub}>{t('v3desk.help.onboardingSub')}</span>
              </span>
              <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
            </button>
          )}
          {/* 단축키 — 눌러서 펼친다. 폰 배치는 키보드 단축키가 없어 숨긴다 (App도 폰에선 ⌘K를 받지 않는다) */}
          <button type="button" className={cn(row, 'phone:hidden')} onClick={() => setIsShortcutsOpen((v) => !v)} aria-expanded={isShortcutsOpen} aria-controls="help-shortcuts">
            <span className={icon} aria-hidden>⌘</span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('helpMenu.shortcuts')}</b>
            </span>
            <ChevronDownIcon aria-hidden className={cn('text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none', isShortcutsOpen && 'rotate-180')} />
          </button>
          {isShortcutsOpen && (
            <dl id="help-shortcuts" className="phone:hidden m-0 flex flex-col gap-1.5 py-1 pr-2.5 pl-[54px]">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center gap-2 text-[13px] leading-5">
                  <dt className="shrink-0">
                    <kbd className="rounded-md bg-(--fill) px-1.5 py-0.5 font-sans text-xs font-semibold">{s.keys}</kbd>
                  </dt>
                  <dd className="text-muted-foreground m-0 min-w-0">{t(s.labelKey)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {/* 의견·후원 (대표 결정 12-06: 설정 › 앱 정보 밖으로도, 휴대폰·원격 화면에도) */}
        <div className="flex flex-col">
          <div className={label}>{t('v3desk.help.support')}</div>
          <button type="button" className={row} onClick={run(onFeedback)}>
            <span className={icon}><MessageSquareIcon className="text-primary size-4" strokeWidth={2.2} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('settingsPage.guide.feedback')}</b>
              <span className={sub}>{t('v3desk.help.feedbackSub')}</span>
            </span>
            <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </button>
          <button type="button" className={row} onClick={run(openDonate)}>
            <span className={icon}><HeartIcon className="size-4 text-rose-500" strokeWidth={2.2} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-semibold">{t('sidebar.donate')}</b>
              <span className={sub}>{t('v3desk.help.donateSub')}</span>
            </span>
            <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          </button>
        </div>
        {IS_REMOTE_SCREEN && <p className="text-muted-foreground phone:text-base m-0 px-2.5 text-[13px] leading-5">{t('helpMenu.practicePcOnly')}</p>}
      </div>
    </div>
  )
}
