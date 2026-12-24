// 꾸미기 서랍 (시안 report/a/office.js decor-edit · clear-all, 김기획 문서 office-iso-levels.md 6-2·6-3절).
// PC는 직원 목록 자리(오른쪽 칸)를 서랍이 대신하고, 폰(phone:)은 화면 아래에서 올라오는 판.
// 머리(꾸미기 · n층 + 닫기) · 본문(여기만 스크롤) · 아래 줄(고르기 취소 · 이 층 전부 치우기…). 폰은 고른 물건이 있으면 아래 줄이 고른 물건 도구.
// 고른 물건 도구 순서는 고정: 옮기기 → 돌리기 → 서랍에 넣기 → 놓기 (PC는 지도 위 떠 있는 막대 DecorToolBar)
// 조작은 꾸미기 컨트롤러(iso/decor)가 하고, 여기서는 카드·도구·확인 창만 그린다
import { useMemo, useState, useSyncExternalStore } from 'react'
import { ArchiveIcon, CheckIcon, MoveIcon, PlusIcon, RotateCcwIcon, RotateCwIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/segmented'
import { useSheetDrag } from '@/components/use-sheet-drag'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN, IS_TOUCH } from '@/shell'
import { useOffice } from '@/store'
import { useMobileUi } from '@/mobile/ui'
import { pcUpdateText } from '@/mobile/remoteOffice'
import { drawerCount, isGridFurniture, shopItem } from '@shared/economy'
import { FURNITURE_GROUPS, isInGroup, specOf, type FurnitureGroup, type GridItem } from '@shared/iso/furniture'
import { artName, drawThumb } from './iso/isoArt'
import { isOfficeArtReady, subscribeOfficeArt } from './iso/officeSprite'
import { stowTargets } from '@shared/iso/stowTargets'
import { decor, useDecor } from './iso/decor'
import { useSeatStatus } from './iso/seatStatus'
import { LayoutFileRow } from './LayoutFilePanel'
import { t } from '@shared/i18n'
import { itemName } from '@shared/i18n/names'

const nameOf = (itemId: string) => itemName(itemId, shopItem(itemId)?.name ?? artName(itemId))
const area = (itemId: string) => specOf(itemId).size[0] * specOf(itemId).size[1]

/** 그림은 한 번만 만든다 (카드가 다시 그려질 때마다 캔버스를 만들지 않게) */
const thumbs = new Map<string, string>()
/** 선택자가 매번 새 배열을 돌려주지 않게 */
const NO_GRID: never[] = []
const thumbOf = (itemId: string) => {
  if (!thumbs.has(itemId)) thumbs.set(itemId, drawThumb(itemId).toDataURL())
  return thumbs.get(itemId)!
}

/** PC는 오른쪽 칸 카드(불투명), 폰은 화면 아래에서 올라오는 판(진한 유리, 45절 ④) */
const PANEL =
  'glass-panel panel-opaque phone:panel-glass text-foreground shadow-(--shadow-card) phone:fixed phone:inset-x-0 phone:bottom-0 phone:z-40 phone:max-h-[55vh] phone:rounded-b-none phone:pb-[env(safe-area-inset-bottom)] phone:shadow-[0_-8px_24px_rgba(0,0,0,.18)] flex max-h-[min(78vh,720px)] w-full min-w-0 flex-col overflow-hidden rounded-(--r-card)'

