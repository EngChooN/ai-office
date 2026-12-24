// 바깥 크롬 창에서 주소·탭이 바뀐 것을 누가 했는지 가린다. 크롬 없이 시험할 수 있는 순수 로직.
// 주소칸과 탭 줄은 페이지 밖이라 만지는 것이 들리지 않는다 — 대신 바뀐 결과를 보고, 페이지나 직원 도구가 일으킨 것이 아니면 대표가 바꾼 것으로 본다.
// 진짜 크롬에서 확인한 것 (2026-12-24)
// - 링크·스크립트·양식·새로고침 태그는 옮기기 전에 frameRequestedNavigation/frameScheduledNavigation을 낸다. 주소칸·뒤로 단추·직원 도구의 이동은 바로 frameStartedNavigating부터다
// - 같은 문서 안 이동은 주소칸·뒤로일 때만 frameStartedNavigating이 온다
// - 탭을 바꿔도 Target.*에는 아무 소식이 없다. 페이지의 visibilitychange로만 안다 (touchWatch)
// - 직원 명령이 일으킨 소식의 순서: 이동은 시작 → 답(loaderId) → 완료, 새 탭은 생김 → 답(targetId), 탭 전환·닫기는 답 → 보임·닫힘
// - 이동이 겹치면 앞의 것이 취소되고(답에 errorText) 뒤의 것만 완료된다. 리다이렉트는 시작에 요청한 주소, 완료에 도착한 주소가 오고 loaderId는 같다
// - 새로고침·뒤로·같은 문서 안 이동은 답에 loaderId가 없다 → 이동 종류와 주소로 맞춘다. 보관해 둔 화면을 되살리는 뒤로 가기는 완료의 loaderId가 시작과 다르다
// 맞는 명령을 찾지 못하면 대표가 바꾼 것으로 본다 — 직원이 화면을 한 번 더 볼 뿐이다

type Params = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** 직원 도구의 명령이 일으킬 변화 */
type Cause = 'nav' | 'reload' | 'history' | 'show' | 'open' | 'close'

interface Credit {
  cause: Cause
  /** 어느 탭인지 아는 것만 */
  tabId?: string
  /** 가려는 주소 (이동·뒤로) */
  url?: string
  /** 답이 오기 전에 끝난, 주소가 같은 이동 — 답의 loaderId를 보고 정한다 */
  held?: string
  isAnswered?: boolean
  until: number
}

interface Start {
  url: string
  isHistory: boolean
  /** 대표가 한 것인가 */
  isUser: boolean
}

/** 직원 도구의 이동·새 탭이 답이 온 뒤 늦게 보일 수 있는 시간 */
const LATE_MS = 500
/** 탭까지 맞춰 보는 것은 넉넉히 기다린다 */
const LATE_TAB_MS = 3000
/** 페이지·직원이 연 탭의 첫 이동은 그 탭을 연 쪽이 한 것이다 */
const FIRST_NAV_MS = 1000

const STAFF_CAUSE: Record<string, Cause> = {
  'Page.navigate': 'nav',
  'Page.reload': 'reload',
  'Page.navigateToHistoryEntry': 'history',
  'Page.bringToFront': 'show',
  'Target.activateTarget': 'show',
  'Target.createTarget': 'open',
  'Target.closeTarget': 'close',
  'Page.close': 'close',
}

