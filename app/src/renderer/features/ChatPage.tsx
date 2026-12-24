import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { GlobeIcon, BookOpenIcon, CalendarClockIcon, ChevronDownIcon, ChevronRightIcon, FlaskConicalIcon, HourglassIcon, ImagesIcon, MegaphoneIcon, MessageCircleQuestionIcon, MessageCircleWarningIcon, PaperclipIcon, PlusIcon, RotateCcwIcon, SearchIcon, ShieldCheckIcon, UsersIcon, XIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { COMPOSER_FOOT, COMPOSER_PLUS, COMPOSER_TEXT, ComposerField, ComposerPlusMark, ComposerSend } from '@/components/composer-field'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AttachButton, AttachmentView, DraftAttachments, TooBigNote, tooBigText, useDraftAttachments } from '@/components/attachments'
import { cn } from '@/lib/utils'
import { clearDraft, keepNewer, readDraft, useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { handleComposerKey } from '@/lib/composerKeys'
import { IS_TOUCH } from '@/shell'
import { commandDescription, commandItem, manualItem, SlashMenu, usePersonalManuals, useSlashKeys, useStaffCommands, type SlashMode } from '@/components/slash-menu'
import { matchCommands, runsOnEnter } from '@shared/slashCommands'
import { manualLabel } from '@shared/manualName'
import { useOffice } from '@/store'
import { suggestAsk, suggestLabel } from '@shared/suggest'
import { useSuggestions } from './useSuggestions'
import type { Approval, ChatApproval, ChatApprovalResult, ChatGroup, ChatMessage, ChatSendMode, ChatTaskTarget, Lab, Staff, Team } from '@shared/types'
import { reportKindOf } from '@shared/types'
import { chatApprovalView } from '@shared/chatApproval'
import { chatLines, chatResponder, chatRoomMembers, chatRoomMentionTargets, findRoom, parseRoom, type ChatLine, type ChatRoomInfo } from '@shared/chatRooms'
import { ALL_MENTION, mentionTargets, mentionToken, OFFICE_SENDER, parseMentions, slashButtonDraft, type MentionKind, type MentionTarget } from '@shared/mention'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { Avatar, PracticeBadge } from './StaffCard'
import { FirstHint } from './FirstHint'
import { Markdown } from '@/components/markdown'
import { MentionText, MentionTextarea, remarkMentions } from '@/components/mention-text'
import { useStickToBottom } from '@/components/stick-to-bottom'
import { QuestionCard } from './QuestionCard'
import { questionLead } from '@shared/questionAnswer'
import { useDecide } from './useDecide'
import { usePendingSends, type SendInput } from './usePendingSends'
import { focusInputEnd, useChatDraftFill } from './useChatDraftFill'
import { useQuickRoomStaff } from './QuickChat'
import { QuickChatPage } from './QuickChatPage'
import type { PendingSend } from '@shared/pendingSend'
import { ProgressLine, WaitingCards } from './ProgressLine'
import { useNow } from './status'
import { progressesForRoom } from '@shared/progressView'
import { countsAsStaff, quickStaffIdOf } from '@shared/quickChat'
import { ApprovalSummary } from './ApprovalSummary'
import { AlwaysApproveButton } from './AutoApprove'
import { ChatSearch, DeliveryLine, PlanNotice, ReplyBar, ReplyQuote, ReportCard, ReservationCards, StepReportCard, ReserveMenu, reservationInput, RoomCard, goToMessage, useBubbleMenu, useChatMessage, useFindShortcut, useSearchHighlight } from './ChatExtras'
import { firstUnread, roomKey, seenOf, unreadByRoom } from '@shared/chatUnread'
import { isShownInRoom, isShownInThread, threadTaskIdOf } from '@shared/taskThread'
import { useBackLayer } from '@/mobile/backStack'
import { pickKey, TargetBar, TargetList, useChatTarget } from './roomWork/TargetBar'
import { ThreadHead, ThreadSummaryLine } from './roomWork/ThreadHead'
import { closeThread, loadOlderThread, markThreadRead, openTaskThread, retryThread, ThreadContext, threadDivider, useOpenThread, useThread, useTopOf } from './roomWork/thread'
import { RequestNote } from './roomWork/RequestNote'
import { continuesRun } from '@shared/chatRun'
import { DuoIcon, IconText } from '@/components/duo-icon'
import { splitLeadingIcon } from '@shared/iconText'
import { useChatGroups, useChatRoom, useRoomPeople } from './chatRoomHooks'
import { ChatRoomSide, useIsRoomListFolded } from './ChatRoomSide'
import { ChatRoomAside, RoomSummaryLine } from './ChatRoomAside'
import { RoomMediaPanel, useRoomPhotos } from './RoomMedia'
import { ViewerListContext } from '@/components/image-viewer'
import { FootSpacer, useFloatingFoot } from '@/components/floating-foot'
import { RoomScreenBar, useRoomScreen } from './browserPane/RoomScreenBar'
import { RoomSettingsMenu } from './GroupRoomAbout'
import { PopMenuItem } from '@/components/pop-menu'
import { SendModeMenu } from '@/components/send-mode-menu'
import { useChatView, type FailedSend } from './chatView'
import { Adv, ComposerHintLine, FailBox, hhmm, Impact, keyHintProps, useFitPlaceholder, LoadingNote, OlderTop, Pane, PRESS_SURFACE_CLASS, RoomBackButton, RoomTitlePill, Sk } from './talkKit'
import { useLoadOlderOnTop } from '@/components/useLoadOlderOnTop'
import { approvalImpact } from '@shared/todayQueue'
import { impactShortItems } from './staffPanel/parts'
import { typingNames } from '@shared/midReply'
import { TypingDots } from '@/components/typing-dots'
import { ErrorDetail } from './ErrorDetail'
import { StepsCard } from './StepsCard'
import { chatSteps } from '@shared/stepsView'
import { isStoppable } from './StopControls'

// 대화(단체방) — 시안 docs/design-refresh/renewal/report/a/chat.js.
// 폰(768 미만): 방 하나가 화면 전체(뒤로 = 방 목록 화면) · 768+: 방 목록 240 + 방 · 1400+: + 오른쪽 '이 방의 업무' 280.
// 흰 바탕 대화: 남의 말풍선 연회색, 내 말풍선 연파랑, 리더 말에 '리더' 배지. 처리한 카드는 한 줄로 접는다

const MENTION_MAX = 6
const KIND_ORDER: MentionKind[] = ['all', 'team', 'lab', 'staff']
/** 자동완성 묶음 제목 */
const KIND_LABEL: Record<MentionKind, TKey> = { all: 'chat.kind.all', team: 'chat.kind.team', lab: 'chat.kind.lab', staff: 'chat.kind.staff' }
/** 처리된 결재·질문 카드에 붙는 결과 */
const RESULT_LABEL: Record<ChatApprovalResult, TKey> = {
  approved: 'chat.approval.approved',
  rejected: 'chat.approval.rejected',
  answered: 'chat.approval.answered',
  skipped: 'chat.approval.skipped',
  canceled: 'chat.approval.canceled',
  withdrawn: 'chat.approval.withdrawn',
  superseded: 'chat.approval.superseded',
}
/** 방 머리 꼬리표 */
const ROOM_KIND_TAG: Record<RoomInfo['kind'], TKey> = { team: 'chat.head.tagTeam', lab: 'chat.head.tagLab', group: 'chat.group.tag' }

type RoomInfo = ChatRoomInfo<Team, Lab, ChatGroup>
/** 지금 열린 업무 대화방 (docs/specs/task-thread.md) — 없으면 단체방 */
type OpenThread = NonNullable<ReturnType<typeof useOpenThread>>

/** 방 종류별 문구 키 고르기: 전체 방 · 팀 방 · 프로젝트 방 · 여러 팀·프로젝트 단체방 */
const byKind = <K extends TKey>(room: RoomInfo | undefined, keys: { all?: K; team: K; lab: K; group: K }): K => (!room ? (keys.all ?? keys.team) : keys[room.kind])

/** 내 말풍선(대표 글·앱이 대표 이름으로 남긴 알림) — 맨 앞 이모지가 아이콘 20종이면 아이콘으로 보여 준다(저장 글은 그대로) */
function MeText({ text, targets }: { text: string; targets: MentionTarget[] }) {
  const { icon, rest } = splitLeadingIcon(text)
  if (!icon) return <MentionText text={text} targets={targets} />
  return (
    <>
      <DuoIcon name={icon} size={15} label={text.slice(0, text.length - rest.length).trim()} className="mr-1" />
      <MentionText text={rest} targets={targets} />
    </>
  )
}

/** 사무실 대화: 단체방(전체·팀·프로젝트·직접 만든 방)과 빠른 대화(임시 직원 1:1) 두 탭 */
export function ChatPage() {
  const tab = useChatView((s) => s.tab)
  const quick = useQuickRoomStaff()
  return tab === 'quick' || quick ? <QuickChatPage staff={quick} /> : <RoomChatPage />
}

/** 방 이름 (전체 방은 '전체 방') */
const roomNameOf = (room: RoomInfo | undefined) => (room ? room.name : t('chat.room.allName'))

/** 채팅방 A안(90절) 제목 알약 부제: '프로젝트 · 6명 · 정리드 리더' (인원은 대표 포함). 전체 방은 '직원 n명 · 대표' */
function useRoomSubline(room: RoomInfo | undefined): string {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => {
    const hired = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
    if (!room) return t('talk.members.all', { count: hired.length })
    const members = chatRoomMembers(room, hired)
    const lead = room.leadId ? members.find((s) => s.id === room.leadId) : undefined
    return [t(ROOM_KIND_TAG[room.kind]), t('talk.head.people', { count: members.length + 1 }), lead ? t('talk.head.leadBy', { name: lead.name }) : null].filter(Boolean).join(' · ')
  }, [staff, room])
}

