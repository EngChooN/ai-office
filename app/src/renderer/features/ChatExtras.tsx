// 대화방 메신저 기능 부품: 처리 상태 줄 · 답장 인용 · 방 안 카드(보고·기획안) · 예약 보내기 · 대화 찾기
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, CopyIcon, FileTextIcon, PlayIcon, ReplyIcon, SearchIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { keyName } from '@/lib/keyName'
import { useOffice } from '@/store'
import { fmtDate, t } from '@shared/i18n'
import { findRoom } from '@shared/chatRooms'
import { quickStaffIdOf } from '@shared/quickChat'
import { stepIndex } from '@shared/chatFind'
import { useChatGroups } from './chatRoomHooks'
import type { ChatDelivery, ChatMessage, ChatReservation, ChatReservationInput, ChatSearchHit, ChatTaskTarget, Staff } from '@shared/types'
import { isShownInRoom, isShownInThread } from '@shared/taskThread'
import { closeThread, openTaskThread, ThreadContext, threadForMessage, useThread, useTopOf } from './roomWork/thread'
import { TargetBar, TargetList, type ChatTargetState } from './roomWork/TargetBar'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { openWorkCard } from '@/features/work/workUi'
import { markReviewed } from '@/features/work/BoardCard'
import { reviewedAtOf, stepReviewStateOf } from '@shared/stepReview'
import { copyText } from '@/lib/copyText'
import { showToast } from '@/lib/toast'
import { useBackLayer } from '@/mobile/backStack'
import { BubbleMenuButton, ReplyBarLine, ReplyQuoteLine, useBubbleActions, type SheetAction } from './talkKit'
import { CancelButton } from './StopControls'
import { isSameSent } from '@shared/workSteps'
import { PlanMarksLegend, PlanStepTags, planStepMarks } from './work/PlanStepTags'

const TIME_FMT: Intl.DateTimeFormatOptions = { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }

/**
 * 말풍선으로 가기: 화면에 없으면(예전 대화) 앞뒤 대화를 불러와 끼운 뒤 간다.
 * 업무 대화방에만 있는 글이거나 지금 열린 업무의 글이면 그 업무 대화방에서, 아니면 단체방으로 돌아가 보여 준다
 */
export async function goToMessage(id: number, room?: string | null) {
  const st = useOffice.getState()
  const known = useThread.getState().messages.find((m) => m.id === id) ?? st.chat.find((m) => m.id === id)
  const around = known ? [] : await window.office.chatAround(id)
  const m = known ?? around.find((x) => x.id === id)
  const threadId = m && threadForMessage(m)
  if (threadId) return openTaskThread(threadId, id)
  closeThread()
  if (room !== undefined && (st.chatRoom ?? null) !== (room ?? null)) st.openChatRoom(room ?? null)
  if (!st.chat.some((x) => x.id === id)) st.mergeChat(around.length > 0 ? around : await window.office.chatAround(id))
  useOffice.getState().focusChat(id)
}

/** 하위 업무 줄 '보고로 가기': 그 카드를 끝내며 올린 보고 말풍선으로. 못 찾으면(지워진 옛 대화 등) 카드의 방 맨 아래로 가서 알려 준다 */
export async function goToTaskReport(taskId: string) {
  const link = await window.office.findTaskReport(taskId).catch(() => null)
  if (!link) return showToast(t('wk.sub.reportMissing'))
  // 같은 방이어도 대화 화면으로 옮겨 가야 한다 (업무 보드·대화방 업무 상세에서 누른다)
  useOffice.getState().openChatRoom(link.room || null)
  if (link.chatId !== undefined) return goToMessage(link.chatId)
  useOffice.setState({ chatToBottom: true })
  showToast(t('wk.sub.reportMissing'))
}

// ── 1. 처리 상태 ─────────────────────────────────────────

type ShownState = 'received' | 'queued' | 'working' | 'approval' | 'waiting' | 'done' | 'error' | 'stopped' | 'canceled'

/** 저장된 상태(받음·대기·완료…)에 직원의 지금 상태를 겹쳐 본다: 받은 지시를 지금 하는 중이면 '작업 중'·'결재 대기' */
function shownState(d: ChatDelivery, chatId: number, s: Staff | undefined): ShownState {
  if (d.state !== 'received' || !s?.progress) return d.state
  if (s.progress.chatId === chatId) return s.progress.state === 'approval' || s.status === 'waiting' ? 'approval' : s.status === 'working' ? 'working' : 'received'
  return s.progress.chatIds?.includes(chatId) ? 'queued' : 'received'
}

const STATE_KEY = {
  received: 'chat.delivery.received',
  queued: 'chat.delivery.queued',
  working: 'chat.delivery.working',
  approval: 'chat.delivery.approval',
  waiting: 'chat.delivery.waiting',
  done: 'chat.delivery.done',
  error: 'chat.delivery.error',
  stopped: 'chat.delivery.stopped',
  canceled: 'chat.delivery.canceled',
} as const

function StateMark({ state }: { state: ShownState }) {
  if (state === 'done') return <DuoIcon name="done" size={12} className="text-status-working" />
  if (state === 'received') return <DuoIcon name="done" size={12} className="text-status-working/70" />
  if (state === 'error') return <DuoIcon name="warn" size={12} className="text-status-error" />
  const color = state === 'working' ? 'bg-status-working animate-pulse' : state === 'approval' || state === 'waiting' || state === 'queued' ? 'bg-status-waiting' : 'bg-muted-foreground'
  return <span className={cn('inline-block size-1.5 shrink-0 rounded-full', color)} />
}

