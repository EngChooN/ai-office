// 직원 목록의 프로필 상세 (시안 report/a/staff.js profile): 얼굴 64 · 이름 · 상태 배지·직무·팀 → 행동 줄 → (승인 카드 / 실패 상자 / 끝남 상자)
// → 지금 하는 일(진행 막대·단계·n분째·도우미) → 오늘 끝낸 일 · 완료·보관(+결과 보기) → 이런 일을 시킬 수 있어요(칩 = 지시 칸 채우기)
// 폰: 화면 전체를 덮는 새 화면(뒤로 = '직원'), 승인 기다림이면 아래 고정 [반려][승인]
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, HourglassIcon, MessageCircleIcon, PauseIcon, RotateCcwIcon, SendIcon, SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FloatLayer } from '@/components/ui/layer'
import { HelperPanel, HelpersToggle } from '@/components/helper-badge'
import { HoldBadge, StartNowButton, useHeldOfStaff } from '@/components/hold-badge'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { Approval, ProcessRun, Staff, Task } from '@shared/types'
import { t, tr } from '@shared/i18n'
import { ErrorDetail } from '../ErrorDetail'
import { nowLine, roleInfo } from '@shared/staffCard'
import { approvalImpact, currentTaskOf, doneTasks, planProgress } from '@shared/todayQueue'
import { isDoneNotQuit } from '@shared/taskQuit'
import { approvalHeadline } from '@shared/approvalEffect'
import { maskSecrets } from '@shared/redact'
import { SendText } from '../ApprovalSummary'
import { Avatar } from '../StaffCard'
import { StaffBadge, useRoleTeam } from '../StaffRow'
import { badgeKindOf } from '../staffView'
import { useDecide, type DecidePhase } from '../useDecide'
import { DoneBox, FailBox, ImpactList, impactShortItems, useDeviceName } from '../staffPanel/parts'
import { ConfirmButton, DSec, fmtDur, fmtWhen, hhmm, MoreLink, Pane, Quote } from '../today/parts'
import { retryTask } from '../today/PendingDetail'
import { openStopTask } from '../work/workUi'
import { PhoneLayer, useIsUnderChat } from '@/layout/PhoneLayer'
import { useBackButton } from '@/mobile/backStack'
import { openResult } from '../results/useResults'
import { FaultCard } from '../fault/FaultCard'
import { SkillRows } from '../SkillCard'

/** 끝낸 지 이만큼 안이고 지금 쉬는 중이면 맨 위에 '끝냈어요' 상자 */
const JUST_DONE_MS = 30 * 60_000
/** 완료·보관 목록 줄 수 */
const DONE_ROWS = 5

/** 패널(대화)을 열고 지시 칸을 채운다 (빈 글이면 열기만) — 보내기는 대표가 */
export function openStaffWith(staffId: string, text: string) {
  const s = useOffice.getState()
  s.select(staffId)
  s.setStaffDraft({ staffId, text })
}

/** 이 직원의 실패해 할 일로 돌아온 카드 (가장 최근) */
const failedTaskOf = (staffId: string, tasks: readonly Task[]) =>
  tasks.filter((tk) => tk.assigneeId === staffId && tk.failure && tk.status === 'todo').sort((a, b) => (b.failure?.at ?? 0) - (a.failure?.at ?? 0))[0] ?? null

/** 실패한 일 다시 시도: 실패 카드가 있으면 같은 담당에게 다시 맡기고, 없으면 대화 칸에 '이어서 다시 해 줘'를 채운다 */
export function retryStaff(staff: Staff, tasks: readonly Task[]) {
  const failed = failedTaskOf(staff.id, tasks)
  if (failed) return void retryTask(failed)
  openStaffWith(staff.id, t('staffCard.retryDraft'))
}

