// 경영 현황 — 회사 평판, 오늘의 목표, 번 코인·쓴 코인, 팀별 끝낸 일. 숫자는 모두 앱의 실제 기록이고 별·평판만 꾸민 모습으로 셈한다
import { useCallback, useEffect, useState } from 'react'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { coinSigned, coinText } from '@/features/shop/coin'
import { requestShopTab } from '@/features/shopTab'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { todayKey, type LedgerRow, type MissionProgress } from '@shared/economy'
import { fmtNumber, t } from '@shared/i18n'
import type { Staff, Team } from '@shared/types'
import type { fameOf } from './build3d'
import { Stars } from './DecorDrawer3d'

export type Fame = ReturnType<typeof fameOf>
export const tierName = (tier: number) => t(`d3.tier.${tier as 0 | 1 | 2 | 3 | 4}`)

function useBiz() {
  const funds = useOffice((s) => s.funds)
  const claimable = useOffice((s) => s.claimable)
  const [daily, setDaily] = useState<MissionProgress[] | null>(null)
  const [rows, setRows] = useState<LedgerRow[] | null>(null)
  const [isFailed, setIsFailed] = useState(false)
  const load = useCallback(async () => {
    try {
      const [missions, ledger] = await Promise.all([window.office.missions(), window.office.ledger()])
      setDaily(missions.daily)
      setRows(ledger)
      setIsFailed(false)
    } catch {
      setIsFailed(true)
    }
  }, [])
  // 코인이나 받을 보상이 바뀌면 다시 읽는다
  useEffect(() => void load(), [load, funds, claimable])
  return { daily, rows, isFailed, load }
}

export function Biz3d({ fame, staff, teams, onClose }: { fame: Fame; staff: readonly Staff[]; teams: readonly Team[]; onClose: () => void }) {
  const { daily, rows, isFailed, load } = useBiz()
  const [busy, setBusy] = useState<string | null>(null)
  const today = todayKey()
  const mine = rows?.filter((r) => todayKey(new Date(r.ts)) === today) ?? []
  // 돌려받은 코인은 번 것이 아니라 덜 쓴 것으로 센다
  const income = mine.reduce((a, r) => a + (r.kind === 'refund' ? 0 : Math.max(0, r.amount)), 0)
  const spent = Math.min(0, mine.reduce((a, r) => a + (r.kind === 'refund' ? r.amount : Math.min(0, r.amount)), 0))
  const byTeam = teams.map((team) => ({ team, n: staff.filter((s) => s.teamId === team.id).reduce((a, s) => a + (s.todayDone || 0), 0) })).sort((a, b) => b.n - a.n)
  const most = Math.max(1, ...byTeam.map((x) => x.n))

  const claim = async (m: MissionProgress) => {
    setBusy(m.key)
    const res = await window.office.claimMission(m.key).catch(() => ({ ok: false, message: t('d3.biz.fail') }))
    setBusy(null)
    showToast(res.ok ? { kind: 'ok', title: t('v3shop.mission.claimed', { reward: coinText(m.reward) }) } : { kind: 'err', title: res.message })
    void load()
  }
  return (
    <section data-hud aria-label={t('d3.biz')} className="glass-panel panel-glass flex max-h-full w-[320px] flex-col gap-4 overflow-y-auto rounded-(--r-card) p-4 text-sm">
      <header className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{t('d3.biz')}</h2>
        <Button variant="ghost" size="icon" className="size-8" aria-label={t('d3.biz.close')} title={t('d3.biz.close')} onClick={onClose}>
          <XIcon />
        </Button>
      </header>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.biz.fame')}</h3>
        <p className="mt-1 flex items-center gap-2 text-base font-semibold">
          {tierName(fame.tier)} <Stars n={fame.stars} isRoom={false} />
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">{fame.next === null ? t('d3.biz.fameMax') : t('d3.biz.fameNext', { n: fame.next, name: tierName(fame.tier + 1) })}</p>
      </div>
      {isFailed && <p className="text-(--err) text-xs">{t('d3.biz.fail')}</p>}
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.biz.goals')}</h3>
        <ul className="mt-1.5 flex flex-col gap-2.5">
          {daily?.map((m) => {
            const isDone = m.progress >= m.target
            return (
              <li key={m.key} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate" title={m.label}>
                    {m.label}
                  </p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-(--fill)">
                    <div className="bg-primary h-full rounded-full" style={{ width: `${Math.min(100, (m.progress / Math.max(1, m.target)) * 100)}%` }} />
                  </div>
                  <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                    {fmtNumber(m.progress)}/{fmtNumber(m.target)} · {coinText(m.reward)}
                  </p>
                </div>
                {m.isClaimed ? (
                  <span className="text-muted-foreground text-xs">{t('d3.biz.claimed')}</span>
                ) : (
                  <Button size="sm" variant={isDone ? 'default' : 'secondary'} disabled={!isDone || busy !== null} onClick={() => void claim(m)}>
                    {t('d3.biz.claim')}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
        <Button variant="ghost" size="sm" className="mt-1 -ml-3" onClick={() => {
            requestShopTab('missions')
            useOffice.getState().setView('shop')
          }}>
          {t('d3.biz.all')}
        </Button>
      </div>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.biz.today')}</h3>
        <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
          <dt>{t('d3.biz.in')}</dt>
          <dd className="text-right font-semibold">{coinSigned(income)}</dd>
          <dt>{t('d3.biz.out')}</dt>
          <dd className="text-right font-semibold">{coinSigned(spent)}</dd>
        </dl>
      </div>
      {byTeam.length > 0 && (
        <div>
          <h3 className="text-muted-foreground text-xs">{t('d3.biz.teams')}</h3>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {byTeam.map(({ team, n }) => (
              <li key={team.id} className="grid grid-cols-[88px_1fr_auto] items-center gap-2 text-xs">
                <span className="truncate" title={team.name}>
                  {team.name}
                </span>
                <span className="h-1.5 rounded-full bg-(--fill)">
                  <span className="bg-primary block h-full rounded-full" style={{ width: `${(n / most) * 100}%` }} />
                </span>
                <span className="tabular-nums">{t('d3.biz.count', { n })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-muted-foreground text-xs">{t('d3.biz.note')}</p>
    </section>
  )
}
