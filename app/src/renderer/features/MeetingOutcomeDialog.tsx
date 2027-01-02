// 회의 결과 창 (시안 report/a/dlg-team.js meetingWin · dlg-team meeting-result / meeting-long).
// 회의 요약 3줄 + 할 일(펼치지 않아도 보임) → 결과 고르기(결재함에 올리기 · 결과물 만들기[화면·대시보드 / 정리 문서]) → 회의록 전체 보기.
// 긴 회의(800폭)는 고르기를 요약보다 위에. 왼쪽 '회의록만 남기기', 주 버튼 옆 '고름' 요약, 처리 중엔 '처리 중…'. 폰은 아래 시트(ui/dialog)
import { useState, type ReactNode } from 'react'
import { CheckIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Markdown } from '@/components/markdown'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { minutesMarkdown, parseActionItems } from '@shared/meetingOutcome'
import type { Meeting, MeetingOutcomeChoice } from '@shared/types'
import { t } from '@shared/i18n'
import { useMeetingChairId } from './MeetingLive'
import { fmtDur, MoreLink, StatusBadge } from './today/parts'
import { meetingSpan, minutesTopics } from './meeting/meetingView'

/** 할 일이 이보다 많거나 회의록이 길면 '긴 회의' 창 (800폭, 고르기를 위로) */
const TODO_SHOWN = 3
const LONG_LINES = 14

type Format = 'html' | 'md'

