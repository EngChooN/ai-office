import { create } from 'zustand'
import { approvalsFromFocus, AUTO_APPROVE_OFF, companyFromXp, DEFAULT_SETTINGS, SECRETARY_FOCUS, SECRETARY_PAGE_FOCUS, viewFromFocus, linkFromFocus, withSettingsDefaults, type ChatMessage, type ChatTaskTarget, type LogEntry, type Manual, type OfficeSnapshot, type StaffDraft } from '@shared/types'
import { EMPTY_SHOP } from '@shared/economy'
import { EMPTY_OFFICE_3D } from '@shared/office3d'
import { clampViewFloor, roofFloorOf } from '@shared/officeLevel'
import { applyLanguage } from '@/lib/i18n'
import { applyUiTheme } from '@/lib/uiTheme'
import { t } from '@shared/i18n'
import { pushLiveLog } from '@shared/recordLogs'
import { appendChat } from '@shared/chatRooms'
import { markSeen, type ChatSeen } from '@shared/chatUnread'
import { remoteTutorialSnapshot } from '@shared/tutorial'
import { IS_REMOTE_SCREEN } from '@/shell'
import { shareUnchanged } from '@/lib/shareUnchanged'
import type { StaffInfoSection } from '@/features/navGroups'

export type View = 'today' | 'memo' | 'secretary' | 'map' | 'dashboard' | 'org' | 'board' | 'inbox' | 'chat' | 'meeting' | 'manuals' | 'knowledge' | 'services' | 'gallery' | 'schedule' | 'report' | 'payroll' | 'settings' | 'updates' | 'shop'

/** 새 업무 창을 열 때 미리 채울 값 */
export interface NewTaskPreset {
  title?: string
  assigneeId?: string
  /** 이 카드의 하위 업무로 */
  parentId?: string
  nonce: number
}

