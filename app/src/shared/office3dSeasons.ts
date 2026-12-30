// 계절 행사 — 철마다 3주쯤 회사 앞이 꾸며지고, 날마다 작은 선물과 그 철에만 오는 가구를 받는다. 테스트: scripts/office3dGrowth.test.mts
export const SEASONS_3D = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season3d = (typeof SEASONS_3D)[number]

/** [첫날, 마지막 날] (MM-DD). 연말 행사는 해를 넘긴다 */
const SPAN: Record<Season3d, readonly [from: string, to: string]> = { spring: ['03-25', '04-16'], summer: ['07-20', '08-16'], autumn: ['10-16', '11-07'], winter: ['12-18', '01-08'] }

/** 그날 열리는 계절 행사 */
export function seasonOf(day: string): Season3d | null {
  const md = day.slice(5)
  return SEASONS_3D.find((s) => {
    const [from, to] = SPAN[s]
    return from <= to ? md >= from && md <= to : md >= from || md <= to
  }) ?? null
}
/** 해를 넘겨도 한 행사는 이름이 같다: 2026-winter */
export function seasonKey(day: string): string | null {
  const s = seasonOf(day)
  if (!s) return null
  const [from, to] = SPAN[s]
  const year = Number(day.slice(0, 4))
  return `${from > to && day.slice(5) <= to ? year - 1 : year}-${s}`
}
