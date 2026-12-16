import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { WORKSPACE_COLORS, type WorkspaceColor } from '@shared/workspace'

/** PC 색 고르기 (PC 목록의 이름·색 바꾸기 · 연결 안내 창) */
export function ColorPicker({ value, onChange }: { value: WorkspaceColor; onChange: (c: WorkspaceColor) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="phone:text-base mb-1 text-xs font-semibold">{t('workspace.field.color')}</legend>
      <div className="flex gap-2">
        {WORKSPACE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={value === c}
            aria-label={t(`workspace.color.${c}`)}
            title={t(`workspace.color.${c}`)}
            onClick={() => onChange(c)}
            className={cn('phone:size-12 flex size-10 items-center justify-center rounded-full')}
          >
            <span className={cn('block size-7 rounded-full', value === c && 'ring-2 ring-(--primary) ring-offset-2 ring-offset-(--surface)')} style={{ background: `var(--ws-${c})` }} />
          </button>
        ))}
      </div>
    </fieldset>
  )
}