/** 내 메시지 아래: 받은 직원마다 어디까지 갔는지. 여러 명이면 묶어 보여 주고 누르면 펼친다 */
/** isStatic: 바탕화면 비서처럼 본 창 화면으로 옮겨 갈 수 없는 곳 — 보고 보기·결재·카드 이동 링크를 뺀다 */
export function DeliveryLine({ message: m, isStatic = false }: { message: ChatMessage; isStatic?: boolean }) {
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const [isOpen, setIsOpen] = useState(false)
  const list = m.deliveries ?? []
  if (list.length === 0) return null
  const rows = list.map((d) => {
    const s = staff.find((x) => x.id === d.staffId)
    return { d, s, name: s?.name ?? t('common.formerStaff'), state: shownState(d, m.id, s) }
  })
  const cardId = list.find((d) => d.taskId && tasks.some((x) => x.id === d.taskId))?.taskId
  const card = cardId ? tasks.find((x) => x.id === cardId) : undefined
  const cardLink = card && !isStatic && (
    <button type="button" onClick={() => openWorkCard(card.id)} title={t('chat.delivery.cardTitle')} className="hover:text-foreground max-w-48 truncate underline-offset-2 hover:underline">
      <DuoIcon name="meeting" size={14} className="mr-1" />{card.title}
    </button>
  )
  const cancelable = rows.filter((r) => sentOf(r.s, m.id))
  if (rows.length === 1) return <div className="text-muted-foreground flex flex-wrap items-center justify-end gap-x-2 text-[11px]"><DeliveryRow row={rows[0]} m={m} isStatic={isStatic} />{cardLink}</div>
  const count = (states: ShownState[]) => rows.filter((r) => states.includes(r.state)).length
  const done = count(['done'])
  const working = count(['working'])
  const waiting = count(['queued', 'waiting', 'received'])
  const attention = count(['approval', 'error'])
  return (
    <div className="text-muted-foreground flex flex-col items-end gap-0.5 text-[11px]">
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="hover:text-foreground flex flex-wrap items-center justify-end gap-x-2">
        <span className="flex items-center gap-1"><DuoIcon name="done" size={12} className="text-status-working" />{t('chat.delivery.summaryDone', { total: rows.length, count: done })}</span>
        {working > 0 && <span className="flex items-center gap-1"><StateMark state="working" />{t('chat.delivery.summaryWorking', { count: working })}</span>}
        {waiting > 0 && <span className="flex items-center gap-1"><StateMark state="waiting" />{t('chat.delivery.summaryWaiting', { count: waiting })}</span>}
        {attention > 0 && <span className="text-status-waiting flex items-center gap-1">{t('chat.delivery.summaryAttention', { count: attention })}</span>}
        <ChevronDownIcon className={cn('size-3 transition-transform', isOpen && 'rotate-180')} />
      </button>
      {(cancelable.length > 1 || (cancelable.length === 1 && !isOpen)) && (
        <CancelButton isStarted={cancelable.some((r) => sentOf(r.s, m.id)?.isStarted)} label={t(cancelable.length > 1 ? 'sent.cancelAll' : 'sent.cancel')} onCancel={() => cancelForAll(cancelable.map((r) => r.d.staffId), m.id)} />
      )}
      {isOpen && rows.map((r) => <DeliveryRow key={r.d.staffId} row={r} m={m} isStatic={isStatic} />)}
      {cardLink}
    </div>
  )
}

/** 아직 취소할 수 있는 말인지 (직원 쪽 목록 — 끝났거나 업무 카드로 넘어간 말은 없다) */
const sentOf = (s: Staff | undefined, chatId: number) => s?.sent?.find((x) => isSameSent(x, { chatId }))

async function cancelForAll(staffIds: string[], chatId: number) {
  const results = await Promise.all(staffIds.map((id) => window.office.cancelSent(id, { chatId })))
  return results.includes('unknown') ? 'unknown' : (results.find((r) => r !== 'gone') ?? 'gone')
}

function DeliveryRow({ row, m, isStatic }: { row: { d: ChatDelivery; s: Staff | undefined; name: string; state: ShownState }; m: ChatMessage; isStatic: boolean }) {
  const { d, s, name, state } = row
  const sent = sentOf(s, m.id)
  const minutes = state === 'working' && s ? Math.floor((Date.now() - s.statusSince) / 60_000) : 0
  const link = (label: string, onClick: () => void) =>
    !isStatic && (
      <button type="button" onClick={onClick} className="text-primary underline-offset-2 hover:underline">
        {label}
      </button>
    )
  return (
    <span className={cn('flex items-center gap-1', state === 'error' && 'text-status-error', state === 'approval' && 'text-status-waiting')}>
      <StateMark state={state} />
      {state === 'canceled' && d.isStarted ? t('sent.canceledBy', { name }) : t(STATE_KEY[state], { name })}
      {minutes > 0 && <span>· {t('chat.delivery.minutes', { count: minutes })}</span>}
      {state === 'done' && d.reportId && link(t('chat.delivery.viewReport'), () => void goToMessage(d.reportId!))}
      {state === 'approval' && s && link(t('chat.delivery.approve'), () => useOffice.getState().openStaffApprovals(s.id))}
      {(state === 'error' || state === 'stopped') && link(t('chat.delivery.retry'), () => useOffice.getState().setChatDraft(m.text, m.taskRoute))}
      {sent && <CancelButton isStarted={sent.isStarted} onCancel={() => window.office.cancelSent(d.staffId, { chatId: m.id })} />}
    </span>
  )
}

// ── 2. 답장 ──────────────────────────────────────────────

export const senderName = (from: string, staff: readonly Staff[]) => (from === 'me' ? t('chat.reply.me') : (staff.find((s) => s.id === from)?.name ?? t('common.formerStaff')))

/** 말풍선 위 인용: 누르면 원래 메시지로. isStatic이면 누를 수 없는 표시용 (바탕화면 비서) */
export function ReplyQuote({ reply, isMe, isStatic = false }: { reply: NonNullable<ChatMessage['replyTo']>; isMe: boolean; isStatic?: boolean }) {
  const staff = useOffice((s) => s.staff)
  return <ReplyQuoteLine name={senderName(reply.from, staff)} text={reply.text} isOnPrimary={isMe} onJump={isStatic ? undefined : () => void goToMessage(reply.id)} />
}

/** id로 글 찾기 — 단체방에서 불러온 글, 없으면 열린 업무 대화방의 글 */
export function useChatMessage(id: number | undefined): ChatMessage | undefined {
  const inThread = useThread((s) => (id === undefined ? undefined : s.messages.find((x) => x.id === id)))
  const inRoom = useOffice((s) => (id === undefined ? undefined : s.chat.find((x) => x.id === id)))
  return inRoom ?? inThread
}

const replyTo = (id: number) => useOffice.getState().setChatReply({ id, mode: 'reply' })

/** 말풍선 글 복사. toast면 성공도 알림으로(폰 시트는 닫히니), 아니면 버튼 글자만 바꾼다. 실패는 늘 알림 */
async function copyBubble(text: string, isToast: boolean): Promise<boolean> {
  const ok = await copyText(text)
  if (!ok) showToast({ kind: 'err', title: t('v3chat.bubble.copyFail') })
  else if (isToast) showToast({ kind: 'ok', title: t('chat.copied') })
  return ok
}

