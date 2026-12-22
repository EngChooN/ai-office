// 모바일 빌드 진입 준비: window.office를 원격 어댑터로 채우고, 셸 메시지(연결·뒤로 가기·resync)를 화면 상태에 잇는다
// main.tsx보다 먼저 실행돼야 한다 (mobile/main.tsx가 이 파일을 먼저 import)

import { loadChatHistory, useOffice } from '@/store'
import { isPhoneLayout } from '@/layout/useLayout'
import { createLayoutTracker, isTightHeight, setLayoutState } from '@/layout/layoutState'
import { createBridge, type BridgeNotice } from './bridge'
import { createRemoteOffice, SCREEN_CAPABILITIES } from './remoteOffice'
import { setPreviewArtifact } from '@/lib/artifactPreview'
import { useMobileUi } from './ui'
import { runPhoneBack } from './backStack'
import { tellResync } from '@/lib/resync'
import { t } from '@shared/i18n'
import { hadOwnerAtBoot } from '@/lib/webOwner'
import { bootPhoneIntro, isPhoneIntroPending, markPhoneIntroSeen } from '@/lib/phoneIntro'
import { openWays } from '@/features/waysStore'

const port = window.OfficeBridge
if (!port) {
  // 휴대폰 앱 밖(일반 브라우저)에서 열면 PC와 이어질 길이 없다
  document.body.textContent = t('mobile.appOnly')
  throw new Error('OfficeBridge가 없어요')
}

const bridge = createBridge(port)
const session = createRemoteOffice(bridge, {
  enterPath: (kind) => useMobileUi.getState().requestPath(kind),
  notice: (text) => useMobileUi.getState().showNotice(text),
  // 셸이 onJsConfirm으로 네이티브 확인창을 띄운다 (android-bridge.md 4절)
  confirm: (message) => window.confirm(message),
  shouldDeliverFocus: () => !isPhoneLayout(),
  // 이벤트 스트림이 hello보다 먼저 열려 첫 스냅샷이 Lv.10으로 줄어 왔을 수 있다 → 새 PC로 확인되면 다시 읽어 덮어쓴다
  pcChecked: (isoOffice) => {
    useMobileUi.setState({ isPcOutdated: !isoOffice })
    if (isoOffice) void window.office.snapshot().then(useOffice.getState().setSnapshot)
  },
})
window.office = session.office
setPreviewArtifact(session.previewArtifact)
document.documentElement.dataset.shell = 'mobile'

// 놓친 이벤트: 스냅샷·단체방·최근 기록을 다시 읽는다
session.onResync(() => {
  tellResync()
  const { setSnapshot, liveLogs } = useOffice.getState()
  void window.office.snapshot().then(setSnapshot)
  loadChatHistory()
  const since = liveLogs.at(-1)?.ts ?? Date.now() - 60 * 60_000
  void window.office.timeline(since).then((logs) => {
    const seen = new Set(useOffice.getState().liveLogs.map((l) => l.id))
    const fresh = logs.filter((l) => !seen.has(l.id))
    if (fresh.length) useOffice.setState((s) => ({ liveLogs: [...s.liveLogs, ...fresh].sort((a, b) => a.ts - b.ts).slice(-500) }))
  })
})

// 휴대폰 '연결 직후 한 장' (기획 11-4): 새 폰인지 켤 때 가린다 — 쓰던 폰은 본 것으로 넣어 새로 뜨지 않는다
try {
  bootPhoneIntro(localStorage, hadOwnerAtBoot)
} catch {
  /* 저장소를 못 쓰면 한 장 없이 그대로 */
}

/** 처음 연결된 순간(wasOpen 거짓→참) 새 폰이면 첫 스냅샷이 들어온 뒤 한 장을 띄운다. 띄우는 순간 본 것으로 적는다 */
function openPhoneIntroOnce() {
  try {
    if (!isPhoneIntroPending(localStorage)) return
  } catch {
    return
  }
  const show = () => {
    try {
      markPhoneIntroSeen(localStorage)
    } catch {
      /* 못 적어도 이번엔 띄운다 */
    }
    openWays('phone')
  }
  if (useOffice.getState().isLoaded) return show()
  const off = useOffice.subscribe((st) => {
    if (!st.isLoaded) return
    off()
    show()
  })
}

