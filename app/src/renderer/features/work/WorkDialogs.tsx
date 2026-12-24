// 업무 창 모음 (시안 dlg-work.js): 카드 상세 · 지우기 확인 · 다시 요청 · 담당 고르기 · 대표 응답 대기 목록 · 매뉴얼 단계 확인 · 결과물 상세/보기.
// App에 한 번 붙어 있고, 어디서든 workUi의 open…()으로 연다
import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, PauseIcon, PlayIcon, Trash2Icon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Markdown } from '@/components/markdown'
import { AttachmentView } from '@/components/attachments'
import { ArtifactViewer } from '@/components/artifact-viewer'
import { useManualLabelOf } from '@/components/slash-menu'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { EXIT_MS, useExit, useHeld } from '@/lib/motion'
import { useOffice } from '@/store'
import { t, tr } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { workStateOf } from '@shared/workWait'
import { planFromFocus, type Approval, type Task } from '@shared/types'
import { useNow } from '../status'
import { Avatar } from '../StaffCard'
import { josa, lastAt } from './boardModel'
import { openResult } from './BoardCard'
import { clockLabel, FaceName, Impact, More, Quote, Section, sinceLabel, subj } from './parts'
import { TaskCardDialog } from './TaskCardDialog'
import { ArtifactDetailDialog } from './ArtifactDetailDialog'
import { WorkDialog } from './WorkDialog'
import { closeWorkCard, openArtifactViewer, openManualStep, openWorkCard, runWork, useWorkUi } from './workUi'

export function WorkDialogs() {
  // 알림 "계획은 그대로예요"를 누르면 그 업무 카드를 계획 탭으로 (대표 결정 12-09)
  useEffect(
    () =>
      window.office.onFocus((focus) => {
        const taskId = planFromFocus(focus)
        if (taskId) openWorkCard(taskId, 'plan')
      }),
    [],
  )
  // 창들은 닫힌 뒤에도 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: card, isOpen: isCardOpen } = useHeld(useWorkUi((s) => s.card))
  const viewer = useWorkUi((s) => s.viewer)
  return (
    <>
      {card && <TaskCardDialog key={card.nonce} taskId={card.taskId} initialTab={card.tab} open={isCardOpen} onOpenChange={(o) => !o && closeWorkCard()} />}
      <DeleteTaskDialog />
      <StopTaskDialog />
      <ReworkDialog />
      <AssignDialog />
      <WaitListDialog />
      <ManualStepDialog />
      <ArtifactDetailDialog />
      <ArtifactViewer artifact={viewer} onClose={() => useWorkUi.setState({ viewer: null })} />
    </>
  )
}

const useTask = (id: string | null) => useOffice((s) => (id ? s.tasks.find((tk) => tk.id === id) : undefined))

