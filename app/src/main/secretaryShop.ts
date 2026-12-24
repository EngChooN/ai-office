// 비서의 상점·꾸미기 (plan-secretary.md 2-1 묶음 3·2-2): 살 수 있는지·가진 것인지·남는 돈을 앱이 확인한다
// 화면용 함수(applySurface·setGear·setTitle)는 안 맞는 값이면 말없이 끝나므로, 여기서 먼저 걸러 "완료"로 보이지 않게 한다.
// 카드를 만들 때는 앞 단계에서 사고 놓은 것까지 셈하고, [실행]할 때는 실제 상태로 다시 본다. electron 없음 (scripts/secretaryShop.test.mts)

import type { OfficeMethod } from '../shared/officeApiShape.ts'
import { coinLabel, drawerCount, isGridCategory, isGridFurniture, isInSeason, priceOf, SHOP_CATEGORY_LABEL, SHOP_ITEMS, shopItem, type MissionsView, type ShopCategory, type ShopItem, type ShopState } from '../shared/economy.ts'
import { t } from '../shared/i18n/index.ts'
import type { Rot } from '../shared/iso/furniture.ts'
import { isoLevelOf, roomOf } from '../shared/iso/levels.ts'
import { canPlace } from '../shared/iso/place.ts'
import type { OfficeSnapshot } from '../shared/types.ts'
import { furnitureName, simulateDecor } from './secretaryDecor.ts'

export interface Call {
  method: string
  args: unknown[]
}
type ShopSnap = Pick<OfficeSnapshot, 'shop' | 'funds' | 'company' | 'staff'>

/** 벽지·바닥을 바꾸는 구역 (상점 화면 ZONES_FOR와 같다) */
const SURFACE_ZONES = ['work', 'meeting']
const SURFACE_SLOTS = ['wallpaper', 'floor']
const GEAR_SLOTS = ['desk', 'chair']
const SHOP_METHODS = new Set<string>(['buyItem', 'applySurface', 'setGear', 'claimMission', 'setTitle', 'placeItem', 'placeGridItem'])
export const isShopMethod = (m: string) => SHOP_METHODS.has(m)

const boughtIds = (before: readonly Call[]) => before.filter((c) => c.method === 'buyItem').map((c) => String(c.args[0]))
const spentOn = (ids: readonly string[], now: Date) => ids.reduce((sum, id) => sum + ((i) => (i ? priceOf(i, now) : 0))(shopItem(id)), 0)

/** 앞 단계를 다 했다고 친 상점 상태 (산 것·놓은 것·치운 것) */
function shopAfter(shop: ShopState, before: readonly Call[]): ShopState {
  const owned = { ...shop.owned }
  for (const id of boughtIds(before)) owned[id] = (owned[id] ?? 0) + 1
  return { ...shop, owned, grid: simulateDecor(shop.grid, before) }
}

/** 놓기 검사를 통과하는 첫 빈자리 (없으면 null) — 비서가 칸을 짐작하지 않게 앱이 찾는다 */
export function freeSpot(shop: ShopState, level: number, itemId: string, floor: number): { gx: number; gy: number; rot: Rot } | null {
  if (!isGridFurniture(itemId) || !Number.isInteger(floor) || floor < 1 || floor > isoLevelOf(level).floors) return null
  const room = roomOf(level, floor)
  const state = { level, floor, items: shop.grid }
  for (const rot of [0, 3, 1, 2] as Rot[])
    for (let gy = 0; gy < room.rows; gy++) for (let gx = 0; gx < room.cols; gx++) if (canPlace(state, { itemId, gx, gy, rot }).ok) return { gx, gy, rot }
  return null
}

const spotText = (itemId: string, floor: number, s: { gx: number; gy: number; rot: Rot }) => `placeGridItem("${itemId}", ${floor}, ${s.gx}, ${s.gy}, ${s.rot})`

