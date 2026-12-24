import { cn } from '@/lib/utils'

/** 입력 중 점 세 개 — 차례로 살짝 뛰며 0.9초마다 반복 (29절 11번, index.css .mo-typing). 움직임 줄이기면 멈춘 점 세 개 */
export function TypingDots({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('mo-typing', className)}>
      <i />
      <i />
      <i />
    </span>
  )
}