interface OfficeState extends OfficeSnapshot {
  selectedId: string | null
  view: View
  hireOpen: boolean
  /** 직원 마켓 창 (채용 창 안에서 열린다 — openMarket은 채용 창과 함께 연다) */
  isMarketOpen: boolean
  liveLogs: LogEntry[]
  chat: ChatMessage[]
  /** 단체방에서 보고 있는 방 — null = 전체 방, 팀 id = 팀 방, 'lab:<랩 id>' = 랩 방, 'group:<id>' = 여러 팀·프로젝트 단체방 */
  chatRoom: string | null
  /** openChatRoom을 부를 때마다 +1 — 같은 방을 다시 열어도 '대화' 화면이 목록 대신 그 방으로 간다 (chatView 구독) */
  chatOpenSeq: number
  setChatRoom(room: string | null): void
  /** 단체방 화면으로 가서 그 방을 연다 (조직도 팀 카드 '팀 대화방', 랩 카드 '랩 대화방') */
  openChatRoom(room: string | null): void
  /** 여러 팀·프로젝트 단체방 만들기 창 (방 목록이 팝업 안에 있어도 창이 닫히지 않게 대화방 화면이 그린다) */
  /** 빠른 대화 시작 창 (방 목록·회의실 어디서 눌러도 열리게 App이 그린다) */
  isQuickStartOpen: boolean
  setQuickStartOpen(isOpen: boolean): void
  /** 새 업무 창(시안 dlg-work · new) — 오늘의 업무·보드 머리 '＋ 새 업무', 폰 아래 탭 옆 ＋. null이면 닫힘 */
  newTask: NewTaskPreset | null
  openNewTask(preset?: Omit<NewTaskPreset, 'nonce'>): void
  closeNewTask(): void
  /** 랩 회의 열기 등에서 회의실 화면에 미리 채울 참석자 */
  meetingPreset: { topic: string; participantIds: string[] } | null
  /** 직원 카드의 예시·버튼이 그 직원 패널 지시창에 채울 글 (nonce가 바뀔 때마다 한 번 채움, 보내기는 대표가) */
  staffDraft: { staffId: string; text: string; nonce: number } | null
  setStaffDraft(draft: { staffId: string; text: string } | null): void
  /** 직원 패널을 열며 바로 보여 줄 탭 (카드 '확인하기'·결재함·단체방 '이 직원 보기' → 결재 탭). nonce가 바뀔 때마다 한 번 */
  staffTab: { staffId: string; tab: 'approvals'; nonce: number } | null
  /** 직원 패널을 결재 탭으로 연다 */
  openStaffApprovals(staffId: string): void
  /** 적용한 탭 요청을 비운다 (다시 열 때 저절로 결재 탭이 되지 않게) */
  clearStaffTab(): void
  /** 열려 있는 '직원 설정' 창 (12-16 C안 — 대화 머리 이름·탭 줄 톱니, 사무실·직원 목록 설정 버튼). 패널을 열지 않고 창만 뜬다. nonce가 바뀔 때마다 그 칸으로 */
  staffSettings: { staffId: string; section: StaffInfoSection | null; nonce: number } | null
  /** 직원 설정 창을 연다 (칸을 안 주면 쓸 수 있는 첫 칸) */
  openStaffSettings(staffId: string, section?: StaffInfoSection): void
  closeStaffSettings(): void
  /** '중간 확인 없이 끝까지'(자율 진행) — 다음에 보내는 지시에 붙는 값. 직원 설정 창과 패널 입력줄이 같이 본다 (직원 id → 켜짐) */
  autonomous: Record<string, boolean>
  setAutonomous(staffId: string, isOn: boolean): void
  /** 직원 패널 대화를 열며 이 파일(첨부·시안 id)이 붙은 말로 스크롤한다 (오늘의 업무 처리 대기 카드 '대화 보기'). nonce가 바뀔 때마다 한 번 */
  staffFocus: { staffId: string; fileIds: string[]; nonce: number } | null
  /** 그 직원 대화를 지금 화면 위에 연다 (단체방으로 옮기지 않음). 파일이 있으면 그 파일이 붙은 말 근처로 */
  openStaffChat(staffId: string, fileIds?: readonly string[]): void
  clearStaffFocus(): void
  /** 첫 스냅샷을 받았는지 (설정을 읽기 전 안내창이 깜빡이지 않게) */
  isLoaded: boolean
  /** 업무 매뉴얼 목록 (파일에서 읽으므로 필요할 때 새로 고친다) */
  manuals: Manual[]
  refreshManuals(): Promise<void>
  /** 설정에서 "둘러보기 다시"를 누를 때마다 올라가는 번호 */
  tourRequest: number
  requestTour(): void
  /** 설정에서 "연습 튜토리얼"을 누를 때마다 올라가는 번호 (연습 고르기 창을 연다) */
  practiceRequest: number
  requestPractice(): void
  /** 사무실 꾸미기(가구 옮기기) 모드 */
  isDecorating: boolean
  /** 개발용 레벨 미리보기 (null = 실제 회사 레벨). 경험치·자금은 그대로 둔다 */
  previewLevel: number | null
  /** 사무실 안에서 보고 있는 층 */
  viewFloor: number
  /** 외관을 지나 건물 안에 들어와 있는지 */
  isInside: boolean
  /** 발표장 화면에 띄운 데모데이 회의 (null = 닫힘) */
  demoStageId: string | null
  setDemoStageId(id: string | null): void
  setPreviewLevel(level: number | null): void
  setViewFloor(floor: number): void
  setInside(v: boolean): void
  setMeetingPreset(p: { topic: string; participantIds: string[] } | null): void
  setDecorating(v: boolean): void
  setSnapshot(s: OfficeSnapshot): void
  select(id: string | null): void
  setView(view: View): void
  setHireOpen(open: boolean): void
  setMarketOpen(open: boolean): void
  openMarket(): void
  /** 비서 빠른 창(⌘K·메뉴바 "비서에게 말하기") */
  isQuickSecretaryOpen: boolean
  /** 화면 둘러보기가 열려 있는지 (처음 힌트는 기다린다) */
  isCoachTourOpen: boolean
  setCoachTourOpen(isOpen: boolean): void
  /** 지금 떠 있는 처음 힌트 (한 번에 하나만) */
  activeHint: string | null
  setActiveHint(id: string | null): void
  setQuickSecretaryOpen(open: boolean): void
  pushLog(entry: LogEntry): void
  /** 직원이 쓰고 있는 답 글 (직원 id → 글). 다 쓰면 비운다 */
  drafts: Record<string, string>
  setDraft(draft: StaffDraft): void
  pushChat(m: ChatMessage): void
  /** 화면에 불러온 범위 밖의 대화(검색 결과 앞뒤)를 제자리에 끼워 넣는다 */
  mergeChat(list: ChatMessage[]): void
  /** 대화 기록을 (다시) 읽을 때마다 +1 — 업무 대화방이 자기 글과 안 읽은 수를 다시 받는다 (roomWork/thread.ts) */
  chatLoadSeq: number
  /** 방마다 마지막으로 본 메시지 (안 읽은 수) — 이 PC에만 저장 */
  chatSeen: ChatSeen | null
  markChatSeen(room: string | null | undefined, lastId: number): void
  /** 입력칸 위 답장 줄: reply = 답장 · redo = 🔁 다시 해 줘 */
  chatReply: { id: number; mode: 'reply' | 'redo' } | null
  setChatReply(reply: { id: number; mode: 'reply' | 'redo' } | null): void
  /** 입력칸에 넣을 글 (예약 '고치기', 오류 '다시 보내기', 🔁) — nonce가 바뀔 때마다 한 번 넣는다 */
  chatDraft: { text: string; nonce: number; /** 그 글이 가져갈 '받는 업무' (예약 고치기·다시 보내기) */ target?: ChatTaskTarget } | null
  setChatDraft(text: string, target?: ChatTaskTarget): void
  /** 이 메시지로 스크롤하고 잠깐 강조한다 (답장 인용·보고 보기·검색 결과) */
  chatFocus: { id: number; nonce: number } | null
  focusChat(id: number): void
  /** 방 맨 아래로 스크롤한다 (하위 업무 보고를 못 찾았을 때) — 대화 화면이 한 번 내리고 끈다 */
  chatToBottom: boolean
  /** 결재함을 열며 이 카드의 기획안으로 스크롤한다 (대화방 기획안 카드 '결재함에서 보기') */
  planFocus: string | null
  openPlanInInbox(taskId: string | null): void
  /** 결재함을 열며 고를 결재 (직원 프로필·사무실 '결재함에서 보기'). 결재함이 한 번 고르고 비운다 */
  approvalFocus: string | null
  openApprovalInInbox(approvalId: string | null): void
}

