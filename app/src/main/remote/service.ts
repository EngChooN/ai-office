// 원격 접속 묶음: 켜기·끄기, 키·토큰, HTTPS 서버, 공유기 포트(UPnP), 잠금 알림, 화면에 보낼 상태
// electron에 기대지 않는다 — 저장(DB·키 파일)·PC 알림은 밖에서 넣어 준다 (index.ts). 그래서 테스트가 그대로 띄워 볼 수 있다

import net from 'node:net'
import os from 'node:os'
import { t } from '../../shared/i18n/index.ts'
import { adoptConnectedPhone, APPROVAL_TIMEOUT_MS, AuthGuard, type AuthState, type PhoneGateEvent } from './auth.ts'
import { createSelfSignedCert, spkiFingerprint } from './cert.ts'
import { handleRequest, type RemoteOfficePort } from './handler.ts'
import { isValidQrPayload, lanForQr, peerQrImage, qrImage } from './qr.ts'
import { detectTailscale, isAllowedClient, parseTailscaleDevices, type TsDevices, isTailscaleClient, pickLanAddress, readDefaultGateway, readTailscaleCli, type TsCliResult, type TsInfo } from './lan.ts'
import { RemoteServer } from './server.ts'
import { shapeFor } from './capabilities.ts'
import { EventHub, type HubEvent } from './events.ts'
import { V2Routes, type V2Office } from './v2routes.ts'
import { PeerRoutes } from './peerRoutes.ts'
import { PairingWindow, type PairingInfo } from '../peer/pairing.ts'
import type { PairKind, PairWindowView, PeerSlotView, PhoneSlotView } from '../../shared/peerProtocol'
import type { AccessEntry, RemoteAutoFixResult, RemoteConnectFail, RemoteDeviceRequest, RemoteMode, RemoteQr, RemoteStatus, UpnpState } from '../../shared/types'
import * as upnp from './upnp.ts'

/** 기본 포트 (규격 8절 예시값 · 기획서 D4 확정 전 임시) */
export const DEFAULT_REMOTE_PORT = 47900
const ACCESS_KEEP = 20
const LEASE_RENEW_MS = 30 * 60_000
/** 전용 모드에서 네트워크 카드 주소가 바뀌었는지 보는 간격 */
export const NETWORK_WATCH_MS = 5000

/** DB에 저장하는 원격 설정 (Settings와 따로 둔다 — Settings는 스냅샷으로 화면에 가므로 토큰 해시가 새 나간다) */
export interface RemoteConfig extends AuthState {
  isEnabled: boolean
  port: number
  /** 휴대폰이 붙을 주소 (DDNS 이름·공인 IP). 비우면 공유기가 알려 준 외부 주소 */
  host: string
  /** 지금 토큰으로 휴대폰이 붙은 적이 있는지 — 없으면 켤 때 새 토큰을 내서 QR을 바로 보여 준다 (끊을 휴대폰이 없으니까) */
  isTokenUsed: boolean
  /** 같은 네트워크 전용 모드 — 공유기 포트를 열지 않고, 고른 내부 주소에만 귀를 열며, 사설 대역 밖의 연결은 끊는다. 신규 설치(저장된 설정 없음)는 true, 예전 설정은 false 유지 */
  lanOnly: boolean
  /** 예전 사용자에게 전용 모드 안내를 이미 보여 줬는지 (신규 설치는 처음부터 true) */
  isLanNoticeSeen: boolean
  /** 연결 방식 — 없으면(예전 설정) lanOnly로 정한다: true면 lan, 아니면 router. 신규 설치는 tailscale. lanOnly도 mode === 'lan'으로 계속 같이 저장한다(옛 버전으로 되돌려도 같은 동작) */
  mode?: RemoteMode
  /** 예전 사용자에게 Tailscale 안내를 이미 보여 줬는지 (신규 설치는 처음부터 true) */
  isTsNoticeSeen: boolean
}

export const DEFAULT_REMOTE_CONFIG: RemoteConfig = { isEnabled: false, port: DEFAULT_REMOTE_PORT, host: '', tokenHash: null, revoked: [], peers: [], phones: [], isTokenUsed: false, lanOnly: false, isLanNoticeSeen: false, isTsNoticeSeen: false }
/** 통로 자동 고치기가 찾아보는 번호 범위 (기본 포트부터 100개) */
export const AUTO_PORT_RANGE = { from: DEFAULT_REMOTE_PORT, to: DEFAULT_REMOTE_PORT + 99 }

/** 통로 자동 고치기 후보 (순수 함수): 지금 번호 다음부터 범위 끝까지, 그다음 범위 처음부터 — 지금 번호와 skip은 뺀다 */
export function portCandidates(current: number, range = AUTO_PORT_RANGE, skip: ReadonlySet<number> = new Set()): number[] {
  const out: number[] = []
  const size = range.to - range.from + 1
  const start = current >= range.from && current <= range.to ? current - range.from + 1 : 0
  for (let i = 0; i < size; i++) {
    const p = range.from + ((start + i) % size)
    if (p !== current && !skip.has(p)) out.push(p)
  }
  return out
}

/** 이 번호로 실제로 귀를 열 수 있는지 잠깐 열어 보고 닫는다 */
export function isPortFree(port: number, host?: string): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer()
    srv.once('error', () => resolve(false))
    srv.listen({ port, host, exclusive: true }, () => srv.close(() => resolve(true)))
  })
}

/** 앱을 끝낼 때 공유기 매핑 해제를 기다리는 최대 시간 */
export const SHUTDOWN_WAIT_MS = 3000

