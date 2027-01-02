import { create } from 'zustand'
import { isRoomBrowser, roomBrowserId, roomOfBrowser, type BrowserTab, type BrowserViewState } from '@shared/browserView'
import { chatRoomMembers, findRoom } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import { quickStaffIdOf } from '@shared/quickChat'
import type { Staff } from '@shared/types'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { BROWSER_WINDOW, hasWindow, isViewOpenNow, narrowWindows, raiseWindow, shownViewNow } from '@/features/officeWindow'
import { askConfirm } from '../settingsKit'

// 오른쪽 브라우저 칸의 상태. 어느 직원·방(roomBrowserId) 화면을 열었는지는 이번 실행에서만 기억한다

interface BrowserPaneStore {
  states: BrowserViewState[]
  openId: string | null
  /** 칸을 연 화면(메뉴) — 다른 메뉴로 가면 숨고, 돌아오면 다시 보인다 */
  openView: string | null
  isFull: boolean
  /** 대표가 칸을 닫은 직원·방 — 그 브라우저가 꺼질 때까지 저절로 다시 열지 않는다 */
  folded: string[]
  /** 보는 화면을 함께 보내지 않기로 한 방 (다시 열면 풀린다) */
  unshared: string[]
}

export const useBrowserPane = create<BrowserPaneStore>(() => ({ states: [], openId: null, openView: null, isFull: false, folded: [], unshared: [] }))

/** 이 방 브라우저가 보일 자리(그 방의 대화 화면)에 있나 */
export const isInRoomOf = (id: string, s: { view: string; chatRoom: string | null }) => s.view === 'chat' && roomBrowserId(s.chatRoom) === id

export function openBrowserPane(staffId: string) {
  const office = useOffice.getState()
  // 방 브라우저는 그 방 대화 옆에서만 보인다
  if (isRoomBrowser(staffId) && !isInRoomOf(staffId, { view: isViewOpenNow('chat') ? 'chat' : shownViewNow(), chatRoom: office.chatRoom })) office.openChatRoom(roomOfBrowser(staffId) || null)
  // 사무실을 다 덮은 넓은 칸 뒤에 가려지지 않게 원래 폭으로 돌려 나란히 둔다 (12-30 대표)
  narrowWindows()
  if (hasWindow(BROWSER_WINDOW)) raiseWindow(BROWSER_WINDOW)
  useBrowserPane.setState((s) => ({ openId: staffId, openView: shownViewNow(), folded: s.folded.filter((id) => id !== staffId) }))
}

/** 닫지 않고 숨기기만 한다 (방 브라우저가 대화를 덮을 때 대화로 돌아가기) */
export const hideBrowserPane = () => useBrowserPane.setState({ openId: null, isFull: false })

/** 다른 기기에서 조작 중인가 */
export const isElsewhere = (b: BrowserViewState | undefined) => b?.owner === 'user' && !isMyTurn(b)

/** 방 브라우저의 닫기 이름 — 다른 기기에서 조작 중이면 이 기기에서 접기만 한다 (foldBrowserPane) */
export const closeRoomLabel = (b: BrowserViewState | undefined) => t(isElsewhere(b) ? 'browserView.room.foldHere' : 'browserView.room.fold')

/** 방 브라우저를 닫는다: 화면이 더는 함께 가지 않고 직원도 자기 브라우저로 돌아간다. 직원이 쓰는 중이면 묻는다. 닫지 않기로 했으면 false */
export async function closeRoomBrowser(id: string): Promise<boolean> {
  const state = useBrowserPane.getState().states.find((b) => b.staffId === id)
  if (!state?.isOpen || isElsewhere(state)) return true
  const isBusy = state.turn !== null || state.waiting.length > 0
  if (isBusy && !(await askConfirm({ title: t('browserView.room.closeBusy.title'), desc: t('browserView.room.closeBusy.desc'), confirmLabel: t('browserView.room.close') }))) return false
  void window.officeBrowser?.close(id)
  return true
}

/** 칸 닫기 (방 브라우저는 브라우저도 닫는다. 다른 기기에서 조작 중이면 접기만 하고 대화에 다시 열기 표시를 남긴다) */
export async function foldBrowserPane() {
  const { openId, states } = useBrowserPane.getState()
  if (openId && isRoomBrowser(openId) && isElsewhere(states.find((b) => b.staffId === openId))) return hideBrowserPane()
  if (openId && isRoomBrowser(openId) && !(await closeRoomBrowser(openId))) return
  useBrowserPane.setState((s) => ({ openId: null, isFull: false, folded: s.openId ? [...s.folded, s.openId] : s.folded }))
}

