// 상점 물건 카드·분류 목록 (시안 report/a/shop.js item()·wall()·filters()·apply)
// 카드 상태: 안 산 물건 [사기 · 코인 n] / 산 가구 [놓기] / 산 벽지·바닥 [적용] · 지금 쓰는 중 / 책상·의자 '누구에게 적용' / 시즌 한정 배지 / 잠김 줄
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, LockIcon, PackageIcon, RotateCcwIcon, SearchIcon, SquareCheckBigIcon, SquareIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Pane, SectionHead } from '@/features/today/parts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import {
  dailyDeals,
  drawerCount,
  isGridCategory,
  isInSeason,
  priceOf,
  RARITY_LABEL,
  SHOP_ITEMS,
  ZONE_LABEL,
  shopItem,
  type Rarity,
  type ShopCategory,
  type ShopItem,
  type ShopState,
  type Zone,
} from '@shared/economy'
import { useDecor } from '@/map/iso/decor'
import { drawSurfaceThumb, drawThumb } from '@/map/iso/isoArt'
import { isOfficeArtReady, subscribeOfficeArt } from '@/map/iso/officeSprite'
import { useThing3d } from '@/map/office3d/usePortrait3d'
import { t } from '@shared/i18n'
import { coinNum, coinText } from './coin'

/** 벽지는 위쪽 벽이 있는 구역에만. 칸 사무실에는 휴게실 구역이 따로 없어 업무 구역(방 전체)·회의실만 (예전에 고른 휴게실 바닥은 저장값에 그대로 둔다) */
const ZONES_FOR: Record<'wallpaper' | 'floor', Zone[]> = { wallpaper: ['work', 'meeting'], floor: ['work', 'meeting'] }
const isSurface = (item: ShopItem) => item.category === 'wallpaper' || item.category === 'floor'
const RARITY_TONE: Record<Rarity, 'neutral' | 'info' | 'wait'> = { common: 'neutral', fine: 'info', rare: 'info', legend: 'wait' }
/** 등급 표시 (시안 shop: '일반' · '고급' · '★ 희귀' · '◆ 전설') — 색 말고 기호로도 구분 */
const RARITY_MARK: Record<Rarity, string> = { common: '', fine: '', rare: '★ ', legend: '◆ ' }
export const rarityText = (r: Rarity) => `${RARITY_MARK[r]}${RARITY_LABEL[r]}`