export interface RemoteDeps {
  office: RemoteOfficePort
  serverVersion: string
  /** 저장된 설정 (빈 칸은 기본값으로 채운다) */
  loadConfig(): Partial<RemoteConfig>
  saveConfig(c: RemoteConfig): void
  /** 키·인증서 (없으면 null, 파일은 있는데 읽거나 복호화하지 못하면 'unreadable') — 개인 키는 소유자만 읽게 저장한다 */
  loadKeys(): { keyPem: string; certPem: string } | 'unreadable' | null
  saveKeys(keys: { keyPem: string; certPem: string }): void
  /** 짝짓기 코드 저장·읽기 — 코드는 비밀이라 반드시 암호화해 저장해야 하고, 암호화를 못 쓰는 환경이면 저장하지 않는다 (없으면 앱을 껐다 켜면 코드가 사라진다). null을 저장하면 지운다 */
  loadPairing?(): { kind: PairKind; code: string } | null
  savePairing?(p: { kind: PairKind; code: string } | null): void
  /** PC 알림 (잠금 등) */
  alert(title: string, body: string): void
  /** 상태가 바뀌면 화면에 다시 보낸다 */
  changed(): void
  /** 공유기 포트 열기 (테스트에서 끈다) */
  upnp?: { find: typeof upnp.findGateway; add: typeof upnp.addPortMapping; remove: typeof upnp.deletePortMapping; external: typeof upnp.externalAddress } | null
  now?(): number
  /** 서버가 귀를 여는 주소 (테스트는 127.0.0.1). 비우면 모든 주소, 전용 모드면 고른 내부 주소 */
  listenHost?: string
  /** 네트워크 카드 목록 (테스트가 가짜를 넣는다) */
  networkInterfaces?: () => NodeJS.Dict<os.NetworkInterfaceInfo[]>
  /** 기본 게이트웨이(공유기) 주소 읽기 — 못 읽으면 null (테스트가 가짜를 넣는다) */
  gateway?: () => Promise<string | null>
  /** 카드 주소 변화 확인 간격 */
  networkWatchMs?: number
  /** Tailscale CLI(`tailscale status --json`) 읽기 — 테스트가 가짜를 넣는다 */
  tailscaleCli?: () => Promise<TsCliResult>
  /** 원격 v2: PC 화면과 같은 처리 함수 표·첨부 저장소 (없으면 v2는 404) */
  v2?: V2Office | null
  /** 다른 PC 연결(B컴 쪽): 짝짓기·해제·화면 보기 허락 요청 (없으면 /v2/pair·/v2/peer는 404) */
  peer?: { ownName(): string; onViewRequest?(slot: { id: string; label: string }): void } | null
  /** 새 휴대폰이 처음 연결할 때 PC 앞의 승인을 받는다 + QR 5분 만료 (앱은 켠다. 없으면 예전처럼 토큰이 맞으면 바로 연결 — 기존 테스트) */
  phoneApproval?: { qrTtlMs?: number; approvalTimeoutMs?: number } | boolean
  /** 통로 비었는지 확인·찾아볼 번호 범위 (테스트가 가짜를 넣는다) */
  isPortFree?: (port: number, host?: string) => Promise<boolean>
  portRange?: { from: number; to: number }
}

function isUsableCert(certPem: string) {
  try {
    spkiFingerprint(certPem)
    return true
  } catch {
    return false
  }
}

export class RemoteService {
  private config: RemoteConfig
  private guard: AuthGuard
  private server = new RemoteServer()
  private keys: { keyPem: string; certPem: string } | null = null
  private gateway: upnp.Gateway | null = null
  private upnpState: UpnpState = { state: 'off' }
  private renewTimer: ReturnType<typeof setInterval> | null = null
  private access: AccessEntry[] = []
  private error: RemoteStatus['error'] = null
  /** QR을 보여 주는 동안만 들고 있는 토큰 원문 — 시간 제한 없이, 휴대폰이 이 토큰으로 처음 붙거나 QR을 다시 만들거나 앱을 끌 때까지 */
  private shownToken: { token: string } | null = null
  private isReady = true
  /** 저장된 키를 못 읽어 새로 만들었는지 (PC 화면에 "새 QR로 다시 연결" 안내) */
  private isKeyRegenerated = false
  private deps: RemoteDeps
  /** 전용 모드: 지금 귀를 연 내부 주소·읽어 둔 공유기 주소·주소 변화 감시 */
  private boundLan: string | null = null
  private gatewayIp: string | null = null
  private watchTimer: ReturnType<typeof setInterval> | null = null
  private isGatewayWarned = false
  /** Tailscale 모드: 마지막으로 읽은 상태·지금 귀를 연 Tailscale 주소 */
  private ts: TsInfo = { state: 'notInstalled', address: null, name: null }
  /** 이 PC 화면 전용 — 계정·같은 계정 기기 (RemoteStatus.tsAccount·tsDevices). 로그·휴대폰 응답에는 나가지 않는다 */
  private tsDevices: TsDevices = { account: null, devices: null }
  private boundTs: string | null = null
  /** 새 휴대폰 승인: 지금 휴대폰 토큰을 어떻게 받았는지(QR·연결 코드)·코드로 받았으면 휴대폰 이름, 승인 창 시간 초과 타이머, 마지막 연결 실패 */
  private phoneVia: { via: 'qr' | 'code'; label: string | null } = { via: 'qr', label: null }
  private approvalTimer: ReturnType<typeof setTimeout> | null = null
  private lastConnectFail: RemoteConnectFail | null = null

  /** v2 이벤트 스트림 (SSE) */
  private hub: EventHub
  private v2: V2Routes | null

