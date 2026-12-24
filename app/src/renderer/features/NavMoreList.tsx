import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { groupBadge } from './navGroups'
import { useNavBadges, type NavGroup } from './nav'

/** '더보기' 시트 안 묶음 목록 — 폰 아래 탭 '더보기'(PhoneShell)와 접힌 메뉴판 '더 보기'(Sidebar)가 같은 줄 모양을 쓴다.
 *  시트 안 줄이라 유리 없이 단색(고른 줄만 회색 알약 gsel) */
export function NavMoreList({ groups, currentId, isWorkMode, newVersion, onPick }: { groups: NavGroup[]; currentId?: string; isWorkMode: boolean; newVersion?: string | null; onPick: (g: NavGroup) => void }) {
  const badges = useNavBadges()
  return (
    <>
      {groups.map((g) => {
        const Icon = g.icon
        const badge = groupBadge(g, badges, isWorkMode)
        return (
          <button
            key={g.id}
            type="button"
            onClick={() => onPick(g)}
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
    </>
  )
}
