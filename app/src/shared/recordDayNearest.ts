// 하루 기록 화면 '기록 있는 날 보기' — 빈 날에서 가장 가까운 기록 있는 날 (기록 = timeline·dailyReport가 읽는 같은 로그)

/**
 * 기록 있는 가장 가까운 날의 0시(ms): dateMs가 속한 날 앞(before)이면 그날 0시 전 마지막 기록, 뒤(after)면 다음 날 0시 뒤 첫 기록의 날.
 * findTs(경계, 방향) = 경계보다 앞의 가장 늦은 기록 시각 / 경계 이후 가장 이른 기록 시각 (없으면 null)
 */
export function nearestRecordDayOf(dateMs: number, direction: 'before' | 'after', findTs: (bound: number, direction: 'before' | 'after') => number | null): number | null {
  const d = new Date(dateMs)
  const bound = direction === 'before' ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
  const ts = findTs(bound, direction)
  if (ts === null) return null
  const hit = new Date(ts)
  return new Date(hit.getFullYear(), hit.getMonth(), hit.getDate()).getTime()
}
