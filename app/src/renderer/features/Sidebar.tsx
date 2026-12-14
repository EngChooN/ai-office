import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BellIcon, BriefcaseIcon, ChevronUpIcon, CircleEllipsisIcon, SearchIcon } from 'lucide-react'
import { SwitchTrack } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { MOD_KEY } from '@/lib/platform'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { NAV_GROUPS, useNavBadges, useOpenGroup, type NavGroup } from './nav'
import { NAV_GROUP_DEFS, groupBadge, groupOfView, visibleGroups } from './navGroups'
import { useUpdateBadge } from './AppUpdate'
import { WorkspaceSwitcher } from './workspace/WorkspaceSwitcher'
import { AutoApproveBadge } from './AutoApprove'
import { TutorialChip, useIsTutorialRunning } from './Tutorial'
import { useBump } from '@/lib/motion'
import { BandMotion } from '@/components/band-motion'

// PC 왼쪽 메뉴판 (시안 kit.js R.shell의 side + theme.css .side). 맨 위 막대가 없어서 옛 위 막대 요소를 여기에 모은다:
//  위 — 창 끌기 줄(연결 PC 바꾸기) · 찾기·비서에게 묻기(⌘K)
//  가운데 — 주 메뉴 5개 + 더보기(보조 메뉴 7개는 접어 둔다. 보조 화면에 있을 때만 펼친 채로 — 시안 .side.open)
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

