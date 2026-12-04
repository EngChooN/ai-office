import { Suspense, useEffect, useMemo, useState } from 'react'
import { BellIcon, SearchIcon, StoreIcon, UserPlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CoachTour } from '@/features/CoachTour'
import { Onboarding } from '@/features/Onboarding'
import { TutorialChip, TutorialDone, TutorialGuide, TutorialPicker } from '@/features/Tutorial'
import { HelpButton } from '@/features/HelpMenu'
import { HireDialog } from '@/features/HireDialog'
import { QuickStartDialog } from '@/features/QuickChat'
import { NavTabs } from '@/features/NavTabs'
import { NAV_GROUP_DEFS, groupOfView, showsTabRow } from '@/features/navGroups'
import { Sidebar } from '@/features/Sidebar'
import { StaffPanel } from '@/features/StaffPanel'
import { LevelUp } from '@/features/LevelUp'
import { DemoStage } from '@/features/DemoStageHost'
import { WhatsNew } from '@/features/WhatsNew'
import { UpdateNotice } from '@/features/AppUpdate'
import { RemoteLanNotice, RemoteUpgradeNotice } from '@/features/RemoteUpgradeNotice'
import { ProviderBanner } from '@/features/ProviderBanner'
import { QuickSecretary } from '@/features/secretary/QuickSecretary'
import { AutoApproveBadge } from '@/features/AutoApprove'
import { MOD_KEY } from '@/lib/platform'
import { IS_MOBILE_SHELL, IS_REMOTE_SCREEN } from '@/shell'
import { WorkspaceBand, WorkspaceSwitcher } from '@/features/workspace/WorkspaceSwitcher'
import { PlanUsageChip } from '@/features/PlanUsageCard'
import { chipEngines } from '@shared/planUsageChip'
import { formatWon } from '@shared/economy'
import { PhoneShell } from '@/layout/PhoneShell'
import { preloadPages, renderPage, retryPage } from '@/layout/pages'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { useLayout } from '@/layout/useLayout'
import { useLang } from '@/lib/i18n'
import { connectOffice, useOffice, useWorkMode } from './store'
import { ToastHost } from '@/lib/toast'
import { NewTaskDialog } from '@/features/work/NewTaskDialog'
import { WorkDialogs } from '@/features/work/WorkDialogs'
import { pruneDrafts } from '@/lib/drafts'
import { keyName } from '@/lib/keyName'
import { t } from '@shared/i18n'
import { DuoIcon } from '@/components/duo-icon'

export default function App() {
  useEffect(() => connectOffice(), [])
  useEffect(() => preloadPages(), [])
  // 내보낸 직원에게 쓰던 글·첨부는 정리한다 — 어디서 해고했든 직원 목록에서 빠지면 (불러오기 전 빈 목록일 때는 건너뛴다)
  useEffect(
    () =>
      useOffice.subscribe((s, prev) => {
        if (s.isLoaded && s.staff !== prev.staff) pruneDrafts('staff', s.staff.map((x) => x.id))
      }),
    [],
  )
  // 언어를 바꾸면 화면 전체를 다시 그려 모든 글자를 새 언어로 (저장 데이터는 store에 있어 그대로)
  const lang = useLang()
  return <AppBody key={lang} />
}

/** 처리한 둘러보기·연습 요청 번호 */
const handledRequests = { tour: 0, practice: 0 }

