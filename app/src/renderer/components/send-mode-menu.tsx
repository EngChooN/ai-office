import { CheckIcon, ChevronDownIcon } from 'lucide-react'
import { t, type TKey } from '@shared/i18n'
import { PopMenu } from '@/components/pop-menu'
import { PhoneHit } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type SendMode = 'after' | 'now'

/**
 * 받는 직원이 일하는 중일 때 입력 줄의 '끝나면 보내기 ▾' — 직원 패널·단체방·비서가 같이 쓴다 (110절).
 * 버튼 모양은 여기 한 곳에만 둔다 — '지금 끼어들기'를 골라도 '끝나면 보내기'와 같은 모양이고 글자만 바뀐다 (12-22 대표).
 * 굵은 이름 + 설명 두 줄, 고른 줄 오른쪽에 체크. 판은 PopMenu라 버튼 쪽에서 펼쳐지며 뜬다.
 * 세로 폰에서는 글 칸이 윗줄을 다 쓰고 이 버튼은 ＋·보내기와 아랫줄로 간다 — index.css .send-mode (이 버튼이 들어오면 글 칸이 31px까지 좁아졌다, 12-22).
 * 설명 글은 화면마다 다르다(단체방은 '일하는 직원은 …') — hints로 넘긴다
 */
export function SendModeMenu({ mode, onPick, label, hints, isDisabled, className = 'mb-[3px] max-md:mb-1 phone:mb-1' }: { mode: SendMode; onPick: (m: SendMode) => void; label: string; hints: Record<SendMode, TKey>; isDisabled?: boolean; /** 자리(여백)만 — 모양은 바꾸지 않는다 */ className?: string }) {
  return (
    <PopMenu
      label={label}
      isDisabled={isDisabled}
      icon={
        <>
          {t(mode === 'now' ? 'v2staff.composer.now' : 'v2staff.composer.after')}
          <ChevronDownIcon className="size-3.5" />
          <PhoneHit />
        </>
      }
      className={cn('send-mode', className)}
      buttonClassName="lg-chip text-foreground h-8 w-auto gap-0.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap hover:bg-(--fill-hover) max-md:px-2 max-md:bg-transparent max-md:text-muted-foreground phone:min-h-0 phone:min-w-0 phone:bg-transparent phone:px-2 phone:text-sm phone:text-muted-foreground"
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
