// 메뉴 묶음: View → 묶음, 묶음 배지 합, 업무 모드 숨김, 마지막 탭 기억, 투어 대상 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_VIEWS, NAV_GROUP_DEFS, groupBadge, groupEntryView, groupOfView, rememberTab, tourTarget, visibleGroups, visibleTabs } from '../src/renderer/features/navGroups.ts'

const ALL_VIEWS = ['today', 'memo', 'secretary', 'map', 'dashboard', 'org', 'board', 'inbox', 'chat', 'meeting', 'manuals', 'knowledge', 'gallery', 'schedule', 'report', 'payroll', 'settings', 'updates', 'shop'] as const
const group = (id: string) => NAV_GROUP_DEFS.find((g) => g.id === id)!

test('사이드바는 사무실 + 주 메뉴 6개 + 나머지 6개 묶음, 모든 화면이 정확히 한 묶음에 들어 있다', () => {
  assert.deepEqual(
    NAV_GROUP_DEFS.map((g) => g.id),
    ['map', 'today', 'memo', 'talk', 'inbox', 'results', 'secretary', 'staff', 'schedule', 'knowhow', 'shop', 'payroll', 'config'],
  )
  // 12-30: 사무실은 더 보기에서 꺼내 맨 위에 따로
  assert.deepEqual(NAV_GROUP_DEFS.filter((g) => g.isTop).map((g) => g.id), ['map'])
  // 12-09 B5: 비서는 주 메뉴 끝 (더보기 맨 끝에 묻혀 있었다)
  assert.deepEqual(NAV_GROUP_DEFS.filter((g) => g.isMain).map((g) => g.id), ['today', 'memo', 'talk', 'inbox', 'results', 'secretary'])
  for (const v of ALL_VIEWS) assert.equal(NAV_GROUP_DEFS.filter((g) => g.tabs.some((x) => x.view === v)).length, 1, v)
})

test('View에서 묶음 찾기', () => {
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'payroll')?.id, 'payroll')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'today')?.id, 'today')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'report')?.id, 'results')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'meeting')?.id, 'talk')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'board')?.id, 'today')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'chat')?.id, 'talk')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'updates')?.id, 'config')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'gallery')?.id, 'results')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'org')?.id, 'staff')
  assert.equal(groupOfView(NAV_GROUP_DEFS, 'inbox')?.id, 'inbox')
})

test('묶음 배지는 탭 배지의 합 (회의 배지는 대화 묶음에, 보드 배지는 오늘의 업무에)', () => {
  const badges = { inbox: 3, meeting: 2, board: 4, shop: 1 }
  assert.equal(groupBadge(group('today'), badges, false), 4)
  // 검토 대기는 목록(today)과 보드(board)에 같이 있다 — 더하지 않는다 (처리 대기 3 · 그중 검토 1 → 3)
  assert.equal(groupBadge(group('today'), { today: 3, board: 1 }, false), 3)
  assert.equal(groupBadge(group('inbox'), badges, false), 3)
  assert.equal(groupBadge(group('payroll'), badges, false), 0)
  assert.equal(groupBadge(group('talk'), { chat: 1, meeting: 2 }, false), 3)
  // 업무 모드에선 상점 배지를 세지 않는다
  assert.equal(groupBadge(group('shop'), badges, true), 0)
})

test('업무 모드: 사무실·상점 묶음을 빼고, 다른 묶음 탭은 그대로', () => {
  const ids = visibleGroups(NAV_GROUP_DEFS, true).map((g) => g.id)
  assert.ok(!ids.includes('map') && !ids.includes('shop'))
  assert.equal(ids.length, 11)
  assert.equal(visibleGroups(NAV_GROUP_DEFS, false).length, 13)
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
  // 오늘의 업무 '목록|보드'도 마지막 보기를 기억한다
  assert.equal(groupEntryView(group('today'), last, false), 'today')
  assert.equal(groupEntryView(group('today'), rememberTab(last, NAV_GROUP_DEFS, 'board'), false), 'board')
})

test('12-09 메뉴 정리: 사이드바·더보기에 업무 보드·회의 메뉴가 없고, 화면(View)은 남아 묶음 탭으로 열린다', async () => {
  const { t } = await import('../src/shared/i18n/index.ts')
  for (const isWorkMode of [false, true]) {
    const groups = visibleGroups(NAV_GROUP_DEFS, isWorkMode)
    const labels = groups.map((g) => t(g.labelKey, undefined, 'ko'))
    assert.ok(!labels.includes('업무 보드') && !labels.includes('회의'), labels.join(','))
    assert.ok(!groups.some((g) => (g.id as string) === 'work' || (g.id as string) === 'meeting'))
  }
  assert.deepEqual(group('today').tabs.map((x) => x.view), ['today', 'board'])
  assert.deepEqual(group('today').tabs.map((x) => t(x.labelKey, undefined, 'ko')), ['목록', '보드'])
  assert.deepEqual(group('talk').tabs.map((x) => x.view), ['chat', 'meeting'])
  // 비서 이름은 메뉴·폰 위 막대 모두 '비서' (4개 언어 같은 말)
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) assert.equal(t('nav.secretary', undefined, lang), t('shell.secretary', undefined, lang), lang)
})

