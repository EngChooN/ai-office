// 직원 몸동작 6종 — 언제 하고 몇 번째 장을 그리는가 (2026-12-14). 그림은 pixelLabSprite.ts의 motionCell (직원별 PixelLab 그림)
// 결재·확인 대기 = 앉은 채 손 들기 반복 · 오류 = 머리 긁기 반복 · 끝남 = 환호 1회 · 커피머신 = 커피 · 책장 = 책 · 마주친 직원끼리 = 손 흔들기
import type { Staff } from '../../../shared/types.ts'
import type { PlMotion } from './pixelLabSprite.ts'

interface MotionPlay {
  /** 그릴 장 순서 (0 = 가만히 있는 장) */
  frames: readonly number[]
  /** 한 장 (초) */
  frameS: number
  /** 반복이면 끝나고 이 순서 칸으로 돌아간다. 없으면 한 번만 하고 끝 */
  loopFrom?: number
}

export const MOTION_PLAY: Record<PlMotion, MotionPlay> = {
  raise: { frames: [1, 2, 3, 2, 3, 2, 3, 4, 0, 0, 0, 0], frameS: 0.18, loopFrom: 0 },
  scratch: { frames: [1, 2, 3, 4, 3, 4, 3, 4, 2, 1, 0, 0, 0], frameS: 0.16, loopFrom: 0 },
  cheer: { frames: [1, 2, 3, 4, 3, 4, 3, 4, 2, 1], frameS: 0.14 },
  coffee: { frames: [1, 2, 3, 4, 4, 4, 4, 3, 2, 2, 2, 2, 2, 2], frameS: 0.2, loopFrom: 2 },
  book: { frames: [1, 2, 3, 4, 3, 3, 4, 3, 3, 3], frameS: 0.25, loopFrom: 2 },
  wave: { frames: [1, 2, 3, 4, 3, 4, 3, 2, 1], frameS: 0.16 },
}

/** 시작하고 t초 뒤 그릴 장. 한 번만 하는 동작이 끝났으면 null */
export function motionFrameAt(m: PlMotion, t: number): number | null {
  const { frames, frameS, loopFrom } = MOTION_PLAY[m]
  const n = Math.max(0, Math.floor(t / frameS))
  if (n < frames.length) return frames[n]
  if (loopFrom === undefined) return null
  const span = frames.length - loopFrom
  return frames[loopFrom + ((n - frames.length) % span)]
}

/** 한 번만 하는 동작의 길이 (초) — 반복 동작은 Infinity */
export const motionLength = (m: PlMotion) => (MOTION_PLAY[m].loopFrom === undefined ? MOTION_PLAY[m].frames.length * MOTION_PLAY[m].frameS : Infinity)

/** 자리에 앉아 있는 직원의 상태 동작: 결재·확인 대기면 손 들기, 오류면 머리 긁기, 아니면 없음 */
export function deskMotionOf(status: Staff['status'], isAwaitingUser: boolean): PlMotion | null {
  if (status === 'error') return 'scratch'
  if (status === 'waiting' || isAwaitingUser) return 'raise'
  return null
}

/** 가구 동작(actions.ts 키) → 거기 서서 하는 동작 */
export const SPOT_MOTION: Partial<Record<string, PlMotion>> = { 'coffee-machine': 'coffee', bookshelf: 'book' }

/** 손 흔들기: 쉬는 두 직원이 이 거리(칸) 안으로 스치면 · 한 번 흔든 직원은 이만큼(ms) 지나야 다시 */
export const GREET_DIST = 1.5
export const GREET_COOLDOWN_MS = 45_000

/** 두 직원이 인사할 만큼 가까운가 (칸 좌표) */
export const isGreetClose = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) <= GREET_DIST
