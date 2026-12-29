import './squirrelEvents' // Squirrel 설치·업데이트·제거 실행이면 바로가기만 처리하고 종료 — 다른 모듈보다 먼저 평가돼야 한다
import os from 'node:os'
import { acquireDataLock, quitForDataLock } from './dataLock'
import { cancelClaudeLogin } from './ai/claudeLogin'
import { cancelCodexLogin } from './ai/codexLogin'
import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, Notification, powerSaveBlocker, safeStorage } from 'electron'
import { KeepAwake } from './keepAwake'
import path from 'node:path'
import { artifactFileFor, serveArtifacts } from './artifacts'
import { migrateCustomMcpSecrets } from './equipment'
import { sweepImportTmp } from './skillImport'
import { cleanupLegacyPeer, closeDb, loadRemoteConfig, openDb, peerStore, saveRemoteConfig } from './db'
import { attachmentById, attachmentsRoot, registerAttachmentScheme, removeAttachment, saveUpload, serveAttachments } from './attachments'
import { Office } from './office'
import { registerBrowserView } from './browserView'
import type { PhoneRelay } from './browserLive/phoneRelay'
import { OfficeTray } from './tray'
import { quickTaskDialog, stopAllDialog, stopAllResult, updateDialog } from './desktopText'
import { PetWindows } from './petWindow'
import { createPetSource } from './petSource'
import { openLinksInBrowser } from './externalLinks'
import { registerMessageLinks } from './messageLinks'
import { isPetPlatform } from './petPlatform'
import { petOpenFocus } from '../shared/deskPet'
import { createOfficeHandlers, type OfficeHandlers } from './officeHandlers'
import { runAsRemote } from './remoteContext'
import { restrictRemoteArgs } from './remoteGuard'
import { IS_WINDOWS } from './platform'
import { RemoteService } from './remote/service.ts'
import { loadPairingCode, loadRemoteKeys, savePairingCode, saveRemoteKeys } from './remote/keystore.ts'
import * as upnp from './remote/upnp.ts'
import { ViewAsk } from './remote/viewAsk.ts'
import { PeerManager } from './peer/peerManager'
import { fileTokenVault } from './peer/peerRegistry'
import { createOpenStream, createPairTransport, createPeerHttp } from './peer/peerTransport'
import { Secretary } from './secretary'
import { PLAN_FOCUS_PREFIX, SECRETARY_FOCUS, VIEW_FOCUS_PREFIX } from '../shared/types'
import { t } from '../shared/i18n/index.ts'
import { ipcErrorText } from '../shared/ipcError'
import { isInvalidArgs } from '../shared/errors'
import { registerUpdates, type UpdateChecker } from './updates'
import { registerPack } from './staffPack'
import { registerSceneExport } from './sceneExport'
import { startedHidden, syncLoginItem } from './loginItem'
import { startLocalMcp, stopLocalMcp } from './mcp/localMcp'
import { configureAi } from './ai'
import { codexBinaryPath } from './ai/codex'
import { refreshCodexAssets } from './ai/codexAssets'
import { lastProviderStatus, providerStatus } from './setup'
import { effectiveMode, MAC_TRAFFIC_LIGHTS, WINDOW_BG, type UiMode, type UiSkin } from '../shared/uiTheme'
import { errorLog } from './errorLog'
import { createWorkspaces, type Workspaces } from './workspace/index.ts'

registerAttachmentScheme()
// 최근 오류 기록 (피드백에 붙인다): 지켜보기만 하고 원래 처리(오류 창·경고)는 바꾸지 않는다
process.on('uncaughtExceptionMonitor', (err) => errorLog.record('main', err))
process.on('unhandledRejection', (reason) => {
  console.error('[main] 처리되지 않은 오류:', reason)
  errorLog.record('main', reason)
})
app.on('render-process-gone', (_e, _wc, d) => errorLog.record('renderer', `render process gone: ${d.reason} (exit ${d.exitCode})`))
const office = new Office()
let win: BrowserWindow | null = null

