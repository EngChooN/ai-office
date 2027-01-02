// 자리를 비운 동안 — 세 줄(끝난 일 · 막힌 일 · 정해 줄 일). 줄을 누르면 그 일로 간다. 아일랜드 한 줄(awayBand)에서 연다
import { AlertCircleIcon, CheckIcon, ChevronRightIcon, HourglassIcon, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useHeld } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { useOffice, type View } from '@/store'
import { t } from '@shared/i18n'
import type { PendingItem } from '@shared/todayQueue'
import { openResult } from '../results/useResults'
import { closeAway, useAwayReport, useAwayUi, useAwayWatch } from './useAway'

const more = (titles: string[]) => (titles.length > 1 ? t('away.andMore', { title: titles[0], n: titles.length - 1 }) : (titles[0] ?? ''))
const titleOf = (x: PendingItem) => {
  if ('task' in x) return x.task.title
  if (x.kind === 'decision') return x.decision.question
  return useOffice.getState().staff.find((s) => s.id === x.staffId)?.name ?? ''
}

function Row({ icon: Icon, tone, text, sub, onGo }: { icon: LucideIcon; tone: string; text: string; sub: string; onGo?: () => void }) {
  const body = (
    <>
      <Icon aria-hidden className={cn('size-5 shrink-0', onGo ? tone : 'text-muted-foreground')} />
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] leading-[22px] font-semibold phone:text-base">{text}</b>
        {sub && <span className="text-muted-foreground block truncate text-[13px] leading-5 phone:text-[15px]">{sub}</span>}
      </span>
      {onGo && <ChevronRightIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />}
    </>
  )
  const box = 'flex h-auto min-h-14 w-full min-w-0 items-center justify-start gap-3 rounded-(--r-in) px-3 py-2 text-left whitespace-normal'
  return onGo ? (
    <Button variant="ghost" className={cn(box, 'text-foreground font-normal')} onClick={onGo}>
      {body}
    </Button>
  ) : (
    <div className={cn(box, 'text-muted-foreground')}>{body}</div>
  )
}

/** 세 줄 창 (앱에 하나) */
export function AwayDialog() {
  useAwayWatch()
  const isOpen = useAwayUi((s) => s.isOpen)
  const report = useAwayReport()
  // 닫히는 동안 내용이 비지 않게
  const { held } = useHeld(report)
  if (!held) return null
  const { done, stuck, decide } = held
  const go = (view: View) => () => {
    closeAway()
    useOffice.getState().setView(view)
  }
  const seeDone = () => {
    closeAway()
    if (done.length === 1) openResult(done[0].id)
    else useOffice.getState().setView('gallery')
  }
  return (
    <Dialog open={isOpen && report !== null} onOpenChange={(v) => !v && closeAway()} win={{ w: 520, isAlone: true }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('away.title')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-1">
          <Row icon={CheckIcon} tone="text-(--ok)" text={done.length ? t('away.done', { n: done.length }) : t('away.none.done')} sub={more(done.map((x) => x.title))} onGo={done.length ? seeDone : undefined} />
          <Row icon={AlertCircleIcon} tone="text-(--err)" text={stuck.length ? t('away.stuck', { n: stuck.length }) : t('away.none.stuck')} sub={more(stuck.map(titleOf))} onGo={stuck.length ? go('today') : undefined} />
          <Row icon={HourglassIcon} tone="text-(--wait)" text={decide.length ? t('away.decide', { n: decide.length }) : t('away.none.decide')} sub={more(decide.map(titleOf))} onGo={decide.length ? go('inbox') : undefined} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
