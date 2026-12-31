import crypto from 'node:crypto'
import { keepCookieCopy } from './cookieCopy.ts'
import type { BrowserDevice, BrowserDialog, BrowserElement, BrowserFrame, BrowserInput, BrowserLook, BrowserMoved, BrowserNav, BrowserOpened, BrowserPageEntry, BrowserSelect, BrowserTab, BrowserTabAction, BrowserTyping, BrowserViewState, PaneSize } from '../../shared/browserView.ts'
import { isRoomBrowser, nextZoom, ownDevice, PC_VIEWER, toWebUrl, type RoomScreenPage } from '../../shared/browserView.ts'
import { findChrome, launchChrome, type Chrome } from './chrome.ts'
import { elementScript, readElement } from './element.ts'
import { CdpMux, type CdpMsg, type MuxHandle } from './mux.ts'
import { GUARD_SCRIPT, readGuard, TYPING_SCRIPT, type Guard } from './focus.ts'
import { OutsideWatch } from './outsideWatch.ts'
import { fixedSize, pageFit, pageMetrics } from './pageFit.ts'
import { pageInfo, readPage, roomScreenScript, type MaskBox, type PageRead } from './roomScreen.ts'
import { RoomTurn, type Wait } from './roomTurn.ts'
import { isSharedProfile, SharedChromes } from './share.ts'
import { readTouch, watchCommands, type Touch } from './touchWatch.ts'
import { createWsGate, type WsGate, type WsPeer } from './wsGate.ts'

// 단체방마다 하나씩 방 브라우저도 둔다: 보낸 말에 그 화면을 함께 싣고(capture), 그 말로 일하는 직원들이 차례대로 조작한다 (roomTurn.ts).
// 직원 도구는 늘 자기 열쇠로 들어오고, 방 브라우저를 쓰는 일이면 문(open)에서 방 크롬에 붙인다. 차례를 쥔 한 명만 붙는다
// 직원마다 크롬 하나: 직원 도구(Playwright MCP)와 앱의 오른쪽 칸이 같은 크롬을 본다. 공용 로그인이면 크롬 하나를 창으로 나눠 쓴다 (share.ts)
// 중계 그림은 받는 대로 화면에 넘기고 파일·기록에 남기지 않는다. 보는 곳(이 PC 창·휴대폰)은 여럿일 수 있고, 조작은 한 곳에서만 한다

/** 직원 도구가 떨어지고 아무도 안 보면 이만큼 뒤에 크롬을 끈다 */
const IDLE_CLOSE_MS = 3 * 60_000
/** 대표가 마지막으로 만진 브라우저는 칸을 닫아도 탭이 남아 있게 더 오래 둔다 */
const USER_IDLE_CLOSE_MS = 30 * 60_000
/** 대표가 마지막으로 만진 뒤 이만큼 지나면 직원 도구가 저절로 이어진다 */
export const USER_HOLD_MS = 5000
/** 빈 로그인·결제 칸에 커서가 있으면 곧 쓸 것으로 보고 여기까지 더 기다린다. 페이지가 저절로 커서를 둔 것일 수도 있어 끝없이 기다리지는 않는다 */
const EMPTY_HOLD_MS = 60_000
/** 페이지에 커서 자리를 묻고 기다리는 시간 */
const GUARD_WAIT_MS = 2000
/** 휴대폰에서 만지기 시작하면 휴대폰 너비로 다시 배치한다 — 누르던 것이 끝난 뒤에 해야 자리가 어긋나지 않는다 */
const REFIT_MS = 300
const JPEG_QUALITY = 72
/** 누른 결과(칸에 커서가 들어감)가 페이지에 반영될 시간 */
const SETTLE_MS = 120
/** 다른 브라우저로 옮길 직원 도구가 끊긴 것을 알아차릴 시간 */
const SWAP_MS = 200
/** 함께 보낼 화면을 기다리는 시간 (그림 한 장·읽기 전체) */
const SHOT_WAIT_MS = 1500
const CAPTURE_MAX_MS = 5000
/** 커서가 있는 칸이 지금 화면 안에 보이나 */
const FIELD_SEEN = `(() => { const el = document.activeElement; const r = el && el !== document.body && el.getBoundingClientRect(); return !!r && r.bottom > 0 && r.top < innerHeight })()`

export interface BrowserLiveHooks {
  changed(states: BrowserViewState[]): void
  frame(frame: BrowserFrame): void
  /** viewer: 지금 조작하는 기기 */
  select(select: BrowserSelect, viewer: string): void
  /** 그림에서 입력칸 자리를 가리고 직원에게 보낼 크기로 만든다. 못 하면 null */
  mask(jpeg: Buffer, boxes: MaskBox[]): Buffer | null
  /** 대표가 직접 열 때 쓸 로그인 폴더. 다른 직원이 앱 밖 크롬으로 쓰는 중이면 null */
  claimProfile(staffId: string): string | null
  /** 이 직원이 지금 일하는 중인가 (없으면 그렇다고 본다) */
  isWorking?(staffId: string): boolean
  /** 이 직원이 지금 하는 일이 쓰는 방 브라우저. 없으면 null */
  roomOf(staffId: string): string | null
  /** 방 브라우저가 닫혔다 */
  roomClosed(id: string): void
  /** 이 직원이 기다리는 브라우저 결재: 로그인·결제 칸 / 그 밖 / 없음 */
  askOf(staffId: string): 'secret' | 'ask' | null
  /** 대표가 '다 했어요'를 눌렀다: 그때 화면에 보이던 결재 한 건만 거둔다. 이미 끝났거나 이 직원 것이 아니면 false */
  given(staffId: string, askId: string): boolean
  pickFiles(isMultiple: boolean, viewer: string): Promise<string[]>
  /** 대표가 조작 중이라 막힌 직원 도구가 받는 말 */
  lockedMessage(): string
  /** 대표가 바꾼 새 화면을 아직 보지 않아 막힌 직원 도구가 받는 말 */
  changedMessage(): string
}

/** 방 브라우저가 지금 보여 주는 것 */
export interface RoomCapture {
  page: RoomScreenPage
  text: string
  /** 입력칸을 가린 JPEG. 그림을 못 받았으면 null */
  shot: Buffer | null
}

/** 앱이 붙여 둔 직원 도구 */
interface Seat {
  /** 바로 뗀다 — 소켓이 닫히기 전에 온 명령도 더는 듣지 않는다 */
  cut(): void
}

/** 직원이 화면을 보기 시작한 때. 다 볼 때까지 화면이 그대로였을 때만 본 것으로 친다 */
export interface Glance {
  /** 그 뒤로 화면이 바뀌지 않았고 아직 이 직원이 쓸 수 있나 */
  isCurrent(): boolean
  /** 보기에 성공했다 */
  saw(): void
}

/** Input.dispatch* 의 마우스 이름 */
const MOUSE_TYPE = { move: 'mouseMoved', down: 'mousePressed', up: 'mouseReleased' } as const

class StaffBrowser {
  readonly staffId: string
  readonly token = crypto.randomBytes(24).toString('base64url')
  profile = ''
  chrome: Chrome | null = null
  mux: CdpMux | null = null
  seat: Seat | null = null
  /** 방 브라우저의 차례. 직원 브라우저면 null */
  turn: RoomTurn | null = null
  /** 방 브라우저를 대표가 열어 둔 동안. 닫으면 직원이 못 쓰고 화면도 함께 가지 않는다 (직원 브라우저는 늘 true) */
  isOpen: boolean
  view: MuxHandle | null = null
  owner: BrowserViewState['owner'] = 'staff'
  /** 마지막으로 조작한 기기. 직원에게 넘어간 뒤에도 남아 화면 크기가 오락가락하지 않는다 */
  controller: string | null = null
  /** 시간이 지나도 저절로 넘기지 않는다 (예전 휴대폰 앱의 '내가 조작') */
  isPinned = false
  /** 바깥 창에서 만지는지 들을 수 없는 탭이 있다 — 들리거나 '다 했어요'를 누를 때까지 넘기지 않는다 */
  isDeaf = false
  /** 대표가 마지막으로 만진 때 */
  touchedAt = 0
  holdTimer: NodeJS.Timeout | null = null
  refitTimer: NodeJS.Timeout | null = null
  /** 직원 도구보다 대표가 나중에 만졌다 */
  isUsers = false
  /** 직원 도구가 붙은 적이 있다 — 옛 화면을 보고 정한 조작이 남아 있을 수 있다 */
  isUsed = false
  /** 대표가 페이지를 바꾼 뒤 직원이 아직 새 화면을 보지 않았다 — 볼 때까지 조작을 막는다 (방 브라우저는 turn이 안다) */
  isStale = false
  /** 화면이 바뀔 때마다 1씩 */
  changes = 0
  /** 이번에 내려 보기만 했다 — 칸을 쓴 적이 없으니 지킬 것도 없다 */
  isViewOnly = true
  /** 대표가 지금 페이지를 누르거나 썼다. 아니면 칸에 든 것은 크롬이 저절로 채운 것이다 */
  isActed = false
  /** 대표가 이번에 글을 썼다 */
  isTyped = false
  /** 내용이 있는 로그인·결제 칸에 대표의 커서가 있다 — 벗어나거나 '다 했어요'를 누를 때까지 넘기지 않는다 */
  isGuarded = false
  /** 바깥 창에서 만지는지 듣는 세션 → 탭, 틀이면 그 틀이 든 페이지의 세션(페이지면 자기), 듣기 준비가 끝났는지 */
  watched = new Map<string, { tabId: string; root: string; isReady: boolean }>()
  /** 앱이 끄는 중 */
  closing: Promise<void> | null = null
  /** 앱이 끈 횟수 — 켜는 도중 꺼졌을 때 크롬이 스스로 꺼진 것인지 가린다 */
  shuts = 0
  /** 방·직원을 지웠거나 앱을 끈다. 켜는 중이었어도 크롬을 남기지 않는다 */
  isRemoved = false
  /** 바깥 창의 주소·탭을 누가 바꿨는지. 앱 안 화면이면 null */
  outside: OutsideWatch | null = null
  /** 대표가 파일을 고르는 중 */
  isPicking = false
  place: BrowserViewState['place'] = 'inside'
  tabs: BrowserTab[] = []
  activeId: string | null = null
  dialog: BrowserDialog | null = null
  /** 대표가 고른 화면 배율·크기 (크롬을 새로 켜면 처음으로) */
  zoom = 1
  device: BrowserDevice | null = null
  /** 중계하는 탭의 세션 */
  page: string | null = null
  /** 탭에 붙는 일 (마지막 것) */
  showing: Promise<void> = Promise.resolve()
  frameSize = { width: 0, height: 0 }
  selectNode: string | null = null
  isStarting = false
  /** 켜기·끄기·옮기기는 한 번에 하나씩 */
  work: Promise<unknown> = Promise.resolve()
  /** 누르기·글자는 온 순서대로 */
  inputs: Promise<unknown> = Promise.resolve()
  waiters = new Set<() => void>()
  /** 앱 화면이 보내고 답을 기다리는 명령 */
  calls = new Map<number, (msg: CdpMsg) => void>()
  idleTimer: NodeJS.Timeout | null = null
  /** 함께 보낼 그림을 기다리는 곳 */
  shotWaiters = new Set<(jpeg: string | null) => void>()
  /** 화면 읽기는 보낸 순서대로 */
  captures: Promise<unknown> = Promise.resolve()

