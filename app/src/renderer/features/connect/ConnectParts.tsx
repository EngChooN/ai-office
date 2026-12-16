import { useState } from 'react'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import type { RemoteMode, RemoteStatus } from '@shared/types'
import { TAILSCALE_DOWNLOAD_URL } from '../RemoteSection'
import { askConfirm } from '../settingsKit'

// 설정 › 연결과 연결 안내 창(ConnectGuideDialog)이 같이 쓰는 조각: Tailscale 설치 링크 · 연결 방식 고르기 · 연결 켜기

/** Tailscale 공식 다운로드 페이지만 연다 (설치 파일을 대신 배포하지 않는다) */
export const TAILSCALE_LINKS = { pc: TAILSCALE_DOWNLOAD_URL, ios: `${TAILSCALE_DOWNLOAD_URL}/ios`, android: `${TAILSCALE_DOWNLOAD_URL}/android` } as const

export const MODES: { mode: RemoteMode; label: 'connect.mode.lan' | 'connect.mode.tailscale' | 'connect.mode.router'; desc: 'connect.mode.lanDesc' | 'connect.mode.tailscaleDesc' | 'connect.mode.routerDesc'; short: 'connect.mode.lanShort' | 'connect.mode.tailscaleShort' | 'connect.mode.routerShort' }[] = [
  { mode: 'tailscale', label: 'connect.mode.tailscale', desc: 'connect.mode.tailscaleDesc', short: 'connect.mode.tailscaleShort' },
  { mode: 'lan', label: 'connect.mode.lan', desc: 'connect.mode.lanDesc', short: 'connect.mode.lanShort' },
  { mode: 'router', label: 'connect.mode.router', desc: 'connect.mode.routerDesc', short: 'connect.mode.routerShort' },
]

/** 연결 방식 바꾸기·켜기 — 설정 카드와 연결 안내 창이 같은 규칙을 쓴다 */
export function useConnectActions(status: RemoteStatus | null, setStatus: (s: RemoteStatus) => void) {
  const [isBusy, setIsBusy] = useState(false)
  const [isModeChanged, setIsModeChanged] = useState(false)
  const changeMode = async (mode: RemoteMode) => {
    if (!status || mode === status.mode) return
    if (status.isEnabled && status.isTokenUsed && !(await askConfirm({ title: t('v3set.link.modeConfirm.title'), desc: t('v3set.link.modeConfirm.desc'), confirmLabel: t('v3set.link.modeConfirm.ok') }))) return
    setStatus(await window.office.setRemoteMode(mode))
    // 주소가 바뀌므로 이미 연결해 둔 휴대폰은 QR을 다시 찍어야 할 수 있다
    if (status.isEnabled) setIsModeChanged(true)
  }
  // 켜기: 안전 한 줄을 읽고 누른 것이므로 업데이트 안내(RemoteUpgradeNotice)는 띄우지 않는다
  const turnOn = async () => {
    if (!status) return
    setIsBusy(true)
    try {
      const next = await window.office.setRemoteEnabled(true, status.port)
      setStatus(next)
      if (next.isEnabled) void window.office.updateSettings({ isFullAccessNoticeSeen: true })
    } finally {
      setIsBusy(false)
    }
  }
  return { isBusy, isModeChanged, changeMode, turnOn }
}

/** 연결 방식 세 갈래 (추천이 맨 위) */
export function ModePicker({ status, onPick }: { status: RemoteStatus; onPick: (m: RemoteMode) => void }) {
  return (
    <div className="grid gap-2">
      {MODES.map((m) => (
        <button key={m.mode} type="button" aria-pressed={status.mode === m.mode} onClick={() => onPick(m.mode)} className={cn('hover:bg-accent flex flex-col gap-1 rounded-lg border p-3 text-left', status.mode === m.mode && 'border-primary bg-accent')}>
          <span className="text-sm font-medium">{t(m.label)}</span>
          <span className="text-muted-foreground text-xs">{t(m.desc)}</span>
        </button>
      ))}
      <p className="text-muted-foreground text-xs">{t('connect.mode.unsure')}</p>
    </div>
  )
}
