import { Fragment, useMemo, useState } from 'react'
import { PanelLeftCloseIcon, PinIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { ChatMessage, Staff } from '@shared/types'
import { chatRoomMembers, findRoom } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { countsAsStaff } from '@shared/quickChat'
import { OFFICE_SENDER } from '@shared/mention'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { Avatar } from './StaffCard'
import { roomArrowKeys, STATUS_ORDER, useChatGroups, useMeetingEntry, useQuickEntry, useRoomEntries, type RoomEntry } from './chatRoomHooks'
import { useChatView } from './chatView'
import { CountBadge, MoreLink, Pane, PaneHead, ShortcutIcon } from './talkKit'

// 단체방 방 목록 (시안 chat.js list): 머리 '방 목록 n · ＋ 새 방' + 설명, 줄 = 얼굴 2개 + 방 이름(꼬리표) + 마지막 대화 2줄 + 안 읽음 수.
// 결재 기다림은 노란 점 대신 미리보기 글로, 보내지 못한 글은 '! 보내지 못한 메시지 n개'. 방이 많으면 찾기 칸·모두 보기
// 머리에 '단체방 / 빠른 대화' 탭은 두지 않는다(시안 chat.js list 머리 = 제목 + ＋ 새 방). 회의실·빠른 대화는 설명 아래·방 목록 위
// 바로가기 두 줄 (dev-reference 41절 C안, 접은 띠와 같은 순서·아이콘, PC·폰 같음) — 빠른 대화 페이지 머리의 '단체방' 버튼과 짝

/** 찾기 칸을 보이는 방 수 */
const SEARCH_MIN = 7
/** 처음 펼쳐 두는 줄 수 — 넘으면 '모두 보기 n개 ›' */
const SHOWN_MAX = 8

const KIND_TAG: Record<Exclude<RoomEntry['group'], 'all'>, TKey> = { team: 'chat.head.tagTeam', lab: 'chat.head.tagLab', group: 'chat.group.tag' }
/** 묶음 제목 (찾는 중이 아닐 때) */
const GROUP_LABEL: Record<Exclude<RoomEntry['group'], 'all'>, TKey> = { team: 'chat.room.groupTeams', lab: 'chat.room.groupLabs', group: 'chat.group.listHeading' }

/** 한 줄 미리보기 시각: 오늘이면 시:분, 아니면 월/일 */
const whenOf = (ts: number) => {
  const d = new Date(ts)
  const now = new Date()
  return d.toDateString() === now.toDateString() ? fmtDate(ts, { hour: '2-digit', minute: '2-digit', hour12: false }) : fmtDate(ts, { month: 'numeric', day: 'numeric' })
}

/** 방 줄 한 벌 — 펼친 목록과 접은 띠가 같은 얼굴(리더 먼저 2명)·미리보기 글을 쓴다 */
export function useRoomRows(current: string | undefined) {
  const entries = useRoomEntries(current, t('chat.room.allName'))
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const failed = useChatView((s) => s.failed)

  const hired = useMemo(() => staff.filter((s) => s.kind === 'hired' && countsAsStaff(s)), [staff])
  const nameOf = useMemo(() => new Map(staff.map((s) => [s.id, s.name])), [staff])
  // 방마다 마지막 글(알림 줄 빼고)과 아직 기다리는 결재를 올린 사람
  const { lastByRoom, waitByRoom } = useMemo(() => {
    const pendingIds = new Set(staff.flatMap((s) => s.approvals.map((a) => a.id)))
    const last = new Map<string, ChatMessage>()
    const wait = new Map<string, string>()
    for (const m of chat) {
      const k = roomKey(m.room)
      if (m.from !== OFFICE_SENDER) last.set(k, m)
      if (m.approval && pendingIds.has(m.approval.id)) wait.set(k, m.from)
    }
    return { lastByRoom: last, waitByRoom: wait }
  }, [chat, staff])

  const rows: RoomRow[] = useMemo(
    () =>
      entries.map((e) => {
        const room = e.key === 'all' ? undefined : findRoom(e.key, teams, labs, groups)
        const members: Staff[] = room ? chatRoomMembers(room, hired) : [...hired].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
        const lead = room?.leadId ? members.find((s) => s.id === room.leadId) : undefined
        const faces = [...(lead ? [lead] : []), ...members.filter((s) => s !== lead)].slice(0, 2)
        return { e, k: roomKey(room?.room), members, faces }
      }),
    [entries, teams, labs, groups, hired],
  )

  const preview = (k: string): RoomPreview => {
    const fails = failed.filter((f) => f.room === k).length
    if (fails) return { text: t('talk.list.failed', { count: fails }), isErr: true }
    const waiter = waitByRoom.get(k)
    const last = lastByRoom.get(k)
    if (waiter) return { text: `${nameOf.get(waiter) ?? t('common.formerStaff')}: ${t('talk.list.waitApproval')}${last ? ` · ${whenOf(last.ts)}` : ''}`, isWait: true }
    if (!last) return { text: t('talk.list.noMessage') }
    const who = last.from === 'me' ? t('talk.me') : (nameOf.get(last.from) ?? t('common.formerStaff'))
    // 미리보기엔 굵게·코드 서식 기호(**, `)를 떼고 글만
    const body = last.text.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim() || (last.attachments?.length ? t('talk.list.attachment') : '')
    return { text: `${who}: ${body} · ${whenOf(last.ts)}` }
  }
  return { rows, preview }
}

export type RoomRow = { e: RoomEntry; k: string; members: Staff[]; faces: Staff[] }
export type RoomPreview = { text: string; isErr?: boolean; isWait?: boolean }

/**
 * onCollapse가 있으면 머리에 '목록 접기'(768+만). 접은 띠에서 겹쳐 펼칠 때는 그 자리에 onPin('펼친 채 고정')을 두고,
 * 방을 고르면 onPicked로 닫는다 (dev-reference 28절)
 */
export function ChatRoomList({ className, current, onCollapse, onPin, onPicked }: { className?: string; current: string | undefined; onCollapse?: () => void; onPin?: () => void; onPicked?: () => void }) {
  const { rows, preview } = useRoomRows(current)
  const isLoaded = useOffice((s) => s.isLoaded)
  const openGroupDialog = useOffice((s) => s.setChatGroupDialogOpen)
  const setPhoneList = useChatView((s) => s.setPhoneList)
  const meeting = useMeetingEntry()
  const quick = useQuickEntry()
  const [query, setQuery] = useState('')
  const [isAll, setIsAll] = useState(false)
  const q = query.trim()
  const filtered = q ? rows.filter((r) => r.e.label.includes(q) || r.members.some((s) => s.name.includes(q))) : rows
  const shown = isAll || q ? filtered : filtered.slice(0, SHOWN_MAX)
  const hasSearch = rows.length >= SEARCH_MIN

  return (
    <Pane as="aside" label={t('chat.rooms')} className={cn('flex min-h-0 flex-col', className)}>
      <PaneHead
        title={t('talk.list.title')}
        count={rows.length}
        right={
          <span className="flex items-center gap-1">
            <MoreLink onClick={() => openGroupDialog(true)} className="py-0">
              <PlusIcon className="size-3.5" />
              {t('talk.list.newRoom')}
            </MoreLink>
            {onPin ? (
              <Button variant="ghost" size="icon" className="size-8 max-md:hidden" onClick={onPin} title={t('chat.side.pin')} aria-label={t('chat.side.pin')}>
                <PinIcon className="size-4" />
              </Button>
            ) : (
              onCollapse && (
                <Button variant="ghost" size="icon" className="size-8 max-md:hidden" onClick={onCollapse} title={t('chat.side.collapse')} aria-label={t('chat.side.collapse')}>
                  <PanelLeftCloseIcon className="size-4" />
                </Button>
              )
            )}
          </span>
        }
      />
      <p className="text-muted-foreground m-0 px-4 pb-2.5 text-xs leading-[18px] max-md:text-base">{t('talk.list.what')}</p>
      <div className="shrink-0 pt-0.5 pb-2">
        <ShortcutRow
          kind="meeting"
          name={t('nav.meeting')}
          sub={t('chat.side.meetingSub')}
          pending={meeting.pending}
          isActive={meeting.isActive}
          onClick={() => {
            meeting.select()
            onPicked?.()
          }}
        />
        <ShortcutRow
          kind="quick"
          name={t('talk.tab.quick')}
          sub={t('talk.quick.sub')}
          isActive={quick.isActive}
          onClick={() => {
            quick.select()
            onPicked?.()
          }}
        />
      </div>
      {/* 찾기 칸은 바로가기 아래 구분선 안쪽 — 걸러 내는 방 목록 바로 위에 둔다 */}
      {hasSearch && (
        <div className="border-line shrink-0 border-t px-4 pt-3 pb-3">
          <label className="bg-fill flex h-10 items-center gap-2 rounded-full px-3.5 max-md:h-12">
            <SearchIcon className="text-muted-foreground size-4 shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('talk.list.find')} aria-label={t('talk.list.find')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none max-md:text-base" />
          </label>
        </div>
      )}
      <div className={cn('min-h-0 flex-1 overflow-y-auto', !hasSearch && 'border-line border-t')} onKeyDown={roomArrowKeys}>
        {!isLoaded &&
          [0, 1, 2].map((i) => (
            <div key={i} aria-hidden className="flex items-start gap-3 px-4 py-3">
              <span className="bg-surface-2 size-8 shrink-0 rounded-full" />
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="bg-surface-2 block h-3.5 w-4/5 rounded-md" />
                <span className="bg-surface-2 block h-3.5 w-1/2 rounded-md" />
              </span>
            </div>
          ))}
        {isLoaded &&
          shown.map(({ e, k, faces }, i) => {
            const p = preview(k)
            // 묶음 제목(팀 / 프로젝트 / 단체방): 찾는 중이 아닐 때 묶음이 바뀌는 자리에. 찾는 중엔 줄마다 꼬리표로
            const heading = !q && e.group !== 'all' && shown[i - 1]?.e.group !== e.group ? GROUP_LABEL[e.group] : null
            return (
              <Fragment key={e.key}>
                {heading && <h3 className="text-muted-foreground m-0 px-4 pt-3 pb-1 text-xs leading-[18px] font-bold max-md:text-sm">{t(heading)}</h3>}
                <button
                  type="button"
                  data-room-item
                  aria-current={e.isActive ? 'true' : undefined}
                  onClick={() => {
                    e.select()
                    setPhoneList(false)
                    onPicked?.()
                  }}
                  className={cn('flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left', e.isActive ? 'bg-sel' : 'hover:bg-fill')}
                >
                  <span className="flex shrink-0 pt-0.5">
                    {faces.length === 0 && <span className="bg-sel size-7 rounded-full" />}
                    {faces.map((s, i) => (
                      <Avatar key={s.id} avatar={s.avatar} name={s.name} teamId={s.teamId} className={cn('ring-surface size-7 rounded-full ring-2', i > 0 && '-ml-1.5')} />
                    ))}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex min-w-0 items-baseline gap-1.5 text-sm leading-5 max-md:text-base">
                      <b className="min-w-0 truncate font-[650]">{e.label}</b>
                      {q && e.group !== 'all' && <span className="text-muted-foreground shrink-0 text-[11px] max-md:text-xs">{t(KIND_TAG[e.group])}</span>}
                    </span>
                    <span className={cn('mt-1 line-clamp-2 text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm', p.isErr ? 'text-err font-semibold' : p.isWait ? 'text-wait' : 'text-muted-foreground')}>{p.text}</span>
                  </span>
                  <CountBadge n={e.unread} label={t('chat.unread.count', { count: e.unread })} />
                </button>
              </Fragment>
            )
          })}
        {isLoaded && q && filtered.length === 0 && <p className="text-muted-foreground px-4 py-3 text-sm">{t('talk.list.noMatch')}</p>}
      </div>
      {!q && filtered.length > SHOWN_MAX && (
        <div className="border-line border-t px-4">
          <MoreLink onClick={() => setIsAll((v) => !v)}>{isAll ? t('talk.list.less') : t('talk.list.all', { count: filtered.length })}</MoreLink>
        </div>
      )}
    </Pane>
  )
}

/** 맨 위 바로가기 한 줄 (시안 C안 .srow): 동그라미 36 + 이름 + 설명 한 줄. 지금 그 화면이면 방 줄과 같은 선택색 */
function ShortcutRow({ kind, name, sub, pending = 0, isActive, onClick }: { kind: 'meeting' | 'quick'; name: string; sub: string; pending?: number; isActive: boolean; onClick: () => void }) {
  const label = [name, pending > 0 && t('chat.side.meetingPending', { count: pending })].filter(Boolean).join(' · ')
  return (
    <button type="button" aria-label={label} aria-current={isActive ? 'page' : undefined} onClick={onClick} className={cn('flex min-h-[52px] w-full items-center gap-2.5 px-4 py-2 text-left max-md:min-h-16', isActive ? 'bg-sel' : 'hover:bg-fill')}>
      <ShortcutIcon kind={kind} size={36} pending={pending} />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm leading-5 font-[650] max-md:text-base">{name}</b>
        <span className="text-muted-foreground truncate text-xs leading-[18px] max-md:text-sm">{sub}</span>
      </span>
    </button>
  )
}
