import type { Staff } from '@shared/types'
import { t } from '@shared/i18n'
import { isAwaitingTeam } from '@shared/delegation'
import type { Tone } from './parts'
import { badgeKindOf } from '../staffView'

/**
 * 머리 상태 배지 (시안 ST): ▶ 일하는 중 / ⏳ 확인 필요(n) / – 쉬는 중 / ! 문제 생김.
 * 결재가 기다리면 일하는 중이어도 '확인 필요'가 먼저 — 대표가 할 일이 있다는 뜻이라서.
 * 맡긴 팀원 일·백그라운드 작업을 기다리는 직원(isAwaitingTeam)도 일하는 중으로 본다
 */
export function staffTone(s: Pick<Staff, 'status' | 'approvals' | 'progress' | 'awaitingTeam' | 'backgroundWaiting'>): Tone {
  if (s.approvals.length > 0 || s.status === 'waiting') return 'wait'
  if (s.status === 'error' || s.progress?.state === 'error') return 'err'
  if (s.status === 'working' || s.status === 'netWait' || isAwaitingTeam(s)) return 'info'
  return 'neutral'
}

export function staffStatusText(s: Pick<Staff, 'status' | 'approvals' | 'progress' | 'awaitingTeam' | 'backgroundWaiting'>): string {
  const tone = staffTone(s)
  if (tone === 'wait') return s.approvals.length > 1 ? t('v2staff.status.waitingN', { n: s.approvals.length }) : t('v2staff.status.waiting')
  if (tone === 'err') return t('v2staff.status.error')
  if (s.status === 'netWait') return t('v2staff.status.netWait')
  if (tone === 'info') return t('v2staff.status.working')
  if (s.status === 'offline') return t('v2staff.status.offline')
  return t('v2staff.status.idle')
}

/**
 * 쉬는 중으로 보일 직원에게 요금제 한도 보류 항목이 있으면 그 항목 (feedback-1210 hold-A) — 머리 배지·구성원 줄이 '쉬는 중' 대신 '한도로 보류'를 쓴다.
 * 판정은 직원 목록과 같은 badgeKindOf(…, true) === 'held'. 일하는 중·확인·문제·퇴근이면 null
 */
export function shownHold<H>(s: Pick<Staff, 'status' | 'approvals' | 'progress' | 'awaitingTeam' | 'backgroundWaiting'>, held: H | null | undefined): H | null {
  return held && staffTone(s) === 'neutral' && badgeKindOf(s, true) === 'held' ? held : null
}
