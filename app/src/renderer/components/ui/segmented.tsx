import * as React from 'react'
import { cn } from '@/lib/utils'

/** 알약 묶음 선택 (시안 .seg / .tabs): 회색 채움 트랙 안에서 고른 칸만 흰 알약이 떠오른다. 높이 40, 폰 48.
 *  variant="pills" (시안 .hscroll>.tabs — 업무 창·직원 패널 안 탭): 트랙 없이 떨어진 알약, 고른 칸은 회색 유리·굵게.
 *  role="group"(기본) = 버튼마다 aria-pressed, role="tablist" = 탭마다 role="tab"·aria-selected(좌우 화살표로 이동) */
type SegmentedOption<T extends string> = {
  value: T
  label: React.ReactNode
  /** 화면 읽기용 이름 — label이 아이콘뿐일 때 */
  ariaLabel?: string
  /** 탭 패널 id (role="tablist"일 때 aria-controls) */
  controls?: string
  disabled?: boolean
}

type SegmentedProps<T extends string> = {
  value: T
  onValueChange: (value: T) => void
  options: readonly SegmentedOption<T>[]
  role?: 'group' | 'tablist'
  /** 줄 폭을 꽉 채우고 칸을 똑같이 나눈다 (시안 .tabs.tph) */
  block?: boolean
  /** track = 회색 트랙 안 흰 알약(기본), pills = 떨어진 알약 */
  variant?: 'track' | 'pills'
  className?: string
  itemClassName?: string
  'aria-label'?: string
}

const trackClass = 'flex w-max max-w-full min-w-0 rounded-(--r-pill) bg-(--fill) p-[3px] phone:p-0.5'
const itemClass =
  'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-(--r-pill) border-0 px-4 text-sm font-medium text-foreground transition-[background-color,box-shadow] duration-(--transition-fast) focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:text-muted-foreground phone:h-12 phone:min-w-12 phone:text-base'
const itemOnClass = 'bg-(--surface) font-semibold shadow-[0_3px_8px_rgba(0,0,0,.12),0_0_0_.5px_rgba(0,0,0,.04)]'
const itemOffClass = 'bg-transparent hover:bg-white/50 dark:hover:bg-white/10'
// 떨어진 알약: 그림자가 잘리지 않게 트랙에 여백 4를 두고 같은 만큼 바깥으로 당긴다
const pillsTrackClass = 'flex w-max max-w-full min-w-0 gap-2 p-1 -m-1 phone:gap-1'
const pillsOnClass = 'bg-(--glass-sel) font-bold shadow-(--glass-sel-edge)'
const pillsOffClass = 'bg-(--glass-bg) shadow-(--glass-edge) hover:bg-(--fill)'

function Segmented<T extends string>({ value, onValueChange, options, role = 'group', block, variant = 'track', className, itemClassName, 'aria-label': ariaLabel }: SegmentedProps<T>) {
  const isTabs = role === 'tablist'
  const isPills = variant === 'pills'
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (!isTabs || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
    e.preventDefault()
    const step = e.key === 'ArrowRight' ? 1 : -1
    for (let i = 1; i <= options.length; i++) {
      const next = (index + step * i + options.length) % options.length
      if (options[next].disabled) continue
      onValueChange(options[next].value)
      refs.current[next]?.focus()
      return
    }
  }

  return (
    <div role={role} aria-label={ariaLabel} data-slot="segmented" className={cn(isPills ? pillsTrackClass : trackClass, block && (isPills ? 'w-[calc(100%+0.5rem)]' : 'w-full'), className)}>
      {options.map((o, i) => {
        const isOn = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role={isTabs ? 'tab' : undefined}
            aria-selected={isTabs ? isOn : undefined}
            aria-pressed={isTabs ? undefined : isOn}
            aria-controls={isTabs ? o.controls : undefined}
            aria-label={o.ariaLabel}
            tabIndex={isTabs && !isOn ? -1 : undefined}
            disabled={o.disabled}
            onClick={() => onValueChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(itemClass, isPills ? (isOn ? pillsOnClass : pillsOffClass) : isOn ? itemOnClass : itemOffClass, block && 'flex-1', itemClassName)}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export { Segmented, type SegmentedOption, type SegmentedProps }
