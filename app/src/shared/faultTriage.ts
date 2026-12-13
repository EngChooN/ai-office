// 고장 도우미: 직원이 멈춘 이유를 종류(A~J)로 나눈다. 순수 함수만 둔다 (기획서 v2-features §3.3)

export type FaultKind = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J'
export type FaultAction = 'relogin' | 'restart' | 'check' | 'report' | 'install' | 'releaseBrowserLock' | 'reloadWindow' | 'disconnect' | 'switchProvider' | 'autoRetryAt' | 'later'

export interface FaultInput {
  exitCode?: number | null
  signal?: string | null
  stderrTail?: string
  message?: string
  spawnError?: string
  /** 짧은 시간 안에 같은 종료가 연속된 횟수 */
  quickRepeat?: number
  renderGone?: boolean
  serviceId?: string
  /** 꺼지기 전 마지막 한도 알림(account/rateLimits/updated)이 '막힘'이었는지 — 오류 출력 없이 알림으로만 한도가 온 경우 (이슈 #23) */
  limitReached?: boolean
  /** 그 알림의 한도 풀리는 시각 (초 단위) */
  limitResetsAt?: number
}

export interface FaultResult {
  kind: FaultKind
  /** 영어 slug (로그·테스트용). 화면 문구 키는 `fault.${kind}.title` / `fault.${kind}.body` */
  code: string
  actions: FaultAction[]
  params: Record<string, string>
}

const KIND_INFO: Record<FaultKind, { code: string; actions: FaultAction[] }> = {
  A: { code: 'login-expired', actions: ['relogin', 'later'] },
  B: { code: 'usage-limit', actions: ['autoRetryAt', 'switchProvider', 'later'] },
  C: { code: 'network', actions: ['check', 'restart'] },
  D: { code: 'killed', actions: ['restart', 'check', 'report'] },
  E: { code: 'crash-loop', actions: ['install', 'check', 'report'] },
  F: { code: 'not-installed', actions: ['install'] },
  G: { code: 'browser-busy', actions: ['releaseBrowserLock', 'later'] },
  H: { code: 'window-gone', actions: ['reloadWindow'] },
  I: { code: 'service-disconnected', actions: ['relogin', 'disconnect'] },
  J: { code: 'unknown', actions: ['restart', 'check', 'report'] },
}

/** 윈도우가 프로그램을 강제로 끝냈을 때 나오는 종료 코드 (0x40010004 · 0xC000013A · 0xC0000005 아님) */
const WIN_KILLED = new Set([1073807364, 3221225786, 1073807366])
/** 맥·리눅스에서 신호로 끝난 종료 코드 (SIGTERM 15 · SIGKILL 9 · 128+신호) */
const SIGNAL_CODES = new Set([9, 15, 137, 143])

const RE_AUTH = /\b401\b|unauthori[sz]ed|not logged in|please log ?in|login required|token (?:has )?expired|session expired|invalid[_ ]api[_ ]key|authentication (?:failed|required)|refresh token/i
const RE_LIMIT = /usage limit|rate[ _-]?limit|\b429\b|too many requests|quota (?:exceeded|reached)|insufficient_quota|hit your limit/i
const RE_NET = /ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|getaddrinfo|network is unreachable|socket hang up|timed? ?out|dns/i
const RE_BROWSER = /공용 브라우저|browser is already in use|already in use by|use(?:d)? by another|profile is already|SingletonLock|browser lock/i
const RE_NOT_FOUND = /command not found|not recognized as an internal or external command|No such file or directory/i
const RE_SERVICE = /\b(?:401|403)\b|unauthori[sz]ed|forbidden|expired|permission|insufficient scope|invalid_grant|\b5\d\d\b/i

