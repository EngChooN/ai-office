import { useShallow } from 'zustand/react/shallow'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { useOffice } from '@/store'
import { browserOwner, OwnerIcon, ownerTitle, type BrowserOwner } from './BrowserOwner'
import { openBrowserPane, useBrowserPane } from './browserStore'

interface OtherBrowser {
  id: string
  owner: BrowserOwner
}

/** 켜져 있는 다른 브라우저 */
export function useOtherBrowsers(id: string): OtherBrowser[] {
  const states = useBrowserPane((s) => s.states)
  const office = useOffice(useShallow((s) => ({ staff: s.staff, teams: s.teams, labs: s.labs, chatGroups: s.chatGroups })))
  return states.flatMap((b) => {
    const owner = b.staffId === id ? null : browserOwner(b.staffId, office)
    return owner ? [{ id: b.staffId, owner }] : []
  })
}

export function OtherBrowserItems({ others, onDone, className }: { others: OtherBrowser[]; onDone: () => void; className?: string }) {
  return others.map((o) => (
    <PopMenuItem key={o.id} icon={<OwnerIcon owner={o.owner} />} className={className} onClick={() => (openBrowserPane(o.id), onDone())}>
      <span className="truncate">{ownerTitle(o.owner)}</span>
    </PopMenuItem>
  ))
}

/** 켜져 있는 다른 브라우저로 옮겨 가기 */
export function OtherBrowsers({ id }: { id: string }) {
  const others = useOtherBrowsers(id)
  if (!others.length) return null
  return (
    <PopMenu icon={<span className="text-[13px]">+{others.length}</span>} label={others.map((o) => ownerTitle(o.owner)).join(', ')} opens="up" buttonClassName="size-8">
      {(close) => <OtherBrowserItems others={others} onDone={close} />}
    </PopMenu>
  )
}
