import { useState, type CSSProperties } from 'react'
import { BotIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PopMenu } from '@/components/pop-menu'
import { cn } from '@/lib/utils'
import { SHELL } from '@/shell'
import { useOffice } from '@/store'
import { friendlyError } from '@shared/ipcError'
import { t } from '@shared/i18n'
import { openAutoSettings } from './AutoApproveMark'
import { ErrorDetail } from './ErrorDetail'

// 폰: 연결된 PC 이름과 완전 자율 표시 (2027-01-02 대표: 1안). 다른 화면은 제목 밑 한 줄, 사무실은 윗줄의 알약.
// PC 이름(● PC 2 ⌄)은 폰 앱이 이 자리 위에 그린다 — 자리는 mobile/install.ts chipNotice가 알리고, 칩 폭은 셸이 --pc-chip(오른쪽 끝)으로 돌려준다.
// 칩이 창에 덮여 잠시 사라져도 자율 표시가 밀리지 않게 마지막 값(--pc-chip-last)을 쓴다

const CHIP_SPACE: CSSProperties = { width: 'max(0px, var(--pc-chip, var(--pc-chip-last, 0px)) - var(--pc-chip-x, 0px))' }
/** 칩이 쓰지 못하게 남겨 둘 폭: 자율 표시(글자까지 / 아이콘만) */
const AUTO_TEXT_ROOM = 58
const AUTO_ICON_ROOM = 26

/** 완전 자율 표시. 누르면 무엇인지 알려 주는 작은 창에서 끄거나 설정으로 간다 */
function AutoMenu({ isIconOnly }: { isIconOnly?: boolean }) {
  const [error, setError] = useState<{ text: string; raw: string } | null>(null)
  const turnOff = async (close: () => void) => {
    try {
      await window.office.setAutoFull(false)
      close()
    } catch (e) {
      setError(friendlyError(e, t('common.errorTryAgain')))
    }
  }
  return (
    <PopMenu
      opens="down"
      label={t('v3shell.auto.title')}
      menuWidth={272}
      onOpenChange={() => setError(null)}
      buttonClassName={cn('lgx-bare hit-44 h-5 w-auto gap-1 rounded-full border-transparent bg-transparent! bg-none! px-1 text-[13px] leading-5 font-semibold text-(--wait)! shadow-none! backdrop-filter-none! phone:h-5 phone:min-h-0 phone:min-w-0 phone:px-1', isIconOnly && 'h-8 phone:h-8')}
      icon={
        <>
          <BotIcon aria-hidden className={isIconOnly ? 'size-[18px]' : 'size-4'} />
          {!isIconOnly && <span>{t('v3shell.auto.short')}</span>}
        </>
      }
    >
      {(close) => (
        <div className="flex flex-col gap-1 p-2.5">
          <b className="flex items-center gap-2 text-[15px] leading-6 font-bold text-(--wait)">
            <BotIcon aria-hidden className="size-[18px] shrink-0" />
            {t('v3shell.auto.title')}
          </b>
          <p className="m-0 text-sm leading-5 whitespace-pre-line">{t('v3shell.auto.menuDesc')}</p>
          {error && (
            <div role="alert" className="text-err text-sm">
              {error.text}
              <ErrorDetail raw={error.raw} />
            </div>
          )}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button variant="secondary" className="text-foreground" onClick={() => void turnOff(close)}>
              {t('v3shell.auto.turnOff')}
            </Button>
            <Button
              variant="secondary"
              className="text-foreground"
              onClick={() => {
                close()
                openAutoSettings()
              }}
            >
              {t('v3shell.auto.settings')}
            </Button>
          </div>
        </div>
      )}
    </PopMenu>
  )
}

/** 제목 밑 한 줄 */
export function PcLine() {
  const isAuto = useOffice((s) => s.autoApprove.isActive)
  const hasChip = SHELL === 'mobile'
  if (!hasChip && !isAuto) return null
  return (
    // 칩은 안쪽 여백이 4라 그만큼 왼쪽에서 시작해야 점이 제목 글자와 맞는다
    <div data-pc-chip-slot={hasChip ? 'start' : undefined} data-pc-chip-reserve={isAuto ? AUTO_TEXT_ROOM : 0} className="-ml-1 flex h-5 min-w-0 items-center">
      {hasChip && <span aria-hidden className="h-5 shrink-0" style={CHIP_SPACE} />}
      {isAuto && <AutoMenu />}
    </div>
  )
}

/** 사무실 윗줄의 알약 (제목 줄이 없는 화면) */
export function PcPill({ className }: { className?: string }) {
  const isAuto = useOffice((s) => s.autoApprove.isActive)
  const hasChip = SHELL === 'mobile'
  if (!hasChip && !(SHELL === 'pocket' && isAuto)) return null
  return (
    <div data-hud data-pc-chip-slot={hasChip ? 'start' : undefined} data-pc-chip-inset={4} data-pc-chip-reserve={(isAuto ? AUTO_ICON_ROOM : 0) + 4} className={cn('pointer-events-none flex h-10 min-w-0 items-center', className)}>
      <div className="glass-field pointer-events-auto inline-flex h-10 max-w-full items-center rounded-full px-1">
        {hasChip && <span aria-hidden className="h-10 shrink-0" style={CHIP_SPACE} />}
        {isAuto && <AutoMenu isIconOnly />}
      </div>
    </div>
  )
}