/** 벽지·바닥 견본 (CSS 배경) */
export const SWATCH: Record<string, string> = {
  'wall-cream': '#f4ead6',
  'wall-polka': 'radial-gradient(#f08aa8 2px, #fbe4ec 2px) 0 0 / 12px 12px',
  'wall-brick': 'repeating-linear-gradient(0deg, #8a4430 0 1px, #b05a3c 1px 8px)',
  'wall-wave': 'repeating-linear-gradient(170deg, #6ab4e0 0 2px, #d8ecf8 2px 12px)',
  'wall-stripe': 'repeating-linear-gradient(90deg, #a8dcc8 0 6px, #dcf0ea 6px 16px)',
  'wall-concrete': 'linear-gradient(#989aa0 1px, #a8aab0 1px) 0 0 / 100% 24px',
  'wall-forest': 'radial-gradient(#6aa85a 3px, #cfe8c4 3px) 0 0 / 16px 10px',
  'wall-navy': 'repeating-linear-gradient(90deg, #283250 0 2px, #34405e 2px 40px)',
  'wall-sunset': 'linear-gradient(180deg, #f8c070, #9a6ab8)',
  'wall-wood': 'repeating-linear-gradient(90deg, #a87a4c 0 2px, #d0a070 2px 8px)',
  'wall-glass': 'linear-gradient(180deg, #c8e4f4, #a8d0ea)',
  'wall-gold': 'radial-gradient(#c8a030 3px, #6a4a20 3px) 0 0 / 14px 14px',
  'wall-galaxy': 'radial-gradient(#ffffff 1px, transparent 1px) 0 0 / 9px 11px, linear-gradient(#1c1838, #3a2a6a)',
  'wall-halloween': 'radial-gradient(#f08a3a 4px, #3a2a4a 4px) 0 0 / 22px 22px',
  'wall-xmas': 'repeating-linear-gradient(90deg, #c83a3a 0 12px, #f4f0ea 12px 24px)',
  'floor-vinyl': 'repeating-linear-gradient(0deg, #d4c4a6 0 1px, #e8dcc4 1px 16px)',
  'floor-cork': 'radial-gradient(#a87e50 1px, #c8a070 1px) 0 0 / 5px 5px',
  'floor-checker': 'repeating-conic-gradient(#3a3e4a 0 25%, #f0f0f4 0 50%) 0 0 / 24px 24px',
  'floor-bluecarpet': '#3e4c82',
  'floor-terrazzo': 'radial-gradient(#e8835a 1.5px, transparent 1.5px) 0 0 / 9px 9px, radial-gradient(#5ab4e8 1.5px, #ece8e0 1.5px) 4px 4px / 11px 11px',
  'floor-carpet': '#8f95a5',
  'floor-hex': 'repeating-linear-gradient(60deg, #b8bac6 0 1px, #dcdce4 1px 12px)',
  'floor-grass': 'radial-gradient(#7cbc6a 1px, #6aa85a 1px) 0 0 / 6px 6px',
  'floor-parquet': 'repeating-linear-gradient(45deg, #c89a68 0 8px, #b8885a 8px 16px)',
  'floor-marble': 'linear-gradient(135deg, #f6f6f8 40%, #d4d6de 42%, #f6f6f8 44%)',
  'floor-gold': 'repeating-conic-gradient(#d8b040 0 25%, #e8c858 0 50%) 0 0 / 24px 24px',
  'floor-cloud': 'radial-gradient(#ffffff 8px, #9ad0f4 9px) 0 0 / 30px 20px',
  'floor-leaves': 'radial-gradient(#e8835a 2px, transparent 2px) 0 0 / 8px 8px, radial-gradient(#f0c84a 2px, #b8884a 2px) 4px 4px / 9px 9px',
  'floor-snow': 'radial-gradient(#d8e4f0 2px, #f4f8fc 2px) 0 0 / 10px 10px',
}

function itemCanvas(item: ShopItem): HTMLCanvasElement | null {
  // 벽지·바닥재는 방 모서리 그림 (1배로 그려 카드 높이에 맞춘다)
  if (isSurface(item)) return drawSurfaceThumb(item.id, 1)
  // 가구·책상·의자는 사무실에 놓인 그림 그대로 (책상은 모니터 뒷면 쪽 — 사무실 자리 책상과 같은 그림)
  if (isGridCategory(item.category) || item.category === 'desk' || item.category === 'chair') return drawThumb(item.id)
  return null
}

/** 물건 그림 (시안 .shop-pic: 4:3 회색 칸). isMissing = 도감 빈 칸 → 회색 실루엣 */
function PixelPreview({ item, isMissing = false, className }: { item: ShopItem; isMissing?: boolean; className?: string }) {
  // 사무실 그림(가구·책상·의자·바닥재·벽지)은 새 그림을 다 읽은 뒤에만 그린다 — 읽기 전 예전 코드 그림이 잠깐 보였다 바뀌지 않게
  const isOfficeArt = useSyncExternalStore(subscribeOfficeArt, isOfficeArtReady)
  const isWaiting = !isOfficeArt && (isSurface(item) || isGridCategory(item.category) || item.category === 'desk' || item.category === 'chair')
  const src = useMemo(() => (isWaiting ? null : (itemCanvas(item)?.toDataURL() ?? null)), [item, isWaiting])
  const isRoomThumb = isSurface(item)
  // 책상·의자 그림은 칸 가구보다 커서(높이 90~120px) 키우면 칸 밖으로 잘린다 — 칸 안에 맞추기만
  const isSeatArt = item.category === 'desk' || item.category === 'chair'
  const swatch = !isRoomThumb && !isMissing ? SWATCH[item.id] : undefined
  return (
    <div className={cn('flex aspect-[4/3] items-center justify-center overflow-hidden rounded-(--r-in) bg-(--surface-2)', className)} style={swatch ? { background: swatch } : undefined}>
      {src && (
        <img
          src={src}
          alt={isMissing ? t('v3shop.dex.missingAlt', { name: item.name }) : t('v3shop.item.picAlt', { name: item.name })}
          className={cn('max-h-[80%] max-w-[85%] object-contain [image-rendering:pixelated]', !isRoomThumb && !isSeatArt && 'scale-150', isMissing && 'opacity-[.18] brightness-0 dark:invert')}
        />
      )}
    </div>
  )
}

