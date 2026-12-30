import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { OfficePetApi, PetAlign } from './shared/deskPet'

// 바탕화면 비서 캐릭터 창 전용 preload — 앱 창 preload보다 좁게 연다: 사무실은 읽기(snapshot·onSnapshot)만.
// 누르면 뜨는 창(?view=panel)은 앱 화면이라 앱 창과 같은 preload.ts를 쓴다

const listen = <T>(channel: string) => (cb: (payload: T) => void) => {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.off(channel, listener)
  }
}

contextBridge.exposeInMainWorld('office', {
  platform: process.platform,
  snapshot: () => ipcRenderer.invoke('office:snapshot'),
  onSnapshot: listen('office:onSnapshot'),
})

// 화면(React)이 뜨기 전에 온 값도 놓치지 않게 preload가 마지막 값을 들고 있다
let align: PetAlign = 'right'
const alignListeners = new Set<(a: PetAlign) => void>()
ipcRenderer.on('pet:align', (_e, a: PetAlign) => {
  align = a
  for (const cb of alignListeners) cb(a)
})

const pet: OfficePetApi = {
  setInteractive: (isOn) => ipcRenderer.send('pet:interactive', isOn),
  dragStart: () => ipcRenderer.send('pet:dragStart'),
  dragMove: (dx, dy) => ipcRenderer.send('pet:dragMove', dx, dy),
  dragEnd: () => ipcRenderer.send('pet:dragEnd'),
  togglePanel: () => ipcRenderer.send('pet:togglePanel'),
  onPanelVisible: listen('pet:panelVisible'),
  onCursor: listen('pet:cursor'),
  onAlign: (cb) => {
    alignListeners.add(cb)
    cb(align)
    return () => {
      alignListeners.delete(cb)
    }
  },
}
contextBridge.exposeInMainWorld('officePet', pet)
