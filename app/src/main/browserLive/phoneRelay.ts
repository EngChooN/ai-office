import { isRoomBrowser, macCommands, type BrowserFrame, type BrowserInput, type BrowserLook, type BrowserNav, type BrowserSelect, type BrowserTabAction, type PaneSize, type PhoneBrowserView } from '../../shared/browserView.ts'
import { InvalidArgsError } from '../../shared/errors.ts'
import type { BrowserLive } from './live.ts'

// 휴대폰(과 화면 보기를 허락한 다른 PC — 방 브라우저만)에서 브라우저 보기·조작. 아래의 '휴대폰'은 둘 다를 뜻한다. 휴대폰이 "이것 다음 그림"을 물으면 가장 새 한 장만 준다 —
// 앞의 그림을 다 받아야 다음을 묻기 때문에 느린 망에서도 밀려 쌓이지 않는다.
// 그림은 보는 휴대폰이 있는 동안 직원마다 마지막 한 장만 메모리에 두고, 입력한 글과 함께 어디에도 적지 않는다

export const PHONE_RELAY = {
  /** 바뀐 것이 없으면 이만큼 기다렸다가 빈 답을 준다 */
  holdMs: 10_000,
  /** 그림 사이 최소 간격: 조작 중에는 초당 약 15장, 보기만 할 때는 5장 (계속 움직이는 페이지에서 데이터 아끼기) */
  frameGapMs: 66,
  viewGapMs: 200,
  /** 이만큼 묻지 않으면 안 보는 것으로 친다 */
  goneMs: 15_000,
  /** 조작하던 휴대폰이 이만큼 돌아오지 않으면 직원에게 돌려준다 (방 브라우저는 닫는다) */
  leaseMs: 5 * 60_000,
  /** 방 브라우저는 숨겨 두고 그 화면으로 대화하는 동안에도 쥐고 있다 */
  roomLeaseMs: 30 * 60_000,
  sweepMs: 5_000,
  /** 한 번에 받는 입력 수 */
  inputsMax: 200,
}

interface Phone {
  staffId: string | null
  size: PaneSize | null
  lastAt: number
  sentAt: number
  select: BrowserSelect | null
  isFileBlocked: boolean
  /** 기다리는 물음을 깨운다 */
  wake: (() => void) | null
  /** 가장 새 물음 번호 — 앞의 물음은 빈 답으로 끝낸다 */
  poll: number
}

type Live = Pick<BrowserLive, 'states' | 'watch' | 'start' | 'look' | 'take' | 'give' | 'close' | 'nav' | 'tab' | 'history' | 'answerDialog' | 'choose' | 'element' | 'selectedText' | 'input' | 'typing'>

const wrong = () => new InvalidArgsError('브라우저 요청의 값이 맞지 않아요')
const obj = (v: unknown) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw wrong()
  return v as Record<string, unknown>
}
const str = (v: unknown, max = 200) => {
  if (typeof v !== 'string' || v.length > max) throw wrong()
  return v
}
const num = (v: unknown, min: number, max: number) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw wrong()
  return Math.min(max, Math.max(min, v))
}
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => {
  if (!list.includes(v as T)) throw wrong()
  return v as T
}

function readSize(v: unknown): PaneSize {
  const s = obj(v)
  return { width: Math.round(num(s.width, 200, 4000)), height: Math.round(num(s.height, 100, 4000)), scale: num(s.scale, 0.5, 4) }
}

function readNav(v: unknown): BrowserNav {
  const n = obj(v)
  const to = oneOf(n.to, ['back', 'forward', 'reload', 'url', 'entry'])
  return to === 'url' ? { to, url: str(n.url, 8000) } : to === 'entry' ? { to, id: num(n.id, 0, 1e9) } : { to }
}

function readTab(v: unknown): BrowserTabAction {
  const a = obj(v)
  const kind = oneOf(a.do, ['new', 'show', 'close'])
  return kind === 'new' ? { do: kind } : { do: kind, id: str(a.id) }
}

function readLook(v: unknown): BrowserLook {
  const l = obj(v)
  const set = oneOf(l.set, ['zoom', 'device'])
  return set === 'zoom' ? { set, to: oneOf(l.to, ['in', 'out', 'reset']) } : { set, to: oneOf(l.to, ['desktop', 'tablet', 'mobile']) }
}

/** 휴대폰이 보낸 입력. 아는 모양만 골라 새로 만들고, 편집 명령은 이 PC에 맞게 여기서 붙인다 */
function readInput(v: unknown, isMac: boolean): BrowserInput {
  const e = obj(v)
  const kind = oneOf(e.kind, ['mouse', 'wheel', 'key', 'text', 'compose'])
  if (kind === 'text' || kind === 'compose') return { kind, text: str(e.text, 20_000) }
  const modifiers = num(e.modifiers, 0, 15)
  if (kind === 'key') {
    const type = oneOf(e.type, ['down', 'up'])
    const key = str(e.key, 40)
    return { kind, type, key, code: str(e.code, 40), keyCode: num(e.keyCode, 0, 1000), text: str(e.text, 8), modifiers, commands: isMac && type === 'down' ? macCommands(key, modifiers) : [] }
  }
  const at = { x: num(e.x, 0, 1), y: num(e.y, 0, 1), modifiers }
  if (kind === 'wheel') return { kind, ...at, dx: num(e.dx, -20_000, 20_000), dy: num(e.dy, -20_000, 20_000) }
  return { kind, ...at, type: oneOf(e.type, ['move', 'down', 'up']), button: oneOf(e.button, ['left', 'middle', 'right', 'none']), buttons: num(e.buttons, 0, 31), clicks: num(e.clicks, 0, 3) }
}

