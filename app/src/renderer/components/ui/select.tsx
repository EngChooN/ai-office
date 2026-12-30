import * as React from 'react'
import { cn } from '@/lib/utils'

/** 네이티브 select를 B안 유리 알약으로 (Radix Select 대신 가볍게, 12-06 대표 지시 — 카드 안에서도 유리, 25절 예외)
 *  기본 화살표는 숨기고, 꺾쇠(--select-chevron)는 .glass-select가 유리 바탕 위에 안쪽으로 들여 그린다(index.css).
 *  포커스·오류·비활성 테두리도 유리 가장자리와 함께 .glass-select에서 그린다
 *  창 판(.dialog-surface) 안은 입력칸과 같은 평면 — 흐림·굴절 없이 옅은 회색 채움(12-15 대표) */
function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      data-slot="select"
      className={cn(
        'glass-select text-foreground h-11 appearance-none rounded-(--r-pill) border-0 pr-10 pl-4 text-sm outline-none disabled:cursor-not-allowed disabled:text-muted-foreground phone:h-10 phone:text-[15px]',
        className,
      )}
      {...props}
    />
  )
}

export { NativeSelect }
