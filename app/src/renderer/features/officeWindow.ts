// 3D 사무실의 창들 — 사무실을 떠나지 않고 앱의 다른 화면을 사무실 위에 떠 있는 창으로 연다 (01-02 대표: 1안 자유로운 창 + '창 정리').
// 메뉴 묶음마다 창 하나(같은 묶음의 탭은 그 창 안에서 바뀐다). 직원 패널도 같은 판에 'staff'라는 창으로 뜬다.
// 앱 안에서는 어디서나 setView로 화면을 바꾸므로, 3D 사무실이 떠 있는 동안 그 이동을 받아 창으로 돌린다
import { create } from 'zustand'
import { useOffice, type View } from '@/store'
import { closeOfficeAsk } from '@/map/officeAskOpen'
import { useOffice3dMode } from '@/map/office3d/office3dMode'
import { groupOfView, NAV_GROUP_DEFS, type NavGroupId } from './navGroups'
import { windowMove, windowWidthOf } from './officeWindowRule'
import { fitRect, placeRect, tidyRects, type Rect, type Stage } from './windowRects'

/** 창 이름: 메뉴 묶음 id, 직원 패널은 STAFF_WINDOW */
export const STAFF_WINDOW = 'staff-panel'
/** 브라우저 창 */
export const BROWSER_WINDOW = 'browser'
export interface OfficeWin {
  /** 화면을 다시 만들지 않게 하는 번호 */
  id: number
  key: string
  view: View
}
/** isAuto: 높이를 내용에 맞춘다 (사람이 높이를 바꾸기 전까지) */
export type SeatRect = Rect & { isAuto?: boolean }
interface OfficeWindowState {
  /** 연 차례 (화면을 다시 만들지 않게 앞뒤가 바뀌어도 그대로 둔다) */
  wins: OfficeWin[]
  /** 닫았지만 여기서 띄운 작은 창이 아직 열려 있어 보이지 않게 남겨 둔 창 (holdWindow) */
  ghosts: OfficeWin[]
  /** 보이는 창, 뒤 → 앞. 직원 패널·브라우저·작은 창(ui/dialog)도 들어 있다 */
  order: string[]
  /** 닫지 않고 아래 메뉴에 내려 둔 창 */
  low: string[]
  /** 작은 창의 제목 (아래 메뉴에 적는다) */
  titles: Record<string, string>
  /** 이번에 놓인 자리 */
  rects: Record<string, SeatRect>
  stage: Stage | null
  /** 맨 앞 창의 화면 (열린 창이 없으면 null) */
  view: View | null
  /** 최대화한 창 — 둥근 모서리 그대로, 윗줄과 아래 메뉴 사이를 여백 없이 채운다 */
  wides: string[]
  /** 전체화면으로 보는 창 — 사무실과 아래 메뉴까지 덮는다 (최대화와 따로, 01-02 대표) */
  full: string | null
}
export const useOfficeWindow = create<OfficeWindowState>(() => ({ wins: [], ghosts: [], order: [], low: [], titles: {}, rects: {}, stage: null, view: null, wides: [], full: null }))

