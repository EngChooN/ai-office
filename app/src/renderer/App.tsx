import { Suspense, useEffect, useState } from 'react'
import { StoreIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PageTabsProvider } from '@/components/ui/page'
import { FloatLayer } from '@/components/ui/layer'
import { CoachTour } from '@/features/CoachTour'
import { Onboarding } from '@/features/Onboarding'
import { WaysIntro } from '@/features/WaysIntro'
import { TutorialDone, TutorialGuide, TutorialPicker } from '@/features/Tutorial'
import { HireDialog } from '@/features/HireDialog'
import { ExampleGallery } from '@/features/examples/ExampleGallery'
import { ExampleFillDialog } from '@/features/examples/ExampleFillDialog'
import { QuickStartDialog } from '@/features/QuickChat'
import { NavTabs } from '@/features/NavTabs'
import { NAV_GROUP_DEFS, groupOfView, showsTabRow } from '@/features/navGroups'
import { Sidebar, SidebarToggle } from '@/features/Sidebar'
import { OfficeTopTools } from '@/features/OfficeTopTools'
import { useIsOfficeOnly, useStayInOffice } from '@/features/officeOnly'
import { StaffPanel } from '@/features/StaffPanel'
import { useIsWindowFull } from '@/features/officeWindow'
import { Office3dWindows } from '@/map/office3d/Office3dWindow'
import { BrowserPane } from '@/features/browserPane/BrowserPane'
import { LevelUp } from '@/features/LevelUp'
import { DemoStage } from '@/features/DemoStageHost'
import { WhatsNew } from '@/features/WhatsNew'
import { UpdateNotice } from '@/features/AppUpdate'
import { RemoteLanNotice, RemoteUpgradeNotice } from '@/features/RemoteUpgradeNotice'
import { DeviceRequestDialog } from '@/features/connect/DeviceRequestDialog'
import { ConnectDraftWatch } from '@/features/connect/ConnectDraftWatch'
import { ConnectGuideDialog } from './features/connect/ConnectGuideDialog'
import { QuickSecretary } from '@/features/secretary/QuickSecretary'
import { CareDoneNotice, CareFloat } from '@/features/life/CareCards'
import { LifeDialogs } from '@/features/life/LifeDialogs'
import { IS_MOBILE_SHELL, IS_POCKET, IS_REMOTE_SCREEN } from '@/shell'
import { PocketBar } from '@/pocket/PocketBar'
import { OfficeNoticeToast } from '@/features/OfficeNoticeToast'
import { AwayDialog } from '@/features/away/AwayReport'
import { PcIsland } from '@/features/PcIsland'
import { HelpButton } from '@/features/HelpMenu'
import { PhoneShell } from '@/layout/PhoneShell'
import { preloadPages, renderPage, retryPage } from '@/layout/pages'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { useLayout } from '@/layout/useLayout'
import { useLang } from '@/lib/i18n'
import { connectOffice, useOffice } from './store'
import { ToastHost } from '@/lib/toast'
import { useLinkFocus } from '@/lib/openView'
import { LinkNoticeHost } from '@/components/link-notice'
import { ImageViewerHost } from '@/components/image-viewer'
import { NewTaskDialog } from '@/features/work/NewTaskDialog'
import { WorkDialogs } from '@/features/work/WorkDialogs'
import { pruneDrafts } from '@/lib/drafts'
import { keyName } from '@/lib/keyName'
import { t } from '@shared/i18n'
import { DocViewer } from '@/features/doc/DocFiles'
import { StaffSettingsDialog } from '@/features/staffPanel/StaffInfoView'

