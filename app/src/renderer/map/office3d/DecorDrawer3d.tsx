// 3D 사무실 꾸미기 서랍 — 아래쪽에 떠서 가구·바깥·방 짓기·벽과 바닥을 고른다. 고른 것은 사무실에서 자리를 눌러 놓는다
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { PencilIcon, SquareDashedIcon, StarIcon, Undo2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { coinText } from '@/features/shop/coin'
import { useSimpleView } from '@/features/simpleView'
import { SWATCH } from '@/features/shop/items'
import { cn } from '@/lib/utils'
import { IS_TOUCH } from '@/shell'
import { useOffice } from '@/store'
import { isInSeason, priceOf, SHOP_ITEMS, shopItem } from '@shared/economy'
import { BUILD_KINDS, EXTRAS_3D, extra3d, INDOOR_CATS, GRADE_PRICE, gradeCost, isPlaceable3d, LAND_MAX, LAND_PRICES, ownedOf, ROOM_MAX, ROOM_MIN, ROOM_NAME_MAX, ROOM_PRICE, roomCost, YARD_CATS, type BuildKind, type Cat3d, type Finish3d } from '@shared/office3d'
import { t, type TKey } from '@shared/i18n'
import { fitsPass, PASS_SIZE, passesLeft } from '@shared/office3dStarts'
import { workOf } from '@shared/office3dWorks'
import { countStars, fameOf, lostGrades, roomKey, starsOf, WANTS, type No3d } from './build3d'
import { catOf, modelRefOf, wantOf } from './catalog3d'
import { buyLand, copyRoom, hasMoved, holdThing, leftOf, nameOf, refundHidden, renameRoom, restoreBase, stowThing, turnHold, undo, upgradeRoom, useDecor3d, wreckRoom, type DecorTab } from './decor3d'
import type { Plan3d, Room3d } from './plan3d'
import type { Office3dScene } from './scene3d'
import { PrintCards } from './Prints3d'
import { useWorksNow, WorkLeft } from './shown3d'

type SceneRef = RefObject<Office3dScene | null>
type Cat = Cat3d | 'mine'
const TABS: readonly DecorTab[] = ['in', 'out', 'room', 'finish']
export const ROOM_LABEL: Record<BuildKind, TKey> = { lounge: 'v3office.d3.room.lounge', cafe: 'v3office.d3.room.cafe', play: 'v3office.d3.room.play', archive: 'v3office.d3.room.archive', gym: 'd3.room.gym', garden: 'd3.room.garden', lab: 'd3.room.lab', studio: 'd3.room.studio', nap: 'd3.room.nap', free: 'd3.room.free' }
/** 방 종류를 보여 주는 모형 */
const ROOM_MODEL: Partial<Record<BuildKind, string>> = { lounge: 'sofa', cafe: 'coffee', play: 'pingpong', archive: 'shelf', gym: 'gymBike', garden: 'smallFountain', lab: 'printer3d', studio: 'piano', nap: 'sleepPod' }

export const tierName = (tier: number) => t(`d3.tier.${tier as 0 | 1 | 2 | 3 | 4}`)
export const noText = (no: No3d) => t(`d3.no.${no}`, { n: no === 'small' ? ROOM_MIN : ROOM_MAX })

const CARD = 'glass-field flex h-auto w-28 shrink-0 cursor-pointer flex-col items-stretch gap-1 rounded-(--r-in) p-2 text-left text-xs leading-4 font-normal whitespace-normal text-foreground'

/** 한 번 그린 물건 그림은 앱을 끌 때까지 다시 쓴다 */
const pictures = new Map<string, string>()
/** 카드가 보일 때 하나씩 그린다 — 한꺼번에 그리면 화면이 멈춘다 */
const queue: (() => void)[] = []
let isDrawing = false
function drawNext() {
  const job = queue.shift()
  isDrawing = !!job
  if (!job) return
  job()
  requestAnimationFrame(drawNext)
}

function Picture({ model, sceneRef }: { model: string; sceneRef: SceneRef }) {
  const [src, setSrc] = useState(pictures.get(model))
  useEffect(() => {
    const known = pictures.get(model)
    setSrc(known)
    if (known) return
    let isGone = false
    queue.push(() => {
      if (isGone || !sceneRef.current) return
      const url = pictures.get(model) ?? sceneRef.current.thumb(JSON.parse(model))
      pictures.set(model, url)
      setSrc(url)
    })
    if (!isDrawing) drawNext()
    return () => {
      isGone = true
    }
  }, [model, sceneRef])
  return <span className="flex h-16 items-center justify-center">{src && <img src={src} alt="" draggable={false} className="size-16 object-contain" />}</span>
}

function ItemCard({ itemId, left, tier, isHeld, sceneRef }: { itemId: string; left: number; tier: number; isHeld: boolean; sceneRef: SceneRef }) {
  const level = useOffice((s) => s.company.level)
  const funds = useOffice((s) => s.funds)
  const item = shopItem(itemId)
  const extra = extra3d(itemId)
  const price = extra?.price ?? (item ? priceOf(item) : 0)
  const minLevel = extra?.minLevel ?? item?.minLevel ?? 1
  const minTier = extra?.minTier ?? 0
  const isLocked = left === 0 && (level < minLevel || tier < minTier)
  const short = left === 0 ? price - funds : 0
  const note = left > 0 ? t('d3.left', { n: left }) : isLocked ? (tier < minTier ? t('d3.lock.tier', { name: tierName(minTier) }) : t('d3.lock', { level: minLevel })) : coinText(price)
  return (
    <Button
      variant="ghost"
      aria-pressed={isHeld}
      disabled={isLocked || short > 0}
      title={short > 0 && !isLocked ? t('d3.short', { amount: coinText(short) }) : nameOf(itemId)}
      onClick={() => holdThing(isHeld ? null : { kind: 'item', itemId, rot: 0 })}
      className={cn(CARD, isHeld && 'ring-primary ring-2', (isLocked || short > 0) && 'opacity-60')}
    >
      <Picture model={JSON.stringify(modelRefOf(itemId))} sceneRef={sceneRef} />
      <span className="truncate font-semibold">{nameOf(itemId)}</span>
      <span className={cn('truncate tabular-nums', left > 0 ? 'text-primary' : 'text-muted-foreground')}>{note}</span>
    </Button>
  )
}

function Items({ isYard, cat, plan, sceneRef }: { isYard: boolean; cat: Cat; plan: Plan3d; sceneRef: SceneRef }) {
  const shop = useOffice((s) => s.shop)
  const doc = useOffice((s) => s.office3d)
  const hold = useDecor3d((s) => s.hold)
  const list = useMemo(() => {
    if (!doc) return []
    const isSold = (id: string) => {
      const item = shopItem(id)
      return item?.category === 'furniture' && isInSeason(item)
    }
    const ids = [...EXTRAS_3D.map((e) => e.id), ...new Set([...SHOP_ITEMS.map((i) => i.id), ...Object.keys(shop.owned)])].filter((id) => isPlaceable3d(id) && modelRefOf(id))
    return ids
      .filter((id) => (cat === 'mine' ? ownedOf(doc, shop, id) > 0 : (extra3d(id)?.isYard ?? false) === isYard && catOf(id) === cat))
      .map((id) => ({ id, left: leftOf(doc, shop, plan, id) }))
      .filter(({ id, left }) => left > 0 || (cat !== 'mine' && (extra3d(id) ? !extra3d(id)?.from : isSold(id))))
      .sort((a, b) => Number(b.left > 0) - Number(a.left > 0))
  }, [doc, shop, plan, cat, isYard])
  const tier = useMemo(() => (doc ? fameOf(plan, doc, wantOf).tier : 0), [plan, doc])
  if (!list.length) return <p className="text-muted-foreground px-1 py-8 text-sm">{t('d3.empty')}</p>
  return list.map(({ id, left }) => <ItemCard key={id} itemId={id} left={left} tier={tier} isHeld={hold?.kind === 'item' && hold.itemId === id} sceneRef={sceneRef} />)
}

function Rooms({ sceneRef }: { sceneRef: SceneRef }) {
  const hold = useDecor3d((s) => s.hold)
  const doc = useOffice((s) => s.office3d)
  const funds = useOffice((s) => s.funds)
  const hasPass = (kind: BuildKind) => !!doc && passesLeft(doc, kind) > 0
  const land = doc?.land ?? 0
  const nextLand = land < LAND_MAX ? ((land + 1) as 1 | 2 | 3) : null
  const landPrice = LAND_PRICES[land] ?? 0
  const now = useWorksNow()
  const landWork = doc && workOf(doc, `land:${land}`, now)
  return (
    <>
      {BUILD_KINDS.map((kind) => {
        const isHeld = hold?.kind === 'room' && hold.room === kind
        return (
          <Button key={kind} variant="ghost" aria-pressed={isHeld} onClick={() => holdThing(isHeld ? null : { kind: 'room', room: kind })} className={cn(CARD, 'w-36', isHeld && 'ring-primary ring-2')}>
            {ROOM_MODEL[kind] ? (
              <Picture model={JSON.stringify([ROOM_MODEL[kind]])} sceneRef={sceneRef} />
            ) : (
              <span className="flex h-16 items-center justify-center">
                <SquareDashedIcon aria-hidden className="text-muted-foreground size-9 stroke-1" />
              </span>
            )}
            <span className="truncate font-semibold">{t(ROOM_LABEL[kind])}</span>
            <span className="text-muted-foreground tabular-nums">{hasPass(kind) ? t('d3.start.passUse') : t('d3.room.per', { amount: coinText(ROOM_PRICE[kind]) })}</span>
          </Button>
        )
      })}
      <div className="glass-field flex w-60 shrink-0 flex-col justify-between gap-2 rounded-(--r-in) p-3 text-xs leading-4">
        <div>
          <p className="font-semibold">{nextLand ? t('d3.land.next', { name: t(`d3.land.${nextLand}`) }) : t('d3.land.3')}</p>
          <p className="text-muted-foreground mt-1">{t(nextLand ? `d3.land.info${nextLand}` : 'd3.land.all')}</p>
        </div>
        {landWork ? <WorkLeft work={landWork} className="text-(--wait)" /> : nextLand && (
          <Button variant="secondary" size="sm" disabled={funds < landPrice} title={funds < landPrice ? t('d3.short', { amount: coinText(landPrice - funds) }) : undefined} onClick={buyLand}>
            {t('d3.land.buy', { amount: coinText(landPrice) })}
          </Button>
        )}
      </div>
    </>
  )
}

function Finishes({ slot }: { slot: keyof Finish3d }) {
  const owned = useOffice((s) => s.shop.owned)
  const level = useOffice((s) => s.company.level)
  const funds = useOffice((s) => s.funds)
  const hold = useDecor3d((s) => s.hold)
  const list = SHOP_ITEMS.filter((i) => i.category === (slot === 'wall' ? 'wallpaper' : 'floor') && (owned[i.id] || isInSeason(i)))
  const isHeld = (itemId: string | null) => hold?.kind === 'finish' && hold.slot === slot && hold.itemId === itemId
  const card = (itemId: string | null, name: string, note: string, why?: string) => (
    <Button key={itemId ?? 'base'} variant="ghost" aria-pressed={isHeld(itemId)} disabled={!!why} title={why ?? name} onClick={() => holdThing(isHeld(itemId) ? null : { kind: 'finish', slot, itemId })} className={cn(CARD, isHeld(itemId) && 'ring-primary ring-2', why && 'opacity-60')}>
      <span className="block h-16 rounded-(--r-in) bg-(--surface-2)" style={itemId ? { background: SWATCH[itemId] } : undefined} />
      <span className="truncate font-semibold">{name}</span>
      <span className="text-muted-foreground truncate tabular-nums">{note}</span>
    </Button>
  )
  return [
    card(null, t('d3.finish.base'), t('d3.basic')),
    ...list.map((i) => {
      if (owned[i.id]) return card(i.id, nameOf(i.id), t('d3.owned'))
      const short = priceOf(i) - funds
      if (level < i.minLevel) return card(i.id, nameOf(i.id), t('d3.lock', { level: i.minLevel }), t('d3.lock', { level: i.minLevel }))
      return card(i.id, nameOf(i.id), coinText(priceOf(i)), short > 0 ? t('d3.short', { amount: coinText(short) }) : undefined)
    }),
  ]
}

function hintOf(tab: DecorTab, floor: number | null): TKey {
  if (tab === 'room') return floor === null ? 'd3.hint.outside' : 'd3.hint.room'
  if (tab === 'finish') return floor === null ? 'd3.hint.outside' : 'd3.hint.finish'
  if (tab === 'out' && floor !== null && floor > 1) return 'd3.hint.upper'
  return 'd3.hint.pick'
}

export function DecorDrawer3d({ plan, basePlan, floor, hiddenCount, sceneRef, onClose }: { plan: Plan3d; basePlan: Plan3d; floor: number | null; hiddenCount: number; sceneRef: SceneRef; onClose: () => void }) {
  const { tab, hold, no, rect, history } = useDecor3d()
  const doc = useOffice((s) => s.office3d)
  const [cats, setCats] = useState<{ in: Cat; out: Cat }>({ in: 'rest', out: 'tree' })
  const [slot, setSlot] = useState<keyof Finish3d>('wall')
  const [isPrints, setIsPrints] = useState(false)
  const isSimple = useSimpleView()
  const lostCount = doc ? lostGrades(plan, doc).length : 0
  const isItems = tab === 'in' || tab === 'out'
  const isPassing = hold?.kind === 'room' && !!doc && passesLeft(doc, hold.room) > 0
  const isFree = isPassing && rect !== null && fitsPass([...rect])
  const size = rect && hold?.kind === 'room' ? [t('d3.room.size', { w: rect[2] - rect[0], d: rect[3] - rect[1], amount: isFree ? t('d3.start.passUse') : coinText(roomCost({ kind: hold.room, r: [...rect] })) }), ...(isPassing && !isFree ? [t('d3.start.passSize', { w: PASS_SIZE[0], d: PASS_SIZE[1] })] : [])].join(' · ') : null
  const resizing = hold?.kind === 'resize' ? doc?.rooms.find((r) => r.id === hold.id) : undefined
  const change = resizing && rect ? roomCost({ kind: resizing.kind, r: [...rect] }) - roomCost(resizing) : 0
  const resizeHint = resizing && (rect ? t(change < 0 ? 'd3.resize.back' : 'd3.room.size', { w: rect[2] - rect[0], d: rect[3] - rect[1], amount: coinText(Math.abs(change)) }) : t('d3.hint.resize'))
  const hint = no ? noText(no) : hold?.kind === 'print' || (tab === 'room' && isPrints && !isSimple && !hold) ? t(floor === null ? 'd3.hint.outside' : 'd3.print.hint') : (resizeHint ?? size ?? t(hold && 'rot' in hold ? (IS_TOUCH ? 'd3.hint.itemTouch' : 'd3.hint.item') : hintOf(tab, floor)))
  // 손가락으로 쓰는 기기에서는 놓을 자리가 보이게 든 동안 서랍을 한 줄로 접는다
  const isFolded = IS_TOUCH && hold !== null
  return (
    <section data-hud aria-label={t('d3.decor.title')} className={cn('glass-panel panel-glass absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-[1080px] flex-col gap-2 overflow-hidden rounded-(--r-card) p-4 phone:inset-x-2 phone:bottom-[max(8px,env(safe-area-inset-bottom,0px))] phone:gap-2', !isFolded && 'short:top-2 short:left-auto short:w-[56%] short:overflow-y-auto short:*:shrink-0')}>
      {/* 폰·좁은 칸: 단추가 줄을 넘기지 않게 되돌리기와 닫기를 제목 줄에 둔다 (12-30 대표) */}
      {!isFolded && (
        <header className="phone:flex hidden items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{t('d3.decor.title')}</h2>
          <Button variant="secondary" size="icon" disabled={!history.length} aria-label={t('d3.decor.undo')} title={t('d3.decor.undo')} onClick={undo}>
            <Undo2Icon />
          </Button>
          <Button variant="secondary" size="icon" aria-label={t('d3.decor.done')} title={t('d3.decor.done')} onClick={onClose}>
            <XIcon />
          </Button>
        </header>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!isFolded && (
          <Segmented
            size="sm"
            aria-label={t('d3.decor.tabs')}
            value={tab}
            onValueChange={(v) => {
              holdThing(null)
              useDecor3d.setState({ tab: v })
            }}
            options={TABS.map((value) => ({ value, label: t(`d3.tab.${value}`) }))}
          />
        )}
        <p role="status" className={cn('min-w-0 flex-1 truncate text-xs portrait:order-first portrait:basis-full portrait:text-[13px] portrait:whitespace-normal', !isFolded && 'short:hidden', no ? 'text-(--err) font-semibold' : 'text-muted-foreground')}>
          {hint}
        </p>
        {IS_TOUCH && hold && 'rot' in hold && (
          <>
            <Button variant="secondary" size="sm" onClick={turnHold}>
              {t('d3.act.turn')}
            </Button>
            <Button size="sm" disabled={no !== null} onClick={() => sceneRef.current?.placeHere()}>
              {t('d3.act.place')}
            </Button>
          </>
        )}
        {hold && (
          <Button variant="secondary" size="sm" onClick={() => holdThing(null)}>
            {t('d3.act.stop')}
          </Button>
        )}
        {!isFolded && tab === 'out' && doc && hasMoved(doc, 'yard') && (
          <Button variant="secondary" size="sm" onClick={() => restoreBase('yard')}>
            {t('d3.finish.base')}
          </Button>
        )}
        {!isFolded && (
          <>
            <Button variant="secondary" size="sm" disabled={!history.length} aria-label={t('d3.decor.undo')} className="short:size-11 short:p-0 phone:hidden" onClick={undo}>
              <Undo2Icon /> <span className="short:hidden">{t('d3.decor.undo')}</span>
            </Button>
            <Button size="sm" className="phone:hidden" onClick={onClose}>
              {t('d3.decor.done')}
            </Button>
          </>
        )}
      </div>
      {!isFolded && (hiddenCount > 0 || lostCount > 0) && (
        <p className="flex items-center gap-2 text-xs">
          {hiddenCount > 0 && t('d3.hidden', { n: hiddenCount })} {lostCount > 0 && t('d3.grade.lost', { n: lostCount })}
          <Button variant="ghost" size="sm" onClick={() => refundHidden(basePlan)}>
            {t('d3.hidden.back')}
          </Button>
        </p>
      )}
      {!isFolded && isItems && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['mine', ...(tab === 'in' ? INDOOR_CATS : YARD_CATS)] as Cat[]).map((c) => (
            <Chip key={c} className="min-h-8 px-3 text-xs" selected={cats[tab] === c} onClick={() => setCats((v) => ({ ...v, [tab]: c }))}>
              {t(`d3.cat.${c}`)}
            </Chip>
          ))}
        </div>
      )}
      {!isFolded && tab === 'room' && !isSimple && (
        <div className="flex gap-1.5">
          {([false, true] as const).map((v) => (
            <Chip
              key={String(v)}
              className="min-h-8 px-3 text-xs"
              selected={isPrints === v}
              onClick={() => {
                holdThing(null)
                setIsPrints(v)
              }}
            >
              {t(v ? 'd3.print.tab.mine' : 'd3.print.tab.new')}
            </Chip>
          ))}
        </div>
      )}
      {!isFolded && tab === 'finish' && (
        <div className="flex gap-1.5">
          {(['wall', 'floor'] as const).map((s) => (
            <Chip
              key={s}
              className="min-h-8 px-3 text-xs"
              selected={slot === s}
              onClick={() => {
                holdThing(null)
                setSlot(s)
              }}
            >
              {t(`d3.${s}`)}
            </Chip>
          ))}
        </div>
      )}
      <div className={cn('-mx-4 flex min-h-[124px] gap-2 overflow-x-auto px-4 pt-0.5 pb-1', isFolded && 'hidden')}>
        {isItems && <Items key={tab + cats[tab]} isYard={tab === 'out'} cat={cats[tab]} plan={plan} sceneRef={sceneRef} />}
        {tab === 'room' && (isPrints && !isSimple ? <PrintCards sceneRef={sceneRef} card={CARD} /> : <Rooms sceneRef={sceneRef} />)}
        {tab === 'finish' && <Finishes slot={slot} />}
      </div>
    </section>
  )
}

