import { app, Menu, nativeImage, Tray } from 'electron'
import path from 'node:path'
import type { OfficeSnapshot } from '../shared/types'
import { IS_WINDOWS } from './platform'
import { attentionCount, buildTrayMenu, menuKey, trayTitle, type TrayExtra, type TrayMenuActions } from './trayMenu'
import { t } from '../shared/i18n/index.ts'

// 메뉴바(윈도우는 작업 표시줄 알림 영역) 상주: 창을 닫아도 확인 필요 수를 보여 주고, 메뉴에서 바로 결재·자동결재·멈추기를 한다
// 메뉴 내용은 trayMenu.ts (테스트 가능), 여기는 아이콘과 그리기만

/** 맥 메뉴바 아이콘 (시안 desktop.js '.desktop-tic': 단색 AI 상자 + 새 버전 점). 36×36(2배)로 그려 18pt 템플릿 이미지로 쓴다.
 *  점은 템플릿이라 색 대신 상자 오른쪽 위를 비우고 찍는다 — 다크·라이트 메뉴바 모두 시스템이 색을 맞춘다 */
export function trayMacBitmap(hasDot: boolean): Buffer {
  const N = 36
  const SS = 4 // 한 칸을 4×4로 나눠 가장자리를 부드럽게
  const inRound = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, r: number) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false
    const cx = Math.min(Math.max(x, x0 + r), x1 - r)
    const cy = Math.min(Math.max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
  }
  // 점 (x,y)에서 선분 (ax,ay)-(bx,by)까지 거리
  const distSeg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax
    const dy = by - ay
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(x - (ax + k * dx), y - (ay + k * dy))
  }
  const dot = { x: 31, y: 6.5, r: 4.5, gap: 7.5 }
  const inside = (x: number, y: number) => {
    if (hasDot) {
      const d = Math.hypot(x - dot.x, y - dot.y)
      if (d <= dot.r) return true
      if (d <= dot.gap) return false
    }
    // 상자 테두리 (두께 3)
    if (inRound(x, y, 2, 6, 34, 31, 7) && !inRound(x, y, 5, 9, 31, 28, 4)) return true
    // A: 두 다리 + 가로대
    const isLeg = distSeg(x, y, 15, 13.5, 10.5, 24.5) <= 1.5 || distSeg(x, y, 15, 13.5, 19.5, 24.5) <= 1.5
    if (isLeg && y >= 12 && y <= 26) return true
    if (y >= 20 && y <= 22.2 && x >= 12 && x <= 18) return true
    // I
    return x >= 23 && x <= 26 && y >= 12 && y <= 26
  }
  const buf = Buffer.alloc(N * N * 4)
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      let hit = 0
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) if (inside(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS)) hit++
      // BGRA, 검정 + 덮인 만큼 불투명
      buf[(py * N + px) * 4 + 3] = Math.round((hit / (SS * SS)) * 255)
    }
  return buf
}

function trayMacIcon(hasDot: boolean) {
  const icon = nativeImage.createFromBitmap(trayMacBitmap(hasDot), { width: 36, height: 36, scaleFactor: 2 })
  icon.setTemplateImage(true)
  return icon
}

export class OfficeTray {
  private tray: Tray | null = null
  private lastKey = ''
  /** 맥 아이콘에 새 버전 점이 찍혀 있는지 (바뀔 때만 다시 그린다) */
  private hasDot: boolean | null = null
  private last: OfficeSnapshot | null = null

  constructor(
    private actions: TrayMenuActions,
    private extra: () => Omit<TrayExtra, 'now'>,
  ) {}

  /** 스냅샷 없이 다시 그린다 (휴대폰 연결 상태처럼 스냅샷 밖의 값이 바뀌었을 때) */
  refresh() {
    if (this.last) this.update(this.last)
  }

  update(snap: OfficeSnapshot) {
    this.last = snap
    if (!snap.settings.isTrayOn) {
      this.tray?.destroy()
      this.tray = null
      this.lastKey = ''
      return
    }
    if (!this.tray) {
      // 맥 메뉴바는 코드로 그린 흑백 템플릿(AI 상자), 윈도우 알림 영역은 16px 전용 컬러 아이콘(배율 높은 화면은 trayWin@2x.png를 알아서 쓴다)
      const dir = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'build')
      this.hasDot = false
      this.tray = new Tray(IS_WINDOWS ? nativeImage.createFromPath(path.join(dir, 'trayWin.png')) : trayMacIcon(false))
      // 윈도우는 아이콘을 왼쪽 클릭해도 메뉴 대신 사무실이 열리는 게 익숙하다 (메뉴는 오른쪽 클릭)
      if (IS_WINDOWS) this.tray.on('click', () => this.actions.open())
    }
    // 새 버전 점은 맥 아이콘 오른쪽 위에 (시안). 메뉴 내용과 따로 바뀔 수 있어 먼저 본다
    const hasUpdate = Boolean(this.extra().update)
    if (!IS_WINDOWS && hasUpdate !== this.hasDot) {
      this.hasDot = hasUpdate
      this.tray.setImage(trayMacIcon(hasUpdate))
    }
    const items = buildTrayMenu(snap, { ...this.extra(), now: Date.now() }, this.actions)
    // 메뉴는 내용이 바뀔 때만 다시 만든다
    const key = menuKey(items)
    if (key === this.lastKey) return
    this.lastKey = key
    const count = attentionCount(snap)
    const isAuto = snap.autoApprove.isActive
    // 맥은 아이콘 옆 글자로 확인 필요 수 · '자동'(자동 승인 켜짐), 새 버전은 아이콘의 점(시안 desktop tray). 윈도우는 아이콘 옆 글자(setTitle)가 없어 툴팁에 넣는다
    const update = this.extra().update
    this.tray.setTitle(trayTitle(count, isAuto, false))
    this.tray.setToolTip([`AI Office ${this.extra().version}`, count ? t('tray.tooltipAttention', { n: count }) : '', isAuto ? t('tray.tooltipAuto') : '', update ? t('tray.tooltipUpdate', { version: update.version }) : ''].filter(Boolean).join(' · '))
    this.tray.setContextMenu(Menu.buildFromTemplate(items))
  }

  destroy() {
    this.tray?.destroy()
    this.tray = null
  }
}
