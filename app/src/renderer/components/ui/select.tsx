import * as React from 'react'
import { cn } from '@/lib/utils'

/** 네이티브 select를 입력칸(.inp)과 같은 회색 채움 알약으로 (Radix Select 대신 가볍게)
 *  기본 화살표는 숨기고, 꺾쇠(--select-chevron)를 안쪽으로 들여 그린다 */
function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      data-slot="select"
      className={cn(
        'text-foreground h-11 appearance-none rounded-(--r-pill) border-0 bg-(--fill) bg-[image:var(--select-chevron)] bg-[length:0.875rem] bg-[position:right_1rem_center] bg-no-repeat pr-10 pl-4 text-sm outline-none transition-[box-shadow] focus-visible:shadow-[0_0_0_2px_var(--focus),0_0_0_5px_rgba(10,100,214,.18)] aria-invalid:shadow-[0_0_0_2px_var(--err)] disabled:cursor-not-allowed disabled:bg-[rgba(118,118,128,.06)] disabled:text-muted-foreground phone:h-12 phone:text-base',
        className,
      )}
      {...props}
    />
  )
}

export { NativeSelect }