  constructor(deps: RemoteDeps) {
    // 원격 상태가 바뀔 때마다 PC 화면과 열린 v2 이벤트 스트림에 함께 알린다
    this.deps = { ...deps, changed: () => (deps.changed(), this.hub?.publish('remoteStatus', this.status())) }
    // 예전 "휴대폰에서 모든 기능 쓰기" 값(isFullAccess)이 저장돼 있어도 버린다 — 원격이 켜져 있으면 v2를 바로 쓴다 (대표 결정, v2 규격 12-1절)
    const { isFullAccess: _dropped, ...saved } = deps.loadConfig() as Partial<RemoteConfig> & { isFullAccess?: unknown }
    // 저장된 원격 설정이 없는 신규 설치만 전용 모드로 시작한다. 예전 설정(lanOnly 없음)은 지금처럼 밖에서도 붙고, 안내를 한 번 보여 준다
    const isFresh = Object.keys(saved).length === 0
    // 연결 방식: 저장된 값 그대로, 없으면 신규 설치는 Tailscale, 예전 사용자는 쓰던 방식(lanOnly)을 유지하고 Tailscale 안내를 한 번 보여 준다 (자동으로 바꾸지 않는다)
    // 세 값 밖(손상·수정된 파일)이면 저장된 mode를 버리고 lanOnly로 정한다 — 모르는 값이 모든 주소에 귀를 열지 않게
    const isKnownMode = saved.mode === 'tailscale' || saved.mode === 'lan' || saved.mode === 'router'
    const mode: RemoteMode = (isKnownMode ? saved.mode : undefined) ?? (isFresh ? 'tailscale' : saved.lanOnly ? 'lan' : 'router')
    this.config = { ...DEFAULT_REMOTE_CONFIG, ...saved, mode, lanOnly: mode === 'lan', isLanNoticeSeen: saved.isLanNoticeSeen ?? isFresh, isTsNoticeSeen: saved.isTsNoticeSeen ?? isFresh }
    // 1.x에서 연결한 휴대폰은 휴대폰 슬롯으로 옮기고 바로 저장한다 (새 QR을 내도 끊기지 않게, 다시 켜도 같은 슬롯이게)
    const adopted = adoptConnectedPhone(this.config, this.config.isTokenUsed)
    if (adopted !== this.config) {
      const { isDeviceToken: _moved, ...rest } = this.config
      this.config = { ...rest, ...adopted }
      deps.saveConfig(this.config)
    }
    this.guard = this.newGuard()
    const v2 = deps.v2
    this.hub = new EventHub({
      snapshot: () => v2?.call('snapshot', []) ?? null,
      remoteStatus: () => this.status(),
      // 휴대폰 토큰이든 피어 슬롯 토큰이든 살아 있어야 한다
      isTokenValid: (tokenHash) => this.guard.isValidHash(tokenHash),
      isViewSlot: (slotId) => this.guard.isViewSlot(slotId),
      // 예전 폰 화면(연결할 때 iso-office를 알리지 않음)에는 회사 레벨을 10까지만 (A4: 11 이상이면 화면이 멈춘다)
      shape: (event, data, capabilities) => (event === 'snapshot' ? shapeFor(capabilities, data) : data),
      now: () => this.now(),
    })
    this.v2 = v2
      ? new V2Routes({
          guard: this.guard,
          hub: this.hub,
          office: v2,
          now: () => this.now(),
          isReady: () => this.isReady,
          currentPort: () => this.config.port,
          onViewRequest: (slot) => {
            this.deps.peer?.onViewRequest?.(slot)
            // 화면이 peerSlots()의 viewPending을 다시 읽게
            this.deps.changed()
          },
          lanInfo: () => ({ lo: this.config.lanOnly, lan: this.lanHost(), ...(this.isTailscale ? { ts: true, tsHost: this.ts.address } : {}) }),
          peer: deps.peer
            ? new PeerRoutes({
                pairing: this.pairing,
                ownName: () => deps.peer!.ownName(),
                now: () => this.now(),
                onPaired: (r) => this.finishPairing(r),
                onPairFail: ({ ip, remaining }) => {
                  if (this.pairing.kind === 'phone') this.connectFailed({ reason: 'wrong_code', at: this.now(), ip, ...(remaining !== undefined ? { remaining } : {}) })
                },
                onUnpair: (slotId) => void this.revokePeerSlot(slotId),
              })
            : undefined,
        })
      : null
  }

  // ── 다른 PC 연결 (B컴 쪽, 설계서 1절) ──

  private pairing = new PairingWindow({
    onChange: () => {
      this.deps.savePairing?.(this.pairing.persisted())
      this.deps.changed()
    },
    onRotate: () => this.alertPairRotated(),
  })
  /** 저장된 짝짓기 코드를 이번 실행에서 이미 되살렸는지 (한 번만) */
  private isPairingRestored = false
  private lastRotateAlertAt = 0

  /** 코드를 3번 틀려 새 코드가 만들어졌다는 PC 알림 — 여러 곳에서 계속 틀려도 알림이 쏟아지지 않게 1분에 한 번만 */
  private alertPairRotated() {
    const t = this.now()
    if (t - this.lastRotateAlertAt < 60_000) return
    this.lastRotateAlertAt = t
    this.deps.alert('🔑 새 연결 코드가 만들어졌어요', '연결 코드를 3번 틀리게 입력해서 코드를 새로 바꿨어요. 설정에서 새 코드를 확인해 주세요. 내가 한 일이 아니라면 연결 코드를 꺼 주세요.')
  }

  private pairingInfo(): PairingInfo | null {
    if (!this.server.isListening || !this.keys) return null
    const host = this.connectHost()?.host
    return host ? { host, port: this.config.port, spki: spkiFingerprint(this.keys.certPem) } : null
  }

  /** 서버를 연 뒤: 열려 있는 짝짓기 창은 새 주소로 맞추고, 앱을 다시 켠 직후면 저장해 둔 코드로 창을 되살린다 */
  private syncPairing() {
    const info = this.pairingInfo()
    if (!info) return
    if (this.pairing.isOpen) return this.pairing.refreshInfo(info)
    if (this.isPairingRestored) return
    this.isPairingRestored = true
    const saved = this.deps.loadPairing?.()
    if (saved && (saved.kind === 'peer' || saved.kind === 'phone' || saved.kind === 'view') && typeof saved.code === 'string') this.pairing.open(saved.kind, info, saved.code)
  }

  /** 짝짓기 창 열기 (시간 제한 없음 — 사용자가 끌 때까지 같은 코드가 유지되고, 연결이 성공해도 닫히지 않는다). 같은 종류가 이미 열려 있으면 코드를 바꾸지 않고 그대로 돌려준다. 서버가 떠 있고 이 PC의 주소를 알아야 한다. 휴대폰용은 짝지을 때 새 토큰을 내므로 창을 여는 것만으로는 지금 휴대폰을 끊지 않는다 */
  async openPairing(kind: PairKind): Promise<PairWindowView | null> {
    if (!this.server.isListening || !this.keys) return null
    const host = this.connectHost()?.host
    if (!host) return null
    const spki = spkiFingerprint(this.keys.certPem)
    const info = { host, port: this.config.port, spki }
    if (this.pairing.kind !== kind) this.pairing.open(kind, info)
    else this.pairing.refreshInfo(info)
    const view = this.pairing.view()!
    // 다른 PC용은 토큰 없는 QR(연결 코드만)을 함께 — 휴대폰용은 기존 QR이 따로 있다
    return kind === 'peer' || kind === 'view' ? { ...view, qr: peerQrImage({ v: 1, kind: 'peer', host, port: this.config.port, spki, code: view.code, name: this.deps.peer?.ownName() ?? '', pv: 2 }) } : view
  }

