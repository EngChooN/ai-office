import { useEffect, useState } from 'react'
import { BotIcon, CheckCheckIcon, CheckIcon, ChevronRightIcon, MessageCircleQuestionIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { AUTO_DAILY_DEFAULT, AUTO_HOURS, AUTO_TODAY_UNTIL, formatRemaining, isTodayUntil, todayUntilEndsAt, type AutoApprovePlan } from '@shared/autoApprove'
import { friendlyError } from '@shared/ipcError'
import { alwaysApproveConfirm, alwaysApproveOffer, ruleLabel, type ApprovalRule } from '@shared/approvalRules'
import { maskSecrets } from '@shared/redact'
import type { Approval, AutoHandled, Staff } from '@shared/types'
import { useNow } from './status'
import { fmtDate, t, trOr } from '@shared/i18n'
import { toolDisplayName } from '@shared/computerTools'
import { IS_REMOTE_SCREEN } from '@/shell'
import { DuoIcon } from '@/components/duo-icon'
import { ConfirmButton } from './today/parts'
import { ErrorDetail } from './ErrorDetail'
import { requestSettingsSection } from './SettingsPage'
import { askConfirm, ConfirmList } from './settingsKit'
import { planConfirmText, type ConfirmPlan } from '@shared/autoConfirm'

// 자동결재(대표 부재 중) 화면 3곳: 설정 칸 · 켜짐 배지(PC 메뉴판·폰 본문 첫 줄) · 결재함 "자동 처리됨" 목록
// + "앞으로 항상 승인" 규칙: 결재 승인 옆 버튼 · 설정의 규칙 목록 (approveAlways·approvalRules·deleteApprovalRule)
// 상태는 스냅샷 autoApprove, 목록은 autoApproveLog(), 켜고 끄기는 setAutoApprove(plan) — 휴대폰 앱도 같은 컴포넌트
// '오늘 18:00까지'(mode 'today')는 그 시각이 지나면 고를 수 없다. '완전 자율'은 켤 때만 앱 안 확인 창([맡기기]를 눌러야 켜짐) — 메뉴바와 같은 문구

/** 휴대폰에서 켤 수 있는 최대 시간 (main이 넘으면 거절한다) — '오늘 18:00까지'도 남은 시간이 이 안일 때만 보인다 */
const REMOTE_MAX_MS = 12 * 3600_000

/**
 * 자동결재 범위 안내 — 판정이 모든 변형을 막는다고 확인되기 전까지는 한계를 함께 적는다 (한리뷰 확인)
 * 파일 수정은 경로를 가리지 않고 승인한다는 점도 숨기지 않는다
 */
export const autoScopeText = () => t('autoApprove.scope')

const hhmm = (ts: number) => fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false })

/** 지금 상태 한 줄 */
function useAutoStatus() {
  const auto = useOffice((s) => s.autoApprove)
  const now = useNow(30_000)
  const { config, isActive, endsAt, startsAt } = auto
  // '완전 자율' 단계면 그 이름으로 보인다
  const activeLabel = config.isFull ? t('autonomy.fullActive') : t('autoApprove.active')
  const text = isActive
    ? activeLabel + (endsAt ? ` · ${t('autoApprove.remaining', { time: formatRemaining(endsAt - now) })}` : '')
    : config.mode === 'daily'
      ? t('autoApprove.daily', { start: config.start, end: config.end }) + (startsAt ? ` · ${t('autoApprove.startsAt', { time: hhmm(startsAt) })}` : '')
      : t('autoApprove.off')
  return { auto, text, now }
}

/** 실패 문구: text = 먼저 보일 쉬운 문장, raw = [자세히]에 접을 원문 */
type PlanError = { text: string; raw: string }

/** main(office.ts setAutoApprove)이 번역해 보내는 거절 이유 — 영어 화면에서도 원문으로 접지 않고 그대로 보인다 */
const planRefusals = (plan: AutoApprovePlan) => [
  t('autoApprove.todayPassed', { time: (plan.mode === 'today' && plan.until) || AUTO_TODAY_UNTIL }),
  t('autoApprove.remoteMaxHours'),
  t('autoApprove.dailyPcOnly'),
  t('officeMsg.errAutoPeriod'),
]

