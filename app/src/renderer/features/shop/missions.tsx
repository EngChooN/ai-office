// 미션·업적 + 칭호 (시안 report/a/shop.js progress·waiting·done·titles)
// 칩: 진행 중 · 받을 수 있음 · 받음 · 숨은 업적 · 칭호 — 칭호는 이 분류 아래 구역(대조 1251)
// 받기(반복 버튼)는 보조, '모두 받기'는 받을 보상 띠 안의 주 버튼
import { useState, type ReactNode } from 'react'
import { CheckIcon, ClockIcon, LockIcon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Pane, PaneNote, SectionHead } from '@/features/today/parts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { titleLabel, type MissionProgress, type MissionsView } from '@shared/economy'
import { fmtNumber, t } from '@shared/i18n'
import { coinNum, coinText } from './coin'

export type MissionFilter = 'run' | 'can' | 'got' | 'hidden' | 'titles'

export function splitMissions(view: MissionsView) {
  const all = [...view.daily.map((m) => ({ ...m, isDaily: true })), ...view.achievements.map((m) => ({ ...m, isDaily: false }))]
  const open = all.filter((m) => !m.isLocked)
  return {
    can: open.filter((m) => !m.isClaimed && m.progress >= m.target),
    run: open.filter((m) => !m.isClaimed && m.progress < m.target),
    got: open.filter((m) => m.isClaimed),
    hidden: all.filter((m) => m.isLocked),
  }
}

/** 받을 수 있는 보상을 차례로 받는다 → 받은 수·코인 합 */
export async function claimAll(list: MissionProgress[], onDone: () => void, onLedger: () => void) {
  let count = 0
  let reward = 0
  let fail = ''
  for (const m of list) {
    const res = await window.office.claimMission(m.key)
    if (res.ok) {
      count += 1
      reward += m.reward
    } else fail = res.message
  }
  if (count > 0)
    showToast({
      kind: 'ok',
      title: t('v3shop.mission.claimedAll', { reward: coinText(reward) }),
      desc: t('v3shop.mission.claimedDesc', { n: count }),
      actions: [{ label: t('v3shop.tab.ledger'), onClick: onLedger }],
    })
  if (fail) showToast({ kind: 'err', title: t('v3shop.mission.claimFail'), desc: fail })
  onDone()
}

type Row = MissionProgress & { isDaily: boolean }
type State = 'can' | 'got' | 'run'

const progressText = (m: MissionProgress) => (m.metric === 'earned' ? `${coinNum(m.progress)} / ${coinNum(m.target)}` : `${fmtNumber(m.progress)} / ${fmtNumber(m.target)}`)

