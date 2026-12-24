import { useState } from 'react'
import { CheckIcon, ChevronDownIcon, ListChecksIcon, PauseIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { doneCount, type WorkStep, type WorkSteps } from '@shared/workSteps'

/** 단계 카드: 할 일 목록을 완료·진행 중·대기로. 목록이 바뀌면 같은 카드가 제자리에서 바뀐다 (단체방·직원 패널·비서가 함께 쓴다) */
export function StepsCard({ steps, className }: { steps: WorkSteps; className?: string }) {
  const [isOpen, setIsOpen] = useState(true)
  const { items, isLive } = steps
  const done = doneCount(items)
  return (
    <section aria-label={t('steps.title')} data-steps-card className={cn('w-full max-w-[440px] min-w-0 overflow-hidden rounded-[18px] border bg-(--surface) text-foreground', className)}>
      <Button type="button" variant="ghost" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="h-auto min-h-10 w-full justify-start gap-2 rounded-none px-3.5 py-2 text-left text-sm leading-5 font-normal phone:min-h-12 phone:text-base">
        <ListChecksIcon aria-hidden className="text-primary size-4 shrink-0" />
        <b className="text-foreground min-w-0 flex-1 truncate font-semibold">{t('steps.title')}</b>
        <span className="text-muted-foreground shrink-0 text-xs tabular-nums phone:text-sm">{t('steps.count', { done, total: items.length })}</span>
        <ChevronDownIcon aria-hidden className={cn('text-muted-foreground size-4 shrink-0 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
      </Button>
      <div role="progressbar" aria-label={t('steps.title')} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done} className="bg-(--fill) h-[3px]">
        <span className="bg-(--ok) block h-full transition-[width] motion-reduce:transition-none" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      {isOpen && (
        <ol className="m-0 flex list-none flex-col gap-0.5 px-3.5 py-2">
          {items.map((item, i) => (
            <StepRow key={i} item={item} isLive={isLive} />
          ))}
        </ol>
      )}
    </section>
  )
}

function StepRow({ item, isLive }: { item: WorkStep; isLive: boolean }) {
  const isPaused = item.state === 'doing' && !isLive
  const label = item.state === 'done' ? t('steps.state.done') : item.state === 'todo' ? t('steps.state.todo') : t(isPaused ? 'steps.state.paused' : 'steps.state.doing')
  return (
    <li data-step-state={isPaused ? 'paused' : item.state} className="flex min-w-0 items-start gap-2.5 py-1 text-[13px] leading-5 phone:text-base phone:leading-6">
      <span aria-hidden className="mt-0.5 flex size-4 shrink-0 items-center justify-center phone:mt-1">
        {item.state === 'done' ? (
          <span className="bg-(--ok) flex size-4 items-center justify-center rounded-full text-(--surface)">
            <CheckIcon className="size-3" strokeWidth={3} />
          </span>
        ) : isPaused ? (
          <PauseIcon className="text-muted-foreground size-3.5" />
        ) : (
          <span className={cn('size-4 rounded-full border-2', item.state === 'doing' ? 'border-primary/25 border-t-primary animate-spin motion-reduce:animate-none' : 'border-muted-foreground/40')} />
        )}
      </span>
      <span className={cn('min-w-0 flex-1 [overflow-wrap:anywhere]', item.state === 'done' && 'text-muted-foreground', item.state === 'doing' && 'font-semibold')}>{item.text}</span>
      <span className={cn('shrink-0 text-xs leading-5 phone:text-sm phone:leading-6', item.state === 'done' ? 'text-(--ok)' : item.state === 'doing' && isLive ? 'text-primary' : 'text-muted-foreground')}>{label}</span>
    </li>
  )
}
