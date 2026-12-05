// 코인 내역 (시안 report/a/shop.js ledger, 대조 1262·1255): 기간 칩(이번 주·이번 달·전체) + 합계 + 날짜 묶음 + 끝 안내.
// PC가 주는 건 최근 300건(+ 일한 수당 60일) — 시안의 '200건'이 아니라 실제 값으로 적는다
import { useState } from 'react'
import { Chip } from '@/components/ui/chip'
import { hhmm, Pane, PaneNote } from '@/features/today/parts'
import { cn } from '@/lib/utils'
import type { LedgerRow } from '@shared/economy'
import { fmtDate, t } from '@shared/i18n'
import { coinNum, coinSigned } from './coin'

/** main/office.ts LEDGER_MAX · LEDGER_DAYS 와 같은 값 (화면 안내용) */
export const LEDGER_MAX = 300
export const LEDGER_WAGE_DAYS = 60

type Period = 'week' | 'month' | 'all'
const PERIODS: Period[] = ['week', 'month', 'all']
const PERIOD_LABEL = { week: 'v3shop.ledger.p.week', month: 'v3shop.ledger.p.month', all: 'v3shop.ledger.p.all' } as const

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
/** 이번 주 월요일 0시 */
const weekStart = (now: Date) => {
  const d = startOfDay(now)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}
const monthStart = (now: Date) => new Date(now.getFullYear(), now.getMonth(), 1)
const md = (d: Date | number) => fmtDate(d, { month: 'long', day: 'numeric' })

/** 줄 이름: 일한 수당은 PC 글(토큰 수 포함) 대신 쉬운 말로 */
export const ledgerLabel = (r: LedgerRow) => (r.kind === 'wage' ? t('v3shop.ledger.wage') : r.label)

/** 오늘 · 12월 4일 / 어제 · 12월 3일 / 12월 1일 */
function dayLabel(ts: number, now: Date) {
  const day = startOfDay(new Date(ts)).getTime()
  const today = startOfDay(now).getTime()
  if (day === today) return t('v3shop.ledger.today', { date: md(ts) })
  const y = startOfDay(now)
  y.setDate(y.getDate() - 1)
  if (day === y.getTime()) return t('v3shop.ledger.yesterday', { date: md(ts) })
  return md(ts)
}

export function Ledger({ rows, funds }: { rows: LedgerRow[] | null; funds: number }) {
  const [period, setPeriod] = useState<Period>('week')
  const now = new Date()
  const start = period === 'week' ? weekStart(now) : period === 'month' ? monthStart(now) : null
  const list = (rows ?? []).filter((r) => !start || r.ts >= start.getTime())
  const income = list.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0)
  const spend = list.filter((r) => r.amount < 0).reduce((s, r) => s - r.amount, 0)
  // 기간 시작 값 = 지금 − 들어옴 + 나감. 받은 줄이 300건에서 잘렸으면(기간 안에서 끊김) 맞지 않으니 식을 보여 주지 않는다
  const entries = (rows ?? []).filter((r) => r.kind !== 'wage')
  const isComplete = entries.length < LEDGER_MAX || (start !== null && entries[entries.length - 1].ts < start.getTime())
  const periodText = period === 'week' ? t('v3shop.ledger.rangeWeek', { from: md(start!), to: md(now) }) : period === 'month' ? t('v3shop.ledger.rangeMonth', { month: fmtDate(now, { month: 'long' }) }) : t('v3shop.ledger.rangeAll')

  const days: { label: string; rows: LedgerRow[] }[] = []
  for (const r of list) {
    const label = dayLabel(r.ts, now)
    const last = days[days.length - 1]
    if (last?.label === label) last.rows.push(r)
    else days.push({ label, rows: [r] })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('v3shop.ledger.period')}>
          {PERIODS.map((p) => (
            <Chip key={p} selected={period === p} onClick={() => setPeriod(p)}>
              {t(PERIOD_LABEL[p])}
            </Chip>
          ))}
        </div>
        <span className="text-muted-foreground phone:text-base text-xs">{periodText}</span>
      </div>
      <Pane>
        {rows === null ? (
          <PaneNote>{t('v3shop.loading')}</PaneNote>
        ) : (rows.length === 0 ? (
          <PaneNote>{t('v3shop.ledger.empty')}</PaneNote>
        ) : (
          <>
            <div className="phone:text-base flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-sm" aria-label={t('v3shop.ledger.sum')}>
              <span>
                {t('v3shop.ledger.in')} <b className="text-(--ok) tabular-nums">{coinSigned(income)}</b>
              </span>
              <span>
                {t('v3shop.ledger.out')} <b className="tabular-nums">{coinSigned(-spend)}</b>
              </span>
              <span>
                {t('v3shop.ledger.now')} <b className="tabular-nums">{coinNum(funds)}</b>
              </span>
              {start && isComplete && (
                <span className="text-muted-foreground phone:text-base basis-full text-xs">
                  {t(period === 'week' ? 'v3shop.ledger.eqWeek' : 'v3shop.ledger.eqMonth', { start: coinNum(funds - income + spend), in: coinNum(income), out: coinNum(spend), now: coinNum(funds) })}
                </span>
              )}
            </div>
            {days.length === 0 && <PaneNote>{t('v3shop.ledger.emptyPeriod')}</PaneNote>}
            {days.map((d) => (
              <div key={d.label}>
                <div className="text-muted-foreground phone:text-base border-t border-(--line) bg-(--surface-2) px-4 py-2 text-xs font-bold">{d.label}</div>
                {d.rows.map((r, i) => (
                  <div key={`${r.ts}-${i}`} className="phone:text-base flex flex-wrap items-baseline gap-3 border-t border-(--line) px-4 py-3 text-sm leading-5">
                    <b className={cn('min-w-24 shrink-0 tabular-nums', r.amount > 0 && 'text-(--ok)')}>{coinSigned(r.amount)}</b>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{ledgerLabel(r)}</span>
                    {r.kind !== 'wage' && <time className="text-muted-foreground phone:text-base shrink-0 text-xs">{hhmm(r.ts)}</time>}
                  </div>
                ))}
              </div>
            ))}
            <div className="text-muted-foreground phone:text-base border-t border-(--line) p-4 text-center text-xs">{t('v3shop.ledger.max', { n: LEDGER_MAX, days: LEDGER_WAGE_DAYS })}</div>
          </>
        ))}
      </Pane>
    </div>
  )
}
