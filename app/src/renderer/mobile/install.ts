// 모바일 빌드 진입 준비: window.office를 원격 어댑터로 채우고, 셸 메시지(연결·뒤로 가기·resync)를 화면 상태에 잇는다
// main.tsx보다 먼저 실행돼야 한다 (mobile/main.tsx가 이 파일을 먼저 import)

import { loadChatHistory, useOffice } from '@/store'
import { isPhoneLayout } from '@/layout/useLayout'
import { createLayoutTracker, isTightHeight, setLayoutState } from '@/layout/layoutState'
import { createBridge, type BridgeNotice } from './bridge'
import { createRemoteOffice, SCREEN_CAPABILITIES } from './remoteOffice'
import { createRemoteBrowser } from './remoteBrowser'
import { copyText } from '@/lib/copyText'
import { setPreviewArtifact } from '@/lib/artifactPreview'
import { useMobileUi } from './ui'
import { flushSync } from 'react-dom'
import { closeTopLayer } from './backStack'
import { goPrevView, trackViews } from './viewHistory'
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
// 직원·방 브라우저 보기·조작
const browser = createRemoteBrowser(bridge, { notice: (text) => useMobileUi.getState().showNotice(text), copyText })
window.officeBrowser = browser.api
document.addEventListener('visibilitychange', () => browser.setShown(!document.hidden))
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

/** 안드로이드 뒤로 가기: 열린 것 중 맨 위 하나만 닫고(backStack 명부), 없으면 지난 화면으로. 홈이라 갈 곳이 없으면 false (셸이 앱을 내린다).
 *  flushSync: 닫힌 결과를 바로 그려 명부에서 뺀다 — 빠르게 두 번 누르면 두 번째가 그다음 것을 닫게 */
export function handleBack(): boolean {
  const result = flushSync(closeTopLayer)
  return result === 'none' ? goPrevView() : result === 'closed'
}

trackViews()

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
  // 작은 폰은 키보드가 열리면 대화 입력칸이 낮아진다 (index.css .send-mode) — 글 끝에 커서가 있으면 쓰던 마지막 줄이 계속 보이게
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
// 'pc-chip' = 위 제목 줄 왼쪽에 폰 앱이 PC 칩을 얹는다 → 셸이 --pc-chip(칩 오른쪽 끝, px)·data-pcchip를 <html>에 넣고, 제목 밑 줄의 자율 표시가 그만큼 비킨다 (features/PcLine)
// 'iso-office' = 회사 레벨 11 이상을 그릴 수 있다 → 셸이 /v2/call·/v2/events 헤더 X-Office-Capabilities로 PC에 알린다 (없으면 PC가 Lv.10으로 줄여 보냄)
bridge.notify({ type: 'ready', features: ['ime', 'pc-chip', ...SCREEN_CAPABILITIES] })

// 칩을 얹어도 되는지와 자리(114절):
//  - 태블릿(PC 배치): 창 맨 윗줄 왼쪽 칸([data-pc-chip-slot="start"], App DesktopShell)이 가려지지 않고 보이면 그 칸 왼쪽 끝에(pad:true — 칸 폭 180이라 앱이 이름까지 그린다, 12-16). 비킬 제목 줄(.pc-header)은 태블릿에 없다
//  - 폰: 제목 밑 줄·사무실 알약(features/PcLine)의 왼쪽 끝에 (2027-01-02, 제목 앞에 두면 ‹가 밀렸다). 창·패널이 덮거나 방 안처럼 제목 줄이 숨으면 false
let lastChip = ''
let chipFrame = 0
// dark = 이 화면의 라이트/다크(<html data-mode>). 칩은 셸이 그려 폰 시스템 테마를 따랐다 → 폰 다크·앱 라이트면 흰 글자가 밝은 제목 줄에 묻혔다(12-21). 셸은 이 값으로 칩 색을 고른다
function chipNotice(): Extract<BridgeNotice, { type: 'chip' }> {
  const dark = document.documentElement.dataset.mode === 'dark'
  const slot = [...document.querySelectorAll<HTMLElement>('[data-pc-chip-slot]')].find((q) => q.getBoundingClientRect().width > 0)
  if (!slot) return { type: 'chip', show: false }
  const r = slot.getBoundingClientRect()
  // 옆에 함께 놓이는 것(자율 표시)과 알약 안 여백은 칩이 쓸 폭에서 뺀다
  const x = Math.round(r.left + Number(slot.dataset.pcChipInset ?? 0))
  const w = Math.min(220, Math.round(r.right - x - Number(slot.dataset.pcChipReserve ?? 0)))
  const isSeen = !!document.elementFromPoint(x + 8, r.top + r.height / 2)?.closest('[data-pc-chip-slot]')
  if (!isSeen || w <= 0) return { type: 'chip', show: false }
  return { type: 'chip', show: true, x, y: Math.round(r.top + r.height / 2), w, pad: true, dark }
}
function reportChip(): void {
  chipFrame = 0
  const notice = chipNotice()
  const key = JSON.stringify(notice)
  if (key === lastChip) return
  lastChip = key
  // 제목 밑 줄(PcLine)이 칩 폭을 셈한다: 오른쪽 끝(--pc-chip, 셸이 넣음) − 왼쪽 끝(--pc-chip-x). 칩이 사라질 때는 마지막 값을 남긴다
  const { style } = document.documentElement
  if (notice.show) style.setProperty('--pc-chip-x', `${notice.x}px`)
  else if (style.getPropertyValue('--pc-chip')) style.setProperty('--pc-chip-last', style.getPropertyValue('--pc-chip'))
  bridge.notify(notice)
}
const scheduleChip = () => {
  if (!chipFrame) chipFrame = requestAnimationFrame(reportChip)
}
// 3D 사무실 이름표는 직원을 따라 매번 움직인다 — 그때마다 칩 자리를 다시 재면 화면이 끊긴다. 칩 자리와 상관없으니 넘긴다
const isTagMove = (m: MutationRecord) => m.target instanceof Element && !!m.target.closest('[data-tag-layer]')
new MutationObserver((list) => {
  if (!list.every(isTagMove)) scheduleChip()
}).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'data-state', 'hidden', 'data-mode'] })
window.addEventListener('resize', scheduleChip)
// 앱이 화면을 다시 읽으면 ready를 다시 보낸다 → 상태도 다시 알린다
scheduleChip()
