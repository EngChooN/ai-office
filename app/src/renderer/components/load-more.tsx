import { useEffect, useEffectEvent, useRef } from 'react'

/**
 * 긴 목록 끝에 두는 보이지 않는 표시: 바닥에서 600px 안으로 들어오면 onMore를 부른다 ('더 보기' 단추 대신).
 * left = 아직 안 그린 수 — 0이면 그리지 않고, 한 묶음 붙은 뒤에도 바닥이 가까우면 다시 부른다. 화면 틀(Page) 스크롤 기준
 */
export function LoadMore({ left, onMore }: { left: number; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const more = useEffectEvent(onMore)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver((list) => list.some((e) => e.isIntersecting) && more(), { root: el.closest('[data-page-scroll]'), rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [left])
  return left > 0 ? <div ref={ref} aria-hidden className="h-px" /> : null
}
