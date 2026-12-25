// 원격 인증: 토큰(원문은 저장하지 않고 해시만) · 폐기 목록 · 실패 횟수 제한(IP별·전체) · 요청 속도 제한
// 수치는 규격 7절·9절. 시각은 밖에서 받아 테스트에서 시간을 돌릴 수 있게 한다

import crypto from 'node:crypto'

const TOKEN_BYTES = 32
/** 폐기 목록은 최근 20개만 (더 오래된 토큰은 그냥 unauthorized) */
const REVOKED_KEEP = 20
const WINDOW_MS = 10 * 60_000
const LOCK_MS = 15 * 60_000
const IP_FAILURES_MAX = 5
const GLOBAL_FAILURES_MAX = 20
/** 실패를 기억하는 IP 수 상한 — 넘으면 오래된 것부터 버린다 (많은 주소로 메모리를 채우지 못하게) */
const IP_TRACK_MAX = 5000
/** 같은 종류의 PC 알림은 10분에 한 번만 (그 사이 일은 다음 알림에 횟수로 합친다) */
const ALERT_INTERVAL_MS = 10 * 60_000
/** 이 횟수마다 한 번씩 10분 지난 실패·풀린 잠금을 쓸어낸다 */
const SWEEP_EVERY = 100
const RATE_WINDOW_MS = 60_000
/** 토큰당 분당 요청 수 (v1·v2 합산, v2 규격 9절 — v1의 120에서 늘림) */
const RATE_MAX = 300
/** 브라우저 화면 통로(/v2/browser)는 따로 센다 — 그림·누르기가 잦아 다른 요청의 몫을 쓰지 않게 */
const BROWSER_RATE_MAX = 3000
/** 휴대폰 연결 QR(토큰 원문)의 유효 시간 — 이 안에 처음 연결을 시작해야 한다 (시안 5분) */
export const QR_TTL_MS = 5 * 60_000
/** 새 휴대폰이 처음 연결할 때 PC 앞에서 승인을 기다리는 시간 — 넘으면 거절(approval_timeout) */
export const APPROVAL_TIMEOUT_MS = 2 * 60_000
/** 기기 토큰을 내준 뒤 응답이 끊겼을 때 같은 휴대폰이 QR 토큰으로 다시 받아 갈 수 있는 시간 (기기 토큰이 한 번 쓰이면 바로 끝) */
export const CLAIM_RETRY_MS = 2 * 60_000

/** 무작위 32바이트 → base64url 43자 (패딩 없음) */
export const newToken = () => crypto.randomBytes(TOKEN_BYTES).toString('base64url')

export const hashToken = (token: string) => crypto.createHash('sha256').update(token, 'utf8').digest('hex')

/**
 * 연결·잠금을 셀 때 쓰는 주소 키: IPv4는 그대로, IPv6는 앞 64비트(/64)로 묶는다.
 * IPv6는 한 사람이 /64 안의 주소를 마음대로 바꿀 수 있어 주소 단위로 세면 한도·잠금을 피해 간다
 */
export function ipKey(ip: string) {
  const addr = ip.replace(/^::ffff:/i, '').replace(/%.*$/, '')
  if (!addr.includes(':') || addr.endsWith('/64')) return addr
  const [head, tail, ...more] = addr.split('::')
  if (more.length > 0 || /[^0-9a-f:]/i.test(addr)) return addr
  const h = head === '' ? [] : head.split(':')
  const t = tail === undefined || tail === '' ? [] : tail.split(':')
  const groups = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t]
  if (groups.length !== 8 || groups.some((g) => g.length < 1 || g.length > 4)) return addr
  return `${groups.slice(0, 4).map((g) => g.toLowerCase().padStart(4, '0')).join(':')}::/64`
}

/** 해시끼리 상수 시간 비교 (길이가 다르면 바로 false — 해시라 길이로 알 수 있는 것은 없다) */
export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, 'hex')
  const y = Buffer.from(b, 'hex')
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y)
}

/** "Authorization: Bearer <token>" 헤더에서 토큰만 꺼낸다 (형식이 틀리면 null) */
export function bearerToken(header: string | undefined) {
  const m = header?.match(/^Bearer ([A-Za-z0-9_-]{1,200})$/)
  return m ? m[1] : null
}

/** 다른 PC(피어)에 내준 토큰 한 칸 — 휴대폰 토큰과 따로 두고 끊을 수 있다 (설계서 1-1). 해시만 저장한다 */
export interface PeerSlot {
  id: string
  label: string
  tokenHash: string
  createdAt: number
  lastSeenAt: number | null
  /** '화면 보기' 권한 — 이 열쇠로 휴대폰과 같은 화면 연결(/v2/call 전체·/v2/events 휴대폰 모양)을 쓴다. 저쪽 PC 앞에서 허락해야만 true (기존 짝은 없음 = 허락 전) */
  view?: boolean
}