/** 3D 사무실을 쓰면 사무실에 놓이는 모형 그대로 찍은 그림, 모형이 없거나 예전 사무실로 보면 도트 그림 */
export function Preview(props: { item: ShopItem; isMissing?: boolean; className?: string }) {
  const { item, isMissing = false, className } = props
  const shot = useThing3d(item.id)
  if (shot === 'pixel') return <PixelPreview {...props} />
  return (
    <div className={cn('flex aspect-[4/3] items-center justify-center overflow-hidden rounded-(--r-in) bg-(--surface-2)', className)}>
      {shot && (
        <img
          src={shot}
          alt={t(isMissing ? 'v3shop.dex.missingAlt' : 'v3shop.item.picAlt', { name: item.name })}
          className={cn(isSurface(item) ? 'size-full object-cover' : 'size-full object-contain p-1', isMissing && 'opacity-[.18] brightness-0 dark:invert')}
        />
      )}
    </div>
  )
}

/** 카드 격자 (시안 .cards.sm) */
export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-3">{children}</div>
}

/** 사무실 꾸미기를 열고 이 가구를 든다 (서랍 흐름, office-iso-levels.md 6절) */
export function openDecorWith(itemId: string) {
  useDecor.setState({ pendingTake: itemId })
  const st = useOffice.getState()
  st.setView('map')
  st.setInside(true)
  st.setDecorating(true)
}

/** 사기: 끝나면 결과 알림 (실패는 닫을 때까지 남는다) */
export async function buy(item: ShopItem) {
  const res = await window.office.buyItem(item.id)
  if (res.ok) showToast({ kind: 'ok', title: t('v3shop.buy.done', { name: item.name }), desc: res.message })
  else showToast({ kind: 'err', title: t('v3shop.buy.fail', { name: item.name }), desc: res.message })
}

const surfaceZonesInUse = (shop: ShopState, item: ShopItem): Zone[] => {
  if (!isSurface(item)) return []
  const slot = item.category as 'wallpaper' | 'floor'
  return ZONES_FOR[slot].filter((z) => shop.surfaces[z]?.[slot] === item.id)
}

