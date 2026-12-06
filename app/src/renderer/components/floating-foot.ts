import { createElement, useLayoutEffect, useRef } from 'react'

/**
 * 떠 있는 입력줄 (12-06 7단계 B안: 입력칸 뒤로 대화가 비친다). 입력줄을 대화 목록 위에 겹쳐 두고(.foot-float),
 * 그 높이를 감싼 틀의 --foot-h로 알려 대화 목록이 마지막 글을 입력줄 위까지 올려 보이게 한다
 */
export function useFloatingFoot<T extends HTMLElement = HTMLDivElement>() {
  const boxRef = useRef<HTMLDivElement>(null)
  const footRef = useRef<T>(null)
  const watched = useRef<{ foot: T; ro: ResizeObserver } | null>(null)
  // 입력줄은 탭·불러오기에 따라 나중에 생기거나 바뀔 수 있다 — 그릴 때마다 보고, 바뀐 때만 새로 잰다
  useLayoutEffect(() => {
    const box = boxRef.current
    const foot = footRef.current
    if (watched.current?.foot === foot) return
    watched.current?.ro.disconnect()
    watched.current = null
    if (!box || !foot) return box?.style.setProperty('--foot-h', '0px')
    // 바닥 붙기(stick-to-bottom)가 없는 목록(비서)은 [data-foot-scroll]로 표시 — 맨 아래를 보던 중 입력줄이 커지면(첨부·안내 띠) 마지막 글이 가리지 않게 같이 내린다
    const ro = new ResizeObserver(() => {
      const prev = parseFloat(box.style.getPropertyValue('--foot-h')) || 0
      const list = box.querySelector<HTMLElement>('[data-foot-scroll]')
      const wasAtBottom = list && list.scrollHeight - list.scrollTop - list.clientHeight < 8
      box.style.setProperty('--foot-h', `${foot.offsetHeight}px`)
      if (list && wasAtBottom && foot.offsetHeight > prev) list.scrollTop = list.scrollHeight
    })
    ro.observe(foot)
    box.style.setProperty('--foot-h', `${foot.offsetHeight}px`)
    watched.current = { foot, ro }
  })
  // 끊을 때 기록도 지운다 — 개발 모드(StrictMode)가 붙였다 뗐다 다시 붙일 때 위 효과가 '이미 보는 중'으로 알고 건너뛰면
  // 입력줄이 커져도(대기 카드가 생겨도) --foot-h가 그대로라 마지막 줄이 입력줄 뒤에 깔린다 (12-06 대표 캡처)
  useLayoutEffect(
    () => () => {
      watched.current?.ro.disconnect()
      watched.current = null
    },
    [],
  )
  return { boxRef, footRef }
}

/** 대화 목록 맨 끝 빈 칸 — 떠 있는 입력줄 높이만큼. 안쪽 여백(padding)이 아니라 칸이라 목록 크기가 바뀐 것으로 잡혀 바닥 붙기(stick-to-bottom)가 따라온다 */
export const FootSpacer = () => createElement('div', { 'aria-hidden': true, className: 'shrink-0', style: { height: 'var(--foot-h, 0px)', marginTop: '-14px' } })
