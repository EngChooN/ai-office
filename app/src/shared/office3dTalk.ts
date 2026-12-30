// 3D 사무실에서 직원끼리 나누는 잡담 — 꾸민 말이라 실제 업무·진행 상황처럼 들리는 문장은 넣지 않는다
import { t, type TKey } from './i18n/index.ts'

/** count = 이야기 수(문구 d3.talk.<kind>.<n>.a|b), lines = 주고받는 횟수 */
export const TALKS = {
  rest: { count: 8, lines: 2 },
  work: { count: 5, lines: 2 },
} as const
export const talkText = (say: `${keyof typeof TALKS}.${number}.${'a' | 'b'}`) => t(`d3.talk.${say}` as TKey)
