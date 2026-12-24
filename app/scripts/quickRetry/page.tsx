// 시험용 쪽 — 앱의 대화 화면을 그대로 띄운다. 멈춘 말이 하나 있는 대화다
import './fakeOffice'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { ChatPage } from '@/features/ChatPage'
import { useOffice } from '@/store'
import { readDraft } from '@/lib/drafts'
import { quickRoomId } from '@shared/quickChat'
import type { ChatMessage, Staff } from '@shared/types'

const room = quickRoomId('q1')
const staff = { id: 'q1', kind: 'hired', isQuick: true, name: '빠른 대화', role: '', provider: 'claude', model: 'default', quickTitle: '보고서', quickClosedAt: null, status: 'idle', statusSince: 1, activity: '', approvals: [], equipment: { mcpServers: [], skills: [] }, teamId: null, labIds: [], cwd: '' } as unknown as Staff
const mine = { id: 1, ts: 1, from: 'me', text: '보고서를 PDF로 만들어 줘', room, deliveries: [{ staffId: 'q1', state: 'stopped' }] } as unknown as ChatMessage
useOffice.setState({ staff: [staff], chat: [mine], chatRoom: room, view: 'chat', isLoaded: true })
createRoot(document.getElementById('root') as HTMLElement).render(<ChatPage />)

const quickRetry = {
  /** 이 대화 입력칸 · 단체방 입력칸에 남은 글 · 아직 아무도 안 받은 글 */
  state: () => ({
    input: [...document.querySelectorAll('textarea')].map((x) => x.value),
    isFocused: document.activeElement instanceof HTMLTextAreaElement,
    group: readDraft('chat:all:draft', ''),
    left: useOffice.getState().chatDraft,
  }),
}
export type QuickRetry = typeof quickRetry
Object.assign(window, { quickRetry })
