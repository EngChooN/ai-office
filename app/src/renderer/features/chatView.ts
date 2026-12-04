import { create } from 'zustand'
import { useOffice } from '@/store'
import { quickStaffIdOf } from '@shared/quickChat'
import type { Attachment, ChatSendMode } from '@shared/types'

// '대화' 화면 안 상태 (시안 chat.js·quickchat.js) — 공용 store를 늘리지 않고 이 화면만 쓰는 것:
// 단체방 / 빠른 대화 탭, 폰(768 미만)에서 방 목록 화면을 보는지, PC 창에서 보내지 못한 글(방마다 '보내지 못했어요' 상자)

export type ChatTab = 'rooms' | 'quick'

/** PC 창에서 보내기에 실패한 글 — 적은 글·첨부를 그대로 들고 '다시 보내기 / 첨부 빼고 보내기'를 기다린다 */
export interface FailedSend {
  id: number
  /** 방 값 (전체 방 = '') */
  room: string
  text: string
  files: File[]
  /** 이미 올려 둔 첨부 (빠른 대화 등 올린 뒤 실패한 경우) */
  attachments?: Attachment[]
  mode: ChatSendMode
  replyTo?: number
  /** 20MB를 넘어 첨부에서 빠진 파일 (실패 상자에 함께 적는다) */
  skipped?: { name: string; size: number }[]
  at: number
}

interface ChatViewState {
  tab: ChatTab
  /** 폰: 방(대화) 대신 목록 화면을 보는 중 */
  isPhoneList: boolean
  failed: FailedSend[]
  /** 마지막으로 본 단체방 (빠른 대화에서 '단체방'으로 돌아갈 때) */
  lastRoom: string | null
  setTab(tab: ChatTab): void
  setPhoneList(isList: boolean): void
  addFailed(f: Omit<FailedSend, 'id' | 'at'>): void
  removeFailed(id: number): void
}

let seq = 0

export const useChatView = create<ChatViewState>((set) => ({
  tab: quickStaffIdOf(useOffice.getState().chatRoom) ? 'quick' : 'rooms',
  isPhoneList: false,
  failed: [],
  lastRoom: quickStaffIdOf(useOffice.getState().chatRoom) ? null : useOffice.getState().chatRoom,
  setTab: (tab) => set({ tab }),
  setPhoneList: (isPhoneList) => set({ isPhoneList }),
  addFailed: (f) => set((s) => ({ failed: [...s.failed, { ...f, id: ++seq, at: Date.now() }] })),
  removeFailed: (id) => set((s) => ({ failed: s.failed.filter((x) => x.id !== id) })),
}))

// 다른 화면(비서·알림·검색 결과)이 방을 열면 그 방 종류의 탭으로, 폰은 그 방 화면으로
useOffice.subscribe((s, prev) => {
  if (s.chatRoom === prev.chatRoom) return
  const isQuick = Boolean(quickStaffIdOf(s.chatRoom))
  useChatView.setState({ tab: isQuick ? 'quick' : 'rooms', isPhoneList: false, ...(isQuick ? {} : { lastRoom: s.chatRoom }) })
})

/** 단체방 탭으로 — 마지막으로 본 단체방을 연다 */
export function openRoomsTab() {
  const { lastRoom } = useChatView.getState()
  useOffice.getState().setChatRoom(lastRoom)
  useChatView.setState({ tab: 'rooms', isPhoneList: false })
}

/** 빠른 대화 탭으로 (대화를 고르지 않은 목록 상태) — 방 값을 비운 뒤 탭을 다시 정한다(구독이 단체방 탭으로 돌리므로 순서 중요) */
export function openQuickList() {
  const st = useOffice.getState()
  const { lastRoom } = useChatView.getState()
  if (quickStaffIdOf(st.chatRoom)) st.setChatRoom(lastRoom)
  useChatView.setState({ tab: 'quick', isPhoneList: true, lastRoom })
}
