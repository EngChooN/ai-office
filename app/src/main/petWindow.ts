import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, ipcMain, powerMonitor, screen } from 'electron'
import type { OfficeSnapshot } from '../shared/types'
import { openLinksInBrowser } from './externalLinks'
import { isPetPlatform, needsBoundsRetry, petAllWorkspaces, petPanelType, petTopLevel } from './petPlatform'
import {
  clampToArea,
  defaultPetBounds,
  listenAll,
  petAlignFor,
  petCharRect,
  petLayout,
  petOpacity,
  petSize,
  PANEL_SIZE,
  PET_SIZE_RANGE,
  placePanel,
  REFIT_EVENTS,
  resizePet,
  settlePet,
  type EventSource,
  type PetAlign,
  type PetOpenTarget,
  type Rect,
} from '../shared/deskPet'
import { PET_GAZE, petCursor, type PetCursor } from '../shared/petActs'

// 바탕화면 비서(맥·윈도우): 캐릭터 창 + 누르면 옆에 뜨는 작은 창 두 개. 작은 창은 앱 화면을 휴대폰 배치로 그대로 띄운 것이다 (renderer/pocket).
// 설정(isDeskPetOn)을 켜면 뜨고 끄면(숨기기 포함) 창·IPC·화면/전원 이벤트를 모두 정리한다
// 앱 종료 판단(window-all-closed)에는 끼지 않는다 — 비서 창이 떠 있어도 앱 종료·트레이 상주 규칙은 그대로다

export interface PetDeps {
  openApp(target: PetOpenTarget): void
  /** 설정의 "바탕화면 비서 캐릭터 보이기"를 바꾼다 (숨기기·다시 불러오기) */
  setOn(isOn: boolean): void
  /** 작은 창의 바탕색 (앱 창과 같은 색) */
  background(): string
  /** 창에 화면을 불러온다 (?view=pet|panel) */
  load(win: BrowserWindow, view: 'pet' | 'panel'): void
  /** 캐릭터 창 · 작은 창(앱 창과 같은 preload) */
  preloadPath: string
  panelPreloadPath: string
}

const POS_FILE = () => path.join(app.getPath('userData'), 'desk-pet.json')

function loadPos(): (Rect & { align?: PetAlign }) | null {
  try {
    const p = JSON.parse(fs.readFileSync(POS_FILE(), 'utf8')) as Partial<Record<keyof Rect | 'align', unknown>>
    if (typeof p.x !== 'number' || typeof p.y !== 'number') return null
    // 크기 없이 저장된 예전 기록은 지금 크기로 본다 (open에서 resizePet이 다시 잰다)
    const { window } = petLayout(PET_SIZE_RANGE.default)
    const align = p.align === 'left' || p.align === 'right' ? p.align : undefined
    return { x: p.x, y: p.y, width: typeof p.width === 'number' ? p.width : window.width, height: typeof p.height === 'number' ? p.height : window.height, align }
  } catch {
    return null
  }
}

/** 서는 쪽도 함께 기억한다 — 같은 창 위치라도 서는 쪽에 따라 캐릭터 자리가 달라서 */
function savePos(b: Rect, align: PetAlign) {
  try {
    fs.writeFileSync(POS_FILE(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, align }))
  } catch {
    // 위치 저장 실패는 다음에 기본 위치로 뜰 뿐이다
  }
}

const areaOf = (b: Rect): Rect => screen.getDisplayMatching(b).workArea
/** 잠자기·모니터 변경 직후에는 화면 정보가 늦게 바뀌는 일이 있어 한 번 더 맞춘다 */
const REFIT_AGAIN_MS = 800
const PET_CHANNELS = ['pet:interactive', 'pet:dragStart', 'pet:dragMove', 'pet:dragEnd', 'pet:togglePanel', 'pet:closePanel', 'pet:openApp', 'pet:hide']

export class PetWindows {
  private pet: BrowserWindow | null = null
  private panel: BrowserWindow | null = null
  /** 작은 창을 보여 줘야 하는지 — 화면을 불러오는 중에 열고 닫아도 다 불러온 뒤 이 값대로만 보인다 */
  private isPanelWanted = false
  private dragFrom: Rect | null = null
  private align: PetAlign = 'right'
  private size = petSize(undefined)
  private opacity = petOpacity(undefined)
  /** 다음에 띄울 때 기본 위치(오른쪽 아래)로 — 트레이·설정의 다시 불러오기 */
  private isResetNext = false
  private unlisten: (() => void) | null = null
  private refitTimer: NodeJS.Timeout | null = null
  private cursorTimer: NodeJS.Timeout | null = null
  private cursor: PetCursor | null = null

