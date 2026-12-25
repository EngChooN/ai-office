// 워크스페이스 총괄: 목록·전환·원격 창 요청(ws:post)을 한곳에서. Electron·네트워크는 deps로 받는다 (scripts/workspace.test.mts)
// 원격 창이 "어느 PC인지"는 보낸 창 id로만 정한다. 쓰기 막기는 여기(gateCall)가 권위 있는 곳 — 화면의 버튼 비활성은 보조

import { canOpenWindow, gateCall, type WorkspaceAddResult, type WorkspaceColor, type WorkspacesState, type WorkspaceStatus, type WorkspaceTarget, type WorkspaceView } from '../../shared/workspace.ts'
import type { WorkspaceStore } from './workspaceStore.ts'
import type { WindowHub } from './workspaceWindows.ts'

/** links가 총괄에 알리는 것: 상태·결재 수가 바뀜 · 그 PC 창에 보낼 메시지(event·resync·connection·hello) */
export interface LinkListener {
  changed(): void
  message(workspaceId: string, msg: unknown): void
}

/** 화면 보기 연결 (진짜 부품: workspaceLinks.ts). noLinks는 시험용 빈 부품 */
export interface WorkspaceLinks {
  status(workspaceId: string): WorkspaceStatus
  /** 그 PC의 결재 대기 수 */
  pending(workspaceId: string): number
  /** 원격 창 요청을 저쪽 PC로 보낸다 (call·upload·download·read) */
  request(workspaceId: string, req: RemoteRequest): Promise<unknown>
  /** 첨부 한 개의 바이트를 저쪽 PC에서 받는다 (그림·PDF 미리보기용 office-file 주소 응답). 상한을 넘으면 'too-large', 없거나 실패면 null */
  readFile?(workspaceId: string, fileId: string): Promise<{ data: Buffer; mime: string } | 'too-large' | null>
  /** 워크스페이스가 생기고 없어질 때 (기록을 만들고 지운다) */
  sync(ids: string[]): void
  listen(l: LinkListener): void
  /** 그 PC 창이 준비됐다 (ready) — 지금 연결 상태를 알려 준다 */
  ready(workspaceId: string): void
  /** 저쪽 PC에 화면 보기 허락을 (다시) 요청한다 — PC를 추가했거나 '다시 요청'을 눌렀을 때만 */
  requestGrant(workspaceId: string): void
}

/** 아무 PC와도 잇지 않는 빈 부품 (시험용) — 늘 '연결하는 중', 요청은 막힘 */
export const noLinks: WorkspaceLinks = {
  status: () => 'connecting',
  pending: () => 0,
  request: () => Promise.reject({ status: 0, code: 'workspace_not_ready', message: '' }),
  sync: () => {},
  listen: () => {},
  ready: () => {},
  requestGrant: () => {},
}

export type RemoteRequest =
  | { type: 'call'; method: string; args: unknown[]; confirm?: boolean }
  | { type: 'upload'; name: string; mime: string; base64: string }
  /** kind: 'artifact'면 fileId는 결과물 id (version 생략 = 최신), 없으면 첨부 id */
  | { type: 'download'; fileId: string; name: string; kind?: 'artifact'; version?: number }
  /** 결과물 원본을 받아 미리보기에 쓴다 (저장하지 않는다) */
  | { type: 'read'; fileId: string; version?: number }
  /** 방 브라우저 보기·조작 (POST /v2/browser) */
  | { type: 'browser'; method: string; args: unknown[] }

export interface ServiceDeps {
  store: WorkspaceStore
  hub: WindowHub
  links: WorkspaceLinks
  /** 기존 짝 목록에 있는 PC인지와 그 이름 (없으면 null) */
  peerName(peerId: string): string | null
  /** 목록·상태가 바뀌었다고 창들에 알린다 (창마다 current가 다르다) */
  emit(senderId: number, state: WorkspacesState): void
  /** 결과물 미리보기 문서를 맡기고 그 창 안의 전용 주소를 받는다 (없으면 view 요청을 거절한다) */
  stageView?(workspaceId: string, html: string): string
  /** 저쪽 PC가 보낸 글(이벤트·연결 상태)을 원격 창 말고도 보고 싶을 때 (바탕화면 비서가 보는 PC를 따라간다) */
  tap?(workspaceId: string, msg: unknown): void
  now?: () => number
}