/** 메뉴 숫자: 파란 알약(시안 .count). 좁은 메뉴판에선 아이콘 오른쪽 위에 붙인다 */
function NavCount({ n }: { n: number }) {
  // 숫자가 바뀌면 살짝 커졌다 돌아온다 (29절)
  const bump = useBump(n)
  return (
    <span key={bump.key} data-nav-badge className={cn(bump.className, 'bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold rail:absolute rail:top-0.5 rail:right-1 rail:h-[18px] rail:min-w-[18px] rail:text-[11px]')}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

/** 새 버전 표시 ('설정' 묶음, 접혀 있으면 '더보기'에) */
function UpdatePill({ version }: { version: string }) {
  return (
    <span className="bg-primary text-primary-foreground shrink-0 rounded-full px-1.5 text-[11px] leading-[18px] font-bold rail:absolute rail:top-0.5 rail:right-1" title={t('update.badge', { version })}>
      {t('update.badgeShort')}
    </span>
  )
}

const ITEM = 'relative flex shrink-0 items-center rounded-full text-left'
/** 넓은 메뉴: 아이콘 + 긴 이름 한 줄(48) / 좁은 메뉴: 아이콘 위·짧은 이름 아래(56) */
/** 태블릿은 아이콘만 48 유리 동그라미(맨 위 찾기 버튼과 같은 모양, 12-11 대표 B안) — 이름은 title·읽기용으로만 (114절).
 *  화면 높이가 920 아래면 40, 800 아래면 36으로 줄인다 — 더보기를 펼치면 1180×820·1024×768에서 맨 아래 'AI 사용 비용'이 흐림 끝에 걸렸다 (12-12 검수) */
const itemShape = (isTablet: boolean) =>
  isTablet ? 'glass glass-btn mx-auto size-12 justify-center px-0 [@media(min-height:800px)_and_(max-height:919px)]:size-10 [@media(max-height:799px)]:size-9' : 'min-h-12 gap-3 px-3 text-sm rail:min-h-14 rail:flex-col rail:justify-center rail:gap-0.5 rail:px-0 rail:text-center rail:text-xs'
const itemLabel = (isTablet: boolean) => (isTablet ? 'sr-only' : 'min-w-0 flex-1 truncate rail:w-full rail:flex-none')
const SUB_MENU_ID = 'sidebar-more-menu'

/** isTablet: 휴대폰 앱의 PC 배치(App DesktopShell이 넘긴다) — 폭과 상관없이 아이콘 줄, 글자 없이 아이콘만, 높이는 목록만큼 (114절, 12-11 대표 지시) */
export function Sidebar({ isTablet = false }: { isTablet?: boolean }) {
  const view = useOffice((s) => s.view)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const newVersion = useUpdateBadge()
  const openGroup = useOpenGroup()
  const isWide = useIsWideMenu() && !isTablet
  // 묶음 이름만 둔다 — 비슷한 화면은 그 화면 위쪽 탭(NavTabs). 업무 모드에선 사무실·상점을 뺀다
  const groups = visibleGroups(NAV_GROUPS, isWorkMode)
  const mains = groups.filter((g) => g.isMain)
  const subs = groups.filter((g) => !g.isMain)
  const currentId = groupOfView(NAV_GROUP_DEFS, view)?.id
  const isSubPage = subs.some((g) => g.id === currentId)
  // 둘러보기·연습 안내가 보조 메뉴를 가리킬 수 있어 안내 중에는 펼쳐 둔다
  const isTourOpen = useOffice((s) => s.isCoachTourOpen)
  const isTutorial = useIsTutorialRunning()
  const isGuiding = isTourOpen || isTutorial
  // '더보기'를 눌러 펼친 상태. 주 메뉴 화면으로 옮기면 다시 접는다 (시안: 주 메뉴 화면에선 5개 + 더보기만)
  const [isExpanded, setIsExpanded] = useState(false)
  useEffect(() => {
    if (!isSubPage) setIsExpanded(false)
  }, [view, isSubPage])
  const isOpen = isSubPage || isExpanded || isGuiding
  const canCollapse = !isSubPage && !isGuiding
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
          itemShape(isTablet),
          // 넓은 메뉴의 보조 메뉴는 아이콘 없이 회색 글자 한 줄(40) — 시안 .side.open .mi.sub
          isSub && isWide && 'min-h-10',
          // 태블릿 유리 버튼은 고른 칸을 aria-current로 밝힌다(index.css .glass.glass-btn — 판 바탕을 덮지 않게)
          isOn ? cn(!isTablet && 'lg-on', 'text-foreground font-bold') : cn(!isTablet && 'hover:bg-fill', 'font-medium', isSub ? 'text-muted-foreground hover:text-foreground rail:text-foreground' : 'text-foreground'),
        )}
      >
        {/* 태블릿은 판이 모두 같은 유리라 고른 칸만 파란 아이콘, 나머지는 진한 회색 (12-11 B안) */}
        {/* 시안 갈래 전용: 넓은 메뉴의 보조 메뉴 아이콘도 그려 두고 숨김 — 3안 CSS(v3.css)만 보이게 한다 */}
        <Icon className={cn('size-5 shrink-0', isTablet && !isOn ? 'text-foreground' : 'text-primary', isSub && isWide && 'sb-sub-icon hidden')} strokeWidth={1.8} />
        <span className={itemLabel(isTablet)}>{g.label}</span>
        {badge > 0 && <NavCount n={badge} />}
        {g.id === 'config' && newVersion && <UpdatePill version={newVersion} />}
      </button>
    )
  }

  return (
    // 시안 .side: 왼쪽·위·아래 12 띄운 유리 메뉴판(큰 판 모서리). 폭 176(넓은 PC 208), 좁은 창(1024 미만)은 아이콘+짧은 이름 72
    // 창 맨 위 44px 줄(App — 신호등·알림 알약) 아래에서 시작한다. 태블릿은 아이콘만 72, 높이는 창 끝까지가 아니라 목록만큼(넘치면 창 높이까지 — 114절)
    <nav
      aria-label={t('sidebar.label')}
      className={cn(
        // 태블릿은 큰 유리 판 없이 버튼마다 유리 동그라미 (12-11 대표 B안)
        'sidebar mb-3 ml-3 flex min-h-0 shrink-0 flex-col gap-0.5 overflow-hidden px-2 pt-3 pb-2',
        !isTablet && 'glass glass-lg rounded-card',
        isWide ? 'w-[176px] min-[1400px]:w-[208px]' : 'w-[72px]',
        // 태블릿: 높이는 목록만큼, 세로로는 화면 정가운데 (12-11 대표 지시 "위로 치우쳐 있다" — 예전엔 위에 붙였음).
        // 윗줄 밑 여백(index.css .app-body > :not(main) margin-top 44)을 빼야 위아래 빈 곳이 같다
        'mobile:max-h-[calc(100%-56px)] mobile:self-center mobile:!mt-0 mobile:mb-0',
      )}
    >
      {/* 맨 위 줄(시안 .brand): 빈 곳은 창 끌기, 연결 PC가 있으면 이름 ▾로 PC를 바꾼다. 'AI' 로고 네모는 뺐다(108절, 12-11 대표 지시) */}
      <div className="mb-1 flex h-10 shrink-0 items-center px-3 [-webkit-app-region:drag] rail:justify-center rail:px-0">
        {isTablet ? (
          // 태블릿: PC 바꾸기는 폰 앱이 그리는 칩 — 이 칸 자리·폭을 앱에 알려 그 위에 얹는다(mobile/install.ts, 114절). 예전엔 자리가 없어 태블릿에서 안 보였다
          <div data-pc-chip-slot className="h-10 w-full" />
        ) : isWide ? (
          <div className="flex min-w-0 flex-1 items-center">
            <WorkspaceSwitcher />
          </div>
        ) : (
          <WorkspaceSwitcher isCompact />
        )}
      </div>
      <SearchButton isWide={isWide} isTablet={isTablet} />
      {/* 창이 낮으면 메뉴 목록만 스크롤하고 찾기칸·아래 줄은 남긴다. 포커스 테두리가 잘리지 않게 옆·아래만 안쪽 여백(위로 넓히면 찾기칸 밑으로 겹쳐 보인다).
          넘친 쪽 끝은 흐려지게 해서 잘린 항목이 찾기칸·아래 줄에 붙어 보이지 않게 한다 */}
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-width:none] mobile:flex-auto',
          // 태블릿 유리 동그라미는 그림자가 잘리지 않게 옆 여백을 메뉴판 끝까지
          isTablet ? '-mx-2 gap-2 px-2 py-1 [@media(min-height:800px)_and_(max-height:919px)]:gap-1.5 [@media(max-height:799px)]:gap-1' : 'gap-0.5 px-1 pb-1 -mx-1',
          edges.top && edges.bottom
            ? '[mask-image:linear-gradient(transparent,#000_24px,#000_calc(100%-24px),transparent)]'
            : edges.top
              ? '[mask-image:linear-gradient(transparent,#000_24px)]'
              : edges.bottom && '[mask-image:linear-gradient(#000_calc(100%-24px),transparent)]',
        )}
      >
        {mains.map((g) => item(g, false))}
        {/* 보조 메뉴는 '더보기'를 누르면 내용 높이만큼 펼쳐지며 나타나고(접을 때는 접히며 사라진다) — 결재 띠와 같은 움직임(29절 9번, 114절) */}
        {subs.length > 0 && (
          <BandMotion>
            {isOpen && (
              <div className="flex flex-col gap-0.5">
                <div role="separator" className="bg-line mx-3 my-1.5 h-px shrink-0" />
                {/* 시안 .mgrp '더 보기'. 직접 펼쳤을 때는 눌러서 다시 접는다. 태블릿은 글자 없이 꺾쇠만 */}
                {canCollapse ? (
                  <button
                    type="button"
                    onClick={() => setIsExpanded(false)}
                    aria-expanded
                    aria-controls={SUB_MENU_ID}
                    aria-label={t('navGroup.more')}
                    className="text-muted-foreground hover:text-foreground flex min-h-8 shrink-0 items-center gap-1 rounded-full px-3 text-left text-xs font-semibold rail:justify-center rail:px-0 rail:text-[11px]"
                  >
                    <span className={cn('min-w-0 truncate', isTablet && 'sr-only')}>{t('navGroup.more')}</span>
                    <ChevronUpIcon className="size-3.5 shrink-0" aria-hidden />
                  </button>
                ) : (
                  !isTablet && <div className="text-muted-foreground shrink-0 truncate px-3 pt-1 pb-1 text-xs font-semibold rail:px-0 rail:text-center rail:text-[11px]">{t('navGroup.more')}</div>
                )}
                <div id={SUB_MENU_ID} className="flex shrink-0 flex-col gap-0.5">
                  {subs.map((g) => item(g, true))}
                </div>
              </div>
            )}
          </BandMotion>
        )}
        {subs.length > 0 && !isOpen && (
          // 시안 .mi.more: 접힌 보조 메뉴의 숫자를 합쳐 보여 준다
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            aria-expanded={false}
            aria-controls={SUB_MENU_ID}
            data-tour="nav-more"
            title={t('shell.more')}
            className={cn(ITEM, itemShape(isTablet), 'text-foreground hover:bg-fill font-medium')}
          >
            <CircleEllipsisIcon className={cn('size-5 shrink-0', isTablet ? 'text-foreground' : 'text-primary')} strokeWidth={1.8} />
            <span className={itemLabel(isTablet)}>{t('shell.more')}</span>
            {subBadge > 0 ? <NavCount n={subBadge} /> : hasUpdateInSubs && newVersion && <UpdatePill version={newVersion} />}
          </button>
        )}
      </div>
      <SideFoot isWide={isWide} isTablet={isTablet} />
    </nav>
  )
}

