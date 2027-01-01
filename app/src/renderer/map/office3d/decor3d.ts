// 3D 사무실 꾸미기의 상태와 동작 — 서랍(DecorDrawer3d)과 화면(Office3dView)이 함께 쓴다.
// 바뀐 문서는 바로 화면에 보이고 뒤에서 저장한다. 저장에 실패하면 직전 모습으로 되돌린다
import { create } from 'zustand'
import { coinText } from '@/features/shop/coin'
import { requestShopTab } from '@/features/shopTab'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { priceOf, shopItem, todayKey } from '@shared/economy'
import { cleanRoomName, extra3d, extraName, fullDoc, GRADE_PRICE, LAND_MAX, LAND_PRICES, ownedOf, ROOM_MAX, roomCost, type BuildKind, type Finish3d, type Grade3d, type Land3d, type Office3dDoc, type Placed3d, type Spot3d } from '@shared/office3d'
import { goalOf, wisherOf, withGot, type DayGift3d, type Gift3d, type GiftResult } from '@shared/office3dEvents'
import { withGoalDone } from '@shared/office3dGoals'
import type { Policy3d } from '@shared/office3dPolicy'
import type { Sites3d } from '@shared/office3dSites'
import { layPrint, PRINT_MAX, quotePrint, quoteTotal, STARTER_PRINTS, takePrint, type Print3d } from '@shared/office3dPrints'
import { fitsPass, passesLeft } from '@shared/office3dStarts'
import type { TastePair } from '@shared/office3dTastes'
import { withWishDone } from '@shared/office3dWishes'
import { withDocWorks } from '@shared/office3dWorks'
import { t } from '@shared/i18n'
import { itemName } from '@shared/i18n/names'
import { artName } from '../iso/isoArt'
import { applyDoc, holdsAbove, isShown, lostGrades, type No3d } from './build3d'
import { isFlatItem, modelRefOf } from './catalog3d'
import type { Movable } from './furniture'
import type { Plan3d, Rect } from './plan3d'
import type { Tool3d, ToolEvent3d } from './scene3d'

/** 본뜬 방을 놓으려고 누른 자리. out = 문 앞이라 빠지는 가구의 번째 */
export interface PrintSpot {
  print: Print3d
  floor: number
  r: Rect
  out: number[]
}
export type DecorTab = 'in' | 'out' | 'room' | 'finish'
/** 손에 든 것 */
export type Hold3d =
  | { kind: 'item'; itemId: string; rot: Spot3d['rot'] }
  | { kind: 'move'; key: string; itemId?: string; ref: Movable['ref']; isFlat: boolean; rot: Spot3d['rot'] }
  | { kind: 'room'; room: BuildKind }
  | { kind: 'print'; print: Print3d }
  | { kind: 'resize'; id: string }
  | { kind: 'finish'; slot: keyof Finish3d; itemId: string | null }

interface DecorUi3d {
  tab: DecorTab
  /** '방 짓기'에서 본뜬 방을 보는 중 */
  isPrints: boolean
  hold: Hold3d | null
  /** 고른 것: 물건 key 또는 'room:<방 id>' */
  selected: string | null
  /** 지금 가리키는 자리에 못 놓는 까닭 */
  no: No3d | null
  /** 그리고 있는 방 */
  rect: Rect | null
  spot: PrintSpot | null
  history: { prev: Office3dDoc; next: Office3dDoc }[]
}
const CLOSED: DecorUi3d = { tab: 'in', isPrints: false, hold: null, selected: null, no: null, rect: null, spot: null, history: [] }
const HISTORY_MAX = 50
export const useDecor3d = create<DecorUi3d>(() => CLOSED)

const docNow = (): Office3dDoc | null => {
  const doc = useOffice.getState().office3d
  return doc ? fullDoc(doc) : null
}
export const resetDecor3d = () => useDecor3d.setState(CLOSED)
export const holdThing = (hold: Hold3d | null) => useDecor3d.setState({ hold, no: null, rect: null, ...(hold ? { selected: null } : {}) })
export const selectThing = (selected: string | null) => useDecor3d.setState({ selected, hold: null, no: null, rect: null })