/** 단계 진행: 기획 하위 업무(끝난 수/전체) 또는 매뉴얼 실행 단계 */
function stepOf(staff: Staff, task: Task | null, tasks: readonly Task[], runs: readonly ProcessRun[]): { i: number; n: number } | null {
  const prog = task ? planProgress(task.parentId ? (tasks.find((x) => x.id === task.parentId) ?? task) : task, tasks) : null
  if (prog) return { i: Math.min(prog.done + 1, prog.total), n: prog.total }
  const run = runs.find((r) => r.status === 'running' && r.currentStaffId === staff.id)
  return run ? { i: run.stepIndex + 1, n: run.steps.length } : null
}

export function StaffProfile({ staff, now, isPhoneOpen, onBack }: { staff: Staff; now: number; isPhoneOpen: boolean; onBack: () => void }) {
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const setView = useOffice((s) => s.setView)
  const roleTeam = useRoleTeam(staff)
  const [isHelpersOpen, setIsHelpersOpen] = useState(false)

  // 쉬는 중인데 요금제 한도로 보류된 일이 있으면 'held' — 보류 항목이 사라지면 저절로 원래 상태로
  const heldItem = useHeldOfStaff(staff.id)
  const kind = badgeKindOf(staff, !!heldItem)
  const held = kind === 'held' ? heldItem : null
  const isHired = staff.kind === 'hired'
  const canAssign = isHired && staff.status !== 'offline'
  const task = useMemo(() => (isHired ? currentTaskOf(staff, tasks) : null), [isHired, staff, tasks])
  const failed = useMemo(() => (kind === 'err' ? failedTaskOf(staff.id, tasks) : null), [kind, staff.id, tasks])
  // 그만둔 카드(기획 [그만두기]로 닫힘)는 '끝낸 일'·'방금 끝냄'에서 뺀다
  const done = useMemo(() => doneTasks(tasks).filter((tk) => tk.assigneeId === staff.id && isDoneNotQuit(tk)), [tasks, staff.id])
  // '오늘 끝낸 일' 목록: 오늘 끝낸 것만, 오늘 것이 없으면 최근 완료로 (제목도 '최근 끝낸 일')
  const todayStart = new Date(now).setHours(0, 0, 0, 0)
  const doneToday = done.filter((tk) => tk.updatedAt >= todayStart)
  const isDoneRecent = doneToday.length === 0 && done.length > 0
  const doneRows = (isDoneRecent ? done : doneToday).slice(0, DONE_ROWS)
  const step = kind === 'work' ? stepOf(staff, task, tasks, runs) : null
  const ask = staff.approvals[0] ?? null
  const justDone = kind === 'rest' && done[0] && now - done[0].updatedAt < JUST_DONE_MS ? done[0] : null

  const assignBtn = (variant: 'default' | 'secondary' = 'default', size?: 'lg') => (
    <Button variant={variant} size={size} onClick={() => openStaffWith(staff.id, '')}>
      <SendIcon /> {t('v3staff.act.assign')}
    </Button>
  )
  const chatBtn = (label = t('v3staff.act.chat'), variant: 'default' | 'outline' = 'outline') => (
    <Button variant={variant} onClick={() => useOffice.getState().select(staff.id)}>
      <MessageCircleIcon /> {label}
    </Button>
  )
  // 이 일 멈추기: 진행 중 카드가 있으면 그 카드를(업무 창 확인), 없으면 직원이 하던 것을 멈춘다(앱 안 확인 창)
  const stopBtn = (label: string) =>
    task ? (
      <Button variant="ghost" onClick={() => openStopTask(task.id, 'task')}>
        <PauseIcon /> {label}
      </Button>
    ) : (
      <ConfirmButton label={label} icon={<PauseIcon />} title={t('pending.stop.title', { name: staff.name })} desc={t('pending.stop.staffDesc')} confirmLabel={label} onConfirm={() => window.office.interrupt(staff.id)} />
    )

  // 직원 설정 창 (12-16 C안) — 패널을 열지 않고 창만 뜬다. 행동 줄 맨 끝
  const settingsBtn = (
    <Button variant="ghost" onClick={() => useOffice.getState().openStaffSettings(staff.id)}>
      <SettingsIcon /> {t('staffPanel.settings.title')}
    </Button>
  )

  // 행동 줄 (시안: 평소 [일 시키기][대화] · 일하는 중 [대화 보기][멈추기] · 문제 [다시 시도][대화][이 일 멈추기]) + [직원 설정]
  let actions: ReactNode
  if (!isHired) actions = chatBtn(undefined, 'default')
  else if (kind === 'err')
    actions = (
      <>
        <Button variant="secondary" onClick={() => retryStaff(staff, tasks)}>
          <RotateCcwIcon /> {t('pending.retry')}
        </Button>
        {chatBtn()}
        {(task || staff.status === 'error') && stopBtn(t('v3staff.act.stopTask'))}
      </>
    )
  else if (kind === 'work')
    actions = (
      <>
        {chatBtn(t('v3staff.act.seeChat'), 'default')}
        {stopBtn(t('v3staff.act.stop'))}
      </>
    )
  else
    actions = (
      <>
        {canAssign && assignBtn(kind === 'wait' ? 'secondary' : 'default')}
        {chatBtn()}
      </>
    )
  actions = (
    <>
      {actions}
      {settingsBtn}
    </>
  )

  // 맨 위 상자
  let top: ReactNode = null
  if (kind === 'wait' && ask) top = <AskCard staff={staff} a={ask} more={staff.approvals.length - 1} />
  else if (kind === 'err' && staff.fault) top = <FaultCard staff={staff} variant="panel" />
  else if (kind === 'err')
    top = (
      <FailBox
        title={t('v3staff.fail.title')}
        actions={
          <Button onClick={() => retryStaff(staff, tasks)}>
            <RotateCcwIcon /> {t('pending.retry')}
          </Button>
        }
      >
        <span className="block">{t(failed ? 'v3staff.fail.hintTask' : 'v3staff.fail.hintChat', { title: failed?.title ?? '' })}</span>
        <ErrorDetail raw={failed?.failure?.reason} className="mt-0.5" />
      </FailBox>
    )
  else if (justDone)
    top = (
      <DoneBox
        title={t('v3staff.doneBox.title', { title: justDone.title })}
        actions={
          <>
            <Button onClick={() => openResult(justDone.id)}>{t('v3staff.act.seeResult')}</Button>
            {canAssign && assignBtn('secondary')}
          </>
        }
      >
        {t('v3staff.doneBox.desc', { time: hhmm(justDone.updatedAt) })}
      </DoneBox>
    )

  // 지금 하는 일
  const since = staff.status !== 'offline' && staff.statusSince ? fmtDur(Math.max(0, now - staff.statusSince)) : ''
  const nowText = held ? t('planHold.heldTask', { label: held.label }) : staff.status === 'working' && staff.progress?.text ? maskSecrets(staff.progress.text) : tr(nowLine(staff, task))
  const nowNote =
    kind === 'wait'
      ? t('v3staff.now.waitNote')
      : kind === 'err' && staff.statusSince
        ? t('v3staff.now.stoppedAt', { time: hhmm(staff.statusSince) })
        : kind === 'rest' && !task && canAssign
          ? t('v3staff.now.idleNote')
          : ''
  const nowMeta = kind === 'work' ? [t('v3staff.now.running'), step && t('pending.stepOf', { i: step.i, n: step.n }), since && t('v3staff.now.for', { dur: since })].filter(Boolean).join(' · ') : kind === 'wait' && since ? t('v3staff.now.waitingFor', { dur: since }) : ''

  const phoneBar =
    kind === 'wait' && ask && !ask.questions ? (
      <AskButtons a={ask} isPhone />
    ) : canAssign ? (
      assignBtn('default', 'lg')
    ) : (
      <Button size="lg" onClick={() => useOffice.getState().select(staff.id)}>
        <MessageCircleIcon /> {t('v3staff.act.chat')}
      </Button>
    )

  const examples = canAssign ? roleInfo(staff.role).exampleKeys : []

  return (
    <ProfileFrame staff={staff} badge={<StaffBadge staff={staff} held={held} />} roleTeam={roleTeam} actions={actions} phoneBar={phoneBar} isPhoneOpen={isPhoneOpen} onBack={onBack}>
      {top}
      <DSec title={t('v3staff.now.title')}>
        <Quote>
          <span className="line-clamp-4">{nowText}</span>
          {nowNote && <span className="text-muted-foreground mt-1 block">{nowNote}</span>}
          {held && (
            <span className="mt-2 flex flex-wrap items-center gap-2 whitespace-normal">
              <HoldBadge item={held} />
              <StartNowButton item={held} size="sm" />
            </span>
          )}
        </Quote>
        {step && (
          <div className="mt-2 h-2 overflow-hidden rounded bg-(--surface-2)" role="progressbar" aria-label={t('v3staff.now.title')} aria-valuemin={0} aria-valuemax={step.n} aria-valuenow={step.i}>
            <i className="bg-primary block h-full" style={{ width: `${Math.round(((step.i - 0.5) / Math.max(step.n, 1)) * 100)}%` }} />
          </div>
        )}
        {(nowMeta || (staff.helpers?.length ?? 0) > 0) && (
          <div className="text-muted-foreground phone:text-base mt-1.5 flex flex-wrap items-center gap-x-2 text-xs">
            {nowMeta && <span>{nowMeta}</span>}
            <HelpersToggle staff={staff} isOpen={isHelpersOpen} onToggle={() => setIsHelpersOpen((v) => !v)} isStandalone={!nowMeta} />
          </div>
        )}
        <HelperPanel staff={staff} isOpen={isHelpersOpen} className="mt-2" />
      </DSec>
      <DSec title={t(isDoneRecent ? 'v3staff.done.titleRecent' : 'v3staff.done.title')} side={<MoreLink onClick={() => setView('gallery')}>{t('v3staff.done.toResults')}</MoreLink>}>
        {doneRows.length === 0 ? (
          <p className="text-muted-foreground phone:text-base m-0 text-[13px]">{t('v3staff.done.empty')}</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {doneRows.map((tk, i) => (
              <li key={tk.id} className={cn('flex min-w-0 items-center gap-2.5 py-2', i > 0 && 'border-t border-(--line)')}>
                <CheckIcon aria-hidden className="size-4 shrink-0 text-(--ok)" strokeWidth={3} />
                <div className="min-w-0 flex-1">
                  <b className="phone:text-base line-clamp-2 block text-[13px] leading-5 font-semibold [overflow-wrap:anywhere]">{tk.title}</b>
                  <span className="text-muted-foreground phone:text-base text-xs">
                    {tk.artifacts?.length ? t('v3staff.done.kindFiles', { n: tk.artifacts.length }) : t('v3staff.done.kindReport')} · {fmtWhen(tk.updatedAt, now)}
                  </span>
                </div>
                <Button variant="ghost" onClick={() => openResult(tk.id)}>
                  {t('v3staff.act.seeResult')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DSec>
      {isHired && (
        <DSec title={t('skill.title')}>
          <SkillRows staffId={staff.id} />
        </DSec>
      )}
      {examples.length > 0 && (
        <DSec title={t('v3staff.can.title')}>
          <div className="flex flex-wrap gap-2">
            {examples.map((k) => (
              <Button key={k} variant="secondary" className="h-auto min-h-10 text-left whitespace-normal" onClick={() => openStaffWith(staff.id, t(k))}>
                {t(k)}
              </Button>
            ))}
          </div>
          <p className="text-muted-foreground phone:text-base mt-2 mb-0 text-xs">{t('v3staff.can.why')}</p>
        </DSec>
      )}
    </ProfileFrame>
  )
}

/** 상세 판 틀 — today/parts DetailFrame과 같은 폰 새 화면 규칙, 머리만 얼굴 64 + 이름 + 배지·직무·팀 (시안 .staff-ph) */
function ProfileFrame({
  staff,
  badge,
  roleTeam,
  actions,
  phoneBar,
  isPhoneOpen,
  onBack,
  children,
}: {
  staff: Staff
  badge: ReactNode
  roleTeam: string
  actions: ReactNode
  phoneBar: ReactNode
  isPhoneOpen: boolean
  onBack: () => void
  children: ReactNode
}) {
  const back = t('v3staff.back')
  const backRef = useBackButton(onBack, isPhoneOpen)
  const isUnderChat = useIsUnderChat(isPhoneOpen)
  return (
    <PhoneLayer isOn={isPhoneOpen}>
      <div className={cn('min-w-0', isPhoneOpen ? 'phone:fixed phone:inset-0 phone:mt-(--pocket-bar,0px) phone:flex phone:flex-col phone:bg-(--page)' : 'phone:hidden', isPhoneOpen && (isUnderChat ? 'phone:z-30' : 'phone:z-40'))}>
        <header className="island-top phone:flex hidden box-content h-16 shrink-0 items-center gap-2 px-4">
          <button ref={backRef} type="button" onClick={onBack} aria-label={t('pending.backTo', { name: back })} className="glass glass-btn focus-ring inline-flex size-12 shrink-0 items-center justify-center rounded-full">
            <ChevronLeftIcon className="size-6" />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[20px] leading-7 font-bold">{staff.name}</h1>
          {/* 직원 설정 창 (12-16 C안) — 패널을 열지 않고 창만 */}
          <button type="button" onClick={() => useOffice.getState().openStaffSettings(staff.id)} aria-label={t('staffPanel.settings.title')} className="glass glass-btn focus-ring inline-flex size-12 shrink-0 items-center justify-center rounded-full">
            <SettingsIcon className="size-6" />
          </button>
        </header>
        <div className="phone:min-h-0 phone:flex-1 phone:overflow-y-auto phone:px-4 phone:pb-28">
          <Pane className="phone:p-4 flex flex-col gap-5 p-5">
            <div className="min-w-0">
              <nav aria-label={t('pending.crumbLabel')} className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-1.5 text-xs">
                <span>{t('navGroup.staffOrg')}</span>
                <ChevronRightIcon aria-hidden className="size-3" />
                <span>{t('nav.dashboard')}</span>
              </nav>
              <div className="mt-2 flex min-w-0 flex-wrap items-start gap-4">
                <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-16 shrink-0 rounded-xl bg-(--surface-2) text-lg" />
                <div className="min-w-[200px] flex-1">
                  <h2 className="phone:text-[20px] m-0 mb-1 text-xl leading-7 font-bold [overflow-wrap:anywhere]">{staff.name}</h2>
                  <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs">
                    {badge}
                    <span className="[overflow-wrap:anywhere]">{roleTeam}</span>
                  </div>
                </div>
              </div>
              <div className="phone:hidden mt-3 flex flex-wrap gap-2">{actions}</div>
            </div>
            {children}
          </Pane>
        </div>
        <FloatLayer className="phone:flex fixed inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-10 hidden flex-wrap justify-end gap-2 [&>*]:flex-1">
          {/* 감싸는 판 없이 버튼마다 떠 있는 유리(float) — 버튼 묶음 틀은 다른 화면에 없는 모양이라 뺐다 (12-15 대표) */}
          {phoneBar}
        </FloatLayer>
      </div>
    </PhoneLayer>
  )
}

/** 승인 / 반려 (결재함과 같은 useDecide 흐름 — 누르면 처리 중, 결과를 확인한 뒤 완료·실패). 폰은 아래 고정 줄에 [반려][승인] */
function AskButtons({ a, isPhone = false }: { a: Approval; isPhone?: boolean }) {
  const { phase, decide } = useDecide(a.id)
  const isBusy = phase === 'busy' || phase === 'done'
  const size = isPhone ? 'lg' : undefined
  const reject = (
    <Button variant="outline" size={size} disabled={isBusy} onClick={() => void decide(false)}>
      {t('inbox.reject')}
    </Button>
  )
  const approve = (
    <Button size={size} disabled={isBusy} aria-busy={phase === 'busy'} onClick={() => void decide(true)}>
      {phase === 'busy' ? <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : <CheckIcon />}
      {phase === 'busy' ? t('approval.processing') : t('inbox.approve')}
    </Button>
  )
  return isPhone ? (
    <>
      {reject}
      {approve}
    </>
  ) : (
    <>
      {approve}
      {reject}
    </>
  )
}

/** 승인 카드 (시안 .staff-ask): 무엇을 · 어디서 · 영향 한 줄 → [승인][반려][결재함에서 보기]. 질문이면 답하러 가기 */
function AskCard({ staff, a, more }: { staff: Staff; a: Approval; more: number }) {
  const device = useDeviceName()
  const { phase, last, retry } = useDecide(a.id)
  const isQuestion = Boolean(a.questions?.length)
  const headline = isQuestion ? (a.questions?.[0]?.question ?? '') : maskSecrets(approvalHeadline(a))
  const impact = useMemo(() => (isQuestion ? [] : impactShortItems(approvalImpact(a))), [a, isQuestion])

  // 끝나면 알림 한 번 (처음 값은 지금 상태 — 다시 그려져도 또 띄우지 않게)
  const announced = useRef<DecidePhase>(phase)
  useEffect(() => {
    if (phase === announced.current) return
    announced.current = phase
    if (phase === 'done' && last) showToast({ title: t(last.allow ? 'pending.toast.approved' : 'pending.toast.rejected'), desc: headline })
    if (phase === 'failed' && last)
      showToast({
        kind: 'err',
        title: t(last.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle'),
        desc: t(last.failKind === 'stale' ? 'pending.fail.staleShort' : 'pending.fail.errorShort'),
        actions: last.failKind === 'error' ? [{ label: t('pending.retry'), onClick: () => void retry() }] : undefined,
      })
  }, [phase, last, headline, retry])

  const toInbox = (
    <Button variant="ghost" onClick={() => useOffice.getState().openApprovalInInbox(a.id)}>
      {t('v3staff.act.inInbox')}
    </Button>
  )
  return (
    <div className="rounded-(--r-in) bg-(--wait-bg) px-4 py-3">
      <b className="phone:text-base flex items-start gap-1.5 text-sm leading-5 text-(--wait)">
        <HourglassIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{t(isQuestion ? 'v3staff.ask.question' : 'v3staff.ask.title', { what: headline })}</span>
      </b>
      <div className="phone:text-base mt-1 text-[13px] leading-5 text-foreground">{isQuestion ? t('v3staff.ask.questionDesc', { name: staff.name }) : t('pending.ap.whatLine', { name: staff.name, device }) + ' ' + headline}</div>
      {a.sendText && (
        <div className="mt-2">
          <SendText text={a.sendText} className="bg-card" />
        </div>
      )}
      {impact.length > 0 && <ImpactList items={impact} className="mt-2" />}
      {phase === 'failed' && last && (
        <FailBox title={t(last.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle')} className="mt-2">
          {t(last.failKind === 'stale' ? 'pending.fail.staleShort' : 'pending.fail.errorShort')}
        </FailBox>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {isQuestion ? (
          <Button onClick={() => useOffice.getState().openStaffApprovals(staff.id)}>{t('v3staff.act.answer')}</Button>
        ) : (
          <span className="phone:hidden flex flex-wrap gap-2">
            <AskButtons a={a} />
          </span>
        )}
        {toInbox}
      </div>
      {more > 0 && <p className="text-muted-foreground phone:text-base mt-2 mb-0 text-xs">{t('v3staff.ask.more', { n: more })}</p>}
    </div>
  )
}
