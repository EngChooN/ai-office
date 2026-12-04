// 처리 대기 상세(질문·기획 확인·매뉴얼 단계 확인)의 보내기 결과 판단 — 화면 밖 순수 함수 (scripts/pendingDetailOutcome.test.mts)
// 상세는 같은 줄 키(plan:<업무>·run:<실행>)로 계속 살아 있어, 다음 단계·고친 기획안이 와도 컴포넌트 상태가 남는다.
// 그래서 상태에 '어느 확인 요청 것인지'(requestKey)를 함께 저장하고, 키가 다르면 처음(idle)으로 본다
import type { ProcessRun, TaskPlan } from '../../../shared/types.ts'
import { decideOutcome } from '../secretary/decideOutcome.ts'

export type SendPhase = 'idle' | 'busy' | 'done' | 'failed'
/** 실패 까닭: stale = 이미 끝난 요청이라 거절됨(false) · error = 전하지 못함(오류·연결 끊김) — useDecide와 같은 구분 */
export type SendFailKind = 'stale' | 'error'
export interface SendState<A extends string> {
  /** 어느 확인 요청에 대한 상태인지 (requestKey) */
  key: string
  phase: SendPhase
  act: A
  failKind: SendFailKind | null
}

/** 확인 요청 하나를 가리키는 키 */
export const questionRequestKey = (approvalId: string) => `q:${approvalId}`
/** 기획안: 다시 올릴 때마다 proposedAt이 새로 찍힌다 */
export const planRequestKey = (taskId: string, plan: Pick<TaskPlan, 'proposedAt'>) => `plan:${taskId}:${plan.proposedAt}`
/** 매뉴얼 단계: 확인 대기로 바뀔 때마다 updatedAt이 새로 찍힌다(다음 단계·다시 요청한 같은 단계·담당 없음 재확인 모두) */
export const runRequestKey = (run: Pick<ProcessRun, 'id' | 'stepIndex' | 'updatedAt'>) => `run:${run.id}:${run.stepIndex}:${run.updatedAt}`

/** 저장된 상태가 지금 보이는 확인 요청 것일 때만 쓴다 (다른 요청 것이면 null = 처음 상태) */
export function currentSend<A extends string>(saved: SendState<A> | null, key: string): SendState<A> | null {
  return saved && saved.key === key ? saved : null
}

/** 응답을 기다려 true일 때만 완료. false·응답 없음은 stale, 오류는 error 실패 */
export async function sendResult(run: () => Promise<unknown> | unknown): Promise<{ phase: 'done' | 'failed'; failKind: SendFailKind | null }> {
  let failKind: SendFailKind = 'stale'
  const outcome = await decideOutcome(async () => {
    try {
      return (await run()) === true
    } catch (e) {
      failKind = 'error'
      throw e
    }
  }, true)
  return outcome === 'failed' ? { phase: 'failed', failKind } : { phase: 'done', failKind: null }
}
