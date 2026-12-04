import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { mergeLogs, mergeRecent, RECORD_PAGE, type LoadedRecord } from '@shared/recordLogs'
import type { DailyRecord, LogEntry } from '@shared/types'
import { everyWhileShown } from '@/lib/visibleInterval'

const EXTERNAL_REFRESH_MS = 5000
/** 맨 위에서 이만큼 안으로 올라오면 이전 기록을 미리 불러온다 */
const LOAD_OLDER_PX = 400

type Loaded = LoadedRecord
export type OlderState = 'idle' | 'loading' | 'error'

/**
 * 업무 패널 기록: 처음엔 날짜와 상관없이 최근 기록을, 위로 올리면 이전 기록을 이어 붙인다.
 * 다시 읽어도(외부 직원 5초마다, 고용 직원은 턴이 끝날 때) 이미 불러온 이전 기록은 그대로 두고 새 줄만 합친다.
 * 오늘 사용량(usage)은 기록과 따로 오늘 0시부터 센다
 */
export function useStaffRecord(staffId: string, isHired: boolean, costUsd: number, scrollRef: RefObject<HTMLElement | null>) {
  const [usage, setUsage] = useState<DailyRecord | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [older, setOlder] = useState<OlderState>('idle')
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

  // 이전 기록을 앞에 붙이기 직전의 스크롤 위치 — 붙인 뒤 늘어난 높이만큼 내려 보던 줄을 제자리에 둔다
  const anchorRef = useRef<{ height: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = scrollRef.current
    const anchor = anchorRef.current
    if (!el || !anchor) return
    anchorRef.current = null
    el.scrollTop = anchor.top + (el.scrollHeight - anchor.height)
  })

  const busyRef = useRef(false)
  const loadOlder = useCallback(async () => {
    const first = loaded?.logs[0]
    if (!first || !loaded.hasMore || busyRef.current) return
    busyRef.current = true
    setOlder('loading')
    try {
      const page = await window.office.getRecordBefore(staffId, first.id, RECORD_PAGE)
      const el = scrollRef.current
      if (el) anchorRef.current = { height: el.scrollHeight, top: el.scrollTop }
      setLoaded((prev) => (prev ? { logs: mergeLogs(prev.logs, page.logs), hasMore: page.hasMore } : prev))
      setOlder('idle')
    } catch {
      setOlder('error')
    } finally {
      busyRef.current = false
    }
  }, [staffId, loaded, scrollRef])

  /** 맨 위 가까이면 이전 기록을 부른다 (스크롤할 때·불러온 뒤에도 화면이 덜 찼을 때) */
  const maybeLoadOlder = useCallback(() => {
    const el = scrollRef.current
    if (el && el.scrollTop < LOAD_OLDER_PX && older === 'idle') void loadOlder()
  }, [scrollRef, older, loadOlder])

  const reload = useCallback(() => setRetry((n) => n + 1), [])
  return { usage, logs: loaded?.logs, hasMore: loaded?.hasMore ?? false, older, loadOlder, maybeLoadOlder, isFirstFailed: isFirstFailed && !loaded, reload }
}
