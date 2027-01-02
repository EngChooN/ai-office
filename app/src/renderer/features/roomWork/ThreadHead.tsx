import { useMemo, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useBackButton } from '@/mobile/backStack'
import { taskEndedAt, taskRowState } from '@shared/roomWork'
import { isShownInThread } from '@shared/taskThread'
import { fmtDate, t } from '@shared/i18n'
import type { Task } from '@shared/types'
import { CountBadge, RoomTitlePill } from '../talkKit'
import { useQueuedIds } from '../work/parts'
import { topStateText } from './controls'
import { StateMark } from './parts'
import { RoomWorkDetail } from './RoomWorkDetail'
import { closeThread, useTopOf } from './thread'

// 업무 대화방 머리 (docs/specs/task-thread.md R1·R4): [‹ 방 이름 n] · 업무 이름 알약(상태·담당·하위 진행) · 찾기.
// 채팅방 A안(90절)처럼 막힌 띠 없이 각각 떠 있다. 폰에서는 업무 이름이 잘리지 않게 뒤로 버튼에 화살표와 안 읽은 수만 둔다. 옆 칸이 없는 폭에서는 아래 요약 줄을 누르면 '업무 정보'가 시트로 열린다

export function ThreadHead({ task, roomName, roomUnread, isSearchOpen, onSearch }: { task: Task; roomName: string; /** 업무 대화를 보는 사이 단체방에 온 안 읽은 글 */ roomUnread: number; isSearchOpen: boolean; onSearch: () => void }) {
  const owner = useOffice((s) => s.staff.find((x) => x.id === task.assigneeId)?.name)
  const queued = useQueuedIds()
  const state = taskRowState(task, queued)
  const sub = useSubCount(task)
  const backRef = useBackButton(closeThread)
  const back = t('talk.backTo', { name: roomName })
  const subline = [topStateText(state), owner ?? t('talk.work.noOne'), task.status === 'done' ? fmtDate(taskEndedAt(task), { month: 'long', day: 'numeric' }) : sub ? t('rh.aside.sub', sub) : null].filter(Boolean).join(' · ')
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Button ref={backRef} variant="ghost" onClick={closeThread} data-thread-back aria-label={[back, roomUnread > 0 && t('chat.unread.count', { count: roomUnread })].filter(Boolean).join(' · ')} className="glass glass-btn text-primary h-[46px] max-w-[min(34%,200px)] min-w-0 shrink-0 gap-0.5 rounded-full pr-3.5 pl-2 text-sm font-semibold max-md:min-w-[46px] max-md:px-2.5">
        <ChevronLeftIcon className="size-5 shrink-0" />
        <span className="min-w-0 truncate max-md:hidden">{roomName}</span>
        {roomUnread > 0 && <span className="ml-1 flex shrink-0 max-md:ml-0.5"><CountBadge n={roomUnread} label={t('chat.unread.count', { count: roomUnread })} /></span>}
      </Button>
      <RoomTitlePill name={task.title} subline={subline} isLoaded icon={<StateMark state={state} size={32} />} className="max-w-[520px] flex-1 md:flex-initial" />
      <span className="flex-1 max-md:hidden" />
      <Button variant="ghost" size="icon" className="glass glass-btn size-[46px] shrink-0 rounded-full md:size-11" onClick={onSearch} aria-label={t('thread.search')} title={t('thread.search')} aria-expanded={isSearchOpen}>
        <SearchIcon className="size-5" />
      </Button>
    </div>
  )
}

/** 하위 업무 진행 (기획이 없으면 null) */
function useSubCount(task: Task): { done: number; total: number } | null {
  const tasks = useOffice((s) => s.tasks)
  return useMemo(() => {
    const children = tasks.filter((x) => x.parentId === task.id)
    const total = Math.max(children.length, task.plan?.subtasks.length ?? 0)
    return total > 0 ? { done: children.filter((x) => x.status === 'done').length, total } : null
  }, [tasks, task])
}

/** 옆 칸이 없는 폭(대화 1100 미만·폰)의 요약 줄: '요청 2건 · 하위 1/3 · 답 기다리는 글 1' — 누르면 요청 목록·하위 업무·버튼이 든 '업무 정보' */
export function ThreadSummaryLine({ task, room }: { task: Task; room: string | undefined }) {
  const [isOpen, setIsOpen] = useState(false)
  const chat = useOffice((s) => s.chat)
  const staff = useOffice((s) => s.staff)
  const topOf = useTopOf()
  const sub = useSubCount(task)
  const waiting = useMemo(() => {
    const pending = new Set(staff.flatMap((s) => s.approvals.map((a) => a.id)))
    return chat.filter((m) => m.approval && pending.has(m.approval.id) && isShownInThread(m, task.id, topOf)).length
  }, [chat, staff, task.id, topOf])
  const text = [t('thread.sum.requests', { count: task.requests?.length ?? 0 }), sub && t('rh.aside.sub', sub), waiting > 0 && t('thread.sum.wait', { count: waiting })].filter(Boolean).join(' · ')
  return (
    <div className="@min-[1100px]/chat:hidden">
      <button type="button" aria-haspopup="dialog" onClick={() => setIsOpen(true)} className={cn('lg-plate lgx-plate flex min-h-10 w-full min-w-0 items-center gap-2 rounded-2xl py-1.5 pr-3 pl-4 text-left text-[13px] leading-5 max-md:min-h-11 max-md:text-[15px]', waiting > 0 && '[--lg-tint:color-mix(in_srgb,var(--wait-bg)_35%,transparent)]')}>
        <b className="shrink-0 font-bold">{t('thread.info')}</b>
        <span className="text-muted-foreground min-w-0 flex-1 truncate">{text}</span>
        <ChevronRightIcon aria-hidden className="size-4 shrink-0 opacity-70" />
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} win={{ w: 560, h: 720 }}>
        <DialogContent aria-describedby={undefined} className="content-start gap-0 px-0 pt-0 [--dlg-px:0px] h-[min(80vh,720px)] phone:h-[92dvh] phone:px-0 phone:pt-[18px] phone:[--dlg-px:0px]">
          <DialogTitle className="px-4 pt-4 pr-14 pb-2 text-[22px] leading-7 font-bold">{t('thread.info')}</DialogTitle>
          <RoomWorkDetail room={room} taskId={task.id} onLeave={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