/** 사용 한도 안내 글("try again at 8:40 PM" · "resets 4:40am")에서 다시 쓸 수 있는 시각 문구만 뽑는다. 시간대는 바꾸지 않고 원문 그대로 */
export function retryTimeOf(text: string): string {
  const m = /(?:try again at|resets?(?: at)?)\s+([^.\n·(]{3,40}?)\s*(?:\(|\.|\n|$)/i.exec(text)
  return m ? m[1].trim() : ''
}

function make(kind: FaultKind, params: Record<string, string>): FaultResult {
  return { kind, code: KIND_INFO[kind].code, actions: [...KIND_INFO[kind].actions], params }
}

/** 위에서부터 첫 맞는 종류로 나눈다. 아무것도 안 맞으면 J(알 수 없음) */
export function classifyFault(input: FaultInput): FaultResult {
  const params: Record<string, string> = {}
  if (input.exitCode != null) params.exitCode = String(input.exitCode)
  if (input.signal) params.signal = input.signal
  if (input.serviceId) params.serviceId = input.serviceId
  const text = [input.message, input.stderrTail, input.spawnError].filter(Boolean).join('\n')

  if (input.renderGone) return make('H', params)
  if (input.spawnError && /ENOENT|EACCES|EPERM|not found|찾지 못/i.test(input.spawnError)) return make('F', params)
  if (input.serviceId && RE_SERVICE.test(text)) return make('I', params)
  // 셸이 프로그램을 못 찾음 (127 + command not found) — 실행 오류 없이 종료 번호로만 온다
  if (input.exitCode === 127 && RE_NOT_FOUND.test(text)) return make('F', params)
  if (RE_AUTH.test(text)) return make('A', params)
  if (RE_LIMIT.test(text) || input.limitReached) {
    const at = retryTimeOf(text)
    return make('B', at ? { ...params, retryAt: at } : params)
  }
  if (RE_NET.test(text)) return make('C', params)
  if (RE_BROWSER.test(text)) return make('G', params)
  const code = input.exitCode
  if (input.signal || (code != null && (WIN_KILLED.has(code >>> 0) || WIN_KILLED.has(code) || SIGNAL_CODES.has(code)))) return make('D', params)
  if (code === 1 && (input.quickRepeat ?? 0) >= 2) return make('E', params)
  return make('J', params)
}

/** 로그에 남는 개인 정보(이메일·키·토큰·홈 폴더 사용자명)를 가린다 */
export function redactLog(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, '[email]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [token]')
    .replace(/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{8,}/g, '[key]')
    .replace(/\b(?:ghp|gho|ghu|ghs|ghr|github_pat|xox[abprs]|glpat|AKIA|AIza)[A-Za-z0-9_-]{8,}/g, '[key]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[token]')
    .replace(/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{32,}\b/g, '[token]')
    .replace(/(\/Users\/|\/home\/)[^/\s'"]+/g, '$1[user]')
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\s'"]+/gi, '$1[user]')
}

/** 마지막 N줄만 보관하는 에러 출력 모음 (조각으로 와도 줄 단위로 합친다) */
export class StderrRing {
  private lines: string[] = []
  private partial = ''
  private readonly max: number
  private readonly maxChars: number
  /** 줄 수와 별도로 전체 글자 수 상한 — 줄바꿈 없이 끝없이 나오는 출력·아주 긴 줄도 메모리를 먹지 않게 */
  constructor(max = 20, maxChars = 8000) {
    this.max = max
    this.maxChars = maxChars
  }

  push(chunk: string | { toString(): string }) {
    const parts = (this.partial + chunk.toString()).split(/\r?\n/)
    // 줄바꿈이 없는 채로 길게 오는 조각은 앞부분만 쥔다
    this.partial = (parts.pop() ?? '').slice(0, 500)
    for (const l of parts) if (l.trim()) this.lines.push(l.slice(0, 500))
    if (this.lines.length > this.max) this.lines.splice(0, this.lines.length - this.max)
    let total = this.lines.reduce((n, l) => n + l.length + 1, 0)
    while (this.lines.length > 1 && total > this.maxChars) total -= this.lines.shift()!.length + 1
  }

  /** 가려진 마지막 줄들 (원문은 밖으로 내보내지 않는다) */
  tail(n = this.max): string {
    const all = this.partial.trim() ? [...this.lines, this.partial.slice(0, 500)] : this.lines
    return redactLog(all.slice(-n).join('\n').slice(-this.maxChars))
  }
}

/** 종료 이벤트에 붙이는 분류 정보 */
export interface FaultInfo extends FaultResult {
  /** 가려진 마지막 에러 출력 줄 */
  lastLines: string
}

/** 종료 오류를 분류해 이벤트용 정보로 만든다 (글 메시지는 호출한 쪽이 그대로 유지) */
export function faultInfoOf(input: FaultInput): FaultInfo {
  const r = classifyFault(input)
  return { ...r, lastLines: redactLog((input.stderrTail ?? '').slice(-8000)) }
}