/** 피어 슬롯 최대 수 */
export const PEER_SLOTS_MAX = 8

/** 승인받아 기기 토큰으로 바꿔 받은 휴대폰 한 대 — 대수만큼 있고 각각 끊을 수 있다. 해시만 저장한다 */
export interface PhoneSlot {
  id: string
  label: string
  tokenHash: string
  createdAt: number
  lastSeenAt: number | null
}

/** 휴대폰 슬롯 최대 수 */
export const PHONE_SLOTS_MAX = 8

export interface AuthState {
  /** 지금 쓰는 토큰의 해시 (원격을 처음 켜기 전에는 null) */
  tokenHash: string | null
  /** 폐기한 토큰 해시 (최근 순) */
  revoked: string[]
  /** 피어 슬롯 (없으면 빈 목록 — 예전 저장값은 그대로 읽는다) */
  peers?: PeerSlot[]
  /** 승인받은 휴대폰들 (없으면 빈 목록). tokenHash는 아직 짝짓기를 기다리는 새 QR의 열쇠 한 개뿐 — 연결된 휴대폰은 여기 따로 */
  phones?: PhoneSlot[]
  /** 지금 휴대폰 토큰이 승인 뒤 바꿔 받은 기기 토큰인지 (QR·연결 코드에 실린 토큰이 아님 — 다시 바꿔 받을 수 없다). 예전 저장값은 없음 = QR 토큰 */
  isDeviceToken?: boolean
}

function migrateDevicePhone(state: AuthState): AuthState {
  const { isDeviceToken: _legacy, ...rest } = state
  const phones = state.phones ?? []
  if (phones.length >= PHONE_SLOTS_MAX) return { ...rest, tokenHash: null, revoked: [state.tokenHash!, ...state.revoked].slice(0, REVOKED_KEEP), phones }
  return { ...rest, tokenHash: null, phones: [...phones, { id: crypto.randomBytes(6).toString('base64url'), label: '', tokenHash: state.tokenHash!, createdAt: 0, lastSeenAt: null }] }
}

/**
 * 앱을 켤 때 한 번: 대표 자리에 남아 있는 '이미 연결된 휴대폰'의 열쇠를 휴대폰 슬롯으로 옮긴다 — 안 옮기면 새 QR을 내는 순간(rotate) 그 휴대폰이 끊긴다.
 * 1.x는 휴대폰 한 대를 대표 자리에 두고 붙은 적 있음(isTokenUsed)만 적었다. 2.0.0-beta.1이 한 번 저장한 1.x 값은 phones: []가 붙어 있어 phones 유무로는 가릴 수 없다.
 * isTokenUsed는 새 QR을 낼 때마다 false가 되고 PC 앞의 승인을 통과해야만 true가 된다 → 승인 전 QR 열쇠는 절대 옮기지 않는다 (옮기면 승인 없이 붙는다).
 * 슬롯이 가득 차 있으면 그대로 둔다 (지금 붙는 휴대폰을 여기서 끊지 않는다)
 */
export function adoptConnectedPhone(state: AuthState, isTokenUsed: boolean): AuthState {
  if (isTokenUsed !== true || !state.tokenHash || (state.phones ?? []).length >= PHONE_SLOTS_MAX) return state
  return migrateDevicePhone(state)
}

/** 인증을 통과한 토큰 칸: 'phone' 또는 'peer:<슬롯 id>' */
export type AuthSlot = 'phone' | `peer:${string}`

/** 새 휴대폰 승인 단계에서 휴대폰에 돌려주는 코드: 승인 대기 · 반려 · 승인 시간 초과 · QR 만료 */
export type PhoneGateCode = 'approval_pending' | 'approval_denied' | 'approval_timeout' | 'qr_expired'

export type AuthResult =
  | { ok: true; slot: AuthSlot; isClaimRetry?: boolean; phoneId?: string }
  | { ok: false; code: 'unauthorized' | 'token_revoked' }
  | { ok: false; code: 'auth_locked'; retryAt: number }
  | { ok: false; code: PhoneGateCode; expiresAt?: number }

/** 승인을 기다리는 새 휴대폰 (PC 화면 승인 창) */
export interface PhoneRequest {
  id: string
  ip: string
  requestedAt: number
  /** 이때까지 결정이 없으면 approval_timeout으로 거절 */
  expiresAt: number
}