/** 할 수 없는 까닭 (할 수 있으면 null). planned = 카드를 만들 때 같은 카드의 앞 단계 — [실행]할 때는 이미 반영돼 있어 주지 않는다 */
export function guardShop(snap: ShopSnap, method: OfficeMethod | string, args: unknown[], planned?: readonly Call[], missions?: () => MissionsView, now = new Date()): string | null {
  const before = planned ?? []
  const [a0, a1, a2] = args
  const owns = (id: string) => Boolean(snap.shop.owned[id]) || boughtIds(before).includes(id)
  /** 가진 물건이고 종류가 맞는지 (null이면 기본으로 되돌리기) */
  const checkOwned = (id: unknown, slot: string): string | null => {
    if (id === null) return null
    const item = shopItem(String(id))
    if (!item) return t('officeMsg.shopNoItem')
    if (item.category !== slot) return t('secretary.guard.wrongKind', { name: item.name, kind: SHOP_CATEGORY_LABEL[item.category], want: SHOP_CATEGORY_LABEL[slot as ShopCategory] })
    return owns(item.id) ? null : t('secretary.guard.notOwned', { name: item.name })
  }
  switch (method) {
    case 'buyItem': {
      const item = shopItem(String(a0))
      if (!item) return t('officeMsg.shopNoItem')
      if (snap.company.level < item.minLevel) return `${item.name}: ${t('officeMsg.shopMinLevel', { level: item.minLevel })}`
      if (!isInSeason(item, now)) return `${item.name}: ${t('officeMsg.shopSeason', { season: item.season?.name ?? '' })}`
      if (!isGridCategory(item.category) && owns(item.id)) return `${item.name}: ${t('officeMsg.shopOwned')}`
      // 한 카드에서 여러 개를 사면 합계로 본다
      const short = spentOn([...boughtIds(before), item.id], now) - snap.funds
      return short > 0 ? `${item.name}: ${t('officeMsg.shopShort', { amount: coinLabel(short) })}` : null
    }
    case 'applySurface':
      if (!SURFACE_ZONES.includes(String(a0)) || !SURFACE_SLOTS.includes(String(a1)) || a2 === undefined) return t('secretary.guard.zone')
      return checkOwned(a2, String(a1))
    case 'setGear':
      if (!GEAR_SLOTS.includes(String(a1)) || a2 === undefined) return t('secretary.guard.gear')
      if (!snap.staff.some((s) => s.id === a0 && s.kind === 'hired')) return t('secretary.guard.noStaff')
      return checkOwned(a2, String(a1))
    case 'claimMission': {
      const view = missions?.()
      if (!view) return null
      const m = [...view.daily, ...view.achievements].find((x) => x.key === a0)
      return m && !m.isClaimed && m.progress >= m.target ? null : t('officeMsg.missionNotYet')
    }
    case 'setTitle': {
      const view = missions?.()
      return !view || a0 === null || view.titles?.some((x) => x.id === a0) ? null : t('secretary.guard.titleLocked')
    }
    case 'placeItem':
    case 'placeGridItem': {
      // 층을 비우고 다시 놓는 배치안은 앱이 만들어 이미 검사했다 (arrangeSteps) — 실행할 때 항목마다 다시 본다
      if (before.some((c) => c.method === 'stowAllGrid' || c.method === 'restoreGridItems')) return null
      // [실행]할 때 칸 검사는 놓기 자신이 하고 까닭을 던진다
      if (!planned && method === 'placeGridItem') return null
      const id = String(a0)
      if (!isGridFurniture(id)) return shopItem(id) ? t('secretary.guard.notFurniture') : t('officeMsg.shopNoItem')
      const shop = shopAfter(snap.shop, before)
      const earlier = before.filter((c) => c.method === 'placeItem' && c.args[0] === id).length
      if (drawerCount(shop, id) - earlier <= 0) return t('secretary.guard.notInDrawer', { name: furnitureName(id) })
      const { level } = snap.company
      if (method === 'placeItem') return freeSpot(shop, level, id, 1) ? null : t('secretary.guard.noSpace', { floor: 1 })
      const [floor, gx, gy, rot] = [Number(a1), Number(a2), Number(args[3]), Number(args[4])]
      if (floor < 1 || floor > isoLevelOf(level).floors) return t('secretary.guard.noFloor', { floors: isoLevelOf(level).floors })
      if (canPlace({ level, floor, items: shop.grid }, { itemId: id, gx, gy, rot: (rot & 3) as Rot }).ok) return null
      const spot = freeSpot(shop, level, id, floor)
      return spot ? `${t('secretary.guard.blocked')} → ${spotText(id, floor, spot)}` : t('secretary.guard.noSpace', { floor })
    }
    default:
      return null
  }
}

