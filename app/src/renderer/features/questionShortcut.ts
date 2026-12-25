import { useEffect, useRef, type RefObject } from 'react'
import { create } from 'zustand'
import { isAnswerKey, shortcutTarget } from '@shared/questionAnswer'
import { isWindows } from '@/lib/platform'
import { IS_TOUCH } from '@/shell'

type Card = { key: symbol; id: string; createdAt: number }
/** 지금 그려진 '바로 답하기' 카드들 — 같은 질문이 단체방과 직원 패널에 함께 떠 있을 수 있다 */
const useCards = create<{ cards: Card[] }>(() => ({ cards: [] }))

/** 글을 쓰는 중이면 ⌘↵는 그 칸의 것 (줄바꿈·보내기) */
function isTyping() {
  const el = document.activeElement
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el.value.trim() !== ''
  return el instanceof HTMLElement && el.isContentEditable
}

/** 안 보이는 카드에 답하지 않게: 화면 밖·가려진 방·다른 창이 위에 떠 있으면 받지 않는다 */
function isReachable(el: HTMLElement) {
  if (el.closest('[inert]')) return false
  const r = el.getBoundingClientRect()
  if (!r.height || r.bottom <= 0 || r.top >= window.innerHeight) return false
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
  return Boolean(top && el.contains(top))
}

/** 추천 답 단축키(⌘↵ · 윈도우 Ctrl+↵). 가장 최근 질문 카드 하나만 받고, 그 카드인지를 돌려준다. ref = 추천 버튼 */
export function useAnswerShortcut({ id, createdAt }: { id: string; createdAt: number }, ref: RefObject<HTMLElement | null>, isOn: boolean, onAnswer: () => void): boolean {
  const isTarget = useCards((s) => shortcutTarget(s.cards) === id)
  const answerRef = useRef(onAnswer)
  useEffect(() => {
    answerRef.current = onAnswer
  })
  useEffect(() => {
    if (IS_TOUCH) return
    const card: Card = { key: Symbol(id), id, createdAt }
    useCards.setState((s) => ({ cards: [...s.cards, card] }))
    return () => useCards.setState((s) => ({ cards: s.cards.filter((c) => c.key !== card.key) }))
  }, [id, createdAt])
  const isActive = isOn && isTarget
  useEffect(() => {
    if (!isActive) return
    const onKey = (e: KeyboardEvent) => {
      if (!isAnswerKey(e, isWindows()) || isTyping() || !ref.current || !isReachable(ref.current)) return
      // 빈 입력칸의 줄바꿈(⌘↵)보다 먼저 받는다. 같은 질문이 두 곳에 떠 있어도 한 번만
      e.preventDefault()
      e.stopImmediatePropagation()
      answerRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isActive, ref])
  return isActive
}
