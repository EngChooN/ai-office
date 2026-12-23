import { create } from 'zustand'
import type { BrowserTab, BrowserViewState } from '@shared/browserView'
import { chatRoomMembers, findRoom } from '@shared/chatRooms'
import { t } from '@shared/i18n'
import { quickStaffIdOf } from '@shared/quickChat'
import type { Staff } from '@shared/types'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'

// 오른쪽 브라우저 칸의 상태. 어느 직원 화면을 열었는지는 이번 실행에서만 기억한다

interface BrowserPaneStore {
  states: BrowserViewState[]
  openId: string | null
  /** 칸을 연 화면(메뉴) — 다른 메뉴로 가면 숨고, 돌아오면 다시 보인다 */
  openView: string | null
  isFull: boolean
  /** 대표가 칸을 닫은 직원 — 그 브라우저가 꺼질 때까지 저절로 다시 열지 않는다 */
  folded: string[]
}

export const useBrowserPane = create<BrowserPaneStore>(() => ({ states: [], openId: null, openView: null, isFull: false, folded: [] }))

export function openBrowserPane(staffId: string) {
  useBrowserPane.setState((s) => ({ openId: staffId, openView: useOffice.getState().view, folded: s.folded.filter((id) => id !== staffId) }))
}

export function foldBrowserPane() {
  useBrowserPane.setState((s) => ({ openId: null, isFull: false, folded: s.openId ? [...s.folded, s.openId] : s.folded }))
}

const OPEN_FAILED = { busy: 'browserView.open.busy', noChrome: 'browserView.open.noChrome', failed: 'browserView.open.failed' } as const

/** 대표가 직접 연다: 칸을 열고, 꺼져 있으면 켜서 바로 조작한다 */
export async function startBrowser(staffId: string) {
  openBrowserPane(staffId)
  const opened = (await window.officeBrowser?.open(staffId).catch(() => 'failed' as const)) ?? null
  if (opened === 'ok') return
  if (useBrowserPane.getState().openId === staffId) foldBrowserPane()
  if (opened) showToast({ kind: 'err', title: t(OPEN_FAILED[opened]) })
}

/** 지금 이 직원과 대화하는 화면인가 (직원 패널·빠른 대화·이 직원이 있는 방) */
export function isTalkingWith(staffId: string): boolean {
  const s = useOffice.getState()
  if (s.selectedId === staffId) return true
  if (s.view !== 'chat') return false
  const quickId = quickStaffIdOf(s.chatRoom)
  if (quickId) return quickId === staffId
  const room = findRoom(s.chatRoom, s.teams, s.labs, s.chatGroups ?? [])
  // 전체 방에는 모두가 있다
  return room ? chatRoomMembers(room, s.staff).some((m) => m.id === staffId) : true
}

/** 이 화면(PC 창 또는 이 휴대폰)이 조작 중인가 */
export const isMyTurn = (b: BrowserViewState | undefined) => b?.owner === 'user' && b.controller === window.officeBrowser?.me()

export const isBlank = (url: string) => url === 'about:blank'
/** 탭 이름: 제목이 없으면 주소 */
export const tabName = (tab: BrowserTab) => (isBlank(tab.url) ? t('browserView.newTab') : tab.title || tab.url)

const hasPage = (b: BrowserViewState) => b.status === 'live' && b.tabs.some((t) => /^https?:/.test(t.url))

/** 새 상태를 받는다. 대화 중인 직원이 페이지를 처음 열면 칸도 연다 */
export function receiveStates(states: BrowserViewState[]) {
  const before = useBrowserPane.getState()
  const isAlive = (id: string) => states.some((b) => b.staffId === id)
  useBrowserPane.setState({ states, folded: before.folded.filter(isAlive) })
  const isShowingLive = before.openId !== null && isAlive(before.openId)
  // 휴대폰에서는 화면 전체를 덮으므로 저절로 열지 않는다 — 띠의 [브라우저 열기]로 연다
  if (isShowingLive || IS_REMOTE_SCREEN) return
  const started = states.find((b) => hasPage(b) && !before.states.some((p) => p.staffId === b.staffId && hasPage(p)) && !before.folded.includes(b.staffId) && isTalkingWith(b.staffId))
  if (started) openBrowserPane(started.staffId)
}

/** 이 직원이 브라우저 앞에서 기다리는 결재: 로그인·결제 칸 / 그 밖 / 없음 */
export function browserAsk(staff: Staff | undefined): 'secret' | 'ask' | null {
  const asks = staff?.approvals.filter((a) => a.toolName.startsWith('mcp__office-browser__')) ?? []
  return asks.some((a) => a.isSecretField) ? 'secret' : asks.length ? 'ask' : null
}
