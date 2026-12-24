// 개발 미리보기 전용 가짜 '휴대폰·PC 연결': PC 모양 빌드(PC_SHELL=1)에서 연결 안내 창을 끝까지 눌러 보게 메모리 속 상태로 답한다
// 휴대폰 모양 빌드에서는 아무것도 하지 않는다. 앱에는 들어가지 않고, 값은 모두 예시다 (실제 열쇠·주소·이름 없음)
// 주소 쿼리: remote=off(연결 꺼짐) · mode=lan|router(연결 방식) · wsfull=1(PC 3대가 찬 목록)
//   + fakeShell의 ts= · tsacct= · tsdev= · nophone= · tsopen= · pcws= 도 그대로 먹는다
// 시험 조종 (콘솔·캡처 스크립트에서 window.__connectSim.…):
//   ts('notInstalled'|'needsLogin'|'stopped'|'running') · devices(목록|null) · phoneAsk('qr'|'code') · phoneTimeout() · qrExpire()
//   peerAsk('예시 노트북') · peerGrant() · peerDeny() · rotateCode()
// 다른 PC 연결 코드는 7KQ2M9XD4HTA만 맞는다. rotateCode() 뒤에는 이 PC가 보여 주는 코드가 3NR8W5YB6CJP로 바뀐다 (한 번 더 부르면 되돌아온다)

import qrcode from 'qrcode-generator'
import { SHELL } from '@/shell'
import { t } from '@shared/i18n'
import { normalizePairCode, type PairKind, type PeerSlotView, type PeerView } from '@shared/peerProtocol'
import type { OfficeApi, RemoteConnectFailReason, RemoteMode, RemoteStatus, TsDevice, TsState } from '@shared/types'
import { canAddWorkspace, canOpenWindow, cleanWorkspaceName, isWorkspaceColor, nextFreeColor, type WorkspacesState, type WorkspaceStatus, type WorkspaceView } from '@shared/workspace'
import { remoteStatus as shellStatus } from './fakeShell'

interface ConnectSim {
  ts(state: TsState): void
  devices(list: TsDevice[] | null): void
  phoneAsk(via?: 'qr' | 'code'): void
  phoneTimeout(): void
  qrExpire(): void
  /** isBoxed: 따로 뜬 상자가 이미 묻고 있는 요청 → peerBoxAnswer로 답한다 */
  peerAsk(label?: string, isBoxed?: boolean): void
  peerBoxAnswer(isAllowed: boolean): void
  peerGrant(): void
  peerDeny(): void
  rotateCode(): void
}
declare global {
  interface Window {
    __connectSim?: ConnectSim
  }
}

const QR_TTL_MS = 5 * 60_000
const ASK_TTL_MS = 2 * 60_000
const CLAIM_MS = 1000
const PORT = 47900
const TS_HOST = '100.101.102.103'
const LAN_HOST = '192.168.0.12'
const ROUTER_HOST = '203.0.113.10'
const PAIR_CODES = ['7KQ2M9XD4HTA', '3NR8W5YB6CJP']
const FINGERPRINT = 'AB12CD34'
const PC_NAMES = ['예시 노트북', '예시 데스크톱', '예시 미니 PC']
const ACCOUNT = { loginName: 'minji.example@example.com', displayName: '예시 사용자' }
const PHONE: TsDevice = { name: '예시 휴대폰', os: 'android', kind: 'phone', isOnline: true }

/** 예시 글자만 든 진짜 QR 그림 (main/remote/qr.ts와 같은 모양) */
function exampleQr() {
  const qr = qrcode(0, 'M')
  qr.addData('EXAMPLE', 'Byte')
  qr.make()
  return `data:image/svg+xml;base64,${btoa(qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true }))}`
}

