import { useMemo } from 'react'
import { useOffice } from '@/store'
import { pickSuggestions, type Suggestion, type SuggestPick } from '@shared/suggest'
import { useIsTutorialRunning } from './Tutorial'

/** 예시 칸에 보일 기록 맞춤 제안. null = 고정 예시 (처음 쓰는 사람·연습 중), 빈 목록 = 칸을 숨긴다 */
export function useSuggestions({ max, kinds, staffIds }: SuggestPick): Suggestion[] | null {
  const state = useOffice((s) => s.suggest)
  const isPractice = useIsTutorialRunning()
  return useMemo(() => pickSuggestions(state, isPractice, { max, kinds, staffIds }), [state, isPractice, max, kinds, staffIds])
}
