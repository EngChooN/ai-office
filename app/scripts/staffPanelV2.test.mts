// 직원 패널 2.0 (시안 report/a/staff-panel.js) — 소스 확인: 머리·탭·대화방 입력줄·결재 탭·⋯ 메뉴 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const read = (p: string) => fs.readFileSync(new URL(`../src/renderer/features/${p}`, import.meta.url), 'utf8')

test('머리: 미니 뷰·글자 크기·토큰/비용 줄이 없고, [일 시키기]는 새 업무 창(담당 미리 채움)', () => {
  const panel = read('StaffPanel.tsx')
  assert.doesNotMatch(panel, /LiveMiniView|logFont|staffPanel\.usage\.tokens|staffPanel\.font\./)
  assert.match(panel, /openNewTask\(\{ assigneeId: staff\.id \}\)/)
  assert.match(panel, /<PanelMenu\n/)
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
})

test('통일 패널(ux10 10번): 탭은 늘 대화·결재·정보 3개, 소개·바뀐 파일·도구는 정보 탭 접이식, 3열·고급 메뉴·폰 도구 머리 없음, ＋는 늘 같은 자리', () => {
  const panel = read('StaffPanel.tsx')
  assert.match(panel, /const TABS: readonly StaffPanelTab\[\] = \['work', 'approvals', 'info'\]/)
  assert.match(panel, /<InfoTab /)
  assert.doesNotMatch(panel, /NowAside|HIRED_TABS|QUICK_TABS|EXTERNAL_TABS|isToolsLook|v2staff\.tab\.advMenu|@max-\[439px\]/)
  assert.equal((panel.match(/<PlusIcon \/>/g) ?? []).length, 2) // 머리 ＋ · 입력줄 ＋
  assert.match(panel, /disabled=\{Boolean\(assignBlocked\)\}/)
  assert.match(read('staffPanel/ExternalActions.tsx'), /staffPanel\.external\.bring/)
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
