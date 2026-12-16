import { ROLE_PRESETS, type ClaudeModel, type ProviderStatus } from '../../shared/types.ts'
import { codexFamily, codexModelName, splitCodexModels, type CodexFamily } from '../../shared/modelNames.ts'
import { t, type TKey } from '../../shared/i18n/index.ts'

/**
 * 모델을 고르는 화면이 같이 쓰는 모델 순서·별칭·사용량 점·NEW 표시. 화면 이름은 shared/modelNames.ts가 만든다.
 * 순서가 두 곳에서 어긋나지 않게 이 한 곳만 고친다 (기본 행의 이름은 화면마다 문구가 달라 각 화면이 채운다)
 */
export interface ModelRow {
  value: ClaudeModel
  hintKey: TKey
  /** 사용량 점 5칸 중 채울 수 (많을수록 한도가 빨리 참). 기본 행은 0 = 점 없음 */
  dots: number
  /** 이 날까지 NEW를 붙인다 (YYYY-MM-DD) */
  newUntil?: string
  /** 쉬운 별칭 (기본 행은 없음) */
  alias?: ModelAlias
}

export type ModelAlias = 'top' | 'high' | 'balanced' | 'efficient' | 'fast' | 'prev'
export const MODEL_ALIAS_KEY: Record<ModelAlias, TKey> = { top: 'model.alias.top', high: 'model.alias.high', balanced: 'model.alias.balanced', efficient: 'model.alias.efficient', fast: 'model.alias.fast', prev: 'model.alias.prev' }

/** 사용량 점 칸 수 */
export const USAGE_DOTS = 5

// 점 개수는 임시값 — 페이블 실제 사용량 배율을 대표가 확인하면 여기만 바꾼다
export const CLAUDE_MODEL_ROWS: readonly ModelRow[] = [
  { value: 'default', hintKey: 'guideHint.model.default', dots: 0 },
  { value: 'fable', alias: 'top', hintKey: 'guideHint.model.fable', dots: 5, newUntil: '2027-01-31' },
  { value: 'opus', alias: 'high', hintKey: 'guideHint.model.opus', dots: 4 },
  { value: 'sonnet', alias: 'balanced', hintKey: 'guideHint.model.sonnet', dots: 3 },
  { value: 'haiku', alias: 'fast', hintKey: 'guideHint.model.haiku', dots: 1 },
]

/** 글자로 그린 사용량 점 — 네이티브 목록(<option>)처럼 글자만 들어가는 자리용 */
export const usageDotsText = (dots: number) => (dots > 0 ? '●'.repeat(dots) + '○'.repeat(USAGE_DOTS - dots) : '')

/** Codex가 알려 준 것 중 화면이 쓰는 값 — 상태를 못 받았거나 예전 PC면 일부가 없다 */
export type CodexModels = Pick<ProviderStatus, 'models' | 'defaultModel' | 'modelDots'>

/** 계열별 쉬운 별칭·설명 */
const CODEX_FAMILY: Record<CodexFamily, { alias: ModelAlias; hintKey: TKey }> = {
  astra: { alias: 'top', hintKey: 'model.codex.hint.astra' },
  sol: { alias: 'balanced', hintKey: 'model.codex.hint.sol' },
  terra: { alias: 'efficient', hintKey: 'model.codex.hint.terra' },
  luna: { alias: 'fast', hintKey: 'model.codex.hint.luna' },
}

/** NEW 표시를 떼는 날 (그날까지 보인다) — 새 모델을 목록에 넣은 버전을 낸 날 + 약 60일 */
const CODEX_NEW_UNTIL: Record<string, string> = { 'gpt-6.3-astra': '2027-02-28' }

/** 오늘이 기한 안인지 (이 컴퓨터 날짜 기준) */
export function isNewModel(until: string | undefined, now = new Date()): boolean {
  if (!until) return false
  const [y, m, d] = until.split('-').map(Number)
  return now < new Date(y, m - 1, d + 1)
}

export interface CodexRow {
  value: string
  /** 화면 이름 (GPT-6.3 Astra) */
  name: string
  alias?: ModelAlias
  hintKey?: TKey
  /** 사용량 점 — 모르면 0 (점 없음) */
  dots: number
  newUntil?: string
}

/**
 * Codex 모델 목록을 화면 순서로: 지금 세대(위) · 이전 세대(접거나 묶는다).
 * 저장된 값이 목록에 없으면(목록을 아직 못 받음, 부품에서 빠진 옛 모델) missing으로 맨 끝에 남긴다 — 고른 값이 사라지지 않게
 */
