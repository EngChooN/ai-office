import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { BookOpenIcon, BotIcon, ChevronLeftIcon, HourglassIcon, PaperclipIcon, SettingsIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { AttachButton, DraftAttachments, TooBigNote, useDraftAttachments } from '@/components/attachments'
import { flashAttachment, ViewerListContext, type ViewerList } from '@/components/image-viewer'
import { COMPOSER_FOOT, COMPOSER_PLUS, COMPOSER_TEXT, ComposerField, ComposerPlusMark, ComposerSend } from '@/components/composer-field'
import { Button, PhoneHit } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { LayerProvider } from '@/components/ui/layer'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { appendText, keepNewer, useDraft } from '@/lib/drafts'
import { handleComposerKey } from '@/lib/composerKeys'
import { BrowserBand } from './browserPane/BrowserBand'
import { ComposerHintLine, keyHintProps, ReplyBarLine, useFitPlaceholder } from './talkKit'
import { useOffice } from '@/store'
import { logSteps } from '@shared/stepsView'
import { isImageAttachment, type Attachment, type LogEntry, type LogReplyTo, type LogType, type Staff } from '@shared/types'
import { Avatar } from './StaffCard'
import { WaitingCards } from './ProgressLine'
import { JumpToBottom, useStickToBottom } from '@/components/stick-to-bottom'
import { FootSpacer, useFloatingFoot } from '@/components/floating-foot'
import { manualLabel } from '@shared/manualName'
import { commandItem, manualItem, SlashMenu, useManualLabelOf, usePersonalManuals, useSlashKeys, useStaffCommands, type SlashMode } from '@/components/slash-menu'
import { matchCommands, parseSlash, runsOnEnter } from '@shared/slashCommands'
import { replyTargetOf } from '@shared/replyQuote'
import { teammateOf } from '@shared/instructionHead'
import { fmtDate, t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { ApprovalBand } from './ApprovalBand'
import { ApprovalTab } from './ApprovalTab'
import { firstStaffInfoSection, STAFF_PANEL_TAB_LABEL, staffChangesBlocked, staffInfoBlocked, type StaffPanelTab } from './navGroups'
import { ReviewTab } from './ReviewTab'
import { useStaffRecord } from './useStaffRecord'
import { dayStarts } from '@shared/recordLogs'
import { DuoIcon } from '@/components/duo-icon'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { SendModeMenu } from '@/components/send-mode-menu'
import { Banner, BubbleSkeleton, FailBox, LoadingNote, ToneMark } from './staffPanel/parts'
import { PanelMenu } from './staffPanel/PanelMenu'
import { shownHold, staffStatusText, staffTone } from './staffPanel/staffTone'
import { StartNowButton, holdStartText, useHeldOfStaff } from '@/components/hold-badge'
import { useBackLayer } from '@/mobile/backStack'
import { useLeaveLayer } from '@/lib/leaveLayers'
import { ResizeHandle, readPanelWidth, usePanelFit } from './staffPanel/panelWidth'
import { closeOfficeWindow, useOfficeWindow } from './officeWindow'
import { DayDivider, LogItem, OlderLogsTop, continuedKeys, logKey } from './staffPanel/LogItems'
import { withLiveLogs } from '@shared/recordLogs'
import { ReviewRow, RunStrip, reviewTaskOf } from './staffPanel/RunReview'
import { ExternalActions } from './staffPanel/ExternalActions'
import { FaultCard } from './fault/FaultCard'
import { QuestionCard } from './QuestionCard'
import { questionLead } from '@shared/questionAnswer'

// 직원 패널 (시안 report/a/staff-panel.js, ux10 10번 통일안 → 12-10 3안 feedback-1210/staff-panel-chat): 떠 있는 머리 판 하나에 [얼굴·이름·직무·상태·＋ ⋯ ✕] · 탭 3개(대화·결재·정보) · 상태 줄(결재·보류·진행·고장) → 내용 → 입력 알약.
// 직원 종류(고용·외부·빠른 대화)·패널 폭·기기와 상관없이 같은 순서·모양. 자리는 본문 오른쪽에 붙는 칸(끌어서 폭 조절), 자리가 모자라면 본문 위에 겹친다

/** "지시·보고만" 보기에서 남기는 기록 */
const CONVERSATION_TYPES = new Set<LogType>(['instruction', 'reply', 'result'])
/** '대화 보기'로 갈 말을 찾느라 이전 기록을 더 불러오는 최대 묶음 수 (그래도 없으면 바닥에서 연다) */
const FOCUS_MAX_PAGES = 5
/** 질문 도구를 부른 원문 기록 — 질문은 카드로, 답은 결재 기록 줄로 보이니 뺀다 */
const isAskLog = (l: LogEntry) => l.type === 'tool' && l.text.startsWith('AskUserQuestion')
/** 설명 글과 질문 카드 사이에 도구 기록이 이만큼까지면 이어 읽힌다 */
const LEAD_GAP_MAX = 2
/** 고용 직후 빈 패널에 띄우는 예시 지시 (시안: 칩 2개) */
const EXAMPLE_ORDERS: TKey[] = ['guideHint.panel.ex1', 'guideHint.panel.ex2']
const CONVERSATION_ONLY_KEY = 'office:logConversationOnly'

// 기록 보기 방식은 이 기기에서만 기억하면 충분하다 (못 읽으면 전체 보기)
function readConversationOnly() {
  try {
    return localStorage.getItem(CONVERSATION_ONLY_KEY) === '1'
  } catch {
    return false
  }
}

function writeConversationOnly(isOn: boolean) {
  try {
    localStorage.setItem(CONVERSATION_ONLY_KEY, isOn ? '1' : '0')
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}


export function StaffPanel() {
  const staff = useOffice((s) => s.staff.find((x) => x.id === s.selectedId))
  const [width, setWidth] = useState(readPanelWidth)
  // 보이는 폭은 사람이 고른 폭을 지금 창에 맞춰 자른 것 (창을 줄였다 키우면 고른 폭으로 돌아온다)
  const fit = usePanelFit(width, Boolean(staff))
  if (!staff) return null
  return <PanelBody key={staff.id} staff={staff} width={fit.shown} onResize={setWidth} />
}

/** 탭 이름은 비서 지침과 같은 표(navGroups STAFF_PANEL_TAB_LABEL). 직원 종류·폭·기기와 상관없이 늘 대화 · 결재 n · 바뀐 파일 (ux10 10번, 바뀐 파일은 12-16 설정 창 기록 칸에서 옮김).
 *  정보는 탭 대신 '직원 설정' 창(톱니, openStaffSettings)에서 본다 (12-16 2차) */
const TABS: readonly StaffPanelTab[] = ['work', 'approvals', 'changes']

/** 탭 이름 + 결재 수 */
function tabLabel(k: StaffPanelTab, approvals: number) {
  return (
    <>
      <span className="truncate">{t(STAFF_PANEL_TAB_LABEL[k])}</span>
      {k === 'approvals' && approvals > 0 && (
        <span className="text-muted-foreground font-semibold" aria-label={t('approvalTab.tabCount', { n: approvals })}>
          {approvals}
        </span>
      )}
    </>
  )
}

/** 탭 줄 (직원 패널 3안): 머리 판 안 막대 하나 — 칸 = 글자 + 양옆 16(97절), 막대는 줄 왼쪽(12-16 5차, 전엔 가운데 98절). PC·폰 같은 모양.
 *  위아래 바깥 간격 8 — 이름 줄·아래 선에 붙어 답답해 보여 칸 크기는 두고 바깥만 넓힘 (100절, 12-11 대표 결정)
 *  막대는 왼쪽, 오른쪽 끝에 톱니·⋯ 나란히 (12-16 5차 대표 지시) — 두 버튼 사이 8은 폰 누르는 범위(40+4+4)가 서로 맞닿기만 하고 겹치지 않는 값.
 *  초점 순서도 화면 순서대로 탭 → 톱니 → ⋯ */
function PanelTabs({ tab, onTab, approvals, actions }: { tab: StaffPanelTab; onTab: (tab: StaffPanelTab) => void; approvals: number; actions: ReactNode }) {
  return (
    <div className="flex min-w-0 shrink-0 items-center gap-(--tabbar-inset) py-2">
      <Segmented
        role="tablist"
        aria-label={t('v2staff.more')}
        value={tab}
        onValueChange={onTab}
        size="sm"
        className="min-w-0"
        options={TABS.map((k) => ({ value: k, label: tabLabel(k, approvals) }))}
      />
      <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  )
}

/** 보내지 못한 지시 — 내 말풍선 아래 실패 상자 (시안 error), 다시 보내기·계정 연결 확인·고쳐 보내기 */
interface FailedSend {
  text: string
  files: File[]
  choice: ManualChoice | null
  isNow: boolean
  /** 답장할 원래 말 (답장이 아니면 null) */
  reply: LogReplyTo | null
}

function PanelBody({ staff, width, onResize }: { staff: Staff; width: number; onResize: (width: number) => void }) {
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const liveLogs = useOffice((s) => s.liveLogs)
  const tasks = useOffice((s) => s.tasks)
  // 쓰던 지시는 다른 직원·페이지에 갔다 와도 남는다 (보내면 비운다)
  const [draft, setDraft] = useDraft(`staff:${staff.id}:draft`, '')
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const [composerEl, setComposerEl] = useState<HTMLTextAreaElement | null>(null)
  const bindComposer = useCallback((el: HTMLTextAreaElement | null) => {
    composerRef.current = el
    setComposerEl(el)
  }, [])
  const [tab, setTab] = useState<StaffPanelTab>('work')
  const isHired = staff.kind === 'hired'
  // 빠른 대화 임시 직원: 탭은 같고, 직원 설정 창·퇴사·내보내기처럼 정식 직원으로 다루는 것은 흐리게
  const isQuick = Boolean(staff.isQuick)
  const openStaffSettings = useOffice((s) => s.openStaffSettings)

  // 직원 카드의 예시·버튼: 지시창을 채우고(빈 글이면 그대로, 쓰던 글이 있으면 뒤에 붙임) 대화 탭으로 — 보내기는 대표가
  const staffDraft = useOffice((s) => s.staffDraft)
  /** 직원이 지금 쓰고 있는 답 글 (글자가 나오는 대로) */
  const writingText = useOffice((s) => (s.selectedId ? s.drafts[s.selectedId] : undefined))
  const setStaffDraft = useOffice((s) => s.setStaffDraft)
  /** 입력칸으로 가라는 부탁을 받았다 — 막 연 패널은 기록을 읽는 동안 칸이 잠겨 있어, 풀리면 다시 간다 */
  const wantsComposer = useRef(false)
  const focusComposer = useCallback(
    () =>
      requestAnimationFrame(() => {
        const el = composerRef.current
        el?.focus()
        el?.setSelectionRange(el.value.length, el.value.length)
      }),
    [],
  )
  useEffect(() => {
    if (!staffDraft || staffDraft.staffId !== staff.id) return
    const text = staffDraft.text
    if (text) setDraft((prev) => appendText(prev, text))
    setTab('work')
    setStaffDraft(null)
    wantsComposer.current = true
    focusComposer()
  }, [staffDraft, staff.id, setStaffDraft])

  // 카드 '확인하기'·결재함·단체방 '이 직원 보기'로 열면 결재 탭부터
  const staffTab = useOffice((s) => s.staffTab)
  const clearStaffTab = useOffice((s) => s.clearStaffTab)
  useEffect(() => {
    if (staffTab?.staffId !== staff.id) return
    setTab(staffTab.tab)
    clearStaffTab()
  }, [staffTab, staff.id, clearStaffTab])

  // 기록은 날짜와 상관없이 최근부터, 위로 올리면 이전 기록을 이어 붙인다
  const logScrollRef = useRef<HTMLDivElement>(null)
  const history = useStaffRecord(staff.id, isHired, staff.costUsd, logScrollRef)
  const isFirstLoading = history.logs === undefined && !history.isFirstFailed
  useEffect(() => {
    if (isFirstLoading || !wantsComposer.current) return
    wantsComposer.current = false
    focusComposer()
  }, [isFirstLoading, staffDraft, focusComposer])
  // 칸이 좁으면(폰에서 '끝나면 보내기 ▾'가 같이 있을 때·긴 이름·게임 테마) 키 안내 → 이름 → '지시하기' 순으로 줄인다
  const composerPhFull = t('v2staff.composer.ph', { name: staff.name })
  const composerPh = useFitPlaceholder(composerEl, [...new Set([keyHintProps(composerPhFull).placeholder, composerPhFull, t('v2staff.composer.phShort')])])

  // 패널을 열면 보고를 확인한 것 — 카드의 안 읽은 보고 배지를 지운다 (열어 둔 채 새 보고가 와도 곧바로 지운다)
  const unread = staff.unreadReports ?? 0
  useEffect(() => {
    if (unread > 0) void window.office.markReportsRead(staff.id)
  }, [staff.id, unread])

  const logs = useMemo<readonly LogEntry[]>(() => {
    const base = history.logs ?? []
    if (!isHired) return base
    return withLiveLogs(base, liveLogs.filter((l) => l.staffId === staff.id))
  }, [history.logs, liveLogs, staff.id, isHired])
  const [isConversationOnly, setIsConversationOnly] = useState(readConversationOnly)
  const shownLogs = useMemo(() => (isConversationOnly ? logs.filter((l) => l.steps || CONVERSATION_TYPES.has(l.type)) : logs.filter((l) => !isAskLog(l))), [logs, isConversationOnly])
  // 이 직원과의 대화에 올라온 사진: 하나를 크게 보면 대화 속 다른 사진으로 이전·다음 (12-06 4·5단계), 원래 메시지로 가기는 그 썸네일로
  const logPhotos = useMemo<ViewerList>(
    () => ({
      items: shownLogs.flatMap((l) =>
        (l.attachments ?? []).filter((a) => !a.artifact && isImageAttachment(a)).map((a) => ({ attachment: a, messageId: l.id, meta: `${l.type === 'instruction' ? (teammateOf(l.text) ?? t('talk.me')) : staff.name} · ${fmtDate(l.ts, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` })),
      ),
      place: staff.name,
      onGoto: (item) => flashAttachment(document.querySelector('[data-staff-panel]'), item.attachment.id),
    }),
    [shownLogs, staff.name],
  )
  const handleConversationOnly = (isOn: boolean) => {
    setIsConversationOnly(isOn)
    writeConversationOnly(isOn)
  }
  const [failed, setFailed] = useState<FailedSend | null>(null)
  // 답장할 말: 쓰던 글과 달리 이 패널이 떠 있는 동안만 기억한다 (직원을 바꾸거나 닫으면 취소). 단체방 답장(chatReply)과 따로
  const [reply, setReply] = useState<LogReplyTo | null>(null)
  const handleReply = useCallback(
    (l: LogEntry) => {
      setReply(replyTargetOf(l))
      focusComposer()
    },
    [focusComposer],
  )

  // 대화 탭 입력줄은 단체방처럼 기록 위에 떠 있다 (12-06 대표: 입력줄 뒤 바탕 없이)
  const foot = useFloatingFoot<HTMLElement>()
  // 떠 있는 머리 판 높이 → --head-h (대화 위 여백·위 흐림 높이, 결재 탭 위 여백). 띠가 생기고 사라지면 판 높이가 바뀌어 다시 잰다
  const bodyRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = bodyRef.current
    const head = headRef.current
    if (!box || !head) return
    const set = () => box.style.setProperty('--head-h', `${head.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(head, { box: 'border-box' })
    return () => ro.disconnect()
  }, [])
  // 직원을 바꾸면 패널째 새로 그려져(key) 바닥에서 시작한다
  const logScroll = useStickToBottom(shownLogs, logKey, `${tab}:${isConversationOnly}`)
  // 단계 카드는 일마다 최신 하나만, 진행 중이면 맨 아래 (단체방과 같은 규칙)
  const { rows, live: liveSteps } = useMemo(() => logSteps(shownLogs, staff), [shownLogs, staff])
  const dayStartIds = useMemo(() => dayStarts(rows), [rows])
  const continued = useMemo(() => continuedKeys(rows, dayStartIds), [rows, dayStartIds])
  const stickRef = logScroll.ref
  const setLogScrollEl = useCallback(
    (el: HTMLDivElement | null) => {
      stickRef.current = el
      logScrollRef.current = el
    },
    [stickRef],
  )
  // 불러온 뒤에도 맨 위 가까이면(화면이 덜 찼거나 '지시·보고만'으로 거의 다 가려지면) 한 묶음 더 부른다
  const { maybeLoadOlder } = history
  useEffect(() => {
    if (tab === 'work') maybeLoadOlder()
  }, [tab, shownLogs, maybeLoadOlder])
  const handleLogScroll = () => {
    logScroll.onScroll()
    maybeLoadOlder()
  }

  // 오늘의 업무 처리 대기 카드 '대화 보기': 대화 탭에서 그 일의 시안·파일이 붙은 마지막 말로 옮겨 잠깐 강조한다.
  // 불러온 기록에 없으면 이전 기록을 몇 묶음 더 불러 보고, 그래도 없으면(파일 없는 카드 포함) 바닥에서 그대로 연다.
  // 답장 인용을 눌렀을 때(quoteJump = 원래 기록 id)도 같은 길로 찾아가고, 못 찾으면 보던 자리에 그대로 둔다
  const staffFocus = useOffice((s) => s.staffFocus)
  const clearStaffFocus = useOffice((s) => s.clearStaffFocus)
  const focusPagesRef = useRef(0)
  const { scrollToItem } = logScroll
  const [quoteJump, setQuoteJump] = useState<number | null>(null)
  const handleJump = useCallback((logId: number) => {
    focusPagesRef.current = 0
    setQuoteJump(logId)
  }, [])
  useEffect(() => {
    const cardFocus = staffFocus?.staffId === staff.id ? staffFocus : null
    if (!cardFocus && quoteJump === null) return
    if (tab !== 'work') return setTab('work')
    if (history.logs === undefined) return
    const ids = new Set(cardFocus?.fileIds)
    const hit = cardFocus
      ? ids.size
        ? shownLogs.findLast((l) => l.attachments?.some((a) => ids.has(a.id) || (a.artifact && ids.has(a.artifact.id))))
        : undefined
      : shownLogs.find((l) => l.id === quoteJump)
    // 인용한 말은 번호로 찾으니, 불러온 첫 기록보다 뒤 번호인데 없으면 지워진 것 — 더 불러오지 않는다
    const canBeOlder = cardFocus ? ids.size > 0 : history.older !== 'error' && quoteJump! < (history.logs[0]?.id ?? 0)
    if (!hit && canBeOlder && history.hasMore && focusPagesRef.current < FOCUS_MAX_PAGES) {
      if (history.older !== 'idle') return
      focusPagesRef.current += 1
      void history.loadOlder()
      return
    }
    focusPagesRef.current = 0
    if (cardFocus) clearStaffFocus()
    else setQuoteJump(null)
    if (!hit) return
    // 화면 밖 줄은 그리기를 건너뛰어(content-visibility) 첫 이동 뒤 키가 바뀔 수 있어 한 번 더 맞춘다
    const find = () => logScrollRef.current?.querySelector<HTMLElement>(`[data-log-id="${hit.id}"]`)
    requestAnimationFrame(() => {
      const el = find()
      if (!el) return
      scrollToItem(el)
      requestAnimationFrame(() => scrollToItem(el))
      el.classList.add('mo-flash')
      setTimeout(() => el.classList.remove('mo-flash'), 1600)
    })
  }, [staffFocus, quoteJump, staff.id, tab, history.logs, history.hasMore, history.older, history.loadOlder, shownLogs, clearStaffFocus, scrollToItem])

  // 3D 사무실에서 다른 기능을 보다가 열었으면 ‹로 보던 화면에 돌아가고, ✕는 둘 다 닫는다
  const hasWindow = useOfficeWindow((s) => s.view !== null)
  const handleBack = () => select(null)
  const handleClose = () => {
    closeOfficeWindow()
    select(null)
  }
  useBackLayer(true, handleBack, 'panel')
  // 폰·좁은 창에서는 이 패널이 본문을 덮는다 — 글 속 화면 링크를 누르면 닫는다. 지시 글은 저장되고, 질문에 직접 쓰던 답만 묻는다
  useLeaveLayer(true, {
    isCovering: () => {
      const panel = bodyRef.current?.closest('[data-staff-panel]')
      return !!panel && getComputedStyle(panel).position !== 'relative'
    },
    isDirty: () => [...(bodyRef.current?.querySelectorAll<HTMLInputElement>('[data-unsaved]') ?? [])].some((f) => f.value.trim() !== ''),
    close: handleClose,
  })
  const draftFiles = useDraftAttachments(`staff:${staff.id}:files`)
  const [pickedManual, setPickedManual] = useDraft<ManualChoice | null>(`staff:${staff.id}:manual`, null)
  /** 일하는 방식 칸의 '중간 확인 없이 끝까지'(자율 진행) — 켜고 보내면 묻지 않고 끝까지 (위험 작업은 건너뛰고 보고). 지시마다 붙는 값 — 직원 설정 창에서 켜도 여기 붙도록 store에 둔다 */
  const isAutonomous = useOffice((s) => s.autonomous[staff.id] ?? false)
  const storeAutonomous = useOffice((s) => s.setAutonomous)
  const setIsAutonomous = (isOn: boolean) => storeAutonomous(staff.id, isOn)
  const isBusy = staff.status === 'working' || staff.status === 'waiting'
  /** 일하는 중에 보낼 때: 끝나면 보내기(기본) · 지금 끼어들기 (시안 progress 고르기 칩) */
  const [sendMode, setSendMode] = useState<'after' | 'now'>('after')

  /** 실제로 보낸다 — 못 보내면 throw (부른 쪽이 실패 상자로 남긴다) */
  const deliver = async ({ text, files, choice, isNow, reply }: FailedSend) => {
    const attachments: Attachment[] | undefined = await draftFiles.upload(files)
    if (choice?.scope) {
      // 매뉴얼·대상 팀이 사라졌으면 main이 실행하지 않고 null을 돌려준다 — 실패로 본다
      if (!(await window.office.startRun({ manualName: choice.name, scope: choice.scope, input: text, attachments, ...(reply ? { replyTo: { staffId: staff.id, logId: reply.id } } : {}) }))) throw new Error('run not started')
      return
    }
    // /명령(스킬 포함)은 그대로 보낸다 — 막힌 명령·/clear는 main이 판정한다. 개인 매뉴얼을 고르면 그 스킬을 쓰라고 분명히 적어 보낸다
    const body = text || (attachments?.length ? '첨부한 파일을 확인해 주세요.' : '')
    const instruction = choice ? `[업무 매뉴얼: ${choice.name}] "${choice.name}" 스킬(매뉴얼)을 사용해서 처리해 주세요.${body ? `\n${body}` : ''}` : body
    // 답장이 아니면 replyTo 칸도, 빈 네 번째 값도 넣지 않는다 — 답장을 모르는 예전 PC에도 전과 같은 모양으로 간다
    if (isNow) await window.office.interrupt(staff.id, instruction, attachments, ...(reply ? [{ replyTo: reply.id }] : []))
    else await window.office.instruct(staff.id, instruction, attachments, isAutonomous || reply ? { ...(isAutonomous ? { isAutonomous: true } : {}), ...(reply ? { replyTo: reply.id } : {}) } : undefined)
  }
  // now: 일하는 중이면 하던 일을 멈추고 바로 전한다 (끼어들기) · 아니면 하던 일이 끝난 뒤 이어서 처리한다
  // command: 명령 목록에서 Enter로 바로 실행한 명령 (입력칸 글 대신 보낸다)
  const handleSend = async (isNow = false, command?: string) => {
    const text = (command ?? draft).trim().replace(/^\/\S*\s*/, (m) => (pickedManual ? '' : m))
    // 매뉴얼을 골랐으면 덧붙일 말 없이도 보낼 수 있다
    if (!text && draftFiles.files.length === 0 && !pickedManual) return
    // 보낼 글·첨부·매뉴얼을 떼어 두고 먼저 모두 비운다 — 연타로 두 번 가지 않고, 늦게 끝난 보내기가 그새 새로 쓴 것을 지우지 않는다
    const payload: FailedSend = { text, files: draftFiles.files, choice: pickedManual, isNow, reply: command || (!pickedManual && parseSlash(text)) ? null : reply }
    setDraft('')
    draftFiles.clear()
    setPickedManual(null)
    setReply(null)
    setFailed(null)
    setSendMode('after')
    // 내가 보낸 지시는 위를 읽던 중이어도 바로 보이게
    logScroll.scrollToBottom()
    try {
      await deliver(payload)
    } catch {
      // 적은 글은 실패 상자에 그대로 남긴다 (다시 보내기·고쳐 보내기)
      setFailed(payload)
    }
  }
  const handleRetry = async () => {
    if (!failed) return
    const payload = failed
    setFailed(null)
    try {
      await deliver(payload)
    } catch {
      setFailed(payload)
    }
  }
  /** 고쳐 보내기: 실패한 글·첨부·매뉴얼·답장을 입력칸으로 되돌린다 (그새 쓴 글은 덮어쓰지 않는다) */
  const handleEditFailed = () => {
    if (!failed) return
    setDraft((d) => keepNewer(d, failed.text))
    draftFiles.restore(failed.files)
    setPickedManual((m) => keepNewer(m, failed.choice))
    setReply((r) => keepNewer(r, failed.reply))
    setFailed(null)
    focusComposer()
  }
  const hasDraft = Boolean(draft.trim()) || draftFiles.files.length > 0 || Boolean(pickedManual)

  // '/'로 시작하는 첫 낱말을 치는 동안: 위에 '내 매뉴얼'(개인 매뉴얼 + 랩·팀 프로세스), 아래에 'Claude 명령'.
  // ＋ › 매뉴얼대로 시키기·명령어 목록으로 열면 그쪽만 보인다
  const slashQuery = isHired && !pickedManual ? (draft.match(/^\/(\S*)$/)?.[1] ?? null) : null
  const [slashMode, setSlashMode] = useState<SlashMode>('all')
  useEffect(() => {
    if (slashQuery === null) setSlashMode('all')
  }, [slashQuery])
  const openSlash = (mode: SlashMode) => {
    setTab('work')
    setSlashMode(mode)
    setDraft((d) => (d.startsWith('/') ? d : `/${d}`))
    focusComposer()
  }
  const isMenuOpen = slashQuery !== null
  /** /명령에는 답장이 붙지 않으니 치는 동안 답장 줄을 숨긴다 (지우면 다시 보인다) */
  const shownReply = isMenuOpen || (!pickedManual && parseSlash(draft)) ? null : reply
  const personalManuals = usePersonalManuals(isMenuOpen)
  const commands = useStaffCommands([staff.id], isMenuOpen && slashMode !== 'manual')
  const processes = useProcessChoices(staff)
  const q = (slashQuery ?? '').toLowerCase()
  const manualChoices: ManualChoice[] =
    !isMenuOpen || slashMode === 'command'
      ? []
      : [
          ...personalManuals
            .filter((m) => staff.equipment.skills === 'all' || staff.equipment.skills.includes(m.name))
            .map((m) => ({ name: m.name, label: manualLabel(m), description: m.description })),
          ...processes,
        ].filter((m) => m.name.toLowerCase().includes(q) || m.label.toLowerCase().includes(q))
  // 스킬 목록 중 매뉴얼실에 있는 개인 매뉴얼(이름 대조)은 '내 매뉴얼' 쪽에만 둔다
  const manualNames = new Set(personalManuals.map((m) => m.name))
  const slashCommands =
    !isMenuOpen || slashMode === 'manual' || !commands ? [] : matchCommands(commands.filter((c) => !manualNames.has(c.name)), q)
  const isLoading = slashMode !== 'manual' && !commands
  const slashItems =
    isLoading && manualChoices.length === 0
      ? null
      : [
          ...manualChoices.map((m) =>
            m.scope ? { ...manualItem(m.name), key: `run:${m.label}`, label: `🔁 ${m.label}`, tag: t('staffPanel.manual.startProcess') } : manualItem(m.name, m.description, m.label),
          ),
          ...slashCommands.map(commandItem),
        ]
  // 매뉴얼·프로세스는 고른 표시로 바꾸고, 명령은 "/이름 "까지 채워 인자를 이어 쓰게 한다(한 번 더 Enter로 보내기)
  // 매뉴얼·프로세스·꼭 넣을 인자가 있는 명령은 채우기만, 나머지 명령은 Enter면 바로 보낸다
  const handleSlashPick = (i: number, isEnter = false) => {
    if (i >= manualChoices.length) {
      const command = slashCommands[i - manualChoices.length]
      // Codex는 스킬을 '$이름'으로 부른다(번들 app-server 확인) — 메뉴는 '/'로 열어도 넣는 건 '$이름'
      const mark = staff.provider === 'codex' ? '$' : '/'
      if (isEnter && runsOnEnter(command)) return void handleSend(false, `${mark}${command.name}`)
      return setDraft(`${mark}${command.name} `)
    }
    setPickedManual(manualChoices[i])
    setDraft('')
  }
  const slashKeys = useSlashKeys(slashItems?.length ?? 0, slashQuery, handleSlashPick, { level: 'panel' })

  const sendNow = () => void handleSend(isBusy && sendMode === 'now')
  // Esc는 Claude Code처럼 하던 일을 멈춘다 (쓰던 글은 그대로 둔다)
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashKeys.onKeyDown(e)) return
    if (e.key === 'Escape' && isBusy && !e.nativeEvent.isComposing) {
      e.preventDefault()
      return handleInterrupt()
    }
    handleComposerKey(e, sendNow, setDraft)
  }
  const handleInterrupt = () => void window.office.interrupt(staff.id)
  const held = shownHold(staff, useHeldOfStaff(staff.id))
  const tone = held ? 'wait' : staffTone(staff)
  const reviewTask = isHired && !isQuick ? reviewTaskOf(staff.id, tasks) : undefined
  const isChat = tab === 'work'
  // 기다리는 질문: 대화 맨 아래 카드에서 바로 답한다. 설명 글이 바로 위에 없으면(도구 기록·단계 카드가 끼면) 카드 안에 함께
  const questions = staff.approvals.filter((a) => a.questions)
  const lead = questions.length ? questionLead(rows, rows.length, (l) => (l.type === 'instruction' ? false : (l.type === 'reply' || l.type === 'result') && !l.steps ? l.text : null)) : null
  const shownLead = lead && (liveSteps || lead.gap > LEAD_GAP_MAX) ? lead.text : undefined
  /** 탭 줄 오른쪽 끝 톱니·⋯ (12-16 3차에 머리에서 옮김, 5차에 둘 다 오른쪽으로) — 크기·누르는 범위는 머리 버튼 그대로(38·폰 40, 누르는 범위 48), 뒤에 띠 없이 판 위에.
   *  톱니: 직원 설정 창 — 기본 · 일하는 방식 (쓸 칸이 없는 빠른 대화 임시 직원·외부 직원은 흐리게 + 이유) */
  const settingsBlocked = firstStaffInfoSection(staff) ? null : staffInfoBlocked('basic', staff)
  const settingsButton = (
    <Button
      variant="ghost"
      size="icon"
      className="relative size-[38px] rounded-full phone:size-10 phone:min-h-0 phone:min-w-0"
      disabled={Boolean(settingsBlocked)}
      onClick={() => openStaffSettings(staff.id)}
      aria-label={t('staffPanel.settings.title')}
      title={settingsBlocked ? `${t('staffPanel.settings.title')} — ${t(settingsBlocked)}` : t('staffPanel.settings.title')}
    >
      <SettingsIcon />
      {/* 사방 4px씩 넓혀 48 — 옆 ⋯와 사이 8이라 서로 겹치지 않음 */}
      <PhoneHit />
    </Button>
  )
  const menuButton = (
    <PanelMenu
      staff={staff}
      isConversationOnly={isConversationOnly}
      onConversationOnly={handleConversationOnly}
      buttonClassName="relative size-[38px] rounded-full phone:size-10 phone:min-h-0 phone:min-w-0"
      hit={<PhoneHit />}
    />
  )
  return (
    <aside
      data-staff-panel
      style={{ width }}
      className={cn(
        // 판: 옆 칸·폰 전체 화면은 불투명, 좁은 창(compact)에서 본문 위에 겹칠 때만 진한 유리 (45절 ④)
        // 창 변형은 옆 칸 / 본문 위 겹침(compact·폰 전체 화면) 둘뿐 — 안쪽 배치는 같다 (ux10 10번, 폴드 분할도 한 줄 쌓기)
        'glass-panel panel-opaque compact:panel-glass @container/panel phone:fixed',
        'phone:inset-0 phone:mt-(--pocket-bar,0px) phone:bottom-[var(--ime,0px)] phone:h-auto phone:z-40 phone:w-full! phone:border-l-0 phone:pr-[env(safe-area-inset-right)] phone:pl-[env(safe-area-inset-left)] short:overflow-y-auto compact:absolute compact:inset-y-0 compact:right-0 compact:z-30 compact:max-w-[calc(100%-3rem)] compact:shadow-(--shadow-dialog) relative flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-l',
      )}
    >
      <ResizeHandle width={width} onResize={onResize} />
      <div ref={bodyRef} className="relative flex min-h-0 flex-1 flex-col">
        {/* 머리 판 (12-10 대표 결정 3안, feedback-1210/staff-panel-chat): 막힌 띠 없이 판 하나가 떠 있고, 그 안에 [‹ · 얼굴 · 이름 · "직무 · 상태" · ✕] · [탭 · 톱니 · ⋯] · 상태 줄.
            톱니·⋯는 12-16 3차에서 탭 줄로 옮겼고 5차에 탭은 왼쪽, 두 버튼은 오른쪽 끝에 나란히 놓았으며, 일 시키기는 ⋯ 메뉴 맨 위에 있다. 상태 줄이 없으면 판이 줄어든다.
            대화·결재 탭 모두 판 밑으로 내용이 흐려지며 지나간다 (결재는 막대 줄이 판 아래에 붙어 떠 있다, 99절).
            판 위 버튼은 흐림 없는 판 질감(LayerProvider plate). 폰은 ✕ 대신 왼쪽 ‹ 뒤로(투명) */}
        <div
          ref={headRef}
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex max-h-[75%] flex-col px-3 pt-3 pb-2 phone:px-2 phone:pt-[calc(var(--island-top)+0.5rem)] [&>*]:pointer-events-auto"
        >
          <LayerProvider value="plate">
            <div className="glass glass-btn staff-plate flex min-h-0 flex-col rounded-[30px] px-2 pt-1.5 pb-1">
              <header className="flex min-h-[52px] min-w-0 shrink-0 items-center gap-2">
                <Button variant="ghost" size="icon" layer="content" className={cn('size-10 shrink-0 rounded-full phone:inline-flex', !hasWindow && 'hidden')} onClick={handleBack} aria-label={t('v2staff.back')} title={t('v2staff.back')}>
                  <ChevronLeftIcon className="size-[22px]" />
                </Button>
                {/* 얼굴·이름을 누르면 '직원 설정' 창 (12-16 C안 — 톱니와 같은 곳). 빠른 대화 임시 직원·외부 직원은 설정할 것이 없어 글자 그대로 */}
                <button
                  type="button"
                  disabled={Boolean(settingsBlocked)}
                  onClick={() => openStaffSettings(staff.id)}
                  aria-label={`${staff.name} · ${t('staffPanel.settings.title')}`}
                  className="focus-visible:outline-(--focus) flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left focus-visible:outline-2 disabled:cursor-default"
                >
                <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="ml-1 size-[34px] shrink-0 rounded-[11px] phone:ml-0" />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-base leading-[22px] font-bold">{staff.name}</b>
                  <span className="lgs-sub flex min-w-0 items-center gap-1 text-xs leading-[17px] phone:text-[13px] phone:leading-[18px]">
                    <span className="min-w-0 truncate">{roleLabel(staff.role)} ·</span>
                    <ToneMark tone={tone} className={cn('shrink-0', tone === 'err' && 'text-(--err)', tone === 'wait' && 'text-(--wait)', tone === 'info' && 'text-primary')} />
                    {/* 상태는 줄이지 않고 직무를 말줄임 — 보류면 시각은 아래 보류 줄에 있어 '한도로 보류'만 */}
                    <span className={cn('shrink-0 whitespace-nowrap', held && 'text-(--wait)')}>{held ? t('planHold.head') : staffStatusText(staff)}</span>
                  </span>
                </div>
                </button>
                <Button variant="ghost" size="icon" className="size-[38px] shrink-0 rounded-full phone:hidden" onClick={handleClose} aria-label={t('common.close')}>
                  <XIcon />
                </Button>
              </header>
              <PanelTabs
                tab={tab}
                onTab={setTab}
                approvals={staff.approvals.length}
                actions={
                  <>
                    {settingsButton}
                    {menuButton}
                  </>
                }
              />
              {/* 상태 줄: 판 안 탭 아래 — 결재(결재 탭에선 숨김)·보류·진행·고장. 어느 탭에서나 같은 자리. 줄마다 위 선, 바탕은 판(index.css [data-plate-rows]).
                  도우미 펼치기·고장 카드로 길어지면 판(화면 75%까지) 안에서 스크롤 */}
              <div data-plate-rows className="min-h-0 overflow-y-auto empty:hidden">
                {/* 질문은 대화 탭에선 대화 끝 카드로 바로 답하니 띠에서 뺀다 */}
                {tab !== 'approvals' && <ApprovalBand approvals={isChat ? staff.approvals.filter((a) => !a.questions) : staff.approvals} onView={() => setTab('approvals')} />}
                {/* 한도 보류 줄 (feedback-1210 hold-A): 머리는 '한도로 보류'만, 줄은 보류된 일 이름 · 시작 시각 + [바로 시작]. 사무실 주황 말풍선을 눌러 열어도 여기서 바로 시작할 수 있다. 결재가 남으면 shownHold가 null이라 결재 줄만 보인다 */}
                {held && (
                  <div data-band className="flex items-center gap-2 text-[13px] leading-5 text-(--wait) phone:text-base phone:leading-6">
                    <HourglassIcon aria-hidden className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate" title={held.label}>
                      {held.label}
                    </span>
                    <span className="shrink-0 whitespace-nowrap">{holdStartText(held)}</span>
                    <StartNowButton item={held} size="sm" className="shrink-0" />
                  </div>
                )}
                {staff.progress && <RunStrip staff={staff} progress={staff.progress} lastAt={logs.at(-1)?.ts ?? null} onStop={isBusy ? handleInterrupt : null} />}
                {/* 고장 도우미: 멈춘 이유와 고치는 버튼 (어느 탭에서나) */}
                {staff.fault && <FaultCard staff={staff} variant="panel" className="my-1.5" />}
              </div>
              {/* 폰에서는 이 패널이 화면 전체라 본문 맨 위 브라우저 줄이 가려진다 — 여기서도 보인다 */}
              <div className="hidden shrink-0 phone:block">
                <BrowserBand />
              </div>
            </div>
          </LayerProvider>
        </div>
        {isChat && <div aria-hidden className="room-fade-t" />}

        {/* 결재 탭도 판 밑으로 내용이 지나간다 — 위 흐림은 각 탭 막대 줄(.float-bar)이 판 위부터 함께 그린다 (99절) */}
        <div className="flex min-h-0 flex-1 flex-col">
          {tab === 'approvals' ? (
            <ApprovalTab staff={staff} onSeeResult={() => setTab('work')} />
          ) : tab === 'changes' ? (
            // 바뀐 파일 (12-16, 전엔 설정 창 기록 칸): 두기·되돌리기, 실패 뒤 직원에게 맞추게 지시하면 대화 탭으로. 빠른 대화 임시 직원은 예전처럼 막힘 안내만
            staffChangesBlocked(staff) ? (
              <section data-split-rest className="min-h-0 flex-1 overflow-y-auto p-4 pt-[calc(var(--head-h,0px)+16px)]">
                <p className="text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6">{t(staffChangesBlocked(staff)!)}</p>
              </section>
            ) : (
              <ReviewTab staff={staff} onAsked={() => setTab('work')} className="pt-[calc(var(--head-h,0px)+16px)]" />
            )
          ) : (
            <>
              {/* 가로 폰: 패널 전체를 밀어 올려 보도록 기록 칸 높이를 지킨다 */}
              <div ref={foot.boxRef} data-split-rest="200" className="short:min-h-[70dvh] relative flex min-h-0 flex-1 flex-col">
                {/* 떠 있는 머리 판(--head-h) 밑에서 시작하고, 글로 옮길 때도 판 밑에 가리지 않게 */}
                <section ref={setLogScrollEl} onScroll={handleLogScroll} aria-live="polite" aria-busy={isFirstLoading} className="min-h-0 flex-1 overflow-y-auto p-4 pt-[calc(var(--head-h,0px)+16px)] [scroll-padding-top:var(--head-h,0px)]">
                  <div ref={logScroll.contentRef} className="flex flex-col gap-4">
                    {/* 이전 기록을 못 불러왔으면 맨 위에 (판 밑 위 띠 자리가 없어 기록 위로) */}
                    {history.older === 'error' && (
                      <Banner
                        tone="err"
                        title={t('v2staff.olderFailed')}
                        actions={
                          <Button size="sm" variant="outline" onClick={() => void history.loadOlder()}>
                            {t('v2staff.reload')}
                          </Button>
                        }
                      />
                    )}
                    {isFirstLoading ? (
                      <>
                        <LoadingNote>{t('v2staff.loading')}</LoadingNote>
                        <BubbleSkeleton />
                      </>
                    ) : history.isFirstFailed ? (
                      <Banner
                        tone="err"
                        title={t('v2staff.firstFailed')}
                        actions={
                          <Button size="sm" variant="outline" onClick={history.reload}>
                            {t('v2staff.reload')}
                          </Button>
                        }
                      />
                    ) : logs.length === 0 && isHired && !failed ? (
                      // 고용 직후(기록이 하나도 없음): 얼굴 + 다음에 할 일 + 예시 지시 칩 — 누르면 아래 칸에 채운다
                      <div className="flex flex-col items-center px-2 py-6 text-center">
                        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-12 rounded-xl" />
                        <h4 className="mt-3 mb-1 text-lg leading-[26px] font-bold">{t('v2staff.empty.title')}</h4>
                        <p className="text-muted-foreground text-sm leading-[22px] phone:text-base phone:leading-6">{t('v2staff.empty.desc', { name: staff.name })}</p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          {EXAMPLE_ORDERS.map((key) => (
                            <Chip
                              key={key}
                              className="h-auto max-w-full py-2 whitespace-normal"
                              onClick={() => {
                                setDraft(t(key))
                                focusComposer()
                              }}
                            >
                              {t(key)}
                            </Chip>
                          ))}
                        </div>
                      </div>
                    ) : (
                      shownLogs.length === 0 && !liveSteps && !failed && <p className="text-muted-foreground text-sm">{t('staffPanel.log.empty')}</p>
                    )}
                    {history.logs !== undefined && logs.length > 0 && <OlderLogsTop hasMore={history.hasMore} state={history.older} onLoad={() => void history.loadOlder()} />}
                    <ViewerListContext.Provider value={logPhotos}>
                      {rows.map((l) => (
                        <Fragment key={logKey(l)}>
                          {dayStartIds.has(l.id) && <DayDivider ts={l.ts} />}
                          <LogItem entry={l} name={staff.name} avatar={staff.avatar} teamId={staff.teamId} isContinued={continued.has(logKey(l))} onReply={isHired ? handleReply : undefined} onJump={handleJump} />
                        </Fragment>
                      ))}
                    </ViewerListContext.Provider>
                    {failed && (
                      <div className="ml-auto flex w-full max-w-[min(560px,88%)] min-w-0 flex-col items-end gap-2">
                        {failed.text && <div className="bg-(--sel) selectable rounded-[18px] rounded-tr-[4px] px-3 py-2 text-sm leading-[22px] whitespace-pre-wrap opacity-70 phone:text-base">{failed.text}</div>}
                        <FailBox
                          className="w-full"
                          title={t('v2staff.sendFail.title')}
                          actions={
                            <>
                              <Button size="sm" onClick={() => void handleRetry()}>
                                {t('v2staff.sendFail.retry')}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setView('settings')}>
                                {t('v2staff.sendFail.account')}
                              </Button>
                              <Button size="sm" variant="ghost" onClick={handleEditFailed}>
                                {t('v2staff.sendFail.edit')}
                              </Button>
                            </>
                          }
                        >
                          {t('v2staff.sendFail.desc', { name: staff.name })}
                        </FailBox>
                      </div>
                    )}
                    {liveSteps && <LogItem entry={liveSteps} name={staff.name} avatar={staff.avatar} teamId={staff.teamId} />}
                    {/* 쓰고 있는 답: 깜빡이지 않는 한 줄 — 다 쓰면 위 말풍선으로 올라온다 */}
                    {isBusy && writingText && (
                      <div aria-live="off" className="text-muted-foreground flex items-center gap-2 self-center text-[13px] phone:text-base">
                        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-5" />
                        {t('v2staff.writing', { name: staff.name })}
                      </div>
                    )}
                    {questions.map((a, i) => (
                      <QuestionCard key={a.id} approval={a} lead={i === 0 ? shownLead : undefined} hideStop={isHired} />
                    ))}
                    <FootSpacer />
                  </div>
                </section>
                {isHired && <div aria-hidden className="room-fade-b" />}
                <JumpToBottom isNear={logScroll.isNear} unread={logScroll.unread} onClick={() => logScroll.scrollToBottom(true)} />
                {isHired && (
                  // 대화방 공통 입력줄: ＋ · 글 · 보내기 한 알약(입력칸 2안, 90절) — 단체방처럼 바탕 없이 기록 위에 떠 있다.
                  // 작은 창에서 매뉴얼·명령 메뉴가 길어지면 기록 칸 높이 안에서 스크롤된다
                  <footer ref={foot.footRef} className={cn(COMPOSER_FOOT, 'max-h-full overflow-y-auto')}>
                    {staff.progress?.waiting && <WaitingCards items={staff.progress.waiting.map((w) => ({ ...w, staffId: staff.id }))} className="-mx-2 -mb-1 max-h-48 px-2 pt-1" />}
                    {(shownReply || reviewTask || draftFiles.files.length > 0 || draftFiles.tooBig.length > 0 || pickedManual || isAutonomous) && (
                      // 쓰는 중 정보(답장·검토·첨부·매뉴얼·자율 진행)는 한 장의 떠 있는 유리 판에 — 뒤로 대화가 지나가도 읽히게 (단체방과 같게)
                      <div className="lg-plate flex flex-col gap-2 rounded-2xl px-3 py-2 empty:hidden">
                        {shownReply && <ReplyBarLine title={t('chat.reply.to', { name: shownReply.from === 'me' ? t('chat.reply.me') : (shownReply.name ?? staff.name) })} text={shownReply.text} onCancel={() => setReply(null)} />}
                        {reviewTask && <ReviewRow key={reviewTask.id} task={reviewTask} />}
                        <DraftAttachments files={draftFiles.files} onRemove={draftFiles.remove} />
                        <TooBigNote draft={draftFiles} />
                        {pickedManual && <PickedManual manual={pickedManual} onRemove={() => setPickedManual(null)} />}
                        {/* '중간 확인 없이 끝까지'가 켜져 있으면 입력줄 위에 알리고 바로 끌 수 있게 */}
                        {isAutonomous && (
                          <div role="status" className="text-primary flex flex-wrap items-center gap-2 text-[13px] leading-5 font-semibold phone:text-base phone:leading-6">
                            <BotIcon aria-hidden className="size-4 shrink-0" />
                            <span className="min-w-0 flex-1">{t('v3tools.ws.autoOn')}</span>
                            <Button size="sm" variant="ghost" onClick={() => setIsAutonomous(false)}>
                              {t('v3tools.ws.autoOff')}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                    {slashQuery !== null && !slashKeys.isClosed && (
                      <SlashMenu query={slashQuery} items={slashItems} active={slashKeys.active} onPick={handleSlashPick} emptyText={slashMode === 'manual' ? t('slashMenu.emptyManual') : undefined} />
                    )}
                    <ComposerField data-tour="staff-composer">
                      {/* ＋: 파일 붙이기 · 매뉴얼대로 시키기 · 고급(명령어 목록 · 일하는 방식 → 직원 설정 창의 그 칸). 자율 진행이 켜져 있으면 점 */}
                      <PopMenu icon={<ComposerPlusMark className="size-4 phone:size-5" />} label={t('v2staff.plus')} hasDot={isAutonomous} className="shrink-0" buttonClassName={COMPOSER_PLUS}>
                        {(close) => (
                          <>
                            <AttachButton onPick={(files) => (draftFiles.add(files), close())} className="hover:bg-accent flex min-h-9 items-center gap-2 rounded-(--r-menu-item) px-2.5 text-left text-sm">
                              <PaperclipIcon className="size-4" />
                              {t('v2staff.plus.file')}
                            </AttachButton>
                            <PopMenuItem icon={<BookOpenIcon />} onClick={() => (close(), openSlash('manual'))}>
                              {t('v2staff.plus.manual')}
                            </PopMenuItem>
                            <div className="text-muted-foreground mt-1 border-t px-2.5 pt-2 pb-0.5 text-[11px] font-semibold">{t('v2staff.plus.adv')}</div>
                            <PopMenuItem onClick={() => (close(), openSlash('command'))}>{t('v2staff.plus.commands')}</PopMenuItem>
                            {!staffInfoBlocked('way', staff) && (
                              <PopMenuItem icon={<SlidersHorizontalIcon />} onClick={() => (close(), openStaffSettings(staff.id, 'way'))}>
                                {t('v3tools.ws.open')}
                              </PopMenuItem>
                            )}
                          </>
                        )}
                      </PopMenu>
                      {/* 일하는 중일 때만 보내기 왼쪽에 보내는 방식 ▾ — 끝나면 보내기(기본) · 지금 끼어들기. 쉬는 중엔 바로 보낸다 */}
                      <div className="flex min-w-0 flex-1 items-end gap-1.5">
                        <Textarea
                          ref={bindComposer}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={handleKeyDown}
                          {...draftFiles.bind}
                          disabled={isFirstLoading}
                          {...keyHintProps(t('v2staff.composer.ph', { name: staff.name }))}
                          placeholder={isFirstLoading ? t('v2staff.loadingPh') : composerPh}
                          aria-label={t('v2staff.composer.ph', { name: staff.name })}
                          className={cn(COMPOSER_TEXT, 'max-h-40 phone:max-h-32')}
                        />
                        {isBusy && (
                          <SendModeMenu
                            mode={sendMode}
                            onPick={(m) => (setSendMode(m), composerRef.current?.focus())}
                            label={t('v2staff.composer.mode')}
                            hints={{ after: 'v2staff.composer.afterHint', now: 'v2staff.composer.nowHint' }}
                          />
                        )}
                      </div>
                      <ComposerSend
                        onClick={sendNow}
                        disabled={!hasDraft || isFirstLoading}
                        aria-label={isBusy && sendMode === 'now' ? t('v2staff.composer.now') : t('v2staff.composer.send')}
                        title={isBusy ? t(sendMode === 'now' ? 'staffPanel.composer.interruptTitle' : 'staffPanel.composer.queueTitle') : t('staffPanel.composer.sendTitle')}
                      />
                    </ComposerField>
                    <ComposerHintLine isFiles isSlash />
                  </footer>
                )}
              </div>
              {!isHired && staff.progress?.waiting && <WaitingCards items={staff.progress.waiting.map((w) => ({ ...w, staffId: staff.id }))} />}
            </>
          )}
          {isChat && !isHired && <ExternalActions staff={staff} />}
        </div>
      </div>
    </aside>
  )
}


/** 지시창에서 고를 수 있는 매뉴얼 — scope가 있으면 랩·팀 프로세스(실행 시작), 없으면 개인 매뉴얼(스킬로 지시) */
interface ManualChoice {
  name: string
  label: string
  description?: string
  scope?: { kind: 'lab' | 'team'; id: string }
}

/** 이 직원이 속한 랩·팀의 프로세스 */
function useProcessChoices(staff: Staff): ManualChoice[] {
  const labs = useOffice((s) => s.labs)
  const teams = useOffice((s) => s.teams)
  const labelOf = useManualLabelOf()
  return [
    ...labs
      .filter((l) => l.memberIds.includes(staff.id))
      .flatMap((l) => (l.manuals ?? []).map((m): ManualChoice => ({ name: m, label: `${labelOf(m)} · ${l.name}`, scope: { kind: 'lab', id: l.id } }))),
    ...teams
      .filter((tm) => tm.id === staff.teamId)
      .flatMap((tm) => (tm.manuals ?? []).map((m): ManualChoice => ({ name: m, label: `${labelOf(m)} · ${tm.name}`, scope: { kind: 'team', id: tm.id } }))),
  ]
}

/** 고른 매뉴얼 표시 — 보내면 프로세스는 실행을 시작하고, 개인 매뉴얼은 그 스킬을 쓰라고 지시한다 */
function PickedManual({ manual, onRemove }: { manual: ManualChoice; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="bg-primary/15 text-primary rounded-full px-2 py-0.5 font-medium">
        <DuoIcon name={manual.scope ? 'repeat' : 'manual'} size={13} className="mr-1" />{manual.label}
      </span>
      <button type="button" className="text-muted-foreground" onClick={onRemove}>
        {t('staffPanel.manual.remove')}
      </button>
    </div>
  )
}