  constructor(staffId: string) {
    this.staffId = staffId
    this.isOpen = !isRoomBrowser(staffId)
  }

  get isRoom() {
    return isRoomBrowser(this.staffId)
  }
}

export class BrowserLive {
  private readonly hooks: BrowserLiveHooks
  private readonly exe: () => string | null
  private readonly gate: WsGate
  private readonly shared = new SharedChromes()
  private browsers = new Map<string, StaffBrowser>()
  /** 보는 곳마다 지금 보는 직원과 칸 크기 */
  private viewers = new Map<string, { staffId: string; size: PaneSize }>()
  /** 쓰던 방 브라우저가 닫힌 것을 아직 모르는 직원 */
  private evicted = new Set<string>()

  private readonly holdMs: number

  constructor(hooks: BrowserLiveHooks, exe: () => string | null = () => findChrome(), holdMs = USER_HOLD_MS) {
    this.hooks = hooks
    this.exe = exe
    this.holdMs = holdMs
    this.gate = createWsGate((token) => this.open(token))
  }

  /** 앱이 띄운 크롬에 직원 도구를 붙일 수 있나 (endpoint가 주소를 준다) */
  canAttach(): boolean {
    return this.exe() !== null && this.gate.url('') !== null
  }

  /** 공용 로그인 폴더로 켜 둔 크롬이 있나 */
  isSharedOpen(): boolean {
    return [...this.browsers.values()].some((b) => (b.chrome || b.isStarting) && isSharedProfile(b.profile))
  }

  /** 직원 도구가 붙을 주소. 크롬이 없거나 문이 안 열렸으면 null (예전처럼 도구가 바깥 창을 띄운다). 크롬은 처음 붙을 때 켠다 */
  endpoint(staffId: string, profile: string): string | null {
    if (!this.exe()) return null
    const b = this.browsers.get(staffId) ?? this.create(staffId)
    const url = this.gate.url(b.token)
    if (!url) return null
    // 공용 로그인을 켜고 끄면 폴더가 바뀐다 — 켜져 있던 크롬은 옛 폴더를 쓰므로 끈다
    if (b.profile && b.profile !== profile) void this.stop(b)
    b.profile = profile
    return url
  }

  states(): BrowserViewState[] {
    return [...this.browsers.values()].filter((b) => b.chrome || b.isStarting).map((b) => ({ staffId: b.staffId, status: b.isStarting ? 'starting' : 'live', place: b.place, owner: b.owner, controller: b.controller, isPinned: b.isPinned || b.isDeaf, isGuarded: b.isGuarded, tabs: b.tabs, activeId: b.activeId, dialog: b.dialog, zoom: b.zoom, device: b.device, isOpen: b.isOpen, turn: b.turn?.holder ?? null, waiting: b.turn?.waiting ?? (b.waiters.size ? [b.staffId] : []) }))
  }

  isUserControlling(staffId?: string): boolean {
    return staffId ? this.browsers.get(staffId)?.owner === 'user' : [...this.browsers.values()].some((b) => b.owner === 'user')
  }

  /** 대표가 쓰던 화면을 아직 보고 있나 — 공용 로그인을 다른 직원에게 넘기느라 끄지 않는다 */
  isInUse(staffId: string): boolean {
    const b = this.browsers.get(staffId)
    return !!b && this.isHeldByUser(b)
  }

  private isHeldByUser = (b: StaffBrowser) => b.owner === 'user' || (b.isUsers && this.isWatched(b))

  isRoomOpen(id: string): boolean {
    const b = this.browsers.get(id)
    return !!b?.isRoom && b.isOpen
  }

  /** 이 직원의 지금 일이 쓰는, 열려 있는 방 브라우저 */
  private roomFor(staffId: string) {
    const b = this.browsers.get(this.hooks.roomOf(staffId) ?? '')
    return b?.turn && b.isOpen ? { b, turn: b.turn } : null
  }

  /** 이 직원의 브라우저 도구가 waitTurn을 거쳐야 하나 */
  needsTurn(staffId: string): boolean {
    if (this.evicted.has(staffId)) return true
    const room = this.roomFor(staffId)
    if (!room) return this.isUserControlling(staffId) || !!this.browsers.get(staffId)?.isStale
    return room.turn.needs(staffId) || !!this.browsers.get(staffId)?.seat
  }

  /** 이 직원이 지금 누구를 기다리게 되나 */
  blockedBy(staffId: string): 'user' | { staffId: string } | null {
    const room = this.roomFor(staffId)
    if (room ? room.b.owner === 'user' : this.isUserControlling(staffId)) return 'user'
    const holder = room?.turn.holder ?? room?.turn.waiting[0]
    return holder && holder !== staffId ? { staffId: holder } : null
  }

  /** 직원 차례가 올 때까지 기다린다 */
  async waitTurn(staffId: string, signal: AbortSignal): Promise<Wait> {
    const swapped = () => new Promise((done) => setTimeout(done, SWAP_MS))
    if (this.evicted.delete(staffId)) {
      await swapped()
      return 'closed'
    }
    const room = this.roomFor(staffId)
    if (!room) return this.waitUser(staffId, signal)
    const r = await room.turn.wait(staffId, signal)
    const own = this.browsers.get(staffId)
    if ((r === 'free' || r === 'turn') && own?.seat) {
      // 자기 브라우저에 붙어 있던 도구를 떼면 다음 호출 때 문에서 방 브라우저로 붙는다
      this.unseat(own)
      await swapped()
    }
    return r
  }

  /** 방 브라우저 차례만 놓는다 (다른 직원에게 맡기고 기다릴 때) */
  yieldTurn(staffId: string) {
    for (const b of this.browsers.values()) b.turn?.release(staffId)
  }

  /** 답변이 끝났거나 멈췄다 */
  leaveRooms(staffId: string) {
    this.evicted.delete(staffId)
    for (const b of this.browsers.values()) b.turn?.leave(staffId)
  }

  /** 대표가 자기 브라우저를 조작하는 동안 기다린다. waited면 그사이 화면을 바꿨을 수 있다 */
  private waitUser(staffId: string, signal: AbortSignal): Promise<Wait> {
    const b = this.browsers.get(staffId)
    // 기다렸다는 것만으로 새 화면을 본 것은 아니다 — 보기에 성공할 때까지 'waited' (glance)
    const seen = (): Wait => (b?.isStale ? 'waited' : 'free')
    if (b?.owner !== 'user') return Promise.resolve(seen())
    return new Promise((resolve) => {
      const done = (r: Wait) => {
        b.waiters.delete(free)
        signal.removeEventListener('abort', cancel)
        resolve(r)
        this.changed()
      }
      const free = () => done(seen())
      const cancel = () => done('cancelled')
      if (signal.aborted) return resolve('cancelled')
      b.waiters.add(free)
      signal.addEventListener('abort', cancel)
      this.changed()
    })
  }

