// 연속 메시지 묶기 (대표 지시 12-06): 같은 사람이 끊김 없이 이어 보낸 글은 첫 글에만 프로필·이름·시간을 보인다

/** 같은 사람이라도 이만큼 넘게 벌어지면 새 묶음 */
export const RUN_GAP_MS = 5 * 60_000

/** 바로 앞 글에 이어지는 글인지: 보낸 사람이 같고 5분 안. 앞 글이 없으면(시스템 줄·날짜선·구분선 뒤) 새 묶음 */
export function continuesRun(prev: { from: string; ts: number } | null | undefined, next: { from: string; ts: number }): boolean {
  if (!prev || prev.from !== next.from) return false
  const gap = next.ts - prev.ts
  return gap >= 0 && gap <= RUN_GAP_MS
}
