// 직원 패널 2.0 (시안 report/a/staff-panel.js) — 소스 확인: 머리·탭·대화방 입력줄·결재 탭·⋯ 메뉴 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (p: string) => fs.readFileSync(new URL(`../src/renderer/features/${p}`, import.meta.url), 'utf8')

test('머리(12-16 2차): 미니 뷰·글자 크기·토큰/비용 줄이 없고, 버튼은 톱니·⋯·✕ — ＋(일 시키기) 없음', () => {
  const panel = read('StaffPanel.tsx')
  assert.doesNotMatch(panel, /LiveMiniView|logFont|staffPanel\.usage\.tokens|staffPanel\.font\./)
  assert.doesNotMatch(panel, /openNewTask|assignBlocked|v2staff\.assign/)
  assert.match(panel, /<SettingsIcon \/>/)
  assert.match(panel, /<PanelMenu\n/)
  assert.match(panel, /<XIcon \/>/)
  // 폰 누르는 범위: 톱니 바깥 5 · 맞붙는 쪽 3, ⋯는 반대 (간격 6 → 48)
  assert.match(panel, /<SettingsIcon \/>\n.*\n\s*<PhoneHit className="-right-\[3px\] -left-\[5px\]" \/>/)
  assert.match(panel, /hit=\{<PhoneHit className="-right-\[5px\] -left-\[3px\]" \/>\}/)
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
  assert.equal((panel.match(/<SendIcon[ />]/g) ?? []).length >= 1, true)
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

test('통일 패널(ux10 10번 → 12-16 2차): 탭은 늘 대화·결재 2개, 정보 탭 없음, 3열·고급 메뉴·폰 도구 머리 없음', () => {
  const panel = read('StaffPanel.tsx')
  assert.match(panel, /const TABS: readonly StaffPanelTab\[\] = \['work', 'approvals'\]/)
  assert.doesNotMatch(panel, /<InfoTab[ >]|tab === 'info'|openInfo|StaffInfoView|StaffInfoPicker/)
  assert.doesNotMatch(panel, /NowAside|HIRED_TABS|QUICK_TABS|EXTERNAL_TABS|isToolsLook|v2staff\.tab\.advMenu|@max-\[439px\]/)
  assert.equal((panel.match(/<PlusIcon \/>/g) ?? []).length, 1) // 입력줄 ＋만 (머리 ＋는 12-16 2차에서 뺐다)
  assert.match(read('staffPanel/ExternalActions.tsx'), /staffPanel\.external\.bring/)
})

test('직원 정보 C안 막힘 규칙: 빠른 대화는 모든 칸, 외부 직원은 기록 칸만 + 기록 칸의 AI 사용량 숨김 (추천안·대표 미확인)', async () => {
  const { staffInfoBlocked, staffInfoHidden, firstStaffInfoSection, STAFF_INFO_SECTIONS } = await import('../src/renderer/features/navGroups.ts')
  const hired = { kind: 'hired' }
  const quick = { kind: 'hired', isQuick: true }
  const external = { kind: 'external' }
  for (const s of STAFF_INFO_SECTIONS) {
    assert.equal(staffInfoBlocked(s, hired), null, s)
    assert.equal(staffInfoBlocked(s, quick), 'staffPanel.info.quickOnly', s)
    assert.equal(staffInfoBlocked(s, external), s === 'record' ? null : 'staffPanel.info.externalOnly', s)
  }
  assert.equal(firstStaffInfoSection(hired), 'basic')
  assert.equal(firstStaffInfoSection(external), 'record')
  assert.equal(firstStaffInfoSection(quick), null)
  assert.equal(staffInfoHidden('usage', external), true)
  assert.equal(staffInfoHidden('usage', hired), false)
  assert.equal(staffInfoHidden('changes', external), false)
})

test('직원 정보 C안(12-16 2차): 정보는 직원 설정 창에서만, 칸 고르기는 창 머리, 진입점은 openStaffSettings만', () => {
  const panel = read('StaffPanel.tsx')
  const view = read('staffPanel/StaffInfoView.tsx')
  // 탭 줄은 대화·결재 막대 하나, 칸 고르기는 창 머리에만
  assert.equal((panel.match(/<Segmented/g) ?? []).length, 1)
  assert.match(view, /<StaffInfoPicker staff=\{staff\} section=\{section\} onSection=\{setSection\} \/>/)
  assert.match(view, /<StaffInfoView\n/)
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
