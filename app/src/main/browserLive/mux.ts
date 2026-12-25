// 크롬 조종 통로 하나를 직원 도구와 앱 화면이 나눠 쓰게 한다 (CDP 나누기). 파일·크롬 없이 시험할 수 있는 순수 로직.
// 손님마다 크롬 안에 자기 세션을 따로 열어 주고, 번호(id)와 세션으로 답과 소식을 주인에게만 돌려준다.
// 대표가 직접 조작하는 동안에는 여기서도 직원 도구를 막는다 — 결재 쪽(hired.ts)에서 새어 나온 호출까지 멈추는 마지막 문

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface CdpMsg {
  id?: number
  method?: string
  params?: Record<string, any>
  sessionId?: string
  result?: any
  error?: { code: number; message: string }
}

export interface MuxHandle {
  send(msg: CdpMsg): void
  detach(): void
}

interface Client {
  kind: 'staff' | 'view'
  /** 이 손님의 브라우저 세션 (손님은 이 번호를 모른다) */
  root: string
  deliver: (msg: CdpMsg) => void
  /** 먼저 알려 줄 탭 — 직원 도구는 맨 처음 들은 탭을 지금 탭으로 삼는다 */
  firstTab?: () => string | null
  /** 붙는 동안(Target.setAutoAttach의 답이 올 때까지) 모아 둔 탭 소식 */
  tabNews?: CdpMsg[]
}

interface Call {
  client: Client | null
  id: number
  method: string
  sessionId?: string
  resolve?: (result: any) => void
  reject?: (e: Error) => void
  /** 답이 왔거나 더 기다리지 않는다 */
  done?: (isFailed: boolean, result?: Record<string, any>) => void
}

/** 대표가 조작하는 동안에도 직원 도구에 허용하는 것 — 새로 열린 탭을 붙이는 뒷정리뿐이다. 모르는 명령은 막는다 */
const HOUSEKEEPING = new Set([
  'Browser.getVersion',
  'Browser.setDownloadBehavior',
  'Target.setAutoAttach',
  'Target.setDiscoverTargets',
  'Target.getTargetInfo',
  'Target.detachFromTarget',
  'Page.enable',
  'Page.getFrameTree',
  'Page.setLifecycleEventsEnabled',
  'Page.addScriptToEvaluateOnNewDocument',
  'Page.createIsolatedWorld',
  'Page.setInterceptFileChooserDialog',
  'Page.stopScreencast',
  'Runtime.enable',
  'Runtime.addBinding',
  'Runtime.runIfWaitingForDebugger',
  'Runtime.releaseObject',
  'Log.enable',
  'Inspector.enable',
  'Network.enable',
  'Network.setCacheDisabled',
  'Network.setExtraHTTPHeaders',
  'Fetch.enable',
  'Fetch.disable',
  'Fetch.continueRequest',
  'Fetch.continueResponse',
  'Fetch.continueWithAuth',
  'Fetch.failRequest',
  'ServiceWorker.enable',
  'Emulation.setFocusEmulationEnabled',
  'Emulation.setEmulatedMedia',
])
export const isAllowedWhileUser = (method: string) => HOUSEKEEPING.has(method)

/** 직원이 지금 어느 탭을 쓰는지 알 수 있는 명령 */
const ACTS_ON_TAB = /^(Page\.(navigate|reload|navigateToHistoryEntry|bringToFront|captureScreenshot)|Input\.)/
/** 대표가 조작하는 동안 직원 도구가 받으면 안 되는 소식 (알림 창·파일 고르기는 대표가 처리한다) */
const DIALOG_OPEN = 'Page.javascriptDialogOpening'
const DIALOG_CLOSED = 'Page.javascriptDialogClosed'
const FILE_CHOOSER = 'Page.fileChooserOpened'

