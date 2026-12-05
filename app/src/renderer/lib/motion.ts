// 열고 닫는 움직임 도우미 (29절). 시간·곡선은 index.css '움직임' 절의 변수에 있다 — 여기 숫자는 그 값과 같게 둔다
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { isReducedMotion } from './reducedMotion'

/** index.css --dur-*-out 값(ms). 닫힘 움직임이 끝날 때까지 화면에 남겨 둘 시간 */
export const EXIT_MS = { dialog: 150, sheet: 180, menu: 150, hold: 150, band: 180, list: 220, toast: 180 } as const

/**
 * 열림 값이 false가 되어도 닫힘 움직임 동안 그려 두고 data-state='closed'를 준다 (Radix Presence와 같은 방식).
 * 움직임 줄이기면 바로 지운다. 열려 있는 동안 state='open'
 */
export function useExit(isOpen: boolean, exitMs: number): { isMounted: boolean; state: 'open' | 'closed' } {
  const [isMounted, setIsMounted] = useState(isOpen)
  useEffect(() => {
    if (isOpen) return setIsMounted(true)
    if (isReducedMotion()) return setIsMounted(false)
    const timer = setTimeout(() => setIsMounted(false), exitMs)
    return () => clearTimeout(timer)
  }, [isOpen, exitMs])
  return { isMounted: isOpen || isMounted, state: isOpen ? 'open' : 'closed' }
}

/**
 * 선택 표시 알약(.mo-thumb)을 묶음 바로 아래 고른 칸(aria-selected·aria-pressed=true, aria-current=page) 위치·크기에 맞춘다.
 * 묶음은 position:relative, 칸들은 알약 위에 그려지게 relative여야 한다. 고른 칸이 바뀌면 CSS transition으로 미끄러진다. 처음 한 번은 움직이지 않고 제자리에 놓는다(data-ready 전엔 transition 없음).
 * 그릴 때마다(고른 칸이 바뀌거나 묶음이 숨었다 다시 나올 때) 다시 재고, 묶음·칸 크기가 바뀌어도(글자 수·창 폭) 다시 잰다. 고른 칸이 없으면 숨긴다
 */
export function useSlideThumb(groupRef: RefObject<HTMLElement | null>) {
  const thumbRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const group = groupRef.current
    const thumb = thumbRef.current
    if (!group || !thumb) return
    const place = () => {
      const on = group.querySelector<HTMLElement>(':scope > :is([aria-selected="true"], [aria-pressed="true"], [aria-current="page"])')
      thumb.style.visibility = on ? '' : 'hidden'
      if (!on) return
      thumb.style.translate = `${on.offsetLeft}px ${on.offsetTop}px`
      thumb.style.width = `${on.offsetWidth}px`
      thumb.style.height = `${on.offsetHeight}px`
    }
    place()
    const frame = requestAnimationFrame(() => thumb.setAttribute('data-ready', ''))
    const ro = new ResizeObserver(place)
    ro.observe(group)
    for (const child of group.children) ro.observe(child)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  })
  return thumbRef
}

/**
 * 값이 있을 때만 그리는 창(`if (!x) return null`, 부모의 `{x && <Dialog open>}`)을 닫힘 움직임 동안 마지막 값으로 그려 둔다.
 * value가 비면 isOpen=false가 되고, 닫힘 시간이 지나면 held도 비어 그때 지운다. 움직임 줄이기면 바로 비운다
 */
export function useHeld<T>(value: T | null | undefined | false, exitMs: number = EXIT_MS.dialog): { held: T | null; isOpen: boolean } {
  const isOpen = value !== null && value !== undefined && value !== false
  const [last, setLast] = useState<T | null>(isOpen ? (value as T) : null)
  if (isOpen && last !== value) setLast(value as T)
  const exit = useExit(isOpen, exitMs)
  return { held: isOpen ? (value as T) : exit.isMounted ? last : null, isOpen }
}