export function DecorDrawer() {
  const shop = useOffice((s) => s.shop)
  const viewFloor = useOffice((s) => s.viewFloor)
  const setDecorating = useOffice((s) => s.setDecorating)
  const hold = useDecor((s) => s.hold)
  const selected = useDecor((s) => s.selected)
  const [tab, setTab] = useState<FurnitureGroup>('all')
  const [sort, setSort] = useState<'recent' | 'size'>('recent')
  const [isLeftOnly, setIsLeftOnly] = useState(false)
  // 폰이 예전 PC에 붙었으면 칸 배치를 못 한다 — 카드 대신 안내만 (데스크톱은 늘 false)
  const isPcOutdated = useMobileUi((s) => s.isPcOutdated)
  // 폰: 머리를 끌어 내리면 꾸미기를 끝낸다 — ✕는 폰에서 숨김 (12-10 폰 피드백 4번)
  const [panelEl, setPanelEl] = useState<HTMLDivElement | null>(null)
  useSheetDrag(panelEl, () => setDecorating(false), () => true)

  // 산 순서 = owned에 처음 들어간 순서 → 최근 산 것이 앞
  const cards = useMemo(() => {
    const ids = Object.keys(shop.owned)
      .filter((id) => shop.owned[id] > 0 && isGridFurniture(id))
      .reverse()
    const list = ids
      .map((id) => ({ id, owned: shop.owned[id], left: drawerCount(shop, id) }))
      .filter((c) => isInGroup(c.id, tab) && (!isLeftOnly || c.left > 0))
    return sort === 'size' ? list.sort((a, b) => area(b.id) - area(a.id)) : list
  }, [shop, tab, sort, isLeftOnly])

  if (isPcOutdated)
    return (
      <div role="region" aria-label={t('drawer.title')} className={PANEL}>
        <Bar tone="warn" text={pcUpdateText()} />
      </div>
    )

  const hasPick = Boolean(hold || selected)
  const handleDeselect = () => (hold ? decor()?.cancel() : decor()?.select(null))

  return (
    <div ref={setPanelEl} role="region" aria-label={t('drawer.title')} data-decor-sheet className={PANEL}>
      {/* 머리 (고정) — 폰은 끌어 내려 닫는 자리 */}
      <div data-sheet-drag className="flex shrink-0 flex-col gap-1 px-4 pt-3 pb-2">
        <span aria-hidden className="phone:block mx-auto mb-1 hidden h-1.5 w-10 rounded-full bg-(--fill)" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="phone:text-lg m-0 text-lg leading-[26px] font-bold">{t('v3office.drawer.head', { floor: viewFloor })}</h2>
          <Button size="icon" variant="ghost" className="glass-field phone:hidden" onClick={() => setDecorating(false)} aria-label={t('common.close')}>
            <XIcon />
          </Button>
        </div>
      </div>
      <StatusLine />
      {/* 본문 (여기만 스크롤). 폰은 들고 있는 동안 카드를 접어 지도를 넓게 */}
      <div className={cn('flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3', hold && 'phone:hidden')}>
        {/* 지도 위 서랍의 종류 고르기는 유리 묶음 (25절, 넘치면 두 줄) */}
        <Segmented<FurnitureGroup> className="flex-wrap rounded-[24px]" value={tab} onValueChange={setTab} options={FURNITURE_GROUPS.map((g) => ({ value: g.value, label: t(`drawer.group.${g.value}`) }))} />
        <div className="text-muted-foreground phone:text-base flex w-full items-center gap-2 text-xs">
          <button type="button" onClick={() => setSort(sort === 'recent' ? 'size' : 'recent')} className="phone:min-h-12 min-h-8 underline-offset-2 hover:underline">
            {sort === 'recent' ? t('drawer.sortRecent') : t('drawer.sortSize')}
          </button>
          <label className="phone:min-h-12 ml-auto flex items-center gap-1.5">
            <input type="checkbox" checked={isLeftOnly} onChange={(e) => setIsLeftOnly(e.target.checked)} className="phone:size-5" /> {t('drawer.leftOnly')}
          </label>
        </div>
        <div className="grid min-w-0 grid-cols-3 gap-2">
          {cards.map((c) => (
            <DrawerCard key={c.id} itemId={c.id} owned={c.owned} left={c.left} isHeld={hold?.itemId === c.id} />
          ))}
          {cards.length === 0 && <p className="text-muted-foreground phone:text-base col-span-full m-0 py-2 text-xs">{t('drawer.empty')}</p>}
        </div>
        <p className="text-muted-foreground phone:text-base m-0 text-xs leading-[18px]">
          {t('v3office.drawer.hint')}
          {!IS_TOUCH && (
            <>
              <br />
              {t('v3office.drawer.keys')}
            </>
          )}
        </p>
        {/* 폰: 고른 물건이 있으면 아래 줄이 도구라 전부 치우기는 본문 끝 */}
        {hasPick && (
          <div className="phone:block hidden">
            <ClearButton />
          </div>
        )}
      </div>
      {/* 아래 줄 (고정): 폰은 고른 물건 도구, 그 밖에는 고르기 취소 · 이 층 전부 치우기 */}
      {hasPick && (
        <div className="phone:flex hidden shrink-0 flex-col gap-2 border-t border-(--line) px-4 pt-2 pb-3">
          <DecorTools />
        </div>
      )}
      {/* 배치 파일 줄 (brief 11): 저장·불러오기는 이 PC 창에서만 — 폰·원격 화면에선 숨김 */}
      {!IS_REMOTE_SCREEN && (
        <div className="phone:hidden contents">
          <LayoutFileRow />
        </div>
      )}
      <div className={cn('flex shrink-0 flex-wrap justify-between gap-2 border-t border-(--line) px-4 py-3', hasPick && 'phone:hidden')}>
        <Button variant="secondary" disabled={!hasPick} onClick={handleDeselect} className="phone:flex-1">
          {t('v3office.tool.deselect')}
        </Button>
        <ClearButton />
      </div>
      <ClearDialog />
    </div>
  )
}

