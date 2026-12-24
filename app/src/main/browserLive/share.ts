import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Chrome } from './chrome.ts'
import type { CdpMsg } from './mux.ts'

// 공용 로그인: 로그인 폴더 하나는 크롬 하나만 열 수 있다 → 크롬은 하나만 켜고 브라우저(방·직원)마다 창을 따로 준다.
// 브라우저마다 통로(CdpMux)는 그대로 따로 두고, 이 층이 그 아래에서 번호를 나누고 남의 탭을 목록·소식·조작에서 모두 뺀다.
// 누구 것인지 모르는 탭은 아무에게도 보이지 않는다. 모르는 크롬 전체 명령도 막는다

/** 공용 로그인 폴더 이름 (browser/_shared/profile) */
export const SHARED_FOLDER = '_shared'
export const isSharedProfile = (profile: string) => path.basename(path.dirname(profile)) === SHARED_FOLDER

type Params = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** 크롬 전체에 거는 명령 중 허용하는 것 — 그 밖은 남의 탭까지 건드리거나 엿볼 수 있다 */
const WHOLE_ALLOWED = new Set([
  'Target.setAutoAttach',
  'Target.setDiscoverTargets',
  'Target.getTargets',
  'Target.getTargetInfo',
  'Target.attachToTarget',
  'Target.attachToBrowserTarget',
  'Target.detachFromTarget',
  'Target.createTarget',
  'Target.closeTarget',
  'Target.activateTarget',
  'Browser.getVersion',
  'Browser.getWindowForTarget',
  'Browser.getWindowBounds',
  'Browser.setWindowBounds',
  'Browser.setContentsSize',
  'Browser.setDownloadBehavior',
  'Browser.cancelDownload',
])
const isWhole = (method: string) => /^(Target|Browser|Tracing|SystemInfo)\./.test(method)

/** 탭 하나에 걸어도 로그인 폴더 전체의 쿠키·저장 데이터·내려받기 자리가 바뀌는 명령. 앱이 직접 부르는 것(세션 없음)은 막지 않는다 */
const HITS_ALL =
  /^(Storage\.(clear|delete|reset|override|runBounce)|Network\.(clearBrowser|delete|setCookieControls)|Page\.(deleteCookie|setDownloadBehavior)$|DOMStorage\.(clear|remove)|IndexedDB\.(clear|delete)|CacheStorage\.delete|ServiceWorker\.unregister)/
/** 사이트 권한도 모두가 함께 쓴다. 거절하면 도구가 멈출 수 있어 크롬에는 전하지 않고 됐다고만 답한다 */
const PERMISSIONS = new Set(['Browser.grantPermissions', 'Browser.resetPermissions', 'Browser.setPermission'])
/** 지난 날짜로 쿠키를 싣는 것은 지우는 것이다 (Playwright가 골라 지울 때 이렇게 한다) */
const isExpiring = (method: string, params: Params) =>
  /^(Storage\.setCookies|Network\.setCookies?)$/.test(method) && [params, ...(params.cookies ?? [])].some((c) => typeof c.expires === 'number' && c.expires !== -1 && c.expires * 1000 <= Date.now())

/** 직원·대표의 새 탭 명령에 답이 오기를 기다리는 최대 시간 */
const CREATE_WAIT_MS = 3000
/** 앱 안 화면에서는 주인 모르는 탭을 볼 수도 닫을 수도 없다 — 이만큼 지나도 주인이 없으면 닫는다 */
const STRAY_CLOSE_MS = 10_000
/** 내려받기를 시작한 틀의 주인을 기다리는 최대 시간 */
const FRAME_WAIT_MS = 2000
/** 새 창을 열 만한 누르기를 하고 그 창이 나타날 때까지 보는 최대 시간 */
const NEW_WINDOW_MS = 3000
const SHIFT = 8
/** Shift를 누른 채 누르기·Enter. 링크면 새 창으로 열린다 */
const isShiftOpen = (method: string, { type, key, modifiers }: Params) =>
  (modifiers & SHIFT) !== 0 && ((method === 'Input.dispatchMouseEvent' && type === 'mouseReleased') || (method === 'Input.dispatchKeyEvent' && key === 'Enter' && type !== 'keyUp'))
