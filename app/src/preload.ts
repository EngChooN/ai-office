import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { OfficeApi } from './shared/types'
import { OFFICE_EVENTS, OFFICE_METHODS } from './shared/officeApiShape'
import type { OfficeUpdateApi, UpdateStatus } from './shared/updateCheck'
import type { OfficePackApi } from './shared/staffPack'
import type { OfficeSceneApi } from './shared/sceneExport'
import type { OfficeErrorsApi } from './shared/errorReport'
import type { OfficeWorkspacesApi, WorkspacesState } from './shared/workspace'
import type { OfficeBrowserApi } from './shared/browserView'
import type { OfficeLinksApi } from './shared/messageLink'
import type { OfficePocketApi } from './shared/deskPet'

// 메서드는 office:<이름> invoke, on* 은 같은 이름 채널 구독으로 연결한다 (목록은 shared/officeApiShape — 원격 v2와 같은 목록)
const METHODS = OFFICE_METHODS
const EVENTS = OFFICE_EVENTS

const api = {
  platform: process.platform,
  osVersion: process.getSystemVersion(),
  ...Object.fromEntries(METHODS.map((name) => [name, (...args: unknown[]) => ipcRenderer.invoke(`office:${name}`, ...args)])),
  ...Object.fromEntries(
    EVENTS.map((name) => [
      name,
      (cb: (payload: unknown) => void) => {
        const listener = (_e: IpcRendererEvent, payload: unknown) => cb(payload)
        ipcRenderer.on(`office:${name}`, listener)
        return () => {
          ipcRenderer.off(`office:${name}`, listener)
        }
      },
    ]),
  ),
} as unknown as OfficeApi

contextBridge.exposeInMainWorld('office', api)

// 데스크톱 창 상태 (원격 v2와 상관없어 OfficeApi 밖에 둔다): 최소화·숨김이면 false
contextBridge.exposeInMainWorld('officeWindow', {
  onShown: (cb: (isShown: boolean) => void) => {
    const listener = (_e: IpcRendererEvent, isShown: boolean) => cb(isShown)
    ipcRenderer.on('window:shown', listener)
    return () => {
      ipcRenderer.off('window:shown', listener)
    }
  },
  isShown: () => ipcRenderer.invoke('window:isShown'),
  ready: () => ipcRenderer.send('window:ready'),
})

// 메시지 속 파일·메일·이 PC 주소 링크 열기 — 원격 v2와 상관없어 OfficeApi 밖에 둔다 (main/messageLinks)
const links: OfficeLinksApi = { open: (href) => ipcRenderer.invoke('link:open', href) }
contextBridge.exposeInMainWorld('officeLinks', links)

// 바탕화면 비서 옆 작은 창(?view=panel, main/petWindow)도 이 preload를 쓴다: 사무실 API는 앱 창과 같고, 아래 앱 창 전용 통로 대신 창 조작만 준다
const isPocket = new URLSearchParams(location.search).get('view') === 'panel'
if (isPocket) {
  const pocket: OfficePocketApi = {
    close: () => ipcRenderer.send('pet:closePanel'),
    hidePet: () => ipcRenderer.send('pet:hide'),
    openApp: (target) => ipcRenderer.send('pet:openApp', target),
  }
  contextBridge.exposeInMainWorld('officePocket', pocket)
}
const exposeInApp = (name: string, value: unknown) => {
  if (!isPocket) contextBridge.exposeInMainWorld(name, value)
}

// 바탕화면 비서 다시 불러오기 (맥, 설정 화면) — 원격 v2와 상관없어 OfficeApi 밖에 둔다
exposeInApp('officeDeskPet', { summon: () => ipcRenderer.invoke('pet:summon') })

// 앱 업데이트 확인 (PC 앱 자신의 업데이트라 원격 v2와 상관없어 OfficeApi 밖에 둔다)
const update: OfficeUpdateApi = {
  status: () => ipcRenderer.invoke('update:status'),
  check: () => ipcRenderer.invoke('update:check'),
  download: () => ipcRenderer.invoke('update:download'),
  install: () => ipcRenderer.invoke('update:install'),
  cancelInstall: () => ipcRenderer.invoke('update:cancelInstall'),
  skip: (version) => ipcRenderer.invoke('update:skip', version),
  onStatus: (cb) => {
    const listener = (_e: IpcRendererEvent, status: UpdateStatus) => cb(status)
    ipcRenderer.on('update:onStatus', listener)
    return () => {
      ipcRenderer.off('update:onStatus', listener)
    }
  },
}
exposeInApp('officeUpdate', update)