/** 사무실을 그릴 레벨: 미리보기가 있으면 그 레벨. 화면은 모두 이 값으로 층수·외관을 정한다 */
export const viewLevelOf = (s: Pick<OfficeState, 'previewLevel' | 'company'>) => s.previewLevel ?? s.company.level

const LIVE_LOG_MAX = 500
const CHAT_MAX = 500

/** 업무 모드에선 사무실(게임 화면)을 열지 않고 대시보드를 보여 준다 */
const shownView = (view: View, isWorkMode: boolean): View => (isWorkMode && view === 'map' ? 'dashboard' : view)

/** 실시간으로 온 글 하나하나 — 단체방 목록(chat) 밖의 글도 이어 붙이는 곳(업무 대화방)이 듣는다 */
const chatListeners = new Set<(m: ChatMessage) => void>()
export function onChatMessage(fn: (m: ChatMessage) => void): () => void {
  chatListeners.add(fn)
  return () => void chatListeners.delete(fn)
}

export const useOffice = create<OfficeState>((set) => ({
  staff: [],
  teams: [],
  labs: [],
  runs: [],
  company: companyFromXp(0),
  tasks: [],
  meetings: [],
  schedules: [],
  settings: DEFAULT_SETTINGS,
  monthCostUsd: 0,
  planUsage: [],
  funds: 0,
  claimable: 0,
  shop: EMPTY_SHOP,
  office3d: EMPTY_OFFICE_3D,
  autoApprove: AUTO_APPROVE_OFF,
  selectedId: null,
  view: 'today',
  hireOpen: false,
  isMarketOpen: false,
  liveLogs: [],
  chat: [],
  chatRoom: null,
  chatOpenSeq: 0,
  setChatRoom: (chatRoom) => set({ chatRoom }),
  openChatRoom: (chatRoom) => set((s) => ({ chatRoom, chatOpenSeq: s.chatOpenSeq + 1, view: shownView('chat', s.settings.isWorkMode) })),
  isQuickStartOpen: false,
  newTask: null,
  openNewTask: (preset = {}) => set((s) => ({ newTask: { ...preset, nonce: (s.newTask?.nonce ?? 0) + 1 } })),
  closeNewTask: () => set({ newTask: null }),
  setQuickStartOpen: (isQuickStartOpen) => set({ isQuickStartOpen }),
  meetingPreset: null,
  staffDraft: null,
  setStaffDraft: (draft) => set((s) => ({ staffDraft: draft && { ...draft, nonce: (s.staffDraft?.nonce ?? 0) + 1 } })),
  staffTab: null,
  openStaffApprovals: (staffId) => set((s) => ({ selectedId: staffId, staffTab: { staffId, tab: 'approvals', nonce: (s.staffTab?.nonce ?? 0) + 1 } })),
  clearStaffTab: () => set({ staffTab: null }),
  staffSettings: null,
  openStaffSettings: (staffId, section) => set((s) => ({ staffSettings: { staffId, section: section ?? null, nonce: (s.staffSettings?.nonce ?? 0) + 1 } })),
  closeStaffSettings: () => set({ staffSettings: null }),
  autonomous: {},
  setAutonomous: (staffId, isOn) => set((s) => ({ autonomous: { ...s.autonomous, [staffId]: isOn } })),
  staffFocus: null,
  openStaffChat: (staffId, fileIds = []) =>
    set((s) => ({ selectedId: staffId, staffFocus: { staffId, fileIds: [...fileIds], nonce: (s.staffFocus?.nonce ?? 0) + 1 } })),
  clearStaffFocus: () => set({ staffFocus: null }),
  isLoaded: false,
  manuals: [],
  refreshManuals: async () => set({ manuals: await window.office.listManuals() }),
  tourRequest: 0,
  requestTour: () => set((s) => ({ tourRequest: s.tourRequest + 1, view: shownView('today', s.settings.isWorkMode) })),
  practiceRequest: 0,
  requestPractice: () => set((s) => ({ practiceRequest: s.practiceRequest + 1 })),
  isDecorating: false,
  previewLevel: null,
  viewFloor: 1,
  isInside: false,
  demoStageId: null,
  setDemoStageId: (demoStageId) => set({ demoStageId }),
  setPreviewLevel: (previewLevel) => set((s) => ({ previewLevel, viewFloor: clampViewFloor(s.viewFloor, viewLevelOf({ ...s, previewLevel })) })),
  setViewFloor: (floor) =>
    set((s) => {
      const viewFloor = clampViewFloor(floor, viewLevelOf(s))
      // 옥상은 꾸미지 않는다 (옥상 가구는 옮길 수 없는 고정 배치) — 꾸미던 중 옥상으로 가면 꾸미기를 끈다
      return { viewFloor, isDecorating: s.isDecorating && viewFloor !== roofFloorOf(viewLevelOf(s)) }
    }),
  setInside: (isInside) => set({ isInside }),
  setMeetingPreset: (meetingPreset) => set({ meetingPreset }),
  setDecorating: (isDecorating) =>
    // 옥상은 꾸미지 않는다 — 옥상을 보다 꾸미기를 켜면(상점 '놓기' 등) 1층으로 옮겨 켠다
    set((s) => (!isDecorating ? { isDecorating } : { isDecorating, selectedId: null, ...(s.viewFloor === roofFloorOf(viewLevelOf(s)) ? { viewFloor: 1 } : {}) })),
  setSnapshot: (snap) =>
    // 옛 main 프로세스가 보낸 스냅샷처럼 새 설정 칸(tokenBudget 등)이 비어 있어도 화면이 깨지지 않게 채운다
    // 업무 모드면 사무실 대신 대시보드로 시작하고, 사무실을 보던 중에 켜도 대시보드로 옮긴다
    set((s) => {
      // 내용이 그대로인 카드·직원·팀 등은 이전 객체를 그대로 쓴다 — 카드 하나가 바뀌어도 나머지 카드는 다시 그리지 않게
      snap = Object.fromEntries(Object.entries(snap).map(([k, v]) => [k, shareUnchanged(s[k as keyof OfficeSnapshot], v)])) as OfficeSnapshot
      const settings = shareUnchanged(s.settings, withSettingsDefaults(snap.settings))
      applyLanguage(settings.language)
      applyUiTheme(settings)
      const view = shownView(s.view, settings.isWorkMode)
      // 레벨이 내려가 보던 층이 없어지면 1층으로
      const viewFloor = clampViewFloor(s.viewFloor, viewLevelOf({ previewLevel: s.previewLevel, company: snap.company }))
      // 연습 회사를 정리하면 업무 연습 단체방 글도 화면에서 뺀다 (main은 이미 지웠다)
      const chat = snap.tutorial?.hasPractice === false && s.chat.some((m) => m.isPractice) ? s.chat.filter((m) => !m.isPractice) : s.chat
      // 휴대폰·원격 화면에서는 연습을 하지 않는다 — PC에서 진행 중인 연습 단계는 빼고 받는다
      const tutorial = IS_REMOTE_SCREEN ? remoteTutorialSnapshot(snap.tutorial) : snap.tutorial
      // 줄 알림·예약 결과는 조건이 풀리면(다 확인하면) 스냅샷에서 칸째 빠진다 — 옛 값이 남지 않게 매번 덮어쓴다
      return { ...snap, lineAlerts: snap.lineAlerts, notices: snap.notices, scheduleResults: snap.scheduleResults, office3d: snap.office3d, settings, view, viewFloor, chat, tutorial, isLoaded: true, selectedId: s.selectedId && snap.staff.some((x) => x.id === s.selectedId) ? s.selectedId : null }
    }),
  select: (selectedId) => set({ selectedId }),
  setView: (view) => set((s) => ({ view: shownView(view, s.settings.isWorkMode) })),
  setHireOpen: (hireOpen) => set(hireOpen ? { hireOpen } : { hireOpen, isMarketOpen: false }),
  setMarketOpen: (isMarketOpen) => set({ isMarketOpen }),
  openMarket: () => set({ hireOpen: true, isMarketOpen: true }),
  isQuickSecretaryOpen: false,
  isCoachTourOpen: false,
  setCoachTourOpen: (isCoachTourOpen) => set({ isCoachTourOpen }),
  activeHint: null,
  setActiveHint: (activeHint) => set({ activeHint }),
  setQuickSecretaryOpen: (isQuickSecretaryOpen) => set({ isQuickSecretaryOpen }),
  pushLog: (entry) => set((s) => ({ liveLogs: pushLiveLog(s.liveLogs, entry, LIVE_LOG_MAX) })),
  drafts: {},
  setDraft: ({ staffId, text }) =>
    set((s) => {
      if (text) return { drafts: { ...s.drafts, [staffId]: text } }
      if (!(staffId in s.drafts)) return s
      const { [staffId]: _, ...rest } = s.drafts
      return { drafts: rest }
    }),
  // 같은 id면 결재 결과로 바뀐 메시지 → 제자리에서 바꾼다. 방마다 최근 CHAT_MAX개
  pushChat: (m) => {
    set((s) => ({ chat: appendChat(s.chat, m, CHAT_MAX) }))
    for (const fn of chatListeners) fn(m)
  },
  mergeChat: (list) =>
    set((s) => {
      const byId = new Map(s.chat.map((m) => [m.id, m]))
      for (const m of list) if (!byId.has(m.id)) byId.set(m.id, m)
      return { chat: [...byId.values()].sort((a, b) => a.id - b.id) }
    }),
  chatLoadSeq: 0,
  chatSeen: null,
  markChatSeen: (room, lastId) =>
    set((s) => {
      if (!s.chatSeen) return {}
      const next = markSeen(s.chatSeen, room, lastId)
      if (next === s.chatSeen) return {}
      saveChatSeen(next)
      return { chatSeen: next }
    }),
  chatReply: null,
  setChatReply: (chatReply) => set({ chatReply }),
  chatDraft: null,
  setChatDraft: (text, target) => set((s) => ({ chatDraft: { text, nonce: (s.chatDraft?.nonce ?? 0) + 1, ...(target ? { target } : {}) } })),
  chatFocus: null,
  focusChat: (id) => set((s) => ({ chatFocus: { id, nonce: (s.chatFocus?.nonce ?? 0) + 1 } })),
  chatToBottom: false,
  planFocus: null,
  openPlanInInbox: (planFocus) => set((s) => (planFocus ? { planFocus, view: shownView('inbox', s.settings.isWorkMode) } : { planFocus })),
  approvalFocus: null,
  openApprovalInInbox: (approvalFocus) => set((s) => (approvalFocus ? { approvalFocus, view: shownView('inbox', s.settings.isWorkMode) } : { approvalFocus })),
}))

