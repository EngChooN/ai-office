import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownIcon, ArrowRightIcon, CircleHelpIcon, ExternalLinkIcon, Loader2Icon, LogInIcon, PlayIcon, RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { osText } from '@/lib/platform'
import { showToast } from '@/lib/toast'
import { loginGate } from '@/lib/firstTaskFlow'
import { createLatestRequest } from '@/lib/latestRequest'
import { providerCardAction } from '@/lib/providerRecheck'
import { useOffice, useWorkMode } from '@/store'
import type { AiProvider, ClaudeStatus, ProviderStatus } from '@shared/types'
import { DONE_STEP } from '@shared/tutorial'
import { coinNum } from './shop/coin'
import { Avatar } from './StaffCard'
import { useProviders } from './ProviderCards'
import { openWays } from './waysStore'
import { PRACTICE_MINUTES as MINUTES } from '@/lib/waysIntro'
import { Banner, FailBox, hhmm, StatusBadge } from './today/parts'
import { t, type TKey } from '@shared/i18n'
import { ipcErrorText } from '@shared/ipcError'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useBackLayer } from '@/mobile/backStack'
import { ErrorDetail } from './ErrorDetail'
import { useIsOffice3d } from '@/map/office3d/office3dMode'
import { useIsOfficeOnly } from './officeOnly'
import { goToOffice } from './officeWindow'
import officeImage from './img/mode-office.webp'
import workImage from './img/mode-work.webp'

// 첫 실행 안내 (시안 onboarding.js): 환영(1/4) → AI 계정(2/4) → 연습 고르기(3/4) → 연습(진짜 화면 위 안내 — 이 창은 숨는다) → 끝(4/4)
// PC는 가운데 560 창, 폰 폭은 전체 화면. 작업 폴더는 직원을 추가할 때 고르고(고용 창 첫 힌트), 연습은 AI를 부르지 않는다 (handoff onboarding-shorten)

/** 연습 회사 직원 그림 (main/tutorial.ts CAST_AVATARS와 같은 순서: 리더·디자이너·개발자) */
const CAST: { avatar: number; name: TKey }[] = [
  { avatar: 5, name: 'tutorial.cast.lead' },
  { avatar: 18, name: 'tutorial.cast.designer' },
  { avatar: 13, name: 'tutorial.cast.dev' },
]
/** 예상 시간(분) — 도움말·소개 한 장과 같은 상수 (lib/waysIntro.ts, 실제로 재 보면 거기서 맞춘다) */
const PRACTICE_MINUTES = MINUTES.task
const MEETING_MINUTES = MINUTES.meeting
/** 계정이 없을 때 여는 공식 가입 페이지 */
const SIGNUP_URL: Record<AiProvider, string> = { claude: 'https://claude.ai', codex: 'https://chatgpt.com' }
const PROVIDER_LABEL: Record<AiProvider, TKey> = { claude: 'v3onb.account.claude', codex: 'v3onb.account.codex' }
const PROVIDER_SHORT: Record<AiProvider, string> = { claude: 'Claude', codex: 'ChatGPT' }

type Step = 'welcome' | 'login' | 'pick' | 'practice' | 'finish'
const STEP_NO: Record<Step, number> = { welcome: 1, login: 2, pick: 3, practice: 3, finish: 4 }
const STEP_NAME: Record<Step, TKey> = { welcome: 'v3onb.stepName.welcome', login: 'v3onb.stepName.account', pick: 'v3onb.stepName.practice', practice: 'v3onb.stepName.practice', finish: 'v3onb.stepName.done' }
const STEP_TOTAL = 4

/** 언어를 바꿔 화면 틀을 새로 그려도 연습 중이던 안내가 처음으로 돌아가지 않게 단계를 모듈에 둔다 */
let keptStep: Step = 'welcome'
/** 연습을 시작한 시각 — 끝 화면의 '걸린 시간' (연습을 거치지 않고 끝나면 null) */
let practiceStartedAt: number | null = null
let practiceTookMs: number | null = null

