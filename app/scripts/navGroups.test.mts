// 메뉴 묶음: View → 묶음, 묶음 배지 합, 업무 모드 숨김, 마지막 탭 기억, 투어 대상 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_VIEWS, NAV_GROUP_DEFS, groupBadge, groupEntryView, groupOfView, rememberTab, tourTarget, visibleGroups, visibleTabs } from '../src/renderer/features/navGroups.ts'

const ALL_VIEWS = ['today', 'secretary', 'map', 'dashboard', 'org', 'board', 'inbox', 'chat', 'meeting', 'manuals', 'knowledge', 'gallery', 'schedule', 'report', 'payroll', 'settings', 'updates', 'shop'] as const
const group = (id: string) => NAV_GROUP_DEFS.find((g) => g.id === id)!

test('사이드바는 주 메뉴 5개 + 나머지 9개 묶음(시안 순서), 모든 화면이 정확히 한 묶음에 들어 있다', () => {
  assert.deepEqual(
    NAV_GROUP_DEFS.map((g) => g.id),
    ['today', 'talk', 'work', 'inbox', 'results', 'map', 'meeting', 'staff', 'schedule', 'knowhow', 'shop', 'payroll', 'config', 'secretary'],
  )
  assert.deepEqual(NAV_GROUP_DEFS.filter((g) => g.isMain).map((g) => g.id), ['today', 'talk', 'work', 'inbox', 'results'])
  for (const v of ALL_VIEWS) assert.equal(NAV_GROUP_DEFS.filter((g) => g.tabs.some((x) => x.view === v)).length, 1, v)
})

test('View에서 묶음 찾기', () => {
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'payroll')?.id, 'payroll')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'today')?.id, 'today')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'report')?.id, 'results')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'meeting')?.id, 'meeting')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'chat')?.id, 'talk')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'updates')?.id, 'config')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'gallery')?.id, 'results')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'org')?.id, 'staff')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'inbox')?.id, 'inbox')
})

test('묶음 배지는 탭 배지의 합 (회의 배지는 회의 묶음에)', () => {
  const badges = { inbox: 3, meeting: 2, board: 4, shop: 1 }
  assert.equal(groupBadge(group('meeting'), badges, false), 2)
  assert.equal(groupBadge(group('work'), badges, false), 4)
  assert.equal(groupBadge(group('inbox'), badges, false), 3)
  assert.equal(groupBadge(group('payroll'), badges, false), 0)
  assert.equal(groupBadge(group('talk'), { chat: 1, meeting: 2 }, false), 1)
  // 업무 모드에선 상점 배지를 세지 않는다
  assert.equal(groupBadge(group('shop'), badges, true), 0)
})

test('업무 모드: 사무실·상점 묶음을 빼고, 다른 묶음 탭은 그대로', () => {
  const ids = visibleGroups(NAV_GROUP_DEFS, true).map((g) => g.id)
  assert.ok(!ids.includes('map') && !ids.includes('shop'))
  assert.equal(ids.length, 12)
  assert.equal(visibleGroups(NAV_GROUP_DEFS, false).length, 14)
  for (const g of NAV_GROUP_DEFS) for (const x of visibleTabs(g, true)) assert.ok(!GAME_VIEWS.has(x.view))
})

test('묶음을 누르면 마지막으로 본 탭, 처음이면 첫 탭', () => {
  let last = rememberTab({}, NAV_GROUP_DEFS, 'org')
  assert.equal(groupEntryView(group('staff'), last, false), 'org')
  assert.equal(groupEntryView(group('results'), last, false), 'gallery')
  last = rememberTab(last, NAV_GROUP_DEFS, 'report')
  assert.equal(groupEntryView(group('results'), last, false), 'report')
  assert.equal(groupEntryView(group('staff'), last, false), 'org')
  // 같은 화면이면 같은 객체
  assert.equal(rememberTab(last, NAV_GROUP_DEFS, 'report'), last)
})

test('투어 대상: 묶음 안 화면은 탭 → 묶음 순, 탭 하나짜리는 그 메뉴', () => {
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'meeting'), 'nav-meeting')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'chat'), 'nav-chat|nav-talk')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'report'), 'nav-report|nav-results')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'settings'), 'nav-settings|nav-config')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'inbox'), 'nav-inbox')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'map'), 'nav-map')
})

test('비서 지침용 메뉴 안내: 정의의 묶음·탭 이름으로 만들고, 덧붙임은 그 묶음 괄호에', async () => {
  const { navOutline, viewLinkList, STAFF_PANEL_TAB_LABEL, STAFF_INFO_SECTION_LABEL } = await import('../src/renderer/features/navGroups.ts')
  const { t } = await import('../src/shared/i18n/index.ts')
  const ko = (k: Parameters<typeof t>[0]) => t(k, undefined, 'ko')
  const outline = navOutline(ko, { map: '직원 패널' })
  assert.match(outline, /^오늘의 업무·대화·업무 보드·결재함·보고·결과물\(보고·결과물·하루 기록\)·사무실 보기\(직원 패널\)·회의·직원·조직\(직원 목록·팀 구성\)·/)
  assert.match(outline, /설정\(설정·업데이트 소식\)·비서$/)
  const links = viewLinkList(ko)
  for (const g of NAV_GROUP_DEFS) for (const x of g.tabs) if (x.view !== 'secretary') assert.ok(links.includes(`${x.view}(`), x.view)
  assert.ok(!links.includes('secretary('))
  assert.deepEqual(Object.values(STAFF_PANEL_TAB_LABEL).map(ko), ['대화', '결재', '정보'])
  assert.deepEqual(Object.values(STAFF_INFO_SECTION_LABEL).map(ko), ['소개', '바뀐 파일', '도구'])
})