const CHAT_SEEN_KEY = 'aiOffice.chatSeen'

function loadChatSeen(): ChatSeen | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAT_SEEN_KEY) ?? 'null') as ChatSeen | null
    return v && typeof v.baseline === 'number' && v.rooms && typeof v.rooms === 'object' ? v : null
  } catch {
    return null
  }
}

function saveChatSeen(seen: ChatSeen) {
  try {
    localStorage.setItem(CHAT_SEEN_KEY, JSON.stringify(seen))
  } catch {
    // 저장하지 못해도 이번 실행 동안은 화면 상태로 센다
  }
}

/**
 * 단체방 기록을 다시 읽는다. 응답을 기다리는 사이 실시간으로 온 글(onChat)은 응답으로 덮어쓰지 않고 그 위에 다시 얹는다
 * — 휴대폰은 기록(HTTP)과 실시간 글(이벤트 스트림)이 다른 길로 와서, 먼저 온 새 글이나 결재 결과로 바뀐 글이 옛 기록에 묻힐 수 있다
 */
export function loadChatHistory() {
  const before = new Set(useOffice.getState().chat)
  void window.office.chatHistory().then((history) =>
    useOffice.setState((s) => {
      // 처음 켠 PC는 지금까지의 대화를 다 읽은 것으로 시작한다
      let chatSeen = s.chatSeen ?? loadChatSeen()
      if (!chatSeen) {
        chatSeen = { baseline: history.reduce((max, m) => Math.max(max, m.id), 0), rooms: {} }
        saveChatSeen(chatSeen)
      }
      return { chat: s.chat.filter((m) => !before.has(m)).reduce((chat, m) => appendChat(chat, m, CHAT_MAX), history), chatSeen, chatLoadSeq: s.chatLoadSeq + 1 }
    }),
  )
}