/** 고른 물건·방 위에 뜨는 작은 메뉴. 자리는 placeTags가 맞춘다 */
export function PickedMenu({ plan, floor, nameOfRoom, sceneRef }: { plan: Plan3d; floor: number | null; nameOfRoom: (r: Room3d) => string; sceneRef: SceneRef }) {
  const selected = useDecor3d((s) => s.selected)
  const doc = useOffice((s) => s.office3d)
  if (!selected || !doc) return null
  const room = selected.startsWith('room:') && floor !== null ? plan.floors[floor - 1]?.rooms.find((r) => `room:${r.id}` === selected) : undefined
  return (
    <div data-tag="picked:" data-rank={-1} className="glass-panel panel-glass pointer-events-auto absolute top-0 left-0 flex items-center gap-1 rounded-(--r-in) p-1.5 text-xs">
      {room && floor !== null ? <RoomMenu room={room} floor={floor} plan={plan} name={nameOfRoom(room)} /> : <ThingMenu id={selected} sceneRef={sceneRef} />}
      <Button variant="ghost" size="icon" className="size-8" aria-label={t('d3.close')} title={t('d3.close')} onClick={() => useDecor3d.setState({ selected: null })}>
        <XIcon />
      </Button>
    </div>
  )
}

function ThingMenu({ id, sceneRef }: { id: string; sceneRef: SceneRef }) {
  const doc = useOffice((s) => s.office3d)
  const item = doc?.items.find((i) => i.uid === id)
  const lift = (turn: 0 | 1) => {
    const m = sceneRef.current?.movableOf(id)
    if (m) holdThing({ kind: 'move', key: id, itemId: m.itemId, ref: m.ref, isFlat: m.isFlat, rot: ((m.spot.rot + turn) % 4) as 0 | 1 | 2 | 3 })
  }
  return (
    <>
      {item && <b className="max-w-40 truncate px-2">{nameOf(item.itemId)}</b>}
      <Button variant="secondary" size="sm" onClick={() => lift(0)}>
        {t('d3.act.move')}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => sceneRef.current?.turnInPlace(id)}>
        {t('d3.act.turn')}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => stowThing(id)}>
        {t('d3.act.stow')}
      </Button>
    </>
  )
}