/** 말풍선에 마우스를 올리면 뜨는 작은 메뉴(PC): 답장 · 복사. 폰 배치에서는 숨기고 길게 누르기 시트를 쓴다 */
function BubbleMenu({ message: m, isMe, canReply, menuRef }: { message: ChatMessage; isMe: boolean; canReply: boolean; menuRef: RefObject<HTMLDivElement | null> }) {
  const [isCopied, setIsCopied] = useState(false)
  const hasText = m.text.trim() !== ''
  if (!canReply && !hasText) return null
  const copy = () => {
    void copyBubble(m.text, false).then((ok) => {
      if (!ok) return
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1200)
    })
  }
  return (
    <div ref={menuRef} className={cn('glass-menu text-popover-foreground absolute -top-3 z-10 hidden w-max gap-0.5 whitespace-nowrap rounded-(--r-menu) p-1.5 group-hover:flex group-focus-within:flex phone:hidden!', isMe ? 'left-0 -translate-x-2' : 'right-0 translate-x-2')}>
      {canReply && (
        <BubbleMenuButton onClick={() => replyTo(m.id)}>
          <ReplyIcon className="size-3" /> {t('chat.reply.action')}
        </BubbleMenuButton>
      )}
      {hasText && (
        <BubbleMenuButton onClick={copy}>
          <CopyIcon className="size-3" /> {isCopied ? t('chat.copied') : t('chat.copy')}
        </BubbleMenuButton>
      )}
    </div>
  )
}

/**
 * 말풍선 답장·복사 메뉴 (514): PC는 마우스 올림 버튼 그대로, 휴대폰 앱(폰·태블릿)은 손가락으로 약 450ms 길게 누르면 아래 시트.
 * 키보드·화면 읽기: 말풍선 안 ⋯ 버튼(초점이 오면 보임)·메뉴 키(Shift+F10)로 연다.
 * pressProps는 말풍선 div에, menu는 그 안에, sheet는 말풍선 밖에(포털이어도 React 이벤트가 말풍선으로 올라가지 않게) 둔다.
 * canReply: 답장 줄이 있는 입력칸(단체방)에서만 — 빠른 대화는 복사만
 */
export function useBubbleMenu(m: ChatMessage, { isMe, canReply }: { isMe: boolean; canReply: boolean }) {
  const menuRef = useRef<HTMLDivElement>(null)
  const hasText = m.text.trim() !== ''
  const actions = useMemo<SheetAction[]>(
    () => [
      ...(canReply ? [{ key: 'reply', label: t('chat.reply.action'), icon: <ReplyIcon />, onSelect: () => replyTo(m.id) }] : []),
      ...(hasText ? [{ key: 'copy', label: t('chat.copy'), icon: <CopyIcon />, onSelect: () => void copyBubble(m.text, true) }] : []),
    ],
    [canReply, hasText, m.id, m.text],
  )
  const focusHoverMenu = useCallback(() => menuRef.current?.querySelector<HTMLElement>('button')?.focus(), [])
  const { pressProps, trigger, sheet } = useBubbleActions({ actions, label: t('v3chat.bubble.menu'), preview: m.text.replace(/\s+/g, ' ').trim() || undefined, onDesktop: focusHoverMenu })
  const menu = (
    <>
      <BubbleMenu message={m} isMe={isMe} canReply={canReply} menuRef={menuRef} />
      {trigger}
    </>
  )
  return { pressProps, menu, sheet }
}

/** 입력칸 위 답장 줄 */
export function ReplyBar({ reply, onCancel }: { reply: { id: number; mode: 'reply' | 'redo' }; onCancel: () => void }) {
  const staff = useOffice((s) => s.staff)
  const m = useChatMessage(reply.id)
  if (!m) return null
  const title = t(reply.mode === 'redo' ? 'chat.reply.redoTo' : 'chat.reply.to', { name: senderName(m.from, staff) })
  return <ReplyBarLine className="mb-2" title={title} text={m.text.replace(/\s+/g, ' ')} onCancel={onCancel} />
}

// ── 3. 방 안 카드 (시안 chat.js .cc): 완료·중간 보고 · 기획안 ─────────

