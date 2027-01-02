// 비서가 말을 거는 카드의 자리: 사무실은 아래 메뉴의 비서 단추 위, 휴대폰은 아래 탭 위, 그 밖(업무 모드)은 화면 아래 가운데.
// 카드는 fixed + -translate-x-1/2 (먼저 묻는 카드 life/CareCards.tsx · 새 기능 안내 NewsTour.tsx)
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

const EDGE_GAP = 16
const PHONE_GAP = 10
/** 아래 메뉴에 마우스를 올리면 뜨는 이름표가 카드 단추를 가리지 않게 */
const DOCK_GAP = 48
/** 메뉴 크기가 바뀌거나 늦게 그려져도 따라간다 */
const FOLLOW_MS = 300

function seat(w: number): { x: number; bottom: number } {
  const [vw, vh] = [window.innerWidth, window.innerHeight]
  const phone = document.querySelector<HTMLElement>('main.phone-main')
  if (phone) return { x: vw / 2, bottom: vh - phone.getBoundingClientRect().bottom + Math.max(PHONE_GAP, parseFloat(getComputedStyle(phone).getPropertyValue('--phone-foot')) || 0) }
  const icon = document.querySelector('[data-tour="office-dock"] [data-tour="nav-secretary"]')?.getBoundingClientRect()
  if (!icon?.width) return { x: vw / 2, bottom: EDGE_GAP * 2 }
  return { x: Math.max(EDGE_GAP + w / 2, Math.min(vw - EDGE_GAP - w / 2, icon.left + icon.width / 2)), bottom: vh - icon.top + DOCK_GAP }
}

export function useSecretarySeat(isOn: boolean) {
  const box = useRef<HTMLElement>(null)
  const [at, setAt] = useState<{ x: number; bottom: number } | null>(null)
  useLayoutEffect(() => {
    if (!isOn) return
    const place = () => {
      const next = seat(box.current?.offsetWidth ?? 360)
      setAt((prev) => (prev?.x === next.x && prev.bottom === next.bottom ? prev : next))
    }
    place()
    const timer = window.setInterval(place, FOLLOW_MS)
    window.addEventListener('resize', place)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('resize', place)
    }
  }, [isOn])
  const style: CSSProperties = at ? { left: at.x, bottom: at.bottom } : { visibility: 'hidden' }
  return { box, style }
}
