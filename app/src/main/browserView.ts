import { clipboard, dialog, ipcMain, type BrowserWindow } from 'electron'
import { PC_VIEWER, type BrowserInput, type BrowserLook, type BrowserNav, type BrowserTabAction, type BrowserViewState, type PaneSize } from '../shared/browserView.ts'
import { t } from '../shared/i18n/index.ts'
import { BrowserLive } from './browserLive/live'
import { PhoneRelay } from './browserLive/phoneRelay'
import type { Office } from './office'

/**
 * 앱 안 브라우저를 사무실·앱 창·휴대폰에 잇는다. browserView:* 통로는 이 PC의 앱 창만, 돌려주는 PhoneRelay는 휴대폰 통로(/v2/browser)만 쓴다
 * — 다른 PC 화면·원격 창·바탕화면 비서에는 화면도 조작도 나가지 않는다 (OfficeApi 밖)
 */
export function registerBrowserView(office: Office, win: () => BrowserWindow | null, tellPhones: (states: BrowserViewState[]) => void): PhoneRelay {
  const send = (channel: string, payload: unknown) => win()?.webContents.send(channel, payload)
  const live = new BrowserLive({
    changed: (states) => {
      send('browserView:onState', states)
      tellPhones(states)
    },
    frame: (frame) => {
      send('browserView:onFrame', frame)
      phone.frame(frame)
    },
    select: (select, viewer) => (viewer === PC_VIEWER ? send('browserView:onSelect', select) : phone.select(select, viewer)),
    claimProfile: (id) => office.claimBrowserProfile(id),
    taken: (id) => office.noteBrowserTaken(id),
    given: (id) => office.noteBrowserGiven(id),
    lockedMessage: () => t('browserView.staff.locked'),
    pickFiles: async (isMultiple, viewer) => {
      if (viewer !== PC_VIEWER) {
        phone.blockFiles(viewer)
        return []
      }
      const w = win()
      if (!w) return []
      const r = await dialog.showOpenDialog(w, { properties: isMultiple ? ['openFile', 'multiSelections'] : ['openFile'] })
      return r.canceled ? [] : r.filePaths
    },
  })
  const phone = new PhoneRelay(live)
  office.browserLive = live
  const isAppWindow = (sender: Electron.WebContents) => sender === win()?.webContents
  const handle = (name: string, fn: (...args: never[]) => unknown) =>
    ipcMain.handle(`browserView:${name}`, (e, ...args) => {
      if (!isAppWindow(e.sender)) throw new Error('not_local_window')
      return (fn as (...a: unknown[]) => unknown)(...args)
    })
  handle('state', () => live.states())
  handle('watch', (staffId: string | null, size?: PaneSize) => {
    const isOk = size && [size.width, size.height, size.scale].every((n) => Number.isFinite(n) && n > 0 && n < 10_000)
    live.watch(staffId, isOk ? size : undefined)
  })
  handle('open', (staffId: string) => live.start(staffId))
  handle('take', (staffId: string) => live.take(staffId))
  handle('give', (staffId: string) => live.give(staffId))
  handle('move', (staffId: string, place: string) => live.move(staffId, place === 'window' ? 'window' : 'inside'))
  handle('nav', (staffId: string, nav: BrowserNav) => live.nav(staffId, nav))
  handle('tab', (staffId: string, action: BrowserTabAction) => live.tab(staffId, action))
  handle('look', (staffId: string, look: BrowserLook) => live.look(staffId, look))
  handle('history', (staffId: string) => live.history(staffId))
  handle('dialog', (staffId: string, isAccepted: boolean, text?: string) => live.answerDialog(staffId, isAccepted === true, text))
  handle('choose', (staffId: string, index: number) => live.choose(staffId, index))
  handle('element', (staffId: string, at: { x: number; y: number }) => (Number.isFinite(at?.x) && Number.isFinite(at.y) ? live.element(staffId, at) : null))
  handle('copy', async (staffId: string) => {
    const text = await live.selectedText(staffId)
    if (text) clipboard.writeText(text)
  })
  ipcMain.on('browserView:input', (e, staffId: string, input: BrowserInput) => {
    if (isAppWindow(e.sender)) live.input(staffId, input)
  })
  return phone
}
