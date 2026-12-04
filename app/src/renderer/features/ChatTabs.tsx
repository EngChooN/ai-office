import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'
import { openQuickList, openRoomsTab, useChatView } from './chatView'

/** '대화' 안 두 탭: 단체방 / 빠른 대화 (시안 OWNER quickchat → chat). 목록 칸 맨 위 세그먼트 */
export function ChatTabs({ className }: { className?: string }) {
  const tab = useChatView((s) => s.tab)
  const item = (value: 'rooms' | 'quick', label: string, onClick: () => void) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === value}
      onClick={() => tab !== value && onClick()}
      className={cn('flex h-9 flex-1 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap max-md:h-11 max-md:text-base', tab === value ? 'bg-surface font-semibold shadow-[0_3px_8px_rgba(0,0,0,.12),0_0_0_.5px_rgba(0,0,0,.04)]' : 'text-foreground font-medium hover:bg-(--fill-hover)')}
    >
      {label}
    </button>
  )
  return (
    <div role="tablist" aria-label={t('nav.chat')} className={cn('bg-fill mx-4 mt-4 flex gap-0 rounded-full p-[3px]', className)}>
      {item('rooms', t('talk.tab.rooms'), openRoomsTab)}
      {item('quick', t('talk.tab.quick'), openQuickList)}
    </div>
  )
}
