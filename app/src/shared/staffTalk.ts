// 직원 지침·설정을 말로 바꾸기: AI에게 보낼 글과 답 검사. AI는 바꿀 값만 제안하고, 적용은 사람이 누를 때 updateStaff·changeEngine으로 한다
import { jsonOf } from './aiJson.ts'
import { line, rec, str, TEAM_REQUEST_MAX } from './teamDraft.ts'
import { EFFORT_LEVELS, type AiProvider, type EffortChoice, type MemoryLength, type ModelChoice } from './types.ts'

// ── 업무 지침 ──

export const GUIDE_MAX = 8000
export interface GuideDraftInput {
  role: string
  /** 지금 지침 (없으면 빈 글) */
  guide: string
  request: string
}
export function checkGuideInput(raw: unknown): GuideDraftInput | null {
  const o = rec(raw)
  const request = str(o.request, TEAM_REQUEST_MAX)
  return request ? { request, role: line(o.role, 200), guide: str(o.guide, GUIDE_MAX) } : null
}
const GUIDE_RULES = [
  '- 지침은 그 직원이 일할 때 늘 지킬 약속입니다. 줄마다 "- "로 시작하고, 쉬운 말로 짧고 또렷하게 쓰세요.',
  '- 사용자가 말하지 않은 사실(가게 이름, 가격, 정책 등)은 지어내지 마세요.',
  '- 지금 지침에서 사용자가 바꾸라고 하지 않은 내용은 지우지 마세요. 특히 먼저 확인받으라는 약속은 사용자가 빼라고 할 때만 빼세요.',
]
export const GUIDE_SYSTEM = '당신은 AI 직원의 업무 지침을 대신 써 주는 도우미입니다. 사용자는 개발이나 AI를 모르는 사람입니다. 도구를 쓰지 말고, 완성한 지침 글만 출력하세요. 인사나 설명을 붙이지 마세요.'
export const guidePrompt = (i: GuideDraftInput) =>
  [
    `직무: ${i.role || '정하지 않음'}`,
    `지금 지침:\n<guide>\n${i.guide || '(없음)'}\n</guide>`,
    `사용자가 바라는 것:\n<request>\n${i.request}\n</request>`,
    ['규칙:', ...GUIDE_RULES, '- 지금 지침이 없으면 3~7줄로 새로 쓰세요.', '- 지금 지침이 있으면 그 언어로, 없으면 사용자가 적은 말의 언어로 쓰세요.'].join('\n'),
  ].join('\n\n')
/** 비었으면 null */
export function parseGuide(text: string): string | null {
  const raw = text.trim()
  const fence = raw.match(/^```[a-z]*\n([\s\S]*?)\n```$/i)
  return str(fence ? fence[1] : raw.replace(/^<guide>\s*|\s*<\/guide>$/g, ''), GUIDE_MAX) || null
}

// ── 직원 설정 ──

/** 여기서 못 바꾸는 것 — 어디서 하는지 화면이 알려 준다 */
export const STAFF_CANT = ['approval', 'folder', 'tools', 'schedule', 'look', 'other'] as const
export type StaffCant = (typeof STAFF_CANT)[number]
export interface StaffNow {
  name: string
  role: string
  guide: string
  provider: AiProvider
  model: ModelChoice
  effort: EffortChoice
  memory: MemoryLength
  fast: boolean
  isAutonomous: boolean
  teamId: string | null
}
export interface StaffOptions {
  models: readonly string[]
  teams: readonly { id: string; name: string }[]
  /** 연결된 AI */
  providers: readonly AiProvider[]
}
/** 지금과 다른 값만 담는다 */
export interface StaffChange {
  set: Partial<StaffNow>
  cant: StaffCant[]
}
const MEMORY: readonly MemoryLength[] = ['short', 'normal', 'long', 'full']
const EFFORTS: readonly EffortChoice[] = ['default', ...EFFORT_LEVELS]

