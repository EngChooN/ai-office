import { ROLE_PRESETS } from './types.ts'
import { t, type TKey } from './i18n/index.ts'

// 직원 추가 '업무 지침' 도우미: 직무별 기본 지침, 예시 칩, 직무 바뀔 때 자동 채움 규칙

const PROMPT_KEY: Partial<Record<(typeof ROLE_PRESETS)[number], TKey>> = {
  팀장: 'hireGuide.prompt.lead',
  '프론트엔드 개발자': 'hireGuide.prompt.frontend',
  '백엔드 개발자': 'hireGuide.prompt.backend',
  '코드 리뷰어': 'hireGuide.prompt.reviewer',
  QA: 'hireGuide.prompt.qa',
  기획자: 'hireGuide.prompt.planner',
  리서처: 'hireGuide.prompt.researcher',
  디자이너: 'hireGuide.prompt.designer',
  '고객 응대(CS)': 'hireGuide.prompt.cs',
  마케터: 'hireGuide.prompt.marketer',
  '심부름 직원': 'hireGuide.prompt.errand',
}

/** 예시 칩 — 누르면 지침 칸에 한 줄 더한다 */
export const GUIDE_CHIPS: readonly TKey[] = ['hireGuide.chip.polite', 'hireGuide.chip.ask', 'hireGuide.chip.table']

/** 직무에 맞는 기본 지침 (프리셋이 아닌 직무·자유 직무는 빈 글) */
export function defaultGuideFor(role: string): string {
  const key = PROMPT_KEY[role as (typeof ROLE_PRESETS)[number]]
  return key ? t(key) : ''
}

/** 직무를 바꿀 때의 지침: 비었거나 이전 직무의 기본 지침 그대로면 새 직무의 기본 지침으로, 사람이 고쳤으면 그대로 둔다 */
export function guideAfterRoleChange(current: string, fromRole: string, toRole: string): string {
  const isUntouched = current.trim() === '' || current.trim() === defaultGuideFor(fromRole).trim()
  return isUntouched ? defaultGuideFor(toRole) : current
}

/** 칩 문구를 지침 끝에 한 줄로 더한다. 이미 있으면 그대로 */
export function addGuideLine(current: string, line: string): string {
  const bullet = `- ${line}`
  if (current.split('\n').some((l) => l.trim() === bullet)) return current
  const base = current.replace(/\s+$/, '')
  return base ? `${base}\n${bullet}` : bullet
}