  /** 직원이 지금 쓰는 브라우저 화면을 보기 시작했다. 브라우저가 없으면 null */
  glance(staffId: string): Glance | null {
    const now = () => this.roomFor(staffId)?.b ?? this.browsers.get(staffId)
    const count = (b: StaffBrowser) => b.turn?.changes ?? b.changes
    const b = now()
    if (!b) return null
    const changes = count(b)
    const isCurrent = () => now() === b && count(b) === changes && (!b.turn || b.turn.holder === staffId)
    return {
      isCurrent,
      saw: () => {
        if (!isCurrent()) return
        if (b.turn) b.turn.saw(staffId)
        else b.isStale = false
        if (b.mux) b.mux.staleMessage = null
      },
    }
  }

  /** 대표가 화면을 바꿨다 */
  private userChanged(b: StaffBrowser) {
    b.changes++
    if (b.turn) b.turn.userChanged()
    else if (b.isUsed) b.isStale = true
  }

  /** 대표가 직접 연다. 꺼져 있으면 켜서 대표가 먼저 쓰고, 이미 켜져 있으면 직원이 하던 일을 끊지 않는다 */
  async start(staffId: string, viewer = PC_VIEWER): Promise<BrowserOpened> {
    if (!this.exe()) return 'noChrome'
    try {
      const b = this.browsers.get(staffId) ?? this.create(staffId)
      // 켜지거나 꺼지는 중이면 끝난 뒤에 본다. 다른 브라우저를 옮기느라 끄는 것은 이 줄(work)에 서지 않는다
      await b.work
      await b.closing
      // 열려 있는 방 브라우저를 다른 화면에서 다시 열어도 직원의 차례를 끊지 않는다
      if (b.chrome && b.isOpen) {
        await this.fillTab(b)
        return 'ok'
      }
      const profile = this.hooks.claimProfile(staffId)
      if (!profile || this.isProfileHeld(b, profile)) return 'busy'
      if (b.chrome && b.profile !== profile) await this.queue(b, () => this.stop(b))
      b.profile = profile
      await this.turnOn(b)
      if (b.chrome) b.isOpen = true
      this.hold(b, viewer)
      await this.fillTab(b)
      return b.chrome ? 'ok' : 'failed'
    } catch {
      return 'failed'
    }
  }

  /** 화면 배율·크기 */
  look(staffId: string, look: BrowserLook, viewer = PC_VIEWER) {
    const b = this.use(staffId, viewer)
    if (!b) return
    if (look.set === 'zoom') b.zoom = nextZoom(b.zoom, look.to)
    else b.device = look.to === ownDevice(viewer) ? null : look.to
    this.startCast(b)
    this.changed()
  }

  /**
   * 대표가 만졌다: 직원 도구를 잠깐 세우고, 손을 떼면 저절로 이어지게 한다 (settle). 다른 기기가 쓰던 것이면 넘겨받는다.
   * isChange: 화면이 바뀔 수 있는 조작인가 — 내려 보기만 했으면 직원이 하던 일을 그대로 잇는다
   */
  private hold(b: StaffBrowser, viewer: string, isChange = true) {
    // 꺼지는 중인 것을 쥐면 꺼진 뒤에도 직원이 막힌다 (옮기는 중이면 다시 켜진다)
    if (!b.chrome || !b.isOpen || (b.closing && !b.isStarting)) return
    const isFromStaff = b.owner === 'staff'
    const isMoved = b.controller !== viewer
    b.owner = 'user'
    b.controller = viewer
    b.isUsers = true
    if (isChange) {
      b.isViewOnly = false
      this.userChanged(b)
    }
    if (isMoved) {
      b.selectNode = null
      b.isPinned = false
    }
    if (isFromStaff) {
      b.mux?.setLocked(true)
      b.turn?.pause()
      this.interceptFiles(b)
    }
    this.touch(b)
    if (isMoved) this.refit(b)
    if (isFromStaff || isMoved) this.changed()
  }

  /** 지금부터 다시 센다 */
  private touch(b: StaffBrowser) {
    b.touchedAt = Date.now()
    if (b.refitTimer) b.refitTimer.refresh()
    this.settleLater(b)
  }

  private settleLater(b: StaffBrowser) {
    if (b.holdTimer) clearTimeout(b.holdTimer)
    b.holdTimer = b.isPinned ? null : setTimeout(() => void this.settle(b), this.holdMs)
    b.holdTimer?.unref()
  }

  /** 손을 뗀 지 꽤 됐다: 아직 쓰는 중으로 보이면 더 기다리고, 아니면 직원 도구를 풀어 준다 */
  private async settle(b: StaffBrowser) {
    if (b.owner !== 'user' || b.isPinned) return
    const { touchedAt } = b
    const who = this.actor(b)
    // 로그인·결제 칸을 대신 채우는 중: '다 했어요'를 누르거나 결재가 끝날 때까지. 멈춘 시간으로 짐작하지 않는다
    if (b.isStarting || b.isPicking || (who && this.hooks.askOf(who) === 'secret')) return this.settleLater(b)
    const guard = b.isViewOnly ? null : await this.guardOf(b)
    // 묻는 사이 다시 만졌으면 새로 센 쪽이 정한다
    if (b.owner !== 'user' || b.isPinned || b.touchedAt !== touchedAt) return
    const isShort = Date.now() - touchedAt < EMPTY_HOLD_MS
    // 계속 확인이 안 되면 대표가 '다 했어요'로 끝낼 수 있게 알린다
    const isGuarded = guard === 'filled' || (guard === 'unknown' && !isShort)
    const isDeaf = b.place === 'window' && !this.isListening(b)
    if (b.isGuarded !== isGuarded || b.isDeaf !== isDeaf) {
      b.isGuarded = isGuarded
      b.isDeaf = isDeaf
      this.changed()
    }
    if (isGuarded || isDeaf || guard === 'unknown' || (guard === 'empty' && isShort)) return this.settleLater(b)
    this.release(b)
  }

