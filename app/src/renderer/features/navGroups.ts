// 메뉴 묶음 (순수 로직 — 아이콘·store 없이 테스트한다). 사이드바는 묶음을, 묶음 화면 위쪽은 탭(View)을 그린다
// 기존 View 값은 그대로 두고 묶음이 View 목록을 가진다 → setView('payroll') 같은 바로가기는 그 묶음의 그 탭으로 보인다
import type { View } from '@/store'
import type { TKey } from '@shared/i18n'

export type NavGroupId = 'today' | 'memo' | 'talk' | 'inbox' | 'results' | 'map' | 'staff' | 'schedule' | 'knowhow' | 'shop' | 'payroll' | 'config' | 'secretary'

export interface NavTabDef {
  view: View
  labelKey: TKey
}

export interface NavGroupDef {
  id: NavGroupId
  labelKey: TKey
  tabs: NavTabDef[]
  /** 주 메뉴(시안 MAIN) — 사이드바에서 선 위에 둔다 */
  isMain?: boolean
  /** '업무' 묶음보다 위에 따로 둔다 (사무실 — 그 안에서 다른 메뉴를 모두 쓸 수 있다) */
  isTop?: boolean
  /** 탭들이 같은 할 일을 모양만 달리 보여 준다 — 배지를 더하면 같은 건을 두 번 세므로 앞 탭(다 들어 있는 목록) 값 하나만 쓴다 */
  isSameItems?: boolean
}

const tab = (view: View, labelKey: TKey): NavTabDef => ({ view, labelKey })

/**
 * 사이드바 순서 (시안 kit.js MAIN·SUB). 맨 앞 사무실(isTop)은 따로, 다음 여섯 묶음(isMain)이 주 메뉴, 나머지는 선 아래 '더 보기' 자리.
 * 탭이 하나인 묶음은 id를 View와 같게 둔다 (data-tour="nav-<id>"가 옛 메뉴와 같게)
 * 12-09 대표 결정: 업무 보드는 오늘의 업무 안 '목록|보드' 보기(E1), 회의는 대화 묶음으로(E2 — 더보기에서 뺀다),
 * 비서는 이름 '비서'로 주 메뉴 끝에(B5). board·meeting View는 그대로 두어 바로가기·알림·연습이 그 화면으로 연다
 * 12-17 대표 결정: 메모는 오늘의 업무 바로 아래, 숫자 배지 없음 (docs/specs/memo.md 3-1)
 * 12-30 대표 결정: 사무실은 '더 보기'에서 꺼내 맨 위에 따로 둔다
 */
export const NAV_GROUP_DEFS: NavGroupDef[] = [
  { id: 'map', labelKey: 'navGroup.office', tabs: [tab('map', 'navGroup.office')], isTop: true },
  { id: 'today', labelKey: 'nav.today', tabs: [tab('today', 'today.view.list'), tab('board', 'today.view.board')], isMain: true, isSameItems: true },
  { id: 'memo', labelKey: 'nav.memo', tabs: [tab('memo', 'nav.memo')], isMain: true },
  { id: 'talk', labelKey: 'navGroup.talk', tabs: [tab('chat', 'navGroup.talk'), tab('meeting', 'navGroup.meeting')], isMain: true },
  { id: 'inbox', labelKey: 'nav.inbox', tabs: [tab('inbox', 'nav.inbox')], isMain: true },
  { id: 'results', labelKey: 'navGroup.results', tabs: [tab('gallery', 'navTab.results'), tab('report', 'navTab.dailyLog')], isMain: true },
  { id: 'secretary', labelKey: 'nav.secretary', tabs: [tab('secretary', 'nav.secretary')], isMain: true },
  { id: 'staff', labelKey: 'navGroup.staffOrg', tabs: [tab('dashboard', 'nav.dashboard'), tab('org', 'nav.org')] },
  { id: 'schedule', labelKey: 'navGroup.schedule', tabs: [tab('schedule', 'navGroup.schedule')] },
  { id: 'knowhow', labelKey: 'navGroup.manualsKnowledge', tabs: [tab('manuals', 'navTab.manuals'), tab('knowledge', 'nav.knowledge'), tab('services', 'knowhow.tab.services')] },
  { id: 'shop', labelKey: 'navGroup.shop', tabs: [tab('shop', 'navGroup.shop')] },
  { id: 'payroll', labelKey: 'navGroup.payroll', tabs: [tab('payroll', 'navGroup.payroll')] },
  { id: 'config', labelKey: 'navGroup.config', tabs: [tab('settings', 'navTab.settings'), tab('updates', 'nav.updates')] },
]