test('투어 대상: 묶음 안 화면은 탭 → 묶음 → 묶음 첫 탭(폰 아래 탭) 순, 탭 하나짜리는 그 메뉴, 마지막은 \'더 보기\'(접힌 메뉴판·폰 시트)', () => {
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'meeting'), 'nav-meeting|nav-talk|nav-chat|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'board'), 'nav-board|nav-today|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'chat'), 'nav-chat|nav-talk|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'report'), 'nav-report|nav-results|nav-gallery|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'settings'), 'nav-settings|nav-config|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'inbox'), 'nav-inbox|nav-more')
  assert.equal(tourTarget(NAV_GROUP_DEFS, 'map'), 'nav-map|nav-more')
  // 없어진 메뉴(nav-work·옛 회의 묶음)를 가리키지 않는다
  for (const g of NAV_GROUP_DEFS) for (const x of g.tabs) assert.ok(!tourTarget(NAV_GROUP_DEFS, x.view).includes('nav-work'), x.view)
})

test('비서 지침용 메뉴 안내: 정의의 묶음·탭 이름으로 만들고, 덧붙임은 그 묶음 괄호에', async () => {
  const { navOutline, viewLinkList, STAFF_PANEL_TAB_LABEL, STAFF_INFO_SECTION_LABEL } = await import('../src/renderer/features/navGroups.ts')
  const { t } = await import('../src/shared/i18n/index.ts')
  const ko = (k: Parameters<typeof t>[0]) => t(k, undefined, 'ko')
  const outline = navOutline(ko, { map: '직원 패널' })
  assert.match(outline, /^사무실 보기\(직원 패널\)·오늘의 업무\(목록·보드\)·메모·대화\(대화·회의\)·결재함·보고·결과물\(보고·결과물·하루 기록\)·비서·직원·조직\(직원 목록·팀 구성\)·/)
  assert.match(outline, /설정\(설정·업데이트 소식\)$/)
  const links = viewLinkList(ko)
  for (const g of NAV_GROUP_DEFS) for (const x of g.tabs) if (x.view !== 'secretary') assert.ok(links.includes(`${x.view}(`), x.view)
  assert.ok(!links.includes('secretary('))
  // 12-16: 직원 패널은 대화·결재·바뀐 파일 세 탭, 정보는 '직원 설정' 창(톱니)에서만
  assert.deepEqual(Object.values(STAFF_PANEL_TAB_LABEL).map(ko), ['대화', '결재', '바뀐 파일'])
  assert.ok(!Object.keys(STAFF_PANEL_TAB_LABEL).includes('info'))
  assert.deepEqual(Object.values(STAFF_INFO_SECTION_LABEL).map(ko), ['기본', '일하는 방식'])
})

test('직원 정보 C안: 옛 소개·바뀐 파일·도구 항목이 시안 표대로 새 칸에 빠짐없이 (엔진·모델은 한 카드, 엔진 → 모델)', async () => {
  const { STAFF_INFO_ITEMS, STAFF_INFO_SECTIONS, sectionOfItem } = await import('../src/renderer/features/navGroups.ts')
  // 시안 staff-info-concepts '지금 항목은 어디로 가나요?' — 옛 칸 → 항목 → 새 칸
  const MOVES = [
    ['profile', 'nameRole', 'basic'],
    ['profile', 'look', 'basic'],
    ['new', 'taste', 'basic'], // 12-31에 새로 생긴 항목
    ['profile', 'place', 'basic'],
    ['profile', 'engineModel', 'basic'], // 고급의 엔진
    ['profile', 'approval', 'way'],
    ['profile', 'instructions', 'way'],
    ['profile', 'refDocs', 'way'],
    ['profile', 'schedules', 'way'],
    ['profile', 'usage', 'basic'], // 12-16 기록 칸을 없애며 기본 칸으로 (바뀐 파일은 패널 탭)
    ['equip', 'engineModel', 'basic'], // 일하는 방식의 모델
    ['equip', 'workStyle', 'way'],
    ['equip', 'resume', 'way'],
    ['equip', 'tools', 'way'],
  ] as const
  for (const [, item, to] of MOVES) assert.equal(sectionOfItem(item), to, item)
  // 새 칸에는 표에 없는 항목이 없고, 한 항목은 한 칸에만
  const all = STAFF_INFO_SECTIONS.flatMap((s) => STAFF_INFO_ITEMS[s])
  assert.deepEqual([...new Set(all)].sort(), [...new Set(MOVES.map((m) => m[1]))].sort())
  assert.equal(new Set(all).size, all.length)
  assert.deepEqual(STAFF_INFO_SECTIONS, ['basic', 'way'])
})