/** 이 층 전부 치우기… (빨간 글자 ghost — 지우기가 아니라 서랍에 넣기라서 위험 버튼은 아님) */
function ClearButton() {
  const hasGrid = useOffice((s) => (s.shop.grid ?? NO_GRID).length > 0)
  return (
    <Button variant="ghost" className="phone:flex-1 text-(--err)" onClick={() => useDecor.setState({ clearAsk: true })} disabled={!hasGrid}>
      {t('v3office.drawer.clearFloor')}
    </Button>
  )
}

function DrawerCard({ itemId, owned, left, isHeld }: { itemId: string; owned: number; left: number; isHeld: boolean }) {
  // 새 가구 그림을 다 읽기 전에는 썸네일 자리를 비워 둔다 (예전 코드 그림이 잠깐 보였다 바뀌지 않게)
  const isArtReady = useSyncExternalStore(subscribeOfficeArt, isOfficeArtReady)
  const [w, d] = specOf(itemId).size
  const isAllPlaced = left <= 0
  // 남은 게 없으면 놓인 자리를 깜빡여 보여 준다
  const handleClick = () => (isAllPlaced ? decor()?.flash(itemId) : decor()?.take(itemId))
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isHeld}
      className={cn(
        'phone:text-base flex min-w-0 flex-col items-center gap-1 rounded-(--r-in) bg-(--surface-2) p-2 text-center text-xs leading-[18px] hover:bg-(--fill)',
        isAllPlaced && 'opacity-60',
        isHeld && 'shadow-[inset_0_0_0_2px_var(--primary)]',
      )}
    >
      {isArtReady ? <img src={thumbOf(itemId)} alt="" className="phone:h-9 h-12 max-w-full object-contain [image-rendering:pixelated]" /> : <span aria-hidden className="phone:h-9 block h-12" />}
      <b title={nameOf(itemId)} className={cn('line-clamp-2 w-full font-semibold [overflow-wrap:anywhere]', isHeld && 'text-primary')}>{nameOf(itemId)}</b>
      {/* 한 칸이 60px 남짓이라 크기와 남은 개수를 한 줄에 두면 개수가 늘 잘렸다 — 줄을 나누고 개수는 줄바꿈해 다 보인다 */}
      <span className="text-muted-foreground w-full truncate">{t('drawer.cells', { w, d })}</span>
      <span className="text-muted-foreground w-full [overflow-wrap:anywhere]">{isAllPlaced ? t('drawer.allPlaced') : t('drawer.leftOf', { left, owned })}</span>
    </button>
  )
}