const keyOf = (view: View) => groupOfView(NAV_GROUP_DEFS, view)?.id ?? view
const toFront = (order: readonly string[], key: string) => [...order.filter((k) => k !== key), key]
/** 창 목록·차례를 바꾸고 맨 앞 화면을 다시 셈한다 */
const setWins = (wins: OfficeWin[], order: string[]) => {
  const shown = wins.filter((w) => order.includes(w.key)).toSorted((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  useOfficeWindow.setState((s) => ({ wins, order, low: s.low.filter((k) => !order.includes(k)), view: shown.at(-1)?.view ?? null, full: s.full !== null && order.includes(s.full) ? s.full : null }))
}

let lastId = 0
/** 이 창에서 띄운 작은 창 수 (창 번호마다) */
const held = new Map<number, number>()
/** 작은 창이 열려 있는 동안 띄운 창의 화면을 살려 둔다 — 뒤 창을 닫거나 탭을 바꿔도 쓰던 작은 창이 사라지지 않게 */
export function holdWindow(id: number): () => void {
  held.set(id, (held.get(id) ?? 0) + 1)
  return () => {
    const left = (held.get(id) ?? 1) - 1
    if (left) return void held.set(id, left)
    held.delete(id)
    useOfficeWindow.setState((s) => (s.ghosts.some((w) => w.id === id) ? { ghosts: s.ghosts.filter((w) => w.id !== id) } : s))
  }
}
const keepGhost = (w: OfficeWin | undefined) => {
  if (w && held.has(w.id)) useOfficeWindow.setState((s) => ({ ghosts: [...s.ghosts, w] }))
}

export function openOfficeWindow(view: View) {
  const { wins, order, ghosts } = useOfficeWindow.getState()
  const key = keyOf(view)
  const open = wins.find((w) => w.key === key)
  const ghost = ghosts.find((w) => w.view === view)
  let next = open
  if (!open || open.view !== view) {
    keepGhost(open)
    next = ghost ?? { id: open && !held.has(open.id) ? open.id : ++lastId, key, view }
    if (ghost) useOfficeWindow.setState((s) => ({ ghosts: s.ghosts.filter((w) => w !== ghost) }))
  }
  setWins(open ? wins.map((w) => (w === open ? next! : w)) : [...wins, next!], toFront(order, key))
}
/** 그 창을 맨 앞으로 (내려 둔 창이면 다시 올린다) */
export function raiseWindow(key: string) {
  const { wins, order } = useOfficeWindow.getState()
  if (order.at(-1) !== key) setWins(wins, toFront(order, key))
}
/** 닫지 않고 내려 둔다 — 쓰던 글과 보던 자리는 그대로 */
export function lowerWindow(key: string) {
  const { wins, order } = useOfficeWindow.getState()
  if (!order.includes(key)) return
  useOfficeWindow.setState((s) => ({ low: [...s.low, key] }))
  setWins(
    wins,
    order.filter((k) => k !== key),
  )
}
/** '모두 내리기'로 내린 창, 뒤 → 앞 */
let swept: string[] = []
/** 보이는 창을 모두 내리고, 보이는 창이 없으면 그때 내린 창들을 앞뒤 그대로 다시 띄운다 (하나씩 내려 둔 것뿐이면 그것들을) */
export function sweepWindows() {
  const { wins, order, low } = useOfficeWindow.getState()
  const still = swept.filter((k) => low.includes(k) && !order.includes(k))
  if (order.length > 0) {
    swept = [...still, ...order]
    useOfficeWindow.setState({ low: [...low, ...order] })
    return setWins(wins, [])
  }
  swept = []
  setWins(wins, still.length > 0 ? still : low)
}
export const nameWindow = (key: string, title: string) => useOfficeWindow.setState((s) => (s.titles[key] === title ? s : { titles: { ...s.titles, [key]: title } }))
export function closeWindow(key: string) {
  const { wins, order, rects, titles } = useOfficeWindow.getState()
  keepGhost(wins.find((w) => w.key === key))
  const { [key]: _gone, ...rest } = rects
  const { [key]: _name, ...names } = titles
  useOfficeWindow.setState((s) => ({ rects: rest, titles: names, low: s.low.filter((k) => k !== key), wides: s.wides.filter((k) => k !== key) }))
  setWins(
    wins.filter((w) => w.key !== key),
    order.filter((k) => k !== key),
  )
}
export const setWindowWide = (key: string, isWide: boolean) => useOfficeWindow.setState((s) => ({ wides: [...s.wides.filter((k) => k !== key), ...(isWide ? [key] : [])] }))
export const setWindowFull = (key: string, isFull: boolean) => useOfficeWindow.setState((s) => ({ full: isFull ? key : s.full === key ? null : s.full }))
/** 사무실을 다 덮은 창을 원래 크기로 — 브라우저 칸·정리한 창이 뒤에 가려지지 않게 */
export const narrowWindows = () => useOfficeWindow.setState({ wides: [], full: null })
/** 기능 창을 모두 닫는다 (직원 패널은 고른 직원이 정한다) */
export const closeOfficeWindow = () => {
  for (const w of useOfficeWindow.getState().wins) closeWindow(w.key)
}

// ── 자리 ──

/** 끌어서 정한 자리는 이 기기에서 기억한다 */
const RECTS_KEY = 'office:windowRects'
function savedRects(): Record<string, Rect> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECTS_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? (saved as Record<string, Rect>) : {}
  } catch {
    return {}
  }
}
const isRect = (r: Rect | undefined): r is Rect => !!r && [r.x, r.y, r.w, r.h].every((n) => Number.isFinite(n))

