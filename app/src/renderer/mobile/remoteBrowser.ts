// 휴대폰·다른 PC 창의 window.officeBrowser: PC 창과 같은 모양을 셸의 browser 메시지(POST /v2/browser)로 만든다.
// 그림은 한 장을 다 받은 뒤 다음 장을 묻고(가장 새 것만 온다), 누르기·밀기는 묶어서 한 번에 하나씩 보낸다.
// DOM·React를 쓰지 않는다 — 안내·복사는 handlers로 받는다 (scripts/browserPhone.test.mts)
import type { BrowserElement, BrowserFrame, BrowserInput, BrowserOpened, BrowserSelect, BrowserTyping, BrowserViewState, OfficeBrowserApi, PaneSize, PhoneBrowserView } from '../../shared/browserView.ts'
import { t } from '../../shared/i18n/index.ts'
import type { Bridge, BridgeError } from './bridge.ts'

export interface RemoteBrowserHandlers {
  notice(text: string): void
  copyText(text: string): Promise<boolean>
  /** 다른 PC를 보는 창 (방 브라우저만) */
  isRoomsOnly?: boolean
}

/** 이 통로를 모르는 예전 PC: 휴대폰에는 404, 다른 PC에는 403으로 답한다 */
const isUnknown = (e: unknown) => ['not_found', 'scope_denied'].includes((e as BridgeError).code)

const RETRY_MS = 1000
/** 긴 붙여넣기는 이만큼씩 나눠 보낸다 (글자 수) */
const TEXT_CHUNK = 8000
/** 한 번에 보내는 입력: 개수와 글자 수 */
const BATCH_MAX = 100
const BATCH_CHARS = 16_000

/** 긴 글을 나눈다. 두 칸짜리 글자(이모지) 가운데서는 자르지 않는다 */
export function splitText(text: string, size = TEXT_CHUNK): string[] {
  const parts: string[] = []
  for (let at = 0; at < text.length; ) {
    let end = Math.min(text.length, at + size)
    if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--
    parts.push(text.slice(at, end))
    at = end
  }
  return parts
}

/** 아직 못 보낸 것 뒤에 붙인다. 이어지는 움직임·밀기·조합 중인 글은 하나로 묶는다 */
export function pushInput(queue: BrowserInput[], e: BrowserInput): void {
  const last = queue.at(-1)
  if (e.kind === 'text') queue.push(...splitText(e.text).map((text) => ({ kind: 'text' as const, text })))
  else if ((last?.kind === 'mouse' && last.type === 'move' && e.kind === 'mouse' && e.type === 'move') || (last?.kind === 'compose' && e.kind === 'compose')) queue[queue.length - 1] = e
  else if (last?.kind === 'wheel' && e.kind === 'wheel') queue[queue.length - 1] = { ...e, dx: last.dx + e.dx, dy: last.dy + e.dy }
  else queue.push(e)
}

/** 앞에서부터 한 번에 보낼 만큼 꺼낸다 */
export function takeBatch(queue: BrowserInput[]): BrowserInput[] {
  let chars = 0
  let n = 0
  while (n < queue.length && n < BATCH_MAX) {
    const e = queue[n]
    chars += e.kind === 'text' || e.kind === 'compose' ? e.text.length : 0
    if (n > 0 && chars > BATCH_CHARS) break
    n++
  }
  return queue.splice(0, n)
}

export interface RemoteBrowser {
  api: OfficeBrowserApi
  /** 앱이 화면에 보이는지 — 내려가 있는 동안은 그림을 묻지 않는다 */
  setShown(isShown: boolean): void
}

