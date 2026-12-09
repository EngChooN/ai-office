// 외부 서비스 연결 백엔드 (기획서 v2-features §2.4) — 카탈로그(shared/serviceCatalog)에 연결 상태를 붙이고, 연결·점검·끊기를 한다
// 연결된 서비스는 기존 '직접 추가한 연결 도구'(customMcp) 목록에 서비스 id 이름으로 들어가므로 직원 장비 지급 흐름을 그대로 쓴다
// 접속 키는 그 목록 안(headers)에만 있고 운영체제 보관함으로 암호화돼 저장된다(mcpSecret). 여기서 돌려주는 값에는 키가 없다
// electron 없이 돌아 단위 테스트한다: 저장소·점검 호출은 ServiceDeps로 주입, 실제 연결은 서버 첫 호출 때 불러온다(defaultDeps)

import { InvalidArgsError } from '../shared/errors.ts'
import { t } from '../shared/i18n/index.ts'
import { buildAuthHeaders } from '../shared/mcpPresets.ts'
import { removeCustomMcp, upsertCustomMcp, type CustomMcp, type McpConfig } from '../shared/customMcp.ts'
import { SecretVaultError } from './mcpSecret.ts'
import { SERVICE_CATALOG, serviceById, type ServiceDef } from '../shared/serviceCatalog.ts'

export type ServiceConnState = 'disconnected' | 'connected' | 'needs-login' | 'error'
/** 점검 실패 이유 — faultTriage 'I'(서비스 연결 오류)와 같은 말 */
export type ServiceFault = 'login-expired' | 'permission' | 'server' | 'network' | 'bad-url' | 'bad-method' | 'rate-limit'
export type ServiceScope = 'all' | string[]

export interface ServiceView {
  def: ServiceDef
  state: ServiceConnState
  /** 접속 키가 저장돼 있나 (값은 돌려주지 않는다 — 화면은 ●●●●로 가려 표시) */
  tokenSaved: boolean
  scope: ServiceScope
  /** 보내기 전에 항상 물어보기 (writes 서비스만 의미 있다) */
  confirmBeforeWrite: boolean
  readOnly: boolean
  connectedAt: number | null
  lastCheckedAt: number | null
  lastFault: ServiceFault | null
}

export type ConnectResult =
  | { ok: true; state: ServiceConnState }
  /** 브라우저 로그인이 남은 서비스 — 이 앱에는 OAuth 로그인 창이 없다. 등록은 해 두었고 상태는 'needs-login' */
  | { ok: true; state: 'needs-login'; needsBrowserLogin: true; url: string }
  /** 연결하지 못함 — 화면이 '필요한 설정·관리자 승인'을 보여 준다 */
  | { ok: false; reason: 'needs-setup' | 'needs-admin' | 'unsupported-yet'; requires: NonNullable<ServiceDef['requires']> }

export type CheckResult = { ok: true; checkedAt: number } | { ok: false; fault: ServiceFault; checkedAt: number }

/** 점검 호출 결과 — 서버가 돌려준 HTTP 상태, 못 닿으면 network */
export type ProbeResult = { kind: 'status'; status: number; /** 2xx일 때 본문을 읽은 결과 — 'ok'는 initialize의 result가 있는 응답뿐 */ rpc?: 'ok' | 'error' | 'method-not-found' | 'invalid' } | { kind: 'network' }

interface ServiceMeta {
  scope: ServiceScope
  confirmBeforeWrite: boolean
  readOnly: boolean
  connectedAt: number
  lastCheckedAt?: number
  lastOk?: boolean
  lastFault?: ServiceFault
}

export interface ServiceDeps {
  loadList(): CustomMcp[]
  /** requireEncrypted: 새 접속 키가 든 목록 — 보관함을 못 쓰면 SecretVaultError를 던져 저장을 멈춘다 */
  saveList(list: CustomMcp[], opts?: { requireEncrypted?: boolean }): void
  loadMeta(): string | null
  saveMeta(json: string): void
  /** 서버에 MCP 시작 인사(initialize)를 보내 본다 */
  probe(config: Extract<McpConfig, { url: string }>): Promise<ProbeResult>
  now(): number
}

const SCOPE_MAX = 100

