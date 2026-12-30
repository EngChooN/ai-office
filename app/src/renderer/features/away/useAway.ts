// 자리를 비웠다 돌아온 순간을 안다: 마지막으로 만진 때를 1분에 한 번 적어 두고, 오래 비었다가 다시 만지면 그 사이를 보고한다
import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { awayReport, awaySpan, type AwayReport, type AwaySpan } from '@shared/awayReport'
import { pendingQueue } from '@shared/todayQueue'
import { isTutorialRunning } from '@shared/tutorial'
import { useOffice } from '@/store'

const KEY = 'office:lastTouch'
const SAVE_MS = 60_000

interface AwayState {
  span: AwaySpan | null
  isOpen: boolean
}
export const useAwayUi = create<AwayState>(() => ({ span: null, isOpen: false }))
export const openAway = () => useAwayUi.setState({ isOpen: true })
export const closeAway = () => useAwayUi.setState({ isOpen: false, span: null })

const readLast = () => {
  try {
    return Number(localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}
let last = readLast()
let savedAt = 0

function touch() {
  if (document.visibilityState !== 'visible') return
  const now = Date.now()
  const span = awaySpan(last, now)
  last = now
  if (span) useAwayUi.setState({ span })
  if (now - savedAt < SAVE_MS && !span) return
  savedAt = now
  try {
    localStorage.setItem(KEY, String(now))
  } catch {
    // 저장이 막힌 창에서는 켜 둔 동안만 안다
  }
}

/** 앱에 한 번만 붙인다 */
export function useAwayWatch() {
  useEffect(() => {
    touch()
    const names = ['pointerdown', 'pointermove', 'keydown', 'focus'] as const
    for (const n of names) window.addEventListener(n, touch, { passive: true, capture: true })
    document.addEventListener('visibilitychange', touch)
    return () => {
      for (const n of names) window.removeEventListener(n, touch, { capture: true })
      document.removeEventListener('visibilitychange', touch)
    }
  }, [])
}

/** 보여 줄 보고. 비운 적이 없거나, 그동안 아무 일도 없었거나, 연습 중이면 null */
export function useAwayReport(): (AwayReport & { span: AwaySpan }) | null {
  const span = useAwayUi((s) => s.span)
  const isReady = useOffice((s) => s.isLoaded && !isTutorialRunning(s.tutorial))
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  return useMemo(() => {
    const report = span && isReady && awayReport(span, tasks, pendingQueue({ staff, tasks, runs, meetings }))
    return report ? { ...report, span: span! } : null
  }, [span, isReady, staff, tasks, runs, meetings])
}
