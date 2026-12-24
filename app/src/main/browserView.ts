import { clipboard, dialog, ipcMain, nativeImage, type BrowserWindow } from 'electron'
import { PC_VIEWER, type BrowserInput, type BrowserLook, type BrowserNav, type BrowserTabAction, type BrowserViewState, type PaneSize } from '../shared/browserView.ts'
import { t } from '../shared/i18n/index.ts'
import { BrowserLive } from './browserLive/live'
import type { MaskBox } from './browserLive/roomScreen'
import { PhoneRelay } from './browserLive/phoneRelay'
import type { Office } from './office'

/** 직원에게 보내는 그림의 최대 너비 (px) — 글자는 읽히고 토큰은 아낀다 */
const SHOT_WIDTH = 1440
/** 가린 자리 색 (BGRA 회색) */
const MASK = Buffer.from([0x99, 0x99, 0x99, 0xff])

/** 입력칸 자리를 회색으로 덮는다. 줄이기 전에 덮어 가장자리에 글자가 비치지 않게 한다 */
function maskShot(jpeg: Buffer, boxes: MaskBox[]): Buffer | null {
  const image = nativeImage.createFromBuffer(jpeg)
  if (image.isEmpty()) return null
  const { width, height } = image.getSize()
  const pixels = Buffer.from(image.toBitmap())
  if (pixels.length !== width * height * 4) return null
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n))
  for (const b of boxes) {
    const [x1, x2] = [clamp(Math.floor(b.x * width), width), clamp(Math.ceil((b.x + b.width) * width), width)]
    const [y1, y2] = [clamp(Math.floor(b.y * height), height), clamp(Math.ceil((b.y + b.height) * height), height)]
    for (let y = y1; y < y2; y++) pixels.fill(MASK, (y * width + x1) * 4, (y * width + x2) * 4)
  }
  const masked = nativeImage.createFromBitmap(pixels, { width, height })
  return (width > SHOT_WIDTH ? masked.resize({ width: SHOT_WIDTH, quality: 'best' }) : masked).toJPEG(80)
}

/**
 * 앱 안 브라우저를 사무실·앱 창·휴대폰에 잇는다. browserView:* 통로는 이 PC의 앱 창만, 돌려주는 PhoneRelay는 휴대폰 통로(/v2/browser)만 쓴다
 * — 화면 보기를 허락한 다른 PC에는 같은 통로로 방 브라우저만 나가고 직원 브라우저는 나가지 않는다. 바탕화면 비서에는 아무것도 나가지 않는다 (OfficeApi 밖)
 */
export function registerBrowserView(office: Office, win: () => BrowserWindow | null, tellPhones: (states: BrowserViewState[]) => void): PhoneRelay {
  const send = (channel: string, payload: unknown) => win()?.webContents.send(channel, payload)
  const live = new BrowserLive({
    changed: (states) => {
      send('browserView:onState', states)
      tellPhones(states)
      for (const id of states.flatMap((b) => b.waiting)) office.showBrowserWait(id)
    },
    frame: (frame) => {
      send('browserView:onFrame', frame)
      phone.frame(frame)
    },
    select: (select, viewer) => (viewer === PC_VIEWER ? send('browserView:onSelect', select) : phone.select(select, viewer)),
    mask: maskShot,
    claimProfile: (id) => office.claimBrowserProfile(id),
    isWorking: (id) => office.isStaffWorking(id),
    roomOf: (id) => office.roomBrowserOf(id),
    roomClosed: (id) => office.roomBrowserClosed(id),
    askOf: (id) => office.browserAskOf(id),
    given: (id, askId) => office.noteBrowserGiven(id, askId),
    lockedMessage: () => t('browserView.staff.locked'),
    changedMessage: () => t('browserView.staff.handedBack'),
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
  handle('give', (staffId: string, askId?: string) => live.give(staffId, typeof askId === 'string' ? askId : undefined))
  handle('close', (staffId: string) => live.close(staffId))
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