function readMeta(deps: ServiceDeps): Record<string, ServiceMeta> {
  try {
    const v = JSON.parse(deps.loadMeta() ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, ServiceMeta>) : {}
  } catch {
    return {}
  }
}

const hasToken = (m: CustomMcp | undefined) => Boolean(m && 'url' in m.config && m.config.headers?.Authorization)

/** HTTP 상태 → 실패 이유. 200대만 성공 — 404·405·429처럼 서버에 닿았어도 쓸 수 없는 응답은 성공으로 보지 않는다 */
export function faultOfStatus(status: number): ServiceFault | null {
  if (status >= 200 && status < 300) return null
  if (status === 401 || status === 407) return 'login-expired' // 인증 실패
  if (status === 403) return 'permission'
  if (status === 404 || status === 410) return 'bad-url' // 주소 오류
  if (status === 429) return 'rate-limit' // 사용 한도
  if (status >= 500) return 'server'
  if (status >= 400) return 'bad-method' // 405·406·415 등 보내는 방식 오류
  return 'bad-url' // 이동(3xx)·그 밖: 주소가 바뀌었거나 맞지 않음
}

/** 점검 호출 결과 → 실패 이유. HTTP 200대여도 본문이 JSON-RPC 오류거나 initialize 결과가 없으면 실패 */
export function faultOfProbe(r: ProbeResult): ServiceFault | null {
  if (r.kind === 'network') return 'network'
  const f = faultOfStatus(r.status)
  if (f) return f
  if (r.rpc === 'ok') return null
  return r.rpc === 'method-not-found' ? 'bad-method' : 'server'
}

/** 응답 본문(JSON 또는 text/event-stream) 안에서 initialize(id 1) 답을 찾아 성공·오류를 가린다 */
export function readInitializeReply(text: string): NonNullable<Extract<ProbeResult, { kind: 'status' }>['rpc']> {
  const candidates: unknown[] = []
  const tryParse = (s: string) => {
    try {
      const v = JSON.parse(s) as unknown
      if (Array.isArray(v)) candidates.push(...v)
      else candidates.push(v)
    } catch {
      /* 읽을 수 없는 줄은 건너뜀 */
    }
  }
  const body = text.trim()
  if (body.startsWith('{') || body.startsWith('[')) tryParse(body)
  else for (const line of body.split(/\r?\n/)) if (line.startsWith('data:')) tryParse(line.slice(5).trim())
  const msg = candidates.find((c) => c && typeof c === 'object' && (c as { id?: unknown }).id === 1) as { result?: unknown; error?: { code?: unknown } } | undefined
  if (!msg) return 'invalid'
  if (msg.error !== undefined) return msg.error && (msg.error as { code?: unknown }).code === -32601 ? 'method-not-found' : 'error'
  return msg.result && typeof msg.result === 'object' ? 'ok' : 'invalid'
}

/** 이 직원이 이 서비스를 쓸 수 있는지 + 쓸 때마다 물어봐야 하는지 — 직원에게 연결 도구를 줄 때·도구를 부를 때 쓴다.
 *  서비스 연결로 등록된 적 없는 이름(직접 추가한 도구 등)은 관리 대상이 아니라 제한 없음 */
export function serviceAccess(metaJson: string | null, serviceId: string, staffId: string): { allowed: boolean; confirm: boolean } {
  let m: ServiceMeta | undefined
  try {
    const v = JSON.parse(metaJson ?? '{}') as Record<string, ServiceMeta>
    m = v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, serviceId) ? v[serviceId] : undefined
  } catch {
    m = undefined
  }
  if (!m) return { allowed: true, confirm: false }
  const allowed = m.scope === 'all' || (Array.isArray(m.scope) && m.scope.includes(staffId))
  return { allowed, confirm: m.confirmBeforeWrite === true }
}

/** 도구 이름(mcp__<서비스>__<도구>)이 연결된 서비스의 것이면 그 서비스 id */
export function serviceOfTool(toolName: string): string | null {
  const m = /^mcp__(.+?)__/.exec(toolName)
  return m && serviceById(m[1]) ? m[1] : null
}