  /** 코드 끄기: 창을 닫고 저장해 둔 코드도 지운다 (앱을 다시 켜도 되살아나지 않는다) */
  closePairing() {
    this.isPairingRestored = true
    this.pairing.close()
    this.deps.savePairing?.(null)
  }

  pairingView() {
    return this.pairing.view()
  }

  /** 짝짓기 성공: 피어면 새 슬롯, 휴대폰이면 새 휴대폰 토큰 */
  private finishPairing(r: { kind: PairKind; label: string }): { token: string; slotId?: string } | null {
    if (r.kind === 'phone') {
      // 휴대폰 열쇠는 한 개뿐이다. 코드로 짝지으면 늘 새 열쇠를 낸다 — 지금 QR의 열쇠를 함께 쓰면 QR로 온 휴대폰이 '코드로 온 휴대폰'으로 보이고,
      // 남은 시간이 짧은(곧 만료될) 열쇠를 줄 수도 있다. 전에 붙어 있던 휴대폰은 끊기고 PC의 QR도 새것으로 바뀐다
      this.replacePendingToken()
      this.save()
      this.phoneVia = { via: 'code', label: r.label && r.label !== 'phone' ? r.label : null }
      return { token: this.shownToken!.token }
    }
    const made = this.guard.addPeerSlot(r.label, this.now(), { view: r.kind === 'view' })
    if (!made) return null
    this.save()
    return { token: made.token, slotId: made.slot.id }
  }

  peerSlots(): PeerSlotView[] {
    return (this.guard.current.peers ?? []).map((p) => ({ id: p.id, label: p.label, createdAt: p.createdAt, lastSeenAt: p.lastSeenAt, view: Boolean(p.view), viewPending: this.guard.viewState(p.id) === 'pending' }))
  }

  /** B컴에서 슬롯을 지운다 (이 PC 앞에서 해제 / A컴이 unpair를 부름). 그 토큰의 연결은 곧 끊기고 진행 중이던 일은 취소된다 */
  revokePeerSlot(slotId: string) {
    const removed = this.guard.removePeerSlot(slotId)
    if (!removed) return false
    this.save()
    this.hub.closeSlot(slotId, 'token_revoked')
    return true
  }

  /**
   * 이 PC 앞에서 '화면 보기'를 허락(true)·거절·회수(false)한다. 연결이 이미 열려 있으면 모양이 달라지므로 닫고 새 연결로 다시 붙게 한다
   * (허락 → 휴대폰 모양으로 새로 시작, 회수 → 그 슬롯의 화면 연결 즉시 끊김). 다른 열쇠의 연결은 건드리지 않는다
   */
  setPeerView(slotId: string, isGranted: boolean) {
    if (!this.guard.setPeerView(slotId, isGranted)) return false
    this.save()
    this.hub.closeSlot(slotId, 'permission_changed')
    return true
  }

  isPeerViewPending(slotId: string) {
    return this.guard.viewState(slotId) === 'pending'
  }

  /** 이 PC 화면 안에서 '화면 보기' 요청을 허락(true)·거절(false). 기다리는 요청이 아니면 false (이미 정한 것을 뒤집지 않는다) */
  decidePeerView(slotId: string, isAllowed: boolean): boolean {
    if (typeof slotId !== 'string' || typeof isAllowed !== 'boolean') return false
    return this.isPeerViewPending(slotId) && this.setPeerView(slotId, isAllowed)
  }

  /** PC에서 일어난 이벤트를 열린 v2 이벤트 스트림에 보낸다 (원격이 켜져 있을 때만) */
  publish(event: HubEvent, data: unknown) {
    if (!this.server.isListening) return
    this.hub.publish(event, data)
  }

  private now() {
    return this.deps.now?.() ?? Date.now()
  }

  private newGuard() {
    const pa = this.deps.phoneApproval
    const gate = pa ? { isApproved: this.config.isTokenUsed, ...(typeof pa === 'object' ? pa : {}), onEvent: (e: PhoneGateEvent) => this.onPhoneGate(e) } : null
    // 알림은 종류마다 10분에 한 번 (AuthGuard가 합쳐서 부른다) — count는 그 사이 합친 횟수
    // 기기 토큰으로 바뀐 사실도 넘긴다 — 빠지면 앱을 다시 켠 뒤 이미 바뀐 기기 토큰을 claim으로 또 바꿀 수 있다
    return new AuthGuard({ tokenHash: this.config.tokenHash, revoked: this.config.revoked, peers: this.config.peers ?? [], phones: this.config.phones ?? [], ...(this.config.isDeviceToken ? { isDeviceToken: true } : {}) }, (scope, until, count) => {
      const at = new Date(until).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
      if (scope === 'global')
        this.deps.alert('⚠️ 원격 접속 실패가 많아요', `여러 곳에서 틀린 열쇠로 ${count}번 이상 연결하려 했어요. 내가 한 일이 아니라면 휴대폰 연결을 끄거나 QR을 다시 만들어 주세요.`)
      else this.deps.alert('🔒 원격 접속을 잠갔어요', count > 1 ? `연결 실패가 많은 ${count}곳을 15분씩 막았어요 (마지막은 ${at}까지).` : `한 곳에서 연결 실패가 많아 ${at}까지 그곳을 막아요.`)
      this.deps.changed()
    }, gate)
  }

  // ── 새 휴대폰 승인 (PC 앞에서 허락해야 처음 연결된다) ──

  private onPhoneGate(e: PhoneGateEvent) {
    if (e.type === 'request') {
      this.clearApprovalTimer()
      const wait = e.request.expiresAt - e.request.requestedAt
      // 휴대폰이 다시 묻지 않아도 시간이 지나면 거절로 끝내고 PC 화면에 알린다
      this.approvalTimer = setTimeout(() => {
        this.approvalTimer = null
        this.guard.expirePhoneRequest(Math.max(this.now(), e.request.expiresAt))
      }, wait)
      this.approvalTimer.unref?.()
      this.deps.alert(t('connect.device.askTitle'), t('connect.device.askBody', { sec: Math.round(wait / 1000) }))
      this.deps.changed()
      return
    }
    if (e.type === 'claimed') {
      // 승인받은 휴대폰이 기기 토큰으로 바꿔 받았다 — QR 토큰은 폐기됐으니 QR도 거두고 새 휴대폰 슬롯을 저장한다 (다른 휴대폰은 그대로)
      this.shownToken = null
      if (this.guard.claimedPhoneId && this.phoneVia.label) this.guard.labelPhoneSlot(this.guard.claimedPhoneId, this.phoneVia.label)
      this.save()
      return
    }
    this.clearApprovalTimer()
    // 반려·시간 초과로 끝난 QR은 다시 쓸 수 없다 — 새 QR을 바로 만들어 PC 화면이 끝난 QR·남은 시간을 계속 보이지 않게 한다
    // (그 휴대폰이 다시 물으면 auth가 끝난 이유를 그대로 알려 준다)
    if (e.reason !== 'qr_expired') {
      this.issueToken({ keepLimits: true })
      this.save()
    }
    this.connectFailed({ reason: e.reason === 'approval_denied' ? 'denied' : e.reason, at: e.at, ip: e.ip })
  }