/** 업무 모드에선 사무실(게임 화면)과 상점(게임 재화)을 메뉴에서 뺀다 */
export const GAME_VIEWS = new Set<View>(['map', 'shop'])

/** 이 모드에서 보이는 탭 */
export function visibleTabs<G extends Pick<NavGroupDef, 'tabs'>>(group: G, isWorkMode: boolean): G['tabs'] {
  return isWorkMode ? group.tabs.filter((x) => !GAME_VIEWS.has(x.view)) : group.tabs
}

/** 이 모드에서 보이는 묶음 (탭이 하나도 안 남으면 뺀다) */
export function visibleGroups<G extends Pick<NavGroupDef, 'tabs'>>(groups: G[], isWorkMode: boolean): G[] {
  return groups.filter((g) => visibleTabs(g, isWorkMode).length > 0)
}

/** 이 화면이 들어 있는 묶음 */
export function groupOfView<G extends Pick<NavGroupDef, 'tabs'>>(groups: G[], view: View): G | undefined {
  return groups.find((g) => g.tabs.some((x) => x.view === view))
}

/** 묶음 배지 = 보이는 탭 배지의 합. 오늘의 업무(목록·보드)는 보드의 검토 건이 목록에도 들어 있어 더하지 않는다 */
export function groupBadge(group: Pick<NavGroupDef, 'tabs' | 'isSameItems'>, badges: Partial<Record<View, number>>, isWorkMode: boolean): number {
  const tabs = visibleTabs(group, isWorkMode)
  if (group.isSameItems) return tabs.map((x) => badges[x.view]).find((n) => n !== undefined) ?? 0
  return tabs.reduce((n, x) => n + (badges[x.view] ?? 0), 0)
}

/** 묶음마다 마지막으로 본 탭을 적는다 (같은 내용이면 같은 객체) */
export function rememberTab(last: Partial<Record<NavGroupId, View>>, groups: NavGroupDef[], view: View): Partial<Record<NavGroupId, View>> {
  const g = groupOfView(groups, view)
  if (!g || last[g.id] === view) return last
  return { ...last, [g.id]: view }
}

/** 사이드바에서 묶음을 누르면 열 화면: 마지막으로 본 탭(지금 모드에서 보일 때), 없으면 첫 탭 */
export function groupEntryView(group: NavGroupDef, last: Partial<Record<NavGroupId, View>>, isWorkMode: boolean): View {
  const tabs = visibleTabs(group, isWorkMode)
  const remembered = last[group.id]
  return remembered && tabs.some((x) => x.view === remembered) ? remembered : (tabs[0]?.view ?? group.tabs[0].view)
}

/**
 * 투어·튜토리얼이 가리킬 곳: 그 화면의 탭이 보이면 탭, 아니면 사이드바(폰은 더보기) 묶음, 그다음 묶음 첫 탭
 * (폰 아래 탭은 첫 탭 View로 붙어 있다 — 회의는 '대화' 탭 nav-chat). '|'로 이은 후보를 useTourTarget이 앞에서부터 찾는다
 */
export function tourTarget(groups: NavGroupDef[], view: View): string {
  const g = groupOfView(groups, view)
  if (!g) return `nav-${view}`
  // 마지막 후보 '더 보기': 접힌 메뉴판·폰은 보조 메뉴가 시트 안에만 있어 위 후보가 화면에 없다 (12-15 검수)
  return [...new Set([view, g.id, g.tabs[0].view, 'more'])].map((x) => `nav-${x}`).join('|')
}

