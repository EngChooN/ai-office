import type { Dispatch, SetStateAction } from 'react'
import { ShieldCheckIcon } from 'lucide-react'
import { Segmented } from '@/components/ui/segmented'
import type { Equipment } from '@shared/types'
import { PRESET_IDS, applyPreset, presetOf, type PresetState } from '@shared/toolPreset'
import { t } from '@shared/i18n'
import { SettingRow } from './staffPanel/parts'

/** 장비 탭 맨 위 권한 3단(안전·균형·자유) — 고르면 아래 세부 행이 한꺼번에 바뀐다. 저장은 기존 '이대로 지급' 흐름 그대로 (D3, 12-09) */
export function ToolPresetPicker({ eq, setEq, disabled }: { eq: Equipment; setEq: Dispatch<SetStateAction<Equipment>>; disabled?: boolean }) {
  const state = presetOf(eq)
  return (
    // '일하는 방식' 줄과 같은 모양: 이름·아래 작은 설명 왼쪽, 작은 고르는 칸 오른쪽 (좁으면 아래로). 맨 위 줄이라 위 선은 뺀다
    <SettingRow
      className="border-t-0 py-0"
      label={
        <span className="flex items-center gap-1.5">
          <ShieldCheckIcon aria-hidden className="size-4" />
          {t('uxd.preset.title')}
        </span>
      }
      desc={
        <>
          {state === 'custom' ? t('uxd.preset.custom') : t(`uxd.preset.desc.${state}`)} {t('uxd.preset.risky')}
        </>
      }
    >
      {/* 'custom'은 칸에 없어 아무 칸도 고르지 않은 상태로 보인다 */}
      <Segmented<PresetState>
        aria-label={t('uxd.preset.label')}
        value={state}
        onValueChange={(p) => p !== 'custom' && setEq((e) => applyPreset(e, p))}
        options={PRESET_IDS.map((p) => ({ value: p, label: t(`uxd.preset.${p}`), disabled }))}
        size="sm"
      />
    </SettingRow>
  )
}