/** 켜기·끄기 — 실패하면 화면에 알린다 (실패 문구를 돌려준다) */
async function applyPlan(plan: AutoApprovePlan): Promise<PlanError | null> {
  try {
    await window.office.setAutoApprove(plan)
    return null
  } catch (e) {
    // 앱이 만든 이유('오늘 18:00이 이미 지났어요' 등)는 그대로. 프로그램 원문은 '켜지 못했어요' 뒤 [자세히]에 접는다
    const { text, raw } = friendlyError(e, '', planRefusals(plan))
    if (text) return { text, raw: '' }
    return { text: plan.mode === 'off' ? t('autoApprove.error.off', { reason: '' }) : t('autoApprove.error.on', { reason: '' }), raw }
  }
}

function usePlan() {
  const [error, setError] = useState<PlanError | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const run = async (plan: AutoApprovePlan) => {
    setIsBusy(true)
    setError(await applyPlan(plan))
    setIsBusy(false)
  }
  return { error, isBusy, run }
}

/** 켜기 전 확인 창 (D7) — 시간 버튼·완전 자율이 같은 틀: 질문 + 설명 아래 알아서 하는 일 2줄·안 하는 일 1줄. 기본 초점은 먼저 놓인 [취소] */
function confirmAuto(plan: ConfirmPlan, isFull: boolean): Promise<boolean> {
  const text = planConfirmText(plan, isFull)
  return askConfirm({ title: text.title, confirmLabel: text.confirmLabel, body: <ConfirmList title={text.desc} items={[...text.does, ...text.doesnt]} /> })
}

