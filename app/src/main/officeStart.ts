import { t } from '../shared/i18n/index.ts'
import type { TKey } from '../shared/i18n/dict/index.ts'
import { checkStart, START_PLANS, START_STEPS, type StartInput, type StartPlanInput, type StartResult } from '../shared/office3dStarts.ts'
import type { Office } from './office'
import { hireMarket } from './staffPack'

/** 목표를 고르면 담당 직원·프로젝트·할 일 카드를 준비한다. 맞는 직원이 있으면 새로 뽑지 않고, 일은 시작하지 않는다 */
export function startGoal(office: Office, input: unknown): StartResult {
  const want = checkStart(input)
  if (!want) return { ok: false, message: t('d3.start.bad') }
  const { key, what, who } = want
  const plan = START_PLANS[key]
  const staffNow = () => office.snapshot().staff.filter((s) => s.kind === 'hired' && !s.isQuick && !s.isPractice)
  if (want.plan) return startPlan(office, key, what, want.plan, new Set(staffNow().map((s) => s.id)))
  const crew: string[] = []
  for (const c of plan.crew) {
    const mine = staffNow().find((s) => c.roles.includes(s.role) && !crew.includes(s.id))
    if (mine) {
      crew.push(mine.id)
      continue
    }
    const res = hireMarket(office, c.market, undefined)
    if (!res.ok || !res.staffIds[0]) return { ok: false, message: res.message }
    crew.push(res.staffIds[0])
  }
  if (want.staffId && staffNow().some((s) => s.id === want.staffId)) crew.push(want.staffId)
  const goal = who ? t('d3.start.goalFor', { what, who }) : what
  const lab = office.createLab({ name: what, goal, color: '#5B9BEF', cwd: null, leadId: crew[0] ?? null, memberIds: crew })
  const add = (title: string, detail: string, doneWhen: string | undefined, nth: number) => {
    const assigneeId = crew[plan.by[nth] ?? 0] ?? null
    return office.createTask({ title, detail, ...(doneWhen ? { doneWhen } : {}), teamId: null, labId: lab.id, assigneeId }).id
  }
  const steps =
    key === 'free'
      ? (want.steps ?? []).map((title, i) => add(title, t('d3.start.freeDetail', { goal, step: title }), undefined, i))
      : START_STEPS.map((n, i) => add(t(`d3.start.${key}.${n}` as TKey), `${t('d3.start.about', { goal })}\n\n${t(`d3.start.${key}.${n}.do` as TKey, { what })}`, t(`d3.start.${key}.${n}.done` as TKey), i))
  office.markStart(lab.id, { key, steps, paid: [], at: Date.now() })
  return { ok: true, message: t('d3.start.ready', { name: what }), labId: lab.id }
}

/** 사람이 확인한 계획 그대로 프로젝트와 할 일을 만든다 (일은 시작하지 않는다) */
function startPlan(office: Office, key: StartInput['key'], name: string, plan: StartPlanInput, known: ReadonlySet<string>): StartResult {
  const memberIds = [...new Set(plan.memberIds)].filter((id) => known.has(id))
  const goal = plan.goal || name
  const lab = office.createLab({ name, goal, color: '#5B9BEF', cwd: null, leadId: memberIds[0] ?? null, memberIds })
  const steps = plan.tasks.map((x) => {
    const assigneeId = x.staffId && memberIds.includes(x.staffId) ? x.staffId : (memberIds[0] ?? null)
    const detail = x.detail ? `${t('d3.start.about', { goal })}\n\n${x.detail}` : t('d3.start.freeDetail', { goal, step: x.title })
    return office.createTask({ title: x.title, detail, ...(x.doneWhen ? { doneWhen: x.doneWhen } : {}), teamId: null, labId: lab.id, assigneeId }).id
  })
  office.markStart(lab.id, { key, steps, paid: [], at: Date.now() })
  return { ok: true, message: t('d3.start.ready', { name }), labId: lab.id }
}
