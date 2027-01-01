// 좁은 기능 칸 머리의 찾기·＋ — 폰 배치는 이 버튼들을 폰 틀의 위 막대가 맡아 화면 안에는 없다
import { useEffect } from 'react'
import { PlusIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useChatView } from '@/features/chatView'
import { useMobileUi } from '@/mobile/ui'
import { useOffice, type View } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { PAGE_SEARCH_VIEWS } from './pageTools'

const askPageNew = () => useMobileUi.getState().askPageNew()
const openNewTask = () => useOffice.getState().openNewTask()
const NEW_BUTTONS: Partial<Record<View, { label: TKey; run: () => void }>> = {
  today: { label: 'shell.newTask', run: openNewTask },
  board: { label: 'shell.newTask', run: openNewTask },
  memo: { label: 'memo.new', run: askPageNew },
  org: { label: 'v3org.new', run: askPageNew },
  schedule: { label: 'v3sched.new', run: askPageNew },
  manuals: { label: 'manualStart.button', run: askPageNew },
  dashboard: { label: 'v3staff.add', run: () => useOffice.getState().setHireOpen(true) },
}

export function PaneTools({ view }: { view: View }) {
  const isSearchOpen = useMobileUi((s) => s.isPageSearchOpen)
  const setSearchOpen = useMobileUi((s) => s.setPageSearchOpen)
  // 대화는 방 목록을 볼 때만 — 방 안 찾기는 방 머리 ⋯에 있다
  const isRoomList = useChatView((s) => s.tab === 'rooms' && s.isPhoneList)
  useEffect(() => {
    setSearchOpen(false)
    return () => setSearchOpen(false)
  }, [view, isRoomList, setSearchOpen])
  const add = NEW_BUTTONS[view]
  const searchLabel = t(view === 'chat' ? 'talk.list.find' : 'wk.board.search')
  const hasSearch = PAGE_SEARCH_VIEWS.includes(view) || (view === 'chat' && isRoomList)
  return (
    <>
      {hasSearch && (
        <Button variant="secondary" size="icon" className="size-8" aria-pressed={isSearchOpen} aria-label={searchLabel} title={searchLabel} onClick={() => setSearchOpen(!isSearchOpen)}>
          <SearchIcon />
        </Button>
      )}
      {add && (
        <Button variant="secondary" size="icon" className="size-8" aria-label={t(add.label)} title={t(add.label)} onClick={add.run}>
          <PlusIcon />
        </Button>
      )}
    </>
  )
}
