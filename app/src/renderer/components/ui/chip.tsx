import { PhoneHit } from '@/components/ui/button'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { layerAttr, useLayer } from '@/components/ui/layer'

/** 거르기 칩 (시안 .fchip): 고르면 진한 바탕 + 흰 글자. 높이 40, 폰 40·글자 15(누르는 영역 48).
 *  안 고른 칩은 옆 선택칸·분류 알약처럼 B안 유리(86절 D2, index.css ⑦) — 창·메뉴·유리 판 안에서는 회색 채움 그대로(유리 위 유리 금지).
 *  selected를 주면 aria-pressed로 알린다(켜고 끄는 칩). 칩 줄은 감싸는 쪽에서 flex gap-2 */
function Chip({ selected, className, children, type = 'button', ...props }: React.ComponentProps<'button'> & { selected?: boolean }) {
  return (
    <button
      type={type}
      data-slot="chip"
      data-layer={layerAttr(useLayer())}
      aria-pressed={selected}
      className={cn(
        'relative inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-(--r-pill) border-0 px-4 text-[13px] font-semibold transition-[background-color,color] duration-(--transition-fast) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:text-muted-foreground [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4 phone:min-h-10 phone:min-w-10 phone:justify-center phone:text-[15px]',
        selected ? 'bg-foreground text-white dark:bg-(--sel) dark:text-foreground' : 'bg-(--fill) text-foreground hover:bg-(--fill-hover) active:bg-(--fill-press)',
        className,
      )}
      {...props}
    >
      {children}
      <PhoneHit />
    </button>
  )
}

export { Chip }
