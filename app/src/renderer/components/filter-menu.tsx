import { useEffect, useRef, useState } from 'react'
import { CheckIcon, FunnelIcon, SearchIcon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useBackSearch } from '@/mobile/backStack'
import { t } from '@shared/i18n'

/** 탭 줄 오른쪽 아이콘 동그라미 (깔때기·돋보기·⋯ 공용 크기) */
export const TAB_ICON_CLASS = 'size-10 justify-center px-0 phone:size-12'

export type FilterMenuItem = { key: string; text: string; isOn: boolean; pick: () => void }
export type FilterMenuGroup = { head: string; items: FilterMenuItem[] }

/** 탭 줄 오른쪽 깔때기 버튼 하나 (애플식 — 메일 앱 거르기 메뉴처럼 묶음 머리 + 고른 줄에 체크). 결재함 처리 대기에서 시작(889d0f61).
 *  on = 지금 걸린 거르기 이름들(전체·기본값은 빼고). 하나라도 있으면 파란 켜짐 표시. 늘 아이콘만 — 탭 줄이 두 줄이 되지 않게 */
export function FilterMenu({ groups, on, menuWidth }: { groups: FilterMenuGroup[]; on: string[]; menuWidth?: number }) {
  const label = on.length ? `${t('common.filterMenu')}: ${on.join(' · ')}` : t('common.filterMenu')
  return (
    <PopMenu opens="down" icon={<FunnelIcon aria-hidden />} label={label} menuWidth={menuWidth} buttonClassName={cn(filterPillClass(on.length > 0), TAB_ICON_CLASS)}>
      {(close) =>
        groups.map((g) => (
          <div key={g.head} role="group" aria-label={g.head} className="flex flex-col">
            <div className="text-muted-foreground phone:text-sm px-2.5 pt-1.5 pb-0.5 text-xs font-semibold">{g.head}</div>
            {g.items.map((it) => (
              <PopMenuItem key={it.key} icon={<CheckIcon aria-hidden className={cn(!it.isOn && 'invisible')} />} onClick={() => (it.pick(), close())} className={cn(it.isOn && 'font-semibold')}>
                <span className="min-w-0 truncate">{it.text}</span>
              </PopMenuItem>
            ))}
          </div>
        ))
      }
    </PopMenu>
  )
}

/** 탭 줄 오른쪽 돋보기 동그라미. 누르면 그 자리에 찾기 칸이 펼쳐지고 바로 입력(탭은 min-w-0이라 줄어든다).
 *  찾는 말이 있으면 펼친 채로, 비운 채 칸 밖을 누르거나 Esc면 다시 돋보기 */
export function TabSearch({ query, onChange, label }: { query: string; onChange: (q: string) => void; label: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const isShown = isOpen || query.trim() !== ''
  useEffect(() => {
    if (isOpen) ref.current?.focus()
  }, [isOpen])
  const close = () => {
    if (query.trim() === '') setIsOpen(false)
  }
  useBackSearch(isShown, () => ref.current, () => (onChange(''), setIsOpen(false)))
  if (!isShown)
    return (
      <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} onClick={() => setIsOpen(true)} className={cn(filterPillClass(), TAB_ICON_CLASS)}>
        <SearchIcon aria-hidden />
      </Button>
    )
  // 칸은 결재함 머리 찾기 칸과 같은 부품(Input) — 돋보기를 칸 안 왼쪽에 겹친다
  return (
    <div className="phone:w-40 relative w-48" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && close()}>
      <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2" />
      <Input ref={ref} type="search" value={query} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && close()} placeholder={label} aria-label={label} className="h-10 pl-9" />
    </div>
  )
}
