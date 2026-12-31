import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BellIcon, BriefcaseBusinessIcon, Building2Icon, ChevronUpIcon, CircleEllipsisIcon, PanelLeftIcon, SearchIcon, type LucideIcon } from 'lucide-react'
import { Segmented } from '@/components/ui/segmented'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { isWindows, modKey } from '@/lib/platform'
import { keyName } from '@/lib/keyName'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { NAV_GROUPS, useNavBadges, useOpenGroup, type NavGroup } from './nav'
import { NAV_GROUP_DEFS, groupBadge, groupOfView, visibleGroups } from './navGroups'
import { NavMoreList } from './NavMoreList'
import { useUpdateBadge } from './AppUpdate'
import { WorkspaceSwitcher } from './workspace/WorkspaceSwitcher'
import { TutorialChip, useIsTutorialRunning } from './Tutorial'
import { ConnectMenuRow } from './connect/ConnectEntry'
import { useBump } from '@/lib/motion'
import { BandMotion } from '@/components/band-motion'

// PC 왼쪽 메뉴판 (시안 kit.js R.shell의 side + theme.css .side). 맨 위 막대가 없어서 옛 위 막대 요소를 여기에 모은다:
//  위 — 창 끌기 줄(연결 PC 바꾸기) · 찾기·비서에게 묻기(⌘K)
//  가운데 — 주 메뉴 6개 + 더보기(보조 메뉴 7개는 접어 둔다. 보조 화면에 있을 때만 펼친 채로 — 시안 .side.open)
//  아래 — 연습 중·자동 승인·확인 필요(있을 때만) · 업무 모드 (시안 sfoot)
//  도움말은 창 맨 위 오른쪽 '? 도움말' 하나로 (108절, 12-11 대표 지시 — 메뉴판 '? 도움말' 줄은 뺐다). 의견·후원은 도움말(?) 안 '지원' (12-09 E3)

/** 글자 메뉴(176·208) 폭인지 — 1024 미만은 아이콘 줄 72 (시안 @media min-width:1024px) */
const WIDE_QUERY = '(min-width: 1024px)'
const subscribeWide = (cb: () => void) => {
  if (typeof matchMedia !== 'function') return () => {}
  const mq = matchMedia(WIDE_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const isWideNow = () => typeof matchMedia !== 'function' || matchMedia(WIDE_QUERY).matches
const useIsWideMenu = () => useSyncExternalStore(subscribeWide, isWideNow)

// ── 사이드바 숨기기 (121절 3안, 12-14 대표 결정): 신호등 옆 버튼·⌃⌘S로 넓은 메뉴판을 접고 편다. 화면 겉모양이라 이 기기에만 저장 ──
const HIDDEN_KEY = 'office.sidebarHidden'
const hiddenListeners = new Set<() => void>()
function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === '1'
  } catch {
    return false
  }
}
function toggleHidden() {
  try {
    if (readHidden()) localStorage.removeItem(HIDDEN_KEY)
    else localStorage.setItem(HIDDEN_KEY, '1')
  } catch {
    // 저장소를 못 쓰면 바꾸지 않는다
  }
  hiddenListeners.forEach((fn) => fn())
}
const subscribeHidden = (fn: () => void) => {
  hiddenListeners.add(fn)
  // 같은 기기의 다른 창(원격 창 등)에서 바꿔도 따라간다
  window.addEventListener('storage', fn)
  return () => {
    hiddenListeners.delete(fn)
    window.removeEventListener('storage', fn)
  }
}
/** 넓은 메뉴판을 접었는지. 둘러보기·연습 안내는 메뉴를 가리키므로 안내 중에는 펼쳐 둔다 */
function useIsSidebarHidden() {
  const isStored = useSyncExternalStore(subscribeHidden, readHidden)
  const isTourOpen = useOffice((s) => s.isCoachTourOpen)
  const isTutorial = useIsTutorialRunning()
  return isStored && !isTourOpen && !isTutorial
}

