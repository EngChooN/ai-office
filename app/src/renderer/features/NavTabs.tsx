import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { useSlideThumb } from '@/lib/motion'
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
  const listRef = useRef<HTMLDivElement>(null)
  // PC는 화면마다 탭 줄이 새로 그려진다 — 같은 묶음이면 직전 자리에서 미끄러져 온다
  const thumbRef = useSlideThumb(listRef, `nav:${group?.id ?? ''}`)
  // 화면이 스스로 묶음 탭을 그리면(보고·결과물) 위쪽 줄은 뺀다
  if (tabs.length < 2 || OWN_TAB_VIEWS.has(view)) return null

  return (
    // 시안 .tabs(R.tabs): PC·폰 모두 바 하나 안에 칸 (시안 org.js·staff.js subtabs — 폰도 떨어진 알약 아님, 3차 검수)
    // 25절 유리 규칙: 머리 밑 분류 알약이라 바는 B안 유리(.glass-field), 고른 칸은 밝은 유리(.lg-on) — ui/segmented와 같다
    // 칸이 많으면 바째 가로로 밀어 본다. 폰에서 입력 중이면 화면 제목처럼 숨긴다
    <div className={cn('typing:hidden phone:px-4 phone:pt-2 phone:pb-1 flex shrink-0 overflow-x-auto overflow-y-hidden px-6 pt-3 [scrollbar-width:none]', className)}>
      <div ref={listRef} role="tablist" data-tour={`navtabs-${group?.id}`} className="glass-field relative flex w-max gap-0 rounded-full p-(--tab-inset)">
      {/* 고른 칸의 밝은 유리 — 탭을 바꾸면 옆으로 미끄러진다 (29절 7번) */}
      <span ref={thumbRef} aria-hidden className="mo-thumb lg-on" />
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
              'relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-(--tab-pad-x) text-sm whitespace-nowrap short:h-9',
              'phone:h-12 phone:min-w-12 phone:text-[15px]',
              isSelected ? 'font-semibold' : 'text-foreground font-medium hover:bg-white/50 dark:hover:bg-white/10',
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