export function createServiceConnect(deps: ServiceDeps) {
  const mcpOf = (list: CustomMcp[], id: string) => list.find((m) => m.name === id)

  function view(def: ServiceDef, list: CustomMcp[], metas: Record<string, ServiceMeta>): ServiceView {
    const mcp = mcpOf(list, def.id)
    const meta = metas[def.id]
    const token = hasToken(mcp)
    let state: ServiceConnState = 'disconnected'
    if (mcp) {
      if (meta?.lastOk === false) state = meta.lastFault === 'login-expired' ? 'needs-login' : 'error'
      // 키 없는 OAuth 서비스는 점검이 통과하기 전까지 로그인이 남은 것으로 본다
      else if (!token && def.auth !== 'token' && meta?.lastOk !== true) state = 'needs-login'
      else state = 'connected'
    }
    return {
      def,
      state,
      tokenSaved: token,
      scope: meta?.scope ?? 'all',
      confirmBeforeWrite: meta?.confirmBeforeWrite ?? def.writes,
      readOnly: meta?.readOnly ?? false,
      connectedAt: mcp ? meta?.connectedAt ?? mcp.addedAt : null,
      lastCheckedAt: meta?.lastCheckedAt ?? null,
      lastFault: meta?.lastOk === false ? meta.lastFault ?? null : null,
    }
  }

  function listServices(): ServiceView[] {
    const list = deps.loadList()
    const metas = readMeta(deps)
    return SERVICE_CATALOG.map((d) => view(d, list, metas))
  }

  function need(id: string): ServiceDef {
    const def = serviceById(id)
    if (!def) throw new InvalidArgsError(t('service.err.unknown', { id: String(id).slice(0, 40) }))
    return def
  }

  async function connectService(input: { id: string; token?: string; scope: ServiceScope; confirmBeforeWrite: boolean; readOnly?: boolean }): Promise<ConnectResult> {
    const def = need(input.id)
    const scope = input.scope
    if (scope !== 'all' && (!Array.isArray(scope) || scope.length > SCOPE_MAX || scope.some((s) => typeof s !== 'string' || !s))) throw new InvalidArgsError(t('service.err.scope'))
    if (def.status === 'unsupported-yet') return { ok: false, reason: 'unsupported-yet', requires: def.requires ?? [] }
    const headers = typeof input.token === 'string' ? buildAuthHeaders(input.token) : undefined
    // 구글·슬랙·피그마처럼 사전 설정·승인이 필요한 서비스는 키 없이 연결하지 않는다 (직접 받은 키가 있으면 그대로 받는다)
    if ((def.status === 'needs-setup' || def.status === 'needs-admin') && !headers) return { ok: false, reason: def.status, requires: def.requires ?? [] }
    const url = input.readOnly && def.readOnlyUrl ? def.readOnlyUrl : def.url
    const now = deps.now()
    const item: CustomMcp = { name: def.id, config: { type: def.transport, url, ...(headers ? { headers } : {}) }, addedAt: now }
    const list = deps.loadList()
    const had = mcpOf(list, def.id)
    // 이미 연결돼 있으면 다시 연결 = 덮어쓰기. 키를 안 넘기면 저장된 키를 그대로 둔다
    const keep = had && !headers && 'url' in had.config && had.config.headers ? had.config.headers : undefined
    const next = upsertCustomMcp(list, [keep ? { ...item, config: { ...item.config, headers: keep } as McpConfig } : item], had ? def.id : undefined)
    try {
      deps.saveList(next, { requireEncrypted: hasToken(mcpOf(next, def.id)) })
    } catch (e) {
      // 새 키는 평문으로 저장하지 않는다 — 아무것도 저장하지 않고 쉬운 안내로 멈춘다
      if (e instanceof SecretVaultError) throw new InvalidArgsError(t('service.err.vault'))
      throw e
    }
    const metas = readMeta(deps)
    // 쓰기 서비스의 '보내기 전에 항상 물어보기'는 화면이 값을 안 줘도 기본 true — 읽기 전용 서비스는 값을 그대로 둔다
    metas[def.id] = { scope, confirmBeforeWrite: def.writes ? input.confirmBeforeWrite !== false : false, readOnly: Boolean(input.readOnly && def.readOnlyUrl), connectedAt: had ? metas[def.id]?.connectedAt ?? now : now }
    deps.saveMeta(JSON.stringify(metas))
    const state = view(def, next, metas).state
    if (state === 'needs-login') return { ok: true, state, needsBrowserLogin: true, url: def.keyHelpUrl ?? def.url }
    return { ok: true, state }
  }

  async function checkService(id: string): Promise<CheckResult> {
    const def = need(id)
    const list = deps.loadList()
    const mcp = mcpOf(list, def.id)
    const checkedAt = deps.now()
    const record = (fault: ServiceFault | null): CheckResult => {
      const metas = readMeta(deps)
      const prev = metas[def.id]
      if (prev) {
        metas[def.id] = { ...prev, lastCheckedAt: checkedAt, lastOk: fault === null, ...(fault ? { lastFault: fault } : { lastFault: undefined }) }
        deps.saveMeta(JSON.stringify(metas))
      }
      return fault ? { ok: false, fault, checkedAt } : { ok: true, checkedAt }
    }
    if (!mcp || !('url' in mcp.config)) throw new InvalidArgsError(t('mcp.err.missing', { name: def.id }))
    const r = await deps.probe(mcp.config)
    return record(faultOfProbe(r))
  }

  function disconnectService(id: string): ServiceView[] {
    const def = need(id)
    const list = deps.loadList()
    // 연결돼 있지 않으면 아무것도 안 한다 (되풀이해도 안전)
    if (mcpOf(list, def.id)) deps.saveList(removeCustomMcp(list, def.id))
    const metas = readMeta(deps)
    if (metas[def.id]) {
      delete metas[def.id]
      deps.saveMeta(JSON.stringify(metas))
    }
    return listServices()
  }

  return { listServices, connectService, checkService, disconnectService }
}