  constructor(private deps: PetDeps) {}

  /** 스냅샷마다: 설정에 맞춰 띄우거나 정리하고, 크기·투명도를 바로 반영한다 */
  update(snap: OfficeSnapshot) {
    const isOn = isPetPlatform(process.platform) && snap.settings.isDeskPetOn
    const size = petSize(snap.settings.deskPetSize)
    const opacity = petOpacity(snap.settings.deskPetOpacity)
    if (!isOn) {
      if (this.pet) this.close()
      return
    }
    if (!this.pet) {
      this.size = size
      this.opacity = opacity
      return this.open()
    }
    if (size !== this.size) this.resize(size)
    if (opacity !== this.opacity) {
      this.opacity = opacity
      this.pet.setOpacity(opacity / 100)
    }
  }

  /** 트레이·설정의 "다시 불러오기": 꺼져 있으면 켜고, 숨었거나 엉뚱한 곳에 있으면 오른쪽 아래로 */
  summon() {
    if (!isPetPlatform(process.platform)) return
    if (!this.pet) {
      this.isResetNext = true
      this.deps.setOn(true)
      return
    }
    this.place(defaultPetBounds(screen.getPrimaryDisplay().workArea, this.size), 'right')
    this.pet.showInactive()
  }

  /** 스냅샷을 받을 창들 (broadcast) */
  windows(): BrowserWindow[] {
    return [this.pet, this.panel].filter((w): w is BrowserWindow => !!w && !w.isDestroyed())
  }

  /** 앱 화면을 띄운 작은 창 (열어 본 적 없으면 null) — 앱 창이 받는 이벤트를 함께 받는다 */
  panelWindow(): BrowserWindow | null {
    return this.panel && !this.panel.isDestroyed() ? this.panel : null
  }
  isPanelShown = () => Boolean(this.panelWindow()?.isVisible())

  /** 두 창·IPC·화면/전원 이벤트·타이머를 모두 정리한다 (설정 끔·숨기기·앱 종료·캐릭터 창이 닫힘) */
  close() {
    const { pet, panel } = this
    this.pet = null
    this.panel = null
    this.isPanelWanted = false
    this.dragFrom = null
    this.unregister()
    if (panel && !panel.isDestroyed()) panel.destroy()
    if (pet && !pet.isDestroyed()) pet.destroy()
  }

  private open() {
    this.register()
    const saved = this.isResetNext ? null : loadPos()
    this.isResetNext = false
    // 다시 불러오기(기본 위치)는 오른쪽 아래라 오른쪽에 선다
    this.align = saved ? (saved.align ?? petAlignFor(saved, areaOf(saved))) : 'right'
    const start = saved ? resizePet(saved, areaOf(saved), this.size, this.align) : defaultPetBounds(screen.getPrimaryDisplay().workArea, this.size)
    const bounds = clampToArea(start, areaOf(start))
    // 보정·다시 불러오기로 바뀐 위치를 기억한다 (다음에 켤 때 예전 위치로 돌아가지 않게)
    savePos(bounds, this.align)
    const pet = new BrowserWindow({
      ...bounds,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      // 눌러도 다른 앱에서 포커스를 빼앗지 않는다 (입력은 작은 창에서)
      focusable: false,
      // 맥: 보통 창이면 누르는 순간 앱 전체가 활성화돼 최소화·가려 둔 앱 창까지 앞으로 나온다
      type: petPanelType(process.platform),
      show: false,
      opacity: this.opacity / 100,
      title: 'AI Office',
      webPreferences: { preload: this.deps.preloadPath, backgroundThrottling: false },
    })
    this.floatAbove(pet)
    // 투명한 곳은 클릭이 뒤 창으로 지나간다 — 캐릭터·말풍선 위에서만 화면이 다시 켠다 (pet:interactive)
    pet.setIgnoreMouseEvents(true, { forward: true })
    pet.once('ready-to-show', () => pet.showInactive())
    // 다시 불러와도(새로 고침) 캐릭터가 설 쪽을 알려 준다
    pet.webContents.on('did-finish-load', () => this.sendAlign())
    // 어떤 이유로든 캐릭터 창이 닫히면 작은 창·IPC·이벤트까지 함께 정리한다
    pet.on('closed', () => {
      if (this.pet === pet) this.close()
    })
    this.deps.load(pet, 'pet')
    this.pet = pet
  }