/** 승인 단계 알림: 새 요청 · 거절로 끝남(반려·시간 초과·QR 만료) · 승인된 휴대폰이 기기 토큰으로 바꿔 받음. 같은 토큰의 만료는 한 번만 알린다 */
export type PhoneGateEvent =
  | { type: 'request'; request: PhoneRequest }
  | { type: 'closed'; reason: 'approval_denied' | 'approval_timeout' | 'qr_expired'; ip: string; at: number }
  | { type: 'claimed'; ip: string; at: number }

/** 새 휴대폰 승인 단계 설정. 없으면(테스트·예전 동작) 코드가 맞으면 바로 연결 */
export interface PhoneGateOptions {
  /** 지금 휴대폰 토큰이 이미 승인된(등록된) 기기 것인지 — 저장된 isTokenUsed */
  isApproved: boolean
  qrTtlMs?: number
  approvalTimeoutMs?: number
  onEvent?(e: PhoneGateEvent): void
}

/** 승인 단계의 판단 (순수 함수 — 테스트용): 지금 휴대폰 토큰 요청에 무엇을 돌려줄지 */
export function phoneGateDecision(
  g: { approved: boolean; closed: 'approval_denied' | 'approval_timeout' | null; pending: PhoneRequest | null; issuedAt: number | null },
  now: number,
  qrTtlMs: number,
): 'ok' | 'denied' | 'timeout' | 'pending' | 'pending_timeout' | 'expired' | 'request' {
  if (g.approved) return 'ok'
  if (g.closed === 'approval_denied') return 'denied'
  if (g.closed === 'approval_timeout') return 'timeout'
  if (g.pending) return now >= g.pending.expiresAt ? 'pending_timeout' : 'pending'
  // 발급 시각을 모르면(앱을 다시 켜기 전에 낸 QR) 만료로 본다
  if (g.issuedAt === null || now - g.issuedAt > qrTtlMs) return 'expired'
  return 'request'
}

/**
 * PC 알림용: 'ip' = 주소를 15분 잠갔음(until = 풀리는 시각), 'global' = 여러 곳 합쳐 실패가 많음(잠그지는 않고 알리기만, until = 알린 시각).
 * 같은 종류는 10분에 한 번만 부른다. count = 지난 알림 뒤로 합친 횟수 ('ip'는 잠근 주소 수, 'global'은 틀린 시도 수).
 * 화면 문구에만 쓰고 휴대폰 응답에는 드러내지 않는다
 */
export type LockListener = (scope: 'ip' | 'global', until: number, count: number) => void

export class AuthGuard {
  private ipFailures = new Map<string, number[]>()
  private globalFailures: number[] = []
  private ipLocks = new Map<string, number>()
  private checks = 0
  /** 지금 토큰으로 인증에 성공한 적이 있는지 (휴대폰이 이 토큰으로 붙어 있는지 — 재발급하면 false) */
  private isUsed = false
  /** 휴대폰 열쇠로 마지막에 인증에 성공한 시각 (메모리만 — 앱을 다시 켜면 null, 재발급하면 null) */
  private phoneSeen: number | null = null
  private rates = new Map<string, number[]>()
  /** '화면 보기' 허락을 기다리는 슬롯 (메모리 값 — 앱을 껐다 켜면 상대가 hello로 다시 요청한다) */
  private viewPending = new Set<string>()
  private state: AuthState
  private onLock: LockListener
  /** 종류별 마지막 알림 시각과 그 뒤로 쌓인 횟수 */
  private alerted: Record<'ip' | 'global', { at: number; pending: number }> = { ip: { at: -Infinity, pending: 0 }, global: { at: -Infinity, pending: 0 } }

  /** 새 휴대폰 승인 단계 (없으면 꺼짐) */
  private gateOpts: PhoneGateOptions | null
  /**
   * approvedIp: PC 앞에서 승인한 요청자의 주소 키 — 기기 토큰으로 바꾸기 전까지는(처음 붙은 뒤에도) 같은 토큰이라도 다른 주소는 거절하고, 기기 토큰으로 바꿔 받기도 이 주소에서만 된다.
   * 기기 토큰으로 바꾼 뒤에는 주소가 바뀌어도(와이파이→LTE) 붙는다. 예전에 승인된 토큰(앱을 다시 켠 뒤)은 null — 주소에 묶지 않는다
   */
  private gate: { approved: boolean; approvedIp: string | null; closed: 'approval_denied' | 'approval_timeout' | null; pending: PhoneRequest | null; issuedAt: number | null; isExpiredNotified: boolean }
  /** 반려·시간 초과로 끝난 뒤 바꾼 토큰: 그 휴대폰이 다시 물으면 token_revoked 대신 끝난 이유를 그대로 알려 준다 (바로 앞 하나만) */
  private closedToken: { hash: string; code: 'approval_denied' | 'approval_timeout' } | null = null
  /**
   * 방금 기기 토큰으로 바꿔 준 QR 토큰: 응답이 끊겼을 때 같은 주소가 until 전에 claimDeviceToken을 다시 부르면 같은 기기 토큰을 다시 준다.
   * 기기 토큰이 처음 쓰이거나 시간이 지나면 지운다 — 그 뒤 QR 토큰은 완전히 폐기 (메모리만 — 앱을 다시 켜면 없음)
   */
  /** 방금 기기 토큰으로 바꿔 받은 휴대폰 슬롯 id (서비스가 이름을 붙이려고 읽는다) */
  claimedPhoneId: string | null = null
  private claim: { qrHash: string; device: string; ip: string; until: number } | null = null