/** 업무 지우기 확인 (대표 확정): 하위 업무는 남고, 진행 중이면 직원 일도 멈춘다(메인 deleteTask), 결과물·대화 기록은 남는다 */
function DeleteTaskDialog() {
  const { held: task, isOpen } = useHeld(useTask(useWorkUi((s) => s.deleteId)))
  const subs = useOffice((s) => (task ? s.tasks.filter((tk) => tk.parentId === task.id).length : 0))
  const assignee = useOffice((s) => (task?.assigneeId ? s.staff.find((x) => x.id === task.assigneeId) : undefined))
  const close = () => useWorkUi.setState({ deleteId: null })
  if (!task) return null
  const isRunning = task.status === 'doing'
  const points: { tag: 'stays' | 'stops'; text: string }[] = [
    ...(isRunning ? [{ tag: 'stops' as const, text: t('wk.del.running', { name: subj(assignee?.name ?? '') }) }] : []),
    ...(subs > 0 ? [{ tag: 'stays' as const, text: t('wk.del.subs', { n: subs }) }] : []),
    { tag: 'stays', text: t('wk.del.records') },
  ]
  const confirm = async () => {
    close()
    const ok = await runWork(task.title, () => window.office.deleteTask(task.id).then(() => true))
    if (ok) {
      if (useWorkUi.getState().card?.taskId === task.id) closeWorkCard()
      showToast(t('wk.toast.deleted', { title: task.title }))
    }
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      size="confirm"
      isVertical
      title={t('wk.del.title', { title: task.title })}
      desc={t('wk.del.desc')}
      actions={
        <>
          <Button variant="outline" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" onClick={() => void confirm()}>
            <Trash2Icon />
            {t('wk.del.confirm')}
          </Button>
        </>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {points.map((p) => (
          <li key={p.text} className="flex min-w-0 items-start gap-2.5 text-sm leading-[22px] phone:text-base phone:leading-6">
            <span className={cn('mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs leading-[18px] font-bold phone:text-base phone:leading-6', p.tag === 'stops' ? 'bg-(--err-bg) text-(--err)' : 'bg-(--ok-bg) text-(--ok)')}>{t(p.tag === 'stops' ? 'wk.del.stops' : 'wk.del.stays')}</span>
            <span className="min-w-0">{p.text}</span>
          </li>
        ))}
      </ul>
    </WorkDialog>
  )
}

const STOP_TEXT = {
  task: { title: 'wk.stopDlg.task', desc: 'wk.stopDlg.taskDesc', confirm: 'wk.act.stop' },
  plan: { title: 'wk.stopDlg.plan', desc: 'wk.stopDlg.planDesc', confirm: 'wk.act.stopPlan' },
  drop: { title: 'wk.stopDlg.drop', desc: 'wk.stopDlg.dropDesc', confirm: 'planCard.stop' },
} as const

/** 멈추기 확인 (window.confirm 대신 앱 창): 업무 멈추기 · 기획 전체 멈추기 · 기획 확인 대기 카드 그만두기 — 모두 stopTask */
function StopTaskDialog() {
  const liveStop = useWorkUi((s) => s.stop)
  const liveTask = useTask(liveStop?.taskId ?? null)
  const { held, isOpen } = useHeld(useMemo(() => (liveStop && liveTask ? { stop: liveStop, task: liveTask } : null), [liveStop, liveTask]))
  const close = () => useWorkUi.setState({ stop: null })
  if (!held) return null
  const { stop, task } = held
  const text = STOP_TEXT[stop.kind]
  const confirm = () => {
    close()
    void runWork(task.title, () => window.office.stopTask(task.id))
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      size="confirm"
      isVertical
      title={t(text.title, { title: task.title })}
      actions={
        <>
          <Button variant="outline" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" onClick={confirm}>
            <PauseIcon />
            {t(text.confirm)}
          </Button>
        </>
      }
    >
      <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{t(text.desc)}</p>
    </WorkDialog>
  )
}

/** 검토(·완료) 카드 '다시 요청': 고칠 점을 적어 같은 담당에게 다시 맡긴다 (reworkTask) */
function ReworkDialog() {
  const id = useWorkUi((s) => s.reworkId)
  const { held: task, isOpen } = useHeld(useTask(id))
  const assignee = useOffice((s) => (task?.assigneeId ? s.staff.find((x) => x.id === task.assigneeId) : undefined))
  const [text, setText] = useState('')
  // 열 때 비운다 (닫히는 동안은 쓴 글을 그대로 둔다)
  useEffect(() => {
    if (id) setText('')
  }, [id])
  const close = () => useWorkUi.setState({ reworkId: null })
  if (!task) return null
  const send = async () => {
    const feedback = text.trim()
    close()
    const ok = await runWork(task.title, () => window.office.reworkTask(task.id, feedback).then(() => true))
    if (ok) showToast(t('wk.toast.reworked'))
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      size="confirm"
      isVertical
      title={t('wk.rework.title')}
      desc={t('wk.rework.desc', { name: assignee?.name ?? '' })}
      actions={
        <>
          <Button variant="outline" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void send()} disabled={!assignee}>
            {t('wk.rework.send')}
          </Button>
        </>
      }
    >
      <Quote className="text-muted-foreground line-clamp-3">{task.title}</Quote>
      <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t('wk.rework.ph')} aria-label={t('wk.rework.ph')} />
    </WorkDialog>
  )
}