export function Missions({ view, onReload, onLedger }: { view: MissionsView; onReload: () => void; onLedger: () => void }) {
  const groups = splitMissions(view)
  const titles = view.titles ?? []
  const [filter, setFilter] = useState<MissionFilter>(groups.can.length > 0 ? 'can' : 'run')
  const [busy, setBusy] = useState(false)

  const handleClaim = async (m: MissionProgress) => {
    const res = await window.office.claimMission(m.key)
    if (res.ok) showToast({ kind: 'ok', title: t('v3shop.mission.claimed', { reward: coinText(m.reward) }), actions: [{ label: t('v3shop.tab.ledger'), onClick: onLedger }] })
    else showToast({ kind: 'err', title: t('v3shop.mission.claimFail'), desc: res.message })
    onReload()
  }
  const handleAll = async () => {
    setBusy(true)
    await claimAll(groups.can, onReload, onLedger)
    setBusy(false)
  }
  const handleTitle = async (id: string | null) => {
    await window.office.setTitle(id)
    onReload()
  }

  const chips: { k: MissionFilter; label: string; n: number }[] = [
    { k: 'run', label: t('v3shop.mission.f.run'), n: groups.run.length },
    { k: 'can', label: t('v3shop.mission.f.can'), n: groups.can.length },
    { k: 'got', label: t('v3shop.mission.f.got'), n: groups.got.length },
    { k: 'hidden', label: t('v3shop.mission.f.hidden'), n: groups.hidden.length },
    { k: 'titles', label: t('v3shop.mission.f.titles'), n: titles.length },
  ]
  const lockedTitles = view.achievements.filter((a) => a.title && !titles.some((x) => x.id === a.title)).length

  const row = (m: Row, st: State) => {
    const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100))
    const right: ReactNode =
      st === 'can' ? (
        <>
          <Badge variant="wait" className="phone:h-7 phone:text-sm">
            <ClockIcon /> {t('v3shop.mission.canBadge')}
          </Badge>
          <Button variant="secondary" onClick={() => void handleClaim(m)}>
            {t('v3shop.mission.claim')}
          </Button>
        </>
      ) : st === 'got' ? (
        <Badge variant="ok" className="phone:h-7 phone:text-sm">
          <CheckIcon /> {t('v3shop.mission.gotBadge')}
        </Badge>
      ) : (
        <Badge variant="info" className="phone:h-7 phone:text-sm tabular-nums">
          <PlayIcon /> {progressText(m)}
        </Badge>
      )
    return (
      <div key={m.key} className={cn('flex flex-wrap items-center gap-3 border-t border-(--line) px-4 py-3.5', st === 'can' && 'bg-(--wait-bg)/50 shadow-[inset_3px_0_0_var(--wait)]')}>
        <div className="min-w-0 flex-[1_1_220px]">
          <b className={cn('phone:text-base block text-sm leading-5 font-semibold [overflow-wrap:anywhere]', st === 'got' && 'text-muted-foreground')}>{m.label}</b>
          <span className="text-muted-foreground phone:text-base text-xs leading-[18px]">
            {[m.isDaily ? t('v3shop.mission.daily') : t('v3shop.mission.achievement'), t('v3shop.mission.reward', { reward: coinText(m.reward) }), m.title ? t('v3shop.mission.titleReward', { title: titleLabel(m.title) }) : ''].filter(Boolean).join(' · ')}
          </span>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-(--fill)" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={m.label}>
              <div className={cn('h-full rounded-full', st === 'got' ? 'bg-(--ok)' : 'bg-primary')} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-muted-foreground phone:text-base text-xs tabular-nums">{progressText(m)}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">{right}</div>
      </div>
    )
  }

  const section = (title: string, n: number, note: string, body: ReactNode) => (
    <Pane>
      <SectionHead title={title} n={n} note={note} />
      <div className="mt-2">{body}</div>
    </Pane>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('v3shop.mission.filter')}>
          {chips.map((c) => (
            <Chip key={c.k} selected={filter === c.k} onClick={() => setFilter(c.k)}>
              {c.label} <span className="tabular-nums">{c.n}</span>
            </Chip>
          ))}
        </div>
        <span className="text-muted-foreground phone:text-base text-xs">{t('v3shop.mission.resetNote')}</span>
      </div>

      {filter === 'can' && groups.can.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-(--r-card) bg-(--wait-bg) px-4 py-3">
          <div className="min-w-0 flex-[1_1_220px]">
            <b className="phone:text-base block text-sm text-(--wait)">{t('v3shop.mission.bannerTitle', { n: groups.can.length })}</b>
            <span className="phone:text-base text-[13px]">{t('v3shop.mission.bannerDesc')}</span>
          </div>
          <Button disabled={busy} onClick={() => void handleAll()}>
            {t('v3shop.mission.claimAll', { n: groups.can.length })}
          </Button>
        </div>
      )}

      {filter === 'can' && section(t('v3shop.mission.f.can'), groups.can.length, '', groups.can.length ? groups.can.map((m) => row(m, 'can')) : <PaneNote>{t('v3shop.mission.noneCan')}</PaneNote>)}
      {(filter === 'run' || filter === 'can') && section(t('v3shop.mission.f.run'), groups.run.length, t('v3shop.mission.runNote'), groups.run.length ? groups.run.map((m) => row(m, 'run')) : <PaneNote>{t('v3shop.mission.noneRun')}</PaneNote>)}
      {filter === 'got' && section(t('v3shop.mission.f.got'), groups.got.length, '', groups.got.length ? groups.got.map((m) => row(m, 'got')) : <PaneNote>{t('v3shop.mission.noneGot')}</PaneNote>)}
      {filter === 'hidden' &&
        section(
          t('v3shop.mission.f.hidden'),
          groups.hidden.length,
          t('v3shop.mission.hiddenNote'),
          <PaneNote>
            <LockIcon className="size-4 shrink-0" aria-hidden /> {groups.hidden.length ? t('v3shop.mission.hiddenDesc', { n: groups.hidden.length }) : t('v3shop.mission.hiddenAll')}
          </PaneNote>,
        )}
      {filter === 'titles' &&
        section(
          t('v3shop.title.head'),
          titles.length,
          t('v3shop.title.note'),
          <>
            {titles.map((x) => {
              const isOn = view.titleId === x.id
              return (
                <div key={x.id} className={cn('flex flex-wrap items-center gap-3 border-t border-(--line) px-4 py-3', isOn && 'bg-(--fill)')}>
                  <div className="min-w-0 flex-[1_1_200px]">
                    <b className="phone:text-base block text-sm leading-5 font-semibold">{x.label}</b>
                    <span className="text-muted-foreground phone:text-base text-xs">{t('v3shop.title.from', { from: x.from })}</span>
                  </div>
                  <div className="phone:basis-full flex shrink-0 items-center gap-2">
                    {isOn ? (
                      <>
                        <Badge variant="info" className="phone:h-7 phone:text-sm">
                          {t('v3shop.title.inUse')}
                        </Badge>
                        <Button variant="ghost" onClick={() => void handleTitle(null)}>
                          {t('v3shop.title.off')}
                        </Button>
                      </>
                    ) : (
                      <Button variant="secondary" className="phone:flex-1" onClick={() => void handleTitle(x.id)}>
                        {t('v3shop.title.use')}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
            <PaneNote>
              <LockIcon className="size-4 shrink-0" aria-hidden /> {titles.length === 0 && lockedTitles === 0 ? t('v3shop.title.none') : t('v3shop.title.locked', { n: lockedTitles })}
            </PaneNote>
          </>,
        )}
    </div>
  )
}