/**
 * 고른 물건 도구 4개 — 순서 고정: 옮기기 → 돌리기 → 서랍에 넣기 → 놓기.
 * 놓인 물건을 고른 상태: 옮기기(집어 들기) · 돌리기 · 서랍에 넣기 · 놓기(고르기 끝).
 * 들고 있는 상태: 옮기기는 지금 하는 중(눌린 모양) · 돌리기 · 서랍에 넣기(꺼낸 것은 서랍으로 되돌림) · 놓기(여기에 놓기, 못 놓는 자리면 꺼짐)
 */
function ToolButtons({ isCompact = false }: { isCompact?: boolean }) {
  const shop = useOffice((s) => s.shop)
  const { hold, selected } = useDecor()
  const d = decor()
  if (!hold && !selected) return null
  const canAgain = hold && !hold.uid && drawerCount(shop, hold.itemId) > 1
  const cls = cn('phone:min-h-12 phone:flex-1 min-h-10', isCompact && 'px-3')
  return (
    <>
      <Button variant="secondary" className={cls} disabled={Boolean(hold)} aria-pressed={Boolean(hold)} onClick={() => selected && d?.pickUp(selected.uid)}>
        <MoveIcon /> {t('v3office.tool.move')}
      </Button>
      <Button variant="secondary" className={cls} onClick={() => d?.rotate()}>
        <RotateCwIcon /> {t('v3office.tool.rotate')}
      </Button>
      <Button variant="secondary" className={cls} onClick={() => d?.stow()}>
        <ArchiveIcon /> {t('v3office.tool.stow')}
      </Button>
      <Button className={cls} disabled={hold ? !hold.ok : false} onClick={() => (hold ? d?.confirm() : d?.select(null))}>
        <CheckIcon /> {t('v3office.tool.place')}
      </Button>
      {isCompact && (
        <Button variant="ghost" className={cls} onClick={() => (hold ? d?.cancel() : d?.select(null))}>
          <XIcon /> {t('common.cancel')}
        </Button>
      )}
      {canAgain && (
        <Button variant="secondary" className={cls} disabled={!hold.ok} onClick={() => d?.confirm(true)}>
          <PlusIcon /> {t('drawer.another')}
        </Button>
      )}
    </>
  )
}

/** 폰 서랍 아래 고정 줄: '고른 물건: 이름' + 고르기 취소, 그 아래 도구 */
function DecorTools() {
  const { hold, selected } = useDecor()
  const item = hold?.itemId ?? selected?.itemId
  if (!item) return null
  const name = nameOf(item)
  return (
    <div role="toolbar" aria-label={t('v3office.tool.label', { name })} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <b className="min-w-0 truncate text-base">{t('v3office.tool.picked', { name })}</b>
        <Button variant="ghost" className="min-h-12" onClick={() => (hold ? decor()?.cancel() : decor()?.select(null))}>
          {t('v3office.tool.deselect')}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <ToolButtons />
      </div>
    </div>
  )
}

