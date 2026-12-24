// 같은 네트워크 전용 모드: 고른 사설 주소 하나에만 귀를 열고, 사설 대역 밖과 공유기 주소의 연결은 TLS 전에 끊는다
// electron·네트워크 호출에 기대지 않는 순수 함수 + 게이트웨이 읽기(명령 실행)만 모아 둔다

import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import type { NetworkInterfaceInfo } from 'node:os'
import { isLanAddress, isTailscaleAddress } from './qr.ts'
import type { TsAccount, TsDevice, TsDeviceKind, TsState } from '../../shared/types'

/** 이 이름이면 VPN·가상 카드로 보고 실제 카드(와이파이·유선)를 먼저 고른다 */
const VIRTUAL_NAME = /^(utun|tun|tap|ppp|ipsec|wg|zt|tailscale|docker|veth|br-|bridge|vmnet|vboxnet|awdl|llw|lo)\d*|vpn|tap-|wireguard|zerotier|tailscale|hyper-v|vethernet|vmware|virtualbox|loopback|docker|wsl/i

type Interfaces = NodeJS.Dict<NetworkInterfaceInfo[]>

/** 이 PC의 내부 IPv4 주소 — 사설 주소 중 VPN·가상이 아닌 실제 카드를 먼저. 사설 주소가 하나도 없으면 null */
export function pickLanAddress(ifaces: Interfaces): string | null {
  const real: string[] = []
  const virtual: string[] = []
  for (const [name, list] of Object.entries(ifaces)) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' || a.internal || !isLanAddress(a.address)) continue
      // VPN 카드는 물리 주소가 0으로만 차 있기도 하다
      const isVirtual = VIRTUAL_NAME.test(name) || /^(00:){5}00$/.test(a.mac ?? '')
      ;(isVirtual ? virtual : real).push(a.address)
    }
  }
  return real[0] ?? virtual[0] ?? null
}

/** IPv4-mapped IPv6(::ffff:a.b.c.d)를 IPv4로 */
export const plainIp = (ip: string) => ip.replace(/^::ffff:/i, '')

export const isLoopback = (ip: string) => {
  const p = plainIp(ip)
  return p === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(p)
}

/** 전용 모드에서 연결을 받을지: 루프백 허용, 사설 대역(10/8·172.16/12·192.168/16, VPN 포함)만 허용하되 공유기(게이트웨이) 주소는 거절 */
export function isAllowedClient(ip: string, gateway: string | null): boolean {
  if (isLoopback(ip)) return true
  const p = plainIp(ip)
  if (!isLanAddress(p)) return false
  return !(gateway && p === gateway)
}

/** `route -n get default` (맥) 출력에서 gateway 주소 */
export function parseMacGateway(out: string): string | null {
  return out.match(/^\s*gateway:\s*(\d{1,3}(?:\.\d{1,3}){3})\s*$/m)?.[1] ?? null
}

/** `route print -4 0.0.0.0` (윈도우) 출력에서 기본 경로(0.0.0.0/0) 중 비용이 가장 낮은 게이트웨이 */
export function parseWindowsGateway(out: string): string | null {
  let best: { gw: string; metric: number } | null = null
  for (const line of out.split(/\r?\n/)) {
    const m = line.trim().match(/^0\.0\.0\.0\s+0\.0\.0\.0\s+(\d{1,3}(?:\.\d{1,3}){3})\s+\S+\s+(\d+)$/)
    if (m && (!best || Number(m[2]) < best.metric)) best = { gw: m[1], metric: Number(m[2]) }
  }
  return best?.gw ?? null
}

/** `ip route show default` (리눅스) */
export const parseLinuxGateway = (out: string) => out.match(/default via (\d{1,3}(?:\.\d{1,3}){3})/)?.[1] ?? null

function run(cmd: string, args: string[], env?: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => execFile(cmd, args, { timeout: 3000, windowsHide: true, ...(env ? { env } : {}) }, (e, stdout) => (e ? reject(e) : resolve(stdout))))
}

/** 맥 Tailscale 앱 본체는 앱이 띄운 것처럼 보이면(__CFBundleIdentifier·XPC_SERVICE_NAME) 명령 대신 화면을 띄우려 한다 — 감시가 5초마다 부르면 메뉴 막대 앱이 켜졌다 꺼졌다 한다. 명령 모드를 못 박는다 */
export function tailscaleCliEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const { __CFBundleIdentifier: _bundle, XPC_SERVICE_NAME: _xpc, ...rest } = base
  return { ...rest, TAILSCALE_BE_CLI: '1' }
}

/** 기본 게이트웨이(공유기) 주소 — UPnP 없이 OS 명령으로 읽는다. 못 읽으면 null */
export async function readDefaultGateway(platform: NodeJS.Platform = process.platform): Promise<string | null> {
  try {
    if (platform === 'darwin') return parseMacGateway(await run('route', ['-n', 'get', 'default']))
    if (platform === 'win32') return parseWindowsGateway(await run('route', ['print', '-4', '0.0.0.0']))
    return parseLinuxGateway(await run('ip', ['route', 'show', 'default']))
  } catch {
    return null
  }
}

