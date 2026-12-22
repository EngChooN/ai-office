import type { BrowserInput } from '@shared/browserView'

// 손가락 → 페이지 조작: 톡 = 누르기 · 밀기 = 내려 보기 · 길게 누르고 떼기 = 낱말 고르기 · 길게 누른 채 끌기 = 끌기

const HOLD_MS = 450
const SLOP = 10
const DOUBLE_MS = 350

interface Point {
  clientX: number
  clientY: number
}

export interface TouchTarget {
  /** 그림 안 비율 자리 */
  at(p: Point): { x: number; y: number }
  /** 손가락이 움직인 거리(화면 px)에 곱하면 페이지 거리가 된다 */
  pageScale(): number
  send(input: BrowserInput): void
}

export function createTouch(target: TouchTarget) {
  let mode: 'none' | 'tap' | 'scroll' | 'hold' | 'drag' = 'none'
  let start: Point = { clientX: 0, clientY: 0 }
  let last = start
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastTap = { at: 0, clientX: 0, clientY: 0 }

  const far = (a: Point, b: Point) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) > SLOP
  const mouse = (type: 'move' | 'down' | 'up', p: Point, clicks = 1) => target.send({ kind: 'mouse', type, ...target.at(p), button: type === 'move' && mode !== 'drag' ? 'none' : 'left', buttons: type === 'down' || mode === 'drag' ? 1 : 0, clicks: type === 'move' ? 0 : clicks, modifiers: 0 })
  const click = (p: Point, clicks: number) => {
    mouse('down', p, clicks)
    mouse('up', p, clicks)
  }

  return {
    down(p: Point) {
      if (mode !== 'none') return
      mode = 'tap'
      start = last = { clientX: p.clientX, clientY: p.clientY }
      timer = setTimeout(() => (mode = 'hold'), HOLD_MS)
    },
    move(p: Point) {
      if (mode === 'none') return
      if (mode === 'tap' && far(p, start)) {
        clearTimeout(timer)
        mode = 'scroll'
      } else if (mode === 'hold' && far(p, start)) {
        mode = 'drag'
        mouse('move', start)
        mouse('down', start)
      }
      if (mode === 'scroll') {
        const k = target.pageScale()
        target.send({ kind: 'wheel', ...target.at(start), dx: (last.clientX - p.clientX) * k, dy: (last.clientY - p.clientY) * k, modifiers: 0 })
      } else if (mode === 'drag') mouse('move', p)
      last = { clientX: p.clientX, clientY: p.clientY }
    },
    up(p: Point, now: number) {
      clearTimeout(timer)
      const was = mode
      mode = 'none'
      if (was === 'drag') return mouse('up', p)
      if (was !== 'tap' && was !== 'hold') return
      mouse('move', start)
      const isSecond = was === 'tap' && now - lastTap.at < DOUBLE_MS && !far(start, lastTap)
      if (!isSecond) click(start, 1)
      if (isSecond || was === 'hold') click(start, 2)
      lastTap = isSecond ? { at: 0, clientX: 0, clientY: 0 } : { at: now, ...start }
    },
    /** 전화 등으로 손가락이 끊겼다 */
    cancel() {
      clearTimeout(timer)
      if (mode === 'drag') mouse('up', last)
      mode = 'none'
    },
  }
}