export const STAFF_CHANGE_SYSTEM = '당신은 AI 직원의 설정을 사용자의 말대로 바꿔 주는 도우미입니다. 사용자는 개발이나 AI를 모르는 사람입니다. 도구를 쓰지 말고, 설명 없이 JSON 하나만 출력하세요.'
export const staffChangePrompt = (request: string, now: StaffNow, o: StaffOptions) =>
  [
    `사용자의 말:\n<request>\n${request}\n</request>`,
    `지금 설정:\n<now>\n${JSON.stringify(now)}\n</now>`,
    [
      '바꿀 수 있는 것 (말한 것과 꼭 필요한 것만, 나머지는 빼세요):',
      '- name: 이름 / role: 직무',
      '- guide: 업무 지침 전체 글. 말투·일하는 방법·지킬 약속에 관한 말은 여기에 반영하세요.',
      ...GUIDE_RULES.map((x) => `  ${x}`),
      `- provider: 일하는 AI. 쓸 수 있는 값 ${JSON.stringify(o.providers)} (claude = Claude, codex = GPT). 사용자가 AI 종류를 바꾸라고 할 때만. 바꾸면 model은 넣지 마세요.`,
      `- model: 쓸 수 있는 값 ${JSON.stringify(o.models)}. ${now.provider === 'claude' ? 'haiku는 빠르고 사용량이 적음, sonnet은 균형, opus는 똑똑하지만 사용량이 많음, fable은 가장 똑똑하고 사용량이 가장 많음, default는 자동.' : 'default는 자동.'}`,
      `- effort: 생각 깊이 ${JSON.stringify(EFFORTS)}. 깊을수록 꼼꼼하지만 느리고 사용량이 늘어남`,
      `- memory: 대화 기억 길이 ${JSON.stringify(MEMORY)}. 길수록 앞 대화를 오래 기억하지만 사용량이 늘어남`,
      '- fast: 빠르게 하기 (true/false). 빠르지만 사용량이 더 큼',
      '- isAutonomous: 중간에 되묻지 않고 끝까지 하기 (true/false). "덜 물어봐", "알아서 해"는 이것',
      `- teamId: 팀 id 또는 null(팀 없음). 팀 목록 ${JSON.stringify(o.teams)}`,
    ].join('\n'),
    `여기서 못 바꾸는 것을 부탁하면 set에 넣지 말고 cant에 넣으세요: approval(승인·결재를 받는 방식), folder(작업 폴더), tools(쓸 도구), schedule(정해진 시각에 일하기), look(생김새), other(그 밖). 지침에 적는 것으로 대신하지 마세요.`,
    '{"set":{},"cant":[]}',
  ].join('\n\n')

/** AI 답에서 쓸 수 있는 값만, 지금과 다른 것만 남긴다. 못 읽으면 null */
export function parseStaffChange(text: string, now: StaffNow, o: StaffOptions): StaffChange | null {
  const raw = jsonOf(text)
  if (!raw) return null
  const s = rec(rec(raw).set)
  const set: Partial<StaffNow> = {}
  const name = line(s.name, 40)
  const role = line(s.role, 40)
  const guide = str(s.guide, GUIDE_MAX)
  if (name && name !== now.name) set.name = name
  if (role && role !== now.role) set.role = role
  if (guide && guide !== now.guide.trim()) set.guide = guide
  if (o.providers.includes(s.provider as AiProvider) && s.provider !== now.provider) set.provider = s.provider as AiProvider
  else if (o.models.includes(s.model as string) && s.model !== now.model) set.model = s.model as ModelChoice
  if (EFFORTS.includes(s.effort as EffortChoice) && s.effort !== now.effort) set.effort = s.effort as EffortChoice
  if (MEMORY.includes(s.memory as MemoryLength) && s.memory !== now.memory) set.memory = s.memory as MemoryLength
  if (typeof s.fast === 'boolean' && s.fast !== now.fast) set.fast = s.fast
  if (typeof s.isAutonomous === 'boolean' && s.isAutonomous !== now.isAutonomous) set.isAutonomous = s.isAutonomous
  if ((s.teamId === null || o.teams.some((x) => x.id === s.teamId)) && s.teamId !== now.teamId) set.teamId = s.teamId as string | null
  const cant = rec(raw).cant
  return { set, cant: STAFF_CANT.filter((c) => Array.isArray(cant) && cant.includes(c)) }
}
