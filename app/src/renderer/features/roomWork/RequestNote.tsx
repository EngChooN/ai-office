import { useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckIcon, CircleSlashIcon, FileTextIcon, MessageCircleIcon, PlusIcon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Segmented } from '@/components/ui/segmented'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { openWorkCard } from '@/features/work/workUi'
import { openTaskThread, ThreadContext } from './thread'
import { labRoomId, roomLabs } from '@shared/chatRooms'
import { RECENT_MS, roomWorkList, type RoomWorkItem } from '@shared/roomWork'
import { t, type TKey } from '@shared/i18n'
import { showsPlanLink } from '@shared/taskRequests'
import type { ChatMessage } from '@shared/types'

// 49절 A안: 대표가 일하는 중에 보낸 말풍선 바로 아래 "＋ '업무'에 추가 요청으로 기록했어요 · 바꾸기" (시안 room-history/a.html .note·#swapMenu).
// [바꾸기] = 떠 있는 유리 메뉴(PopMenu): 추가/수정 요청 고르기 · 이 방의 진행 중·3일 안에 끝난 업무로 옮기기 · 새 업무로 · 기록 안 함.
// 바뀐 말풍선은 본체가 chatUpdate로 보내 저절로 갈아 끼워지고, 폰(원격)에서도 맞게 돌려받은 말풍선을 store에 한 번 더 넣는다.

type MoveKind = 'add' | 'change'

const NOTE_KEY: Record<'initial' | MoveKind, TKey> = { initial: 'rh.note.initial', add: 'rh.note.add', change: 'rh.note.change' }
const MARK: Record<'initial' | MoveKind, string> = { initial: '＋', add: '＋', change: '✎' }
// 문구 안 업무 제목 자리 — 제목만 누를 수 있는 글자로 끼우려고 나눈다
const SLOT = '\u0000'

/** 옮길 수 있는 업무: 이 방의 진행 중 업무 + 3일 안에 끝난 업무 (지금 붙은 업무가 목록 밖이면 맨 앞에) */
function useMoveTargets(room: string | null | undefined, linkedId: string, isOpen: boolean): RoomWorkItem[] {
  const tasks = useOffice((s) => s.tasks)
  const labs = useOffice((s) => s.labs)
  return useMemo(() => {
    if (!isOpen) return []
    const labRooms = new Set(roomLabs(labs).map((l) => l.id))
    const now = Date.now()
    const list = roomWorkList(room, tasks, (id) => (labRooms.has(id) ? labRoomId(id) : undefined), now)
    const recent = list.past.flatMap((g) => g.items).filter((x) => now - (x.endedAt ?? 0) < RECENT_MS)
    const items = [...list.current, ...recent]
    if (items.some((x) => x.taskId === linkedId)) return items
    const linked = list.past.flatMap((g) => g.items).find((x) => x.taskId === linkedId)
    return linked ? [linked, ...items] : items
  }, [room, tasks, labs, linkedId, isOpen])
}

export function RequestNote({ message: m }: { message: ChatMessage }) {
  const linked = m.linkedTask
  const title = useOffice((s) => (linked ? s.tasks.find((x) => x.id === linked.taskId)?.title : undefined))
  const hasPlan = useOffice((s) => (linked ? Boolean(s.tasks.find((x) => x.id === linked.taskId)?.plan) : false))
  const pushChat = useOffice((s) => s.pushChat)
  const [isOpen, setIsOpen] = useState(false)
  const [opens, setOpens] = useState<'up' | 'down'>('down')
  const [kind, setKind] = useState<MoveKind>(linked?.kind === 'change' ? 'change' : 'add')
  const [isBusy, setIsBusy] = useState(false)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const targets = useMoveTargets(m.room, linked?.taskId ?? '', isOpen)
  const thread = useContext(ThreadContext)
  // '새 일'로 보낸 말은 붙은 업무가 없다 — 보낼 때 고른 값(taskRoute)으로 줄을 그린다. 잘못 보냈을 때 고치는 길은 [바꾸기]뿐이다
  const isNewJob = !linked && m.taskRoute?.kind === 'new'
  if (!isNewJob && (!linked || !title)) return null
  const canSwap = linked?.kind !== 'initial'

  const move = async (target: string, nextKind: MoveKind | undefined, close?: () => void) => {
    if (isBusy) return
    setIsBusy(true)
    try {
      const next = await window.office.moveTaskRequest(m.id, target, nextKind)
      if (!next) {
        showToast({ kind: 'err', title: t('rh.note.cantMove') })
        return
      }
      pushChat(next)
      close?.()
      showToast({ kind: 'ok', title: t(target === 'none' ? 'rh.note.toastNone' : 'rh.note.toastDone') })
    } catch {
      showToast({ kind: 'err', title: t('rh.note.toastFail') })
    } finally {
      setIsBusy(false)
    }
  }

  // 추가/수정 고르기: 지금 붙은 업무의 표시를 바로 바꾸고, 메뉴는 열어 둔다 (다른 업무로 옮길 때도 이 표시로)
  const pickKind = (v: MoveKind) => {
    setKind(v)
    if (linked && linked.kind !== v) void move(linked.taskId, v)
  }

  const onOpenChange = (next: boolean) => {
    if (next) {
      // 화면 아래쪽(최근 말)이면 위로 펼친다
      const rect = anchorRef.current?.getBoundingClientRect()
      setOpens(rect && rect.top > window.innerHeight / 2 ? 'up' : 'down')
      setKind(linked?.kind === 'change' ? 'change' : 'add')
    }
    setIsOpen(next)
  }

  return (
    <div data-request-note className="text-muted-foreground flex max-w-full min-w-0 flex-wrap items-center justify-end gap-x-1 text-right text-xs leading-[18px] max-md:text-[13px] max-md:leading-5">
      {linked && title ? <LinkedText linked={linked} title={title} isHere={thread?.taskId === linked.taskId} /> : <span className="min-w-0 [overflow-wrap:anywhere]">{t('thread.note.new')}</span>}
      {linked && showsPlanLink(linked, hasPlan) && (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
          <span aria-hidden>·</span>
          <button type="button" onClick={() => openWorkCard(linked.taskId, 'plan')} className="hit-44 text-primary relative rounded-full px-0.5 py-0.5 font-semibold hover:underline">
            {t('rh.note.viewPlan')}
          </button>
        </span>
      )}
      {canSwap && (
        <span ref={anchorRef} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
          <span aria-hidden>·</span>
          <PopMenu
            opens={opens}
            menuWidth={300}
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            label={t('rh.note.swap')}
            icon={t('rh.note.swap')}
            className="inline-flex"
            buttonClassName="hit-44 h-auto w-auto rounded-full px-0.5 py-0.5 text-xs leading-[18px] font-semibold text-primary hover:bg-transparent hover:underline max-md:text-[13px] max-md:leading-5"
          >
            {(close) => (
              <SwapMenu items={targets} linkedId={linked?.taskId ?? ''} kind={kind} isBusy={isBusy} onKind={pickKind} onMove={(target) => void move(target, target === 'none' || target === 'new' ? undefined : kind, close)} />
            )}
          </PopMenu>
        </span>
      )}
    </div>
  )
}

