// 업무 창 틀 (시안 dlg-work.js win): 넓은 창 800·확인 창 560. 머리(제목·설명·메타) / 스크롤 본문 / 아래 고정 행동 줄.
// 폰은 아래 시트(새 업무는 전체 화면), 본문이 더 있으면 끝에 '↓ 아래로 더 있어요' 단서
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDownIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { LayerProvider } from '@/components/ui/layer'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

export function WorkDialog({
  open,
  onOpenChange,
  title,
  desc,
  head,
  above,
  size = 'wide',
  isFull,
  isVertical,
  isPhoneCloseHidden,
  left,
  actions,
  children,
  bodyClassName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  desc?: ReactNode
  /** 제목 아래 메타 줄·탭 줄처럼 스크롤하지 않는 머리 부분 */
  head?: ReactNode
  /** 제목 위 한 줄 (시안 R.win steps: 단계 막대 + '1/2 시작 방법') */
  above?: ReactNode
  size?: 'wide' | 'confirm' | 'viewer'
  /** 폰에서 전체 화면 (새 업무) */
  isFull?: boolean
  /** 폰에서 버튼을 세로로 (취소 → … → 주 버튼이 맨 아래) */
  isVertical?: boolean
  /** 폰에서 오른쪽 위 ×를 숨긴다 (아래 '닫기' 버튼이 있을 때, 시안 manual-new) */
  isPhoneCloseHidden?: boolean
  left?: ReactNode
  actions?: ReactNode
  children: ReactNode
  bodyClassName?: string
}) {
  // 본문 칸은 창이 포털에 붙은 뒤에 생긴다 — ref 대신 상태로 받아, 생긴 다음 '아래로 더 있어요' 판정을 건다 (3차 검수: 처음 열 때 단서가 안 보였음)
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null)
  const [hasMore, setHasMore] = useState(false)
  useEffect(() => {
    const el = bodyEl
    if (!open || !el) return
    const check = () => setHasMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
    check()
    el.addEventListener('scroll', check, { passive: true })
    const ro = new ResizeObserver(check)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', check)
      ro.disconnect()
    }
  }, [open, bodyEl])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        isPhoneCloseHidden={isPhoneCloseHidden}
        // 확인 창(짧은 글 + 버튼 1~3개, 세로 버튼)은 판 폭 세로 알약 (80절 A안). size='confirm'이면 isVertical을 함께 준다(86절 A2 — scripts/glassLayer.test.mts T4)
        isConfirm={size === 'confirm' && isVertical}
        isFloatOff={isFull}
        className={cn(
          'flex flex-col gap-0 overflow-hidden p-0 phone:px-0 phone:pt-0 phone:pb-0 phone:pr-0 phone:pl-0',
          size === 'wide' && 'max-w-[min(800px,calc(100vw-32px))]',
          size === 'viewer' && 'h-[85vh] max-w-[min(1100px,calc(100vw-32px))]',
          size === 'confirm' && 'max-w-[min(560px,calc(100vw-32px))]',
          // 폰 꽉 찬 창은 전체 화면 판이라 불투명 (45절 ④). 키보드가 열리면 키보드를 뺀 높이로 줄인다 — 화면 높이 그대로 키보드 위로 밀려 윗부분이 화면 밖으로 나갔다(12-10 9번).
          // ✕와 머리는 섬 자리(--island-top) 아래에서 시작 (12-10 8번)
          isFull && 'phone:h-[calc(100dvh-var(--ime,0px))] phone:max-h-[calc(100dvh-var(--ime,0px))] phone:rounded-none phone:[&>div:first-child]:hidden phone:panel-opaque phone:[--dlg-close-top:calc(var(--island-top)+0.5rem)]',
        )}
      >
        <div className={cn('flex shrink-0 flex-col gap-2 px-6 pt-6 pr-14 phone:px-4 phone:pt-[25px] phone:pr-14', isFull && 'phone:pt-[calc(var(--island-top)+1rem)]')}>
          {above}
          <DialogTitle className="[word-break:keep-all]">{title}</DialogTitle>
          {desc ? <DialogDescription asChild><div>{desc}</div></DialogDescription> : <DialogDescription className="sr-only">{typeof title === 'string' ? title : ''}</DialogDescription>}
          {head}
        </div>
        <div ref={setBodyEl} className="relative min-h-0 flex-1 overflow-y-auto">
          <div className={cn('flex flex-col gap-4 px-6 pt-4 pb-5 phone:px-4', bodyClassName)}>{children}</div>
          {hasMore && (
            <div aria-hidden className="pointer-events-none sticky bottom-0 hidden bg-gradient-to-b from-transparent to-(--panel-bg,var(--surface)) to-45% px-4 pt-7 pb-2 text-center text-base leading-6 font-semibold text-muted-foreground phone:block">
              <ArrowDownIcon className="mr-1 inline size-4 align-[-2px]" />
              {t('wk.card.cue')}
            </div>
          )}
        </div>
        {(left || actions) && (
          // 본문은 위 칸에서 따로 스크롤한다. 줄 바탕은 판의 불투명 색(--panel-band) — 반투명이면 판 뒤 글자가 비친다(12-10 오큐에이 검수)
          <div
            data-dlg-actions
            className={cn(
              'flex shrink-0 bg-(--panel-band,var(--surface)) flex-wrap items-center gap-2 px-6 py-4 phone:px-4 phone:pt-2 phone:pb-[max(1rem,env(safe-area-inset-bottom))] phone:[&_button]:flex-auto',
              isVertical && 'phone:flex-col phone:items-stretch',
              size === 'confirm' && isVertical && 'px-6 pt-2 pb-6 phone:px-6 phone:pt-2 phone:pb-[max(1.5rem,env(safe-area-inset-bottom))]',
            )}
          >
            {/* 판 위 버튼 줄 — 버튼이 흐림 없는 유리 질감(plate, 86절 A3·A4). DOM은 그대로(확인 창 규칙이 줄의 바로 아래 자식을 본다) */}
            <LayerProvider value="plate">
              {left}
              <span className="flex-1 phone:hidden" />
              {actions}
            </LayerProvider>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