/** 장면에 넘길 도구 */
export function toolOf(hold: Hold3d | null): Tool3d {
  if (!hold) return { kind: 'pick' }
  if (hold.kind === 'room' || hold.kind === 'finish') return { kind: hold.kind }
  if (hold.kind === 'resize') return hold
  if (hold.kind === 'print') return { kind: 'print', print: hold.print }
  if (hold.kind === 'move') return { kind: 'place', ref: hold.ref, rot: hold.rot, isFlat: hold.isFlat, isYard: hold.key.startsWith('yard/') || !!(hold.itemId && extra3d(hold.itemId)?.isYard), isIndoor: !hold.itemId && !hold.key.startsWith('yard/'), moving: hold.key }
  const ref = modelRefOf(hold.itemId)
  return ref ? { kind: 'place', ref, rot: hold.rot, isFlat: isFlatItem(hold.itemId), isYard: !!extra3d(hold.itemId)?.isYard, moving: null } : { kind: 'pick' }
}

// ── 저장 ──

let saving: Promise<unknown> = Promise.resolve()
let pending = 0
/** 화면에 보이는 문서와, 메인에 저장된 것이 확인된 문서 */
let shown: Office3dDoc | null = null
let saved: Office3dDoc | null = null
function show(doc: Office3dDoc) {
  shown = doc
  useOffice.setState({ office3d: doc })
}
// 저장하는 동안 도착한 예전 스냅샷이 방금 한 일을 덮지 않게 한다
useOffice.subscribe((s) => {
  if (pending && shown && s.office3d !== shown) useOffice.setState({ office3d: shown })
})
/** 앞선 저장이 끝난 뒤에 보낸다. 실패하면 마지막으로 저장된 모습으로 */
function save(next: Office3dDoc, prev: Office3dDoc): Promise<boolean> {
  if (!pending) saved = prev
  pending++
  // 메인이 적을 공사를 먼저 보여 준다 (다 지은 모습이 잠깐 비치지 않게)
  show(withDocWorks(prev, next, Date.now()))
  const run = saving.then(async () => {
    const res = await window.office.saveOffice3d(next).catch(() => ({ ok: false, message: t('d3.save.fail') }))
    if (res.ok) saved = next
    else {
      showToast({ kind: 'err', title: res.message })
      const now = docNow()
      if (saved && now && isSame(now, next)) show({ ...saved, ...mainOnly(now) })
    }
    pending--
    return res.ok
  })
  saving = run
  return run
}
/** 메인이 바꾸는 값과 방침 — 되돌리기로 옛 값이 돌아오지 않게 */
const mainOnly = ({ owned, today, founded, best, runners, works, wishes, goals, seasons, policy, starts, sites, tastes, prints }: Office3dDoc) => ({ owned, today, founded, best, runners, works, wishes, goals, seasons, policy, starts, sites, tastes, prints })
/** 꾸민 내용이 같은지 (메인이 바꾸는 값은 빼고, 적힌 순서는 상관없이) */
const sorted = (_: string, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)
const textOf = ({ items, base, rooms, surfaces, land, grades, names = {} }: Office3dDoc) => JSON.stringify({ items, base, rooms, surfaces, land, grades, names }, sorted)
const isSame = (a: Office3dDoc, b: Office3dDoc) => textOf(a) === textOf(b)

async function commit(next: Office3dDoc): Promise<boolean> {
  const prev = docNow()
  if (!prev) return false
  const step = { prev, next }
  useDecor3d.setState((s) => ({ history: [...s.history, step].slice(-HISTORY_MAX) }))
  const isOk = await save(next, prev)
  if (!isOk) useDecor3d.setState((s) => ({ history: s.history.filter((d) => d !== step) }))
  return isOk
}
export function undo() {
  const { history } = useDecor3d.getState()
  const step = history[history.length - 1]
  const now = docNow()
  if (!step || !now) return
  // 다른 PC에서 바꾼 것을 옛 모습으로 덮지 않는다
  const isStale = !isSame(now, step.next)
  useDecor3d.setState({ history: isStale ? [] : history.slice(0, -1), hold: null, selected: null, no: null, rect: null })
  if (isStale) return void showToast({ kind: 'err', title: t('d3.undo.stale') })
  // 산 물건과 받은 선물은 되돌리지 않는다
  void save({ ...step.prev, ...mainOnly(now) }, now)
}

/** 회사 방침을 바꾼다 (되돌리기에는 넣지 않는다) */
export async function setPolicy(policy: Policy3d) {
  const doc = docNow()
  if (doc && (doc.policy ?? 'free') !== policy) await save({ ...doc, policy }, doc)
}

