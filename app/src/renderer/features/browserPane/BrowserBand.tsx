import { t } from '@shared/i18n'
import { BandMotion } from '@/components/band-motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { browserAsk, isMyTurn, isTalkingWith, openBrowserPane, useBrowserPane } from './browserStore'

// 브라우저 칸이 안 보일 때 본문 맨 위 한 줄: 직접(이 기기든 다른 기기든) 조작 중이거나 로그인·결제 칸에서 기다리면 어느 화면에서나, 그냥 쓰는 중이면 그 직원과 대화할 때만

const TEXT = { mine: 'browserView.myTurn', other: 'browserView.otherTurn', secret: 'browserView.secret', using: 'browserView.using' } as const

export function BrowserBand() {
  const { states, openId, openView } = useBrowserPane()
  const staff = useOffice((s) => s.staff)
  const view = useOffice((s) => s.view)
  const selectedId = useOffice((s) => s.selectedId)
  // 방을 바꾸면 '이 직원과 대화 중'을 다시 본다
  useOffice((s) => s.chatRoom)
  const isShown = (id: string) => id === openId && (view === openView || selectedId === id)
  // 상태를 못 읽는 예전 PC라도 로그인·결제 칸에서 기다리면 띠는 뜬다 (누르면 업데이트 안내)
  const waiting = staff.filter((s) => browserAsk(s) === 'secret' && !states.some((b) => b.staffId === s.id) && !isShown(s.id)).map((s) => ({ s, kind: 'secret' as const }))
  const rows = states.flatMap((b) => {
    const s = staff.find((x) => x.id === b.staffId)
    if (!s || isShown(b.staffId) || b.status !== 'live') return []
    const kind = isMyTurn(b) ? ('mine' as const) : b.owner === 'user' ? ('other' as const) : browserAsk(s) === 'secret' ? ('secret' as const) : isTalkingWith(s.id) && b.tabs.length ? ('using' as const) : null
    return kind ? [{ s, kind }] : []
  }).concat(waiting)
  const row = rows.find((r) => r.kind === 'secret') ?? rows.find((r) => r.kind === 'mine') ?? rows.find((r) => r.kind === 'other') ?? rows[0]
  return (
    <BandMotion>
      {row && (
        <div role="status" className={cn('mx-3 mb-2 flex min-w-0 shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 rounded-(--r-card) px-4 py-2 text-sm leading-5', row.kind === 'secret' ? 'bg-wait-bg' : 'bg-(--sel)')}>
          <span className="min-w-0 flex-1 font-semibold break-keep">{t(TEXT[row.kind], { name: row.s.name })}</span>
          {row.kind === 'mine' && (
            <Button size="sm" variant="secondary" onClick={() => void window.officeBrowser?.give(row.s.id)}>
              {t('browserView.give')}
            </Button>
          )}
          <Button
            size="sm"
            variant={row.kind === 'using' || row.kind === 'other' ? 'secondary' : 'default'}
            onClick={() => {
              openBrowserPane(row.s.id)
              if (row.kind === 'secret') void window.officeBrowser?.take(row.s.id)
            }}
          >
            {t(row.kind === 'secret' ? 'browserView.take' : 'browserView.open')}
          </Button>
        </div>
      )}
    </BandMotion>
  )
}
