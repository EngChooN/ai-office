import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BlocksIcon, SparkleIcon, SearchIcon, CheckCircle2Icon, FolderIcon, WifiOffIcon, PlusIcon, HelpCircleIcon, Trash2Icon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { NAV_GROUPS, NAV_ITEMS, useNavBadges, useOpenGroup, type NavGroup } from '@/features/nav'
import { NavGlyph, type NavGlyphName } from './NavGlyph'
import { NAV_GROUP_DEFS, groupBadge, groupOfView, visibleGroups, visibleTabs } from '@/features/navGroups'
import { NavTabs } from '@/features/NavTabs'
import { notifiableVersion, useUpdateStore } from '@/lib/update'
import { StaffPanel } from '@/features/StaffPanel'
import { HelpDrawer } from '@/features/HelpMenu'
import { AutoApproveBadge } from '@/features/AutoApproveMark'
import { DemoLiveBand } from '@/features/DemoLiveBand'
import { openCapability } from '@/features/capability/capabilityStore'
import { cn } from '@/lib/utils'
import { useBump, useSlideThumb } from '@/lib/motion'
import { folderName, recentFolderEntries } from '@/mobile/recentFolders'
import { useDeviceName } from '@/features/staffPanel/parts'
import { useMobileUi } from '@/mobile/ui'
import { useOffice, useWorkMode, type View } from '@/store'
import { renderPage, retryPage } from './pages'
import { LoadErrorBoundary } from '@/components/load-error-boundary'
import { fmtDate, t } from '@shared/i18n'
import { useIsSlim, useIsSplit } from './useLayout'
import { useChatRoom } from '@/features/chatRoomHooks'
import { GroupRoomDeleteButton } from '@/features/GroupRoomAbout'
import { isPhoneOneColumn, openRoomsTab, useChatView } from '@/features/chatView'

// 폰 틀 (docs/specs/android-pc-layout.md 2절): 상단 바 · 연결 배너 · 기존 화면 · 아래 탭 5칸 · 더보기 시트
// 화면 컴포넌트·색·아이콘·문구는 PC 것을 그대로 쓰고, 틀만 바꾼다. 직원 패널은 전체 화면 시트(StaffPanel의 phone: 클래스)

// 아래 탭: 오늘의 업무·대화·결재함 + 더보기 (업무 모드도 같다 — 첫 화면이 오늘의 업무).
// 12-09 E1: 업무 보드는 오늘의 업무 안 '목록|보드' 탭 줄로, 회의는 '대화' 묶음 탭으로 — 아래 탭은 그 묶음(navGroups)째 고른 모양
const PHONE_TABS: View[] = ['today', 'chat', 'inbox']
const WORK_TABS: View[] = PHONE_TABS
const NOTICE_MS = 4000
const RECONNECTED_MS = 1500

/** 위 막대 제목. 직원·조직 묶음(직원 목록·팀 구성)은 묶음 이름 — 시안 staff.js·org.js 폰 제목 '직원·조직' (두 화면은 아래 묶음 탭으로 옮겨 다닌다) */
const labelOf = (view: View) =>
  view === 'updates' ? t('shell.updates') : view === 'dashboard' || view === 'org' ? t('navGroup.staffOrg') : (NAV_ITEMS.find((i) => i.view === view)?.label ?? '')

