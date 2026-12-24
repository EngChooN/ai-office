// 꾸미기 상점 (시안 docs/design-refresh/renewal/report/a/shop.js, dev-plan §3 shop).
// 게임 돈은 '코인'(₩는 진짜 돈인 AI 사용 비용에만). 레벨 줄은 경험치 기준(대표 결정) — '끝낸 업무 n건'으로 바꿔 쓰지 않는다.
// PC(본문 1024~): 분류 탭 10개가 줄바꿈되어 모두 보임 + 오른쪽 현황 칸 280(가진 코인·받을 보상·최근 코인 내역)
// 폰·태블릿: 코인 줄 → '분류 ▾ · 10개 중 n번째' 고르기 + 앞뒤 분류 칩 → 내용
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDownIcon, ClockIcon, CoinsIcon, MenuIcon, SearchIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Page } from '@/components/ui/page'
import { fmtWhen, MoreLink, Pane } from '@/features/today/parts'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { type LedgerRow, type MissionsView, type ShopCategory, type ShopItem } from '@shared/economy'
import { MAX_LEVEL } from '@shared/officeLevel'
import { fmtNumber, t, type TKey } from '@shared/i18n'
import { coinNum, coinSigned } from './shop/coin'
import { Collection } from './shop/dex'
import { Catalog, Deals, SearchResults } from './shop/items'
import { ledgerLabel } from '@shared/ledgerText'
import { Ledger } from './shop/ledger'
import { claimAll, Missions, splitMissions } from './shop/missions'
import { onShopTab, takeShopTab } from './shopTab'

type Tab = 'deals' | ShopCategory | 'collection' | 'missions' | 'ledger'
const TABS: Tab[] = ['deals', 'furniture', 'level', 'wallpaper', 'floor', 'desk', 'chair', 'collection', 'missions', 'ledger']
const TAB_LABEL: Record<Tab, TKey> = {
  deals: 'v3shop.tab.deals',
  furniture: 'v3shop.tab.furniture',
  level: 'v3shop.tab.level',
  wallpaper: 'v3shop.tab.wallpaper',
  floor: 'v3shop.tab.floor',
  desk: 'v3shop.tab.desk',
  chair: 'v3shop.tab.chair',
  collection: 'v3shop.tab.collection',
  missions: 'v3shop.tab.missions',
  ledger: 'v3shop.tab.ledger',
}
const isCatalog = (tab: Tab): tab is ShopCategory => !['deals', 'collection', 'missions', 'ledger'].includes(tab)
/** 오른쪽 칸 '최근 코인 내역' 줄 수 */
const RECENT_N = 3

/** 'Lv.4 · 다음 레벨까지 경험치 120' (최고 레벨이면 그 말) */
function useLevelLine() {
  const level = useOffice((s) => s.company.level)
  const xp = useOffice((s) => s.company.xp)
  const nextXp = useOffice((s) => s.company.nextXp)
  const progress = useOffice((s) => s.company.progress)
  const isMax = level >= MAX_LEVEL || nextXp <= xp
  return { text: isMax ? t('v3shop.level.max', { level }) : t('v3shop.level.next', { level, n: fmtNumber(nextXp - xp) }), progress: isMax ? 1 : progress }
}

/** 미션·코인 내역은 PC에서 받아 오고, 코인·받을 보상 수가 바뀌면 다시 받는다 (오른쪽 칸과 탭이 같이 쓴다) */
function useShopData() {
  const funds = useOffice((s) => s.funds)
  const claimable = useOffice((s) => s.claimable)
  const [view, setView] = useState<MissionsView | null>(null)
  const [rows, setRows] = useState<LedgerRow[] | null>(null)
  const reload = useCallback(() => {
    void window.office.missions().then(setView)
    void window.office.ledger().then(setRows)
  }, [])
  useEffect(reload, [funds, claimable, reload])
  return { view, rows, reload }
}