export default function App() {
  // connectOffice보다 먼저 — 창을 새로 띄우며 넘긴 화면 링크를 놓치지 않게
  useLinkFocus()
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
      {/* '이런 방법도 있어요' 한 장 — 처음 안내 끝 창 [다음]·도움말에서 연다 */}
      <WaysIntro />
      <CoachTour isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
      <TutorialPicker isOpen={isPickerOpen} onClose={() => setIsPickerOpen(false)} />
      <TutorialGuide />
      <TutorialDone />
      {/* 앱 창에도 뜨는 안내·축하는 비서 창에서 빼 한 번만 보인다 */}
      {!IS_POCKET && <WhatsNew isBusy={isTourOpen || isPickerOpen} />}
      {!IS_POCKET && <UpdateNotice isBusy={isTourOpen || isPickerOpen} />}
      {!IS_POCKET && <LevelUp isBusy={isTourOpen || isPickerOpen} />}
      {/* 빠른 비서(⌘K): PC는 가운데 창, 폰은 아래 시트 (폰은 위 막대 찾기 버튼으로 연다) */}
      <QuickSecretary />
      {/* 직원 대화·한마디·하루 이야기·회사 차리기 창과, 비서가 먼저 묻는 카드 */}
      <LifeDialogs />
      <CareFloat />
      <CareDoneNotice />
      {/* PC 주인에게만 (휴대폰에서 QR을 다시 만들면 그 휴대폰이 끊긴다) */}
      {!IS_REMOTE_SCREEN && !IS_POCKET && <RemoteUpgradeNotice />}
      {/* 다른 기기 화면: PC 앱 알림 대신 못 본 안내를 한 줄로 */}
      {IS_REMOTE_SCREEN && <OfficeNoticeToast />}
      {!IS_REMOTE_SCREEN && !IS_POCKET && <RemoteLanNotice />}
      {!IS_REMOTE_SCREEN && !IS_POCKET && <DeviceRequestDialog />}
      {/* 휴대폰·PC 연결 안내 창 (오늘 카드·메뉴판 줄·도움말·설정·PC 전환에서 openConnectGuide로 연다) */}
      {!IS_REMOTE_SCREEN && <ConnectGuideDialog />}
      {!IS_REMOTE_SCREEN && <ConnectDraftWatch />}
      <DemoStage />
      {/* 새 업무 창(오늘의 업무·보드 머리 '＋ 새 업무', 폰 아래 ＋) */}
      <NewTaskDialog />
      {/* 업무 예시 모음 '이런 일 시켜 보세요' — 전체 보기·빈칸 채우기 (빈 화면·새 업무 창·고용 직후) */}
      <ExampleGallery />
      <ExampleFillDialog />
      {/* 직원 설정 창 — 대화 머리 이름·탭 줄 톱니, 사무실 프로필·직원 카드 설정 버튼 (PC 창 · 폰 아래 시트, 12-16 C안) */}
      <StaffSettingsDialog />
      {/* 문서로 받기 — 워드·엑셀·PPT 앱 안 간단 미리보기 */}
      <DocViewer />
      {/* 업무 카드·지우기 확인·결과물 상세 등 업무 창 (어디서든 openWorkCard 등으로 연다) */}
      <WorkDialogs />
      {/* 자리를 비운 동안 끝난 일·막힌 일·정해 줄 일 세 줄 */}
      <AwayDialog />
      <ImageViewerHost />
      <ToastHost />
      <LinkNoticeHost />
    </>
  )
  if (!IS_MOBILE_SHELL) return <DesktopShell>{overlays}</DesktopShell>
  // 휴대폰 앱: 폰↔태블릿 배치가 바뀌어도(회전·폴드 펼침) 고용 창 같은 대화상자는 다시 만들지 않게 틀 밖 형제로 둔다 (모두 Portal·fixed라 자리는 같다)
  return (
    <>
      {isPhone ? <PhoneShell bar={IS_POCKET && <PocketBar />} /> : <DesktopShell isTablet />}
      {overlays}
    </>
  )
}

