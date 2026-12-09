import type { Dispatch, SetStateAction } from 'react'
import { ShieldCheckIcon } from 'lucide-react'
import { Segmented } from '@/components/ui/segmented'
import type { Equipment } from '@shared/types'
import { PRESET_IDS, applyPreset, presetOf, type PresetState } from '@shared/toolPreset'
import { t } from '@shared/i18n'

/** 장비 탭 맨 위 권한 3단(안전·균형·자유) — 고르면 아래 세부 행이 한꺼번에 바뀐다. 저장은 기존 '이대로 지급' 흐름 그대로 (D3, 12-09) */
export function ToolPresetPicker({ eq, setEq, disabled }: { eq: Equipment; setEq: Dispatch<SetStateAction<Equipment>>; disabled?: boolean }) {
  const state = presetOf(eq)
  return (
    <div className="flex flex-col gap-1.5">
      <b className="flex items-center gap-1.5 text-[13px] leading-5 phone:text-base">
        <ShieldCheckIcon aria-hidden className="size-4" />
        {t('uxd.preset.title')}
      </b>
      {/* 'custom'은 칸에 없어 아무 칸도 고르지 않은 상태로 보인다 */}
      <Segmented<PresetState>
        aria-label={t('uxd.preset.label')}
        value={state}
        onValueChange={(p) => p !== 'custom' && setEq((e) => applyPreset(e, p))}
        options={PRESET_IDS.map((p) => ({ value: p, label: t(`uxd.preset.${p}`), disabled }))}
      />
      <p className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">
        {state === 'custom' ? t('uxd.preset.custom') : t(`uxd.preset.desc.${state}`)} {t('uxd.preset.risky')}
      </p>
    </div>
  )
}
