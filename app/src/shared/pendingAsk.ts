// 리더·팀원이 같은 질문을 결재함에 두 번 올리지 않게: 관련 직원이 이미 올려 대표 답을 기다리는 비슷한 질문을 찾는다 — electron 없이 테스트한다
// 지난 결정 자동 답(askDecision)보다 느슨하다: 답을 대신 정하는 게 아니라 "다시 묻지 말고 기다려라"로 돌려보내기만 하므로

import { isSameQuestion } from './askDecision.ts'
import { terms } from './knowledge.ts'

/** 낱말이 이보다 적은 짧은 질문은 isSameQuestion(글자가 거의 같음)으로만 본다 */
const MIN_TERMS = 6
/** 낱말이 이만큼 겹치면 같은 질문을 고쳐 쓴 것으로 본다 (자카드) */
export const PENDING_SIMILAR_MIN = 0.5
/** 짧은 쪽 낱말이 이만큼 긴 쪽에 들어 있으면 같은 질문에 설명을 덧붙인 것으로 본다 */
export const PENDING_CONTAINED_MIN = 0.8

export interface OpenAsk {
  staffId: string
  staffName: string
  questions: readonly { question: string }[]
}

export interface PendingDuplicate {
  staffName: string
  question: string
}

/** 두 질문이 같은 결정을 묻는지: 거의 같은 글이거나, 충분히 긴 질문끼리 낱말이 많이 겹친다 */
export function isSimilarQuestion(a: string, b: string): boolean {
  if (isSameQuestion(a, b)) return true
  const ta = terms(a)
  const tb = terms(b)
  if (ta.size < MIN_TERMS || tb.size < MIN_TERMS) return false
  let both = 0
  for (const x of ta) if (tb.has(x)) both++
  return both / (ta.size + tb.size - both) >= PENDING_SIMILAR_MIN || both / Math.min(ta.size, tb.size) >= PENDING_CONTAINED_MIN
}

/** 관련 직원(relatedIds)이 이미 올려 기다리는 질문 중 새 질문과 비슷한 것. 없으면 null */
export function findPendingDuplicate(open: readonly OpenAsk[], relatedIds: ReadonlySet<string>, questions: readonly { question: string }[]): PendingDuplicate | null {
  for (const ask of open) {
    if (!relatedIds.has(ask.staffId)) continue
    for (const q of questions) {
      const hit = ask.questions.find((p) => isSimilarQuestion(p.question, q.question))
      if (hit) return { staffName: ask.staffName, question: hit.question }
    }
  }
  return null
}
