import { BotIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { isTaskAutonomous } from '@shared/autonomy'
import { t } from '@shared/i18n'
import type { Task } from '@shared/types'

// 자율 진행(묻지 않고 끝까지) 화면 조각: 업무 카드의 작은 표시·켜기 칸
// 휴대폰에서도 켜고 끈다 (휴대폰에서 켜면 PC에 알림이 간다)

/** 작은 표시 "🤖 자율" — 직원 카드·업무 카드 */
export function AutonomyBadge({ className, onClick, title }: { className?: string; onClick?: () => void; title?: string }) {
  const body = (
    <>
      <BotIcon className="size-3" />
      {t('autonomy.label')}
    </>
  )
  const cls = cn('border-status-working/60 text-status-working inline-flex w-fit items-center gap-0.5 rounded border px-1 text-[10px] font-semibold', className)
  if (!onClick) return <span className={cls} title={title ?? t('autonomy.badge')}>{body}</span>
  return (
    <button type="button" className={cn(cls, 'hover:bg-status-working/10')} title={title ?? t('autonomy.badge')} onClick={onClick}>
      {body}
    </button>
  )
}

/** 업무 카드의 자율 진행: 켜져 있으면 표시(직접 켠 카드면 눌러 끄기), 꺼져 있으면 끝나지 않은 카드에 켜기 칸 */
export function TaskAutonomy({ task }: { task: Task }) {
  const tasks = useOffice((s) => s.tasks)
  const isOn = isTaskAutonomous(task, (id) => tasks.find((x) => x.id === id))
  const set = (isAutonomous: boolean) => void window.office.updateTask(task.id, { isAutonomous })
  if (isOn) {
    // 상위 기획 카드에서 물려받은 자율은 상위 카드에서 끈다
    if (!task.isAutonomous) return <AutonomyBadge />
    return <AutonomyBadge onClick={() => set(false)} title={`${t('autonomy.badge')} · ${t('autonomy.turnOff')}`} />
  }
  if (task.status === 'done' || task.isPractice) return null
  return (
    <label className="hit-44 relative flex w-fit cursor-pointer items-start gap-2 text-sm" title={t('autonomy.hint')}>
      <input type="checkbox" className="accent-primary mt-0.5 size-6 shrink-0" checked={false} onChange={() => set(true)} />
      <span className="flex flex-col">
        <b className="font-semibold">{t('autonomy.fullRun')}</b>
        <span className="text-muted-foreground text-xs">{t('autonomy.fullRunNote')}</span>
      </span>
    </label>
  )
}