/** 담당 없는 카드 '담당 고르기' — 담당만 정하거나 바로 맡기고 시작 */
function AssignDialog() {
  const id = useWorkUi((s) => s.assignId)
  const { held: task, isOpen } = useHeld(useTask(id))
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const [pick, setPick] = useState('')
  // 열 때 비운다 (닫히는 동안은 고른 값을 그대로 둔다)
  useEffect(() => {
    if (id) setPick('')
  }, [id])
  const close = () => useWorkUi.setState({ assignId: null })
  if (!task) return null
  const who = staff.find((s) => s.id === pick)
  const apply = async (isStart: boolean) => {
    if (!pick) return
    close()
    await runWork(task.title, async () => {
      await window.office.updateTask(task.id, { assigneeId: pick })
      if (isStart) await window.office.assignTask(task.id, pick)
    })
    if (isStart && who) showToast({ title: t('wk.toast.started', { name: who.name }), desc: task.title, taskId: task.id })
  }
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      size="confirm"
      isVertical
      title={t('wk.assign.title')}
      desc={t('wk.assign.desc', { title: task.title })}
      actions={
        <>
          <Button variant="outline" onClick={() => void apply(false)} disabled={!pick}>
            {t('wk.assign.only')}
          </Button>
          <Button onClick={() => void apply(true)} disabled={!pick}>
            <PlayIcon />
            {t('wk.new.start')}
          </Button>
        </>
      }
    >
      <NativeSelect value={pick} onChange={(e) => setPick(e.target.value)} aria-label={t('wk.new.who')} className="w-full">
        <option value="">{t('wk.new.whoNone')}</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} · {roleLabel(s.role)}
          </option>
        ))}
      </NativeSelect>
    </WorkDialog>
  )
}

type WaitRow = { task: Task; since: number; kind: string; impact?: { text: string; warn?: boolean }[]; btn: string; onClick: () => void }

