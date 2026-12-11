import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { t, type TKey } from '@shared/i18n'
import { PopMenu } from '@/components/pop-menu'

type SendMode = 'after' | 'now'

/**
 * 받는 직원이 일하는 중일 때 입력 줄의 '끝나면 보내기 ▾' — 직원 패널·단체방이 같이 쓴다 (110절).
 * 굵은 이름 + 설명 두 줄, 고른 줄 오른쪽에 체크. 판은 PopMenu라 버튼 쪽에서 펼쳐지며 뜬다.
 * 설명 글은 화면마다 다르다(단체방은 '일하는 직원은 …') — hints로 넘긴다
 */
export function SendModeMenu({ mode, onPick, label, hints, isDisabled, className, buttonClassName }: { mode: SendMode; onPick: (m: SendMode) => void; label: string; hints: Record<SendMode, TKey>; isDisabled?: boolean; className?: string; buttonClassName?: string }) {
  return (
    <PopMenu
      label={label}
      isDisabled={isDisabled}
      icon={
        <>
          {t(mode === 'now' ? 'v2staff.composer.now' : 'v2staff.composer.after')}
          <ChevronDownIcon className="size-3.5" />
        </>
      }
      className={className}
      buttonClassName={buttonClassName}
    >
      {(close) =>
        (['after', 'now'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="menuitemradio"
            aria-checked={mode === m}
            onClick={() => {
              onPick(m)
              close()
            }}
            className="hover:bg-accent flex min-h-12 items-center gap-2 rounded-(--r-menu-item) px-2.5 py-1.5 text-left"
          >
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-semibold phone:text-base">{t(`v2staff.composer.${m}`)}</b>
              <span className="text-muted-foreground block text-xs phone:text-sm">{t(hints[m])}</span>
            </span>
            {mode === m && <CheckIcon className="text-primary size-4 shrink-0" />}
          </button>
        ))
      }
    </PopMenu>
  )
}