/** 사람이 옮긴 자리. 작은 창(isSaved 아님)은 이번만 */
export function moveWindow(key: string, rect: SeatRect, isSaved: boolean) {
  useOfficeWindow.setState((s) => ({ rects: { ...s.rects, [key]: rect } }))
  if (!isSaved) return
  try {
    localStorage.setItem(RECTS_KEY, JSON.stringify({ ...savedRects(), [key]: rect }))
  } catch {
    // 저장 못 해도 이번 화면에서는 적용된다
  }
}
/** 기능 창이 아닌 창의 처음 크기. h가 없으면 내용만큼 */
export interface WindowSize {
  w: number
  h?: number
}
const sizes = new Map<string, WindowSize>([
  [STAFF_WINDOW, { w: 420, h: 760 }],
  [BROWSER_WINDOW, { w: 820, h: 2000 }],
])
const widthOf = (key: string) => sizes.get(key)?.w ?? windowWidthOf(key as NavGroupId)
/** 내용만큼 높은 창을 놓을 때 어림잡는 높이 */
const GUESS_H = 560
/** 처음 뜰 때 자리를 정한다: 지난번에 옮긴 자리, 없으면 빈 곳. size를 준 작은 창은 늘 빈 곳에 */
export function seatWindow(key: string, size?: WindowSize) {
  const { rects, stage, order } = useOfficeWindow.getState()
  if (rects[key] || !stage) return
  if (size) sizes.set(key, size)
  const saved = size ? undefined : savedRects()[key]
  const others = order.filter((k) => k !== key).flatMap((k) => rects[k] ?? [])
  const isAuto = size !== undefined && size.h === undefined
  const h = isAuto ? GUESS_H : sizes.get(key)?.h
  const rect = isRect(saved) ? saved : placeRect(widthOf(key), others, stage, h)
  useOfficeWindow.setState({ rects: { ...rects, [key]: { ...rect, isAuto } } })
}
/** 딸린 판이 들어갈 만큼 창을 넓힌다 (넉넉하면 그대로). 돌려준 함수는 그사이 사람이 바꾸지 않았으면 원래 크기로 */
export function growWindow(key: string, w: number, h: number): () => void {
  const { rects, stage, wides, full } = useOfficeWindow.getState()
  const from = rects[key]
  if (!from || !stage || full === key || wides.includes(key)) return () => {}
  const now = from.isAuto ? (document.querySelector<HTMLElement>(`[data-win-key="${CSS.escape(key)}"]`)?.offsetHeight ?? 0) : from.h
  if (from.w >= w && now >= h) return () => {}
  const to: SeatRect = fitRect({ ...from, w: Math.max(from.w, w), h: Math.min(Math.max(now, h), stage.h - stage.bottom - stage.top) }, stage)
  // 아래 메뉴에 걸리면 위로 올린다
  to.y = Math.max(stage.top, Math.min(to.y, stage.h - stage.bottom - to.h))
  const set = (rect: SeatRect) => useOfficeWindow.setState((s) => ({ rects: { ...s.rects, [key]: rect } }))
  set(to)
  return () => void (useOfficeWindow.getState().rects[key] === to && set(from))
}
/** 창 정리: 열린 창을 겹치지 않게 나란히. 앞에 있던 창이 오른쪽 위부터 */
export function tidyWindows() {
  narrowWindows()
  const { order, stage, rects } = useOfficeWindow.getState()
  if (!stage) return
  const keys = order.toReversed()
  const list = tidyRects(keys.map(widthOf), stage)
  useOfficeWindow.setState({ rects: { ...rects, ...Object.fromEntries(keys.map((k, i) => [k, list[i]])) } })
}