/** 방식·Tailscale 상태에 따라 저절로 정해지는 칸을 맞춘다 (service.ts connectHost·listen과 같은 규칙) */
function settle(s: RemoteStatus): RemoteStatus {
  const connectHost = s.mode === 'tailscale' ? s.tsAddress : s.mode === 'lan' ? LAN_HOST : ROUTER_HOST
  const isNoNetwork = s.isEnabled && !connectHost
  return {
    ...s,
    connectHost,
    isLanOnly: s.mode === 'lan',
    lanOnly: s.mode === 'lan',
    isListening: s.isEnabled && !isNoNetwork,
    error: isNoNetwork ? 'no_network' : s.error === 'no_network' ? null : s.error,
    upnp: s.mode === 'router' && s.isEnabled ? { state: 'ok', externalAddress: ROUTER_HOST, isCarrierShared: false, isDoubleNat: false } : { state: 'off' },
    isTokenUsed: s.isTokenUsed || s.phones.length > 0,
  }
}

function install() {
  const params = new URLSearchParams(location.search)
  let seq = 0
  const newId = (kind: string) => `sim-${kind}${++seq}`

  // ── 이 PC의 원격 상태 ──
  const modeParam = params.get('mode')
  let status = settle({
    ...(structuredClone(shellStatus) as unknown as RemoteStatus),
    ...(modeParam === 'lan' || modeParam === 'router' ? { mode: modeParam } : {}),
    ...(params.get('remote') === 'off' ? { isEnabled: false, isQrReady: false } : {}),
    qrExpiresAt: null,
    deviceRequest: null,
    lastConnectFail: null,
  })
  const statusListeners = new Set<(s: RemoteStatus) => void>()
  const setStatus = (patch: Partial<RemoteStatus>) => {
    status = settle({ ...status, ...patch })
    statusListeners.forEach((cb) => cb(status))
    return status
  }
  // 새 QR: 기다리던 승인 요청은 사라지고, 연결된 휴대폰은 그대로
  const freshQr = (): Partial<RemoteStatus> => ({ isQrReady: true, qrExpiresAt: Date.now() + QR_TTL_MS, deviceRequest: null, isTokenUsed: false, phoneSeenAt: null })

  let askTimer: ReturnType<typeof setTimeout> | undefined
  let claimTimer: ReturnType<typeof setTimeout> | undefined
  const clearPhoneTimers = () => {
    clearTimeout(askTimer)
    clearTimeout(claimTimer)
  }
  const failPhone = (reason: RemoteConnectFailReason) => {
    const ip = status.deviceRequest?.ip ?? null
    clearPhoneTimers()
    setStatus({ ...freshQr(), lastConnectFail: { reason, at: Date.now(), ip } })
  }

  // ── 다른 PC: 이 PC를 보는 PC(slots) · 이 PC가 보는 PC(peers) · PC 목록(workspaces) ──
  let slots: PeerSlotView[] = []
  let peers: PeerView[] = []
  let codeIndex = 0
  const makePeer = (id: string, name: string, host: string, port = PORT): PeerView => ({ id, name, host, port, pairedAt: Date.now(), state: 'online' })

  const shellWorkspaces = window.officeWorkspaces
  let workspaces: WorkspacesState = { list: [], current: 'self' }
  const workspaceListeners = new Set<(s: WorkspacesState) => void>()
  const setWorkspaces = (list: WorkspaceView[]) => {
    workspaces = { ...workspaces, list }
    workspaceListeners.forEach((cb) => cb(workspaces))
  }
  const patchWorkspace = (id: string | undefined, patch: Partial<WorkspaceView>) => {
    if (!workspaces.list.some((w) => w.id === id)) return false
    setWorkspaces(workspaces.list.map((w) => (w.id === id ? { ...w, ...patch } : w)))
    return true
  }
  const setLastStatus = (next: WorkspaceStatus) => void patchWorkspace(workspaces.list.at(-1)?.id, { status: next })
  // pcws=가 만든 목록이 있으면 이어받고, wsfull=1이면 3대가 될 때까지 채운다
  const loadWorkspaces = async () => {
    if (shellWorkspaces) workspaces = await shellWorkspaces.state()
    const list = [...workspaces.list]
    if (params.get('wsfull') === '1')
      while (canAddWorkspace(list)) {
        const i = list.length
        list.push({ id: newId('ws'), peerId: newId('pc'), name: PC_NAMES[i], color: nextFreeColor(list), order: i, lastUsedAt: Date.now() - (3 - i) * 86_400_000, status: 'ready', pending: 0 })
      }
    workspaces = { ...workspaces, list }
    peers = list.map((w, i) => makePeer(w.peerId, w.name, `100.101.102.${110 + i}`))
  }
  const workspacesReady = loadWorkspaces()

  const office: Partial<OfficeApi> = {
    remoteStatus: async () => status,
    onRemoteStatus: (cb) => {
      statusListeners.add(cb)
      return () => void statusListeners.delete(cb)
    },
    refreshRemoteTailscale: async () => status,
    setRemoteMode: async (mode: RemoteMode) => (mode === status.mode ? status : setStatus({ mode, isLanNoticePending: false, isTsNoticePending: false })),
    setRemoteEnabled: async (isEnabled, port) => {
      if (isEnabled) return setStatus({ isEnabled, port: port ?? status.port, ...(status.isEnabled ? {} : freshQr()) })
      clearPhoneTimers()
      return setStatus({ isEnabled, isQrReady: false, qrExpiresAt: null, deviceRequest: null })
    },
    remoteQr: async () => {
      if (!status.isQrReady || !status.connectHost) return null
      return { image: exampleQr(), host: status.connectHost, lan: status.mode === 'router' ? LAN_HOST : null, port: status.port, expiresAt: status.qrExpiresAt ?? null }
    },
    regenerateRemoteQr: async () => {
      clearPhoneTimers()
      return setStatus(freshQr())
    },
    remoteDecideDevice: async (id, isApproved) => {
      const ask = status.deviceRequest
      if (!ask || ask.id !== id) return false
      if (!isApproved) {
        failPhone('denied')
        return true
      }
      clearPhoneTimers()
      setStatus({ deviceRequest: null })
      // 허락하면 휴대폰이 다음 요청 때 기기 열쇠를 받아 간다 — 그때 목록에 생기고 QR이 거둬진다
      claimTimer = setTimeout(() => {
        const now = Date.now()
        setStatus({ phones: [...status.phones, { id: newId('phone'), label: ask.label ?? '', createdAt: now, lastSeenAt: now }], phoneSeenAt: now, isQrReady: false, qrExpiresAt: null })
      }, CLAIM_MS)
      return true
    },
    revokeRemotePhone: async (phoneId) => setStatus({ phones: status.phones.filter((p) => p.id !== phoneId) }),
    openTailscaleApp: async () => {
      const result = params.get('tsopen')
      if (result === 'fail') return { ok: false, reason: 'failed' }
      if (result === 'missing') return { ok: false, reason: 'not_installed' }
      return { ok: true }
    },

    peerPairStart: async (kind: PairKind = 'peer') => {
      if (!status.isListening) throw new Error(t('peer.error.pair_off'))
      const code = PAIR_CODES[codeIndex]
      const host = status.mode === 'lan' ? LAN_HOST : TS_HOST
      setStatus({ pairOpen: kind })
      return { kind, code, host, port: PORT, fingerprint: FINGERPRINT, rotatedAt: status.pairRotatedAt, until: null, copyText: `${host}:${PORT} ${code}`, ...(kind === 'phone' ? {} : { qr: exampleQr() }) }
    },
    peerPairClose: async () => void setStatus({ pairOpen: null }),
    peerSlots: async () => slots,
    peerRevokeSlot: async (slotId) => {
      slots = slots.filter((s) => s.id !== slotId)
      setStatus({})
    },
    peerHoldViewAsk: async (isHeld) => console.log('[preview] peerHoldViewAsk', isHeld),
    peerDecideView: async (slotId, isAllowed) => {
      if (!slots.some((s) => s.id === slotId && s.viewPending)) return false
      slots = slots.map((s) => (s.id === slotId ? { ...s, view: isAllowed, viewPending: false } : s))
      setStatus({})
      return true
    },
    peerPairConnect: async (host, port, code) => {
      if (normalizePairCode(code) !== PAIR_CODES[0]) throw new Error(t('peer.error.wrong_code'))
      // 같은 주소로 다시 짝지으면 그 PC를 그대로 쓴다
      const old = peers.find((p) => p.host === host && p.port === port)
      const peer = old ?? makePeer(newId('pc'), PC_NAMES[peers.length % PC_NAMES.length], host, port)
      if (!old) peers = [...peers, peer]
      return { ...peer, fingerprint: FINGERPRINT }
    },
    peerList: async () => peers,
    peerUnpair: async (peerId) => {
      peers = peers.filter((p) => p.id !== peerId)
      patchWorkspace(workspaces.list.find((w) => w.peerId === peerId)?.id, { status: 'unpaired' })
    },
  }
  window.office = { ...window.office, ...office }

  window.officeWorkspaces = {
    state: async () => (await workspacesReady, workspaces),
    onChange: (cb) => {
      workspaceListeners.add(cb)
      return () => void workspaceListeners.delete(cb)
    },
    switchTo: async (target) => {
      if (shellWorkspaces) return shellWorkspaces.switchTo(target)
      console.log('[preview] switchTo', target)
      const w = workspaces.list.find((x) => x.id === target)
      return target === 'self' || (!!w && canOpenWindow(w.status))
    },
    add: async ({ peerId, name, color }) => {
      await workspacesReady
      const peer = peers.find((p) => p.id === peerId)
      const { list } = workspaces
      if (!peer) return { ok: false, code: 'unknown_peer' }
      if (list.some((w) => w.peerId === peerId)) return { ok: false, code: 'duplicate' }
      if (!canAddWorkspace(list)) return { ok: false, code: 'full' }
      const workspace = { id: newId('ws'), peerId, name: cleanWorkspaceName(name, peer.name), color: isWorkspaceColor(color) ? color : nextFreeColor(list), order: Math.max(-1, ...list.map((w) => w.order)) + 1, lastUsedAt: Date.now() }
      setWorkspaces([...list, { ...workspace, status: 'grantPending', pending: 0 }])
      return { ok: true, workspace }
    },
    update: async (id, { name, color }) => {
      const w = workspaces.list.find((x) => x.id === id)
      return !!w && patchWorkspace(id, { name: name === undefined ? w.name : cleanWorkspaceName(name, w.name), color: color ?? w.color })
    },
    requestGrant: async (id) => patchWorkspace(id, { status: 'grantPending' }),
    remove: async (id) => {
      if (!workspaces.list.some((w) => w.id === id)) return false
      setWorkspaces(workspaces.list.filter((w) => w.id !== id))
      return true
    },
  }

  window.__connectSim = {
    ts: (state) =>
      void setStatus(
        state === 'running'
          ? { tsState: state, tsAddress: TS_HOST, tsName: 'office-mac', tsAccount: ACCOUNT, tsDevices: status.tsDevices ?? [PHONE] }
          : { tsState: state, tsAddress: null, tsName: null, tsAccount: null, tsDevices: null },
      ),
    devices: (list) => void setStatus({ tsDevices: list }),
    phoneAsk: (via = 'qr') => {
      clearPhoneTimers()
      const now = Date.now()
      setStatus({ deviceRequest: { id: newId('ask'), ip: status.mode === 'tailscale' ? '100.101.102.120' : '192.168.0.23', label: via === 'code' ? PHONE.name : null, via, requestedAt: now, expiresAt: now + ASK_TTL_MS } })
      askTimer = setTimeout(() => failPhone('approval_timeout'), ASK_TTL_MS)
    },
    phoneTimeout: () => failPhone('approval_timeout'),
    qrExpire: () => void setStatus({ qrExpiresAt: Date.now() - 1000 }),
    peerAsk: (label = PC_NAMES[0], isBoxed = false) => {
      slots = [...slots, { id: newId('slot'), label, createdAt: Date.now(), lastSeenAt: Date.now(), view: false, viewPending: true, isAskedInBox: isBoxed }]
      setStatus({})
    },
    peerBoxAnswer: (isAllowed) => {
      slots = slots.map((s) => (s.viewPending ? { ...s, view: isAllowed, viewPending: false, isAskedInBox: false } : s))
      setStatus({})
    },
    peerGrant: () => setLastStatus('ready'),
    peerDeny: () => setLastStatus('grantDenied'),
    rotateCode: () => {
      codeIndex = 1 - codeIndex
      setStatus({ pairRotatedAt: Date.now() })
    },
  }
}

if (SHELL === 'desktop') install()