function RoomMenu({ room, floor, plan, name }: { room: Room3d; floor: number; plan: Plan3d; name: string }) {
  const doc = useOffice((s) => s.office3d)
  const now = useWorksNow()
  const isSimple = useSimpleView()
  if (!doc) return null
  const stars = starsOf(floor, room, doc, wantOf)
  const built = doc.rooms.find((r) => r.id === room.id)
  const key = roomKey(floor, room)
  const grade = doc.grades[key]
  const gradeWork = workOf(doc, `grade:${key}`, now)
  const isFull = countStars(stars) === WANTS.length
  const nextGrade = grade ? 3 : 2
  return (
    <div className="flex max-w-72 flex-col gap-1.5 p-1">
      <div className="flex items-center gap-1.5 font-semibold">
        <RoomName key={key} id={key} name={name} /> <Stars n={countStars(stars)} />
        {grade && <span className="text-(--wait) shrink-0">{t('d3.grade', { n: grade })}</span>}
      </div>
      <ul className="text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5">
        {WANTS.map((w) => (
          <li key={w} className={cn(stars[w] && 'text-foreground font-semibold')}>
            <span aria-hidden>{stars[w] ? '★' : '☆'}</span> {t(`d3.star.${w}`)}
          </li>
        ))}
      </ul>
      {(grade === 3 || !isFull) && <p className="text-muted-foreground">{t(grade === 3 ? 'd3.grade.max' : 'd3.grade.need')}</p>}
      <div className="flex flex-wrap gap-1 empty:hidden">
        {gradeWork && <WorkLeft work={gradeWork} className="text-(--wait)" />}
        {isFull && grade !== 3 && !gradeWork && (
          <Button size="sm" onClick={() => upgradeRoom(key)}>
            {t('d3.grade.up', { n: nextGrade, amount: coinText(GRADE_PRICE[nextGrade]) })}
          </Button>
        )}
        {hasMoved(doc, key) && (
          <Button variant="secondary" size="sm" onClick={() => restoreBase(key)}>
            {t('d3.finish.base')}
          </Button>
        )}
        {!isSimple && !room.site && !room.isOpen && (
          <Button variant="secondary" size="sm" onClick={() => void copyRoom(room, floor, key, name)}>
            {t('d3.act.copy')}
          </Button>
        )}
        {built && !room.site && (
          <Button variant="secondary" size="sm" onClick={() => holdThing({ kind: 'resize', id: built.id })}>
            {t('d3.act.resize')}
          </Button>
        )}
        {built && (
          <Button variant="secondary" size="sm" onClick={() => wreckRoom(room.id, plan)}>
            {t('d3.act.wreck.back', { amount: coinText(roomCost(built) + gradeCost(grade)) })}
          </Button>
        )}
      </div>
    </div>
  )
}

