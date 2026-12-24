import { CheckIcon, CircleIcon, HourglassIcon, PlayIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** 글 앞 상태 표시 종류 — 함수는 기호 대신 이 이름을 돌려주고, 그리는 쪽이 StatusMark로 그린다 */
export type MarkKind = 'done' | 'wait' | 'running' | 'fail' | 'todo' | 'none'

/**
 * 글 앞에 붙는 작은 상태 표시 (옛 ✓ ⏳ ▶ ! ○ – 글자 자리) — 글자 크기(1em)에 맞춰 글자색으로 그린다.
 * 장식이라 스크린리더는 건너뛴다 (뜻은 옆 글이 전한다)
 */
export function StatusMark({ kind, className }: { kind: MarkKind; className?: string }) {
  const base = cn('inline-block shrink-0 align-[-0.125em]', className)
  if (kind === 'done') return <CheckIcon aria-hidden strokeWidth={3} className={cn('size-[1em]', base)} />
  if (kind === 'wait') return <HourglassIcon aria-hidden strokeWidth={2.5} className={cn('size-[1em]', base)} />
  if (kind === 'running') return <PlayIcon aria-hidden strokeWidth={2.5} className={cn('size-[0.85em] fill-current', base)} />
  if (kind === 'todo') return <CircleIcon aria-hidden strokeWidth={2.5} className={cn('size-[0.8em]', base)} />
  return (
    <span aria-hidden className={cn(base, 'font-bold')}>
      {kind === 'fail' ? '!' : '–'}
    </span>
  )
}
