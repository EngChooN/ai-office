import { isRoomBrowser } from '@shared/browserView'
import { t } from '@shared/i18n'
import { BandMotion } from '@/components/band-motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { useOffice } from '@/store'
import { browserOwner, OwnerBadge, OwnerIcon } from './BrowserOwner'
import { browserAsk, closeRoomBrowser, isInRoomOf, isMyTurn, isTalkingWith, openBrowserPane, useBrowserPane } from './browserStore'

// 브라우저 칸이 안 보일 때 본문 맨 위 한 줄: 직접(이 기기든 다른 기기든) 조작 중이거나 로그인·결제 칸에서 기다리면 어느 화면에서나, 그냥 쓰는 중이면 그 직원과 대화할 때만.
// 앞에 얼굴·방 표시와 '직원 브라우저'·'방 브라우저'를 붙여 어느 쪽인지 가른다. 방 브라우저는 그 방 안에서는 입력칸 위 표시(RoomScreenBar)가 대신한다

const TEXT = { mine: 'browserView.myTurn', other: 'browserView.otherTurn', secret: 'browserView.secret', using: 'browserView.using' } as const
const ROOM_TEXT = { mine: 'browserView.room.bandMine', free: 'browserView.room.bandMine', other: 'browserView.room.bandOther', turn: 'browserView.room.bandTurn', waiting: 'browserView.room.bandWaiting', secret: 'browserView.secret' } as const

/** staff: 방 브라우저에서 차례이거나 맨 앞에서 기다리는 직원 이름 */
type Row = { id: string; kind: keyof typeof TEXT | keyof typeof ROOM_TEXT; staff?: string }

export function BrowserBand() {
  const { states, openId, openView } = useBrowserPane()
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  const { staff } = office
  const view = useOffice((s) => s.view)
  const selectedId = useOffice((s) => s.selectedId)
  // 방을 바꾸면 '이 직원과 대화 중'을 다시 본다
  const chatRoom = useOffice((s) => s.chatRoom)
  const isShown = (id: string) => id === openId && (view === openView || selectedId === id)
  const nameOf = (id: string | null | undefined) => staff.find((s) => s.id === id)?.name ?? ''
  // 방 브라우저 차례인 직원의 결재는 그 방 브라우저 일이다
  const isInRoom = (id: string) => states.some((b) => b.turn === id)
  // 상태를 못 읽는 예전 PC라도 로그인·결제 칸에서 기다리면 띠는 뜬다 (누르면 업데이트 안내)
  const waiting = (window.officeBrowser?.isRoomsOnly ? [] : staff).filter((s) => browserAsk(s) === 'secret' && !isInRoom(s.id) && !states.some((b) => b.staffId === s.id) && !isShown(s.id)).map((s): Row => ({ id: s.id, kind: 'secret' }))
  const rows = states.flatMap((b): Row[] => {
    if (isRoomBrowser(b.staffId)) {
      if (b.status !== 'live' || !b.isOpen || isInRoomOf(b.staffId, { view, chatRoom })) return []
      if (b.owner === 'user') return [isMyTurn(b) ? (b.waiting.length ? { id: b.staffId, kind: 'waiting', staff: nameOf(b.waiting[0]) } : { id: b.staffId, kind: 'mine' }) : { id: b.staffId, kind: 'other' }]
      if (!b.turn) return [{ id: b.staffId, kind: 'free' }]
      return [{ id: b.staffId, kind: browserAsk(staff.find((s) => s.id === b.turn)) === 'secret' ? 'secret' : 'turn', staff: nameOf(b.turn) }]
    }
    const s = staff.find((x) => x.id === b.staffId)
    if (!s || isShown(b.staffId) || b.status !== 'live') return []
    const kind = isMyTurn(b) ? 'mine' : b.owner === 'user' ? 'other' : isInRoom(s.id) ? null : browserAsk(s) === 'secret' ? 'secret' : isTalkingWith(s.id) && b.tabs.length ? 'using' : null
    return kind ? [{ id: s.id, kind }] : []
  }).concat(waiting)
  const row = rows.find((r) => r.kind === 'secret' || r.kind === 'waiting') ?? rows.find((r) => r.kind === 'mine') ?? rows.find((r) => r.kind === 'other') ?? rows[0]
  const owner = row && browserOwner(row.id, office)
  const text = row && owner && (owner.kind === 'room' ? ROOM_TEXT : TEXT)[row.kind as 'mine']
  return (
    <BandMotion>
      {row && owner && text && (
        <div role="status" className={cn('mx-3 mb-2 flex min-w-0 shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 rounded-(--r-card) px-4 py-2 text-sm leading-5', row.kind === 'secret' || row.kind === 'waiting' ? 'bg-wait-bg' : 'bg-(--sel)')}>
          <OwnerIcon owner={owner} />
          <OwnerBadge id={row.id} />
          <span className="min-w-0 flex-[1_1_150px] font-semibold break-keep [overflow-wrap:anywhere]">{t(text, { name: row.kind === 'secret' && row.staff ? row.staff : owner.name, staff: row.staff ?? '' })}</span>
          {row.kind === 'waiting' && (
            <Button size="sm" onClick={() => void window.officeBrowser?.give(row.id)}>
              {t('browserView.room.handOver')}
            </Button>
          )}
          {(row.kind === 'mine' || row.kind === 'free') && (
            <Button size="sm" variant="secondary" onClick={() => void (owner.kind === 'room' ? closeRoomBrowser(row.id) : window.officeBrowser?.give(row.id))}>
              {t(owner.kind === 'room' ? 'browserView.room.close' : 'browserView.give')}
            </Button>
          )}
          <Button
            size="sm"
            variant={row.kind === 'mine' || row.kind === 'secret' ? 'default' : 'secondary'}
            onClick={() => {
              openBrowserPane(row.id)
              if (row.kind === 'secret') void window.officeBrowser?.take(row.id)
            }}
          >
            {t(row.kind === 'secret' ? 'browserView.take' : 'browserView.open')}
          </Button>
        </div>
      )}
    </BandMotion>
  )
}
