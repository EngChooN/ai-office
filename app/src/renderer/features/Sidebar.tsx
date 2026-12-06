import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BellIcon, BriefcaseIcon, ChevronUpIcon, CircleEllipsisIcon, HeartIcon, MessageSquareIcon, SearchIcon, UserPlusIcon } from 'lucide-react'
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
import { HelpButton } from './HelpMenu'
import { useFeedback } from './FeedbackButton'
import { openDonate } from './DonateButton'
import { TutorialChip, useIsTutorialRunning, useTutorialStep } from './Tutorial'
import { useBump } from '@/lib/motion'

// PC 왼쪽 메뉴판 (시안 kit.js R.shell의 side + theme.css .side). 맨 위 막대가 없어서 옛 위 막대 요소를 여기에 모은다:
//  위 — 맥 신호등 자리(창 끌기) · 로고(연결 PC 바꾸기) · 찾기·비서에게 묻기(⌘K)
//  가운데 — 주 메뉴 5개 + 더보기(보조 메뉴 9개는 접어 둔다. 보조 화면에 있을 때만 펼친 채로 — 시안 .side.open)
//  아래 — 연습 중·자동 승인·확인 필요(있을 때만) · 업무 모드 + ? 도움말 한 줄 (시안 sfoot)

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
    <span key={bump.key} data-nav-badge className={cn(bump.className, 'bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold max-[1023px]:absolute max-[1023px]:top-0.5 max-[1023px]:right-1 max-[1023px]:h-[18px] max-[1023px]:min-w-[18px] max-[1023px]:text-[11px]')}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

/** 새 버전 표시 ('설정' 묶음, 접혀 있으면 '더보기'에) */
function UpdatePill({ version }: { version: string }) {
  return (
    <span className="bg-primary text-primary-foreground shrink-0 rounded-full px-1.5 text-[11px] leading-[18px] font-bold max-[1023px]:absolute max-[1023px]:top-0.5 max-[1023px]:right-1" title={t('update.badge', { version })}>
      {t('update.badgeShort')}
    </span>
  )
}

const ITEM = 'relative flex shrink-0 items-center rounded-full text-left'
/** 넓은 메뉴: 아이콘 + 긴 이름 한 줄(48) / 좁은 메뉴: 아이콘 위·짧은 이름 아래(56) */
const ITEM_SHAPE = 'min-h-12 gap-3 px-3 text-sm max-[1023px]:min-h-14 max-[1023px]:flex-col max-[1023px]:justify-center max-[1023px]:gap-0.5 max-[1023px]:px-0 max-[1023px]:text-center max-[1023px]:text-xs'
const SUB_MENU_ID = 'sidebar-more-menu'
/** 의견·후원 안내 카드 위아래 여백(my-1.5)과, 아직 재지 못했을 때 쓸 카드 자리 (메뉴 176에서 보조 줄이 두 줄일 때 113 + 여백) */
const CARD_MARGIN = 12
const CARD_SPACE = 125