bridge.on((msg) => {
  if (msg.type === 'event') useMobileUi.setState({ lastEventAt: Date.now(), lastSyncAt: Date.now(), isSyncFailed: false })
  if (msg.type === 'quiet') useMobileUi.setState({ quiet: { isOn: msg.on, startMin: msg.start, endMin: msg.end } })
  if (msg.type === 'connection') {
    const s = useMobileUi.getState()
    const isBack = msg.state === 'open' && s.wasOpen && s.connection !== 'open'
    const isFirstOpen = msg.state === 'open' && !s.wasOpen
    useMobileUi.setState({ connection: msg.state, wasOpen: s.wasOpen || msg.state === 'open', ...(isBack ? { reconnectedAt: Date.now() } : {}), ...(msg.state === 'open' ? { lastSyncAt: Date.now(), isSyncFailed: false } : {}) })
    if (isBack) tellResync()
    if (isFirstOpen) openPhoneIntroOnce()
  }
  if (msg.type === 'back') bridge.notify({ type: 'backResult', handled: handleBack() })
})

/** 안드로이드 뒤로 가기: 열린 대화상자·시트 → 직원 패널 → 화면 안 한 단계(결과 상세 → 목록, backStack) → 직전 탭. 닫을 게 없으면 false (셸이 앱을 뒤로 보낸다) */
export function handleBack(): boolean {
  // 대화상자·아래 시트(더보기·경로 입력 포함)는 모두 Radix Dialog — Esc와 같은 길로 닫는다
  const dialogs = document.querySelectorAll('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')
  const top = dialogs[dialogs.length - 1]
  if (top) {
    top.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    return true
  }
  const office = useOffice.getState()
  if (office.selectedId) {
    office.select(null)
    return true
  }
  if (runPhoneBack()) return true
  const { history } = useMobileUi.getState()
  const prev = history.at(-1)
  if (!prev) return false
  isGoingBack = true
  useMobileUi.setState({ history: history.slice(0, -1) })
  office.setView(prev)
  isGoingBack = false
  return true
}

// 화면을 옮길 때마다 지난 화면을 기록한다 (뒤로 가기로 돌아갈 때는 기록하지 않는다)
let isGoingBack = false
const HISTORY_MAX = 20
useOffice.subscribe((s, prev) => {
  if (s.view === prev.view || isGoingBack) return
  useMobileUi.setState((u) => ({ history: [...u.history.filter((v) => v !== prev.view), prev.view].slice(-HISTORY_MAX) }))
})

// 폰·태블릿 배치와 키보드: 판정은 layoutState.ts (키보드를 뺀 높이로 — 입력 중에 배치가 바뀌어 입력칸이 다시 만들어지지 않게)
// 결과는 <html data-layout="phone" data-short data-split data-slim>(CSS phone:·short:·split:·side:·slim:)와 useLayout(틀 고르기)이 같이 본다
const tracker = createLayoutTracker({ width: window.innerWidth, height: window.innerHeight })
let ime = 0
const isTyping = () => {
  const el = document.activeElement
  return el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'file', 'range', 'color', 'submit', 'reset'].includes(el.type)) || (el as HTMLElement | null)?.isContentEditable === true
}
const applyLayout = () => {
  const next = tracker.update({ width: window.innerWidth, height: window.innerHeight, ime, isTyping: isTyping() })
  const root = document.documentElement
  if (next.isPhone) root.dataset.layout = 'phone'
  else delete root.dataset.layout
  if (next.isShort) root.dataset.short = ''
  else delete root.dataset.short
  if (next.isSplit) root.dataset.split = ''
  else delete root.dataset.split
  if (next.isSlim) root.dataset.slim = ''
  else delete root.dataset.slim
  if (next.isKeyboardOpen) root.dataset.keyboard = ''
  else delete root.dataset.keyboard
  if (isTightHeight(next, window.innerHeight, ime)) root.dataset.tight = ''
  else delete root.dataset.tight
  // 작은 폰은 키보드가 열리면 대화 입력칸이 낮아진다 (StaffPanel·SecretaryChat max-h) — 글 끝에 커서가 있으면 쓰던 마지막 줄이 계속 보이게
  const el = document.activeElement
  if ('tight' in root.dataset && el instanceof HTMLTextAreaElement && el.closest('.lgx-field') && el.selectionEnd === el.value.length) el.scrollTop = el.scrollHeight
  setLayoutState(next)
  if (next.isKeyboardOpen !== useMobileUi.getState().isKeyboardOpen) useMobileUi.setState({ isKeyboardOpen: next.isKeyboardOpen })
}
applyLayout()
window.addEventListener('resize', applyLayout)
// 포커스가 옮겨진 뒤 키보드가 올라오고 내려가는 시간을 기다린다
document.addEventListener('focusin', () => setTimeout(applyLayout, 300))
document.addEventListener('focusout', () => setTimeout(applyLayout, 100))
bridge.on((msg) => {
  if (msg.type !== 'insets') return
  // 셸도 <html>에 같은 --ime를 넣어 주지만, 메시지만 와도 되도록 여기서도 맞춘다
  ime = msg.ime
  document.documentElement.style.setProperty('--ime', `${msg.ime}px`)
  applyLayout()
})
// 시트 안 입력칸은 키보드에 가리지 않게 보이는 곳으로 (아래에 붙은 입력칸은 이미 키보드 위에 있다).
// 입력칸이 없고 스크롤 자리를 스스로 맞추는 창(data-own-scroll)은 뺀다 — 열자마자 내리면 0.35초 뒤 제목으로 되돌아갔다
document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement
  if (el.closest('[role="dialog"]') && !el.closest('[data-own-scroll]')) setTimeout(() => el.scrollIntoView({ block: 'nearest' }), 350)
})

