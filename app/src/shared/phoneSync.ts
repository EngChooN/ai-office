// 폰 첫 화면 '마지막 확인 · 새로고침'과 '쉬는 동안 기다리는 일' 판단 (시안 12개 6번 폰) — 화면 글자 없이 계산만 (시험 가능)

/** 폰 앱의 알림 받지 않는 시간 (안드로이드 QuietHours와 같은 규칙). 분은 하루 중 0~1439 */
export interface QuietHours {
  isOn: boolean
  startMin: number
  endMin: number
}

/** 이만큼 지나면 '오래됨'(새 내용이 있을 수 있어요) */
export const SYNC_OLD_MS = 30 * 60_000
/** 쉬는 시간이 끝난 뒤 이 시간 동안은 '쉬는 동안 기다리는 일'을 보여 준다 */
export const QUIET_AFTER_MS = 3 * 60 * 60_000

export function isQuietAt(q: QuietHours | null | undefined, minuteOfDay: number): boolean {
  if (!q?.isOn || q.startMin === q.endMin) return false
  return q.startMin < q.endMin ? minuteOfDay >= q.startMin && minuteOfDay < q.endMin : minuteOfDay >= q.startMin || minuteOfDay < q.endMin
}

export type SyncTone = 'first' | 'ok' | 'old' | 'fail'

/** 마지막 확인 줄의 상태: 연결이 끊겼거나 새로고침이 실패하면 fail, 확인한 적 없으면 first, 30분 넘으면 old */
export function syncTone(p: { lastSyncAt: number | null; now: number; isFailed: boolean; isConnected: boolean }): SyncTone {
  if (p.isFailed || !p.isConnected) return p.lastSyncAt == null && p.isConnected ? 'first' : 'fail'
  if (p.lastSyncAt == null) return 'first'
  return p.now - p.lastSyncAt > SYNC_OLD_MS ? 'old' : 'ok'
}

/** 가장 최근 쉬는 시간 구간(시작·끝, 밀리초). 지금이 안이면 끝은 앞으로의 시각. 꺼져 있으면 null */
export function lastQuietWindow(q: QuietHours | null | undefined, now: number): { start: number; end: number; isNow: boolean } | null {
  if (!q?.isOn || q.startMin === q.endMin) return null
  const day = new Date(now)
  day.setHours(0, 0, 0, 0)
  const at = (dayOffset: number, min: number) => {
    const d = new Date(day)
    d.setDate(d.getDate() + dayOffset)
    d.setMinutes(min)
    return d.getTime()
  }
  const span = q.startMin < q.endMin ? 0 : 1
  // 어제·오늘 시작한 구간 중 지금 이전에 시작한 가장 늦은 것
  for (const off of [0, -1]) {
    const start = at(off, q.startMin)
    if (start > now) continue
    const end = at(off + span, q.endMin)
    return { start, end, isNow: now < end }
  }
  return null
}

/**
 * '쉬는 동안 기다리는 일 N건': 쉬는 시간 안이거나 끝난 지 3시간 안일 때, 그 구간에 생겨 아직 기다리는 일 수.
 * 0건이거나 꺼져 있으면 null (줄을 그리지 않는다)
 */
export function quietWaiting(q: QuietHours | null | undefined, now: number, createdAts: readonly number[]): { count: number; isNow: boolean } | null {
  const w = lastQuietWindow(q, now)
  if (!w) return null
  if (!w.isNow && now - w.end > QUIET_AFTER_MS) return null
  const until = Math.min(w.end, now)
  const count = createdAts.filter((at) => at >= w.start && at <= until).length
  return count > 0 ? { count, isNow: w.isNow } : null
}

/** "22:00" */
export const quietHhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