/** 방 이름. 연필을 누르면 그 자리에서 고친다 */
function RoomName({ id, name }: { id: string; name: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  if (draft === null) {
    return (
      <>
        <span className="truncate">{name}</span>
        <Button variant="ghost" size="icon" className="size-7 [&_svg]:size-3.5" aria-label={t('d3.act.rename')} title={t('d3.act.rename')} onClick={() => setDraft(name)}>
          <PencilIcon />
        </Button>
      </>
    )
  }
  const done = () => {
    if (draft.trim() !== name) renameRoom(id, draft)
    setDraft(null)
  }
  return (
    <Input
      autoFocus
      value={draft}
      maxLength={ROOM_NAME_MAX}
      aria-label={t('d3.act.rename')}
      className="h-8 w-44 text-xs"
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        // 사무실의 R(돌리기)·Esc(그만두기)가 함께 눌리지 않게
        e.stopPropagation()
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) done()
        else if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

export function Stars({ n, isRoom = true }: { n: number; isRoom?: boolean }) {
  return (
    <span role="img" aria-label={isRoom ? t('d3.star.label', { n, max: WANTS.length }) : t('d3.stars', { n })} className="inline-flex shrink-0 items-center gap-0.5 tabular-nums">
      <StarIcon aria-hidden className="size-3 fill-current text-(--wait)" />
      {n}
    </span>
  )
}