  /** 다른 창 위·모든 데스크톱·전체 화면 앱 위에 띄운다. skipTransformProcessType: Dock 아이콘이 사라지지 않게 */
  private floatAbove(win: BrowserWindow) {
    win.setAlwaysOnTop(true, petTopLevel(process.platform))
    if (petAllWorkspaces(process.platform)) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  }

  /** 창 위치·크기를 준다. 윈도우는 배율이 다른 모니터로 넘어가면 크기가 틀어질 수 있어 틀어졌으면 한 번 더 준다 */
  private setBoundsFit(win: BrowserWindow, bounds: Rect) {
    win.setBounds(bounds)
    if (needsBoundsRetry(process.platform, bounds, win.getBounds())) win.setBounds(bounds)
  }

  /** 캐릭터 창을 옮기고 위치·서는 쪽을 기억한다. 작은 창이 열려 있으면 따라간다 (서는 쪽은 창 위치에서 다시 재지 않는다 — settlePet 참고) */
  private place(bounds: Rect, align: PetAlign) {
    if (!this.pet) return
    this.setBoundsFit(this.pet, bounds)
    savePos(bounds, align)
    if (align !== this.align) {
      this.align = align
      this.sendAlign()
    }
    if (this.isPanelWanted && this.panel) this.setBoundsFit(this.panel, this.panelBounds())
  }

  /** 놓은 뒤·화면 변경 뒤: 화면 안으로 넣고 가장자리에 붙이며, 서는 쪽은 settlePet이 정한 대로 */
  private placeSettled(b: Rect) {
    const { bounds, align } = settlePet(b, areaOf(b), this.size, this.align)
    this.place(bounds, align)
  }

  private sendAlign() {
    if (this.pet && !this.pet.isDestroyed()) this.pet.webContents.send('pet:align', this.align)
  }

  /** 마우스가 가까이 오면 비서가 쳐다본다: 창 밖 마우스는 화면이 모르니 여기서 위치만 읽어, 가까이 있고 움직였을 때만 알린다 (끄는 중은 쉰다) */
  private watchCursor = () => {
    if (!this.pet || this.pet.isDestroyed() || this.dragFrom) return
    const next = petCursor(petCharRect(this.pet.getBounds(), this.size, this.align), screen.getCursorScreenPoint())
    if (next?.dx === this.cursor?.dx && next?.dy === this.cursor?.dy) return
    this.cursor = next
    this.pet.webContents.send('pet:cursor', next)
  }

  /** 크기 설정이 바뀌면: 캐릭터가 선 쪽 가장자리·아래쪽을 그대로 두고 창을 다시 잰다 */
  private resize(size: number) {
    if (!this.pet) return
    this.size = size
    const b = this.pet.getBounds()
    this.place(resizePet(b, areaOf(b), size, this.align), this.align)
  }

  private panelBounds(): Rect {
    const b = this.pet!.getBounds()
    return placePanel(petCharRect(b, this.size, this.align), areaOf(b))
  }

  private ensurePanel(): BrowserWindow {
    if (this.panel && !this.panel.isDestroyed()) return this.panel
    const panel = new BrowserWindow({
      width: PANEL_SIZE.width,
      height: PANEL_SIZE.height,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      // 맥: 열어도 앱 전체가 앞으로 오지 않게 (본 창은 '앱으로 열기'로만)
      type: petPanelType(process.platform),
      show: false,
      title: 'AI Office',
      // 모서리·그림자는 운영체제가 그린다
      backgroundColor: this.deps.background(),
      webPreferences: { preload: this.deps.panelPreloadPath, backgroundThrottling: false },
    })
    this.floatAbove(panel)
    // 직원 메시지 속 링크도 기본 브라우저로 (없으면 앱 안에 새 창이 뜬다)
    openLinksInBrowser(panel.webContents)
    // 불러오는 동안 여러 번 열고 닫아도 콜백은 이것 하나 — 다 불러온 때의 의도(isPanelWanted)대로만 보인다
    panel.webContents.on('did-finish-load', () => {
      if (this.panel === panel && this.isPanelWanted) this.revealPanel()
    })
    panel.on('closed', () => {
      if (this.panel !== panel) return
      this.panel = null
      this.isPanelWanted = false
      this.sendPanelVisible(false)
    })
    this.deps.load(panel, 'panel')
    this.panel = panel
    return panel
  }

  private revealPanel() {
    const panel = this.panel
    if (!panel || !this.pet) return
    this.setBoundsFit(panel, this.panelBounds())
    panel.show()
    panel.focus()
    this.sendPanelVisible(true)
  }