// 원격 접속(휴대폰): 기본 꺼짐. 설정에서 켤 때만 HTTPS 포트를 연다 (DB를 연 뒤에 만든다)
let remote: RemoteService | null = null
// 휴대폰에서 브라우저 보기·조작 (직원 세션보다 먼저 만든다)
let phoneBrowser: PhoneRelay | null = null
/** 폰 연결이 켜진 동안만 PC가 잠들지 않게 (설정 isKeepAwakeOn) */
const keepAwake = new KeepAwake(powerSaveBlocker)
const syncKeepAwake = () => {
  if (office) keepAwake.sync(office.snapshot().settings.isKeepAwakeOn === true, remote?.status() ?? null)
}
// PC 화면(IPC)과 원격 v2가 같은 처리 함수 표를 쓴다
let handlers: OfficeHandlers | null = null
// 비서: 처리 함수 표로 카드 단계를 실행하고, 자동결재 중 직원 질문에 대신 답한다 (DB를 연 뒤에 만든다)
let secretary: Secretary | null = null
// 업데이트 확인: 켤 때 한 번 + 6시간마다 (DB를 연 뒤에 만든다 — 건너뛴 버전을 읽는다)
let updates: UpdateChecker | null = null
// 다른 PC 연결 (docs/specs/multi-pc-protocol.md): A컴 쪽 짝짓기·연결 유지(peerManager) — DB를 연 뒤에 만든다
let peerManager: PeerManager | null = null
// 워크스페이스(다른 PC 화면 보기): PC마다 원격 창 1개 — 이 PC 창·통로와 분리 (main/workspace)
let workspaces: Workspaces | null = null
function createPeer() {
  const crypt = safeStorage.isEncryptionAvailable() ? { encrypt: (s: string) => safeStorage.encryptString(s), decrypt: (b: Buffer) => safeStorage.decryptString(b) } : undefined
  peerManager = new PeerManager({
    store: peerStore(),
    vault: fileTokenVault(path.join(app.getPath('userData'), 'peers'), crypt),
    office: office.peerPort(),
    net: { pair: createPairTransport, http: (p, token) => createPeerHttp(p, token), stream: (p, token) => createOpenStream(p, token) },
  })
}
const peerApi = () => {
  if (!peerManager) throw new Error('peer not ready')
  return peerManager
}
function createRemote() {
  return new RemoteService({
    office: office.remotePort(),
    peer: { ownName: () => os.hostname().replace(/\.local$/, '') || 'Mac', onViewRequest: (slot) => viewAsk.request(slot) },
    serverVersion: app.getVersion(),
    // 새 휴대폰은 PC 앞에서 허락해야 처음 연결된다 + QR 5분 만료
    phoneApproval: true,
    loadConfig: loadRemoteConfig,
    saveConfig: saveRemoteConfig,
    loadKeys: loadRemoteKeys,
    saveKeys: saveRemoteKeys,
    loadPairing: loadPairingCode,
    savePairing: savePairingCode,
    alert: (title, body) => new Notification({ title, body }).show(),
    changed: () => {
      if (remote) win?.webContents.send('office:onRemoteStatus', remote.status())
      syncKeepAwake()
      tray.refresh()
    },
    upnp: { find: upnp.findGateway, add: upnp.addPortMapping, remove: upnp.deletePortMapping, external: upnp.externalAddress },
    v2: {
      // 원격 표시(📱 원격)를 단 채로 PC 화면과 같은 처리 함수를 부른다
      call: (method, args) => runAsRemote(() => (handlers![method] as (...a: unknown[]) => unknown)(...args)),
      restrict: (method, args) => restrictRemoteArgs(method, args, { defaultCwd: office.snapshot().settings.defaultCwd ?? '' }),
      attachment: attachmentById,
      attachmentsRoot,
      saveUpload,
      artifactFile: artifactFileFor,
      browser: (deviceId, method, args, isPeer) => runAsRemote(() => phoneBrowser?.call(deviceId, method, args, isPeer)),
    },
  })
}
/** 짝지은 다른 PC가 이 PC 화면 보기를 요청했다 — 이 PC 앞의 사람에게 묻고 결과를 열쇠에 적는다 (닫으면 거절).
 *  연결 안내 창이 열려 있으면(peerHoldViewAsk) 상자 대신 창 안에서 묻는다 */