/** 물건 카드 (시안 .shop-item) */
export function ItemCard({ item, isFocused = false }: { item: ShopItem; isFocused?: boolean }) {
  const shop = useOffice((s) => s.shop)
  const level = useOffice((s) => s.company.level)
  const funds = useOffice((s) => s.funds)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isFocused) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [isFocused])

  const owned = shop.owned[item.id] ?? 0
  const isGrid = isGridCategory(item.category)
  const left = isGrid ? drawerCount(shop, item.id) : 0
  const placed = isGrid ? owned - left : 0
  const isLocked = level < item.minLevel
  const price = priceOf(item)
  const isDeal = price < item.price
  const short = price - funds
  const zonesOn = surfaceZonesInUse(shop, item)
  const isBought = !isGrid && owned > 0

  // 사기 버튼 글자는 문구·가격 두 덩어리 — 카드가 좁으면 가격이 아랫줄로 내려간다(가격은 말줄임으로 자르지 않는다. 영어가 가장 길다)
  const wrapBuy = 'h-auto max-w-full flex-wrap gap-x-1.5 gap-y-0 py-1.5 whitespace-normal'
  const priceLabel = (label: string) => (
    <>
      <span className="whitespace-nowrap">{label}</span>
      <span className="whitespace-nowrap">· {coinText(price)}</span>
    </>
  )
  const buyButton = () => (
    <Button className={cn(wrapBuy, 'min-h-10')} disabled={isLocked || short > 0 || !isInSeason(item)} onClick={() => void buy(item)}>
      {priceLabel(t('v3shop.item.buy'))}
    </Button>
  )

  let info: ReactNode = null
  let action: ReactNode = null
  let extra: ReactNode = null
  if (isGrid && owned > 0) {
    info = <span className="text-muted-foreground phone:text-base text-xs">{t('v3shop.item.ownedDrawer', { owned, left })}</span>
    action = left > 0 ? (
      <Button onClick={() => openDecorWith(item.id)}>
        <PackageIcon /> {t('v3shop.item.place')}
      </Button>
    ) : null
    extra = !isLocked && isInSeason(item) && (
      <Button variant="secondary" size="sm" className={cn(wrapBuy, 'min-h-8 justify-start self-start text-left')} disabled={short > 0} onClick={() => void buy(item)}>
        {priceLabel(t('v3shop.item.buyMore'))}
      </Button>
    )
  } else if (isBought && isSurface(item)) {
    const slot = item.category as 'wallpaper' | 'floor'
    const zones = ZONES_FOR[slot]
    const isAll = zonesOn.length === zones.length
    info = <span className="text-muted-foreground phone:text-base text-xs">{zonesOn.length ? t('v3shop.item.usedIn', { zones: zonesOn.map((z) => ZONE_LABEL[z]).join('·') }) : t('v3shop.item.owned')}</span>
    action = !isAll && <Button onClick={() => zones.forEach((z) => void window.office.applySurface(z, slot, item.id))}>{t('v3shop.item.apply')}</Button>
  } else if (isBought) {
    info = <span className="text-muted-foreground phone:text-base text-xs">{t('v3shop.item.owned')}</span>
    extra = <GearApply item={item} />
  } else {
    info = isDeal ? <span className="text-muted-foreground phone:text-base text-xs line-through">{coinText(item.price)}</span> : null
    action = buyButton()
  }

  const lock = isLocked
    ? t('v3shop.item.lockLevel', { level: item.minLevel })
    : !isBought && !(isGrid && owned > 0) && short > 0
      ? t('v3shop.item.lockCoin', { n: coinNum(short) })
      : null
  const gearUsers = useGearUsers(item)

  return (
    <div
      ref={ref}
      data-item-id={item.id}
      className={cn('flex min-w-0 flex-col gap-2 rounded-(--r-card) bg-(--surface) p-4 shadow-(--shadow-card)', (zonesOn.length > 0 || isFocused) && 'shadow-[inset_0_0_0_2px_var(--primary),var(--shadow-card)]')}
    >
      <Preview item={item} />
      <div className="flex flex-wrap gap-1">
        {zonesOn.length > 0 || gearUsers.length > 0 ? (
          <Badge variant="ok">
            <CheckIcon /> {t('v3shop.item.inUse')}
          </Badge>
        ) : (
          <Badge variant={RARITY_TONE[item.rarity]}>{rarityText(item.rarity)}</Badge>
        )}
        {isDeal && <Badge variant="err">{t('v3shop.item.sale', { pct: Math.round((1 - price / item.price) * 100) })}</Badge>}
        {placed > 0 && (
          <Badge variant="ok">
            <CheckIcon /> {t('v3shop.item.placed', { n: placed })}
          </Badge>
        )}
        {item.season && <Badge variant="wait">{t('v3shop.item.season', { season: item.season.name })}</Badge>}
      </div>
      <h4 className="phone:text-base m-0 line-clamp-2 text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere]">{item.name}</h4>
      <p className="text-muted-foreground phone:text-base phone:leading-6 m-0 line-clamp-2 text-xs leading-[18px]">{item.description}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        {info ?? <span />}
        {action}
      </div>
      {extra}
      {lock && (
        <div className="text-muted-foreground phone:text-base flex items-center gap-1 text-xs">
          <LockIcon className="size-3.5" aria-hidden /> {lock}
        </div>
      )}
    </div>
  )
}

function useGearUsers(item: ShopItem) {
  const slot = item.category === 'desk' ? 'desk' : item.category === 'chair' ? 'chair' : null
  return useOffice(useShallow((s) => (slot ? s.staff.filter((x) => x.kind === 'hired' && !x.isQuick && s.shop.gear[x.id]?.[slot] === item.id).map((x) => x.name) : [])))
}

