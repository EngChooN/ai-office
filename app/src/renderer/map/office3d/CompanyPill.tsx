import { SignpostIcon } from 'lucide-react'
import { PopMenu } from '@/components/pop-menu'
import { ToneMark } from '@/features/staffPanel/parts'
import { Button } from '@/components/ui/button'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { levelTitle } from '@shared/i18n/names'
import type { Work3d } from '@shared/office3dWorks'
import { MAX_LEVEL } from '@shared/officeLevel'
import { MapFoot, NextBox } from '../OfficeMap'
import { toneCounts, useHeldStaffIds, useOfficeStaff } from '../OfficeStaffList'
import { nextEraOf } from './plan3d'
import { openSiteWindow } from './sitesUi3d'
import { WorkLeft } from './shown3d'

/** 회사 현황 한 줄: 레벨·진행 막대(공사 중이면 남은 시간)·직원 상태 숫자. 누르면 자세한 것이 펼쳐진다 (12-30 대표: 판이 자리를 너무 차지) */
export function CompanyPill({ work, goal }: { work: Work3d | null; goal: number }) {
  const company = useOffice((s) => s.company)
  const nextEra = nextEraOf(company.level)
  const c = toneCounts(useOfficeStaff(), useHeldStaffIds())
  const isMax = company.level >= MAX_LEVEL || company.progress >= 1
  const pct = Math.round(Math.min(1, Math.max(0, company.progress)) * 100)
  const name = t('v3office.lv.name', { level: company.level, title: levelTitle(company.level, company.title) })
  const counts = [
    { tone: 'err', n: c.err, color: 'text-(--err)', label: t('v3office.legend.error', { n: c.err }) },
    { tone: 'info', n: c.info, color: 'text-primary', label: t('v3office.legend.working', { n: c.info }) },
    { tone: 'wait', n: c.wait, color: 'text-(--wait)', label: t('v3office.legend.waiting', { n: c.wait }) },
  ] as const
  const shown = counts.filter((x) => x.n > 0)
  return (
    <PopMenu
      opens="down"
      label={[name, ...shown.map((x) => x.label)].join(' · ')}
      menuWidth={300}
      className="phone:hidden"
      buttonVariant="secondary"
      buttonClassName="size-auto h-10 gap-2 px-3.5 text-[13px] tabular-nums"
      icon={
        <>
          <b>Lv.{company.level}</b>
          {work ? (
            <WorkLeft work={work} className="text-(--wait)" />
          ) : (
            !isMax && (
              <span aria-hidden className="h-1.5 w-9 overflow-hidden rounded-full bg-(--fill)">
                <i className="bg-primary block h-full" style={{ width: `${pct}%` }} />
              </span>
            )
          )}
          {shown.map((x) => (
            <span key={x.tone} className="inline-flex items-center gap-1">
              <ToneMark tone={x.tone} className={x.color} /> {x.n}
            </span>
          ))}
        </>
      }
    >
      {() => (
        <div className="flex flex-col gap-2.5 p-2.5">
          <div className="flex flex-col gap-0.5">
            <b className="text-[15px] font-semibold">{name}</b>
            <span className="text-muted-foreground text-[13px] leading-5">{isMax ? t('v3office.lv.max') : t('v3office.lv.left', { xp: Math.max(0, company.nextXp - company.xp).toLocaleString() })}</span>
          </div>
          {work && <WorkLeft work={work} hasBar label={t('d3.work.level', { level: goal })} className="text-[13px] text-(--wait)" />}
          {nextEra && <span className="text-[13px] leading-5">{t('d3.era.next', { level: nextEra.level, name: t(`d3.era.${nextEra.era}` as TKey) })}</span>}
          <Button variant="secondary" size="sm" onClick={() => openSiteWindow({ kind: 'street' })}>
            <SignpostIcon /> {t('d3.site.street')}
          </Button>
          <NextBox />
          {/* 맨 위 조작 안내와 맨 끝 '직원을 누르면…'은 뺀다 */}
          <MapFoot className="[&>div>span:last-child]:hidden [&>p]:hidden" />
        </div>
      )}
    </PopMenu>
  )
}