  // (테스트가 타입만 지우고 돌리므로 생성자 매개변수 속성은 쓰지 않는다)
  constructor(state: AuthState, onLock: LockListener = () => {}, phoneGate: PhoneGateOptions | null = null) {
    // 예전 저장값: 기기 토큰으로 바꿔 받은 휴대폰 1대가 대표 토큰 자리에 있었다 — 휴대폰 슬롯으로 옮기고 대표 자리는 비운다
    this.state = state.isDeviceToken && state.tokenHash ? migrateDevicePhone(state) : state
    this.onLock = onLock
    this.gateOpts = phoneGate
    this.gate = { approved: phoneGate?.isApproved ?? true, approvedIp: null, closed: null, pending: null, issuedAt: null, isExpiredNotified: false }
  }

  /** 승인 단계가 켜져 있는지 */
  get isPhoneGateOn() {
    return this.gateOpts !== null
  }

  /** 지금 승인을 기다리는 새 휴대폰 (없으면 null) */
  get phoneRequest(): PhoneRequest | null {
    return this.gate.pending
  }

  /** 지금 QR(휴대폰 토큰 원문)이 만료되는 시각 — 승인 단계가 꺼져 있거나, 이미 승인됐거나, 발급 시각을 모르면 null */
  get qrExpiresAt(): number | null {
    if (!this.gateOpts || this.gate.approved || this.gate.issuedAt === null) return null
    return this.gate.issuedAt + (this.gateOpts.qrTtlMs ?? QR_TTL_MS)
  }

  /** PC 앞에서 승인(true)·반려(false). 지금 기다리는 요청 id가 아니거나 마감이 지났으면(PC가 잠든 사이 등) false — 마감이 지났으면 시간 초과로 끝낸다 */
  decidePhone(id: string, isApproved: boolean, now: number = Date.now()): boolean {
    const p = this.gate.pending
    if (!p || p.id !== id) return false
    if (now >= p.expiresAt) {
      this.expirePhoneRequest(now)
      return false
    }
    this.gate.pending = null
    // 승인은 그 요청자에게만 — 휴대폰이 처음 붙을 때까지 같은 토큰이라도 다른 주소는 들이지 않는다
    if (isApproved) this.gate = { ...this.gate, approved: true, approvedIp: p.ip }
    else {
      this.gate.closed = 'approval_denied'
      this.gateOpts?.onEvent?.({ type: 'closed', reason: 'approval_denied', ip: p.ip, at: now })
    }
    return true
  }

  /** 승인 시간이 지났으면 거절로 끝낸다 (휴대폰이 다시 묻지 않아도 PC 화면이 알 수 있게 service 타이머가 부른다). 끝냈으면 true */
  expirePhoneRequest(now: number): boolean {
    const p = this.gate.pending
    if (!p || now < p.expiresAt) return false
    this.gate.pending = null
    this.gate.closed = 'approval_timeout'
    this.gateOpts?.onEvent?.({ type: 'closed', reason: 'approval_timeout', ip: p.ip, at: now })
    return true
  }

