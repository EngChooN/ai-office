// 앱 안 브라우저(직원 크롬을 보기·직접 조작)의 화면 ↔ 앱 뒤쪽 약속. 이 PC 창과 내 휴대폰만 쓴다 —
// 다른 PC 화면·원격 창·바탕화면 비서로 번지지 않게 OfficeApi 밖에 둔다 (휴대폰은 따로 된 통로 /v2/browser)

/** 보는 곳 이름: 이 PC 창. 휴대폰은 PhoneRelay가 'phone:…'을 붙인다 */
export const PC_VIEWER = 'pc'

/**
 * 방 브라우저: 단체방마다 하나, 대표와 그 방에서 일하는 직원들이 차례대로 조작한다. 직원 브라우저와 같은 통로를 쓰고 staffId 자리에 'room:<방 값>'이 온다
 * (전체 방은 'room:'). 자리 이름을 바꾸지 않는 까닭: 이미 나간 휴대폰 앱도 같은 통로를 쓴다
 */
const ROOM_PREFIX = 'room:'
export const roomBrowserId = (room: string | null | undefined) => `${ROOM_PREFIX}${room ?? ''}`
export const isRoomBrowser = (id: string) => id.startsWith(ROOM_PREFIX)
/** 방 브라우저 id → 방 값 (전체 방 ''). 직원 브라우저면 null */
export const roomOfBrowser = (id: string): string | null => (isRoomBrowser(id) ? id.slice(ROOM_PREFIX.length) : null)

/** 함께 보낸 화면의 주소(물음표 뒤는 뺌)와 제목 */
export interface RoomScreenPage {
  url: string
  title: string
}

/** 주소의 물음표 뒤에는 로그인 표시·찾은 말이 섞여 있을 수 있어 대화에는 앞부분만 넣는다 */
export const plainUrl = (url: string) => (/^https?:/i.test(url) && URL.canParse(url) ? new URL(url).origin + new URL(url).pathname : '')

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

/** 대표가 고르는 화면 크기 */
export type BrowserDevice = 'desktop' | 'tablet' | 'mobile'
/** 크기가 정해진 화면 (CSS px). 데스크톱은 보는 칸에 맞춘다 */
export const DEVICE_SIZE = { tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } } as const

/** 화면 배율 단계 — 크롬과 같다 */
const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3]
export type ZoomStep = 'in' | 'out' | 'reset'
export function nextZoom(zoom: number, step: ZoomStep): number {
  if (step === 'reset') return 1
  return (step === 'in' ? ZOOM_STEPS.find((z) => z > zoom) : ZOOM_STEPS.findLast((z) => z < zoom)) ?? zoom
}
export type BrowserLook = { set: 'zoom'; to: ZoomStep } | { set: 'device'; to: BrowserDevice }
/** 고르지 않았을 때의 화면 크기: 휴대폰에서 직접 조작하면 휴대폰 너비로 그린다 */
export const ownDevice = (viewer: string | null): BrowserDevice => (viewer?.startsWith('phone:') ? 'mobile' : 'desktop')

/** 옮기기의 결과. busy: 같은 로그인을 쓰는 다른 브라우저가 켜져 있어 못 옮긴다 */
export type BrowserMoved = 'ok' | 'busy'
/** 대표가 직접 열기의 결과. busy: 공용 로그인을 다른 직원이 앱 밖 크롬으로 쓰는 중 */
export type BrowserOpened = 'ok' | 'busy' | 'noChrome' | 'failed'

