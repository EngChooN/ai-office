import { Fragment } from 'react'
import { BriefcaseIcon } from 'lucide-react'
import { SwitchTrack } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { NAV_GROUPS, useNavBadges, useOpenGroup } from './nav'
import { NAV_GROUP_DEFS, groupBadge, groupOfView, visibleGroups } from './navGroups'
import { useUpdateBadge } from './AppUpdate'
import { FeedbackButton } from './FeedbackButton'
import { DonateButton } from './DonateButton'

/** 메뉴 숫자: 파란 알약(시안 .count) */
function NavCount({ n }: { n: number }) {
  return (
    <span data-nav-badge className="bg-primary text-primary-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold max-[1023px]:absolute max-[1023px]:top-0.5 max-[1023px]:right-1 max-[1023px]:h-[18px] max-[1023px]:min-w-[18px] max-[1023px]:text-[11px]">
      {n > 99 ? '99+' : n}
    </span>
  )
}

export function Sidebar() {
  const view = useOffice((s) => s.view)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const newVersion = useUpdateBadge()
  const openGroup = useOpenGroup()
  // 묶음 이름만 둔다 — 비슷한 화면은 그 화면 위쪽 탭(NavTabs). 업무 모드에선 사무실·상점을 뺀다
  const groups = visibleGroups(NAV_GROUPS, isWorkMode)
  const currentId = groupOfView(NAV_GROUP_DEFS, view)?.id

  return (
    // 시안 .side: 왼쪽·아래 12 띄운 유리 메뉴판(큰 판 모서리). 폭 176(넓은 PC 208), 좁은 창(1024 미만)은 아이콘+짧은 이름 72
    <nav className="sidebar glass glass-strong rounded-card mb-3 ml-3 flex min-h-0 w-[176px] shrink-0 flex-col gap-0.5 overflow-hidden px-2 pt-3 pb-2 min-[1400px]:w-[208px] max-[1023px]:w-[72px]">
      {/* 창이 낮으면 메뉴만 스크롤하고 아래 의견 보내기는 남긴다. 포커스 테두리가 잘리지 않게 안쪽 여백을 둔다 */}
      <div className="-m-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-1 [scrollbar-width:none]">
        {groups.map((g, i) => {
          const Icon = g.icon
          const badge = groupBadge(g, badges, isWorkMode)
          const isOn = currentId === g.id
          // 주 메뉴(오늘의 업무~보고·결과물)와 나머지 사이 가는 선 (시안 .side hr)
          const isFirstSub = !g.isMain && i > 0 && groups[i - 1].isMain
          return (
            <Fragment key={g.id}>
            {isFirstSub && <div role="separator" className="bg-line mx-3 my-1.5 h-px shrink-0" />}
            <button
              type="button"
              onClick={() => openGroup(g)}
              data-tour={`nav-${g.id}`}
              aria-current={isOn ? 'page' : undefined}
              title={g.label}
              className={cn(
                'relative flex min-h-12 shrink-0 items-center gap-3 rounded-full px-3 text-left text-sm font-medium',
                'max-[1023px]:min-h-14 max-[1023px]:flex-col max-[1023px]:justify-center max-[1023px]:gap-0.5 max-[1023px]:px-0 max-[1023px]:text-center max-[1023px]:text-xs',
                isOn ? 'gsel text-foreground font-semibold' : 'text-foreground hover:bg-fill',
              )}
            >
              <Icon className="text-primary size-5 shrink-0" strokeWidth={1.8} />
              <span className="min-w-0 flex-1 truncate max-[1023px]:flex-none">{g.label}</span>
              {badge > 0 && <NavCount n={badge} />}
              {/* 새 버전은 '설정' 묶음에 (탭 '업데이트 소식'에도 같은 표시) */}
              {g.id === 'config' && newVersion && (
                <span className="bg-primary text-primary-foreground shrink-0 rounded-full px-1.5 text-[11px] leading-[18px] font-bold max-[1023px]:absolute max-[1023px]:top-0.5 max-[1023px]:right-1" title={t('update.badge', { version: newVersion })}>
                  {t('update.badgeShort')}
                </span>
              )}
            </button>
            </Fragment>
          )
        })}
      </div>
      {/* 맨 아래 줄(업무 모드·의견·후원): 좁은 창에선 숨긴다(설정에도 같은 것이 있다) */}
      <div className="border-line mt-1 flex shrink-0 flex-col gap-0.5 border-t pt-1 max-[1023px]:hidden">
        {!IS_REMOTE_SCREEN && <WorkModeRow />}
        <FeedbackButton />
        <DonateButton />
      </div>
    </nav>
  )
}

/** 업무 모드 켜고 끄기 — 설정 화면과 같은 값(settings.isWorkMode). 줄 전체가 스위치 하나.
 * 휴대폰·다른 PC 원격 창에서는 숨긴다: 이 PC 한 대의 값이라 원격에서 바꾸면 PC 화면도 바뀐다 (원격은 설정 화면에서만) */
function WorkModeRow() {
  const isWorkMode = useWorkMode()
  return (
    <div data-slot="work-mode-row" className="shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={isWorkMode}
        onClick={() => void window.office.updateSettings({ isWorkMode: !isWorkMode })}
        title={t('sidebar.workMode.tip')}
        className={cn(
          'hover:bg-fill focus-ring flex min-h-9 w-full items-center gap-1.5 rounded-full px-3 text-left text-xs',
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
