import { useIsViewOpen } from '@/features/officeWindow'
import { Fragment, useMemo, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { PhoneSearchButton, usePhoneSearch } from '@/components/ui/phone-search'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { ChatMessage, Staff } from '@shared/types'
import { chatRoomMembers, findRoom } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { isShownInRoom } from '@shared/taskThread'
import { countsAsStaff } from '@shared/quickChat'
import { OFFICE_SENDER } from '@shared/mention'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { Avatar } from './StaffCard'
import { byShownStatus, roomArrowKeys, useChatGroups, useMeetingEntry, useQuickEntry, useRoomEntries, type RoomEntry } from './chatRoomHooks'
import { useChatView } from './chatView'
import { useMobileUi } from '@/mobile/ui'
import { CountBadge, Pane, PaneHead, ShortcutIcon, TalkTabs } from './talkKit'

// 단체방 방 목록 (시안 chat.js list): 맨 위 '단체방 | 빠른 대화' 전환 탭(TalkTabs, 빠른 대화 목록과 같은 부품 — 12-07 대표 A안),
// 머리 '방 목록 n' + 설명 (방 만들기는 없앰 — 팀·프로젝트 방만, 111절 12-11 대표 지시), 줄 = 얼굴 2개 + 방 이름(꼬리표) + 마지막 대화 2줄 + 안 읽음 수.
// 결재 기다림은 노란 점 대신 미리보기 글로, 보내지 못한 글은 '! 보내지 못한 메시지 n개'. 방이 많으면 찾기 칸
// 회의실 바로가기 한 줄은 설명 아래·방 목록 위 (dev-reference 41절 C안, 접은 띠와 같은 아이콘, PC·폰 같음). 빠른 대화는 위 탭으로 오간다

/** 찾기 칸을 보이는 방 수 */
const SEARCH_MIN = 7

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
      // 업무 대화방에만 보이는 글은 단체방 미리보기에 띄우지 않는다 (그런 글뿐이면 그 글이라도)
      if (m.from !== OFFICE_SENDER && (isShownInRoom(m) || !last.has(k) || !isShownInRoom(last.get(k)!))) last.set(k, m)
      if (m.approval && pendingIds.has(m.approval.id)) wait.set(k, m.from)
    }
    return { lastByRoom: last, waitByRoom: wait }
  }, [chat, staff])

  const rows: RoomRow[] = useMemo(
    () =>
      entries.map((e) => {
        const room = e.key === 'all' ? undefined : findRoom(e.key, teams, labs, groups)
        const members: Staff[] = room ? chatRoomMembers(room, hired) : [...hired].sort(byShownStatus)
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

/** 좁은 화면의 임시 겹침 목록에서는 방을 고르면 onPicked로 닫는다. 목록/띠 전환은 ChatPage가 실제 너비로 결정한다. */
export function ChatRoomList({ className, current, onPicked }: { className?: string; current: string | undefined; onPicked?: () => void }) {
  const { rows, preview } = useRoomRows(current)
  const isLoaded = useOffice((s) => s.isLoaded)
  const isChatView = useIsViewOpen('chat')
  const setPhoneList = useChatView((s) => s.setPhoneList)
  const meeting = useMeetingEntry()
  const quick = useQuickEntry()
  const [query, setQuery] = useState('')
  const q = query.trim()
  // 방 이름·멤버 이름·마지막 메시지(미리보기 글)로 거른다
  const filtered = q ? rows.filter((r) => r.e.label.includes(q) || r.members.some((s) => s.name.includes(q)) || preview(r.k).text.includes(q)) : rows
  // 줄 수 제한 없이 전부 스크롤로 보여 준다 ('모두 보기'에 가려 프로젝트 방을 못 찾던 문제)
  const shown = filtered
  // PC는 방이 많을 때만 찾기 칸, 폰·태블릿 배치는 방 수와 상관없이 늘 돋보기 버튼 (다른 화면의 머리 찾기 버튼과 같게)
  const isPcSearch = rows.length >= SEARCH_MIN
  // 폰은 찾기 칸 대신 돋보기 유리 버튼 — 누르면 목록 위에 칸이 떠서 펼쳐지고 버튼은 열림 표시(gsel) (108절)
  // 대화 화면에선 폰 위 '대화' 제목 줄의 찾기 버튼이 이 칸을 연다(찾기 버튼 하나, 12-16) — 회의실 등 다른 화면에 놓인 목록은 탭 줄 옆 돋보기 그대로
  const isPageSearchOpen = useMobileUi((s) => s.isPageSearchOpen)
  const setPageSearchOpen = useMobileUi((s) => s.setPageSearchOpen)
  const search = usePhoneSearch(query, () => setQuery(''), isChatView ? { isOpen: isPageSearchOpen, setIsOpen: setPageSearchOpen } : undefined)
  const isPhoneCollapsed = search.isCollapsed
  const searchButton = isChatView ? null : <PhoneSearchButton label={t('talk.list.find')} onClick={search.open} className={cn(!isPhoneCollapsed && 'gsel text-primary')} />

  return (
    <Pane as="aside" label={t('chat.rooms')} className={cn('@container/rl flex min-h-0 flex-col', className)}>
      {/* 회의실 화면 등 대화 화면 밖에 놓이면 어느 쪽도 고른 표시가 없다 */}
      {/* 폰·태블릿 배치: 오늘·받은함처럼 탭 한 줄 오른쪽 끝에 돋보기 버튼 — 탭 막대는 빠른 대화 목록과 같은 칸 폭(늘리지 않음, 12-15).
          좁은 목록 칸(방 목록이 옆에 선 가운데 폭)은 탭이 꽉 차서 버튼을 제목 줄로 내린다. 대화 화면에선 이 버튼 없이 폰 위 제목 줄 찾기가 연다(12-16) */}
      <div className="flex min-w-0 items-center phone:pr-4">
        <TalkTabs active={quick.isActive ? 'quick' : isChatView ? 'rooms' : null} onPick={onPicked} />
        {searchButton && <div className="mt-4 ml-auto hidden pl-2 phone:block @max-[300px]/rl:phone:hidden">{searchButton}</div>}
      </div>
      {/* 목록 머리 '방 목록 n' + 설명: 빠른 대화 목록 머리와 같은 자리·모양 — PC·폰 같음 (12-15 대표 영상). 방 만들기는 없어 오른쪽은 찾기 버튼만(좁은 칸).
          768 미만은 빠른 대화 머리의 '＋ 새 대화'가 48 높이라 글자 밑선 맞춤으로 제목이 14 내려간다 — 오른쪽이 빈 넓은 칸은 위 여백 +14로 같은 높이(12-15 검수) */}
      <PaneHead className="pt-3 max-md:@min-[300px]/rl:pt-[26px]" title={t('talk.list.title')} count={rows.length} right={searchButton && <div className="@min-[300px]/rl:phone:hidden">{searchButton}</div>} />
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
      </div>
      {/* 바로가기 아래 구분선 — 폰은 다른 줄 구분선처럼 왼쪽 16 들여 쓴다(PC는 끝까지) */}
      <div aria-hidden className="bg-line h-px shrink-0 max-md:ml-4" />
      {/* 찾기 칸은 바로가기 아래 구분선 안쪽 — 걸러 내는 방 목록 바로 위에 둔다.
          뒤 띠 없이 목록 위에 떠 있게(105절, 12-11 대표 지시): 목록이 찾기 칸 밑으로 지나가고 유리가 뒤를 흐린다.
          목록은 찾기 칸 높이(12+32+12, 폰 12+44+12)만큼 띄워 시작 */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div {...search.boxProps} className={cn('pointer-events-none absolute inset-x-0 top-0 z-10 px-4 pt-3', isPhoneCollapsed && 'phone:hidden', !isPcSearch && 'not-phone:hidden')}>
          <label className="glass-field pointer-events-auto flex h-8 items-center gap-2 rounded-full px-3 max-md:h-11 max-md:px-3.5">
            <SearchIcon className="text-muted-foreground size-4 shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('talk.list.find')} aria-label={t('talk.list.find')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none max-md:text-base" />
          </label>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto max-md:pb-[var(--phone-foot,0px)]', isPcSearch && 'scroll-pt-14 pt-14 max-md:scroll-pt-[68px] max-md:pt-[68px]', !isPcSearch && 'phone:scroll-pt-[68px] phone:pt-[68px]', isPhoneCollapsed && 'phone:scroll-pt-0! phone:pt-0!')} onKeyDown={roomArrowKeys}>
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
                  className={cn('flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left', e.isActive ? 'md:bg-sel max-md:hover:bg-fill' : 'hover:bg-fill')}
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
      </div>
    </Pane>
  )
}

/** 맨 위 바로가기 한 줄 (시안 C안 .srow): 동그라미 36 + 이름 + 설명 한 줄. 지금 그 화면이면 방 줄과 같은 선택색 (지금은 회의실만 — 빠른 대화는 위 탭) */
function ShortcutRow({ kind, name, sub, pending = 0, isActive, onClick }: { kind: 'meeting'; name: string; sub: string; pending?: number; isActive: boolean; onClick: () => void }) {
  const label = [name, pending > 0 && t('chat.side.meetingPending', { count: pending })].filter(Boolean).join(' · ')
  return (
    <button type="button" aria-label={label} aria-current={isActive ? 'page' : undefined} onClick={onClick} className={cn('flex min-h-[52px] w-full items-center gap-2.5 px-4 py-2 text-left max-md:min-h-16', isActive ? 'md:bg-sel max-md:hover:bg-fill' : 'hover:bg-fill')}>
      <ShortcutIcon kind={kind} size={36} pending={pending} />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm leading-5 font-[650] max-md:text-base">{name}</b>
        <span className="text-muted-foreground truncate text-xs leading-[18px] max-md:text-sm">{sub}</span>
      </span>
    </button>
  )
}
