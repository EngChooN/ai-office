import { browserAskOf } from '@shared/browserTools'
import { isRoomBrowser, type BrowserViewState } from '@shared/browserView'
import { t } from '@shared/i18n'
import type { Staff } from '@shared/types'
import { BandMotion } from '@/components/band-motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { useOffice } from '@/store'
import { useIsViewOpen, useOfficeWindow } from '@/features/officeWindow'
import { browserOwner, OwnerBadge, OwnerIcon } from './BrowserOwner'
import { DoneButton } from './BrowserStatus'
import { closeRoomBrowser, isElsewhere, isGuardedWait, isInRoomOf, isMyTurn, isTalkingWith, openBrowserPane, useBrowserPane } from './browserStore'

// 브라우저 칸이 안 보일 때 한 줄(PC는 아일랜드, 폰은 머리 줄 아래 띠): 바깥 창으로 꺼내 두었거나 로그인·결제 칸에서 기다리면 어느 화면에서나, 그냥 쓰는 중이면 그 직원과 대화할 때만.
// 앞에 얼굴·방 표시와 '직원 브라우저'·'방 브라우저'를 붙여 어느 쪽인지 가른다. 방 브라우저는 그 방 안에서는 입력칸 위 표시(RoomScreenBar)가 대신한다

const TEXT = { window: 'browserView.band.window', secret: 'browserView.secret', using: 'browserView.using' } as const
const ROOM_TEXT = { window: 'browserView.room.bandMine', free: 'browserView.room.bandMine', turn: 'browserView.room.bandTurn', waiting: 'browserView.room.bandWaiting', secret: 'browserView.secret' } as const

/** staff: 방 브라우저에서 차례이거나 맨 앞에서 기다리는 직원 이름 */
type Row = { id: string; kind: keyof typeof TEXT | keyof typeof ROOM_TEXT; staff?: string }

/** 지금 보일 한 줄. 폰은 BrowserBand, PC는 아일랜드(features/islandBand)가 그린다 */
export function useBrowserRow() {
  const { states, openId, openView } = useBrowserPane()
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  const { staff } = office
  const isOpenView = useIsViewOpen(openView)
  const isChatOpen = useIsViewOpen('chat')
  const isFloating = useOfficeWindow((s) => s.stage !== null)
  const selectedId = useOffice((s) => s.selectedId)
  // 방을 바꾸면 '이 직원과 대화 중'을 다시 본다
  const chatRoom = useOffice((s) => s.chatRoom)
  const isShown = (id: string) => id === openId && (isFloating || isOpenView || selectedId === id)
  const nameOf = (id: string | null | undefined) => staff.find((s) => s.id === id)?.name ?? ''
  const askOf = (s: Staff | undefined) => browserAskOf(s?.approvals ?? [])
  /** 바깥 창으로 꺼내 두어 직원이 '다 했어요'를 기다린다 */
  const isOut = (b: BrowserViewState) => b.isPinned && isMyTurn(b)
  // 방 브라우저 차례인 직원의 결재는 그 방 브라우저 일이다
  const isInRoom = (id: string) => states.some((b) => b.turn === id)
  // 상태를 못 읽는 예전 PC라도 로그인·결제 칸에서 기다리면 띠는 뜬다 (누르면 업데이트 안내)
  const waiting = (window.officeBrowser?.isRoomsOnly ? [] : staff).filter((s) => askOf(s) === 'secret' && !isInRoom(s.id) && !states.some((b) => b.staffId === s.id) && !isShown(s.id)).map((s): Row => ({ id: s.id, kind: 'secret' }))
  const rows = states.flatMap((b): Row[] => {
    if (isRoomBrowser(b.staffId)) {
      if (b.status !== 'live' || !b.isOpen || isInRoomOf(b.staffId, { view: isChatOpen ? 'chat' : '', chatRoom })) return []
      const isSecret = askOf(staff.find((s) => s.id === b.turn)) === 'secret'
      if (isGuardedWait(b) && !isSecret) return [{ id: b.staffId, kind: 'secret', staff: nameOf(b.waiting[0]) }]
      if (isOut(b) && !isSecret) return [b.waiting.length ? { id: b.staffId, kind: 'waiting', staff: nameOf(b.waiting[0]) } : { id: b.staffId, kind: 'window' }]
      if (!b.turn) return [{ id: b.staffId, kind: 'free' }]
      return [{ id: b.staffId, kind: isSecret ? 'secret' : 'turn', staff: nameOf(b.turn) }]
    }
    const s = staff.find((x) => x.id === b.staffId)
    if (!s || isShown(b.staffId) || b.status !== 'live') return []
    const kind = (!isInRoom(s.id) && askOf(s) === 'secret') || isGuardedWait(b) ? 'secret' : isOut(b) ? 'window' : isInRoom(s.id) ? null : isTalkingWith(s.id) && b.tabs.length ? 'using' : null
    return kind ? [{ id: s.id, kind }] : []
  }).concat(waiting)
  const row = rows.find((r) => r.kind === 'secret' || r.kind === 'waiting') ?? rows.find((r) => r.kind === 'window') ?? rows[0]
  const owner = row && browserOwner(row.id, office)
  const text = row && owner && (owner.kind === 'room' ? ROOM_TEXT : TEXT)[row.kind as 'secret']
  if (!row || !owner || !text) return null
  const state = states.find((b) => b.staffId === row.id)
  return {
    row,
    owner,
    state,
    text: t(text, { name: row.kind === 'secret' && row.staff ? row.staff : owner.name, staff: row.staff ?? '' }),
    canFinish: row.kind === 'waiting' || (row.kind === 'window' && owner.kind === 'staff'),
    // 다른 기기에서 조작 중이면 여기서 닫을 수 없다
    canClose: owner.kind === 'room' && (row.kind === 'window' || row.kind === 'free') && !isElsewhere(state),
  }
}

export function BrowserBand() {
  const shown = useBrowserRow()
  return (
    <BandMotion>{shown && <BandBody {...shown} />}</BandMotion>
  )
}

function BandBody({ row, owner, text, state, canFinish, canClose }: NonNullable<ReturnType<typeof useBrowserRow>>) {
  return (
    <div role="status" className={cn('mx-3 mb-2 flex min-w-0 shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 rounded-(--r-card) px-4 py-2 text-sm leading-5', row.kind === 'secret' || row.kind === 'waiting' ? 'bg-wait-bg' : 'bg-(--sel)')}>
      <OwnerIcon owner={owner} />
      <OwnerBadge id={row.id} />
      <span className="min-w-0 flex-[1_1_150px] font-semibold break-keep [overflow-wrap:anywhere]">{text}</span>
      {canFinish && <DoneButton id={row.id} owner={owner} state={state} />}
      {canClose && (
        <Button size="sm" variant="secondary" onClick={() => void closeRoomBrowser(row.id)}>
          {t('browserView.room.close')}
        </Button>
      )}
      <Button size="sm" variant={row.kind === 'secret' ? 'default' : 'secondary'} onClick={() => openBrowserPane(row.id)}>
        {t('browserView.open')}
      </Button>
    </div>
  )
}
