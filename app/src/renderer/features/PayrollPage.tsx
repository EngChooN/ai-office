// AI 사용 비용 (시안 docs/design-refresh/renewal/report/a/payroll.js): 처리 대기(한도 보류 띠·목록) → 기간 고르기 → 먼저 보는 요약 4칸 → 직원별 사용량 + 오른쪽 요금제 칸 360.
// 토큰 숫자는 '자세히' 안에만. 폰: 직원별 사용량은 카드 목록 / 좁은 창: 요금제 칸이 아래로 / PC: 오른쪽 360
// 상황: loading(윤곽) · empty(기간 넓히기·새 업무) · progress(보류 띠 + 일마다 바로 시작) · done(받아 옴 알림) · error(요금제 받기 실패 상자 + 흐린 지난 값) · many(찾기·정렬·팀, 모두 보기)
import { useEffect, useRef, useState } from 'react'
import { CalendarIcon, PlusIcon, RefreshCwIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { Payslip, PlanUsage } from '@shared/types'
import { countsAsStaff } from '@shared/quickChat'
import { fmtDate, fmtNumber, t, type TKey } from '@shared/i18n'
import { EmptyCard, Face, LoadingNote, Pane, SectionHead, SkRows } from './today/parts'
import { StatCard, StatSkeleton } from './report/parts'
import { formatCost } from './status'
import { NoticeList } from './payroll/NoticeList'
import { PlanUsageCard, planEaseText, planHeadline, usePlanRefresh } from './PlanUsageCard'
import { PLAN_EASE_SAVE_PERCENT } from '@shared/planEase'
import { TokenSaverTop3 } from './TokenSaverTop3'
import { HeldList, HoldBanner } from './payroll/HeldList'
import { UsagePane } from './payroll/UsagePane'

/** 직원별 사용량을 볼 기간 — 오늘·이번 주는 지금 기준, 달은 고른 달 */
type Range = 'day' | 'week' | 'month'
const RANGE_LABEL: Record<Range, TKey> = { day: 'payroll.range.day', week: 'payroll.range.week', month: 'v3pay.range.month' }
const NO_USAGE: PlanUsage[] = []

const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const monthName = (key: string) => {
  const [y, m] = key.split('-').map(Number)
  const at = new Date(y, m - 1, 1)
  return fmtDate(at, y === new Date().getFullYear() ? { month: 'long' } : { year: 'numeric', month: 'long' })
}
/** '17:00' (오늘) · '12/6 09:00' (다른 날) */
const refillTime = (at: number) => fmtDate(at, new Date(at).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit', hour12: false } : { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

export function PayrollPage() {
  const monthCost = useOffice((s) => s.monthCostUsd)
  const hold = useOffice((s) => s.planHold)
  const planUsage = useOffice((s) => s.planUsage)
  const codexUsage = useOffice((s) => s.codexUsage ?? NO_USAGE)
  const staff = useOffice((s) => s.staff)
  const openNewTask = useOffice((s) => s.openNewTask)
  const { isChecking, refresh } = usePlanRefresh()
  const [range, setRange] = useState<Range>('week')
  const [month, setMonth] = useState(() => monthKey())
  const [slip, setSlip] = useState<Payslip | null>(null)
  const [isFailed, setIsFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const heldRef = useRef<HTMLElement>(null)
  const monthRef = useRef<HTMLInputElement>(null)

  // 사용량이 늘면(monthCost가 바뀌면) 다시 받는다. 기간을 바꾸면 윤곽부터
  const key = range === 'month' ? month : range
  const lastKey = useRef(key)
  useEffect(() => {
    let isLive = true
    if (lastKey.current !== key) {
      lastKey.current = key
      setSlip(null)
    }
    setIsFailed(false)
    window.office.payslip(key).then(
      (got) => isLive && setSlip(got),
      () => isLive && setIsFailed(true),
    )
    return () => {
      isLive = false
    }
  }, [key, monthCost, reload])

  const periodLabel = range === 'month' ? monthName(month) : t(RANGE_LABEL[range])
  const head = planHeadline(planUsage, 'claude') ?? planHeadline(codexUsage, 'codex')
  const usedPct = head ? (head.usage.status === 'rejected' ? 100 : Math.round(head.usage.percent ?? 0)) : null
  const rows = slip?.rows ?? []
  const totalTokens = rows.reduce((n, r) => n + r.tokensIn + r.tokensOut, 0)
  const doneN = rows.reduce((n, r) => n + r.tasksDone, 0)
  const savedPct = slip && slip.savedTokens > 0 ? Math.round((slip.savedTokens / (totalTokens + slip.savedTokens)) * 100) : 0
  const isEmpty = slip !== null && rows.length === 0
  const heldItems = hold?.items ?? []

  const engine = head ? t(head.provider === 'codex' ? 'planUsage.chipCodex' : 'planUsage.titleClaude') : ''
  const leftNote = head
    ? [engine, usedPct !== null && usedPct >= PLAN_EASE_SAVE_PERCENT && planEaseText(usedPct >= 100 ? 'out' : 'save', null), head.usage.resetsAt && t('v3pay.stat.refill', { time: refillTime(head.usage.resetsAt) })].filter(Boolean).join(' · ')
    : t('v3pay.stat.leftNone')
  const amount = usedPct === null ? (isEmpty ? t('v3pay.level.none') : '–') : t(usedPct >= 80 ? 'v3pay.level.high' : usedPct >= 50 ? 'v3pay.level.mid' : 'v3pay.level.low')

  const pickRange = (r: Range) => {
    setRange(r)
    if (r === 'month') setMonth(monthKey())
  }

  return (
    <Page
      title={t('payroll.title')}
      description={t('v3pay.desc')}
      // 폰은 머리 줄을 숨긴다 — 제목은 위 막대, [지금 확인]은 요금제 칸 안에 같은 버튼이 있다 (시안 payroll 390)
      isPhoneHeadHidden
      actions={
        <Button variant="secondary" disabled={isChecking} onClick={() => void refresh()} title={t('planUsage.refreshTitle')}>
          <RefreshCwIcon className={cn(isChecking && 'animate-spin motion-reduce:animate-none')} />
          {isChecking ? t('v3pay.plan.checkingBtn') : t('planUsage.refresh')}
        </Button>
      }
    >
      <div className="flex min-w-0 flex-col gap-4">
        {hold?.isHeld && <HoldBanner hold={hold} onShow={() => heldRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })} />}

        {/* 기간: 오늘 · 이번 주 · 이번 달 유리 묶음 + 달 고르기 유리 알약 (25절). 지난달을 고르면 묶음은 비워 둔다 */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented<Range | ''>
            aria-label={t('payroll.range.label')}
            value={range === 'month' && month !== monthKey() ? '' : range}
            onValueChange={(r) => r && pickRange(r)}
            options={(Object.keys(RANGE_LABEL) as Range[]).map((r) => ({ value: r, label: t(RANGE_LABEL[r]) }))}
          />
          <button type="button" className={cn(filterPillClass(range === 'month' && month !== monthKey()), 'relative')} title={t('v3pay.pickMonth')} onClick={() => monthRef.current?.showPicker?.()}>
            <CalendarIcon />
            {range === 'month' ? monthName(month) : t('v3pay.pickMonth')}
            <input
              ref={monthRef}
              type="month"
              tabIndex={-1}
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-0"
              value={month}
              max={monthKey()}
              onChange={(e) => {
                if (!e.target.value) return
                setMonth(e.target.value)
                setRange('month')
              }}
            />
          </button>
        </div>

        {slip === null && !isFailed && <LoadingNote text={t('v3pay.loading')} />}

        <div className="grid grid-cols-1 items-start gap-4 @min-[900px]/page:grid-cols-[minmax(0,1fr)_360px] @min-[900px]/page:gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            {hold && heldItems.length > 0 && <HeldList ref={heldRef} hold={hold} />}

            {isFailed && slip === null ? (
              <div role="alert" className="rounded-(--r-in) bg-(--err-bg) p-4">
                <b className="phone:text-base block text-sm leading-5 text-(--err)">! {t('v3pay.loadFail.title')}</b>
                <div className="phone:text-base mt-0.5 text-[13px] leading-5">{t('v3pay.loadFail.desc')}</div>
                <Button variant="secondary" className="mt-3" onClick={() => setReload((n) => n + 1)}>
                  <RotateCwIcon /> {t('v3pay.retry')}
                </Button>
              </div>
            ) : slip === null ? (
              <>
                <StatSkeleton />
                <Pane aria-hidden>
                  <SectionHead title={t('v3pay.usage.title')} />
                  <SkRows n={4} />
                </Pane>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 @min-[640px]/page:grid-cols-4">
                  <StatCard label={t('v3pay.stat.cost')} value={formatCost(slip.totalUsd)} sub={isEmpty ? t('v3pay.stat.costNone') : t('v3pay.stat.costNote')} />
                  <StatCard label={t('v3pay.stat.left')} value={usedPct === null ? '–' : `${100 - usedPct}%`} sub={leftNote} isBad={usedPct !== null && usedPct >= 90} />
                  <StatCard label={t('payroll.col.tasksDone')} value={t('v3pay.count', { n: fmtNumber(doneN) })} />
                  <StatCard label={t('v3pay.stat.amount')} value={amount} sub={savedPct > 0 ? t('v3pay.stat.saved', { n: savedPct }) : undefined} />
                </div>
                {isEmpty ? (
                  <EmptyCard
                    face={<Face staff={staff.find((s) => s.kind === 'hired' && countsAsStaff(s))} size={48} />}
                    title={t('v3pay.empty.title')}
                    desc={t('v3pay.empty.desc')}
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        {range !== 'week' && (
                          <Button variant="secondary" onClick={() => pickRange('week')}>
                            {t('v3pay.empty.week')}
                          </Button>
                        )}
                        <Button onClick={() => openNewTask()}>
                          <PlusIcon /> {t('shell.newTask')}
                        </Button>
                      </div>
                    }
                  />
                ) : (
                  <UsagePane slip={slip} periodLabel={periodLabel} />
                )}
              </>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <PlanUsageCard />
            <NoticeList />
            <TokenSaverTop3 />
          </div>
        </div>
      </div>
    </Page>
  )
}
