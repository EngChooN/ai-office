import { cn } from '@/lib/utils'
import { useOffice, useWorkMode } from '@/store'
import { t } from '@shared/i18n'
import { notifiableVersion, updateActions, useUpdateStore } from '@/lib/update'
import { NAV_GROUP_DEFS, OWN_TAB_VIEWS, groupOfView, visibleTabs } from './navGroups'
import { useNavBadges, useNavTabCounts } from './nav'

/** 묶음 탭 줄 (PC·폰 공용). 탭이 하나뿐인 묶음(비서·사무실·결재함·상점)이나 업무 모드에서 하나만 남으면, 또 화면이 탭을 스스로 그리면(OWN_TAB_VIEWS) 숨긴다.
 *  PC는 페이지 제목 아래(ui/page의 PageTabsProvider — App이 넣는다, 시안 staff.js phead 다음 subtabs), 폰은 위 막대 아래(PhoneShell).
 *  className: 바깥 줄 여백을 바꿀 때 (PC 페이지 안에서는 페이지 머리 여백을 따른다) */
export function NavTabs({ className }: { className?: string }) {
  const view = useOffice((s) => s.view)
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  const badges = useNavBadges()
  const counts = useNavTabCounts()
  const newVersion = notifiableVersion(useUpdateStore((s) => s.status))
  const group = groupOfView(NAV_GROUP_DEFS, view)
  const tabs = group ? visibleTabs(group, isWorkMode) : []
  // 화면이 스스로 묶음 탭을 그리면(보고·결과물) 위쪽 줄은 뺀다
  if (tabs.length < 2 || OWN_TAB_VIEWS.has(view)) return null

  return (
    // 시안 .seg: PC는 회색 트랙 안 흰 선택 알약. 폰은 하나씩 떨어진 유리 알약(가로로 밀어 본다, 시안 .hscroll>.tabs)
    // 폰에서 입력 중이면 화면 제목처럼 숨긴다
    <div className={cn('typing:hidden phone:px-4 phone:pt-2 phone:pb-1 flex shrink-0 overflow-x-auto overflow-y-hidden px-6 pt-3 [scrollbar-width:none]', className)}>
      <div role="tablist" className="phone:gap-2 phone:bg-transparent phone:p-0 bg-fill flex w-max gap-0 rounded-full p-[3px]">
      {tabs.map(({ view: v, labelKey }) => {
        const isSelected = view === v
        const isUpdates = v === 'updates'
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => {
              setView(v)
              // 새 버전이 있으면 안내 창을 다시 연다 (옛 사이드바 '업데이트 소식'과 같게)
              if (isUpdates && newVersion) updateActions.openNotice()
            }}
            data-tour={`nav-${v}`}
            className={cn(
              'flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap short:h-9',
              // 폰 모양(떨어진 유리 알약)은 index.css .nav-tab 규칙 — 배치 판정은 phone: 변형·CSS에서만
              'nav-tab phone:h-12 phone:min-w-12 phone:text-[15px]',
              isSelected ? 'bg-surface font-semibold shadow-[0_3px_8px_rgba(0,0,0,.12),0_0_0_.5px_rgba(0,0,0,.04)]' : 'text-foreground font-medium',
            )}
          >
            {t(labelKey)}
            {counts[v] !== undefined && <span className="text-muted-foreground font-semibold tabular-nums">{counts[v]}</span>}
            {Boolean(badges[v]) && <span data-nav-badge className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs leading-5 font-bold">{badges[v]}</span>}
            {isUpdates && newVersion && (
              <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs leading-5 font-bold" title={t('update.badge', { version: newVersion })}>
                {t('update.badgeShort')}
              </span>
            )}
          </button>
        )
      })}
      </div>
    </div>
  )
}
