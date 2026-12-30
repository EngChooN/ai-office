// 3D 사무실의 하루 — 손님 선물과 깜짝 사건(택배·견학단·창립 기념일·축하 파티). 날짜와 실제 기록만으로 정해서 화면과 메인의 답이 같다.
// 놓쳐도 손해가 없고, 직원이 하는 일에는 아무 영향도 주지 않는다. 테스트: scripts/office3dEvents.test.mts
import { GIFTS, GUESTS, type Office3dDoc } from './office3d.ts'
import { todayKey } from './economy.ts'
import { isDoneNotQuit } from './taskQuit.ts'
import type { Task } from './types.ts'

export const EVENTS_3D = ['parcel', 'tour', 'year', 'party'] as const
export type Event3d = (typeof EVENTS_3D)[number]
export type Gift3d = 'gift' | Event3d
export const isGift3d = (v: unknown): v is Gift3d => v === 'gift' || EVENTS_3D.includes(v as Event3d)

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
const YEAR_COINS = 1000 * MAN
const HUNDRED = 100
const HUNDRED_COINS = 300 * MAN
/** 하위 업무가 이만큼 달린 일을 끝냈거나, 하루에 이만큼 끝냈으면 축하한다 */
const BIG_TASK = 3
const BUSY_DAY = 10

/** 날짜마다 늘 같은 수 */
function hashOf(text: string): number {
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
  return out
}

export function rewardOf(kind: Gift3d, { day, tier, founded }: { day: string; tier: number; founded?: string }): number {
  if (kind === 'gift') return GIFTS[tier] ?? GIFTS[0]
  if (kind === 'parcel') return PARCEL_COINS[hashOf(`box${day}`) % PARCEL_COINS.length]
  if (kind === 'tour') return TOUR_COINS
  if (kind === 'party') return PARTY_COINS
  const year = yearOf(founded, day)
  return year && 'years' in year ? YEAR_COINS : HUNDRED_COINS
}

const gotOf = (doc: Pick<Office3dDoc, 'today'>, day: string) => (doc.today?.day === day ? doc.today.got : [])
/** 오늘 아직 선물을 받지 않은 손님 수 */
export const giftsLeft = (doc: Pick<Office3dDoc, 'today'>, tier: number, day: string) => Math.max(0, (GUESTS[tier] ?? 1) - gotOf(doc, day).filter((k) => k === 'gift').length)
export const hasGot = (doc: Pick<Office3dDoc, 'today'>, kind: Event3d, day: string) => gotOf(doc, day).includes(kind)
export const withGot = <D extends Pick<Office3dDoc, 'today'>>(doc: D, kind: Gift3d, day: string): D => ({ ...doc, today: { day, got: [...gotOf(doc, day), kind] } })
