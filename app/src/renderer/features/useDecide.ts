import { useCallback, useRef, useState } from 'react'
import { decideOutcome, type DecideOutcome } from './secretary/decideOutcome'

export type DecidePhase = 'idle' | 'busy' | 'done' | 'failed'
/** 실패 까닭: stale = 이미 끝난 결재라 거절됨(false) · error = 전하지 못함(오류·연결 끊김) */
export type DecideFailKind = 'stale' | 'error'

/** 결재 카드 하나의 승인·반려: 누르면 바로 '처리 중'(두 버튼 끔), 처리 결과를 확인한 뒤
 * 성공이면 'done'(카드를 숨긴다 — 이 카드 컴포넌트가 살아 있는 동안 늦게 온 옛 상태 알림에도 다시 나타나지 않는다), 실패면 'failed'(되돌려 다시 누를 수 있게).
 * 결재함 상세는 누른 쪽(allow)·누른 시각(pressedAt)·끝난 시각(settledAt)·실패 까닭(failKind)으로 처리 상황·완료·실패 상자를 그린다 */
export function useDecide(approvalId: string) {
  const [phase, setPhase] = useState<DecidePhase>('idle')
  const [last, setLast] = useState<{ allow: boolean; pressedAt: number; settledAt: number | null; failKind: DecideFailKind | null } | null>(null)
  const lock = useRef(false)
  const decide = useCallback(
    async (allow: boolean) => {
      if (lock.current) return
      lock.current = true
      setPhase('busy')
      const pressedAt = Date.now()
      setLast({ allow, pressedAt, settledAt: null, failKind: null })
      let failKind: DecideFailKind = 'stale'
      const outcome = await decideOutcome(async () => {
        try {
          return await window.office.decide(approvalId, allow)
        } catch (e) {
          failKind = 'error'
          throw e
        }
      }, allow)
      lock.current = outcome !== 'failed'
      setLast({ allow, pressedAt, settledAt: Date.now(), failKind: outcome === 'failed' ? failKind : null })
      setPhase(outcome === 'failed' ? 'failed' : 'done')
    },
    [approvalId],
  )
  return { phase, isBusy: phase === 'busy', isDone: phase === 'done', isFailed: phase === 'failed', decide, last }
}