/** 첫 실행 안내 (isOnboarded가 false인 동안). 어디서 끝내든 isOnboarded: true를 저장한다 */
export function Onboarding() {
  const isOnboarded = useOffice((s) => s.settings.isOnboarded)
  const isLoaded = useOffice((s) => s.isLoaded)
  const tut = useOffice((s) => s.tutorial)
  const isWorkMode = useWorkMode()
  const isOffice = useIsOfficeOnly()
  // 첫 화면: 사무실 모드는 사무실, 업무 모드는 오늘의 업무
  const goHome = () => (isOffice ? goToOffice() : useOffice.getState().setView('today'))
  const isOffice3d = useIsOffice3d()
  const [isMapAnswered, setIsMapAnswered] = useState(false)
  const [step, setStepState] = useState<Step>(keptStep)
  const setStep = useCallback((next: Step) => {
    keptStep = next
    setStepState(next)
  }, [])
  const [status, setStatus] = useState<ClaudeStatus | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const providers = useProviders(false)
  const checkProviders = providers.check
  // 둘 중 하나만 준비돼도 통과 — 둘 다 결과가 올 때까지는 확인 중
  const gate = loginGate(status ? status.isLoggedIn : null, providers.status)

  // Claude 조회도 겹치면 마지막에 보낸 것의 응답만 쓴다 (4초 조용한 조회·다시 확인이 겹칠 때)
  const claudeRequests = useRef(createLatestRequest()).current
  /** isSilent: 주기적으로 다시 볼 때 — 확인 중 표시 없이, 이미 묻는 중이면 건너뛴다 */
  const check = useCallback(
    async ({ isSilent = false }: { isSilent?: boolean } = {}) => {
      if (isSilent && claudeRequests.isPending) return
      if (!isSilent) setIsChecking(true)
      try {
        const { value, isLatest } = await claudeRequests.run(() => window.office.claudeStatus())
        if (isLatest) setStatus(value)
      } finally {
        if (!claudeRequests.isPending) setIsChecking(false)
      }
    },
    [claudeRequests],
  )

  // 로그인 단계에 들어올 때마다 두 공급자를 함께 새로 확인한다 (지난 결과를 그대로 믿지 않는다)
  useEffect(() => {
    if (step !== 'login') return
    void check()
    void checkProviders()
  }, [step, check, checkProviders])

  // 설정 › 안내·? 도움말에서 다시 열면 처음부터. 안내를 마치기 전에 끈 앱을 다시 켜도(연습 중·끝 단계였어도) 환영부터 — 남은 연습은 접는다
  const isRunningTutorial = Boolean(tut?.scenario && tut.step !== DONE_STEP)
  useEffect(() => {
    if (isOnboarded) {
      keptStep = 'welcome'
      return
    }
    if (keptStep === 'practice' || keptStep === 'finish') return
    setStep('welcome')
    // 끝 단계(축하)에서 꺼졌어도 접는다 — 끝 창은 다시 뜨지 않으니 업무 연습의 카드·직원이 남지 않게
    if (tut?.scenario) void window.office.tutorialAct({ type: 'end' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 안내가 다시 열릴 때·처음 그릴 때만
  }, [isOnboarded, isLoaded])

  // 연습이 끝나거나(축하 단계) 튜토리얼 끝내기·Esc로 접히면 끝 화면으로. 시작을 보낸 직후 아직 시작 전인 상태는 건너뛴다
  const hasPracticeStarted = useRef(false)
  useEffect(() => {
    if (step !== 'practice') {
      hasPracticeStarted.current = false
      return
    }
    if (isRunningTutorial) hasPracticeStarted.current = true
    else if (hasPracticeStarted.current || tut?.step === DONE_STEP) {
      // 끝까지 해냈을 때만 걸린 시간을 보여 준다 (중간에 끝내면 빼고)
      practiceTookMs = tut?.step === DONE_STEP && practiceStartedAt ? Date.now() - practiceStartedAt : null
      setStep('finish')
    }
  }, [step, isRunningTutorial, tut?.step, setStep])

  // 로그인 창을 띄운 뒤에는 둘 다 준비될 때까지 두 공급자를 조용히 다시 확인한다 (하나만 돼도 통과지만, 나머지도 되면 ✓로 보이게)
  const isWaitingFix = step === 'login' && !gate.isChecking && !gate.isBothReady
  useEffect(() => {
    if (!isWaitingFix) return
    const timer = setInterval(() => {
      void check({ isSilent: true })
      void checkProviders({ isSilent: true })
    }, 4000)
    return () => clearInterval(timer)
  }, [isWaitingFix, check, checkProviders])

  // 휴대폰·원격 화면에는 띄우지 않는다 — 안내의 중심인 연습과 AI 계정 확인은 PC에서 한다 (휴대폰은 처음 힌트·? 도움말만)
  const isShown = isLoaded && !isOnboarded && step !== 'practice' && !IS_REMOTE_SCREEN
  // 휴대폰 뒤로 가기: 앞 단계로, 앞 단계가 없으면 앱을 내린다
  useBackLayer(isShown, () => {
    if (step === 'login') return setStep('welcome')
    if (step === 'pick') return setStep('login')
    return 'leave'
  })
  if (!isShown) return null

  const reward = tut?.step === DONE_STEP ? tut.reward : 0
  /** 안내를 마친다 — 축하 단계에 머문 연습은 접는다 (연습 회사는 첫 실제 고용 때 저절로 지워진다) */
  const finish = () => {
    if (tut?.scenario) void window.office.tutorialAct({ type: 'end' })
    keptStep = 'welcome'
    practiceStartedAt = null
    practiceTookMs = null
    void window.office.updateSettings({ isOnboarded: true })
  }
  // 나중에 하기: 다시 보는 곳을 알려 준다
  const handleLater = () => {
    finish()
    goHome()
    showToast(t('guideHint.replayToast'))
  }
  // [다음]: 안내를 마치고 오늘의 업무 위에 '이런 방법도 있어요' 한 장 — [첫 직원 데려오기]·다른 연습·둘러보기는 그 한 장에 있다 (12-2)
  const handleNext = () => {
    finish()
    goHome()
    openWays('onboarding')
  }
  const startPractice = (scenario: 'task' | 'meeting') => {
    setStep('practice')
    practiceStartedAt = Date.now()
    goHome()
    void window.office.tutorialStart(scenario)
  }
  const later = (
    <Button variant="ghost" onClick={handleLater}>
      {t('v3onb.later')}
    </Button>
  )

  if (step === 'welcome')
    return (
      <OnbFrame
        step={step}
        title={t('onboarding.welcome.title')}
        desc={t(isOffice ? 'og.onb.desc' : 'v3onb.welcome.desc')}
        hasCue
        left={later}
        actions={
          <Button size="lg" onClick={() => setStep('login')}>
            {t('onboarding.startTimed', { n: PRACTICE_MINUTES })}
          </Button>
        }
      >
        {isOffice && <img src={officeImage} alt="" className="block aspect-[16/7] w-full rounded-(--r-card) object-cover" />}
        <div className="flex min-w-0 items-center gap-3 rounded-(--r-card) bg-(--surface-2) p-4">
          <div className="flex shrink-0 -space-x-2">
            {CAST.map((c) => (
              <Avatar key={c.avatar} avatar={c.avatar} className="size-10 rounded-full bg-(--surface)" />
            ))}
          </div>
          <p className="phone:text-base min-w-0 text-[13px] leading-5">
            <b>{t('v3onb.welcome.castTitle')}</b> {CAST.map((c) => t(c.name)).join('·')} — {t('v3onb.welcome.castDesc')}
          </p>
        </div>
        <ol className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['onboarding.welcome.flow.task', isOffice ? 'og.onb.taskDesc' : 'v3onb.welcome.flow.taskDesc'],
              ['onboarding.welcome.flow.approve', isOffice ? 'og.onb.approveDesc' : 'v3onb.welcome.flow.approveDesc'],
              ['onboarding.welcome.flow.result', isOffice ? 'og.onb.resultDesc' : 'v3onb.welcome.flow.resultDesc'],
            ] as const
          ).map(([title, desc], i) => (
            <li key={title} className="flex min-w-0 items-start gap-2.5 rounded-(--r-in) bg-(--surface) p-3 shadow-(--shadow-card) sm:flex-col">
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-(--sel) text-sm font-extrabold text-(--primary-press) dark:text-primary">
                {i + 1}
              </span>
              <span className="min-w-0">
                <b className="phone:text-base block text-sm leading-5">{t(title)}</b>
                <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">{t(desc)}</span>
              </span>
            </li>
          ))}
        </ol>
        {/* 유료 계정이 필요하다는 사실을 로그인 단계 전에 알린다 */}
        <Banner tone="info" title={t('onboarding.welcome.needs')} desc={t('v3onb.welcome.note')} />
        <LaterNote />
      </OnbFrame>
    )

  if (step === 'login') return <LoginStep gate={gate} status={status} providers={providers} isClaudeChecking={isChecking} check={check} onBack={() => setStep('welcome')} onNext={() => setStep('pick')} />

  if (step === 'pick') return <PickStep isAccountOk={gate.isOk} readyName={providers.status?.codex.state === 'ready' && !(status?.isLoggedIn || providers.status?.claude.state === 'ready') ? 'ChatGPT' : 'Claude'} onBack={() => setStep('login')} later={later} onStart={startPractice} />

  // 끝 화면: [다음](소개 한 장으로) + 사무실 보기 고르기 + 보상·걸린 시간. [나중에 하기]는 소개 한 장도 건너뛴다
  const took = practiceTookMs
  return (
    <OnbFrame
      step={step}
      title={t('v3onb.done.title')}
      hasCue
      left={later}
      actions={
        <Button size="lg" onClick={handleNext}>
          {t('tutorial.common.next')} <ArrowRightIcon />
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-1.5 py-2 text-center">
        <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-(--ok-bg) text-[32px] font-extrabold text-(--ok)">
          ✓
        </span>
        <b className="text-base leading-6">{t('v3onb.done.sub')}</b>
        <span className="text-muted-foreground phone:text-base text-[13px]">{t('v3onb.done.flow')}</span>
      </div>
      <div className="rounded-(--r-card) bg-(--sel) p-4">
        <b className="block text-base leading-6 text-(--primary-press) dark:text-primary">{t('v3onb.done.nextTitle')}</b>
        <p className="phone:text-base mt-1 text-[13px] leading-5">{t('v3onb.done.nextDesc')}</p>
      </div>
      {isOffice3d ? <ModePick /> : (
        <div className="flex flex-col gap-2 rounded-(--r-card) bg-(--surface-2) p-4">
          <b className="block text-base leading-6">{t('v3onb.map.title')}</b>
          <p className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">{t('v3onb.map.desc')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={isMapAnswered && !isWorkMode ? 'default' : 'outline'}
              onClick={() => {
                setIsMapAnswered(true)
                void window.office.updateSettings({ isWorkMode: false })
              }}
            >
              {t('v3onb.map.yes')}
            </Button>
            <Button
              variant={isMapAnswered && isWorkMode ? 'default' : 'outline'}
              onClick={() => {
                setIsMapAnswered(true)
                void window.office.updateSettings({ isWorkMode: true })
              }}
            >
              {t('v3onb.map.no')}
            </Button>
          </div>
        </div>
      )}
      {(reward > 0 && !isWorkMode) || took !== null ? (
        <dl className="grid grid-cols-2 gap-2">
          {reward > 0 && !isWorkMode && <Stat label={t('v3onb.done.reward')} value={t('v3onb.done.coin', { amount: coinNum(reward) })} />}
          {took !== null && <Stat label={t('v3onb.done.took')} value={t('v3onb.done.tookValue', { m: Math.floor(took / 60_000), s: Math.floor((took % 60_000) / 1000) })} />}
        </dl>
      ) : null}
      <p className="text-muted-foreground phone:text-base text-xs">{t('onboarding.finish.cleanupNote')}</p>
    </OnbFrame>
  )
}

