// 3D 사무실의 하루 — 손님 선물과 사건(택배·견학단·창립 기념일·축하 파티·계절 행사). 날짜와 실제 기록만으로 정해서 화면과 메인의 답이 같다.
// 놓쳐도 손해가 없고, 직원이 하는 일에는 아무 영향도 주지 않는다. 테스트: scripts/office3dEvents.test.mts
import { EXTRAS_3D, GIFTS, GUESTS, type Office3dDoc } from './office3d.ts'
import { todayKey } from './economy.ts'
import { seasonOf, SEASONS_3D } from './office3dSeasons.ts'
import { isDoneNotQuit } from './taskQuit.ts'
import type { Task } from './types.ts'

export const EVENTS_3D = ['parcel', 'tour', 'year', 'party', 'season'] as const
export type Event3d = (typeof EVENTS_3D)[number]
export type DayGift3d = 'gift' | Event3d
/** itemId = 함께 받은 가구 */
export interface GiftResult {
  ok: boolean
  message: string
  itemId?: string
}
/** wish:<직원> = 들어준 소원의 보답, goal:<과제> = 이룬 도전 과제의 보상 */
export type Gift3d = DayGift3d | `wish:${string}` | `goal:${string}`
export const isGift3d = (v: unknown): v is Gift3d => v === 'gift' || EVENTS_3D.includes(v as Event3d) || (typeof v === 'string' && /^(wish|goal):/.test(v))
export const wisherOf = (kind: Gift3d) => (kind.startsWith('wish:') ? kind.slice('wish:'.length) : null)

export const goalOf = (kind: Gift3d) => (kind.startsWith('goal:') ? kind.slice('goal:'.length) : null)

const MAN = 10_000
const DAY_MS = 86_400_000
/** 택배는 사흘에 하루, 견학단은 닷새에 하루쯤 온다 */
const PARCEL_EVERY = 3
const TOUR_EVERY = 5
/** 견학단은 알려진 회사부터 */
const TOUR_TIER = 1
const PARCEL_COINS = [50, 80, 100, 150, 300].map((n) => n * MAN)
const TOUR_COINS = 200 * MAN
const PARTY_COINS = 300 * MAN
const SEASON_COINS = 100 * MAN
const YEAR_COINS = 1000 * MAN
const HUNDRED = 100
const HUNDRED_COINS = 300 * MAN
/** 하위 업무가 이만큼 달린 일을 끝냈거나, 하루에 이만큼 끝냈으면 축하한다 */
const BIG_TASK = 3
const BUSY_DAY = 10

/** 날짜마다 늘 같은 수 */
export function hashOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}
const dateOf = (day: string) => Date.parse(`${day}T00:00:00Z`)

/** 창립 기념일이면 몇 해(year) 또는 며칠(days)째인지 */
export function yearOf(founded: string | undefined, day: string): { years: number } | { days: number } | null {
  if (!founded) return null
  const days = Math.round((dateOf(day) - dateOf(founded)) / DAY_MS)
  if (!(days > 0)) return null
  const years = Number(day.slice(0, 4)) - Number(founded.slice(0, 4))
  if (years > 0 && day.slice(5) === founded.slice(5)) return { years }
  return days % HUNDRED === 0 ? { days } : null
}

type TaskIn = Pick<Task, 'id' | 'status' | 'updatedAt' | 'parentId'> & Partial<Pick<Task, 'plan' | 'result'>>
/** 큰 업무를 끝냈거나 일을 많이 끝낸 날 */
export function isPartyDay(tasks: readonly TaskIn[], doneToday: number, now: Date): boolean {
  if (doneToday >= BUSY_DAY) return true
  const day = todayKey(now)
  return tasks.some((x) => !x.parentId && isDoneNotQuit(x) && todayKey(new Date(x.updatedAt)) === day && tasks.filter((q) => q.parentId === x.id).length >= BIG_TASK)
}

export function eventsOf({ day, tier, founded, isParty }: { day: string; tier: number; founded?: string; isParty: boolean }): Event3d[] {
  const out: Event3d[] = []
  if (hashOf(`parcel${day}`) % PARCEL_EVERY === 0) out.push('parcel')
  if (tier >= TOUR_TIER && hashOf(`tour${day}`) % TOUR_EVERY === 0) out.push('tour')
  if (yearOf(founded, day)) out.push('year')
  if (isParty) out.push('party')
  if (seasonOf(day)) out.push('season')
  return out
}

export function rewardOf(kind: DayGift3d, { day, tier, founded }: { day: string; tier: number; founded?: string }): number {
  if (kind === 'gift') return GIFTS[tier] ?? GIFTS[0]
  if (kind === 'parcel') return PARCEL_COINS[hashOf(`box${day}`) % PARCEL_COINS.length]
  if (kind === 'tour') return TOUR_COINS
  if (kind === 'party') return PARTY_COINS
  if (kind === 'season') return SEASON_COINS
  const year = yearOf(founded, day)
  return year && 'years' in year ? YEAR_COINS : HUNDRED_COINS
}

/** 가구를 함께 받는 때: 손님은 넷에 한 번, 택배는 셋에 두 번쯤 */
const DROPS = { gift: { from: 'guest', part: 1, of: 4 }, parcel: { from: 'parcel', part: 2, of: 3 } } as const
/** 계절마다 하나씩, 그 철에만 온다 */
export const SEASON_ITEM = Object.fromEntries(EXTRAS_3D.filter((e) => e.from === 'season').map((e, i) => [SEASONS_3D[i], e.id])) as Record<(typeof SEASONS_3D)[number], string>
/** 이번 선물에 딸려 오는 가구. 아직 없는 것부터 온다. nth = 오늘 몇 번째 손님인지 */
export function dropOf(kind: DayGift3d, day: string, nth: number, owned: Readonly<Record<string, number>>): string | null {
  const season = kind === 'season' ? seasonOf(day) : null
  if (season) return owned[SEASON_ITEM[season]] ? null : SEASON_ITEM[season]
  if (kind !== 'gift' && kind !== 'parcel') return null
  const { from, part, of } = DROPS[kind]
  if (hashOf(`drop/${kind}/${day}/${nth}`) % of >= part) return null
  const all = EXTRAS_3D.filter((e) => e.from === from)
  const fresh = all.filter((e) => !owned[e.id])
  const list = fresh.length ? fresh : all
  return list[hashOf(`which/${kind}/${day}/${nth}`) % list.length].id
}

const gotOf = (doc: Pick<Office3dDoc, 'today'>, day: string) => (doc.today?.day === day ? doc.today.got : [])
/** 오늘 아직 선물을 받지 않은 손님 수 */
export const giftsLeft = (doc: Pick<Office3dDoc, 'today'>, tier: number, day: string) => Math.max(0, (GUESTS[tier] ?? 1) - gotOf(doc, day).filter((k) => k === 'gift').length)
export const hasGot = (doc: Pick<Office3dDoc, 'today'>, kind: Event3d, day: string) => gotOf(doc, day).includes(kind)
export function withGot<D extends Pick<Office3dDoc, 'today' | 'seasons'>>(doc: D, kind: DayGift3d, day: string): D {
  const season = kind === 'season' ? seasonOf(day) : null
  return { ...doc, today: { day, got: [...gotOf(doc, day), kind] }, ...(season ? { seasons: [...new Set([...(doc.seasons ?? []), season])] } : {}) }
}
