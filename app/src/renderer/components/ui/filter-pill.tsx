import * as React from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** 머리 밑 '펼침 거르기 단추'(종류·프로젝트·담당·기간·달·정렬 ▾)의 공용 유리 알약 (25절, 12-06 유리 규칙 전체 적용).
 *  머리 밑 '하나만 고르기' 줄은 Segmented, 카드·폼 안 선택은 Chip — 이 알약은 눌러서 메뉴·목록을 펴는 단추만.
 *  isOn = 거르기를 건 상태(전체가 아님): 밝은 유리 + 파란 글자. 정렬처럼 늘 값이 있는 단추는 isOn 없이 둔다.
 *  PopMenu buttonClassName처럼 클래스만 필요한 곳은 filterPillClass, select를 덮는 단추는 FilterSelect */
const filterPillBase =
  'glass-field inline-flex size-auto min-h-10 w-auto max-w-64 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-(--r-pill) border-0 px-4 text-[13px] font-semibold text-foreground [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4 phone:min-h-10 phone:text-[15px]'

export const filterPillClass = (isOn = false) => cn(filterPillBase, isOn && 'lg-on text-primary')

/** 네이티브 select를 투명하게 덮은 유리 알약 (업무 보드 프로젝트·담당·기간 등). label = 지금 고른 값 글자('담당: 전체').
 *  isOn을 안 주면 value가 ''이 아닐 때 켜짐. ariaLabel = 화면 읽기용 이름(없으면 label). labelClassName = 글자·꺾쇠에 붙는 클래스(좁으면 숨겨 아이콘만 둘 때) */
export function FilterSelect({ label, value, onChange, children, className, icon, isOn = value !== '', ariaLabel, labelClassName }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; className?: string; icon?: React.ReactNode; isOn?: boolean; ariaLabel?: string; labelClassName?: string }) {
  return (
    <span className={cn(filterPillClass(isOn), 'relative has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus) has-[:focus-visible]:outline-solid', className)}>
      {icon}
      <span className={cn('truncate', labelClassName)}>{label}</span>
      <ChevronDownIcon aria-hidden className={cn('size-4', labelClassName)} />
      <select aria-label={ariaLabel ?? label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
        {children}
      </select>
    </span>
  )
}
