import { useCallback, useEffect, useState, type RefObject } from 'react'
import { mergeLogs, mergeRecent, RECORD_PAGE, type LoadedRecord } from '@shared/recordLogs'
import type { DailyRecord, LogEntry } from '@shared/types'
import { everyWhileShown } from '@/lib/visibleInterval'
import { useLoadOlderOnTop, type OlderState } from '@/components/useLoadOlderOnTop'

export type { OlderState }

const EXTERNAL_REFRESH_MS = 5000

type Loaded = LoadedRecord

/**
 * 업무 패널 기록: 처음엔 날짜와 상관없이 최근 기록을, 위로 올리면 이전 기록을 이어 붙인다 (위로 올리면 불러오기·자리 유지·덜 찼으면 더는 useLoadOlderOnTop).
 * 다시 읽어도(외부 직원 5초마다, 고용 직원은 턴이 끝날 때) 이미 불러온 이전 기록은 그대로 두고 새 줄만 합친다.
 * 오늘 사용량(usage)은 기록과 따로 오늘 0시부터 센다
 */
export function useStaffRecord(staffId: string, isHired: boolean, costUsd: number, scrollRef: RefObject<HTMLElement | null>) {
  const [usage, setUsage] = useState<DailyRecord | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  /** 첫 기록을 받지 못했다 (아직 아무것도 불러오지 못한 채) — '다시 불러오기'로 retry를 올린다 */
  const [isFirstFailed, setIsFirstFailed] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let isLive = true
    setIsFirstFailed(false)
    const load = () =>
      void window.office.getRecord(staffId).then(
        (r) => {
          if (!isLive) return
          setUsage(r)
          setLoaded((prev) => mergeRecent(prev, { logs: r.logs, hasMore: r.hasMore ?? false }))
        },
        () => {
          // 이미 보이는 기록이 있으면 그대로 둔다 (화면에는 기록이 없을 때만 실패로 보인다)
          if (isLive) setIsFirstFailed(true)
        },
      )
    load()
    // 앱 창을 숨기거나 최소화한 동안은 쉬고, 다시 보이면 바로 한 번 읽는다
    const stop = isHired ? undefined : everyWhileShown(load, EXTERNAL_REFRESH_MS, window.officeWindow?.onShown)
    return () => {
      isLive = false
      stop?.()
    }
    // 고용 직원은 턴이 끝나 비용이 바뀔 때마다 오늘 사용량을 다시 읽는다 (새 기록은 실시간 줄로 붙는다)
  }, [staffId, isHired, costUsd, retry])

  // 맨 위 글보다 앞선 기록 한 묶음 — 붙이기 직전 keepPlace()로 보던 자리를 지킨다
  const load = useCallback(
    async (keepPlace: () => void) => {
      const first = loaded?.logs[0]
      if (!first) return
      const page = await window.office.getRecordBefore(staffId, first.id, RECORD_PAGE)
      keepPlace()
      setLoaded((prev) => (prev ? { logs: mergeLogs(prev.logs, page.logs), hasMore: page.hasMore } : prev))
    },
    [staffId, loaded],
  )
  const hasMore = loaded?.hasMore ?? false
  const { state: older, loadOlder, maybeLoadOlder } = useLoadOlderOnTop(scrollRef, { hasMore, load })

  const reload = useCallback(() => setRetry((n) => n + 1), [])
  return { usage, logs: loaded?.logs, hasMore, older, loadOlder, maybeLoadOlder, isFirstFailed: isFirstFailed && !loaded, reload }
}
