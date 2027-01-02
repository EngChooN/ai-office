// 앱을 보고 있지 않을 때 그림을 쉬게 한다 — 켜 두기만 해도 배터리를 쓰지 않게 (01-03 대표).
// 데스크톱 창은 backgroundThrottling을 꺼 두어(직원 일·알림이 늦지 않게) 화면이 스스로 쉬지 않는다. 일과 알림은 여기와 상관없이 그대로 돈다
import { IS_TOUCH } from '@/shell'

/** on: 앱을 쓰는 중 · away: 보이지만 다른 앱을 쓰는 중 · off: 최소화·숨김·다른 창에 완전히 가려짐 */
export type Rest = 'on' | 'away' | 'off'

/** 다른 앱을 쓰는 동안 그리는 간격 — 1초에 4장 */
export const AWAY_GAP_MS = 250

let isShown = true
let rest: Rest = 'on'
const listeners = new Set<(rest: Rest) => void>()

// 손가락으로 쓰는 기기는 앱 하나가 화면을 다 써서 숨김만 본다
const read = (): Rest => (document.hidden || !isShown ? 'off' : IS_TOUCH || document.hasFocus() ? 'on' : 'away')
function update() {
  const next = read()
  if (next === rest) return
  rest = next
  for (const f of listeners) f(rest)
}

export const restNow = () => rest
export function onRest(f: (rest: Rest) => void): () => void {
  listeners.add(f)
  return () => void listeners.delete(f)
}

const setShown = (v: boolean) => {
  isShown = v
  update()
}
// 화면 속 틀(iframe)을 눌러도 blur가 온다 — 그때 hasFocus는 그대로 참이다
window.addEventListener('blur', () => setTimeout(update))
window.addEventListener('focus', update)
document.addEventListener('visibilitychange', update)
const offShown = window.officeWindow?.onShown(setShown)
void window.officeWindow
  ?.isShown?.()
  .then(setShown)
  .catch(() => {})
update()

// 끝없이 도는 작은 움직임(숨 쉬는 점 등)은 멈춰 둔다. 한 번 나타나는 움직임은 끝까지 간다
const paused = new Set<Animation>()
const pauseEndless = () => {
  for (const a of document.getAnimations()) {
    if (a.playState !== 'running' || a.effect?.getTiming().iterations !== Infinity) continue
    a.pause()
    paused.add(a)
  }
}
const offMotion = onRest((r) => {
  if (r !== 'on') return pauseEndless()
  for (const a of paused) a.play()
  paused.clear()
})
const handleStart = () => rest !== 'on' && pauseEndless()
document.addEventListener('animationstart', handleStart)
if (rest !== 'on') pauseEndless()

/** 그리기 반복. 쉬는 동안은 드물게, 보이지 않으면 아예 부르지 않는다. isFast: 쉬는 중에도 부드럽게 그릴 때, isOff: 이 그림만 가려졌을 때 */
export function drawLoop(draw: (ms: number) => void, { isFast = () => false, isOff = () => false }: { isFast?: () => boolean; isOff?: () => boolean } = {}) {
  let raf = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let isStopped = false
  const clear = () => {
    cancelAnimationFrame(raf)
    clearTimeout(timer)
  }
  const next = () => {
    clear()
    if (isStopped || rest === 'off' || isOff()) return
    const ask = () => (raf = requestAnimationFrame(run))
    if (rest === 'away' && !isFast()) timer = setTimeout(ask, AWAY_GAP_MS)
    else ask()
  }
  const run = (ms: number) => {
    next()
    draw(ms)
  }
  const offRest = onRest(next)
  next()
  return {
    /** 쉬던 그림을 바로 깨운다 (isFast·isOff가 바뀌었을 때) */
    wake: next,
    stop: () => {
      isStopped = true
      clear()
      offRest()
    },
  }
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    offShown?.()
    offMotion()
    document.removeEventListener('animationstart', handleStart)
  })