export function PhoneShell({ children }: { children?: React.ReactNode }) {
  const view = useOffice((s) => s.view)
  const connection = useMobileUi((s) => s.connection)
  const wasOpen = useMobileUi((s) => s.wasOpen)
  // 끊긴 동안에는 결재·지시가 늦게 들어가 엉뚱하게 처리되지 않게 본문 조작을 막는다 (마지막 화면은 보인다)
  const isOffline = wasOpen && connection !== 'open'
  // 좌우 분할 대화방은 묶음 탭 줄도 없앤다 (회의실은 왼쪽 칸 목록에)
  const isSplitChat = useIsSplit() && view === 'chat'
  // 세로 폰(600 미만) 대화 화면: 상단 앱 바·묶음 탭 줄 없이 목록은 단체방|빠른 대화 칸부터, 방은 방 머리(‹ · 제목 알약 · ⋯)부터
  const isSlimChat = useIsSlim() && view === 'chat'
  const isWorkMode = useWorkMode()

  // 시안 폰 틀: 위 막대(+연결 띠·묶음 탭)와 아래 탭은 본문 위에 떠 있고, 본문은 그 밑으로 지나간다(머리 흐림·유리 탭이 비치게).
  // 본문이 가려지지 않게 떠 있는 층 높이를 --phone-head/--phone-foot로 알려 준다 — 공통 틀(ui/page)은 스크롤 안쪽을, 그 밖의 화면은 main이 비운다
  const headRef = useRef<HTMLDivElement>(null)
  const footRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const main = mainRef.current
    if (!main) return
    const set = () => {
      main.style.setProperty('--phone-head', `${headRef.current?.offsetHeight ?? 0}px`)
      // 아래 탭 + 화면 끝 여백 + 마지막 칸과 띄우기(시안 .main 아래 여백 62 + 16 + 34)
      const foot = footRef.current?.offsetHeight ?? 0
      main.style.setProperty('--phone-foot', foot ? `${foot + 16 + 34}px` : '0px')
    }
    set()
    const ro = new ResizeObserver(set)
    // 알림 줄(섬)은 머리 줄을 위 여백(padding)으로 내린다 — 기본 감시(content-box)는 여백 변화를 놓쳐 본문이 막대 밑으로 들어갔다(12-09)
    if (headRef.current) ro.observe(headRef.current, { box: 'border-box' })
    if (footRef.current) ro.observe(footRef.current, { box: 'border-box' })
    return () => ro.disconnect()
  })
  // 흰 바탕 대화 화면은 흰 머리(시안 .app:has(.room) .appbar). 대화는 방 안에서만 — 방 목록·빠른 대화 목록은 바탕 머리 (12-10 폰 피드백 6번: 섬 자리가 흰 띠로 남았다)
  const isPhoneList = useChatView((s) => s.isPhoneList)
  const isWhiteHead = (view === 'chat' && !isPhoneList) || view === 'secretary'
  // 도움말 서랍: 위 막대 ? 버튼(12-07 대표 2번 — 더보기 시트 맨 아래만으론 눈에 안 띄어서)과 더보기 시트 맨 아래 '도움말'에서 연다
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  return (
    // 가로 폰: 노치·카메라 구멍이 있는 좌우를 비운다
    // 대화방 화면(data-phone-room)이면 아래 탭을 숨긴다 — index.css .phone-shell:has([data-phone-room])
    <div className="phone-shell flex h-full flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <div className="relative min-h-0 flex-1">
        <main ref={mainRef} className={cn('phone-main absolute inset-0 flex min-w-0 flex-col overflow-hidden', isOffline && 'pointer-events-none opacity-60')}>
          <div className="min-h-0 flex-1">
            <LoadErrorBoundary key={view} onRetry={() => retryPage(view)}>
              {() => <Suspense fallback={null}>{renderPage(view)}</Suspense>}
            </LoadErrorBoundary>
          </div>
        </main>
        <div ref={headRef} className={cn('phone-head head-blur island-top absolute inset-x-0 top-0 z-20 flex flex-col', isWhiteHead && 'head-white')}>
          {/* 폰 한 칸 대화방 안(data-phone-room)이면 index.css가 .phone-room-hide를 숨긴다 — 방 머리가 섬·상태 표시줄 자리 바로 아래 온다 (12-11) */}
          {!isSlimChat && (
            <div className="phone-room-hide contents">
              <PhoneTopBar onHelp={() => setIsHelpOpen(true)} />
            </div>
          )}
          <ConnectionBanner />
          <div className="phone-room-hide contents">
            {/* 자동 승인 켜짐: 폰은 위 막대 대신 본문 첫 줄 (시안 shell auto-on .shell-auto-ph). 누르면 설정 › 자동 승인 */}
            {!isSlimChat && <AutoApproveBadge variant="phone" className="mx-4 mb-2 w-auto" />}
            {/* 데모데이 진행 중 띠 (시안 shell demoday-live). 업무 모드에선 숨김 */}
            {!isSlimChat && !isWorkMode && <DemoLiveBand className="mx-4" />}
            {/* 묶음 화면 위쪽 탭 (PC와 같은 탭 줄) */}
            {!isSplitChat && !isSlimChat && <NavTabs />}
          </div>
        </div>
        <PhoneTabBar ref={footRef} />
      </div>
      <NoticeBar />
      <StaffPanel />
      <MoreSheet onHelp={() => setIsHelpOpen(true)} />
      <HelpDrawer isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <PathInputSheet />
      {children}
    </div>
  )
}

