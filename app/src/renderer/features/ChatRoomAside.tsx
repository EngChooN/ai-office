import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import type { ChatGroup, Lab, Staff, Team } from '@shared/types'
import { chatRoomMembers, type ChatRoomInfo } from '@shared/chatRooms'
import { roomKey } from '@shared/chatUnread'
import { isShownWorking } from '@shared/delegation'
import { countsAsStaff } from '@shared/quickChat'
import type { RoomTaskState } from '@shared/roomWork'
import { t } from '@shared/i18n'
import { Avatar } from './StaffCard'
import { byShownStatus } from './chatRoomHooks'
import { statusMetaOf } from './status'
import { MoreLink, Pane, PaneHead } from './talkKit'
import { useRoomWork, useRoomWorkList } from './roomWork/controls'
import { DetailBack, RoomWorkDetail } from './roomWork/RoomWorkDetail'
import { RoomWorkListView } from './roomWork/RoomWorkListView'
import { RoomWorkSheet, useRoomWorkNav } from './roomWork/RoomWorkSheet'
import { StateMark } from './roomWork/parts'

export { QuitChip, useRoomWork } from './roomWork/controls'

// 대화방 오른쪽 칸(대화 폭 1100+ 280): '이 방의 업무' + 띠 아래 '이 방의 직원'(12-07 대표), 그 아래 폭에서는 방 머리 밑 진행 요약 줄을
// 누르면 같은 목록이 시트로. 49절 A안(12-07 대표 확정, 시안 room-history/a.html): 이 방의 모든 업무(기획 있는 큰 일 + 대화로 시킨 작은 일) —
// 지금 하는 일 위, 지난 업무(30일, 날짜별) 아래 + 더 보기. 줄을 누르면 같은 칸 안에서 상세(roomWork/RoomWorkDetail), ‹로 뒤로.
// 목록 계산은 shared/roomWork.ts roomWorkList

type RoomInfo = ChatRoomInfo<Team, Lab, ChatGroup>

/** '이 방의 직원'에 펼쳐 두는 사람 수 — 넘으면 '모두 보기 n명 ›' */
const PEOPLE_MAX = 6

/** 이 방의 직원 전부 (전체 방은 고용 직원 모두 — 방 머리 '직원 n명'과 같은 수), 일하는 사람 먼저 */
function useRoomStaff(room: RoomInfo | undefined): Staff[] {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const hired = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
    return [...(room ? chatRoomMembers(room, hired) : hired)].sort(byShownStatus)
  }, [staff, room])
}

/**
 * '이 방의 직원 n명 · 일하는 중 k' 머리 + 줄(얼굴·이름·리더·상태 점+글). 누르면 그 직원 패널.
 * 오른쪽 칸과 요약 줄 펼침이 같이 쓴다 — PEOPLE_MAX명이 넘으면 '모두 보기'로 펼친다
 */
function RoomPeople({ room, people }: { room: RoomInfo | undefined; people: Staff[] }) {
  const select = useOffice((s) => s.select)
  const [isAll, setIsAll] = useState(false)
  const working = people.filter(isShownWorking).length
  const shown = isAll ? people : people.slice(0, PEOPLE_MAX)
  return (
    <section aria-label={t('talk.people.title')} className="border-line border-t">
      <PaneHead className="pt-3" title={t('talk.people.title')} count={people.length} right={working > 0 ? <span className="text-muted-foreground text-xs">{t('talk.people.working', { count: working })}</span> : undefined} />
      {people.length === 0 && <p className="text-muted-foreground m-0 px-4 pt-1 pb-3 text-sm">{t('talk.people.empty')}</p>}
      {shown.map((s) => {
        const meta = statusMetaOf(s)
        return (
          <button key={s.id} type="button" onClick={() => select(s.id)} className="hover:bg-fill flex min-h-11 w-full items-center gap-2.5 px-4 py-1.5 text-left max-md:min-h-12">
            <Avatar avatar={s.avatar} name={s.name} teamId={s.teamId} className="size-7 shrink-0 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex min-w-0 items-center gap-1.5">
                <b className="min-w-0 truncate text-sm leading-5 font-semibold max-md:text-base">{s.name}</b>
                {room?.leadId === s.id && <span className="bg-sel text-primary-press inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-bold max-md:text-xs">{t('talk.lead')}</span>}
              </span>
              <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-[18px] max-md:text-sm">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', meta.dot)} />
                <span className="truncate">{meta.label}</span>
              </span>
            </span>
          </button>
        )
      })}
      {people.length > PEOPLE_MAX && (
        <div className="px-4 pb-1">
          <MoreLink onClick={() => setIsAll((v) => !v)}>{isAll ? t('talk.list.less') : t('talk.people.all', { count: people.length })}</MoreLink>
        </div>
      )}
    </section>
  )
}

/** 이 방 말풍선 가운데 아직 기다리는 결재·질문 수 */
export function useRoomPendingCount(room: string | undefined): number {
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const pending = new Set(staff.flatMap((s) => s.approvals.map((a) => a.id)))
    const k = roomKey(room)
    return chat.filter((m) => roomKey(m.room) === k && m.approval && pending.has(m.approval.id)).length
  }, [chat, staff, room])
}

