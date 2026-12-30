import { EyeOffIcon, Maximize2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { trayPlace } from '@/lib/platform'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'

const ICON = 'size-8 phone:min-h-8 phone:min-w-8 rounded-full text-muted-foreground hover:bg-fill'

/** 바탕화면 비서 옆 작은 창의 맨 위 막대: 보던 화면을 큰 창으로 · 비서 숨기기 · 닫기 */
export function PocketBar() {
  const view = useOffice((s) => s.view)
  return (
    <div data-pocket-bar className="flex h-10 shrink-0 items-center gap-0.5 px-2">
      <span className="text-muted-foreground min-w-0 flex-1 truncate pl-3 text-xs font-medium">AI Office</span>
      <Button size="icon" variant="ghost" className={ICON} aria-label={t('deskPet.openApp')} title={t('deskPet.openApp')} onClick={() => window.officePocket?.openApp({ kind: 'view', view })}>
        <Maximize2Icon className="size-4" />
      </Button>
      <Button size="icon" variant="ghost" className={ICON} aria-label={t('deskPet.hide')} title={t('deskPet.hideHint', { place: trayPlace() })} onClick={() => window.officePocket?.hidePet()}>
        <EyeOffIcon className="size-4" />
      </Button>
      <Button size="icon" variant="ghost" className={ICON} aria-label={t('deskPet.close')} title={t('deskPet.close')} onClick={() => window.officePocket?.close()}>
        <XIcon className="size-4" />
      </Button>
    </div>
  )
}