// ── 지금 보이는 화면 ──

/** 열려 있는 창인지 (내려 둔 것도) */
export const hasWindow = (key: string) => {
  const { order, low } = useOfficeWindow.getState()
  return order.includes(key) || low.includes(key)
}

/** 사무실 그림·직원 목록에서 고른 직원 — 이미 열려 있으면 앞으로 가져온다 */
export const selectFromOffice = (id: string) => {
  if (useOffice.getState().selectedId === id && hasWindow(STAFF_WINDOW)) raiseWindow(STAFF_WINDOW)
  useOffice.getState().select(id)
}

export const useIsWindowFull = () => useOfficeWindow((s) => s.full !== null)

/** 지금 보고 있는 화면 — 맨 앞 기능 창, 없으면 본문 */
export const shownViewNow = (): View => useOfficeWindow.getState().view ?? useOffice.getState().view
export const useShownView = (): View => {
  const page = useOffice((s) => s.view)
  return useOfficeWindow((s) => s.view) ?? page
}
const hasShown = (s: OfficeWindowState, view: string | null) => s.wins.some((w) => w.view === view && !s.low.includes(w.key))
/** 그 화면이 지금 보이는지 — 본문이든 사무실 창이든 (맨 앞이 아니어도). 내려 둔 창은 보이지 않는 것이다 (새 글을 읽음으로 치지 않게) */
export const isViewOpenNow = (view: string | null) => useOffice.getState().view === view || hasShown(useOfficeWindow.getState(), view)
export const useIsViewOpen = (view: string | null) => {
  const isPage = useOffice((s) => s.view === view)
  const isWindow = useOfficeWindow((s) => hasShown(s, view))
  return isPage || isWindow
}

/** 창을 모두 닫고 사무실만 보이게 — 안내가 첫 화면으로 돌아갈 때 */
export const goToOffice = () => {
  closeOfficeWindow()
  useOffice.setState({ view: 'map', selectedId: null })
}

/** 폰 배치는 화면이 좁아 창 대신 본문으로 옮긴다 (뒤로 가기로 사무실에 돌아온다) */
const isPhoneNow = () => document.documentElement.matches('[data-layout=phone]')

/** 3D 사무실이 떠 있는 동안 부른다. 돌려준 함수로 끝낸다 */
export function catchOfficeMoves(): () => void {
  const stop = useOffice.subscribe((s, prev) => {
    const move = windowMove({ from: prev.view, to: s.view, isWorkMode: s.settings.isWorkMode, isDirect: isPhoneNow() })
    if (move !== 'window') return
    closeOfficeAsk()
    openOfficeWindow(s.view)
    useOffice.setState({ view: 'map' })
  })
  // 창이 떠 있을 때 '사무실로'를 누르면 화면 값은 그대로라 이동이 생기지 않는다 — 부른 순간에 창을 닫는다
  const { setView } = useOffice.getState()
  const setViewHere = (view: View) => {
    if (view === 'map') closeOfficeWindow()
    setView(view)
  }
  useOffice.setState({ setView: setViewHere })
  return () => {
    stop()
    if (useOffice.getState().setView === setViewHere) useOffice.setState({ setView })
    // 언어를 바꿔 화면 전체를 다시 그릴 때는 보던 창을 남긴다
    const mode = useOffice3dMode.getState()
    if (useOffice.getState().view !== 'map' || !mode.isOn || mode.hasFailed) closeOfficeWindow()
  }
}
