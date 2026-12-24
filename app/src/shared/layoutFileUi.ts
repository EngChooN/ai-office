// 사무실 배치 파일 저장·불러오기 화면의 판단 (brief 11) — 오류 종류 가리기 · 미리 보기 주의 줄 · 적용 잠금 · 층 고르기 · 미리 보기 그림 칸
// 화면(renderer/map/LayoutFilePanel.tsx)은 이 결과만 그린다. 시험: scripts/layoutFileUi.test.mts

import type { LayoutApplyResult, LayoutCell, LayoutMissing, LayoutPreview } from './officeLayoutTypes.ts'

/**
 * 고르기·적용 실패 종류. main/officeLayout.ts·office.ts가 던지는 문장으로 가린다 (main은 늘 한국어 문장)
 * notLayout: 다른 종류·깨진·너무 큰 파일 · newer: 더 새 앱에서 저장 · expired: 미리 보기 번호가 지남(두 번 누름 등) · other: 그 밖(파일을 못 읽음 등)
 */
export type LayoutErrorKind = 'notLayout' | 'newer' | 'expired' | 'other'

export function layoutErrorKind(e: unknown): LayoutErrorKind {
  const msg = e instanceof Error ? e.message : String(e ?? '')
  if (msg.includes('사무실 배치 파일이 아니에요')) return 'notLayout'
  if (msg.includes('더 새로운 버전')) return 'newer'
  if (msg.includes('미리 보기가 지났어요')) return 'expired'
  return 'other'
}

/** 빼고 놓는(안 가진) 가구 합계 */
export const missingTotal = (missing: readonly LayoutMissing[]): number => missing.reduce((sum, m) => sum + Math.max(0, m.count), 0)

/**
 * 적용 잠금 이유. empty: 파일에 가구가 하나도 없음('저장된 배치가 없어요') · nothing: 가구는 있지만 하나도 못 놓음(바꾸면 지금 가구만 다 서랍으로 들어간다)
 * 넓은 배치(isBigger)는 잠그지 않는다 — main이 내 사무실에 없는 층·칸의 가구만 빼고 놓는다(blocked에 셈)
 */
export type LayoutBlock = 'empty' | 'nothing'

export function previewBlock(p: Pick<LayoutPreview, 'total' | 'placed'>): LayoutBlock | null {
  if (p.total <= 0) return 'empty'
  if (p.placed <= 0) return 'nothing'
  return null
}

export const canApply = (p: Pick<LayoutPreview, 'total' | 'placed'>): boolean => previewBlock(p) === null

/** 미리 보기 주의 줄 — 화면이 이 순서대로 주의 색 + 글로 보인다 */
export type LayoutNote = { kind: 'bigger' } | { kind: 'missing'; n: number } | { kind: 'blocked'; n: number } | { kind: 'surfaces'; n: number }

export function previewNotes(p: Pick<LayoutPreview, 'missing' | 'blocked' | 'surfacesSkipped' | 'isBigger' | 'total'>): LayoutNote[] {
  if (p.total <= 0) return []
  const out: LayoutNote[] = []
  if (p.isBigger) out.push({ kind: 'bigger' })
  const miss = missingTotal(p.missing)
  if (miss > 0) out.push({ kind: 'missing', n: miss })
  if (p.blocked > 0) out.push({ kind: 'blocked', n: p.blocked })
  if (p.surfacesSkipped > 0) out.push({ kind: 'surfaces', n: p.surfacesSkipped })
  return out
}

/** 적용 뒤 알림: 놓은 수 + 빼고 놓은 수(안 가짐 + 자리 없음) */
export function applySummary(r: Pick<LayoutApplyResult, 'placed' | 'missing' | 'blocked'>): { placed: number; left: number } {
  return { placed: r.placed, left: missingTotal(r.missing) + Math.max(0, r.blocked) }
}

/** 미리 보기에 나오는 층 (지금·불러올 배치 합쳐서, 오름차순). 가구가 없으면 [1] */
export function floorsOf(p: Pick<LayoutPreview, 'current' | 'next'>): number[] {
  const set = new Set<number>()
  for (const c of [...p.current, ...p.next]) if (Number.isInteger(c.floor) && c.floor >= 1) set.add(c.floor)
  return set.size ? [...set].sort((a, b) => a - b) : [1]
}

/** 처음 보여 줄 층: 불러올 배치에서 가구가 가장 많은 층(같으면 낮은 층). 불러올 가구가 없으면 지금 배치 기준, 그것도 없으면 1층 */
export function defaultFloor(p: Pick<LayoutPreview, 'current' | 'next'>): number {
  const pick = (cells: readonly LayoutCell[]) => {
    const by = new Map<number, number>()
    for (const c of cells) by.set(c.floor, (by.get(c.floor) ?? 0) + 1)
    let best: number | null = null
    for (const [f, n] of by) if (best === null || n > by.get(best)! || (n === by.get(best)! && f < best)) best = f
    return best
  }
  return pick(p.next) ?? pick(p.current) ?? 1
}

export interface CellRect {
  itemId: string
  x: number
  y: number
  w: number
  h: number
}

/** 한 층의 가구 칸 네모 (x = gx, y = gy). size: 돌린 뒤 차지 칸 (모르면 1×1) */
export function floorRects(cells: readonly LayoutCell[], floor: number, size: (c: LayoutCell) => { w: number; d: number } = () => ({ w: 1, d: 1 })): CellRect[] {
  return cells.filter((c) => c.floor === floor).map((c) => {
    const s = size(c)
    return { itemId: c.itemId, x: c.gx, y: c.gy, w: Math.max(1, s.w), h: Math.max(1, s.d) }
  })
}

/** 두 그림이 같은 배율이 되도록 함께 쓰는 판 크기 — 사무실 칸 수(min)와 가구가 닿는 끝 중 큰 쪽 */
export function sharedBox(a: readonly CellRect[], b: readonly CellRect[], min: number): { w: number; h: number } {
  let w = Math.max(1, min)
  let h = Math.max(1, min)
  for (const r of [...a, ...b]) {
    w = Math.max(w, r.x + r.w)
    h = Math.max(h, r.y + r.h)
  }
  return { w, h }
}