/** 찾기·비서에게 묻기(⌘K) — 옛 위 막대 '비서 ⌘K' 버튼. 메뉴판 맨 위 검색칸 모양 */
function SearchButton({ isWide, isTablet }: { isWide: boolean; isTablet: boolean }) {
  const label = `${t('v2sec.topbar')} (${MOD_KEY}K)`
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
            'glass glass-btn text-foreground mx-auto mb-2 flex size-12 shrink-0 items-center justify-center rounded-full [@media(min-height:800px)_and_(max-height:919px)]:size-10 [@media(max-height:799px)]:size-9'
          : // 평면 그대로, 어두운 화면 글자만 진하게 — 유리 메뉴판 위 옅은 채움에서 #C2C5CF는 4.41(86절 C2, 12-10 대표 결정) → #D6D9E1 5.39
            cn('bg-fill hover:bg-fill-hover text-muted-foreground mb-2 flex h-9 shrink-0 items-center rounded-full text-[13px] dark:text-[#D6D9E1]', isWide ? 'gap-2 px-3' : 'mx-auto w-10 justify-center'),
      )}
    >
      <SearchIcon className={cn('shrink-0', isTablet ? 'size-5' : 'size-4')} aria-hidden />
      {isWide && (
        <>
          <span className="min-w-0 flex-1 truncate text-left">{t('v2sec.topbar')}</span>
          <span className="shrink-0 text-[11px]">{MOD_KEY}K</span>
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
  const iconBtn = isTablet ? 'glass glass-btn relative mt-1 flex size-12 shrink-0 items-center justify-center rounded-full [@media(min-height:800px)_and_(max-height:919px)]:size-10 [@media(max-height:799px)]:size-9' : 'hover:bg-fill relative flex size-10 shrink-0 items-center justify-center rounded-full'

  if (!isWide) {
    // 좁은 메뉴판(72): 아이콘만 (이름은 title·aria-label). 업무 모드·의견·후원은 설정 화면에, 도움말은 창 맨 위 '? 도움말'에
    return (
      <div className="flex shrink-0 flex-col items-center gap-1 empty:hidden">
        <AutoApproveBadge variant="compact" />
        {waitingCount > 0 && (
          <button type="button" className={cn(iconBtn, 'text-status-waiting')} onClick={() => setView('inbox')} aria-label={attentionLabel} title={attentionLabel}>
            <BellIcon className="size-5" aria-hidden />
            <NavCount n={waitingCount} />
          </button>
        )}
      </div>
    )
  }

  const small = 'hover:bg-fill flex min-h-8 shrink-0 items-center gap-2 rounded-full px-3 text-left text-xs font-semibold'
  return (
    <>
      <div className="border-line mt-1 flex shrink-0 flex-col gap-0.5 border-t pt-1.5 empty:hidden">
        {/* '? 도움말' 줄은 뺐다 — 창 맨 위 오른쪽 '? 도움말'에서 연다(108절, 12-11 대표 지시) */}
        {/* 지금 상태 — 켜져 있을 때만 */}
        <TutorialChip />
        <AutoApproveBadge />
        {waitingCount > 0 && (
          <button type="button" onClick={() => setView('inbox')} className={cn(small, 'text-status-waiting')}>
            <BellIcon className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{attentionLabel}</span>
          </button>
        )}
        {!IS_REMOTE_SCREEN && <WorkModeRow />}
      </div>
    </>
  )
}

/** 업무 모드 켜고 끄기 — 설정 화면과 같은 값(settings.isWorkMode). 줄 전체가 스위치 하나.
 * 휴대폰·다른 PC 원격 창에서는 숨긴다: 이 PC 한 대의 값이라 원격에서 바꾸면 PC 화면도 바뀐다 (원격은 설정 화면에서만) */
function WorkModeRow() {
  const isWorkMode = useWorkMode()
  return (
    <div data-slot="work-mode-row" className="min-w-0 flex-1">
      <button
        type="button"
        role="switch"
        aria-checked={isWorkMode}
        onClick={() => void window.office.updateSettings({ isWorkMode: !isWorkMode })}
        title={t('sidebar.workMode.tip')}
        className={cn(
          // 메뉴 176에선 스위치(44)와 ?(28) 사이에 '업무 모드' 글자가 다 들어가게 안쪽 여백·간격을 줄인다
          'hover:bg-fill focus-ring flex min-h-9 w-full items-center gap-1.5 rounded-full px-3 text-left text-xs max-[1399px]:gap-1 max-[1399px]:px-2',
          isWorkMode ? 'text-foreground font-medium' : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <BriefcaseIcon className={cn('size-3.5 shrink-0', isWorkMode && 'text-primary')} />
        <span className="min-w-0 flex-1 truncate whitespace-nowrap">{t('settingsPage.workMode.title')}</span>
        <SwitchTrack checked={isWorkMode} />
      </button>
    </div>
  )
}