const viewAsk = new ViewAsk({
  isPending: (slotId) => remote?.isPeerViewPending(slotId) ?? false,
  // 창을 놓쳤을 때를 위한 같은 내용의 알림 (시안 desktop peer-view)
  notify: (slot) => new Notification({ title: t('peer.view.askTitle', { name: slot.label || 'PC' }), body: t('peer.view.notifyBody') }).show(),
  ask: async (slot) => {
    const name = slot.label || 'PC'
    // 맥은 첫 버튼이 오른쪽 — [거절] [허락] 순으로 보이고, 기본(Enter·닫기)은 거절
    const options = { type: 'question' as const, buttons: [t('peer.view.allow'), t('peer.view.deny')], defaultId: 1, cancelId: 1, message: t('peer.view.askTitle', { name }), detail: t('peer.view.askDetail', { name }) }
    // 숨기거나 내린 창에 붙이면 허락 창도 함께 안 보인다 — 창이 보일 때만 붙이고, 아니면 단독 창으로 띄운다
    const parent = win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() ? win : null
    const r = parent ? await dialog.showMessageBox(parent, options) : await dialog.showMessageBox(options)
    return r.response === 0
  },
  decide: (slotId, isAllowed) => void remote?.setPeerView(slotId, isAllowed),
})
const remoteApi = () => {
  if (!remote) throw new Error('remote not ready')
  return remote
}
/** 앱 창 화면이 onFocus를 들을 준비가 됐는지 (window:ready) — 그 전에 온 focus는 pendingFocus에 두었다가 준비되면 보낸다 */
let isWinReady = false
let pendingFocus: string | null = null

/** 앱 창을 띄우고(없으면 만들고) focus가 있으면 그 직원·비서·화면을 연다 — 새로 연 창은 화면이 준비된 뒤에 보낸다 */
function showWindow(focus?: string) {
  if (!win) createWindow()
  if (win?.isMinimized()) win.restore()
  win?.show()
  win?.focus()
  // 보던 원격 창이 있으면 숨기고 이 PC로 돌아온 것으로 친다 (트레이·알림·바탕화면 비서로 열 때 두 창이 겹치지 않게)
  workspaces?.localShown()
  if (!focus) return
  if (isWinReady) win?.webContents.send('office:onFocus', focus)
  else pendingFocus = focus
}

/** 메뉴에서 완전 자율을 켜고 끈다 — 저장 실패 같은 일이 생기면 알림으로 알린다 */
function setAutoFullFromTray(isFull: boolean) {
  try {
    office.setAutoFull(isFull)
  } catch (e) {
    console.error('[tray] setAutoFull', e)
    new Notification({ title: t('tray.autoErrorTitle'), body: t('tray.autoErrorBody') }).show()
  }
}