export class PhoneRelay {
  private readonly live: Live
  private readonly now: () => number
  private readonly isMac: boolean
  private phones = new Map<string, Phone>()
  /** 직원마다 가장 새 그림. sizedAt: 페이지 크기가 마지막으로 바뀐 그림 번호 */
  private frames = new Map<string, { seq: number; frame: BrowserFrame; sizedAt: number }>()
  private seq = 0
  private timer: NodeJS.Timeout | null = null

  constructor(live: Live, now: () => number = Date.now, isMac = process.platform === 'darwin') {
    this.live = live
    this.now = now
    this.isMac = isMac
  }

  /** 휴대폰의 부름 하나 (/v2/browser). phoneId는 열쇠에서 정한다 — 휴대폰이 말하지 않는다 */
  async call(phoneId: string, method: string, args: unknown[], isPeer = false): Promise<unknown> {
    const viewer = `${isPeer ? 'peer' : 'phone'}:${phoneId}`
    const known = this.phones.get(viewer)
    if (known) known.lastAt = this.now()
    if (method === 'state') return { me: viewer, states: this.live.states().filter((b) => !isPeer || isRoomBrowser(b.staffId)) }
    if (method === 'leave') return this.leave(viewer)
    const staffId = str(args[0])
    if (isPeer && !isRoomBrowser(staffId)) throw wrong()
    switch (method) {
      case 'watch':
        return this.view(viewer, staffId, readSize(args[1]), num(args[2], 0, Number.MAX_SAFE_INTEGER))
      case 'open':
        this.phone(viewer)
        return this.live.start(staffId, viewer)
      case 'look':
        return this.live.look(staffId, readLook(args[1]), viewer)
      case 'take':
        this.phone(viewer)
        return this.live.take(staffId, viewer)
      case 'give':
        // '다 했어요'. PC(바깥 창 포함)나 다른 휴대폰이 조작 중이면 풀지 못한다
        if (this.live.states().some((b) => b.staffId === staffId && b.owner === 'user' && (b.controller !== viewer || b.place !== 'inside'))) return
        // 예전 휴대폰은 결재 번호를 보내지 않는다 — 조작만 놓는다
        return this.live.give(staffId, args[1] == null ? undefined : str(args[1]))
      case 'close':
        // 다른 기기가 조작 중인 방 브라우저는 닫지 못한다
        if (this.live.states().some((b) => b.staffId === staffId && b.owner === 'user' && b.controller !== viewer)) return
        return this.live.close(staffId)
      case 'nav':
        return this.live.nav(staffId, readNav(args[1]), viewer)
      case 'tab':
        return this.live.tab(staffId, readTab(args[1]), viewer)
      case 'history':
        return this.live.history(staffId)
      case 'dialog':
        return this.live.answerDialog(staffId, args[1] === true, args[2] == null ? undefined : str(args[2], 20_000), viewer)
      case 'choose':
        return this.live.choose(staffId, num(args[1], -1, 500), viewer)
      case 'element': {
        const at = obj(args[1])
        return this.live.element(staffId, { x: num(at.x, 0, 1), y: num(at.y, 0, 1) }, viewer)
      }
      case 'copy':
        return this.live.selectedText(staffId, viewer)
      case 'input':
        return this.input(viewer, staffId, args[1], num(args[2], 0, Number.MAX_SAFE_INTEGER))
      default:
        throw wrong()
    }
  }

  frame(frame: BrowserFrame) {
    const watching = [...this.phones.values()].filter((p) => p.staffId === frame.staffId)
    if (!watching.length) return
    const before = this.frames.get(frame.staffId)
    const seq = ++this.seq
    const isSameSize = before?.frame.width === frame.width && before.frame.height === frame.height
    this.frames.set(frame.staffId, { seq, frame, sizedAt: isSameSize ? before.sizedAt : seq })
    for (const p of watching) p.wake?.()
  }

  select(select: BrowserSelect, viewer: string) {
    const p = this.phones.get(viewer)
    if (!p) return
    p.select = select
    p.wake?.()
  }

  /** 휴대폰에서 파일을 고르라는 칸을 눌렀다 — PC에 창을 띄우지 않고 휴대폰에 알린다 */
  blockFiles(viewer: string) {
    const p = this.phones.get(viewer)
    if (!p) return
    p.isFileBlocked = true
    p.wake?.()
  }

