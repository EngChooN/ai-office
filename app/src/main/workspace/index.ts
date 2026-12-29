// 워크스페이스 조립 (Electron): 저장·창 묶음·총괄을 만들고 workspace:*·ws:* 통로를 연다
// main/index.ts는 이 함수 하나만 부른다. main/peer·main/remote·office.ts는 이 폴더를 import하지 않는다 (scripts/workspace.test.mts가 확인)

import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain, nativeTheme, webContents } from 'electron'
import { PDF_HEADERS } from '../attachments'
import { openLinksInBrowser } from '../externalLinks'
import { WORKSPACE_COLOR_HEX } from '../../shared/workspace.ts'
import { MAC_TRAFFIC_LIGHTS } from '../../shared/uiTheme.ts'
import { createWorkspaceStore } from './workspaceStore.ts'
import { createWindowHub, type HubWindow } from './workspaceWindows.ts'
import { createArtifactViews } from './artifactViews.ts'
import { handleOnce } from './handleOnce.ts'
import { freeFileName } from './linkModel.ts'
import { createWorkspaceLinks, type LinkPeers } from './workspaceLinks.ts'
import { createWorkspaceService } from './workspaceService.ts'

export interface WorkspacesDeps {
  userDataDir: string
  /** 이 PC 창 */
  local(): BrowserWindow | null
  showLocal(): void
  /** 기존 짝 목록에서 그 PC 이름 (없는 PC면 null) */
  peerName(peerId: string): string | null
  /** 짝지은 PC 연결 (PeerManager) — 화면 보기는 그 줄을 함께 쓴다 */
  peers: LinkPeers
  /** 원격 창 화면(remote.html)을 불러온다 */
  load(win: BrowserWindow): void
  /** 보고 있는 PC가 바뀌었다 ('self' 또는 워크스페이스 id) */
  onCurrent?(target: 'self' | string): void
  /** 저쪽 PC가 보낸 이벤트·연결 글 (보는 PC가 아니어도 온다 — 받는 쪽이 거른다) */
  tap?(workspaceId: string, msg: unknown): void
  preloadPath: string
  background(): string
  isWindows: boolean
}

const wrap = (w: BrowserWindow): HubWindow => {
  const senderId = w.webContents.id
  return {
    senderId,
    show: () => {
      if (w.isMinimized()) w.restore()
      w.show()
    },
    hide: () => w.hide(),
    focus: () => w.focus(),
    isDestroyed: () => w.isDestroyed(),
    isVisible: () => w.isVisible() && !w.isMinimized(),
    getBounds: () => w.getBounds(),
    setBounds: (b) => w.setBounds(b),
    send: (channel, payload) => w.webContents.send(channel, payload),
    destroy: () => w.destroy(),
  }
}

/** 같은 페이지(주소·경로가 같음)로의 이동인지 — 원격 창이 다른 페이지로 옮겨 가지 않게 */
export function isSamePage(next: string, current: string) {
  try {
    const a = new URL(next)
    const b = new URL(current)
    return a.origin === b.origin && a.pathname === b.pathname
  } catch {
    return false
  }
}