/**
 * 화면 안에 묶음 탭을 스스로 그리는 화면 — 위쪽 탭 줄(NavTabs)을 빼서 제목 위에 '묶음 이름 / 탭' 줄이 겹쳐 나오지 않게 한다.
 * 보고·결과물(gallery): 시안 results.js는 제목·설명·필터 뒤 곧바로 목록이고, 하루 기록은 목록 판 탭('업무별 결과 · 하루 기록')·
 * 머리 '하루 기록 보기'(폰은 ⋯ 메뉴)·오른쪽 요약 카드로 간다. 하루 기록(report)도 113절(12-11 대표 결정 ①, 결과물 틀로)부터 위쪽 탭 줄 없이
 * 목록 판 탭('업무별 결과 · 하루 기록')으로만 돌아간다 — 두 화면 틀이 같아 탭을 눌러도 화면이 흔들리지 않게
 * 매뉴얼·지식(manuals·knowledge·services): 머리 밑에 '매뉴얼 / 지식 / 서비스' 탭을 그린다 (KnowhowPage, 시안 knowhow-2026)
 * 설정·업데이트 소식(settings·updates): E안(12-06)은 '업데이트 소식'을 설정 머리 막대 버튼으로만 들어가고(E5),
 * 업데이트 소식 화면은 '설정 / 업데이트 소식' 탭 줄 대신 머리의 '← 설정' 버튼으로 돌아간다 (UpdatesPage)
 */
export const OWN_TAB_VIEWS: ReadonlySet<View> = new Set<View>(['gallery', 'report', 'manuals', 'knowledge', 'services', 'settings', 'updates'])

/**
 * 묶음 화면 위쪽 탭 줄을 그릴지. PC에서는 '대화' 묶음(단체방·회의실)이 왼쪽 방 목록의 회의실 줄로 오가므로 탭 줄을 뺀다.
 * 폰은 방 목록이 없어 그대로 탭 줄을 쓴다 (PhoneShell은 이 함수를 부르지 않는다)
 */
export function showsTabRow(groupId: NavGroupId | undefined, shell: 'desktop' | 'phone'): boolean {
  return !(shell === 'desktop' && groupId === 'talk')
}

/** 직원 패널 탭 (사무실·직원 목록에서 직원을 누르면 열리는 패널). 순서 = 화면 순서. 비서 지침도 이 이름을 쓴다.
 *  직원 종류와 상관없이 늘 3개 — 바뀐 파일은 설정 창 '기록' 칸에서 옮겨 왔고(12-16), 정보(기본·일하는 방식)는 '직원 설정' 창(톱니)에서만 본다 */
export type StaffPanelTab = 'work' | 'approvals' | 'changes'
export const STAFF_PANEL_TAB_LABEL: Record<StaffPanelTab, TKey> = {
  work: 'staffPanel.tab.work',
  approvals: 'approvalTab.tab',
  changes: 'staffPanel.tab.changes',
}
/** '직원 설정' 창(톱니)의 칸 (12-16 C안 → 바뀐 파일을 패널 탭으로 옮기며 '기록' 칸을 없앰: 기본 · 일하는 방식). 순서 = 화면 순서 */
export type StaffInfoSection = 'basic' | 'way'
export const STAFF_INFO_SECTIONS: readonly StaffInfoSection[] = ['basic', 'way']
export const STAFF_INFO_SECTION_LABEL: Record<StaffInfoSection, TKey> = {
  basic: 'staffPanel.section.basic',
  way: 'staffPanel.section.way',
}

/** 정보 항목 — 옛 소개·도구 칸에 있던 것을 하나도 빼지 않고 새 칸에 나눈다 (시안 staff-info-concepts '지금 항목은 어디로 가나요?'). 바뀐 파일은 패널 탭 */
export type StaffInfoItem =
  | 'nameRole'
  | 'look'
  | 'taste'
  | 'place'
  | 'engineModel'
  | 'approval'
  | 'instructions'
  | 'refDocs'
  | 'schedules'
  | 'workStyle'
  | 'resume'
  | 'tools'
  | 'usage'