/** 프로젝트 건물의 모습·자리를 바꾼다 (되돌리기에는 넣지 않는다) */
export async function saveSites(change: (sites: Sites3d) => Sites3d) {
  const doc = docNow()
  if (doc) await save({ ...doc, sites: change(doc.sites ?? { look: {}, seen: {} }) }, doc)
}

// ── 물건 ──

/** 놓을 수 있는 개수: 가진 것 − 보이게 놓은 것 (자리가 사라져 안 보이는 것은 다시 놓을 수 있다) */
export function leftOf(doc: Office3dDoc, shop: { owned: Record<string, number> }, plan: Plan3d, itemId: string): number {
  return Math.max(0, ownedOf(doc, shop, itemId) - doc.items.filter((i) => i.itemId === itemId && isShown(plan, i)).length)
}
let isBuying = false
/** 사고 나서 새 자료가 오기 전에도 바로 놓을 수 있게 개수를 먼저 올려 둔다 */
async function buy(...itemIds: string[]): Promise<boolean> {
  isBuying = true
  try {
    for (const id of itemIds) if (!(await buyNow(id, itemIds.length > 1))) return false
    return true
  } finally {
    isBuying = false
  }
}
async function buyNow(itemId: string, isQuiet: boolean): Promise<boolean> {
  const countNow = () => (extra3d(itemId) ? docNow()?.owned[itemId] : useOffice.getState().shop.owned[itemId]) ?? 0
  const before = countNow()
  const res = await window.office.buyItem(itemId).catch(() => ({ ok: false, message: t('d3.save.fail') }))
  if (!res.ok) {
    showToast({ kind: 'err', title: res.message })
    return false
  }
  const add = (owned: Record<string, number>) => ({ ...owned, [itemId]: Math.max(countNow(), before + 1) })
  const { shop, office3d } = useOffice.getState()
  const price = extra3d(itemId)?.price ?? priceNow(itemId)
  if (!isQuiet) showToast({ kind: 'ok', title: t('d3.buy.done', { name: nameOf(itemId), amount: coinText(price) }) })
  if (!extra3d(itemId)) useOffice.setState({ shop: { ...shop, owned: add(shop.owned) } })
  else if (office3d) show({ ...office3d, owned: add(office3d.owned) })
  return true
}
const priceNow = (itemId: string) => {
  const item = shopItem(itemId)
  return item ? priceOf(item) : 0
}
export const nameOf = (itemId: string) => {
  const e = extra3d(itemId)
  return e ? extraName(e) : itemName(itemId, shopItem(itemId)?.name ?? artName(itemId))
}
let seq = 0
const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

/** 개수가 다 찬 물건은 안 보이는 것을 거두어 쓴다 */
function freeHidden(doc: Office3dDoc, plan: Plan3d, adding: readonly string[]): Placed3d[] {
  const { shop } = useOffice.getState()
  const over = new Map<string, number>()
  for (const id of new Set(adding)) over.set(id, doc.items.filter((i) => i.itemId === id).length + adding.filter((q) => q === id).length - ownedOf(doc, shop, id))
  return doc.items.filter((i) => {
    const n = over.get(i.itemId) ?? 0
    if (n <= 0 || isShown(plan, i)) return true
    over.set(i.itemId, n - 1)
    return false
  })
}
export async function placeItem(itemId: string, at: Omit<Placed3d, 'uid' | 'itemId'>, plan: Plan3d) {
  let doc = docNow()
  // 사는 중에 한 번 더 눌러 두 개를 사지 않게
  if (!doc || isBuying) return
  if (leftOf(doc, useOffice.getState().shop, plan, itemId) === 0) {
    const res = await buy(itemId)
    if (!res) return holdThing(null)
    doc = docNow()
    if (!doc) return
  }
  const uid = newId()
  const next = { ...doc, items: [...freeHidden(doc, plan, [itemId]), { uid, itemId, ...at }] }
  const isMore = leftOf(next, useOffice.getState().shop, plan, itemId) > 0 || extra3d(itemId)?.cat === 'path'
  if (!isMore) useDecor3d.setState({ hold: null, no: null, selected: uid })
  await commit(next)
}
export function moveThing(key: string, floor: number, to: Spot3d) {
  const doc = docNow()
  if (!doc) return
  useDecor3d.setState({ hold: null, no: null, selected: key })
  const isItem = doc.items.some((i) => i.uid === key)
  void commit(isItem ? { ...doc, items: doc.items.map((i) => (i.uid === key ? { ...i, floor, ...to } : i)) } : { ...doc, base: { ...doc.base, [key]: to } })
}
export function stowThing(key: string) {
  const doc = docNow()
  if (!doc) return
  selectThing(null)
  const isItem = doc.items.some((i) => i.uid === key)
  void commit(isItem ? { ...doc, items: doc.items.filter((i) => i.uid !== key) } : { ...doc, base: { ...doc.base, [key]: 'off' } })
}
const without = <V>(o: Record<string, V>, isGone: (key: string) => boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => !isGone(k)))
/** 처음부터 있던 물건을 제자리로. scope = 방 id 또는 'yard' */
export const hasMoved = (doc: Office3dDoc, scope: string) => Object.keys(doc.base).some((k) => k.startsWith(`${scope}/`))
export function restoreBase(scope: string) {
  const doc = docNow()
  if (doc) void commit({ ...doc, base: without(doc.base, (k) => k.startsWith(`${scope}/`)) })
}