function RoomChatPage() {
  const room = useChatRoom()
  // 휴대폰·원격 화면: 보낸 글이 PC에서 돌아올 때까지 보여 줄 '보내는 중' 말풍선
  const pendingSends = usePendingSends()
  const isLoaded = useOffice((s) => s.isLoaded)
  const isPhoneList = useChatView((s) => s.isPhoneList)
  const setPhoneList = useChatView((s) => s.setPhoneList)
  // 폰: 방에 들어가면 대화가 오른쪽에서, 목록으로 돌아오면 목록이 왼쪽에서 밀려 온다 (29절 13번) — 바뀐 뒤에만, 처음 열 때는 그대로
  const [phoneNav, setPhoneNav] = useState<{ was: boolean; dir: '' | 'in' | 'back' }>({ was: isPhoneList, dir: '' })
  if (phoneNav.was !== isPhoneList) setPhoneNav({ was: isPhoneList, dir: isPhoneList ? 'back' : 'in' })
  const description = t(byKind(room, { all: 'chat.description', team: 'chat.room.description', lab: 'chat.labRoom.description', group: 'chat.group.description' }), { all: ALL_MENTION })
  const subline = useRoomSubline(room)
  const name = roomNameOf(room)
  // 대화 찾기: 방 머리 '방에서 검색' 또는 ⌘F·Ctrl+F
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  useFindShortcut(() => setIsSearchOpen(true))
  const openSearch = () => setIsSearchOpen((v) => !v)
  // 방 목록은 대화 화면의 실제 너비만 보고 바꾼다. 넓으면 목록, 직원 패널 등으로 눌리면 띠 (회의실 화면과 같은 기준 — ChatRoomSide)
  const chatRef = useRef<HTMLDivElement>(null)
  const isListFolded = useIsRoomListFolded(chatRef)
  // 사진·결과물 모음 칸 (12-06 5단계 A안): 방 머리 버튼으로 열고 닫는다. 방을 바꾸면 닫는다
  const foot = useFloatingFoot()
  // 떠 있는 머리 높이 → --head-h (대화 목록 위 여백·위 흐림 높이). 섬·연결 띠가 위 여백을 바꾸므로 border-box로 잰다
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = foot.boxRef.current
    const head = headRef.current
    if (!box || !head) return
    const set = () => box.style.setProperty('--head-h', `${head.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(head, { box: 'border-box' })
    return () => ro.disconnect()
  }, [foot.boxRef])
  const [isMediaOpen, setIsMediaOpen] = useState(false)
  useEffect(() => setIsMediaOpen(false), [room?.room])
  // 원래 메시지로 가기: 폰은 모음 화면이 대화를 덮고 있어 먼저 닫는다 (PC는 칸을 둔 채 대화만 옮긴다)
  const gotoMessage = useCallback((id: number) => {
    if (window.matchMedia('(max-width: 767px)').matches) setIsMediaOpen(false)
    void goToMessage(id)
  }, [])
  // 업무 대화방: 가운데가 그 업무의 대화로 바뀐다. 단체방 목록은 숨긴 채 그대로 두어 뒤로 왔을 때 보던 자리가 남는다
  const thread = useOpenThread()
  const threadId = thread?.task.id
  const threadContext = useMemo(() => (threadId ? { taskId: threadId, isReadOnly: Boolean(thread?.isReadOnly) } : null), [threadId, thread?.isReadOnly])
  const roomUnread = useOffice((s) => (threadId && s.chatSeen ? (unreadByRoom(s.chat, s.chatSeen)[roomKey(room?.room)] ?? 0) : 0))
  useEffect(() => setIsSearchOpen(false), [threadId])
  // 방을 옮기면 직접 고른 '받는 업무'를 푼다 (다른 방에 다녀온 뒤 옛 값으로 보내지 않게)
  const pickedRoom = useRef(room?.room)
  useEffect(() => {
    if (pickedRoom.current === room?.room) return
    clearDraft(pickKey(pickedRoom.current))
    pickedRoom.current = room?.room
  }, [room?.room])
  const roomPhotos = useRoomPhotos(room?.room, gotoMessage, name)
  const mediaButton = (
    <Button variant="ghost" size="icon" className={cn('glass glass-btn size-11 shrink-0 rounded-full @min-[760px]/head:h-10 @min-[760px]/head:w-auto @min-[760px]/head:gap-1.5 @min-[760px]/head:px-3.5', isMediaOpen && 'text-primary')} onClick={() => setIsMediaOpen((v) => !v)} aria-label={t('media.button')} aria-pressed={isMediaOpen}>
      <ImagesIcon className="size-5 @min-[760px]/head:size-[17px]" />
      <span className="hidden text-sm font-semibold @min-[760px]/head:inline">{t('media.button')}</span>
    </Button>
  )
  return (
    // '이 방의 업무' 칸은 창 폭이 아니라 대화 화면 폭(@container/chat)으로 — 직원 패널을 열어 좁아지면 접고 방 머리 아래 요약 줄로
    <div ref={chatRef} className="@container/chat relative flex h-full min-h-0 gap-4 md:p-4 lg:px-6 lg:pt-4 lg:pb-6 phone:pb-0!">
      <ChatRoomSide
        current={room?.room}
        isFolded={isListFolded}
        listClassName={cn(isPhoneList ? 'flex w-full max-md:rounded-none max-md:shadow-none' : 'max-md:hidden', phoneNav.dir === 'back' && 'mo-room-back')}
      />
      <Pane label={name} className={cn('flex min-h-0 min-w-0 flex-1 flex-col max-md:rounded-none max-md:shadow-none', isPhoneList && 'max-md:hidden', phoneNav.dir === 'in' && 'mo-room-in')}>
        {/* 폰에서 방을 열면 아래 탭을 숨긴다 (PhoneShell — index.css .phone-shell:has([data-phone-room])) */}
        {isPhoneList ? <span data-phone-list hidden /> : <span data-phone-room hidden />}
        {/* 채팅방 상단 A안(90절): 막힌 띠 없이 뒤로 ○ · 방 이름 알약(이름 + 부제) · ⋯ 가 따로 떠 있고, 대화는 그 밑으로 흐려지며 지나간다.
            입력줄도 대화 위에 떠 있다 (12-06 7단계 B안). 머리 높이는 --head-h, 입력줄 높이는 --foot-h로 대화 목록이 비운다.
            폰은 섬 자리(--phone-head, PhoneShell)까지 대화가 올라가고 머리는 그 아래에 뜬다 — index.css '채팅방 A안' */}
        <div ref={foot.boxRef} data-room-float={!isPhoneList || undefined} className="relative flex min-h-0 flex-1 flex-col">
          {isLoaded ? (
            <ViewerListContext.Provider value={roomPhotos}>
              <MessageList room={room?.room} leadId={room?.leadId ?? null} searchQuery={isSearchOpen ? searchQuery : ''} pending={pendingSends.items} onRetry={pendingSends.retry} hello={<RoomHello room={room} />} isHidden={Boolean(thread)} />
              {thread && (
                <ThreadContext.Provider value={threadContext}>
                  <MessageList key={thread.task.id} room={room?.room} leadId={room?.leadId ?? null} searchQuery={isSearchOpen ? searchQuery : ''} pending={pendingSends.items} onRetry={pendingSends.retry} thread={thread} hello={<ThreadHello thread={thread} />} />
                </ThreadContext.Provider>
              )}
            </ViewerListContext.Provider>
          ) : (
            <LoadingLog text={t('talk.loading')} />
          )}
          <div aria-hidden className="room-fade-t" />
          {/* 입력줄 뒤 띠 없이 떠 있게 — 맨 아래 안내 줄 자리만 얇게 흐린다 (103절) */}
          <div aria-hidden className="room-fade-b is-thin" />
          <div ref={headRef} className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 pt-[calc(var(--phone-head,0px)+6px)] md:px-4 md:pt-3.5 [&>*]:pointer-events-auto">
            {thread && <ThreadHead task={thread.task} roomName={name} roomUnread={roomUnread} isSearchOpen={isSearchOpen} onSearch={openSearch} />}
            {/* 폰: 뒤로 · 제목 알약 · ⋯ (사진·파일·방에서 검색은 ⋯ 메뉴 맨 위로) */}
            <div className={cn('flex min-w-0 items-center gap-2 md:hidden', thread && 'hidden')}>
              <RoomBackButton name={t('nav.chat')} onClick={() => setPhoneList(true)} />
              <RoomTitlePill name={name} subline={subline} isLoaded={isLoaded} className="flex-1" />
              <RoomSettingsMenu
                room={room}
                description={description}
                buttonClassName="glass glass-btn size-[46px] rounded-full"
                extra={(close) => (
                  <>
                    <PopMenuItem icon={<ImagesIcon />} onClick={() => (close(), setIsMediaOpen(true))}>
                      {t('media.button')}
                    </PopMenuItem>
                    <PopMenuItem icon={<SearchIcon />} onClick={() => (close(), setIsSearchOpen(true))}>
                      {t('talk.room.search')}
                    </PopMenuItem>
                  </>
                )}
              />
            </div>
            {/* 768+: 제목 알약(왼쪽, 420까지) · 사진·파일 · 방에서 검색 · ⋯ 이 각각 뜬다.
                사진·파일 글자는 머리 폭(@container/head) 760 이상, 검색 알약은 600 이상 — 직원 패널·방 목록이 열려 좁아지면 동그라미로 접는다 */}
            <div className={cn('@container/head flex min-w-0 items-center gap-2 max-md:hidden', thread && 'hidden')}>
              <RoomTitlePill name={name} subline={subline} isLoaded={isLoaded} className="max-w-[420px] min-w-0 shrink" />
              <span className="flex-1" />
              {mediaButton}
              <Button variant="ghost" onClick={openSearch} data-keep-color className="glass glass-btn text-muted-foreground hidden h-10 w-[200px] shrink-0 justify-start gap-2 rounded-full px-3.5 font-medium @min-[600px]/head:flex" aria-expanded={isSearchOpen}>
                <SearchIcon className="size-[17px]" />
                {t('talk.room.search')}
              </Button>
              <Button variant="ghost" size="icon" className="glass glass-btn size-11 shrink-0 rounded-full @min-[600px]/head:hidden" onClick={openSearch} aria-label={t('talk.room.search')} aria-expanded={isSearchOpen}>
                <SearchIcon className="size-5" />
              </Button>
              <RoomSettingsMenu room={room} description={description} buttonClassName="glass glass-btn size-11 rounded-full" />
            </div>
            {thread ? <ThreadSummaryLine task={thread.task} room={room?.room} /> : isLoaded && <RoomSummaryLine room={room} isFloating />}
            {/* 찾기 줄은 겉 판 없이 유리 알약만 떠 있게 (109절, 12-11 대표 지시) */}
            {isSearchOpen && <ChatSearch key={threadId ?? 'room'} room={room?.room} taskId={threadId} onClose={() => setIsSearchOpen(false)} onQuery={setSearchQuery} />}
          </div>
          <Composer key={threadId ?? 'room'} room={room} thread={thread} onSend={pendingSends.send} isDisabled={!isLoaded} footRef={foot.footRef} />
        </div>
        {/* 처음 열 때 한 번 (업무 연습을 해 본 사람에게는 안 띄움): 보내기 위 */}
        <FirstHint id="chat" target="tut-send" sides={['above', 'left']} />
      </Pane>
      {/* 모음 칸: PC는 방 오른쪽 칸(넓은 화면에선 '이 방의 업무' 자리를 잠시 대신), 폰은 대화를 덮는 화면.
          직원 패널을 넓혀 대화 화면이 860 아래로 줄면(방 목록 띠 88 + 대화 + 모음 300이 안 들어감) 칸으로 끼우지 않고 대화 오른쪽 위에 띄워 겹친다 */}
      {isLoaded && isMediaOpen && (
        <RoomMediaPanel
          key={roomKey(room?.room)}
          room={room?.room}
          roomName={name}
          onGoto={gotoMessage}
          onClose={() => setIsMediaOpen(false)}
          className="w-[300px] shrink-0 max-md:absolute max-md:inset-0 max-md:z-30 max-md:w-auto max-md:rounded-none max-md:shadow-none @min-[1100px]/chat:w-[320px] md:@max-[860px]/chat:absolute md:@max-[860px]/chat:inset-y-4 md:@max-[860px]/chat:right-4 md:@max-[860px]/chat:z-30 md:@max-[860px]/chat:shadow-(--shadow-dialog) lg:@max-[860px]/chat:right-6 lg:@max-[860px]/chat:bottom-6"
        />
      )}
      {isLoaded && isMediaOpen ? null : isLoaded ? (
        <ChatRoomAside room={room} threadId={threadId} className="hidden w-[280px] shrink-0 @min-[1100px]/chat:flex" />
      ) : (
        <Pane as="aside" label={t('talk.work.title')} className="hidden w-[280px] shrink-0 flex-col gap-2.5 self-start p-4 @min-[1100px]/chat:flex">
          <LoadingNote text={t('talk.loadingShort')} />
          <Sk className="w-4/5" />
          <Sk className="w-1/2" />
        </Pane>
      )}
    </div>
  )
}

/** 불러오는 중: 안내 + 말풍선 윤곽 4개 */
export function LoadingLog({ text }: { text: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden p-4" aria-busy="true">
      <LoadingNote text={text} />
      <div aria-hidden className="flex justify-end">
        <Sk className="h-10 w-[55%]" />
      </div>
      <div aria-hidden className="flex gap-2.5">
        <Sk className="size-8 rounded-full" />
        <Sk className="h-10 w-[45%]" />
      </div>
      <div aria-hidden className="flex gap-2.5">
        <Sk className="size-8 rounded-full" />
        <Sk className="h-28 w-[65%]" />
      </div>
      <div aria-hidden className="flex gap-2.5">
        <Sk className="size-8 rounded-full" />
        <Sk className="h-10 w-[60%]" />
      </div>
    </div>
  )
}

/** 빈 방: 리더 얼굴 + '이 방에 지시를 적어 주세요' + 설명 + 예시 칩 (누르면 입력칸에 넣는다) */
function RoomHello({ room }: { room: RoomInfo | undefined }) {
  const lead = useOffice((s) => (room?.leadId ? s.staff.find((x) => x.id === room.leadId) : undefined))
  const setChatDraft = useOffice((s) => s.setChatDraft)
  // 구성원 수는 리더 빼고 (시안 '리더 백서버 · 구성원 2명')
  const people = useRoomPeople(room)
  const count = people.filter((s) => s.id !== room?.leadId).length
  // 이 방 직원이 하던 일에서 뽑은 제안. 처음 쓰는 사람·연습 중이면 고정 예시, 없으면 숨김
  const staffIds = useMemo(() => (room ? new Set(people.map((s) => s.id)) : undefined), [people, room])
  const suggestions = useSuggestions({ max: 3, staffIds })
  const examples = suggestions ? suggestions.map((s) => ({ key: s.key, label: suggestLabel(s), fill: suggestAsk(s) })) : [t('talk.hello.ex1'), t('talk.hello.ex2')].map((x) => ({ key: x, label: x, fill: x }))
  // 시스템 줄 (시안 chat-line): 대표가 만든 단체방 / 팀·프로젝트마다 저절로 생긴 방 + 리더·구성원 수. 만든 시각은 데이터에 없어 날짜 줄은 뺀다
  const made = room?.kind === 'group'
  const systemLine = !room ? null : lead ? t(made ? 'talk.hello.madeLead' : 'talk.hello.autoLead', { name: lead.name, count }) : t(made ? 'talk.hello.made' : 'talk.hello.auto', { count })
  return (
    <div className="mx-auto flex max-w-[440px] flex-col items-center gap-2 px-2 py-6 text-center">
      {systemLine && <p className="text-muted-foreground m-0 mb-2 text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">{systemLine}</p>}
      {lead ? <Avatar avatar={lead.avatar} name={lead.name} teamId={lead.teamId} className="size-12 rounded-full" /> : <span className="bg-sel text-primary inline-flex size-12 items-center justify-center rounded-full"><UsersIcon className="size-6" /></span>}
      <h3 className="m-0 text-base leading-6 font-bold max-md:text-lg">{t('talk.hello.title')}</h3>
      <p className="text-muted-foreground m-0 text-[13px] leading-5 max-md:text-base max-md:leading-6">{lead ? t('talk.hello.descLead', { name: lead.name }) : t('talk.hello.desc')}</p>
      {suggestions && examples.length > 0 && <p className="text-muted-foreground m-0 mt-2 text-xs leading-[18px] max-md:text-sm">{t('suggest.head')}</p>}
      {examples.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {examples.map((x) => (
            <button key={x.key} type="button" onClick={() => setChatDraft(x.fill)} className="bg-fill hover:bg-fill-hover min-h-10 max-w-full rounded-[24px] px-4 py-1.5 text-[13px] font-semibold [overflow-wrap:anywhere] max-md:min-h-12 max-md:text-sm">
              {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** 업무 대화방: 불러오는 중 · 실패 · 아직 글이 없을 때 */
function ThreadHello({ thread }: { thread: OpenThread }) {
  const status = useThread((s) => s.status)
  const { task } = thread
  const owner = useOffice((s) => s.staff.find((x) => x.id === task.assigneeId))
  if (status === 'loading') return <LoadingNote text={t('talk.loading')} />
  if (status === 'failed' || status === 'needsRestart')
    return (
      <div role="alert" className="mx-auto flex max-w-[440px] flex-col items-center gap-2 px-2 py-6 text-center">
        <span aria-hidden className="text-muted-foreground flex size-12 items-center justify-center rounded-full bg-(--surface-2)">
          <MessageCircleWarningIcon className="size-6" />
        </span>
        <h3 className="m-0 text-base leading-6 font-bold max-md:text-lg">{t('thread.failed')}</h3>
        <p className="text-muted-foreground m-0 text-[13px] leading-5 max-md:text-base max-md:leading-6">{t(status === 'needsRestart' ? 'thread.failed.restart' : 'thread.failed.desc')}</p>
        <Button size="sm" variant="secondary" className="mt-2" onClick={retryThread}>
          <RotateCcwIcon />
          {t('thread.failed.reload')}
        </Button>
      </div>
    )
  return (
    <div className="mx-auto flex max-w-[440px] flex-col items-center gap-2 px-2 py-6 text-center">
      {owner && <Avatar avatar={owner.avatar} name={owner.name} teamId={owner.teamId} className="size-12 rounded-full" />}
      <h3 className="m-0 text-base leading-6 font-bold max-md:text-lg">{t('thread.empty.title')}</h3>
      {!thread.isReadOnly && (
        <p className="text-muted-foreground m-0 text-[13px] leading-5 [overflow-wrap:anywhere] max-md:text-base max-md:leading-6">
          {owner ? t('thread.empty.desc', { title: task.title, name: owner.name }) : t('thread.empty.descNoOne', { title: task.title })}
        </p>
      )}
    </div>
  )
}

const flat = (text: string) => text.replace(/\s+/g, ' ').replace(/…$/, '').trim()

/**
 * 이 방에서 보낸 대기 메시지 (일하는 직원에게 '끝나면 전달'로 보낸 말) — 입력칸 바로 위.
 * 업무 대화방에서 보낸 말은 그 업무 대화방에, 단체방에서 보낸 말은 단체방에만 (대기 줄에는 업무가 없어 그 말풍선을 찾아 정한다)
 */
function RoomWaiting({ room, taskId }: { room: string | undefined; taskId?: string }) {
  const staff = useOffice((s) => s.staff)
  const chat = useOffice((s) => s.chat)
  const threadMessages = useThread((s) => s.messages)
  const items = useMemo(() => {
    const waiting = staff.flatMap((s) => (s.progress?.waiting ?? []).filter((w) => (w.room ?? undefined) === (room || undefined)).map((w) => ({ ...w, staffId: s.id, name: s.name })))
    if (waiting.length === 0) return waiting
    const sentOf = (list: readonly ChatMessage[], w: (typeof waiting)[number]) => list.findLast((m) => m.from === 'me' && m.deliveries?.some((d) => d.staffId === w.staffId && d.state === 'waiting') && flat(m.text).includes(flat(w.text)))
    return waiting.filter((w) => (taskId ? sentOf(threadMessages, w) : !sentOf(chat, w)?.threadOnly))
  }, [staff, room, taskId, chat, threadMessages])
  if (items.length === 0) return null
  return <WaitingCards items={items} className="-mx-2 -mb-1 max-h-48 px-2 pt-1" />
}

const lineKey = (l: ChatLine) => (l.kind === 'message' ? String(l.message.id) : `room:${l.room}:${l.lastId}`)
/** 질문 앞 설명 글 고르기: 물은 직원의 보통 글만, 대표가 새로 한 말을 만나면 그만 찾는다 (questionLead) */
const leadTextOf = (m: ChatMessage, asked: ChatMessage, topOf: (id: string) => string) => {
  if (roomKey(m.room) !== roomKey(asked.room)) return null
  if (m.from === 'me') return false
  // 질문 글에는 업무 표시가 없을 수 있다 — 둘 다 있고 서로 다를 때만 다른 업무의 글로 본다
  const [task, askedTask] = [threadTaskIdOf(m, topOf), threadTaskIdOf(asked, topOf)]
  const isOtherTask = Boolean(task && askedTask && task !== askedTask)
  return m.from === asked.from && !isOtherTask && !m.approval && !m.steps && !m.plan ? m.text : null
}
const dayOf = (ts: number) => new Date(ts).toDateString()

/** 날짜 구분 글: '오늘 12월 3일' · '어제 12월 2일' · '12월 1일 (월)' */
function dayLabel(ts: number) {
  const date = fmtDate(ts, { month: 'long', day: 'numeric' })
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (dayOf(ts) === today.toDateString()) return t('talk.day.today', { date })
  if (dayOf(ts) === yesterday.toDateString()) return t('talk.day.yesterday', { date })
  return fmtDate(ts, { month: 'long', day: 'numeric', weekday: 'short' })
}

/** 위로 올릴 때 한 번에 불러오는 글 수 · 이어서 부를 때 · 이만큼은 보이게 */
const OLDER_PAGE = 100
const OLDER_PAGE_NEXT = 500
const OLDER_SHOWN_MIN = 20

/**
 * 이전 대화: 이 방에서 지금 불러온 것보다 앞선 글이 몇 개 있는지 (chatPage) — 위로 올리면 100개씩 더 (useLoadOlderOnTop).
 * hasMore가 null이면 아직 모른다 (조회 전). 겹쳐 부르기는 훅이 막는다
 */
function useOlder(room: string | undefined, firstId: number | undefined) {
  const [state, setState] = useState<{ key: string; hasMore: boolean; count: number } | null>(null)
  const key = `${roomKey(room)}:${firstId ?? 0}`
  useEffect(() => {
    if (!firstId) return
    let isLive = true
    window.office
      .chatPage(room ?? null, { beforeId: firstId, limit: 1 })
      .then((p) => isLive && setState({ key, hasMore: p.hasMore || p.messages.length > 0, count: p.messages.length > 0 ? Math.max(1, p.total - countLoaded(room)) : 0 }))
      .catch(() => isLive && setState(null))
    return () => {
      isLive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 방·맨 위 글이 바뀔 때만
  }, [key])
  const loadMore = useCallback(
    async (onBefore: () => void) => {
      if (!firstId) return
      try {
        // 업무 대화방에만 보이는 글이 이어지면 100개를 불러와도 화면에 느는 것이 없다 — 보이는 글이 찰 때까지 이어서 불러온다
        let before: number | undefined = firstId
        let limit = OLDER_PAGE
        let got: ChatMessage[] = []
        while (before !== undefined && got.filter(isShownInRoom).length < OLDER_SHOWN_MIN) {
          const p: Awaited<ReturnType<typeof window.office.chatPage>> = await window.office.chatPage(room ?? null, { beforeId: before, limit })
          got = [...p.messages, ...got]
          before = p.hasMore ? p.messages[0]?.id : undefined
          limit = OLDER_PAGE_NEXT
        }
        onBefore()
        useOffice.getState().mergeChat(got)
      } catch {
        showToast({ kind: 'err', title: t('talk.older.failed') })
      }
    },
    [room, firstId],
  )
  const info = state && state.key === key ? state : null
  return { count: info?.hasMore ? info.count : 0, hasMore: info ? info.hasMore : null, loadMore }
}

const countLoaded = (room: string | undefined) => {
  const k = roomKey(room)
  return useOffice.getState().chat.filter((m) => roomKey(m.room) === k).length
}

/** 보내는 중·보내지 못한 글을 어느 대화에 보일지: 업무 대화방에서 보낸 말은 그 업무 대화방에만 */
const isSentHere = (target: ChatTaskTarget | undefined, threadId: string | undefined) => (target?.inThread ? target.taskId === threadId : !threadId)

/** 업무 id → 이름. 이름이 그대로면 같은 Map이라 업무 상태가 바뀔 때마다 말풍선을 다시 그리지 않는다 */
function useTaskTitles(): ReadonlyMap<string, string> {
  const rows = useOffice(useShallow((s) => s.tasks.flatMap((x) => (x.parentId ? [] : [x.id, x.title]))))
  return useMemo(() => new Map(Array.from({ length: rows.length / 2 }, (_, i) => [rows[i * 2], rows[i * 2 + 1]])), [rows])
}

// 입력 중엔 메시지 목록이 다시 그려지지 않도록 목록과 입력창을 나눠 각자 구독한다
export function MessageList({
  room,
  leadId = null,
  searchQuery,
  pending,
  onRetry,
  hello,
  isQuick = false,
  thread,
  isHidden = false,
}: {
  room: string | undefined
  /** 방 리더 — 말풍선에 '리더' 배지 */
  leadId?: string | null
  searchQuery: string
  pending: PendingSend[]
  onRetry: (tempId: string) => void
  /** 글이 하나도 없을 때 가운데 보이는 안내 */
  hello?: ReactNode
  /** 빠른 대화(임시 직원 1:1): 받은 사람 줄·리더 배지 없이 */
  isQuick?: boolean
  /** 업무 대화방: 그 업무에 이어진 글만 */
  thread?: OpenThread
  /** 업무 대화방이 위에 열려 있어 가려진 단체방 — 보던 자리는 지키고 읽음 처리·옮겨 가기는 멈춘다 */
  isHidden?: boolean
}) {
  const chat = useOffice((s) => s.chat)
  const threadId = thread?.task.id
  const threadMessages = useThread((s) => s.messages)
  const threadStatus = useThread((s) => s.status)
  const threadHasMore = useThread((s) => s.hasMore)
  const topOf = useTopOf()
  const taskTitles = useTaskTitles()
  const staff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const select = useOffice((s) => s.select)
  const setChatRoom = useOffice((s) => s.setChatRoom)
  const failed = useChatView((s) => s.failed)
  // 단계 카드는 업무 대화방 글이어도 단체방에 함께 보인다 — 직원 패널과 같은 카드가 보이게
  const allLines = useMemo<ChatLine[]>(() => (threadId ? threadMessages.map((message) => ({ kind: 'message', message })) : chatLines(chat.filter((m) => isShownInRoom(m) || (m.steps && roomKey(m.room) === roomKey(room))), room)), [threadId, threadMessages, chat, room])
  const { rows: lines, live: liveSteps } = useMemo(
    () =>
      chatSteps(
        allLines,
        staff,
        threadId ? { threadId, topOf } : { room: roomKey(room) },
        (l) => (l.kind === 'message' ? l.message : null),
        (l, ts) => (l.kind === 'message' ? { ...l, message: { ...l.message, ts } } : l),
        (l) => (l.kind === 'message' ? l.message.ts : l.ts),
      ),
    [allLines, staff, threadId, topOf, room],
  )
  // 방을 연 뒤에 도착한 글만 아래에서 올라오며 나타난다 (29절 10번) — 열 때 있던 글·위로 불러온 옛 글은 그대로
  const [opened, setOpened] = useState(() => ({ room, at: Date.now() }))
  if (opened.room !== room) setOpened({ room, at: Date.now() })
  // 말풍선 속 @이름 강조: 지금 있는 직원·팀·랩 이름과 맞을 때만
  const hiredKey = staff.flatMap((s) => (s.kind === 'hired' && countsAsStaff(s) ? [`${s.id}\t${s.name}\t${s.teamId ?? ''}`] : [])).join('\n')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 직원 상태가 바뀔 때마다 말풍선을 다시 그리지 않게 이름·팀이 바뀔 때만
  const hired = useMemo(() => staff.filter((s) => s.kind === 'hired' && countsAsStaff(s)), [hiredKey])
  const mentions = useMemo(() => mentionTargets(hired, teams.filter((x) => !x.isPractice), labs.filter((x) => !x.isPractice)), [hired, teams, labs])
  // 아직 기다리는 결재·질문 — 카드에서 바로 처리한다
  const pendingById = useMemo(() => new Map(staff.flatMap((s) => s.approvals.map((a) => [a.id, a]))), [staff])
  const scroll = useStickToBottom(allLines, lineKey, threadId ? `task:${threadId}` : `chat:${room ?? ''}`)
  const roomPending = useMemo(() => pending.filter((p) => isSentHere(p.taskTarget, threadId) && (threadId || roomKey(p.room) === roomKey(room))), [pending, room, threadId])
  const roomFailed = useMemo(() => failed.filter((f) => isSentHere(f.taskTarget, threadId) && (threadId || f.room === roomKey(room))), [failed, room, threadId])
  const prevPendingCount = useRef(0)
  useEffect(() => {
    // 보내는 중·보내지 못한 말풍선이 새로 생길 때(개수가 늘 때)만 맨 아래로
    const n = roomPending.length + roomFailed.length
    if (n > prevPendingCount.current) scroll.scrollToBottom()
    prevPendingCount.current = n
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 개수가 바뀔 때만 (scroll은 매번 새 객체라 넣으면 그릴 때마다 돈다)
  }, [roomPending.length, roomFailed.length])
  const lastLine = allLines.at(-1)
  const last = lastLine?.kind === 'message' ? lastLine.message : undefined
  // 내가 보낸 말은 위를 읽던 중이어도 바로 보이게
  useEffect(() => {
    if (last?.from === 'me') scroll.scrollToBottom()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마지막 말 id가 바뀔 때만 (last·scroll 객체가 바뀔 때마다 돌면 위를 읽다 끌려 내려간다)
  }, [last?.id])

  // 안 읽은 수: 방에 들어온 순간 마지막으로 본 자리를 잡아 '여기부터 새 메시지' 줄을 긋고, 보고 있는 방은 바로 읽음으로
  const chatSeen = useOffice((s) => s.chatSeen)
  const markChatSeen = useOffice((s) => s.markChatSeen)
  // 들어올 때 안 읽었던 글만 센다 (보는 중에 새로 온 글은 줄을 옮기지 않는다)
  const [entered, setEntered] = useState<{ room: string; divider: { id: number; count: number } | null } | null>(null)
  const placeKey = threadId ? `task:${threadId}` : roomKey(room)
  const isThreadReady = threadStatus === 'ready'
  useEffect(() => {
    if (entered?.room === placeKey) return
    if (threadId) return isThreadReady ? setEntered({ room: placeKey, divider: threadDivider(threadId) }) : undefined
    if (chatSeen) setEntered({ room: placeKey, divider: firstUnread(chat, room, seenOf(chatSeen, room)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 방·업무 대화방에 들어올 때 한 번
  }, [chatSeen, placeKey, entered?.room, isThreadReady])
  const unreadFrom = entered && entered.room === placeKey ? entered.divider : null
  // 안 읽은 첫 글이 정리돼 빠진 단계 카드면 그다음 글 위에 줄을 긋는다
  const dividerLine = unreadFrom && lines.find((l) => l.kind === 'message' && !l.message.steps && l.message.id >= unreadFrom.id)
  const divider = unreadFrom && dividerLine?.kind === 'message' ? { id: dividerLine.message.id, count: unreadFrom.count } : null
  const lastInRoom = useMemo(() => (threadId ? (threadMessages.at(-1)?.id ?? 0) : chat.reduce((max, m) => (roomKey(m.room) === roomKey(room) ? Math.max(max, m.id) : max), 0)), [threadId, threadMessages, chat, room])
  useEffect(() => {
    if (!lastInRoom || isHidden) return
    if (!threadId) return markChatSeen(room, lastInRoom)
    if (isThreadReady) markThreadRead(threadId, lastInRoom)
  }, [lastInRoom, room, markChatSeen, isHidden, threadId, isThreadReady])
  // 읽던 자리에서 열 때: '여기부터 새 메시지' 줄이 맨 위에 오게 (시안 many readPos)
  useLayoutEffect(() => {
    if (!divider) return
    const el = scroll.ref.current?.querySelector(`[data-chat-id="${divider.id}"]`)
    if (el) el.scrollIntoView({ block: 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 방에 들어와 줄을 그은 때 한 번
  }, [divider?.id])

  // 답장 인용·보고 보기·검색 결과로 갈 때: 그 말풍선으로 스크롤하고 잠깐 강조한다
  const chatFocus = useOffice((s) => s.chatFocus)
  const [flashId, setFlashId] = useState<number | null>(null)
  useEffect(() => {
    if (!chatFocus || isHidden) return
    const el = scroll.ref.current?.querySelector(`[data-chat-id="${chatFocus.id}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    setFlashId(chatFocus.id)
    // 한 번 갔으면 비운다 — 남겨 두면 새 메시지가 올 때마다·방에 다시 들어올 때마다 그 말풍선으로 되돌아간다
    useOffice.setState({ chatFocus: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 새로 가라고 할 때와 그 말풍선이 그려졌을 때
  }, [chatFocus, lines.length, isHidden])
  const chatToBottom = useOffice((s) => s.chatToBottom)
  useEffect(() => {
    if (!chatToBottom || isHidden) return
    scroll.scrollToBottom()
    useOffice.setState({ chatToBottom: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 내리라고 할 때 한 번
  }, [chatToBottom, isHidden])
  useEffect(() => {
    if (flashId === null) return
    const timer = setTimeout(() => setFlashId(null), 1600)
    return () => clearTimeout(timer)
  }, [flashId])
  useSearchHighlight(scroll.contentRef.current, searchQuery, lines)

  // 이전 대화: 맨 위 가까이 올리면 저절로 불러오고(직원 패널 기록과 같은 방식), 붙인 뒤에도 보던 자리를 지킨다
  // 보이지 않는 글(업무 대화방에만 있는 글)까지 쳐서 이 방에서 불러온 첫 글 — 그래야 이미 불러온 쪽을 또 부르지 않는다
  const firstId = useMemo(() => (threadId ? undefined : chat.find((m) => roomKey(m.room) === roomKey(room))?.id), [threadId, chat, room])
  const roomOlder = useOlder(room, firstId)
  const loadThreadOlder = useCallback((onBefore: () => void) => loadOlderThread(onBefore).catch(() => showToast({ kind: 'err', title: t('talk.older.failed') })), [])
  const older = threadId ? { count: threadHasMore ? 1 : 0, hasMore: isThreadReady ? threadHasMore : null, loadMore: loadThreadOlder } : roomOlder
  const olderLoad = useLoadOlderOnTop(scroll.ref, { hasMore: older.count > 0, load: older.loadMore, contentKey: lines.length })
  const handleScroll = () => {
    scroll.onScroll()
    olderLoad.maybeLoadOlder()
  }

  const isEmpty = lines.length === 0 && liveSteps.length === 0 && roomPending.length === 0 && roomFailed.length === 0
  // 불러온 글이 모두 업무 대화방 글이면 인사말 대신 앞 글을 불러오는 중
  const isFillingUp = isEmpty && firstId !== undefined && older.hasMore !== false && olderLoad.state !== 'error'
  // 새 메시지: 줄을 차지하지 않고 목록 맨 아래 가운데에 떠 있는 버튼 (시안 chat-new)
  const isAway = !scroll.isNear
  const isRoundDown = Boolean(threadId) && scroll.unread === 0
  let lastDay = ''
  // 연속 메시지 묶기: 바로 앞 글(시스템 줄·방 요약·날짜선·구분선이 끼면 끊긴다)
  let prevMsg: ChatMessage | null = null
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', isHidden ? 'invisible absolute inset-0' : 'relative')} inert={isHidden || undefined} data-chat-list={threadId ?? 'room'}>
      {/* 짧은 대화는 입력 줄 바로 위에 모인다 (시안 .room-scroll column-reverse) — 목록을 아래로 밀고, 길어지면 그대로 스크롤. 빈 방 인사는 가운데 */}
      {/* 가로로는 절대 밀리지 않게(마지막 안전장치). 넘침 원인은 말풍선 줄 w-full·overflow-wrap:anywhere로 막는다 */}
      {/* 채팅방 A안: 떠 있는 머리(--head-h) 밑에서 시작하고, 글로 옮길 때도 머리 밑에 가리지 않게 (빠른 대화는 0) */}
      <div ref={scroll.ref} onScroll={handleScroll} className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto [scroll-padding-top:var(--head-h,0px)]">
        <div ref={scroll.contentRef} className={cn('flex min-w-0 shrink-0 flex-col gap-3.5 p-4 pt-[calc(var(--head-h,0px)+16px)]', !isEmpty && 'mt-auto', isAway && 'pb-[76px]')}>
          {/* 맨 위: 불러오는 중 / 처음 대화예요 (실패는 알림으로) */}
          {lines.length > 0 && <OlderTop hasMore={older.hasMore} state={olderLoad.state} />}
          {isEmpty && (isFillingUp ? <LoadingNote text={t('talk.loading')} /> : hello)}
          {lines.map((line) => {
            if (line.kind === 'roomSummary') {
              const info = findRoom(line.room, teams, labs, groups)
              const parsed = parseRoom(line.room)?.kind
              const kind = !parsed || parsed === 'quick' ? 'team' : parsed
              prevMsg = null
              return <RoomSummary key={`room:${line.room}:${line.firstId}`} info={info} kind={kind} count={line.count} onOpen={info ? () => setChatRoom(line.room) : undefined} />
            }
            const m = line.message
            const sender = staff.find((s) => s.id === m.from)
            const day = dayOf(m.ts)
            const isNewDay = day !== lastDay
            lastDay = day
            // 직원 글에는 어느 업무 이야기인지 업무 이름을 붙인다 (단체방) — 업무가 다르면 새 묶음으로
            const taskId = m.from === 'me' || m.from === OFFICE_SENDER || isQuick ? undefined : threadTaskIdOf(m, topOf)
            const tag = !threadId && taskId ? taskTitles.get(taskId) : undefined
            const isSameTask = threadId !== undefined || m.from === 'me' || !prevMsg || taskId === threadTaskIdOf(prevMsg, topOf)
            // 예약으로 보낸 글·연습 글은 머리줄에 표시가 있어 새 묶음으로
            const isContinued = !isNewDay && divider?.id !== m.id && m.from !== OFFICE_SENDER && !m.scheduled && isSameTask && continuesRun(prevMsg, m) && Boolean(prevMsg?.isPractice) === Boolean(m.isPractice)
            // 설명 글이 바로 위 말풍선이면 그대로 이어 읽히니 카드에 또 적지 않는다. 업무 대화방에만 올라간 글(threadOnly)은 단체방에 안 보여 카드에 적는다
            const pendingApproval = m.approval && pendingById.get(m.approval.id)
            const all = threadId ? threadMessages : chat
            const lead = pendingApproval?.questions ? questionLead(all, all.indexOf(m), (x) => leadTextOf(x, m, topOf)) : null
            const leadText = lead && lead.item.id !== prevMsg?.id ? lead.text : undefined
            prevMsg = m.from === OFFICE_SENDER ? null : m
            return (
              // 묶음 안 글은 위 글과 4px만 띄운다 (목록 간격 14px - 10px)
              <div key={m.id} data-chat-id={m.id} className={cn('flex flex-col gap-3.5 rounded-2xl', isContinued && '-mt-2.5', m.ts > opened.at && 'mo-rise', flashId === m.id && 'mo-flash')}>
                {isNewDay && <span className="bg-fill text-muted-foreground self-center rounded-full px-2.5 py-0.5 text-xs leading-[18px] max-md:text-sm">{dayLabel(m.ts)}</span>}
                {divider?.id === m.id && (
                  <div className="text-err before:bg-err/40 after:bg-err/40 flex items-center gap-2 text-[11px] before:h-px before:flex-1 after:h-px after:flex-1 max-md:text-sm">{t('chat.unread.divider', { count: divider.count })}</div>
                )}
                <Bubble
                  message={m}
                  senderId={sender?.id}
                  senderName={sender?.name ?? t('common.formerStaff')}
                  senderAvatar={sender?.avatar ?? 0}
                  senderTeamId={sender?.teamId ?? null}
                  isLead={!isQuick && Boolean(leadId) && m.from === leadId}
                  isQuickStaff={Boolean(sender?.isQuick)}
                  pendingApproval={pendingApproval}
                  lead={leadText}
                  mentions={mentions}
                  onSelect={select}
                  canReply={!isQuick && !thread?.isReadOnly}
                  taskId={tag ? taskId : undefined}
                  taskTitle={tag}
                  isContinued={isContinued}
                />
              </div>
            )
          })}
          {roomPending.map((p) => (
            <PendingBubble key={p.tempId} pending={p} onRetry={onRetry} />
          ))}
          {roomFailed.map((f) => (
            <FailedBubble key={f.id} failed={f} />
          ))}
          {/* 진행 중인 단계 카드: 새 글이 와도 늘 맨 아래에 모인다 */}
          {liveSteps.map((m) => {
            const sender = staff.find((s) => s.id === m.from)
            const taskId = threadTaskIdOf(m, topOf)
            const tag = !threadId && !isQuick && taskId ? taskTitles.get(taskId) : undefined
            return (
              <div key={`live:${m.from}`} data-chat-id={m.id} data-live-steps className={cn('rounded-2xl', flashId === m.id && 'mo-flash')}>
                <Bubble message={m} senderId={sender?.id} senderName={sender?.name ?? t('common.formerStaff')} senderAvatar={sender?.avatar ?? 0} senderTeamId={sender?.teamId ?? null} isLead={!isQuick && Boolean(leadId) && m.from === leadId} isQuickStaff={Boolean(sender?.isQuick)} pendingApproval={undefined} mentions={mentions} onSelect={select} canReply={false} taskId={tag ? taskId : undefined} taskTitle={tag} isContinued={false} />
              </div>
            )
          })}
          <ProgressLines room={room} taskId={threadId} />
          <FootSpacer />
        </div>
      </div>
      {isAway && (
        // 휴대폰 업무 대화방은 오른쪽 동그라미 — 가운데 알약은 '받는 업무' 줄 위 질문 제목을 가린다. 새 글이 있을 때만 글자를 붙인다
        <div className={cn('pointer-events-none absolute inset-x-0 z-[11] flex justify-center', threadId && 'max-md:justify-end max-md:px-3')} style={{ bottom: 'calc(var(--foot-h, 0px) + 12px)' }}>
          <button type="button" onClick={() => scroll.scrollToBottom(true)} className={cn('bg-primary text-primary-foreground pointer-events-auto inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-[0_4px_16px_rgba(0,0,0,.18)] max-md:min-h-12 max-md:text-sm', isRoundDown && 'max-md:size-11 max-md:min-h-0 max-md:p-0')}>
            <ChevronDownIcon className={cn('size-3.5', isRoundDown && 'max-md:size-5')} />
            <span className={cn(isRoundDown && 'max-md:sr-only')}>{scroll.unread > 0 ? t('talk.newBelow', { count: scroll.unread > 99 ? '99+' : scroll.unread }) : t('common.toBottom')}</span>
          </button>
        </div>
      )}
    </div>
  )
}

/** 휴대폰·원격 화면에서 막 보낸 내 글 — PC가 돌려주기 전까지 '보내는 중', 실패하면 '보내지 못했어요' 상자 + 다시 보내기 */
function PendingBubble({ pending: p, onRetry }: { pending: PendingSend; onRetry: (tempId: string) => void }) {
  const isFailed = p.status === 'failed'
  return (
    <div className="ml-auto flex w-full max-w-[640px] min-w-0 flex-col items-end gap-1.5 max-md:max-w-[92%]" data-pending={p.tempId}>
      <div className={cn('bg-sel max-w-full min-w-0 rounded-[18px_4px_18px_18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] whitespace-pre-wrap max-md:text-base max-md:leading-6', !isFailed && 'opacity-60')}>
        {p.text}
        {p.attachments.length > 0 && (
          <div className="mt-2">
            <AttachmentView attachments={p.attachments} />
          </div>
        )}
      </div>
      {isFailed ? (
        <FailBox title={t('talk.fail.title')} actions={<Button size="sm" onClick={() => onRetry(p.tempId)}><RotateCcwIcon />{t('chat.pending.retry')}</Button>}>
          {t('talk.fail.body')}
        </FailBox>
      ) : (
        <span role="status" className="text-muted-foreground text-[11px]">{t('chat.pending.sending')}</span>
      )}
    </div>
  )
}


/** PC 창에서 보내지 못한 글: 적은 글·첨부는 그대로 두고 '다시 보내기 / 첨부 빼고 보내기' */
function FailedBubble({ failed: f }: { failed: FailedSend }) {
  const removeFailed = useChatView((s) => s.removeFailed)
  const [isBusy, setIsBusy] = useState(false)
  const retry = async (withFiles: boolean) => {
    setIsBusy(true)
    try {
      const uploaded = withFiles && f.files.length ? await uploadFiles(f.files) : []
      const ok = await window.office.sendChat(f.text, [...(withFiles ? (f.attachments ?? []) : []), ...uploaded], f.room || undefined, f.mode, f.replyTo, f.taskTarget, f.withScreen)
      if ((ok as unknown) === false) throw new Error('send failed')
      removeFailed(f.id)
    } catch {
      showToast({ kind: 'err', title: t('talk.fail.again') })
    } finally {
      setIsBusy(false)
    }
  }
  const hasFiles = f.files.length > 0 || (f.attachments?.length ?? 0) > 0
  return (
    <div className="ml-auto flex w-full max-w-[640px] min-w-0 flex-col items-end gap-1.5 max-md:max-w-[92%]">
      <div className="text-muted-foreground flex items-center gap-1.5 text-xs max-md:text-sm">
        <b className="text-foreground text-[13px]">{t('talk.me')}</b>
        <span>{hhmm(f.at)}</span>
      </div>
      <div className="bg-sel max-w-full min-w-0 rounded-[18px_4px_18px_18px] px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] whitespace-pre-wrap max-md:text-base max-md:leading-6">
        {f.text}
        {hasFiles && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {[...f.files.map((x) => x.name), ...(f.attachments ?? []).map((x) => x.name)].map((n) => (
              <span key={n} className="bg-fill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs">
                <PaperclipIcon className="size-3" />
                {n}
              </span>
            ))}
          </span>
        )}
      </div>
      <FailBox
        title={t('talk.fail.title')}
        actions={
          <>
            <Button size="sm" disabled={isBusy} onClick={() => void retry(true)}>
              <RotateCcwIcon />
              {t('talk.fail.retry')}
            </Button>
            {hasFiles && (
              <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => void retry(false)}>
                {t('talk.fail.withoutFiles')}
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => removeFailed(f.id)}>
              {t('talk.fail.discard')}
            </Button>
          </>
        }
      >
        {t('talk.fail.body')}
        {f.skipped?.map((x) => (
          <span key={x.name}> {tooBigText([x])}</span>
        ))}
      </FailBox>
    </div>
  )
}

/** 파일을 앱 첨부 폴더에 올린다 (다시 보내기) */
async function uploadFiles(files: File[]) {
  const payload = await Promise.all(files.map(async (f) => ({ name: f.name, mime: f.type, data: await f.arrayBuffer() })))
  return window.office.saveAttachments(payload)
}

/** 이 방에서 받은 지시를 아직 처리 중인 직원들 (#9) — 작업 내용이 바뀔 때 말풍선 목록이 다시 그려지지 않게 따로 구독한다 */
function ProgressLines({ room, taskId }: { room: string | undefined; /** 업무 대화방이면 그 업무를 하는 직원만 */ taskId?: string }) {
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const threadMessages = useThread((s) => s.messages)
  const topOf = useTopOf()
  // 빠른 대화 임시 직원은 자기 빠른 대화 방에서만 보인다
  const working = useMemo(() => {
    const list = progressesForRoom(staff.filter((s) => s.kind === 'hired' && (countsAsStaff(s) || (s.isQuick && s.id === quickStaffIdOf(room)))), room)
    if (!taskId) return list
    const owners = new Set(tasks.filter((x) => x.status === 'doing' && topOf(x.id) === taskId).map((x) => x.assigneeId))
    return list.filter((s) => {
      const id = s.progress.chatId
      // 지금 하는 지시가 대화 말이면 그 말이 이 업무 글인지로, 아니면(카드로 받은 일) 이 업무의 진행 중 카드 담당인지로
      if (id === undefined) return owners.has(s.id)
      if (threadMessages.some((m) => m.id === id)) return true
      const m = useOffice.getState().chat.find((x) => x.id === id)
      return m ? isShownInThread(m, taskId, topOf) : owners.has(s.id)
    })
  }, [staff, room, taskId, tasks, topOf, threadMessages])
  const drafts = useOffice((s) => s.drafts)
  if (working.length === 0) return null
  const isHere = (s: Staff) => (staff.find((x) => x.id === s.id)?.progress?.room ?? undefined) === (room || undefined)
  // 쓰는 글은 지금 하는 지시의 방에만 — 다른 방 지시가 대기로 섞여 보이는 방에는 안 띄운다
  const writingOf = (s: (typeof working)[number]) => (s.status === 'working' && isHere(s) ? drafts[s.id] : undefined)
  // 다른 방 일을 하는 중이고 이 방 말은 기다리기만 하는 직원에는 [중지]를 두지 않는다 — 여기서 눌러 다른 방 일을 멈추지 않게
  const canStop = (s: Staff) => isStoppable(s) && isHere(s)
  // 글자가 흐르는 상자는 1:1 대화(빠른 대화 방)에서만. 단체방은 문단이 끝나면 메시지로 올라오고, 쓰는 동안은 이름만 한 줄로
  const isOneOnOne = Boolean(quickStaffIdOf(room))
  const typing = isOneOnOne ? [] : working.filter((s) => writingOf(s)).map((s) => s.name)
  return (
    <div className="flex flex-col gap-1.5">
      {working.map((s) => (
        <ProgressLine key={s.id} staff={s} progress={s.progress} variant="chat" writing={isOneOnOne ? writingOf(s) : undefined} onStop={canStop(s) ? () => window.office.interrupt(s.id) : undefined} />
      ))}
      {typing.length > 0 && <TypingLine names={typing} />}
    </div>
  )
}

/** 단체방 '쓰는 중' 표시 한 줄: "큐에이시험·정리드 쓰는 중…" (TYPING_NAMES_MAX명 넘으면 '외 N명') */
function TypingLine({ names }: { names: string[] }) {
  const { shown, rest } = typingNames(names)
  const label = rest ? t('chat.typingMore', { names: shown.join('·'), count: rest }) : t('chat.typing', { names: shown.join('·') })
  return (
    <p aria-live="off" title={names.join(', ')} className="text-muted-foreground m-0 min-w-0 self-center truncate text-xs max-md:text-sm">
      {label.replace(/…$/, '')} <TypingDots className="ml-0.5 align-middle" />
    </p>
  )
}

/** 전체 방에 접어 보여 주는 팀·랩 방 글 한 줄 — 누르면 그 방으로 */
function RoomSummary({ info, kind, count, onOpen }: { info: RoomInfo | undefined; kind: RoomInfo['kind']; count: number; onOpen: (() => void) | undefined }) {
  const label =
    kind === 'group'
      ? t('chat.group.summary', { name: info?.name ?? t('chat.group.deleted'), count })
      : kind === 'lab'
        ? t('chat.labRoom.summary', { lab: info?.name ?? t('chat.labRoom.deleted'), count })
        : t('chat.room.summary', { team: info?.name ?? t('chat.room.deletedTeam'), count })
  return (
    <button type="button" disabled={!onOpen} onClick={onOpen} className="bg-fill text-muted-foreground hover:bg-fill-hover self-center rounded-full px-3 py-1 text-xs disabled:hover:bg-(--fill) max-md:min-h-11 max-md:text-sm">
      {label}
      {onOpen && ' ›'}
    </button>
  )
}

// 직원 상태가 바뀌어도 보낸 사람 이름·아바타가 같으면 말풍선은 그대로 둔다
const Bubble = memo(function Bubble({
  message: m,
  senderId,
  senderName,
  senderAvatar,
  senderTeamId,
  isLead,
  isQuickStaff,
  pendingApproval,
  mentions,
  onSelect,
  canReply,
  isContinued,
  taskId,
  taskTitle,
  lead,
}: {
  message: ChatMessage
  senderId: string | undefined
  senderName: string
  senderAvatar: number
  senderTeamId: string | null
  isLead: boolean
  isQuickStaff: boolean
  pendingApproval: Approval | undefined
  mentions: MentionTarget[]
  onSelect: (id: string) => void
  /** 답장 줄이 있는 입력칸(단체방)인지 — 빠른 대화는 복사만 */
  canReply: boolean
  /** 같은 사람이 이어 보낸 글: 프로필·이름·시간 없이 말풍선만 (시간은 PC에서 마우스를 올리면) */
  isContinued: boolean
  /** 단체방의 직원 글: 이어진 업무 — 이름을 누르면 그 업무 대화방 */
  taskId?: string
  taskTitle?: string
  /** 기다리는 질문: 다른 글이 끼어 떨어진 설명 글 — 카드 안에 함께 보인다 */
  lead?: string
}) {
  const isMe = m.from === 'me'
  // 받은 직원 모두에게서 취소한 말은 흐리게 남긴다
  const isCanceled = isMe && Boolean(m.deliveries?.length) && m.deliveries!.every((d) => d.state === 'canceled')
  const plugins = useMemo(() => [remarkMentions(mentions)], [mentions])
  const bubbleMenu = useBubbleMenu(m, { isMe, canReply })
  if (m.from === OFFICE_SENDER)
    return (
      <p className="text-muted-foreground m-0 max-w-full self-center text-center text-xs leading-[18px] [overflow-wrap:anywhere] max-md:text-sm">
        <IconText text={m.text} size={13} isLeadingOnly />
      </p>
    )
  const text = <FoldableText text={m.text}>{isMe ? <MeText text={m.text} targets={mentions} /> : <Markdown plugins={plugins} className="[&_p]:whitespace-pre-line">{m.text}</Markdown>}</FoldableText>
  const files = m.attachments?.length ? (
    <div className="mt-2">
      <AttachmentView attachments={m.attachments} />
    </div>
  ) : null
  const bubble = (
    <div {...bubbleMenu.pressProps} className={cn('group selectable relative max-w-full min-w-0 px-3 py-2 text-sm leading-[22px] [overflow-wrap:anywhere] max-md:text-base max-md:leading-6', PRESS_SURFACE_CLASS, isMe ? 'bubble-me bg-sel whitespace-pre-wrap' : 'bg-fill', isCanceled && 'opacity-55', isContinued ? 'rounded-[18px]' : isMe ? 'rounded-[18px_4px_18px_18px]' : 'rounded-[4px_18px_18px_18px]')}>
      {bubbleMenu.menu}
      {m.replyTo && <ReplyQuote reply={m.replyTo} isMe={false} />}
      {text}
      <ErrorDetail raw={m.errorDetail} className="mt-1" />
      {m.screen && (
        <p className="text-muted-foreground m-0 mt-1 flex min-w-0 items-center gap-1 text-xs leading-5 max-md:text-sm" title={m.screen.url}>
          <GlobeIcon aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{t('browserView.room.sent', { title: m.screen.title || m.screen.url })}</span>
        </p>
      )}
      {files}
    </div>
  )
  // 기획안은 글 대신 카드로만 (같은 말을 두 번 보이지 않게) · 결재·질문은 카드 · 보고는 종류대로: 완료 보고 카드 · 착수·중간 보고 알림 · 답은 보통 말풍선
  const reportKind = !isMe && !isQuickStaff ? reportKindOf(m) : null
  const content = m.steps ? (
    <StepsCard steps={m.steps} />
  ) : m.plan ? (
    <PlanNotice plan={m.plan} />
  ) : m.approval ? (
    <ApprovalCard link={m.approval} pending={pendingApproval} text={m.text} staffName={senderName} isQuick={isQuickStaff} lead={lead} />
  ) : reportKind === 'final' ? (
    <ReportCard message={m}>
      <div className="selectable [overflow-wrap:anywhere]">{text}</div>
      {files}
    </ReportCard>
  ) : reportKind === 'start' || reportKind === 'step' ? (
    <StepReportCard message={m}>
      <div className="selectable [overflow-wrap:anywhere]">{text}</div>
      {files}
    </StepReportCard>
  ) : (
    bubble
  )
  // 묶음 안 글의 시간: 폰엔 없고 PC에서 마우스를 올리거나 안에 초점이 있을 때만
  const hoverTime = isContinued && <span className="text-muted-foreground shrink-0 text-[11px] leading-[22px] opacity-0 transition-opacity group-focus-within/run:opacity-100 group-hover/run:opacity-100 max-md:hidden">{hhmm(m.ts)}</span>
  return (
    // w-full: 내 줄은 ml-auto라 내용 폭을 따르는데, 한 줄 말줄임(답장 인용)·긴 주소가 그 폭을 640까지 키워 좁은 방에서 가로로 넘쳤다
    <div className={cn('group/run flex w-full max-w-[640px] min-w-0 items-start gap-2.5 max-md:max-w-[92%]', isMe && 'ml-auto justify-end')} data-tour={m.isPractice && m.isReport ? 'tut-report' : undefined}>
      {!isMe &&
        (isContinued ? (
          // 프로필 자리(36px)는 비워 줄을 맞추고, 그 자리 아래쪽에 시간
          <span className="flex w-9 shrink-0 justify-center self-stretch items-end">{hoverTime}</span>
        ) : isQuickStaff ? (
          <span aria-hidden className="bg-sel text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-full">
            <DuoIcon name="new" size={18} />
          </span>
        ) : (
          <button type="button" onClick={() => senderId && onSelect(senderId)} className="hit-44 relative shrink-0 rounded-full" aria-label={senderName}>
            <Avatar avatar={senderAvatar} name={senderName} teamId={senderTeamId} className="size-9 rounded-full" />
          </button>
        ))}
      <div className={cn('flex min-w-0 flex-1 flex-col items-start gap-1.5', isMe && 'items-end')}>
        {!isContinued && (
          <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs leading-[18px] max-md:text-sm">
            <b className="text-foreground text-[13px] font-bold max-md:text-[15px]">{isMe ? t('talk.me') : senderName}</b>
            {isLead && <span className="bg-sel text-primary-press inline-flex h-5 items-center rounded-full px-2 text-[11px] font-bold max-md:text-xs">{t('talk.lead')}</span>}
            {m.isPractice && <PracticeBadge />}
            {m.scheduled && (
              <span className="text-primary">
                <IconText text={t(m.scheduled.kind === 'once' ? 'chat.reserve.sentOnce' : 'chat.reserve.sentRepeat')} size={12} />
              </span>
            )}
            <span>{hhmm(m.ts)}</span>
            {taskId && taskTitle && (
              <Button type="button" variant="ghost" data-open-thread onClick={() => void openTaskThread(taskId)} aria-label={t('thread.openLabel', { title: taskTitle })} title={taskTitle} className="hit-44 relative h-auto max-w-[min(100%,18rem)] min-w-0 shrink gap-0 p-0 text-xs leading-[18px] hover:bg-transparent hover:underline max-md:text-sm phone:min-h-0 phone:min-w-0 phone:p-0 phone:text-sm">
                <span className="min-w-0 truncate">{taskTitle}</span>
                <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />
              </Button>
            )}
          </div>
        )}
        {isMe && isContinued ? (
          // 내 글은 말풍선 왼쪽에 시간
          <div className="flex w-full min-w-0 items-end justify-end gap-1.5">
            {hoverTime}
            {content}
          </div>
        ) : (
          content
        )}
        {isMe && (m.linkedTask || m.taskRoute?.kind === 'new') && <RequestNote message={m} />}
        {isMe && <DeliveryLine message={m} />}
      </div>
      {content === bubble && bubbleMenu.sheet}
    </div>
  )
})

/** 결재·질문 카드: 기다리면 '이번만 허용 / 반려'(질문은 답하기), 처리했으면 결과 한 줄로 접는다 (원문은 '내용 펼치기') */
function ApprovalCard({ link, pending, text, staffName, isQuick, lead }: { /** 질문과 떨어져 있는 설명 글 */ lead?: string; link: ChatApproval; pending: Approval | undefined; text: string; staffName: string; isQuick: boolean }) {
  const view = chatApprovalView(link, pending)
  if (view.kind === 'done') {
    // 허용은 시안대로 '대표 허용' (앞 ✅는 카드의 ✓와 겹친다). 처리 시각은 ChatApproval에 없어 붙이지 않는다
    const label = view.result === 'approved' ? t('talk.card.permitOk') : view.result ? t(RESULT_LABEL[view.result], { answer: view.answer ?? '' }) : t('chat.approval.done')
    const isQuestion = view.result === 'answered' || view.result === 'skipped'
    return (
      <RoomCard icon={isQuestion ? <MessageCircleQuestionIcon /> : <ShieldCheckIcon />} title={t(isQuestion ? 'talk.card.question' : 'talk.card.permit')} done={<IconText text={label} size={13} />} isErr={view.result === 'rejected'}>
        <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>
      </RoomCard>
    )
  }
  const a = view.approval
  if (a.questions) return <QuestionCard key={a.id} approval={a} lead={lead} />
  return <PermitCard approval={a} staffName={staffName} isQuick={isQuick} />
}

/**
 * 허용 요청 카드 (기다리는 중): 기다린 시간 배지 + 무엇을 하는지 + '이번만 허용'(파랑) / '반려'.
 * 단체방엔 '앞으로 자동 승인'이 없다(결재함·빠른 대화의 접힌 '고급'으로). 빠른 대화는 '승인 / 반려' + 고급 › 앞으로 자동 승인
 */
function PermitCard({ approval: a, staffName, isQuick }: { approval: Approval; staffName: string; isQuick: boolean }) {
  const { isBusy, isDone, isFailed, decide } = useDecide(a.id)
  const now = useNow(30_000)
  const minutes = Math.max(0, Math.floor((now - a.createdAt) / 60_000))
  if (isDone) return null
  return (
    <RoomCard
      icon={<ShieldCheckIcon />}
      title={t('talk.card.permit')}
      badge={
        <Badge variant="wait">
          <HourglassIcon />
          {t('talk.card.permitWait', { count: minutes })}
        </Badge>
      }
      // 빠른 대화의 폰 화면은 아래 고정 줄(QuickChatPage QuickActBar)에 승인·반려가 있어 카드에선 뺀다 (시안 quickchat.js .act.pc-only)
      footClassName={isQuick ? 'max-md:hidden' : undefined}
      foot={
        <>
          <Button size="sm" disabled={isBusy} onClick={() => void decide(true)}>
            {isBusy ? t('approval.processing') : t(isQuick ? 'inbox.approve' : 'talk.card.allowOnce')}
          </Button>
          <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => void decide(false)}>
            {t('inbox.reject')}
          </Button>
        </>
      }
    >
      <ApprovalSummary approval={a} boxClassName="bg-surface-2" />
      {/* 영향 칩 (시안 R.impact): 파일·밖으로 보냄·돈 — 질문엔 없다 */}
      <Impact items={impactShortItems(approvalImpact(a))} />
      {isFailed && <p className="text-err m-0 text-xs">{t('secretary.approvals.failed')}</p>}
      {isQuick && a.alwaysRule && (
        <Adv label={t('talk.plus.advanced')} note={t('talk.card.autoRule')}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 text-xs max-md:text-sm">{t('talk.card.autoRuleDesc')}</span>
            <AlwaysApproveButton approval={a} staffName={staffName} isDisabled={isBusy} />
          </div>
        </Adv>
      )}
    </RoomCard>
  )
}

/** 긴 말풍선: 3줄로 접고 '더 보기 (전체 n줄)'로 펼친다. 넘치지 않으면 버튼을 그리지 않는다 */
function FoldableText({ text, children }: { text: string; children: ReactNode }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [lines, setLines] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isOpen) return
    const measure = () => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 22
      setLines(el.scrollHeight > el.clientHeight + 1 ? Math.round(el.scrollHeight / lh) : 0)
    }
    measure()
    // 창 폭이 바뀌면 줄 수도 바뀌니 다시 잰다
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isOpen, text])
  return (
    <>
      <div id={id} ref={ref} className={cn(!isOpen && 'max-h-[3lh] overflow-hidden')}>
        {children}
      </div>
      {lines > 0 && (
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen((v) => !v)} className="text-primary mt-1 flex items-center gap-0.5 text-[13px] font-semibold max-md:min-h-11 max-md:text-sm">
          {isOpen ? t('chat.bubble.less') : t('talk.bubble.more', { count: lines })}
          <ChevronDownIcon className={cn('size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none', isOpen && 'rotate-180')} />
        </button>
      )}
    </>
  )
}