/** 주인을 끝내 모르는 파일을 두는 곳 (browser/_shared/downloads 안) */
const UNKNOWN_FOLDER = 'unknown'

interface Room {
  deliver: (msg: CdpMsg) => void
  /** 크롬 전체에 붙은 세션 */
  roots: Set<string>
  sessions: Set<string>
  /** 이 브라우저가 알게 된 창 번호 */
  windows: Set<number>
  /** 내려받은 파일을 받을 곳. 정하지 않았으면 이 PC의 내려받기 폴더 */
  download: { root: string; dir: string; isNamed: boolean; hasEvents: boolean } | null
  /** 방금 새 창으로 열겠다고 한 주소 → 때. 빈 주소는 Shift+누르기만 본 것 */
  opening: Map<string, number>
}

interface Call {
  room: Room | null
  id: number
  method: string
  sessionId?: string
  /** 앱이 이 브라우저 몫으로 여는 새 탭 */
  owner?: Room
  resolve?: (result: Params) => void
  reject?: (e: Error) => void
}

interface File {
  room: Room | null
  name: string
  frameId: string
  /** 주인을 찾는 동안 미뤄 둔 소식. 찾기가 끝나면 null */
  news: [method: string, params: Params][] | null
}

/** 브라우저 하나가 크롬에 말하는 곳 */
export interface RoomLink {
  send(msg: CdpMsg): void
  /** 이 브라우저의 탭만 모두 닫고 떠난다 */
  leave(): Promise<void>
}

interface ShareOptions {
  isHeadless: boolean
  downloads: string
  userDownloads: string
  strayMs?: number
}

export class ChromeShare {
  private readonly write: (msg: CdpMsg) => void
  private readonly o: ShareOptions
  private nextId = 0
  private calls = new Map<number, Call>()
  private rooms = new Set<Room>()
  private roomOf = new Map<string, Room>()
  /** 탭 → 주인. null은 주인을 모르는 탭. 닫힌 탭도 남겨 둔다 (닫힘 소식이 세션마다 따로 온다) */
  private owners = new Map<string, Room | null>()
  /** 지금 열려 있는 탭 */
  private live = new Set<string>()
  private creating = 0
  private created = new Set<() => void>()
  /** 새 탭의 주인을 알아내는 동안 온 소식. 순서를 지키려고 모두 세워 둔다 */
  private held: CdpMsg[] | null = null
  private files = new Map<string, File>()
  /** 틀(iframe) → 주인. 떠난 브라우저의 것도 남겨 둔다 (늦게 온 파일을 남에게 주지 않게) */
  private frames = new Map<string, Room>()
  private hasLeft = false
  /** 크롬이 받는 곳: 앱 폴더에 모으기(true), 평소 자리(false). null이면 아직 정하지 않았다 */
  private isCatching: boolean | null = null
  private isGone = false
  private started: Promise<unknown> | null = null

  constructor(write: (msg: CdpMsg) => void, o: ShareOptions) {
    this.write = write
    this.o = o
  }

  get size() {
    return this.rooms.size
  }

  async join(deliver: (msg: CdpMsg) => void): Promise<RoomLink> {
    const room: Room = { deliver, roots: new Set(), sessions: new Set(), windows: new Set(), download: null, opening: new Map() }
    this.rooms.add(room)
    try {
      // 처음 켤 때 열리는 빈 탭은 처음 들어온 브라우저 것이다 (ownerOf)
      if (!this.started) {
        await (this.started = this.call('Target.setDiscoverTargets', { discover: true }))
        this.catchFiles()
      } else await this.create(room, 'about:blank')
    } catch (e) {
      this.rooms.delete(room)
      throw e
    }
    return { send: (msg) => this.fromRoom(room, msg), leave: () => this.leave(room) }
  }

