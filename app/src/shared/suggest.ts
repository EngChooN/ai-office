import { getLang, LANGS, t, type Lang } from './i18n/index.ts'

// 예시 칸의 제안: 앱이 기록에서 뽑고(main/secretarySuggest.ts), 비서 AI가 하루 한 번 말만 다듬는다.
// 화면 언어(PC·휴대폰)가 다를 수 있어 규칙 문구는 화면에서 만들고, 다듬은 글은 언어가 같을 때만 쓴다

/** 멈춘 일 이어서 · 자주 시키는 일 다시 · 방금 끝난 일의 다음 단계 */
export type SuggestKind = 'stuck' | 'repeat' | 'next'

/** AI가 다듬은 말. ask는 '다음 단계'에만 있다 (나머지는 사람이 쓴 지시·정해진 문구를 그대로 쓴다) */
export interface SuggestLine {
  label: string
  ask?: string
}

export interface Suggestion {
  key: string
  kind: SuggestKind
  /** 비밀값을 가리고 줄인 업무 제목 */
  title: string
  staffId: string | null
  /** 자주 시키는 일: 지난번 지시 그대로 (너무 길면 없음) */
  instruction?: string
  polished?: SuggestLine & { lang: Lang }
}

export interface SuggestState {
  /** 진짜 업무를 한 번도 맡긴 적 없음 — 화면은 고정 예시를 보인다 */
  isFirst: boolean
  items: Suggestion[]
}

/** 버튼에 보일 말 */
export const suggestLabel = (s: Suggestion): string => (s.polished?.lang === getLang() ? s.polished.label : t(`suggest.${s.kind}.label`, { title: s.title }))

/** 누르면 입력칸에 채워지는 글 */
export const suggestAsk = (s: Suggestion): string => s.instruction ?? ((s.polished?.lang === getLang() && s.polished.ask) || t(`suggest.${s.kind}.ask`, { title: s.title }))

/** 비서 입력칸용 — 비서는 직접 일하지 않으므로 직원에게 맡겨 달라는 말로 */
export const suggestAskSecretary = (s: Suggestion): string => t('suggest.toSecretary', { text: suggestAsk(s) })

/** 제안으로 채운 정해진 문구인가 — 이런 글로 맡긴 일이 다시 '자주 시키는 일'로 잡히지 않게 (4개 언어 모두) */
const TEMPLATE_PARTS = LANGS.flatMap((lang) =>
  (['suggest.stuck.ask', 'suggest.repeat.ask', 'suggest.next.ask'] as const).map((k) => t(k, { title: '\n' }, lang).split('\n').reduce((a, b) => (b.length > a.length ? b : a))),
)
export const isSuggestText = (text: string): boolean => TEMPLATE_PARTS.some((p) => text.includes(p.trim()))

export interface SuggestPick {
  max: number
  kinds?: readonly SuggestKind[]
  /** 이 직원들이 하던 일만 (대화방 구성원) */
  staffIds?: ReadonlySet<string>
}

/** 한 화면에 보일 제안. null = 고정 예시를 보인다 (처음 쓰는 사람·연습 중·옛 PC), 빈 목록 = 칸을 숨긴다 */
export function pickSuggestions(state: SuggestState | undefined, isPractice: boolean, { max, kinds, staffIds }: SuggestPick): Suggestion[] | null {
  if (isPractice || !state || state.isFirst) return null
  return state.items.filter((s) => (!kinds || kinds.includes(s.kind)) && (!staffIds || (s.staffId !== null && staffIds.has(s.staffId)))).slice(0, max)
}