/** 방 안 카드 껍데기: 아이콘 + 제목 + 배지, 본문·버튼. 처리한 카드는 done 한 줄로 접고 '내용 펼치기 ▾'로 본문을 연다 */
export function RoomCard({ icon, title, badge, done, isErr, children, foot, footClassName, className }: { icon: ReactNode; title: ReactNode; badge?: ReactNode; done?: ReactNode; isErr?: boolean; children?: ReactNode; foot?: ReactNode; footClassName?: string; className?: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className={cn('bg-surface w-full max-w-[520px] min-w-0 overflow-hidden rounded-[20px] text-left shadow-[inset_0_0_0_1px_var(--line),var(--shadow-card)]', className)}>
      <div className="flex min-w-0 flex-wrap items-center gap-2 px-3.5 pt-3 pb-2">
        <span className="text-primary flex shrink-0 [&_svg]:size-[18px]">{icon}</span>
        <b className="min-w-0 flex-1 text-[15px] leading-[22px] [overflow-wrap:anywhere] max-md:text-base max-md:leading-6">{title}</b>
        {badge}
      </div>
      {done ? (
        <>
          <div className={cn('mx-2.5 mb-2.5 flex flex-wrap items-center gap-1.5 rounded-in px-2.5 py-1.5 text-[13px] leading-5 font-bold max-md:min-h-11 max-md:text-[15px]', isErr ? 'bg-err-bg text-err' : 'bg-ok-bg text-ok')}>
            {!isErr && <CheckIcon className="size-4 shrink-0" />}
            <span className="min-w-0 flex-1">{done}</span>
            {children && (
              <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="text-primary flex items-center gap-0.5 text-xs font-semibold max-md:min-h-11 max-md:text-sm">
                {t(isOpen ? 'talk.card.fold' : 'talk.card.unfold')}
                <ChevronDownIcon className={cn('size-3.5 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} />
              </button>
            )}
          </div>
          {isOpen && children && <div className="flex min-w-0 flex-col gap-1.5 px-3.5 pb-3 text-[13px] leading-5 max-md:text-base max-md:leading-6">{children}</div>}
        </>
      ) : (
        <>
          {children && <div className="flex min-w-0 flex-col gap-1.5 px-3.5 pb-3 text-[13px] leading-5 max-md:text-base max-md:leading-6">{children}</div>}
          {foot && <div className={cn('flex flex-wrap items-center gap-2 px-3.5 pb-3.5 [&>button]:min-w-fit [&>button]:flex-[1_1_120px]', footClassName)}>{foot}</div>}
        </>
      )}
    </div>
  )
}

/** 착수·중간 보고 이름표 — '착수 보고' · '중간 보고 · 2/3단계' (단계 정보가 없으면 '중간 보고'만) */
export const progressReportTitle = (m: Pick<ChatMessage, 'reportKind' | 'reportStep'>) =>
  m.reportKind === 'start' ? t('talk.card.startReport') : m.reportStep ? t('talk.card.stepReportOf', { index: m.reportStep.index, total: m.reportStep.total }) : t('talk.card.stepReport')

/**
 * 착수·중간 보고 카드. 기획 단계 카드가 검토 대기이고 이 보고가 그 카드의 마지막 보고면 [검토 완료]·'업무 카드 열기' (12-19 대표 요청).
 * 처리됨은 메시지가 아니라 카드 상태로 판단해 결재함에서 눌러도 '검토 완료 · 시각'으로 보인다. 착수 보고·연습·읽기 전용 방은 버튼 없음
 */
export function StepReportCard({ message: m, children }: { message: ChatMessage; children: ReactNode }) {
  const task = useOffice((s) => (m.taskId ? s.tasks.find((x) => x.id === m.taskId) : undefined))
  const thread = useContext(ThreadContext)
  const [isBusy, setIsBusy] = useState(false)
  const state = stepReviewStateOf(m, task, !!thread?.isReadOnly)
  const icon = m.reportKind === 'start' ? <PlayIcon /> : <FileTextIcon />
  if (state === 'done' && task)
    return (
      <RoomCard icon={icon} title={progressReportTitle(m)} done={t('talk.card.reviewedAt', { time: fmtDate(reviewedAtOf(task), { hour: '2-digit', minute: '2-digit', hour12: false }) })}>
        {children}
      </RoomCard>
    )
  const review = async () => {
    if (!task || isBusy) return
    setIsBusy(true)
    // 성공하면 카드가 '완료'로 바뀌며 버튼이 초록 줄로 바뀐다 — 실패할 때만 다시 누를 수 있게
    if (!(await markReviewed(task))) setIsBusy(false)
  }
  return (
    <RoomCard
      icon={icon}
      title={progressReportTitle(m)}
      foot={
        state === 'ask' && (
          <>
            <Button size="sm" disabled={isBusy} aria-busy={isBusy || undefined} onClick={() => void review()}>
              {t('talk.card.reviewDone')}
            </Button>
            <span className="flex basis-full flex-wrap gap-x-3">
              <Button variant="ghost" size="sm" onClick={() => m.taskId && openWorkCard(m.taskId)} title={t('chat.delivery.cardTitle')} className="h-auto min-w-0 px-0 text-xs hover:bg-transparent hover:underline active:bg-transparent max-md:min-h-11 max-md:text-sm phone:min-h-11 phone:text-sm">
                {t('talk.card.openCard')}
              </Button>
            </span>
          </>
        )
      }
    >
      {children}
    </RoomCard>
  )
}

/** 완료 보고 카드: '확인했어요'(파랑) / '수정 요청', 아래 '더 자세히'·'카드 열기'. 확인하면 '확인했어요 · 시각' 한 줄로 접는다 */
export function ReportCard({ message: m, children }: { message: ChatMessage; children: ReactNode }) {
  const hasCard = useOffice((s) => Boolean(m.taskId && s.tasks.some((x) => x.id === m.taskId)))
  const title = t('talk.card.report')
  // 업무 대화방 안이면 '더 자세히'도 그 업무로, 읽기 전용(끝난 지 3일 지남)이면 '카드 열기'만 남긴다
  const thread = useContext(ThreadContext)
  const canAct = !thread?.isReadOnly
  if (m.isPractice)
    return (
      <RoomCard icon={<FileTextIcon />} title={title} foot={<PracticeReportDone message={m} />}>
        {children}
      </RoomCard>
    )
  if (m.reaction?.kind === 'like')
    return (
      <RoomCard icon={<FileTextIcon />} title={title} done={t('talk.card.checked', { time: fmtDate(m.reaction.at, { hour: '2-digit', minute: '2-digit', hour12: false }) })}>
        {children}
        {canAct && (
          <button type="button" onClick={() => void window.office.reactChat(m.id, 'none')} className="text-muted-foreground w-fit text-xs underline-offset-2 hover:underline">
            {t('chat.quick.unlike')}
          </button>
        )}
      </RoomCard>
    )
  const redo = () => {
    const st = useOffice.getState()
    st.setChatReply({ id: m.id, mode: 'redo' })
    st.setChatDraft(t('chat.quick.redoPrefix'))
  }
  return (
    <RoomCard
      icon={<FileTextIcon />}
      title={title}
      foot={
        (canAct || hasCard) && (
          <>
            {canAct && (
              <>
                <Button size="sm" onClick={() => void window.office.reactChat(m.id, 'like')} title={t('chat.quick.likeTitle')}>
                  {t('talk.card.check')}
                </Button>
                <Button size="sm" variant="secondary" onClick={redo}>
                  {t('talk.card.revise')}
                </Button>
              </>
            )}
            <span className="flex basis-full flex-wrap gap-x-3">
              {canAct && (
                <button type="button" onClick={() => void window.office.sendChat(t('chat.quick.moreText'), [], m.room, 'wait', m.id, thread ? { kind: 'task', taskId: thread.taskId, inThread: true } : undefined)} className="text-primary text-xs font-semibold hover:underline max-md:min-h-11 max-md:text-sm">
                  {t('talk.card.more')}
                </button>
              )}
              {hasCard && (
                <button type="button" onClick={() => m.taskId && openWorkCard(m.taskId)} title={t('chat.delivery.cardTitle')} className="text-primary text-xs font-semibold hover:underline max-md:min-h-11 max-md:text-sm">
                  {t('talk.card.openCard')}
                </button>
              )}
            </span>
          </>
        )
      }
    >
      {children}
    </RoomCard>
  )
}

/** 업무 연습의 완료 보고: [결과 보기] — 연습 카드의 보고 탭을 연다 (연습 엔진이 '결과 받기' 걸음으로 받는다) */
function PracticeReportDone({ message: m }: { message: ChatMessage }) {
  const hasCard = useOffice((s) => Boolean(m.taskId && s.tasks.some((x) => x.id === m.taskId)))
  if (!m.taskId || !hasCard) return null
  return (
    <Button size="sm" className="mt-1 w-fit" onClick={() => openWorkCard(m.taskId!, 'report')}>
      {t('pending.toast.seeResult')}
    </Button>
  )
}

/** 기획안 카드에 펼쳐 두는 하위 업무 수 */
const SUBTASKS_SHOWN = 3

/**
 * 기획안 카드 (방 안에서 바로 승인·수정 요청): 하위 업무·담당, '자세히'(기획안 원문), '기획안 전체 보기 ›'(결재함).
 * 승인한 카드는 '대표 승인' 한 줄로 접고, 수정 요청·새 기획안으로 바뀜·닫힘은 배지로
 */
export function PlanNotice({ plan }: { plan: NonNullable<ChatMessage['plan']> }) {
  const task = useOffice((s) => s.tasks.find((x) => x.id === plan.taskId))
  const cur = task?.plan
  const status = !cur ? 'closed' : cur.proposedAt !== plan.proposedAt ? 'replaced' : cur.status === 'waiting' ? 'waiting' : cur.status === 'approved' ? 'approved' : 'revise'
  const [isRevising, setIsRevising] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isFailed, setIsFailed] = useState(false)
  const subtasks = cur && cur.proposedAt === plan.proposedAt ? cur.subtasks : []
  // 단계 표시(동시에 진행·바로 넘김) — 펼쳐 둔 단계에만 달고, 뜻은 그 표시가 보일 때만 아래 한 줄씩
  const marks = cur && subtasks.length ? planStepMarks(cur, task?.isPractice).slice(0, SUBTASKS_SHOWN) : []
  const review = async (isApproved: boolean) => {
    setIsBusy(true)
    setIsFailed(false)
    try {
      await window.office.reviewPlan(plan.taskId, isApproved, isApproved ? '' : feedback.trim())
      setIsRevising(false)
      setFeedback('')
    } catch {
      setIsFailed(true)
    } finally {
      setIsBusy(false)
    }
  }
  const title = t('talk.card.planTitle', { title: task?.title ?? '' })
  const body = (
    <>
      {subtasks.length > 0 && (
        <dl className="border-line m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-t pt-2">
          {subtasks.slice(0, SUBTASKS_SHOWN).map((st, i) => (
            <div key={i} className="contents">
              <dt className="text-muted-foreground font-semibold">{st.assigneeName || t('talk.work.noOne')}</dt>
              <dd className="m-0 [overflow-wrap:anywhere]">
                {st.title}
                <PlanStepTags marks={marks[i]} />
              </dd>
            </div>
          ))}
          {subtasks.length > SUBTASKS_SHOWN && <dd className="text-muted-foreground col-span-2 m-0 text-xs">{t('talk.card.planMore', { count: subtasks.length - SUBTASKS_SHOWN })}</dd>}
        </dl>
      )}
      <PlanMarksLegend marks={marks} />
      {status === 'revise' && cur?.feedback && <p className="text-muted-foreground m-0 text-xs [overflow-wrap:anywhere]">{t('chat.plan.feedback', { text: cur.feedback })}</p>}
      {cur?.spec && (
        <details className="group">
          <summary className="text-muted-foreground flex cursor-pointer list-none items-center gap-1 text-xs font-semibold max-md:min-h-11 max-md:text-sm">
            {t('talk.card.detail')}
            <ChevronDownIcon className="size-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="bg-surface-2 mt-1 max-h-60 overflow-y-auto rounded-in p-2.5 text-xs leading-[18px] whitespace-pre-wrap [overflow-wrap:anywhere]">{cur.spec}</div>
        </details>
      )}
      <button type="button" onClick={() => useOffice.getState().openPlanInInbox(plan.taskId)} className="text-primary w-fit text-[13px] font-semibold hover:underline max-md:min-h-11 max-md:text-sm">
        {t('talk.card.planAll')}
      </button>
    </>
  )
  if (status === 'approved')
    return (
      <RoomCard icon={<FileTextIcon />} title={title} done={t('talk.card.planApproved')}>
        {body}
      </RoomCard>
    )
  const badge = status === 'waiting' ? <Badge variant="wait">{t('chat.plan.waiting')}</Badge> : <Badge variant="neutral">{t(`chat.plan.${status}`)}</Badge>
  return (
    <RoomCard
      icon={<FileTextIcon />}
      title={title}
      badge={badge}
      foot={
        status === 'waiting' &&
        (isRevising ? (
          <div className="flex w-full flex-col gap-2">
            <textarea
              autoFocus
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t('talk.card.revisePlaceholder')}
              aria-label={t('talk.card.revise')}
              rows={2}
              className="bg-fill w-full resize-none rounded-in px-3 py-2 text-sm outline-none max-md:text-base"
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={isBusy || !feedback.trim()} onClick={() => void review(false)}>
                {t('talk.card.reviseSend')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setIsRevising(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button size="sm" disabled={isBusy} onClick={() => void review(true)}>
              {isBusy ? t('approval.processing') : t('talk.card.approve')}
            </Button>
            <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => setIsRevising(true)}>
              {t('talk.card.revise')}
            </Button>
          </>
        ))
      }
    >
      {body}
      {isFailed && <p className="text-err m-0 text-xs">{t('secretary.approvals.failed')}</p>}
    </RoomCard>
  )
}

// ── 6. 예약·반복 보내기 ──────────────────────────────────

const at = (base: Date, dayOffset: number, hour: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, 0).getTime()
const nextMonday9 = (now: Date) => at(now, ((8 - now.getDay()) % 7) || 7, 9)
const dayNames = () => t('chat.reserve.dayNames').split(',')

export function repeatLabel(r: Pick<ChatReservation, 'weekdays' | 'time'>) {
  const days = [...(r.weekdays ?? [])].sort()
  const label = days.length === 7 ? t('chat.reserve.everyDay') : days.join(',') === '1,2,3,4,5' ? t('chat.reserve.weekdays') : t('chat.reserve.every', { days: days.map((d) => dayNames()[d]).join('·') })
  return t('chat.reserve.repeatWhen', { days: label, time: r.time ?? '' })
}

type ReservePick = { kind: 'once'; at: number } | { kind: 'repeat'; time: string; weekdays: number[] }

/** 예약이 갈 업무: 단체방은 바꿀 수 있는 '받는 업무', 업무 대화방은 그 업무로 고정 */
export type ReserveTarget = { title: string; target?: ChatTargetState }

function ReserveTargetRow({ title, target }: ReserveTarget) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="border-line flex flex-col gap-1 border-b px-1 pt-0.5 pb-1.5">
      <TargetBar isPlain title={title} isPicked={target?.isPicked} note={target?.isFromReply ? t('thread.target.reply') : undefined} isOpen={isOpen} onChange={target && (() => setIsOpen((v) => !v))} />
      {target && isOpen && <TargetList target={target} onPicked={() => setIsOpen(false)} />}
    </div>
  )
}

