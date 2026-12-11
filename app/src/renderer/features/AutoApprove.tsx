import { useEffect, useState } from 'react'
import { BotIcon, CheckCheckIcon, ChevronRightIcon, MessageCircleQuestionIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { friendlyError } from '@shared/ipcError'
import { alwaysApproveConfirm, alwaysApproveOffer, ruleLabel, type ApprovalRule } from '@shared/approvalRules'
import { maskSecrets } from '@shared/redact'
import type { Approval, AutoHandled, Staff } from '@shared/types'
import { fmtDate, t, trOr } from '@shared/i18n'
import { toolDisplayName } from '@shared/computerTools'
import { IS_REMOTE_SCREEN } from '@/shell'
import { DuoIcon } from '@/components/duo-icon'
import { ConfirmButton } from './today/parts'
import { ErrorDetail } from './ErrorDetail'
import { requestSettingsSection } from './SettingsPage'
import { askConfirm, ConfirmList } from './settingsKit'
import { fullConfirmText } from '@shared/autoConfirm'

// 완전 자율(대표 부재 중) 화면 3곳: 설정 칸 · 켜짐 배지(PC 메뉴판·폰 본문 첫 줄) · 결재함 "자동 처리됨" 목록
// + "앞으로 항상 승인" 규칙: 결재 승인 옆 버튼 · 설정의 규칙 목록 (approveAlways·approvalRules·deleteApprovalRule)
// 상태는 스냅샷 autoApprove, 목록은 autoApproveLog(), 켜고 끄기는 setAutoFull(isFull) — 휴대폰 앱도 같은 컴포넌트 (폰은 끄기만)
// 켤 때만 앱 안 확인 창([맡기기]를 눌러야 켜짐) — 메뉴바와 같은 문구. 켜면 끌 때까지 유지된다 (12-11 '자동 승인' 기간 고르기를 없앴다)

const hhmm = (ts: number) => fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false })

/** 지금 상태 한 줄 */
function useAutoStatus() {
  const auto = useOffice((s) => s.autoApprove)
  const text = auto.isActive ? t('autonomy.fullActive') : t('autoApprove.off')
  return { auto, text }
}

/** 실패 문구: text = 먼저 보일 쉬운 문장, raw = [자세히]에 접을 원문 */
type PlanError = { text: string; raw: string }

/** 켜기 전 확인 창 — '위험한 작업도 모두 승인됩니다'를 한 번 알린다. 기본 초점은 먼저 놓인 [취소] */
function confirmFull(): Promise<boolean> {
  const text = fullConfirmText()
  return askConfirm({ title: text.title, confirmLabel: text.confirmLabel, body: <ConfirmList title={text.desc} items={[...text.does, ...text.doesnt]} /> })
}

/** 설정 › 완전 자율 칸 */
export function AutoApproveSection() {
  const { auto, text } = useAutoStatus()
  const c = auto.counts
  const handled = c.edit + c.command + c.other
  const [error, setError] = useState<PlanError | null>(null)
  const isFull = auto.config.mode === 'full'
  // 켜기·끄기: 휴대폰에서는 끄기만 (켜기는 PC에서만)
  const handleFull = async (next: boolean) => {
    // 켤 때만 확인 (기본 초점은 먼저 놓인 [취소]). 끌 때는 바로
    if (next && !(await confirmFull())) return
    try {
      await window.office.setAutoFull(next)
      setError(null)
    } catch (e) {
      setError(friendlyError(e, t('common.errorTryAgain'), [t('autonomy.pcOnly')]))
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
          <span className="text-muted-foreground">· {t('autonomy.fullShort')}</span>
        </label>
        <p className="text-muted-foreground pl-5 text-xs">{IS_REMOTE_SCREEN && !isFull ? t('autonomy.pcOnly') : t('autonomy.fullHint')}</p>
        {error && (
          <div role="alert" className="text-status-error pl-5 text-xs">
            {error.text}
            <ErrorDetail raw={error.raw} />
          </div>
        )}
      </div>
      {isFull && (
        <Button size="sm" variant="outline" className="border-destructive/60 w-fit" onClick={() => void handleFull(false)}>
          {t('autoApprove.turnOff')}
        </Button>
      )}
      <p className="text-muted-foreground text-xs">{t('autoApprove.help')}</p>
    </div>
  )
}

/** 설정의 '완전 자율' 접는 줄 — 배지를 누르면 이 줄을 펼쳐 간다 (settingsSections SIMPLE_SECTIONS·FOLD_SECTIONS에 같은 글자) */
export const AUTO_APPROVE_SECTION_ID = 'settings-auto-approve'

/** 배지를 누르면: 설정 › 완전 자율 줄을 펼쳐서 (fill-spec B6-②) */
function openAutoSettings() {
  useOffice.getState().setView('settings')
  requestSettingsSection(AUTO_APPROVE_SECTION_ID)
}

/**
 * 켜져 있을 때만 "🤖 완전 자율 켜짐 · 끌 때까지" (시안 shell auto-on). 누르면 설정의 완전 자율 칸으로 간다 — 끄기도 그 칸에서.
 * variant: side = PC 메뉴판 아래 한 줄 · compact = 좁은 메뉴판 아이콘 · phone = 폰 본문 첫 줄(제목 + 설명 + ›)
 */
export function AutoApproveBadge({ variant = 'side', className }: { variant?: 'side' | 'compact' | 'phone'; className?: string }) {
  const auto = useOffice((s) => s.autoApprove)
  if (!auto.isActive) return null
  const label = t('v3shell.auto.fullOn', { until: t('v3shell.auto.untilOff') })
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

/** 완전 자율이 지금 켜져 있는지(+ staff를 주면 이 직원의 결재 방식) 한 줄 칩 — 결재함 위·직원 프로필. 꺼져 있으면 [켜기]로 설정을 연다 */
export function ApprovalStatusChips({ staff }: { staff?: Staff }) {
  const { auto, text } = useAutoStatus()
  const isLoaded = useOffice((s) => s.isLoaded)
  const setView = useOffice((s) => s.setView)
  if (!isLoaded) return null
  const isOff = !auto.isActive
  // 켜져 있으면 "완전 자율 중", 아니면 "완전 자율 · 꺼짐"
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
                  {/* 업무 카드 자율 진행: 건너뛴 위험 작업 · 승인한 기획안 */}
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