const ID_MAX = 64
/** 맡기는 미리보기 문서 상한 (글자 수) — 결과물 원본 5MB가 마크다운→HTML로 늘어나는 몫까지 */
const VIEW_MAX = 10 * 1024 * 1024

type ViewPost = { type: 'view'; id: string; html: string }

/** ws:post로 온 글을 요청으로 읽는다. 모양이 틀리면 null (버린다) */
export function parseRemotePost(text: unknown): (RemoteRequest & { id: string }) | ViewPost | { type: 'ready'; features: string[] } | null {
  if (typeof text !== 'string' || text.length > 40_000_000) return null
  let m: Record<string, unknown>
  try {
    m = JSON.parse(text) as Record<string, unknown>
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  if (m.type === 'ready') return { type: 'ready', features: Array.isArray(m.features) ? m.features.filter((f): f is string => typeof f === 'string') : [] }
  if (typeof m.id !== 'string' || !m.id || m.id.length > ID_MAX) return null
  if (m.type === 'call' && typeof m.method === 'string' && Array.isArray(m.args)) return { type: 'call', id: m.id, method: m.method, args: m.args, ...(m.confirm === true ? { confirm: true } : {}) }
  if (m.type === 'browser' && typeof m.method === 'string' && Array.isArray(m.args)) return { type: 'browser', id: m.id, method: m.method, args: m.args }
  if (m.type === 'upload' && typeof m.name === 'string' && typeof m.mime === 'string' && typeof m.base64 === 'string') return { type: 'upload', id: m.id, name: m.name, mime: m.mime, base64: m.base64 }
  const version = typeof m.version === 'number' && Number.isInteger(m.version) && m.version >= 1 && m.version <= 999_999 ? m.version : undefined
  if (m.type === 'download' && typeof m.fileId === 'string' && typeof m.name === 'string') {
    return { type: 'download', id: m.id, fileId: m.fileId, name: m.name, ...(m.kind === 'artifact' ? { kind: 'artifact' as const, ...(version ? { version } : {}) } : {}) }
  }
  if (m.type === 'view' && typeof m.html === 'string' && m.html.length <= VIEW_MAX) return { type: 'view', id: m.id, html: m.html }
  if (m.type === 'read' && typeof m.fileId === 'string') return { type: 'read', id: m.id, fileId: m.fileId, ...(version ? { version } : {}) }
  return null
}

/** 보기만 하는 브라우저 요청 — 나머지는 조작이라 쓰기로 친다 */
const READS = new Set(['state', 'watch', 'leave', 'history', 'element'])
/** 요청 종류별로 막을지 정할 때 쓰는 이름 — 올리기는 쓰기, 내려받기는 읽기 */
const gateName = (req: RemoteRequest) => (req.type === 'call' ? req.method : req.type === 'download' || req.type === 'read' || (req.type === 'browser' && READS.has(req.method)) ? 'snapshot' : 'saveAttachments')

export function createWorkspaceService(deps: ServiceDeps) {
  const now = deps.now ?? Date.now
  const { store, hub, links } = deps

  const views = (): WorkspaceView[] => store.list().map((w) => ({ ...w, status: links.status(w.id), pending: links.pending(w.id) }))
  const stateFor = (current: WorkspaceTarget): WorkspacesState => ({ list: views(), current })

  /** 이 PC 창·열린 원격 창 모두에 알린다 */
  const broadcast = () => {
    const local = hub.isLocalWindowId()
    if (local !== null) deps.emit(local, stateFor('self'))
    for (const [id, w] of hub.entries()) deps.emit(w.senderId, stateFor(id))
  }

  /** 보낸 창이 우리 창(이 PC 창·원격 창)이면 그 창이 보는 대상, 아니면 null */
  const targetOf = (senderId: number): WorkspaceTarget | null => (hub.isLocal(senderId) ? 'self' : hub.ownerOf(senderId))

  const reply = (workspaceId: string, msg: unknown) => hub.window(workspaceId)?.send('ws:msg', JSON.stringify(msg))
  links.listen({ changed: () => broadcast(), message: (id, msg) => (reply(id, msg), deps.tap?.(id, msg)) })
  links.sync(store.list().map((w) => w.id))

  return {
    state(senderId: number): WorkspacesState | null {
      const target = targetOf(senderId)
      return target === null ? null : stateFor(target)
    },
    /** 전환: 이 PC 창·원격 창 어디서든. 확인 전·옛 PC·허락 전이면 창을 열지 않는다 */
    switchTo(senderId: number, target: unknown): boolean {
      if (targetOf(senderId) === null || typeof target !== 'string') return false
      if (target !== 'self') {
        if (!store.get(target) || !canOpenWindow(links.status(target))) return false
        store.touch(target, now())
      }
      hub.switchTo(target)
      broadcast()
      return true
    },
    /** 추가·수정·삭제는 이 PC 창에서만 */
    add(senderId: number, input: { peerId?: unknown; name?: unknown; color?: unknown }): WorkspaceAddResult {
      if (!hub.isLocal(senderId) || typeof input?.peerId !== 'string') return { ok: false, code: 'unknown_peer' }
      const peerName = deps.peerName(input.peerId)
      if (peerName === null) return { ok: false, code: 'unknown_peer' }
      const r = store.add({ peerId: input.peerId, name: typeof input.name === 'string' ? input.name : '', color: input.color as WorkspaceColor }, peerName)
      if (r.ok) {
        links.sync(store.list().map((w) => w.id))
        links.requestGrant(r.workspace.id)
        broadcast()
      }
      return r
    },
    update(senderId: number, id: unknown, patch: { name?: unknown; color?: unknown }): boolean {
      if (!hub.isLocal(senderId) || typeof id !== 'string' || !patch || typeof patch !== 'object') return false
      const ok = store.update(id, patch)
      if (ok) broadcast()
      return ok
    },
    /** 거절됐거나 대기가 사라졌을 때 '다시 요청' (이 PC 창에서만) */
    requestGrant(senderId: number, id: unknown): boolean {
      if (!hub.isLocal(senderId) || typeof id !== 'string' || !store.get(id)) return false
      links.requestGrant(id)
      return true
    },
    /** 목록에서만 뺀다 — 그 PC 사무실·짝 열쇠는 그대로 */
    remove(senderId: number, id: unknown): boolean {
      if (!hub.isLocal(senderId) || typeof id !== 'string') return false
      const ok = store.remove(id)
      if (!ok) return false
      hub.close(id)
      links.sync(store.list().map((w) => w.id))
      broadcast()
      return true
    },
    /** 원격 창 → 저쪽 PC 요청 (ws:post). 원격 창이 아니면 버린다 */
    async post(senderId: number, text: unknown): Promise<void> {
      const workspaceId = hub.ownerOf(senderId)
      if (workspaceId === null) return
      const req = parseRemotePost(text)
      if (!req) return
      if (req.type === 'ready') return links.ready(workspaceId)
      // 미리보기 문서는 저쪽 PC에 보내지 않고 이 PC가 맡는다
      if (req.type === 'view') {
        const url = deps.stageView?.(workspaceId, req.html)
        return void reply(workspaceId, url ? { type: 'result', id: req.id, ok: true, result: { url } } : { type: 'result', id: req.id, ok: false, error: { status: 0, code: 'unknown_type', message: '' } })
      }
      const { id, ...body } = req
      const gate = gateCall(gateName(body), links.status(workspaceId))
      if (!gate.ok) return void reply(workspaceId, { type: 'result', id, ok: false, error: { status: 0, code: gate.code, message: '' } })
      try {
        const result = await links.request(workspaceId, body)
        reply(workspaceId, { type: 'result', id, ok: true, result })
      } catch (e) {
        const err = (e && typeof e === 'object' ? e : {}) as { status?: unknown; code?: unknown; message?: unknown; alternative?: unknown; reason?: unknown }
        const extra = { ...(typeof err.alternative === 'string' ? { alternative: err.alternative } : {}), ...(typeof err.reason === 'string' ? { reason: err.reason } : {}) }
        reply(workspaceId, { type: 'result', id, ok: false, error: { status: Number(err.status) || 0, code: typeof err.code === 'string' ? err.code : 'app_error', message: typeof err.message === 'string' ? err.message : '', ...extra } })
      }
    },
    broadcast,
    /** 바탕화면 비서가 보는 PC에 부르는 호출 — 원격 창과 같은 막기 규칙(끊김·허락 전엔 쓰기 거절)을 거친다 */
    async callRemote(workspaceId: string, method: string, args: unknown[]): Promise<unknown> {
      const gate = gateCall(method, links.status(workspaceId))
      if (!gate.ok) throw { status: 0, code: gate.code, message: '' }
      return links.request(workspaceId, { type: 'call', method, args })
    },
  }
}

export type WorkspaceService = ReturnType<typeof createWorkspaceService>