// ── 방·땅·벽지 ──

/** 코인이 모자라면 알리고 true */
function isShort(price: number): boolean {
  const short = price - useOffice.getState().funds
  if (short > 0) showToast({ kind: 'err', title: t('d3.short', { amount: coinText(short) }) })
  return short > 0
}
export async function buildRoom(kind: BuildKind, floor: number, r: Rect) {
  const doc = docNow()
  if (!doc) return
  const at = [...r] as [number, number, number, number]
  const isFree = passesLeft(doc, kind) > 0 && fitsPass(at)
  const room = { id: `built:${newId()}`, floor, kind, r: at, ...(isFree ? { isFree: true as const } : {}) }
  if (isShort(roomCost(room))) return
  useDecor3d.setState({ hold: null, no: null, rect: null, selected: `room:${room.id}` })
  if (!(await commit({ ...doc, rooms: [...doc.rooms, room] }))) selectThing(null)
}
const dropRoom = (doc: Office3dDoc, id: string): Office3dDoc => ({ ...doc, rooms: doc.rooms.filter((r) => r.id !== id), base: without(doc.base, (k) => k.startsWith(`${id}/`)), surfaces: without(doc.surfaces, (k) => k === id), grades: without(doc.grades, (k) => k === id), names: without(doc.names ?? {}, (k) => k === id) })
export function wreckRoom(id: string, plan: Plan3d) {
  const doc = docNow()
  const room = doc?.rooms.find((r) => r.id === id)
  if (!doc || !room) return
  if (holdsAbove(plan, room.floor, room.r)) return void showToast({ kind: 'err', title: t('d3.no.above') })
  selectThing(null)
  const [a, b, c, d] = room.r
  // 방 안에 놓은 물건은 가진 것으로 돌아간다
  void commit({ ...dropRoom(doc, id), items: doc.items.filter((i) => i.floor !== room.floor || i.x < a || i.x >= c || i.z < b || i.z >= d) })
}
/** 지은 방의 크기를 바꾼다. 늘어난 칸만 치르고, 줄이면 돌려받는다. 벽지·단계·이름은 그대로 두고 새 벽에 걸린 물건은 가진 것으로 돌아간다 */
export function resizeRoom(id: string, r: Rect, out: readonly string[]) {
  const doc = docNow()
  const room = doc?.rooms.find((q) => q.id === id)
  if (!doc || !room) return
  const next = { ...room, r: [...r] as [number, number, number, number] }
  if (isShort(roomCost(next) - roomCost(room))) return
  if (out.length) showToast({ title: t('d3.resize.out', { n: out.length }) })
  void commit({ ...doc, rooms: doc.rooms.map((q) => (q === room ? next : q)), items: doc.items.filter((i) => !out.includes(i.uid)) })
}
/** 방 이름을 짓는다. 비우면 처음 이름으로 돌아간다. key = roomKey */
export function renameRoom(key: string, name: string) {
  const doc = docNow()
  const now = cleanRoomName(name)
  if (!doc || (doc.names?.[key] ?? '') === now) return
  void commit({ ...doc, names: { ...without(doc.names ?? {}, (k) => k === key), ...(now ? { [key]: now } : {}) } })
}
/** 자리가 겹쳐 안 보이는 방과 없어진 방의 단계를 코인으로 돌려받는다 */
export function refundHidden(basePlan: Plan3d) {
  const doc = docNow()
  if (!doc) return
  const { plan, hidden } = applyDoc(basePlan, doc)
  const lost = new Set(lostGrades(plan, doc))
  void commit(hidden.reduce((d, r) => dropRoom(d, r.id), { ...doc, grades: without(doc.grades, (k) => lost.has(k)) }))
}
export function buyLand() {
  const doc = docNow()
  if (!doc || doc.land >= LAND_MAX || isShort(LAND_PRICES[doc.land])) return
  void commit({ ...doc, land: (doc.land + 1) as Land3d })
}
/** 별을 다 채운 방을 한 단계 올린다. key = roomKey */
export function upgradeRoom(key: string) {
  const doc = docNow()
  const to: Grade3d = doc?.grades[key] ? 3 : 2
  if (!doc || doc.grades[key] === 3 || isShort(GRADE_PRICE[to])) return
  void commit({ ...doc, grades: { ...doc.grades, [key]: to } })
}
export async function applyFinish(zone: string, slot: keyof Finish3d, itemId: string | null) {
  if (isBuying) return
  if (itemId && !useOffice.getState().shop.owned[itemId] && !(await buy(itemId))) return holdThing(null)
  const doc = docNow()
  if (!doc) return
  const { [slot]: _, ...rest } = doc.surfaces[zone] ?? {}
  const finish: Finish3d = itemId ? { ...rest, [slot]: itemId } : rest
  await commit({ ...doc, surfaces: { ...without(doc.surfaces, (k) => k === zone), ...(finish.wall || finish.floor ? { [zone]: finish } : {}) } })
}

