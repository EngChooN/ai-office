// 바깥 크롬 창에서 주소·탭이 바뀐 것을 누가 했는지 가린다. 크롬 없이 시험할 수 있는 순수 로직.
// 주소칸과 탭 줄은 페이지 밖이라 만지는 것이 들리지 않는다 — 대신 바뀐 결과를 보고, 페이지나 직원 도구가 일으킨 것이 아니면 대표가 바꾼 것으로 본다.
// 진짜 크롬에서 확인한 것 (2026-12-24)
// - 링크·스크립트·양식·새로고침 태그는 옮기기 전에 frameRequestedNavigation/frameScheduledNavigation을 낸다. 주소칸·뒤로 단추·직원 도구의 이동은 바로 frameStartedNavigating부터다
// - 같은 문서 안 이동은 주소칸·뒤로일 때만 frameStartedNavigating이 온다
// - 탭을 바꿔도 Target.*에는 아무 소식이 없다. 페이지의 visibilitychange로만 안다 (touchWatch)

type Params = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** 직원 도구의 명령이 일으킬 변화 */
type Cause = 'nav' | 'show' | 'open' | 'close'

interface Credit {
  cause: Cause
  /** 어느 탭인지 아는 것만 */
  tabId?: string
  until: number
}

/** 직원 도구의 이동·새 탭이 답이 온 뒤 늦게 보일 수 있는 시간 */
const LATE_MS = 500
/** 탭까지 맞춰 보는 것은 넉넉히 기다린다 */
const LATE_TAB_MS = 3000
/** 페이지·직원이 연 탭의 첫 이동은 그 탭을 연 쪽이 한 것이다 */
const FIRST_NAV_MS = 1000

const STAFF_CAUSE: Record<string, Cause> = {
  'Page.navigate': 'nav',
  'Page.reload': 'nav',
  'Page.navigateToHistoryEntry': 'nav',
  'Page.bringToFront': 'show',
  'Target.activateTarget': 'show',
  'Target.createTarget': 'open',
  'Target.closeTarget': 'close',
  'Page.close': 'close',
}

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
  private starts = new Map<string, Map<string, boolean>>()
  /** 같은 문서 안 이동이 시작됐고, 대표가 한 것인가 */
  private inPage = new Map<string, boolean>()
  /** 페이지·직원이 연 탭: 처음 보이기와 첫 이동을 이때까지만 봐준다 */
  private opened = new Map<string, { shown: number; nav: number }>()
  /** 지금 보이는 탭 */
  private shownId: string | null = null

  constructor(hooks: OutsideHooks, now: () => number = Date.now) {
    this.hooks = hooks
    this.now = now
  }

  /** 직원 도구가 명령을 보냈다. 답이 오면 돌려준 함수를 부른다 */
  staffCall(method: string, tabId: string | undefined, params: Params = {}): ((isFailed: boolean) => void) | undefined {
    const cause = STAFF_CAUSE[method]
    if (!cause) return
    const credit: Credit = { cause, tabId: cause === 'open' ? undefined : (params.targetId ?? tabId), until: Infinity }
    this.credits.push(credit)
    return (isFailed) => {
      credit.until = isFailed ? 0 : this.now() + (cause === 'show' || cause === 'close' ? LATE_TAB_MS : LATE_MS)
    }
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
      // 페이지의 history.back()은 뒤로 단추와 똑같이 보인다 — 직원이 방금 누른 탭이면 그 누르기가 한 것이다
      const isUser = !this.isCaused(tabId, params.url) && !(kind.startsWith('history') && this.hooks.isStaffInput(tabId))
      if (/sameDocument$/i.test(kind)) return void this.inPage.set(tabId, isUser)
      if (!this.starts.has(tabId)) this.starts.set(tabId, new Map())
      this.starts.get(tabId)!.set(params.loaderId, isUser)
    } else if (method === 'Page.frameNavigated') {
      const { frame } = params
      if (frame.parentId || frame.id !== tabId) return
      const isUser = this.starts.get(tabId)?.get(frame.loaderId) ?? !this.isCaused(tabId, frame.url)
      this.starts.delete(tabId)
      this.asked.delete(tabId)
      this.inPage.delete(tabId)
      if (isUser) this.hooks.changed()
    } else if (method === 'Page.navigatedWithinDocument') {
      if (params.frameId !== tabId || params.navigationType === 'historyApi') return
      const isUser = this.inPage.get(tabId)
      this.inPage.delete(tabId)
      this.asked.get(tabId)?.delete(params.url)
      if (isUser) this.hooks.changed()
    }
  }

  /** 새 탭이 생겼다. 페이지가 열었으면 연 탭이 적혀 온다 */
  created(tabId: string, openerId?: string) {
    if (!openerId && !this.take('open')) return this.hooks.changed()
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
    this.hooks.changed()
    return true
  }

  /** 탭이 닫혔다 */
  closed(tabId: string) {
    const isStaff = this.take('close', tabId) || this.hooks.isStaffInput(tabId)
    if (isStaff && this.shownId === tabId) this.credits.push({ cause: 'show', until: this.now() + LATE_TAB_MS })
    for (const m of [this.asked, this.starts, this.inPage, this.opened]) m.delete(tabId)
    if (!isStaff) this.hooks.changed()
  }

  /** 페이지나 직원 도구가 일으킨 이동인가 */
  private isCaused(tabId: string, url: string) {
    if (this.asked.get(tabId)?.delete(url) || this.take('nav', tabId)) return true
    const first = this.opened.get(tabId)
    const isFirst = !!first && this.now() < first.nav
    if (first) first.nav = 0
    return isFirst
  }

  /** 맞는 것이 있으면 하나 쓴다 — 한 번의 명령이 대표의 다음 조작까지 가리지 않게 */
  private take(cause: Cause, tabId?: string) {
    this.credits = this.credits.filter((c) => this.now() < c.until)
    const at = this.credits.findIndex((c) => c.cause === cause && (c.tabId === undefined || c.tabId === tabId))
    if (at < 0) return false
    this.credits.splice(at, 1)
    return true
  }
}