  private clearApprovalTimer() {
    if (this.approvalTimer) clearTimeout(this.approvalTimer)
    this.approvalTimer = null
  }

  /** PC 화면에 연결 실패를 알린다 (RemoteStatus.lastConnectFail — at이 바뀌면 새 실패) */
  private connectFailed(fail: RemoteConnectFail) {
    this.lastConnectFail = fail
    this.deps.changed()
  }

  /** 승인 창에 보일 요청 */
  private deviceRequest(): RemoteDeviceRequest | null {
    const p = this.guard.phoneRequest
    return p ? { id: p.id, ip: p.ip, label: this.phoneVia.label, via: this.phoneVia.via, requestedAt: p.requestedAt, expiresAt: p.expiresAt } : null
  }

  /** PC 앞에서 새 휴대폰 승인(true)·반려(false). 기다리는 요청이 아니면 false. 승인하면 휴대폰의 다음 요청부터 연결된다 */
  decideDevice(id: string, isApproved: boolean): boolean {
    if (typeof id !== 'string' || typeof isApproved !== 'boolean') return false
    const done = this.guard.decidePhone(id, isApproved, this.now())
    if (!done) return false
    this.clearApprovalTimer()
    this.deps.changed()
    return true
  }

  // ── 연결 통로 자동으로 고치기 ──

  /** 통로 충돌(port_in_use) 등으로 못 켰을 때: 빈 번호를 찾아 설정을 바꾸고 다시 켠다. 새 번호로도 겹치면 다음 후보로 (3번까지) */
  async autoFixPort(): Promise<RemoteAutoFixResult> {
    if (!this.config.isEnabled) return { ok: false, reason: 'not_enabled', status: this.status() }
    const check = this.deps.isPortFree ?? isPortFree
    const host = this.deps.listenHost
    let attempts = 0
    for (const port of portCandidates(this.config.port, this.deps.portRange ?? AUTO_PORT_RANGE)) {
      if (attempts >= 3) break
      if (!(await check(port, host))) continue
      attempts++
      await this.enable(port)
      if (this.server.isListening && this.error === null) return { ok: true, port, status: this.status() }
      if (this.error !== 'port_in_use') return { ok: false, reason: 'start_failed', status: this.status() }
    }
    return { ok: false, reason: attempts > 0 ? 'start_failed' : 'no_free_port', status: this.status() }
  }

  private save() {
    // isDeviceToken은 guard 상태 그대로 — 새 QR(rotate)은 그 값을 빼므로, 예전 config의 true가 펼치기로 남지 않게 먼저 뺀다
    const { isDeviceToken: _stale, ...rest } = this.config
    this.config = { ...rest, ...this.guard.current, isTokenUsed: this.config.isTokenUsed || this.guard.isTokenUsed }
    this.deps.saveConfig(this.config)
    this.deps.changed()
  }

  /** 앱을 켤 때: 지난번에 켜 두었으면 다시 연다 (기본은 꺼짐) */
  async init() {
    // 전용·Tailscale 모드인데 지난 실행(밖에서도 붙던 때)의 공유기 포트 매핑이 남아 있을 수 있어 한 번 닫는다 (실패는 무시)
    if (this.config.mode !== 'router' && this.deps.upnp) {
      const u = this.deps.upnp
      try {
        const gw = await u.find()
        if (gw) await u.remove(gw, this.config.port)
      } catch {
        // 공유기가 없거나 거부해도 시작은 계속한다
      }
    }
    if (this.config.isEnabled) await this.open()
  }

  status(): RemoteStatus {
    const connectHost = this.connectHost()
    return {
      isEnabled: this.config.isEnabled,
      isListening: this.server.isListening,
      port: this.config.port,
      host: this.config.host,
      connectHost: connectHost?.host ?? null,
      isLanOnly: connectHost?.isLan ?? false,
      lanOnly: this.config.lanOnly,
      isLanNoticePending: !this.config.lanOnly && !this.config.isLanNoticeSeen,
      mode: this.mode,
      tsState: this.ts.state,
      tsAddress: this.ts.address,
      tsName: this.ts.name,
      tsAccount: this.tsDevices.account,
      tsDevices: this.tsDevices.devices,
      isTsNoticePending: !this.isTailscale && !this.config.isTsNoticeSeen,
      fingerprint: this.keys ? spkiFingerprint(this.keys.certPem) : null,
      upnp: this.upnpState,
      error: this.error,
      lockedUntil: this.guard.latestLock(this.now()),
      recentAccess: this.access,
      isQrReady: Boolean(this.shownToken),
      pairOpen: this.pairing.kind,
      pairRotatedAt: this.pairing.rotatedAt,
      qrExpiresAt: this.shownToken ? this.guard.qrExpiresAt : null,
      deviceRequest: this.deviceRequest(),
      lastConnectFail: this.lastConnectFail,
      isTokenUsed: this.config.isTokenUsed || this.guard.isTokenUsed || (this.guard.current.phones ?? []).length > 0,
      phones: this.phoneSlots(),
      phoneSeenAt: this.guard.phoneSeenAt,
      isFullAccess: true,
      isKeyRegenerated: this.isKeyRegenerated,
    }
  }

  private get mode(): RemoteMode {
    return this.config.mode ?? 'router'
  }

  private get isTailscale() {
    return this.mode === 'tailscale'
  }

