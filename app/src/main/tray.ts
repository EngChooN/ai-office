import { app, Menu, nativeImage, Tray } from 'electron'
import path from 'node:path'
import type { OfficeSnapshot } from '../shared/types'
import { IS_WINDOWS } from './platform'
import { attentionCount, buildTrayMenu, menuKey, trayTitle, type TrayExtra, type TrayMenuActions } from './trayMenu'
import { t } from '../shared/i18n/index.ts'
import { trayMacBitmap } from './trayIconShape'

// 메뉴바(윈도우는 작업 표시줄 알림 영역) 상주: 창을 닫아도 확인 필요 수를 보여 주고, 메뉴에서 바로 결재·자동결재·멈추기를 한다
// 메뉴 내용은 trayMenu.ts (테스트 가능), 여기는 아이콘과 그리기만

// 맥 메뉴바 아이콘 그림(단색 말풍선 + 직원 실루엣 + 새 버전 점)은 trayIconShape.ts — 윈도우·안드로이드 작은 아이콘과 같은 모양을 쓴다
export { trayMacBitmap }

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
      // 맥 메뉴바는 코드로 그린 흑백 템플릿(말풍선 + 직원), 윈도우 알림 영역은 크기별로 따로 그린 컬러 그림(직원과 모니터)을 묶은 ICO.
      // 윈도우는 PNG를 주면 1배 그림 하나만 늘려 써서(@2x는 무시) 125·150% 배율에서 흐려진다. ICO 경로를 주면 시스템 작은 아이콘 크기(16·20·24·32…)에 맞는 그림을 고른다
      const dir = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), 'build')
      this.hasDot = false
      this.tray = new Tray(IS_WINDOWS ? path.join(dir, 'trayWin.ico') : trayMacIcon(false))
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
