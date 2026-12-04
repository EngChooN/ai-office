import * as React from 'react'
import { cn } from '@/lib/utils'

/** 거르기 칩 (시안 .fchip): 회색 채움 알약, 고르면 진한 바탕 + 흰 글자. 높이 40, 폰 48·글자 16.
 *  selected를 주면 aria-pressed로 알린다(켜고 끄는 칩). 칩 줄은 감싸는 쪽에서 flex gap-2 */
function Chip({ selected, className, type = 'button', ...props }: React.ComponentProps<'button'> & { selected?: boolean }) {
  return (
    <button
      type={type}
      data-slot="chip"
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-(--r-pill) border-0 px-4 text-[13px] font-semibold transition-[background-color,color] duration-(--transition-fast) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4 phone:min-h-12 phone:min-w-12 phone:justify-center phone:text-base',
        selected ? 'bg-foreground text-white dark:bg-(--sel) dark:text-foreground' : 'bg-(--fill) text-foreground hover:bg-(--fill-hover) active:bg-(--fill-press)',
        className,
      )}
      {...props}
    />
  )
}

export { Chip }