  /**
   * 대표가 로그인·결제 칸을 쓰는 중인가. 안을 볼 수 없는 틀은 이번에 글을 썼을 때만 그렇다고 본다.
   * 확인이 늦거나 실패하면 지키던 것은 그대로 지키고, 페이지를 만졌으면 확인될 때까지(unknown), 아니면 상한까지만 기다린다
   */
  private async guardOf(b: StaffBrowser): Promise<Guard | 'unknown'> {
    const isKept = b.isTyped || b.isGuarded
    // 알림 창이 떠 있으면 페이지가 답하지 못한다
    if (b.dialog) return isKept ? 'filled' : 'empty'
    if (!b.activeId) return null
    let timer: NodeJS.Timeout | undefined
    const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), GUARD_WAIT_MS)))
    const r = await Promise.race([this.page(b, 'Runtime.evaluate', { expression: GUARD_SCRIPT, returnByValue: true, timeout: 500 }), late]).finally(() => clearTimeout(timer))
    if (!r?.result || r.exceptionDetails || r.result.value === undefined) return isKept ? 'filled' : b.isActed ? 'unknown' : 'empty'
    const guard = readGuard(r.result.value)
    if (guard === 'hidden') return b.isTyped ? 'filled' : null
    // 크롬이 저절로 채운 칸에 손대지 않았으면 빈 칸처럼 상한까지만
    return guard === 'filled' && !b.isActed ? 'empty' : guard
  }

  /** 바깥 창의 페이지에서 누르기·글쓰기가 들렸다. 직원 도구가 한 것이 아니면 대표가 만진 것이다 */
  private touchedOutside(b: StaffBrowser, tabId: string, touch: Exclude<Touch, 'shown'>) {
    if (b.place !== 'window' || b.isStarting || !b.mux || (b.owner === 'staff' && b.mux.isStaffInput())) return
    // '다 했어요'까지 기다리는 중이면 이미 막혀 있다
    if (!b.isPinned) this.hold(b, PC_VIEWER)
    b.isActed = true
    if (touch === 'type') b.isTyped = true
    // 커서가 어느 칸에 있는지는 만진 탭에서 본다
    void this.show(b, tabId)
  }

  /** 바깥 창의 주소·탭이 바뀌었는데 직원이 한 것이 아니다 — 멈춰 세우지는 않고, 새 화면을 본 뒤에 이어 가게만 한다 */
  private changedOutside(b: StaffBrowser) {
    // 켜고 끄고 옮기는 동안의 탭 소식은 앱이 만든 것이다
    if (b.isStarting || !b.mux) return
    this.userChanged(b)
    if (b.isUsed) b.mux.staleMessage = this.hooks.changedMessage()
  }

  /** 바깥 창의 모든 탭·틀에서 만지는 것을 들을 수 있나. 하나라도 준비가 안 됐거나 실패했으면 false */
  private isListening(b: StaffBrowser) {
    const all = [...b.watched.values()]
    return all.every((w) => w.isReady) && b.tabs.every((t) => all.some((w) => w.tabId === t.id))
  }

  /** 바깥 창에서 로그인·결제 칸을 만났다 — 대표가 곧 만질 테니 묻는 순간 멈춘다. 그 결재가 끝나면 저절로 풀린다 */
  noteSecretAsk(staffId: string) {
    const b = this.roomFor(staffId)?.b ?? this.browsers.get(staffId)
    if (b?.place === 'window' && b.owner === 'staff') this.hold(b, PC_VIEWER, false)
  }

  /** '내가 조작' 버튼이 있던 예전 휴대폰 앱: '돌려주기'를 누를 때까지 쥔다 */
  take(staffId: string, viewer = PC_VIEWER) {
    const b = this.browsers.get(staffId)
    // 바깥 창은 PC 앞에서만 만질 수 있다
    if (b && (viewer === PC_VIEWER || b.place === 'inside')) this.pin(b, viewer)
  }

  private pin(b: StaffBrowser, viewer: string) {
    if (!b.chrome || !b.isOpen) return
    this.hold(b, viewer)
    b.isPinned = true
    this.settleLater(b)
    this.changed()
  }

  /** 지금 이 브라우저를 쓰는 직원 */
  private actor = (b: StaffBrowser) => (b.turn ? b.turn.holder : b.staffId)

  /**
   * '다 했어요': 직원이 바로 이어 간다. askId는 누른 때 화면에 보이던 결재 — 손대지 않고 눌러도(이미 로그인돼 있음) 그 한 건만 거두고 다시 보게 한다.
   * 이미 끝난 결재면 늦게 온 것이거나 두 번 누른 것이라 아무것도 하지 않는다. askId가 없으면(예전 휴대폰·연결 끊김) 조작만 놓고 결재는 그대로 둔다
   */
  give(staffId: string, askId?: string) {
    const b = this.browsers.get(staffId)
    if (!b) return
    if (askId !== undefined) {
      const who = this.actor(b)
      if (!who || !this.hooks.given(who, askId)) return
      this.userChanged(b)
    }
    if (b.owner === 'user') this.release(b)
  }

  private release(b: StaffBrowser) {
    this.letGo(b)
    b.mux?.setLocked(false)
    for (const free of [...b.waiters]) free()
    b.turn?.resume()
    this.scheduleIdle(b)
    this.changed()
  }

  /** 방 브라우저 닫기: 화면 전달·직원 조작이 모두 끝난다. 크롬은 잠시 두었다가 끈다 (다시 열면 그대로) */
  close(id: string) {
    const b = this.browsers.get(id)
    if (!b?.turn || !b.isOpen) return
    b.isOpen = false
    // 쓰던 직원은 다음에 도구를 부를 때 알려 준다
    for (const staffId of b.turn.close()) this.evicted.add(staffId)
    if (b.owner === 'user') this.letGo(b)
    b.mux?.setLocked(false)
    this.hooks.roomClosed(id)
    if (b.place === 'window') void this.queue(b, () => this.stop(b))
    else this.scheduleIdle(b)
    this.changed()
  }

  /** 대표가 조작을 놓는다 */
  private letGo(b: StaffBrowser) {
    b.owner = 'staff'
    b.isPinned = false
    b.isDeaf = false
    b.isGuarded = false
    b.isTyped = false
    b.isActed = false
    b.isViewOnly = true
    if (b.holdTimer) clearTimeout(b.holdTimer)
    b.holdTimer = null
    // 대표가 누른 채 멈춘 키·단추가 남지 않게 쌓인 누르기는 버린다
    b.inputs = Promise.resolve()
    this.interceptFiles(b)
    this.forgetGone(b)
  }

  /** 마지막으로 만진 기기가 더는 안 보면 잊는다 (방 브라우저는 휴대폰이 숨겨 두고 대화하는 동안에도 그 휴대폰 것이다 — PhoneRelay) */
  private forgetGone(b: StaffBrowser) {
    if (b.owner === 'staff' && !b.isRoom && this.viewers.get(b.controller ?? '')?.staffId !== b.staffId) b.controller = null
  }

  /** 이 보는 곳이 볼 화면을 정한다. 아무도 안 보는 화면은 중계를 멈춘다 */
  watch(staffId: string | null, size?: PaneSize, viewer = PC_VIEWER) {
    const leftId = this.viewers.get(viewer)?.staffId
    this.viewers.delete(viewer)
    if (staffId && size) this.viewers.set(viewer, { staffId, size })
    const left = leftId && leftId !== staffId ? this.browsers.get(leftId) : undefined
    if (left) this.forgetGone(left)
    if (left && this.isWatched(left)) this.startCast(left)
    else if (left) {
      this.stopCast(left)
      this.scheduleIdle(left)
    }
    const next = staffId ? this.browsers.get(staffId) : undefined
    // 새로 보러 온 곳도 바로 한 장 받게 다시 시작한다
    if (next) this.startCast(next)
  }

  async move(staffId: string, place: BrowserViewState['place']): Promise<BrowserMoved> {
    const b = this.browsers.get(staffId)
    if (!b?.chrome || b.place === place) return 'ok'
    if (this.sharers(b).some((x) => !this.isSpare(x))) return 'busy'
    // 옮기는 동안만 막는다. 꺼낸 창은 실제로 만질 때 다시 막힌다 (touchedOutside)
    if (place === 'window') this.hold(b, PC_VIEWER)
    await this.queue(b, () => {
      const { profile } = b
      if (!isSharedProfile(profile)) return this.reopen(b, place)
      // 다른 방 켜기와 겹칠 수 있다 — 아무도 드나들지 못하게 세운 뒤 다시 보고, 못 옮기면 아무 탭도 닫지 않는다
      return this.shared.alone(profile, async () => {
        const others = this.sharers(b)
        if (others.some((x) => !this.isSpare(x))) return void (b.owner === 'user' && this.touch(b))
        await Promise.all(others.map((x) => this.stop(x, true)))
        await this.reopen(b, place, true)
      })
    })
    return !b.chrome || b.place === place ? 'ok' : 'busy'
  }

  /** 공용 로그인 크롬을 함께 쓰는 다른 브라우저. 옮기려면 크롬을 다시 켜야 해서 이 화면들도 모두 꺼진다 */
  private sharers(b: StaffBrowser) {
    return isSharedProfile(b.profile) ? [...this.browsers.values()].filter((x) => x !== b && x.profile === b.profile && (x.chrome || x.isStarting)) : []
  }

  /** 크롬을 끄고 다른 자리에 다시 켜서 보던 탭을 연다 */
  private async reopen(b: StaffBrowser, place: BrowserViewState['place'], isInLine = false) {
    if (!b.chrome || !b.mux) return
    const urls = b.tabs.map((t) => t.url).filter((u) => /^https?:/.test(u))
    const activeUrl = b.tabs.find((t) => t.id === b.activeId)?.url
    // 창을 닫으면 사라지는 로그인 쿠키(만료 없는 것)만 메모리로 옮겨 싣는다. 나머지는 폴더에 남아 있다
    const { cookies } = (await b.mux.call('Storage.getCookies')) as { cookies: Record<string, unknown>[] }
    const session = cookies.filter((c) => c.session === true).map(({ size: _s, session: _n, expires: _e, ...c }) => c)
    b.isStarting = true
    this.changed()
    try {
      await this.shut(b, isInLine)
      b.place = place
      // 페이지를 새로 열어 쓰던 내용은 남지 않는다
      b.isTyped = b.isActed = b.isGuarded = false
      await this.launch(b, isInLine).catch((e) => {
        // 옮기는 사이 지웠으면 다시 켜지 않은 것이 맞다
        if (!b.isRemoved) throw e
      })
      const mux = b.mux as CdpMux | null
      if (!mux) return
      if (session.length) await mux.call('Storage.setCookies', { cookies: session }).catch(() => {})
      const blank = b.tabs.map((t) => t.id)
      for (const url of urls) await mux.call('Target.createTarget', { url })
      if (urls.length) for (const id of blank) await mux.call('Target.closeTarget', { targetId: id }).catch(() => {})
      const back = b.tabs.find((t) => t.url === activeUrl)
      if (back) await this.show(b, back.id)
    } finally {
      b.isStarting = false
      // 이제 만지는지 알 수 있다 — 다시 시간으로 센다 (바깥 창에서 들을 수 없는 탭은 settle이 가린다)
      if (b.owner === 'user') {
        if (b.place === 'inside') b.isPinned = b.isDeaf = false
        this.touch(b)
      }
      this.changed()
    }
  }

  /** 꺼도 되는 브라우저인가: 닫아 둔 방, 쉬는 직원의 것. 대표가 보거나 쓰는 중이면 아니다 */
  private isSpare(b: StaffBrowser) {
    if (b.isStarting || b.owner === 'user' || (b.isRoom && b.isOpen) || this.isWatched(b)) return false
    return !b.seat || (!b.isRoom && this.hooks.isWorking?.(b.staffId) === false)
  }

  async nav(staffId: string, nav: BrowserNav, viewer = PC_VIEWER) {
    const now = this.browsers.get(staffId)
    if (now?.activeId && !now.page && now.place === 'inside' && now.isOpen) {
      // 탭을 막 바꿔 아직 붙는 중이다 — 다 붙은 뒤에 옮긴다. 그사이 다른 탭으로 가거나 조작이 넘어갔으면 그만둔다
      const { activeId } = now
      this.hold(now, viewer)
      await this.shown(now)
      if (now.activeId !== activeId || now.owner !== 'user' || now.controller !== viewer) return
    }
    // 마지막 탭까지 닫았으면 옮길 탭이 없다 — 새 탭을 만들어 그 주소를 연다
    if (now && nav.to === 'url' && now.place === 'inside' && now.isOpen && !now.tabs.length) {
      const url = toWebUrl(nav.url)
      if (!url) return
      this.hold(now, viewer)
      return this.addTab(now, url)
    }
    const b = this.use(staffId, viewer)
    if (!b) return
    if (nav.to === 'reload') return void this.page(b, 'Page.reload')
    if (nav.to === 'url') {
      const url = toWebUrl(nav.url)
      if (url) this.page(b, 'Page.navigate', { url })
      return
    }
    const h = await this.page(b, 'Page.getNavigationHistory')
    if (!h) return
    const entry = nav.to === 'entry' ? h.entries.find((e: { id: number }) => e.id === nav.id) : h.entries[h.currentIndex + (nav.to === 'back' ? -1 : 1)]
    if (entry) this.page(b, 'Page.navigateToHistoryEntry', { entryId: entry.id })
  }

  async tab(staffId: string, action: BrowserTabAction, viewer = PC_VIEWER) {
    const b = this.browsers.get(staffId)
    if (!b?.mux) return
    // 다른 탭 구경은 조작이 아니다
    if (action.do === 'show') return this.show(b, action.id)
    if (b.place !== 'inside' || !b.isOpen) return
    this.hold(b, viewer)
    if (action.do === 'close') return void (await b.mux.call('Target.closeTarget', { targetId: action.id }))
    await this.addTab(b)
  }

  private async addTab(b: StaffBrowser, url = 'about:blank') {
    if (!b.mux) return
    const { targetId } = await b.mux.call('Target.createTarget', { url })
    await this.show(b, targetId)
  }

  /** 켜져 있는데 탭이 하나도 없으면 빈 탭을 하나 만든다 — 빈 채로 열면 주소도 못 옮긴다 */
  private async fillTab(b: StaffBrowser) {
    if (b.chrome && b.place === 'inside' && !b.tabs.length) await this.addTab(b).catch(() => {})
  }

  async history(staffId: string): Promise<BrowserPageEntry[]> {
    const b = this.browsers.get(staffId)
    const h = b && (await this.page(b, 'Page.getNavigationHistory'))
    if (!h) return []
    return h.entries.map((e: { id: number; title: string; url: string }, i: number) => ({ id: e.id, title: e.title, url: e.url, isCurrent: i === h.currentIndex })).reverse()
  }

  answerDialog(staffId: string, isAccepted: boolean, text?: string, viewer = PC_VIEWER) {
    const b = this.browsers.get(staffId)?.dialog && this.use(staffId, viewer)
    if (b) this.page(b, 'Page.handleJavaScriptDialog', { accept: isAccepted, ...(text !== undefined ? { promptText: text } : {}) })
  }

  async choose(staffId: string, index: number, viewer = PC_VIEWER) {
    const objectId = this.browsers.get(staffId)?.selectNode
    if (!objectId || this.browsers.get(staffId)?.controller !== viewer) return
    const b = this.use(staffId, viewer)
    if (!b) return
    b.selectNode = null
    b.isActed = true
    await this.page(b, 'Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: 'function (i) { this.focus(); if (i < 0 || this.selectedIndex === i) return; this.selectedIndex = i; this.dispatchEvent(new Event("input", { bubbles: true, composed: true })); this.dispatchEvent(new Event("change", { bubbles: true })) }',
      arguments: [{ value: Math.trunc(index) }],
      userGesture: true,
    })
  }

  /** 요소 지정. 읽기만 하므로 직원 차례에도 되지만, 이 화면을 보고 있는 곳에만 답한다 */
  async element(staffId: string, at: { x: number; y: number }, viewer = PC_VIEWER): Promise<BrowserElement | null> {
    const b = this.browsers.get(staffId)
    if (!b || b.place !== 'inside' || b.dialog || this.viewers.get(viewer)?.staffId !== staffId) return null
    const { width, height } = b.frameSize
    const r = await this.page(b, 'Runtime.evaluate', { expression: elementScript(at.x * width, at.y * height), returnByValue: true, timeout: 500 })
    return readElement(r?.result?.value, { width, height })
  }

  async selectedText(staffId: string, viewer = PC_VIEWER): Promise<string> {
    const b = this.browsers.get(staffId)
    if (this.viewers.get(viewer)?.staffId !== staffId) return ''
    const r = b && (await this.page(b, 'Runtime.evaluate', { expression: '(() => { const a = document.activeElement; return a && typeof a.selectionStart === "number" && a.type !== "password" ? a.value.slice(a.selectionStart, a.selectionEnd) : String(getSelection()) })()', returnByValue: true }))
    return typeof r?.result?.value === 'string' ? r.result.value : ''
  }

  input(staffId: string, e: BrowserInput, viewer = PC_VIEWER) {
    const now = this.browsers.get(staffId)
    // 지나가는 마우스는 조작이 아니다 — 직원이나 다른 기기가 쓰는 화면을 건드리지 않는다
    const isHover = e.kind === 'mouse' && e.type === 'move' && !e.buttons
    if (isHover && (now?.owner !== 'user' || now.controller !== viewer)) return
    // 내가 쓰는 동안의 지나가는 마우스는 페이지에 전하기만 한다 — 기다리는 시간을 늘리지 않는다
    const b = isHover ? this.usable(staffId) : this.use(staffId, viewer, e.kind !== 'wheel')
    if (!b) return
    if (e.kind === 'text' || (e.kind === 'compose' && e.text) || (e.kind === 'key' && e.text && e.text !== '\r')) b.isTyped = true
    if (e.kind === 'text' || (e.kind === 'compose' && e.text) || ((e.kind === 'key' || e.kind === 'mouse') && e.type === 'down')) b.isActed = true
    b.inputs = b.inputs.then(() => (b.owner === 'user' && b.controller === viewer ? this.dispatch(b, e) : undefined)).catch(() => {})
  }

  /** 방금 보낸 누르기가 끝난 뒤, 글을 받을 칸에 커서가 있는지 */
  async typing(staffId: string, viewer = PC_VIEWER): Promise<BrowserTyping> {
    const b = this.browsers.get(staffId)
    if (b?.controller !== viewer) return null
    await b.inputs
    await new Promise((r) => setTimeout(r, SETTLE_MS))
    // 누르자마자 알림 창이 뜨면 답이 안 온다
    return b.dialog ? null : this.focusOf(b)
  }

  private async focusOf(b: StaffBrowser): Promise<BrowserTyping> {
    const r = await this.page(b, 'Runtime.evaluate', { expression: TYPING_SCRIPT, returnByValue: true, timeout: 500 })
    const kind = r?.result?.value
    return kind === 'text' || kind === 'password' ? kind : null
  }

  /** 방 브라우저의 지금 화면을 읽는다. 켜져 있지 않거나 읽지 못하면 null */
  capture(id: string): Promise<RoomCapture | null> {
    const b = this.browsers.get(id)
    if (!b?.isRoom || !b.isOpen) return Promise.resolve(null)
    const next = b.captures.then(() => {
      let timer: NodeJS.Timeout | undefined
      const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), CAPTURE_MAX_MS)))
      return Promise.race([this.read(b).catch(() => null), late]).finally(() => clearTimeout(timer))
    })
    b.captures = next
    return next
  }

  private async read(b: StaffBrowser): Promise<RoomCapture | null> {
    const tab = b.tabs.find((x) => x.id === b.activeId)
    if (!tab || !/^https?:/.test(tab.url) || b.dialog) return null
    const readNow = async (): Promise<PageRead | null> => {
      const r = await this.page(b, 'Runtime.evaluate', { expression: roomScreenScript, returnByValue: true, timeout: 1500 })
      return readPage(r?.result?.value, b.frameSize)
    }
    // 그림을 받는 사이 화면이 움직이면 가릴 자리가 어긋난다 — 앞뒤가 같을 때의 그림만 쓴다
    for (let i = 0; i < 3; i++) {
      const jpeg = await this.nextShot(b)
      const before = await readNow()
      if (!before) return null
      const settled = jpeg && before.boxes && (await this.nextShot(b))
      const after = settled ? await readNow() : null
      const now = b.tabs.find((x) => x.id === tab.id) ?? tab
      if (settled && before.boxes && after?.boxes && before.at === after.at) return { page: pageInfo(now), text: after.text, shot: this.hooks.mask(Buffer.from(settled, 'base64'), [...before.boxes, ...after.boxes]) }
      if (!settled || i === 2) return { page: pageInfo(now), text: before.text, shot: null }
    }
    return null
  }

  /** 지금 화면의 새 그림 한 장. 따로 찍지 않고 중계를 껐다 켜서 받는다 (startCast 참고) */
  private nextShot(b: StaffBrowser): Promise<string | null> {
    return new Promise((resolve) => {
      const done = (jpeg: string | null) => {
        clearTimeout(timer)
        b.shotWaiters.delete(done)
        resolve(jpeg)
      }
      const timer = setTimeout(() => done(null), SHOT_WAIT_MS)
      // 다시 켰다는 답이 온 뒤의 그림만 — 끄기 전에 떠난 그림은 지금 화면이 아닐 수 있다
      const listen = () => void b.shotWaiters.add(done)
      if (this.isWatched(b) && b.place === 'inside') return void this.startCast(b)?.then(listen)
      // 아무도 안 보는 중(휴대폰에서 대화로 돌아온 사이·바깥 창)에는 한 장만 받고 끈다
      void this.page(b, 'Page.stopScreencast')
      void this.page(b, 'Page.startScreencast', { format: 'jpeg', quality: JPEG_QUALITY }).then(listen)
    })
  }

  /** 직원이 나갔거나 방을 지웠거나 앱을 끈다 */
  async remove(staffId: string) {
    this.leaveRooms(staffId)
    const b = this.browsers.get(staffId)
    if (!b) return
    if (b.isRoom) this.close(staffId)
    else if (b.owner === 'user') this.give(staffId)
    this.browsers.delete(staffId)
    b.isRemoved = true
    await this.stop(b)
    // 켜는 중이었으면 그 일이 끝나며 크롬을 스스로 거둔다 (launch·ensure)
    await b.work
    await this.shut(b)
  }

  dispose() {
    this.gate.close()
    for (const b of this.browsers.values()) {
      // 켜는 중이던 것을 다시 켜지 않게
      b.isRemoved = true
      b.chrome?.drop()
    }
  }

  // ── 켜고 끄기 ────────────────────────────────

  private create(id: string) {
    const b = new StaffBrowser(id)
    if (b.isRoom) b.turn = new RoomTurn({ released: () => this.unseat(b), changed: () => this.changed(), isAsking: (staffId) => this.hooks.askOf(staffId) !== null })
    this.browsers.set(id, b)
    return b
  }

  /** 직원 도구를 뗀다. 다음에 부르면 다시 붙으러 온다 */
  private unseat(b: StaffBrowser) {
    const { seat } = b
    b.seat = null
    seat?.cut()
    this.scheduleIdle(b)
  }

  private queue<T>(b: StaffBrowser, run: () => Promise<T>): Promise<T> {
    const next = b.work.then(run, run)
    b.work = next.catch(() => {})
    return next
  }

  /** 같은 로그인 폴더를 대표가 다른 화면에서 쓰거나 방 브라우저로 열어 두었나. 공용 로그인은 크롬 하나를 나눠 쓰므로 겹치지 않는다 */
  private isProfileHeld(b: StaffBrowser, profile: string) {
    if (isSharedProfile(profile)) return false
    return [...this.browsers.values()].some((x) => x !== b && x.profile === profile && x.chrome && (this.isHeldByUser(x) || (x.isRoom && x.isOpen)))
  }

  /** 꺼져 있으면 켠다 */
  private ensure(b: StaffBrowser) {
    return this.queue(b, async () => {
      // 다른 브라우저를 옮기느라 꺼지는 중이면 다 꺼진 뒤에 켠다
      await b.closing
      if (b.chrome) return
      // 같은 폴더를 크롬 둘이 열 수 없다. 대표가 조작 중인 크롬은 빼앗지 않는다
      if (this.isProfileHeld(b, b.profile)) throw new Error('profile in use')
      if (!isSharedProfile(b.profile)) for (const other of this.browsers.values()) if (other !== b && other.profile === b.profile && other.chrome) await this.stop(other)
      b.isStarting = true
      b.zoom = 1
      b.device = null
      try {
        await this.launchTwice(b)
      } finally {
        b.isStarting = false
        this.changed()
      }
    })
  }

  /** 켜다가 크롬이 스스로 꺼지거나 탭에 붙지 못하면 한 번만 더 켠다. 끝내 안 되면 크롬을 남기지 않고 실패로 끝낸다 */
  private async launchTwice(b: StaffBrowser) {
    for (let isLast = false; ; isLast = true) {
      const { shuts } = b
      b.place = 'inside'
      this.changed()
      try {
        await this.launch(b)
        if (!b.chrome || (b.tabs.length && !b.page)) throw new Error('browser not ready')
        return
      } catch (e) {
        // 앱이 일부러 끈 것이면 다시 켜지 않는다
        const isShut = b.shuts !== shuts
        await this.shut(b)
        if (isLast || isShut || b.isRemoved || !this.exe()) throw e
      }
    }
  }

  /** 켜져 있는 것을 확인하고 돌아온다. 켠 직후 다른 브라우저를 옮기느라 다시 꺼지기 시작했으면 또 켠다 */
  private async turnOn(b: StaffBrowser) {
    do await this.ensure(b)
    while (b.closing)
  }

  /** 직원 도구가 열쇠를 들고 왔다 */
  private async open(token: string) {
    const own = [...this.browsers.values()].find((x) => x.token === token && !x.isRoom)
    if (!own) return null
    const { staffId } = own
    const room = this.roomFor(staffId)
    const b = room?.b ?? own
    // 방 브라우저는 차례를 쥔 직원만. 옮기는 중이면 끝난 뒤에 본다
    const canSit = () => !b.seat && (!room || (b.isOpen && room.turn.holder === staffId))
    if (!canSit()) return null
    if (room) await b.work
    else {
      // 공용 로그인을 앱 밖 크롬이 쓰는 중이면 붙이지 않는다
      if (!this.hooks.claimProfile(staffId)) return null
      await this.turnOn(b)
    }
    const mux = b.mux
    if (!mux || !canSit()) return null
    if (b.idleTimer) clearTimeout(b.idleTimer)
    return (peer: WsPeer) => {
      // 받아들이는 사이 꺼졌다 — 끊으면 도구가 다시 붙으러 온다
      if (b.mux !== mux) {
        peer.close()
        return { onText() {}, onClose() {} }
      }
      // 손님 자리가 만들어질 때까지 온 명령은 모아 둔다
      const early: CdpMsg[] = []
      let handle: MuxHandle | null = null
      let isClosed = false
      const leave = () => {
        isClosed = true
        handle?.detach()
        handle = null
      }
      const seat: Seat = { cut: () => (leave(), peer.close()) }
      b.seat = seat
      b.isUsed = true
      void mux.attach('staff', (msg) => peer.send(JSON.stringify(msg)), () => b.activeId).then(
        (h) => {
          if (isClosed) return h.detach()
          handle = h
          for (const m of early.splice(0)) h.send(m)
        },
        () => peer.close(),
      )
      return {
        onText: (text: string) => {
          if (isClosed) return
          b.turn?.touch()
          if (b.owner === 'staff') b.isUsers = false
          const msg = JSON.parse(text) as CdpMsg
          if (handle) handle.send(msg)
          else early.push(msg)
        },
        onClose: () => {
          leave()
          if (b.seat === seat) b.seat = null
          this.scheduleIdle(b)
        },
      }
    }
  }

  private async launch(b: StaffBrowser, isInLine = false) {
    const exe = this.exe()
    if (!exe) throw new Error('no chrome')
    if (b.isRemoved) throw new Error('browser removed')
    const { profile } = b
    const mux: CdpMux = new CdpMux((msg) => chrome.send(msg), this.hooks.lockedMessage)
    const isHeadless = b.place === 'inside'
    const start = (on: { onMessage: (msg: CdpMsg) => void; onExit: () => void }) => {
      keepCookieCopy(profile)
      return launchChrome({ exe, profile, isHeadless, ...on })
    }
    const on = {
      onMessage: (msg: CdpMsg) => mux.receive(msg),
      onExit: () => {
        mux.dispose()
        if (b.mux === mux) this.gone(b)
      },
    }
    let chrome: Chrome
    if (isSharedProfile(profile)) {
      const joined = await this.shared.join(profile, isHeadless, { launch: start, ...on, isInLine })
      if (b.isRemoved) {
        // 들어가는 사이 지웠다 — 내 창만 닫고, 함께 쓰는 다른 브라우저는 그대로 둔다
        await joined.close(isInLine)
        throw new Error('browser removed')
      }
      // 다른 브라우저가 바깥 창으로 꺼내 둔 크롬이면 여기도 바깥 창으로 열린다
      b.place = joined.isHeadless ? 'inside' : 'window'
      chrome = joined
    } else chrome = start(on)
    b.chrome = chrome
    b.mux = mux
    mux.setLocked(b.owner === 'user')
    b.outside = b.place === 'window' ? new OutsideWatch({ isStaffInput: (tabId) => b.owner === 'staff' && mux.isStaffInput(tabId), changed: () => this.changedOutside(b) }) : null
    mux.onStaffCall = (method, tabId, params) => b.outside?.staffCall(method, tabId, params)
    mux.onStaffTab = (id) => void (b.owner === 'staff' && b.activeId !== id && this.show(b, id))
    b.view = await mux.attach('view', (msg) => this.onView(b, msg))
    await this.viewCall(b, 'Target.setDiscoverTargets', { discover: true })
    if (b.place === 'window') await this.viewCall(b, 'Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })
    // 탭 소식을 듣고 이미 붙기 시작했어도 다 붙은 뒤에 켜진 것으로 친다 — 그 전의 주소 이동은 버려진다
    // 한 번 못 붙으면 다시 해 본다
    for (let i = 0; i < 2 && !b.page && b.mux === mux; i++) {
      const first = b.activeId ?? b.tabs[0]?.id
      if (first) await this.show(b, first)
    }
  }

  /** 앱이 끄는 것 (옮기기 포함) */
  private async shut(b: StaffBrowser, isInLine = false) {
    const { chrome } = b
    if (!chrome) return
    b.shuts++
    this.unseat(b)
    b.mux = null
    const closing = chrome.close(isInLine)
    b.closing = closing
    try {
      await closing
    } finally {
      if (b.closing === closing) b.closing = null
    }
    if (b.chrome === chrome) this.clear(b)
  }

  private async stop(b: StaffBrowser, isInLine = false) {
    await this.shut(b, isInLine)
    b.place = 'inside'
    this.changed()
  }

  /** 크롬이 스스로 꺼졌다 (바깥 창을 닫음·멈춤) — 대표 차례였으면 직원에게 돌려주고, 방 브라우저는 닫은 것으로 친다 */
  private gone(b: StaffBrowser) {
    this.unseat(b)
    b.mux = null
    this.clear(b)
    b.place = 'inside'
    if (b.isRoom) this.close(b.staffId)
    else if (b.owner === 'user') this.give(b.staffId)
    this.changed()
  }

  private clear(b: StaffBrowser) {
    if (b.idleTimer) clearTimeout(b.idleTimer)
    b.idleTimer = null
    b.chrome = null
    b.view = null
    b.tabs = []
    b.activeId = null
    b.page = null
    b.dialog = null
    b.selectNode = null
    b.watched.clear()
    b.outside = null
    // 대표가 쓰는 중에 꺼졌거나 옮겼으면 페이지가 새로 열린다
    if (b.owner === 'user') this.userChanged(b)
    for (const done of [...b.shotWaiters]) done(null)
    for (const [id, done] of b.calls) done({ id, error: { code: -32000, message: 'browser closed' } })
    b.calls.clear()
  }

  private scheduleIdle(b: StaffBrowser) {
    if (b.idleTimer) clearTimeout(b.idleTimer)
    b.idleTimer = null
    const isIdle = () => b.chrome && !b.seat && b.owner === 'staff' && !(b.isRoom && b.isOpen) && !this.isWatched(b)
    if (!isIdle()) return
    b.idleTimer = setTimeout(() => void (isIdle() && this.queue(b, () => (isIdle() ? this.stop(b) : Promise.resolve()))), b.isUsers ? USER_IDLE_CLOSE_MS : IDLE_CLOSE_MS)
    b.idleTimer.unref()
  }

  private changed() {
    this.hooks.changed(this.states())
  }

  // ── 앱 화면 쪽 ────────────────────────────────

  /** 대표가 이 기기에서 앱 안 화면을 만진다. 만질 페이지가 없으면 null */
  private use(staffId: string, viewer: string, isChange = true) {
    const b = this.usable(staffId)
    if (b) this.hold(b, viewer, isChange)
    return b
  }

  private usable(staffId: string) {
    const b = this.browsers.get(staffId)
    return b?.page && b.place === 'inside' && b.isOpen ? b : null
  }

  private isWatched(b: StaffBrowser) {
    return [...this.viewers.values()].some((v) => v.staffId === b.staffId)
  }

  /** 페이지 크기를 맞출 곳: 마지막으로 조작한 기기 → 이 PC → 휴대폰. 나머지는 같은 그림을 줄여서 본다 */
  private lead(b: StaffBrowser) {
    const here = [...this.viewers].filter(([, v]) => v.staffId === b.staffId)
    const [viewer, seat] = here.find(([id]) => id === b.controller) ?? here.find(([id]) => id === PC_VIEWER) ?? here.at(-1) ?? []
    return viewer && seat ? { viewer, size: seat.size } : null
  }

  /** 조작하는 기기가 바뀌면 크기도 바뀔 수 있다. PC에서만 볼 때는 그대로다 */
  private refit(b: StaffBrowser) {
    if (b.refitTimer || ![...this.viewers].some(([id, v]) => id !== PC_VIEWER && v.staffId === b.staffId)) return
    b.refitTimer = setTimeout(() => {
      b.refitTimer = null
      this.startCast(b)
    }, REFIT_MS)
    b.refitTimer.unref()
  }

  private viewSeq = 0

  /** 앱 화면 손님으로 부른다 (탭 세션이 앱 것이라 직원 도구에는 보이지 않는다) */
  private viewCall(b: StaffBrowser, method: string, params: object = {}, sessionId?: string): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!b.view || !b.mux) return reject(new Error('closed'))
      const id = ++this.viewSeq
      b.calls.set(id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)))
      b.view.send({ id, method, params, sessionId })
    })
  }

  /** 보고 있는 탭에 부른다. 탭이 사라졌거나 실패하면 null */
  private page(b: StaffBrowser, method: string, params: object = {}): Promise<any> {
    return b.page ? this.viewCall(b, method, params, b.page).catch(() => null) : Promise.resolve(null)
  }

  /** 이 탭을 보여 준다. 이미 붙는 중이거나 그사이 다른 탭으로 옮겼으면 그것까지 기다린다 */
  private async show(b: StaffBrowser, targetId: string) {
    if (b.activeId !== targetId && b.tabs.some((t) => t.id === targetId)) b.showing = this.attachTab(b, targetId)
    await this.shown(b)
  }

  /** 탭에 붙는 일이 다 끝날 때까지 */
  private async shown(b: StaffBrowser) {
    let last: Promise<void> | null = null
    while (last !== b.showing) await (last = b.showing)
  }

  private async attachTab(b: StaffBrowser, targetId: string) {
    if (b.page) {
      this.stopCast(b)
      this.viewCall(b, 'Target.detachFromTarget', { sessionId: b.page }).catch(() => {})
    }
    b.activeId = targetId
    b.page = null
    b.dialog = null
    const r = await this.viewCall(b, 'Target.attachToTarget', { targetId, flatten: true }).catch(() => null)
    // 붙는 사이 다른 탭으로 옮겼으면 그쪽에 맡긴다
    if (b.activeId !== targetId) return
    if (!r) {
      // 못 붙었다 — 고른 탭으로 남겨 두면 다시 골라도 붙지 않는다
      b.activeId = null
      return this.changed()
    }
    b.page = r.sessionId
    void this.page(b, 'Page.enable')
    // 크롬 하나에 창이 여럿이면 하나만 앞이다 — 뒤의 창도 앞에 있는 것처럼 움직이게
    if (b.place === 'inside' && isSharedProfile(b.profile)) void this.page(b, 'Emulation.setFocusEmulationEnabled', { enabled: true })
    this.interceptFiles(b)
    this.startCast(b)
    this.changed()
  }

  /** 중계를 (다시) 켠다. 켰다는 답을 기다릴 수 있다 */
  private startCast(b: StaffBrowser): Promise<unknown> | undefined {
    if (b.place !== 'inside' || !b.page) return
    const lead = this.lead(b)
    if (!lead) return void this.keepDevice(b)
    const isPhone = lead.viewer.startsWith('phone:')
    const isTouching = isPhone && lead.viewer === b.controller
    const { metrics, castWidth, castHeight } = pageFit(lead.size, b, isPhone, isTouching)
    void this.page(b, 'Page.bringToFront')
    const session = b.page
    const wasSeen = isTouching && this.page(b, 'Runtime.evaluate', { expression: FIELD_SEEN, returnByValue: true })
    void this.page(b, 'Emulation.setDeviceMetricsOverride', metrics)
    // 그림을 따로 찍지(captureScreenshot) 않는다 — 찍는 동안 크롬이 페이지 배율을 바꿔 그 사이 누른 자리가 어긋난다
    // 이미 중계 중이고 페이지가 가만히 있으면 다시 켜도 새 그림이 오지 않는다 — 껐다 켠다
    void this.page(b, 'Page.stopScreencast')
    const started = this.page(b, 'Page.startScreencast', { format: 'jpeg', quality: JPEG_QUALITY, maxWidth: castWidth, maxHeight: castHeight })
    // 키보드·알림으로 화면이 낮아져도 쓰던 칸이 보이게. 다른 곳을 내려 보던 중이면 그 자리에 둔다
    if (wasSeen) void wasSeen.then((r) => r?.result?.value === true && b.page === session && this.page(b, 'Runtime.evaluate', { expression: 'document.activeElement?.scrollIntoViewIfNeeded?.()' }))
    return started
  }

  private stopCast(b: StaffBrowser) {
    void this.page(b, 'Page.stopScreencast')
    this.keepDevice(b)
  }

  /** 아무도 안 볼 때의 페이지 크기: 대표가 고른 태블릿·모바일은 칸을 닫아도 그대로, 아니면 크롬 창 크기로 */
  private keepDevice(b: StaffBrowser) {
    // 방 브라우저는 칸을 접고 말을 보내도 보던 모양 그대로 함께 간다
    if (b.isRoom && b.isOpen) return
    const size = fixedSize(b.device)
    if (size) void this.page(b, 'Emulation.setDeviceMetricsOverride', pageMetrics(size, b.zoom))
    else void this.page(b, 'Emulation.clearDeviceMetricsOverride')
  }

  private interceptFiles(b: StaffBrowser) {
    void this.page(b, 'Page.setInterceptFileChooserDialog', { enabled: b.owner === 'user' && b.place === 'inside' })
  }

  private onView(b: StaffBrowser, msg: CdpMsg) {
    if (msg.id !== undefined) {
      const done = b.calls.get(msg.id)
      b.calls.delete(msg.id)
      return done?.(msg)
    }
    const { method, params = {} } = msg
    if (method === 'Target.targetCreated' || method === 'Target.targetInfoChanged') {
      const { targetId: id, type, title, url, openerId } = params.targetInfo
      if (type !== 'page') return
      const tab = { id, title, url }
      const isNew = !b.tabs.some((t) => t.id === id)
      b.tabs = isNew ? [...b.tabs, tab] : b.tabs.map((t) => (t.id === id ? tab : t))
      if (isNew && !b.isStarting) b.outside?.created(id, openerId)
      // 새로 열린 탭(링크·팝업)을 따라간다
      if (isNew && b.view) void this.show(b, id)
      return this.changed()
    }
    if (method === 'Target.targetDestroyed') {
      const at = b.tabs.findIndex((t) => t.id === params.targetId)
      if (at < 0) return
      b.tabs = b.tabs.filter((t) => t.id !== params.targetId)
      b.outside?.closed(params.targetId)
      // 붙다가 닫힌 탭은 실패 답이 먼저 와서 보는 탭이 비어 있을 수 있다
      if (b.activeId === params.targetId || !b.activeId) {
        b.activeId = null
        b.page = null
        b.dialog = null
        // 닫은 자리의 오른쪽 탭, 없으면 왼쪽 탭으로
        const next = b.tabs[at] ?? b.tabs.at(-1)
        if (next) void this.show(b, next.id)
        // 맥은 바깥 창을 다 닫아도 크롬이 남는다 — 다 본 것으로 치고 끈다
        else if (b.place === 'window' && !b.isStarting) void this.queue(b, () => this.shut(b)).then(() => this.gone(b))
      }
      return this.changed()
    }
    if (method === 'Target.attachedToTarget' && b.place === 'window') return this.listenTouch(b, params, msg.sessionId)
    if (method === 'Target.detachedFromTarget') return void b.watched.delete(params.sessionId)
    if (method === 'Runtime.bindingCalled') {
      const [tabId, touch] = [b.watched.get(msg.sessionId ?? '')?.tabId, readTouch(params)]
      if (!tabId || !touch) return
      if (touch !== 'shown') return this.touchedOutside(b, tabId, touch)
      // 대표가 고른 탭을 따라간다
      return void (b.outside?.shown(tabId) && !b.isStarting && this.show(b, tabId))
    }
    const heard = b.outside && method && b.watched.get(msg.sessionId ?? '')
    // 보고 있는 탭에는 세션이 둘 붙어 같은 소식이 두 번 온다 — 먼저 붙은 쪽만 듣는다
    if (heard && [...b.watched.values()].find((w) => w.tabId === heard.tabId)?.root === heard.root) b.outside?.page(heard.tabId, method, params)
    if (!msg.sessionId || msg.sessionId !== b.page) return
    if (method === 'Page.screencastFrame') {
      void this.page(b, 'Page.screencastFrameAck', { sessionId: params.sessionId })
      b.frameSize = { width: params.metadata.deviceWidth, height: params.metadata.deviceHeight }
      for (const done of [...b.shotWaiters]) done(params.data)
      if (!this.isWatched(b)) void this.page(b, 'Page.stopScreencast')
      else if (b.place === 'inside') this.hooks.frame({ staffId: b.staffId, data: params.data, ...b.frameSize })
    } else if (method === 'Page.javascriptDialogOpening') {
      b.dialog = { type: params.type, message: params.message, value: params.defaultPrompt ?? '' }
      this.changed()
    } else if (method === 'Page.javascriptDialogClosed') {
      b.dialog = null
      this.changed()
    } else if (method === 'Page.frameNavigated') {
      // 새 페이지에는 아직 손대지 않았다. 뒤로 가기로 되살아난 페이지에는 쓰던 내용이 남아 있을 수 있다
      if (!params.frame.parentId && params.type !== 'BackForwardCacheRestore') b.isActed = false
    } else if (method === 'Page.loadEventFired') void this.refreshTitles(b)
    else if (method === 'Page.fileChooserOpened' && b.owner === 'user') void this.pickFiles(b, params.backendNodeId, params.mode === 'selectMultiple')
  }

  /** 바깥 창에 새로 붙은 탭·틀에서 대표가 만지는지 듣는다 */
  private listenTouch(b: StaffBrowser, { sessionId, targetInfo }: NonNullable<CdpMsg['params']>, parent = '') {
    const up = targetInfo.type === 'iframe' ? b.watched.get(parent) : undefined
    const tabId = targetInfo.type === 'page' ? targetInfo.targetId : up?.tabId
    if (!tabId) return
    const watch = { tabId, root: up?.root ?? sessionId, isReady: false }
    b.watched.set(sessionId, watch)
    void Promise.all(watchCommands.map(([method, params]) => this.viewCall(b, method, params, sessionId))).then(
      () => (watch.isReady = true),
      () => {},
    )
  }

  /** 제목은 바뀌어도 소식이 늦을 때가 있어, 페이지를 다 읽으면 한 번 다시 본다 */
  private async refreshTitles(b: StaffBrowser) {
    const r = await this.viewCall(b, 'Target.getTargets').catch(() => null)
    if (!r) return
    const infos = new Map<string, BrowserTab>(r.targetInfos.map((i: { targetId: string; title: string; url: string }) => [i.targetId, { id: i.targetId, title: i.title, url: i.url }]))
    b.tabs = b.tabs.map((t) => infos.get(t.id) ?? t)
    this.changed()
  }

  private async pickFiles(b: StaffBrowser, backendNodeId: number, isMultiple: boolean) {
    const { page, controller } = b
    if (!controller) return
    b.isPicking = true
    const files = await this.hooks.pickFiles(isMultiple, controller).finally(() => (b.isPicking = false))
    if (files.length && b.controller === controller && b.page === page) await this.page(b, 'DOM.setFileInputFiles', { files, backendNodeId })
  }

  // ── 대표가 누르고 쓰기 ────────────────────────

  private async dispatch(b: StaffBrowser, e: BrowserInput) {
    if (e.kind === 'text') return void this.page(b, 'Input.insertText', { text: e.text })
    if (e.kind === 'compose') return void this.page(b, 'Input.imeSetComposition', { text: e.text, selectionStart: e.text.length, selectionEnd: e.text.length })
    if (e.kind === 'key') {
      return void this.page(b, 'Input.dispatchKeyEvent', {
        type: e.type === 'up' ? 'keyUp' : e.text ? 'keyDown' : 'rawKeyDown',
        key: e.key,
        code: e.code,
        windowsVirtualKeyCode: e.keyCode,
        modifiers: e.modifiers,
        ...(e.text ? { text: e.text, unmodifiedText: e.text } : {}),
        ...(e.commands.length ? { commands: e.commands } : {}),
      })
    }
    const x = e.x * b.frameSize.width
    const y = e.y * b.frameSize.height
    if (e.kind === 'wheel') return void this.page(b, 'Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: e.dx, deltaY: e.dy, modifiers: e.modifiers })
    if (e.type === 'down') {
      b.selectNode = null
      if (e.button === 'left' && (await this.openSelect(b, x, y))) return
    }
    // 누르기의 답은 기다리지 않는다 — 누른 뒤 알림 창이 뜨면 닫을 때까지 답이 안 온다
    void this.page(b, 'Input.dispatchMouseEvent', { type: MOUSE_TYPE[e.type], x, y, button: e.button, buttons: e.buttons, clickCount: e.clicks, modifiers: e.modifiers })
  }

  /** 누른 자리가 고르기 칸이면 목록을 앱 화면에 넘기고 true */
  private async openSelect(b: StaffBrowser, x: number, y: number): Promise<boolean> {
    // 이 명령만 화면이 아니라 문서 맨 위에서 잰 자리를 받는다 — 내려 본 만큼 더한다
    const view = (await this.page(b, 'Page.getLayoutMetrics'))?.cssVisualViewport
    const at = await this.page(b, 'DOM.getNodeForLocation', { x: Math.round(x + (view?.pageX ?? 0)), y: Math.round(y + (view?.pageY ?? 0)), includeUserAgentShadowDOM: false })
    if (!at?.backendNodeId) return false
    const node = await this.page(b, 'DOM.resolveNode', { backendNodeId: at.backendNodeId })
    const objectId = node?.object?.objectId
    if (!objectId) return false
    const r = await this.page(b, 'Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: 'function () { if (!(this instanceof this.ownerDocument.defaultView.HTMLSelectElement) || this.multiple || this.size > 1 || this.disabled) return null; return { options: [...this.options].slice(0, 500).map((o) => ({ label: o.label, isDisabled: o.disabled })), selected: this.selectedIndex } }',
      returnByValue: true,
    })
    const found = r?.result?.value as Pick<BrowserSelect, 'options' | 'selected'> | null | undefined
    const box = found && (await this.page(b, 'DOM.getBoxModel', { backendNodeId: at.backendNodeId }))
    if (!found || !box) return false
    const [x1, y1, , , x3, y3] = box.model.border as number[]
    const { width, height } = b.frameSize
    b.selectNode = objectId
    if (b.controller) this.hooks.select({ staffId: b.staffId, ...found, x: x1 / width, y: y1 / height, width: (x3 - x1) / width, height: (y3 - y1) / height }, b.controller)
    return true
  }
}
