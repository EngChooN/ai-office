import { useEffect } from 'react'

/** 화면 높이에서 이 비율 이상을 덮으면 '긴 시트' */
const TALL_RATIO = 0.7

/**
 * 판 높이가 limit 이상이면 data-tall을 붙이고 아니면 뗀다.
 * 시트는 떠 있는 판보다 넓어 같은 내용도 더 낮다 — 시트 높이만 보고 떼면 떠 있는 판이 다시 기준을 넘어 두 모양이 매 프레임 번갈아 나온다.
 * 그래서 시트가 기준보다 낮아지면 잠깐 떼어 떠 있는 판 높이로 정한다. 같은 순간에 다시 붙이므로 화면에는 그려지지 않는다
 */
export function markTall(el: Pick<HTMLElement, 'offsetHeight' | 'hasAttribute' | 'removeAttribute' | 'toggleAttribute'>, limit: number) {
  let isTall = el.offsetHeight >= limit
  if (!isTall && el.hasAttribute('data-tall')) {
    el.removeAttribute('data-tall')
    isTall = el.offsetHeight >= limit
  }
  el.toggleAttribute('data-tall', isTall)
}

/**
 * 폰 시트(.glass-panel)가 화면을 거의 다 덮으면 data-tall을 붙인다 — 애플처럼 반 높이는 유리, 길어지면 더 불투명 (45절 ④).
 * PC 창은 시트가 아니라 붙이지 않는다. 높이는 열림 움직임(transform)에 흔들리지 않게 offsetHeight로 잰다
 */
export function useTallSheet(el: HTMLElement | null) {
  useEffect(() => {
    if (!el) return
    const check = () => {
      if (document.documentElement.getAttribute('data-layout') === 'phone') markTall(el, window.innerHeight * TALL_RATIO)
      else el.removeAttribute('data-tall')
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    window.addEventListener('resize', check)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', check)
    }
  }, [el])
}