const tray = new OfficeTray(
  {
    open: (staffId) => {
      showWindow(staffId)
      if (staffId) remote?.publish('focus', staffId)
    },
    openView: (view) => showWindow(VIEW_FOCUS_PREFIX + view),
    // 설치가 바로 시작되므로 한 번 확인한 뒤에만 업데이트한다
    installUpdate: () => {
      const version = updates?.status().latest?.version
      if (!version) return
      const text = updateDialog(version, app.getVersion(), office.snapshot(), Boolean(remote?.status().isEnabled))
      void dialog
        .showMessageBox({ type: 'question', buttons: [t('dialog.later'), t('dialog.updateNow')], defaultId: 0, cancelId: 0, message: text.message, detail: text.detail })
        .then(({ response }) => {
          if (response === 1) void updates?.installNow()
        })
    },
    // 막힌 결재(받는 사람 미확인·생략 있음)의 허락은 던져진다 — 결재는 대기로 남고, 호출부(trayMenu safeDecide)가 잡아 사무실을 연다
    decide: (approvalId, allow) => {
      office.decide(approvalId, allow)
    },
    setAutoFull: (isFull) => setAutoFullFromTray(isFull),
    // '완전 자율 켜기…': 위험한 작업도 모두 승인되므로 항상 한 번 확인한다 (취소가 기본)
    askAutoFull: () => {
      void dialog
        .showMessageBox({ type: 'warning', buttons: [t('dialog.cancel'), t('dialog.autoFullNow')], defaultId: 0, cancelId: 0, message: t('dialog.autoFullAsk'), detail: t('dialog.autoFullWarn') })
        .then(({ response }) => {
          if (response === 1) setAutoFullFromTray(true)
        })
    },
    // 모든 일이 끊기고 자동결재도 꺼지므로 항상 한 번 확인한다 (취소가 기본)
    stopAll: () => {
      const text = stopAllDialog(office.snapshot())
      void dialog
        .showMessageBox({ type: 'warning', buttons: [t('dialog.cancel'), t('dialog.stopAllNow')], defaultId: 0, cancelId: 0, message: text.message, detail: text.detail })
        .then(({ response }) => {
          if (response !== 1) return
          const { stopped, autoWasOn } = office.stopAllWork()
          // 비상 정지는 자동결재도 함께 끈다 (M4) — 알림에 그 사실을 알린다
          new Notification(stopAllResult(stopped, autoWasOn)).show()
        })
    },
    // 메뉴에서는 글을 받을 수 없어 클립보드 글로 만든다 (첫 줄 = 제목, 나머지 = 내용). 그대로 만들지 않고 확인 창을 띄운다 (M5)
    quickTask: async () => {
      const q = quickTaskDialog(await clipboard.readText())
      if (!q) return void new Notification({ title: t('notify.addTaskTitle'), body: t('notify.copyFirst') }).show()
      const { title, detail } = q
      const { response } = await dialog.showMessageBox({
        type: 'question',
        buttons: [t('dialog.add'), t('dialog.cancel')],
        defaultId: 0,
        cancelId: 1,
        message: q.message,
        detail: q.dialogDetail,
      })
      if (response !== 0) return
      office.createTask({ title, detail, teamId: null })
      // 알림에는 내용을 넣지 않는다 (비밀번호·키가 클립보드에 있을 수 있음)
      new Notification({ title: t('notify.addTaskTitle'), body: t('notify.taskAdded') }).show()
    },
    setRemoteEnabled: (isOn) => {
      if (!isOn) return void remote?.disable()
      // 메뉴에서 바로 켜기 전에 한 번 확인 (설정의 안내를 건너뛰므로, L3)
      void dialog
        .showMessageBox({
          type: 'warning',
          buttons: [t('dialog.remoteOn'), t('dialog.cancel')],
          defaultId: 1,
          cancelId: 1,
          message: t('dialog.remoteAsk'),
          detail: t('dialog.remoteWarn'),
        })
        .then(({ response }) => {
          if (response === 0) void remote?.enable()
        })
    },
    // 메뉴바 "비서에게 말하기": 창을 띄우고 빠른 창(⌘K)을 연다
    talkToSecretary: () => showWindow(SECRETARY_FOCUS),
    // 숨겼거나 엉뚱한 곳에 있는 바탕화면 비서를 다시 불러온다 (맥·윈도우)
    summonDeskPet: isPetPlatform(process.platform) ? () => pet.summon() : undefined,
    setDeskPetOn: isPetPlatform(process.platform) ? (isOn) => office.updateSettings({ isDeskPetOn: isOn }) : undefined,
  },
  () => {
    const r = remote?.status()
    const st = updates?.status()
    const isInstalling = st ? st.install.phase !== 'idle' && st.install.phase !== 'failed' : false
    return { version: app.getVersion(), update: st?.state === 'available' && st.latest ? { version: st.latest.version, isInstalling } : null, today: office.todaySummary(), remote: r ? { isEnabled: r.isEnabled, isListening: r.isListening, port: r.port } : null }
  },
)

