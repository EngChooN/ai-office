import { PhoneHit } from '@/components/ui/button'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { useSlideThumb } from '@/lib/motion'
import { layerAttr, useLayer } from '@/components/ui/layer'

/** 알약 묶음 선택 (시안 .seg / .tabs): B안 유리 막대 안에서 고른 칸만 밝은 유리가 떠오른다(12-06 24절 ②).
 *  크기는 docs/design/size-guide.md 단계를 따른다 — size="md"(기본) 칸 높이 40·폰 48, size="sm" 32·폰 44 (좁은 칸: 직원 패널·대화 목록·방 옆 칸·창 안 보조).
 *  variant="pills" (시안 .hscroll>.tabs — 업무 창·직원 패널 안 탭): 트랙 없이 떨어진 알약, 고른 칸은 회색 유리·굵게.
 *  창 판(.dialog-surface) 안에서는 막대·손잡이·알약 모두 유리 없는 단색 (index.css '창 안 세그먼트', 12-15 대표 지시).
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
  /** 줄 폭을 꽉 채우고 칸을 똑같이 나눈다 — 아이콘 위·글자 아래 탭바(데스크 펫)만. 글자 탭바는 쓰지 않는다: 칸 = 글자 + 양옆 16 (97절) */
  block?: boolean
  /** track = 유리 막대 안 밝은 유리 알약(기본), pills = 떨어진 알약 */
  variant?: 'track' | 'pills'
  /** 크기 단계 (docs/design/size-guide.md): md = 보통(기본), sm = 작게. 버튼과 한 줄에 놓을 때는 막대 전체 높이가 옆 버튼과 같게 — bar = 40(보통 버튼 옆), xs = 32(작은 버튼 옆). 높이·글자는 itemClassName으로 덮지 말고 이걸로 고른다 */
  size?: 'xs' | 'sm' | 'bar' | 'md'
  className?: string
  itemClassName?: string
  'aria-label'?: string
  /** 누르면 다른 화면으로 가서 줄이 새로 그려지는 탭(단체방/빠른 대화 등) — 같은 이름끼리 직전 알약 자리에서 미끄러져 온다 (111절) */
  memoryKey?: string
}

// 칸 포커스 테두리는 키보드로 옮길 때만 은은하게 (index.css [data-slot='segmented']) — 마우스로 누른 뒤·창이 열리며 저절로 잡힌 포커스엔 안 그린다.
// 마지막 입력이 키보드 이동(Tab·화살표)인지 마우스·터치인지 html[data-input]에 적어 둔다
if (typeof document !== 'undefined' && !document.documentElement.dataset.inputWatch) {
  const root = document.documentElement
  root.dataset.inputWatch = '1'
  const NAV_KEYS = new Set(['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'])
  document.addEventListener('keydown', (e) => NAV_KEYS.has(e.key) && (root.dataset.input = 'key'), true)
  document.addEventListener('pointerdown', () => (root.dataset.input = 'pointer'), true)
}

// 칸이 줄 폭보다 많으면(data-overflow) 막대 밖으로 삐져나오지 않고 막대 안에서 옆으로 밀어 본다 (스크롤 막대는 숨김, 12-07 직원 상태 막대).
// 넘칠 때만 자른다 — 늘 자르면 밝은 화면에서 고른 칸 아래로 퍼지는 그림자까지 잘린다
const trackClass =
  'relative flex w-max max-w-full min-w-0 data-overflow:overflow-x-auto data-overflow:overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-(--r-pill) glass-field p-(--tab-inset)'
const itemClass =
  'relative inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-(--r-pill) border-0 font-medium text-foreground transition-[background-color,box-shadow] duration-(--transition-fast) disabled:cursor-not-allowed disabled:text-muted-foreground phone:text-[15px]'
// 크기 단계 — 칸 높이(PC/폰): 작게 32/36, 보통 40/40 (12-30 대표: 폰·비서 창 부품이 크다). 폰 누르는 영역은 PhoneHit로 위아래를 넓힌다. 폰 글자는 둘 다 15. 글자 양옆 여백은 크기와 상관없이 --tab-pad-x(16) — itemClassName으로 덮지 않는다 (97절)
const itemSizeClass = {
  xs: 'h-[26px] gap-1 px-2.5 text-[13px] phone:h-[26px]',
  bar: 'h-[34px] gap-1 px-(--tab-pad-x) text-[13px] phone:h-[34px]',
  sm: 'h-8 gap-1 px-(--tab-pad-x) text-[13px] phone:h-9 phone:min-w-9',
  md: 'h-10 gap-1.5 px-(--tab-pad-x) text-sm phone:h-10 phone:min-w-10',
} as const
// 고른 칸의 밝은 유리는 칸 대신 뒤에 깔린 알약(.mo-thumb)이 그리고, 고르면 옆으로 미끄러진다 (29절 7번)
const itemOnClass = 'font-bold'
const itemOffClass = 'bg-transparent hover:bg-white/50 dark:hover:bg-white/10'
// 떨어진 알약: 그림자가 잘리지 않게 트랙에 여백 4를 두고 같은 만큼 바깥으로 당긴다
const pillsTrackClass = 'flex w-max max-w-full min-w-0 gap-2 p-1 -m-1 phone:gap-1'
const pillsOnClass = 'bg-(--glass-sel) font-bold shadow-(--glass-sel-edge)'
const pillsOffClass = 'bg-(--glass-bg) shadow-(--glass-edge) hover:bg-(--fill)'

