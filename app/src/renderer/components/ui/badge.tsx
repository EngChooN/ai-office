import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/** 상태 표시 알약 (시안 .badge): 높이 24, 12px 600, 테두리 없음.
 *  ok·wait·err·info·neutral = 시안의 상태 색. default·secondary·outline은 예전 이름 그대로 둔 것 */
const badgeVariants = cva(
  'inline-flex h-6 items-center gap-1 rounded-(--r-pill) border-0 px-2.5 text-xs font-semibold whitespace-nowrap [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-(--fill) text-foreground',
        outline: 'bg-(--fill) text-foreground',
        ok: 'bg-(--ok-bg) text-(--ok)',
        wait: 'bg-(--wait-bg) text-(--wait)',
        err: 'bg-(--err-bg) text-(--err)',
        info: 'bg-(--sel) text-(--primary-press)',
        neutral: 'bg-(--fill) text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

function Badge({ className, variant, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
