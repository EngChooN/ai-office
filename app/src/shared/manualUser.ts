import { pickResponder } from './mention.ts'
import type { Lab, Manual, Staff, Team } from './types'

// 새 매뉴얼을 쓸 사람을 앱이 고른다 — 저장만 하고 아무도 안 쓰는 일이 없게 (01-02 대표: 시안 feedback-0102/choices 5번).
// 한 명(한 팀)만 고른다: 여럿에게 한꺼번에 주면 뜻하지 않게 권한이 넓어진다

export type ManualUser = { kind: 'staff'; ids: string[]; names: string[] } | { kind: 'team' | 'lab'; id: string; name: string }

type StaffLike = Pick<Staff, 'id' | 'name' | 'role' | 'status' | 'teamId' | 'equipment'>
type TeamLike = Pick<Team, 'id' | 'name' | 'leadId' | 'manuals'>
type LabLike = Pick<Lab, 'id' | 'name' | 'leadId' | 'memberIds' | 'manuals'>

/** 이미 쓰는 사람이 있으면 그 사람들 (isNew=false), 없으면 내용에 맞는 직원·팀. 고를 수 없으면 null */
export function pickManualUser(m: Pick<Manual, 'name' | 'title' | 'description' | 'body' | 'kind'>, staff: StaffLike[], teams: TeamLike[], labs: LabLike[]): { user: ManualUser; isNew: boolean } | null {
  const leads = new Set([...teams, ...labs].map((x) => x.leadId))
  const fit = (among: StaffLike[]) => {
    const list = among.map((s) => ({ id: s.id, role: s.role, status: s.status, isOverBudget: false, isLead: leads.has(s.id) }))
    const id = pickResponder([m.title, m.description, m.body].filter(Boolean).join(' '), list)
    return among.find((s) => s.id === id)
  }
  if (m.kind === 'personal') {
    const using = staff.filter((s) => s.equipment.skills === 'all' || s.equipment.skills.includes(m.name))
    if (using.length) return { user: { kind: 'staff', ids: using.map((s) => s.id), names: using.map((s) => s.name) }, isNew: false }
    const one = fit(staff)
    return one ? { user: { kind: 'staff', ids: [one.id], names: [one.name] }, isNew: true } : null
  }
  const groups = [...teams.map((g) => ({ kind: 'team' as const, g, people: staff.filter((s) => s.teamId === g.id || s.id === g.leadId) })), ...labs.map((g) => ({ kind: 'lab' as const, g, people: staff.filter((s) => g.memberIds.includes(s.id)) }))]
  const using = groups.find((x) => x.g.manuals?.includes(m.name))
  if (using) return { user: { kind: using.kind, id: using.g.id, name: using.g.name }, isNew: false }
  const able = groups.filter((x) => x.people.length > 0)
  const one = fit(staff.filter((s) => able.some((x) => x.people.includes(s))))
  const group = one && able.find((x) => x.people.includes(one))
  return group ? { user: { kind: group.kind, id: group.g.id, name: group.g.name }, isNew: true } : null
}