export const setScreenShared = (id: string, isShared: boolean) => useBrowserPane.setState((s) => ({ unshared: [...s.unshared.filter((x) => x !== id), ...(isShared ? [] : [id])] }))

const OPEN_FAILED = { busy: 'browserView.open.busy', noChrome: 'browserView.open.noChrome', failed: 'browserView.open.failed' } as const

/** 대표가 직접 연다: 칸을 열고, 꺼져 있으면 켠다 */
export async function startBrowser(staffId: string) {
  openBrowserPane(staffId)
  setScreenShared(staffId, true)
  const opened = (await window.officeBrowser?.open(staffId).catch(() => 'failed' as const)) ?? null
  if (opened === 'ok') return
  if (useBrowserPane.getState().openId === staffId) void foldBrowserPane()
  if (opened) showToast({ kind: 'err', title: t(OPEN_FAILED[opened]) })
}

/** 지금 이 직원과 대화하는 화면인가 (직원 패널·빠른 대화·이 직원이 있는 방) */
export function isTalkingWith(staffId: string): boolean {
  const s = useOffice.getState()
  if (s.selectedId === staffId) return true
  if (!isViewOpenNow('chat')) return false
  const quickId = quickStaffIdOf(s.chatRoom)
  if (quickId) return quickId === staffId
  const room = findRoom(s.chatRoom, s.teams, s.labs, s.chatGroups ?? [])
  // 전체 방에는 모두가 있다
  return room ? chatRoomMembers(room, s.staff).some((m) => m.id === staffId) : true
}

/** 이 화면(PC 창 또는 이 휴대폰)에서 방금까지 만졌나 — 손을 떼면 잠시 뒤 저절로 풀린다. 만져도 되는지는 canUse */
export const isMyTurn = (b: BrowserViewState | undefined) => b?.owner === 'user' && b.controller === window.officeBrowser?.me()

/** 내가 로그인·결제 칸을 쓰는 중이라 직원이 기다리나 */
export const isGuardedWait = (b: BrowserViewState) => b.isGuarded === true && b.waiting.length > 0 && isMyTurn(b)

/** 대표가 만질 수 있는 화면인가 — 직원이 쓰는 중이어도 언제든 된다 */
export const canUse = (b: BrowserViewState | undefined) => b?.status === 'live' && b.place === 'inside'

export const isBlank = (url: string) => url === 'about:blank'
/** 지금 보는 탭의 주소. 빈 탭이면 '' */
export const activeUrl = (b: BrowserViewState | undefined) => {
  const url = b?.tabs.find((x) => x.id === b.activeId)?.url ?? ''
  return isBlank(url) ? '' : url
}
/** 탭 이름: 제목이 없으면 주소 */
export const tabName = (tab: BrowserTab) => (isBlank(tab.url) ? t('browserView.newTab') : tab.title || tab.url)

const hasPage = (b: BrowserViewState) => b.status === 'live' && b.tabs.some((t) => /^https?:/.test(t.url))

/** 새 상태를 받는다. 대화 중인 직원이 페이지를 처음 열면 칸도 연다 */
export function receiveStates(states: BrowserViewState[]) {
  const before = useBrowserPane.getState()
  const isAlive = (id: string) => states.some((b) => b.staffId === id)
  // 다른 기기에서 방 브라우저를 닫았으면 여기 칸도 접는다
  const isClosed = (id: string | null) => before.states.some((b) => b.staffId === id && b.isOpen) && states.some((b) => b.staffId === id && !b.isOpen)
  if (isClosed(before.openId)) hideBrowserPane()
  useBrowserPane.setState({ states, folded: before.folded.filter(isAlive), unshared: before.unshared.filter(isAlive) })
  const isShowingLive = before.openId !== null && isAlive(before.openId) && (!isRoomBrowser(before.openId) || isInRoomOf(before.openId, { view: isViewOpenNow('chat') ? 'chat' : shownViewNow(), chatRoom: useOffice.getState().chatRoom }))
  // 휴대폰에서는 화면 전체를 덮으므로 저절로 열지 않는다 — 띠의 [브라우저 열기]로 연다
  if (isShowingLive || IS_REMOTE_SCREEN) return
  const started = states.find((b) => !isRoomBrowser(b.staffId) && hasPage(b) && !before.states.some((p) => p.staffId === b.staffId && hasPage(p)) && !before.folded.includes(b.staffId) && isTalkingWith(b.staffId))
  if (started) openBrowserPane(started.staffId)
}

/** 대표의 조작이나 차례를 기다리는 직원 이름들 */
export const waitingNames = (b: BrowserViewState, staff: Staff[]) => b.waiting.flatMap((id) => staff.find((s) => s.id === id)?.name ?? []).join(', ')
