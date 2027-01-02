// 촬영용 작업본에만 있다: 앱의 날짜를 REEL_OFFSET(밀리초)만큼 옮긴다
const gap = Number(process.env.REEL_OFFSET ?? 0)
if (gap) {
  const Real = Date
  class Moved extends Real {
    constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(Real.now() + gap) }
    static now() { return Real.now() + gap }
  }
  globalThis.Date = Moved as DateConstructor
}
