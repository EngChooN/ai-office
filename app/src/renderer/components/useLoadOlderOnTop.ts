import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** 가장자리에서 이만큼 안으로 들어오면 미리 불러온다 */
const LOAD_PX = 400

export type OlderState = 'idle' | 'loading' | 'error'

/**
 * 목록 가장자리에 닿으면 더 불러오기 — 직원 패널 기록(useStaffRecord)의 방식을 공용으로 뺀 것.
 * - 스크롤 상자(scrollRef)의 onScroll에 maybeLoadOlder를 걸면 맨 위(edge='top') 400px 안에서 load를 부른다. 최신이 위인 목록은 edge='bottom'으로 바닥 감지
 * - load(keepPlace): 받아온 것을 붙이기 직전에 keepPlace()를 부르면, 붙인 뒤 늘어난 높이만큼 내려 보던 줄을 제자리에 둔다 (위에 붙일 때만 — 바닥 감지에선 아무것도 안 한다)
 * - 불러온 뒤에도 화면이 덜 찼으면(여전히 가장자리 안이면) 한 묶음 더 부른다. contentKey가 바뀔 때(필터 등)도 다시 본다
 * - 실패하면 'error'로 멈추고(자동 재시도 없음) loadOlder로 다시 시도한다. isActive=false면 자동으로 부르지 않는다(한 칸 배치의 페이지 스크롤 등)
 */
export function useLoadOlderOnTop(
  scrollRef: RefObject<HTMLElement | null>,
  { hasMore, load, edge = 'top', contentKey, isActive = true }: { hasMore: boolean; load: (keepPlace: () => void) => Promise<void>; edge?: 'top' | 'bottom'; contentKey?: unknown; isActive?: boolean },
) {
  const [state, setState] = useState<OlderState>('idle')
  const busyRef = useRef(false)

  // 이전 것을 앞에 붙이기 직전의 스크롤 위치 — 붙인 뒤 늘어난 높이만큼 내려 보던 줄을 제자리에 둔다
  const anchorRef = useRef<{ height: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = scrollRef.current
    const anchor = anchorRef.current
    if (!el || !anchor) return
    anchorRef.current = null
    el.scrollTop = anchor.top + (el.scrollHeight - anchor.height)
  })
  const keepPlace = useCallback(() => {
    const el = scrollRef.current
    if (el && edge === 'top') anchorRef.current = { height: el.scrollHeight, top: el.scrollTop }
  }, [scrollRef, edge])

  const loadOlder = useCallback(async () => {
    if (!hasMore || busyRef.current) return
    busyRef.current = true
    setState('loading')
    try {
      await load(keepPlace)
      setState('idle')
    } catch {
      setState('error')
    } finally {
      busyRef.current = false
    }
  }, [hasMore, load, keepPlace])

  /** 가장자리 가까이면 부른다 (스크롤할 때·불러온 뒤에도 화면이 덜 찼을 때) */
  const maybeLoadOlder = useCallback(() => {
    const el = scrollRef.current
    if (!el || !isActive || state !== 'idle') return
    const isNear = edge === 'top' ? el.scrollTop < LOAD_PX : el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_PX
    if (isNear) void loadOlder()
  }, [scrollRef, isActive, state, edge, loadOlder])

  // 처음·불러온 뒤·내용이 바뀐 뒤: 아직 가장자리 안이면 한 묶음 더
  useEffect(() => {
    maybeLoadOlder()
  }, [maybeLoadOlder, contentKey])

  return { state, loadOlder, maybeLoadOlder }
}
