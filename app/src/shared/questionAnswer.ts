// 직원 질문(AskUserQuestion)에 답을 고르고 묶는 규칙 — 앱(QuestionBox·QuestionCard)과 바탕화면 비서 펼침 창이 함께 쓴다
// 테스트: scripts/deskPet.test.mts

import type { StaffQuestion } from './types'

/** 질문별로 고른 선택지 */
export type Picked = Record<string, string[]>
/** 질문별로 직접 적은 답 */
export type Custom = Record<string, string>

/** 선택지를 누른다: 여러 개 고르기면 넣고 빼기, 하나 고르기면 바꾸기(같은 것을 다시 누르면 풀기) */
export function togglePick(picked: Picked, question: string, label: string, isMulti: boolean): Picked {
  const cur = picked[question] ?? []
  const next = isMulti ? (cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label]) : cur.includes(label) ? [] : [label]
  return { ...picked, [question]: next }
}

/** 직접 적은 답이 있으면 그것을, 아니면 고른 선택지를 쉼표로 묶는다 */
export const answerOf = (picked: Picked, custom: Custom, question: string) => custom[question]?.trim() || (picked[question] ?? []).join(', ')

/** 모든 질문에 답이 있으면 보낼 답 ({ 질문 문장: 답 }), 하나라도 비면 null */
export function collectAnswers(questions: StaffQuestion[], picked: Picked, custom: Custom): Record<string, string> | null {
  const entries = questions.map((q) => [q.question, answerOf(picked, custom, q.question)] as const)
  return entries.every(([, a]) => a) ? Object.fromEntries(entries) : null
}

/** 받은 답이 질문과 꼭 맞는지 — 질문마다 빈칸 없는 문자열 하나, 모르는 질문 없음 (바탕화면 비서 창에서 온 답을 main이 확인) */
export function isCompleteAnswer(questions: StaffQuestion[], answers: unknown): answers is Record<string, string> {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return false
  const keys = Object.keys(answers)
  if (keys.length !== new Set(questions.map((q) => q.question)).size) return false
  return questions.every((q) => {
    const v = (answers as Record<string, unknown>)[q.question]
    return typeof v === 'string' && v.trim() !== ''
  })
}

/** 누르는 즉시 답이 되는 질문인지: 질문 1개 · 하나만 고르기 · 선택지 2~4개 (대화 카드·폰 섬이 함께 쓴다) */
export const isInstantQuestion = (questions: StaffQuestion[] | undefined): boolean =>
  questions?.length === 1 && !questions[0].multiSelect && questions[0].options.length >= 2 && questions[0].options.length <= 4

/** 질문 앞 설명 글을 찾을 때 거슬러 올라가는 줄 수 */
const LEAD_LOOKBACK = 20

/**
 * 질문 바로 앞에 그 직원이 쓴 설명 글과 그 사이에 낀 줄 수. items[end - 1]부터 거슬러 올라간다.
 * textOf: 글자 = 설명 글, null = 지나친다(다른 사람 글·도구 기록), false = 거기서 그만둔다(대표가 새로 시킨 말)
 */
export function questionLead<T>(items: readonly T[], end: number, textOf: (item: T) => string | null | false): { item: T; text: string; gap: number } | null {
  for (let i = end - 1; i >= 0 && end - i <= LEAD_LOOKBACK; i--) {
    const text = textOf(items[i])
    if (text === false) return null
    if (text?.trim()) return { item: items[i], text: text.trim(), gap: end - 1 - i }
  }
  return null
}

/** ⌘↵(윈도우 Ctrl+↵)를 받을 카드: 기다리는 것 중 가장 최근 질문 하나 */
export const shortcutTarget = (cards: readonly { id: string; createdAt: number }[]): string | null =>
  cards.reduce<{ id: string; createdAt: number } | null>((top, c) => (!top || c.createdAt > top.createdAt ? c : top), null)?.id ?? null

/** 추천 답 단축키인지 — 한글 조합 중·꾹 누름·다른 조합키는 아니다 */
export const isAnswerKey = (e: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; repeat: boolean; isComposing: boolean }, isWin: boolean): boolean =>
  e.key === 'Enter' && !e.isComposing && !e.repeat && !e.shiftKey && !e.altKey && (isWin ? e.ctrlKey && !e.metaKey : e.metaKey && !e.ctrlKey)