  receive(msg: CdpMsg) {
    if (msg.id !== undefined) {
      const call = this.calls.get(msg.id)
      // 새 탭의 주인은 답을 받는 즉시 적는다 — 세워 둔 소식이 이 답을 기다린다
      if (call?.method === 'Target.createTarget') this.noteCreated(call, msg)
      if (call && !call.room) {
        this.calls.delete(msg.id)
        if (msg.error) call.reject?.(new Error(msg.error.message))
        else call.resolve?.(msg.result ?? {})
        return
      }
    }
    // 새 창의 주인을 찾는 단서라 세워 두지 않고 바로 적는다
    if (msg.method === 'Page.frameRequestedNavigation' && msg.params?.disposition === 'newWindow') this.roomOf.get(msg.sessionId ?? '')?.opening.set(msg.params.url, Date.now())
    if (this.held) return void this.held.push(msg)
    this.route(msg)
  }

  /** 크롬이 꺼졌다 */
  dispose() {
    this.isGone = true
    for (const file of this.files.values()) this.settle(file, null)
    for (const call of this.calls.values()) call.reject?.(new Error('browser closed'))
    this.calls.clear()
    this.rooms.clear()
    this.roomOf.clear()
    this.held = null
    for (const done of [...this.created]) done()
  }

  // ── 크롬에게 ────────────────────────────────

  private call(method: string, params: Params = {}, sessionId?: string, owner?: Room): Promise<Params> {
    return new Promise((resolve, reject) => {
      if (this.isGone) return reject(new Error('browser closed'))
      const id = ++this.nextId
      this.calls.set(id, { room: null, id, method, sessionId, owner, resolve, reject })
      this.write({ id, method, params, ...(sessionId ? { sessionId } : {}) })
    })
  }

  private tell(method: string, params: Params, sessionId?: string) {
    this.call(method, params, sessionId).catch(() => {})
  }

  /** 우리가 붙인 세션을 뗀다. 답을 못 받은 부름은 더 기다리지 않는다 */
  private detach(sessionId: string) {
    for (const [id, call] of this.calls) if (!call.room && call.sessionId === sessionId) this.calls.delete(id)
    this.tell('Target.detachFromTarget', { sessionId })
  }

  private create(room: Room, url: string) {
    this.creating++
    return this.call('Target.createTarget', this.newTab({ url }), undefined, room)
  }

  /** 여럿이 쓰는 동안의 새 탭은 새 창으로 — 그냥 열면 마지막에 쓴 창(남의 창)에 붙어 그 화면을 가린다 */
  private newTab(params: Params): Params {
    if (this.rooms.size < 2) return params
    return { ...params, newWindow: true, ...(this.o.isHeadless ? { width: 1280, height: 900 } : {}) }
  }

  private noteCreated(call: Call, msg: CdpMsg) {
    const owner = call.room ?? call.owner
    if (owner && msg.result?.targetId) this.owners.set(msg.result.targetId, owner)
    this.creating--
    for (const done of [...this.created]) done()
  }

  private fromRoom(room: Room, msg: CdpMsg) {
    const { id = 0, method = '', sessionId } = msg
    const answer = (rest: Partial<CdpMsg>) => queueMicrotask(() => this.rooms.has(room) && room.deliver({ id, ...(sessionId ? { sessionId } : {}), ...rest }))
    const refusal = this.refusal(room, msg)
    if (refusal) return answer({ error: { code: -32000, message: refusal } })
    let params = msg.params
    if (PERMISSIONS.has(method)) return answer({ result: {} })
    if (method === 'Browser.setDownloadBehavior') {
      this.setDownload(room, params ?? {}, sessionId ?? '')
      return answer({ result: {} })
    }
    if (method === 'Target.detachFromTarget' && params?.sessionId) {
      room.roots.delete(params.sessionId)
      // 받을 곳을 정한 직원 도구가 떠나면 그 자리로는 보내지 않는다
      if (room.download?.root === params.sessionId) this.setDownload(room, {}, '')
    }
    if (method === 'Target.createTarget') {
      this.creating++
      params = this.newTab(params ?? {})
    }
    if (isShiftOpen(method, params ?? {})) room.opening.set('', Date.now())
    const n = ++this.nextId
    this.calls.set(n, { room, id, method })
    this.write({ ...msg, id: n, ...(params ? { params } : {}) })
  }