// 위 막대 오른쪽 아이콘: 48 원을 유리 알약 하나에 묶는다(시안 .abtns)
const HEADER_ICON = 'size-12 rounded-full text-foreground hover:bg-fill'
/** 화면 안에 찾기 칸이 있는 화면: 머리 찾기 버튼이 그 칸을 펼친다 (시안: 찾기는 머리 오른쪽 하나, 본문 위 찾기 줄 없음) */
const PAGE_SEARCH_VIEWS: View[] = ['today', 'inbox', 'board', 'manuals', 'knowledge', 'secretary']
/** 새로 만들기가 있는 화면: 머리 버튼은 찾기 + ＋ (시안 org.js phoneActions — 본문 위 '새 ○○' 버튼 없음). ＋는 화면이 usePageNew로 받는다.
 *  일정 시안은 머리가 ✨+찾기뿐이고 새로 만들기 자리가 없어, 기능을 지키려고 팀 구성과 같은 ＋를 ✨ 자리에 둔다 */
const PAGE_NEW_VIEWS: View[] = ['org', 'schedule']
const PAGE_NEW_LABEL: Partial<Record<View, () => string>> = { org: () => t('v3org.new'), schedule: () => t('v3sched.new') }
/** 머리는 시안대로 ✨+찾기로 두고, 새로 만들기는 아래 오른쪽 둥근 ＋가 맡는 화면 (매뉴얼실 — 3차 검수: 머리 아이콘을 시안 순서로) */
const FAB_NEW_VIEWS: Partial<Record<View, () => string>> = { manuals: () => t('manualStart.button') }

