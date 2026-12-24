import { TEAM_COLORS, type Lab, type ProcessRun, type Staff, type Task, type Team } from '@shared/types'
import { findSameNameTeam } from '@shared/teamName'
import { isAwaitingTeam } from '@shared/delegation'
import { currentTaskOf, type PendingItem } from '@shared/todayQueue'
import { t } from '@shared/i18n'

/** 팀 구성 화면의 한 줄 = 팀 또는 프로젝트(저장은 Lab, 끝낸 프로젝트는 endedAt이 있다) */
export type OrgGroup = { kind: 'team'; team: Team } | { kind: 'project'; lab: Lab }

/** 팀 '하는 일' 최대 글자 수 */
export const TEAM_DESC_MAX = 80

export const groupId = (g: OrgGroup) => (g.kind === 'team' ? g.team.id : g.lab.id)
export const groupName = (g: OrgGroup) => (g.kind === 'team' ? g.team.name : g.lab.name)
export const groupColor = (g: OrgGroup) => (g.kind === 'team' ? g.team.color : g.lab.color)
export const groupLeadId = (g: OrgGroup) => (g.kind === 'team' ? g.team.leadId : g.lab.leadId)
/** 팀은 '하는 일', 프로젝트는 '목표' */
export const groupText = (g: OrgGroup) => (g.kind === 'team' ? (g.team.description ?? '') : g.lab.goal)
export const groupRefDocs = (g: OrgGroup) => (g.kind === 'team' ? g.team.refDocs : g.lab.refDocs) ?? []
export const groupManuals = (g: OrgGroup) => (g.kind === 'team' ? g.team.manuals : g.lab.manuals) ?? []
export const isEndedGroup = (g: OrgGroup) => g.kind === 'project' && Boolean(g.lab.endedAt)

/** 보일 사람: 팀은 소속 고용 직원, 프로젝트는 멤버 순서대로 (리더가 맨 앞) */
export function groupMembers(g: OrgGroup, hired: Staff[]): Staff[] {
  const list = g.kind === 'team' ? hired.filter((s) => s.teamId === g.team.id) : g.lab.memberIds.map((id) => hired.find((s) => s.id === id)).filter((s): s is Staff => Boolean(s))
  const lead = groupLeadId(g)
  return [...list.filter((s) => s.id === lead), ...list.filter((s) => s.id !== lead)]
}

/** 아직 안 쓴 색을 먼저 고른다 (다 썼으면 차례대로) */
export function nextColor(used: string[]): string {
  return TEAM_COLORS.find((c) => !used.includes(c)) ?? TEAM_COLORS[used.length % TEAM_COLORS.length]
}

export function setGroupLead(g: OrgGroup, leadId: string | null) {
  return g.kind === 'team' ? window.office.updateTeam(g.team.id, { leadId }) : window.office.updateLab(g.lab.id, { leadId })
}

/**
 * 사람과 리더를 한꺼번에 바꾼다. 팀은 빠진 사람을 무소속으로, 들어온 사람을 이 팀으로 옮긴 뒤 리더를 정한다
 * (옮길 때 main이 이전 팀의 리더 자리를 비운다)
 */
export async function saveGroupPeople(g: OrgGroup, hired: Staff[], memberIds: string[], leadId: string | null) {
  const lead = leadId && memberIds.includes(leadId) ? leadId : null
  if (g.kind === 'project') return window.office.updateLab(g.lab.id, { memberIds, leadId: lead })
  const now = hired.filter((s) => s.teamId === g.team.id).map((s) => s.id)
  for (const id of now) if (!memberIds.includes(id)) await window.office.updateStaff(id, { teamId: null })
  for (const id of memberIds) if (!now.includes(id)) await window.office.updateStaff(id, { teamId: g.team.id })
  await window.office.updateTeam(g.team.id, { leadId: lead })
}

/**
 * 팀에 직원을 한 명씩 넣는다. 끊겨도 나머지는 계속 시도하고, 넣은 사람·못 넣은 사람을 돌려준다
 * (팀은 만들었지만 일부만 저장된 경우 화면이 사람별로 보여 주고 못 넣은 사람만 다시 시도한다)
 */
export async function addToTeam(teamId: string, ids: string[]): Promise<{ added: string[]; failed: string[]; reason: string }> {
  const added: string[] = []
  const failed: string[] = []
  let reason = ''
  for (const id of ids) {
    try {
      await window.office.updateStaff(id, { teamId })
      added.push(id)
    } catch (e) {
      failed.push(id)
      reason ||= errorText(e)
    }
  }
  return { added, failed, reason }
}

