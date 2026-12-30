// 사무실 '머리 위 대기 표시 누르기' 판 (시안 competitor-analysis 3번 — 사무실에서 바로 답하기)의 판단 규칙.
// 어떤 건을 보여 줄지, 목록/상세/처리됨/전달됨 중 무엇을 그릴지, 판을 어디에 띄울지 — 화면 글자 없이 계산한다
// 테스트: scripts/officeAskUi.test.mts
import type { Approval, Staff, Task } from './types.ts'

/** 판에 오르는 한 건 — 키 모양은 오늘의 업무(todayQueue)와 같다 (ap:결재 id · plan:업무 id). PendingItem 자리에 그대로 넘길 수 있다 */
export type OfficeAskItem =
  | { kind: 'question' | 'approval'; key: string; since: number; staffId: string; approval: Approval }
  | { kind: 'plan'; key: string; since: number; staffId: string; task: Task }

/** 이 직원이 대표를 기다리는 건: 질문·허락 요청(직원 결재) + 이 직원이 낸 확인 대기 계획. 오래 기다린 것부터 */
export function officeAskItems(staffId: string, staff: readonly Pick<Staff, 'id' | 'approvals'>[], tasks: readonly Task[]): OfficeAskItem[] {
  const items: OfficeAskItem[] = []
  const s = staff.find((x) => x.id === staffId)
  for (const a of s?.approvals ?? []) items.push({ kind: a.questions ? 'question' : 'approval', key: `ap:${a.id}`, since: a.createdAt, staffId, approval: a })
  for (const tk of tasks) {
    if (tk.assigneeId === staffId && tk.plan?.status === 'waiting' && tk.status !== 'done') items.push({ kind: 'plan', key: `plan:${tk.id}`, since: tk.plan.proposedAt || tk.updatedAt, staffId, task: tk })
  }
  return items.sort((a, b) => a.since - b.since)
}

/** 사무실 그림에서 대기 표시를 누를 수 있는지 — 결재·질문이 있거나 대표 응답 대기 업무가 있을 때 (판이 빈 목록이면 '이미 처리됐어요') */
export const canOpenOfficeAsk = (s: Pick<Staff, 'approvals'>, hasAwaitTask: boolean) => s.approvals.length > 0 || hasAwaitTask

/** 판을 열 때 처음 고를 건: 한 건이면 바로 그 건, 여러 건이면 목록부터 (null) */
export const initialPick = (items: readonly { key: string }[]): string | null => (items.length === 1 ? items[0].key : null)

export interface OfficeAskInput {
  /** 지금 남아 있는 건 */
  items: readonly { key: string }[]
  /** 고른 건 (없으면 목록) */
  pickedKey: string | null
  /** 이 판에서 보내는 중·실패한 건 — 목록에서 빠져도 쓴 답과 함께 상세를 붙잡아 둔다 */
  heldKeys: ReadonlySet<string>
  /** 이 판에서 방금 보낸 건 (잠깐 '답변 전달됨'을 보인다) */
  sentKey: string | null
  /** 보냈더니 이미 끝난 건이라고 돌아온 것 */
  goneKeys?: ReadonlySet<string>
}

export type OfficeAskView =
  | { mode: 'list' }
  | { mode: 'detail'; key: string; isKept: boolean }
  | { mode: 'gone'; key: string | null; left: number }
  | { mode: 'sent'; key: string }

/** 판에 무엇을 그릴지 */
export function officeAskView({ items, pickedKey, heldKeys, sentKey, goneKeys }: OfficeAskInput): OfficeAskView {
  if (sentKey) return { mode: 'sent', key: sentKey }
  if (pickedKey) {
    if (goneKeys?.has(pickedKey)) return { mode: 'gone', key: pickedKey, left: items.filter((x) => x.key !== pickedKey).length }
    if (items.some((x) => x.key === pickedKey)) return { mode: 'detail', key: pickedKey, isKept: false }
    if (heldKeys.has(pickedKey)) return { mode: 'detail', key: pickedKey, isKept: true }
    // 누르는 사이 다른 곳(결재함·폰·대화방)에서 먼저 처리됐다
    return { mode: 'gone', key: pickedKey, left: items.length }
  }
  if (items.length === 0) return { mode: 'gone', key: null, left: 0 }
  return { mode: 'list' }
}

/** '답변 전달됨'을 보인 뒤: 남은 건이 없으면 닫고, 한 건이면 그 건, 여러 건이면 목록 */
export function nextAfterSent(items: readonly { key: string }[]): { action: 'close' } | { action: 'pick'; key: string | null } {
  if (items.length === 0) return { action: 'close' }
  return { action: 'pick', key: initialPick(items) }
}

/** 목록·머리 이름: 모두 질문이면 '답변 대기', 결재가 섞이면 '확인 대기' */
export const listHeadKind = (items: readonly { kind: OfficeAskItem['kind'] }[]): 'answer' | 'check' => (items.every((x) => x.kind === 'question') ? 'answer' : 'check')

// ── 판 자리 ──

export const PANEL_W_WIDE = 440
export const PANEL_W_NARROW = 360
export const PANEL_GAP = 16
/** 사무실 그림 폭이 이만큼 넘으면 판을 그림 안(직원 반대편)에, 아니면 화면 오른쪽(직원 목록 위)에 띄운다 */
export const MAP_WIDE_MIN = 600
/** 판 최대 높이 = 화면 높이의 이만큼 */
export const PANEL_MAX_H_RATIO = 0.8
/** 그림 위 16에서 시작하면 판이 이보다 낮아질 때는 위로 올린다 */
const PANEL_MIN_ROOM = 360

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface PanelPlace {
  left: number
  top: number
  width: number
  maxHeight: number
}

/** 판 자리 (화면 좌표, CSS px). clickX = 누른 자리(직원) 가로 위치. minTop = 판이 올라갈 수 있는 가장 위 (화면 위 알림 줄을 피한다) */
export function officeAskPlace(map: Box, viewport: { w: number; h: number }, clickX: number, isTall = false, minTop = PANEL_GAP): PanelPlace {
  const isWide = map.width >= MAP_WIDE_MIN
  const width = Math.max(0, Math.min(isWide ? PANEL_W_WIDE : PANEL_W_NARROW, viewport.w - PANEL_GAP * 2))
  let left: number
  if (isWide) {
    // 직원이 그림 왼쪽 절반에 있으면 판은 오른쪽에 — 직원과 책상이 보이게
    const isStaffLeft = clickX < map.left + map.width / 2
    left = isStaffLeft ? map.left + map.width - PANEL_GAP - width : map.left + PANEL_GAP
  } else left = viewport.w - PANEL_GAP - width
  left = Math.max(PANEL_GAP, Math.min(left, viewport.w - PANEL_GAP - width))
  const capH = Math.max(0, Math.min(viewport.h * PANEL_MAX_H_RATIO, viewport.h - PANEL_GAP - minTop))
  let top = Math.max(minTop, map.top + PANEL_GAP)
  // 긴 내용(결재 상세): 판을 위로 올려 화면 높이의 80%를 다 쓴다
  if (isTall) top = Math.max(minTop, Math.min(top, viewport.h - PANEL_GAP - capH))
  if (viewport.h - PANEL_GAP - top < Math.min(PANEL_MIN_ROOM, capH)) top = Math.max(minTop, viewport.h - PANEL_GAP - capH)
  const maxHeight = Math.max(0, Math.min(capH, viewport.h - PANEL_GAP - top))
  return { left, top, width, maxHeight }
}