/** isTablet: 휴대폰 앱의 PC 배치(태블릿) — 메뉴판을 아이콘 줄로 (114절) */
function DesktopShell({ children, isTablet = false }: { children?: React.ReactNode; isTablet?: boolean }) {
  const view = useOffice((s) => s.view)
  const staff = useOffice((s) => s.staff)
  const isLoaded = useOffice((s) => s.isLoaded)
  // 사무실 모드: 기능이 모두 사무실 안에 있어 메뉴판을 뺀다 (12-30 대표 결정)
  const isOfficeOnly = useIsOfficeOnly()
  useStayInOffice(isOfficeOnly)
  // 기능 창을 넓게 보는 동안은 맨 윗줄 뒤로 사무실이 비치지 않게 한다
  const isFullWindow = useIsWindowFull()

  // 12-06 2단계 나안(두 줄 머리): 첫 줄은 창 맨 위 44px 줄 — 왼쪽 맥 신호등(main trafficLightPosition으로 이 줄 가운데에 맞춤)·
  // 오른쪽 윈도우 창 버튼(titleBarOverlay height 44) 자리를 비우고, 가운데에 알림 알약(Island)을 둔다. 빈 곳은 창 끌기.
  // 오른쪽 끝에는 '? 도움말' 작은 알약(12-07 대표 2번 — 메뉴판 아래만으론 눈에 안 띄어서). 윈도우는 창 버튼(약 138) 왼쪽으로 비킨다. 끌기 띠 위라 no-drag(HelpButton 안)
  // 둘째 줄은 각 화면의 제목(방 이름·페이지 제목) — 메뉴판·본문·직원 패널은 이 줄 아래에서 시작한다
  return (
    <div className="flex h-full flex-col">
      <div className="app-top relative h-11 shrink-0 [-webkit-app-region:drag]">
        {/* 다른 PC 창이면 아일랜드 왼쪽 끝에 그 PC 연결 칸이 붙는다 (52절 A안) */}
        <PcIsland />
        {/* 태블릿(폰 앱 넓은 화면): 왼쪽 끝에 폰 앱이 그리는 PC 칩 'PC 이름 ⌄' 자리 (mobile/install.ts가 자리를 알린다). 폭 180이면 이름까지 보인다 —
            앱은 칸 폭 80 미만이면 이름을 숨긴다(PcPicker). 840폭에서 아일랜드 한 줄 알림(가운데 440)과 겹치지 않는 폭 (12-16) */}
        {isTablet && <div data-pc-chip-slot="start" className="absolute top-0 left-3 h-11 w-[180px]" />}
        {/* 사이드바 숨기기(121절 3안): 신호등 옆 — 넓은 PC 메뉴판에만 (1024 미만 아이콘 줄·태블릿은 그대로) */}
        {!isTablet && !isOfficeOnly && <SidebarToggle />}
        {/* 창 맨 위 줄 오른쪽 '? 도움말'은 떠 있는 조작층 — 머리 버튼과 같은 유리(86절 B4) */}
        <FloatLayer className="contents">
          {isOfficeOnly && <OfficeTopTools isTablet={isTablet} />}
          <HelpButton variant="pill" className="h-8 win:right-[150px] absolute top-1/2 right-3 -translate-y-1/2" />
        </FloatLayer>
      </div>
      {/* app-body: 다른 PC 창이 끊기면 이 칸 전체(메뉴판·본문·직원)가 회색·반투명 (index.css [data-ws-offline]).
          clip: 밖으로 걸친 사무실 창 속 입력칸에 커서를 둘 때 칸 전체가 밀려 올라가지 않게 (hidden은 밀린다) */}
      <div data-office-full={(isOfficeOnly && view === 'map' && !isFullWindow) || undefined} className="app-body relative flex min-h-0 flex-1 overflow-clip">
        {/* 메뉴판 칸 머리 흐림 — 본문 머리 흐림과 이어지게 (114절, index.css .side-head-blur). 폭 = 왼쪽 여백 12 + 메뉴판.
            넓은 PC(1024 이상)는 메뉴판이 창 맨 위부터 붙은 판이라 필요 없다 (121절 3안) */}
        {!isOfficeOnly && <div aria-hidden className={cn('side-head-blur', isTablet ? 'w-[84px]' : 'w-[84px] min-[1024px]:!hidden')} />}
        {!isOfficeOnly && <Sidebar isTablet={isTablet} />}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* 데모데이·브라우저·AI 연결 안내는 자리를 차지하지 않게 맨 윗줄 아일랜드가 보인다 (features/islandBand, 12-30 대표) */}
          {/* 빠른 대화 임시 직원만 있으면 아직 빈 사무실이다 (시안 shell empty: 본문 맨 위 띠) */}
          {isLoaded && !staff.some((s) => !s.isQuick) && view !== 'dashboard' && <EmptyOfficeHint />}
          {/* 메뉴를 바꾸면 새 화면이 살짝 나타난다 (29절 12번, index.css .mo-page) — 화면마다 새로 그리므로 key로 다시 시작 */}
          <div key={view} className="mo-page min-h-0 flex-1">
            {/* 묶음 탭 줄은 페이지 제목 아래에 (ui/page). '대화' 묶음은 왼쪽 방 목록의 회의실 줄로 오가므로 PC에서는 그리지 않는다 */}
            <PageTabsProvider value={showsTabRow(groupOfView(NAV_GROUP_DEFS, view)?.id, 'desktop') ? <NavTabs className="p-0" /> : null}>
              {/* 처음 여는 화면은 불러오는 동안 빈 칸 (배경 그대로), 받지 못하면 그 자리만 "다시 시도" 안내 (메뉴를 바꾸면 새로 시작) */}
              <LoadErrorBoundary key={view} onRetry={() => retryPage(view)}>
                {() => <Suspense fallback={null}>{renderPage(view)}</Suspense>}
              </LoadErrorBoundary>
            </PageTabsProvider>
          </div>
        </main>
        {/* 브라우저 칸: 본문 오른쪽에 나란히, 자리가 모자라면 본문을 덮는다. 다른 PC 창에는 방 브라우저만 */}
        {window.officeBrowser && <BrowserPane />}
        <Office3dWindows isOn={isOfficeOnly} />
        <StaffPanel isFloating={isOfficeOnly} />
      </div>
      {children}
    </div>
  )
}

/** 사무실에 직원이 없을 때: 직원 추가 입구(직원·조직 머리 — 12-09 B4)·직원 마켓으로 안내하고, 건너뛴 첫 실행 안내를 다시 여는 길도 둔다.
 *  직원·조직 화면에서는 머리 버튼과 겹쳐 그리지 않는다 */
function EmptyOfficeHint() {
  const openMarket = useOffice((s) => s.openMarket)
  const setView = useOffice((s) => s.setView)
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
        <Button size="sm" onClick={() => setView('dashboard')}>
          <UsersIcon /> {t('shell.goHire')}
        </Button>
      </div>
    </div>
  )
}
