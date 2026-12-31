// 직원의 소원 — 하루에 한 번 세 개까지 채워지고, 대표가 사무실을 꾸며 들어주면 코인을 준다. 못 들어줘도 손해가 없고 기한도 없다.
// 누가 무엇을 바라는지는 직원 번호와 날짜로 정하고, 이뤄졌는지는 실제 꾸민 모습으로 본다(wish3d.ts). 테스트: scripts/office3dWishes.test.mts
import type { Office3dDoc } from './office3d.ts'
import { hashOf } from './office3dEvents.ts'
import { LIKES, tastesOf, type Tastes3d } from './office3dTastes.ts'

export const WISH_KINDS = ['plant', 'light', 'rest', 'finish', 'desk', 'chair', 'fun', 'yard', 'present'] as const
export type WishKind = (typeof WISH_KINDS)[number]
export interface Wish3d {
  id: string
  kind: WishKind
}
export interface Wishes3d {
  /** 마지막으로 채운 날 */
  day: string
  open: Wish3d[]
  /** 들어준 소원 — 같은 소원을 두 번 빌지 않는다 */
  done: Record<string, WishKind[]>
  /** 지금까지 들어준 수 — 떠난 직원의 것도 센다 */
  total?: number
}
export const WISH_MAX = 3
export const WISH_COINS = 2_000_000

type Doc = Pick<Office3dDoc, 'wishes' | 'tastes'>
const NONE: Wishes3d = { day: '', open: [], done: {} }

/** 직원이 먼저 바라는 것부터: 취향에서 나온 소원이 앞이고, 나머지는 직원마다 늘 같은 순서 */
export function wishOrder(id: string, tastes?: Tastes3d): WishKind[] {
  const rest = [...WISH_KINDS].sort((a, b) => hashOf(`${id}/${a}`) - hashOf(`${id}/${b}`))
  return [...new Set([...tastesOf(id, tastes).map((k) => LIKES[k].wish), ...rest])]
}

/** 지금까지 들어준 소원 수 */
export const grantedOf = (w: Wishes3d | undefined) => w?.total ?? Object.values(w?.done ?? {}).reduce((a, list) => a + list.length, 0)

/** 오늘 몫의 소원을 채운다. 이미 이뤄져 있는 것은 빌지 않는다. 바뀐 것이 없으면 받은 문서를 그대로 돌려준다 */
export function fillWishes<D extends Doc>(doc: D, staffIds: readonly string[], day: string, isMet: (wish: Wish3d) => boolean): D {
  if (!staffIds.length) return doc
  const now = doc.wishes ?? NONE
  const here = new Set(staffIds)
  const open = now.open.filter((w) => here.has(w.id))
  if (now.day === day && open.length === now.open.length) return doc
  if (now.day !== day)
    for (const id of [...staffIds].sort((a, b) => hashOf(day + a) - hashOf(day + b))) {
      if (open.length >= WISH_MAX) break
      if (open.some((w) => w.id === id)) continue
      const kind = wishOrder(id, doc.tastes).find((k) => !now.done[id]?.includes(k) && !isMet({ id, kind: k }))
      if (kind) open.push({ id, kind })
    }
  // 떠난 직원의 기록은 남기지 않는다
  const done = Object.fromEntries(Object.entries(now.done).filter(([id]) => here.has(id)))
  return { ...doc, wishes: { day, open, done, total: grantedOf(now) } }
}

/** 들어준 소원을 지우고 적어 둔다 */
export function withWishDone<D extends Doc>(doc: D, id: string): D {
  const now = doc.wishes
  const wish = now?.open.find((w) => w.id === id)
  if (!now || !wish) return doc
  return { ...doc, wishes: { ...now, open: now.open.filter((w) => w !== wish), done: { ...now.done, [id]: [...(now.done[id] ?? []), wish.kind] }, total: grantedOf(now) + 1 } }
}