  private connectHost(): { host: string; isLan: boolean } | null {
    // Tailscale 모드는 Tailscale 주소만 — 직접 입력·공유기 외부 주소·내부 주소는 쓰지 않는다
    if (this.isTailscale) return this.ts.address ? { host: this.ts.address, isLan: false } : null
    // 전용 모드는 직접 입력·공유기 외부 주소를 쓰지 않는다 — 내부 주소만
    if (this.config.lanOnly) {
      const lan = this.lanHost()
      return lan ? { host: lan, isLan: true } : null
    }
    if (this.config.host) return { host: this.config.host, isLan: false }
    if (this.upnpState.state === 'ok' && this.upnpState.externalAddress) return { host: this.upnpState.externalAddress, isLan: false }
    const lan = this.lanHost()
    return lan ? { host: lan, isLan: true } : null
  }

  /** 같은 와이파이 주소: 공유기와 이야기할 때 쓴 이 PC의 주소(UPnP가 찾은 것)가 가장 정확하고, 없으면 네트워크 카드에서 고른다 */
  private lanHost() {
    // Tailscale 모드는 100.x 밖의 연결을 끊으므로 같은 와이파이 주소를 알리지 않는다
    if (this.isTailscale) return null
    if (this.config.lanOnly) return this.pickLan()
    return this.gateway?.localAddress ?? this.pickLan()
  }

  private pickLan() {
    return pickLanAddress((this.deps.networkInterfaces ?? os.networkInterfaces)())
  }

  /**
   * 통로를 열고 닫는 일은 한 줄로 세워 차례로 한다. 켜기·자동으로 고치기와 5초 점검이 겹치면
   * 늦은 쪽이 'already started'로 실패해, 켜져 있는데도 start_failed가 남았다.
   * 안에서 enable·disable 등 줄을 서는 함수를 다시 부르면 서로 기다리므로 부르지 않는다
   */
  private inTurn<T>(run: () => Promise<T>): Promise<T> {
    const mine = this.lastTurn.then(run)
    this.lastTurn = mine.then(() => {}, () => {})
    return mine
  }
  private lastTurn: Promise<void> = Promise.resolve()

