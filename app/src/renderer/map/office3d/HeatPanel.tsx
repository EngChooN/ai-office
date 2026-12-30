// 색 지도 범례 — 무엇을 볼지 고르고, 색의 뜻과 층마다의 합을 보여 준다. 숫자는 모두 앱의 실제 기록이다
import { useEffect, useMemo, useState } from 'react'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { formatCost } from '@/features/status'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { floorName } from '../OfficeMap'
import { HEAT_COLORS, HEAT_MODES, type Heat3d, type HeatMode } from './heat3d'

export const heatText = (mode: HeatMode, value: number) => (mode === 'cost' ? formatCost(value) : t('d3.map.n', { n: value }))

/** 이번 달 직원별 비용. 비용 지도를 켰을 때만 읽는다 */
export function useMonthCosts(isOn: boolean) {
  const total = useOffice((s) => s.monthCostUsd)
  const [rows, setRows] = useState<{ staffId: string; costUsd: number }[]>([])
  const [isFailed, setIsFailed] = useState(false)
  useEffect(() => {
    if (!isOn) return
    let isGone = false
    const now = new Date()
    window.office.payslip(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`).then(
      (p) => {
        if (isGone) return
        setRows(p.rows)
        setIsFailed(false)
      },
      () => !isGone && setIsFailed(true),
    )
    return () => void (isGone = true)
  }, [isOn, total])
  return { costs: useMemo(() => new Map(rows.map((r) => [r.staffId, r.costUsd])), [rows]), isFailed }
}

export function HeatPanel({ mode, heat, floor, isFailed, onMode, onClose, className }: { mode: HeatMode; heat: Heat3d; floor: number; isFailed: boolean; onMode: (mode: HeatMode) => void; onClose: () => void; className?: string }) {
  return (
    <section data-hud aria-label={t('d3.map')} className={cn('glass-panel panel-glass flex flex-col gap-2.5 rounded-(--r-card) p-4 text-xs', className)}>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t('d3.map')}</h2>
        <Button variant="ghost" size="icon" className="size-8" aria-label={t('d3.map.close')} title={t('d3.map.close')} onClick={onClose}>
          <XIcon />
        </Button>
      </header>
      <Segmented size="sm" aria-label={t('d3.map')} value={mode} onValueChange={onMode} options={HEAT_MODES.map((value) => ({ value, label: t(`d3.map.${value}`) }))} />
      <p role="status" className={cn(isFailed ? 'text-(--err)' : 'text-muted-foreground')}>
        {isFailed ? t('d3.map.fail') : heat.most === 0 ? t('d3.map.empty') : t(`d3.map.${mode}.info`)}
      </p>
      <div className="flex items-center gap-2">
        <span>{t('d3.map.low')}</span>
        <span aria-hidden className="flex h-2.5 flex-1 overflow-hidden rounded-full">
          {HEAT_COLORS.map((c) => (
            <i key={c} className="flex-1" style={{ background: c }} />
          ))}
        </span>
        <span>{t('d3.map.high')}</span>
      </div>
      {heat.floors.length > 1 && (
        <ul className="flex flex-wrap gap-1">
          {heat.floors.map((f) => (
            <li key={f.floor}>
              <Button variant={f.floor === floor ? 'default' : 'secondary'} size="sm" aria-pressed={f.floor === floor} className="px-2.5 text-xs tabular-nums" onClick={() => useOffice.getState().setViewFloor(f.floor)}>
                {floorName(f)} {heatText(mode, f.total)}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