function PhoneTopBar({ onHelp }: { onHelp: () => void }) {
  const view = useOffice((s) => s.view)
  const setView = useOffice((s) => s.setView)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  const requestChatSearch = useOffice((s) => s.requestChatSearch)
  const isPageSearchOpen = useMobileUi((s) => s.isPageSearchOpen)
  const setPageSearchOpen = useMobileUi((s) => s.setPageSearchOpen)
  const askSecretaryClear = useMobileUi((s) => s.askSecretaryClear)
  const hasSecretaryMessages = useOffice((s) => (s.secretary?.messages.length ?? 0) > 0)
  // 직원 목록 화면: 머리 버튼은 찾기 + ＋(직원 추가) 두 개 (시안 staff.js phoneActions — ✨ 대신 ＋, 아이콘 1~2개 규칙)
  const isStaffList = view === 'dashboard'
  // 좌우 분할 대화방: 찾기·방 지우기를 같은 유리 알약에 더한다
  const isSplitChat = useIsSplit() && view === 'chat'
  const chatRoom = useChatRoom()
  const hasPageSearch = PAGE_SEARCH_VIEWS.includes(view)
  const hasPageNew = PAGE_NEW_VIEWS.includes(view)
  const askPageNew = useMobileUi((s) => s.askPageNew)
  // 화면을 옮기면 펼친 찾기 칸을 접는다
  useEffect(() => setPageSearchOpen(false), [view, setPageSearchOpen])
  return (
    // 시안 .appbar: 높이 64(버튼 48 + 위아래 8), 좌우 16. 막대는 바탕에 바로, 버튼만 유리. 가로 폰에서도 제목 줄을 보인다 (PC 칩이 이 안에 들어간다)
    // 시안 폰 머리 버튼은 화면에 필요한 1~2개: 기본 비서 ✨ + 찾기, 업무 보드는 찾기 하나 (kit.js R.shell · board.js phoneActions)
    <header className="pc-header split:h-[56px] short:h-[52px] flex h-16 shrink-0 items-center gap-2 px-4">
      <h1 className="min-w-0 flex-1 truncate pl-1 text-[20px] leading-7 font-bold">{labelOf(view)}</h1>
      {/* 시안 폰 머리는 제목 + 아이콘 몇 개뿐: 코인은 상점·급여 명세서에, 결재 대기 수는 아래 탭 결재함 숫자에, 자동 승인은 본문 첫 줄에 (390폭에서 제목이 밀려 사라졌음) */}
      <div className="glass glass-btn flex shrink-0 items-center rounded-full">
        {/* ? 도움말 — 지금 화면 설명·연습·둘러보기 (12-07 대표 2번: 위 막대에도 둔다) */}
        <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={onHelp} aria-label={t('helpMenu.open')} data-tour="help">
          <HelpCircleIcon className="size-5" />
        </Button>
        {isSplitChat && (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={requestChatSearch} aria-label={t('chat.search.open')}>
            <SearchIcon className="size-5" />
          </Button>
        )}
        {isSplitChat && chatRoom?.kind === 'group' && <GroupRoomDeleteButton room={chatRoom} />}
        {/* 비서 ✨: 업무 보드와 비서 자신은 시안대로 뺀다 (다른 화면 머리·⌘K 찾기 시트에서 열 수 있다) */}
        {view !== 'board' && view !== 'secretary' && !isStaffList && !hasPageNew && (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={() => setView('secretary')} aria-label={t('shell.secretary')}>
            {/* 시안 R.ic(sparkle): 꼭지 넷 별 하나 (작은 별 붙은 ✨ 아님) */}
            <SparkleIcon className="size-5" />
          </Button>
        )}
        {/* 능력 추가 (2.0 새 기능, PC는 매뉴얼실 머리 버튼) — 비서 ✨와 헷갈리지 않게 블록 아이콘 */}
        {view === 'manuals' && (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={() => openCapability('skill')} aria-label={t('capa.open')}>
            <BlocksIcon className="size-5" />
          </Button>
        )}
        {/* 찾기: 화면 안 찾기 칸이 있으면 그 칸을 펼치고, 없으면 빠른 비서(⌘K 창과 같은 것: 업무·직원 찾기·비서에게 묻기)를 아래 시트로 */}
        {!isSplitChat &&
          (hasPageSearch ? (
            <Button size="icon" variant="ghost" className={cn(HEADER_ICON, isPageSearchOpen && 'gsel text-primary')} onClick={() => setPageSearchOpen(!isPageSearchOpen)} aria-label={t('wk.board.searchOpen')} aria-expanded={isPageSearchOpen}>
              <SearchIcon className="size-5" />
            </Button>
          ) : (
            <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={() => useOffice.getState().setQuickSecretaryOpen(true)} aria-label={t('v2sec.topbar')}>
              <SearchIcon className="size-5" />
            </Button>
          ))}
        {/* 비서: 찾기 옆에 대화 지우기 (시안 secretary phoneActions — 본문 위 버튼 줄 없음) */}
        {view === 'secretary' && (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={askSecretaryClear} disabled={!hasSecretaryMessages} aria-label={t('v2sec.clear')}>
            <Trash2Icon className="size-5" />
          </Button>
        )}
        {hasPageNew && (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={askPageNew} aria-label={PAGE_NEW_LABEL[view]?.()}>
            <PlusIcon className="size-5" />
          </Button>
        )}
        {/* 직원 추가의 한 입구(12-09 B4, PC는 직원·조직 머리 버튼) — 연습 '직원 추가' 단계도 이 화면으로 옮겨 여기를 가리킨다 */}
        {isStaffList ? (
          <Button size="icon" variant="ghost" className={HEADER_ICON} onClick={() => setHireOpen(true)} aria-label={t('v3staff.add')} data-tour="hire">
            <PlusIcon className="size-5" />
          </Button>
        ) : null}
      </div>
    </header>
  )
}