/** 설정 › 자동결재 칸 */
export function AutoApproveSection() {
  const { auto, text, now } = useAutoStatus()
  const config = auto.config
  const todayEndsAt = todayUntilEndsAt(now)
  const isTodayShown = !IS_REMOTE_SCREEN || todayEndsAt === null || todayEndsAt - now <= REMOTE_MAX_MS
  const [start, setStart] = useState(config.mode === 'daily' ? config.start : AUTO_DAILY_DEFAULT.start)
  const [end, setEnd] = useState(config.mode === 'daily' ? config.end : AUTO_DAILY_DEFAULT.end)
  const c = auto.counts
  const handled = c.edit + c.command + c.other
  const { error, isBusy, run: setPlan } = usePlan()
  const [fullError, setFullError] = useState<PlanError | null>(null)
  const isFull = Boolean(config.isFull)
  // 시간 버튼(N시간·오늘 HH:MM까지·매일 시간대)은 확인 창에서 [맡기기]를 눌러야 켠다 — 끄기는 바로
  const askPlan = async (plan: ConfirmPlan & AutoApprovePlan) => {
    if (await confirmAuto(plan, isFull)) await setPlan(plan)
  }
  // 단계 바꾸기: '완전 자율' 켜기·끄기 (기간은 그대로). 휴대폰에서는 끄기만 (자동결재 'N시간' 켜기·끄기는 휴대폰에서도)
  const handleFull = async (next: boolean) => {
    // 켤 때만 확인 (기본 초점은 먼저 놓인 [취소]). 끌 때는 바로
    if (next && !(await confirmAuto({ mode: 'full' }, true))) return
    try {
      await window.office.setAutoFull(next)
      setFullError(null)
    } catch (e) {
      setFullError(e instanceof Error ? friendlyError(e, t('common.errorTryAgain'), [t('autonomy.pcOnly')]) : { text: t('autonomy.pcOnly'), raw: '' })
    }
  }
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="flex flex-wrap items-center gap-x-2 text-xs">
        <span className={auto.isActive ? 'text-status-working font-medium' : 'text-muted-foreground'}><DuoIcon name="ai" size={14} className="mr-1" />{text}</span>
        {(auto.isActive || handled > 0 || c.answered > 0) && (
          <span className="text-muted-foreground">
            · {t('autoApprove.handledCount', { n: handled })}
            {c.answered ? ` · ${t('autoApprove.answeredCount', { n: c.answered })}` : ''}
          </span>
        )}
      </p>
      <div className="flex flex-col gap-1">
        <label className={cn('flex w-fit items-center gap-1.5 text-xs', IS_REMOTE_SCREEN && !isFull ? 'opacity-60' : 'cursor-pointer')}>
          <input type="checkbox" checked={isFull} disabled={IS_REMOTE_SCREEN && !isFull} onChange={(e) => void handleFull(e.target.checked)} />
          <BotIcon className={cn('size-3.5', isFull && 'text-status-working')} />
          <span className={cn('font-medium', isFull && 'text-status-working')}>{t('autonomy.full')}</span>
          <span className="text-muted-foreground">· {t('autonomy.hint')}</span>
        </label>
        <p className="text-muted-foreground pl-5 text-xs">{IS_REMOTE_SCREEN && !isFull ? t('autonomy.pcOnly') : t('autonomy.fullHint')}</p>
        {fullError && (
          <div role="alert" className="text-status-error pl-5 text-xs">
            {fullError.text}
            <ErrorDetail raw={fullError.raw} />
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground w-16 text-xs">{t('autoApprove.fromNow')}</span>
        {AUTO_HOURS.map((h) => (
          <Button key={h} size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={isBusy} onClick={() => void askPlan({ mode: 'hours', hours: h })}>
            {t('autoApprove.hours', { n: h })}
          </Button>
        ))}
        {isTodayShown && (
          <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={isBusy || todayEndsAt === null} onClick={() => void askPlan({ mode: 'today', until: AUTO_TODAY_UNTIL })}>
            {isTodayUntil(config, now) ? <CheckIcon /> : null} {t('autoApprove.today', { time: AUTO_TODAY_UNTIL })}
          </Button>
        )}
        {isTodayShown && todayEndsAt === null && <span className="text-muted-foreground text-xs">{t('autoApprove.todayGone')}</span>}
      </div>
      {/* 매일 시간대는 PC에서만 — 휴대폰은 '지금부터 N시간'만 (저절로 꺼진다) */}
      {IS_REMOTE_SCREEN ? (
        <p className="text-muted-foreground text-xs">{t('autoApprove.dailyPcOnly')}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground w-16 text-xs">{t('autoApprove.everyDay')}</span>
          <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="phone:w-36 h-7 w-32 text-xs" aria-label={t('autoApprove.start')} />
          <span className="text-muted-foreground text-xs">~</span>
          <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="phone:w-36 h-7 w-32 text-xs" aria-label={t('autoApprove.end')} />
          <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={isBusy || !start || !end || start === end} onClick={() => void askPlan({ mode: 'daily', start, end })}>
            {config.mode === 'daily' && config.start === start && config.end === end ? <CheckIcon /> : null} {t('autoApprove.applyRange')}
          </Button>
        </div>
      )}
      {config.mode !== 'off' && (
        <Button size="sm" variant="outline" className="border-destructive/60 w-fit" disabled={isBusy} onClick={() => void setPlan({ mode: 'off' })}>
          {t('autoApprove.turnOff')}
        </Button>
      )}
      {error && (
        <div role="alert" className="text-status-error text-xs">
          {error.text}
          <ErrorDetail raw={error.raw} />
        </div>
      )}
      <p className="text-muted-foreground text-xs">
        {t('autoApprove.help', { scope: autoScopeText() })}
      </p>
      <details className="text-muted-foreground text-[11px]">
        <summary className="cursor-pointer">{t('common.more')}</summary>
        <p className="mt-1">{t('autoApprove.scopeDetail')}</p>
      </details>
    </div>
  )
}

/** 설정의 '자리 비울 때 자동 승인' 접는 줄 — 배지를 누르면 이 줄을 펼쳐 간다 (settingsSections SIMPLE_SECTIONS·FOLD_SECTIONS에 같은 글자) */
export const AUTO_APPROVE_SECTION_ID = 'settings-auto-approve'

/** "18:00까지" · 오늘이 아니면 "12월 5일 09:00까지" · 끝이 없으면 "끌 때까지" */
function untilText(endsAt: number | null | undefined, now: number): string {
  if (!endsAt) return t('v3shell.auto.untilOff')
  const isToday = new Date(endsAt).toDateString() === new Date(now).toDateString()
  const time = isToday ? hhmm(endsAt) : fmtDate(endsAt, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
  return t('v3shell.auto.until', { time })
}

/** 배지를 누르면: 설정 › 자동 승인 줄을 펼쳐서 (fill-spec B6-②) */
function openAutoSettings() {
  useOffice.getState().setView('settings')
  requestSettingsSection(AUTO_APPROVE_SECTION_ID)
}

/**
 * 켜져 있을 때만 "🤖 자동 승인 켜짐 · 18:00까지" (시안 shell auto-on). 누르면 설정의 자동 승인 칸으로 간다 — 끄기도 그 칸에서.
 * variant: side = PC 메뉴판 아래 한 줄 · compact = 좁은 메뉴판 아이콘 · phone = 폰 본문 첫 줄(제목 + 설명 + ›)
 */
export function AutoApproveBadge({ variant = 'side', className }: { variant?: 'side' | 'compact' | 'phone'; className?: string }) {
  const auto = useOffice((s) => s.autoApprove)
  const now = useNow(30_000)
  if (!auto.isActive) return null
  const until = untilText(auto.endsAt, now)
  const label = t(auto.config.isFull ? 'v3shell.auto.fullOn' : 'v3shell.auto.on', { until })
  const aria = t('v3shell.auto.open', { label })
  if (variant === 'phone')
    return (
      <button
        type="button"
        onClick={openAutoSettings}
        aria-label={aria}
        className={cn('flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-(--r-in) bg-(--wait-bg) px-4 py-2 text-left text-(--wait)', className)}
      >
        <BotIcon aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1 text-base leading-6">
          <b className="block font-bold [overflow-wrap:anywhere]">{label}</b>
          <span className="text-foreground block">{t('v3shell.auto.phoneDesc')}</span>
        </span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
      </button>
    )
  if (variant === 'compact')
    return (
      <button
        type="button"
        onClick={openAutoSettings}
        aria-label={aria}
        title={label}
        className={cn('relative flex size-10 shrink-0 items-center justify-center rounded-full bg-(--wait-bg) text-(--wait) [-webkit-app-region:no-drag]', className)}
      >
        <BotIcon aria-hidden className="size-5" />
      </button>
    )
  return (
    <button
      type="button"
      onClick={openAutoSettings}
      aria-label={aria}
      title={aria}
      className={cn('flex min-h-9 w-full min-w-0 shrink-0 items-center gap-1.5 rounded-full bg-(--wait-bg) px-3 text-left text-[13px] leading-5 font-bold text-(--wait) [-webkit-app-region:no-drag]', className)}
    >
      <BotIcon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  )
}

/** 자동결재가 지금 켜져 있는지(+ staff를 주면 이 직원의 결재 방식) 한 줄 칩 — 결재함 위·직원 프로필. 꺼져 있으면 [켜기]로 설정을 연다 */
export function ApprovalStatusChips({ staff }: { staff?: Staff }) {
  const { auto, text } = useAutoStatus()
  const isLoaded = useOffice((s) => s.isLoaded)
  const setView = useOffice((s) => s.setView)
  if (!isLoaded) return null
  const isOff = !auto.isActive && auto.config.mode !== 'daily'
  // 켜져 있으면 "자동결재 중 · 2시간 남음", 아니면 "자동결재 · 꺼짐" / "자동결재 · 매일 22:00–07:00"
  const autoText = auto.isActive ? text : `${t('approvalStatus.auto')} · ${text}`
  const chip = 'bg-muted inline-flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-0.5'
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
      {staff?.kind === 'hired' && (
        <span className={chip}>
          <span className="text-muted-foreground shrink-0">{t('approvalStatus.staffMode')}</span>
          <span className="truncate font-medium">{t(staff.approvalMode === 'acceptEdits' ? 'hire.approval.acceptEdits' : 'hire.approval.ask')}</span>
        </span>
      )}
      <span className={cn(chip, auto.isActive && 'bg-status-working/15 text-status-working')}>
        <BotIcon className="size-3 shrink-0" />
        <span className="truncate">{autoText}</span>
      </span>
      {isOff && (
        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" title={t('approvalStatus.turnOnTitle')} onClick={() => setView('settings')}>
          {t('approvalStatus.turnOn')}
        </Button>
      )}
    </div>
  )
}

/** 결재함 "자동 처리됨": 대표 대신 승인한 것·대신 답한 질문 (최근 순) */
export function AutoHandledList() {
  const counts = useOffice((s) => s.autoApprove.counts)
  const isActive = useOffice((s) => s.autoApprove.isActive)
  const [items, setItems] = useState<AutoHandled[]>([])
  // waited: 자율 진행에서 건너뛴 작업도 목록에 남는다
  const total = counts.edit + counts.command + counts.other + counts.answered + counts.waited
  useEffect(() => {
    void window.office.autoApproveLog().then((log) => setItems([...log].sort((a, b) => b.at - a.at)))
  }, [total, isActive])
  if (items.length === 0) return null
  return (
    <details className="mb-6 max-w-3xl" open={isActive}>
      <summary className="text-muted-foreground cursor-pointer text-sm font-semibold"><DuoIcon name="ai" size={14} className="mr-1" />{t('autoApprove.handledList', { n: items.length })}</summary>
      <ul className="mt-2 flex flex-col divide-y rounded-lg border text-xs">
        {items.map((h) => (
          <li key={h.id} className="flex items-start gap-2 px-3 py-2">
            <span className="text-muted-foreground w-[4.2em] shrink-0 tabular-nums">{fmtDate(h.at, { month: 'numeric', day: 'numeric' })}</span>
            <span className="text-muted-foreground w-[3em] shrink-0 tabular-nums">{hhmm(h.at)}</span>
            <span className="w-16 shrink-0 truncate font-medium">{h.staffName}</span>
            <span className={cn('min-w-0 flex-1 break-words', h.kind === 'answer' && 'text-primary')}>
              {h.kind === 'answer' ? (
                <>
                  <MessageCircleQuestionIcon className="mr-1 inline size-3.5" />
                  {t('autoApprove.answered')} · {maskSecrets(trOr(h.summaryI18n, h.summary))}
                </>
              ) : (
                <>
                  {/* 자율 진행: 건너뛴 위험 작업 · 자동 승인한 기획안 */}
                  {h.kind === 'skipped' && <span className="text-status-waiting mr-1 font-medium">{t('autonomy.skipped')}</span>}
                  {h.kind === 'plan' && <span className="text-status-working mr-1 font-medium">{t('autonomy.planApproved')}</span>}
                  <span className="text-muted-foreground">{toolDisplayName(h.toolName)}</span> {maskSecrets(trOr(h.summaryI18n, h.summary))}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** 결재 승인 옆 "앞으로 자동 승인" — 이 직원의 같은 종류 요청을 규칙으로 넘긴다. 위험 명령·질문이면 버튼이 없다 */
export function AlwaysApproveButton({ approval, staffName, isDisabled = false }: { approval: Approval; staffName: string; isDisabled?: boolean }) {
  const [isBusy, setIsBusy] = useState(false)
  // 브라우저 결재는 '브라우저 자동 허용', 명령 규칙은 PC에서만 — 판단은 바탕화면 비서와 같은 alwaysApproveOffer
  const offer = alwaysApproveOffer(approval, IS_REMOTE_SCREEN)
  if (!offer) return null
  const handleConfirm = async () => {
    setIsBusy(true)
    await window.office.approveAlways(approval.id)
    setIsBusy(false)
  }
  const label = t(offer.kind === 'browser' ? 'browserAuto.button' : 'rule.button')
  return (
    <ConfirmButton
      size="sm"
      className="text-xs"
      disabled={isBusy || isDisabled}
      buttonTitle={offer.kind === 'browser' ? t('equipment.browserAuto.hint') : t('rule.buttonHint', { name: staffName, rule: offer.rule })}
      icon={<CheckCheckIcon />}
      label={label}
      title={alwaysApproveConfirm(offer, staffName)}
      confirmLabel={label}
      onConfirm={handleConfirm}
    />
  )
}

/** 설정 › 자동결재 아래: 만들어 둔 "앞으로 항상 승인" 규칙 보기·지우기 */
export function ApprovalRulesList() {
  const staff = useOffice((s) => s.staff)
  const [rules, setRules] = useState<ApprovalRule[]>([])
  const refresh = () => void window.office.approvalRules().then(setRules)
  useEffect(refresh, [])
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? '—'
  const handleDelete = async (r: ApprovalRule) => {
    await window.office.deleteApprovalRule(r.id)
    refresh()
  }
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-muted-foreground text-xs">{t('rule.listHelp')}</p>
      {rules.length === 0 ? (
        <p className="text-muted-foreground text-xs">{t('rule.empty')}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border text-xs">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-3 py-1.5">
              <span className="w-20 shrink-0 truncate font-medium">{nameOf(r.staffId)}</span>
              <span className="min-w-0 flex-1 font-mono break-all">{ruleLabel(r)}</span>
              <span className="text-muted-foreground shrink-0 tabular-nums">{fmtDate(r.createdAt, { month: 'numeric', day: 'numeric' })}</span>
              <ConfirmButton
                size="icon"
                className="size-7"
                ariaLabel={t('rule.delete')}
                icon={<Trash2Icon className="size-3.5" />}
                title={t('rule.confirmDelete', { name: nameOf(r.staffId), rule: ruleLabel(r) })}
                confirmLabel={t('rule.delete')}
                isDanger
                onConfirm={() => handleDelete(r)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
