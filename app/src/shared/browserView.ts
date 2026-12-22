// 앱 안 브라우저(직원 크롬을 오른쪽 칸에서 보기·직접 조작)의 화면 ↔ 앱 뒤쪽 약속. PC 창 전용이라 OfficeApi(휴대폰·원격 공용) 밖에 둔다

export interface BrowserTab {
  id: string
  title: string
  url: string
}

/** 알림·확인·입력 창 (페이지가 띄운 것) */
export interface BrowserDialog {
  type: 'alert' | 'confirm' | 'prompt' | 'beforeunload'
  message: string
  value: string
}

export interface BrowserViewState {
  staffId: string
  /** starting: 켜는·옮기는 중 · live: 켜져 있음 */
  status: 'starting' | 'live'
  /** inside: 앱 안 칸 · window: 바깥 크롬 창으로 꺼냄 */
  place: 'inside' | 'window'
  /** 지금 누가 조작하나 — 한 번에 한쪽만 */
  owner: 'staff' | 'user'
  tabs: BrowserTab[]
  activeId: string | null
  dialog: BrowserDialog | null
}

/** 중계 그림 한 장 (JPEG base64). 화면에만 그리고 어디에도 저장하지 않는다 */
export interface BrowserFrame {
  staffId: string
  data: string
}

export interface BrowserPageEntry {
  id: number
  title: string
  url: string
  isCurrent: boolean
}

/** 칸 크기 (CSS px)와 화면 배율 */
export interface PaneSize {
  width: number
  height: number
  scale: number
}

/** 누르기 자리는 그림 안 비율(0~1)로 보낸다 */
export type BrowserInput =
  | { kind: 'mouse'; type: 'move' | 'down' | 'up'; x: number; y: number; button: 'left' | 'middle' | 'right' | 'none'; buttons: number; clicks: number; modifiers: number }
  | { kind: 'wheel'; x: number; y: number; dx: number; dy: number; modifiers: number }
  | { kind: 'key'; type: 'down' | 'up'; key: string; code: string; keyCode: number; text: string; modifiers: number; commands: string[] }
  /** 다 쓴 글 (한글 조합 끝·붙여넣기) */
  | { kind: 'text'; text: string }
  /** 조합 중인 글 */
  | { kind: 'compose'; text: string }

/** 고르기 칸(select)을 눌렀을 때 — 숨긴 크롬은 목록 창을 그림에 안 담아서 앱이 대신 그린다 */
export interface BrowserSelect {
  staffId: string
  options: { label: string; isDisabled: boolean }[]
  selected: number
  /** 칸 자리 (그림 안 비율) */
  x: number
  y: number
  width: number
  height: number
}

export type BrowserNav = { to: 'back' | 'forward' | 'reload' } | { to: 'url'; url: string } | { to: 'entry'; id: number }
export type BrowserTabAction = { do: 'new' } | { do: 'show' | 'close'; id: string }

export interface OfficeBrowserApi {
  state(): Promise<BrowserViewState[]>
  onState(cb: (states: BrowserViewState[]) => void): () => void
  onFrame(cb: (frame: BrowserFrame) => void): () => void
  onSelect(cb: (select: BrowserSelect) => void): () => void
  /** 보고 있는 직원 (하나만 중계한다). null이면 중계를 멈춘다 */
  watch(staffId: string | null, size?: PaneSize): Promise<void>
  take(staffId: string): Promise<void>
  give(staffId: string): Promise<void>
  /** 바깥 창으로 꺼내기 / 앱 안으로 가져오기 */
  move(staffId: string, place: BrowserViewState['place']): Promise<void>
  nav(staffId: string, nav: BrowserNav): Promise<void>
  tab(staffId: string, action: BrowserTabAction): Promise<void>
  history(staffId: string): Promise<BrowserPageEntry[]>
  dialog(staffId: string, isAccepted: boolean, text?: string): Promise<void>
  choose(staffId: string, index: number): Promise<void>
  /** 페이지에서 고른 글을 PC 클립보드로 */
  copy(staffId: string): Promise<void>
  input(staffId: string, input: BrowserInput): void
}

/** 주소칸에 친 글 → 갈 주소. 웹 주소(http·https)만 연다. 주소 같지 않으면 검색, 열 수 없는 주소면 null */
export function toWebUrl(typed: string): string | null {
  const text = typed.trim()
  if (!text) return null
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)/i.test(text)
  const hasPort = /^[^\s/:]+:\d+([/?#]|$)/.test(text)
  if (/^[a-z][a-z0-9+.-]*:/i.test(text) && !isLocal && !hasPort) return /^https?:\/\/[^\s/]/i.test(text) && URL.canParse(text) ? new URL(text).href : null
  if (isLocal || hasPort || /^[^\s/]+\.[^\s/.]{2,}([/?#]|$)/.test(text)) {
    const url = `${isLocal ? 'http' : 'https'}://${text}`
    return URL.canParse(url) ? new URL(url).href : null
  }
  return `https://www.google.com/search?q=${encodeURIComponent(text)}`
}