export function codexRows(codex: CodexModels | null | undefined, saved = 'default'): { current: CodexRow[]; previous: CodexRow[]; missing: CodexRow | null } {
  const models = codex?.models ?? []
  const row = (value: string): CodexRow => ({ value, name: codexModelName(value), dots: codex?.modelDots?.[value] ?? 0, newUntil: CODEX_NEW_UNTIL[value] })
  const { current, previous } = splitCodexModels(models, codex?.defaultModel ?? '')
  return {
    current: current.map((id) => {
      const family = codexFamily(id)
      // 모르는 계열은 설명 없이, 이름에 mini·nano·spark가 있으면 '빠름'만 (추정)
      return { ...row(id), ...(family ? CODEX_FAMILY[family] : /mini|nano|spark/i.test(id) ? { alias: 'fast' as const } : {}) }
    }),
    previous: previous.map((id) => ({ ...row(id), alias: 'prev', hintKey: 'model.codex.hint.prev' })),
    missing: saved === 'default' || models.includes(saved) ? null : row(saved),
  }
}

/** 점이 하나라도 있는지 — 예전 PC에 붙은 휴대폰은 점 정보가 없어 점 설명도 뺀다 */
export const hasCodexDots = (codex: CodexModels | null | undefined) => Object.values(codex?.modelDots ?? {}).some((d) => d > 0)

/** 글자 목록의 Codex '기본' — 지금 어떤 모델인지 같이 적는다 */
export const codexDefaultLabel = (codex: CodexModels | null | undefined) => (codex?.defaultModel ? t('hire.model.codexDefault', { model: codexModelName(codex.defaultModel) }) : t('hire.model.default'))

/** '기본'이 사용량이 큰 모델(점 4 이상)일 때의 한 줄 주의 — 아니거나 모르면 null. 가벼운 쪽은 지금 세대 Sol, 없으면 점이 가장 적은 지금 세대 */
export function codexDefaultWarning(codex: CodexModels | null | undefined): string | null {
  const base = codex?.defaultModel
  const baseDots = (base && codex?.modelDots?.[base]) || 0
  if (!base || baseDots < 4) return null
  const others = codexRows(codex).current.filter((r) => r.value !== base && r.dots > 0 && r.dots < baseDots)
  const lighter = others.find((r) => codexFamily(r.value) === 'sol') ?? [...others].sort((a, b) => a.dots - b.dots)[0]
  const model = codexModelName(base)
  return lighter ? t('model.codex.defaultHeavy', { model, lighter: lighter.name }) : t('model.codex.defaultHeavyShort', { model })
}

/** 글자 목록 한 줄: 이름 · 별칭 (덧붙임)  ●●●○○ */
export const modelLine = (r: { name: string; alias?: ModelAlias; dots: number }, extra = '') =>
  `${r.name}${r.alias ? ` · ${t(MODEL_ALIAS_KEY[r.alias])}` : ''}${extra}${r.dots ? `  ${usageDotsText(r.dots)}` : ''}`

/** 저장된 Codex 값 하나의 한 줄 (목록에 없으면 이름만) */
export function codexLine(codex: CodexModels | null | undefined, saved: string): string {
  if (saved === 'default') return codexDefaultLabel(codex)
  const { current, previous, missing } = codexRows(codex, saved)
  const row = [...current, ...previous, ...(missing ? [missing] : [])].find((r) => r.value === saved)
  return row ? modelLine(row) : saved
}

/** 직무별 추천 성능 등급 — 어려운 판단이 많은 직무는 정교한 쪽, 짧게 응대하는 직무는 빠른 쪽 (추정, 대표 확인 전) */
const ROLE_MODEL: Partial<Record<(typeof ROLE_PRESETS)[number], ClaudeModel>> = {
  팀장: 'opus',
  '프론트엔드 개발자': 'sonnet',
  '백엔드 개발자': 'sonnet',
  '코드 리뷰어': 'opus',
  QA: 'sonnet',
  기획자: 'sonnet',
  리서처: 'opus',
  디자이너: 'sonnet',
  '고객 응대(CS)': 'haiku',
  마케터: 'sonnet',
  '심부름 직원': 'sonnet',
}
export const recommendedModelFor = (role: string): ClaudeModel | null => ROLE_MODEL[role as (typeof ROLE_PRESETS)[number]] ?? null