  /** 휴대폰 토큰이 맞았을 때 승인 단계를 거친다. 통과면 null */
  private phoneGate(ip: string, now: number): AuthResult | null {
    const opts = this.gateOpts
    if (!opts) return null
    const d = phoneGateDecision(this.gate, now, opts.qrTtlMs ?? QR_TTL_MS)
    // 승인받은 요청자가 아닌 주소는 같은 토큰이어도 거절한다 (QR을 엿본 사람이 승인을 가로채지 못하게). 기다리는 요청은 그대로 둔다.
    // 첫 접속 뒤에도 기기 토큰으로 바꾸기 전까지는 그 주소만 — 바꾸면 approvedIp가 비어 주소가 바뀌어도(와이파이→LTE) 붙는다
    if (d === 'ok') return this.gate.approvedIp !== null && this.gate.approvedIp !== ip ? { ok: false, code: 'approval_denied' } : null
    if (d === 'denied') return { ok: false, code: 'approval_denied' }
    if (d === 'timeout') return { ok: false, code: 'approval_timeout' }
    if (d === 'pending_timeout') {
      this.expirePhoneRequest(now)
      return { ok: false, code: 'approval_timeout' }
    }
    if (d === 'pending') return this.gate.pending!.ip === ip ? { ok: false, code: 'approval_pending', expiresAt: this.gate.pending!.expiresAt } : { ok: false, code: 'approval_denied' }
    if (d === 'expired') {
      if (!this.gate.isExpiredNotified) {
        this.gate.isExpiredNotified = true
        opts.onEvent?.({ type: 'closed', reason: 'qr_expired', ip, at: now })
      }
      return { ok: false, code: 'qr_expired' }
    }
    const request: PhoneRequest = { id: crypto.randomBytes(6).toString('base64url'), ip, requestedAt: now, expiresAt: now + (opts.approvalTimeoutMs ?? APPROVAL_TIMEOUT_MS) }
    this.gate.pending = request
    opts.onEvent?.({ type: 'request', request })
    return { ok: false, code: 'approval_pending', expiresAt: request.expiresAt }
  }

  get current(): AuthState {
    return this.state
  }

  /** 이 IP가 잠겨 있으면 풀리는 시각 (전체 잠금은 없다 — 누구나 주인을 잠가 버릴 수 있어서, 전체 한도는 알림만) */
  lockedUntil(ip: string, now: number) {
    const until = this.ipLocks.get(ipKey(ip)) ?? 0
    return until > now ? until : null
  }

  /** 지금 잠긴 IP 중 가장 늦게 풀리는 시각 — PC 설정 화면 경고용 (휴대폰 응답에는 쓰지 않는다) */
  latestLock(now: number) {
    const until = Math.max(0, ...this.ipLocks.values())
    return until > now ? until : null
  }

  get isTokenUsed() {
    return this.isUsed
  }

  get phoneSeenAt() {
    return this.phoneSeen
  }

  /** 실패·잠금을 기억하고 있는 IP 수 (테스트·점검용) */
  get trackedIps() {
    return new Set([...this.ipFailures.keys(), ...this.ipLocks.keys()]).size
  }

  /** 잠겨 있는 IP 수 (테스트·점검용) */
  get lockedIps() {
    return this.ipLocks.size
  }

  /**
   * 요청 하나를 인증한다. 잠금 중이면 토큰이 맞아도 auth_locked (맞는지 알려 주는 통로가 되지 않게).
   * 실패 횟수에는 "Bearer 형식은 맞는데 토큰이 틀린" 요청만 센다 — 헤더가 없거나 형식이 틀린 요청(token = null)·폐기된 토큰·잠금 응답은 세지 않는다
   */
  check(token: string | null, rawIp: string, now: number): AuthResult {
    const ip = ipKey(rawIp)
    if (++this.checks % SWEEP_EVERY === 0) this.sweep(now)
    const until = this.lockedUntil(ip, now)
    if (until) return { ok: false, code: 'auth_locked', retryAt: until }
    if (!token) return { ok: false, code: 'unauthorized' }
    const hash = hashToken(token)
    if (this.claim && now >= this.claim.until) this.claim = null
    if (this.state.tokenHash && sameHash(hash, this.state.tokenHash)) {
      // 기기 토큰이 처음 쓰였다 = 휴대폰이 받아 저장했다 → QR 토큰으로 다시 받기를 닫는다
      if (this.state.isDeviceToken) this.claim = null
      // 새 휴대폰이면 PC 앞의 승인을 먼저 (승인 전에는 '붙은 적 있음'으로 치지 않는다 — QR도 그대로 보인다)
      const gated = this.phoneGate(ip, now)
      if (gated) return gated
      this.isUsed = true
      this.phoneSeen = now
      return { ok: true, slot: 'phone' }
    }
    const phone = (this.state.phones ?? []).find((p) => sameHash(hash, p.tokenHash))
    if (phone) {
      // 기기 토큰이 처음 쓰였다 = 휴대폰이 받아 저장했다 → QR 토큰으로 다시 받기를 닫는다
      if (this.claim && sameHash(hash, hashToken(this.claim.device))) this.claim = null
      phone.lastSeenAt = now
      this.phoneSeen = now
      return { ok: true, slot: 'phone', phoneId: phone.id }
    }
    const peer = (this.state.peers ?? []).find((p) => sameHash(hash, p.tokenHash))
    if (peer) {
      peer.lastSeenAt = now
      return { ok: true, slot: `peer:${peer.id}` }
    }
    // 기기 토큰 다시 받기만 통과시킨다 (다른 경로는 preflight·v2routes가 token_revoked로 막는다). 붙은 시각은 기기 토큰이 쓰일 때 센다
    if (this.isClaimRetry(hash, ip, now)) return { ok: true, slot: 'phone', isClaimRetry: true }
    if (this.closedToken && sameHash(hash, this.closedToken.hash)) return { ok: false, code: this.closedToken.code }
    if (this.state.revoked.some((h) => sameHash(hash, h))) return { ok: false, code: 'token_revoked' }
    this.recordFailure(ip, now)
    const lockedNow = this.lockedUntil(ip, now)
    return lockedNow ? { ok: false, code: 'auth_locked', retryAt: lockedNow } : { ok: false, code: 'unauthorized' }
  }