// 직원·랩 파일 내보내기/가져오기 (파일 대화상자가 필요한 PC 전용 pack:* 채널 — OfficeApi 밖에 둔다. 마켓 채용은 OfficeApi.hireMarket)
const pack: OfficePackApi = {
  importFile: () => ipcRenderer.invoke('pack:import'),
  exportStaff: (ids, target) => ipcRenderer.invoke('pack:exportStaff', ids, target),
  exportLab: (labId, target) => ipcRenderer.invoke('pack:exportLab', labId, target),
  exportFolders: () => ipcRenderer.invoke('pack:exportFolders'),
  pickExportFolder: () => ipcRenderer.invoke('pack:pickExportFolder'),
}
exposeInApp('officePack', pack)

// 사무실 장면 내보내기(GIF·PNG) 저장 (PC 전용 scene:* 채널)
const scene: OfficeSceneApi = {
  save: (data, kind, target) => ipcRenderer.invoke('scene:save', data, kind, target),
  folder: () => ipcRenderer.invoke('scene:folder'),
  openFolder: (filePath) => ipcRenderer.invoke('scene:openFolder', filePath),
  pickFolder: () => ipcRenderer.invoke('scene:pickFolder'),
}
exposeInApp('officeScene', scene)

// 피드백에 붙일 최근 오류 기록 (PC 전용 errors:* 채널 — 휴대폰으로 PC 오류를 보내지 않게 OfficeApi 밖에 둔다)
const errors: OfficeErrorsApi = {
  list: () => ipcRenderer.invoke('errors:list'),
  report: (text) => ipcRenderer.send('errors:report', String(text).slice(0, 20_000)),
}
exposeInApp('officeErrors', errors)

// 워크스페이스(다른 PC 화면 보기) 목록·전환·추가 (PC 전용 workspace:* 채널 — OfficeApi 밖이라 휴대폰·원격 v2로 번지지 않는다)
const workspaces: OfficeWorkspacesApi = {
  state: () => ipcRenderer.invoke('workspace:state'),
  switchTo: (target) => ipcRenderer.invoke('workspace:switchTo', target),
  onChange: (cb) => {
    const listener = (_e: IpcRendererEvent, state: WorkspacesState) => cb(state)
    ipcRenderer.on('workspace:onChange', listener)
    return () => {
      ipcRenderer.off('workspace:onChange', listener)
    }
  },
  add: (input) => ipcRenderer.invoke('workspace:add', input),
  update: (id, patch) => ipcRenderer.invoke('workspace:update', id, patch),
  requestGrant: (id) => ipcRenderer.invoke('workspace:requestGrant', id),
  remove: (id) => ipcRenderer.invoke('workspace:remove', id),
}
exposeInApp('officeWorkspaces', workspaces)

// 직원 브라우저 보기·직접 조작 (PC 창 전용 browserView:* 채널. 휴대폰은 /v2/browser로 따로)
const listen = <T>(channel: string) => (cb: (payload: T) => void) => {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.off(channel, listener)
  }
}
const browser: OfficeBrowserApi = {
  me: () => 'pc',
  state: () => ipcRenderer.invoke('browserView:state'),
  onState: listen('browserView:onState'),
  onFrame: listen('browserView:onFrame'),
  onSelect: listen('browserView:onSelect'),
  watch: (staffId, size) => ipcRenderer.invoke('browserView:watch', staffId, size),
  open: (staffId) => ipcRenderer.invoke('browserView:open', staffId),
  give: (staffId, askId) => ipcRenderer.invoke('browserView:give', staffId, askId),
  close: (staffId) => ipcRenderer.invoke('browserView:close', staffId),
  move: (staffId, place) => ipcRenderer.invoke('browserView:move', staffId, place),
  nav: (staffId, nav) => ipcRenderer.invoke('browserView:nav', staffId, nav),
  tab: (staffId, action) => ipcRenderer.invoke('browserView:tab', staffId, action),
  look: (staffId, look) => ipcRenderer.invoke('browserView:look', staffId, look),
  history: (staffId) => ipcRenderer.invoke('browserView:history', staffId),
  dialog: (staffId, isAccepted, text) => ipcRenderer.invoke('browserView:dialog', staffId, isAccepted, text),
  choose: (staffId, index) => ipcRenderer.invoke('browserView:choose', staffId, index),
  element: (staffId, at) => ipcRenderer.invoke('browserView:element', staffId, at),
  copy: (staffId) => ipcRenderer.invoke('browserView:copy', staffId),
  input: (staffId, input) => ipcRenderer.send('browserView:input', staffId, input),
}
exposeInApp('officeBrowser', browser)
