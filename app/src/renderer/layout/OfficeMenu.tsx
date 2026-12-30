import { useEffect, useRef, useState } from 'react'
import { EllipsisIcon, HelpCircleIcon, PlusIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NAV_GROUPS, useNavBadges, useOpenGroup, type NavGroup } from '@/features/nav'
import { groupBadge, groupOfView, visibleGroups } from '@/features/navGroups'
import { NavMoreList } from '@/features/NavMoreList'
import { useShownView } from '@/features/officeWindow'
import { isPhoneOneColumn, openRoomsTab } from '@/features/chatView'
import { askMemoList } from '@/features/memo/phoneMemo'
import { useBackLayer } from '@/mobile/backStack'
import { useMobileUi } from '@/mobile/ui'
import { notifiableVersion, useUpdateStore } from '@/lib/update'
import { useBump } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

/** 아래 묶음 줄(NavMoreList)과 같은 줄 모양 */
const ROW = 'text-foreground h-auto min-h-12 justify-start gap-3 px-4 text-left text-base font-normal phone:px-4'
/** 사무실은 이 메뉴가 뜨는 바탕이라 뺀다 */
const HIDDEN = new Set(['map'])

/** 3D 사무실의 아래 메뉴: 화면을 넓게 쓰도록 탭 막대 대신 ⋯ 하나만 띄우고, 누르면 모든 메뉴가 펼쳐진다 (12-30 대표) */
export function OfficeMenu({ ref, fab, hasHelp = true }: { ref?: React.Ref<HTMLDivElement>; /** PC는 맨 윗줄에 도움말이 따로 있어 뺀다 */ hasHelp?: boolean; /** 그 화면의 새로 만들기 (메모·매뉴얼) */ fab?: { label: string; onClick: () => void } }) {
  const view = useShownView()
  const [isOpen, setOpen] = useState(false)
  const setHelpOpen = useMobileUi((s) => s.setHelpOpen)
  const openNewTask = useOffice((s) => s.openNewTask)
  const openGroup = useOpenGroup()
  const badges = useNavBadges()
  const newVersion = notifiableVersion(useUpdateStore((s) => s.status))
  const buttonRef = useRef<HTMLButtonElement>(null)
  // 업무 모드에는 사무실이 없으니 늘 사무실 모드의 묶음이다
  const groups = visibleGroups(NAV_GROUPS, false).filter((g) => !HIDDEN.has(g.id))
  const total = groups.reduce((n, g) => n + groupBadge(g, badges, false), 0)
  const bump = useBump(total)
  const close = () => setOpen(false)
  useBackLayer(isOpen, close)
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen])
  const go = (g: NavGroup) => {
    close()
    openGroup(g)
    if (!isPhoneOneColumn()) return
    if (g.id === 'talk') openRoomsTab()
    if (g.id === 'memo') askMemoList()
  }
  return (
    <div ref={ref} className="phone-tabbar absolute right-4 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-20">
      {isOpen && (
        <>
          <div aria-hidden className="fixed inset-0" onClick={close} />
          <nav data-esc data-state="open" aria-label={t('shell.moreDesc')} className="mo-menu glass-menu origin-bottom-right text-popover-foreground absolute right-0 bottom-full mb-2 flex max-h-[calc(100dvh-160px)] w-60 flex-col gap-0.5 overflow-y-auto rounded-(--r-menu) p-1.5 short:grid short:max-h-[calc(100dvh-100px)] short:w-[min(600px,calc(100vw-32px))] short:grid-cols-3">
            <Button
              variant="ghost"
              data-tour="nav-new-task"
              className={cn(ROW, 'text-primary font-semibold')}
              onClick={() => {
                close()
                openNewTask()
              }}
            >
              <PlusIcon className="size-5" strokeWidth={2} />
              <span className="flex-1">{t('shell.newTask')}</span>
            </Button>
            <NavMoreList groups={groups} isWorkMode={false} newVersion={newVersion} currentId={groupOfView(NAV_GROUPS, view)?.id} onPick={go} />
            {hasHelp && (
              <Button
                variant="ghost"
                data-tour="help"
                className={ROW}
                onClick={() => {
                  close()
                  setHelpOpen(true)
                }}
              >
                <HelpCircleIcon className="text-primary size-5" strokeWidth={1.8} />
                <span className="flex-1">{t('helpMenu.open')}</span>
              </Button>
            )}
          </nav>
        </>
      )}
      {fab && !isOpen && (
        <Button variant="ghost" aria-label={fab.label} title={fab.label} onClick={fab.onClick} className="glass glass-lg text-primary absolute right-full bottom-0 mr-2 size-[54px] rounded-full phone:px-0">
          <PlusIcon className="size-6" strokeWidth={2} />
        </Button>
      )}
      <Button ref={buttonRef} variant="ghost" data-tour="nav-more" aria-label={t('shell.more')} aria-expanded={isOpen} onClick={() => setOpen(!isOpen)} className="glass glass-lg text-foreground short:size-[48px] phone:px-0 relative size-[54px] rounded-full p-0">
        {isOpen ? <XIcon className="size-6" strokeWidth={2} /> : <EllipsisIcon className="size-7" strokeWidth={2} />}
        {!isOpen && total > 0 && (
          <span key={bump.key} data-nav-badge className={cn(bump.className, 'bg-primary text-primary-foreground absolute top-0.5 right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-[5px] text-[11px] font-bold')}>
            {total > 99 ? '99+' : total}
          </span>
        )}
      </Button>
    </div>
  )
}
