// 기획 단계 표시 (동시 진행·검토 생략 — docs/plans/plan-parallel-skip-review.md 2·3·6절)
// 저장된 표시 = 실제로 적용되는 표시라 그대로 보여 준다. 다만 화면도 앱 규칙(첫 단계·묶음 3단계 초과는 동시 아님, 연습 기획은 표시 없음)을 한 번 더 따른다.
// 같은 묶음에 담당이 같은 단계는 '동시에 진행' 대신 '같은 담당 — 차례로'(앱이 줄로 차례대로 처리하므로 화면이 거짓말하지 않게).
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { planGroups, planWarnings } from '@shared/planHandoff'
import type { TaskPlan } from '@shared/types'

export type StepMark = 'parallel' | 'sameStaff' | 'skipReview'

const TAG: Record<StepMark, { cls: string; label: 'wk.step.parallel' | 'wk.step.sameStaff' | 'wk.step.skipReview'; desc: 'wk.step.parallelDesc' | 'wk.step.sameStaffDesc' | 'wk.step.skipReviewDesc' }> = {
  parallel: { cls: 'bg-(--sel) text-(--primary-press)', label: 'wk.step.parallel', desc: 'wk.step.parallelDesc' },
  sameStaff: { cls: 'bg-(--wait-bg) text-(--wait)', label: 'wk.step.sameStaff', desc: 'wk.step.sameStaffDesc' },
  skipReview: { cls: 'bg-(--fill) text-muted-foreground', label: 'wk.step.skipReview', desc: 'wk.step.skipReviewDesc' },
}

type MarkPlan = Pick<TaskPlan, 'subtasks'>

/** 단계마다 붙일 표시 목록 (단계 번호 순). 표시가 하나도 없으면 모두 빈 배열 */
export function planStepMarks(plan: MarkPlan, isPractice = false): StepMark[][] {
  const subs = plan.subtasks
  const out: StepMark[][] = subs.map(() => [])
  if (isPractice) return out
  const inGroupAfterFirst = new Set(planGroups(subs, subs.length).flatMap((g) => g.slice(1)))
  const same = new Set(planWarnings(subs, () => null).sameStaff)
  subs.forEach((st, i) => {
    if (inGroupAfterFirst.has(i)) out[i].push(same.has(i) ? 'sameStaff' : 'parallel')
    if (st.skipsReview && i < subs.length - 1) out[i].push('skipReview')
  })
  return out
}

/** 동시에 시작하는 단계 수 (같은 담당이라 차례로 하는 단계는 빼고) */
export function parallelCount(marks: StepMark[][]): number {
  return marks.filter((m) => m.includes('parallel')).length
}

/** 단계 제목 아래 작은 꼬리표 줄 — 마우스를 올리면 뜻이 보이고, 뜻 전체는 목록 아래 PlanMarksLegend가 적는다 */
export function PlanStepTags({ marks, className }: { marks: StepMark[] | undefined; className?: string }) {
  if (!marks?.length) return null
  return (
    <span className={cn('mt-0.5 flex flex-wrap gap-1', className)}>
      {marks.map((k) => (
        <span key={k} title={t(TAG[k].desc)} className={cn('inline-flex h-5 items-center rounded-full px-2 text-[11px] leading-none font-semibold whitespace-nowrap phone:h-6 phone:text-xs', TAG[k].cls)}>
          {t(TAG[k].label)}
        </span>
      ))}
    </span>
  )
}

/** 표시가 하나라도 있는 기획에만: 쓰인 표시의 뜻 + '표시가 없는 단계는…' 한 줄. 폰은 마우스가 없어 뜻을 여기서 읽는다 */
export function PlanMarksLegend({ marks, className }: { marks: StepMark[][]; className?: string }) {
  const used = (['parallel', 'sameStaff', 'skipReview'] as const).filter((k) => marks.some((m) => m.includes(k)))
  if (!used.length) return null
  return (
    <div className={cn('text-muted-foreground flex flex-col gap-1 text-xs leading-[18px] phone:text-sm phone:leading-[22px]', className)} aria-label={t('wk.step.legendTitle')}>
      {used.map((k) => (
        <p key={k} className="m-0 flex min-w-0 items-start gap-1.5">
          <span className={cn('inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] leading-none font-semibold whitespace-nowrap phone:h-6 phone:text-xs', TAG[k].cls)}>{t(TAG[k].label)}</span>
          <span className="min-w-0 pt-px [overflow-wrap:anywhere] phone:pt-0.5">{t(TAG[k].desc)}</span>
        </p>
      ))}
      <p className="m-0 [overflow-wrap:anywhere]">{t('wk.step.legend')}</p>
    </div>
  )
}
