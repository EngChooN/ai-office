// 말로 적어 프로젝트 만들기: 목표·담당·할 일 초안. AI는 초안만 쓰고, 만들기는 사람이 확인한 뒤 hire·startGoal(plan)로 한다
import { START_KEYS, type StartKey } from './office3dSites.ts'
import { STEP_TITLE_MAX, TOPIC_MAX } from './office3dStarts.ts'
import { checkMembers, line, MEMBER_RULES, parseMembers, rec, str, TEAM_REQUEST_MAX, type FreeStaff, type TeamDraftMember } from './teamDraft.ts'
import { jsonOf } from './aiJson.ts'

export const PROJECT_TASKS_MAX = 8
export const TASK_DETAIL_MAX = 1000
export const TASK_DONE_MAX = 200
export const PROJECT_GOAL_MAX = 300

export interface ProjectDraftTask {
  title: string
  detail: string
  doneWhen: string
  /** 맡을 사람 (members 차례) */
  by: number
}
export interface ProjectDraft {
  /** 거리에 생길 건물 종류 */
  kind: StartKey
  name: string
  goal: string
  /** 첫 사람이 리더 */
  members: TeamDraftMember[]
  tasks: ProjectDraftTask[]
}
export interface ProjectDraftInput {
  request: string
  draft?: ProjectDraft
  change?: string
}

const kindOf = (v: unknown): StartKey => (START_KEYS.includes(v as StartKey) ? (v as StartKey) : 'free')
/** at: AI가 적은 사람 차례 → 남은 사람 차례 (빠진 사람이 맡은 일은 첫 사람에게) */
const tasksOf = (v: unknown, at: readonly number[]): ProjectDraftTask[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => rec(x))
    .map((x) => ({ title: line(x.title, STEP_TITLE_MAX), detail: str(x.detail, TASK_DETAIL_MAX), doneWhen: line(x.doneWhen, TASK_DONE_MAX), by: at[x.by as number] ?? 0 }))
    .filter((x) => x.title)
    .slice(0, PROJECT_TASKS_MAX)

export function checkProjectDraftInput(raw: unknown): ProjectDraftInput | null {
  const o = rec(raw)
  const request = str(o.request, TEAM_REQUEST_MAX)
  if (!request) return null
  const change = str(o.change, TEAM_REQUEST_MAX)
  const d = rec(o.draft)
  if (!change || !Array.isArray(d.members)) return { request }
  const members = checkMembers(d.members)
  return { request, change, draft: { kind: kindOf(d.kind), name: line(d.name, TOPIC_MAX), goal: line(d.goal, PROJECT_GOAL_MAX), members, tasks: tasksOf(d.tasks, members.map((_, i) => i)) } }
}

export const PROJECT_DRAFT_SYSTEM =
  '당신은 AI 직원 사무실 앱에서 프로젝트를 준비해 주는 도우미입니다. 사용자는 개발이나 AI를 모르는 사람입니다. 도구를 쓰지 말고, 설명 없이 JSON 하나만 출력하세요.'

export function projectDraftPrompt(input: ProjectDraftInput, staff: readonly FreeStaff[]): string {
  return [
    `사용자가 이루고 싶은 일:\n<request>\n${input.request}\n</request>`,
    ...(input.draft && input.change ? [`지금 초안:\n<draft>\n${JSON.stringify(input.draft)}\n</draft>`, `바꿔 달라는 점:\n<change>\n${input.change}\n</change>\n바꿔 달라는 점만 고치고 나머지는 그대로 두세요.`] : []),
    `지금 있는 직원(맞는 사람이 있으면 새로 뽑지 말고 staffId로 넣으세요):\n${staff.length ? JSON.stringify(staff) : '없음'}`,
    [
      '규칙:',
      '- name은 짧은 프로젝트 이름, goal은 무엇을 이루면 끝인지 쉬운 말 한두 문장.',
      `- kind는 가장 가까운 것 하나: app(앱·웹사이트·도구), shop(가게·판매·홍보), write(글·책·블로그), study(공부·조사), life(생활·취미), free(그 밖).`,
      ...MEMBER_RULES,
      `- tasks는 차례대로 3~${PROJECT_TASKS_MAX}개. 하나가 한 번에 맡길 만한 크기여야 하고, 앞일의 결과를 뒷일이 이어받게 하세요.`,
      '- title은 40자 안쪽, detail은 직원에게 주는 지시 2~4문장, doneWhen은 다 됐다고 볼 기준 한 문장, by는 맡을 사람의 members 차례(0부터).',
      '- 사용자가 정해 줘야 하는 것이 있으면 첫 할 일에서 사용자에게 물어보게 하세요.',
      '- 이 글은 사용자가 그대로 읽습니다. 글 안에서 사용자를 가리킬 때는 "사용자" 대신 "대표님"(다른 언어면 그 언어의 자연스러운 말)이라고 쓰세요.',
      '- kind, role을 뺀 글은 모두 사용자가 적은 말과 같은 언어로 쓰세요.',
    ].join('\n'),
    '{"kind":"free","name":"이름","goal":"목표","members":[{"staffId":"기존 직원 id 또는 null","name":"이름","role":"직무","duty":"하는 일","guide":"- 지침\\n- 지침"}],"tasks":[{"title":"할 일","detail":"지시","doneWhen":"기준","by":0}]}',
  ].join('\n\n')
}

/** AI 답을 초안으로. 이름·사람·할 일 중 하나라도 없으면 null */
export function parseProjectDraft(text: string, staff: readonly FreeStaff[]): ProjectDraft | null {
  const raw = rec(jsonOf(text))
  const { members, at } = parseMembers(raw.members, staff, staff.map((s) => s.name))
  const tasks = tasksOf(raw.tasks, at)
  const name = line(raw.name, TOPIC_MAX)
  return members.length && tasks.length && name ? { kind: kindOf(raw.kind), name, goal: line(raw.goal, PROJECT_GOAL_MAX), members, tasks } : null
}