/** 보내기 옆 ▾ 메뉴: 받는 업무 · 지금 보내기 · 예약 시각 버튼 · 반복 버튼 · 직접 고르기 */
export function ReserveMenu({ goesTo, onPick, onSendNow, onClose }: { goesTo?: ReserveTarget; onPick: (p: ReservePick) => void; onSendNow: () => void; onClose: () => void }) {
  const now = new Date()
  const [custom, setCustom] = useState<'once' | 'repeat' | null>(null)
  const [when, setWhen] = useState(() => {
    const d = new Date(at(now, 1, 9))
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T09:00`
  })
  const [time, setTime] = useState('09:00')
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [error, setError] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  useBackLayer(true, onClose)
  const pill = 'hover:bg-accent rounded-full border px-2 py-0.5 text-[11px] max-md:min-h-11 max-md:px-3 max-md:text-sm'
  const today18 = at(now, 0, 18)
  const save = () => {
    if (custom === 'once') {
      const ms = new Date(when).getTime()
      if (!Number.isFinite(ms) || ms <= Date.now()) return setError(t('chat.reserve.past'))
      return onPick({ kind: 'once', at: ms })
    }
    if (days.length === 0) return setError(t('chat.reserve.noDays'))
    onPick({ kind: 'repeat', time, weekdays: days })
  }
  // 폰은 ＋·전달 방식 메뉴처럼 화면 아래 시트(덮개 + 손잡이), 버튼은 44px 이상. 덮개를 누르면 바깥 누르기로 닫힌다
  return (
    <>
      <div aria-hidden className="fixed inset-0 z-30 bg-overlay md:hidden" />
      <div ref={ref} role="menu" aria-label={t('talk.mode.reserve')} className="glass-menu text-popover-foreground absolute right-4 bottom-full z-20 mb-1 flex max-h-[min(70dvh,560px)] w-72 flex-col gap-1 overflow-y-auto rounded-(--r-menu) p-1.5 text-sm max-md:fixed max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:z-40 max-md:mb-0 max-md:max-h-[80dvh] max-md:w-auto max-md:overflow-y-auto max-md:rounded-t-card max-md:rounded-b-none max-md:px-3 max-md:pt-2 max-md:pb-[34px] max-md:text-base max-md:before:mx-auto max-md:before:mb-2 max-md:before:block max-md:before:h-[5px] max-md:before:w-9 max-md:before:shrink-0 max-md:before:rounded-[3px] max-md:before:bg-(--grabber)">
        {goesTo && <ReserveTargetRow {...goesTo} />}
        <button type="button" onClick={onSendNow} className="hover:bg-accent flex justify-between rounded-(--r-menu-item) px-2 py-1 text-left max-md:min-h-12 max-md:items-center">
          <span>➤ {t('chat.reserve.sendNow')}</span>
          <span className="text-muted-foreground text-[11px]">Enter</span>
        </button>
        <span className="text-muted-foreground px-2 pt-1 text-[10px]"><IconText text={t('chat.reserve.onceGroup')} size={11} /></span>
        <div className="flex flex-wrap gap-1 px-2 pb-1">
          {today18 > Date.now() && (
            <button type="button" className={pill} onClick={() => onPick({ kind: 'once', at: today18 })}>
              {t('chat.reserve.today18')}
            </button>
          )}
          <button type="button" className={pill} onClick={() => onPick({ kind: 'once', at: at(now, 1, 9) })}>
            {t('chat.reserve.tomorrow9')}
          </button>
          <button type="button" className={pill} onClick={() => onPick({ kind: 'once', at: nextMonday9(now) })}>
            {t('chat.reserve.monday9')}
          </button>
          <button type="button" className={cn(pill, custom === 'once' && 'bg-accent')} onClick={() => setCustom('once')}>
            {t('chat.reserve.custom')}
          </button>
        </div>
        <span className="text-muted-foreground px-2 text-[10px]"><IconText text={t('chat.reserve.repeatGroup')} size={11} /></span>
        <div className="flex flex-wrap gap-1 px-2 pb-1">
          <button type="button" className={pill} onClick={() => onPick({ kind: 'repeat', time: '09:00', weekdays: [0, 1, 2, 3, 4, 5, 6] })}>
            {t('chat.reserve.daily9')}
          </button>
          <button type="button" className={pill} onClick={() => onPick({ kind: 'repeat', time: '09:00', weekdays: [1, 2, 3, 4, 5] })}>
            {t('chat.reserve.weekdays9')}
          </button>
          <button type="button" className={pill} onClick={() => onPick({ kind: 'repeat', time: '09:00', weekdays: [1] })}>
            {t('chat.reserve.monday9Weekly')}
          </button>
          <button type="button" className={cn(pill, custom === 'repeat' && 'bg-accent')} onClick={() => setCustom('repeat')}>
            {t('chat.reserve.customRepeat')}
          </button>
        </div>
        {custom && (
          <div className="flex flex-col gap-2 border-t px-2 pt-2 pb-1">
            <span className="text-xs font-medium">{t(custom === 'once' ? 'chat.reserve.pickTitle' : 'chat.reserve.repeatTitle')}</span>
            {custom === 'once' ? (
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="bg-background rounded-md border px-2 py-1 text-xs" />
            ) : (
              <>
                <div className="flex gap-1">
                  {dayNames().map((name, d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={days.includes(d)}
                      onClick={() => setDays((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d]))}
                      className={cn('size-7 rounded-full border text-[11px]', days.includes(d) && 'bg-primary text-primary-foreground border-primary')}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="bg-background w-28 rounded-md border px-2 py-1 text-xs" />
              </>
            )}
            {error && <span className="text-status-error text-[11px]">{error}</span>}
            <div className="flex gap-1">
              <Button size="sm" className="h-7 text-xs" onClick={save}>
                {t('chat.reserve.save')}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setCustom(null)}>
                {t('chat.reserve.close')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

export function reservationInput(pick: ReservePick, text: string, room: string | null, attachments: ChatReservationInput['attachments'], taskTarget?: ChatTaskTarget): ChatReservationInput {
  return { id: crypto.randomUUID(), text, room, enabled: true, ...(attachments?.length ? { attachments } : {}), ...(taskTarget ? { taskTarget } : {}), ...pick }
}

/** 예약이 갈 업무 이름 (값이 없는 예전 예약은 없음) */
function ReservationGoesTo({ target }: { target: ChatTaskTarget | undefined }) {
  const title = useOffice((s) => (target?.kind === 'task' ? s.tasks.find((x) => x.id === target.taskId)?.title : undefined))
  if (!target) return null
  // 업무가 지워졌으면 새 일로 나간다 (앱 뒤쪽 예약 규칙과 같다)
  const name = target.kind === 'none' ? t('thread.target.none') : (title ?? t('thread.target.new'))
  return (
    <span className="text-muted-foreground min-w-0 basis-full truncate text-[11px] max-md:text-[13px]" title={name}>
      {t('thread.target.label')} {name}
    </span>
  )
}

/** 입력칸 위: 이 방의 예약·반복 카드 (놓친 예약은 보낼지 묻는다). taskId가 있으면(업무 대화방) 그 업무로 갈 것만 */
export function ReservationCards({ room, taskId }: { room: string | undefined; taskId?: string }) {
  const list = useOffice((s) => s.chatReservations)
  const topOf = useTopOf()
  const items = useMemo(() => (list ?? []).filter((r) => (taskId ? r.taskTarget?.kind === 'task' && !!r.taskTarget.taskId && topOf(r.taskTarget.taskId) === taskId : (r.room ?? null) === (room ?? null))), [list, room, taskId, topOf])
  if (items.length === 0) return null
  const act = (id: string, action: Parameters<typeof window.office.chatReservationAction>[1]) => void window.office.chatReservationAction(id, action)
  const edit = (r: ChatReservation) => {
    useOffice.getState().setChatDraft(r.text, r.taskTarget)
    act(r.id, 'cancel')
  }
  // 폰은 누르는 칸 44px 이상·글자 14, 카드는 줄을 넘겨 버튼을 아래로. 대기 카드와 같은 평면 카드(46절 A) — 불투명 바탕에 색을 섞어 뒤 글자가 비치지 않게
  const btn = 'bg-fill hover:bg-fill-hover text-foreground min-h-7 rounded-full px-3 text-[11px] font-medium shrink-0 max-md:min-h-11 max-md:px-4 max-md:text-sm'
  const primary = 'bg-primary text-primary-foreground hover:bg-primary/90 min-h-7 rounded-full px-3 text-[11px] font-semibold shrink-0 max-md:min-h-11 max-md:px-4 max-md:text-sm'
  return (
    <div className="mx-auto mb-2 flex max-w-3xl flex-col gap-1.5">
      {items.map((r) => {
        const when = r.kind === 'once' ? fmtDate(r.at ?? 0, { ...TIME_FMT, weekday: 'short' }) : repeatLabel(r)
        if (r.isMissed)
          return (
            <div key={r.id} className="border-status-waiting/40 flex flex-wrap items-center gap-2 rounded-2xl border bg-[color-mix(in_srgb,var(--status-waiting)_10%,var(--surface))] px-3.5 py-2 text-xs">
              <span className="text-status-waiting shrink-0 text-[11px] font-semibold"><IconText text={t('chat.reserve.missed', { when: fmtDate(r.missedAt ?? r.at ?? 0, TIME_FMT) })} size={12} /></span>
              <span className="min-w-0 flex-1 truncate">{r.text}</span>
              {!taskId && <ReservationGoesTo target={r.taskTarget} />}
              <span className="text-muted-foreground basis-full text-[11px]">{t('chat.reserve.missedAsk')}</span>
              <button type="button" className={primary} onClick={() => act(r.id, 'send')}>{t('chat.reserve.sendNow')}</button>
              <button type="button" className={btn} onClick={() => act(r.id, 'skip')}>{t('chat.reserve.skip')}</button>
            </div>
          )
        return (
          <div key={r.id} className={cn('border-primary/45 flex flex-wrap items-center gap-2 rounded-2xl border bg-[color-mix(in_srgb,var(--primary)_5%,var(--surface))] px-3.5 py-2 text-xs max-md:text-sm', !r.enabled && 'opacity-60')}>
            <span className="text-primary shrink-0 text-[11px] font-semibold">
              <DuoIcon name={r.kind === 'once' ? 'schedule' : 'repeat'} size={13} className="mr-1" />{when}
              {!r.enabled && ` · ${t('chat.reserve.paused')}`}
              {r.kind === 'repeat' && r.sentCount > 0 && ` · ${t('chat.reserve.sentCount', { count: r.sentCount })}`}
            </span>
            <span className="min-w-0 flex-1 truncate max-md:basis-full">{r.text}</span>
            {r.kind === 'once' && <button type="button" className={primary} onClick={() => act(r.id, 'send')}>{t('chat.reserve.sendNow')}</button>}
            {r.kind === 'repeat' && <button type="button" className={btn} onClick={() => act(r.id, r.enabled ? 'pause' : 'resume')}>{t(r.enabled ? 'chat.reserve.pause' : 'chat.reserve.resume')}</button>}
            <button type="button" className={btn} title={t('chat.reserve.editTitle')} onClick={() => edit(r)}>{t('chat.reserve.edit')}</button>
            <button type="button" className={btn} onClick={() => act(r.id, 'cancel')}>{t('chat.reserve.cancel')}</button>
            {!taskId && <ReservationGoesTo target={r.taskTarget} />}
          </div>
        )
      })}
    </div>
  )
}

// ── 8. 대화 찾기 ─────────────────────────────────────────

const SEARCH_DEBOUNCE_MS = 250

/** 방 제목 아래 찾기 줄: 이 방(↑↓로 하나씩 이동) · 모든 방(결과 목록). taskId가 있으면(업무 대화방) 그 업무 글에서만 찾는다 */
export function ChatSearch({ room, taskId, onClose, onQuery }: { room: string | undefined; taskId?: string; onClose: () => void; onQuery: (q: string) => void }) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'room' | 'all'>('room')
  const [hits, setHits] = useState<ChatSearchHit[]>([])
  const [index, setIndex] = useState(0)
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const staff = useOffice((s) => s.staff)
  const topOf = useTopOf()
  const isInScope = (m: ChatMessage) => (taskId ? isShownInThread(m, taskId, topOf) : scope === 'all' || isShownInRoom(m))
  useEffect(() => {
    const q = query.trim()
    onQuery(q)
    if (!q) return setHits([])
    const timer = setTimeout(() => {
      void window.office.searchChat(q, scope === 'all' ? undefined : (room ?? null)).then((found) => {
        // 지금 보는 대화에 있는 글만 — 업무 대화방에만 있는 글은 '모든 방'에서 나온다
        const list = found.filter((h) => isInScope(h.message))
        setHits(list)
        setIndex(0)
        if (scope === 'room' && list[0]) void goToMessage(list[0].message.id)
      })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 찾는 말·범위·방이 바뀔 때만
  }, [query, scope, room])
  useEffect(() => () => onQuery(''), [onQuery])
  const move = (step: number) => {
    const next = stepIndex(index, step, hits.length)
    if (next === null) return
    setIndex(next)
    void goToMessage(hits[next].message.id)
  }
  const roomName = (r: string | undefined) => {
    // 빠른 대화 방은 팀·랩·그룹 목록에 없다 — 그 대화 제목으로 (누르면 goToMessage가 그 방을 연다)
    const quickId = quickStaffIdOf(r)
    if (quickId) {
      const q = staff.find((s) => s.id === quickId)
      return `${t('quick.section')} · ${q?.quickTitle || t('quick.untitled')}`
    }
    return findRoom(r, teams, labs, groups)?.name ?? t('chat.room.allName')
  }
  return (
    <div className="relative mt-2">
      <SearchField query={query} onChange={setQuery} total={hits.length} index={index} onMove={scope === 'room' ? move : undefined} onClose={onClose}>
        {/* 찾는 범위 = 하나만 고르기라 작은 Segmented (25절). 입력 알약(40/48)보다 낮게 — 위아래 4px씩 띄운다 (109절) */}
        {!taskId && (
          <Segmented<'room' | 'all'>
            aria-label={t('chat.search.thisRoom') + ' / ' + t('chat.search.allRooms')}
            value={scope}
            onValueChange={setScope}
            className="shrink-0"
            itemClassName="h-[26px] text-xs phone:h-[34px]"
            options={[
              { value: 'room', label: t('chat.search.thisRoom') },
              { value: 'all', label: t('chat.search.allRooms') },
            ]}
          />
        )}
      </SearchField>
      {scope === 'all' && query.trim() && (
        <div className="glass-menu absolute inset-x-0 top-full z-20 mt-1 flex max-h-80 flex-col gap-1 overflow-y-auto rounded-(--r-menu) p-1.5">
          {hits.length === 0 && <span className="text-muted-foreground px-2 py-1 text-xs">{t('chat.search.none')}</span>}
          {hits.map((h) => (
            <button key={h.message.id} type="button" onClick={() => void goToMessage(h.message.id, h.message.room ?? null)} className="hover:bg-accent flex flex-col rounded-(--r-menu-item) px-2 py-1 text-left">
              <span className="truncate text-xs"><Highlighted text={h.message.text} query={query.trim()} /></span>
              <span className="text-muted-foreground text-[10.5px]">
                {roomName(h.message.room)} · {senderName(h.message.from, staff)} · {fmtDate(h.message.ts, TIME_FMT)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * 찾기 줄 겉모양 (단체방·비서 대화가 함께 쓴다): 입력 · "n개 중 m번째" · ↑↓ · children(범위 버튼 등) · 닫기.
 * onMove가 있을 때만 하나씩 이동한다 — Enter·↓는 다음(더 예전), Shift+Enter·↑는 이전, Esc는 닫기
 */
export function SearchField({ query, onChange, total, index, onMove, onClose, children }: { query: string; onChange: (q: string) => void; total: number; index: number; onMove?: (step: number) => void; onClose: () => void; children?: ReactNode }) {
  useBackLayer(true, onClose, 'page')
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') return onClose()
    if (!onMove) return
    const step = e.key === 'Enter' ? (e.shiftKey ? -1 : 1) : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    onMove(step)
  }
  return (
    // 머리 밑에 펼치는 찾기 줄 = 머리 검색칸이라 B안 유리 알약 (25절 유리 규칙)
    <div className="glass-field flex h-10 items-center gap-2 rounded-full px-3 text-sm phone:h-12">
      <SearchIcon className="text-muted-foreground size-4 shrink-0" />
      <input autoFocus value={query} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} placeholder={t('chat.search.placeholder')} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      {query.trim() && onMove && (
        <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">{total ? t('chat.search.count', { total, index: index + 1 }) : t('chat.search.none')}</span>
      )}
      {onMove && (
        <>
          <button type="button" onClick={() => onMove(-1)} title={t('chat.search.prev')} aria-label={t('chat.search.prev')} className="text-muted-foreground hover:text-foreground"><ChevronUpIcon className="size-4" /></button>
          <button type="button" onClick={() => onMove(1)} title={t('chat.search.next')} aria-label={t('chat.search.next')} className="text-muted-foreground hover:text-foreground"><ChevronDownIcon className="size-4" /></button>
        </>
      )}
      {children}
      <button type="button" onClick={onClose} title={t('chat.search.close')} aria-label={t('chat.search.close')} className="text-muted-foreground hover:text-foreground"><XIcon className="size-4" /></button>
    </div>
  )
}

/** ⌘F·Ctrl+F로 찾기 줄을 연다 (이 화면이 떠 있는 동안만) */
export function useFindShortcut(onOpen: () => void) {
  const ref = useRef(onOpen)
  ref.current = onOpen
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && keyName(e) === 'f') {
        e.preventDefault()
        ref.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const one = text.replace(/\s+/g, ' ')
  const i = one.toLowerCase().indexOf(query.toLowerCase())
  if (i < 0) return <>{one}</>
  const start = Math.max(0, i - 30)
  return (
    <>
      {start > 0 && '…'}
      {one.slice(start, i)}
      <mark className="bg-status-waiting/35 text-foreground rounded-sm">{one.slice(i, i + query.length)}</mark>
      {one.slice(i + query.length)}
    </>
  )
}

/** 찾는 말을 메시지 목록 안에 표시한다 (CSS Custom Highlight — 말풍선 내용을 다시 그리지 않는다) */
export function useSearchHighlight(container: HTMLElement | null, query: string, deps: unknown) {
  useEffect(() => {
    const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights
    const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight
    if (!registry || !HighlightCtor) return
    registry.delete('chat-search')
    const q = query.toLowerCase()
    if (!container || !q) return
    const ranges: Range[] = []
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.toLowerCase() ?? ''
      for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + q.length)) {
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + q.length)
        ranges.push(range)
      }
    }
    registry.set('chat-search', new HighlightCtor(...ranges))
    return () => void registry.delete('chat-search')
  }, [container, query, deps])
}