function ConnectionBanner() {
  const connection = useMobileUi((s) => s.connection)
  const wasOpen = useMobileUi((s) => s.wasOpen)
  const reconnectedAt = useMobileUi((s) => s.reconnectedAt)
  const lastEventAt = useMobileUi((s) => s.lastEventAt)
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!reconnectedAt) return
    const t = setTimeout(() => setTick((n) => n + 1), RECONNECTED_MS)
    return () => clearTimeout(t)
  }, [reconnectedAt])

  if (wasOpen && connection !== 'open') {
    const at = lastEventAt ? fmtDate(lastEventAt, { hour: '2-digit', minute: '2-digit', hour12: false }) : null
    const text =
      connection === 'reconnecting' ? (at ? t('shell.conn.lostAt', { time: at }) : t('shell.conn.lost')) : t('shell.conn.unreachable')
    return (
      <div role="status" className="bg-wait-bg text-wait mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-card px-4 py-2 text-sm">
        <WifiOffIcon className="size-4 shrink-0" />
        <span className="flex-1">{text}</span>
      </div>
    )
  }
  if (connection === 'open' && reconnectedAt && Date.now() - reconnectedAt < RECONNECTED_MS) {
    return (
      <div role="status" className="bg-ok-bg text-ok mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-card px-4 py-2 text-sm">
        <CheckCircle2Icon className="size-4 shrink-0" /> {t('shell.conn.back')}
      </div>
    )
  }
  return null
}

/** PC 전용 동작 안내 등 한 줄 (몇 초 뒤 사라진다) */
function NoticeBar() {
  const notice = useMobileUi((s) => s.notice)
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => useMobileUi.setState((s) => (s.notice === notice ? { notice: null } : {})), NOTICE_MS)
    return () => clearTimeout(t)
  }, [notice])
  if (!notice) return null
  return (
    // 직원 패널(전체 화면 시트)·대화상자 위에도 보이게 떠 있는 한 줄
    // 맨 아래 떠 있는 안내 = 메뉴와 같은 진한 유리(86절 F2 — 글자 줄이라 덜 비치고 더 흐리게, 흰·검은 사진 위에서도 4.5 이상)
    <div role="status" className="glass-menu text-foreground short:bottom-[calc(4.5rem+var(--ime,0px))] fixed inset-x-4 bottom-[calc(90px+env(safe-area-inset-bottom,0px)+var(--ime,0px))] z-[60] rounded-card px-4 py-3 text-base shadow-(--shadow-win)">
      {notice.text}
    </div>
  )
}

const TAB_GLYPH: Partial<Record<View, NavGlyphName>> = { today: 'home', chat: 'chat', board: 'board', inbox: 'inbox' }