// ── 취향과 본뜬 방 (되돌리기에는 넣지 않는다) ──

/** 직원의 취향을 바꾼다. 떠난 직원의 것은 지운다 */
export async function saveTaste(staffId: string, pair: TastePair) {
  const doc = docNow()
  const here = new Set(useOffice.getState().staff.map((s) => s.id))
  if (doc) await save({ ...doc, tastes: { ...without(doc.tastes ?? {}, (id) => !here.has(id)), [staffId]: pair } }, doc)
}

export const printName = (p: Print3d) => (STARTER_PRINTS.includes(p) ? t(`d3.print.${p.id as 'focus' | 'rest' | 'guest'}`) : p.name)
export async function copyRoom(room: { kind: string; r: Rect }, floor: number, key: string, name: string) {
  const doc = docNow()
  if (!doc) return
  const prints = doc.prints ?? []
  if (prints.length >= PRINT_MAX) return void showToast({ kind: 'err', title: t('d3.print.full', { max: PRINT_MAX }) })
  const print = takePrint(room, floor, key, doc, `print:${newId()}`, name)
  if (!print) return void showToast({ kind: 'err', title: t('d3.print.big', { n: ROOM_MAX }) })
  if (await save({ ...doc, prints: [print, ...prints] }, doc)) showToast({ kind: 'ok', title: t('d3.print.done', { name: print.name }), desc: t('d3.print.doneHint') })
}
export function deletePrint(id: string) {
  const doc = docNow()
  const { hold } = useDecor3d.getState()
  if (hold?.kind === 'print' && hold.print.id === id) holdThing(null)
  if (doc?.prints) void save({ ...doc, prints: doc.prints.filter((p) => p.id !== id) }, doc)
}
const isPrintFree = (doc: Office3dDoc, { print, r }: PrintSpot) => passesLeft(doc, print.kind) > 0 && fitsPass([...r])
export const quoteFor = (spot: PrintSpot, doc: Office3dDoc, shop: { owned: Record<string, number> }, plan: Plan3d, level: number, tier: number) =>
  quotePrint(spot.print, { leftOf: (id) => leftOf(doc, shop, plan, id), hasFinish: (id) => !!shop.owned[id], level, tier, isFree: isPrintFree(doc, spot), out: spot.out })