export function createWorkspaces(deps: WorkspacesDeps) {
  const file = path.join(deps.userDataDir, 'workspaces.json')
  const store = createWorkspaceStore({
    read: () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null),
    write: (text) => fs.writeFileSync(file, text),
  })
  const artifactViews = createArtifactViews()
  const hub = createWindowHub({
    local: () => {
      const w = deps.local()
      return w && !w.isDestroyed() ? wrap(w) : null
    },
    showLocal: deps.showLocal,
    onCurrent: deps.onCurrent,
    create: (workspaceId, partition, onClosed) => {
      const color = WORKSPACE_COLOR_HEX[store.get(workspaceId)?.color ?? 'teal'][nativeTheme.shouldUseDarkColors ? 'dark' : 'light']
      const w = new BrowserWindow({
        width: 1360,
        height: 860,
        minWidth: 1024,
        minHeight: 680,
        title: store.get(workspaceId)?.name ?? 'AI Office',
        show: false,
        // 윈도우 창 버튼 영역도 그 PC 색으로 (이 PC 창과 구분)
        ...(deps.isWindows ? { titleBarStyle: 'hidden', titleBarOverlay: { color, symbolColor: '#ffffff', height: 44 } } : { titleBarStyle: 'hiddenInset', trafficLightPosition: MAC_TRAFFIC_LIGHTS }),
        backgroundColor: deps.background(),
        // 숨은 원격 창은 그림을 멈춰 CPU를 아낀다 (이 PC 창은 사무실 애니메이션 때문에 끈다)
        webPreferences: { preload: deps.preloadPath, partition, backgroundThrottling: true, contextIsolation: true, sandbox: true },
      })
      openLinksInBrowser(w.webContents)
      // 원격 창은 그 PC 화면만 — 카메라·마이크·알림 같은 권한은 모두 거절하고 remote.html 밖으로 옮겨 가지 않는다
      w.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
      w.webContents.session.setPermissionCheckHandler(() => false)
      // 첨부 그림 주소(office-file://file/<id>)는 이 PC 저장소가 아니라 그 PC 것을 가리켜야 한다 — 이 창 안에서만 그 PC에서 받아 온다
      // 같은 저장 영역(persist:ws-<id>)의 창을 다시 만들어도 한 번만 등록한다
      handleOnce(w.webContents.session, w.webContents.session.protocol, 'office-file', async (req) => {
        const found = await links.readFile?.(workspaceId, new URL(req.url).pathname.replace(/^\//, ''))
        if (!found || found === 'too-large') return new Response(null, { status: found ? 413 : 404 })
        return new Response(new Uint8Array(found.data), { headers: found.mime === PDF_HEADERS['content-type'] ? PDF_HEADERS : { 'content-type': found.mime, 'x-content-type-options': 'nosniff' } })
      })
      // 결과물 미리보기 주소(office-artifact://view/<토큰>)는 이 창이 맡긴 문서만 — 이 PC의 결과물 저장소는 열지 않는다
      const ses = w.webContents.session
      if (handleOnce(ses, ses.protocol, 'office-artifact', (req) => artifactViews.respond(workspaceId, req.url))) {
        // 결과물이 시작한 다운로드는 막는다 (이 PC 창과 같은 규칙, 저장 영역마다 한 번만 등록) — 내려받기 버튼은 다운로드를 거치지 않고 저장한다
        ses.on('will-download', (e, item, wc) => {
          const url = item.getURL()
          const fromArtifact = Boolean(wc?.mainFrame.framesInSubtree.some((f) => f.url.startsWith('office-artifact:')))
          if (url.startsWith('office-artifact:') || (fromArtifact && /^(blob|data):/i.test(url))) e.preventDefault()
        })
      }
      w.webContents.on('will-navigate', (e, url) => {
        if (!isSamePage(url, w.webContents.getURL())) e.preventDefault()
      })
      w.on('closed', () => {
        artifactViews.drop(workspaceId)
        onClosed()
      })
      deps.load(w)
      return wrap(w)
    },
  })
  const links = createWorkspaceLinks({
    peers: deps.peers,
    peerIdOf: (id) => store.get(id)?.peerId ?? null,
    saveDownload: async (name, data) => {
      const dir = app.getPath('downloads')
      const file = freeFileName(dir, name)
      await fs.promises.writeFile(path.join(dir, file), data)
      return file
    },
    appVersion: app.getVersion(),
    platform: process.platform,
  })
  const service = createWorkspaceService({
    store,
    hub,
    links,
    peerName: deps.peerName,
    emit: (senderId, state) => webContents.fromId(senderId)?.send('workspace:onChange', state),
    stageView: artifactViews.stage,
    tap: deps.tap,
  })

  ipcMain.handle('workspace:state', (e) => service.state(e.sender.id))
  ipcMain.handle('workspace:switchTo', (e, target: unknown) => service.switchTo(e.sender.id, target))
  ipcMain.handle('workspace:add', (e, input: { peerId?: unknown; name?: unknown; color?: unknown }) => service.add(e.sender.id, input ?? {}))
  ipcMain.handle('workspace:update', (e, id: unknown, patch: { name?: unknown; color?: unknown }) => service.update(e.sender.id, id, patch ?? {}))
  ipcMain.handle('workspace:requestGrant', (e, id: unknown) => service.requestGrant(e.sender.id, id))
  ipcMain.handle('workspace:remove', (e, id: unknown) => service.remove(e.sender.id, id))
  ipcMain.on('ws:post', (e, text: unknown) => void service.post(e.sender.id, text))

  return {
    /** 원격 창이 보낸 IPC인지 — 이 PC용 office:* 핸들러가 거른다 */
    isRemoteSender: (senderId: number) => hub.ownerOf(senderId) !== null,
    /** Dock·트레이로 다시 띄울 때 보던 원격 창이 있으면 그 창. viewKey: 그 창에서 열 화면 링크(#view=키) */
    showCurrent: (viewKey?: string) => {
      if (!hub.showCurrent()) return false
      const wc = webContents.fromId(hub.window(hub.current())?.senderId ?? -1)
      if (wc && viewKey !== undefined) {
        const send = () => wc.send('link:view', viewKey)
        if (wc.isLoading()) wc.once('did-finish-load', send)
        else send()
      }
      return true
    },
    /** 이 PC 창을 띄웠다 — 보던 원격 창은 숨긴다 */
    localShown: () => hub.localShown(),
    /** 지금 보고 있는 PC ('self' = 이 PC) */
    current: () => hub.current(),
    /** 보고 있는 PC에 호출 보내기 (바탕화면 비서용 — 끊김·허락 전이면 쓰기는 거절) */
    callRemote: (workspaceId: string, method: string, args: unknown[]) => service.callRemote(workspaceId, method, args),
    /** 이 PC 창이 닫히면 원격 창도 닫는다 (원격 창만 남아 앱이 안 꺼지는 일이 없게) */
    closeAll: () => hub.closeAll(),
  }
}

export type Workspaces = ReturnType<typeof createWorkspaces>
