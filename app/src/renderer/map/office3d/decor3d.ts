// 3D 사무실 꾸미기의 상태와 동작 — 서랍(DecorDrawer3d)과 화면(Office3dView)이 함께 쓴다.
// 바뀐 문서는 바로 화면에 보이고 뒤에서 저장한다. 저장에 실패하면 직전 모습으로 되돌린다
import { create } from 'zustand'
import { coinText } from '@/features/shop/coin'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { priceOf, shopItem, todayKey } from '@shared/economy'
import { extra3d, extraName, ownedOf, roomCost, type BuildKind, type Finish3d, type Office3dDoc, type Placed3d, type Spot3d } from '@shared/office3d'
import { t } from '@shared/i18n'
import { itemName } from '@shared/i18n/names'
import { artName } from '../iso/isoArt'
import { applyDoc, holdsAbove, isShown, type No3d } from './build3d'
import { isFlatItem, modelRefOf } from './catalog3d'
import type { Movable } from './furniture'
import type { Plan3d, Rect } from './plan3d'
import type { Tool3d, ToolEvent3d } from './scene3d'

export type DecorTab = 'in' | 'out' | 'room' | 'finish'
/** 손에 든 것 */
export type Hold3d =
  | { kind: 'item'; itemId: string; rot: Spot3d['rot'] }
  | { kind: 'move'; key: string; itemId?: string; ref: Movable['ref']; isFlat: boolean; rot: Spot3d['rot'] }
  | { kind: 'room'; room: BuildKind }
  | { kind: 'finish'; slot: keyof Finish3d; itemId: string | null }

interface DecorUi3d {
  tab: DecorTab
  hold: Hold3d | null
  /** 고른 것: 물건 key 또는 'room:<방 id>' */
  selected: string | null
  /** 지금 가리키는 자리에 못 놓는 까닭 */
  no: No3d | null
  /** 그리고 있는 방 */
  rect: Rect | null
  history: { prev: Office3dDoc; next: Office3dDoc }[]
}
const CLOSED: DecorUi3d = { tab: 'in', hold: null, selected: null, no: null, rect: null, history: [] }
const HISTORY_MAX = 50
export const useDecor3d = create<DecorUi3d>(() => CLOSED)

const docNow = () => useOffice.getState().office3d ?? null
export const resetDecor3d = () => useDecor3d.setState(CLOSED)
export const holdThing = (hold: Hold3d | null) => useDecor3d.setState({ hold, no: null, rect: null, ...(hold ? { selected: null } : {}) })
export const selectThing = (selected: string | null) => useDecor3d.setState({ selected, hold: null, no: null, rect: null })

/** 장면에 넘길 도구 */
export function toolOf(hold: Hold3d | null): Tool3d {
  if (!hold) return { kind: 'pick' }
  if (hold.kind === 'room' || hold.kind === 'finish') return { kind: hold.kind }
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
  show(next)
  const run = saving.then(async () => {
    const res = await window.office.saveOffice3d(next).catch(() => ({ ok: false, message: t('d3.save.fail') }))
    if (res.ok) saved = next
    else {
      showToast({ kind: 'err', title: res.message })
      const now = docNow()
      if (saved && now && isSame(now, next)) show({ ...saved, owned: now.owned, giftDay: now.giftDay })
    }
    pending--
    return res.ok
  })
  saving = run
  return run
}
/** 꾸민 내용이 같은지 (산 개수·선물 날짜는 빼고, 적힌 순서는 상관없이) */
const sorted = (_: string, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)
const textOf = ({ items, base, rooms, surfaces, land }: Office3dDoc) => JSON.stringify({ items, base, rooms, surfaces, land }, sorted)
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
  void save({ ...step.prev, owned: now.owned, giftDay: now.giftDay }, now)
}

// ── 물건 ──

/** 놓을 수 있는 개수: 가진 것 − 보이게 놓은 것 (자리가 사라져 안 보이는 것은 다시 놓을 수 있다) */
export function leftOf(doc: Office3dDoc, shop: { owned: Record<string, number> }, plan: Plan3d, itemId: string): number {
  return Math.max(0, ownedOf(doc, shop, itemId) - doc.items.filter((i) => i.itemId === itemId && isShown(plan, i)).length)
}
let isBuying = false
/** 사고 나서 새 자료가 오기 전에도 바로 놓을 수 있게 개수를 먼저 올려 둔다 */
async function buy(itemId: string): Promise<boolean> {
  isBuying = true
  try {
    return await buyNow(itemId)
  } finally {
    isBuying = false
  }
}
async function buyNow(itemId: string): Promise<boolean> {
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
  showToast({ kind: 'ok', title: t('d3.buy.done', { name: nameOf(itemId), amount: coinText(price) }) })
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
  const mine = doc.items.filter((i) => i.itemId === itemId)
  // 개수가 다 찼으면 안 보이는 것을 하나 거두어 쓴다
  const spare = mine.length >= ownedOf(doc, useOffice.getState().shop, itemId) ? mine.find((i) => !isShown(plan, i)) : undefined
  const uid = newId()
  const next = { ...doc, items: [...doc.items.filter((i) => i !== spare), { uid, itemId, ...at }] }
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

export async function buildRoom(kind: BuildKind, floor: number, r: Rect) {
  const doc = docNow()
  if (!doc) return
  const room = { id: `built:${newId()}`, floor, kind, r: [...r] as [number, number, number, number] }
  const short = roomCost(room) - useOffice.getState().funds
  if (short > 0) return void showToast({ kind: 'err', title: t('d3.short', { amount: coinText(short) }) })
  useDecor3d.setState({ hold: null, no: null, rect: null, selected: `room:${room.id}` })
  if (!(await commit({ ...doc, rooms: [...doc.rooms, room] }))) selectThing(null)
}
const dropRoom = (doc: Office3dDoc, id: string): Office3dDoc => ({ ...doc, rooms: doc.rooms.filter((r) => r.id !== id), base: without(doc.base, (k) => k.startsWith(`${id}/`)), surfaces: without(doc.surfaces, (k) => k === id) })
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
/** 자리가 겹쳐 안 보이는 방을 코인으로 돌려받는다 */
export function refundHidden(basePlan: Plan3d) {
  const doc = docNow()
  if (!doc) return
  void commit(applyDoc(basePlan, doc).hidden.reduce((d, r) => dropRoom(d, r.id), doc))
}
export function buyLand() {
  const doc = docNow()
  if (doc) void commit({ ...doc, land: 1 })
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

/** 장면에서 온 누르기 */
export function handleTool(e: ToolEvent3d, plan: Plan3d) {
  const { hold } = useDecor3d.getState()
  if (e.type === 'hover') useDecor3d.setState({ no: e.no, rect: e.r })
  else if (e.type === 'select') selectThing(e.key)
  else if (e.type === 'turn') moveThing(e.key, e.floor, { x: e.x, z: e.z, rot: e.rot })
  else if (e.type === 'room' && hold?.kind === 'room') void buildRoom(hold.room, e.floor, e.r)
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

/** 오늘 손님 선물을 아직 안 받았는지 */
export const hasGift = (doc: Office3dDoc | undefined, now: Date) => !!doc && doc.giftDay !== todayKey(now)
export async function takeGift() {
  const res = await window.office.office3dGift().catch(() => ({ ok: false, message: t('d3.save.fail') }))
  const doc = docNow()
  if (res.ok && doc) show({ ...doc, giftDay: todayKey(new Date()) })
  showToast({ kind: res.ok ? 'ok' : 'err', title: res.message })
}