/** 누른 자리에 본뜬 방을 놓는다. 모자란 가구는 하나씩 살 때와 같은 길로 산다. isOwnOnly = 가진 것만 */
export async function laySpot(plan: Plan3d, tier: number, isOwnOnly: boolean) {
  const { spot } = useDecor3d.getState()
  let doc = docNow()
  if (!spot || !doc || isBuying) return
  const { shop, company } = useOffice.getState()
  const q = quoteFor(spot, doc, shop, plan, company.level, tier)
  if (isShort(isOwnOnly ? q.room : quoteTotal(q))) return
  const isFree = isPrintFree(doc, spot)
  useDecor3d.setState({ spot: null })
  if (!isOwnOnly && (q.need.length || q.finishes.length)) {
    const isBought = await buy(...q.need.map((i) => spot.print.items[i].itemId), ...q.finishes)
    doc = docNow()
    // 도중에 못 샀으면 그때까지 산 것은 가진 것으로 남는다
    if (!isBought || !doc) return
  }
  const picked = isOwnOnly ? q.have : [...q.have, ...q.need].sort((a, b) => a - b)
  const { room, items, base } = layPrint(spot.print, spot.floor, spot.r, picked, newId, isFree)
  const { owned } = useOffice.getState().shop
  const { wall, floor } = spot.print.finish
  const finish: Finish3d = { ...(wall && owned[wall] ? { wall } : {}), ...(floor && owned[floor] ? { floor } : {}) }
  const next: Office3dDoc = {
    ...doc,
    rooms: [...doc.rooms, room],
    items: [...freeHidden(doc, plan, items.map((i) => i.itemId)), ...items],
    base: { ...doc.base, ...base },
    surfaces: finish.wall || finish.floor ? { ...doc.surfaces, [room.id]: finish } : doc.surfaces,
  }
  useDecor3d.setState({ hold: null, no: null, rect: null, selected: `room:${room.id}` })
  if (!(await commit(next))) selectThing(null)
}

/** 장면에서 온 누르기 */
export function handleTool(e: ToolEvent3d, plan: Plan3d) {
  const { hold } = useDecor3d.getState()
  if (e.type === 'hover') useDecor3d.setState({ no: e.no, rect: e.r })
  else if (e.type === 'select') selectThing(e.key)
  else if (e.type === 'turn') moveThing(e.key, e.floor, { x: e.x, z: e.z, rot: e.rot })
  else if (e.type === 'room' && hold?.kind === 'room') void buildRoom(hold.room, e.floor, e.r)
  else if (e.type === 'print' && hold?.kind === 'print') useDecor3d.setState({ spot: { print: hold.print, floor: e.floor, r: e.r, out: e.out } })
  else if (e.type === 'resize' && hold?.kind === 'resize') resizeRoom(e.id, e.r, e.out)
  else if (e.type === 'zone' && hold?.kind === 'finish') void applyFinish(e.id, hold.slot, hold.itemId)
  else if (e.type === 'place') {
    const { floor, x, z, rot } = e
    if (hold?.kind === 'item') void placeItem(hold.itemId, { floor, x, z, rot }, plan)
    else if (hold?.kind === 'move') moveThing(hold.key, floor, { x, z, rot })
  }
}
export function turnHold() {
  useDecor3d.setState(({ hold }) => (hold && 'rot' in hold ? { hold: { ...hold, rot: ((hold.rot + 1) % 4) as Spot3d['rot'] } } : {}))
}

let isTaking = false
/** 손님 선물이나 사건 보상을 받는다. 받았으면 true */
/** 새 가구를 받은 알림은 도감을 누를 틈을 더 준다 */
const ITEM_TOAST_MS = 7000
export function openDex() {
  requestShopTab('collection')
  useOffice.getState().setView('shop')
}
export async function takeGift(kind: Gift3d): Promise<boolean> {
  if (isTaking) return false
  isTaking = true
  const res: GiftResult = await window.office.office3dGift(kind).catch(() => ({ ok: false, message: t('d3.save.fail') }))
  isTaking = false
  const doc = docNow()
  const wisher = wisherOf(kind)
  const goal = goalOf(kind)
  if (res.ok && doc) show(goal !== null ? withGoalDone(doc, goal).doc : wisher === null ? withGot(doc, kind as DayGift3d, todayKey(new Date())) : withWishDone(doc, wisher))
  const item = res.itemId ? extra3d(res.itemId) : undefined
  if (item) {
    showToast({
      kind: 'ok',
      title: t('d3.got.item', { name: extraName(item) }),
      desc: res.message,
      ms: ITEM_TOAST_MS,
      actions: [{ label: t('d3.got.see'), onClick: openDex }],
    })
  } else showToast({ kind: res.ok ? 'ok' : 'err', title: res.message })
  return res.ok
}