// ── Tailscale 모드 ─────────────────────────────────────

/** Tailscale 모드에서 연결을 받을지: 상대 주소가 100.64.0.0/10 IPv4일 때만 (루프백도 거절). TLS 시작 전에 건다 */
export const isTailscaleClient = (ip: string) => isTailscaleAddress(plainIp(ip))

/** 네트워크 카드 중 100.64/10 IPv4 주소 (Tailscale 카드). 없으면 null */
export function pickTailscaleAddress(ifaces: Interfaces): string | null {
  for (const list of Object.values(ifaces)) for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal && isTailscaleAddress(a.address)) return a.address
  return null
}

export interface TsInfo {
  state: TsState
  /** running일 때만 */
  address: string | null
  /** MagicDNS 이름 — 표시용 (QR에는 넣지 않는다) */
  name: string | null
}

/** `tailscale status --json` 출력에서 필요한 값. 해석 못 하면 null */
export function parseTailscaleStatus(out: string): { backendState: string; ips: string[]; dnsName: string | null } | null {
  try {
    const j = JSON.parse(out) as { BackendState?: unknown; Self?: { TailscaleIPs?: unknown; DNSName?: unknown } }
    if (typeof j.BackendState !== 'string') return null
    const ips = Array.isArray(j.Self?.TailscaleIPs) ? (j.Self.TailscaleIPs as unknown[]).filter((x): x is string => typeof x === 'string') : []
    const dns = typeof j.Self?.DNSName === 'string' ? j.Self.DNSName.replace(/\.$/, '') : ''
    return { backendState: j.BackendState, ips, dnsName: dns || null }
  } catch {
    return null
  }
}

/** Tailscale이 알려 주는 OS 문자열 → 기기 종류. 공식 문서에 값 목록이 없어(확인 못 함: iOS 표기) 대소문자를 가리지 않고 알려진 이름만 본다 */
export function tsDeviceKind(os: string): TsDeviceKind {
  const o = os.trim().toLowerCase()
  if (o === 'android' || o === 'ios' || o === 'ipados') return 'phone'
  if (o === 'macos' || o === 'windows' || o === 'linux') return 'pc'
  return 'other'
}