  /** 막아야 하면 그 까닭 */
  private refusal(room: Room, { method = '', params = {}, sessionId }: CdpMsg): string | null {
    if (sessionId && !room.sessions.has(sessionId)) return 'Session with given id not found.'
    const isRoot = !sessionId || room.roots.has(sessionId)
    if (sessionId && (HITS_ALL.test(method) || isExpiring(method, params))) return `'${method}' is not allowed on a shared browser: it affects every room`
    if (PERMISSIONS.has(method)) return null
    if (isWhole(method) ? !WHOLE_ALLOWED.has(method) : isRoot && !/^(Storage|Runtime)\./.test(method)) return `'${method}' is not allowed on a shared browser`
    if (method === 'Target.attachToBrowserTarget' && sessionId) return `'${method}' is not allowed on a shared browser`
    if (!isWhole(method)) return null
    if (params.targetId !== undefined && this.owners.get(params.targetId) !== room) return 'No target with given id found'
    if (params.sessionId !== undefined && !room.sessions.has(params.sessionId)) return 'No session with given id'
    if (params.windowId !== undefined && !room.windows.has(params.windowId)) return 'Browser window not found'
    if (params.guid !== undefined && this.files.get(params.guid)?.room !== room) return 'No download item found for the given GUID'
    return null
  }

  private async leave(room: Room) {
    if (!this.rooms.has(room) || this.isGone) return
    // 우리가 닫는 탭의 소식은 알리지 않는다
    room.deliver = () => {}
    const mine = [...this.live].filter((id) => this.owners.get(id) === room)
    await Promise.all(mine.map((targetId) => this.call('Target.closeTarget', { targetId }).catch(() => {})))
    for (const sessionId of room.roots) this.tell('Target.detachFromTarget', { sessionId })
    this.rooms.delete(room)
    this.hasLeft = true
    for (const [sid, r] of this.roomOf) if (r === room) this.roomOf.delete(sid)
    for (const [id, call] of this.calls) if (call.room === room && call.method !== 'Target.createTarget') this.calls.delete(id)
    this.catchFiles()
  }

  // ── 크롬에게서 ────────────────────────────────

  private route(msg: CdpMsg) {
    if (msg.id !== undefined) return this.answer(msg)
    const { method = '', params = {} } = msg
    const info = params.targetInfo
    if (info?.type === 'page' && !this.owners.has(info.targetId)) {
      this.held = [msg]
      void this.ownerOf(info).then((owner) => {
        if (!this.owners.has(info.targetId)) this.owners.set(info.targetId, owner)
        const waiting = this.held ?? []
        this.held = null
        // 다시 풀다가 또 모르는 탭이 나오면 나머지는 그 뒤에 선다
        for (const m of waiting) {
          if (this.held) (this.held as CdpMsg[]).push(m)
          else this.route(m)
        }
      })
      return
    }
    if (!msg.sessionId) return this.onWhole(method, params)
    const room = this.roomOf.get(msg.sessionId)
    if (!room) return
    if (method === 'Target.attachedToTarget') {
      const isMine = room.roots.has(msg.sessionId) ? this.isMine(room, info) : info.type !== 'browser'
      if (!isMine) {
        // 붙은 채 두면 그 탭이 이 손님을 기다리며 멈춘다
        if (params.waitingForDebugger) this.tell('Runtime.runIfWaitingForDebugger', {}, params.sessionId)
        return this.tell('Target.detachFromTarget', { sessionId: params.sessionId }, msg.sessionId)
      }
      this.addSession(room, params.sessionId)
      this.addFrame(room, info.targetId)
    } else if (method === 'Target.detachedFromTarget') {
      if (!room.sessions.delete(params.sessionId)) return
      this.roomOf.delete(params.sessionId)
    } else if (method.startsWith('Target.')) {
      if (info ? !this.isMine(room, info) : this.owners.get(params.targetId) !== room) return
    } else if (method === 'Page.frameAttached') this.addFrame(room, params.frameId)
    else if (method === 'Page.frameNavigated') this.addFrame(room, params.frame.id)
    else if (method === 'Page.downloadWillBegin') this.addFrame(room, params.frameId)
    room.deliver(msg)
  }