  private recordFailure(ip: string, now: number) {
    const recent = (list: number[]) => [...list.filter((t) => now - t < WINDOW_MS), now]
    if (!this.ipFailures.has(ip)) this.makeRoom(now)
    const ipList = recent(this.ipFailures.get(ip) ?? [])
    this.ipFailures.set(ip, ipList)
    this.globalFailures = recent(this.globalFailures)
    if (ipList.length >= IP_FAILURES_MAX) {
      this.lockIp(ip, now)
      this.ipFailures.delete(ip)
      this.alert('ip', now + LOCK_MS, 1, now)
    }
    // 전체 한도는 잠그지 않고 PC에 알리기만 한다 (한 번 알리면 다시 센다)
    if (this.globalFailures.length >= GLOBAL_FAILURES_MAX) {
      this.globalFailures = []
      this.alert('global', now, GLOBAL_FAILURES_MAX, now)
    }
  }

  /** 잠금을 건다. 잠근 주소도 5000개까지만 — 넘으면 풀린 것을 지우고, 그래도 차면 가장 먼저 잠근(가장 먼저 풀릴) 것부터 버린다 */
  private lockIp(ip: string, now: number) {
    this.ipLocks.delete(ip)
    if (this.ipLocks.size >= IP_TRACK_MAX) {
      for (const [k, until] of this.ipLocks) if (until <= now) this.ipLocks.delete(k)
      for (const k of this.ipLocks.keys()) {
        if (this.ipLocks.size < IP_TRACK_MAX) break
        this.ipLocks.delete(k)
      }
    }
    this.ipLocks.set(ip, now + LOCK_MS)
  }

  /** 같은 종류의 알림은 10분에 한 번만 — 그 사이 일은 쌓아 두었다가 다음 알림에 합쳐 보낸다 */
  private alert(scope: 'ip' | 'global', until: number, count: number, now: number) {
    const a = this.alerted[scope]
    a.pending += count
    if (now - a.at < ALERT_INTERVAL_MS) return
    const total = a.pending
    this.alerted[scope] = { at: now, pending: 0 }
    this.onLock(scope, until, total)
  }

  /** 10분 지난 실패와 풀린 잠금을 지운다 */
  private sweep(now: number) {
    for (const [ip, list] of this.ipFailures) if (list.every((t) => now - t >= WINDOW_MS)) this.ipFailures.delete(ip)
    for (const [ip, until] of this.ipLocks) if (until <= now) this.ipLocks.delete(ip)
  }

  /** 새 IP를 기억하기 전에 자리를 만든다: 먼저 쓸어내고, 그래도 꽉 차 있으면 가장 먼저 기억한 IP부터 잊는다 */
  private makeRoom(now: number) {
    if (this.ipFailures.size < IP_TRACK_MAX) return
    this.sweep(now)
    for (const ip of this.ipFailures.keys()) {
      if (this.ipFailures.size < IP_TRACK_MAX) break
      this.ipFailures.delete(ip)
    }
  }

  /** 이 토큰 해시가 휴대폰·피어 어느 칸이든 지금 쓸 수 있는지 (SSE가 15초마다 확인) */
  isValidHash(hash: string) {
    return Boolean((this.state.tokenHash && sameHash(hash, this.state.tokenHash)) || (this.state.phones ?? []).some((p) => sameHash(hash, p.tokenHash)) || (this.state.peers ?? []).some((p) => sameHash(hash, p.tokenHash)))
  }

  /** 이 열쇠로 붙은 휴대폰 슬롯 (대표 열쇠이거나 모르면 null) */
  phoneSlotOf(hash: string) {
    return (this.state.phones ?? []).find((p) => sameHash(hash, p.tokenHash)) ?? null
  }