/** 대화 폭 1100+ 오른쪽 칸: '이 방의 업무'(목록 ↔ 상세) + 목록일 때 띠 아래 '이 방의 직원' */
export function ChatRoomAside({ room: info, className }: { room: RoomInfo | undefined; className?: string }) {
  const room = info?.room
  const nav = useRoomWorkNav(room)
  const list = useRoomWorkList(room, nav.pastAll)
  const people = useRoomStaff(info)
  const setView = useOffice((s) => s.setView)
  const boxRef = useRef<HTMLDivElement>(null)
  // 목록 ↔ 상세를 바꾸면 맨 위부터 (칸 전체가 스크롤된다)
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 })
  }, [nav.openId])
  return (
    <Pane as="aside" label={t('talk.work.title')} className={cn('flex min-h-0 flex-col', className)}>
      <div ref={boxRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {nav.openId ? (
          <>
            <DetailBack onBack={nav.back} />
            <RoomWorkDetail room={room} taskId={nav.openId} />
          </>
        ) : (
          <>
            <PaneHead title={t('talk.work.title')} />
            <RoomWorkListView list={list} pastAll={nav.pastAll} onOpen={nav.open} onMore={nav.toggleMore} />
            <div className="border-line flex flex-col items-start border-t px-4 pt-1 pb-2">
              <MoreLink onClick={() => setView('inbox')}>{t('talk.work.inbox')}</MoreLink>
            </div>
            <RoomPeople room={info} people={people} />
          </>
        )}
      </div>
    </Pane>
  )
}

/** 요약 줄 앞 상태 동그라미 순서 (멈춤·확인 대기·답 기다림이 먼저) */
const MARK_ORDER: RoomTaskState[] = ['failed', 'review', 'waiting', 'working', 'queued', 'planned']
const MARK_MAX = 3

/**
 * 방 머리 밑 진행 요약 줄 (대화 폭 1100 미만, 시안 a.html .sumline): 상태 동그라미 + '업무 n개 진행 중 · …' + 둘째 줄 파랑 '추가·수정 요청 n개 반영 전'.
 * 기다리는 결재·멈춘 일·확인 대기가 있으면 노랑, 아니면 흰색. 누르면 '이 방의 업무' 시트(목록 → 상세)와 그 아래 '이 방의 직원'
 */
export function RoomSummaryLine({ room: info }: { room: RoomInfo | undefined }) {
  const room = info?.room
  const work = useRoomWork(room)
  const list = useRoomWorkList(room)
  const people = useRoomStaff(info)
  const pending = useRoomPendingCount(room)
  const [isOpen, setIsOpen] = useState(false)
  const { current, past, olderCount } = list
  // 업무가 없어도 지난 업무나 직원이 있으면 열 수 있다
  const canOpen = current.length > 0 || past.length > 0 || olderCount > 0 || people.length > 0
  const failed = current.filter((x) => x.state === 'failed').length
  const review = current.filter((x) => x.state === 'review').length
  const isPaused = !!work?.paused
  const unresolved = current.reduce((n, x) => n + (x.state === 'review' ? 0 : x.requests.unresolved), 0)
  const isCalm = pending === 0 && failed === 0 && !isPaused && review === 0
  const marks = MARK_ORDER.filter((s) => current.some((x) => x.state === s)).slice(0, MARK_MAX)
  const text =
    current.length > 0
      ? [
          t('rh.aside.sum.count', { count: current.length }),
          pending > 0 ? t('talk.sum.wait', { count: pending }) : null,
          isPaused ? t('talk.sum.paused') : null,
          review > 0 ? t('rh.aside.sum.review', { count: review }) : null,
          failed > 0 && !isPaused ? t('talk.sum.failed', { count: failed }) : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : pending > 0
        ? t('talk.sum.waitOnly', { count: pending })
        : past.length > 0 || olderCount > 0
          ? t('rh.aside.sum.idle')
          : t('talk.sum.none')
  return (
    <div className="@min-[1100px]/chat:hidden">
      <button
        type="button"
        aria-haspopup={canOpen ? 'dialog' : undefined}
        onClick={() => canOpen && setIsOpen(true)}
        className={cn('border-line flex w-full min-w-0 items-center gap-2.5 border-b py-2 pr-3 pl-4 text-left max-md:min-h-[52px]', isCalm ? 'bg-surface' : 'bg-wait-bg')}
      >
        {marks.length > 0 && (
          <span aria-hidden className="flex shrink-0 [&>*+*]:-ml-[5px]">
            {marks.map((s) => (
              <StateMark key={s} state={s} size={20} className="ring-surface ring-2" />
            ))}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 text-[13px] leading-5 font-bold [overflow-wrap:anywhere] max-md:text-[15px]">{text}</span>
          {unresolved > 0 && <span className="text-primary truncate text-xs leading-[18px] font-semibold max-md:text-sm">{t('rh.aside.sum.unresolved', { count: unresolved })}</span>}
        </span>
        {canOpen && <ChevronRightIcon aria-hidden className="size-4 shrink-0 opacity-70" />}
      </button>
      {canOpen && <RoomWorkSheet room={room} open={isOpen} onClose={() => setIsOpen(false)} people={<RoomPeople room={info} people={people} />} />}
    </div>
  )
}
