// 앱 안 브라우저(직원 크롬을 보기·직접 조작)의 화면 ↔ 앱 뒤쪽 약속. 이 PC 창과 내 휴대폰만 쓴다 —
// 다른 PC 화면·원격 창·바탕화면 비서로 번지지 않게 OfficeApi 밖에 둔다 (휴대폰은 따로 된 통로 /v2/browser)

/** 보는 곳 이름: 이 PC 창. 휴대폰은 PhoneRelay가 'phone:…'을 붙인다 */
export const PC_VIEWER = 'pc'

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
  /** 대표 차례일 때 조작하는 기기 (보는 곳 이름) */
  controller: string | null
  tabs: BrowserTab[]
  activeId: string | null
  dialog: BrowserDialog | null
}

/** 중계 그림 한 장 (JPEG base64). 화면에만 그리고 어디에도 저장하지 않는다 */
export interface BrowserFrame {
  staffId: string
  data: string
  /** 그림에 담긴 페이지 크기 (CSS px) */
  width: number
  height: number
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

/** 지금 글을 받을 수 있는 칸 (휴대폰 키보드를 띄울지·비밀번호 키보드인지) */
export type BrowserTyping = 'text' | 'password' | null

/** 휴대폰이 받아 가는 것: 가장 새 그림 한 장과 그사이 생긴 일. 바뀐 것이 없으면 frame은 null */
export interface PhoneBrowserView {
  seq: number
  frame: BrowserFrame | null
  select: BrowserSelect | null
  /** 페이지가 파일을 고르라고 했지만 휴대폰에서는 못 고른다 */
  isFileBlocked: boolean
}

export interface OfficeBrowserApi {
  /** 이 화면의 보는 곳 이름 */
  me(): string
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
  /** 휴대폰에만: 누른 뒤 글을 받을 칸이 있는지 */
  onTyping?(cb: (typing: BrowserTyping) => void): () => void
  /** 페이지에서 고른 글을 이 기기의 클립보드로 */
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

/** 맥 크롬은 편집 키를 명령 이름으로 받아야 움직인다 (윈도우는 키만으로 된다) */
const MAC_COMMANDS: Record<string, string> = {
  Backspace: 'deleteBackward',
  Delete: 'deleteForward',
  ArrowLeft: 'moveLeft',
  ArrowRight: 'moveRight',
  ArrowUp: 'moveUp',
  ArrowDown: 'moveDown',
  'Alt+Backspace': 'deleteWordBackward',
  'Alt+ArrowLeft': 'moveWordLeft',
  'Alt+ArrowRight': 'moveWordRight',
  'Meta+Backspace': 'deleteToBeginningOfLine',
  'Meta+ArrowLeft': 'moveToLeftEndOfLine',
  'Meta+ArrowRight': 'moveToRightEndOfLine',
  'Meta+ArrowUp': 'moveToBeginningOfDocument',
  'Meta+ArrowDown': 'moveToEndOfDocument',
  'Meta+a': 'selectAll',
  'Meta+x': 'cut',
  'Meta+z': 'undo',
}

/** modifiers는 CDP 조합키 값 (Alt 1 · Ctrl 2 · Meta 4 · Shift 8) */
export function macCommands(rawKey: string, modifiers: number): string[] {
  const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey
  const isShift = Boolean(modifiers & 8)
  const name = MAC_COMMANDS[`${modifiers & 4 ? 'Meta+' : modifiers & 1 ? 'Alt+' : ''}${key}`]
  if (!name) return []
  return [isShift && name.startsWith('move') ? `${name}AndModifySelection` : isShift && name === 'undo' ? 'redo' : name]
}
