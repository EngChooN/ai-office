// 경영 현황 — 회사 평판, 오늘의 목표, 번 코인·쓴 코인, 팀별 끝낸 일. 숫자는 모두 앱의 실제 기록이고 별·평판만 꾸민 모습으로 셈한다
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { BookOpenIcon, HeartIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { coinSigned, coinText } from '@/features/shop/coin'
import { requestShopTab } from '@/features/shopTab'
import { showToast } from '@/lib/toast'
import { useOffice } from '@/store'
import { todayKey, type LedgerRow, type MissionProgress } from '@shared/economy'
import { fmtNumber, t } from '@shared/i18n'
import { EXTRAS_3D, GIFTS, GUESTS } from '@shared/office3d'
import type { Event3d } from '@shared/office3dEvents'
import type { Bond3d } from '@shared/office3dBonds'
import { WISH_COINS, type Wish3d } from '@shared/office3dWishes'
import type { Staff, Team } from '@shared/types'
import type { fameOf } from './build3d'
import { Album3d } from './Album3d'
import { openDex, useDecor3d } from './decor3d'
import { Stars, tierName } from './DecorDrawer3d'
import type { Best3dView, Office3dScene } from './scene3d'

export type Fame = ReturnType<typeof fameOf>
export interface WishRow extends Wish3d {
  name: string
  isMet: boolean
}
export interface EventRow {
  kind: Event3d
  name: string
  /** 아직 받지 않았다 */
  isOpen: boolean
}

const perksOf = (tier: number) => t('d3.biz.perks', { n: GUESTS[tier], amount: coinText(GIFTS[tier]) })

const PRESENTS = EXTRAS_3D.filter((e) => e.from)
/** 보여 주는 친한 사이 수 */
const BONDS_SHOWN = 5

/** 소원을 들어주러 가는 곳: 책상·의자는 상점, 나머지는 꾸미기 */
function goGrant({ kind }: Wish3d) {
  const st = useOffice.getState()
  if (kind === 'desk' || kind === 'chair') {
    requestShopTab(kind)
    st.setView('shop')
    return
  }
  st.setDecorating(true)
  useDecor3d.setState({ tab: kind === 'yard' ? 'out' : kind === 'finish' ? 'finish' : 'in' })
}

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

export function Biz3d({ fame, gifts, events, best, wishes, onWish, bonds, owned, sceneRef, staff, teams, onTake, onClose }: { wishes: readonly WishRow[]; onWish: (id: string) => void; bonds: readonly Bond3d[]; owned: Readonly<Record<string, number>>; fame: Fame; gifts: number; events: readonly EventRow[]; best: Best3dView | null; sceneRef: RefObject<Office3dScene | null>; onTake: (event: Event3d) => void; staff: readonly Staff[]; teams: readonly Team[]; onClose: () => void }) {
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
    <section data-hud aria-label={t('d3.biz')} className="glass-panel panel-glass flex max-h-full w-[320px] phone:w-full flex-col gap-4 overflow-y-auto rounded-(--r-card) p-4 text-sm">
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
        <p className="mt-2 text-xs">{perksOf(fame.tier)}</p>
        {fame.next !== null && <p className="text-muted-foreground mt-0.5 text-xs">{t('d3.biz.perksNext', { name: tierName(fame.tier + 1), n: GUESTS[fame.tier + 1], amount: coinText(GIFTS[fame.tier + 1]), items: EXTRAS_3D.filter((e) => e.minTier === fame.tier + 1).length })}</p>}
      </div>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.biz.events')}</h3>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          <li className="flex h-8 items-center justify-between">
            <span>{t('d3.visitor')}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              {GUESTS[fame.tier] - gifts}/{GUESTS[fame.tier]}
            </span>
          </li>
          {events.map((e) => (
            <li key={e.kind} className="flex h-8 phone:h-11 items-center justify-between">
              <span>{e.name}</span>
              {e.isOpen ? (
                <Button size="sm" onClick={() => onTake(e.kind)}>
                  {t('d3.biz.claim')}
                </Button>
              ) : (
                <span className="text-muted-foreground text-xs">{t('d3.biz.claimed')}</span>
              )}
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="sm" className="mt-1 -ml-3" onClick={() => { onClose(); openDex() }}>
          <BookOpenIcon /> {t('d3.dex')} {PRESENTS.filter((e) => owned[e.id]).length}/{PRESENTS.length}
        </Button>
      </div>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.wish')}</h3>
        <ul className="mt-1.5 flex flex-col gap-2.5">
          {wishes.map((w) => (
            <li key={w.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <b className="block truncate font-semibold">{w.name}</b>
                <p className="text-muted-foreground text-xs">{t(`d3.wish.${w.kind}`)}</p>
              </div>
              {w.isMet ? (
                <Button size="sm" onClick={() => onWish(w.id)}>
                  {t('d3.biz.claim')}
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => { onClose(); goGrant(w) }}>
                  {t(w.kind === 'desk' || w.kind === 'chair' ? 'nav.shop' : 'd3.wish.go')}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-1.5 text-xs">{wishes.length ? t('d3.wish.info', { amount: coinText(WISH_COINS) }) : t('d3.wish.none')}</p>
      </div>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.bond')}</h3>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {bonds.slice(0, BONDS_SHOWN).map((x) => (
            <li key={`${x.a}/${x.b}`} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">{[x.a, x.b].map((id) => staff.find((s) => s.id === id)?.name).join(' · ')}</span>
              <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-xs">
                <HeartIcon aria-hidden className={x.level === 2 ? 'size-3 fill-current text-(--err)' : 'size-3 text-(--err)'} /> {t(`d3.bond.${x.level}`)}
              </span>
            </li>
          ))}
        </ul>
        {!bonds.length && <p className="text-muted-foreground mt-1 text-xs">{t('d3.bond.none')}</p>}
      </div>
      <div>
        <h3 className="text-muted-foreground text-xs">{t('d3.biz.best')}</h3>
        {best ? (
          <p className="mt-1 flex items-center justify-between">
            <b className="font-semibold">{best.name}</b> <span className="text-muted-foreground text-xs">{best.count}</span>
          </p>
        ) : (
          <p className="text-muted-foreground mt-1 text-xs">{t('d3.biz.bestNone')}</p>
        )}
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
      <Album3d sceneRef={sceneRef} />
      <p className="text-muted-foreground text-xs">{t('d3.biz.note')}</p>
    </section>
  )
}
