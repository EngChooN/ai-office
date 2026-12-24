// 고장 도우미 카드 (대표 결정 A안, 시안 f3a): 직원이 멈추면(Staff.fault) 분류 제목·쉬운 설명·버튼 1~3개 + [자세히 보기](종료 번호·마지막 기록).
// variant 'band' = 업무 카드·오늘의 업무 상세 위 빨간 띠, 'panel' = 직원 패널·직원 상세 위 고장 카드. 문구는 fault.<A~J>.title·body(백엔드) + faultUi.*
// [연결 점검]은 단계 5개를 ✓/✕로 보여 주고, 실패한 줄에 고치는 버튼(다시 로그인·설치하기·풀기)을 붙인다. 같은 분류가 3번 넘게 이어지면 [문제 알리기]를 앞으로
import { useEffect, useState } from 'react'
import { CheckIcon, ChevronDownIcon, CircleAlertIcon, LoaderIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openIssueDraft } from '@/lib/feedback'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { useIsMemoOffline } from '../memo/phoneMemo'
import { t, tx } from '@shared/i18n'
import { planHold } from '@shared/planHold'
import type { FaultAction } from '@shared/faultTriage'
import type { Staff } from '@shared/types'
import { PROVIDER_SECTION_ID } from '../ProviderCards'
import { requestSettingsSection } from '../SettingsPage'
import { clockLabel } from '../work/parts'
import { scheduleFaultRetry } from './faultRetry'
import { lockHolderOf, orderedActions, type Step } from './faultView'
import { openServices } from '../knowhow/knowhowStore'

