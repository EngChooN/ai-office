import { useEffect, useRef } from 'react'

/** 이만큼(px) 내리거나 이 속도(px/ms)보다 빨리 놓으면 닫는다 — 아니면 제자리로 */
const CLOSE_DY = 120
const CLOSE_SPEED = 0.5
/** 살짝 누른 건 탭 — 이만큼 넘게 내려야 끌기 */
const START_DY = 6
const NOT_DRAG = 'button, a, input, textarea, select, label, [role="button"], [role="slider"], [contenteditable="true"]'

const isPhone = () => document.documentElement.getAttribute('data-layout') === 'phone'

/**
 * 손잡이가 보이는 폰 시트면 data-sheet를 붙인다 — index.css가 ✕를 숨기고 머리 끌기를 켠다.
 * 떠 있는 짧은 판·전체 화면 판은 손잡이([data-grabber])가 숨어 있어 시트가 아니다. 판 높이(data-tall)가 바뀌면 다시 잰다
 */
export function useSheetMark(el: HTMLElement | null) {
  useEffect(() => {
    if (!el) return
    const mark = () => {
      const grabber = el.querySelector<HTMLElement>(':scope > [data-grabber]')
      el.toggleAttribute('data-sheet', isPhone() && !!grabber && getComputedStyle(grabber).display !== 'none')
    }
    mark()
    const ro = new ResizeObserver(mark)
    ro.observe(el)
    const mo = new MutationObserver(mark)
    mo.observe(el, { attributes: true, attributeFilter: ['data-tall'] })
    window.addEventListener('resize', mark)
    return () => {
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener('resize', mark)
    }
  }, [el])
}

/**
 * 폰 시트: 손잡이([data-grabber])·머리([data-sheet-drag])를 끌어 내리면 닫는다 (애플 시트처럼, 12-10 폰 피드백 4번).
 * 판은 손가락을 따라 내려가고, 놓을 때 멀리·빨리 내렸으면 onClose, 아니면 제자리로 돌아온다.
 * 판 안이 스크롤돼 있으면 끌지 않는다. 시트인지는 isSheet로 (기본: 창의 data-sheet)
 */
export function useSheetDrag(el: HTMLElement | null, onClose: () => void, isSheet: (el: HTMLElement) => boolean = (node) => node.hasAttribute('data-sheet')) {
  const closeRef = useRef(onClose)
  const sheetRef = useRef(isSheet)
  closeRef.current = onClose
  sheetRef.current = isSheet
  useEffect(() => {
    if (!el) return
    let drag: { id: number; y0: number; dy: number; last: { y: number; at: number }[]; isMoving: boolean } | null = null
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !isPhone() || !sheetRef.current(el) || el.scrollTop > 0) return
      const target = e.target as Element
      if (!target.closest('[data-grabber], [data-sheet-drag]') || target.closest(NOT_DRAG)) return
      drag = { id: e.pointerId, y0: e.clientY, dy: 0, last: [{ y: e.clientY, at: e.timeStamp }], isMoving: false }
    }
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      drag.dy = Math.max(0, e.clientY - drag.y0)
      drag.last = [...drag.last.filter((p) => e.timeStamp - p.at < 100), { y: e.clientY, at: e.timeStamp }]
      if (!drag.isMoving && drag.dy < START_DY) return
      if (!drag.isMoving) {
        drag.isMoving = true
        el.setPointerCapture(e.pointerId)
        el.style.transition = 'none'
      }
      el.style.transform = `translateY(${drag.dy}px)`
    }
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const { dy, last, isMoving } = drag
      drag = null
      if (!isMoving) return
      const first = last[0]
      const speed = first && e.timeStamp > first.at ? (e.clientY - first.y) / (e.timeStamp - first.at) : 0
      if (e.type === 'pointerup' && (dy > CLOSE_DY || speed > CLOSE_SPEED)) {
        // 닫힘 움직임(mo-up-out)은 끈 자리(transform)에서 이어서 내려간다
        el.style.transition = ''
        closeRef.current()
        return
      }
      el.style.transition = 'transform 200ms var(--ease-out)'
      el.style.transform = ''
      window.setTimeout(() => (el.style.transition = ''), 220)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
  }, [el])
}
