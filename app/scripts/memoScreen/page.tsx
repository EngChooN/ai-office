// 메모 화면 시험용 쪽 — 앱의 메모 화면을 그대로 띄우고 window.memo로 시험에 내준다
import { fake } from './fakeOffice'
import { createRoot, type Root } from 'react-dom/client'
import '@/index.css'
import { setLayoutState } from '@/layout/layoutState'
import { useMobileUi } from '@/mobile/ui'
import { IS_TOUCH } from '@/shell'
import { setLang, type Lang } from '@shared/i18n'
import { MemoPage } from '@/features/memo/MemoPage'
import { WorkDialogs } from '@/features/work/WorkDialogs'
import { useOffice } from '@/store'
import type { Task } from '@shared/types'

let root: Root | null = null
export const memo = {
  fake,
  enter() {
    root = createRoot(document.getElementById('root') as HTMLElement)
    root.render(
      <>
        <MemoPage />
        <WorkDialogs />
      </>,
    )
  },
  leave() {
    root?.unmount()
    root = null
  },
  connect: (isOpen: boolean) => useMobileUi.setState({ wasOpen: true, connection: isOpen ? 'open' : 'reconnecting' }),
  lang: (l: Lang) => setLang(l),
}
export type Memo = typeof memo

if (IS_TOUCH) {
  Object.assign(document.documentElement.dataset, { shell: 'mobile', layout: 'phone', slim: '' })
  setLayoutState({ isPhone: true, isShort: false, isSplit: false, isSlim: true, isKeyboardOpen: false })
}
// [업무 보기]로 열 카드 — 실패해서 [다시 시도]가 있는 업무
const task = { id: 'task-edit', title: 'edit 업무', detail: '내용', status: 'todo', assigneeId: 's1', teamId: null, labId: null, result: '', createdAt: 1, updatedAt: 1, failure: { reason: '오류', at: 1 } } as unknown as Task
useOffice.setState({ tasks: [task] })
Object.assign(window, { memo })
