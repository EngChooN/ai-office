// 3D 사무실에서 직원끼리 나누는 잡담 — 꾸민 말이라 실제 업무·진행 상황처럼 들리는 문장은 넣지 않는다
import { t, type TKey } from './i18n/index.ts'
import type { Policy3d } from './office3dPolicy.ts'
import type { Season3d } from './office3dSeasons.ts'

/** count = 이야기 수(문구 d3.talk.<kind>.<n>.a|b), lines = 주고받는 횟수 */
export const TALKS = {
  rest: { count: 8, lines: 2 },
  work: { count: 5, lines: 2 },
  /** 친한 사이끼리 */
  pal: { count: 4, lines: 2 },
} as const
/** 산 책상·의자에 앉은 직원의 혼잣말 수 (문구 d3.talk.gear.<물건 번호>.<n>). 0번은 처음 받았을 때 */
export const GEAR_LINES = 2
export type GearSay = `gear.${string}.${number}`
/** 친한 동료와 마주쳤을 때의 인사 수 */
export const HI_LINES = 2
export type ShortSay = `hi.${number}` | 'thanks' | `mood.${Exclude<Policy3d, 'free'> | Season3d}.${number}`
export const talkText = (say: `${keyof typeof TALKS}.${number}.${'a' | 'b'}` | GearSay | ShortSay) => t(`d3.talk.${say}` as TKey)