export interface TsDevices {
  /** 이 PC의 로그인 계정 — 읽지 못하면 null ('모름') */
  account: TsAccount | null
  /** 같은 계정(UserID)의 다른 기기 — 읽지 못하면 null ('모름'), 읽었는데 없으면 [] */
  devices: TsDevice[] | null
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/**
 * `tailscale status --json`에서 계정과 같은 계정의 기기를 읽는다. 어떤 항목이 없거나 모양이 달라도 던지지 않고 그 부분만 '모름'(null)으로 둔다
 * (공식 문서: JSON 형식은 바뀔 수 있다). 계정이 다른 기기(공유받은 기기 등)는 세지 않고, 이 PC(Self)도 뺀다
 */
export function parseTailscaleDevices(out: string): TsDevices {
  const unknown: TsDevices = { account: null, devices: null }
  try {
    const j: unknown = JSON.parse(out)
    if (typeof j !== 'object' || j === null) return unknown
    const root = j as { Self?: unknown; User?: unknown; Peer?: unknown }
    const self = typeof root.Self === 'object' && root.Self !== null ? (root.Self as { UserID?: unknown }) : null
    const selfId = typeof self?.UserID === 'number' || typeof self?.UserID === 'string' ? String(self.UserID) : null
    if (selfId === null) return unknown
    let account: TsAccount | null = null
    const users = typeof root.User === 'object' && root.User !== null ? (root.User as Record<string, unknown>) : null
    const u = users?.[selfId]
    if (typeof u === 'object' && u !== null) {
      const loginName = str((u as { LoginName?: unknown }).LoginName)
      if (loginName) account = { loginName, displayName: str((u as { DisplayName?: unknown }).DisplayName) }
    }
    let devices: TsDevice[] | null = null
    // Peer가 비어 있으면 JSON에서 null이거나 아예 없다 — 같은 계정 기기가 없다는 뜻
    if (root.Peer === null || root.Peer === undefined) devices = []
    else if (typeof root.Peer === 'object' && !Array.isArray(root.Peer)) {
      devices = []
      for (const p of Object.values(root.Peer as Record<string, unknown>)) {
        if (typeof p !== 'object' || p === null) continue
        const peer = p as { UserID?: unknown; HostName?: unknown; DNSName?: unknown; OS?: unknown; Online?: unknown }
        if (String(peer.UserID) !== selfId) continue
        const os = str(peer.OS)
        devices.push({ name: str(peer.HostName) || str(peer.DNSName).split('.')[0], os, kind: tsDeviceKind(os), isOnline: peer.Online === true })
      }
    }
    return { account, devices }
  } catch {
    return unknown
  }
}

/** tailscale CLI 실행 결과: ok(출력) · missing(실행 파일 없음) · failed(있는데 실패·시간 초과) */
export type TsCliResult = { kind: 'ok'; out: string } | { kind: 'missing' } | { kind: 'failed' }

/** 상태를 읽고 판정한다. CLI가 없어도 카드에 100.x 주소가 있으면 running (앱스토어판 등). 못 읽으면 오류가 아니라 주소만으로 판단 */
export function detectTailscale(ifaces: Interfaces, cli: TsCliResult): TsInfo {
  const nic = pickTailscaleAddress(ifaces)
  const parsed = cli.kind === 'ok' ? parseTailscaleStatus(cli.out) : null
  if (parsed) {
    if (parsed.backendState === 'NeedsLogin') return { state: 'needsLogin', address: null, name: null }
    if (parsed.backendState === 'Running') {
      const address = parsed.ips.find(isTailscaleAddress) ?? nic
      return address ? { state: 'running', address, name: parsed.dnsName } : { state: 'stopped', address: null, name: null }
    }
    return { state: 'stopped', address: null, name: null }
  }
  if (nic) return { state: 'running', address: nic, name: null }
  return { state: cli.kind === 'failed' ? 'stopped' : 'notInstalled', address: null, name: null }
}

/** tailscale 실행 파일 후보: PATH → 맥 앱 안 → 윈도우 Program Files */
export function tailscaleCliPaths(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env): string[] {
  const list = ['tailscale']
  if (platform === 'darwin') list.push('/Applications/Tailscale.app/Contents/MacOS/Tailscale')
  if (platform === 'win32') list.push(`${env.ProgramFiles ?? 'C:\\Program Files'}\\Tailscale\\tailscale.exe`)
  return list
}

/** `tailscale status --json`을 3초 제한으로 실행 (실행 파일이 없으면 다음 후보) */
export async function readTailscaleCli(platform: NodeJS.Platform = process.platform): Promise<TsCliResult> {
  let isFailed = false
  for (const bin of tailscaleCliPaths(platform)) {
    try {
      return { kind: 'ok', out: await run(bin, ['status', '--json'], tailscaleCliEnv()) }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') isFailed = true
    }
  }
  return isFailed ? { kind: 'failed' } : { kind: 'missing' }
}

// ── Tailscale 앱 열기 ───────────────────────────────────

/** [Tailscale 열기] 결과: 열었다 · 설치 안 됨 · 못 엶(실패) · 이 운영체제는 지원 안 함 */
export type OpenTsResult = { ok: true } | { ok: false; reason: 'not_installed' | 'failed' | 'unsupported' }

/** 열 대상은 고정 값뿐이다 (화면에서 경로·인자를 받지 않는다): 맥은 앱 이름 `Tailscale`, 윈도우는 Program Files의 tailscale-ipn.exe */
export function tailscaleOpenCommand(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env): { cmd: string; args: string[] } | null {
  if (platform === 'darwin') return { cmd: 'open', args: ['-a', 'Tailscale'] }
  if (platform === 'win32') return { cmd: `${env.ProgramFiles ?? 'C:\\Program Files'}\\Tailscale\\tailscale-ipn.exe`, args: [] }
  return null
}

/** Tailscale 앱을 연다. 못 열면 이유를 돌려준다 (던지지 않는다) */
export function openTailscaleApp(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, exists: (p: string) => boolean = existsSync): Promise<OpenTsResult> {
  const c = tailscaleOpenCommand(platform, env)
  if (!c) return Promise.resolve({ ok: false, reason: 'unsupported' })
  if (platform === 'win32' && !exists(c.cmd)) return Promise.resolve({ ok: false, reason: 'not_installed' })
  return new Promise((resolve) => {
    // 윈도우는 앱이 계속 떠 있으므로 끝날 때까지 기다리지 않는다 — 떼어 내(detached) 띄우고, 바로 실패하지 않으면 열린 것으로 본다
    if (platform === 'win32') {
      try {
        const child = spawn(c.cmd, c.args, { detached: true, stdio: 'ignore', windowsHide: false })
        child.once('error', () => resolve({ ok: false, reason: 'failed' }))
        child.unref()
        setTimeout(() => resolve({ ok: true }), 400)
      } catch {
        resolve({ ok: false, reason: 'failed' })
      }
      return
    }
    // `open -a`는 앱이 없으면 종료 코드 1과 함께 끝난다
    execFile(c.cmd, c.args, { timeout: 5000 }, (e) => resolve(e ? { ok: false, reason: (e as NodeJS.ErrnoException & { code?: number }).code === 1 ? 'not_installed' : 'failed' } : { ok: true }))
  })
}
