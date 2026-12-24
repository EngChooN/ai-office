// 팀 이름 겹침 검사 — 메인(createTeam·updateTeam 거절)과 화면(미리 검사)이 같은 규칙을 쓴다
// 규칙: 앞뒤 공백은 무시하고 대소문자도 무시한다 ("디자인팀" = " 디자인팀 ", "Design" = "design").
// 다른 PC 프로젝트에서 보이는 팀(kind 'project')과 연습 회사 팀(isPractice — 첫 실제 고용 때 지워짐)은 겹침으로 치지 않는다

import type { Team } from './types'

/** 비교용 열쇠: 앞뒤 공백을 지우고 소문자로 */
export const teamNameKey = (name: string) => name.trim().toLocaleLowerCase()

/** 같은 이름의 팀이 이미 있으면 그 팀, 없으면 null. exceptId는 이름을 바꾸는 그 팀 자신 */
export function findSameNameTeam(name: string, teams: Iterable<Pick<Team, 'id' | 'name' | 'kind' | 'isPractice'>>, exceptId?: string) {
  const key = teamNameKey(name)
  if (!key) return null
  for (const t of teams) {
    if (t.id === exceptId || t.kind === 'project' || t.isPractice) continue
    if (teamNameKey(t.name) === key) return t
  }
  return null
}