export function FaultCard({ staff, variant, className }: { staff: Staff; variant: 'band' | 'panel'; className?: string }) {
  const fault = staff.fault
  // 폰이 PC와 끊긴 동안: 메모에서 연 업무 카드 안에도 이 띠가 뜬다 (memo.md 3-11)
  const isOffline = useIsMemoOffline()
  const allStaff = useOffice((s) => s.staff)
  // 사용 한도(B): 다시 쓸 수 있는 시각 — 그 직원 종류의 한도 창 중 막힌 것이 풀리는 때
  const usage = useOffice((s) => (staff.provider === 'codex' ? s.codexUsage : s.planUsage))
  const resumeAt = fault?.kind === 'B' ? planHold(usage ?? [], Date.now()).resumeAt : null
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [checkFailed, setCheckFailed] = useState(false)
  const [busy, setBusy] = useState<FaultAction | null>(null)
  const [note, setNote] = useState('')
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const check = async () => {
    setIsChecking(true)
    setCheckFailed(false)
    try {
      setSteps(await window.office.faultCheck(staff.id))
    } catch {
      setCheckFailed(true)
    } finally {
      setIsChecking(false)
    }
  }
  // 브라우저 사용 중(G)은 누가 잡았는지 알아야 설명·버튼을 쓸 수 있어 처음에 한 번 점검한다
  useEffect(() => {
    setSteps(null)
    setNote('')
    if (fault?.kind === 'G') void check()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.id, fault?.at])
  if (!fault) return null

  const holder = lockHolderOf(steps, allStaff)
  const provider = t(staff.provider === 'codex' ? 'faultUi.provider.codex' : 'faultUi.provider.claude')
  const time = resumeAt ? clockLabel(resumeAt) : fault.params.retryAt || t('faultUi.soon')
  const vars = { provider, time, name: holder?.name ?? '…', service: fault.params.serviceId ? tx(`service.${fault.params.serviceId}.name`, fault.params.serviceId) : '' }
  const title = tx(`fault.${fault.kind}.title`, fault.kind)
  const body = tx(fault.kind === 'G' && holder?.isIdle ? 'fault.G.bodyIdle' : `fault.${fault.kind}.body`, '', vars)
  // 시각을 모르면 '그때 자동으로' 버튼은 뺀다. 브라우저 풀기는 잡은 직원이 쉬고 있을 때만
  const actions = orderedActions(fault.actions, fault.count).filter((a) => (a === 'autoRetryAt' ? Boolean(resumeAt) : a === 'releaseBrowserLock' ? Boolean(holder?.isIdle && holder.id) : true))

  const run = async (a: FaultAction) => {
    if (a === 'check') return check()
    setBusy(a)
    setNote('')
    try {
      if (a === 'restart') {
        await window.office.faultRestart(staff.id)
        showToast({ kind: 'ok', title: t('faultUi.restarted', { name: staff.name }) })
      } else if (a === 'later') await window.office.faultDismiss(staff.id)
      else if (a === 'relogin') {
        if (fault.kind === 'I') {
          openServices(fault.params.serviceId)
        } else {
          if (staff.provider === 'codex') {
            const err = await window.office.openCodexLogin()
            if (err) throw new Error(err)
          } else await window.office.openClaudeLogin()
          if (!IS_REMOTE_SCREEN) setNote(t('faultUi.loginOpened'))
        }
      } else if (a === 'install') {
        useOffice.getState().setView('settings')
        requestSettingsSection(PROVIDER_SECTION_ID)
      } else if (a === 'report') openIssueDraft(await window.office.faultReportDraft(staff.id))
      else if (a === 'releaseBrowserLock') {
        const ok = holder?.id ? await window.office.faultReleaseBrowserLock(holder.id) : false
        setNote(t(ok ? 'faultUi.released' : 'faultUi.releaseFail'))
        if (ok) await check()
      } else if (a === 'reloadWindow') location.reload()
      else if (a === 'disconnect') {
        if (fault.params.serviceId) await window.office.serviceDisconnect(fault.params.serviceId)
        await window.office.faultDismiss(staff.id)
      } else if (a === 'switchProvider') {
        const r = await window.office.changeEngine(staff.id, staff.provider === 'codex' ? 'claude' : 'codex')
        if (r.error) setNote(r.error)
        else await window.office.faultRestart(staff.id)
      } else if (a === 'autoRetryAt' && resumeAt) {
        scheduleFaultRetry(staff.id, resumeAt)
        showToast({ kind: 'ok', title: t('fault.btn.autoRetryAt', { time }) })
      }
    } catch {
      setNote(t('faultUi.actionFail'))
    } finally {
      setBusy(null)
    }
  }

  const label = (a: FaultAction) => (a === 'releaseBrowserLock' ? t('fault.btn.releaseBrowserLock', { name: holder?.name ?? '' }) : a === 'autoRetryAt' ? t('fault.btn.autoRetryAt', { time }) : a === 'install' && fault.kind === 'E' ? t('fault.btn.reinstall') : a === 'later' && fault.kind === 'B' ? t('fault.btn.wait') : tx(`fault.btn.${a}`, a))
  const isBand = variant === 'band'
  const small = 'text-[13px] leading-5 phone:text-[15px] phone:leading-[22px]'

  return (
    <section role="alert" aria-label={title} className={cn('flex min-w-0 flex-col gap-3 rounded-(--r-card) bg-(--err-bg) p-5 phone:p-4', className)}>
      <div className="flex min-w-0 gap-3">
        {isBand && <CircleAlertIcon aria-hidden className="mt-0.5 size-6 shrink-0 text-(--err)" />}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={cn(small, 'font-semibold text-(--err)')}>{isBand ? t(fault.kind === 'J' ? 'faultUi.eyebrowUnknown' : 'faultUi.eyebrow') : t('faultUi.since', { time: clockLabel(fault.at) })}</span>
          <h3 className="m-0 text-base leading-6 font-semibold [word-break:keep-all] phone:text-[17px]">{title}</h3>
          <p className="text-muted-foreground m-0 text-sm leading-5 [word-break:keep-all] phone:text-base phone:leading-6">
            {body}
            {isBand && ['C', 'D', 'E', 'J'].includes(fault.kind) && ` ${t('faultUi.keep')}`}
          </p>
          {fault.count >= 3 && <p className={cn(small, 'm-0 font-semibold text-(--err)')}>{t('fault.repeat')}</p>}
        </div>
      </div>

      {(steps || isChecking || checkFailed) && (
        <fieldset disabled={isOffline} className="contents">
          <CheckList steps={steps} isChecking={isChecking} isFailed={checkFailed} holder={holder} shown={actions} onAction={(a) => void run(a)} />
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {actions.map((a, i) => (
          <Button
            key={a}
            variant={i === 0 ? 'default' : i === 1 ? 'secondary' : 'ghost'}
            className={cn(i === 1 && 'bg-(--surface) text-primary hover:bg-(--surface-2)', i > 1 && 'text-primary')}
            disabled={isOffline || busy !== null || (a === 'check' && isChecking)}
            onClick={() => void run(a)}
          >
            {(busy === a || (a === 'check' && isChecking)) && <LoaderIcon className="animate-spin" />}
            {a === 'check' && steps ? t('faultUi.checkAgain') : label(a)}
          </Button>
        ))}
        <button
          type="button"
          aria-expanded={isDetailOpen}
          onClick={() => setIsDetailOpen(!isDetailOpen)}
          className={cn(small, 'focus-ring hit-44 relative ml-auto inline-flex items-center gap-1 rounded-full font-medium text-muted-foreground')}
        >
          {t('fault.detail')}
          <ChevronDownIcon className={cn('size-4 transition-transform', isDetailOpen && 'rotate-180')} />
        </button>
      </div>
      {note && <p className={cn(small, 'm-0 font-semibold')}>{note}</p>}
      {isDetailOpen && (
        <div className={cn(small, 'flex min-w-0 flex-col gap-1.5 rounded-(--r-in) bg-(--surface) p-3')}>
          <span>
            {t('faultUi.detail.kind')}: {fault.kind} · {fault.code}
          </span>
          {(fault.params.exitCode || fault.params.signal) && (
            <span>
              {t('faultUi.detail.code')}: {[fault.params.exitCode, fault.params.signal].filter(Boolean).join(' · ')}
            </span>
          )}
          <span>
            {t('faultUi.detail.time')}: {clockLabel(fault.at)}
            {fault.count > 1 && ` · ${t('faultUi.detail.count', { n: fault.count })}`}
          </span>
          <span className="text-muted-foreground mt-1">{t('faultUi.detail.lines')}</span>
          <pre className="m-0 max-h-40 overflow-auto rounded-(--r-in) bg-(--fill) p-2 font-mono text-xs leading-[18px] whitespace-pre-wrap [overflow-wrap:anywhere]">{fault.lastLines || t('faultUi.detail.noLines')}</pre>
        </div>
      )}
    </section>
  )
}

/** 연결 점검 5줄: ✓ 정상 / ✕ 문제(+고치는 버튼) / ○ 건너뜀 */
function CheckList({ steps, isChecking, isFailed, holder, shown, onAction }: { steps: Step[] | null; isChecking: boolean; isFailed: boolean; holder: ReturnType<typeof lockHolderOf>; shown: FaultAction[]; onAction: (a: FaultAction) => void }) {
  if (isFailed) return <p className="m-0 rounded-(--r-in) bg-(--surface) p-3 text-sm font-semibold text-(--err) phone:text-base">{t('fault.check.failed')}</p>
  if (!steps) return <p className="text-muted-foreground m-0 flex items-center gap-2 rounded-(--r-in) bg-(--surface) p-3 text-sm phone:text-base"><LoaderIcon className="size-4 animate-spin" />{t('faultUi.checking')}</p>
  const isOffline = !steps.find((s) => s.id === 'internet')?.ok
  const isAllOk = steps.every((s) => s.ok)
  const fix = (s: Step): FaultAction | null => (s.ok ? null : s.id === 'login' ? 'relogin' : s.id === 'binary' ? 'install' : s.id === 'browserLock' && holder?.isIdle && holder.id ? 'releaseBrowserLock' : null)
  const desc = (s: Step) => {
    if (s.ok) return t('fault.check.ok')
    if (s.id === 'trial' && s.detail === 'skipped') return t('faultUi.step.trial.skipped')
    if (s.id === 'browserLock' && holder) return t(holder.isIdle ? 'faultUi.step.browserLock.idle' : 'faultUi.step.browserLock.fail', { name: holder.name })
    return tx(`faultUi.step.${s.id}.fail`, t('fault.check.fail'))
  }
  return (
    <div className={cn('flex flex-col rounded-(--r-in) bg-(--surface) px-4 py-1', isChecking && 'opacity-60')}>
      {isOffline && <p className="m-0 border-b border-(--line) py-3 text-sm font-semibold text-(--err) phone:text-base">{t('fault.check.offline')}</p>}
      {steps.map((s) => {
        const isSkipped = s.id === 'trial' && s.detail === 'skipped'
        // 아래 버튼 줄에 이미 있는 버튼은 줄에 다시 붙이지 않는다
        const a = fix(s)
        const rowAction = a && !shown.includes(a) ? a : null
        return (
          <div key={s.id} className="flex min-h-14 items-center gap-3 border-b border-(--line) py-2 last:border-b-0">
            <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-full text-white', s.ok ? 'bg-[#1E8E3E]' : isSkipped ? 'bg-(--fill)' : 'bg-[#D93025]')}>
              {s.ok ? <CheckIcon className="size-3.5" strokeWidth={3} /> : isSkipped ? null : <XIcon className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-sm leading-5 font-semibold phone:text-base">{tx(`fault.check.${s.id}`, s.id)}</b>
              <span className="text-muted-foreground text-[13px] leading-5 phone:text-[15px]">
                {desc(s)}
              </span>
            </span>
            {rowAction && (
              <Button size="sm" onClick={() => onAction(rowAction)} className="shrink-0 phone:h-10">
                {rowAction === 'releaseBrowserLock' ? t('fault.btn.releaseBrowserLock', { name: holder?.name ?? '' }) : tx(`fault.btn.${rowAction}`, rowAction)}
              </Button>
            )}
          </div>
        )
      })}
      {isAllOk && <p className="text-muted-foreground m-0 py-3 text-sm phone:text-base">{t('faultUi.allOk')}</p>}
    </div>
  )
}