// 고른 칸이 흐린 끝(--tab-fade)에 걸리지 않을 만큼 막대 안에서 민다. 맨 앞·맨 뒤 칸은 끝까지 밀어 그쪽 흐림이 사라지게
function revealOn(group: HTMLElement, on: HTMLElement | null | undefined) {
  if (!on || !group.hasAttribute('data-overflow')) return
  const pad = parseFloat(getComputedStyle(group).getPropertyValue('--tab-fade')) || 0
  const left = on.offsetLeft - pad
  const right = on.offsetLeft + on.offsetWidth + pad - group.clientWidth
  if (left < group.scrollLeft) group.scrollLeft = Math.max(0, left)
  else if (right > group.scrollLeft) group.scrollLeft = right
}

function Segmented<T extends string>({ value, onValueChange, options, role = 'group', block, variant = 'track', size = 'md', className, itemClassName, 'aria-label': ariaLabel, memoryKey }: SegmentedProps<T>) {
  const isTabs = role === 'tablist'
  const isPills = variant === 'pills'
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const groupRef = React.useRef<HTMLDivElement>(null)
  const thumbRef = useSlideThumb(groupRef, memoryKey)
  const onIndex = options.findIndex((o) => o.value === value)
  // 판 위(plate)에서는 막대 흐림을 끈다 — 유리 위 유리 금지 (index.css ⑦)
  const layer = layerAttr(useLayer())

  // 칸이 넘치는지 지켜보다 넘치면 data-overflow를 단다 (창·글자 폭이 바뀌면 다시 잰다).
  // 밀어 볼 거리가 남은 쪽 끝은 data-fade-start/end로 흐리게 지운다 — 글자가 칼로 자른 듯 끊겨 보이지 않고 "더 있음"으로 읽히게 (index.css, 12-15 QA 390)
  const onIndexRef = React.useRef(onIndex)
  onIndexRef.current = onIndex
  React.useLayoutEffect(() => {
    const group = groupRef.current
    if (isPills || !group) return
    const fade = () => {
      const isOver = group.hasAttribute('data-overflow')
      group.toggleAttribute('data-fade-start', isOver && group.scrollLeft > 1)
      group.toggleAttribute('data-fade-end', isOver && group.scrollLeft + group.clientWidth < group.scrollWidth - 1)
    }
    const check = () => {
      // scrollWidth로 재면 줄어든 칸으로 미끄러지는 중인 알약까지 들어가 안 넘쳐도 넘친 것으로 남는다 — 칸의 끝으로 잰다
      const first = refs.current[0]
      const last = refs.current[options.length - 1]
      group.toggleAttribute('data-overflow', !!first && !!last && last.offsetLeft + last.offsetWidth + first.offsetLeft > group.clientWidth + 1)
      // 폭이 나중에 정해져도(오른쪽 깔때기·돋보기가 늦게 붙는 등) 고른 칸이 가려지지 않게 다시 맞춘다
      revealOn(group, refs.current[onIndexRef.current])
      fade()
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(group)
    for (const el of refs.current) if (el) ro.observe(el)
    group.addEventListener('scroll', fade, { passive: true })
    return () => (ro.disconnect(), group.removeEventListener('scroll', fade))
  }, [isPills, options.length])

  // 밀어 보는 막대에서 고른 칸이 가려져 있으면 보이게 옆으로 옮긴다 (페이지는 안 움직이게 막대 안에서만)
  React.useEffect(() => {
    const group = groupRef.current
    if (group) revealOn(group, refs.current[onIndex])
  }, [onIndex])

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
    <div ref={groupRef} role={role} aria-label={ariaLabel} data-slot="segmented" data-variant={variant} data-layer={layer} className={cn(isPills ? pillsTrackClass : trackClass, block && (isPills ? 'w-[calc(100%+0.5rem)]' : 'w-full'), className)}>
      {/* 떨어진 알약(pills)은 칸마다 바탕이 있어 미끄러지는 알약이 가려진다 — 고른 칸 색만 바뀐다 */}
      {!isPills && <span ref={thumbRef} aria-hidden className="mo-thumb lg-on" />}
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
            // 고른 탭이 없으면(대화 전환 탭이 다른 화면에 놓일 때) 모든 탭에 Tab 키로 닿게 둔다
            tabIndex={isTabs && !isOn && onIndex !== -1 ? -1 : undefined}
            disabled={o.disabled}
            onClick={() => onValueChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            // 꽉 채울 때도 칸은 글자보다 좁아지지 않는다 — 폰 min-w가 먹으면 글자끼리 겹친다. 넘치면 막대 안에서 밀어 본다
            className={cn(itemClass, itemSizeClass[size], isPills ? (isOn ? pillsOnClass : pillsOffClass) : isOn ? itemOnClass : itemOffClass, block && 'flex-1 min-w-fit phone:min-w-fit', itemClassName)}
          >
            {o.label}
            <PhoneHit className="inset-x-0" />
          </button>
        )
      })}
    </div>
  )
}

export { Segmented, type SegmentedOption, type SegmentedProps }
