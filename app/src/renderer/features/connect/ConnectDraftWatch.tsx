import { useEffect } from 'react'
import { useOffice } from '@/store'
import { sanitizeConnectGuide } from '@shared/connectGuide'
import { settleDraft, type SeenDevices } from '@shared/connectFlow'
import { saveConnectGuide } from './guideStore'

// 안내 창이 닫혀 있거나 다른 화면에 있을 때 연결이 끝나도 '하던 안내'를 지운다 (판단은 connectFlow.settleDraft).
// 하던 안내가 있을 때만 그 종류의 기기 목록을 본다. App이 PC 화면에 하나만 그린다

export function ConnectDraftWatch() {
  const watching = useOffice((s) => {
    const { draft } = sanitizeConnectGuide(s.settings.connectGuide)
    return !draft ? null : draft.target === 'phone' ? 'phone' : draft.direction
  })
  useEffect(() => {
    if (!watching) return
    let isActive = true
    const settle = (seen: SeenDevices) => {
      if (isActive) saveConnectGuide((g) => settleDraft(g, seen))
    }
    const stop = watch(watching, settle)
    return () => {
      isActive = false
      stop?.()
    }
  }, [watching])
  return null
}

function watch(kind: 'phone' | 'in' | 'out', settle: (seen: SeenDevices) => void): (() => void) | undefined {
  const { office, officeWorkspaces } = window
  if (kind === 'in') {
    void officeWorkspaces?.state().then((s) => s && settle({ workspaces: s.list }), () => {})
    return officeWorkspaces?.onChange((s) => settle({ workspaces: s.list }))
  }
  if (kind === 'phone') {
    void office.remoteStatus().then((s) => settle({ phones: s.phones }), () => {})
    return office.onRemoteStatus((s) => settle({ phones: s.phones }))
  }
  // 이 PC를 보는 PC 목록은 따로 알리지 않는다 — 허락하면 원격 상태가 새로 오므로 그때 다시 읽는다
  const read = () => void office.peerSlots().then((slots) => slots && settle({ slots }), () => {})
  read()
  return office.onRemoteStatus(read)
}