const MODES = [
  { isWorkMode: false, image: officeImage, title: 'og.onb.mode.office', desc: 'og.onb.mode.officeDesc' },
  { isWorkMode: true, image: workImage, title: 'og.onb.mode.work', desc: 'og.onb.mode.workDesc' },
] as const

/** 끝 화면의 시작 화면 고르기 — 사무실 모드가 기본이고, 업무 모드로도 시작할 수 있다 */
function ModePick() {
  const isWorkMode = useWorkMode()
  return (
    <div className="flex flex-col gap-2">
      <b className="block text-base leading-6">{t('og.onb.mode.title')}</b>
      <p className="text-muted-foreground phone:text-base m-0 text-[13px] leading-5">{t('og.onb.mode.desc')}</p>
      <div role="radiogroup" aria-label={t('og.onb.mode.title')} className="grid grid-cols-2 gap-3 pt-1">
        {MODES.map((m) => (
          <button
            key={m.title}
            type="button"
            role="radio"
            aria-checked={isWorkMode === m.isWorkMode}
            onClick={() => void window.office.updateSettings({ isWorkMode: m.isWorkMode })}
            className={cn('flex min-w-0 flex-col overflow-hidden rounded-(--r-card) bg-(--surface) text-left shadow-(--shadow-card)', isWorkMode === m.isWorkMode && 'outline-primary outline-2')}
          >
            <img src={m.image} alt="" className="block aspect-[16/10] w-full object-cover" />
            <span className="px-4 pt-3 pb-4">
              <b className="phone:text-base block text-sm leading-5">{t(m.title)}</b>
              <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">{t(m.desc)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** 첫 실행 창 틀: PC 가운데 560 · 폰 폭은 전체 화면. 위 단계 표시(막대 4칸 + 'n/4단계 · 이름') / 스크롤 본문 / 아래 고정 버튼 줄 */
function OnbFrame({ step, title, desc, hasCue, left, actions, children }: { step: Step; title: string; desc?: string; hasCue?: boolean; left?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const no = STEP_NO[step]
  const bodyRef = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)
  // 폰에서 본문이 더 있으면 끝에 '↓ 아래로 더 있어요' 단서 (끝까지 내리면 사라짐)
  useEffect(() => {
    const el = bodyRef.current
    if (!hasCue || !el) return
    const update = () => setHasMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [hasCue, step])
  return (
    <div className="phone:p-0 fixed inset-0 z-[100] flex items-center justify-center bg-overlay p-6">
      <div
        role="dialog"
        aria-modal
        aria-labelledby="onb-title"
        className="glass-panel phone:panel-opaque phone:h-dvh phone:max-h-dvh phone:max-w-none phone:rounded-none flex max-h-full w-full max-w-[560px] flex-col overflow-hidden rounded-(--r-card) shadow-(--shadow-win)"
      >
        <div className="phone:px-4 phone:pt-[max(1.5rem,calc(var(--island-top)+0.5rem))] flex shrink-0 flex-col gap-1 px-6 pt-6">
          <div className="text-muted-foreground phone:text-base mb-2 flex flex-wrap items-center gap-1.5 text-xs leading-[18px]">
            {Array.from({ length: STEP_TOTAL }, (_, i) => (
              <i key={i} aria-hidden className={cn('inline-block h-1.5 w-6 rounded-full', i < no ? 'bg-primary' : 'bg-(--fill)')} />
            ))}
            <span className="ml-1">{t('v3onb.step', { n: no, total: STEP_TOTAL, name: t(STEP_NAME[step]) })}</span>
          </div>
          <h2 id="onb-title" className="text-xl leading-7 font-bold [word-break:keep-all]">
            {title}
          </h2>
          {desc && <p className="text-muted-foreground phone:text-base text-sm">{desc}</p>}
        </div>
        <div ref={bodyRef} className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="phone:px-4 flex flex-col gap-4 px-6 pt-4 pb-5">{children}</div>
          {hasMore && (
            <div aria-hidden className="text-muted-foreground phone:block pointer-events-none sticky bottom-0 hidden bg-gradient-to-b from-transparent to-(--surface) to-45% px-4 pt-7 pb-2 text-center text-base leading-6 font-semibold">
              <ArrowDownIcon className="mr-1 inline size-4 align-[-2px]" />
              {t('wk.card.cue')}
            </div>
          )}
        </div>
        <div className="phone:px-4 phone:pt-2 phone:pb-[max(1rem,env(safe-area-inset-bottom))] phone:[&_button]:flex-auto flex shrink-0 flex-wrap items-center gap-2 border-t border-(--line) px-6 py-4">
          {left}
          <span className="phone:hidden flex-1" />
          {actions}
        </div>
      </div>
    </div>
  )
}

/** '나중에 하기'를 누르면 어떻게 되는지 미리 알린다 */
function LaterNote() {
  const isOffice = useIsOfficeOnly()
  return <p className="text-muted-foreground phone:text-base text-xs">{t(isOffice ? 'og.onb.laterNote' : 'v3onb.laterNote')}</p>
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
      <dt className="text-muted-foreground phone:text-base text-xs">{label}</dt>
      <dd className="m-0 text-base leading-6 font-bold tabular-nums">{value}</dd>
    </div>
  )
}

/** 고르기 칸 (시안 .onboarding-opt): 동그라미 + 제목·설명, 고르면 파란 안쪽 테두리 */
function Opt({ isOn, isBig, title, desc, right, onPick, children }: { isOn: boolean; isBig?: boolean; title: string; desc: ReactNode; right?: ReactNode; onPick: () => void; children?: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 rounded-(--r-card) bg-(--surface) shadow-(--shadow-card) p-4', isOn && 'shadow-[inset_0_0_0_2px_var(--primary)]')}>
      <button type="button" role="radio" aria-checked={isOn} onClick={onPick} className="flex min-h-12 min-w-0 items-start gap-2.5 text-left">
        <span aria-hidden className={cn('mt-0.5 size-5 shrink-0 rounded-full bg-(--surface)', isOn ? 'border-[6px] border-primary' : 'border-[1.5px] border-(--input)')} />
        <span className="min-w-0 flex-1">
          <b className={cn('block', isBig ? 'text-base leading-6' : 'phone:text-base text-sm leading-5')}>{title}</b>
          <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">{desc}</span>
        </span>
        {right}
      </button>
      {children}
    </div>
  )
}

/** 공급자 하나의 지금 상태 — Claude는 claudeStatus가 먼저 (가벼운 조회) */
function stateOf(provider: AiProvider, claude: ClaudeStatus | null, providers: Record<AiProvider, ProviderStatus> | null): ProviderStatus['state'] | null {
  if (provider === 'claude' && claude?.isLoggedIn) return 'ready'
  return providers?.[provider].state ?? null
}

function LoginStep({
  gate,
  status,
  providers,
  isClaudeChecking,
  check,
  onBack,
  onNext,
}: {
  gate: ReturnType<typeof loginGate>
  status: ClaudeStatus | null
  providers: ReturnType<typeof useProviders>
  isClaudeChecking: boolean
  check: (o?: { isSilent?: boolean }) => Promise<void>
  onBack: () => void
  onNext: () => void
}) {
  const [picked, setPicked] = useState<AiProvider>('claude')
  const [isOthersOpen, setIsOthersOpen] = useState(false)
  const [isHowToOpen, setIsHowToOpen] = useState(false)
  /** 로그인 창을 연 시각 (공급자마다) — 실패 화면에 함께 보여 준다 */
  const [openedAt, setOpenedAt] = useState<Partial<Record<AiProvider, number>>>({})
  const [codexError, setCodexError] = useState('')
  const [isCodexWaiting, setIsCodexWaiting] = useState(false)
  /** '확인하고 연습 시작'·'다시 시도'를 누른 뒤 다시 확인한 결과를 기다리는 중 → 결과가 오면 넘어가거나 실패 화면 */
  const [confirmPhase, setConfirmPhase] = useState<'idle' | 'checking' | 'judge'>('idle')
  const [hasFailed, setHasFailed] = useState(false)
  const isBusy = isClaudeChecking || providers.isChecking || gate.isChecking || confirmPhase !== 'idle'
  const isFailed = hasFailed && !gate.isOk

  useEffect(() => {
    if (confirmPhase !== 'judge') return
    setConfirmPhase('idle')
    if (gate.isOk) onNext()
    else setHasFailed(true)
  }, [confirmPhase, gate.isOk, onNext])

  const confirm = () => {
    if (gate.isOk) return onNext()
    setConfirmPhase('checking')
    void Promise.all([check(), providers.check()]).finally(() => setConfirmPhase('judge'))
  }
  const openLogin = async (provider: AiProvider) => {
    setPicked(provider)
    setHasFailed(false)
    setOpenedAt((m) => ({ ...m, [provider]: Date.now() }))
    if (provider === 'claude') return void window.office.openClaudeLogin()
    // ChatGPT: 브라우저에서 로그인이 끝날 때까지 기다렸다가 다시 확인한다
    setIsCodexWaiting(true)
    setCodexError('')
    try {
      setCodexError(await window.office.openCodexLogin())
    } catch (e) {
      setCodexError(ipcErrorText(e, String(e)))
    } finally {
      setIsCodexWaiting(false)
      void providers.check()
    }
  }
  const recheck = () => {
    void check()
    void providers.check()
  }

  /** 공급자 칸 하나: 상태 배지 + 설명 + (고른 칸이면) 로그인·다시 확인 버튼 */
  const card = (provider: AiProvider, isBig: boolean) => {
    const state = stateOf(provider, status, providers.status)
    const isOn = picked === provider
    const isProviderFailed = isFailed && isOn
    const action = state === 'ready' ? null : providerCardAction(provider, state ?? undefined)
    const opened = openedAt[provider]
    const desc =
      state === 'ready'
        ? t('v3onb.account.ready', { account: (provider === 'claude' ? status?.email : '') || providers.status?.[provider].account || PROVIDER_SHORT[provider] })
        : state === null
          ? t('provider.state.checking')
          : state === 'loggedOut'
            ? opened
              ? t('v3onb.account.openedAt', { time: hhmm(opened) })
              : t('v3onb.account.loginHint')
            : t(`provider.${provider}.${state}`)
    const badge =
      state === 'ready' ? (
        <StatusBadge tone="ok">✓ {t('provider.state.ready')}</StatusBadge>
      ) : isProviderFailed ? (
        <StatusBadge tone="err">! {t('v3onb.fail.badge')}</StatusBadge>
      ) : state === null ? (
        <StatusBadge tone="neutral">{t('provider.state.checking')}</StatusBadge>
      ) : (
        <StatusBadge tone="wait">{t(`provider.state.${state}`)}</StatusBadge>
      )
    return (
      <Opt key={provider} isOn={isOn} isBig={isBig} title={t(PROVIDER_LABEL[provider])} desc={desc} right={<span className="shrink-0">{badge}</span>} onPick={() => setPicked(provider)}>
        {isOn && action && (
          <div className="flex flex-col gap-1 pl-[30px]">
            {action === 'recheck' ? (
              <Button size="sm" variant="secondary" className="w-fit" disabled={isBusy} onClick={recheck}>
                <RefreshCwIcon /> {t('onboarding.login.recheck')}
              </Button>
            ) : (
              <Button size="sm" variant="secondary" className="w-fit" disabled={isBusy || isCodexWaiting} onClick={() => void openLogin(provider)}>
                {isCodexWaiting && provider === 'codex' ? <Loader2Icon className="animate-spin" /> : <LogInIcon />}
                {t(isCodexWaiting && provider === 'codex' ? 'provider.codex.loginWaiting' : opened ? 'v3onb.fail.reopen' : 'onboarding.login.open')}
              </Button>
            )}
            {provider === 'codex' && codexError && <span className="text-(--wait) phone:text-base text-xs">{t('provider.codex.loginFailed')} <ErrorDetail raw={codexError} /></span>}
          </div>
        )}
      </Opt>
    )
  }

  return (
    <OnbFrame
      step="login"
      title={t('v3onb.account.title')}
      desc={t('v3onb.account.desc')}
      left={
        <>
          <Button variant="ghost" onClick={onBack}>
            ‹ {t('onboarding.prev')}
          </Button>
          {/* 연습은 AI를 부르지 않아 계정이 없어도 할 수 있다 — 계정은 나중에 설정 › AI·업무에서 */}
          {!gate.isOk && (
            <Button variant="ghost" onClick={onNext}>
              {t('v3onb.account.later')}
            </Button>
          )}
        </>
      }
      actions={
        <Button size="lg" onClick={confirm} disabled={isBusy}>
          {isBusy ? (
            <>
              <Loader2Icon className="animate-spin" /> {t('onboarding.checking')}
            </>
          ) : isFailed ? (
            <>
              <RefreshCwIcon /> {t('v3onb.fail.retry')}
            </>
          ) : (
            t('onboarding.login.toPractice')
          )}
        </Button>
      }
    >
      {isFailed && (
        <FailBox title={`! ${t('v3onb.fail.title', { name: PROVIDER_SHORT[picked] })}`}>
          <p>{t('v3onb.fail.desc')}</p>
          {providerCardAction(picked, stateOf(picked, status, providers.status) ?? undefined)?.endsWith('Login') && (
            <Button size="sm" variant="secondary" className="mt-2" disabled={isCodexWaiting} onClick={() => void openLogin(picked)}>
              <LogInIcon /> {t('v3onb.fail.reopen')}
            </Button>
          )}
        </FailBox>
      )}
      <div role="radiogroup" aria-label={t('v3onb.account.title')} className="flex flex-col gap-2">
        {card('claude', true)}
      </div>
      {/* 다른 AI 계정은 접어 둔다 (ChatGPT). 고른 것이 ChatGPT면 펼친 채 */}
      <details open={isOthersOpen || picked === 'codex'} onToggle={(e) => setIsOthersOpen(e.currentTarget.open)} className="group min-w-0 rounded-(--r-card) bg-(--surface-2)">
        <summary className="text-muted-foreground phone:min-h-10 phone:text-base flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2 text-[13px] font-[650] [&::-webkit-details-marker]:hidden">
          {t('v3onb.account.others')}
          <span aria-hidden className="ml-auto transition-transform group-open:rotate-180">
            ▾
          </span>
        </summary>
        <div role="radiogroup" aria-label={t('v3onb.account.others')} className="flex flex-col gap-2 px-3 pb-3">
          {card('codex', false)}
        </div>
      </details>
      {/* 계정이 없는 사람: 만드는 법 */}
      <div className="flex min-w-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <CircleHelpIcon aria-hidden className="text-muted-foreground size-5 shrink-0" />
          <span className="min-w-0 flex-1">
            <b className="phone:text-base block text-sm leading-5">{t('v3onb.howTo.title')}</b>
            <span className="text-muted-foreground phone:text-base text-xs">{t('v3onb.howTo.desc')}</span>
          </span>
          <Button variant="secondary" size="sm" aria-expanded={isHowToOpen} onClick={() => setIsHowToOpen((v) => !v)}>
            {t('v3onb.howTo.open')}
          </Button>
        </div>
        {isHowToOpen && (
          <div className="flex flex-col gap-2 pl-8">
            <ol className="phone:text-base list-decimal space-y-1 pl-4 text-[13px] leading-5">
              <li>{t('v3onb.howTo.step1')}</li>
              <li>{t('onboarding.welcome.needs')}</li>
              <li>{t('v3onb.howTo.step3')}</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              {(['claude', 'codex'] as const).map((p) => (
                <Button key={p} size="sm" variant="secondary" onClick={() => window.open(SIGNUP_URL[p])}>
                  {t('v3onb.howTo.signup', { name: PROVIDER_SHORT[p] })} <ExternalLinkIcon />
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
      <ol className="phone:text-base flex flex-col gap-2 text-sm leading-[22px]">
        {(['v3onb.account.step1', 'v3onb.account.step2', 'v3onb.account.step3'] as const).map((key, i) => {
          const isDone = i === 0 || (i === 1 && gate.isOk)
          const isNow = !isDone && (i === 1 || (i === 2 && gate.isOk))
          return (
            <li key={key} className="flex min-w-0 gap-2">
              <span aria-hidden className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-bold', isDone ? 'bg-(--ok-bg) text-(--ok)' : isNow ? 'bg-primary text-white' : 'bg-(--surface-2)')}>
                {isDone ? '✓' : i + 1}
              </span>
              <span>{t(key)}</span>
            </li>
          )
        })}
      </ol>
      {/* 브라우저 대신 명령 창이 열릴 때 할 일 */}
      {picked === 'claude' && stateOf('claude', status, providers.status) === 'loggedOut' && (
        <p className="text-muted-foreground phone:text-base text-xs">{t('onboarding.login.terminalFallback', { window: osText(t('onboarding.login.window.mac'), t('onboarding.login.window.win')) })}</p>
      )}
    </OnbFrame>
  )
}

/** 연습 고르기 (3/4): 업무 맡기기(추천) · 회의 열기 */
function PickStep({ isAccountOk, readyName, onBack, later, onStart }: { isAccountOk: boolean; readyName: string; onBack: () => void; later: ReactNode; onStart: (s: 'task' | 'meeting') => void }) {
  const [scenario, setScenario] = useState<'task' | 'meeting'>('task')
  return (
    <OnbFrame
      step="pick"
      title={t('v3onb.pick.title')}
      desc={t('v3onb.pick.desc')}
      left={
        <>
          <Button variant="ghost" onClick={onBack}>
            ‹ {t('onboarding.prev')}
          </Button>
          {later}
        </>
      }
      actions={
        <Button size="lg" onClick={() => onStart(scenario)}>
          <PlayIcon /> {t('v3onb.pick.start')}
        </Button>
      }
    >
      <div role="radiogroup" aria-label={t('v3onb.pick.title')} className="flex flex-col gap-2">
        <Opt isOn={scenario === 'task'} title={t('v3onb.pick.task')} desc={t('v3onb.pick.taskDesc', { lead: t('tutorial.cast.lead'), n: PRACTICE_MINUTES })} onPick={() => setScenario('task')} />
        <Opt isOn={scenario === 'meeting'} title={t('tutorial.picker.meeting')} desc={t('v3onb.pick.meetingDesc', { n: MEETING_MINUTES })} onPick={() => setScenario('meeting')} />
      </div>
      <Banner tone={isAccountOk ? 'ok' : 'info'} title={isAccountOk ? `✓ ${t('v3onb.pick.ready', { name: readyName })}` : t('v3onb.pick.noAccount')} />
      <LaterNote />
    </OnbFrame>
  )
}