async function readBodyReply(res: Response): Promise<NonNullable<Extract<ProbeResult, { kind: 'status' }>['rpc']>> {
  const reader = res.body?.getReader()
  if (!reader) return 'invalid'
  const dec = new TextDecoder()
  let text = ''
  try {
    while (text.length < 65_536) {
      const { done, value } = await reader.read()
      if (done) break
      text += dec.decode(value, { stream: true })
      const r = readInitializeReply(text)
      if (r !== 'invalid') return r
    }
  } catch {
    /* 읽다가 끊김 — 지금까지 읽은 것으로 판단 */
  } finally {
    void reader.cancel().catch(() => {})
  }
  return readInitializeReply(text)
}

/** 실제 점검: MCP 시작 인사(initialize)를 서버에 보내 응답 코드와 본문(JSON-RPC 성공·오류)을 본다 */
export async function probeHttp(config: Extract<McpConfig, { url: string }>, fetchImpl: typeof fetch = fetch, timeoutMs = 10_000): Promise<ProbeResult> {
  try {
    const res = await fetchImpl(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(config.headers ?? {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'ai-office', version: '1' } } }),
      redirect: 'manual', // 접속 키가 든 요청을 다른 주소로 따라가 보내지 않는다 (3xx는 주소 오류로 본다)
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (res.status < 200 || res.status >= 300) {
      void res.body?.cancel().catch(() => {})
      return { kind: 'status', status: res.status }
    }
    // 본문을 64KB까지만 읽어 initialize 답이 성공인지 본다 (이벤트 스트림은 답이 오면 바로 멈춘다)
    return { kind: 'status', status: res.status, rpc: await readBodyReply(res) }
  } catch {
    return { kind: 'network' }
  }
}

// ── 앱에서 쓰는 연결 (electron·DB는 처음 부를 때 불러온다) ──
let real: ReturnType<typeof createServiceConnect> | null = null
async function app() {
  if (real) return real
  const [eq, db] = await Promise.all([import('./equipment'), import('./db')])
  real = createServiceConnect({
    loadList: () => eq.customMcpList(),
    saveList: (l, o) => eq.saveCustomMcpList(l, o),
    loadMeta: () => db.loadServiceMeta(),
    saveMeta: (j) => db.saveServiceMeta(j),
    probe: (c) => probeHttp(c),
    now: () => Date.now(),
  })
  return real
}

export const listServices = async () => (await app()).listServices()
export const connectService = async (input: Parameters<ReturnType<typeof createServiceConnect>['connectService']>[0]) => (await app()).connectService(input)
export const checkService = async (id: string) => (await app()).checkService(id)
export const disconnectService = async (id: string) => (await app()).disconnectService(id)