/** PC: 지도 위 아래쪽 가운데 떠 있는 도구 막대 (유리). 폰에서는 서랍 아래 줄이 같은 일을 한다 */
export function DecorToolBar() {
  const { hold, selected, message } = useDecor()
  const item = hold?.itemId ?? selected?.itemId
  if (!item) return null
  const name = nameOf(item)
  const note = message ?? hold?.reason ?? null
  return (
    <div className="phone:hidden pointer-events-none absolute right-16 bottom-3 left-3 z-10 flex flex-col items-center gap-1.5">
      {note && (
        <span role="status" className={cn('glass rounded-(--r-pill) px-3 py-1 text-xs font-semibold', hold && !hold.ok ? 'text-(--err)' : 'text-foreground')}>
          {note}
        </span>
      )}
      <div role="toolbar" aria-label={t('v3office.tool.label', { name })} className="glass glass-strong pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-(--r-pill) p-1.5">
        <span className="text-muted-foreground hidden max-w-32 truncate px-1.5 text-xs font-bold @min-[900px]/page:inline">{name}</span>
        {/* 떠 있는 유리 막대 위 버튼은 흐림 없는 유리 질감(plate, 86절 B1) */}
        <LayerProvider value="plate">
          <ToolButtons isCompact />
        </LayerProvider>
      </div>
    </div>
  )
}

/** 서랍 맨 위 한 줄 안내: 자리 모자람 확인 · 막힌 이유 · 치운 뒤 되돌리기 · 자리 모자람 · 기본 자리 */
function StatusLine() {
  const { hold, selected, stowAsk, message, autoSeats, undo } = useDecor()
  const seatShort = useSeatStatus((s) => (s.isAutoOff ? s.short : 0))
  const d = decor()

  if (stowAsk)
    return (
      <Bar tone="warn" text={t('drawer.stowAsk', { short: stowAsk.short })}>
        <Button onClick={() => d?.stow(true)}>{t('drawer.stow')}</Button>
        <Button variant="secondary" onClick={() => useDecor.setState({ stowAsk: null })}>
          {t('common.cancel')}
        </Button>
      </Bar>
    )
  // 들고 있거나 고른 동안: 막힌 이유·안내 한 줄 (PC는 지도 위 막대에도 같은 글)
  if (hold) return <Bar tone={hold.ok ? 'ok' : 'bad'} title={nameOf(hold.itemId)} text={message ?? hold.reason ?? (IS_TOUCH ? t('drawer.hintTouch') : t('drawer.hintDesktop'))} />
  if (selected) return <Bar tone="ok" title={nameOf(selected.itemId)} text={message ?? (IS_TOUCH ? t('drawer.selectedHintTouch') : t('drawer.selectedHintDesktop'))} />
  if (message) return <Bar tone="bad" text={message} />
  if (undo)
    return (
      <Bar tone="ok" text={t('drawer.stowed', { n: undo.length }) + (seatShort > 0 ? t('drawer.stowedShort', { n: seatShort }) : '')}>
        <Button variant="secondary" onClick={() => d?.undoClear()}>
          <RotateCcwIcon /> {t('drawer.undo')}
        </Button>
      </Bar>
    )
  if (seatShort > 0) return <Bar tone="warn" text={t('drawer.seatShort', { n: seatShort })} />
  if (autoSeats > 0) return <Bar tone="warn" text={t('drawer.autoSeats', { n: autoSeats })} />
  return null
}

/** 종류 묶음: 책상·의자 / 레벨 전용 / 소품 / 가구 (서랍 칩과 같은 이름) */
function groupOf(itemId: string): FurnitureGroup {
  if (isInGroup(itemId, 'seat')) return 'seat'
  if (isInGroup(itemId, 'level')) return 'level'
  if (isInGroup(itemId, 'prop')) return 'prop'
  return 'furniture'
}

function breakdown(items: readonly GridItem[]): { group: FurnitureGroup; n: number }[] {
  const by = new Map<FurnitureGroup, number>()
  for (const it of items) by.set(groupOf(it.itemId), (by.get(groupOf(it.itemId)) ?? 0) + 1)
  return FURNITURE_GROUPS.filter((g) => by.has(g.value)).map((g) => ({ group: g.value, n: by.get(g.value)! }))
}

