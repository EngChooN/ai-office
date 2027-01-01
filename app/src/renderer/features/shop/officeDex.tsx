// 사무실 가구 도감 — 3D 사무실에만 있는 물건을 얻는 길(손님·택배·계절·과제·평판·꾸미기)로 나눠 보여 준다. 없는 것은 회색 그림자
import { Badge } from '@/components/ui/badge'
import { Pane } from '@/features/today/parts'
import { cn } from '@/lib/utils'
import { useThing3d } from '@/map/office3d/usePortrait3d'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { EXTRAS_3D, extraName, type Extra3d } from '@shared/office3d'
import { coinText } from './coin'

const SHELVES = ['guest', 'parcel', 'season', 'goal', 'fame', 'in', 'out'] as const
const shelfOf = (e: Extra3d): (typeof SHELVES)[number] => e.from ?? (e.minTier ? 'fame' : e.isYard ? 'out' : 'in')
const infoOf = (shelf: (typeof SHELVES)[number]): TKey => (shelf === 'fame' || shelf === 'in' || shelf === 'out' ? 'd3.dex.buy.info' : `d3.dex.${shelf}.info`)
const BY_SHELF = SHELVES.map((shelf) => ({ shelf, items: EXTRAS_3D.filter((e) => shelfOf(e) === shelf) }))

/** 얻는 길을 한마디로 */
function noteOf(e: Extra3d, n: number): string {
  if (n > 0) return n > 1 ? `${t('v3shop.dex.have')} ${n}` : t('v3shop.dex.have')
  if (e.from) return t('v3shop.dex.missing')
  if (e.minTier) return t('d3.lock.tier', { name: t(`d3.tier.${e.minTier as 1 | 2 | 3 | 4}`) })
  return coinText(e.price)
}

export function OfficeDex() {
  const owned = useOffice((s) => s.office3d?.owned) ?? {}
  return (
    <>
      <span className="text-muted-foreground phone:text-base text-[13px]">{t('d3.dex.summary', { total: EXTRAS_3D.length, have: EXTRAS_3D.filter((e) => owned[e.id]).length })}</span>
      {BY_SHELF.map(({ shelf, items }) => {
        const have = items.filter((e) => owned[e.id]).length
        return (
          <Pane key={shelf} pad className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="phone:text-lg m-0 min-w-0 text-base leading-6 font-bold">{t(`d3.dex.${shelf}`)}</h3>
              <Badge variant={have === items.length ? 'ok' : 'neutral'} className="phone:h-7 phone:text-sm tabular-nums">
                {have}/{items.length}
              </Badge>
            </div>
            <span className="text-muted-foreground phone:text-base text-xs">{t(infoOf(shelf))}</span>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
              {items.map((e) => (
                <Thing key={e.id} item={e} n={owned[e.id] ?? 0} />
              ))}
            </ul>
          </Pane>
        )
      })}
    </>
  )
}

function Thing({ item, n }: { item: Extra3d; n: number }) {
  const shot = useThing3d(item.id)
  const name = extraName(item)
  return (
    <li className="flex min-w-0 flex-col items-center gap-0.5 text-center text-xs leading-[18px]">
      <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-(--r-in) bg-(--surface-2)">
        {shot && shot !== 'pixel' && <img src={shot} alt={t(n ? 'v3shop.item.picAlt' : 'v3shop.dex.missingAlt', { name })} className={cn('size-full object-contain p-1', !n && 'opacity-[.18] brightness-0 dark:invert')} />}
      </span>
      <span className="phone:text-sm max-w-full [overflow-wrap:anywhere]">{name}</span>
      <span className={cn('max-w-full tabular-nums', n ? 'font-semibold text-(--ok)' : 'text-muted-foreground')}>{noteOf(item, n)}</span>
    </li>
  )
}