/** 회의가 끝난 뒤 결과 고르기. 그냥 닫으면 고르기 전 그대로 ('지금' 탭 결과 고르기 줄에서 다시 연다) */
export function MeetingOutcomeDialog({ meeting: m, onClose, onResolved }: { meeting: Meeting; onClose: () => void; onResolved?: (kind: 'plan' | 'artifact' | 'skip') => void }) {
  const [pick, setPick] = useState<'plan' | 'artifact'>('plan')
  const [format, setFormat] = useState<Format>('md')
  const [isFull, setIsFull] = useState(false)
  const [isMoreTodo, setIsMoreTodo] = useState(false)
  const [sending, setSending] = useState<'skip' | 'main' | null>(null)
  const chairId = useMeetingChairId(m)
  const chairName = useOffice((s) => s.staff.find((x) => x.id === chairId)?.name) ?? m.messages.find((x) => x.staffId === chairId)?.name ?? ''
  const items = parseActionItems(m.summary)
  const lineCount = m.summary.split('\n').filter((l) => l.trim()).length
  const isLong = items.length > TODO_SHOWN || lineCount > LONG_LINES
  const topics = minutesTopics(m.summary)
  const span = meetingSpan(m)
  const isBusy = sending !== null

  const resolve = async (choice: MeetingOutcomeChoice, which: 'skip' | 'main') => {
    setSending(which)
    try {
      if (!(await window.office.resolveMeetingOutcome(m.id, choice))) throw new Error('not resolved')
      const kind = choice.kind
      showToast({ kind: 'ok', title: t(kind === 'plan' ? 'v3meet.toast.plan' : kind === 'artifact' ? 'v3meet.toast.artifact' : 'v3meet.toast.skip'), desc: t('v3meet.toast.movedPast', { topic: m.topic }) })
      onResolved?.(kind)
      onClose()
    } catch {
      showToast({ kind: 'err', title: t('v3meet.toast.failed'), desc: t('v3meet.toast.failedDesc', { topic: m.topic }) })
    } finally {
      setSending(null)
    }
  }
  const submit = () => void resolve(pick === 'plan' ? { kind: 'plan' } : { kind: 'artifact', format }, 'main')

  const summary = (
    <section className="min-w-0">
      <h3 className="text-muted-foreground phone:text-base mb-2 flex items-center gap-2 text-[13px] leading-5 font-bold">
        {t('v3meet.dlg.summary')}
        {items.length > 0 && <span className="text-xs font-normal">{t('meeting.outcome.todoCount', { n: items.length })}</span>}
      </h3>
      <div className="phone:text-base phone:leading-6 rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px] [overflow-wrap:anywhere]">
        <div className="line-clamp-3">
          <Markdown>{minutesMarkdown(m.summary)}</Markdown>
        </div>
      </div>
      {items.length > 0 && (
        <>
          <TodoList items={items.slice(0, TODO_SHOWN)} />
          {items.length > TODO_SHOWN && (
            <>
              {isMoreTodo && <TodoList items={items.slice(TODO_SHOWN)} />}
              <MoreLink onClick={() => setIsMoreTodo((v) => !v)}>{isMoreTodo ? t('pending.less') : t('v3meet.dlg.moreTodo', { n: items.length - TODO_SHOWN })}</MoreLink>
            </>
          )}
        </>
      )}
    </section>
  )

  const choice = (
    <section className="min-w-0">
      <div className="text-muted-foreground phone:text-base mb-2 text-xs font-semibold">{t('v3meet.dlg.how')}</div>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('v3meet.dlg.how')}>
        <Choice isOn={pick === 'plan'} onPick={() => setPick('plan')} title={t('v3meet.outcome.plan')} desc={t('meeting.outcome.planDesc')} />
        <Choice isOn={pick === 'artifact'} onPick={() => setPick('artifact')} title={t('v3meet.outcome.artifact')} desc={t('v3meet.outcome.artifactDesc')}>
          {pick === 'artifact' && (
            <Segmented
              aria-label={t('v3meet.dlg.format')}
              value={format}
              onValueChange={setFormat}
              options={[
                { value: 'html', label: t('v3meet.format.html') },
                { value: 'md', label: t('v3meet.format.md') },
              ]}
              className="mt-2"
            />
          )}
        </Choice>
      </div>
    </section>
  )

  const full = (
    <div className="min-w-0">
      <MoreLink onClick={() => setIsFull((v) => !v)}>{isFull ? t('meeting.question.collapse') : topics > 1 ? t('v3meet.dlg.fullTopics', { n: topics }) : t('meeting.outcome.fullMinutes')}</MoreLink>
      {isFull && (
        <div className="phone:text-base phone:leading-6 max-h-[280px] overflow-y-auto rounded-(--r-in) bg-(--surface-2) p-3 text-sm leading-[22px] [overflow-wrap:anywhere]">
          <Markdown>{minutesMarkdown(m.summary)}</Markdown>
        </div>
      )}
    </div>
  )

  const pickNote =
    pick === 'plan' ? t('v3meet.dlg.pickPlan') : t('v3meet.dlg.pickArtifact', { format: t(format === 'html' ? 'v3meet.format.html' : 'v3meet.format.md'), name: chairName || t('v3meet.dlg.chairFallback') })

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()} win={{ w: 600 }}>
      <DialogContent className={cn('flex flex-col gap-4', isLong && 'max-w-[min(800px,calc(100vw-32px))]')}>
        <div className="flex flex-col gap-1 pr-8">
          <DialogTitle>{t('v3meet.dlg.title')}</DialogTitle>
          <DialogDescription>
            {[m.topic, chairName && t('meeting.live.chair', { name: chairName }), span > 0 && fmtDur(span), t('v3meet.meta.people', { n: m.participantIds.length })].filter(Boolean).join(' · ')}
          </DialogDescription>
        </div>
        {isLong ? (
          <>
            {choice}
            {summary}
          </>
        ) : (
          <>
            {summary}
            {choice}
          </>
        )}
        {full}
        <p className="text-muted-foreground phone:text-base m-0 text-xs">{t('v3meet.dlg.closeNote')}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-(--line) pt-3">
          <Button variant="ghost" disabled={isBusy} onClick={() => void resolve({ kind: 'skip' }, 'skip')} className="phone:order-3 phone:w-full">
            {sending === 'skip' ? t('v3meet.busy') : t('v3meet.outcome.skip')}
          </Button>
          <span className="grow phone:hidden" />
          <span className="phone:order-1 phone:w-full phone:text-base flex min-w-0 items-center gap-1.5 text-[13px] leading-5">
            <StatusBadge tone="info">{t('v3meet.dlg.picked')}</StatusBadge>
            <span className="min-w-0 [overflow-wrap:anywhere]">{pickNote}</span>
          </span>
          <Button disabled={isBusy} onClick={submit} className="phone:order-2 phone:w-full">
            {sending === 'main' ? t('v3meet.busy') : t(pick === 'plan' ? 'v3meet.outcome.plan' : 'v3meet.dlg.startMake')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TodoList({ items }: { items: { title: string; assignee: string | null }[] }) {
  return (
    <ul className="phone:text-base m-0 mt-2 flex list-none flex-col gap-1 p-0 text-[13px] leading-5">
      {items.map((it, i) => (
        <li key={i} className="flex min-w-0 gap-2">
          <span aria-hidden className="text-muted-foreground shrink-0">
            •
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {it.title}
            {it.assignee && <span className="text-muted-foreground"> — {it.assignee}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Choice({ isOn, onPick, title, desc, children }: { isOn: boolean; onPick: () => void; title: string; desc: string; children?: ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-(--r-in) bg-(--surface-2) p-3', isOn && 'bg-(--surface) shadow-[inset_0_0_0_2px_var(--primary)]')}>
      <button type="button" role="radio" aria-checked={isOn} onClick={onPick} className="phone:min-h-10 flex w-full min-w-0 items-start gap-2.5 text-left focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid">
        <span aria-hidden className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-(--input) text-xs font-extrabold', isOn && 'border-primary bg-primary text-white')}>
          {isOn && <CheckIcon strokeWidth={3.5} className="size-3" />}
        </span>
        <span className="min-w-0 flex-1">
          <b className="phone:text-base block text-sm leading-5 [overflow-wrap:anywhere]">{title}</b>
          <span className="text-muted-foreground phone:text-base block text-xs leading-[18px]">{desc}</span>
        </span>
      </button>
      {children && <div className="pl-[30px]">{children}</div>}
    </div>
  )
}
