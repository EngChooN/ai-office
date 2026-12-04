import * as React from 'react'
import { cn } from '@/lib/utils'

/** 한 줄 입력칸 (시안 .inp): 테두리 없이 옅은 회색 채움 알약. 높이 44, 폰 48·글자 16 */
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'placeholder:text-muted-foreground text-foreground flex h-11 w-full min-w-0 rounded-(--r-pill) border-0 bg-(--fill) px-4 text-sm outline-none transition-[box-shadow] focus-visible:shadow-[0_0_0_2px_var(--focus),0_0_0_5px_rgba(10,100,214,.18)] aria-invalid:shadow-[0_0_0_2px_var(--err)] disabled:cursor-not-allowed disabled:bg-[rgba(118,118,128,.06)] disabled:text-muted-foreground phone:h-12 phone:text-base',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