/** 전달 방식: 지금 전달(하던 일을 멈추고 바로) / 끝나면 전달(하던 일이 끝나면) */
const MODE_LABEL: Record<ChatSendMode, TKey> = { now: 'talk.mode.now', wait: 'talk.mode.wait' }

function Composer({ room, thread, onSend, isDisabled = false, footRef }: { room: RoomInfo | undefined; /** 업무 대화방이면 그 업무 — 쓰던 글·받는 업무가 단체방과 따로다 */ thread: OpenThread | null; onSend: (input: SendInput) => Promise<boolean>; isDisabled?: boolean; footRef?: React.Ref<HTMLDivElement> }) {
  // 방마다 쓰던 글·첨부를 따로 들고 있는다 — 다른 방·페이지에 갔다 와도 남는다
  const taskId = thread?.task.id
  const draftKey = taskId ? `chat:task:${taskId}` : `chat:${room?.room ?? 'all'}`
  const [draft, setDraft] = useDraft(`${draftKey}:draft`, '')
  const hired = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && countsAsStaff(x))))
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const addFailed = useChatView((s) => s.addFailed)
  // 팀·랩 방에서는 방 참여자와 @전체(= 팀·랩 전원)만 부른다
  // 업무 대화방에서는 그 업무의 리더와 하위 업무 담당만
  const crewKey = useOffice((s) => (taskId ? s.tasks.filter((x) => x.id === taskId || x.parentId === taskId).map((x) => x.assigneeId ?? '').join(',') : null))
  const targets = useMemo(() => {
    const all = room ? chatRoomMentionTargets(room, hired) : mentionTargets(hired, teams, labs)
    const crew = crewKey === null ? null : new Set(crewKey.split(','))
    return crew ? all.filter((tg) => tg.kind === 'staff' && crew.has(tg.memberIds[0])) : all
  }, [room, hired, teams, labs, crewKey])
  const staffById = useMemo(() => new Map(hired.map((s) => [s.id, s])), [hired])

  // 마지막 단어가 @로 시작하면 전체·팀·랩·직원 후보를 띄운다 (구성원이 없는 대상은 빼고)
  const mentionQuery = draft.match(/@(\S*)$/)?.[1]
  const suggestions = useMemo(() => {
    if (mentionQuery === undefined) return []
    const hits = targets.filter((tg) => tg.memberIds.length > 0 && tg.name.includes(mentionQuery))
    return KIND_ORDER.map((kind) => ({ kind, items: hits.filter((tg) => tg.kind === kind).slice(0, MENTION_MAX) })).filter((g) => g.items.length > 0)
  }, [mentionQuery, targets])
  const parsed = useMemo(() => (draft.trim() ? parseMentions(draft, targets) : null), [draft, targets])

  // "@이름 /명령": 멘션 뒤 본문이 /로 시작하면 받는 직원의 명령을 띄운다 (여러 명이면 모두가 쓸 수 있는 것만).
  // 개인 매뉴얼(매뉴얼실과 이름 대조)은 '내 매뉴얼' 묶음으로 위에, 나머지는 'Claude 명령' 묶음으로 아래에
  const slashToken = draft.match(/\s\/(\S*)$/)?.[1]
  const recipientIds = parsed?.recipientIds ?? []
  const slashQuery = slashToken !== undefined && recipientIds.length > 0 && parsed?.body === `/${slashToken}` ? slashToken : null
  const commands = useStaffCommands(recipientIds, slashQuery !== null)
  const personalManuals = usePersonalManuals(slashQuery !== null)
  const manualNames = new Set(personalManuals.map((m) => m.name))
  const manualTitles = new Map(personalManuals.map((m) => [m.name, manualLabel(m)]))
  const matched = slashQuery === null || !commands ? [] : matchCommands(commands, slashQuery)
  // ＋ 메뉴 '매뉴얼대로 시키기'로 열면 매뉴얼만 보인다
  const [slashMode, setSlashMode] = useState<SlashMode>('all')
  useEffect(() => {
    if (slashQuery === null) setSlashMode('all')
  }, [slashQuery])
  const slashCommands = [
    ...(slashMode === 'command' ? [] : matched.filter((c) => manualNames.has(c.name))),
    ...(slashMode === 'manual' ? [] : matched.filter((c) => !manualNames.has(c.name))),
  ]
  const slashItems = commands && slashCommands.map((c) => (manualNames.has(c.name) ? manualItem(c.name, commandDescription(c), manualTitles.get(c.name)) : commandItem(c)))
  // 꼭 넣을 인자가 없는 명령은 Enter면 바로 보낸다 (매뉴얼·Tab·클릭은 채우기만)
  const handleSlashPick = (i: number, isEnter = false) => {
    const command = slashCommands[i]
    const filled = draft.replace(/\/\S*$/, `/${command.name}`)
    // 메뉴로 열 때 쓰고 있던 글은 명령 뒤에 다시 붙인다
    const rest = slashRest.current
    slashRest.current = ''
    if (rest) return setDraft(`${filled} ${rest}`)
    if (isEnter && runsOnEnter(command) && !manualNames.has(command.name)) return void handleSend(filled)
    setDraft(`${filled} `)
  }
  const slashKeys = useSlashKeys(slashCommands.length, slashQuery, handleSlashPick)

  // 20MB를 넘어 빠진 첨부(tooBig) — 입력칸 위에 알리고, 보내지 못하면 실패 상자에도 적는다
  const draftFiles = useDraftAttachments(`${draftKey}:files`)
  // 답장: 입력칸 위 인용 줄. 멘션 없이 직원 말에 답하면 그 직원이 받는다
  const reply = useOffice((s) => s.chatReply)
  const setReply = useOffice((s) => s.setChatReply)
  const replied = useChatMessage(reply?.id)
  const replyStaff = replied && (!parsed || parsed.matched.length === 0) ? staffById.get(replied.from) : undefined
  // 받는 업무: 단체방은 앱이 고른 값(바꿀 수 있음), 업무 대화방은 그 업무로 고정. 화면에 보인 값을 그대로 보낸다
  const hasDraft = Boolean(draft.trim()) || draftFiles.files.length > 0
  const target = useChatTarget({ room: room?.room, text: draft, replyTo: reply?.id, hasDraft, isOff: Boolean(thread) || isDisabled })
  const isSlash = (text: string) => parseMentions(text, targets).body.startsWith('/')
  const targetFor = (text: string): ChatTaskTarget | undefined => (taskId ? { kind: 'task', taskId, inThread: true } : isSlash(text) ? undefined : target.value)
  const shownTarget = taskId ? null : isSlash(draft) ? null : target.value ? target : null
  // 다른 화면이 넣어 달라는 글(예약 고치기·다시 보내기·수정 요청·빈 방 예시)
  useChatDraftFill((filled) => {
    setDraft(filled.text)
    if (filled.target && !taskId) target.pick(filled.target)
    focusEnd()
  })
  useEffect(() => {
    if (reply) focusEnd()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 답장 대상이 바뀔 때만 (focusEnd는 그릴 때마다 새 함수)
  }, [reply?.id, reply?.mode])
  // 방을 옮기면 답장 줄을 내린다 (다른 방 메시지에 답하지 않게)
  useEffect(() => () => setReply(null), [room?.room, setReply])
  // 전달 방식(시안 '전달 방식 고르기'): 기본 '끝나면 보내기'(일하는 직원은 하던 일이 끝나면 받는다), '지금 끼어들기'는 하던 일을 멈추고 바로.
  // 받는 직원이 일하는 중일 때만 고르는 단추가 보이고(직원 패널과 같은 규칙·문구, ux10 8번), 쉬는 중이면 기본(wait)으로 바로 보낸다
  const [mode, setMode] = useState<ChatSendMode>('wait')
  const [menu, setMenu] = useState<'plus' | 'reserve' | 'target' | null>(null)
  const handleSend = async (typed = draft, sendMode: ChatSendMode = busy.length > 0 ? mode : 'wait') => {
    const text = typed.trim()
    if (!text && draftFiles.files.length === 0) return
    // 보낼 글·첨부를 떼어 두고 먼저 비운다 — 연타로 두 번 가지 않고, 그새 붙인 새 파일은 지우지 않는다. 못 보내면 '보내지 못했어요' 상자로
    const files = draftFiles.files
    const skipped = draftFiles.tooBig.map((f) => ({ name: f.name, size: f.size }))
    setDraft('')
    draftFiles.clear()
    slashRest.current = ''
    const replyTo = reply?.id
    const taskTarget = targetFor(text)
    const withScreen = (screen?.isOn && !isSlash(text)) || undefined
    setReply(null)
    setMenu(null)
    try {
      const attachments = await draftFiles.upload(files)
      if (!(await onSend({ text, attachments, room: room?.room, mode: sendMode, replyTo, taskTarget, withScreen }))) throw new Error('send failed')
    } catch {
      addFailed({ room: roomKey(room?.room), text, files, mode: sendMode, replyTo, ...(taskTarget ? { taskTarget } : {}), ...(withScreen ? { withScreen } : {}), ...(skipped.length ? { skipped } : {}) })
    }
  }
  // 방 브라우저에서 보고 있는 화면 (예약·반복에는 붙이지 않는다 — 보낼 때는 다른 화면일 수 있다)
  const screen = useRoomScreen(room?.room)
  // 예약 보내기·반복 지시 (＋ 메뉴 맨 아래 '예약 보내기')
  const [reserveNote, setReserveNote] = useState('')
  const handleReserve = async (pick: Parameters<typeof reservationInput>[0]) => {
    const text = draft.trim()
    if (!text) return setReserveNote(t('chat.reserve.empty'))
    setMenu(null)
    setReserveNote('')
    const files = draftFiles.files
    const taskTarget = targetFor(text)
    setDraft('')
    draftFiles.clear()
    setReply(null)
    try {
      const attachments = await draftFiles.upload(files)
      await window.office.saveChatReservation(reservationInput(pick, text, room?.room ?? null, attachments, taskTarget))
    } catch {
      setDraft((d) => keepNewer(d, text))
      if (taskTarget && !taskId) target.pick(taskTarget)
      draftFiles.restore(files)
      showToast({ kind: 'err', title: t('common.sendFailedKept') })
    }
  }
  // 같은 이름의 직원·팀·랩이 있으면 "@디자인(팀)"처럼 종류를 붙여 고른 대상에게 가게 한다
  // 고른 뒤에는 입력창에 포커스를 주고 커서를 끝(넣은 "@이름 " 뒤)으로 — 글이 바뀐 다음 프레임에 옮긴다
  const inputId = useId()
  const handleMention = (tg: MentionTarget) => {
    setDraft((d) => d.replace(/@(\S*)$/, `${mentionToken(tg, targets)} `))
    focusEnd()
  }
  const focusEnd = () => focusInputEnd(inputId)
  // @ 후보도 슬래시 메뉴와 같은 키(↑↓·Enter·Tab). Esc로 닫으면 글이 바뀔 때까지만 닫아 둔다 (onChange에서 푼다)
  const [closedDraft, setClosedDraft] = useState<string | null>(null)
  const isMentionOpen = suggestions.length > 0 && closedDraft !== draft
  const mentionItems = isMentionOpen ? suggestions.flatMap((g) => g.items) : []
  const mentionKeys = useSlashKeys(mentionItems.length, isMentionOpen ? (mentionQuery ?? null) : null, (i) => handleMention(mentionItems[i]), { onBack: () => setClosedDraft(draft) })
  const mentionListRef = useRef<HTMLDivElement>(null)
  const mentionOptionId = (index: number) => `${inputId}-mention-${index}`
  useEffect(() => {
    mentionListRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [mentionKeys.active, isMentionOpen])
  const closeMentions = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isMentionOpen || e.key !== 'Escape' || e.nativeEvent.isComposing) return false
    e.preventDefault()
    e.stopPropagation()
    setClosedDraft(draft)
    return true
  }
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => slashKeys.onKeyDown(e) || mentionKeys.onKeyDown(e) || closeMentions(e) || handleComposerKey(e, () => void handleSend(), setDraft)

  // 멘션 없이 보내면 누가 받는지: 전체 방은 알맞은 한 명, 팀·랩 방·리더 있는 단체방은 리더(없으면 방 안에서 한 명)
  const leadId = thread ? thread.task.assigneeId : room?.leadId
  const roomLead = leadId ? staffById.get(leadId) : undefined

  // ＋ 메뉴 '매뉴얼대로 시키기'·'명령어 목록': 받는 사람(멘션 → 없으면 멘션 없이 보낼 때 받을 직원)의 "@이름 /"를 넣는다. 쓰던 글은 고른 명령 뒤에 다시 붙인다
  const slashRest = useRef('')
  const threadLeadId = thread ? roomLead?.id : undefined
  const fallbackId = useMemo(() => {
    if (threadLeadId) return threadLeadId
    const members = (room ? chatRoomMembers(room, hired) : hired).filter(countsAsStaff)
    const leadIds = new Set([...teams, ...labs].map((g) => g.leadId))
    return chatResponder('', room, members.map((s) => ({ id: s.id, role: s.role, status: s.status, isOverBudget: false, isLead: leadIds.has(s.id) })))
  }, [room, hired, teams, labs, threadLeadId])
  const openSlash = (slash: 'manual' | 'command', command?: string) => {
    const next = slashButtonDraft(draft, targets, fallbackId)
    if (!next) return
    setMenu(null)
    if (command) {
      setDraft(`${next.draft}${command} ${next.rest}`.trimEnd() + ' ')
      return focusEnd()
    }
    slashRest.current = next.rest
    setSlashMode(slash)
    setDraft(next.draft)
    focusEnd()
  }

  // 받는 사람 중 지금 일하는 직원 — 있으면 입력칸 위에 '일하는 중' 안내 (전달 방식이 뜻을 갖는다)
  const targetIds = parsed && parsed.matched.length > 0 ? parsed.recipientIds : replyStaff ? [replyStaff.id] : roomLead ? [roomLead.id] : []
  const busy = targetIds.flatMap((id) => {
    const s = staffById.get(id)
    return s && s.status === 'working' && s.approvals.length === 0 ? [s] : []
  })
  const isBusySend = busy.length > 0 && hasDraft && !parsed?.body.startsWith('/')
  const isLab = room?.kind === 'lab'
  const noneLabel = replyStaff
    ? t('chat.reply.to', { name: replyStaff.name })
    : !room
      ? t('chat.recipientsNone')
      : roomLead
        ? t(isLab ? 'chat.labRoom.recipientsLead' : 'chat.room.recipientsLead', { name: roomLead.name })
        : room.kind === 'group'
          ? t('chat.group.recipients')
          : t(isLab ? 'chat.labRoom.recipientsNoLead' : 'chat.room.recipientsNoLead')
  // 멘션 없이 보내면 기본 받는 사람(답장 상대·리더)에게 가는 게 당연하니 받는 사람 줄은 @를 쓸 때·기본이 없을 때만
  const hasDefaultRecipient = Boolean(replyStaff ?? roomLead)
  const room4netWait = useRoomPeople(room).filter((s) => s.status === 'netWait')
  // 옆에 브라우저를 열어 칸이 좁아지면 줄바꿈 키 안내 → 짧은 문구 순으로 줄인다 (키 안내는 칸 아래 줄·title에도 있다)
  const inputText = t(thread ? (thread.reopensOnSend ? 'thread.inputAgain' : 'thread.input') : IS_TOUCH ? 'talk.input.roomTouch' : 'talk.input.room')
  const inputHint = keyHintProps(inputText)
  const [inputEl, setInputEl] = useState<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => setInputEl(document.getElementById(inputId) as HTMLTextAreaElement | null), [inputId, thread?.isReadOnly])
  const fitPlaceholder = useFitPlaceholder(inputEl, [...new Set([inputHint.placeholder, inputText, t(thread ? 'thread.input' : 'talk.input.roomTouch')])])
  if (thread?.isReadOnly) {
    // 끝난 지 3일이 지난 업무: 말하기 대신 [새 일로 시키기] — 단체방 입력란으로 돌아가 '새 일'을 골라 둔다 (쓰던 글은 그대로)
    const askAsNew = () => {
      const text = readDraft(`chat:${room?.room ?? 'all'}:draft`, '')
      closeThread()
      useOffice.getState().setChatDraft(text, { kind: 'new' })
    }
    return (
      <div ref={footRef} className={cn(COMPOSER_FOOT, 'md:px-4 md:py-3')}>
        <div className="lg-plate flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-4 py-3" data-thread-readonly>
          <p className="m-0 min-w-0 flex-[1_1_220px] text-[13px] leading-5 max-md:text-base max-md:leading-6">
            <b className="block font-bold">{t('thread.read.title')}</b>
            <span className="text-muted-foreground">{t('thread.read.desc')}</span>
          </p>
          <Button size="sm" onClick={askAsNew}>
            <PlusIcon />
            {t('thread.pick.new')}
          </Button>
        </div>
      </div>
    )
  }
  return (
    // 메뉴를 펴면 '맨 아래로' 버튼·떠 있는 머리보다 위로 — 메뉴 줄을 가리지 않게
    <div ref={footRef} className={cn(COMPOSER_FOOT, 'md:px-4 md:py-3', menu && 'z-30!')}>
      {slashQuery !== null && !slashKeys.isClosed && (
        <SlashMenu
          query={slashQuery}
          items={slashItems}
          active={slashKeys.active}
          onPick={handleSlashPick}
          note={recipientIds.length > 1 ? t('slashMenu.commonOnly', { count: recipientIds.length }) : undefined}
          emptyText={slashMode === 'manual' ? t('slashMenu.emptyManual') : undefined}
          className="absolute bottom-full left-4 mb-1 w-80 max-w-[calc(100%-2rem)]"
        />
      )}
      {isMentionOpen && (
        <div ref={mentionListRef} id={`${inputId}-mentions`} role="listbox" className="glass-menu absolute bottom-full left-4 mb-1 flex max-h-80 min-w-56 flex-col overflow-y-auto rounded-(--r-menu) p-1.5">
          {suggestions.map((g) => (
            <div key={g.kind} className="flex flex-col">
              <span className="text-muted-foreground px-2 pt-1 text-[10px]">{t(KIND_LABEL[g.kind])}</span>
              {g.items.map((tg) => {
                const index = mentionItems.indexOf(tg)
                return (
                  <button
                    key={tg.key}
                    id={mentionOptionId(index)}
                    type="button"
                    role="option"
                    aria-selected={index === mentionKeys.active}
                    // 누르는 동안 입력창 포커스를 뺏지 않는다 (고른 뒤 바로 이어 쓰게)
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => mentionKeys.setActive(index)}
                    onClick={() => handleMention(tg)}
                    className={cn('flex items-center gap-2 rounded-(--r-menu-item) px-2 py-1 text-left text-sm', index === mentionKeys.active && 'bg-accent')}
                  >
                    <TargetIcon target={tg} staff={staffById.get(tg.memberIds[0])} /> {tg.name}
                    <span className="text-muted-foreground ml-auto pl-3 text-xs">
                      {tg.kind === 'staff'
                        ? roleLabel(staffById.get(tg.memberIds[0])?.role ?? '')
                        : tg.kind === 'all'
                          ? t(byKind(room, { all: 'chat.allHired', team: 'chat.room.allMembers', lab: 'chat.labRoom.allMembers', group: 'chat.group.allMembers' }), { count: tg.memberIds.length })
                          : t('chat.peopleCount', { count: tg.memberIds.length })}
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
      {menu === 'plus' && (
        <PlusMenu
          hasStaff={hired.length > 0}
          commandsFor={fallbackId}
          onAttach={(files) => (draftFiles.add(files), setMenu(null))}
          onManual={() => openSlash('manual')}
          onCommand={(name) => openSlash('command', `/${name}`)}
          onReserve={() => setMenu('reserve')}
          onClose={() => setMenu(null)}
        />
      )}
      {menu === 'reserve' && (
        <ReserveMenu
          goesTo={thread ? { title: thread.task.title } : shownTarget ? { title: shownTarget.title, target: shownTarget } : undefined}
          onPick={(p) => void handleReserve(p)}
          onSendNow={() => {
            setMenu(null)
            void handleSend()
          }}
          onClose={() => {
            setMenu(null)
            setReserveNote('')
          }}
        />
      )}
      {menu === 'target' && (
        <MenuSheet label={t('thread.pick.title')} onClose={() => setMenu(null)}>
          <p className="m-0 px-3 pt-1 pb-1 text-sm font-bold max-md:text-base">{t('thread.pick.title')}</p>
          <TargetList target={target} onPicked={() => setMenu(null)} />
        </MenuSheet>
      )}
      {/* 연결 끊김: 이 방 사람이 인터넷 연결을 기다리는 중이면 입력 줄 위 띠 */}
      {room4netWait.length > 0 && <NetWaitBanner people={room4netWait} />}
      <ReservationCards room={room?.room} taskId={taskId} />
      <RoomWaiting room={room?.room} taskId={taskId} />
      {(reply || draftFiles.files.length > 0 || draftFiles.tooBig.length > 0 || parsed || isBusySend) && (
        // 쓰는 중인 글의 정보(답장·첨부·받는 사람·안내)는 한 장의 떠 있는 유리 판에 — 뒤로 대화가 지나가도 읽히게
        <div className="lg-plate flex flex-col gap-1 rounded-2xl px-3 py-2 empty:hidden">
          {reply && <ReplyBar reply={reply} onCancel={() => setReply(null)} />}
          <DraftAttachments files={draftFiles.files} onRemove={draftFiles.remove} />
          <TooBigNote draft={draftFiles} />
          {parsed && (parsed.matched.length > 0 || !hasDefaultRecipient) && <Recipients parsed={parsed} staffOf={(id) => staffById.get(id)} hasStaff={hired.length > 0} noneLabel={noneLabel} />}
          {isBusySend && (
            <p className="text-muted-foreground m-0 flex items-center gap-1.5 text-xs max-md:text-sm">
              <span className="bg-status-working size-1.5 shrink-0 animate-pulse rounded-full motion-reduce:animate-none" />
              {t('talk.busyNote', { names: busy.map((s) => s.name).join(', '), mode: t(MODE_LABEL[mode]) })}
            </p>
          )}
        </div>
      )}
      {thread?.reopensOnSend && (
        <p className="lg-plate m-0 rounded-2xl px-3.5 py-2 text-[13px] leading-5 max-md:text-sm" data-thread-done>
          <b className="font-bold">{t('thread.done.title')}</b> <span className="text-muted-foreground">{t('thread.done.desc')}</span>
        </p>
      )}
      {thread ? (
        <TargetBar title={thread.task.title} />
      ) : (
        shownTarget && <TargetBar title={shownTarget.title} isPicked={shownTarget.isPicked} note={shownTarget.isFromReply ? t('thread.target.reply') : undefined} isOpen={menu === 'target'} onChange={() => setMenu((v) => (v === 'target' ? null : 'target'))} />
      )}
      {screen && <RoomScreenBar screen={screen} />}
      <ComposerField>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={isDisabled}
          onClick={() => setMenu((v) => (v === 'plus' ? null : 'plus'))}
          aria-label={t('talk.plus.label')}
          aria-haspopup="menu"
          aria-expanded={menu === 'plus'}
          className={COMPOSER_PLUS}
        >
          <ComposerPlusMark />
        </Button>
        <div className={cn('flex min-w-0 flex-1 items-end gap-1.5', menu === 'plus' && 'pointer-events-none')} inert={menu === 'plus' || undefined}>
          <MentionTextarea
            id={inputId}
            aria-expanded={isMentionOpen}
            aria-controls={isMentionOpen ? `${inputId}-mentions` : undefined}
            aria-activedescendant={isMentionOpen ? mentionOptionId(mentionKeys.active) : undefined}
            value={draft}
            targets={targets}
            disabled={isDisabled}
            onChange={(e) => {
              setDraft(e.target.value)
              setClosedDraft(null)
            }}
            onKeyDown={handleKeyDown}
            {...draftFiles.bind}
            rows={1}
            {...inputHint}
            placeholder={isDisabled ? t('talk.loadingInput') : fitPlaceholder}
            className={COMPOSER_TEXT}
          />
          {/* 전달 방식 = 직원 패널과 같은 부품(굵은 이름·설명·체크, 펼쳐지며 뜸) — 단체방 설명은 '일하는 직원은 …' (110절) */}
          {busy.length > 0 && (
            <SendModeMenu
              mode={mode === 'now' ? 'now' : 'after'}
              onPick={(m) => setMode(m === 'now' ? 'now' : 'wait')}
              label={t('talk.mode.label')}
              hints={{ after: 'talk.mode.waitHint', now: 'talk.mode.nowHint' }}
              isDisabled={isDisabled}
            />
          )}
        </div>
        <ComposerSend onClick={() => void handleSend()} disabled={!hasDraft || isDisabled} title={t('secretary.send')} aria-label={t('secretary.send')} data-tour="tut-send" />
      </ComposerField>
      {reserveNote && <p className="lg-plate text-wait m-0 self-start rounded-full px-3 py-1 text-xs max-md:text-sm">{reserveNote}</p>}
      <ComposerHintLine isFiles isMention />
    </div>
  )
}

/** 입력 줄 위 연결 끊김 띠: '! 류데이터 인터넷 연결 대기 · 3분째' — 연결되면 직원이 이어서 한다 */
function NetWaitBanner({ people }: { people: Staff[] }) {
  const now = useNow(30_000)
  const first = people[0]
  const minutes = Math.max(1, Math.floor((now - first.statusSince) / 60_000))
  return (
    <div role="status" className="lg-plate flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm leading-5 max-md:text-base [--lg-tint:color-mix(in_srgb,var(--err)_12%,transparent)]">
      <div className="min-w-0 flex-1">
        <b className="text-err block">! {t('talk.net.title', { names: people.map((s) => s.name).join(', '), count: minutes })}</b>
        <span className="text-muted-foreground text-xs max-md:text-sm">{t('talk.net.desc')}</span>
      </div>
    </div>
  )
}

/** 메뉴 바깥을 누르거나 Esc면 닫는다 */
function useDismiss(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement
      // ＋·전달 방식 단추를 다시 누르면 그 단추가 닫는다 (여기서 닫고 다시 여는 깜빡임 없이)
      if (ref.current?.contains(target) || target.closest('[aria-haspopup="menu"]')) return
      onClose()
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [ref, onClose])
}

/** 메뉴 한 줄 (시안 .chat-pmi) */
function MenuRow({ icon, children, onClick, isOn, hint }: { icon?: ReactNode; children: ReactNode; onClick: () => void; isOn?: boolean; hint?: string }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn('text-foreground flex min-h-12 w-full items-center gap-2.5 rounded-(--r-menu-item) px-3.5 py-1.5 text-left text-sm leading-5 hover:bg-(--fill) max-md:text-base max-md:leading-6', isOn && 'bg-fill font-semibold')}>
      {icon && <span className="flex shrink-0 [&_svg]:size-[18px]">{icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        {children}
        {hint && <span className="text-muted-foreground text-xs font-normal max-md:text-sm">{hint}</span>}
      </span>
    </button>
  )
}

/** 메뉴 판: PC는 입력 줄 위 팝오버(340), 폰은 화면 아래 시트 + 손잡이 */
function MenuSheet({ label, children, onClose, align = 'left' }: { label: string; children: ReactNode; onClose: () => void; align?: 'left' | 'right' }) {
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, onClose)
  useBackLayer(true, onClose)
  return (
    <>
      <div aria-hidden className="fixed inset-0 z-30 bg-overlay md:hidden" />
      <div
        ref={ref}
        role="menu"
        aria-label={label}
        className={cn(
          'glass-menu text-popover-foreground z-40 rounded-card md:rounded-(--r-menu) p-1.5',
          'md:absolute md:bottom-[calc(100%-4px)] md:w-[340px] md:max-w-[calc(100%-24px)]',
          align === 'left' ? 'md:left-3' : 'md:right-3',
          'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:rounded-b-none max-md:px-2 max-md:pt-2 max-md:pb-[34px] max-md:before:mx-auto max-md:before:mb-2 max-md:before:block max-md:before:h-[5px] max-md:before:w-9 max-md:before:rounded-[3px] max-md:before:bg-(--grabber)',
        )}
      >
        {children}
      </div>
    </>
  )
}

/** ＋ 메뉴 (시안 plus-menu): 파일 붙이기 / 매뉴얼대로 시키기 / ─ / 고급: 명령어 목록 ▾, 맨 아래 '명령어를 몰라도 말로 시키면 돼요' */
function PlusMenu({ hasStaff, commandsFor, onAttach, onManual, onCommand, onReserve, onClose }: { hasStaff: boolean; commandsFor: string | null; onAttach: (files: FileList | null) => void; onManual: () => void; onCommand: (name: string) => void; onReserve: () => void; onClose: () => void }) {
  const [isCmdsOpen, setIsCmdsOpen] = useState(false)
  const commands = useStaffCommands(isCmdsOpen && commandsFor ? [commandsFor] : [], isCmdsOpen && Boolean(commandsFor))
  return (
    <MenuSheet label={t('talk.plus.label')} onClose={onClose}>
      <AttachButton onPick={onAttach} className="text-foreground flex min-h-12 w-full items-center gap-2.5 rounded-(--r-menu-item) px-3.5 py-1.5 text-left text-sm hover:bg-(--fill) max-md:text-base">
        <PaperclipIcon className="size-[18px]" />
        {t('talk.plus.attach')}
      </AttachButton>
      {hasStaff && (
        <MenuRow icon={<BookOpenIcon />} onClick={onManual}>
          {t('talk.plus.manual')}
        </MenuRow>
      )}
      {hasStaff && (
        <>
          <div role="separator" className="bg-line mx-0 my-1 h-px" />
          <button type="button" role="menuitem" aria-expanded={isCmdsOpen} onClick={() => setIsCmdsOpen((v) => !v)} className={cn('text-foreground flex min-h-12 w-full items-center gap-2.5 rounded-(--r-menu-item) px-3.5 py-1.5 text-left text-sm hover:bg-(--fill) max-md:text-base', isCmdsOpen && 'bg-fill font-semibold')}>
            <span className="bg-surface-2 inline-flex h-[22px] shrink-0 items-center rounded-full px-2 text-xs font-semibold">{t('talk.plus.advanced')}</span>
            <span className="min-w-0 flex-1">{t('talk.plus.commands')}</span>
            <ChevronDownIcon className={cn('size-4 transition-transform', isCmdsOpen && 'rotate-180')} />
          </button>
          {isCmdsOpen && (
            <div role="group" aria-label={t('talk.plus.commands')} className="bg-surface-2 mx-0.5 mb-1 max-h-60 overflow-y-auto rounded-in">
              <span className="text-muted-foreground block px-2.5 pt-1.5 text-xs font-bold max-md:text-sm">{t('talk.plus.commandsHead')}</span>
              {!commandsFor && <p className="text-muted-foreground m-0 px-2.5 py-2 text-[13px]">{t('talk.plus.noOne')}</p>}
              {commandsFor && !commands && <p className="text-muted-foreground m-0 px-2.5 py-2 text-[13px]">{t('talk.loadingShort')}</p>}
              {commands?.map((c) => (
                <button key={c.name} type="button" role="menuitem" onClick={() => onCommand(c.name)} className="border-line flex min-h-10 w-full flex-wrap items-baseline gap-2 border-t px-2.5 py-2 text-left text-[13px] leading-5 first-of-type:border-t-0 hover:bg-(--fill) max-md:min-h-12 max-md:text-base">
                  <code className="text-primary-press font-mono font-semibold">/{c.name}</code>
                  <span className="text-muted-foreground min-w-0">{commandDescription(c)}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {/* 예약은 전달 방식 단추가 쉬는 중엔 안 보여서 ＋ 맨 아래로 (ux10 8번) */}
      <div role="separator" className="bg-line mx-0 my-1 h-px" />
      <MenuRow icon={<CalendarClockIcon />} onClick={onReserve} hint={t('talk.mode.reserveHint')}>
        {t('talk.plus.reserve')}
      </MenuRow>
      <p className="text-muted-foreground m-0 px-3.5 pt-1.5 pb-2 text-xs max-md:text-base">{t('talk.plus.note')}</p>
    </MenuSheet>
  )
}

function TargetIcon({ target: tg, staff }: { target: MentionTarget; staff: Staff | undefined }) {
  if (tg.kind === 'staff') return <Avatar avatar={staff?.avatar ?? 0} name={staff?.name} teamId={staff?.teamId} className="size-5" />
  const Icon = tg.kind === 'all' ? MegaphoneIcon : tg.kind === 'team' ? UsersIcon : FlaskConicalIcon
  return <Icon className="size-4 shrink-0" style={tg.color ? { color: tg.color } : undefined} />
}

/** 보내기 전에 누가 받는지 보여 주는 줄 */
function Recipients({ parsed, staffOf, hasStaff, noneLabel }: { parsed: ReturnType<typeof parseMentions>; staffOf: (id: string) => Staff | undefined; hasStaff: boolean; noneLabel: string }) {
  if (!hasStaff) return null
  if (parsed.matched.length === 0) return <p className="text-muted-foreground m-0 text-xs max-md:text-sm">{noneLabel}</p>
  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs max-md:text-sm">
      {t('chat.recipients')} ·
      {parsed.matched.map((tg) => (
        <span key={tg.key} className={cn('bg-fill flex items-center gap-1 rounded-full px-2 py-0.5', tg.memberIds.length === 0 && 'opacity-60')}>
          <TargetIcon target={tg} staff={staffOf(tg.memberIds[0])} />
          <span className="text-foreground max-w-[10rem] truncate">{tg.name}</span>
          {tg.kind !== 'staff' && <span className="tabular-nums">{tg.memberIds.length === 0 ? t('chat.noMembers') : tg.memberIds.length}</span>}
        </span>
      ))}
      <span className="tabular-nums">· {t('chat.peopleCount', { count: parsed.recipientIds.length })}</span>
      {parsed.duplicates > 0 && <span className="tabular-nums">· {t('chat.duplicatesExcluded', { count: parsed.duplicates })}</span>}
    </div>
  )
}