export function Sidebar() {
  const view = useOffice((s) => s.view)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const newVersion = useUpdateBadge()
  const openGroup = useOpenGroup()
  const isWide = useIsWideMenu()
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
  // 의견·후원 안내 카드가 들어갈 자리가 남았는지 (메뉴 목록이 카드 없이도 넘치지 않는 만큼). 카드를 숨긴 동안엔 마지막에 잰 카드 높이로 판단해 숨김·보임이 번갈아 바뀌지 않게 한다
  const [hasCardRoom, setHasCardRoom] = useState(true)
  const cardSpace = useRef(CARD_SPACE)
  const updateEdges = () => {
    const el = scrollRef.current
    if (!el) return
    const next = { top: el.scrollTop > 1, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 1 }
    setEdges((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next))
    // 목록 칸은 남은 높이를 늘 채워 scrollHeight가 clientHeight보다 작아지지 않는다 — 마지막 항목 끝으로 내용 높이를 잰다
    const last = el.lastElementChild
    const contentHeight = last ? last.getBoundingClientRect().bottom - el.getBoundingClientRect().top + el.scrollTop : 0
    const card = el.parentElement?.querySelector<HTMLElement>('[data-slot=feedback-card]')
    if (card) cardSpace.current = card.offsetHeight + CARD_MARGIN
    setHasCardRoom(el.clientHeight - (card ? 0 : cardSpace.current) >= contentHeight)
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
          ITEM_SHAPE,
          // 넓은 메뉴의 보조 메뉴는 아이콘 없이 회색 글자 한 줄(40) — 시안 .side.open .mi.sub
          isSub && 'min-[1024px]:min-h-10',
          isOn ? 'lg-on text-foreground font-bold' : cn('hover:bg-fill font-medium', isSub ? 'text-muted-foreground hover:text-foreground max-[1023px]:text-foreground' : 'text-foreground'),
        )}
      >
        {!(isSub && isWide) && <Icon className="text-primary size-5 shrink-0" strokeWidth={1.8} />}
        <span className="min-w-0 flex-1 truncate max-[1023px]:w-full max-[1023px]:flex-none">{g.label}</span>
        {badge > 0 && <NavCount n={badge} />}
        {g.id === 'config' && newVersion && <UpdatePill version={newVersion} />}
      </button>
    )
  }

  return (
    // 시안 .side: 왼쪽·위·아래 12 띄운 유리 메뉴판(큰 판 모서리). 폭 176(넓은 PC 208), 좁은 창(1024 미만)은 아이콘+짧은 이름 72
    // 창 맨 위 44px 줄(App — 신호등·알림 알약) 아래에서 시작한다
    <nav
      aria-label={t('sidebar.label')}
      className="sidebar glass glass-lg rounded-card mb-3 ml-3 flex min-h-0 w-[176px] shrink-0 flex-col gap-0.5 overflow-hidden px-2 pt-3 pb-2 min-[1400px]:w-[208px] max-[1023px]:w-[72px]"
    >
      {/* 로고(시안 .brand). 빈 곳은 창 끌기, 연결 PC가 있으면 이름 ▾로 PC를 바꾼다 */}
      <div className="mb-1 flex h-10 shrink-0 items-center gap-2 px-3 [-webkit-app-region:drag] max-[1023px]:justify-center max-[1023px]:px-0">
        <span aria-hidden className="bg-primary flex size-7 shrink-0 items-center justify-center rounded-[9px] text-xs font-extrabold text-white">
          AI
        </span>
        {isWide && (
          <div className="flex min-w-0 flex-1 items-center">
            <WorkspaceSwitcher />
          </div>
        )}
      </div>
      {!isWide && (
        <div className="flex shrink-0 justify-center empty:hidden">
          <WorkspaceSwitcher isCompact />
        </div>
      )}
      <SearchButton isWide={isWide} />
      {/* 창이 낮으면 메뉴 목록만 스크롤하고 찾기칸·아래 줄은 남긴다. 포커스 테두리가 잘리지 않게 옆·아래만 안쪽 여백(위로 넓히면 찾기칸 밑으로 겹쳐 보인다).
          넘친 쪽 끝은 흐려지게 해서 잘린 항목이 찾기칸·아래 줄에 붙어 보이지 않게 한다 */}
      <div
        ref={scrollRef}
        onScroll={updateEdges}
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 pb-1 -mx-1 [scrollbar-width:none]',
          edges.top && edges.bottom
            ? '[mask-image:linear-gradient(transparent,#000_24px,#000_calc(100%-24px),transparent)]'
            : edges.top
              ? '[mask-image:linear-gradient(transparent,#000_24px)]'
              : edges.bottom && '[mask-image:linear-gradient(#000_calc(100%-24px),transparent)]',
        )}
      >
        {mains.map((g) => item(g, false))}
        {subs.length > 0 &&
          (isOpen ? (
            <>
              <div role="separator" className="bg-line mx-3 my-1.5 h-px shrink-0" />
              {/* 시안 .mgrp '더 보기'. 직접 펼쳤을 때는 눌러서 다시 접는다 */}
              {canCollapse ? (
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  aria-expanded
                  aria-controls={SUB_MENU_ID}
                  className="text-muted-foreground hover:text-foreground flex min-h-8 shrink-0 items-center gap-1 rounded-full px-3 text-left text-xs font-semibold max-[1023px]:justify-center max-[1023px]:px-0 max-[1023px]:text-[11px]"
                >
                  <span className="min-w-0 truncate">{t('navGroup.more')}</span>
                  <ChevronUpIcon className="size-3.5 shrink-0" aria-hidden />
                </button>
              ) : (
                <div className="text-muted-foreground shrink-0 truncate px-3 pt-1 pb-1 text-xs font-semibold max-[1023px]:px-0 max-[1023px]:text-center max-[1023px]:text-[11px]">{t('navGroup.more')}</div>
              )}
              <div id={SUB_MENU_ID} className="flex shrink-0 flex-col gap-0.5">
                {subs.map((g) => item(g, true))}
              </div>
            </>
          ) : (
            // 시안 .mi.more: 접힌 보조 메뉴의 숫자를 합쳐 보여 준다
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              aria-expanded={false}
              aria-controls={SUB_MENU_ID}
              data-tour="nav-more"
              title={t('shell.more')}
              className={cn(ITEM, ITEM_SHAPE, 'text-foreground hover:bg-fill font-medium')}
            >
              <CircleEllipsisIcon className="text-primary size-5 shrink-0" strokeWidth={1.8} />
              <span className="min-w-0 flex-1 truncate max-[1023px]:w-full max-[1023px]:flex-none">{t('shell.more')}</span>
              {subBadge > 0 ? <NavCount n={subBadge} /> : hasUpdateInSubs && newVersion && <UpdatePill version={newVersion} />}
            </button>
          ))}
      </div>
      <SideFoot isWide={isWide} hasCard={!isOpen && hasCardRoom} />
    </nav>
  )
}

