// 완료 보고 증거 감지 — 기획서 8절. 표시만 하고 거절·재지시는 없다

import type { TaskEvidence } from './types.ts'

const HEX = /(?<![0-9A-Za-z_])[0-9a-f]{7,40}(?![0-9A-Za-z_])/gi
const TEST_WORD = /tsc|npm\s+(?:run\s+)?test|\btests?\b|testing|시험|테스트|검사|テスト|検査|测试|檢查|检查/i
const RESULT_WORD = /통과|실패|pass|fail|✓|✔|成功|失敗|通过|通過|합격|\d+\s*(?:건|개)/i
const NEGATION = /못\s*(?:돌|했|함|하|확인)|확인\s*못|안\s*돌|not\s+(?:run|checked|tested)|couldn'?t|could\s+not|did\s+not\s+run|didn'?t\s+run|unable\s+to|未実行|未確認|できなかった|実行していません|没能|未能|未运行|没有运行|未确认|没跑/i
const PATH_RE = /(?:^|[\s("'`])~?\/[^\s"'`()]+\.[A-Za-z0-9]{1,8}(?![\w/])/
const URL_RE = /https?:\/\/\S+/i

function hasCommitWord(text: string): boolean {
  for (const m of text.matchAll(HEX)) if (/\d/.test(m[0]) && /[a-f]/i.test(m[0])) return true
  return false
}

function hasTestLine(text: string): boolean {
  return text.split(/\r?\n/).some((l) => TEST_WORD.test(l) && RESULT_WORD.test(l) && !NEGATION.test(l))
}

export function evidenceOf(i: {
  result: string
  startCommit?: string | null
  reviewCommit?: string | null
  hasCapture?: boolean
  artifacts?: unknown[]
  resultFiles?: unknown[]
}): TaskEvidence {
  const text = i.result || ''
  return {
    commit: hasCommitWord(text) || (!!i.startCommit && !!i.reviewCommit && i.startCommit !== i.reviewCommit),
    test: hasTestLine(text),
    capture: !!i.hasCapture,
    file: !!i.artifacts?.length || !!i.resultFiles?.length || PATH_RE.test(text) || URL_RE.test(text),
  }
}

export const hasAnyEvidence = (e: TaskEvidence): boolean => e.commit || e.test || e.capture || e.file

/** '증거 없음' 표시를 달지 여부 */
export function lacksEvidence(
  task: { status: string; result: string; evidence?: TaskEvidence; plan?: unknown },
  children: { evidence?: TaskEvidence }[],
): boolean {
  if (!task.evidence) return false
  if (task.status !== 'review' && task.status !== 'done') return false
  if (!task.result?.trim()) return false
  if (task.plan) return !children.some((c) => c.evidence && hasAnyEvidence(c.evidence)) && !hasAnyEvidence(task.evidence)
  return !hasAnyEvidence(task.evidence)
}
