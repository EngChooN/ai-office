import { useMemo } from 'react'
import { HomeIcon, SparklesIcon, BookOpenIcon, LibraryIcon, PlugIcon, GalleryHorizontalEndIcon, BanknoteIcon, StoreIcon, CalendarClockIcon, ClipboardCheckIcon, FileTextIcon, KanbanIcon, LayoutGridIcon, MapIcon, MessagesSquareIcon, NetworkIcon, NotebookPenIcon, PresentationIcon, SettingsIcon, UsersIcon } from 'lucide-react'
import { useOffice, useWorkMode, type View } from '@/store'
import { GAME_VIEWS, NAV_GROUP_DEFS, groupEntryView, groupOfView, rememberTab, tourTarget, type NavGroupDef, type NavGroupId } from './navGroups'
import { pendingMeetingDecisions } from '@shared/meetingDecisions'
import { pendingCounts } from '@shared/todayQueue'
import { t, type TKey } from '@shared/i18n'
import { roomExists } from '@shared/chatRooms'
import { quickStaffIdOf } from '@shared/quickChat'
import { unreadByRoom, unreadTotal } from '@shared/chatUnread'
import { isTutorialRunning } from '@shared/tutorial'

// 메뉴 목록 한 곳: PC 사이드바와 폰 아래 탭·더보기가 같은 순서·이름·아이콘을 쓴다

// 이름은 키로 두고 읽을 때 번역한다 (언어를 바꾸면 바로 바뀌게)
const item = (view: View, labelKey: TKey, icon: typeof MapIcon) => ({
  view,
  icon,
  get label() {
    return t(labelKey)
  },
})

export const NAV_ITEMS: { view: View; readonly label: string; icon: typeof MapIcon }[] = [
  // 무엇이든 시키는 입구라 맨 위 (secretary-ui.md 1절)
  item('today', 'nav.today', HomeIcon),
  item('memo', 'nav.memo', NotebookPenIcon),
  item('secretary', 'nav.secretary', SparklesIcon),
  item('map', 'nav.map', MapIcon),
  item('dashboard', 'nav.dashboard', LayoutGridIcon),
  item('org', 'nav.org', NetworkIcon),
  item('board', 'nav.board', KanbanIcon),
  item('inbox', 'nav.inbox', ClipboardCheckIcon),
  item('chat', 'nav.chat', MessagesSquareIcon),
  item('meeting', 'nav.meeting', PresentationIcon),
  item('manuals', 'nav.manuals', BookOpenIcon),
  item('knowledge', 'nav.knowledge', LibraryIcon),
  item('services', 'knowhow.tab.services', PlugIcon),
  item('gallery', 'navGroup.results', GalleryHorizontalEndIcon),
  item('schedule', 'nav.schedule', CalendarClockIcon),
  // 화면 이름은 메뉴 탭(보고·결과물 › 하루 기록)·화면 제목과 같게 — 예전 '보고서'는 폰 위 막대에만 남아 어긋났다
  item('report', 'navTab.dailyLog', FileTextIcon),
  item('payroll', 'nav.payroll', BanknoteIcon),
  item('shop', 'nav.shop', StoreIcon),
  item('settings', 'nav.settings', SettingsIcon),
]

export { GAME_VIEWS }

const GROUP_ICONS: Record<NavGroupId, typeof MapIcon> = {
  today: HomeIcon,
  memo: NotebookPenIcon,
  talk: MessagesSquareIcon,
  inbox: ClipboardCheckIcon,
  results: GalleryHorizontalEndIcon,
  map: MapIcon,
  staff: UsersIcon,
  schedule: CalendarClockIcon,
  knowhow: BookOpenIcon,
  shop: StoreIcon,
  payroll: BanknoteIcon,
  config: SettingsIcon,
  secretary: SparklesIcon,
}

export type NavGroup = NavGroupDef & { icon: typeof MapIcon; readonly label: string }

/** 사이드바·폰 더보기의 묶음 (이름은 읽을 때 번역) */
export const NAV_GROUPS: NavGroup[] = NAV_GROUP_DEFS.map((g) => ({
  ...g,
  icon: GROUP_ICONS[g.id],
  get label() {
    return t(g.labelKey)
  },
}))