export function createRemoteBrowser(bridge: Bridge, h: RemoteBrowserHandlers): RemoteBrowser {
  let me = ''
  let isOldPc = false
  let isConnected = false
  let isShown = true
  let target: { staffId: string; size: PaneSize } | null = null
  /** 보는 것이 바뀔 때마다 1씩 — 앞의 되풀이는 스스로 끝난다 */
  let round = 0
  let seen = 0
  let wake: (() => void) | null = null
  const queue: BrowserInput[] = []
  let isSending = false
  /** 보는 직원이 바뀌거나 닫힐 때마다 1씩 (크기만 바뀌면 그대로) — 앞 화면에 보낸 요청의 늦은 답은 버린다 */
  let seat = 0

  const listeners = <T>() => {
    const set = new Set<(v: T) => void>()
    return { emit: (v: T) => set.forEach((cb) => cb(v)), on: (cb: (v: T) => void) => (set.add(cb), () => void set.delete(cb)) }
  }
  const states = listeners<BrowserViewState[]>()
  const frames = listeners<BrowserFrame>()
  const selects = listeners<BrowserSelect>()
  const typings = listeners<BrowserTyping>()

  const call = (method: string, ...args: unknown[]) => bridge.request({ type: 'browser', method, args })
  /** 버튼 하나를 눌렀을 때: 실패하면 이유를 알린다 */
  const press = async (method: string, ...args: unknown[]) => {
    try {
      return await call(method, ...args)
    } catch (raw) {
      if ((raw as BridgeError).code !== 'duplicate_call') h.notice(t(isUnknown(raw) ? 'shell.pcUpdateFeature' : 'browserView.phone.failed'))
      return null
    }
  }
  const readStates = async () => {
    const r = (await call('state')) as { me: string; states: BrowserViewState[] }
    isOldPc = false
    me = r.me
    states.emit(r.states)
    return r.states
  }

  const canPoll = () => isConnected && isShown && !isOldPc
  const pause = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms)
      wake = () => (clearTimeout(timer), resolve())
    })
  const follow = async (mine: number) => {
    while (mine === round && target) {
      if (!canPoll()) {
        await pause(60_000)
        continue
      }
      const { staffId, size } = target
      try {
        const v = (await call('watch', staffId, size, seen)) as PhoneBrowserView
        if (mine !== round) return
        seen = v.seq
        if (v.frame) frames.emit(v.frame)
        if (v.select) selects.emit(v.select)
        if (v.isFileBlocked) h.notice(t('browserView.phone.noFiles'))
      } catch (raw) {
        if (mine !== round) return
        if (isUnknown(raw)) isOldPc = true
        await pause(RETRY_MS)
      }
    }
  }

  const flush = async () => {
    if (isSending) return
    isSending = true
    while (queue.length && target) {
      const { staffId } = target
      const mine = seat
      try {
        const r = (await call('input', staffId, takeBatch(queue), seen)) as { typing?: BrowserTyping }
        if (mine === seat && r.typing !== undefined) typings.emit(r.typing)
      } catch (raw) {
        if ((raw as BridgeError).code === 'duplicate_call' || mine !== seat) continue
        // 끊긴 사이 쌓인 누르기가 나중에 한꺼번에 들어가지 않게 버린다
        queue.length = 0
        h.notice(t('browserView.phone.failed'))
      }
    }
    queue.length = 0
    isSending = false
  }

  bridge.on((msg) => {
    if (msg.type === 'event' && msg.name === 'browserState') return states.emit(msg.data as BrowserViewState[])
    if (msg.type === 'connection') {
      isConnected = msg.state === 'open'
      wake?.()
    }
    // 연결될 때마다 다시 읽는다. 예전 PC는 이 통로를 모른다(404) — 그때는 누를 때 업데이트 안내가 나온다
    if ((msg.type === 'connection' && msg.state === 'open') || msg.type === 'resync') {
      readStates().catch((e: BridgeError) => {
        if (isUnknown(e)) isOldPc = true
      })
    }
  })

  return {
    setShown(next) {
      isShown = next
      wake?.()
    },
    api: {
      isRoomsOnly: h.isRoomsOnly,
      me: () => me,
      state: readStates,
      onState: states.on,
      onFrame: frames.on,
      onSelect: selects.on,
      onTyping: typings.on,
      async watch(staffId, size) {
        const wasWatching = target !== null
        if ((staffId && size ? staffId : null) !== (target?.staffId ?? null)) {
          seat++
          queue.length = 0
        }
        target = staffId && size ? { staffId, size } : null
        const mine = ++round
        seen = 0
        wake?.()
        if (target) void follow(mine)
        else if (wasWatching && isConnected && !isOldPc) await call('leave').catch(() => {})
      },
      open: async (staffId) => (await press('open', staffId)) as BrowserOpened | null,
      look: async (staffId, look) => void (await press('look', staffId, look)),
      take: async (staffId) => void (await press('take', staffId)),
      give: async (staffId) => void (await press('give', staffId)),
      close: async (staffId) => void (await press('close', staffId)),
      // 바깥 창으로 꺼내기는 PC에서만 (화면에도 버튼이 없다)
      move: async () => {},
      nav: async (staffId, nav) => void (await press('nav', staffId, nav)),
      tab: async (staffId, action) => void (await press('tab', staffId, action)),
      history: async (staffId) => ((await press('history', staffId)) as Awaited<ReturnType<OfficeBrowserApi['history']>>) ?? [],
      dialog: async (staffId, isAccepted, text) => void (await press('dialog', staffId, isAccepted, ...(text === undefined ? [] : [text]))),
      choose: async (staffId, index) => void (await press('choose', staffId, index)),
      // 가리키는 동안 여러 번 묻는다 — 못 읽어도 매번 알리지 않는다
      element: async (staffId, at) => (await call('element', staffId, at).catch(() => null)) as BrowserElement | null,
      async copy(staffId) {
        const text = await press('copy', staffId)
        if (typeof text !== 'string') return
        const isCopied = text !== '' && (await h.copyText(text))
        h.notice(t(isCopied ? (h.isRoomsOnly ? 'browserView.copiedText' : 'browserView.phone.copied') : 'browserView.phone.nothingToCopy'))
      },
      input(staffId, input) {
        if (target?.staffId !== staffId) return
        pushInput(queue, input)
        void flush()
      },
    },
  }
}
