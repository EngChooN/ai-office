import * as React from 'react'
import { cn } from '@/lib/utils'

/* 애플식 스위치 (시안 settings.js .settings-sw): 트랙 44×24, 꺼짐 #C5CEDC·켜짐 --primary, 흰 손잡이 18.
   누르는 동안만 손잡이가 1.3배로 커지며 유리가 된다(theme.css 568줄, HIG '토글은 누르는 동안만 유리').
   손잡이는 가장 가까운 role="switch"(스위치 자신 또는 줄 전체 버튼)를 누르는 동안 반응한다 */
const trackClass = (checked: boolean) =>
  cn(
    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-[3px] transition-colors',
    checked ? 'bg-primary' : 'bg-(--switch-off)',
  )
const Knob = ({ checked }: { checked: boolean }) => (
  <span
    className={cn(
      'pointer-events-none block size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] transition-[translate,scale,background-color,box-shadow] duration-200',
      'in-[[role=switch]:active]:scale-130 in-[[role=switch]:active]:bg-white/60 in-[[role=switch]:active]:shadow-(--glass-edge) in-[[role=switch]:active]:backdrop-blur-[4px]',
      checked ? 'translate-x-5' : 'translate-x-0',
    )}
  />
)

/** 켜기/끄기 스위치 — 체크박스 대신 한 줄 목록 오른쪽 끝에 둔다. 폰에선 보이지 않는 칸으로 누르는 범위를 48×48까지 넓힌다 */
function Switch({ checked, onCheckedChange, className, ...props }: Omit<React.ComponentProps<'button'>, 'onChange'> & { checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-slot="switch"
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        trackClass(checked),
        'focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-(--focus) focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:pointer-events-none',
        !checked && 'disabled:bg-(--surface-2)',
        checked && 'disabled:opacity-50',
        "phone:before:absolute phone:before:-inset-x-0.5 phone:before:-inset-y-3 phone:before:content-['']",
        className,
      )}
      {...props}
    >
      <Knob checked={checked} />
    </button>
  )
}

/** 스위치 모양만 — 줄 전체가 role="switch" 버튼인 곳에 넣는다 (버튼 안에 버튼을 두지 않게) */
function SwitchTrack({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span aria-hidden data-slot="switch" aria-checked={checked} className={cn(trackClass(checked), className)}>
      <Knob checked={checked} />
    </span>
  )
}

export { Switch, SwitchTrack }