// 묶음마다 마지막으로 본 탭 (앱을 켜 둔 동안). 어떤 경로로 화면이 바뀌어도(바로가기·비서 링크) 따라 적는다
let lastTabs: Partial<Record<NavGroupId, View>> = rememberTab({}, NAV_GROUP_DEFS, useOffice.getState().view)
useOffice.subscribe((s) => {
  lastTabs = rememberTab(lastTabs, NAV_GROUP_DEFS, s.view)
})

/** 사이드바·더보기에서 묶음을 누를 때: 그 묶음에서 마지막으로 본 탭을 연다 */
export function useOpenGroup() {
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  return (group: NavGroupDef) => setView(groupEntryView(group, lastTabs, isWorkMode))
}

/** 투어·튜토리얼이 가리킬 data-tour (탭이 보이면 탭, 아니면 묶음) */
export const navTourTarget = (view: View) => tourTarget(NAV_GROUP_DEFS, view)

/** 화면의 실제 메뉴 이름 — 탭이 여럿인 묶음은 '묶음 › 탭' (예: 기록 › 비용), 하나면 묶음 이름 */
export function menuTitle(view: View): string {
  const g = groupOfView(NAV_GROUP_DEFS, view)
  const tab = g?.tabs.find((x) => x.view === view)
  if (!g || !tab) return ''
  return g.tabs.length > 1 ? `${t(g.labelKey)} › ${t(tab.labelKey)}` : t(g.labelKey)
}

/** 회의 결정 중 대표 답을 기다리는 수 — 폰 탭 배지·결재함·PC 방 목록 회의실 줄이 같이 쓴다 */
export function usePendingMeetingDecisions(): number {
  return useOffice((s) => pendingMeetingDecisions(s.meetings).length)
}

const isOpenableRoom = (s: Pick<ReturnType<typeof useOffice.getState>, 'staff' | 'teams' | 'labs' | 'chatGroups'>, room: string) => {
  const quickId = quickStaffIdOf(room)
  return quickId ? s.staff.some((x) => x.id === quickId && x.isQuick) : roomExists(room, s.teams, s.labs, s.chatGroups ?? [])
}

/** 메뉴 옆 숫자 (결재함·회의실·업무 보드·상점) — 오늘의 업무·결재함은 화면의 '처리 대기'와 같은 함수(pendingCounts)로 센다 */
export function useNavBadges(): Partial<Record<View, number>> {
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  const claimable = useOffice((s) => s.claimable)
  const pendingDecisions = usePendingMeetingDecisions()
  // 방마다 붙는 배지의 합과 같게 — 업무 대화방에만 있는 글은 방을 열어도 안 보여 세지 않는다
  const chatUnread = useOffice((s) => (s.chatSeen ? unreadTotal(unreadByRoom(s.chat, s.chatSeen), (room) => isOpenableRoom(s, room)) : 0))
  // 연습 중에는 연습 항목만 센다 — 오늘의 업무·결재함 목록도 연습 항목만 보여서
  const isPractice = useOffice((s) => isTutorialRunning(s.tutorial))
  const scheduleResults = useOffice((s) => s.scheduleResults)
  const pending = useMemo(() => pendingCounts({ staff, tasks, runs, meetings, scheduleResults, isPractice }), [staff, tasks, runs, meetings, scheduleResults, isPractice])
  return {
    today: pending.today,
    chat: chatUnread,
    inbox: pending.inbox,
    meeting: pendingDecisions,
    board: tasks.filter((t) => t.status === 'review').length,
    shop: claimable,
  }
}

/** 묶음 탭 옆 회색 개수 (시안 R.tabs '직원 목록 15 · 팀 구성 7'). 배지(확인할 것)와 달리 '몇 개 있는지'라 불러오기 전엔 비운다 */
export function useNavTabCounts(): Partial<Record<View, number>> {
  const isLoaded = useOffice((s) => s.isLoaded)
  const staffN = useOffice((s) => s.staff.filter((x) => !x.isQuick).length)
  const orgN = useOffice((s) => s.teams.filter((x) => x.kind === 'hired').length + s.labs.length)
  return isLoaded ? { dashboard: staffN, org: orgN } : {}
}