  /** 휴대폰 슬롯을 지운다. 그 토큰은 이제 token_revoked로 답한다 */
  removePhoneSlot(id: string): PhoneSlot | null {
    const phones = this.state.phones ?? []
    const slot = phones.find((p) => p.id === id)
    if (!slot) return null
    this.state = { ...this.state, phones: phones.filter((p) => p.id !== id), revoked: [slot.tokenHash, ...this.state.revoked].slice(0, REVOKED_KEEP) }
    return slot
  }

  /** 휴대폰 이름 붙이기 (승인 창에서 알게 된 이름 등) */
  labelPhoneSlot(id: string, label: string) {
    this.state = { ...this.state, phones: (this.state.phones ?? []).map((p) => (p.id === id ? { ...p, label: label.slice(0, 60) } : p)) }
  }

  /** 해시가 가리키는 피어 슬롯 (휴대폰 토큰이거나 모르면 null) */
  peerSlotOf(hash: string) {
    return (this.state.peers ?? []).find((p) => sameHash(hash, p.tokenHash)) ?? null
  }

  /** 이 슬롯이 '화면 보기' 권한을 가졌는지 */
  isViewSlot(id: string) {
    return Boolean((this.state.peers ?? []).find((p) => p.id === id)?.view)
  }

  /** hello가 알려 주는 허락 상태: granted(권한 있음) · pending(저쪽 허락 대기) · none(요청 전) */
  viewState(id: string): 'granted' | 'pending' | 'none' {
    return this.isViewSlot(id) ? 'granted' : this.viewPending.has(id) ? 'pending' : 'none'
  }

  /** '화면 보기' 허락을 요청한다. 새로 대기에 들어갔을 때만 true (같은 요청을 거듭해도 결재 카드가 한 번만 뜨게). 이미 가졌거나 없는 슬롯은 false */
  requestView(id: string) {
    if (!(this.state.peers ?? []).some((p) => p.id === id) || this.isViewSlot(id) || this.viewPending.has(id)) return false
    this.viewPending.add(id)
    return true
  }

  /** 저쪽 PC 앞에서 허락(true)·거절(false)·회수(false)한 결과를 슬롯에 적는다. 슬롯이 없으면 false */
  setPeerView(id: string, isGranted: boolean) {
    const peers = this.state.peers ?? []
    if (!peers.some((p) => p.id === id)) return false
    this.viewPending.delete(id)
    this.state = { ...this.state, peers: peers.map((p) => (p.id === id ? { ...p, view: isGranted } : p)) }
    return true
  }

  /** 새 피어 슬롯을 만들고 토큰 원문을 돌려준다 (가득 차면 null). view: 처음부터 '화면 보기' 열쇠로 (저쪽 PC 앞에서 짝지을 때 이미 허락한 것) */
  addPeerSlot(label: string, now: number, opts: { view?: boolean } = {}): { token: string; slot: PeerSlot } | null {
    const peers = this.state.peers ?? []
    if (peers.length >= PEER_SLOTS_MAX) return null
    const token = newToken()
    const slot: PeerSlot = { id: crypto.randomBytes(6).toString('base64url'), label: label.slice(0, 60), tokenHash: hashToken(token), createdAt: now, lastSeenAt: null, ...(opts.view ? { view: true } : {}) }
    this.state = { ...this.state, peers: [...peers, slot] }
    return { token, slot }
  }

  /** 피어 슬롯을 지운다. 그 토큰은 이제 token_revoked로 답한다 */
  removePeerSlot(id: string): PeerSlot | null {
    const peers = this.state.peers ?? []
    const slot = peers.find((p) => p.id === id)
    if (!slot) return null
    this.viewPending.delete(id)
    this.state = { ...this.state, peers: peers.filter((p) => p.id !== id), revoked: [slot.tokenHash, ...this.state.revoked].slice(0, REVOKED_KEEP) }
    return slot
  }

  /** 인증된 요청의 속도 제한 (토큰 칸마다 분당 300회). 넘으면 다시 시도할 수 있을 때까지 남은 초 */
  rateLimit(now: number, slot: AuthSlot = 'phone', phoneId?: string, lane: 'call' | 'browser' = 'call'): number | null {
    const owner = slot === 'phone' ? (phoneId ? `phone:${phoneId}` : (this.state.tokenHash ?? '')) : slot
    const key = lane === 'browser' ? `browser:${owner}` : owner
    const max = lane === 'browser' ? BROWSER_RATE_MAX : RATE_MAX
    const list = [...(this.rates.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS)]
    if (list.length >= max) return Math.max(1, Math.ceil((list[0] + RATE_WINDOW_MS - now) / 1000))
    list.push(now)
    this.rates.set(key, list)
    return null
  }

