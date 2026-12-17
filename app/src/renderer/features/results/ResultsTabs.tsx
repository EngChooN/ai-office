// 보고·결과물의 탭 줄 하나: 결과물 · 보고 · 하루 기록 + 오른쪽 찾기·거르기 단추 (시안 results-2026 A안).
// 하루 기록은 따로 화면(report)이라 두 화면이 이 줄을 같이 쓴다 — 탭으로 오가도 같은 자리에 있게
import type { ReactNode } from 'react'
import { PaneTabs } from '@/features/today/parts'
import { useOffice } from '@/store'
import { fmtNumber, t } from '@shared/i18n'
import { useResults, type ResultsTab } from './useResults'

type Tab = ResultsTab | 'dailyLog'

export function ResultsTabs({ value, counts, right }: { value: Tab; counts?: Partial<Record<Tab, number>>; right?: ReactNode }) {
  const pick = (v: Tab) => {
    if (v !== 'dailyLog') useResults.setState({ tab: v })
    useOffice.getState().setView(v === 'dailyLog' ? 'report' : 'gallery')
  }
  const n = (v: Tab) => (counts?.[v] === undefined ? undefined : fmtNumber(counts[v]))
  return (
    <PaneTabs<Tab>
      isFloat
      label={t('v2results.tabs')}
      memoryKey="results"
      value={value}
      onChange={pick}
      options={[
        { value: 'items', label: t('v2results.tab.items'), n: n('items') },
        { value: 'reports', label: t('v2results.tab.reports'), n: n('reports') },
        { value: 'dailyLog', label: t('v2results.tab.dailyLog'), n: n('dailyLog') },
      ]}
      right={right}
    />
  )
}
