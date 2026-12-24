// 사용 한도(B) '{시각}에 자동으로 다시 시작' — 그 시각에 faultRestart를 한 번 부른다. 앱을 켜 둔 동안만 (껐다 켜면 다시 눌러야 함)
const timers = new Map<string, ReturnType<typeof setTimeout>>()

export function scheduleFaultRetry(staffId: string, at: number) {
  clearTimeout(timers.get(staffId))
  // 한도 창이 풀리는 순간 바로 부르면 아직 막혀 있을 수 있어 1분 여유
  const ms = Math.max(0, at - Date.now()) + 60_000
  timers.set(
    staffId,
    setTimeout(() => {
      timers.delete(staffId)
      void window.office.faultRestart(staffId).catch(() => {})
    }, ms),
  )
}
