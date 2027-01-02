// 한마디로 회사 차리기: 직원·첫 업무·반복할 일 초안 (01-02 대표). AI는 초안만 쓰고, 만들기는 사람이 확인한 뒤 화면이 hire·createTask·saveSchedule로 한다
import { jsonOf } from './aiJson.ts'
import { checkMembers, line, MEMBER_RULES, parseMembers, rec, str, TEAM_REQUEST_MAX, type FreeStaff, type TeamDraftMember } from './teamDraft.ts'

export const COMPANY_TASKS_MAX = 3
export const COMPANY_REPEATS_MAX = 3
const TITLE_MAX = 60
const DETAIL_MAX = 1000
const NAME_MAX = 40
const WORK_MAX = 120

export interface CompanyDraftTask {
  title: string
  detail: string
  /** 맡을 사람 (members 차례) */
  by: number
}
export interface CompanyDraftRepeat extends CompanyDraftTask {
  /** 0=일 ~ 6=토 */
  weekdays: number[]
  /** HH:MM */
  time: string
}
export interface CompanyDraft {
  /** 둘 이상이면 만들 팀 이름 */
  name: string
  /** 하는 일 한 줄 (우리 회사 정보가 비어 있으면 채운다) */
  work: string
  members: TeamDraftMember[]
  tasks: CompanyDraftTask[]
  repeats: CompanyDraftRepeat[]
}
export interface CompanyDraftInput {
  request: string
  draft?: CompanyDraft
  change?: string
}

const taskOf = (x: Record<string, unknown>, at: readonly number[]): CompanyDraftTask => {
  const title = line(x.title, TITLE_MAX)
  return { title, detail: str(x.detail, DETAIL_MAX) || title, by: at[x.by as number] ?? 0 }
}
const listOf = (v: unknown) => (Array.isArray(v) ? v : []).map((x) => rec(x))
const tasksOf = (v: unknown, at: readonly number[]) => listOf(v).map((x) => taskOf(x, at)).filter((x) => x.title).slice(0, COMPANY_TASKS_MAX)
/** 요일이 없거나 시각이 이상하면 그 일은 뺀다 */
const repeatsOf = (v: unknown, at: readonly number[]): CompanyDraftRepeat[] =>
  listOf(v)
    .map((x) => ({
      ...taskOf(x, at),
      weekdays: [...new Set((Array.isArray(x.weekdays) ? x.weekdays : []).filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b),
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.time)) ? String(x.time) : '',
    }))
    .filter((x) => x.title && x.weekdays.length && x.time)
    .slice(0, COMPANY_REPEATS_MAX)

export function checkCompanyDraftInput(raw: unknown): CompanyDraftInput | null {
  const o = rec(raw)
  const request = str(o.request, TEAM_REQUEST_MAX)
  if (!request) return null
  const change = str(o.change, TEAM_REQUEST_MAX)
  const d = rec(o.draft)
  if (!change || !Array.isArray(d.members)) return { request }
  const members = checkMembers(d.members)
  const same = members.map((_, i) => i)
  return { request, change, draft: { name: line(d.name, NAME_MAX), work: line(d.work, WORK_MAX), members, tasks: tasksOf(d.tasks, same), repeats: repeatsOf(d.repeats, same) } }
}

export const COMPANY_DRAFT_SYSTEM =
  '당신은 AI 직원 사무실 앱에서 회사를 차려 주는 도우미입니다. 사용자는 개발이나 AI를 모르는 사람이고, 짧게 한마디만 합니다. 도구를 쓰지 말고, 설명 없이 JSON 하나만 출력하세요.'

export function companyDraftPrompt(input: CompanyDraftInput, staff: readonly FreeStaff[]): string {
  return [
    `사용자가 한 말:\n<request>\n${input.request}\n</request>`,
    ...(input.draft && input.change ? [`지금 초안:\n<draft>\n${JSON.stringify(input.draft)}\n</draft>`, `바꿔 달라는 점:\n<change>\n${input.change}\n</change>\n바꿔 달라는 점만 고치고 나머지는 그대로 두세요.`] : []),
    `지금 있는 직원(맞는 사람이 있으면 새로 뽑지 말고 staffId로 넣으세요):\n${staff.length ? JSON.stringify(staff) : '없음'}`,
    [
      '규칙:',
      '- name은 짧은 팀 이름, work는 이 회사가 하는 일 한 줄. 사용자가 말한 것만 쓰세요.',
      ...MEMBER_RULES,
      `- tasks는 오늘 바로 시작해서 곧 결과를 볼 수 있는 첫 업무 1~${COMPANY_TASKS_MAX}개. 사용자가 자료를 주지 않아도 시작할 수 있는 것으로 고르고, 모르는 사실은 결과 안에서 물어보게 하세요.`,
      `- repeats는 되풀이하면 도움이 되는 일 0~${COMPANY_REPEATS_MAX}개. weekdays는 0=일요일 ~ 6=토요일, time은 "09:00" 꼴. 꼭 필요한 것만 넣으세요.`,
      '- tasks와 repeats는 글쓰기·계획·정리·조사처럼 앱 안에서 끝나는 일만. 밖으로 보내기, 올리기, 결제는 넣지 마세요.',
      '- title은 30자 안쪽, detail은 직원에게 주는 지시 2~4문장, by는 맡을 사람의 members 차례(0부터).',
      '- 글 안에서 사용자를 가리킬 때는 "대표님"(다른 언어면 그 언어의 자연스러운 말)이라고 쓰세요.',
      '- role을 뺀 글은 모두 사용자가 적은 말과 같은 언어로 쓰세요.',
    ].join('\n'),
    '{"name":"팀 이름","work":"하는 일 한 줄","members":[{"staffId":"기존 직원 id 또는 null","name":"이름","role":"직무","duty":"하는 일","guide":"- 지침\\n- 지침"}],"tasks":[{"title":"첫 업무","detail":"지시","by":0}],"repeats":[{"title":"반복할 일","detail":"지시","by":0,"weekdays":[1],"time":"09:00"}]}',
  ].join('\n\n')
}

/** AI 답을 초안으로. 사람이나 첫 업무가 없으면 null */
export function parseCompanyDraft(text: string, staff: readonly FreeStaff[]): CompanyDraft | null {
  const raw = rec(jsonOf(text))
  const { members, at } = parseMembers(raw.members, staff, staff.map((s) => s.name))
  const tasks = tasksOf(raw.tasks, at)
  return members.length && tasks.length ? { name: line(raw.name, NAME_MAX), work: line(raw.work, WORK_MAX), members, tasks, repeats: repeatsOf(raw.repeats, at) } : null
}