/** 산 책상·의자: 누구에게 적용할지 고른다 */
function GearApply({ item }: { item: ShopItem }) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const users = useGearUsers(item)
  const slot = item.category === 'desk' ? 'desk' : 'chair'
  const handleApply = (value: string) => {
    if (value === '__all') for (const s of staff) void window.office.setGear(s.id, slot, item.id)
    else if (value) void window.office.setGear(value, slot, item.id)
  }
  return (
    <div className="flex flex-col gap-1">
      <NativeSelect value="" onChange={(e) => handleApply(e.target.value)} aria-label={t('v3shop.gear.assign')}>
        <option value="">{t('v3shop.gear.assign')}</option>
        <option value="__all">{t('v3shop.gear.all')}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </NativeSelect>
      <span className="text-muted-foreground phone:text-base text-xs">{users.length ? t('v3shop.gear.inUse', { names: users.join(', ') }) : t('v3shop.gear.none')}</span>
    </div>
  )
}

/** 오늘의 특가 + 지금 시즌 한정 */
export function Deals() {
  const deals = dailyDeals()
  const seasonal = SHOP_ITEMS.filter((i) => i.season && isInSeason(i))
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <SubHead title={t('v3shop.deals.title')} note={t('v3shop.deals.note')} />
        <Grid>
          {deals.map((d) => {
            const item = shopItem(d.itemId)
            return item ? <ItemCard key={d.itemId} item={item} /> : null
          })}
        </Grid>
      </section>
      {seasonal.length > 0 && (
        <section className="flex flex-col gap-3">
          <SubHead title={t('v3shop.seasonal.title')} note={t('v3shop.seasonal.note')} />
          <Grid>
            {seasonal.map((i) => (
              <ItemCard key={i.id} item={i} />
            ))}
          </Grid>
        </section>
      )}
    </div>
  )
}

function SubHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="phone:text-lg m-0 text-[17px] leading-6 font-bold">{title}</h2>
      {note && <span className="text-muted-foreground phone:text-base text-xs">{note}</span>}
    </div>
  )
}

/** 머리 '물건 찾기' 결과: 모든 분류에서 이름·설명에 찾는 말이 든 물건 (시즌이 지난 한정판은 가진 것만) */
export function SearchResults({ query, onClear }: { query: string; onClear: () => void }) {
  const owned = useOffice((s) => s.shop.owned)
  const q = query.trim().toLowerCase()
  const pool = SHOP_ITEMS.filter((i) => isInSeason(i) || owned[i.id])
  const found = pool.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(q))
  return (
    <section className="flex flex-col gap-3" aria-live="polite">
      <SubHead title={t('v3shop.search.title', { q: query.trim() })} note={t('v3shop.search.count', { total: pool.length, n: found.length })} />
      {found.length > 0 ? (
        <Grid>
          {found.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </Grid>
      ) : (
        <Pane pad className="flex flex-col items-center gap-2 py-10 text-center">
          <b className="phone:text-lg text-base">{t('v3shop.search.none')}</b>
          <Button variant="secondary" onClick={onClear}>
            {t('v3shop.search.clear')}
          </Button>
        </Pane>
      )}
    </section>
  )
}

const RARITIES: (Rarity | 'all')[] = ['all', 'common', 'fine', 'rare', 'legend']
type SortKey = 'default' | 'cheap' | 'pricey' | 'name'
const SORT_LABEL = { default: 'v3shop.sort.default', cheap: 'v3shop.sort.cheap', pricey: 'v3shop.sort.pricey', name: 'v3shop.sort.name' } as const satisfies Record<SortKey, string>
const SORTS = Object.keys(SORT_LABEL) as SortKey[]
/** 이보다 많으면 분류 안 찾기 · 정렬 · 나눠 보기 (시안 shop many) */
const MANY = 8
/** 한 번에 보이는 물건 수 (더 보기로 늘린다) */
const STEP = 24
/** 칩처럼 보이는 고르기 (시안 '정렬: 싼 순 ▾' 칩: 높이 40·13px 굵게, 폰 48·16) */
const CHIP_SELECT = 'h-10 shrink-0 text-[13px] font-semibold phone:h-10 phone:text-base'

const sortItems = (items: ShopItem[], sort: SortKey) => {
  if (sort === 'default') return items
  const list = [...items]
  if (sort === 'cheap') list.sort((a, b) => priceOf(a) - priceOf(b))
  else if (sort === 'pricey') list.sort((a, b) => priceOf(b) - priceOf(a))
  else list.sort((a, b) => a.name.localeCompare(b.name))
  return list
}