/** 찾기·비서에게 묻기(⌘K) — 옛 위 막대 '비서 ⌘K' 버튼. 메뉴판 맨 위 검색칸 모양 */
function SearchButton({ isWide }: { isWide: boolean }) {
  const label = `${t('v2sec.topbar')} (${MOD_KEY}K)`
  const open = () => useOffice.getState().setQuickSecretaryOpen(true)
  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      title={label}
      className={cn(
        'bg-fill hover:bg-fill-hover text-muted-foreground mb-2 flex h-9 shrink-0 items-center rounded-full text-[13px]',
        isWide ? 'gap-2 px-3' : 'mx-auto w-10 justify-center',
      )}
    >
      <SearchIcon className="size-4 shrink-0" aria-hidden />
      {isWide && (
        <>
          <span className="min-w-0 flex-1 truncate text-left">{t('v2sec.topbar')}</span>
          <span className="shrink-0 text-[11px]">{MOD_KEY}K</span>
        </>
      )}
    </button>
  )
}

/** 메뉴판 맨 아래 (시안 R.shell sfoot: '업무 모드' 한 줄). 메뉴 목록이 1400×900에서 '더 보기'를 펼쳐도 다 보이게 줄였다.
 *  켜져 있을 때만 작게 — 연습 중·자동 승인·확인 필요 n. 연습의 '직원 추가' 단계에서만 직원 추가 버튼(안내가 가리킬 곳).
 *  옮긴 것: 코인 → 상점, AI 사용량 → AI 사용 비용, 직원 추가 → 직원·조직 머리, 일하는 중 → 오늘의 업무 '진행 중'.
 *  의견·후원은 설정 › 앱 정보에만 있으면 모른다고 해서 꺼냈다(대표 결정 12-06 시안 feedback-donate B안):
 *  메뉴를 접어 둔 평소엔 메뉴 목록 아래 빈 자리에 안내 카드, '더보기'를 펼치면(보조 메뉴 화면·안내 중 포함) 카드 대신 업무 모드 줄 아래 글자 한 줄.
 *  펼치지 않아도 창이 낮아 카드 때문에 메뉴 목록이 넘치면 글자 한 줄로 (메뉴 목록의 남은 자리로 판단 — CSS 높이 조건은 휴대폰 키보드에 흔들려 안 씀, mobile.test).
 *  ? 도움말(지금 화면 설명·둘러보기·연습·피드백·후원)은 업무 모드 줄 오른쪽 작은 버튼 */
function SideFoot({ isWide, hasCard }: { isWide: boolean; hasCard: boolean }) {
  const setView = useOffice((s) => s.setView)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  const waitingCount = useOffice((s) => s.staff.filter((x) => x.status === 'waiting').length)
  const isHireStep = useTutorialStep() === 'p1'
  const feedback = useFeedback()
  const attentionLabel = t('shell.needsAttention', { n: waitingCount })
  const iconBtn = 'hover:bg-fill relative flex size-10 shrink-0 items-center justify-center rounded-full'

  if (!isWide) {
    // 좁은 메뉴판(72): 아이콘만 (이름은 title·aria-label). 업무 모드·도움말·의견·후원은 설정 화면에 있다
    return (
      <div className="flex shrink-0 flex-col items-center gap-1 empty:hidden">
        <AutoApproveBadge variant="compact" />
        {waitingCount > 0 && (
          <button type="button" className={cn(iconBtn, 'text-status-waiting')} onClick={() => setView('inbox')} aria-label={attentionLabel} title={attentionLabel}>
            <BellIcon className="size-5" aria-hidden />
            <NavCount n={waitingCount} />
          </button>
        )}
        {isHireStep && (
          <button type="button" className={cn(iconBtn, 'text-primary')} onClick={() => setHireOpen(true)} data-tour="hire" aria-label={t('shell.hire')} title={t('shell.hire')}>
            <UserPlusIcon className="size-5" aria-hidden />
          </button>
        )}
      </div>
    )
  }

  const small = 'hover:bg-fill flex min-h-8 shrink-0 items-center gap-2 rounded-full px-3 text-left text-xs font-semibold'
  return (
    <>
      {hasCard && <FeedbackDonateCard onFeedback={feedback.start} />}
      <div className="border-line mt-1 flex shrink-0 flex-col gap-0.5 border-t pt-1.5">
        {/* 지금 상태 — 켜져 있을 때만 */}
        <TutorialChip />
        <AutoApproveBadge />
        {waitingCount > 0 && (
          <button type="button" onClick={() => setView('inbox')} className={cn(small, 'text-status-waiting')}>
            <BellIcon className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{attentionLabel}</span>
          </button>
        )}
        {isHireStep && (
          <button type="button" onClick={() => setHireOpen(true)} data-tour="hire" className={cn(small, 'text-primary')}>
            <UserPlusIcon className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{t('shell.hire')}</span>
          </button>
        )}
        <div className="flex shrink-0 items-center gap-1 max-[1399px]:gap-0.5">
          {!IS_REMOTE_SCREEN && <WorkModeRow />}
          {/* 메뉴 176에선 '업무 모드' 글자가 잘리지 않게 ?를 28로 (시안 .side:not(.w208) .q) */}
          <HelpButton className={cn('size-8 max-[1399px]:size-7', IS_REMOTE_SCREEN && 'ml-auto')} />
        </div>
        {!hasCard && <FeedbackDonateLinks onFeedback={feedback.start} />}
      </div>
      {feedback.dialog}
    </>
  )
}

