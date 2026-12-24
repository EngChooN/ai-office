import { useLayoutEffect, useRef, type RefObject } from 'react'

// 휴대폰 뒤로 가기 명부 — 열린 것(창·메뉴·시트·상세·방)이 스스로 이름을 올리고, 뒤로 가기는 맨 위 하나만 닫는다.
// 닫을 것이 없으면 install.ts handleBack이 지난 화면으로 옮긴다 (viewHistory.ts).
// PC의 Esc와는 상관없다 — 이 명부는 휴대폰 뒤로 가기만 읽는다. 창·메뉴를 새로 만들면 여기 등록한다 (scripts/backStack.test.mts가 빠뜨린 파일을 잡는다)

/** 화면에 쌓이는 층 (아래 → 위). 같은 층에서는 나중에 열린 것이 위다.
 *  page: 화면 안 단계(상세·방·찾기) · guide: 연습 안내 · panel: 직원 패널 · over: 창·메뉴·시트 · cover: 모든 것을 덮는 사진 보기 */
const LEVELS = ['page', 'guide', 'panel', 'over', 'cover'] as const
export type BackLevel = (typeof LEVELS)[number]

/** 닫기 결과. 돌려주는 값이 없으면 닫은 것(닫지 못하게 막은 창도 — 뒤 화면을 옮기면 안 된다) ·
 *  false: 지금은 화면에 없어 다음 것에게 넘김 · 'leave': 여기서 앱을 내린다 (첫 실행 안내 첫 단계) */
export type BackResult = void | false | 'leave'

interface BackLayer {
  level: BackLevel
  /** 열린 순서 */
  seq: number
  close: () => BackResult
}

const layers = new Set<BackLayer>()
let lastSeq = 0
export const nextBackSeq = () => ++lastSeq

/** 명부에 올린다. 돌려준 함수로 뺀다 */
export function addBackLayer(layer: BackLayer): () => void {
  layers.add(layer)
  return () => void layers.delete(layer)
}

/** 맨 위 하나만 닫는다. none: 닫을 것이 없음 */
export function closeTopLayer(): 'closed' | 'leave' | 'none' {
  const topFirst = [...layers].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || b.seq - a.seq)
  for (const layer of topFirst) {
    const result = layer.close()
    if (result !== false) return result === 'leave' ? 'leave' : 'closed'
  }
  return 'none'
}

/** 열려 있는 동안 명부에 올린다. close는 화면의 닫기·‹ 버튼과 같은 길을 쓴다 */
export function useBackLayer(isOpen: boolean, close: () => BackResult, level: BackLevel = 'over'): void {
  const latest = useRef(close)
  // 순서는 그릴 때 매긴다 — 바깥이 안쪽보다 먼저 그려져, 함께 열려도 안쪽이 위가 된다 (effect는 안쪽이 먼저라 거꾸로 된다)
  const seq = useRef(0)
  if (!isOpen) seq.current = 0
  else if (!seq.current) seq.current = nextBackSeq()
  useLayoutEffect(() => {
    latest.current = close
  })
  useLayoutEffect(() => {
    if (isOpen) return addBackLayer({ level, seq: seq.current, close: () => latest.current() })
  }, [isOpen, level])
}

/** 화면의 ‹ 뒤로 버튼에 붙인다 — 버튼이 보이는 동안 휴대폰 뒤로 가기가 그 버튼과 같은 일을 한다 (넓은 배치에서 숨으면 비켜 선다) */
export function useBackButton(onBack: () => void, isOpen = true): RefObject<HTMLButtonElement | null> {
  const ref = useRef<HTMLButtonElement>(null)
  useBackLayer(
    isOpen,
    () => {
      if (!isShown(ref.current)) return false
      onBack()
    },
    'page',
  )
  return ref
}

/** 폰 배치에서만 펼치고 접는 찾기 칸: 찾는 말을 지우고 접는다. PC·태블릿 배치는 칸이 늘 보여 비켜 선다 */
export function useBackSearch(isOpen: boolean, input: () => Element | null | undefined, fold: () => void): void {
  useBackLayer(isOpen, () => (document.documentElement.matches('[data-layout=phone]') && isShown(input()) ? fold() : false), 'page')
}

const isShown = (el: Element | null | undefined) => !!el?.getClientRects().length
