import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { approvalHeadline } from '@shared/approvalEffect'
import { formatElapsed } from '@shared/dashboard'
import type { Staff, Task } from '@shared/types'
import { t } from '@shared/i18n'
import { useNow } from '../status'
import { ToneMark } from './parts'
import { staffTone } from './staffTone'

/** 직원이 맡은 기획의 단계: 하위 업무 중 끝난 수 / 전체 (기획이 아니면 null) */
export function planSteps(task: Task | undefined, tasks: readonly Task[]): { title: string; done: number; total: number } | null {
  if (!task) return null
  const plan = task.plan ? task : task.parentId ? tasks.find((x) => x.id === task.parentId) : undefined
  if (!plan) return null
  const kids = tasks.filter((x) => x.parentId === plan.id)
  if (kids.length === 0) return null
  return { title: plan.title, done: kids.filter((k) => k.status === 'done').length, total: kids.length }
}

/** 직원이 지금 하고 있는 카드 (진행 중 칸, 최근 것) */
export function currentTask(staffId: string, tasks: readonly Task[]): Task | undefined {
  const mine = tasks.filter((x) => x.assigneeId === staffId).sort((a, b) => b.updatedAt - a.updatedAt)
  return mine.find((x) => x.status === 'doing')
}

/**
 * 넓은 패널 오른쪽 칸 (시안 staff-panel aside): "{이름} · 지금 하는 일" + 진행 막대·n/m단계, "오늘 · 끝낸 일 n건" + 보고·결과물 링크.
 * 쉬는 중이면 "쉬는 중 · 맡은 일 없음" + [일 시키기]
 */
export function NowAside({ staff, className }: { staff: Staff; className?: string }) {
  const tasks = useOffice((s) => s.tasks)
  const setView = useOffice((s) => s.setView)
  const openNewTask = useOffice((s) => s.openNewTask)
  const now = useNow(30_000)
  const tone = staffTone(staff)
  const task = currentTask(staff.id, tasks)
  const steps = planSteps(task, tasks)
  const elapsed = formatElapsed(now - staff.statusSince)
  const isIdle = tone === 'neutral'
  const first = staff.approvals[0]
  const line =
    tone === 'wait' && first
      ? t('v2staff.aside.waitApproval', { title: first.questions ? (first.questions[0]?.question ?? '') : approvalHeadline(first), time: elapsed })
      : tone === 'err'
        ? (staff.activity || t('v2staff.status.error'))
        : isIdle
          ? t('v2staff.aside.idle')
          : [staff.progress?.text || task?.title || staff.activity, elapsed].filter(Boolean).join(' · ')
  const pct = steps ? Math.round((steps.done / steps.total) * 100) : null
  const stepText = steps ? (tone === 'wait' ? t('v2staff.aside.stuck', { title: steps.title, done: steps.done, total: steps.total }) : `${steps.title} · ${t('v2staff.aside.step', { done: steps.done, total: steps.total })}`) : ''
  return (
    <aside aria-label={t('v2staff.aside.now', { name: staff.name })} className={cn('flex-col gap-4 overflow-y-auto border-l p-4', className)}>
      <section className="bg-(--surface-2) rounded-(--r-in) p-4">
        <h3 className="text-muted-foreground mb-1.5 text-xs leading-[18px] font-semibold">{t('v2staff.aside.now', { name: staff.name })}</h3>
        <p className="flex items-start gap-1.5 text-[13px] leading-5 [overflow-wrap:anywhere]">
          <ToneMark tone={tone} className={cn('mt-1', tone === 'err' && 'text-(--err)', tone === 'wait' && 'text-(--wait)')} />
          <span className="line-clamp-3">{line}</span>
        </p>
        {pct !== null && (
          <>
            <div className="bg-(--surface) mt-2 h-2 overflow-hidden rounded" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={stepText}>
              <i className="bg-primary block h-full" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-muted-foreground mt-1 text-xs leading-[18px]">{stepText}</p>
          </>
        )}
        {isIdle && (
          <Button size="sm" className="mt-3" onClick={() => openNewTask({ assigneeId: staff.id })}>
            {t('v2staff.assign')}
          </Button>
        )}
      </section>
      <section className="bg-(--surface-2) rounded-(--r-in) p-4">
        <h3 className="text-muted-foreground mb-1.5 text-xs leading-[18px] font-semibold">{t('v2staff.aside.today')}</h3>
        <p className="flex items-center gap-1.5 text-[13px] leading-5">
          <ToneMark tone="ok" className="text-(--ok)" />
          {t('v2staff.aside.doneCount', { n: staff.todayDone })}
        </p>
        <button type="button" onClick={() => setView('gallery')} className="text-primary py-2 text-[13px] font-semibold hover:underline">
          {t('v2staff.aside.results')} ›
        </button>
      </section>
    </aside>
  )
}
