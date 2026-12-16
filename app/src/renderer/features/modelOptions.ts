import { ROLE_PRESETS, type ClaudeModel } from '../../shared/types.ts'
import { t, type TKey } from '../../shared/i18n/index.ts'

/**
 * 고용 창 카드 목록과 직원 패널 모델 고르기가 같이 쓰는 Claude 모델 순서·사용량 점·NEW 표시.
 * 순서가 두 곳에서 어긋나지 않게 이 한 곳만 고친다 (기본 행의 이름은 화면마다 문구가 달라 각 화면이 채운다)
 */
export interface ModelRow {
  value: ClaudeModel
  /** 화면 표기 — 번역하지 않는 고유 이름 (기본 행은 없음) */
  name?: string
  hintKey: TKey
  /** 사용량 점 5칸 중 채울 수 (많을수록 한도가 빨리 참). 기본 행은 0 = 점 없음 */
  dots: number
  isNew?: boolean
  /** 쉬운 별칭 (기본 행은 없음) */
  alias?: ModelAlias
}

export type ModelAlias = 'top' | 'high' | 'balanced' | 'fast'
export const MODEL_ALIAS_KEY: Record<ModelAlias, TKey> = { top: 'model.alias.top', high: 'model.alias.high', balanced: 'model.alias.balanced', fast: 'model.alias.fast' }

/** 사용량 점 칸 수 */
export const USAGE_DOTS = 5

// 점 개수는 임시값 — 페이블 실제 사용량 배율을 대표가 확인하면 여기만 바꾼다
export const CLAUDE_MODEL_ROWS: readonly ModelRow[] = [
  { value: 'default', hintKey: 'guideHint.model.default', dots: 0 },
  { value: 'fable', name: 'Fable', alias: 'top', hintKey: 'guideHint.model.fable', dots: 5, isNew: true },
  { value: 'opus', name: 'Opus', alias: 'high', hintKey: 'guideHint.model.opus', dots: 4 },
  { value: 'sonnet', name: 'Sonnet', alias: 'balanced', hintKey: 'guideHint.model.sonnet', dots: 3 },
  { value: 'haiku', name: 'Haiku', alias: 'fast', hintKey: 'guideHint.model.haiku', dots: 1 },
]

/** Claude 모델 표기 이름 (모르는 값·Codex 모델 id는 그대로) */
export const claudeModelName = (model: string) => CLAUDE_MODEL_ROWS.find((r) => r.value === model)?.name ?? model

/** 글자로 그린 사용량 점 — 네이티브 목록(<option>)처럼 글자만 들어가는 자리용 */
export const usageDotsText = (dots: number) => (dots > 0 ? '●'.repeat(dots) + '○'.repeat(USAGE_DOTS - dots) : '')

/** Codex(GPT) 모델 별칭 — 목록에서 이름만 알 수 있어 이름으로 짐작한다: mini·nano는 빠름, 나머지는 정교함 (추정) */
export const codexAlias = (model: string): ModelAlias => (/mini|nano|spark/i.test(model) ? 'fast' : 'high')

/** 목록·카드에 보이는 별칭 글자 (기본 행·모르는 Claude 값은 없음) */
export function aliasOf(model: string, isCodex = false): string | null {
  if (model === 'default') return null
  const alias = isCodex ? codexAlias(model) : CLAUDE_MODEL_ROWS.find((r) => r.value === model)?.alias
  return alias ? t(MODEL_ALIAS_KEY[alias]) : null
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
