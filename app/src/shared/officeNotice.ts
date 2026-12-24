// 대표에게 알린 앱 안내(사용량 80%·100%, 한도 보류·재개, 완전 자율 마침)의 최근 기록.
// 대화방에는 올리지 않는다 — PC는 앱 알림, 휴대폰·원격 화면은 스냅샷으로 받아 화면 위 한 줄로 알리고, 지난 것은 사용량 화면에서 다시 본다

/** usage = Claude 사용량, usageCodex = GPT 사용량 */
export type OfficeNoticeKind = 'usage' | 'usageCodex' | 'held' | 'resumed' | 'autoDone'

export interface OfficeNotice {
  /** 알린 시각(ms)에서 만든 번호 — 늘 앞의 것보다 크다 */
  id: number
  at: number
  kind: OfficeNoticeKind
  title: string
  body: string
}

/** 남겨 두는 개수 */
export const OFFICE_NOTICE_MAX = 10

/** 새 안내를 끝에 붙인다 (오래된 것부터 버린다) */
export function addOfficeNotice(list: readonly OfficeNotice[], input: Omit<OfficeNotice, 'id'>): OfficeNotice[] {
  const id = Math.max(input.at, (list.at(-1)?.id ?? 0) + 1)
  return [...list, { id, ...input }].slice(-OFFICE_NOTICE_MAX)
}

/** 저장된 값 읽기 — 모양이 다른 것은 버린다 */
export function readOfficeNotices(raw: unknown): OfficeNotice[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((n): n is OfficeNotice => !!n && typeof n.id === 'number' && typeof n.at === 'number' && typeof n.kind === 'string' && typeof n.title === 'string' && typeof n.body === 'string').slice(-OFFICE_NOTICE_MAX)
}

/**
 * 이 기기가 아직 못 본 안내 가운데 한 줄로 띄울 것 (최근 것 하나와 못 본 개수) + 이제 본 것으로 적을 번호.
 * seen이 null이면 처음 켠 기기 — 지난 안내는 띄우지 않는다 (사용량 화면에는 있다)
 */
export function freshOfficeNotice(list: readonly OfficeNotice[], seen: number | null): { show: OfficeNotice | null; count: number; seen: number } {
  const last = list.at(-1)?.id ?? 0
  if (seen === null) return { show: null, count: 0, seen: last }
  const fresh = list.filter((n) => n.id > seen)
  return { show: fresh.at(-1) ?? null, count: fresh.length, seen: Math.max(seen, last) }
}
