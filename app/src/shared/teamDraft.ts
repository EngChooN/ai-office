// 말로 적어 팀·직원 만들기: AI에게 보낼 글과, AI가 준 초안을 안전한 값으로 다듬는 규칙.
// AI는 초안만 쓴다 — 만들기는 사람이 확인한 뒤 화면이 기존 createTeam·hire·updateStaff를 불러서 한다
import { jsonOf } from './aiJson.ts'
import { ROLE_PRESETS } from './types.ts'

/** 한 번에 준비하는 사람 수 */
export const TEAM_DRAFT_MAX = 5
export const TEAM_REQUEST_MAX = 2000
const NAME_MAX = 40
const ROLE_MAX = 40
const DUTY_MAX = 80
const GUIDE_MAX = 2000

export interface TeamDraftMember {
  /** 이미 있는(팀 없는) 직원이면 그 id, 새로 뽑으면 null */
  staffId: string | null
  name: string
  role: string
  /** 하는 일 한 줄 */
  duty: string
  /** 업무 지침 (이미 있는 직원은 지금 지침을 그대로 두므로 빈 글) */
  guide: string
}
export interface TeamDraft {
  /** 빈 글이면 팀 없이 직원만 */
  name: string
  description: string
  /** 첫 사람이 리더 */
  members: TeamDraftMember[]
}
export interface TeamDraftInput {
  request: string
  /** 고쳐 달라고 할 때: 지금 초안과 바꿀 점 */
  draft?: TeamDraft
  change?: string
}
export interface FreeStaff {
  id: string
  name: string
  role: string
}

export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max).trim() : '')
export const line = (v: unknown, max: number) => str(typeof v === 'string' ? v.replace(/\s+/g, ' ') : v, max)
export const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** 화면·원격에서 온 사람 목록 */
export const checkMembers = (list: readonly unknown[]): TeamDraftMember[] =>
  list.slice(0, TEAM_DRAFT_MAX).map((m) => {
    const x = rec(m)
    return { staffId: str(x.staffId, 80) || null, name: line(x.name, NAME_MAX), role: line(x.role, ROLE_MAX), duty: line(x.duty, DUTY_MAX), guide: str(x.guide, GUIDE_MAX) }
  })

/** 화면·원격에서 온 입력. 적은 말이 없으면 null */
export function checkTeamDraftInput(raw: unknown): TeamDraftInput | null {
  const o = rec(raw)
  const request = str(o.request, TEAM_REQUEST_MAX)
  if (!request) return null
  const change = str(o.change, TEAM_REQUEST_MAX)
  const d = rec(o.draft)
  if (!change || !Array.isArray(d.members)) return { request }
  return { request, change, draft: { name: line(d.name, NAME_MAX), description: line(d.description, DUTY_MAX), members: checkMembers(d.members) } }
}

/** 사람을 고르고 지침을 쓰는 규칙 (팀·프로젝트 공통) */
export const MEMBER_RULES: readonly string[] = [
  `- 꼭 필요한 사람만 1~${TEAM_DRAFT_MAX}명. 작은 일이면 1~2명으로 충분합니다.`,
  '- 첫 사람이 일을 이끕니다.',
  `- role은 되도록 이 중에서 글자 그대로 고르세요: ${ROLE_PRESETS.filter((r) => r !== '자유 직무').join(', ')}. 맞는 것이 없으면 짧은 직무 이름을 지으세요.`,
  '- name은 사람 이름처럼 짧게, duty는 하는 일을 쉬운 말 한 줄(40자 안팎)로 쓰세요.',
  '- guide는 그 직원이 늘 지킬 업무 지침 3~6줄입니다. 줄마다 "- "로 시작하고, 사용자가 말한 사정(업종·대상·말투)을 담으세요. 사용자가 말하지 않은 사실은 지어내지 마세요. 다른 직원의 이름은 쓰지 마세요(나중에 바뀔 수 있습니다).',
  '- 밖으로 보내거나 올리거나 지우거나 돈을 쓰는 일이 있으면 guide에 "먼저 보여 주고 확인받기"를 넣으세요.',
  '- 이 직원들이 못 하는 일(전화, 직접 방문, 사진 촬영 등)을 한다고 쓰지 마세요.',
]

