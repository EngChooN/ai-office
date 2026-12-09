// 외부 서비스 연결 백엔드 (기획서 v2-features §2.4) — 카탈로그(shared/serviceCatalog)에 연결 상태를 붙이고, 연결·점검·끊기를 한다
// 연결된 서비스는 기존 '직접 추가한 연결 도구'(customMcp) 목록에 서비스 id 이름으로 들어가므로 직원 장비 지급 흐름을 그대로 쓴다
// 접속 키는 그 목록 안(headers)에만 있고 운영체제 보관함으로 암호화돼 저장된다(mcpSecret). 여기서 돌려주는 값에는 키가 없다
// electron 없이 돌아 단위 테스트한다: 저장소·점검 호출은 ServiceDeps로 주입, 실제 연결은 서버 첫 호출 때 불러온다(defaultDeps)

import { InvalidArgsError } from '../shared/errors.ts'
import { t } from '../shared/i18n/index.ts'
import { buildAuthHeaders } from '../shared/mcpPresets.ts'
import { removeCustomMcp, upsertCustomMcp, type CustomMcp, type McpConfig } from '../shared/customMcp.ts'
import { SERVICE_CATALOG, serviceById, type ServiceDef } from '../shared/serviceCatalog.ts'

export type ServiceConnState = 'disconnected' | 'connected' | 'needs-login' | 'error'
/** 점검 실패 이유 — faultTriage 'I'(서비스 연결 오류)와 같은 말 */
export type ServiceFault = 'login-expired' | 'permission' | 'server' | 'network'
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
export type ProbeResult = { kind: 'status'; status: number } | { kind: 'network' }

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
  saveList(list: CustomMcp[]): void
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

/** HTTP 상태 → 실패 이유. 200대(및 MCP가 되돌리는 400 계열 중 인증과 무관한 것)는 서버에 닿았다는 뜻이라 통과 */
export function faultOfStatus(status: number): ServiceFault | null {
  if (status === 401) return 'login-expired'
  if (status === 403) return 'permission'
  if (status >= 500) return 'server'
  return null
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
    deps.saveList(next)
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
    return record(r.kind === 'network' ? 'network' : faultOfStatus(r.status))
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

/** 실제 점검: MCP 시작 인사(initialize)를 서버에 보내 응답 코드만 본다 (본문은 읽지 않는다) */
export async function probeHttp(config: Extract<McpConfig, { url: string }>, fetchImpl: typeof fetch = fetch, timeoutMs = 10_000): Promise<ProbeResult> {
  try {
    const res = await fetchImpl(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(config.headers ?? {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'ai-office', version: '1' } } }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    void res.body?.cancel().catch(() => {})
    return { kind: 'status', status: res.status }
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
    saveList: (l) => eq.saveCustomMcpList(l),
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