/** 칸마다 항목 순서 = 화면 순서. 엔진·모델은 한 카드(엔진 → 모델) */
export const STAFF_INFO_ITEMS: Record<StaffInfoSection, readonly StaffInfoItem[]> = {
  basic: ['nameRole', 'engineModel', 'place', 'look', 'taste', 'usage'],
  way: ['approval', 'instructions', 'refDocs', 'schedules', 'workStyle', 'tools', 'resume'],
}
/** 이 항목이 있는 칸 */
export const sectionOfItem = (item: StaffInfoItem): StaffInfoSection => STAFF_INFO_SECTIONS.find((s) => STAFF_INFO_ITEMS[s].includes(item))!

/** 칸을 못 쓰는 직원 — 이유 한 줄 (칸은 빼지 않고 흐리게). 빠른 대화·외부 직원은 모든 칸 — 외부 직원이 쓰던 '기록' 칸의 바뀐 파일은 패널 탭으로 옮겼다 */
export function staffInfoBlocked(section: StaffInfoSection, staff: { isQuick?: boolean; kind: string }): TKey | null {
  if (staff.isQuick) return 'staffPanel.info.quickOnly'
  if (staff.kind !== 'hired') return 'staffPanel.info.externalOnly'
  return null
}
/** 패널 '바뀐 파일' 탭을 못 쓰는 직원 — 예전 기록 칸 규칙 그대로: 빠른 대화 임시 직원만 막고 외부 직원은 쓴다 */
export const staffChangesBlocked = (staff: { isQuick?: boolean }): TKey | null => (staff.isQuick ? 'staffPanel.info.quickOnly' : null)
/** 쓸 수 있는 칸 안에서도 숨기는 항목 — 외부 직원의 AI 사용량(예전에도 소개 칸째 막혀 안 보였다, 추천안·대표 미확인) */
export function staffInfoHidden(item: StaffInfoItem, staff: { isQuick?: boolean; kind: string }): boolean {
  return staff.kind !== 'hired' && item === 'usage'
}
/** 처음 고를 칸: 쓸 수 있는 첫 칸 (없으면 null) */
export const firstStaffInfoSection = (staff: { isQuick?: boolean; kind: string }) => STAFF_INFO_SECTIONS.find((k) => !staffInfoBlocked(k, staff)) ?? null

type Label = (key: TKey) => string

/**
 * 메뉴 안내 한 줄: "비서·사무실·직원(직원 목록·팀 구성)·…". 묶음 이름 뒤 괄호에 탭 이름(탭이 하나면 생략).
 * note[묶음 id]가 있으면 그 묶음 뒤 괄호에 덧붙인다 (정의에 없는 설명 — 직원 패널, 설정 분류 등). 비서 지침이 메뉴 정의를 따라가게 쓴다
 */
export function navOutline(label: Label, note: Partial<Record<NavGroupId, string>> = {}): string {
  return NAV_GROUP_DEFS.map((g) => {
    const inner = [g.tabs.length > 1 ? g.tabs.map((x) => label(x.labelKey)).join('·') : '', note[g.id] ?? ''].filter(Boolean).join(', ')
    return inner ? `${label(g.labelKey)}(${inner})` : label(g.labelKey)
  }).join('·')
}

/** 화면 이동 링크 목록: "map(사무실) dashboard(직원 › 직원 목록) …" (비서 화면 자신은 뺀다) */
export function viewLinkList(label: Label): string {
  return NAV_GROUP_DEFS.flatMap((g) =>
    g.tabs.filter((x) => x.view !== 'secretary').map((x) => (g.tabs.length > 1 ? `${x.view}(${label(g.labelKey)} › ${label(x.labelKey)})` : `${x.view}(${label(x.labelKey)})`)),
  ).join(' ')
}
