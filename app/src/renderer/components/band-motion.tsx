import type { ReactNode } from 'react'
import { EXIT_MS, useHeld } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * 띠(결재 띠·경고 띠·안내 띠)가 나타날 때 위에서 내용 높이만큼 펼쳐지고, 사라질 때 접히며 사라진다 (29절 9번, index.css .mo-band).
 * children이 비면(null·false) 접히는 동안 마지막 내용을 그려 두고 지운다. 띠 컴포넌트는 `return null` 대신 이 안에 내용을 넣는다
 */
export function BandMotion({ children, className }: { children: ReactNode; className?: string }) {
  const { held, isOpen } = useHeld(children || null, EXIT_MS.band)
  if (!held) return null
  return (
    <div data-state={isOpen ? 'open' : 'closed'} className={cn('mo-band', className)}>
      <div>{held}</div>
    </div>
  )
}