  private answer(msg: CdpMsg) {
    const call = this.calls.get(msg.id!)
    if (!call?.room) return
    this.calls.delete(msg.id!)
    const { room, id, method } = call
    let { result } = msg
    if (!this.rooms.has(room)) {
      // 떠나는 사이 열린 탭
      if (method === 'Target.createTarget' && result) this.tell('Target.closeTarget', { targetId: result.targetId })
      return
    }
    if (result) {
      if (method === 'Target.attachToBrowserTarget') {
        room.roots.add(result.sessionId)
        this.addSession(room, result.sessionId)
      } else if (method === 'Target.attachToTarget') this.addSession(room, result.sessionId)
      else if (method === 'Target.getTargets') result = { ...result, targetInfos: result.targetInfos.filter((i: Params) => this.isMine(room, i)) }
      else if (method === 'Browser.getWindowForTarget') room.windows.add(result.windowId)
    }
    room.deliver({ ...msg, id, ...(result ? { result } : {}) })
  }

  private isMine = (room: Room, info: Params) => info.type === 'page' && this.owners.get(info.targetId) === room

  private addSession(room: Room, sessionId: string) {
    room.sessions.add(sessionId)
    this.roomOf.set(sessionId, room)
  }

  private addFrame(room: Room, frameId: string) {
    this.frames.set(frameId, room)
    for (const file of this.files.values()) if (file.frameId === frameId) this.settle(file, room)
  }

  /**
   * 새로 나타난 탭의 주인: 연 탭의 주인 → 새 탭을 시킨 브라우저 → 같은 창에 있는 탭의 주인(바깥 창에서 대표가 ⌘T) → 방금 새 창을 연 브라우저 → 혼자 쓰는 중이면 그 브라우저.
   * 로그인 팝업은 새 창·noopener·남의 사이트 틀에서 열려도 크롬이 연 탭(openerId)을 알려 준다.
   * Shift+누르기로 새 창에 연 링크만 알려 주지 않는다 (openedBy) */
  private async ownerOf({ targetId, openerId, url }: Params): Promise<Room | null> {
    const opener = openerId && this.owners.get(openerId)
    if (opener) return opener
    if (this.creating > 0) await this.createsDone()
    const known = this.owners.get(targetId)
    if (known) return known
    const windowOf = (id: string) => this.call('Browser.getWindowForTarget', { targetId: id }).then((r) => r.windowId as number, () => null)
    const others = [...this.live].filter((id) => id !== targetId && this.owners.get(id))
    if (others.length) {
      const [mine, ...rest] = await Promise.all([targetId, ...others].map(windowOf))
      const at = mine === null ? -1 : rest.indexOf(mine)
      if (at >= 0) return this.owners.get(others[at]) ?? null
    }
    return this.openedBy(url) ?? (this.rooms.size === 1 ? [...this.rooms][0] : null)
  }

  /** 방금 이 주소를 새 창으로 연 브라우저. 둘 이상이면 가릴 수 없어 모른다고 한다 */
  private openedBy(url = ''): Room | null {
    // 대표가 바깥 창에서 연 빈 창(⌘N)은 링크로 연 것이 아니다
    if (!/^https?:/.test(url)) return null
    const by = (key: string) => [...this.rooms].filter((r) => Date.now() - (r.opening.get(key) ?? 0) < NEW_WINDOW_MS)
    // 남의 사이트 틀 안의 링크는 크롬이 주소를 알려 주지 않는다 — 누른 것만 보고 가린다
    const exact = by(url)
    const found = exact.length ? exact : by('')
    return found.length === 1 ? found[0] : null
  }

