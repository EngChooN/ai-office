// 열고 닫는 움직임 도우미 (29절). 시간·곡선은 index.css '움직임' 절의 변수에 있다 — 여기 숫자는 그 값과 같게 둔다
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { isReducedMotion } from './reducedMotion'

/** index.css --dur-*-out 값(ms). 닫힘 움직임이 끝날 때까지 화면에 남겨 둘 시간 */
export const EXIT_MS = { dialog: 150, sheet: 180, menu: 150, hold: 150, band: 180, list: 220, toast: 180, island: 280 } as const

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

type ThumbRect = { x: number; y: number; w: number; h: number; at: number }
/** 화면을 바꾸면 탭 줄이 새로 그려지는 곳(PC 페이지 머리 탭, 누르면 다른 화면으로 가는 탭 — 단체방/빠른 대화 등) — 직전 알약 자리를 기억해 두었다가 거기서 출발한다 */
const lastThumb = new Map<string, ThumbRect>()
const THUMB_MEMORY_MS = 1500

/**
 * 선택 표시 알약(.mo-thumb)을 묶음 바로 아래 고른 칸(aria-selected·aria-pressed=true, aria-current=page) 위치·크기에 맞춘다.
 * 묶음은 position:relative, 칸들은 알약 위에 그려지게 relative여야 한다. 고른 칸이 바뀌면 CSS transition으로 미끄러진다.
 * 처음 한 번은 움직이지 않고 제자리에 놓는다(data-ready 전엔 transition 없음) — memoryKey가 있고 같은 줄이 방금 전에 있었으면 그 자리에서 미끄러져 온다.
 * 그릴 때마다(고른 칸이 바뀌거나 묶음이 숨었다 다시 나올 때) 다시 재고, 묶음·칸 크기가 바뀌어도(글자 수·창 폭) 다시 잰다. 고른 칸이 없으면 숨긴다
 */
export function useSlideThumb(groupRef: RefObject<HTMLElement | null>, memoryKey?: string) {
  const thumbRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const group = groupRef.current
    const thumb = thumbRef.current
    if (!group || !thumb) return
    const measure = () => {
      const on = group.querySelector<HTMLElement>(':scope > :is([aria-selected="true"], [aria-pressed="true"], [aria-current="page"])')
      return on && { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight, at: Date.now() }
    }
    const apply = (r: ThumbRect) => {
      thumb.style.translate = `${r.x}px ${r.y}px`
      thumb.style.width = `${r.w}px`
      thumb.style.height = `${r.h}px`
    }
    const place = () => {
      const r = measure()
      thumb.style.visibility = r ? '' : 'hidden'
      if (!r) return
      apply(r)
      if (memoryKey) lastThumb.set(memoryKey, r)
    }
    let frame = 0
    if (thumb.hasAttribute('data-ready')) place()
    else {
      const from = memoryKey ? lastThumb.get(memoryKey) : undefined
      if (from && Date.now() - from.at < THUMB_MEMORY_MS && measure()) {
        // 기억한 자리를 먼저 스타일에 확정한 뒤(offsetWidth로 계산시킴) transition을 켜고 제자리로 — 여기서 미끄러진다.
        // 다음 그림까지 미루면 ResizeObserver 첫 호출이 transition 없이 제자리로 옮겨 버린다
        apply(from)
        void thumb.offsetWidth
        thumb.setAttribute('data-ready', '')
        place()
      } else {
        place()
        // 처음 놓을 때는 움직이지 않고, 다음 그림부터 transition을 켠다
        frame = requestAnimationFrame(() => thumb.setAttribute('data-ready', ''))
      }
    }
    const ro = new ResizeObserver(place)
    ro.observe(group)
    for (const child of group.children) ro.observe(child)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      // 다른 화면으로 넘어가며 줄이 사라지는 순간을 시각으로 적는다 — 오래 머문 뒤 눌러도 새 화면 줄이 이 자리에서 미끄러져 온다 (111절)
      const last = memoryKey ? lastThumb.get(memoryKey) : undefined
      if (last) last.at = Date.now()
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

/**
 * 숫자 배지가 바뀔 때 살짝 커졌다 돌아오게 (29절 15번, index.css .mo-count). 처음 그릴 때는 가만히 둔다.
 * 돌려준 key·className을 배지에 그대로 단다 — key가 바뀌어 다시 그려지면 움직임이 다시 시작된다
 */
export function useBump(value: unknown): { key: number; className: string | undefined } {
  const [bump, setBump] = useState({ value, n: 0 })
  if (!Object.is(bump.value, value)) setBump({ value, n: bump.n + 1 })
  return { key: bump.n, className: bump.n > 0 ? 'mo-count' : undefined }
}