export function ShopPage() {
  const funds = useOffice((s) => s.funds)
  const claimable = useOffice((s) => s.claimable)
  const [tab, setTab] = useState<Tab>('deals')
  const [focusId, setFocusId] = useState<string | null>(null)
  // 머리 '물건 찾기' (넓은 PC만, 시안 shop fundActs .pc-wide-only) — 찾는 말이 있으면 분류 대신 모든 분류의 결과
  const [query, setQuery] = useState('')
  const { view, rows, reload } = useShopData()
  const lv = useLevelLine()
  const isSearching = query.trim() !== ''

  const go = (next: Tab) => {
    setTab(next)
    setFocusId(null)
    setQuery('')
  }
  // 비서 답의 '상점의 미션 열기' 같은 바로가기 — 상점이 열려 있어도 그 탭으로 옮긴다
  useEffect(() => {
    const take = () => {
      const asked = takeShopTab()
      if (!asked || !(TABS as string[]).includes(asked)) return
      setTab(asked as Tab)
      setFocusId(null)
      setQuery('')
    }
    take()
    return onShopTab(take)
  }, [])
  const findItem = (item: ShopItem) => {
    setTab(item.category)
    setFocusId(item.id)
    setQuery('')
  }

  return (
    <Page
      title={t('v3shop.pageTitle')}
      description={t('v3shop.desc')}
      isPhoneHeadHidden
      actions={
        <>
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-(--fill) px-3.5 text-[13px] text-muted-foreground">
            <CoinsIcon className="size-4" aria-hidden /> {t('v3shop.coins.have')} <b className="text-foreground text-[15px] tabular-nums">{coinNum(funds)}</b>
          </span>
          <div className="relative hidden w-[200px] @min-[1024px]/page:block mobile:hidden!">
            <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} placeholder={t('v3shop.search.label')} aria-label={t('v3shop.search.label')} className="h-10 pl-10" />
          </div>
        </>
      }
    >
      {/* 폰·태블릿 코인 줄 (PC는 오른쪽 칸) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-(--r-card) bg-(--surface) px-3.5 py-2.5 text-[13px] text-muted-foreground shadow-(--shadow-card) phone:text-base @min-[1024px]/page:hidden mobile:flex!">
        <span className="inline-flex items-center gap-1.5">
          <CoinsIcon className="size-4" aria-hidden /> {t('v3shop.coins.have')} <b className="text-foreground text-base tabular-nums">{coinNum(funds)}</b>
        </span>
        <span>{lv.text}</span>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 @min-[1024px]/page:grid-cols-[minmax(0,1fr)_280px] @min-[1024px]/page:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <CategoryNav tab={tab} onTab={go} claimable={claimable} />
          {isSearching ? (
            <SearchResults query={query} onClear={() => setQuery('')} />
          ) : (
            <>
              {tab === 'deals' && <Deals />}
              {isCatalog(tab) && <Catalog key={tab} category={tab} focusId={focusId} onMissions={() => go('missions')} />}
              {tab === 'collection' && <Collection onFind={findItem} />}
              {tab === 'missions' && (view ? <Missions view={view} onReload={reload} onLedger={() => go('ledger')} /> : <LoadingPane />)}
              {tab === 'ledger' && <Ledger rows={rows} funds={funds} />}
            </>
          )}
        </div>
        <Aside view={view} rows={rows} onReload={reload} onTab={go} />
      </div>
    </Page>
  )
}

function LoadingPane() {
  return (
    <Pane pad aria-busy="true">
      <span className="text-muted-foreground phone:text-base text-sm">{t('v3shop.loading')}</span>
    </Pane>
  )
}

/**
 * 분류: PC는 흰 판 안 회색 트랙에 탭 10개가 줄바꿈되어 모두 보이고 고른 탭만 흰 알약 (시안 shop .shop-tabs > R.tabs),
 * 폰·태블릿은 지금 분류가 늘 보이는 고르기 + 앞뒤 분류. 머리에서 물건을 찾는 동안 탭을 누르면 찾기를 지우고 그 분류로 간다
 */
function CategoryNav({ tab, onTab, claimable }: { tab: Tab; onTab: (t: Tab) => void; claimable: number }) {
  const selectRef = useRef<HTMLSelectElement>(null)
  const i = TABS.indexOf(tab)
  const near = [TABS[i - 1], tab, TABS[i + 1]].filter((x): x is Tab => Boolean(x))
  const openPicker = () => {
    const el = selectRef.current
    if (!el) return
    try {
      el.showPicker()
    } catch {
      el.focus()
    }
  }
  return (
    <>
      {/* 12-06 9단계 A안: 칸 전체 흰 막대 없이 탭 크기만큼만 B안 유리 묶음 (탭이 넘치면 두 줄로) */}
      <div className="mobile:hidden! hidden @min-[1024px]/page:block">
        <Segmented
          role="tablist"
          aria-label={t('v3shop.nav.label')}
          value={tab}
          onValueChange={onTab}
          className="glass-field flex-wrap rounded-[24px]"
          itemClassName="text-[13px]"
          options={TABS.map((tb) => ({
            value: tb,
            label: (
              <>
                {t(TAB_LABEL[tb])}
                {tb === 'missions' && claimable > 0 && <span className="text-muted-foreground tabular-nums">{claimable}</span>}
              </>
            ),
          }))}
        />
      </div>
      <div className="mobile:flex! flex flex-col gap-2 @min-[1024px]/page:hidden">
        <label className="glass-field relative flex min-h-12 w-full items-center gap-2 rounded-(--r-pill) px-3.5 text-[15px] phone:text-base">
          <MenuIcon className="size-[18px] shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {t('v3shop.nav.cat')} <b>{t(TAB_LABEL[tab])}</b>
            {tab === 'missions' && claimable > 0 && <span className="text-primary"> {t('v3shop.nav.canN', { n: claimable })}</span>}
          </span>
          <span className="text-muted-foreground shrink-0 text-[13px] phone:text-base">{t('v3shop.nav.pos', { total: TABS.length, n: i + 1 })}</span>
          <ChevronDownIcon className="size-4 shrink-0" aria-hidden />
          {/* 고르기는 기기 기본 목록으로 (보이는 단추 위에 투명하게 겹친다) */}
          <select ref={selectRef} value={tab} onChange={(e) => onTab(e.target.value as Tab)} aria-label={t('v3shop.nav.pick', { cur: t(TAB_LABEL[tab]) })} className="absolute inset-0 cursor-pointer opacity-0">
            {TABS.map((tb) => (
              <option key={tb} value={tb}>
                {t(TAB_LABEL[tb])}
              </option>
            ))}
          </select>
        </label>
        {/* 앞·지금·뒤 분류를 PC와 같은 유리 묶음으로 (지금 분류가 밝게), 전체 목록 열기는 유리 거르기 알약 (25절) */}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented aria-label={t('v3shop.nav.label')} value={tab} onValueChange={onTab} options={near.map((tb) => ({ value: tb, label: t(TAB_LABEL[tb]) }))} />
          <button type="button" className={filterPillClass()} onClick={openPicker}>
            {t('v3shop.nav.all', { n: TABS.length })}
          </button>
        </div>
      </div>
    </>
  )
}

/** 오른쪽 현황 칸 280 (PC만): 가진 코인 · 받을 보상 · 최근 코인 내역 */
function Aside({ view, rows, onReload, onTab }: { view: MissionsView | null; rows: LedgerRow[] | null; onReload: () => void; onTab: (t: Tab) => void }) {
  const funds = useOffice((s) => s.funds)
  const lv = useLevelLine()
  const [busy, setBusy] = useState(false)
  const can = view ? splitMissions(view).can : []
  const recent = (rows ?? []).slice(0, RECENT_N)
  const now = Date.now()
  const handleAll = async () => {
    setBusy(true)
    await claimAll(can, onReload, () => onTab('ledger'))
    setBusy(false)
  }
  return (
    <aside className="hidden flex-col gap-4 @min-[1024px]/page:flex mobile:hidden!" aria-label={t('v3shop.aside.label')}>
      <Pane pad>
        <div className="text-muted-foreground text-xs font-semibold">{t('v3shop.aside.coins')}</div>
        <div className="mt-1 text-[28px] leading-9 font-bold tabular-nums">{coinNum(funds)}</div>
        <div className="text-muted-foreground mt-1 text-xs">{lv.text}</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--fill)" role="progressbar" aria-valuenow={Math.round(lv.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={lv.text}>
          <div className="bg-primary h-full rounded-full" style={{ width: `${Math.round(lv.progress * 100)}%` }} />
        </div>
      </Pane>
      <Pane pad>
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-[15px] leading-[22px] font-bold">{t('v3shop.aside.rewards')}</h3>
          {can.length > 0 ? (
            <Badge variant="wait">
              <ClockIcon /> {t('v3shop.aside.nCases', { n: can.length })}
            </Badge>
          ) : (
            <Badge variant="neutral">{t('v3shop.aside.nCases', { n: 0 })}</Badge>
          )}
        </div>
        <p className="text-muted-foreground mt-1.5 mb-0 text-xs">{can.length ? t('v3shop.aside.rewardsDesc', { n: can.length }) : t('v3shop.aside.rewardsNone')}</p>
        {can.length > 0 && (
          <Button variant="secondary" className="mt-3 w-full" disabled={busy} onClick={() => void handleAll()}>
            {t('v3shop.mission.claimAll', { n: can.length })}
          </Button>
        )}
      </Pane>
      <Pane pad>
        <div className="flex items-center justify-between gap-2">
          <h3 className="m-0 text-[15px] leading-[22px] font-bold">{t('v3shop.aside.recent')}</h3>
          <MoreLink onClick={() => onTab('ledger')}>{t('v3shop.aside.toLedger')}</MoreLink>
        </div>
        {rows !== null && recent.length === 0 && <p className="text-muted-foreground mt-1 mb-0 text-xs">{t('v3shop.ledger.empty')}</p>}
        {recent.map((r, i) => (
          <div key={`${r.ts}-${i}`} className={cn('flex items-center gap-2.5 py-2', i > 0 && 'border-t border-(--line)')}>
            {/* 들어옴 ＋ 초록 · 나감 － 회색 (시안 shop aside hist) */}
            <Badge variant={r.amount > 0 ? 'ok' : 'neutral'} className="w-7 shrink-0 justify-center px-0">
              <span aria-hidden>{r.amount > 0 ? '＋' : '－'}</span>
              <span className="sr-only">{t(r.amount > 0 ? 'v3shop.ledger.inMark' : 'v3shop.ledger.outMark')}</span>
            </Badge>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-[13px] font-semibold">{ledgerLabel(r)}</b>
              <span className="text-muted-foreground text-xs">{fmtWhen(r.ts, now)}</span>
            </div>
            <b className={cn('shrink-0 text-xs tabular-nums', r.amount > 0 && 'text-(--ok)')}>{coinSigned(r.amount)}</b>
          </div>
        ))}
      </Pane>
    </aside>
  )
}