export interface Money {
  /** 이 단계에서 쓰는 값 (특가 반영) */
  price: number
  /** 특가로 깎인 값인지 */
  isDeal: boolean
  /** 이 단계 전·뒤에 남는 돈 (앞 단계에서 산 것까지 뺀 값) */
  from: number
  left: number
}

/** 사기 단계의 값과 남는 돈 — 사는 단계가 아니면 undefined */
export function moneyOf(funds: number, method: string, args: unknown[], before: readonly Call[] = [], now = new Date()): Money | undefined {
  const item = method === 'buyItem' ? shopItem(String(args[0])) : undefined
  if (!item) return undefined
  const price = priceOf(item, now)
  const from = funds - spentOn(boughtIds(before), now)
  return { price, isDeal: price < item.price, from, left: from - price }
}

const LIST_MAX = 40

/** 비서가 읽는 상점 목록: id·이름·값·가진 수·못 사는 까닭, floor를 주면 그 층의 놓을 자리까지 */
export function shopText(snap: ShopSnap, opts: { query?: string; category?: ShopCategory; floor?: number } = {}, now = new Date()): string {
  const { shop, funds, company } = snap
  const words = (opts.query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  const hit = (i: ShopItem) => words.every((w) => `${i.id} ${i.name} ${i.description}`.toLowerCase().includes(w))
  const found = SHOP_ITEMS.filter((i) => (!opts.category || i.category === opts.category) && hit(i))
  // 살 수 있는 것 먼저, 그 안에서 싼 것부터
  const canBuy = (i: ShopItem) => guardShop(snap, 'buyItem', [i.id], [], undefined, now) === null
  const list = found.map((i) => ({ i, ok: canBuy(i) })).sort((a, b) => Number(b.ok) - Number(a.ok) || priceOf(a.i, now) - priceOf(b.i, now))
  const floors = isoLevelOf(company.level).floors
  const lines = [`가진 돈 ${coinLabel(funds)} · 회사 Lv.${company.level} · ${floors}개 층. 산 가구는 서랍으로 간다 (놓기는 다음 단계 placeGridItem)`]
  if (opts.floor && opts.floor > floors) lines.push(`${opts.floor}층은 아직 없다 (지금 ${floors}개 층)`)
  for (const { i } of list.slice(0, LIST_MAX)) {
    const price = priceOf(i, now)
    const isGrid = isGridCategory(i.category)
    const n = isGrid ? drawerCount(shop, i.id) : (shop.owned[i.id] ?? 0)
    const no = guardShop(snap, 'buyItem', [i.id], [], undefined, now)
    const spot = isGrid && opts.floor && list.length <= 12 ? freeSpot(shop, company.level, i.id, opts.floor) : null
    lines.push(`- ${i.id} · ${i.name} · ${SHOP_CATEGORY_LABEL[i.category]} · ${coinLabel(price)}${price < i.price ? ' (오늘의 특가)' : ''}${n > 0 ? (isGrid ? ` · 서랍에 ${n}개` : ' · 가지고 있음') : ''}${no ? ` · 못 삼: ${no}` : ''}${spot ? ` · 놓을 자리 ${spotText(i.id, opts.floor!, spot)}` : ''}`)
  }
  if (list.length > LIST_MAX) lines.push(`…그 밖 ${list.length - LIST_MAX}개 (낱말·종류로 좁혀 다시 찾기)`)
  if (!list.length) lines.push('맞는 물건이 없다. 다른 낱말로 찾거나 종류(category)만 넣어 본다.')
  return lines.join('\n')
}