export const TEAM_DRAFT_SYSTEM =
  '당신은 AI 직원 사무실 앱에서 팀을 꾸려 주는 도우미입니다. 사용자는 개발이나 AI를 모르는 사람입니다. 도구를 쓰지 말고, 설명 없이 JSON 하나만 출력하세요.'

export function teamDraftPrompt(input: TeamDraftInput, free: readonly FreeStaff[], takenNames: readonly string[]): string {
  return [
    `사용자가 맡기고 싶은 일:\n<request>\n${input.request}\n</request>`,
    ...(input.draft && input.change ? [`지금 초안:\n<draft>\n${JSON.stringify(input.draft)}\n</draft>`, `바꿔 달라는 점:\n<change>\n${input.change}\n</change>\n바꿔 달라는 점만 고치고 나머지는 그대로 두세요.`] : []),
    `팀 없이 쉬고 있는 직원(맞는 사람이 있으면 새로 뽑지 말고 staffId로 넣으세요):\n${free.length ? JSON.stringify(free) : '없음'}`,
    `이미 쓰는 이름(새 직원에게 쓰지 마세요): ${takenNames.join(', ') || '없음'}`,
    [
      '규칙:',
      '- 한 명이면 되는 일이거나 사용자가 직원 한 명만 원하면 팀 name을 빈 글로 두세요.',
      ...MEMBER_RULES,
      '- role을 뺀 글은 모두 사용자가 적은 말과 같은 언어로 쓰세요.',
    ].join('\n'),
    '{"name":"팀 이름 또는 빈 글","description":"팀이 하는 일 한 줄","members":[{"staffId":"기존 직원 id 또는 null","name":"이름","role":"직무","duty":"하는 일","guide":"- 지침\\n- 지침"}]}',
  ].join('\n\n')
}

/** AI 답을 초안으로. 쓸 사람이 한 명도 없으면 null */
export function parseTeamDraft(text: string, free: readonly FreeStaff[], takenNames: readonly string[]): TeamDraft | null {
  const raw = rec(jsonOf(text))
  const { members } = parseMembers(raw.members, free, takenNames)
  return members.length ? { name: line(raw.name, NAME_MAX), description: line(raw.description, DUTY_MAX), members } : null
}

/** AI가 고른 사람들. at[적은 차례] = 남은 차례 (빠진 사람은 없음) */
export function parseMembers(list: unknown, pool: readonly FreeStaff[], takenNames: readonly string[]): { members: TeamDraftMember[]; at: number[] } {
  const used = new Set(takenNames.map((n) => n.trim().toLocaleLowerCase()))
  const seen = new Set<string>()
  const members: TeamDraftMember[] = []
  const at: number[] = []
  for (const [i, m] of (Array.isArray(list) ? list : []).entries()) {
    if (members.length >= TEAM_DRAFT_MAX) break
    const x = rec(m)
    const duty = line(x.duty, DUTY_MAX)
    const mine = pool.find((s) => s.id === x.staffId)
    if (mine) {
      if (seen.has(mine.id)) {
        at[i] = members.findIndex((p) => p.staffId === mine.id)
        continue
      }
      seen.add(mine.id)
      at[i] = members.length
      members.push({ staffId: mine.id, name: mine.name, role: mine.role, duty, guide: '' })
      continue
    }
    const role = line(x.role, ROLE_MAX)
    const base = line(x.name, NAME_MAX - 3) || role
    if (!role || !base) continue
    // 이름이 겹치면 @이름으로 부를 때 헷갈리므로 숫자를 붙인다
    let name = base
    for (let n = 2; used.has(name.toLocaleLowerCase()); n++) name = `${base}${n}`
    used.add(name.toLocaleLowerCase())
    at[i] = members.length
    members.push({ staffId: null, name, role, duty, guide: str(x.guide, GUIDE_MAX) })
  }
  return { members, at }
}
