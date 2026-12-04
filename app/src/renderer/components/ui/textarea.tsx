import * as React from 'react'
import { cn } from '@/lib/utils'

/** 여러 줄 입력칸 (시안 .inp.area): 입력칸과 같은 회색 채움, 모서리 --r-in. 폰 글자 16 */
function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'placeholder:text-muted-foreground text-foreground flex min-h-24 w-full rounded-(--r-in) border-0 bg-(--fill) px-4 py-3 text-sm outline-none transition-[box-shadow] focus-visible:shadow-[0_0_0_2px_var(--focus),0_0_0_5px_rgba(10,100,214,.18)] aria-invalid:shadow-[0_0_0_2px_var(--err)] disabled:cursor-not-allowed disabled:bg-[rgba(118,118,128,.06)] disabled:text-muted-foreground phone:text-base',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