  /** 원격 켜기. 처음이면 인증서 키쌍과 토큰을 만들고 QR을 보여 줄 수 있게 한다 */
  async enable(port = this.config.port) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return this.status()
    const isAlreadyOn = await this.inTurn(() => this.turnOn(port))
    // 공유기 답은 오래 걸릴 수 있어 줄 밖에서 기다린다 (그동안에도 끌 수 있게)
    if (isAlreadyOn && this.mode === 'router' && this.upnpState.state !== 'ok' && this.upnpState.state !== 'trying') await this.mapPort()
    return this.status()
  }

  /** 이미 같은 포트로 켜져 있었으면 true. 포트가 다르면 닫고 새 포트로 연다 */
  private async turnOn(port: number): Promise<boolean> {
    if (this.server.isListening && port === this.config.port) return true
    if (this.server.isListening) await this.close()
    this.config = { ...this.config, port, isEnabled: true }
    // 처음이거나, 지금 토큰으로 붙은 휴대폰이 없으면 새 토큰을 내서 QR을 바로 보여 준다 (끊을 휴대폰이 없으니 안전).
    // 이미 붙은 휴대폰이 있으면 토큰을 그대로 둬서 그 휴대폰이 계속 붙게 한다 (원문이 없어 QR은 다시 만들어야 보인다)
    // 연결된 휴대폰이 있으면 대표 열쇠 자리가 비어 있어도 QR을 새로 내지 않는다 (새 휴대폰은 [휴대폰 추가]에서 QR 다시 만들기)
    if ((!this.config.tokenHash && !(this.guard.current.phones ?? []).length) || (!this.config.isTokenUsed && !this.guard.isTokenUsed && !this.shownToken)) this.issueToken()
    this.save()
    await this.open()
    return false
  }

  /** 원격 끄기: 포트·남은 연결·공유기 매핑을 모두 닫는다. 토큰은 그대로 (다시 켜면 같은 QR로 붙는다) */
  async disable() {
    await this.inTurn(async () => {
      this.config = { ...this.config, isEnabled: false }
      this.save()
      this.hub.closeAll('remote_disabled')
      await this.close()
    })
    return this.status()
  }

  /**
   * 연결 방식 바꾸기(tailscale · lan · router). 열린 연결은 끊기고 새 방식으로 다시 연다(토큰은 그대로).
   * lan·tailscale은 열린 공유기 매핑을 닫고, router는 모든 주소에 열고 공유기 포트를 다시 시도한다
   */
  async setMode(mode: RemoteMode) {
    if (!['tailscale', 'lan', 'router'].includes(mode)) return this.status()
    await this.inTurn(async () => {
      if (this.mode === mode) return
      this.config = { ...this.config, mode, lanOnly: mode === 'lan', isLanNoticeSeen: true, isTsNoticeSeen: true }
      this.save()
      if (this.server.isListening || this.error === 'no_network') {
        this.hub.closeAll('remote_disabled')
        await this.close()
        await this.open()
      }
    })
    return this.status()
  }

  /** 같은 네트워크 전용 모드 켜기·끄기 (옛 화면 호환) — 켜면 lan, 끄면 router */
  setLanOnly(isLanOnly: boolean) {
    if (this.config.lanOnly === isLanOnly) return Promise.resolve(this.status())
    return this.setMode(isLanOnly ? 'lan' : 'router')
  }

  /** Tailscale 상태를 지금 다시 읽는다. 서버가 켜져 있고 주소가 바뀌었으면 다시 연다. 화면이 3초마다 부른다 */
  async refreshTailscale() {
    // 다른 방식이면 상태만 읽는다 — 연결 안내 창이 방식을 바꾸기 전에(열린 연결을 끊기 전에) 이 PC의 Tailscale을 볼 수 있게. 화면이 물을 때만 온다
    if (this.isTailscale && this.config.isEnabled) await this.checkNetwork()
    else await this.readTailscale()
    return this.status()
  }

  /** Tailscale 안내(예전 사용자용)를 닫는다 (다시 보이지 않게) */
  dismissTsNotice() {
    if (!this.config.isTsNoticeSeen) {
      this.config = { ...this.config, isTsNoticeSeen: true }
      this.save()
    }
    return this.status()
  }

  private async readTailscale() {
    const cli = await (this.deps.tailscaleCli ?? readTailscaleCli)().catch((): TsCliResult => ({ kind: 'failed' }))
    const next = detectTailscale((this.deps.networkInterfaces ?? os.networkInterfaces)(), cli)
    // 계정·기기 이름은 켜져 있을 때만 의미가 있다 — 꺼짐·로그인 필요·못 읽음이면 '모름'
    const devices: TsDevices = next.state === 'running' && cli.kind === 'ok' ? parseTailscaleDevices(cli.out) : { account: null, devices: null }
    const isChanged = next.state !== this.ts.state || next.address !== this.ts.address || next.name !== this.ts.name || JSON.stringify(devices) !== JSON.stringify(this.tsDevices)
    this.ts = next
    this.tsDevices = devices
    if (isChanged) this.deps.changed()
  }

  /** 예전 사용자에게 보여 주는 첫 실행 안내를 닫는다 (다시 보이지 않게) */
  dismissLanNotice() {
    if (!this.config.isLanNoticeSeen) {
      this.config = { ...this.config, isLanNoticeSeen: true }
      this.save()
    }
    return this.status()
  }

  /** QR 다시 만들기: 새 토큰, 이전 토큰은 즉시 폐기, 열린 연결은 끊는다 */
  async regenerate() {
    this.replacePendingToken()
    this.save()
    await this.inTurn(async () => {
      if (!this.server.isListening) return
      await this.server.stop()
      await this.listen()
    })
    return this.status()
  }

  /** 휴대폰이 붙을 주소 바꾸기 (DDNS 이름·공인 IP, 비우면 자동) */
  setHost(host: string) {
    const h = host.trim()
    if (h && !/^[A-Za-z0-9.:[\]-]{1,255}$/.test(h)) return this.status()
    this.config = { ...this.config, host: h }
    this.save()
    return this.status()
  }

  /** 보여 줄 QR (토큰 원문이 메모리에 있을 때만 — 휴대폰이 붙은 뒤에는 다시 만들어야 한다) */
  qr(): RemoteQr | null {
    const shown = this.shownToken
    const host = this.connectHost()?.host
    if (!shown || !this.keys || !host) return null
    // 같은 와이파이의 휴대폰은 lan으로 먼저 붙는다 (공유기가 외부 주소로 되돌아 들어오기를 못 하는 집이 많다)
    const lan = lanForQr(host, this.lanHost())
    const isTs = this.isTailscale
    // pv = 이 PC가 아는 가장 높은 프로토콜 (v2 규격 2-1절). v는 1.0.x 앱이 거부하지 않게 계속 1
    const payload = { v: 1, host, port: this.config.port, token: shown.token, spki: spkiFingerprint(this.keys.certPem), ...(lan ? { lan } : {}), ...(this.v2 ? { pv: 2 } : {}), ...(this.config.lanOnly ? { lo: true } : {}), ...(isTs ? { ts: true } : {}) }
    if (!isValidQrPayload(payload)) return null
    return { image: qrImage(payload), host, lan: lan ?? null, port: payload.port, expiresAt: this.guard.qrExpiresAt }
  }

  /** 앱이 끝나는 중이면 503으로 답하고 포트를 닫는다 (공유기 매핑도 지운다) */
  async shutdown(waitMs = SHUTDOWN_WAIT_MS) {
    this.isReady = false
    this.hub.closeAll('shutdown')
    // 공유기가 답이 없어도 앱 종료를 오래 붙잡지 않는다 (매핑은 1시간 임대라 못 지워도 1시간 안에 사라진다)
    await Promise.race([this.close(), new Promise<void>((resolve) => setTimeout(resolve, waitMs).unref?.())])
  }

  /** 새 QR: 아직 짝짓기를 기다리는 열쇠만 바꾼다. 이미 연결된 휴대폰(휴대폰 슬롯)은 끊지 않는다 */
  private replacePendingToken() {
    const old = this.guard.current.tokenHash
    this.issueToken()
    if (old) this.hub.closeToken(old, 'token_revoked')
  }

  /** 연결된 휴대폰 목록 */
  phoneSlots(): PhoneSlotView[] {
    return (this.guard.current.phones ?? []).map((p) => ({ id: p.id, label: p.label, createdAt: p.createdAt, lastSeenAt: p.lastSeenAt }))
  }

  /** 휴대폰 한 대 끊기: 그 열쇠만 폐기하고 그 휴대폰의 연결을 바로 닫는다 */
  revokePhoneSlot(phoneId: string) {
    const removed = this.guard.removePhoneSlot(phoneId)
    if (removed) {
      this.save()
      this.hub.closeToken(removed.tokenHash, 'token_revoked')
    }
    return this.status()
  }

  private issueToken(opts: { keepLimits?: boolean } = {}) {
    this.ensureKeys()
    const { token } = this.guard.rotate(this.now(), opts)
    // 새 QR: 기다리던 승인 요청은 사라지고, 다시 QR로 받은 것으로 친다
    this.clearApprovalTimer()
    this.phoneVia = { via: 'qr', label: null }
    this.config = { ...this.config, isTokenUsed: false }
    this.shownToken = { token }
  }

  private ensureKeys() {
    if (this.keys) return
    const saved = this.deps.loadKeys()
    if (saved && saved !== 'unreadable' && isUsableCert(saved.certPem)) {
      this.keys = saved
      return
    }
    // 저장된 키를 못 읽으면(복호화 실패·예전 인코딩 버그로 만든 인증서 등) 새로 만든다 — 지문이 바뀌므로 휴대폰은 새 QR이 필요하다
    this.keys = createSelfSignedCert()
    this.deps.saveKeys(this.keys)
    if (saved) this.isKeyRegenerated = true
  }

  private async open() {
    this.ensureKeys()
    // 키를 새로 만들었으면 예전 QR은 지문이 달라 쓸 수 없다 → 새 토큰으로 QR을 바로 보여 준다
    if (this.isKeyRegenerated && !this.shownToken) {
      this.issueToken()
      this.save()
    }
    await this.listen()
    this.syncPairing()
    // 전용·Tailscale 모드는 공유기 포트를 열지 않는다 (UPnP 끔) — 대신 주소 변화를 지켜본다
    if (this.mode !== 'router') this.startWatch()
    else if (this.server.isListening) void this.mapPort()
  }

  /** 전용 모드: 게이트웨이를 읽어 두고(못 읽으면 사설 대역만 적용) 카드 주소가 바뀌는지 몇 초마다 본다 */
  private async refreshGateway() {
    this.gatewayIp = await (this.deps.gateway ?? readDefaultGateway)().catch(() => null)
    if (!this.gatewayIp && !this.isGatewayWarned) {
      this.isGatewayWarned = true
      console.warn('[remote] 공유기(기본 게이트웨이) 주소를 읽지 못해 사설 대역 필터만 적용해요')
    }
  }

  private startWatch() {
    if (this.watchTimer) return
    this.watchTimer = setInterval(() => void this.checkNetwork(), this.deps.networkWatchMs ?? NETWORK_WATCH_MS)
    this.watchTimer.unref?.()
  }

  private stopWatch() {
    if (this.watchTimer) clearInterval(this.watchTimer)
    this.watchTimer = null
  }

  /** 전용 모드에서 내부 주소가 바뀌었으면 새 주소로 다시 귀를 연다 (토큰·QR 유지, 열린 연결은 끊긴다). 감시 타이머가 부르고, 테스트도 직접 부른다 */
  async checkNetwork() {
    if (this.mode === 'router' || !this.config.isEnabled || this.isChecking) return
    this.isChecking = true
    try {
      // 상태 읽기는 몇 초 걸릴 수 있어 줄 밖에서 — 다시 열지는 차례가 왔을 때의 상태로 정한다 (그 사이에 껐거나 방식을 바꿨을 수 있다)
      if (this.isTailscale) await this.readTailscale()
      await this.inTurn(async () => {
        if (this.mode === 'router' || !this.config.isEnabled) return
        if (this.isTailscale) {
          const now = this.ts.address
          if (now === this.boundTs && (this.server.isListening || !now)) return
        } else if (this.pickLan() === this.boundLan && this.server.isListening) return
        this.hub.closeAll('remote_disabled')
        await this.server.stop()
        await this.listen()
      })
    } finally {
      this.isChecking = false
    }
  }
  private isChecking = false

  private async listen() {
    this.error = null
    // 전용 모드는 고른 내부 주소 하나에만 귀를 연다 (없으면 열지 않고 감시가 주소가 생기길 기다린다)
    // Tailscale 모드는 Tailscale 주소 하나에만 귀를 연다 (running이 아니면 열지 않고 감시가 켜지길 기다린다)
    if (this.isTailscale) {
      await this.readTailscale()
      this.boundTs = this.ts.address
      this.boundLan = null
      if (!this.ts.address) {
        this.error = 'no_network'
        return this.deps.changed()
      }
    }
    const lan = this.config.lanOnly ? this.pickLan() : null
    const host = this.isTailscale ? (this.deps.listenHost ?? this.ts.address) : this.config.lanOnly ? (this.deps.listenHost ?? lan) : this.deps.listenHost
    if (!this.isTailscale) this.boundLan = lan
    if (this.config.lanOnly) await this.refreshGateway()
    if (this.config.lanOnly && !lan) {
      this.error = 'no_network'
      return this.deps.changed()
    }
    try {
      await this.server.start({
        keyPem: this.keys!.keyPem,
        certPem: this.keys!.certPem,
        port: this.config.port,
        host: host ?? undefined,
        isAllowed: this.isTailscale ? isTailscaleClient : this.config.lanOnly ? (ip) => isAllowedClient(ip, this.gatewayIp) : undefined,
        handle: (req) =>
          req.url.startsWith('/v2/') && this.v2
            ? this.v2.call(req)
            : handleRequest(req, { guard: this.guard, office: this.deps.office, serverVersion: this.deps.serverVersion, now: this.now(), isReady: this.isReady }),
        // v2는 본문을 읽기 전에 앞단(인증 등)을 먼저 — 통과해야 /v2/call 본문을 1MB까지 받는다. v1은 16KB를 읽은 뒤 handleRequest가 판단
        precheck: (req) => (req.url.startsWith('/v2/') && this.v2 ? this.v2.precheck(req) : null),
        stream: (req, res, ctx) => this.v2?.stream(req, res, ctx) ?? false,
        onAccess: (entry) => {
          this.access = [entry, ...this.access].slice(0, ACCESS_KEEP)
          // 이 토큰으로 휴대폰이 처음 붙었으면 기억한다 (다음에 켤 때 토큰을 바꾸지 않게).
          // 붙었으니 QR(토큰 원문)도 거둔다 — 시간 제한이 없으므로 여기가 QR이 닫히는 곳이다
          if (this.guard.isTokenUsed && !this.config.isTokenUsed) {
            this.shownToken = null
            this.save()
          }
          this.deps.changed()
        },
      })
    } catch (e) {
      this.error = (e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? 'port_in_use' : 'start_failed'
    }
    this.deps.changed()
  }

  private async close() {
    this.stopWatch()
    if (this.renewTimer) clearInterval(this.renewTimer)
    this.renewTimer = null
    await this.server.stop()
    const gw = this.gateway
    this.gateway = null
    this.upnpState = { state: 'off' }
    if (gw && this.deps.upnp) await this.deps.upnp.remove(gw, this.config.port).catch(() => {})
    this.deps.changed()
  }

  /** 공유기 포트 열기 시도 — 실패해도 서버는 켜 둔다 (화면에 수동 안내) */
  private async mapPort() {
    const u = this.deps.upnp
    if (!u) return
    this.upnpState = { state: 'trying' }
    this.deps.changed()
    const gw = await u.find().catch(() => null)
    if (!gw) {
      this.upnpState = { state: 'failed', reason: 'no_gateway' }
      return this.deps.changed()
    }
    try {
      await u.add(gw, this.config.port)
      // 그 사이에 원격을 껐으면 바로 되돌린다
      if (!this.server.isListening) return void (await u.remove(gw, this.config.port).catch(() => {}))
      this.gateway = gw
      const ext = await u.external(gw).catch(() => null)
      this.upnpState = { state: 'ok', externalAddress: ext, isCarrierShared: Boolean(ext && upnp.isCarrierShared(ext)), isDoubleNat: Boolean(ext && upnp.isPrivateIpv4(ext)) }
      this.renewTimer = setInterval(() => void u.add(gw, this.config.port).catch(() => {}), LEASE_RENEW_MS)
      this.renewTimer.unref?.()
    } catch {
      this.upnpState = { state: 'failed', reason: 'refused' }
    }
    this.deps.changed()
  }
}
