// 직원 패널 2.0 (시안 report/a/staff-panel.js) — 소스 확인: 머리·탭·대화방 입력줄·결재 탭·⋯ 메뉴 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (p: string) => fs.readFileSync(new URL(`../src/renderer/features/${p}`, import.meta.url), 'utf8')

test('머리(12-16 3차): 미니 뷰·글자 크기·토큰/비용 줄이 없고, 머리 버튼은 ✕(PC)·‹(폰)만 — 톱니·⋯는 탭 줄로', () => {
  const panel = read('StaffPanel.tsx')
  assert.doesNotMatch(panel, /LiveMiniView|logFont|staffPanel\.usage\.tokens|staffPanel\.font\./)
  // 일 시키기는 패널 본문이 아니라 ⋯ 메뉴(PanelMenu) 안에 있다 (12-16 3차)
  assert.doesNotMatch(panel, /openNewTask|assignBlocked|v2staff\.assign/)
  assert.match(panel, /<SettingsIcon \/>/)
  assert.match(panel, /<PanelMenu\n/)
  assert.match(panel, /<XIcon \/>/)
  // 머리(<header>…</header>) 안에는 톱니·⋯가 없고 ✕만
  const header = panel.slice(panel.indexOf('<header'), panel.indexOf('</header>'))
  assert.ok(header.length > 0)
  assert.doesNotMatch(header, /<SettingsIcon|<PanelMenu|\{menu\}|settingsButton|menuButton/)
  assert.match(header, /<XIcon \/>/)
  // 폰 누르는 범위: 톱니·⋯ 모두 맞붙는 버튼 없이 사방 4 넓힌 기본 PhoneHit (40 → 48, 12-16 4차)
  assert.match(panel, /<SettingsIcon \/>\n.*\n\s*<PhoneHit \/>/)
  assert.match(panel, /hit=\{<PhoneHit \/>\}/)
})