/** 사이드바 숨기기 버튼 — 창 맨 위 줄(App DesktopShell .app-top)의 신호등 옆 32×32. 접혀도 그 자리(신호등 바로 오른쪽)에 남는다.
 *  넓은 메뉴(1024 이상 PC)에만 — 1024 미만 아이콘 줄·태블릿은 그대로. 키보드 ⌃⌘S도 같은 동작 */
export function SidebarToggle() {
  const isWide = useIsWideMenu()
  const isHidden = useIsSidebarHidden()
  useEffect(() => {
    if (!isWide) return
    const onKey = (e: KeyboardEvent) => {
      if (keyName(e) !== 's' || !e.ctrlKey || !e.metaKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      toggleHidden()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isWide])
  if (!isWide) return null
  const label = t(isHidden ? 'sidebar.show' : 'sidebar.hide')
  return (
    <button
      type="button"
      onClick={toggleHidden}
      aria-label={label}
      aria-expanded={!isHidden}
      aria-controls={SIDEBAR_ID}
      title={isWindows() ? label : `${label} (⌃⌘S)`}
      className={cn(
        'side-toggle hover:bg-fill absolute top-[5px] flex size-8 items-center justify-center rounded-lg [-webkit-app-region:no-drag]',
        // 펼침: 메뉴판 오른쪽 끝에서 8 안쪽(188·220 − 8 − 32). 접힘: 신호등(왼쪽 16 + 점 3개 52) 바로 오른쪽, 윈도우는 신호등이 없어 왼쪽 끝
        isHidden ? 'left-[78px] win:left-2' : 'left-[148px] min-[1400px]:left-[180px]',
      )}
    >
      <PanelLeftIcon className="size-[18px]" strokeWidth={2} aria-hidden />
    </button>
  )
}

/** 메뉴 숫자: 파란 알약(시안 .count). 좁은 메뉴판에선 아이콘 오른쪽 위에 붙인다.
 *  넓은 메뉴(isPlain)는 동그라미 없이 오른쪽 회색 숫자(121절 3안 — 색은 index.css --sb-count, 고른 줄 위 대비 4.5 이상) */
function NavCount({ n, isPlain = false, isTablet = false }: { n: number; isPlain?: boolean; isTablet?: boolean }) {
  // 펼침(isPlain)이면 늘 한 줄 오른쪽 숫자, 아니면 아이콘 위 알약 — CSS 폭 조건(rail:)이 아니라 같은 isWide 값 하나로 정한다
  // 숫자가 바뀌면 살짝 커졌다 돌아온다 (29절)
  const bump = useBump(n)
  return (
    <span
      key={bump.key}
      data-nav-badge
      className={cn(
        bump.className,
        isPlain
          ? 'shrink-0 text-xs font-medium text-(--sb-count) tabular-nums'
          : cn(
              'bg-primary text-primary-foreground absolute inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold',
              // 태블릿 동그라미는 오른쪽 위 바깥에 걸쳐 아이콘을 덮지 않게, 바탕색 테두리로 떼어 보인다 (12-16)
              isTablet ? '-top-1 -right-1 ring-2 ring-(--page)' : 'top-0.5 right-1',
            ),
      )}
    >
      {n > 99 ? '99+' : n}
    </span>
  )
}

/** 새 버전 표시 ('설정' 묶음, 접혀 있으면 '더보기'에) */
function UpdatePill({ version, isWide }: { version: string; isWide: boolean }) {
  return (
    <span className={cn('bg-primary text-primary-foreground shrink-0 rounded-full px-1.5 text-[11px] leading-[18px] font-bold', !isWide && 'absolute top-0.5 right-1')} title={t('update.badge', { version })}>
      {t('update.badgeShort')}
    </span>
  )
}

const ITEM = 'relative flex shrink-0 items-center text-left'
/** 태블릿(폰 앱 넓은 화면) 레일 동그라미: 52(아이콘 24) — 애플 터치 44pt 이상. 화면이 760보다 낮으면 48 — 안드로이드 누르는 곳 48dp보다 작게는 줄이지 않는다 (12-16 대표 지시 "작고 답답하다", 이디자 검토).
 *  예전 40·36은 폴드 안쪽(1100×840)에서 작게 보였다. 레일 버튼은 7개라 840 높이에서도 52·간격 12가 들어간다 */
const TABLET_BTN = 'glass glass-btn relative mx-auto flex size-[52px] shrink-0 items-center justify-center rounded-full [@media(max-height:759px)]:size-12'
/** 넓은 메뉴: 아이콘 19 + 이름 14 한 줄(32), 모서리 10 — Finder '보통' 줄 (121절 3안) / 좁은 메뉴: 아이콘 위·짧은 이름 아래(56) */
/** 태블릿은 아이콘만 48 유리 동그라미(맨 위 찾기 버튼과 같은 모양, 12-11 대표 B안) — 이름은 title·읽기용으로만 (114절).
 *  화면 높이가 920 아래면 40, 800 아래면 36으로 줄인다 — 더보기를 펼치면 1180×820·1024×768에서 맨 아래 'AI 사용 비용'이 흐림 끝에 걸렸다 (12-12 검수) */
const itemShape = (isTablet: boolean, isWide: boolean) =>
  isTablet
    ? cn(TABLET_BTN, 'px-0')
    : isWide
      ? 'h-8 gap-2 rounded-[10px] px-2 text-[14px]'
      : // 좁은 메뉴판(72): 버튼마다 작은 유리 알약(입력칸 값 .glass-btn) — 아이콘 위·짧은 이름 아래
        'glass glass-btn mx-auto min-h-14 w-14 flex-col justify-center gap-0.5 rounded-[22px] px-0 text-center text-[11px]'
const itemLabel = (isTablet: boolean, isWide: boolean) => (isTablet ? 'sr-only' : isWide ? 'min-w-0 flex-1 truncate' : 'w-full truncate')
/** 넓은 메뉴 아이콘 19·선 1.7 (121절), 좁은 메뉴·태블릿 20·1.8 그대로 */
const iconShape = (isWide: boolean, isTablet = false) => (isTablet ? 'size-6' : isWide ? 'size-[19px]' : 'size-5')
const iconStroke = (isWide: boolean) => (isWide ? 1.7 : 1.8)
/** 넓은 메뉴 묶음 제목('업무'·'더 보기') — 12 굵게 회색(숫자와 같은 색, 대비 4.5 이상) */
const GROUP_TITLE = 'px-2 pb-1 text-xs font-semibold text-(--sb-count)'
const SUB_MENU_ID = 'sidebar-more-menu'
export const SIDEBAR_ID = 'app-sidebar'

/** isTablet: 휴대폰 앱의 PC 배치(App DesktopShell이 넘긴다) — 폭과 상관없이 아이콘 줄, 글자 없이 아이콘만, 높이는 목록만큼 (114절, 12-11 대표 지시) */
export function Sidebar({ isTablet = false }: { isTablet?: boolean }) {
  const view = useOffice((s) => s.view)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const newVersion = useUpdateBadge()
  const openGroup = useOpenGroup()
  const isWide = useIsWideMenu() && !isTablet
  const isHidden = useIsSidebarHidden() && isWide
  // 묶음 이름만 둔다 — 비슷한 화면은 그 화면 위쪽 탭(NavTabs). 업무 모드에선 사무실·상점을 뺀다
  const groups = visibleGroups(NAV_GROUPS, isWorkMode)
  const tops = groups.filter((g) => g.isTop)
  const mains = groups.filter((g) => g.isMain)
  const subs = groups.filter((g) => !g.isMain && !g.isTop)
  const currentId = groupOfView(NAV_GROUP_DEFS, view)?.id
  const isSubPage = subs.some((g) => g.id === currentId)
  // 둘러보기·연습 안내가 보조 메뉴를 가리킬 수 있어 안내 중에는 펼쳐 둔다
  const isTourOpen = useOffice((s) => s.isCoachTourOpen)
  const isTutorial = useIsTutorialRunning()
  const isGuiding = isTourOpen || isTutorial
  // '더보기'를 눌러 펼친 상태. 주 메뉴 화면으로 옮기면 다시 접는다 (시안: 주 메뉴 화면에선 6개 + 더보기만)
  const [isExpanded, setIsExpanded] = useState(false)
  useEffect(() => {
    if (!isSubPage) setIsExpanded(false)
  }, [view, isSubPage])
  const isOpen = isSubPage || isExpanded || isGuiding
  const canCollapse = !isSubPage && !isGuiding
  // 접힌 레일(!isWide): 보조 메뉴는 펼치지 않고 '더 보기' 버튼 하나 → 바닥 시트. 지금 화면이 보조 메뉴면 그 버튼이 선택 상태
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  // 메뉴 목록이 위·아래로 넘쳤는지 (넘친 쪽 끝을 흐리게)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ top: false, bottom: false })
  const updateEdges = () => {
    const el = scrollRef.current
    if (!el) return
    const next = { top: el.scrollTop > 1, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 1 }
    setEdges((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next))
  }
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(updateEdges)
    ro.observe(el)
    for (const child of Array.from(el.children)) ro.observe(child)
    updateEdges()
    return () => ro.disconnect()
  })
  const subBadge = subs.reduce((n, g) => n + groupBadge(g, badges, isWorkMode), 0)
  const hasUpdateInSubs = !!newVersion && subs.some((g) => g.id === 'config')

  const item = (g: NavGroup, isSub: boolean) => {
    const Icon = g.icon
    const badge = groupBadge(g, badges, isWorkMode)
    const isOn = currentId === g.id
    return (
      <button
        key={g.id}
        type="button"
        onClick={() => openGroup(g)}
        data-tour={`nav-${g.id}`}
        aria-current={isOn ? 'page' : undefined}
        title={g.label}
        className={cn(
          ITEM,
          itemShape(isTablet, isWide),
          // 좁은 메뉴판·태블릿 유리 버튼은 고른 칸을 aria-current로 밝힌다(index.css .glass.glass-btn — 판 바탕을 덮지 않게).
          // 넓은 메뉴는 글자 400·고른 칸 600, 고른 칸 바탕은 회색 판(index.css .side-pane, 121절)
          isOn
            ? cn(isWide && 'lg-on', 'text-foreground', isWide ? 'font-semibold' : 'font-bold')
            : cn(isWide && 'hover:bg-fill', isWide ? 'font-normal' : 'font-medium', isWide && isSub ? 'text-muted-foreground hover:text-foreground' : 'text-foreground'),
        )}
      >
        {/* 태블릿은 판이 모두 같은 유리라 고른 칸만 파란 아이콘, 나머지는 진한 회색 (12-11 B안). 넓은 메뉴는 보조 메뉴도 아이콘(121절 3안) */}
        <Icon className={cn(iconShape(isWide, isTablet), 'shrink-0', isTablet && !isOn ? 'text-foreground' : 'text-primary')} strokeWidth={iconStroke(isWide)} />
        <span className={itemLabel(isTablet, isWide)}>{g.label}</span>
        {badge > 0 && <NavCount n={badge} isPlain={isWide} isTablet={isTablet} />}
        {g.id === 'config' && newVersion && <UpdatePill version={newVersion} isWide={isWide} />}
      </button>
    )
  }

  // 숨기기 버튼·⌃⌘S로 접으면 메뉴판이 왼쪽으로 밀려 나가고 본문이 그 폭만큼 넓어진다 (버튼은 App 맨 윗줄에 남는다).
  // 빼지 않고 data-hidden만 달아 index.css가 움직인다 — 처음 켤 때는 저장된 상태로 바로 그려져 움직임이 없다. 접힌 동안은 inert로 Tab·읽기에서 뺀다
  return (
    // 넓은 PC(1024 이상, 121절 3안): 창 왼쪽·위·아래에 붙은 판(폭 188, 1400 이상 220 — 본문 시작 자리는 예전 12 띄움 + 176·208과 같다).
    //   창 맨 위부터 시작해 신호등·숨기기 버튼(맨 윗줄 52)이 판 안에 든다. 바탕·경계선은 index.css .side-pane
    // 좁은 창(1024 미만): 왼쪽·아래 12 띄운 유리 메뉴판 72(아이콘+짧은 이름), 창 맨 위 44px 줄 아래에서 시작한다.
    // 태블릿은 아이콘만 72, 높이는 창 끝까지가 아니라 목록만큼(넘치면 창 높이까지 — 114절)
    <nav
      id={SIDEBAR_ID}
      aria-label={t('sidebar.label')}
      data-hidden={isHidden || undefined}
      inert={isHidden}
      className={cn(
        // 태블릿은 큰 유리 판 없이 버튼마다 유리 동그라미 (12-11 대표 B안)
        'sidebar flex min-h-0 shrink-0 flex-col gap-0.5 overflow-hidden pb-2.5',
        !isTablet && 'glass glass-lg',
        isWide ? 'side-pane w-[188px] pr-[9px] pl-2.5 pt-[52px] min-[1400px]:w-[220px]' : 'rounded-card mb-3 ml-3 w-[72px] px-2 pt-3',
        // 태블릿: 높이는 목록만큼, 세로로는 화면 정가운데 (12-11 대표 지시 "위로 치우쳐 있다" — 예전엔 위에 붙였음).
        // 윗줄 밑 여백(index.css .app-body > :not(main) margin-top 44)을 빼야 위아래 빈 곳이 같다
        'mobile:max-h-[calc(100%-56px)] mobile:self-center mobile:!mt-0 mobile:mb-0',
      )}
    >
      {/* 맨 위 줄(시안 .brand): 빈 곳은 창 끌기, 연결 PC가 있으면 이름 ▾로 PC를 바꾼다. 'AI' 로고 네모는 뺐다(108절, 12-11 대표 지시).
          태블릿은 이 줄이 없다 — PC 칩은 창 맨 윗줄 왼쪽 칸(App DesktopShell)에 이름까지 보인다 (12-16: 레일 칸 56에선 이름이 숨어 '점 + ⌄'만 남았다) */}
      {!isTablet && (
        <div className={cn('mb-1 flex h-10 shrink-0 items-center [-webkit-app-region:drag]', isWide ? 'px-3' : 'justify-center')}>
          {isWide ? (
            <div className="flex min-w-0 flex-1 items-center">
              <WorkspaceSwitcher />
            </div>
          ) : (
            <WorkspaceSwitcher isCompact />
          )}
        </div>
      )}
      <SearchButton isWide={isWide} isTablet={isTablet} />
      {/* 창이 낮으면 메뉴 목록만 스크롤하고 찾기칸·아래 줄은 남긴다. 포커스 테두리가 잘리지 않게 옆·아래만 안쪽 여백(위로 넓히면 찾기칸 밑으로 겹쳐 보인다).
          넘친 쪽 끝은 흐려지게 해서 잘린 항목이 찾기칸·아래 줄에 붙어 보이지 않게 한다 */}
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-width:none] mobile:flex-auto',
          // 태블릿 유리 동그라미는 그림자가 잘리지 않게 옆 여백을 메뉴판 끝까지
          isTablet ? '-mx-2 gap-3 px-2 py-1.5 [@media(max-height:759px)]:gap-2.5 [@media(max-height:639px)]:gap-2' : cn('px-1 pb-1 -mx-1', isWide ? 'gap-0' : 'gap-0.5'),
          edges.top && edges.bottom
            ? '[mask-image:linear-gradient(transparent,#000_24px,#000_calc(100%-24px),transparent)]'
            : edges.top
              ? '[mask-image:linear-gradient(transparent,#000_24px)]'
              : edges.bottom && '[mask-image:linear-gradient(#000_calc(100%-24px),transparent)]',
        )}
      >
        {tops.map((g) => item(g, false))}
        {/* 넓은 메뉴는 주 메뉴 위에 묶음 제목 '업무' (121절 3안) */}
        {isWide && <div className={cn(GROUP_TITLE, 'shrink-0', tops.length ? 'pt-3.5' : 'pt-1.5')}>{t('sidebar.mainGroup')}</div>}
        {mains.map((g) => item(g, false))}
        {/* 보조 메뉴는 '더보기'를 누르면 내용 높이만큼 펼쳐지며 나타나고(접을 때는 접히며 사라진다) — 결재 띠와 같은 움직임(29절 9번, 114절) */}
        {isWide && subs.length > 0 && (
          <BandMotion>
            {isOpen && (
              <div className="flex flex-col gap-0">
                {/* 넓은 메뉴는 구분선 대신 묶음 제목 '더 보기'가 나눈다 */}
                {/* 시안 .mgrp '더 보기'. 직접 펼쳤을 때는 눌러서 다시 접는다. 태블릿은 글자 없이 꺾쇠만 */}
                {canCollapse ? (
                  <button type="button" onClick={() => setIsExpanded(false)} aria-expanded aria-controls={SUB_MENU_ID} aria-label={t('navGroup.more')} className={cn('flex shrink-0 items-center gap-1 text-left', GROUP_TITLE, 'pt-3.5')}>
                    <span className="min-w-0 truncate">{t('navGroup.more')}</span>
                    <ChevronUpIcon className="size-3.5 shrink-0" aria-hidden />
                  </button>
                ) : (
                  <div className={cn('shrink-0 truncate', GROUP_TITLE, 'pt-3.5')}>{t('navGroup.more')}</div>
                )}
                <div id={SUB_MENU_ID} className="flex shrink-0 flex-col gap-0">
                  {subs.map((g) => item(g, true))}
                </div>
              </div>
            )}
          </BandMotion>
        )}
        {subs.length > 0 && (isWide ? !isOpen : true) && (
          // 시안 .mi.more: 접힌 보조 메뉴의 숫자를 합쳐 보여 준다. 넓은 메뉴는 눌러 펼치고, 좁은 메뉴판·태블릿은 바닥 시트를 연다
          <button
            type="button"
            onClick={() => (isWide ? setIsExpanded(true) : setIsSheetOpen(true))}
            aria-expanded={isWide ? false : isSheetOpen}
            aria-haspopup={isWide ? undefined : 'dialog'}
            aria-controls={isWide ? SUB_MENU_ID : undefined}
            aria-current={!isWide && isSubPage ? 'page' : undefined}
            data-tour="nav-more"
            title={t('navGroup.more')}
            className={cn(ITEM, itemShape(isTablet, isWide), 'text-foreground', isWide ? 'hover:bg-fill font-normal' : !isWide && isSubPage ? 'font-bold' : 'font-medium')}
          >
            <CircleEllipsisIcon className={cn(iconShape(isWide, isTablet), 'shrink-0', isTablet ? 'text-foreground' : 'text-primary')} strokeWidth={iconStroke(isWide)} />
            <span className={itemLabel(isTablet, isWide)}>{t('navGroup.more')}</span>
            {subBadge > 0 ? <NavCount n={subBadge} isPlain={isWide} isTablet={isTablet} /> : hasUpdateInSubs && newVersion && <UpdatePill version={newVersion} isWide={isWide} />}
          </button>
        )}
      </div>
      <SideFoot isWide={isWide} isTablet={isTablet} />
      {!isWide && subs.length > 0 && <RailMoreSheet open={isSheetOpen} onOpenChange={setIsSheetOpen} groups={subs} currentId={currentId} isWorkMode={isWorkMode} newVersion={newVersion} onPick={(g) => (openGroup(g), setIsSheetOpen(false))} />}
    </nav>
  )
}

