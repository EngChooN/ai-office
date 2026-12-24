// 데모데이 설정 (매주 열기·AI 발표·요일·시각) — 예전 결과물 갤러리 위 칸에서 설정 '사무실'로 옮김 (fill-spec B8-③, dev-plan results ⑥).
// 지금 열기는 보고·결과물 머리 '데모데이 열기'와 사무실 빠른 버튼에 있다
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { useOffice } from '@/store'
import type { DemoDayConfig } from '@shared/gallery'
import { t, type TKey } from '@shared/i18n'

const WEEKDAYS: TKey[] = ['schedule.day.sun', 'schedule.day.mon', 'schedule.day.tue', 'schedule.day.wed', 'schedule.day.thu', 'schedule.day.fri', 'schedule.day.sat']

/** 설정 화면 칸 안의 내용 (칸 제목·설명은 설정 화면 Section이 그린다) */
export function DemoDaySettings() {
  const demo = useOffice((s) => s.settings.demoDay)
  const update = (patch: Partial<DemoDayConfig>) => void window.office.updateSettings({ demoDay: { ...demo, ...patch } })
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={demo.isEnabled} onChange={(e) => update({ isEnabled: e.target.checked })} /> {t('gallery.demo.enable')}
      </label>
      <label className="flex items-center gap-1.5 text-sm" title={t('gallery.demo.aiHint')}>
        <input type="checkbox" checked={demo.isAi} onChange={(e) => update({ isAi: e.target.checked })} /> {t('gallery.demo.ai')}
      </label>
      <div className="flex items-center gap-1.5" aria-label={t('gallery.demo.when')}>
        <NativeSelect value={demo.weekday} onChange={(e) => update({ weekday: Number(e.target.value) })} className="h-9 w-24 text-sm" disabled={!demo.isEnabled}>
          {WEEKDAYS.map((k, d) => (
            <option key={k} value={d}>
              {t(k)}
            </option>
          ))}
        </NativeSelect>
        <Input type="time" value={demo.time} onChange={(e) => e.target.value && update({ time: e.target.value })} className="h-9 w-32 text-sm" disabled={!demo.isEnabled} />
      </div>
    </div>
  )
}
