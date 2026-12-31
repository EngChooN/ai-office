// 색 지도 — 방마다 바쁨·결재·비용을 실제 기록으로 센다. 색은 회사에서 가장 큰 값을 기준으로 나눠 층끼리도 견줄 수 있다. 테스트: scripts/office3dWishes.test.mts
import type { Staff } from '../../../shared/types.ts'
import type { Floor3d } from './plan3d.ts'
import { actOf } from './state3d.ts'

export const HEAT_MODES = ['busy', 'ask', 'cost'] as const
export type HeatMode = (typeof HEAT_MODES)[number]
/** 옅은 색에서 짙은 색으로. 0은 값이 없는 방 */
export const HEAT_COLORS = ['#e3e7ee', '#cfe2fb', '#a5cbf8', '#74aaf2', '#3f82e4'] as const

type StaffIn = Parameters<typeof actOf>[0] & Pick<Staff, 'id'>
export interface HeatIn {
  staff: readonly StaffIn[]
  /** 업무 결과를 대표에게 확인받으려고 기다리는 직원 */
  awaiting: ReadonlySet<string | null>
  /** 이번 달 직원별 비용 */
  costs: ReadonlyMap<string, number>
}

export function heatOf(mode: HeatMode, floors: readonly Floor3d[], { staff, awaiting, costs }: HeatIn) {
  const byId = new Map(staff.map((s) => [s.id, s]))
  const valueOf = (id: string): number => {
    const s = byId.get(id)
    if (!s) return 0
    if (mode === 'cost') return costs.get(id) ?? 0
    const { act, mark } = actOf(s, [])
    if (mode === 'busy') return act === 'work' ? 1 : 0
    return mark === 'ask' || awaiting.has(id) ? 1 : 0
  }
  const rows = floors.map((f) => ({ floor: f.floor, rooms: f.rooms.filter((r) => r.staffIds.length).map((r) => ({ id: r.id, r: r.r, value: r.staffIds.reduce((n, id) => n + valueOf(id), 0) })) }))
  const most = Math.max(0, ...rows.flatMap((f) => f.rooms.map((r) => r.value)))
  const stepOf = (value: number) => (value > 0 ? Math.max(1, Math.ceil((value / most) * (HEAT_COLORS.length - 1))) : 0)
  return { most, floors: rows.map((f) => ({ floor: f.floor, total: f.rooms.reduce((n, r) => n + r.value, 0), rooms: f.rooms.map((r) => ({ ...r, step: stepOf(r.value) })) })) }
}
export type Heat3d = ReturnType<typeof heatOf>
