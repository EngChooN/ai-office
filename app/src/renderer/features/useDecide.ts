import { useCallback, useMemo } from 'react'
import { runDecide, useDecidePhases, type DecideVia } from './today/decidePhases'
import { useOffice } from '@/store'
import { showToast } from '@/lib/toast'
import { t } from '@shared/i18n'
import { approvalLock, approvalLockText } from '@shared/approvalDetailUi'

export type DecidePhase = 'idle' | 'busy' | 'done' | 'failed'
/** 실패 까닭: stale = 이미 끝난 결재라 거절됨(false) · error = 전하지 못함(오류·연결 끊김) */
export type DecideFailKind = 'stale' | 'error'

/** 결재 카드 하나의 승인·반려: 누르면 바로 '처리 중'(두 버튼 끔), 처리 결과를 확인한 뒤
 * 성공이면 'done'(카드를 숨긴다 — 늦게 온 옛 상태 알림에도 다시 나타나지 않는다), 실패면 'failed'(되돌려 다시 누를 수 있게).
 * 상태는 결재 id마다 저장소(today/decidePhases)에 둔다 — 상세가 다시 그려지거나 다른 화면에서 같은 결재를 보아도 처리 중·완료·실패가 이어진다.
 * 결재함 상세는 누른 쪽(allow)·누른 시각(pressedAt)·끝난 시각(settledAt)·실패 까닭(failKind)·버튼(via)으로 처리 상황·완료·실패 상자를 그린다.
 * via='rule'은 '앞으로 묻지 않기'(approveAlways) — 같은 흐름을 거쳐 완료·실패 상자가 똑같이 뜬다 */
export function useDecide(approvalId: string) {
  const entry = useDecidePhases((s) => s[approvalId])
  const phase: DecidePhase = entry?.phase ?? 'idle'
  const last = useMemo(
    () => (entry ? { allow: entry.allow, pressedAt: entry.at, settledAt: entry.settledAt ?? null, failKind: entry.failKind ?? null, via: entry.via, blockReason: entry.blockReason ?? null } : null),
    [entry],
  )
  const decide = useCallback(
    (allow: boolean, via?: Exclude<DecideVia, 'revise'>) => {
      // 업무 연습의 허락은 [허용]만 해 볼 수 있다 — 반려는 보내지 않고 안내만 (처리 중·실패 상자도 띄우지 않는다)
      if (!allow && isPracticeApproval(approvalId)) {
        showToast({ title: t('tutorial.task.approval.rejectBlocked') })
        return Promise.resolve()
      }
      return runDecide(approvalId, allow, via, () => (via === 'rule' ? window.office.approveAlways(approvalId) : window.office.decide(approvalId, allow))).then((blocked) => {
        // 뒤쪽이 허락을 막음: 결재는 대기 그대로 — 까닭만 알린다 (어느 화면에서 눌렀든 같은 글)
        if (blocked) showDecideBlocked(approvalId, blocked)
      })
    },
    [approvalId],
  )
  /** 실패한 것을 같은 버튼으로 다시 */
  // '고쳐 달라'(revise)는 사유가 필요해 여기서 다시 보내지 않는다 — 결재 상세의 입력칸 [다시 시도]가 맡는다
  const retry = useCallback(() => (last && last.via !== 'revise' ? decide(last.allow, last.via) : Promise.resolve()), [decide, last])
  return { phase, isBusy: phase === 'busy', isDone: phase === 'done', isFailed: phase === 'failed', decide, retry, last }
}

/** 뒤쪽이 허락을 막았을 때 알림 (결재는 대기 그대로) — runDecide를 직접 부르는 곳도 쓴다 */
export function showDecideBlocked(approvalId: string, reason: string) {
  showToast({ kind: 'err', title: t('approvalDetail.block.toast'), desc: blockText(approvalId, reason) })
}

/** 막힌 까닭 글: 결재의 정리본(detail)으로 받는 사람 미확인·목록 생략·본문 잘림을 가른다. 정리본이 없으면 이유 코드로 */
function blockText(approvalId: string, reason: string): string {
  const d = useOffice.getState().staff.flatMap((s) => s.approvals).find((a) => a.id === approvalId)?.detail
  const lock = approvalLock(d)
  return approvalLockText(lock?.kind ?? (reason === 'recipient_unknown' ? 'recipientUnknown' : 'listCut'))
}

/** 연습 직원에게 온 허락인지 (업무 연습의 가짜 허락) */
const isPracticeApproval = (approvalId: string) => useOffice.getState().staff.some((s) => s.isPractice && s.approvals.some((a) => a.id === approvalId))