/** 화면에 보일 오류 문구 (Electron IPC 포장·오류 이름 접두어를 지운다) */
export const errorText = (e: unknown) => (e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']*': /, '').replace(/^(?:[A-Z]\w*)?Error: /, '') : String(e))

/** BlockedError 이유 (IPC를 건너오면 reason 필드는 사라지고 글자만 남으므로 둘 다 본다) */
export function blockedReason(e: unknown): string | null {
  const reason = (e as { reason?: unknown } | null)?.reason
  if (typeof reason === 'string') return reason
  const msg = e instanceof Error ? e.message : ''
  return /BlockedError/.test(msg) ? 'blocked' : null
}

// ── 같은 이름 팀 ──

/** 같은 이름 팀이 있으면 그 팀 (화면에서 미리 막는다 — 메인도 같은 규칙으로 거절한다) */
export const sameNameTeam = (name: string, teams: readonly Team[], exceptId?: string) => findSameNameTeam(name, teams, exceptId)

/** 같은 이름일 때 보여 줄 다른 이름 예 2개: '디자인2팀'처럼 숫자를 붙인 것 + 쓰지 않은 예시 이름 */
export function freeNameExamples(name: string, teams: readonly Team[], examples: readonly string[]): string[] {
  const base = name.trim()
  const out: string[] = []
  // 한국어 '○○팀'은 '○○2팀', 그 밖은 '이름 2'
  for (let n = 2; n < 50 && out.length === 0; n++) {
    const cand = base.endsWith('팀') && base.length > 1 ? `${base.slice(0, -1)}${n}팀` : `${base} ${n}`
    if (!sameNameTeam(cand, teams)) out.push(cand)
  }
  for (const ex of examples) if (out.length < 2 && !sameNameTeam(ex, teams) && !out.includes(ex)) out.push(ex)
  return out
}

// ── 상태 ──

export type GroupTone = 'ok' | 'wait' | 'err' | 'info' | 'neutral'

/** 줄·상세 머리 상태 한 마디: 문제 → 확인 기다림(결재 수) → n명 일하는 중 → 모두 쉬는 중 */
export function groupStatus(members: readonly Staff[], waitingN: number): { tone: GroupTone; text: string } {
  const problem = members.filter((s) => s.status === 'error').length
  if (problem) return { tone: 'err', text: t('v3org.st.problem', { n: problem }) }
  if (waitingN) return { tone: 'wait', text: t('v3org.st.waiting', { n: waitingN }) }
  const working = members.filter((s) => s.status === 'working' || s.status === 'netWait' || isAwaitingTeam(s)).length
  if (working) return { tone: 'info', text: t('v3org.st.working', { n: working }) }
  return { tone: 'neutral', text: members.length ? t('v3org.st.resting') : t('v3org.st.nobody') }
}

/** 이 묶음 사람들이 대표를 기다리는 일 (결재함과 같은 목록에서 사람으로 거른다. 실패는 결재함에 없으므로 뺀다) */
export function groupPending(items: readonly PendingItem[], members: readonly Staff[]): PendingItem[] {
  const ids = new Set(members.map((s) => s.id))
  return items.filter((it) => it.kind !== 'failed' && it.staffId !== null && ids.has(it.staffId))
}

/** 진행 중인 일: 사람마다 지금 하는 업무 카드 + 이 묶음 범위의 매뉴얼 절차(진행·확인 중) */
export function groupWork(g: OrgGroup, members: readonly Staff[], tasks: readonly Task[], runs: readonly ProcessRun[]): { tasks: { staff: Staff; task: Task }[]; runs: ProcessRun[] } {
  const scope = g.kind === 'team' ? 'team' : 'lab'
  const id = groupId(g)
  const groupRuns = runs.filter((r) => r.scope.kind === scope && r.scope.id === id && (r.status === 'running' || r.status === 'checking'))
  const runTaskIds = new Set(groupRuns.map((r) => r.taskId).filter(Boolean))
  const list: { staff: Staff; task: Task }[] = []
  for (const s of members) {
    const task = currentTaskOf(s, tasks)
    if (task && !runTaskIds.has(task.id)) list.push({ staff: s, task })
  }
  return { tasks: list, runs: groupRuns }
}

/** 이 묶음에 맡긴 업무 카드 (최근 것부터) — 일 시키기 창 '최근 맡긴 일' */
export function groupTasks(g: OrgGroup, tasks: readonly Task[]): Task[] {
  const id = groupId(g)
  return tasks.filter((x) => (g.kind === 'team' ? x.teamId === id : x.labId === id) && !x.isPractice).sort((a, b) => b.createdAt - a.createdAt)
}
