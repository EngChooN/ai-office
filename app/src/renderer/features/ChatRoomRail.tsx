import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PanelLeftOpenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { Avatar } from './StaffCard'
import { ChatRoomList, useRoomRows, type RoomPreview, type RoomRow } from './ChatRoomList'
import { roomArrowKeys, unreadText, useMeetingEntry, useQuickEntry, type RoomEntry } from './chatRoomHooks'
import { Pane, ShortcutIcon } from './talkKit'
import type { Staff } from '@shared/types'

// 접은 방 목록 (dev-reference 28절 B안 · 시안 feedback-1206/rail-redesign.html): 펼친 목록과 같은 둥근 카드, 폭 88.
// 칸 = 펼친 목록과 같은 얼굴 + 아래 방 이름 한 줄. 지금 방은 칸 전체 선택색, 안 읽은 수는 파란 숫자, 결재·질문 기다림은 노란 점.
// 펼치기를 누르면 2.0 방 목록(ChatRoomList)이 띠 위에 임시로 겹쳐 뜬다(대화는 안 밀림). 고정 여부는 고르지 않고 실제 너비가 목록/띠를 정한다.
// 펼치기 버튼 바로 아래는 회의실 → 빠른 대화 바로가기 두 칸, 얇은 선 뒤에 방들 (41절 C안, 펼친 목록과 같은 순서·아이콘)

/** 말풍선이 뜨기까지 — 칸에 이름이 보이니 바로 띄우지 않는다 */
const TIP_DELAY = 300
/** 겹침 목록이 펼쳐지고 닫히는 시간 (duration-200과 같게) */
const PEEK_MS = 200

/** 겹침 목록 단계: 없음 → 들어오는 중(첫 칠하기) → 펼침 → 나가는 중 → 없음 */
type Peek = 'off' | 'in' | 'on' | 'out'

type Tip = { entry: RoomEntry; preview: RoomPreview; rect: DOMRect }