  /**
   * 승인받은 휴대폰이 QR 토큰을 기기 토큰으로 바꿔 받는다 (QR 토큰은 그 자리에서 폐기 — 일회용). 바꿔 받을 수 없으면 null:
   * 지금 휴대폰 토큰이 아니거나, 아직 승인 전이거나, 승인받은 주소가 아니거나, 이미 기기 토큰이면
   */
  claimPhoneToken(token: string | null, rawIp: string, now: number): string | null {
    const ip = ipKey(rawIp)
    if (!token) return null
    // 응답이 끊겨 같은 휴대폰이 다시 물었으면 같은 기기 토큰을 다시 준다 (새로 만들지 않는다)
    if (this.isClaimRetry(hashToken(token), ip, now)) return this.claim!.device
    if (!this.state.tokenHash || !sameHash(hashToken(token), this.state.tokenHash)) return null
    const phones = this.state.phones ?? []
    if (this.state.isDeviceToken || phones.length >= PHONE_SLOTS_MAX || !this.gate.approved || (this.gate.approvedIp !== null && this.gate.approvedIp !== ip)) return null
    const device = newToken()
    this.claim = { qrHash: this.state.tokenHash, device, ip, until: now + CLAIM_RETRY_MS }
    // 기기 토큰은 휴대폰 슬롯으로 — 대표 열쇠 자리는 비워 둬서 다른 휴대폰이 새 QR로 또 붙을 수 있다 (이미 붙은 휴대폰은 그대로)
    const slot: PhoneSlot = { id: crypto.randomBytes(6).toString('base64url'), label: '', tokenHash: hashToken(device), createdAt: now, lastSeenAt: now }
    this.state = { ...this.state, tokenHash: null, phones: [...phones, slot], revoked: [this.state.tokenHash, ...this.state.revoked].slice(0, REVOKED_KEEP) }
    this.gate = { ...this.gate, approvedIp: null }
    this.claimedPhoneId = slot.id
    this.isUsed = true
    this.phoneSeen = now
    this.gateOpts?.onEvent?.({ type: 'claimed', ip, at: now })
    return device
  }

  /** 이 토큰 해시가 방금 바꿔 준 QR 토큰이고, 같은 주소에서 다시 받기 시간 안인지 (기기 토큰이 아직 쓰이지 않았을 때만) */
  isClaimRetry(hash: string, rawIp: string, now: number): boolean {
    const c = this.claim
    return Boolean(c && now < c.until && c.ip === ipKey(rawIp) && sameHash(hash, c.qrHash))
  }

  /**
   * 토큰 재발급: 이전 토큰을 폐기 목록에 넣고, 실패 횟수·잠금을 초기화한다 (PC 앞의 소유자가 직접 한 조작). 새 토큰 원문을 돌려준다.
   * keepLimits: 승인이 반려·시간 초과로 끝나 저절로 바꿀 때 — 실패 횟수·잠금은 그대로 둔다 (소유자 조작이 아니므로)
   */
  rotate(now: number | null = null, { keepLimits = false }: { keepLimits?: boolean } = {}): { token: string; state: AuthState } {
    const token = newToken()
    this.claim = null
    const closed = this.gate.closed
    this.closedToken = closed && this.state.tokenHash ? { hash: this.state.tokenHash, code: closed } : null
    // 새 토큰은 아직 승인 전 — now(발급 시각)부터 QR 유효 시간을 잰다. 기다리던 요청은 버린다
    this.gate = { approved: !this.gateOpts, approvedIp: null, closed: null, pending: null, issuedAt: now, isExpiredNotified: false }
    const revoked = this.state.tokenHash ? [this.state.tokenHash, ...this.state.revoked].slice(0, REVOKED_KEEP) : this.state.revoked
    this.state = { tokenHash: hashToken(token), revoked, peers: this.state.peers ?? [], phones: this.state.phones ?? [] }
    if (!keepLimits) {
      this.ipFailures.clear()
      this.globalFailures = []
      this.ipLocks.clear()
    }
    this.rates.clear()
    this.isUsed = false
    // 이미 붙은 휴대폰이 있으면 마지막 접속 시각은 그대로 (새 QR은 그 휴대폰들을 끊지 않는다)
    if (!(this.state.phones ?? []).length) this.phoneSeen = null
    return { token, state: this.state }
  }
}

export const AUTH_LIMITS = { QR_TTL_MS, APPROVAL_TIMEOUT_MS, WINDOW_MS, LOCK_MS, IP_FAILURES_MAX, GLOBAL_FAILURES_MAX, RATE_MAX, REVOKED_KEEP, IP_TRACK_MAX, SWEEP_EVERY, ALERT_INTERVAL_MS }