/** main 프로세스 이벤트를 store에 연결한다 (앱 시작 시 1회) */
export function connectOffice() {
  const { setSnapshot, pushLog, setDraft, pushChat, select } = useOffice.getState()
  void window.office.snapshot().then(setSnapshot)
  loadChatHistory()
  // 메뉴바 "비서에게 말하기"는 직원 대신 비서 표시가 온다 → 빠른 창
  // 바탕화면 비서 "앱에서 열기"는 비서 화면으로 (확인 카드를 거기서 이어 한다)
  const focus = (id: string) => {
    if (id === SECRETARY_FOCUS) useOffice.setState({ isQuickSecretaryOpen: true })
    else if (id === SECRETARY_PAGE_FOCUS) useOffice.getState().setView('secretary')
    else if (viewFromFocus(id)) useOffice.getState().setView(viewFromFocus(id) as View)
    else if (approvalsFromFocus(id)) useOffice.getState().openStaffApprovals(approvalsFromFocus(id)!)
    // 글 속 화면 링크는 useLinkFocus(lib/openView)가 연다
    else if (linkFromFocus(id) === null) select(id)
  }
  const offs = [window.office.onSnapshot(setSnapshot), window.office.onLog(pushLog), window.office.onDraft(setDraft), window.office.onChat(pushChat), window.office.onFocus(focus)]
  // 이제 듣는다 — 창을 새로 띄우며 넘긴 화면이 있으면 메인이 보내 준다
  window.officeWindow?.ready?.()
  return () => offs.forEach((off) => off())
}

export const staffName = (id: string) => (id === 'me' ? t('common.me') : (useOffice.getState().staff.find((s) => s.id === id)?.name ?? t('common.formerStaff')))

/** 업무 모드인지. 게임 요소를 숨길지는 이 훅 하나로만 읽는다 */
export const useWorkMode = () => useOffice((s) => s.settings.isWorkMode)

/** 사무실을 그릴 레벨 (미리보기 포함) */
export const useViewLevel = () => useOffice(viewLevelOf)