test('탭 줄 (12-16 5차): 탭은 왼쪽, 톱니·⋯는 오른쪽 끝에 나란히', () => {
  const panel = read('StaffPanel.tsx')
  const settings = panel.slice(panel.indexOf('const settingsButton = ('), panel.indexOf('const menuButton = ('))
  assert.match(settings, /<SettingsIcon \/>/)
  assert.match(settings, /openStaffSettings\(staff\.id\)/)
  assert.match(panel, /const menuButton = \(\n\s*<PanelMenu\n/)
  assert.match(panel, /actions=\{\s*<>\s*\{settingsButton\}\s*\{menuButton\}\s*<\/>\s*\}/)
  assert.match(panel, /function PanelTabs\(\{ tab, onTab, approvals, actions \}/)
  const tabs = panel.slice(panel.indexOf('function PanelTabs('), panel.indexOf('\n}\n', panel.indexOf('function PanelTabs(')))
  // 간격은 변수만, 뒤 띠 없음. 두 버튼 사이 8 — 폰 누르는 범위 48이 겹치지 않음
  assert.match(tabs, /flex min-w-0 shrink-0 items-center gap-\(--tabbar-inset\)/)
  assert.doesNotMatch(tabs, /bg-|glass-/)
  // 화면 순서 = 초점 순서: 탭 막대 → 오른쪽 끝 버튼 칸(톱니 → ⋯)
  const iSeg = tabs.indexOf('<Segmented')
  const iEnd = tabs.indexOf('<div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>')
  assert.ok(iSeg > 0 && iSeg < iEnd)
  // ⋯ 메뉴는 오른쪽 위 기준으로 펼쳐지는 그대로
  assert.match(read('staffPanel/PanelMenu.tsx'), /mo-menu origin-top-right .* right-0 /)
})

test('⋯ 메뉴 맨 위 일 시키기 (12-16 3차): 이 직원 담당 새 업무, 빠른 대화·외부 직원은 흐리게 + 이유', () => {
  const menu = read('staffPanel/PanelMenu.tsx')
  assert.match(menu, /openNewTask\(\{ assigneeId: staff\.id \}\)/)
  assert.match(menu, /const assignBlocked: TKey \| null = staff\.isQuick \? 'staffPanel\.info\.quickOnly' : staff\.kind !== 'hired' \? 'staffPanel\.info\.externalOnly' : null/)
  assert.match(menu, /<MenuItem icon=\{<PlusIcon \/>\} disabled=\{Boolean\(assignBlocked\)\} desc=\{assignBlocked \? t\(assignBlocked\) : undefined\}/)
  assert.match(menu, /t\('v2staff\.assign'\)/)
  // 메뉴 항목 중 맨 위
  const items = menu.slice(menu.indexOf('const items = ('))
  assert.ok(items.indexOf("v2staff.assign") < items.indexOf('role="menuitemcheckbox"'))
})

test('대화 탭: 멈추기는 진행 띠로, 일하는 중에만 입력칸 안 "끝나면 보내기·지금 끼어들기" 고르기(12-06 3단계 B안) + 보내기 버튼 하나', () => {
  const panel = read('StaffPanel.tsx')
  assert.match(panel, /<RunStrip /)
  // 전달 방식 메뉴는 단체방과 같은 부품 (110절): 굵은 이름·설명·고른 줄 체크, PopMenu라 펼쳐지며 뜬다
  assert.match(panel, /\{isBusy && \(\s*<SendModeMenu/)
  assert.match(panel, /setSendMode\(m\)/)
  const modeMenu = read('../components/send-mode-menu.tsx')
  assert.match(modeMenu, /<PopMenu/)
  assert.match(modeMenu, /\(\['after', 'now'\] as const\)\.map/)
  assert.match(modeMenu, /<CheckIcon /)
  assert.equal((panel.match(/<ComposerSend\s/g) ?? []).length, 1)
  assert.doesNotMatch(panel, /<ZapIcon|staffPanel\.composer\.queue\)|CircleStopIcon/)
  // 보내기 실패는 알림 대신 내 말풍선 아래 실패 상자 (다시 보내기·계정 연결 확인·고쳐 보내기) — 알림은 외부 직원 분신 보내기에만 남는다
  assert.equal((panel + read('staffPanel/ExternalActions.tsx')).match(/common\.sendFailedKept/g)?.length, 1)
  assert.match(panel, /setFailed\(payload\)/)
  assert.match(panel, /v2staff\.sendFail\.retry/)
})

test('결재 띠: 바로 [승인] 없이 [결재 보기]만 (design D12)', () => {
  const band = read('ApprovalBand.tsx')
  assert.doesNotMatch(band, /office\.decide|bandApproveId/)
  assert.match(band, /v2staff\.band\.view/)
})

test('결재 탭: 칩 두 개로 기다리는/내린 결재, 카드에 이 일 멈추기 없음, 자동 승인은 고급 안에', () => {
  const tab = read('ApprovalTab.tsx')
  assert.match(tab, /v2staff\.appr\.waitChip/)
  assert.match(tab, /v2staff\.appr\.histChip/)
  assert.doesNotMatch(tab, /<StopWorkButton/)
  assert.match(tab, /<QuestionBox [^>]*hideStop/)
  assert.match(tab, /<AdvDetails note=\{t\('v2staff\.appr\.autoAdv'\)\}>/)
})

test('⋯ 메뉴: 퇴사는 window.confirm 대신 앱 확인 창, 업무 모드면 생김새 바꾸기 대신 안내', () => {
  const menu = read('staffPanel/PanelMenu.tsx')
  assert.doesNotMatch(menu, /window\.confirm\(/)
  assert.match(menu, /function RetireDialog/)
  assert.match(menu, /isHired && !isWorkMode && \(/)
  assert.match(menu, /v2staff\.menu\.workNote/)
  assert.match(menu, /saveStaffLog\(staff\.id\)/)
  // 매뉴얼대로 일 시키기는 ⋯에서 빼고 입력칸 ＋ 메뉴에만 (12-16 2차)
  assert.doesNotMatch(menu, /onManual|v2staff\.menu\.manual/)
  assert.match(read('StaffPanel.tsx'), /openSlash\('manual'\)\)\}>\s*\{t\('v2staff\.plus\.manual'\)\}/)
})

test('통일 패널(ux10 10번 → 12-16): 탭은 늘 대화·결재·바뀐 파일 3개, 정보 탭 없음, 3열·고급 메뉴·폰 도구 머리 없음', () => {
  const panel = read('StaffPanel.tsx')
  assert.match(panel, /const TABS: readonly StaffPanelTab\[\] = \['work', 'approvals', 'changes'\]/)
  // 바뀐 파일 탭은 ReviewTab 그대로, 직원에게 맞추게 지시하면 대화 탭으로
  assert.match(panel, /<ReviewTab staff=\{staff\} onAsked=\{\(\) => setTab\('work'\)\}/)
  assert.doesNotMatch(panel, /<InfoTab[ >]|tab === 'info'|openInfo|StaffInfoView|StaffInfoPicker/)
  assert.doesNotMatch(panel, /NowAside|HIRED_TABS|QUICK_TABS|EXTERNAL_TABS|isToolsLook|v2staff\.tab\.advMenu|@max-\[439px\]/)
  assert.equal((panel.match(/<PlusIcon|<ComposerPlusMark /g) ?? []).length, 1) // 입력줄 ＋만 (머리 ＋는 12-16 2차에서 뺐고, 일 시키기 ＋는 12-16 3차부터 ⋯ 메뉴 안)
  assert.match(read('staffPanel/ExternalActions.tsx'), /staffPanel\.external\.bring/)
})

test('직원 정보 막힘 규칙: 빠른 대화·외부 직원은 설정 창 모든 칸, 바뀐 파일 탭은 빠른 대화만 막힘 + 외부 직원 AI 사용량 숨김 (추천안·대표 미확인)', async () => {
  const { staffInfoBlocked, staffInfoHidden, firstStaffInfoSection, staffChangesBlocked, STAFF_INFO_SECTIONS } = await import('../src/renderer/features/navGroups.ts')
  const hired = { kind: 'hired' }
  const quick = { kind: 'hired', isQuick: true }
  const external = { kind: 'external' }
  for (const s of STAFF_INFO_SECTIONS) {
    assert.equal(staffInfoBlocked(s, hired), null, s)
    assert.equal(staffInfoBlocked(s, quick), 'staffPanel.info.quickOnly', s)
    assert.equal(staffInfoBlocked(s, external), 'staffPanel.info.externalOnly', s)
  }
  assert.equal(firstStaffInfoSection(hired), 'basic')
  assert.equal(firstStaffInfoSection(external), null)
  assert.equal(firstStaffInfoSection(quick), null)
  // 예전 기록 칸 규칙 그대로: 외부 직원은 바뀐 파일을 쓰고, 빠른 대화 임시 직원만 막힘
  assert.equal(staffChangesBlocked(hired), null)
  assert.equal(staffChangesBlocked(external), null)
  assert.equal(staffChangesBlocked(quick), 'staffPanel.info.quickOnly')
  assert.equal(staffInfoHidden('usage', external), true)
  assert.equal(staffInfoHidden('usage', hired), false)
})

test('직원 정보 C안(12-16 2차): 정보는 직원 설정 창에서만, 칸 고르기는 창 머리, 진입점은 openStaffSettings만', () => {
  const panel = read('StaffPanel.tsx')
  const view = read('staffPanel/StaffInfoView.tsx')
  // 탭 줄은 대화·결재 막대 하나, 칸 고르기는 창 머리에만
  assert.equal((panel.match(/<Segmented/g) ?? []).length, 1)
  assert.match(view, /<StaffInfoPicker staff=\{staff\} section=\{section\} onSection=\{setSection\} \/>/)
  assert.match(view, /<StaffInfoView staff=\{staff\}/)
  // 입력칸 ＋ '일하는 방식 바꾸기'는 창의 일하는 방식 칸으로
  assert.match(panel, /openStaffSettings\(staff\.id, 'way'\)/)
  assert.doesNotMatch(panel, /WorkStyleCard|ModelSelect/)
  // 머리 이름·톱니 → 창 (2곳), 창은 App 한 곳에서만 그린다 (폰 셸도 같은 overlays)
  assert.equal((panel.match(/openStaffSettings\(staff\.id\)/g) ?? []).length, 2)
  const app = fs.readFileSync(new URL('../src/renderer/App.tsx', import.meta.url), 'utf8')
  assert.equal((app.match(/<StaffSettingsDialog \/>/g) ?? []).length, 1)
  // 사무실 요약 카드 · 직원 페이지 프로필(PC 행동 줄 · 폰 머리)도 같은 함수로 창만 연다 (패널을 열지 않는다)
  assert.match(fs.readFileSync(new URL('../src/renderer/map/OfficeStaffList.tsx', import.meta.url), 'utf8'), /openStaffSettings\(s\.id\)/)
  assert.equal((read('staffList/StaffProfile.tsx').match(/openStaffSettings\(staff\.id\)/g) ?? []).length, 2)
})

test('단체방 입력줄(ux10 8번): 전달 방식 단추는 받는 직원이 일하는 중일 때만, 예약은 ＋ 메뉴로', () => {
  const chat = read('ChatPage.tsx')
  assert.match(chat, /\{busy\.length > 0 && \(\s*<SendModeMenu/)
  assert.doesNotMatch(chat, /function ModeMenu/) // 따로 만든 판 대신 직원 패널과 같은 부품 (110절)
  assert.match(chat, /talk\.plus\.reserve/)
})

test("보내는 방식 단추(12-22): 비서 화면·⌘K도 같은 부품, '지금 끼어들기'도 '끝나면 보내기'와 같은 모양", () => {
  assert.match(read('secretary/SecretaryChat.tsx'), /\{!onSubmit && sendMode\.isBusy && <SecretarySendMode /)
  assert.match(read('secretary/QuickSecretary.tsx'), /sendMode\.isBusy \? <SecretarySendMode /)
  const modeMenu = read('../components/send-mode-menu.tsx')
  assert.doesNotMatch(modeMenu, /--wait/) // 고른 방식에 따라 색이 바뀌지 않는다
  assert.doesNotMatch(modeMenu, /buttonClassName\?/) // 화면마다 모양을 따로 넘기지 않는다
})

test('세로 폰(12-22): 보내는 방식 단추가 들어오면 글 칸이 윗줄을 다 쓴다 — 320 폭에서 31px까지 좁아졌다', () => {
  const css = read('../index.css')
  const start = css.indexOf("[data-layout='phone']:not([data-short]) .lgx-field:has(.send-mode) {")
  assert.ok(start >= 0) // PC(data-layout 없음)·가로로 돌린 폰(data-short)에는 걸리지 않는다
  const rule = css.slice(start, css.indexOf('\n}', start))
  assert.match(rule, /flex-wrap: wrap/)
  assert.match(rule, /:has\(\+ \.send-mode\) \{ order: -1; flex: 1 0 100%/)
  assert.match(read('../components/send-mode-menu.tsx'), /cn\('send-mode', className\)/)
  // 규칙은 '단추 바로 앞 = 글 칸'에 기댄다 — 사이에 다른 것이 끼면 깨진다
  assert.match(read('StaffPanel.tsx'), /<Textarea[^]*?\/>\s*\{isBusy && \(\s*<SendModeMenu/)
  assert.match(read('ChatPage.tsx'), /<MentionTextarea[^]*?\/>\s*\{\/\*[^]*?\*\/\}\s*\{busy\.length > 0 && \(\s*<SendModeMenu/)
  assert.match(read('secretary/SecretaryChat.tsx'), /<Textarea[^]*?\/>\s*\{!onSubmit && sendMode\.isBusy && <SecretarySendMode /)
})

test('입력칸 자리표시(91절 후속): 칸이 좁으면 글자 중간에서 자르지 않고 키 안내 → 이름 → 지시하기 순으로 줄인다', () => {
  const panel = read('StaffPanel.tsx')
  assert.match(panel, /useFitPlaceholder\(composerEl, \[\.\.\.new Set\(\[keyHintProps\(composerPhFull\)\.placeholder, composerPhFull, t\('v2staff\.composer\.phShort'\)\]\)\]\)/)
  assert.match(panel, /placeholder=\{isFirstLoading \? t\('v2staff\.loadingPh'\) : composerPh\}/)
  const kit = read('talkKit.tsx')
  assert.match(kit, /export function useFitPlaceholder\(/)
  assert.match(kit, /new ResizeObserver\(measure\)/)
})

test('상단 진하기 ③(12-10 대표 결정): 제목 알약·직원 패널 판·진행 띠는 입력칸과 같은 진하기, 판 안 글자는 굴절 유리 글자 규칙', () => {
  const css = read('../index.css')
  assert.match(css, /\.glass\.glass-btn:is\(\.lgs-plate, \.staff-plate\) \{ --lgx-cop: min\(1, calc\(var\(--lgx-opt\) \+ \.2\)\); \}/)
  assert.match(css, /\.lgx-field \{ --lgx-cop: min\(1, calc\(var\(--lgx-opt\) \+ \.2\)\); \}/)
  assert.match(css, /\.lg-plate\.lgx-plate \{\n  --lgx-cop: min\(1, calc\(var\(--lgx-opt\) \+ \.2\)\);/)
  assert.doesNotMatch(css, /--lgs-plate:|staff-plate \{ --foreground: inherit/)
  assert.match(read('ChatRoomAside.tsx'), /lg-plate lgx-plate rounded-2xl', !isCalm && '\[--lg-tint:color-mix\(in_srgb,var\(--wait-bg\)_35%,transparent\)\]'/)
})

test('⋯ 메뉴 움직임(12-16 3차): 다른 메뉴처럼 useExit로 열고 닫음 — PC는 mo-menu, 폰은 아래에서 올라오는 시트, 뒤 어둡게는 mo-overlay', () => {
  const menu = read('staffPanel/PanelMenu.tsx')
  assert.match(menu, /const exit = useExit\(isOpen, EXIT_MS\.sheet\)/)
  assert.match(menu, /\{exit\.isMounted && \(/)
  assert.doesNotMatch(menu, /\{isOpen && \(/)
  assert.match(menu, /data-state=\{exit\.state\} className="mo-overlay /)
  assert.match(menu, /data-phone-sheet\n\s*className=\{cn\('mo-menu origin-top-right data-\[state=closed\]:pointer-events-none /)
  const css = fs.readFileSync(new URL('../src/renderer/index.css', import.meta.url), 'utf8')
  assert.match(css, /html\[data-layout='phone'\] \.mo-menu\[data-phone-sheet\]\[data-state='open'\] \{ animation: mo-up-in /)
  assert.match(css, /html\[data-layout='phone'\] \.mo-menu\[data-phone-sheet\]\[data-state='closed'\] \{ animation: mo-up-out /)
})

test('직원 설정 창 머리(12-16 3차): ✕는 판 구석 대신 머리 줄 칸 고르기 옆 — 같은 높이, 공통 ✕는 숨기기만(시트 끌어 닫기용)', () => {
  const view = read('staffPanel/StaffInfoView.tsx')
  assert.match(view, /\[&>\[data-dialog-close\]\]:hidden/)
  assert.match(view, /<StaffInfoPicker staff=\{staff\} section=\{section\} onSection=\{setSection\} \/>\n\s*<DialogClose className="[^"]*size-9[^"]*phone:size-10">/)
  assert.match(view, /<DialogHeader className="flex-row items-center gap-3 px-\(--dlg-px\)">/)
  assert.match(view, /t\('common\.close'\)/)
  // hit-44 누르는 범위(::after absolute)가 판 전체를 덮지 않게 ✕ 자신이 기준(relative) — 빠지면 창 안 어디를 눌러도 닫힌다(12-16)
  assert.match(view, /<DialogClose className="[^"]*\bhit-44\b[^"]*\brelative\b[^"]*">/)
})