export function ChatRoomRail({ current }: { current: string | undefined }) {
  const meeting = useMeetingEntry()
  const quick = useQuickEntry()
  const { rows, preview } = useRoomRows(current)
  const [peek, setPeek] = useState<Peek>('off')
  const isPeekOpen = peek === 'in' || peek === 'on'
  const peekTimer = useRef<number | undefined>(undefined)
  const openPeek = () => {
    window.clearTimeout(peekTimer.current)
    setPeek('in')
  }
  const closePeek = () => {
    setPeek((v) => (v === 'off' ? v : 'out'))
    window.clearTimeout(peekTimer.current)
    peekTimer.current = window.setTimeout(() => setPeek('off'), PEEK_MS)
  }
  // 닫힌 모양으로 한 번 칠한 뒤 펼친 모양으로 바꿔야 전환이 보인다
  useEffect(() => {
    if (peek !== 'in') return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setPeek('on')))
    return () => cancelAnimationFrame(id)
  }, [peek])
  useEffect(() => () => window.clearTimeout(peekTimer.current), [])
  const [tip, setTip] = useState<Tip | null>(null)
  const tipTimer = useRef<number | undefined>(undefined)
  const ref = useRef<HTMLDivElement>(null)
  // 겹쳐 펼친 목록은 바깥을 누르거나 Esc로 닫는다
  useEffect(() => {
    if (!isPeekOpen) return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && closePeek()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePeek()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [isPeekOpen])
  useEffect(() => () => window.clearTimeout(tipTimer.current), [])
  const showTip = (row: RoomRow, el: HTMLElement) => {
    window.clearTimeout(tipTimer.current)
    tipTimer.current = window.setTimeout(() => setTip({ entry: row.e, preview: preview(row.k), rect: el.getBoundingClientRect() }), TIP_DELAY)
  }
  const hideTip = () => {
    window.clearTimeout(tipTimer.current)
    setTip(null)
  }

  const cell = ({ e, faces, ...row }: RoomRow) => {
    const label = [e.label, e.unread > 0 && t('chat.unread.count', { count: e.unread }), e.hasApproval && t('chat.unread.approval')].filter(Boolean).join(' · ')
    return (
      <button
        type="button"
        data-room-item
        aria-label={label}
        aria-current={e.isActive ? 'true' : undefined}
        onClick={() => {
          hideTip()
          e.select()
        }}
        onMouseEnter={(ev) => showTip({ e, faces, ...row }, ev.currentTarget)}
        onMouseLeave={hideTip}
        onFocus={(ev) => showTip({ e, faces, ...row }, ev.currentTarget)}
        onBlur={hideTip}
        className={cellClass(e.isActive)}
      >
        <span className="relative flex">
          <RoomFace faces={faces} color={e.color} />
          {e.unread > 0 && <Badge className="bg-primary text-primary-foreground">{unreadText(e.unread)}</Badge>}
          {e.hasApproval && <span aria-hidden className="bg-status-waiting ring-surface absolute -right-px bottom-0 size-2.5 rounded-full ring-2" />}
        </span>
        <CellName text={e.label} isActive={e.isActive} />
      </button>
    )
  }

  return (
    <div ref={ref} data-esc={isPeekOpen || undefined} className="relative flex shrink-0">
      <Pane as="aside" label={t('chat.rooms')} className={cn('flex w-[88px] flex-col transition-opacity duration-200 motion-reduce:transition-none', peek === 'on' && 'opacity-60')}>
        {/* 세로 스크롤만: 세로 스크롤바가 자리를 차지해도 칸이 옆으로 넘치지 않게(칸 폭은 w-full·max-w 76) 가로 스크롤은 잠근다 (12-07 대표) */}
        <nav aria-label={t('chat.rooms')} onScroll={hideTip} onKeyDown={roomArrowKeys} className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-x-hidden overflow-y-auto pb-3.5">
          {/* 펼치기·회의실·빠른 대화는 방 목록을 내려도 위에 붙어 따라온다 (12-07 대표) — 판 색 + 흐림 띠(.glass-band, 86절 후속)로 뒤의 방을 흐리게 가린다 */}
          <div className="glass-band sticky top-0 z-10 flex w-full shrink-0 flex-col items-center gap-1 pt-3.5 pb-1">
          <Button variant="ghost" size="icon" className="bg-surface border-line text-primary mb-1 size-10 shrink-0 rounded-full border shadow-(--shadow-card)" onClick={() => (isPeekOpen ? closePeek() : openPeek())} aria-expanded={isPeekOpen} title={t('chat.side.expand')} aria-label={t('chat.side.expand')}>
            <PanelLeftOpenIcon className="size-[18px]" />
          </Button>
          {/* 맨 위 바로가기 (41절 C안): 회의실 → 빠른 대화, 펼친 목록과 같은 아이콘. 그 화면이면 같은 선택 표시, 답 기다리는 회의 결정 수는 노란 숫자 */}
          <button
            type="button"
            data-room-item
            data-tour="nav-meeting"
            aria-current={meeting.isActive ? 'page' : undefined}
            onClick={() => {
              hideTip()
              meeting.select()
            }}
            title={t('nav.meeting')}
            aria-label={[t('nav.meeting'), meeting.pending > 0 && t('chat.side.meetingPending', { count: meeting.pending })].filter(Boolean).join(' · ')}
            className={cellClass(meeting.isActive)}
          >
            <ShortcutIcon kind="meeting" size={40} pending={meeting.pending} />
            <CellName text={t('nav.meeting')} isActive={meeting.isActive} />
          </button>
          <button
            type="button"
            data-room-item
            aria-current={quick.isActive ? 'page' : undefined}
            onClick={() => {
              hideTip()
              quick.select()
            }}
            title={t('talk.tab.quick')}
            aria-label={t('talk.tab.quick')}
            className={cellClass(quick.isActive)}
          >
            <ShortcutIcon kind="quick" size={40} />
            <CellName text={t('talk.tab.quick')} isActive={quick.isActive} />
          </button>
          </div>
          {/* 바로가기와 방 사이, 묶음(전체 ↔ 팀 ↔ 프로젝트 ↔ 단체방) 사이는 제목 대신 얇은 선 */}
          {rows.map((row, i) => (
            <Fragment key={row.e.key}>
              {(i === 0 || rows[i - 1].e.group !== row.e.group) && <span aria-hidden className="bg-line my-1 h-px w-[26px] shrink-0" />}
              {cell(row)}
            </Fragment>
          ))}
        </nav>
      </Pane>
      {/* 겹쳐 펼친 동안 바깥을 살짝 어둡게 (시안 .dim) — 덮개는 이 묶음 안이라 직접 눌러 닫는다. 펼치고 닫을 때 띠 쪽에서 살짝 밀려 나오고 들어간다 */}
      {peek !== 'off' && (
        <>
          <div aria-hidden className={cn('fixed inset-0 z-20 bg-[rgba(10,15,30,.12)] transition-opacity duration-200 motion-reduce:transition-none', peek !== 'on' && 'pointer-events-none opacity-0')} onPointerDown={closePeek} />
          <div className={cn('absolute inset-y-0 left-0 z-30 flex w-[250px] origin-left transition-[opacity,translate,scale] duration-200 ease-out motion-reduce:transition-none', peek !== 'on' && 'pointer-events-none -translate-x-3 scale-[.98] opacity-0')}>
            <ChatRoomList current={current} onPicked={closePeek} className="glass glass-strong flex flex-1 bg-transparent shadow-[0_24px_60px_rgba(20,30,60,.25)]" />
          </div>
        </>
      )}
      {tip && peek === 'off' && createPortal(<RailTip tip={tip} />, document.body)}
    </div>
  )
}

