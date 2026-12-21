import { useEffect, useState } from 'react'
import { MoonIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useMobileUi } from '@/mobile/ui'
import { fmtDate, t } from '@shared/i18n'
import { quietHhmm, quietWaiting, syncTone } from '@shared/phoneSync'

/** 폰 앱 안에서만 (PC 창을 좁혀 폰 모양이 돼도 그리지 않는다 — PC는 늘 PC와 붙어 있다). 폰 앱의 office는 platform 'android' */
const isPhoneApp = () => typeof window !== 'undefined' && window.office?.platform === 'android'

/** 오늘이면 '14:10', 하루가 지났으면 날짜까지 */
function syncTime(at: number, now: number): string {
  const isToday = new Date(at).toDateString() === new Date(now).toDateString()
  return isToday ? fmtDate(at, { hour: '2-digit', minute: '2-digit', hour12: false }) : fmtDate(at, { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
}

/**
 * 폰 첫 화면 '마지막 확인 · 새로고침' 줄 + 알림 받지 않는 시간 동안 기다리는 일 (시안 12개 6번 폰).
 * 오래됨(30분)·실패는 색으로, 실패해도 마지막으로 받은 시각은 남긴다. 쉬는 시간이 꺼져 있으면 아래 줄은 없다
 */
export function PhoneSyncRow() {
  const lastSyncAt = useMobileUi((s) => s.lastSyncAt)
  const isFailed = useMobileUi((s) => s.isSyncFailed)
  const connection = useMobileUi((s) => s.connection)
  const wasOpen = useMobileUi((s) => s.wasOpen)
  const quiet = useMobileUi((s) => s.quiet)
  const staff = useOffice((s) => s.staff)
  const [isBusy, setIsBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  if (!isPhoneApp()) return null

  const tone = syncTone({ lastSyncAt, now, isFailed, isConnected: connection === 'open' || !wasOpen })
  const time = lastSyncAt != null ? syncTime(lastSyncAt, now) : ''
  const text =
    tone === 'first' ? t('phoneSync.first') : tone === 'fail' ? (time ? t('phoneSync.fail', { time }) : t('phoneSync.failNever')) : t(tone === 'old' ? 'phoneSync.old' : 'phoneSync.last', { time })
  const refresh = async () => {
    setIsBusy(true)
    try {
      const snap = await window.office.snapshot()
      useOffice.getState().setSnapshot(snap)
      useMobileUi.setState({ lastSyncAt: Date.now(), isSyncFailed: false })
    } catch {
      useMobileUi.setState({ isSyncFailed: true })
    } finally {
      setIsBusy(false)
      setNow(Date.now())
    }
  }
  const waiting = quietWaiting(
    quiet,
    now,
    staff.flatMap((s) => s.approvals.map((a) => a.createdAt)),
  )
  return (
    <div className="phone:flex hidden flex-col gap-2">
      <div
        role="status"
        className={cn(
          'flex min-h-14 items-center gap-2 rounded-(--r-card) py-1.5 pr-1.5 pl-4',
          tone === 'fail' ? 'bg-(--err-bg) text-(--err)' : tone === 'old' ? 'bg-wait-bg text-wait' : 'text-muted-foreground bg-(--fill)',
        )}
      >
        <span className="min-w-0 flex-1 text-sm leading-5 [word-break:keep-all]">{text}</span>
        <Button variant="ghost" className="bg-(--surface) min-h-11 shrink-0 rounded-full px-4" disabled={isBusy} aria-busy={isBusy || undefined} onClick={() => void refresh()}>
          {isBusy ? <RotateCwIcon className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
          {isBusy ? t('phoneSync.refreshing') : t('phoneSync.refresh')}
        </Button>
      </div>
      {waiting && quiet && (
        <div className="text-primary flex flex-col gap-0.5 rounded-(--r-card) bg-(--sel) px-4 py-3">
          <b className="inline-flex items-center gap-1.5 text-base leading-6 font-semibold">
            <MoonIcon aria-hidden className="size-4" /> {t('phoneQuiet.title', { n: waiting.count })}
          </b>
          <span className="text-sm leading-5 [word-break:keep-all]">{t(waiting.isNow ? 'phoneQuiet.now' : 'phoneQuiet.was', { start: quietHhmm(quiet.startMin), end: quietHhmm(quiet.endMin) })}</span>
        </div>
      )}
    </div>
  )
}