  private createsDone(): Promise<void> {
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        this.created.delete(check)
        resolve()
      }
      const check = () => (this.creating <= 0 || this.isGone) && finish()
      const timer = setTimeout(finish, CREATE_WAIT_MS)
      this.created.add(check)
    })
  }

  /** 앱이 크롬 전체에서 듣는 소식 */
  private onWhole(method: string, params: Params) {
    if (method === 'Target.targetCreated' && params.targetInfo.type === 'page') {
      const { targetId } = params.targetInfo
      this.live.add(targetId)
      const owner = this.owners.get(targetId)
      if (owner && !this.rooms.has(owner)) this.tell('Target.closeTarget', { targetId })
      // 바깥 창이면 대표가 크롬에서 직접 연 창이다. 눈에 보이고 쓰는 중일 수 있어 닫지 않는다 (크롬이 꺼질 때 함께 닫힌다)
      if (!owner && this.o.isHeadless) setTimeout(() => this.live.has(targetId) && !this.owners.get(targetId) && this.tell('Target.closeTarget', { targetId }), this.o.strayMs ?? STRAY_CLOSE_MS).unref()
    } else if (method === 'Target.targetDestroyed') this.live.delete(params.targetId)
    else if (method === 'Browser.downloadWillBegin') this.fileStarted(params)
    else if (method === 'Browser.downloadProgress') this.fileMoved(params)
  }

  // ── 내려받기 ────────────────────────────────
  // 크롬에는 내려받기 설정이 하나뿐이라 나중에 정한 쪽이 앞을 덮는다 — 앱이 한곳에 받아 주인에게 나눠 준다

  private setDownload(room: Room, { behavior, downloadPath, eventsEnabled }: Params, root: string) {
    const isKept = (behavior === 'allow' || behavior === 'allowAndName') && downloadPath
    room.download = isKept ? { root, dir: downloadPath, isNamed: behavior === 'allow', hasEvents: eventsEnabled === true } : null
    this.catchFiles()
  }

  private catchFiles() {
    // 정한 방이 없으면 크롬이 평소 자리에 받게 두고 소식만 듣는다 — 주인 모르는 파일은 다 받은 뒤 옮긴다 (fileMoved).
    // 받는 중인 파일이 있으면 끝날 때까지 소식을 들어야 제자리로 옮긴다
    const isNeeded = [...this.rooms].some((r) => r.download) || (this.isCatching === true && this.files.size > 0)
    if (isNeeded === this.isCatching) return
    this.isCatching = isNeeded
    if (isNeeded) fs.mkdirSync(this.o.downloads, { recursive: true })
    this.tell('Browser.setDownloadBehavior', isNeeded ? { behavior: 'allowAndName', downloadPath: this.o.downloads, eventsEnabled: true } : { behavior: 'default', eventsEnabled: true })
  }

  private fileStarted(params: Params) {
    const { guid, frameId } = params
    const file: File = { room: null, name: path.basename(params.suggestedFilename || 'download'), frameId, news: [['Browser.downloadWillBegin', params]] }
    this.files.set(guid, file)
    const known = this.owners.get(frameId) ?? this.frames.get(frameId)
    if (known) return this.settle(file, known)
    // 틀이 생긴 소식보다 먼저 왔을 수 있다. 크롬에 묻고, 그래도 모르면 소식(addFrame)을 잠깐 더 기다린다
    const late = new Promise<null>((resolve) => {
      setTimeout(() => {
        this.settle(file, null)
        resolve(null)
      }, FRAME_WAIT_MS).unref()
    })
    void this.frameOwner(file, late).then(
      (room) => room && this.settle(file, room),
      () => {},
    )
  }

  /** 크롬에 물어 틀이 들어 있는 탭의 주인을 찾는다. 멈춘 탭은 답이 없으므로 늦으면(late) 붙은 것을 떼고 그만둔다 */
  private async frameOwner(file: File, late: Promise<null>): Promise<Room | null> {
    const { frameId } = file
    const { targetInfos = [] } = await this.call('Target.getTargets')
    const infos = new Map<string, Params>(targetInfos.map((i: Params) => [i.targetId, i]))
    const ownerOfTarget = (id: string): Room | null => {
      const seen = new Set<string>()
      for (let at: string | undefined = id; at && !seen.has(at); at = infos.get(at)?.parentId ?? infos.get(at)?.parentFrameId) {
        seen.add(at)
        const room = this.owners.get(at) ?? this.frames.get(at)
        if (room) return room
      }
      return null
    }
    const direct = ownerOfTarget(frameId)
    if (direct) return direct
    if (!file.news) return null
    const has = (tree: Params | undefined): boolean => !!tree && (tree.frame.id === frameId || (tree.childFrames ?? []).some(has))
    const looks = [...infos.values()]
      .filter((i) => i.type === 'page' || i.type === 'iframe')
      .map(async ({ targetId }) => {
        const { sessionId } = await this.call('Target.attachToTarget', { targetId, flatten: true })
        try {
          // 붙는 사이 주인이 정해졌거나 늦었다
          if (!file.news) return null
          const tree = await Promise.race([this.call('Page.getFrameTree', {}, sessionId), late])
          return has(tree?.frameTree) ? { room: ownerOfTarget(targetId) } : null
        } finally {
          this.detach(sessionId)
        }
      })
    const found = (await Promise.all(looks.map((l) => l.catch(() => null)))).find((f) => f)
    if (found) return found.room
    // 틀은 이미 사라졌지만 처음부터 혼자 썼다면 그 브라우저 것이다
    const isAlone = this.rooms.size === 1 && !this.hasLeft && [...this.live].every((id) => this.owners.get(id))
    return isAlone ? [...this.rooms][0] : null
  }

  /** 파일의 주인이 정해졌다 (null: 끝내 모른다). 미뤄 둔 소식을 이어서 처리한다 */
  private settle(file: File, room: Room | null) {
    const { news } = file
    if (!news) return
    file.room = room
    file.news = null
    for (const [method, params] of news) {
      if (method === 'Browser.downloadProgress') this.fileMoved(params)
      else this.tellFile(room, method, params)
    }
  }

  private fileMoved(params: Params) {
    const file = this.files.get(params.guid)
    if (!file) return
    if (file.news) return void file.news.push(['Browser.downloadProgress', params])
    let filePath: string | undefined
    if (params.state === 'completed') {
      const room = file.room && this.rooms.has(file.room) ? file.room : null
      const to = room?.download
      const caught = path.join(this.o.downloads, params.guid)
      const isCaught = fs.existsSync(caught)
      const from: string | undefined = isCaught ? caught : params.filePath
      // 주인을 모르거나 받는 사이 주인이 떠난 파일은 대표의 내려받기 폴더에 섞지 않고 앱 폴더에 제 이름으로 남겨 둔다
      const dir = room ? (to?.dir ?? this.o.userDownloads) : path.join(this.o.downloads, UNKNOWN_FOLDER)
      // 크롬이 평소 자리에 받은 산 브라우저의 파일은 그대로 둔다
      filePath = from && (isCaught || !room) ? moveFile(from, dir, to && !to.isNamed ? params.guid : file.name) : from
    }
    const { filePath: _from, ...rest } = params
    this.tellFile(file.room, 'Browser.downloadProgress', { ...rest, ...(filePath ? { filePath } : {}) })
    if (params.state === 'inProgress') return
    this.files.delete(params.guid)
    if (!this.isGone) this.catchFiles()
  }

  private tellFile(room: Room | null, method: string, params: Params) {
    if (room?.download?.hasEvents && this.rooms.has(room)) room.deliver({ method, params, ...(room.download.root ? { sessionId: room.download.root } : {}) })
  }
}