/** 칸 모양 (시안 .railB .cell): 폭 76, 모서리 16, 지금 방은 칸 전체 선택색 */
const cellClass = (isActive: boolean) => cn('flex w-full max-w-[76px] shrink-0 flex-col items-center gap-1 rounded-2xl px-0.5 pt-[7px] pb-1.5', isActive ? 'bg-sel' : 'hover:bg-fill')

/** 칸 아래 방 이름 11px 한 줄 말줄임 — 지금 방은 파란 굵게 */
function CellName({ text, isActive }: { text: string; isActive: boolean }) {
  return <span className={cn('max-w-full truncate text-[11px] leading-[13px]', isActive ? 'text-primary font-bold' : 'text-muted-foreground')}>{text}</span>
}

/** 얼굴 오른쪽 위 안 읽은 글 파란 숫자 (회의 결정 노란 숫자는 ShortcutIcon) — 읽는 이름은 칸 aria-label에 있다 */
function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span aria-hidden className={cn('ring-surface absolute -top-[3px] -right-[5px] grid h-[19px] min-w-[19px] place-items-center rounded-full px-[5px] text-[11px] font-bold ring-2', className)}>{children}</span>
}

/** 방 얼굴 40 (시안 .av / .av.duo): 방 색을 옅게 깐 동그라미 안에 펼친 목록과 같은 얼굴(리더 먼저) 1~2명 */
function RoomFace({ faces, color }: { faces: Staff[]; color?: string }) {
  const [a, b] = faces
  return (
    <span style={{ '--room': color ?? 'var(--primary)' } as CSSProperties} className="relative size-10 shrink-0 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--room)_16%,var(--surface))]">
      {a && !b && <Avatar avatar={a.avatar} name={a.name} teamId={a.teamId} className="absolute inset-0 m-auto size-[74%] rounded-full" />}
      {a && b && (
        <>
          <Avatar avatar={a.avatar} name={a.name} teamId={a.teamId} className="absolute top-[16%] left-[6%] size-[62%] rounded-full" />
          <Avatar avatar={b.avatar} name={b.name} teamId={b.teamId} className="absolute top-[22%] right-[6%] size-[62%] rounded-full" />
        </>
      )}
    </span>
  )
}

/** 칸에 마우스·키보드 초점이 가면 오른쪽에 뜨는 유리 말풍선: 방 이름 · 안 읽은 글 N / 마지막 대화 한 줄 */
function RailTip({ tip: { entry: e, preview: p, rect } }: { tip: Tip }) {
  return (
    <div role="tooltip" className="glass glass-strong pointer-events-none fixed z-50 w-max max-w-80 -translate-y-1/2 rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.45]" style={{ left: rect.right + 10, top: rect.top + rect.height / 2 }}>
      <div className="truncate">
        <b className="text-sm font-bold">{e.label}</b>
        {e.unread > 0 && <span className="text-primary font-bold"> · {t('chat.side.tipUnread', { count: unreadText(e.unread) })}</span>}
      </div>
      <div className={cn('truncate', p.isErr ? 'text-err' : p.isWait ? 'text-wait' : 'text-muted-foreground')}>{p.text}</div>
    </div>
  )
}
