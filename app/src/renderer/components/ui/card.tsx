import * as React from 'react'
import { cn } from '@/lib/utils'

/** 카드 (시안 .card): 흰 판, 테두리 없음, 큰 모서리 --r-card, 옅은 그림자 */
function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card" className={cn('bg-(--surface) text-card-foreground flex min-w-0 flex-col gap-4 rounded-(--r-card) border-0 p-4 shadow-(--shadow-card)', className)} {...props} />
}

export { Card }