export interface BrowserViewState {
  /** 직원 id, 방 브라우저면 roomBrowserId */
  staffId: string
  /** starting: 켜는·옮기는 중 · live: 켜져 있음 */
  status: 'starting' | 'live'
  /** inside: 앱 안 칸 · window: 바깥 크롬 창으로 꺼냄 */
  place: 'inside' | 'window'
  /** 지금 누가 조작하나 — 한 번에 한쪽만. 대표가 만지면 user, 손을 떼고 잠시 지나면 저절로 staff */
  owner: 'staff' | 'user'
  /** 마지막으로 조작한 기기 (보는 곳 이름). owner가 user면 지금 조작 중이다 */
  controller: string | null
  /** 손을 떼도 저절로 이어지지 않고 '다 했어요'를 기다린다 (바깥 창으로 꺼낸 동안) */
  isPinned: boolean
  /** 내용이 있는 로그인·결제 칸에 대표의 커서가 있다 — 벗어나거나 '다 했어요'를 누를 때까지 직원이 기다린다 (예전 PC는 보내지 않는다) */
  isGuarded?: boolean
  tabs: BrowserTab[]
  activeId: string | null
  dialog: BrowserDialog | null
  /** 화면 배율 (1 = 100%) */
  zoom: number
  /** 대표가 고른 화면 크기. null이면 보는 곳에 맞춘다 (ownDevice) */
  device: BrowserDevice | null
  /** 방 브라우저를 열어 둔 동안 true. 닫은 뒤에도 크롬은 잠시 남는다 (직원 브라우저는 늘 true) */
  isOpen: boolean
  /** 방 브라우저에서 차례인 직원. 대표가 가져간 동안에도 돌려받을 직원으로 남는다 */
  turn: string | null
  /** 차례나 대표의 조작이 끝나기를 기다리는 직원 (온 순서) */
  waiting: string[]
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

/** 가리킨 요소. 입력칸에 적힌 내용은 담지 않는다 */
export interface BrowserElement {
  /** 테두리 자리 (그림 안 비율, 화면 밖은 잘라 냄) */
  box: { x: number; y: number; width: number; height: number }
  /** 실제 크기 (CSS px) */
  size: { width: number; height: number }
  /** 태그와 이름표 (예 button#save.primary) */
  name: string
  selector: string
  /** 보이는 글. 입력칸이면 칸 이름 */
  text: string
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
  /** 다른 PC 창: 방 브라우저만 있고 직원 브라우저는 없다 */
  isRoomsOnly?: boolean
  /** 이 화면의 보는 곳 이름 */
  me(): string
  state(): Promise<BrowserViewState[]>
  onState(cb: (states: BrowserViewState[]) => void): () => void
  onFrame(cb: (frame: BrowserFrame) => void): () => void
  onSelect(cb: (select: BrowserSelect) => void): () => void
  /** 보고 있는 직원·방 (하나만 중계한다). null이면 중계를 멈춘다 */
  watch(staffId: string | null, size?: PaneSize): Promise<void>
  /** 대표가 직접 열기: 꺼져 있으면 켠다. 이미 켜져 있으면 그대로 둔다. null이면 전하지 못했고 이유는 이미 알렸다 (휴대폰) */
  open(staffId: string): Promise<BrowserOpened | null>
  /** '다 했어요': 직원이 바로 이어 간다. askId: 버튼과 함께 보이던 결재 — 그 한 건만 거둔다 */
  give(staffId: string, askId?: string): Promise<void>
  /** 방 브라우저 닫기: 화면 전달·직원 조작이 모두 끝난다 */
  close(staffId: string): Promise<void>
  /** 바깥 창으로 꺼내기 / 앱 안으로 가져오기 */
  move(staffId: string, place: BrowserViewState['place']): Promise<BrowserMoved>
  nav(staffId: string, nav: BrowserNav): Promise<void>
  tab(staffId: string, action: BrowserTabAction): Promise<void>
  /** 화면 배율·크기 바꾸기 */
  look(staffId: string, look: BrowserLook): Promise<void>
  history(staffId: string): Promise<BrowserPageEntry[]>
  dialog(staffId: string, isAccepted: boolean, text?: string): Promise<void>
  choose(staffId: string, index: number): Promise<void>
  /** 요소 지정: 가리킨 자리(그림 안 비율)의 요소. 페이지를 누르지 않는다. 없거나 못 읽으면 null */
  element(staffId: string, at: { x: number; y: number }): Promise<BrowserElement | null>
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
