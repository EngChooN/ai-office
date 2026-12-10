import * as React from 'react'
import { cn } from '@/lib/utils'
import { layerAttr, useLayer, type Layer } from '@/components/ui/layer'

/** 한 줄 입력칸 (시안 .inp): 테두리 없이 옅은 회색 채움 알약. 높이 44, 폰 48·글자 16.
 *  떠 있는 층(머리·FloatLayer)에서만 유리 — 판 위(plate)·내용층은 평면(애플 텍스트 필드, 86절 A5) */
function Input({ className, type, layer, ...props }: React.ComponentProps<'input'> & { layer?: Layer }) {
  const own = useLayer(layer)
  return (
    <input
      type={type}
      data-slot="input"
      data-layer={layerAttr(own === 'float' ? own : 'content')}
      className={cn(
        'placeholder:text-muted-foreground text-foreground flex h-11 w-full min-w-0 rounded-(--r-pill) border-0 bg-(--fill) px-4 text-sm outline-none aria-invalid:shadow-[0_0_0_2px_var(--err)] disabled:cursor-not-allowed disabled:bg-[rgba(118,118,128,.06)] disabled:text-muted-foreground phone:h-12 phone:text-base',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
