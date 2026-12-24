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
  'Browser.grantPermissions',
  'Browser.resetPermissions',
  'Browser.setPermission',
])
const isWhole = (method: string) => /^(Target|Browser|Tracing|SystemInfo)\./.test(method)

/** 직원·대표의 새 탭 명령에 답이 오기를 기다리는 최대 시간 */
const CREATE_WAIT_MS = 3000

interface Room {
  deliver: (msg: CdpMsg) => void
  /** 크롬 전체에 붙은 세션 */
  roots: Set<string>
  sessions: Set<string>
  /** 이 브라우저가 알게 된 창·틀 번호 */
  windows: Set<number>
  frames: Set<string>
  /** 내려받은 파일을 받을 곳. 정하지 않았으면 이 PC의 내려받기 폴더 */
  download: { root: string; dir: string; isNamed: boolean; hasEvents: boolean } | null
}

interface Call {
  room: Room | null
  id: number
  method: string
  /** 앱이 이 브라우저 몫으로 여는 새 탭 */
  owner?: Room
  resolve?: (result: Params) => void
  reject?: (e: Error) => void
}

/** 브라우저 하나가 크롬에 말하는 곳 */
export interface RoomLink {
  send(msg: CdpMsg): void
  /** 이 브라우저의 탭만 모두 닫고 떠난다 */
  leave(): Promise<void>
}

export class ChromeShare {
  private readonly write: (msg: CdpMsg) => void
  private readonly o: { isHeadless: boolean; downloads: string; userDownloads: string }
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
  private files = new Map<string, { room: Room | null; name: string }>()
  private isCatching = false
  private isGone = false
  private started: Promise<unknown> | null = null

  constructor(write: (msg: CdpMsg) => void, o: { isHeadless: boolean; downloads: string; userDownloads: string }) {
    this.write = write
    this.o = o
  }

  get size() {
    return this.rooms.size
  }

  async join(deliver: (msg: CdpMsg) => void): Promise<RoomLink> {
    const room: Room = { deliver, roots: new Set(), sessions: new Set(), windows: new Set(), frames: new Set(), download: null }
    this.rooms.add(room)
    try {
      // 처음 켤 때 열리는 빈 탭은 처음 들어온 브라우저 것이다 (ownerOf)
      if (!this.started) await (this.started = this.call('Target.setDiscoverTargets', { discover: true }))
      else await this.create(room, 'about:blank')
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
    if (this.held) return void this.held.push(msg)
    this.route(msg)
  }

  /** 크롬이 꺼졌다 */
  dispose() {
    this.isGone = true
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
      this.calls.set(id, { room: null, id, method, owner, resolve, reject })
      this.write({ id, method, params, ...(sessionId ? { sessionId } : {}) })
    })
  }

  private tell(method: string, params: Params, sessionId?: string) {
    this.call(method, params, sessionId).catch(() => {})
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
    const n = ++this.nextId
    this.calls.set(n, { room, id, method })
    this.write({ ...msg, id: n, ...(params ? { params } : {}) })
  }

  /** 막아야 하면 그 까닭 */
  private refusal(room: Room, { method = '', params = {}, sessionId }: CdpMsg): string | null {
    if (sessionId && !room.sessions.has(sessionId)) return 'Session with given id not found.'
    const isRoot = !sessionId || room.roots.has(sessionId)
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
      room.frames.add(info.targetId)
    } else if (method === 'Target.detachedFromTarget') {
      if (!room.sessions.delete(params.sessionId)) return
      this.roomOf.delete(params.sessionId)
    } else if (method.startsWith('Target.')) {
      if (info ? !this.isMine(room, info) : this.owners.get(params.targetId) !== room) return
    } else if (method === 'Page.frameAttached') room.frames.add(params.frameId)
    else if (method === 'Page.frameNavigated') room.frames.add(params.frame.id)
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

  /** 새로 나타난 탭의 주인: 연 탭의 주인 → 새 탭을 시킨 브라우저 → 같은 창에 있는 탭의 주인(바깥 창에서 대표가 ⌘T) → 혼자 쓰는 중이면 그 브라우저 */
  private async ownerOf({ targetId, openerId }: Params): Promise<Room | null> {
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
    return this.rooms.size === 1 ? [...this.rooms][0] : null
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
    const isNeeded = [...this.rooms].some((r) => r.download)
    if (isNeeded === this.isCatching) return
    this.isCatching = isNeeded
    if (isNeeded) fs.mkdirSync(this.o.downloads, { recursive: true })
    this.tell('Browser.setDownloadBehavior', isNeeded ? { behavior: 'allowAndName', downloadPath: this.o.downloads, eventsEnabled: true } : { behavior: 'default' })
  }

  private fileStarted(params: Params) {
    const room = this.owners.get(params.frameId) ?? [...this.rooms].find((r) => r.frames.has(params.frameId)) ?? null
    this.files.set(params.guid, { room, name: path.basename(params.suggestedFilename || 'download') })
    this.tellFile(room, 'Browser.downloadWillBegin', params)
  }

  private fileMoved(params: Params) {
    const file = this.files.get(params.guid)
    if (!file) return
    let filePath: string | undefined
    if (params.state === 'completed') {
      const to = file.room && this.rooms.has(file.room) ? file.room.download : null
      filePath = moveFile(path.join(this.o.downloads, params.guid), to?.dir ?? this.o.userDownloads, to && !to.isNamed ? params.guid : file.name)
    }
    if (params.state !== 'inProgress') this.files.delete(params.guid)
    const { filePath: _from, ...rest } = params
    this.tellFile(file.room, 'Browser.downloadProgress', { ...rest, ...(filePath ? { filePath } : {}) })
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

  join(profile: string, isHeadless: boolean, o: { launch: (on: { onMessage: (msg: CdpMsg) => void; onExit: () => void }) => Chrome; onMessage: (msg: CdpMsg) => void; onExit: () => void }): Promise<SharedChrome> {
    return this.queue(profile, async () => {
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
        close: () =>
          this.queue(profile, async () => {
            if (isLeft) return
            if (now.share.size > 1) await link.leave()
            else await now.chrome.close()
            exit()
          }),
      }
    })
  }

  private start(profile: string, isHeadless: boolean, launch: Parameters<SharedChromes['join']>[2]['launch']): Open {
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
