import { useEffect } from 'react'

/** 화면 높이에서 이 비율 이상을 덮으면 '긴 시트' */
const TALL_RATIO = 0.7

/**
 * 폰 시트(.glass-panel)가 화면을 거의 다 덮으면 data-tall을 붙인다 — 애플처럼 반 높이는 유리, 길어지면 더 불투명 (45절 ④).
 * PC 창은 시트가 아니라 붙이지 않는다. 높이는 열림 움직임(transform)에 흔들리지 않게 offsetHeight로 잰다
 */
export function useTallSheet(el: HTMLElement | null) {
  useEffect(() => {
    if (!el) return
    const check = () => el.toggleAttribute('data-tall', document.documentElement.getAttribute('data-layout') === 'phone' && el.offsetHeight >= window.innerHeight * TALL_RATIO)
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