/** 접힌 메뉴판 '더 보기' 시트 — 공통 창(Dialog)을 아래에 붙여 연다(폰 아래 탭 '더보기'와 같은 목록·같은 줄 모양, 안은 유리 없이) */
function RailMoreSheet({ open, onOpenChange, groups, currentId, isWorkMode, newVersion, onPick }: { open: boolean; onOpenChange: (v: boolean) => void; groups: NavGroup[]; currentId?: string; isWorkMode: boolean; newVersion?: string | null; onPick: (g: NavGroup) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-rail-sheet onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t('shell.more')}</DialogTitle>
          <DialogDescription className="sr-only">{t('shell.moreDesc')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-0.5">
          <NavMoreList groups={groups} currentId={currentId} isWorkMode={isWorkMode} newVersion={newVersion} onPick={onPick} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** 찾기·비서에게 묻기(⌘K) — 옛 위 막대 '비서 ⌘K' 버튼. 메뉴판 맨 위 검색칸 모양 */
function SearchButton({ isWide, isTablet }: { isWide: boolean; isTablet: boolean }) {
  const label = `${t('v2sec.topbar')} (${modKey()}K)`
  const open = () => useOffice.getState().setQuickSecretaryOpen(true)
  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      title={label}
      className={cn(
        isTablet
          ? // 태블릿: 폰 찾기 버튼과 같은 48 돋보기 유리 버튼 (108절 PhoneSearchButton, 114절 — 12-11 대표 지시 "리퀴드 글래스의 검색 아이콘 버튼 형태")
            cn(TABLET_BTN, 'text-foreground mb-3 [@media(max-height:759px)]:mb-2.5 [@media(max-height:639px)]:mb-2')
          : // 평면 그대로, 어두운 화면 글자만 진하게 — 유리 메뉴판 위 옅은 채움에서 #C2C5CF는 4.41(86절 C2, 12-10 대표 결정) → #D6D9E1 5.39
            // 넓은 메뉴(121절 3안): 줄(32)에 맞춰 낮게 28·모서리 8·글자 14. 1400 미만은 '찾기·비서에게 묻기'가 잘리지 않게 ⌘K 표시를 빼고 안쪽 여백을 줄인다(⌘K는 이름표에 그대로)
            cn(
              'bg-fill hover:bg-fill-hover text-muted-foreground flex shrink-0 items-center dark:text-[#D6D9E1]',
              isWide ? 'mb-1.5 h-7 gap-1.5 rounded-[8px] px-2 text-[14px] min-[1400px]:gap-2 min-[1400px]:px-3' : 'mx-auto mb-2 h-9 w-10 justify-center rounded-full text-[13px]',
            ),
      )}
    >
      <SearchIcon className={cn('shrink-0', isTablet ? 'size-6' : 'size-4')} aria-hidden />
      {isWide && (
        <>
          <span className="min-w-0 flex-1 truncate text-left">{t('v2sec.topbar')}</span>
          <span className="shrink-0 text-[11px] max-[1399px]:hidden">{modKey()}K</span>
        </>
      )}
    </button>
  )
}

/** 메뉴판 맨 아래 (시안 R.shell sfoot). 메뉴 목록이 1400×900에서 '더 보기'를 펼쳐도 다 보이게 줄였다.
 *  '? 도움말' 글자 줄은 뺐다 — 창 맨 위 오른쪽 '? 도움말' 하나로(108절, 12-11 대표 지시).
 *  켜져 있을 때만 작게 — 연습 중·자동 승인·확인 필요 n. 연습의 '직원 추가' 단계는 직원·조직 화면 머리 버튼을 가리킨다(12-09 B4).
 *  옮긴 것: 코인 → 상점, AI 사용량 → AI 사용 비용, 직원 추가 → 직원·조직 머리, 일하는 중 → 오늘의 업무 '진행 중'.
 *  의견·후원은 설정 › 앱 정보에만 있으면 모른다고 해서 꺼냈다(대표 결정 12-06) — 맨 아래 회색 링크였다가 도움말(?) 안 '지원'으로 옮김(대표 결정 12-09 E3) */
function SideFoot({ isWide, isTablet = false }: { isWide: boolean; isTablet?: boolean }) {
  const setView = useOffice((s) => s.setView)
  const waitingCount = useOffice((s) => s.staff.filter((x) => x.status === 'waiting').length)
  const attentionLabel = t('shell.needsAttention', { n: waitingCount })
  const iconBtn = isTablet ? cn(TABLET_BTN, 'mt-2') : 'hover:bg-fill relative flex size-10 shrink-0 items-center justify-center rounded-full'

  if (!isWide) {
    // 좁은 메뉴판(72): 아이콘만 (이름은 title·aria-label). 업무 모드·의견·후원은 설정 화면에, 도움말은 창 맨 위 '? 도움말'에
    return (
      <div className="flex shrink-0 flex-col items-center gap-1 empty:hidden">
        {waitingCount > 0 && (
          <button type="button" className={cn(iconBtn, 'text-status-waiting')} onClick={() => setView('inbox')} aria-label={attentionLabel} title={attentionLabel}>
            <BellIcon className={isTablet ? 'size-6' : 'size-5'} aria-hidden />
            <NavCount n={waitingCount} isTablet={isTablet} />
          </button>
        )}
        {!IS_REMOTE_SCREEN && <ConnectMenuRow isWide={false} />}
      </div>
    )
  }

  const small = 'hover:bg-fill flex min-h-8 shrink-0 items-center gap-2 rounded-[10px] px-2 text-left text-[14px] font-medium'
  return (
    <>
      <div className="border-line mt-1 flex shrink-0 flex-col gap-0.5 border-t pt-1.5 empty:hidden">
        {/* '? 도움말' 줄은 뺐다 — 창 맨 위 오른쪽 '? 도움말'에서 연다(108절, 12-11 대표 지시) */}
        {/* 지금 상태 — 켜져 있을 때만 */}
        <TutorialChip />
        {waitingCount > 0 && (
          <button type="button" onClick={() => setView('inbox')} className={cn(small, 'text-status-waiting')}>
            <BellIcon className="size-[19px] shrink-0" strokeWidth={1.7} aria-hidden />
            <span className="min-w-0 truncate">{attentionLabel}</span>
          </button>
        )}
        {!IS_REMOTE_SCREEN && <ConnectMenuRow isWide />}
        {!IS_REMOTE_SCREEN && <WorkModeRow />}
      </div>
    </>
  )
}

/** isShort: 창이 좁으면 아이콘만 (맨 윗줄 가운데 알림과 겹치지 않게) */
const ModeLabel = ({ icon: Icon, text, isShort }: { icon: LucideIcon; text: string; isShort: boolean }) => (
  <>
    <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
    <span className={cn('min-w-0 truncate', isShort && 'max-[1179px]:hidden')}>{text}</span>
  </>
)

/** 업무 모드 ↔ 사무실 모드 — 설정 화면과 같은 값(settings.isWorkMode). 메뉴 폭에 맞게 짧은 이름을 쓴다.
 * 휴대폰·다른 PC 원격 창에서는 숨긴다: 이 PC 한 대의 값이라 원격에서 바꾸면 PC 화면도 바뀐다 (원격은 설정 화면에서만) */
function WorkModeRow() {
  return (
    <div data-slot="work-mode-row" title={t('sidebar.workMode.tip')} className="flex min-w-0 pt-1.5">
      <WorkModeSwitch isBlock />
    </div>
  )
}
/** 전환 막대만 — 메뉴판 맨 아래(isBlock)와 사무실 모드 창 맨 윗줄(OfficeTopTools)이 함께 쓴다 */
export function WorkModeSwitch({ isBlock = false }: { isBlock?: boolean }) {
  const isWorkMode = useWorkMode()
  return (
    <Segmented
      size={isBlock ? 'sm' : 'xs'}
      block={isBlock}
      className={isBlock ? 'w-full' : undefined}
      aria-label={t('mode.title')}
      value={isWorkMode ? 'work' : 'office'}
      onValueChange={(v) => void window.office.updateSettings({ isWorkMode: v === 'work' })}
      options={[
        { value: 'work', label: <ModeLabel icon={BriefcaseBusinessIcon} text={t('mode.workShort')} isShort={!isBlock} />, ariaLabel: t('settingsPage.workMode.title') },
        { value: 'office', label: <ModeLabel icon={Building2Icon} text={t('mode.officeShort')} isShort={!isBlock} />, ariaLabel: t('mode.office') },
      ]}
    />
  )
}
