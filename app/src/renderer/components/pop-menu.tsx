import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { LayerProvider } from '@/components/ui/layer'
import { MENU_WIDTH, menuPosition } from '@/lib/menuPosition'
import { EXIT_MS, useExit } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** 버튼을 누를 때 포커스를 빼앗지 않는다 — 입력칸 포커스가 빠지면 폰 키보드가 닫혀 분할 배치가 바뀐다. 선택 칸·체크 칸은 그대로 둔다 */
const keepFocus = (e: MouseEvent) => (e.target as HTMLElement).closest('button') && e.preventDefault()

/**
 * 버튼을 누르면 위(또는 아래)로 뜨는 작은 버튼 목록 — 분할 화면 입력칸의 ＋, 직원 패널의 ⋯.
 * 스크롤 상자·좁은 칸 안에서 잘리지 않게 body에 고정 위치로 띄운다. 창 크기가 바뀌면(키보드 등) 자리를 다시 잡는다.
 * 바깥을 누르거나 Esc(안드로이드 뒤로 가기도 Esc로 온다)로 닫는다. 안에는 기존 버튼·부품을 그대로 넣는다.
 * 열 때 버튼 쪽(아래로 열면 위, 위로 열면 아래 · 가로는 버튼 가운데)에서 92→100%로 펼쳐지고, 닫을 때 같은 곳으로 줄며 사라진다(index.css .mo-menu)
 */
export function PopMenu({ icon, label, hasDot, opens = 'up', className, buttonClassName, buttonVariant = 'ghost', menuWidth = MENU_WIDTH, isOpen: openProp, onOpenChange, isDisabled, children }: { icon: ReactNode; label: string; hasDot?: boolean; opens?: 'up' | 'down'; className?: string; /** 아이콘 대신 글자·얼굴을 담는 버튼(세로 폰 방 이름 ▾ 등) */ buttonClassName?: string; buttonVariant?: 'ghost' | 'secondary'; /** 버튼 목록보다 넓은 내용(사무실 상세·오늘 요약 등) */ menuWidth?: number; /** 밖에서 열고 닫을 때 (사무실 설정 바로가기) */ isOpen?: boolean; onOpenChange?: (isOpen: boolean) => void; isDisabled?: boolean; children: (close: () => void) => ReactNode }) {
  const [ownOpen, setOwnOpen] = useState(false)
  const isOpen = openProp ?? ownOpen
  const setIsOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const v = typeof next === 'function' ? next(isOpen) : next
    setOwnOpen(v)
    onOpenChange?.(v)
  }
  const [style, setStyle] = useState<CSSProperties | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const exit = useExit(isOpen, EXIT_MS.menu)
  // 닫히는 동안은 마지막 자리에 그대로 둔다
  useLayoutEffect(() => {
    if (!isOpen) return
    const place = () => {
      const rect = ref.current?.getBoundingClientRect()
      if (!rect) return
      const pos = menuPosition(rect, opens, { width: window.innerWidth, height: window.innerHeight }, Math.min(menuWidth, window.innerWidth - 16))
      setStyle({ ...pos, transformOrigin: `${rect.left + rect.width / 2 - pos.left}px ${opens === 'up' ? '100%' : '0'}` })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [isOpen, opens, menuWidth])
  useEffect(() => {
    if (!isOpen) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (!ref.current?.contains(target) && !menuRef.current?.contains(target)) setIsOpen(false)
    }
    // 창(Radix Dialog) 안에서 열었으면 Esc는 메뉴만 닫는다 — 창은 document 잡기 단계에서 Esc를 받으므로 그보다 먼저(window 잡기 단계) 막는다
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (ref.current?.closest('[role="dialog"]')) e.stopPropagation()
      setIsOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [isOpen])
  const close = () => setIsOpen(false)
  return (
    <div ref={ref} className={cn('relative shrink-0', className)}>
      <Button type="button" size="icon" variant={buttonVariant} className={cn('relative size-9', buttonClassName)} disabled={isDisabled} onMouseDown={keepFocus} onClick={() => setIsOpen((v) => !v)} aria-label={label} title={label} aria-expanded={isOpen}>
        {icon}
        {hasDot && <span className="bg-primary absolute top-1.5 right-1.5 size-1.5 rounded-full" />}
      </Button>
      {exit.isMounted &&
        style &&
        createPortal(
          // 안드로이드 뒤로 가기가 열린 대화상자처럼 찾아 Esc로 닫게 role·data-state를 단다 (닫히는 중엔 closed라 찾지 않는다).
          // pointer-events-auto: 창(Radix 모달)이 열려 있으면 body에 pointer-events:none이 걸려 body로 띄운 판이 눌리지 않는다.
          // 판은 React 트리로는 창 안이라 눌러도 창의 '바깥 누름'으로 치지 않는다(창이 닫히지 않음)
          <div ref={menuRef} role="dialog" data-state={exit.state} aria-label={label} onMouseDown={keepFocus} style={{ ...style, width: Math.min(menuWidth, window.innerWidth - 16) }} className="mo-menu glass-menu text-popover-foreground pointer-events-auto fixed z-50 flex flex-col gap-0.5 overflow-y-auto rounded-(--r-menu) p-1.5">
            {/* 메뉴 판 안 줄은 평면(86절 A10) — 메뉴를 연 머리 막대의 층을 끊는다 */}
            <LayerProvider value="content">{children(close)}</LayerProvider>
          </div>,
          document.body,
        )}
    </div>
  )
}

/** PopMenu 안의 한 줄 버튼 */
export function PopMenuItem({ icon, onClick, children, className, title }: { icon?: ReactNode; onClick: () => void; children: ReactNode; className?: string; title?: string }) {
  return (
    <button type="button" onClick={onClick} title={title} className={cn('hover:bg-accent flex min-h-9 items-center gap-2 rounded-(--r-menu-item) px-2.5 text-left text-sm [&_svg]:size-4 [&_svg]:shrink-0', className)}>
      {icon}
      {children}
    </button>
  )
}