/** 분류 하나의 물건 (많으면 찾기·결과 수 → 등급 칩 + 살 수 있는 것만 + 정렬 → 카드 격자 → 더 보기) */
export function Catalog({ category, focusId, onMissions }: { category: ShopCategory; focusId: string | null; onMissions: () => void }) {
  const owned = useOffice((s) => s.shop.owned)
  const level = useOffice((s) => s.company.level)
  const funds = useOffice((s) => s.funds)
  const [rarity, setRarity] = useState<Rarity | 'all'>('all')
  const [isAffordableOnly, setIsAffordableOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('default')
  const [limit, setLimit] = useState(STEP)
  // 시즌이 지난 한정판은 가진 것만 보인다
  const inCategory = SHOP_ITEMS.filter((i) => i.category === category && (isInSeason(i) || owned[i.id]))
  const isMany = inCategory.length > MANY
  const q = query.trim().toLowerCase()
  const items = sortItems(
    inCategory.filter((i) => (rarity === 'all' || i.rarity === rarity) && (!isAffordableOnly || (level >= i.minLevel && funds >= priceOf(i))) && (!q || `${i.name} ${i.description}`.toLowerCase().includes(q))),
    sort,
  )
  // 찾아 들어온 물건(도감 '어디서 사나요?')은 더 보기 너머에 있어도 보이게
  const focusAt = focusId ? items.findIndex((i) => i.id === focusId) : -1
  const shownN = isMany ? Math.max(limit, focusAt + 1) : items.length
  const shown = items.slice(0, shownN)
  const isFiltered = rarity !== 'all' || isAffordableOnly || q !== ''
  // 거르기가 바뀌면 처음 묶음부터
  const reset = <T,>(set: (v: T) => void) => (v: T) => (set(v), setLimit(STEP))
  const clear = () => {
    setRarity('all')
    setIsAffordableOnly(false)
    setQuery('')
    setLimit(STEP)
  }
  return (
    <div className="flex flex-col gap-4">
      {(category === 'wallpaper' || category === 'floor') && <SurfaceSummary slot={category} total={inCategory.length} />}
      {isMany && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="relative min-w-0 flex-[1_1_220px] @min-[640px]/page:max-w-[360px]">
            <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
            <Input
              type="search"
              value={query}
              onChange={(e) => reset(setQuery)(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && reset(setQuery)('')}
              placeholder={t('v3shop.cat.search', { n: inCategory.length })}
              aria-label={t('v3shop.cat.search', { n: inCategory.length })}
              className="h-10 pl-10"
            />
          </div>
          <span className="text-muted-foreground phone:text-base text-xs" aria-live="polite">
            {t('v3shop.cat.count', { total: inCategory.length, n: shown.length })}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('v3shop.filter.rarity')}>
          {RARITIES.map((r) => (
            <Chip key={r} selected={rarity === r} onClick={() => reset(setRarity)(r)}>
              {r === 'all' ? t('v3shop.filter.all') : rarityText(r)}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip selected={isAffordableOnly} onClick={() => reset(setIsAffordableOnly)(!isAffordableOnly)}>
            {isAffordableOnly ? <SquareCheckBigIcon aria-hidden /> : <SquareIcon aria-hidden />}
            {t('v3shop.filter.affordable')}
          </Chip>
          {isMany && (
            <NativeSelect value={sort} onChange={(e) => reset(setSort)(e.target.value as SortKey)} aria-label={t('v3shop.sort.label')} className={CHIP_SELECT}>
              {SORTS.map((k) => (
                <option key={k} value={k}>
                  {t(SORT_LABEL[k])}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>
      </div>
      {category === 'furniture' && <PlacedList />}
      {items.length > 0 ? (
        <>
          <Grid>
            {shown.map((item) => (
              <ItemCard key={item.id} item={item} isFocused={item.id === focusId} />
            ))}
          </Grid>
          {isMany && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground phone:text-base text-xs tabular-nums">{t('v3shop.cat.range', { n: shown.length, total: items.length })}</span>
              {items.length > shown.length && (
                <Button variant="secondary" onClick={() => setLimit(shownN + STEP)}>
                  {t('v3shop.cat.more', { n: items.length - shown.length })}
                </Button>
              )}
            </div>
          )}
        </>
      ) : (
        <Pane pad className="flex flex-col items-center gap-2 py-10 text-center">
          <b className="phone:text-lg text-base">{isFiltered ? t('v3shop.empty.title') : t('v3shop.empty.none')}</b>
          {isFiltered && <p className="text-muted-foreground phone:text-base m-0 max-w-md text-sm">{t('v3shop.empty.desc')}</p>}
          {isFiltered && (
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button onClick={clear}>{t('v3shop.empty.clear')}</Button>
              <Button variant="secondary" onClick={onMissions}>
                {t('v3shop.empty.missions')}
              </Button>
            </div>
          )}
        </Pane>
      )}
    </div>
  )
}

/** 구역마다 지금 붙은 벽지·바닥 + 기본으로 돌리기 (시안 apply 머리 줄) */
function SurfaceSummary({ slot, total }: { slot: 'wallpaper' | 'floor'; total: number }) {
  const shop = useOffice((s) => s.shop)
  const zones = ZONES_FOR[slot]
  const ownedN = SHOP_ITEMS.filter((i) => i.category === slot && shop.owned[i.id]).length
  const hasCustom = zones.some((z) => shop.surfaces[z]?.[slot])
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground phone:text-base text-[13px]">{t(slot === 'wallpaper' ? 'v3shop.surface.countWall' : 'v3shop.surface.countFloor', { total, owned: ownedN })}</span>
        {hasCustom && (
          <Button variant="ghost" onClick={() => zones.forEach((z) => void window.office.applySurface(z, slot, null))}>
            <RotateCcwIcon /> {t(slot === 'wallpaper' ? 'v3shop.surface.resetWall' : 'v3shop.surface.resetFloor')}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {zones.map((zone) => {
          const id = shop.surfaces[zone]?.[slot]
          return (
            <span key={zone} className="phone:text-base inline-flex min-h-9 items-center gap-2 rounded-(--r-pill) bg-(--fill) px-3 text-[13px]">
              <span className="text-muted-foreground">{ZONE_LABEL[zone]}</span>
              <b className="font-semibold">{id ? shopItem(id)?.name : t('v3shop.surface.levelDefault')}</b>
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** 사무실에 놓은 상점 가구 — 묶어 세고, 펼치면 하나씩 서랍으로 (시안 many '사무실에 놓은 가구') */
function PlacedList() {
  const grid = useOffice((s) => s.shop.grid)
  const legacy = useOffice((s) => s.shop.placed)
  const [isOpen, setIsOpen] = useState(false)
  const placed = [...grid, ...legacy].filter((p) => shopItem(p.itemId))
  if (placed.length === 0) return null
  const counts = new Map<string, number>()
  for (const p of placed) counts.set(p.itemId, (counts.get(p.itemId) ?? 0) + 1)
  const groups = [...counts.entries()]
  const SHOWN = 4
  const summary = groups
    .slice(0, SHOWN)
    .map(([id, n]) => `${shopItem(id)?.name} ×${n}`)
    .join(' · ')
  const rest = groups.slice(SHOWN).reduce((s, [, n]) => s + n, 0)
  return (
    <Pane>
      <div className="flex flex-wrap items-center justify-between gap-2 pr-2">
        <SectionHead title={t('v3shop.placed.title')} n={placed.length} />
        {/* 제목 줄(SectionHead 위 16·아래 4)과 가운데를 맞춘다 */}
        <Button variant="ghost" className="mt-3" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen}>
          {isOpen ? t('v3shop.placed.fold') : t('v3shop.placed.all', { n: placed.length })}
        </Button>
      </div>
      {!isOpen && (
        <div className="text-muted-foreground phone:text-base px-4 pb-4 text-[13px]">
          {summary}
          {rest > 0 && ` · ${t('v3shop.placed.rest', { n: rest })}`}
        </div>
      )}
      {isOpen && (
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          {placed.map((p) => (
            <span key={p.uid} className="phone:text-base inline-flex min-h-10 items-center gap-1 rounded-(--r-pill) bg-(--fill) pl-3 text-[13px]">
              {shopItem(p.itemId)?.name}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void window.office.storeItem(p.uid)
                  showToast(t('v3shop.placed.stored'))
                }}
              >
                {t('v3shop.placed.toDrawer')}
              </Button>
            </span>
          ))}
        </div>
      )}
    </Pane>
  )
}
