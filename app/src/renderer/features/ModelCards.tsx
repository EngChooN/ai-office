import type { ClaudeModel } from '@shared/types'
import { t } from '@shared/i18n'
import { cn } from '@/lib/utils'
import { aliasOf, CLAUDE_MODEL_ROWS, codexAlias, recommendedModelFor, USAGE_DOTS } from './modelOptions'
import { roleLabel } from '@shared/roleLabel'

/** 사용량 점 5칸 — 채운 칸이 많을수록 한도가 빨리 찬다 */
function UsageDots({ dots }: { dots: number }) {
  if (dots <= 0) return null
  return (
    <span className="flex shrink-0 gap-[3px]" aria-hidden>
      {Array.from({ length: USAGE_DOTS }, (_, i) => (
        <span key={i} className={cn('size-[7px] rounded-full', i < dots ? 'bg-primary' : 'bg-border')} />
      ))}
    </span>
  )
}

/** 고용 창의 Claude 모델 고르기 — 세로 라디오 카드 목록 (기본 → Fable → Opus → Sonnet → Haiku) */
export function ModelCards({ value, onChange, role = '' }: { value: string; onChange: (v: ClaudeModel) => void; role?: string }) {
  const recommended = recommendedModelFor(role)
  return (
    <div className="flex flex-col gap-1.5">
      <div role="radiogroup" aria-label={t('hire.model')} className="flex flex-col gap-1.5">
        {CLAUDE_MODEL_ROWS.map((r) => (
          <label
            key={r.value}
            className="border-border has-[:checked]:border-primary has-[:focus-visible]:border-primary flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[14px] border px-3 py-1.5 has-[:checked]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_22%,transparent)]"
          >
            <input type="radio" name="hire-model" value={r.value} checked={value === r.value} onChange={() => onChange(r.value)} className="accent-primary size-4 shrink-0" />
            <span className="flex min-w-[92px] shrink-0 flex-wrap items-center gap-1.5 text-sm font-semibold">
              {r.name ?? t('hire.model.default')}
              {r.alias && <span className="text-muted-foreground text-xs font-normal">{aliasOf(r.value)}</span>}
              {r.isNew && <span className="text-primary rounded-full bg-[color-mix(in_oklab,var(--ring)_18%,transparent)] px-1.5 text-[9.5px] leading-4 font-bold">NEW</span>}
            </span>
            <span className="text-muted-foreground min-w-0 flex-1 text-xs">
              {t(r.hintKey)}
              {recommended === r.value && <span className="text-primary ml-1.5 font-bold">{t('model.recommend', { role: roleLabel(role) })}</span>}
            </span>
            <UsageDots dots={r.dots} />
          </label>
        ))}
      </div>
      <span className="text-muted-foreground self-end text-[11px]">{t('hire.model.usageLegend')}</span>
    </div>
  )
}

/** 고용 창의 GPT(Codex) 모델 고르기 — Claude와 같은 카드 모양. 별칭은 이름으로 짐작한다 */
export function CodexModelCards({ value, onChange, models, defaultModel }: { value: string; onChange: (v: string) => void; models: readonly string[]; defaultModel?: string }) {
  const rows = [{ value: 'default', hint: defaultModel ? t('model.codex.default', { model: defaultModel }) : t('model.codex.defaultNoName') }, ...models.map((m) => ({ value: m, hint: t(codexAlias(m) === 'fast' ? 'model.codex.hint.fast' : 'model.codex.hint.high') }))]
  return (
    <div role="radiogroup" aria-label={t('hire.model')} className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <label
          key={r.value}
          className="border-border has-[:checked]:border-primary has-[:focus-visible]:border-primary flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[14px] border px-3 py-1.5 has-[:checked]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_22%,transparent)]"
        >
          <input type="radio" name="hire-model-codex" value={r.value} checked={value === r.value} onChange={() => onChange(r.value)} className="accent-primary size-4 shrink-0" />
          <span className="flex min-w-[92px] shrink-0 flex-wrap items-center gap-1.5 text-sm font-semibold break-all">
            {r.value === 'default' ? t('hire.model.default') : r.value}
            {r.value !== 'default' && <span className="text-muted-foreground text-xs font-normal">{aliasOf(r.value, true)}</span>}
          </span>
          <span className="text-muted-foreground min-w-0 flex-1 text-xs">{r.hint}</span>
        </label>
      ))}
    </div>
  )
}
