import * as React from 'react'
import { ToastBand } from '@/lib/toast'
import { cn } from '@/lib/utils'

/**
 * 사이드바 각 화면의 공통 틀 (시안 theme.css .phead).
 * 머리(제목·설명·버튼)는 본문과 같은 스크롤 안에 붙어 있어, 내리면 내용이 머리 밑으로 흐리게 지나간다(.head-blur).
 * fill: 본문이 남은 높이를 꽉 채우고 스크롤을 스스로 맡는 화면(업무 보드·비서 등) — 틀은 스크롤하지 않는다.
 * 폰: 위 막대가 화면 이름을 보여 주므로 머리에는 버튼만 남긴다. 위 막대·아래 탭 밑으로 지나가게 --phone-head/--phone-foot만큼 비운다(PhoneShell)
 * isPhoneHeadHidden: 폰에서 머리에 보일 버튼이 없을 때(찾기 칸을 접은 화면 등) 빈 머리 자리를 없앤다
 * toastBand: 알림을 떠 있는 카드 대신 본문 맨 위 띠로 받는 화면(업무 보드). 띠는 페이지 제목 위에 둔다 (시안 kit.js R.shell: main 안 takeToasts() 다음에 phead)
 */
/** 묶음 탭 줄(직원 목록/팀 구성 · 설정/업데이트 소식 · 결과물/하루 기록). PC 틀(App)이 넣어 주면 제목 아래에 그린다 (시안: 제목이 맨 위, 전환은 그 아래).
 *  폰 틀은 넣지 않는다 — 폰은 위 막대가 제목을 맡고 탭 줄은 PhoneShell이 그 아래에 둔다 */
const PageTabsContext = React.createContext<React.ReactNode>(null)
const PageTabsProvider = PageTabsContext.Provider

function Page({
  title,
  description,
  actions,
  className,
  fill = false,
  toastBand = false,
  isPhoneHeadHidden = false,
  children,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  className?: string
  fill?: boolean
  toastBand?: boolean
  isPhoneHeadHidden?: boolean
  children: React.ReactNode
}) {
  const tabs = React.useContext(PageTabsContext)
  // 머리 높이를 --page-head-h로 알려 준다 — 본문 안 sticky 요소(설정 분류 메뉴 등)가 머리 밑에 붙게
  const headRef = React.useRef<HTMLElement>(null)
  React.useLayoutEffect(() => {
    const head = headRef.current
    const box = head?.parentElement
    if (!head || !box) return
    const set = () => box.style.setProperty('--page-head-h', `${head.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(head)
    return () => ro.disconnect()
  }, [])
  return (
    <div
      data-page-scroll
      className={cn(
        '@container/page phone:pt-(--phone-head) phone:pb-(--phone-foot) flex h-full flex-col',
        fill ? 'overflow-hidden' : 'overflow-y-auto',
      )}
    >
      {/* 알림이 있을 때만 그린다(없으면 빈 자리도 없다). 머리(sticky)보다 먼저라 내리면 띠는 같이 올라가고 머리만 붙어 남는다 */}
      {toastBand && <ToastBand className="shrink-0 px-6 pt-4 phone:px-4 phone:pt-2 short:pt-1.5" />}
      <header
        ref={headRef}
        className={cn(
          'page-head head-blur typing:hidden sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-3 px-6 pt-4 pb-2',
          'phone:px-4 phone:pt-2 short:py-1.5',
          // 폰에 버튼이 없으면 머리를 그리지 않는다 (제목은 위 막대에)
          (!actions || isPhoneHeadHidden) && 'phone:hidden',
          'phone:static phone:before:hidden',
        )}
      >
        {/* 제목 칸은 16rem 아래로 줄지 않고 버튼이 다음 줄로 내려간다 — flex-1(기준 0)이면 좁은 창(390폭 등)에서 찾기 칸에 밀려 폭이 0이 되어 제목·설명이 한 글자씩 세로로 쌓였다 */}
        <div className="phone:hidden min-w-0 flex-[1_1_16rem] pl-1">
          <h1 className="text-[24px] leading-8 font-bold tracking-[-0.4px] break-words">{title}</h1>
          {description && <p className="text-muted-foreground mt-0.5 text-[13px] leading-[18px]">{description}</p>}
        </div>
        {actions && <div className="page-actions phone:w-full flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {/* 묶음 탭 줄: 제목 아래, 머리와 달리 붙어 있지 않고 본문과 함께 지나간다. 탭이 없는 화면이면 NavTabs가 아무것도 그리지 않아 자리도 없다 */}
      {tabs && <div className="page-tabs phone:hidden shrink-0 px-6 pb-2 empty:hidden">{tabs}</div>}
      {/* 맨 아래까지 내려도 마지막 카드가 창 끝에 붙지 않게 아래만 넉넉히 */}
      <div className={cn('phone:p-4 phone:pb-8 p-6 pt-2 pb-12', fill ? 'min-h-0 flex-1' : 'flex-[1_0_auto]', className)}>{children}</div>
    </div>
  )
}

export { Page, PageTabsProvider }