/** 직원 도구의 누르기·글쓰기가 페이지에 늦게 닿을 수 있는 시간: 답이 온 뒤 / 답을 기다리는 동안의 최대 */
const ECHO_MS = 500
const ECHO_MAX_MS = 3000
const isInput = (method: string) => method.startsWith('Input.')
/** 화면을 바꾸는 명령 — 대표가 바꾼 새 화면을 보기 전에는 막는다. 보는 데 쓰는 명령은 그대로 둔다 */
const CHANGES_PAGE = /^(Input\.|Page\.(navigate|reload|navigateToHistoryEntry|close)$|Target\.closeTarget$)/

/** 요청에 실린 글(비밀번호 등)을 뺀다 — 직원 도구의 '네트워크 기록'에 대표가 넣은 값이 남지 않게 */
export function withoutPostData(msg: CdpMsg): CdpMsg {
  const request = msg.params?.request
  if (!request || !(request.postData || request.postDataEntries || request.hasPostData)) return msg
  const { postData: _data, postDataEntries: _entries, hasPostData: _has, ...rest } = request
  return { ...msg, params: { ...msg.params, request: rest } }
}

export class CdpMux {
  private readonly write: (msg: CdpMsg) => void
  private readonly lockedMessage: () => string
  /** 직원 도구가 이 탭에서 움직였다 */
  onStaffTab: (targetId: string) => void = () => {}
  /** 직원 도구가 명령을 보냈다. 돌려준 함수는 답이 오면 부른다 */
  onStaffCall: (method: string, targetId: string | undefined, params?: Record<string, any>) => ((isFailed: boolean, result?: Record<string, any>) => void) | undefined = () => undefined
  /** 직원이 아직 새 화면을 보지 않았으면 그 까닭 — 이미 허락받아 도는 도구의 조작도 막는다 */
  staleMessage: string | null = null
  private nextId = 0
  /** 직원 도구가 마지막으로 누르거나 쓴 때 */
  private inputAt = 0
  private inputTab: string | undefined
  private calls = new Map<number, Call>()
  private owners = new Map<string, Client>()
  private tabOf = new Map<string, string>()
  private isLocked = false
  private heldDialogs = new Map<string, CdpMsg>()
  /** 직원 도구 세션마다 살아 있는 페이지 실행 자리(Runtime.executionContextCreated) */
  private contexts = new Map<string, Map<number, CdpMsg>>()
  /** 잠긴 동안 페이지 읽기를 거절한 세션 */
  private refusedPages = new Set<string>()

  constructor(write: (msg: CdpMsg) => void, lockedMessage: () => string = () => 'locked') {
    this.write = write
    this.lockedMessage = lockedMessage
  }

