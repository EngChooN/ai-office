// 3D 사무실에서 직원끼리 나누는 잡담 — 꾸민 말이라 실제 업무·진행 상황처럼 들리는 문장은 넣지 않는다
import { t, type TKey } from './i18n/index.ts'
import type { Policy3d } from './office3dPolicy.ts'
import type { Season3d } from './office3dSeasons.ts'

/** count = 이야기 수(문구 d3.talk.<kind>.<n>.a·b·c·d — a와 c가 같은 사람), lines = 주고받는 횟수 */
export const TALKS = {
  rest: { count: 20, lines: 2 },
  work: { count: 14, lines: 2 },
  /** 친한 사이끼리 */
  pal: { count: 10, lines: 2 },
  /** 쉬면서 길게 주고받는 이야기 */
  long: { count: 8, lines: 4 },
} as const
export const TURNS = ['a', 'b', 'c', 'd'] as const
export type TalkSay = `${keyof typeof TALKS}.${number}.${(typeof TURNS)[number]}`
/** 혼잣말 수 (문구 d3.talk.me.<상황>.<n>). 하던 일이 끝났다거나 문제가 생겼다는 말은 넣지 않는다 */
export const MURMURS = {
  work: 16, rest: 14, walk: 5,
  coffee: 3, vending: 3, shelf: 2, whiteboard: 3, printer: 2, cooler: 2,
  water: 3, view: 3, snack: 3, pet: 4,
  play: 4, run: 3, queue: 3, read: 3,
  morning: 3, lunch: 3, evening: 3, night: 3,
  team: 3,
  /** 취향 이야기 (office3dTastes.ts) */
  like_plant: 3, like_morning: 3, like_night: 3, like_chatty: 3, like_quiet: 3, like_sporty: 3, like_coffee: 3, like_game: 3, like_book: 3, like_music: 3, like_tidy: 3, like_nap: 3,
} as const
export type Murmur = keyof typeof MURMURS
export type MurmurSay = `me.${Murmur}.${number}`
/** 지금 시각에 어울리는 혼잣말 (낮 한가운데는 없다) */
export const murmurAt = (hour: number): Murmur | null => (hour >= 6 && hour < 11 ? 'morning' : hour >= 11 && hour < 14 ? 'lunch' : hour >= 17 && hour < 21 ? 'evening' : hour >= 21 || hour < 6 ? 'night' : null)
/** 산 책상·의자에 앉은 직원의 혼잣말 수 (문구 d3.talk.gear.<물건 번호>.<n>). 0번은 처음 받았을 때 */
export const GEAR_LINES = 2
export type GearSay = `gear.${string}.${number}`
/** 놀이 기구를 쓰는 직원의 혼잣말 수 (문구 d3.talk.toy.<모형>.<n>) */
export const TOY_LINES = 2
export type ToySay = `toy.${string}.${number}`
/** 친한 동료와 마주쳤을 때의 인사 수 */
export const HI_LINES = 2
export type ShortSay = `hi.${number}` | 'thanks' | `mood.${Exclude<Policy3d, 'free'> | Season3d}.${number}`
export const talkText = (say: TalkSay | GearSay | ShortSay | MurmurSay | ToySay) => t(`d3.talk.${say}` as TKey)

/** 최근에 하지 않은 말의 번호를 고르고, 고른 것을 recent에 적는다. 종류의 60%를 다 말해야 처음 것이 다시 나온다 */
export function freshLine(count: number, recent: number[], random: () => number = Math.random): number {
  const left = Array.from({ length: count }, (_, i) => i).filter((i) => !recent.includes(i))
  const n = left[Math.floor(random() * left.length)] ?? 0
  recent.push(n)
  while (recent.length > Math.floor(count * 0.6)) recent.shift()
  return n
}