function AppBody() {
  // 화면 둘러보기 — ? 도움말·첫 실행 끝 화면·설정 › 안내에서 고를 때만 연다 (처음 힌트가 기다리도록 store에 둔다)
  const isTourOpen = useOffice((s) => s.isCoachTourOpen)
  const setIsTourOpen = useOffice((s) => s.setCoachTourOpen)
  // 연습 고르기 — 설정 › 안내 › 연습 튜토리얼 해 보기에서만
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  // 설정에서 누른 요청은 한 번만 연다 (언어를 바꿔 이 틀을 새로 그려도 다시 열지 않게 처리한 번호를 모듈에 둔다)
  const tourRequest = useOffice((s) => s.tourRequest)
  useEffect(() => {
    if (tourRequest <= handledRequests.tour) return
    handledRequests.tour = tourRequest
    setIsTourOpen(true)
  }, [tourRequest, setIsTourOpen])
  const practiceRequest = useOffice((s) => s.practiceRequest)
  useEffect(() => {
    if (practiceRequest <= handledRequests.practice) return
    handledRequests.practice = practiceRequest
    setIsPickerOpen(true)
  }, [practiceRequest])
  // 폰(모바일 빌드 · 폭 840 미만)은 아래 탭 틀, 그 밖(PC·태블릿)은 지금 틀 그대로
  const isPhone = useLayout() === 'phone'
  // ⌘K(윈도우 Ctrl+K): 어느 화면에서나 비서 빠른 창 — 입력칸에 포커스가 있어도 먼저 받는다 (폰은 상단 바 버튼)
  useEffect(() => {
    if (isPhone) return
    const onKey = (e: KeyboardEvent) => {
      if (keyName(e) !== 'k' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
      e.preventDefault()
      const s = useOffice.getState()
      s.setQuickSecretaryOpen(!s.isQuickSecretaryOpen)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isPhone])
  const overlays = (
    <>
      <HireDialog />
      <QuickStartDialog />
      <Onboarding />
      <CoachTour isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
      <TutorialPicker isOpen={isPickerOpen} onClose={() => setIsPickerOpen(false)} />
      <TutorialGuide />
      <TutorialDone />
      <WhatsNew isBusy={isTourOpen || isPickerOpen} />
      <UpdateNotice isBusy={isTourOpen || isPickerOpen} />
      <LevelUp isBusy={isTourOpen || isPickerOpen} />
      {/* 빠른 비서(⌘K): PC는 가운데 창, 폰은 아래 시트 (폰은 위 막대 찾기 버튼으로 연다) */}
      <QuickSecretary />
      {/* PC 주인에게만 (휴대폰에서 QR을 다시 만들면 그 휴대폰이 끊긴다) */}
      {!IS_REMOTE_SCREEN && <RemoteUpgradeNotice />}
      {!IS_REMOTE_SCREEN && <RemoteLanNotice />}
      <DemoStage />
      {/* 새 업무 창(오늘의 업무·보드 머리 '＋ 새 업무', 폰 아래 ＋) */}
      <NewTaskDialog />
      {/* 업무 카드·지우기 확인·결과물 상세 등 업무 창 (어디서든 openWorkCard 등으로 연다) */}
      <WorkDialogs />
      <ToastHost />
    </>
  )
  if (!IS_MOBILE_SHELL) return <DesktopShell>{overlays}</DesktopShell>
  // 휴대폰 앱: 폰↔태블릿 배치가 바뀌어도(회전·폴드 펼침) 고용 창 같은 대화상자는 다시 만들지 않게 틀 밖 형제로 둔다 (모두 Portal·fixed라 자리는 같다)
  return (
    <>
      {isPhone ? <PhoneShell /> : <DesktopShell />}
      {overlays}
    </>
  )
}

function DesktopShell({ children }: { children?: React.ReactNode }) {
  const view = useOffice((s) => s.view)
  const setView = useOffice((s) => s.setView)
  const staff = useOffice((s) => s.staff)
  const isLoaded = useOffice((s) => s.isLoaded)
  const funds = useOffice((s) => s.funds)
  const isWorkMode = useWorkMode()
  const planUsage = useOffice((s) => s.planUsage)
  const codexUsage = useOffice((s) => s.codexUsage)
  const usageEngines = useMemo(
    () => chipEngines({ claude: planUsage, codex: codexUsage ?? [] }, new Set(staff.map((s) => s.provider))),
    [planUsage, codexUsage, staff],
  )
  const setHireOpen = useOffice((s) => s.setHireOpen)

  const waitingCount = staff.filter((s) => s.status === 'waiting').length

  return (
    <div className="flex h-full flex-col">
      {/* 상단 바를 창 드래그 영역으로 쓴다. 맥은 왼쪽 신호등 자리, 윈도우는 오른쪽 위 창 버튼(최소화·최대화·닫기) 자리를 비운다.
          높이는 창 버튼(main titleBarOverlay height 44)과 맞춘 고정 44px. 막대 자체는 바탕에 바로, 버튼만 하나씩 유리(index.css .pc-header) */}
      <header className="pc-header flex h-[44px] shrink-0 items-center gap-2 pr-3 pl-20 [-webkit-app-region:drag] win:pr-[144px] win:pl-3 android:pl-3">
        {/* 연결 PC가 없으면 지금과 같은 'AI Office' 글자, 있으면 PC 전환 드롭다운 */}
        <WorkspaceSwitcher />
        {!isWorkMode && (
          <button
            type="button"
            onClick={() => setView('shop')}
            className="bg-fill hover:bg-fill-hover flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-semibold tabular-nums [-webkit-app-region:no-drag]"
            title={t('shell.funds.title')}
          >
            <DuoIcon name="money" size={14} className="mr-1" />{formatWon(funds)}
          </button>
        )}
        {/* 실제 한도는 엔진 플랜 사용률 (앱이 환산하던 $·예산 대신) — 직원이 쓰는 엔진만, 둘 다면 엔진 이름을 붙여 */}
        <PlanUsageChip engines={usageEngines} onOpen={() => setView('payroll')} />
        <TutorialChip />
        <div className="ml-auto flex shrink-0 items-center gap-1 [-webkit-app-region:no-drag]">
          <HelpButton className="mr-1" />
          <AutoApproveBadge />
          {waitingCount > 0 && (
            <Button size="sm" variant="outline" data-keep-color className="text-status-waiting" onClick={() => setView('inbox')}>
              <BellIcon /> {t('shell.needsAttention', { n: waitingCount })}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => useOffice.getState().setQuickSecretaryOpen(true)}>
            <SearchIcon /> {t('v2sec.topbar')} <span className="text-muted-foreground text-[11px]">{MOD_KEY}K</span>
          </Button>
          <Button size="sm" onClick={() => setHireOpen(true)} data-tour="hire">
            <UserPlusIcon /> {t('shell.hire')}
          </Button>
        </div>
      </header>
      {/* 다른 PC 화면(원격 창)일 때만: 'OO의 사무실을 보는 중' 띠와 끊김 안내 */}
      <WorkspaceBand />
      {/* 빠른 대화 임시 직원만 있으면 아직 빈 사무실이다 */}
      {isLoaded && !staff.some((s) => !s.isQuick) && <EmptyOfficeHint />}
      {/* 공급자 연결은 PC에서 (휴대폰에서 누르면 휴대폰 설정 화면으로 가 버린다) */}
      {!IS_REMOTE_SCREEN && <ProviderBanner />}
      <div className="relative flex min-h-0 flex-1 overflow-hidden pt-1">
        <Sidebar />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* '대화' 묶음은 왼쪽 방 목록의 회의실 줄로 오가므로 PC에서는 탭 줄을 그리지 않는다 */}
          {showsTabRow(groupOfView(NAV_GROUP_DEFS, view)?.id, 'desktop') && <NavTabs />}
          <div className="min-h-0 flex-1">
            {/* 처음 여는 화면은 불러오는 동안 빈 칸 (배경 그대로), 받지 못하면 그 자리만 "다시 시도" 안내 (메뉴를 바꾸면 새로 시작) */}
            <LoadErrorBoundary key={view} onRetry={() => retryPage(view)}>
              {() => <Suspense fallback={null}>{renderPage(view)}</Suspense>}
            </LoadErrorBoundary>
          </div>
        </main>
        <StaffPanel />
      </div>
      {children}
    </div>
  )
}

/** 사무실에 직원이 없을 때: 고용·직원 마켓으로 안내하고, 건너뛴 첫 실행 안내를 다시 여는 길도 둔다 */
function EmptyOfficeHint() {
  const openMarket = useOffice((s) => s.openMarket)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  return (
    <div className="bg-sel mx-3 mb-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-card px-4 py-2 text-sm">
      <StoreIcon className="size-4 shrink-0" />
      <span>{t('guideHint.empty.hint')}</span>
      <div className="ml-auto flex gap-1.5">
        {!IS_REMOTE_SCREEN && (
          <Button size="sm" variant="ghost" onClick={() => void window.office.updateSettings({ isOnboarded: false })}>
            {t('guideHint.replay')}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={openMarket}>
          {t('market.bring')}
        </Button>
        <Button size="sm" onClick={() => setHireOpen(true)}>
          <UserPlusIcon /> {t('shell.hire')}
        </Button>
      </div>
    </div>
  )
}
