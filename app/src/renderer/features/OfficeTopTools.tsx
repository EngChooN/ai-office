import { SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { modKey } from '@/lib/platform'
import { IS_REMOTE_SCREEN } from '@/shell'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { ConnectTopButton } from './connect/ConnectEntry'
import { WorkModeSwitch } from './Sidebar'
import { WorkspaceSwitcher } from './workspace/WorkspaceSwitcher'

/** 사무실 모드 창 맨 윗줄 왼쪽: 메뉴판에만 있던 것 — PC 바꾸기 · 업무/사무실 전환 · 찾기 · 휴대폰·PC 연결. isTablet은 PC 칩 자리를 비운다 */
export function OfficeTopTools({ isTablet }: { isTablet: boolean }) {
  const label = `${t('v2sec.topbar')} (${modKey()}K)`
  return (
    <div className={isTablet ? 'absolute top-0 left-[200px] flex h-11 items-center gap-1.5' : 'win:left-3 absolute top-0 left-[84px] flex h-11 items-center gap-1.5 [-webkit-app-region:no-drag]'}>
      {!isTablet && <WorkspaceSwitcher isCompact />}
      {!IS_REMOTE_SCREEN && <div data-tour="office-mode"><WorkModeSwitch /></div>}
      <Button variant="secondary" size="icon" className="size-8" aria-label={label} title={label} onClick={() => useOffice.getState().setQuickSecretaryOpen(true)}>
        <SearchIcon />
      </Button>
      {!IS_REMOTE_SCREEN && <ConnectTopButton />}
    </div>
  )
}