/** 대표 응답을 기다리는 일 (D12): 오래 기다린 순, 줄마다 종류·대기 시간·영향 줄·바로 처리 버튼(첫 줄만 주 버튼) */
function WaitListDialog() {
  const isOpen = useWorkUi((s) => s.isWaitListOpen)
  const tasks = useOffice((s) => s.tasks)
  const staffList = useOffice((s) => s.staff)
  const runs = useOffice((s) => s.runs)
  const now = useNow(60_000)
  const close = () => useWorkUi.setState({ isWaitListOpen: false })
  // 닫히는 동안에도 목록을 그대로 그린다 (29절)
  const { isMounted } = useExit(isOpen, EXIT_MS.dialog)
  const rows = useMemo<WaitRow[]>(() => {
    if (!isMounted) return []
    const approvals = new Map<string, Approval[]>()
    for (const s of staffList)
      for (const a of s.approvals)
        if (a.taskId) approvals.set(a.taskId, [...(approvals.get(a.taskId) ?? []), a])
    const out: WaitRow[] = []
    for (const tk of tasks) {
      const state = workStateOf(tk)
      if (state !== 'awaitingUser' && state !== 'review') continue
      const since = state === 'review' ? lastAt(tk, 'review') || tk.updatedAt : (tk.work?.waitingSince ?? tk.updatedAt)
      const openStaff = () => tk.assigneeId && (close(), useOffice.getState().openStaffApprovals(tk.assigneeId))
      if (state === 'review') {
        const n = tk.artifacts?.length ?? 0
        out.push({ task: tk, since, kind: n ? t('wk.wait.reviewN', { n }) : t('wk.wait.review'), btn: t('wk.wait.btnResult'), onClick: () => openResult(tk) })
        continue
      }
      if (tk.plan?.status === 'waiting') {
        out.push({ task: tk, since, kind: t('wk.wait.plan'), impact: [{ text: t('wk.plan.effectCards', { n: tk.plan.subtasks.length }) }], btn: t('wk.wait.btnPlan'), onClick: () => openWorkCard(tk.id, 'plan') })
        continue
      }
      const run = runs.find((r) => r.taskId === tk.id && r.status === 'checking')
      if (run) {
        out.push({ task: tk, since, kind: t('wk.wait.manual'), btn: t('wk.act.check'), onClick: () => openManualStep(run.id) })
        continue
      }
      const a = approvals.get(tk.id)?.[0]
      if (a?.questions?.length) out.push({ task: tk, since: a.createdAt, kind: t('wk.wait.ask', { q: a.questions[0].question }), btn: t('wk.wait.btnAnswer'), onClick: openStaff })
      else if (a) {
        const isSend = Boolean(a.effectGuess?.verbs.includes('send'))
        // 보낼 글이 있으면 여기서 바로 승인하지 않고 전문이 보이는 결재 카드로 보낸다
        const isOpenOnly = isSend || !a.effectI18n || Boolean(a.sendText)
        const impact = [...(a.effectI18n ? [{ text: tr(a.effectI18n) }] : []), ...(isSend ? [{ text: t('wk.wait.external'), warn: true }] : [])]
        out.push({
          task: tk,
          since: a.createdAt,
          kind: t('wk.wait.allow'),
          impact,
          btn: isOpenOnly ? t('wk.wait.btnOpen') : t('wk.wait.btnApprove'),
          onClick: isOpenOnly ? openStaff : () => void runWork(tk.title, () => window.office.decide(a.id, true)),
        })
      } else out.push({ task: tk, since, kind: t('wk.wait.other'), btn: t('wk.act.answer'), onClick: openStaff })
    }
    return out.sort((x, y) => x.since - y.since)
  }, [isMounted, tasks, staffList, runs])
  return (
    <WorkDialog
      open={isOpen}
      onOpenChange={(o) => !o && close()}
      title={t('wk.wait.title')}
      desc={t('wk.wait.desc', { n: rows.length })}
      actions={
        <Button variant="secondary" onClick={() => (close(), useOffice.getState().setView('inbox'))}>
          {t('wk.wait.inbox')}
        </Button>
      }
    >
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm phone:text-base">{t('wk.wait.empty')}</p>
      ) : (
        <div className="rounded-(--r-in) bg-(--surface-2)">
          {rows.map((r, i) => {
            const s = staffList.find((x) => x.id === r.task.assigneeId)
            return (
              <div key={r.task.id} className="flex min-h-[52px] min-w-0 flex-wrap items-center gap-2.5 border-t border-(--line) px-3 py-2 first:border-t-0">
                {s && <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-8 shrink-0" />}
                <div className="min-w-0 flex-[1_1_180px]">
                  <button type="button" onClick={() => openWorkCard(r.task.id)} className="focus-ring block rounded-sm text-left text-sm leading-5 font-semibold [overflow-wrap:anywhere] hover:underline phone:text-base phone:leading-6">
                    {r.task.title}
                  </button>
                  <span className="text-muted-foreground block text-xs leading-[18px] [overflow-wrap:anywhere] phone:text-sm phone:leading-[22px]">{t('wk.wait.time', { kind: r.kind, time: sinceLabel(r.since, now) })}</span>
                  {r.impact && r.impact.length > 0 && <Impact items={r.impact} className="mt-1.5" />}
                </div>
                <Button variant={i === 0 ? 'default' : 'secondary'} onClick={r.onClick}>
                  {r.btn}
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </WorkDialog>
  )
}

const OUTPUT_CLAMP = 600

/** 매뉴얼 단계 확인 (B5-①): 단계 줄 → 이번 단계 결과물 → 확인하면 생기는 일 → 단계 기록, 다시 하게 하기는 고칠 점 입력을 연다. 멈추기는 앱 확인 창을 한 번 거친다 */
function ManualStepDialog() {
  const id = useWorkUi((s) => s.runId)
  const liveRun = useOffice((s) => (id ? s.runs.find((r) => r.id === id) : undefined))
  // 닫힌 뒤에도 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: run, isOpen } = useHeld(liveRun)
  const staffList = useOffice((s) => s.staff)
  const labs = useOffice((s) => s.labs)
  const labelOf = useManualLabelOf()
  const now = useNow(60_000)
  const [isRedo, setIsRedo] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isFull, setIsFull] = useState(false)
  const [isStopAsk, setIsStopAsk] = useState(false)
  // 열 때 비운다 (닫히는 동안 본문은 그대로 두고, 멈추기 확인만 같이 닫는다)
  useEffect(() => {
    setIsStopAsk(false)
    if (!id) return
    setIsRedo(false)
    setFeedback('')
    setIsFull(false)
  }, [id])
  const close = () => useWorkUi.setState({ runId: null })
  // 확인이 끝나 다음 단계로 넘어가면(checking이 아니면) 닫는다
  useEffect(() => {
    if (id && liveRun && liveRun.status !== 'checking') close()
  }, [id, liveRun])
  if (!run) return null
  const step = run.steps[run.stepIndex]
  const next = run.steps[run.stepIndex + 1]
  const i = run.stepIndex + 1
  const n = run.steps.length
  const staff = staffList.find((s) => s.id === run.currentStaffId)
  const who = staff?.name ?? run.history[run.history.length - 1]?.staffName ?? ''
  const manual = labelOf(run.manualName)
  const doneIds = new Set(run.history.filter((h) => h.verdict !== 'revise').map((h) => h.stepId))
  const output = run.pendingOutput
  const isLong = output.length > OUTPUT_CLAMP
  const go = (fn: () => Promise<unknown>) => void runWork(manual, fn)
  // 다음 단계 담당: 메인 staffForStep과 같은 규칙(범위 안 직원 중 직무에 역할 말이 든 사람)으로 찾아, 딱 한 명일 때만 이름을 쓴다.
  // 여럿이면 메인이 그때 쉬는 사람을 먼저 고르므로 화면에선 확실히 알 수 없다 → 이름 없이
  const nextWho = (() => {
    if (!next) return undefined
    const lab = run.scope.kind === 'lab' ? labs.find((l) => l.id === run.scope.id) : undefined
    const members = staffList.filter((s) => s.kind === 'hired' && (run.scope.kind === 'lab' ? Boolean(lab?.memberIds.includes(s.id)) : s.teamId === run.scope.id))
    const key = next.role.trim().toLowerCase()
    const matches = members.filter((m) => m.role.toLowerCase().includes(key) || m.name === next.role)
    return matches.length === 1 ? matches[0].name : undefined
  })()
  const isKo = t('wk.lang') === 'ko'
  const effect = !next ? t('wk.ms.effectEnd') : nextWho ? t('wk.ms.effectNextWho', { i: i + 1, step: next.title, obj: isKo ? josa(next.title, '을를') : '', name: subj(nextWho) }) : t('wk.ms.effectNext', { i: i + 1, step: next.title })
  return (
    <>
      <WorkDialog
        open={isOpen}
        onOpenChange={(o) => !o && close()}
        isDirty={isRedo && Boolean(feedback.trim())}
        isVertical
        title={t('wk.ms.title', { manual, i, n, step: step?.title ?? '' })}
        desc={t(next ? 'wk.ms.desc' : 'wk.ms.descLast', { name: subj(who), i })}
        head={
          <div className="flex flex-wrap items-center gap-2">
            <FaceName staff={staff} />
            <span className="inline-flex h-6 items-center rounded-full bg-(--wait-bg) px-2.5 text-xs font-semibold text-(--wait)">{t('wk.ms.badge')}</span>
            <span className="text-muted-foreground text-xs phone:text-sm">· {t('wk.meta.waiting', { time: sinceLabel(run.updatedAt, now) })}</span>
          </div>
        }
        left={
          <Button variant="ghost" onClick={() => setIsStopAsk(true)}>
            <PauseIcon />
            {t('wk.act.stop')}
          </Button>
        }
        actions={
          <>
            <Button variant="outline" disabled={isRedo && !feedback.trim()} onClick={() => (isRedo ? (close(), go(() => window.office.reviewRun(run.id, false, feedback.trim()))) : setIsRedo(true))}>
              {t(isRedo ? 'wk.ms.redoSend' : 'wk.ms.redo')}
            </Button>
            <Button onClick={() => (close(), go(() => window.office.reviewRun(run.id, true, '')))}>
              <CheckIcon />
              {t(next ? 'wk.ms.ok' : 'wk.ms.okLast')}
            </Button>
          </>
        }
      >
        <Section title={t('wk.ms.steps')}>
          <ol aria-label={t('wk.ms.stepsAria', { i, n })} className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 phone:flex-col phone:items-stretch">
            {run.steps.map((s, k) => {
              const isNow = k === run.stepIndex
              const isDone = !isNow && (k < run.stepIndex || doneIds.has(s.id))
              return (
                <li key={s.id} aria-current={isNow ? 'step' : undefined} className="contents">
                  {k > 0 && <span aria-hidden className="text-muted-foreground phone:hidden">→</span>}
                  <span className={cn('inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-sm phone:min-h-12 phone:rounded-(--r-in) phone:text-base', isNow ? 'text-primary bg-(--surface) font-bold shadow-[inset_0_0_0_2px_var(--primary)]' : isDone ? 'bg-(--ok-bg) text-(--ok)' : 'bg-(--fill)')}>
                    {k + 1}. {s.title}
                    {isDone && <CheckIcon aria-hidden className="size-3.5" />}
                    {isNow && ` ${t('wk.ms.now')}`}
                  </span>
                </li>
              )
            })}
          </ol>
        </Section>
        <Section title={t('wk.ms.output')}>
          <Quote>
            <div className={cn(!isFull && isLong && 'line-clamp-4')}>
              <Markdown>{isFull ? output : output.slice(0, OUTPUT_CLAMP * 2)}</Markdown>
            </div>
            {isLong && (
              <button type="button" onClick={() => setIsFull((v) => !v)} className="text-primary focus-ring mt-1 rounded-sm text-sm font-semibold phone:min-h-12 phone:text-base">
                {t(isFull ? 'wk.ms.fold' : 'wk.ms.showAll')}
              </button>
            )}
          </Quote>
          <AttachmentView attachments={run.attachments} size="sm" />
        </Section>
        <Section title={t('wk.ms.effect')}>
          <Impact items={[{ text: effect }]} />
        </Section>
        {isRedo && (
          <label className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[13px] font-semibold phone:text-base">{t('wk.rework.ph')}</span>
            <Textarea autoFocus value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder={t('wk.rework.ph')} />
          </label>
        )}
        {run.history.length > 0 && (
          <More label={t('wk.ms.log')}>
            <ol className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] leading-5 phone:text-base phone:leading-6">
              {run.history.map((h, k) => {
                const idx = run.steps.findIndex((s) => s.id === h.stepId)
                return (
                  <li key={k} className="flex gap-3">
                    <time className="text-muted-foreground w-28 shrink-0 tabular-nums">{clockLabel(h.ts, now)}</time>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{t('wk.ms.logRow', { i: idx + 1, step: run.steps[idx]?.title ?? '', name: h.staffName })}</span>
                  </li>
                )
              })}
            </ol>
          </More>
        )}
      </WorkDialog>
      {/* 멈추기 확인 (window.confirm 대신 앱 창) — 멈추면 이어서 할 수 없어(retryRun은 실패만) 한 번 묻는다 */}
      <WorkDialog
        open={isStopAsk}
        onOpenChange={setIsStopAsk}
        size="confirm"
        isVertical
        title={t('wk.ms.stopTitle', { manual })}
        actions={
          <>
            <Button variant="outline" onClick={() => setIsStopAsk(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={() => (setIsStopAsk(false), close(), go(() => window.office.stopRun(run.id)))}>
              <PauseIcon />
              {t('wk.act.stop')}
            </Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-[22px] phone:text-base phone:leading-6">{t('wk.ms.stopDesc')}</p>
      </WorkDialog>
    </>
  )
}

export { openArtifactViewer }
