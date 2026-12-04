/** 업무 기록·지시 입력 글자 크기 (px) — 기본은 예전 text-xs와 같은 12 */
export const LOG_FONT_SIZES = [12, 13, 14, 16, 18]
export const DEFAULT_LOG_FONT_SIZE = 12
/** 예전 레트로 테마가 저장했을 수 있는 크기 — 버리지 않고 가장 가까운 단계로 읽는다 (logFontStep) */
const OLD_RETRO_LOG_FONT_SIZES = [15, 24]

/** 저장된 크기를 언제든 쓸 수 있는 값으로 (목록 밖이면 기본) */
export const sanitizeLogFont = (n: number) => (LOG_FONT_SIZES.includes(n) || OLD_RETRO_LOG_FONT_SIZES.includes(n) ? n : DEFAULT_LOG_FONT_SIZE)

/** 저장된 크기에 가장 가까운 단계 — 저장값은 그대로 두고 읽을 때만 맞춘다 (같으면 작은 쪽) */
export function logFontStep(saved: number, sizes: number[]) {
  let best = 0
  sizes.forEach((v, i) => {
    if (Math.abs(v - saved) < Math.abs(sizes[best] - saved)) best = i
  })
  return best
}