/** 이름이 겹치면 번호를 붙여 옮긴다. 옮긴 자리를 돌려주고, 못 옮기면 원래 자리에 둔다 */
function moveFile(from: string, dir: string, name: string): string {
  const { name: base, ext } = path.parse(name)
  for (let i = 0; i < 1000; i++) {
    const to = path.join(dir, i ? `${base} (${i})${ext}` : name)
    try {
      fs.mkdirSync(dir, { recursive: true })
      // 같은 이름을 덮지 않는다. 다른 디스크로도 옮길 수 있게 복사한 뒤 지운다
      fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL)
      fs.rmSync(from, { force: true })
      return to
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') return from
    }
  }
  return from
}

interface Open {
  share: ChromeShare
  chrome: Chrome
  isHeadless: boolean
  exits: Set<() => void>
}

export interface SharedChrome extends Chrome {
  /** 이미 켜져 있던 크롬에 들어가면 부탁한 것과 다를 수 있다 */
  isHeadless: boolean
}

interface JoinOptions {
  launch: (on: { onMessage: (msg: CdpMsg) => void; onExit: () => void }) => Chrome
  onMessage: (msg: CdpMsg) => void
  onExit: () => void
  /** 이미 alone 안이라 줄을 서지 않는다 */
  isInLine?: boolean
}

