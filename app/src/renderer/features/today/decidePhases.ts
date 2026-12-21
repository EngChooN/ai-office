// 결재 처리 상태 저장소 — 결재 id마다 처리 중·완료·실패를 한 곳에 둔다 (useDecide가 쓰고 읽는다)
// 목록 줄 배지('처리 중 · 승인 보내는 중'·'처리 실패')를 상세 밖에서도 보이게 하고,
// 상세가 다시 그려지거나(목록 새로고침·다른 줄 갔다 오기·화면 새로 붙음) 같은 결재를 다른 곳에서 보아도 실패 상자·완료 상자가 그대로 남게 한다
// 화면 밖 순수 함수는 scripts/decidePhasesLoop.test.mts·decideKeep.test.mts
import { create } from 'zustand'
import { decideOutcome } from '../secretary/decideOutcome.ts'
import type { DecideFailKind, DecidePhase } from '../useDecide'
import type { PendingItem } from '../../../shared/todayQueue'

/** 어느 버튼으로 처리했나: 없으면 승인·반려, rule = '앞으로 묻지 않기'(이번 승인 + 같은 요청 자동 승인 규칙),
 * revise = '고쳐 달라'(사유와 함께 되돌림 — requestRevision, allow는 false). revise는 useDecide.decide/retry로 보내지 않고 결재 상세가 직접 runDecide를 부른다 */
export type DecideVia = 'rule' | 'revise'

export interface DecidePhaseEntry {
  phase: DecidePhase
  allow: boolean
  /** 누른 시각 */
  at: number
  /** 끝난 시각 (처리 중이면 없음) */
  settledAt?: number | null
  /** 실패 까닭 (실패일 때만) */
  failKind?: DecideFailKind | null
  via?: DecideVia
  /** 뒤쪽이 허락을 막았다 (받는 사람 미확인 recipient_unknown · 생략 있음 detail_truncated, 이유를 모르면 blocked). 이때 phase는 idle — 결재는 그대로 대기 */
  blockReason?: string | null
}

export const useDecidePhases = create<Record<string, DecidePhaseEntry>>(() => ({}))

const same = (a: DecidePhaseEntry, b: DecidePhaseEntry) =>
  a.phase === b.phase && a.allow === b.allow && a.at === b.at && (a.settledAt ?? null) === (b.settledAt ?? null) && (a.failKind ?? null) === (b.failKind ?? null) && a.via === b.via && (a.blockReason ?? null) === (b.blockReason ?? null)

/**
 * 처리 상태를 저장소에 알린다. 값이 같으면 다시 넣지 않는다 — zustand는 같은 값이어도 구독자를 깨우므로,
 * 저장소를 통째로 구독하는 부모(결재함·오늘의 업무)가 다시 그려지고 상세 effect가 또 돌아 'Maximum update depth exceeded'가 났다
 */
export function noteDecidePhase(id: string, entry: DecidePhaseEntry): void {
  const prev = useDecidePhases.getState()[id]
  if (prev && same(prev, entry)) return
  useDecidePhases.setState({ [id]: entry })
}

/**
 * 목록(처리 대기)에서 빠진 줄을 상세에 계속 붙잡아 둘지.
 * 허락 요청(결재)은 이 앱에서 누른 것(처리 중·완료·실패)만 남긴다 — 실패 상자·완료 상자가 확인할 때까지 남게.
 * 누르지 않았는데 빠졌다면 다른 곳에서 처리된 것(대화방·펫 창·다른 기기 등)이라 놓아 주고 다음 줄(없으면 빈 상세)로 간다 — 승인 버튼이 남지 않게.
 * 다른 종류(질문·기획·매뉴얼 단계 등)는 상세가 스스로 완료 상자를 그리므로 그대로 남긴다.
 */
export function keepsGoneItem(it: PendingItem | undefined, phases: Readonly<Record<string, DecidePhaseEntry>>): boolean {
  if (!it) return false
  // 예약 결과는 [확인했어요]가 곧 끝 — 빠지면 다음 줄로 (시안 after-all-checked)
  if (it.kind === 'schedule-result') return false
  if (it.kind !== 'approval') return true
  const ph = phases[it.approval.id]
  return !!ph && ph.phase !== 'idle'
}

/** 허락을 막는 오류인가 (BlockedError) — 이유 코드. 폰 통로는 code·reason이 그대로 오고, PC IPC는 글자만 남으니 오류 이름으로 본다 */
export function decideBlockReason(e: unknown): string | null {
  const o = (e ?? {}) as { code?: unknown; reason?: unknown; message?: unknown }
  if (o.code === 'blocked' || typeof o.reason === 'string') return typeof o.reason === 'string' && o.reason ? o.reason : 'blocked'
  const msg = e instanceof Error ? e.message : typeof o.message === 'string' ? o.message : ''
  if (/BlockedError/.test(msg)) return /detail_truncated/.test(msg) ? 'detail_truncated' : /recipient_unknown/.test(msg) ? 'recipient_unknown' : 'blocked'
  return null
}

/** 지금 보내는 중이거나 이미 끝난 결재 — 두 번 보내지 않는다 (실패하면 풀어 다시 누를 수 있게) */
const locks = new Set<string>()

/**
 * 결재 하나를 보내고 처리 상태를 저장소에 남긴다 (useDecide의 몸통). 누르면 바로 처리 중, 응답이 true면 완료, false·응답 없음은 stale 실패, 오류는 error 실패.
 * 뒤쪽이 허락을 막으면(BlockedError) 실패가 아니라 처리 전(idle)으로 되돌리고 막힌 이유를 남긴다 — 결재는 대기 그대로, [고쳐 달라]·[그냥 반려]는 바로 누를 수 있다.
 * send는 via가 없으면 승인·반려(decide), 'rule'이면 '앞으로 묻지 않기'(approveAlways)를 부른다.
 * 실패 상태는 저장소에 남아, 상세가 다시 그려져도 다시 누르거나(같은 via로) 다른 버튼을 누를 때까지 그대로다.
 * 돌려주는 값: 막혔으면 이유 코드, 아니면 null
 */
export async function runDecide(approvalId: string, allow: boolean, via: DecideVia | undefined, send: () => Promise<boolean> | boolean, now: () => number = Date.now): Promise<string | null> {
  if (locks.has(approvalId)) return null
  locks.add(approvalId)
  const pressedAt = now()
  noteDecidePhase(approvalId, { phase: 'busy', allow, at: pressedAt, settledAt: null, failKind: null, via })
  let failKind: DecideFailKind = 'stale'
  let blockReason: string | null = null
  const outcome = await decideOutcome(async () => {
    try {
      return await send()
    } catch (e) {
      blockReason = decideBlockReason(e)
      failKind = 'error'
      throw e
    }
  }, allow)
  if (blockReason) {
    locks.delete(approvalId)
    noteDecidePhase(approvalId, { phase: 'idle', allow, at: pressedAt, settledAt: now(), failKind: null, via, blockReason })
    return blockReason
  }
  const isFailed = outcome === 'failed'
  if (isFailed) locks.delete(approvalId)
  noteDecidePhase(approvalId, { phase: isFailed ? 'failed' : 'done', allow, at: pressedAt, settledAt: now(), failKind: isFailed ? failKind : null, via })
  return null
}
