import { useState } from 'react'
import { HelperPanel, HelpersToggle, useHelpersOpen } from '@/components/helper-badge'
import { PauseIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { type Staff, type StaffProgress, type Task } from '@shared/types'
import { useNow } from '../status'
import { formatElapsed } from '@shared/dashboard'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { internalName } from '@shared/instructionHead'
import { StateBadge, type Tone } from './parts'
import { currentTaskOf } from '@shared/todayQueue'
import { isDoneNotQuit } from '@shared/taskQuit'
import { HM } from './LogItems'

// 직원 패널 (시안 report/a/staff-panel.js, ux10 10번 통일안): 머리(얼굴 48·이름·직무·상태·[＋][⋯][✕]) → 상태 띠(결재·진행) → 알약 탭 3개(대화·결재·정보) → 내용 → 입력줄.
// 직원 종류(고용·외부·빠른 대화)·패널 폭·기기와 상관없이 같은 순서·모양. 자리는 본문 오른쪽에 붙는 칸(끌어서 폭 조절), 자리가 모자라면 본문 위에 겹친다

/** 진행 띠 배지 (진행 상태 → 시안 배지) */
export const RUN_BADGE: Record<StaffProgress['state'], { tone: Tone; key: TKey }> = {
  working: { tone: 'info', key: 'v2staff.run.badge' },
  queued: { tone: 'pause', key: 'v2staff.run.queued' },
  approval: { tone: 'wait', key: 'v2staff.run.approval' },
  error: { tone: 'err', key: 'v2staff.run.error' },
  netWait: { tone: 'neutral', key: 'v2staff.run.netWait' },
}

/** 직원이 맡은 기획의 단계: 하위 업무 중 끝난 수(그만둠 제외) / 전체 (기획이 아니면 null) */
export function planSteps(task: Task | null | undefined, tasks: readonly Task[]): { title: string; done: number; total: number } | null {
  if (!task) return null
  const plan = task.plan ? task : task.parentId ? tasks.find((x) => x.id === task.parentId) : undefined
  if (!plan) return null
  const kids = tasks.filter((x) => x.parentId === plan.id)
  if (kids.length === 0) return null
  // 그만둔 하위 업무는 끝난 수에 넣지 않는다
  return { title: plan.title, done: kids.filter(isDoneNotQuit).length, total: kids.length }
}

/**
 * 머리 아래 진행 띠 (시안 .staff-panel-run, ux10 10번): "▶ 진행 중 · {지시} · 3/5단계 · 12분째 · 오늘 끝낸 일 2 · 최근 14:05 [멈추기]" + 도우미 n명 ▾.
 * 예전 넓은 패널의 '지금 하는 일' 칸(단계·오늘 끝낸 일)을 이 한 줄에 합쳐 폭이 바뀌어도 열 수가 그대로다
 */
export function RunStrip({ staff, progress, lastAt, onStop }: { staff: Staff; progress: StaffProgress; lastAt: number | null; onStop: (() => void) | null }) {
  const now = useNow(30_000)
  const helpers = useHelpersOpen()
  const tasks = useOffice((s) => s.tasks)
  const badge = RUN_BADGE[progress.state]
  const steps = planSteps(currentTaskOf(staff, tasks), tasks)
  const text = [
    internalName(progress.text) ?? progress.text,
    steps ? t('v2staff.aside.step', { done: steps.done, total: steps.total }) : '',
    formatElapsed(now - staff.statusSince),
    staff.todayDone > 0 ? t('v2staff.run.todayDone', { n: staff.todayDone }) : '',
    lastAt ? t('v2staff.run.latest', { time: fmtDate(lastAt, HM) }) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div role="status" data-band className="bg-(--sel) @container shrink-0 px-4 py-2.5 text-[13px] leading-5 text-(--primary-press) phone:text-base phone:leading-6">
      <div className="flex flex-wrap items-center gap-2">
        <StateBadge tone={badge.tone}>{t(badge.key)}</StateBadge>
        <span className="min-w-[140px] flex-1 truncate" title={steps ? `${progress.text} · ${steps.title}` : progress.text}>
          {progress.requestedBy && `${t('progress.helpFrom', { name: progress.requestedBy })} · `}
          {text}
        </span>
        {onStop && (
          <Button size="sm" variant="ghost" onClick={onStop} title={t('v2staff.run.stopTitle')}>
            <PauseIcon /> {t('v2staff.run.stop')}
          </Button>
        )}
      </div>
      <div className="flex">
        <HelpersToggle staff={staff} isOpen={helpers.isOpen} onToggle={helpers.toggle} isStandalone />
      </div>
      <HelperPanel staff={staff} isOpen={helpers.isOpen} className="bg-(--surface) mt-1.5 rounded-(--r-in) border-t-0" />
    </div>
  )
}

/** 지금 검토를 기다리는 이 직원의 보고 카드 (검토 칸, 최근 것) */
export const reviewTaskOf = (staffId: string, tasks: readonly Task[]) =>
  tasks.filter((x) => x.assigneeId === staffId && x.status === 'review').sort((a, b) => b.updatedAt - a.updatedAt)[0]

/** 보고 검토 줄 (시안 long: 입력줄 위 [검토 완료][다시 요청]) — 업무 보드의 검토 카드와 같은 처리 */
export function ReviewRow({ task }: { task: Task }) {
  const [isRework, setIsRework] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const run = async (job: () => Promise<unknown>, done: TKey) => {
    setIsBusy(true)
    try {
      await job()
      showToast({ title: t(done), desc: task.title, taskId: task.id })
      setIsRework(false)
      setFeedback('')
    } catch {
      showToast({ kind: 'err', title: t('v2staff.review.failed'), desc: task.title })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="text-muted-foreground truncate text-xs phone:text-sm">{t('v2staff.review.label', { title: task.title })}</span>
      {isRework ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={t('v2staff.review.reworkPh')} aria-label={t('v2staff.review.reworkPh')} className="h-10 min-w-0 flex-1 basis-48" autoFocus />
          <Button size="sm" disabled={isBusy || !feedback.trim()} onClick={() => void run(() => window.office.reworkTask(task.id, feedback.trim()), 'v2staff.review.reworkToast')}>
            {t('v2staff.review.send')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setIsRework(false)}>
            {t('v2staff.review.cancel')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={isBusy} onClick={() => void run(() => window.office.updateTask(task.id, { status: 'done' }), 'v2staff.review.doneToast')}>
            {t('v2staff.review.done')}
          </Button>
          <Button size="sm" variant="outline" disabled={isBusy} onClick={() => setIsRework(true)}>
            {t('v2staff.review.rework')}
          </Button>
        </div>
      )}
    </div>
  )
}
