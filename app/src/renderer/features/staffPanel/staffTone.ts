import type { Staff } from '@shared/types'
import { t } from '@shared/i18n'
import type { Tone } from './parts'

/**
 * 머리 상태 배지 (시안 ST): ▶ 일하는 중 / ⏳ 확인 필요(n) / – 쉬는 중 / ! 문제 생김.
 * 결재가 기다리면 일하는 중이어도 '확인 필요'가 먼저 — 대표가 할 일이 있다는 뜻이라서
 */
export function staffTone(s: Pick<Staff, 'status' | 'approvals' | 'progress'>): Tone {
  if (s.approvals.length > 0 || s.status === 'waiting') return 'wait'
  if (s.status === 'error' || s.progress?.state === 'error') return 'err'
  if (s.status === 'working' || s.status === 'netWait') return 'info'
  return 'neutral'
}

export function staffStatusText(s: Pick<Staff, 'status' | 'approvals' | 'progress'>): string {
  const tone = staffTone(s)
  if (tone === 'wait') return s.approvals.length > 1 ? t('v2staff.status.waitingN', { n: s.approvals.length }) : t('v2staff.status.waiting')
  if (tone === 'err') return t('v2staff.status.error')
  if (s.status === 'netWait') return t('v2staff.status.netWait')
  if (tone === 'info') return t('v2staff.status.working')
  if (s.status === 'offline') return t('v2staff.status.offline')
  return t('v2staff.status.idle')
}