/** "＋ 'OO'에 추가 요청으로 기록했어요" — 업무 이름을 누르면 그 업무 대화방. 이미 그 업무 대화방이면 누를 수 없는 글자 */
function LinkedText({ linked, title, isHere }: { linked: NonNullable<ChatMessage['linkedTask']>; title: string; isHere: boolean }) {
  // 분류 대기: 리더가 추가·수정/새 일을 가르기 전 (76절) — 대표가 [바꾸기]로 직접 골라도 된다
  const isUnsorted = Boolean(linked.isUnsorted) && linked.kind !== 'initial'
  const [before, after] = t(isUnsorted ? 'rh.note.unsorted' : NOTE_KEY[linked.kind], { title: SLOT }).split(SLOT)
  return (
    <>
      <span aria-hidden className="font-bold">
        {isUnsorted ? '…' : MARK[linked.kind]}
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {before}
        {isHere ? (
          <b className="text-foreground font-semibold">{title}</b>
        ) : (
          <button type="button" onClick={() => void openTaskThread(linked.taskId)} className="text-foreground decoration-border hover:decoration-foreground relative font-semibold underline underline-offset-[3px] hit-44" aria-label={t('thread.openLabel', { title })}>
            {title}
          </button>
        )}
        {after}
      </span>
    </>
  )
}

function SwapMenu({ items, linkedId, kind, isBusy, onKind, onMove }: { items: RoomWorkItem[]; linkedId: string; kind: MoveKind; isBusy: boolean; onKind: (v: MoveKind) => void; onMove: (target: string) => void }) {
  const itemClass = 'min-h-10 w-full gap-2.5 px-3 phone:min-h-11 disabled:opacity-50'
  return (
    <>
      <p className="text-muted-foreground m-0 px-3 pt-1.5 pb-2 text-xs font-semibold max-md:text-[13px]">{t('rh.note.menuTitle')}</p>
      <Segmented<MoveKind>
        value={kind}
        onValueChange={onKind}
        aria-label={t('rh.note.menuTitle')}
        size="sm"
        className="mx-auto mb-2"
        options={[
          { value: 'add', label: t('rh.note.kindAdd'), disabled: isBusy },
          { value: 'change', label: t('rh.note.kindChange'), disabled: isBusy },
        ]}
      />
      {items.map((it) => {
        const isOn = it.taskId === linkedId
        return (
          <Row key={it.taskId} className={itemClass} isDisabled={isBusy} onClick={() => onMove(it.taskId)} title={it.title} icon={<span className="text-primary inline-flex w-[18px] shrink-0 justify-center">{isOn && <CheckIcon className="size-[18px]!" />}</span>}>
            <span className="min-w-0 flex-1 truncate">{it.title}</span>
            {it.kind === 'plan' ? <FileTextIcon className="text-muted-foreground size-[15px]!" aria-label={t('rh.note.planTask')} /> : <MessageCircleIcon className="text-muted-foreground size-[15px]!" aria-label={t('rh.note.chatTask')} />}
          </Row>
        )
      })}
      <div className="border-border mx-3 my-1.5 border-t" />
      <Row className={itemClass} isDisabled={isBusy} onClick={() => onMove('new')} icon={<PlusIcon className="text-primary size-[18px]!" />}>
        <span className="min-w-0 flex-1">{t('rh.note.toNew')}</span>
      </Row>
      <Row className={cn(itemClass, 'text-muted-foreground')} isDisabled={isBusy} onClick={() => onMove('none')} icon={<CircleSlashIcon className="size-[18px]!" />}>
        <span className="min-w-0 flex-1">{t('rh.note.toNone')}</span>
      </Row>
    </>
  )
}

/** PopMenuItem에 누르는 중(isBusy) 막기만 더한 한 줄 */
function Row({ icon, onClick, className, title, isDisabled, children }: { icon: ReactNode; onClick: () => void; className?: string; title?: string; isDisabled: boolean; children: ReactNode }) {
  return (
    <PopMenuItem icon={icon} title={title} className={cn(className, isDisabled && 'pointer-events-none opacity-50')} onClick={onClick}>
      {children}
    </PopMenuItem>
  )
}