/** 전부 치우기 확인 창 (앱 안 창): 범위·직원 자리 남기기 · 들어가는 것(종류별 합 = 모두 n개)·남는 것·없어지지 않음 */
function ClearDialog() {
  const isOpen = useDecor((s) => s.clearAsk)
  const grid = useOffice((s) => s.shop.grid ?? NO_GRID)
  const viewFloor = useOffice((s) => s.viewFloor)
  const [scope, setScope] = useState<'floor' | 'all'>('floor')
  const [keepSeats, setKeepSeats] = useState(true)
  const targets = stowTargets(grid, scope === 'floor' ? viewFloor : null, keepSeats)
  const parts = breakdown(targets)
  const count = targets.length
  const close = () => useDecor.setState({ clearAsk: false })
  const row = 'flex flex-col gap-0.5 rounded-(--r-in) bg-(--surface-2) p-3'
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent isConfirm>
        <DialogHeader>
          <DialogTitle>{scope === 'floor' ? t('v3office.clear.titleFloor', { floor: viewFloor }) : t('v3office.clear.titleAll')}</DialogTitle>
          <DialogDescription>{t('v3office.clear.desc', { n: count })}</DialogDescription>
        </DialogHeader>
        <fieldset className="phone:text-base flex flex-col gap-1.5 text-sm">
          <legend className="text-muted-foreground mb-1 text-xs font-bold">{t('v3office.clear.scope')}</legend>
          <label className="phone:min-h-12 flex min-h-8 items-center gap-2">
            <input type="radio" name="clear-scope" checked={scope === 'floor'} onChange={() => setScope('floor')} /> {t('drawer.scopeFloor', { floor: viewFloor })}
          </label>
          <label className="phone:min-h-12 flex min-h-8 items-center gap-2">
            <input type="radio" name="clear-scope" checked={scope === 'all'} onChange={() => setScope('all')} /> {t('drawer.scopeAll')}
          </label>
          <label className="phone:min-h-12 flex min-h-8 items-center gap-2 pt-1">
            <input type="checkbox" checked={keepSeats} onChange={(e) => setKeepSeats(e.target.checked)} /> {t('drawer.keepSeats')}
          </label>
        </fieldset>
        <ul className="phone:text-base m-0 flex list-none flex-col gap-2 p-0 text-[13px] leading-5">
          <li className={row}>
            <b className="text-sm">{count > 0 ? t('v3office.clear.goes', { n: count }) : t('drawer.clearNone')}</b>
            {parts.length > 0 && (
              <span className="text-muted-foreground">
                {parts.map((p) => t('v3office.clear.part', { name: t(`drawer.group.${p.group}`), n: p.n })).join(' + ')}
                {parts.length > 1 && ` = ${count}`}
              </span>
            )}
          </li>
          <li className={row}>
            <b className="text-sm">{t('v3office.clear.stays')}</b>
            <span className="text-muted-foreground">{keepSeats ? t('v3office.clear.staysSeats') : t('v3office.clear.staysNoSeats')}</span>
          </li>
          <li className={row}>
            <b className="text-sm">{t('v3office.clear.kept')}</b>
            <span className="text-muted-foreground">{t('v3office.clear.keptDesc')}</span>
          </li>
        </ul>
        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button disabled={count === 0} onClick={() => decor()?.clearAll(scope, keepSeats)}>
            {t('v3office.clear.do', { n: count })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const TONE = { ok: 'text-(--ok)', bad: 'text-(--err)', warn: 'text-(--wait)' } as const

function Bar({ tone, title, text, children }: { tone: keyof typeof TONE; title?: string; text: string; children?: React.ReactNode }) {
  return (
    <div role="status" className="mx-4 mb-2 flex shrink-0 flex-col gap-2 rounded-(--r-in) bg-(--surface-2) p-3">
      <p className="phone:text-base m-0 text-xs leading-[18px]">
        {title && <span className="mr-1.5 font-semibold">{title}</span>}
        <span className={TONE[tone]}>{text}</span>
      </p>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