// features:['ime'] = 키보드는 화면이 --ime로 비킨다 → 셸은 WebView 크기를 줄이지 않는다 (android-bridge.md "키보드")
// 'pc-chip' = 위 제목 줄 왼쪽에 폰 앱이 PC 칩을 얹는다 → 셸이 --pc-chip(칩 오른쪽 끝, px)·data-pcchip를 <html>에 넣고, 제목 줄은 그만큼 비킨다 (index.css .pc-header)
// 'iso-office' = 회사 레벨 11 이상을 그릴 수 있다 → 셸이 /v2/call·/v2/events 헤더 X-Office-Capabilities로 PC에 알린다 (없으면 PC가 Lv.10으로 줄여 보냄)
bridge.notify({ type: 'ready', features: ['ime', 'pc-chip', ...SCREEN_CAPABILITIES] })

// 칩을 얹어도 되는지와 자리(114절):
//  - 태블릿(PC 배치): 창 맨 윗줄 왼쪽 칸([data-pc-chip-slot="start"], App DesktopShell)이 가려지지 않고 보이면 그 칸 왼쪽 끝에(pad:true — 칸 폭 180이라 앱이 이름까지 그린다, 12-16). 비킬 제목 줄(.pc-header)은 태블릿에 없다
//  - 폰: 칩이 올라갈 점(왼쪽 위)에 실제로 제목 줄(.pc-header)이 보일 때만 — 제목 줄 세로 가운데, 제목 글자와 같은 왼쪽 16에.
//    직원 패널·팝업·대화방 연결 안내(제목 위)·가로/낮은 창에서 제목 줄이 숨은 경우는 그 점이 다른 요소라 false → 앱이 예전 별도 PC 줄로 돌린다
let lastChip = ''
let chipFrame = 0
// dark = 이 화면의 라이트/다크(<html data-mode>). 칩은 셸이 그려 폰 시스템 테마를 따랐다 → 폰 다크·앱 라이트면 흰 글자가 밝은 제목 줄에 묻혔다(12-21). 셸은 이 값으로 칩 색을 고른다
function chipNotice(): Extract<BridgeNotice, { type: 'chip' }> {
  const dark = document.documentElement.dataset.mode === 'dark'
  const slot = document.querySelector<HTMLElement>('[data-pc-chip-slot]')
  if (slot) {
    const r = slot.getBoundingClientRect()
    const isSeen = r.width > 0 && !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-pc-chip-slot]')
    // data-pc-chip-slot="start"(태블릿 맨 윗줄 왼쪽)는 칸 왼쪽 끝에 붙여 그린다(pad) — 아니면 칸 가운데(옛 레일 칸)
    const isStart = slot.dataset.pcChipSlot === 'start'
    return isSeen ? { type: 'chip', show: true, x: Math.round(r.left), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), pad: isStart, dark } : { type: 'chip', show: false }
  }
  const head = document.elementFromPoint(16, 24)?.closest<HTMLElement>('.pc-header')
  const r = head?.getBoundingClientRect()
  if (!r || r.top > 2) return { type: 'chip', show: false }
  return { type: 'chip', show: true, x: 16, y: Math.round(r.top + r.height / 2), w: Math.round(Math.min(220, r.width * 0.3)), pad: true, dark }
}
function reportChip(): void {
  chipFrame = 0
  const notice = chipNotice()
  const key = JSON.stringify(notice)
  if (key === lastChip) return
  lastChip = key
  bridge.notify(notice)
}
const scheduleChip = () => {
  if (!chipFrame) chipFrame = requestAnimationFrame(reportChip)
}
new MutationObserver(scheduleChip).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'data-state', 'hidden', 'data-mode'] })
window.addEventListener('resize', scheduleChip)
// 앱이 화면을 다시 읽으면 ready를 다시 보낸다 → 상태도 다시 알린다
scheduleChip()