  /** 앱이 직접 부르는 명령 (세션 없음 = 크롬 전체) */
  call(method: string, params: Record<string, any> = {}, sessionId?: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId
      this.calls.set(id, { client: null, id, method, sessionId, resolve, reject })
      this.write({ id, method, params, ...(sessionId ? { sessionId } : {}) })
    })
  }

  async attach(kind: Client['kind'], deliver: (msg: CdpMsg) => void, firstTab?: () => string | null): Promise<MuxHandle> {
    const { sessionId: root } = (await this.call('Target.attachToBrowserTarget')) as { sessionId: string }
    const client: Client = { kind, root, deliver, firstTab }
    this.owners.set(root, client)
    return {
      send: (msg) => this.fromClient(client, msg),
      detach: () => {
        for (const [sid, c] of this.owners) if (c === client) this.forget(sid)
        for (const [id, call] of this.calls) if (call.client === client && this.calls.delete(id)) call.done?.(false)
        this.call('Target.detachFromTarget', { sessionId: root }).catch(() => {})
      },
    }
  }

  /** 지금 페이지에서 들린 누르기·글쓰기가 직원 도구의 것일 수 있나 */
  isStaffInput(tabId?: string, now = Date.now()) {
    if (tabId && this.inputTab !== tabId) return false
    const isPending = [...this.calls.values()].some((c) => c.client?.kind === 'staff' && isInput(c.method))
    return now - this.inputAt < (isPending ? ECHO_MAX_MS : ECHO_MS)
  }

  /** 대표가 조작을 시작·끝낸다. 시작할 때 직원 도구가 기다리던 답은 모두 실패로 돌려준다 (늦게 온 화면 내용도 버린다) */
  setLocked(isLocked: boolean) {
    if (this.isLocked === isLocked) return
    this.isLocked = isLocked
    if (isLocked) {
      for (const [id, call] of this.calls) {
        if (call.client?.kind !== 'staff' || isAllowedWhileUser(call.method)) continue
        this.calls.delete(id)
        call.done?.(false)
        this.refuse(call.client, call)
      }
      return
    }
    // 대표가 열어 둔 채 돌려준 알림 창은 이제 직원 도구가 안다
    for (const msg of this.heldDialogs.values()) this.toOwner(msg)
    this.heldDialogs.clear()
    for (const sid of this.refusedPages) this.renewContexts(sid)
    this.refusedPages.clear()
  }

  /**
   * Playwright는 페이지를 처음 읽다 거절되면 그 실패를 외워 돌려받은 뒤에도 계속 실패한다
   * — 실행 자리가 새로 생긴 것처럼 다시 알려 처음부터 읽게 한다
   */
  private renewContexts(sessionId: string) {
    const live = this.contexts.get(sessionId)
    const client = this.owners.get(sessionId)
    if (!live?.size || !client) return
    client.deliver({ method: 'Runtime.executionContextsCleared', sessionId, params: {} })
    for (const msg of live.values()) client.deliver(msg)
  }

  private noteContext({ method, sessionId = '', params }: CdpMsg) {
    if (method === 'Runtime.executionContextCreated') {
      if (!this.contexts.has(sessionId)) this.contexts.set(sessionId, new Map())
      this.contexts.get(sessionId)!.set(params?.context.id, { method, sessionId, params })
    } else if (method === 'Runtime.executionContextDestroyed') this.contexts.get(sessionId)?.delete(params?.executionContextId)
    else if (method === 'Runtime.executionContextsCleared') this.contexts.delete(sessionId)
  }

  receive(msg: CdpMsg) {
    if (msg.id !== undefined) return this.answer(msg)
    const { method = '', params = {} } = msg
    if (method === 'Target.attachedToTarget') {
      // 손님이 연 브라우저 세션 자체의 소식은 아무도 필요 없다
      const parent = msg.sessionId ? this.owners.get(msg.sessionId) : undefined
      if (!parent || params.targetInfo?.type === 'browser') return
      this.owners.set(params.sessionId, parent)
      const tab = params.targetInfo?.type === 'page' ? params.targetInfo.targetId : this.tabOf.get(msg.sessionId!)
      if (tab) this.tabOf.set(params.sessionId, tab)
      if (parent.tabNews && msg.sessionId === parent.root) return void parent.tabNews.push(msg)
    }
    this.toOwner(msg)
    if (method === 'Target.detachedFromTarget') this.forget(params.sessionId)
  }

  /** 크롬이 꺼졌다 — 기다리던 답을 모두 끝낸다 */
  dispose() {
    for (const call of this.calls.values()) call.reject?.(new Error('browser closed'))
    this.calls.clear()
    this.owners.clear()
    this.tabOf.clear()
    this.heldDialogs.clear()
    this.contexts.clear()
    this.refusedPages.clear()
  }

  private forget(sessionId: string) {
    this.owners.delete(sessionId)
    this.tabOf.delete(sessionId)
    this.heldDialogs.delete(sessionId)
    this.contexts.delete(sessionId)
    this.refusedPages.delete(sessionId)
  }

  private toOwner(msg: CdpMsg) {
    const client = msg.sessionId ? this.owners.get(msg.sessionId) : undefined
    if (!client) return
    if (client.kind === 'staff') this.noteContext(msg)
    if (client.kind === 'staff' && this.isLocked) {
      const { method } = msg
      if (method === DIALOG_OPEN) return void this.heldDialogs.set(msg.sessionId!, msg)
      if (method === DIALOG_CLOSED && this.heldDialogs.delete(msg.sessionId!)) return
      if (method === FILE_CHOOSER || method === 'Page.screencastFrame') return
      if (method === 'Network.requestWillBeSent' || method === 'Fetch.requestPaused') msg = withoutPostData(msg)
    }
    client.deliver(this.outward(client, msg))
  }

  /** 손님의 브라우저 세션 번호는 떼고 준다 — 손님에게는 크롬에 바로 붙은 것처럼 보인다 */
  private outward(client: Client, msg: CdpMsg): CdpMsg {
    if (msg.sessionId !== client.root) return msg
    const { sessionId: _root, ...rest } = msg
    return rest
  }

  private answer(msg: CdpMsg) {
    const call = this.calls.get(msg.id!)
    if (!call) return
    this.calls.delete(msg.id!)
    call.done?.(!!msg.error, msg.result)
    if (call.client) {
      const { sessionId: _sid, ...rest } = msg
      if (call.client.kind === 'staff' && isInput(call.method)) this.inputAt = Date.now()
      this.tellTabs(call)
      call.client.deliver({ ...rest, id: call.id, ...(call.sessionId ? { sessionId: call.sessionId } : {}) })
    } else if (msg.error) call.reject?.(new Error(msg.error.message))
    else call.resolve?.(msg.result)
  }

  /** 모아 둔 탭 소식을 지금 보고 있는 탭부터 전한다 */
  private tellTabs({ client, method, sessionId }: Call) {
    if (method !== 'Target.setAutoAttach' || sessionId || !client?.tabNews) return
    const first = client.firstTab?.()
    const news = client.tabNews
    client.tabNews = undefined
    const isFirst = (m: CdpMsg) => Number(m.params?.targetInfo?.targetId === first)
    for (const m of news.sort((a, b) => isFirst(b) - isFirst(a))) this.toOwner(m)
  }

  private refuse(client: Client, call: Pick<Call, 'id' | 'sessionId'>) {
    if (call.sessionId) this.refusedPages.add(call.sessionId)
    client.deliver({ id: call.id, ...(call.sessionId ? { sessionId: call.sessionId } : {}), error: { code: -32000, message: this.lockedMessage() } })
  }

  private fromClient(client: Client, msg: CdpMsg) {
    const { id = 0, method = '', params, sessionId } = msg
    // 남의 세션 번호를 대면 답하지 않는다
    if (sessionId && this.owners.get(sessionId) !== client) return client.deliver({ id, sessionId, error: { code: -32001, message: 'Session with given id not found.' } })
    if (client.kind === 'staff') {
      // 크롬을 끄는 것은 앱만 한다 (직원 도구가 끊을 때 대표가 보던 화면까지 사라지지 않게)
      if (method === 'Browser.close') return client.deliver({ id, result: {} })
      if (this.isLocked && !isAllowedWhileUser(method)) return this.refuse(client, { id, sessionId })
      if (this.staleMessage !== null && CHANGES_PAGE.test(method)) return client.deliver({ id, ...(sessionId ? { sessionId } : {}), error: { code: -32000, message: this.staleMessage } })
      const tab = sessionId && ACTS_ON_TAB.test(method) ? this.tabOf.get(sessionId) : undefined
      if (tab) this.onStaffTab(tab)
      if (isInput(method)) {
        this.inputAt = Date.now()
        this.inputTab = sessionId && this.tabOf.get(sessionId)
      }
    }
    if (client.firstTab && method === 'Target.setAutoAttach' && !sessionId) client.tabNews ??= []
    const n = ++this.nextId
    this.calls.set(n, { client, id, method, sessionId, done: client.kind === 'staff' ? this.onStaffCall(method, sessionId && this.tabOf.get(sessionId), params) : undefined })
    this.write({ id: n, method, ...(params ? { params } : {}), sessionId: sessionId ?? client.root })
  }
}
