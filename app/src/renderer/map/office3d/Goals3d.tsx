// 경영 현황의 도전 과제 탭과, 회사 탭의 동네·방침 — 이룬 수는 실제 사무실에서 세고 보상은 메인이 다시 확인한다
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { coinText } from '@/features/shop/coin'
import { fmtNumber, t } from '@shared/i18n'
import { extra3d, extraName, type Office3dDoc } from '@shared/office3d'
import { canClaim, GOALS_3D, goalsNow, isGoalDone, nextGoalItem, type GoalCounts } from '@shared/office3dGoals'
import { POLICIES_3D, type Policy3d } from '@shared/office3dPolicy'
import { TOWN_MAX, type townOf } from '@shared/office3dTown'
import { setPolicy } from './decor3d'

export type Town = ReturnType<typeof townOf>
export const townName = (stage: number) => t(`d3.town.${stage as 0 | 1 | 2 | 3 | 4}`)

export function Bar({ part }: { part: number }) {
  return (
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-(--fill)">
      <div className="bg-primary h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, part * 100))}%` }} />
    </div>
  )
}

export function GoalList({ doc, counts, onGoal }: { doc: Office3dDoc; counts: GoalCounts; onGoal: (id: string) => void }) {
  const have = doc.goals?.length ?? 0
  const next = nextGoalItem(doc)
  const item = next && extra3d(next[1])
  return (
    <>
      <div>
        <p className="font-semibold">{t('d3.goal.count', { total: GOALS_3D.length, have })}</p>
        <Bar part={have / GOALS_3D.length} />
        <p className="text-muted-foreground mt-1.5 text-xs">{next && item ? t('d3.goal.next', { n: next[0], name: extraName(item) }) : t('d3.goal.all')}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {goalsNow(doc).map((g) => {
          const isDone = isGoalDone(doc, g.id)
          return (
            <li key={g.key} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p>{t(`d3.goal.${g.key}`, { n: g.need })}</p>
                {!isDone && <Bar part={counts[g.key] / g.need} />}
                <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">{isDone ? t('d3.goal.done') : `${fmtNumber(Math.min(counts[g.key], g.need))}/${fmtNumber(g.need)} · ${coinText(g.coins)}`}</p>
              </div>
              {isDone ? (
                <Badge variant="ok">{t('d3.biz.claimed')}</Badge>
              ) : (
                <Button size="sm" variant={canClaim(doc, g, counts) ? 'default' : 'secondary'} disabled={!canClaim(doc, g, counts)} onClick={() => onGoal(g.id)}>
                  {t('d3.biz.claim')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-muted-foreground text-xs">{t('d3.goal.info')}</p>
    </>
  )
}

export function PolicyPick({ policy }: { policy: Policy3d }) {
  return (
    <div>
      <h3 className="text-muted-foreground text-xs">{t('d3.policy')}</h3>
      <Segmented size="sm" variant="pills" className="mt-1.5 flex-wrap" aria-label={t('d3.policy')} value={policy} onValueChange={(v) => void setPolicy(v)} options={POLICIES_3D.map((value) => ({ value, label: t(`d3.policy.${value}`) }))} />
      <p role="status" className="mt-2 text-xs">
        {t(`d3.policy.${policy}.info`)}
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">{t('d3.policy.note')}</p>
    </div>
  )
}

export function TownInfo({ town }: { town: Town }) {
  return (
    <div>
      <h3 className="text-muted-foreground text-xs">{t('d3.town')}</h3>
      <p className="mt-1 flex items-center gap-2 text-base font-semibold">
        {townName(town.stage)}{' '}
        <span className="text-muted-foreground text-xs font-normal tabular-nums">
          {town.stage}/{TOWN_MAX}
        </span>
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">{town.next === null ? t('d3.town.max') : t('d3.town.next', { n: town.next, name: townName(town.stage + 1) })}</p>
      <p className="text-muted-foreground mt-0.5 text-xs">{t('d3.town.info')}</p>
    </div>
  )
}