// 바탕화면 비서 캐릭터 (맥, 설정에서 켠다) — 결재는 앱 화면과 같은 처리 함수 표(handlers.decide)로
const pet = new PetWindows({
  // 다른 PC 화면을 보는 동안은 그 PC의 스냅샷·결재·질문으로 (petSource) — 캐릭터 켜기·크기 같은 설정은 늘 이 PC 것
  snapshot: () => petSource.snapshot(),
  // 막힌 결재의 허락(BlockedError·원격 422 blocked)은 던져진 채 petDecide로 간다 — 거기서 'blocked'+까닭으로 바뀌고 결재는 대기로 남는다
  decide: (approvalId, allow) => (petSource.isRemote() ? (petSource.call('decide', [approvalId, allow]) as Promise<boolean>) : (handlers!.decide as (id: string, allow: boolean) => boolean)(approvalId, allow)),
  answerQuestion: (approvalId, answers) => (petSource.isRemote() ? (petSource.call('answerQuestion', [approvalId, answers]) as Promise<boolean>) : (handlers!.answerQuestion as (id: string, answers: Record<string, string>) => boolean)(approvalId, answers)),
  approveAlways: (approvalId) => (petSource.isRemote() ? (petSource.call('approveAlways', [approvalId]) as Promise<boolean>) : (handlers!.approveAlways as (id: string) => Promise<boolean>)(approvalId)),
  interrupt: (staffId) => (petSource.isRemote() ? (petSource.call('interrupt', [staffId]) as Promise<void>) : (handlers!.interrupt as (id: string) => Promise<void>)(staffId)),
  // 다른 PC를 보는 중이면 그 PC 창을 앞으로 (이 PC 창이 겹쳐 뜨지 않게)
  openApp: (target) => {
    // 글 속 화면 링크는 그 PC의 글이므로 그 PC 창에서 연다. 직원 창 같은 나머지는 창만 앞으로
    if (petSource.isRemote() && workspaces?.showCurrent(target.kind === 'link' ? target.key : undefined)) return
    showWindow(petOpenFocus(target))
  },
  setOn: (isOn) => office.updateSettings({ isDeskPetOn: isOn }),
  load: (w, view) => {
    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) void w.loadURL(`${MAIN_WINDOW_VITE_DEV_SERVER_URL}?view=${view}`)
    else void w.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`), { query: { view } })
  },
  preloadPath: path.join(__dirname, 'petPreload.cjs'),
})

const petSource = createPetSource({
  target: () => workspaces?.current() ?? 'self',
  localSnapshot: () => office.snapshot(),
  call: (workspaceId, method, args) => workspaces!.callRemote(workspaceId, method, args),
  sendToPet: (channel, payload) => {
    for (const w of pet.windows()) if (!w.isDestroyed()) w.webContents.send(channel, payload)
  },
})

/** 스냅샷처럼 앱 창과 비서 창이 함께 받는 이벤트 (비서 창은 다른 PC를 보는 동안 이 PC 것을 받지 않는다) */
function broadcast(channel: string, payload: unknown) {
  for (const w of [win, ...(petSource.isRemote() ? [] : pet.windows())]) if (w && !w.isDestroyed()) w.webContents.send(channel, payload)
}

/** 바깥 UI 화면 모드를 nativeTheme에 맞춘다 — 화면의 prefers-color-scheme와 창 배경·윈도우 제목 표시줄 색이 같은 모드를 따른다.
 *  shared/uiTheme.ts DARK_COLORS_READY(2026-12-04부터 true)를 거친다 — 켜져 있으면 저장된 모드 그대로(system·light·dark), 끄면 늘 라이트.
 *  창 바탕·윈도우 제목 표시줄 색은 nativeTheme 'updated' 때 paintWindowChrome이 WINDOW_BG로 다시 칠한다 */
let paintedSkin: UiSkin | null = null
function syncNativeTheme(mode: UiMode, skin: UiSkin) {
  const source = effectiveMode(mode)
  if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source
  // 화면 테마만 바꿨을 때는 nativeTheme 'updated'가 안 오니 창 색을 직접 다시 칠한다
  if (paintedSkin !== null && paintedSkin !== skin) paintWindowChrome()
  paintedSkin = skin
}

/** 지금 모드의 창 배경색 (첫 페인트 전·크기 바꿀 때 보이는 색) */
const windowColors = () => WINDOW_BG[office.snapshot().settings.uiSkin][nativeTheme.shouldUseDarkColors ? 'dark' : 'light']

function paintWindowChrome() {
  if (!win) return
  const c = windowColors()
  win.setBackgroundColor(c.background)
  if (IS_WINDOWS) win.setTitleBarOverlay({ color: c.background, symbolColor: c.symbol, height: 44 })
}

/** isHidden: 로그인 자동 실행으로 켜졌을 때 창을 띄우지 않는다 (Dock·트레이로 다시 연다) */
function createWindow(isHidden = false) {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'AI Office',
    show: !isHidden,
    // 맥은 신호등만 남기고(창 맨 위 44px 줄 가운데), 윈도우는 오른쪽 위 창 버튼을 맨 위 줄(App.tsx h-11, 테마 간격과 무관한 고정값) 위에 겹쳐 그린다 (색은 지금 모드의 --background, shared/uiTheme.ts WINDOW_BG)
    ...(IS_WINDOWS ? { titleBarStyle: 'hidden', titleBarOverlay: { color: windowColors().background, symbolColor: windowColors().symbol, height: 44 } } : { titleBarStyle: 'hiddenInset', trafficLightPosition: MAC_TRAFFIC_LIGHTS }),
    backgroundColor: windowColors().background,
    // 다른 창에 가려져도 사무실 애니메이션·상태 갱신이 멈추지 않게 한다
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false },
  })
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  else win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  // 화면 안 외부 링크(설치 안내·직원 메시지 속 주소 등)는 기본 브라우저로 연다
  openLinksInBrowser(win.webContents)
  // 화면이 사라지거나 새로 불러와지면 안내 창도 없다 — 화면 보기 요청을 다시 네이티브 상자로 묻는다 (끝내는 중에는 상자를 띄우지 않는다)
  // did-start-loading은 화면 안 iframe(결과물 미리보기)에도 와서, 이 창 자체를 다시 부를 때만 오는 이동 이벤트로 본다
  const releaseViewAsk = () => {
    if (!isQuitting) viewAsk.hold(false)
  }
  win.webContents.on('did-start-navigation', (e) => {
    if (!e.isMainFrame || e.isSameDocument) return
    isWinReady = false
    releaseViewAsk()
  })
  win.webContents.on('render-process-gone', releaseViewAsk)
  win.webContents.on('destroyed', releaseViewAsk)
  win.on('closed', () => {
    win = null
    isWinReady = false
    // 원격 창만 남아 앱이 안 꺼지거나 Dock으로 다시 열 창이 꼬이지 않게 함께 닫는다
    workspaces?.closeAll()
    // 끝낼 때는 다음에 켤 때 settleStaleMeeting이 닫는다
    if (!isQuitting) office.endLiveDemos()
  })
  // 최소화·숨김 동안 화면이 사무실 그림(지도·미니 뷰)을 멈추게 알린다 — backgroundThrottling을 꺼서 화면은 스스로 알 수 없다
  // 이벤트 순간에는 isMinimized()·isVisible()이 아직 안 바뀌어 있을 수 있어 이벤트로 값을 정한다
  // 맥은 다른 창에 완전히 가려져도(occlusion) hide·show가 온다 — 가려진 동안도 멈춘다
  const sendShown = (isShown: boolean) => () => win?.webContents.send('window:shown', isShown)
  win.on('minimize', sendShown(false))
  win.on('hide', sendShown(false))
  win.on('restore', sendShown(true))
  win.on('show', sendShown(true))
}

/** 이 PC의 창(앱 창·바탕화면 비서 창)이 보낸 IPC인지 — 원격 창(다른 PC 화면)이 이 PC 사무실을 움직이지 못하게 한다 */
const isPetSender = (sender: Electron.WebContents) => pet.windows().some((w) => w.webContents === sender)
const isLocalSender = (sender: Electron.WebContents) => sender === win?.webContents || isPetSender(sender)

/** renderer가 부르는 사무실 API — 채널 이름 = office:<메서드>. 이 PC 창이 보낸 것만 처리한다 */
function registerIpc() {
  handlers = createOfficeHandlers(office, remoteApi, () => secretary!, peerApi, viewAsk)
  for (const [name, fn] of Object.entries(handlers))
    ipcMain.handle(`office:${name}`, (e, ...args) => {
      if (!isLocalSender(e.sender)) throw new Error('not_local_window')
      // 바탕화면 비서 창은 다른 PC를 보는 동안 그 PC에 묻고 시킨다 (앱 창은 늘 이 PC 것 — 원격 창이 따로 있다)
      if (isPetSender(e.sender) && petSource.isRemote()) return petSource.call(name, args)
      return (fn as (...a: unknown[]) => unknown)(...args)
    })
  // 화면을 다시 불러오면 지난 window:shown을 모른다 — 시작할 때 지금 값을 묻는다
  ipcMain.handle('window:isShown', (e) => isLocalSender(e.sender) && Boolean(win?.isVisible() && !win.isMinimized()))
  // 화면이 onFocus를 듣기 시작했다 — 창을 새로 띄우며 넘긴 것이 있으면 이제 보낸다
  ipcMain.on('window:ready', (e) => {
    if (e.sender !== win?.webContents) return
    isWinReady = true
    if (pendingFocus) e.sender.send('office:onFocus', pendingFocus)
    pendingFocus = null
  })
  // 메시지 속 파일·메일·이 PC 주소 링크 (원격 v2와 상관없어 OfficeApi 밖에 둔다)
  registerMessageLinks({
    snapshot: () => office.snapshot(),
    sourceOf: (sender) => {
      if (isPetSender(sender)) return petSource.isRemote() ? 'other' : 'self'
      if (sender === win?.webContents) return 'self'
      return workspaces?.isRemoteSender(sender.id) ? 'other' : null
    },
  })
  // 설정 › 바탕화면 비서 "다시 불러오기" (앱 창에서만 — 원격 v2와 상관없어 OfficeApi 밖에 둔다)
  ipcMain.handle('pet:summon', (e) => {
    if (e.sender === win?.webContents) pet.summon()
  })
  // 피드백에 붙일 최근 오류 기록 (앱 창에서만 — 휴대폰으로 PC 오류를 보내지 않게 OfficeApi 밖에 둔다)
  ipcMain.handle('errors:list', (e) => (e.sender === win?.webContents ? errorLog.list() : []))
  ipcMain.on('errors:report', (e, text: unknown) => {
    if (e.sender === win?.webContents && typeof text === 'string') errorLog.record('renderer', text)
  })

  office.on('snapshot', (s) => {
    syncNativeTheme(s.settings.uiMode, s.settings.uiSkin)
    syncLoginItem(s.settings.launchAtLogin)
    broadcast('office:onSnapshot', s)
    tray.update(s)
    pet.update(s)
    keepAwake.sync(s.settings.isKeepAwakeOn === true, remote?.status() ?? null)
    remote?.publish('snapshot', s)
  })
  // 휴대폰(원격 v2 이벤트 스트림)에도 PC 화면이 받는 이벤트를 그대로 보낸다
  office.on('log', (entry) => {
    win?.webContents.send('office:onLog', entry)
    remote?.publish('log', entry)
  })
  // 직원이 쓰고 있는 답 글 — 자주 오므로 PC 화면만 받는다 (휴대폰은 다 쓴 기록(log)으로)
  office.on('draft', (draft) => win?.webContents.send('office:onDraft', draft))
  // 결재 기록은 PC 화면만 받는다 (원본 명령이 들어 있어 휴대폰 스트림에는 보내지 않는다)
  office.on('approvalRecord', (r) => win?.webContents.send('office:onApprovalRecord', r))
  // 바탕화면 비서 창도 단체방 글을 받는다 (앱에서 보낸 글·직원의 중간 글을 펼침 창이 곧바로 다시 읽게)
  const sendChatToPet = (m: unknown) => {
    if (petSource.isRemote()) return
    for (const w of pet.windows()) w.webContents.send('office:onChat', m)
  }
  office.on('chat', (m) => {
    win?.webContents.send('office:onChat', m)
    sendChatToPet(m)
    remote?.publish('chat', m)
  })
  // 결재 결과로 바뀐 단체방 메시지는 PC 화면만 갈아 끼운다 (같은 채널 — store가 id로 바꿔 넣는다)
  office.on('chatUpdate', (m) => {
    win?.webContents.send('office:onChat', m)
    sendChatToPet(m)
  })
  office.on('galleryChanged', () => win?.webContents.send('office:onGalleryChanged'))
  // 메모: 본문 없이 '노트 n이 바뀜'만 PC 화면과 휴대폰에 (9-6)
  office.on('memoChanged', (e) => {
    win?.webContents.send('office:onMemoChanged', e)
    remote?.publish('memoChanged', e)
  })
  office.on('notify', ({ title, body, staffId, taskId }) => {
    const n = new Notification({ title, body })
    n.on('click', () => {
      // 업무가 실린 알림("계획은 그대로예요")은 그 업무의 계획 카드를 연다
      showWindow(taskId ? PLAN_FOCUS_PREFIX + taskId : staffId)
      if (staffId) remote?.publish('focus', staffId)
    })
    n.show()
  })
}

// 윈도우 알림은 앱 ID가 있어야 이름과 함께 뜬다 (packagerConfig.appBundleId와 같게)
if (IS_WINDOWS) app.setAppUserModelId('com.joonyoung.claude-office')

app.whenReady().then(async () => {
  // 같은 데이터 폴더를 쓰는 다른 AI Office(설치본·개발 앱)가 켜져 있으면 DB를 열기 전에 멈춘다
  if (!acquireDataLock()) return quitForDataLock()
  errorLog.open(path.join(app.getPath('userData'), 'error-log.json'))
  // 개발 실행 때도 Dock에 앱 아이콘을 보여 준다 (설치본은 번들 아이콘을 쓴다)
  if (!app.isPackaged) app.dock?.setIcon(path.join(app.getAppPath(), 'build', 'icon.png'))
  openDb()
  try {
    sweepImportTmp(os.tmpdir(), Date.now()) // 앱이 꺼진 사이 남은 능력 가져오기 임시 폴더 정리
  } catch {
    /* 정리 실패는 시작을 막지 않는다 */
  }
  migrateCustomMcpSecrets() // 평문으로 저장된 연결 도구 접속 키를 암호화로 옮김 (되풀이해도 안전)
  // 다른 PC 직원 빌려주기·데려오기(1.3.1까지)의 옛 데이터 — 사무실이 직원·랩을 읽기 전에, 연결을 시작하기 전에
  const retired = cleanupLegacyPeer(app.getPath('userData'))
  for (const e of retired.errors) errorLog.record('main', `legacy peer cleanup ${e}`)
  await startLocalMcp() // office·secretary 도구 서버 (직원 세션이 열리기 전에)
  // 앱 내부 AI(비서·요약)는 설정과 마지막 감지 결과로 공급자를 고른다. 감지는 백그라운드로 한 번 돌려 둔다
  configureAi({ setting: () => office.snapshot().settings.internalAi, status: lastProviderStatus })
  void providerStatus()
    .then(() => Promise.all([refreshCodexAssets(codexBinaryPath(), [os.homedir()]), office.refreshCodexUsage()]))
    .catch(() => {})
  serveAttachments()
  serveArtifacts()
  secretary = new Secretary(office, () => handlers!)
  office.secretaryState = () => secretary?.state()
  office.suggestState = (snap) => secretary?.suggestions(snap)
  office.answerWhileAway = (staff, questions) => secretary!.answerWhileAway(staff, questions)
  createPeer()
  remote = createRemote()
  registerIpc()
  workspaces = createWorkspaces({
    userDataDir: app.getPath('userData'),
    local: () => win,
    // 끝내는 중에 원격 창이 먼저 닫혀도 이 PC 창을 새로 만들지 않는다
    showLocal: () => {
      if (!isQuitting) showWindow()
    },
    peerName: (peerId) => peerStore().peers.get(peerId)?.name ?? null,
    peers: peerApi(),
    load: (w) => {
      if (REMOTE_WINDOW_VITE_DEV_SERVER_URL) void w.loadURL(`${REMOTE_WINDOW_VITE_DEV_SERVER_URL}/remote.html`)
      else void w.loadFile(path.join(__dirname, `../renderer/${REMOTE_WINDOW_VITE_NAME}/remote.html`))
    },
    preloadPath: path.join(__dirname, 'remotePreload.cjs'),
    background: () => windowColors().background,
    isWindows: IS_WINDOWS,
    onCurrent: () => petSource.onSwitch(),
    tap: (workspaceId, msg) => petSource.onMessage(workspaceId, msg),
  })
  // 첫 직원 세션보다 먼저 — 세션을 열 때 브라우저 도구가 붙을 주소를 정한다
  phoneBrowser = registerBrowserView(office, () => win, (states) => remote?.publish('browserState', states))
  office.start()
  void remote.init()
  peerManager?.start()
  if (retired.closedJobs || retired.closedChanges) office.noticeRetiredPeerWork(retired)
  // 업데이트 상태가 바뀌면 메뉴바 줄·아이콘 표시도 다시 그린다
  updates = registerUpdates(() => win, () => tray.refresh())
  registerPack(() => office, () => win)
  registerSceneExport(() => win)
  // 로그인으로 켜졌으면 창을 띄우지 않는다 — 윈도우는 트레이를 끈 경우 보일 곳이 없어 띄운다
  const isHidden = startedHidden() && (process.platform === 'darwin' || office.snapshot().settings.isTrayOn)
  syncNativeTheme(office.snapshot().settings.uiMode, office.snapshot().settings.uiSkin)
  // 기기 모드가 바뀌거나 themeSource를 바꾸면 창 배경·제목 표시줄 색도 바꾼다
  nativeTheme.on('updated', paintWindowChrome)
  createWindow(isHidden)
  syncLoginItem(office.snapshot().settings.launchAtLogin)
  updates.start()
  // Dock 아이콘을 누르면 앱 창을 띄운다 — 앱 창을 닫고 바탕화면 비서 창만 남아 있어도 다시 만든다 (창 수가 아니라 win 기준)
  app.on('activate', () => {
    if (!workspaces?.showCurrent()) showWindow()
  })
})

let isQuitting = false
app.on('before-quit', (e) => {
  if (isQuitting) return
  isQuitting = true
  cancelCodexLogin()
  cancelClaudeLogin()
  tray.destroy()
  pet.close()
  workspaces?.closeAll()
  secretary?.stop()
  updates?.stop()
  office.stop()
  office.browserLive?.dispose()
  peerManager?.dispose()
  stopLocalMcp()
  if (!remote) return
  // 원격 포트와 공유기 매핑을 닫을 때까지 최대 3초 기다린 뒤 끝낸다 (매핑은 1시간 임대라 못 지워도 1시간 안에 사라진다)
  e.preventDefault()
  void remote.shutdown().finally(() => app.quit())
})
// 모든 정리(원격 닫기 포함)가 끝나고 앱이 꺼지기 직전에 DB 연결을 닫는다
app.on('will-quit', () => {
  keepAwake.dispose()
  closeDb()
})
// 맥은 창을 닫아도 Dock에 남고, 윈도우는 트레이를 켜 두었으면 트레이에 남아 결재 알림을 계속 받는다
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !office.snapshot().settings.isTrayOn) app.quit()
})