function PhoneTabBar({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  const view = useOffice((s) => s.view)
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const isKeyboardOpen = useMobileUi((s) => s.isKeyboardOpen)
  const setMoreOpen = useMobileUi((s) => s.setMoreOpen)
  const openNewTask = useOffice((s) => s.openNewTask)
  const askPageNew = useMobileUi((s) => s.askPageNew)
  // 매뉴얼실에서는 둥근 ＋가 새 매뉴얼 (머리에 ＋ 자리가 없는 시안), 다른 화면은 새 업무
  const fabNewLabel = FAB_NEW_VIEWS[view]?.()
  const tabs = isWorkMode ? WORK_TABS : PHONE_TABS
  // 아래 탭에 이미 숫자가 보이는 화면(업무 보드 등)은 더보기 숫자에 다시 세지 않는다
  const tabGroup = (v: View) => groupOfView(NAV_GROUP_DEFS, v)?.id
  const moreViews = moreGroups(isWorkMode).flatMap((g) => visibleTabs(g, isWorkMode).map((x) => x.view)).filter((v) => !tabs.includes(v))
  const moreBadge = moreViews.reduce((n, v) => n + (badges[v] ?? 0), 0)
  // 비서 화면은 상단 바 버튼이 선택 모양 — 아래 탭은 하나도 고르지 않는다
  const isMoreSelected = !tabs.some((v) => tabGroup(v) === tabGroup(view)) && view !== 'secretary'
  const navRef = useRef<HTMLElement>(null)
  const thumbRef = useSlideThumb(navRef)
  // 사무실 꾸미기 판(아래에서 올라오는 판)이 열려 있으면 그 판이 아래를 쓴다 — 탭을 숨긴다 (12-10 16번: 판이 탭에 가렸다)
  const isDecorOpen = useOffice((s) => s.isDecorating && s.isInside) && view === 'map'
  // 키보드가 열리면 입력칸이 키보드 바로 위에 붙도록 탭을 숨긴다
  if (isKeyboardOpen || isDecorOpen) return null
  return (
    // 시안 .bnav/.tabbar: 화면 좌·우·아래 16 띄운 유리 알약(높이 62, 안 여백 5). 아이콘 + 아래 짧은 이름 한 줄(12-05 대표 결정), 고른 탭은 파랑 + 꽉 찬 아이콘 + 회색 알약
    // 탭 막대 오른쪽에 둥근 ＋(새 업무) 유리 버튼 (시안 .bnav .fab 62, 사이 8)
    // 폭은 화면을 따라 늘지 않고 390 폰의 폭(358)까지만 — 더 넓은 화면(가로·태블릿)에선 그 폭 그대로 가운데 (12-11 대표 지시)
    <div ref={ref} className="phone-tabbar absolute inset-x-4 mx-auto max-w-[358px] bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-2">
      <nav ref={navRef} aria-label={t('shell.moreDesc')} className="glass glass-lg short:h-[52px] grid h-[62px] relative min-w-0 flex-1 grid-cols-4 rounded-full p-(--tabbar-inset)">
        {/* 고른 탭의 회색 알약 — 탭을 바꾸면 옆으로 미끄러진다 (29절 8번) */}
        <span ref={thumbRef} aria-hidden className="mo-thumb gsel" />
        {tabs.map((v) => {
          const item = NAV_ITEMS.find((i) => i.view === v)!
          return <Tab key={v} label={item.label} shortLabel={t(`shell.tab.${v}` as 'shell.tab.today')} glyph={TAB_GLYPH[v] ?? 'home'} isSelected={tabGroup(v) === tabGroup(view)} badge={groupBadge(groupOfView(NAV_GROUP_DEFS, v)!, badges, isWorkMode)} onClick={() => (setView(v), v === 'chat' && isPhoneOneColumn() && openRoomsTab())} tour={`nav-${v}`} />
        })}
        <Tab label={t('shell.more')} shortLabel={t('shell.more')} glyph="more"isSelected={isMoreSelected} badge={moreBadge} onClick={() => setMoreOpen(true)} tour="nav-more" />
      </nav>
      <button type="button" onClick={() => (fabNewLabel ? askPageNew() : openNewTask())} aria-label={fabNewLabel ?? t('shell.newTask')} data-tour="nav-new-task" className="glass glass-lg text-primary short:size-[52px] inline-flex size-[62px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full">
        <PlusIcon className="short:size-[27px] size-[22px]" strokeWidth={2} />
        <span className="short:hidden max-w-[56px] truncate text-[10px] leading-none font-semibold">{t('shell.newTaskShort')}</span>
      </button>
    </div>
  )
}

function Tab({ label, shortLabel, glyph, isSelected, badge, onClick, tour }: { label: string; shortLabel: string; glyph: NavGlyphName; isSelected: boolean; badge?: number; onClick: () => void; tour: string }) {
  // 숫자가 바뀌면 살짝 커졌다 돌아온다 (29절)
  const bump = useBump(badge ?? 0)
  return (
    <button
      type="button"
      onClick={onClick}
      data-tour={tour}
      aria-label={label}
      aria-current={isSelected ? 'page' : undefined}
      className={cn('relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full', isSelected ? 'text-primary' : 'text-foreground')}
    >
      <NavGlyph name={glyph} isFilled={isSelected} size={23} />
      {/* 대표 결정 12-05: 아이콘 아래 짧은 이름, 두 줄 금지(한 줄 고정) */}
      <span aria-hidden className="max-w-full truncate px-0.5 text-[10px] leading-none font-medium whitespace-nowrap">
        {shortLabel}
      </span>
      {Boolean(badge) && (
        <span key={bump.key} data-nav-badge className={cn(bump.className, 'bg-primary text-primary-foreground absolute top-0.5 left-[calc(50%+5px)] inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-[5px] text-[11px] font-bold')}>
          {badge! > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )
}

/** 더보기 안 메뉴: 사이드바와 같은 묶음 중 아래 탭이 없는 것 (같은 순서). 아래 탭 묶음의 다른 탭(보드·회의)은 그 화면 위 탭 줄로. 비서는 상단 바 버튼 */
function moreGroups(isWorkMode: boolean): NavGroup[] {
  const tabs = isWorkMode ? WORK_TABS : PHONE_TABS
  return visibleGroups(NAV_GROUPS, isWorkMode).filter((g) => g.id !== 'secretary' && !g.tabs.some((x) => tabs.includes(x.view)))
}

function MoreSheet({ onHelp }: { onHelp: () => void }) {
  const isOpen = useMobileUi((s) => s.isMoreOpen)
  const setMoreOpen = useMobileUi((s) => s.setMoreOpen)
  const view = useOffice((s) => s.view)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const openGroup = useOpenGroup()
  const newVersion = notifiableVersion(useUpdateStore((s) => s.status))
  const currentId = groupOfView(NAV_GROUP_DEFS, view)?.id
  // 묶음을 누르면 그 묶음에서 마지막으로 본 탭으로 (화면 위쪽 탭 줄로 옮겨 다닌다)
  const go = (g: NavGroup) => {
    openGroup(g)
    setMoreOpen(false)
  }
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setMoreOpen}>
        {/* 첫 메뉴에 포커스 테두리가 생기지 않게 */}
        <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{t('shell.more')}</DialogTitle>
            <DialogDescription className="sr-only">{t('shell.moreDesc')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-0.5">
            {moreGroups(isWorkMode).map((g) => {
              const Icon = g.icon
              const badge = groupBadge(g, badges, isWorkMode)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => go(g)}
                  data-tour={`nav-${g.id}`}
                  className={cn('flex min-h-12 items-center gap-3 rounded-full px-4 text-left text-base', currentId === g.id ? 'gsel text-foreground font-semibold' : 'text-foreground')}
                >
                  <Icon className="text-primary size-5" strokeWidth={1.8} />
                  <span className="flex-1">{g.label}</span>
                  {badge > 0 && <span data-nav-badge className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs leading-5 font-bold">{badge}</span>}
                  {g.id === 'config' && newVersion && <span data-nav-badge className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs leading-5 font-bold">{t('update.badgeShort')}</span>}
                </button>
              )
            })}
            {/* 도움말(지금 화면 설명·연습·둘러보기·힌트 다시 보기): 위 막대에서 옮겨 옴 */}
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false)
                onHelp()
              }}
              data-tour="help"
              className="text-foreground flex min-h-12 items-center gap-3 rounded-full px-4 text-left text-base"
            >
              <HelpCircleIcon className="text-primary size-5" strokeWidth={1.8} />
              <span className="flex-1">{t('helpMenu.open')}</span>
            </button>
            {/* 의견·후원은 도움말 서랍 '지원'에 (12-09 E3 — PC 사이드바와 같게 메뉴에서 뺐다) */}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** pickFolder·pickFiles 대신: PC의 경로를 적거나 최근 폴더에서 고른다 (배치안 6절) */
function PathInputSheet() {
  const request = useMobileUi((s) => s.pathRequest)
  const finishPath = useMobileUi((s) => s.finishPath)
  const staff = useOffice((s) => s.staff)
  const labs = useOffice((s) => s.labs)
  const device = useDeviceName()
  const [value, setValue] = useState('')
  const isFiles = request?.kind === 'files'
  const recent = isFiles ? [] : recentFolderEntries(staff, labs)
  // 폴더: 최근 폴더를 고르기 목록으로(첫 줄을 미리 고름), 경로 입력은 '경로 직접 입력' 접기 안 (시안 path-sheet). 최근 폴더가 없으면 입력 칸을 펼쳐 둔다
  const [picked, setPicked] = useState<string | null>(null)
  const [isTyping, setIsTyping] = useState(false)
  useEffect(() => {
    setValue('')
    setPicked(null)
    setIsTyping(false)
  }, [request])
  const chosen = isFiles ? null : isTyping && value.trim() ? value.trim() : (picked ?? recent[0]?.path ?? null)
  const submit = () => {
    if (isFiles) return finishPath(value.split('\n').map((l) => l.trim()).filter(Boolean))
    finishPath(chosen)
  }
  return (
    <Dialog open={Boolean(request)} onOpenChange={(open) => !open && finishPath(isFiles ? [] : null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isFiles ? t('shell.pickFiles') : t('shell.pickFolder')}</DialogTitle>
          <DialogDescription>{isFiles ? t('shell.pickFilesDesc') : recent.length ? t('shell.pickFolderDesc2') : t('shell.pickFolderDesc')}</DialogDescription>
        </DialogHeader>
        {isFiles ? (
          <Textarea value={value} onChange={(e) => setValue(e.target.value)} placeholder={t('shell.filePathPlaceholder')} className="min-h-24 font-mono" />
        ) : (
          <>
            {recent.length > 0 && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-muted-foreground text-sm font-semibold">{t('shell.recentFoldersOn', { device })}</span>
                <div role="radiogroup" aria-label={t('shell.recentFolders')} className="bg-(--surface-2) flex flex-col rounded-(--r-in) px-1 py-1">
                  {recent.map((f) => {
                    const isOn = !isTyping && chosen === f.path
                    return (
                      <button
                        key={f.path}
                        type="button"
                        role="radio"
                        aria-checked={isOn}
                        onClick={() => {
                          setPicked(f.path)
                          setIsTyping(false)
                        }}
                        className={cn('flex min-h-14 min-w-0 items-center gap-3 rounded-(--r-pill) px-3 text-left', isOn && 'bg-card shadow-(--shadow-card)')}
                      >
                        <FolderIcon className="text-muted-foreground size-5 shrink-0" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className="truncate font-semibold">{f.name}</b>
                          <span className="text-muted-foreground truncate text-sm">{f.by && f.at ? t('shell.folder.usedBy', { when: dayWord(f.at), name: f.by }) : f.path}</span>
                        </span>
                        {isOn && <span className="text-primary shrink-0 text-sm font-semibold">{t('shell.folder.picked')}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            <details open={recent.length === 0 || isTyping} onToggle={(e) => setIsTyping(e.currentTarget.open)} className="group min-w-0">
              <summary className="text-primary flex min-h-11 cursor-pointer list-none items-center gap-1 font-semibold">
                <ChevronRightIcon aria-hidden className="size-4 transition-transform group-open:rotate-90" />
                {t('shell.folder.typePath')}
              </summary>
              <div className="flex flex-col gap-1.5 pt-1">
                <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={t('shell.folderPathPlaceholder')} className="font-mono" />
                <span className="text-muted-foreground text-sm">{t('shell.folder.typeHint')}</span>
              </div>
            </details>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => finishPath(isFiles ? [] : null)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={isFiles ? !value.trim() : !chosen}>
            {!isFiles && chosen ? t('shell.folder.save', { name: folderName(chosen) }) : t('shell.choose')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** '오늘' · '어제' · '12월 1일' (폴더를 마지막으로 쓴 날) */
function dayWord(ts: number) {
  const start = new Date().setHours(0, 0, 0, 0)
  if (ts >= start) return t('v2results.day.today')
  if (ts >= start - 86_400_000) return t('v2results.day.yesterday')
  return fmtDate(ts, { month: 'long', day: 'numeric' })
}