/** 크롬이 소식에 적는 모양으로 (`/a b` → `/a%20b`) */
const tidy = (url: string) => URL.parse(url)?.href ?? url
const bare = (url: string) => url.replace(/#.*$/, '')

interface OutsideHooks {
  /** 방금 직원 도구가 이 탭을 누르거나 썼나 */
  isStaffInput(tabId: string): boolean
  /** 대표가 바꿨다 (또는 누가 바꿨는지 알 수 없다) */
  changed(): void
}

export class OutsideWatch {
  private readonly hooks: OutsideHooks
  private readonly now: () => number
  private credits: Credit[] = []
  /** 페이지가 스스로 옮기겠다고 한 주소 (탭마다) */
  private asked = new Map<string, Set<string>>()
  /** 시작된 이동마다 대표가 한 것인가 (탭 → loaderId) */
  private starts = new Map<string, Map<string, Start>>()
  /** 시작된 같은 문서 안 이동마다 대표가 한 것인가 (탭 → 주소) */
  private inPage = new Map<string, Map<string, boolean>>()
  /** 직원 도구가 읽어 간 방문 기록 (탭 → 기록 번호 → 주소) */
  private entries = new Map<string, Map<number, string>>()
  /** 직원의 새 탭 명령에 답이 오기 전에 생긴 탭 — 답의 targetId를 보고 정한다 */
  private unsure = new Set<string>()
  /** 페이지·직원이 연 탭: 처음 보이기와 첫 이동을 이때까지만 봐준다 */
  private opened = new Map<string, { shown: number; nav: number }>()
  /** 지금 보이는 탭 */
  private shownId: string | null = null

  constructor(hooks: OutsideHooks, now: () => number = Date.now) {
    this.hooks = hooks
    this.now = now
  }

  /** 직원 도구가 명령을 보냈다. 답이 오면 돌려준 함수를 부른다 */
  staffCall(method: string, tabId: string | undefined, params: Params = {}): ((isFailed: boolean, result?: Params) => void) | undefined {
    if (method === 'Page.getNavigationHistory' && tabId) {
      return (_isFailed, result) => {
        if (result?.entries) this.entries.set(tabId, new Map(result.entries.map((e: Params) => [e.id, e.url])))
      }
    }
    const cause = STAFF_CAUSE[method]
    if (!cause) return
    const target: string | undefined = cause === 'open' ? undefined : (params.targetId ?? tabId)
    // 안쪽 틀만 옮기는 것은 주소를 바꾸지 않는다. 이미 보이는 탭을 고르면 아무 소식도 없다
    if (cause === 'nav' && params.frameId && params.frameId !== target) return
    if (cause === 'show' && target === this.shownId) return
    const url = cause === 'history' ? this.entries.get(target ?? '')?.get(params.entryId) : params.url
    const credit: Credit = { cause, tabId: target, url: url && tidy(url), until: Infinity }
    this.credits.push(credit)
    return (isFailed, result) => {
      credit.isAnswered = true
      credit.until = isFailed ? 0 : this.now() + (cause === 'show' || cause === 'close' ? LATE_TAB_MS : LATE_MS)
      if (cause === 'nav') this.navigated(credit, result?.loaderId)
      if (cause === 'open') this.openedBy(credit, isFailed ? undefined : result?.targetId, !!params.background)
    }
  }

  /** 직원의 이동에 답이 왔다: 어느 이동이 직원 것인지 이제 확실하다 */
  private navigated(credit: Credit, loaderId?: string) {
    if (loaderId) {
      credit.until = 0
      const starts = this.startsOf(credit.tabId!)
      const start = starts.get(loaderId)
      if (start) start.isUser = false
      else if (credit.held !== loaderId) starts.set(loaderId, { url: credit.url ?? '', isHistory: false, isUser: false })
    }
    if (credit.held && credit.held !== loaderId) this.hooks.changed()
  }

  /** 직원의 새 탭에 답이 왔다: 기다리던 다른 직원 명령이 없으면 남은 탭은 대표가 열었다 */
  private openedBy(credit: Credit, targetId: string | undefined, isBackground: boolean) {
    credit.tabId = targetId
    if (!targetId) credit.until = 0
    else if (this.unsure.delete(targetId)) {
      credit.until = 0
      this.limitFirst(targetId, credit.url, isBackground)
    }
    if (this.credits.some((c) => c.cause === 'open' && !c.isAnswered)) return
    const others = [...this.unsure]
    this.unsure.clear()
    for (const id of others) this.opened.delete(id)
    if (others.length) this.hooks.changed()
  }

  /** 빈 탭은 스스로 옮기지 않고, 뒤에 연 탭은 스스로 보이지 않는다 — 그 뒤의 것은 봐주지 않는다 */
  private limitFirst(tabId: string, url: string | undefined, isBackground: boolean) {
    const first = this.opened.get(tabId)
    if (first && (!url || url === 'about:blank')) first.nav = 0
    if (first && isBackground) first.shown = 0
  }

  /** 탭이나 그 안의 틀에서 온 Page.* 소식. 바탕 틀의 번호는 탭 번호와 같다 */
  page(tabId: string, method: string, params: Params) {
    if (method === 'Page.frameRequestedNavigation' || method === 'Page.frameScheduledNavigation') {
      if (params.frameId !== tabId || (params.disposition && params.disposition !== 'currentTab')) return
      if (!this.asked.has(tabId)) this.asked.set(tabId, new Set())
      this.asked.get(tabId)!.add(params.url)
    } else if (method === 'Page.frameStartedNavigating') {
      if (params.frameId !== tabId) return
      const kind = String(params.navigationType)
      const isHistory = kind.startsWith('history')
      const isInPage = /sameDocument$/i.test(kind)
      const isUser = !this.isCaused(tabId, params.url, isHistory ? 'history' : kind.startsWith('reload') ? 'reload' : isInPage ? 'nav' : undefined)
      if (isInPage) {
        if (!this.inPage.has(tabId)) this.inPage.set(tabId, new Map())
        const inPage = this.inPage.get(tabId)!
        return void inPage.set(params.url, isUser || !!inPage.get(params.url))
      }
      // 다른 문서로 가는 직원의 이동은 곧 올 답의 loaderId로 바로잡는다
      const isKnown = this.starts.get(tabId)?.get(params.loaderId)?.isUser === false
      this.startsOf(tabId).set(params.loaderId, { url: params.url, isHistory, isUser: isUser && !isKnown })
    } else if (method === 'Page.frameNavigated') {
      const { frame } = params
      if (frame.parentId || frame.id !== tabId) return
      const starts = this.startsOf(tabId)
      const isRestored = params.type === 'BackForwardCacheRestore'
      const id = isRestored ? [...starts].findLast(([, s]) => s.isHistory && bare(s.url) === bare(frame.url))?.[0] : frame.loaderId
      const start = starts.get(id ?? '')
      // 끝난 것과 그 전에 시작한 것만 지운다 — 뒤에 시작한 이동은 아직 남아 있다
      if (start) for (const key of [...starts.keys()]) if (starts.delete(key) && key === id) break
      this.asked.delete(tabId)
      if (start ? !start.isUser : this.isFirstNav(tabId)) return
      const waiting = start && this.credits.find((c) => c.cause === 'nav' && c.tabId === tabId && !c.isAnswered && !c.held && c.url === start.url)
      if (waiting) waiting.held = frame.loaderId
      else this.hooks.changed()
    } else if (method === 'Page.navigatedWithinDocument') {
      if (params.frameId !== tabId || params.navigationType === 'historyApi') return
      const isUser = this.inPage.get(tabId)?.get(params.url)
      this.inPage.get(tabId)?.delete(params.url)
      this.asked.get(tabId)?.delete(params.url)
      if (isUser) this.hooks.changed()
    }
  }

  /** 새 탭이 생겼다. 페이지가 열었으면 연 탭이 적혀 온다 */
  created(tabId: string, openerId?: string) {
    if (!openerId) {
      const own = this.credits.find((c) => c.cause === 'open' && c.tabId === tabId && this.now() < c.until)
      const isWaiting = this.credits.some((c) => c.cause === 'open' && !c.isAnswered)
      if (own) own.until = 0
      else if (isWaiting) this.unsure.add(tabId)
      else return this.hooks.changed()
    }
    this.opened.set(tabId, { shown: this.now() + LATE_TAB_MS, nav: this.now() + FIRST_NAV_MS })
  }

  /** 이 탭이 보이기 시작했다. 대표가 탭을 바꿨으면 true (창을 줄였다 편 것은 같은 탭이다) */
  shown(tabId: string): boolean {
    if (this.shownId === tabId) return false
    const was = this.shownId
    const isFirst = was === null
    this.shownId = tabId
    const first = this.opened.get(tabId)
    const isOpened = !!first && this.now() < first.shown
    if (first) first.shown = 0
    // 직원이 닫은 탭의 옆 탭이 보이는 것은 탭 번호 없는 'show'로 맡겨 둔다
    // 닫힌 소식보다 먼저 올 수도 있다
    const isClosing = this.credits.some((c) => c.cause === 'close' && c.tabId === was && this.now() < c.until)
    if (isFirst || isOpened || isClosing || this.take('show', tabId)) return false
    // 직원이 고른 탭이 끝내 안 보였을 수 있다 — 대표가 나중에 그 탭으로 가는 것까지 봐주지 않는다
    for (const c of this.credits) if (c.cause === 'show' && c.isAnswered) c.until = Math.min(c.until, this.now() + LATE_MS)
    this.hooks.changed()
    return true
  }

  /** 탭이 닫혔다 */
  closed(tabId: string) {
    const isStaff = this.take('close', tabId) || this.hooks.isStaffInput(tabId)
    if (isStaff && this.shownId === tabId) this.credits.push({ cause: 'show', isAnswered: true, until: this.now() + LATE_TAB_MS })
    for (const m of [this.asked, this.starts, this.inPage, this.opened, this.entries, this.unsure]) m.delete(tabId)
    if (!isStaff) this.hooks.changed()
  }

  private startsOf(tabId: string) {
    if (!this.starts.has(tabId)) this.starts.set(tabId, new Map())
    return this.starts.get(tabId)!
  }

  /** 페이지나 직원 도구가 일으킨 이동인가. cause는 시작할 때 바로 맞춰 볼 직원 명령 */
  private isCaused(tabId: string, url: string, cause?: 'nav' | 'reload' | 'history') {
    if (this.asked.get(tabId)?.delete(url)) return true
    if (cause && this.take(cause, tabId, cause === 'reload' ? undefined : url)) return true
    // 페이지의 history.back()은 뒤로 단추와 똑같이 보인다 — 직원이 방금 누른 탭이면 그 누르기가 한 것이다
    if (cause === 'history' && this.hooks.isStaffInput(tabId)) return true
    const isFirst = this.isFirstNav(tabId)
    const first = this.opened.get(tabId)
    if (first) first.nav = 0
    return isFirst
  }

  private isFirstNav(tabId: string) {
    return this.now() < (this.opened.get(tabId)?.nav ?? 0)
  }

  /** 맞는 것이 있으면 하나 쓴다 — 한 번의 명령이 대표의 다음 조작까지 가리지 않게 */
  private take(cause: Cause, tabId: string, url?: string) {
    this.credits = this.credits.filter((c) => !c.isAnswered || this.now() < c.until)
    const at = this.credits.findIndex((c) => c.cause === cause && (c.tabId === undefined || c.tabId === tabId) && (url === undefined || c.url === tidy(url)))
    if (at < 0) return false
    this.credits.splice(at, 1)
    return true
  }
}
