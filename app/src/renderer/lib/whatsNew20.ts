// '새로워진 점' 2.0판의 여덟 항목 — 순서·종류·바로 갈 곳 (문구는 i18n wn20.*, 사진은 features/whatsNewShots의 {shot}번 — 순서를 바꿔도 사진 이름은 그대로 둔다)
import type { View } from '../store'

export type WhatsNewGo = View | 'examples'

export const WHATS_NEW_ITEMS = [
  { key: 'design', kind: 'changed', go: 'map', shot: 1 },
  { key: 'browser', kind: 'new', go: 'chat', shot: 8 },
  { key: 'rooms', kind: 'new', go: 'chat', shot: 2 },
  { key: 'memo', kind: 'new', go: 'memo', shot: 3 },
  { key: 'docs', kind: 'new', go: 'gallery', shot: 4 },
  { key: 'examples', kind: 'new', go: 'examples', shot: 5 },
  { key: 'errands', kind: 'new', go: 'examples', shot: 6 },
  { key: 'watch', kind: 'new', go: 'schedule', shot: 7 },
] as const satisfies readonly { key: string; kind: 'new' | 'changed'; go: WhatsNewGo; shot: number }[]

export type WhatsNewItem = (typeof WHATS_NEW_ITEMS)[number]

/** 바로 가기 버튼의 글자와 여는 곳, '어디서 쓰나요' 글 — 업무 모드엔 사무실 보기가 메뉴에 없어 1번만 '오늘의 업무'로 바꾼다 */
export function whatsNewPlace(item: WhatsNewItem, isWorkMode: boolean) {
  if (item.key === 'design' && isWorkMode) return { go: 'today', goKey: 'wn20.design.goWork', whereKey: 'wn20.design.whereWork' } as const
  return { go: item.go, goKey: `wn20.${item.key}.go`, whereKey: `wn20.${item.key}.where` } as const
}

/** 목록으로 돌아올 때의 스크롤 자리 — 떠날 때 자리(from)에서 시작해, 마지막에 본 줄이 위아래 gap만큼 남기고 다 보일 만큼만 움직인다 */
export function revealScroll({ from, viewHeight, rowTop, rowHeight, gap = 8 }: { from: number; viewHeight: number; rowTop: number; rowHeight: number; gap?: number }): number {
  const top = rowTop - gap
  if (from > top) return Math.max(0, top)
  return Math.max(from, rowTop + rowHeight + gap - viewHeight)
}