  /** 캐릭터 창에는 작은 창이 보이는지(완료 ✓ 배지 읽음 처리), 작은 창에는 화면을 그릴지(안 보이면 사무실 그림을 쉰다) 알린다 */
  private sendPanelVisible(isVisible: boolean) {
    if (this.pet && !this.pet.isDestroyed()) this.pet.webContents.send('pet:panelVisible', isVisible)
    if (this.panel && !this.panel.isDestroyed()) this.panel.webContents.send('window:shown', isVisible)
  }

  private showPanel() {
    if (!this.pet) return
    this.isPanelWanted = true
    const panel = this.ensurePanel()
    if (!panel.webContents.isLoading()) this.revealPanel()
  }

  private hidePanel() {
    this.isPanelWanted = false
    if (this.panel?.isVisible()) this.panel.hide()
    this.sendPanelVisible(false)
  }

  /** 모니터 연결·분리, 해상도·배율 변경, 잠자기·잠금에서 돌아오면 화면 안으로 되돌린다 (한 번 더 늦게 확인) */
  private refit = () => {
    this.refitNow()
    if (this.refitTimer) clearTimeout(this.refitTimer)
    this.refitTimer = setTimeout(() => {
      this.refitTimer = null
      this.refitNow()
    }, REFIT_AGAIN_MS)
  }

  private refitNow() {
    if (!this.pet || this.dragFrom) return
    const b = this.pet.getBounds()
    this.placeSettled(b)
  }

  /** 보낸 창이 캐릭터·작은 창일 때만 받는다 (앱 창·다른 창이 pet:* 를 부르지 못하게) */
  private isMine = (e: Electron.IpcMainEvent) => this.windows().some((w) => w.webContents === e.sender)

  private on(channel: string, fn: (...args: unknown[]) => void) {
    ipcMain.on(channel, (e, ...args) => {
      if (this.isMine(e)) fn(...args)
    })
  }

  private register() {
    if (this.unlisten) return
    this.cursorTimer = setInterval(this.watchCursor, PET_GAZE.pollMs)
    this.on('pet:interactive', (isOn) => this.pet?.setIgnoreMouseEvents(!isOn, { forward: true }))
    // 끄는 동안 작은 창은 닫지 않고 캐릭터 옆을 따라온다 (놓은 뒤 자리는 placeSettled → place가 다시 잡는다)
    this.on('pet:dragStart', () => {
      this.dragFrom = this.pet?.getBounds() ?? null
    })
    this.on('pet:dragMove', (dx, dy) => {
      if (!this.pet || !this.dragFrom || typeof dx !== 'number' || typeof dy !== 'number') return
      this.setBoundsFit(this.pet, { ...this.dragFrom, x: Math.round(this.dragFrom.x + dx), y: Math.round(this.dragFrom.y + dy) })
      if (this.isPanelWanted && this.panel?.isVisible()) this.setBoundsFit(this.panel, this.panelBounds())
    })
    this.on('pet:dragEnd', () => {
      this.dragFrom = null
      if (!this.pet) return
      // 화면 안으로 넣고, 가장자리 가까이 놓았으면 붙인다
      const b = this.pet.getBounds()
      this.placeSettled(b)
    })
    this.on('pet:togglePanel', () => (this.isPanelWanted ? this.hidePanel() : this.showPanel()))
    this.on('pet:closePanel', () => this.hidePanel())
    this.on('pet:openApp', (input) => {
      const target = input as PetOpenTarget
      // 글 속 화면 링크는 읽던 글을 그대로 두고 큰 창만 앞으로 꺼낸다
      if (target.kind !== 'link') this.hidePanel()
      this.deps.openApp(target)
    })
    // 숨기기 = 설정 끔 (트레이 "바탕화면 비서 불러오기"·설정에서 다시 켠다). 정리는 다음 스냅샷의 update가 한다
    this.on('pet:hide', () => this.deps.setOn(false))
    const off = listenAll(
      [
        [screen as unknown as EventSource, REFIT_EVENTS.screen],
        [powerMonitor as unknown as EventSource, REFIT_EVENTS.power],
      ],
      this.refit,
    )
    this.unlisten = () => {
      for (const ch of PET_CHANNELS) ipcMain.removeAllListeners(ch)
      off()
    }
  }

  private unregister() {
    this.unlisten?.()
    this.unlisten = null
    if (this.refitTimer) clearTimeout(this.refitTimer)
    this.refitTimer = null
    if (this.cursorTimer) clearInterval(this.cursorTimer)
    this.cursorTimer = null
    this.cursor = null
  }
}