/** 메뉴 목록 아래 빈 자리의 안내 카드 (시안 B안 .card): 'AI Office 어떠세요?' · 보조 줄 · 흰 알약 [의견] [후원] */
function FeedbackDonateCard({ onFeedback }: { onFeedback: () => void }) {
  const pill =
    'focus-ring flex h-[30px] min-w-0 flex-1 items-center justify-center gap-1 rounded-full bg-white px-2 text-xs font-semibold whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,0.06)] hover:bg-white/80 dark:bg-white/12 dark:hover:bg-white/18'
  return (
    <div data-slot="feedback-card" className="mx-1 my-1.5 shrink-0 rounded-[18px] bg-[rgba(10,100,214,0.07)] px-3 pt-3 pb-2.5 dark:bg-[rgba(106,166,255,0.12)]">
      <div className="text-foreground mb-0.5 text-[12.5px] leading-[1.35] font-bold">{t('sidebar.fdCard.title')}</div>
      <div className="text-muted-foreground mb-[9px] text-[11.5px] leading-[1.45]">{t('sidebar.fdCard.sub')}</div>
      <div className="flex gap-1.5">
        <button type="button" onClick={onFeedback} title={t('settingsPage.guide.feedback')} className={cn(pill, 'text-foreground')}>
          <MessageSquareIcon className="text-primary size-[13px] shrink-0 dark:text-[#6aa6ff]" aria-hidden />
          <span className="min-w-0 truncate">{t('sidebar.fdCard.feedback')}</span>
        </button>
        <button type="button" onClick={openDonate} title={t('sidebar.donate')} className={cn(pill, 'text-foreground')}>
          <HeartIcon className="size-[13px] shrink-0 text-rose-500" aria-hidden />
          <span className="min-w-0 truncate">{t('sidebar.donateShort')}</span>
        </button>
      </div>
    </div>
  )
}

/** 메뉴를 펼쳤거나 창이 낮을 때 카드 대신 업무 모드 줄 아래 작은 회색 글자 한 줄 '피드백 보내기 · 후원하기' (메뉴 176은 '피드백 · 후원') */
function FeedbackDonateLinks({ onFeedback }: { onFeedback: () => void }) {
  const link = 'text-muted-foreground hover:bg-fill hover:text-foreground focus-ring flex h-7 min-w-0 items-center gap-[5px] rounded-full px-2 text-xs whitespace-nowrap'
  return (
    <div data-slot="feedback-links" className="flex shrink-0 items-center gap-0.5 px-0.5">
      <button type="button" onClick={onFeedback} title={t('settingsPage.guide.feedback')} className={link}>
        <MessageSquareIcon className="text-primary size-[13px] shrink-0 dark:text-[#6aa6ff]" aria-hidden />
        <span className="min-[1400px]:hidden">{t('sidebar.feedbackShort')}</span>
        <span className="max-[1399px]:hidden">{t('settingsPage.guide.feedback')}</span>
      </button>
      <span aria-hidden className="text-muted-foreground/60 text-[11px]">·</span>
      <button type="button" onClick={openDonate} title={t('sidebar.donate')} className={link}>
        <HeartIcon className="size-[13px] shrink-0 text-rose-500" aria-hidden />
        <span className="min-[1400px]:hidden">{t('sidebar.donateShort')}</span>
        <span className="max-[1399px]:hidden">{t('sidebar.donate')}</span>
      </button>
    </div>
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