  /** 안 보는 휴대폰의 중계를 멈추고, 오래 돌아오지 않은 휴대폰의 조작은 돌려준다 */
  sweep() {
    for (const [viewer, p] of this.phones) {
      const idle = this.now() - p.lastAt
      if (p.staffId && idle > PHONE_RELAY.goneMs && !p.wake) this.leave(viewer)
      // 방 브라우저는 손을 뗀 뒤에도 연 휴대폰 것이다. 직원이 쓰고 있으면 두고 본다
      const held = this.live.states().filter((b) => b.controller === viewer && (b.owner === 'user' || (isRoomBrowser(b.staffId) && !b.turn && !b.waiting.length)))
      const over = held.filter((b) => idle > (isRoomBrowser(b.staffId) ? PHONE_RELAY.roomLeaseMs : PHONE_RELAY.leaseMs))
      for (const b of over) isRoomBrowser(b.staffId) ? this.live.close(b.staffId) : this.live.give(b.staffId)
      if (!p.staffId && held.length === over.length) this.phones.delete(viewer)
    }
    if (this.phones.size || !this.timer) return
    clearInterval(this.timer)
    this.timer = null
  }

  private phone(viewer: string): Phone {
    const p = this.phones.get(viewer) ?? { staffId: null, size: null, lastAt: 0, sentAt: 0, select: null, isFileBlocked: false, wake: null, poll: 0 }
    p.lastAt = this.now()
    this.phones.set(viewer, p)
    if (!this.timer) {
      this.timer = setInterval(() => this.sweep(), PHONE_RELAY.sweepMs)
      this.timer.unref()
    }
    return p
  }

  private leave(viewer: string) {
    const p = this.phones.get(viewer)
    if (!p?.staffId) return
    const { staffId } = p
    Object.assign(p, { staffId: null, size: null, select: null, isFileBlocked: false, poll: p.poll + 1 })
    p.wake?.()
    this.live.watch(null, undefined, viewer)
    this.dropFrames(staffId)
  }

  /** 보는 휴대폰이 없으면 마지막 그림도 버린다 */
  private dropFrames(staffId: string) {
    if (![...this.phones.values()].some((p) => p.staffId === staffId)) this.frames.delete(staffId)
  }

  private async view(viewer: string, staffId: string, size: PaneSize, since: number): Promise<PhoneBrowserView> {
    const p = this.phone(viewer)
    const poll = ++p.poll
    p.wake?.()
    const isSame = p.staffId === staffId && p.size?.width === size.width && p.size.height === size.height && p.size.scale === size.scale
    if (!isSame) {
      const left = p.staffId
      Object.assign(p, { staffId, size, select: null, isFileBlocked: false })
      if (left && left !== staffId) this.dropFrames(left)
      this.live.watch(staffId, size, viewer)
    }
    const until = this.now() + PHONE_RELAY.holdMs
    const hasNews = () => (this.frames.get(staffId)?.seq ?? since) !== since || p.select !== null || p.isFileBlocked
    while (p.poll === poll && !hasNews() && this.now() < until) await this.nap(p, until - this.now())
    // 너무 잦으면 조금 기다렸다가 그때의 가장 새 그림을 준다
    const isMine = this.live.states().some((b) => b.staffId === staffId && b.controller === viewer)
    const gap = p.sentAt + (isMine ? PHONE_RELAY.frameGapMs : PHONE_RELAY.viewGapMs) - this.now()
    if (p.poll === poll && gap > 0) await new Promise((r) => setTimeout(r, gap))
    p.lastAt = this.now()
    if (p.poll !== poll) return { seq: since, frame: null, select: null, isFileBlocked: false }
    const latest = this.frames.get(staffId)
    const { select, isFileBlocked } = p
    p.select = null
    p.isFileBlocked = false
    if (!latest || latest.seq === since) return { seq: since, frame: null, select, isFileBlocked }
    p.sentAt = this.now()
    return { seq: latest.seq, frame: latest.frame, select, isFileBlocked }
  }

  private nap(p: Phone, ms: number) {
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer)
        if (p.wake === done) p.wake = null
        resolve()
      }
      const timer = setTimeout(done, Math.max(1, ms))
      p.wake = done
    })
  }

  /** seen: 휴대폰이 보고 누른 그림 번호. 그사이 페이지 크기가 바뀌었으면 자리가 어긋나므로 누르기는 버린다 */
  private async input(viewer: string, staffId: string, raw: unknown, seen: number) {
    if (!Array.isArray(raw) || raw.length > PHONE_RELAY.inputsMax) throw wrong()
    const inputs = raw.map((e) => readInput(e, this.isMac))
    const isStale = seen < (this.frames.get(staffId)?.sizedAt ?? 0)
    for (const e of inputs) if (!isStale || (e.kind !== 'mouse' && e.kind !== 'wheel')) this.live.input(staffId, e, viewer)
    const isAsking = inputs.some((e) => (e.kind === 'mouse' && e.type === 'up') || (e.kind === 'key' && e.type === 'up' && (e.key === 'Enter' || e.key === 'Tab')))
    return isAsking ? { typing: await this.live.typing(staffId, viewer) } : {}
  }
}
