import { useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import type { ClaudeModel } from '@shared/types'
import { claudeModelLabel, codexModelName } from '@shared/modelNames'
import { t } from '@shared/i18n'
import { cn } from '@/lib/utils'
import { CLAUDE_MODEL_ROWS, codexDefaultLabel, codexDefaultWarning, codexRows, hasCodexDots, isNewModel, MODEL_ALIAS_KEY, modelLine, recommendedModelFor, USAGE_DOTS, type CodexModels, type CodexRow, type ModelAlias } from './modelOptions'
import { useProviders } from './ProviderCards'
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

/** 문장 속 모델 이름(GPT-6.3 Astra·Opus 5.6)이 줄 끝에서 둘로 끊기지 않게 한 덩어리로 묶는다 */
export function KeepModelNames({ text }: { text: string }) {
  return text.split(/((?:GPT-[\d.]+|Fable|Opus|Sonnet|Haiku) [\w.]*\w)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** 라디오 카드 한 장 — Claude·GPT 공용. 이름은 중간에서 끊기지 않는다(모르는 긴 이름만 칸 안에서 꺾인다). 폰은 설명이 이름 아래로 내려간다 */
function ModelCard({ group, value, isChecked, onPick, name, alias, newUntil, hint, dots }: { group: string; value: string; isChecked: boolean; onPick: () => void; name: string; alias?: ModelAlias; newUntil?: string; hint: ReactNode; dots: number }) {
  return (
    <label className="border-border has-[:checked]:border-primary has-[:focus-visible]:border-primary flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[14px] border px-3 py-1.5 has-[:checked]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_22%,transparent)]">
      <input type="radio" name={group} value={value} checked={isChecked} onChange={onPick} className="accent-primary size-4 shrink-0" />
      <span className="phone:flex-col phone:items-start phone:gap-0.5 flex min-w-0 flex-1 items-center gap-2.5">
        <span className={cn('phone:w-full flex shrink-0 flex-wrap items-center gap-x-1.5 text-sm font-semibold', group === 'hire-model' ? 'w-[176px]' : 'w-[208px]')}>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <KeepModelNames text={name} />
          </span>
          {alias && <span className="text-muted-foreground text-xs font-normal whitespace-nowrap">{t(MODEL_ALIAS_KEY[alias])}</span>}
          {isNewModel(newUntil) && <span className="text-primary rounded-full bg-[color-mix(in_oklab,var(--ring)_18%,transparent)] px-1.5 text-[9.5px] leading-4 font-bold">NEW</span>}
        </span>
        <span className="text-muted-foreground phone:w-full min-w-0 flex-1 text-xs">{hint}</span>
      </span>
      <UsageDots dots={dots} />
    </label>
  )
}

const UsageLegend = () => <span className="text-muted-foreground self-end text-[11px]">{t('hire.model.usageLegend')}</span>

/** 고용 창의 Claude 모델 고르기 — 세로 라디오 카드 목록 (기본 → Fable → Opus → Sonnet → Haiku) */
export function ModelCards({ value, onChange, role = '' }: { value: string; onChange: (v: ClaudeModel) => void; role?: string }) {
  const infos = useProviders(false).status?.claude.modelInfos
  const recommended = recommendedModelFor(role)
  return (
    <div className="flex flex-col gap-1.5">
      <div role="radiogroup" aria-label={t('hire.model')} className="flex flex-col gap-1.5">
        {CLAUDE_MODEL_ROWS.map((r) => (
          <ModelCard
            key={r.value}
            group="hire-model"
            value={r.value}
            isChecked={value === r.value}
            onPick={() => onChange(r.value)}
            name={r.value === 'default' ? t('hire.model.default') : claudeModelLabel(r.value, infos)}
            alias={r.alias}
            newUntil={r.newUntil}
            hint={
              <>
                {t(r.hintKey)}
                {recommended === r.value && <span className="text-primary ml-1.5 font-bold">{t('model.recommend', { role: roleLabel(role) })}</span>}
              </>
            }
            dots={r.dots}
          />
        ))}
      </div>
      <UsageLegend />
    </div>
  )
}

/** 고용 창의 GPT(Codex) 모델 고르기 — Claude와 같은 카드 모양. 이전 세대는 아래에 접어 두고, 이전 모델을 고른 상태면 펼쳐서 연다 */
export function CodexModelCards({ value, onChange, codex }: { value: string; onChange: (v: string) => void; codex: CodexModels | null | undefined }) {
  // null = 아직 안 눌러 봄 (고른 값이 이전 모델인지로 정한다)
  const [opened, setOpened] = useState<boolean | null>(null)
  const { current, previous, missing } = codexRows(codex, value)
  const isOpen = opened ?? previous.some((r) => r.value === value)
  const warning = value === 'default' ? codexDefaultWarning(codex) : null
  const base = codex?.defaultModel
  const pick = (v: string) => {
    setOpened(isOpen) // 펼쳐 둔 채 지금 세대·기본을 골라도 저절로 접히지 않게
    onChange(v)
  }
  const card = (r: CodexRow) => (
    <ModelCard
      key={r.value}
      group="hire-model-codex"
      value={r.value}
      isChecked={value === r.value}
      onPick={() => pick(r.value)}
      name={r.name}
      alias={r.alias}
      newUntil={r.newUntil}
      hint={r.hintKey && t(r.hintKey)}
      dots={r.dots}
    />
  )
  return (
    <div className="flex flex-col gap-1.5">
      <div role="radiogroup" aria-label={t('hire.model')} className="flex flex-col gap-1.5">
        <ModelCard
          group="hire-model-codex"
          value="default"
          isChecked={value === 'default'}
          onPick={() => pick('default')}
          name={t('hire.model.default')}
          hint={<KeepModelNames text={base ? t('model.codex.default', { model: codexModelName(base) }) : t('model.codex.defaultNoName')} />}
          dots={(base && codex?.modelDots?.[base]) || 0}
        />
        {current.map(card)}
        {previous.length > 0 && (
          <button type="button" aria-expanded={isOpen} onClick={() => setOpened(!isOpen)} className="focus-ring text-muted-foreground hover:text-foreground phone:min-h-12 phone:text-base inline-flex min-h-8 items-center gap-1 self-start rounded-full px-2 text-xs font-semibold">
            <ChevronDownIcon aria-hidden className={cn('size-3.5', isOpen && 'rotate-180')} />
            {isOpen ? t('model.codex.prevHide') : t('model.codex.prevShow', { n: previous.length })}
          </button>
        )}
        {/* 접어도 고른 이전 모델은 남긴다 — 무엇을 골랐는지 사라지지 않게 */}
        {previous.filter((r) => isOpen || r.value === value).map(card)}
        {missing && card(missing)}
      </div>
      {warning && (
        <span role="status" className="text-(--wait) phone:text-sm text-xs">
          <KeepModelNames text={warning} />
        </span>
      )}
      {hasCodexDots(codex) && <UsageLegend />}
    </div>
  )
}

/** 글자 목록(<select>)의 GPT 모델들: 기본 (지금 모델) → 지금 세대 → '이전 모델' 묶음 → 목록에 없는 저장값. isDetailed면 별칭·사용량 점까지 */
export function CodexModelOptions({ codex, saved, isDetailed = false }: { codex: CodexModels | null | undefined; saved: string; isDetailed?: boolean }) {
  const { current, previous, missing } = codexRows(codex, saved)
  const option = (r: CodexRow) => (
    <option key={r.value} value={r.value}>
      {isDetailed ? modelLine(r) : r.name}
    </option>
  )
  return (
    <>
      <option value="default">{codexDefaultLabel(codex)}</option>
      {current.map(option)}
      {previous.length > 0 && <optgroup label={t('model.codex.prevGroup')}>{previous.map(option)}</optgroup>}
      {missing && option(missing)}
    </>
  )
}