/** 로그인 폴더마다 크롬 하나. 처음 들어오는 브라우저가 켜고, 마지막 브라우저가 떠나면 끈다 */
export class SharedChromes {
  private open = new Map<string, Open>()
  /** 켜기·들어오기·떠나기는 폴더마다 하나씩 */
  private work = new Map<string, Promise<unknown>>()

  private queue<T>(profile: string, run: () => Promise<T>): Promise<T> {
    const next = (this.work.get(profile) ?? Promise.resolve()).then(run, run)
    this.work.set(profile, next.catch(() => {}))
    return next
  }

  /** 끝날 때까지 이 폴더의 켜기·떠나기를 모두 세워 둔다. 안에서 부르는 join·close에는 isInLine을 준다 */
  alone<T>(profile: string, run: () => Promise<T>): Promise<T> {
    return this.queue(profile, run)
  }

  join(profile: string, isHeadless: boolean, o: JoinOptions): Promise<SharedChrome> {
    const inTurn = <T>(run: () => Promise<T>, isInLine?: boolean) => (isInLine ? run() : this.queue(profile, run))
    return inTurn(async () => {
      const now = this.open.get(profile) ?? this.start(profile, isHeadless, o.launch)
      let link: RoomLink
      try {
        link = await now.share.join(o.onMessage)
      } catch (e) {
        if (!now.share.size && this.open.get(profile) === now) await now.chrome.close()
        throw e
      }
      let isLeft = false
      const exit = () => {
        if (isLeft) return
        isLeft = true
        now.exits.delete(exit)
        o.onExit()
      }
      now.exits.add(exit)
      return {
        isHeadless: now.isHeadless,
        send: link.send,
        drop: () => now.chrome.drop(),
        close: (isInLine) =>
          inTurn(async () => {
            if (isLeft) return
            if (now.share.size > 1) await link.leave()
            else await now.chrome.close()
            exit()
          }, isInLine),
      }
    }, o.isInLine)
  }

  private start(profile: string, isHeadless: boolean, launch: JoinOptions['launch']): Open {
    const share: ChromeShare = new ChromeShare((msg) => chrome.send(msg), {
      isHeadless,
      downloads: path.join(path.dirname(profile), 'downloads'),
      userDownloads: path.join(os.homedir(), 'Downloads'),
    })
    const chrome: Chrome = launch({
      onMessage: (msg) => share.receive(msg),
      onExit: () => {
        if (this.open.get(profile) === now) this.open.delete(profile)
        share.dispose()
        for (const exit of [...now.exits]) exit()
      },
    })
    const now: Open = { share, chrome, isHeadless, exits: new Set() }
    this.open.set(profile, now)
    return now
  }
}
