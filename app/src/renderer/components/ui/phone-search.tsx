import * as React from 'react'
import { SearchIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useBackSearch } from '@/mobile/backStack'
import { Button } from './button'

/** 폰 찾기 칸 접기(108절, 12-11 대표 지시 "모바일에서는 검색 인풋을 돋보기 아이콘이 있는 리퀴드 글래스 버튼으로").
 *  폰(phone:)에서는 칸 대신 돋보기 유리 버튼(폰 머리 버튼과 같은 48 원)만 둔다. 누르면 그 자리에 칸이 펼쳐지고 바로 입력.
 *  찾는 말이 있으면 펼친 채로, 비운 채 칸 밖을 누르거나 Esc면 다시 버튼. PC는 칸 그대로(버튼은 phone:에서만 보인다).
 *  폰 판정은 CSS phone: 변형만 쓴다 — 부품은 useLayout을 쓰지 않는다(scripts/mobile.test.mts) */
export function usePhoneSearch(query: string, clear: () => void, outer?: { isOpen: boolean; setIsOpen: (isOpen: boolean) => void }) {
  // outer: 펼침 상태를 밖(폰 위 막대 찾기 버튼 등)이 쥘 때 — 칸 옆 돋보기 대신 머리 버튼이 연다
  const [isInnerOpen, setIsInnerOpen] = React.useState(false)
  const isOpen = outer ? outer.isOpen : isInnerOpen
  const setIsOpen = outer ? outer.setIsOpen : setIsInnerOpen
  const boxRef = React.useRef<HTMLDivElement>(null)
  const isCollapsed = !isOpen && query.trim() === ''
  React.useEffect(() => {
    if (isOpen) boxRef.current?.querySelector('input')?.focus()
  }, [isOpen])
  const close = () => {
    if (query.trim() === '') setIsOpen(false)
  }
  // 휴대폰 뒤로 가기: 찾는 말을 지우고 접는다
  useBackSearch(!isCollapsed, () => boxRef.current?.querySelector('input'), () => (clear(), setIsOpen(false)))
  return {
    /** 폰에서 접혀 있는지 — 폰에서 칸 자리를 비울 때(phone:hidden 등) 쓴다 */
    isCollapsed,
    open: () => setIsOpen(true),
    /** 칸을 감싸는 상자에 붙인다: 폰에서 접히면 숨고, 칸 밖으로 포커스가 나가면 접는다 */
    boxProps: {
      ref: boxRef,
      onBlur: (e: React.FocusEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close()
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape') close()
      },
    },
  }
}

/** 돋보기 유리 버튼 — 폰에서만 보인다 */
export function PhoneSearchButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <Button size="icon" variant="ghost" onClick={onClick} aria-label={label} title={label} className={cn('glass glass-btn phone:inline-flex text-foreground hidden size-12 shrink-0 rounded-full', className)}>
      <SearchIcon className="size-5" aria-hidden />
    </Button>
  )
}

/** 칸을 감싸기만 하면 되는 곳: 폰에서 접히면 그 자리에 돋보기 버튼. 감싸는 상자는 display:contents라 줄 배치는 그대로 */
export function PhoneSearch({ query, onClear, label, buttonClassName, children }: { query: string; onClear: () => void; label: string; buttonClassName?: string; children: React.ReactNode }) {
  const search = usePhoneSearch(query, onClear)
  return (
    <>
      {search.isCollapsed && <PhoneSearchButton label={label} onClick={search.open} className={buttonClassName} />}
      <div {...search.boxProps} className={cn('contents', search.isCollapsed && 'phone:hidden')}>
        {children}
      </div>
    </>
  )
}
