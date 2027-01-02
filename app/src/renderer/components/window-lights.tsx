// 떠 있는 창의 단추 셋 — 맥 창처럼 빨강 닫기·노랑 내려 두기·초록 크게 (01-03 대표). 늘 창 오른쪽 위
import type { ReactNode } from 'react'
import { lowerWindow, setWindowFull, setWindowWide, useOfficeWindow } from '@/features/officeWindow'
import { cn } from '@/lib/utils'
import { t } from '@shared/i18n'

/** 색만으로 구분하지 않게 그림을 늘 보인다 */
const MARKS = {
  close: <path d="m3.8 3.8 4.4 4.4m0-4.4L3.8 8.2" />,
  low: <path d="M3.3 6h5.4" />,
  grow: <path d="M6.4 3.4h2.2v2.2M5.6 8.6H3.4V6.4M8.4 3.6 3.6 8.4" />,
  shrink: <path d="M8.7 5.3h-2V3.3M3.3 6.7h2v2M8.8 3.2 6.8 5.2M5.2 6.8l-2 2" />,
}

function Light({ label, color, mark, onClick, isDisabled }: { label: string; color: string; mark: ReactNode; onClick: () => void; isDisabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={isDisabled} onClick={onClick} className="group focus-visible:outline-(--focus) flex size-6 items-center justify-center rounded-full focus-visible:outline-2">
      <span className={cn('flex size-4 items-center justify-center rounded-full shadow-[inset_0_0_0_.5px_rgba(0,0,0,.25)] group-hover:brightness-110 group-active:brightness-85', isDisabled ? 'bg-fill' : color)}>
        {!isDisabled && (
          <svg aria-hidden viewBox="0 0 12 12" className="size-4 fill-none stroke-black/65" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
            {mark}
          </svg>
        )}
      </span>
    </button>
  )
}

/** 초록은 한 번에 화면을 꽉 채우고, 다시 누르면 원래 크기로. 아래 메뉴를 남기는 최대화는 이름 줄을 두 번 누르거나 위로 끌어서. canGrow: 내용만큼만 높은 작은 창은 키울 것이 없어 회색 */
export function WindowLights({ winKey, onClose, closeLabel, canGrow = true, className }: { winKey: string; onClose: () => void; closeLabel?: string; canGrow?: boolean; className?: string }) {
  const isFull = useOfficeWindow((s) => s.full === winKey)
  const grow = () => {
    setWindowFull(winKey, !isFull)
    if (isFull) setWindowWide(winKey, false)
  }
  return (
    <div data-window-lights className={cn('flex shrink-0 items-center', className)}>
      <Light label={closeLabel ?? t('common.close')} color="bg-[#FF5F57]" mark={MARKS.close} onClick={onClose} />
      <Light label={t('d3.window.low')} color="bg-[#FEBC2E]" mark={MARKS.low} onClick={() => lowerWindow(winKey)} />
      <Light label={t(isFull ? 'd3.window.fullEnd' : 'd3.window.full')} color="bg-[#28C840]" mark={isFull ? MARKS.shrink : MARKS.grow} onClick={grow} isDisabled={!canGrow} />
    </div>
  )
}
