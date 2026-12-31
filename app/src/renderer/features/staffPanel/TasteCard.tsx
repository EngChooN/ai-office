// 직원의 취향 — 쉴 때의 모습만 달라진다. AI에게 보내는 글에는 들어가지 않는다 (office3dTastes.ts)
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { saveTaste } from '@/map/office3d/decor3d'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { TASTES, tastesOf, withTaste } from '@shared/office3dTastes'
import type { Staff } from '@shared/types'
import { useSimpleView } from '../simpleView'
import { PaneTitle } from './InfoCards'
import { PANE } from './parts'

export function TasteCard({ staff }: { staff: Staff }) {
  const saved = useOffice((s) => s.office3d?.tastes)
  const hasDoc = useOffice((s) => !!s.office3d)
  const isSimple = useSimpleView()
  const [isOpen, setIsOpen] = useState(false)
  if (isSimple || !hasDoc) return null
  const now = tastesOf(staff.id, saved)
  return (
    <section className={PANE}>
      <div className="flex items-center justify-between gap-2">
        <PaneTitle>{t('d3.taste.title')}</PaneTitle>
        <Button variant="ghost" size="sm" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)}>
          {t(isOpen ? 'd3.close' : 'd3.taste.change')}
        </Button>
      </div>
      <dl className="m-0 flex flex-col gap-2.5 text-sm phone:text-base">
        {now.map((k) => (
          <div key={k}>
            <dt className="font-semibold">{t(`d3.taste.${k}`)}</dt>
            <dd className="text-muted-foreground m-0">
              {t('d3.taste.rest')}: {t(`d3.taste.${k}.rest`)}
              <br />
              {t('d3.taste.like')}: {t(`d3.taste.${k}.like`)}
            </dd>
          </div>
        ))}
      </dl>
      {isOpen && (
        <div className="mt-3">
          <p className="text-muted-foreground m-0 mb-2 text-[13px] phone:text-sm">{t('d3.taste.pick')}</p>
          <div className="flex flex-wrap gap-1.5">
            {TASTES.map((k) => (
              <Chip key={k} selected={now.includes(k)} className="min-h-8 px-3" onClick={() => void saveTaste(staff.id, withTaste(now, k))}>
                {t(`d3.taste.${k}`)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <p className="text-muted-foreground m-0 mt-3 text-[13px] phone:text-sm">{t('d3.taste.info')}</p>
    </section>
  )
}
