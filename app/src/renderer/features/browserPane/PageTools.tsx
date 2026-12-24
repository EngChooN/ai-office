import type { ReactNode } from 'react'
import { MoveUpRightIcon, PencilIcon, SquareIcon, SquareMousePointerIcon, TypeIcon, Undo2Icon, XIcon } from 'lucide-react'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { MarkTool } from './mark'

// 페이지 아래 도구 줄 (12-23 대표: 늘 보이게). 아무것도 안 고르면 페이지를 그냥 조작하고,
// 요소 선택은 페이지가 살아 있는 채로, 그리기 도구는 화면을 멈추고 그 위에 그린다. 높이가 바뀌면 페이지가 다시 배치되므로 늘 한 줄이다

export type PageTool = 'pick' | MarkTool

const TOOLS = [
  ['pick', SquareMousePointerIcon],
  ['arrow', MoveUpRightIcon],
  ['pen', PencilIcon],
  ['box', SquareIcon],
  ['text', TypeIcon],
] as const

/** 폰은 버튼 최소 폭(48)을 풀어, 폭 320에서도 한 줄에 다 들어오게 나눠 갖는다 */
const BUTTON = 'size-9 disabled:bg-transparent phone:min-h-11 phone:max-w-12 phone:min-w-0 phone:flex-1'

interface Props {
  tool: PageTool | null
  /** 고르거나 그릴 페이지가 없으면 흐리게 */
  isReady: boolean
  /** 그리는 중이면 그린 개수, 아니면 null */
  marks: number | null
  onTool: (tool: PageTool) => void
  onUndo: () => void
  onClose: () => void
  onAttach: () => void
  /** 그리지 않을 때 오른쪽에 놓을 것 */
  children?: ReactNode
}

export function PageTools({ tool, isReady, marks, onTool, onUndo, onClose, onAttach, children }: Props) {
  const isDrawing = marks !== null
  return (
    <div role="toolbar" aria-label={t('browserView.tools')} data-browser-tools className="flex h-12 shrink-0 items-center gap-0.5 px-2.5">
      {TOOLS.map(([id, Icon]) => {
        const label = t(id === 'pick' ? 'browserView.pick' : `browserView.mark.${id}`)
        // 그린 것이 사라지지 않게, 그린 뒤에는 요소 선택으로 바로 넘어가지 않는다
        const isBlocked = !isReady || (id === 'pick' && !!marks)
        return (
          <Button key={id} type="button" size="icon" variant={tool === id ? 'secondary' : 'ghost'} className={BUTTON} disabled={isBlocked} aria-pressed={tool === id} aria-label={label} title={label} onClick={() => onTool(id)}>
            <Icon className={tool === id ? 'text-primary' : undefined} />
          </Button>
        )
      })}
      {isDrawing ? (
        <>
          <Button type="button" size="icon" variant="ghost" className={cn(BUTTON, 'ml-auto')} disabled={!marks} aria-label={t('browserView.mark.undo')} title={t('browserView.mark.undo')} onClick={onUndo}>
            <Undo2Icon />
          </Button>
          <Button type="button" size="icon" variant="ghost" className={BUTTON} aria-label={t('browserView.mark.close')} title={t('browserView.mark.close')} onClick={onClose}>
            <XIcon />
          </Button>
          <Button type="button" size="sm" className="ml-1.5" onClick={onAttach}>
            {t('browserView.mark.attach')}
          </Button>
        </>
      ) : (
        <div className="ml-auto flex min-w-0 items-center gap-1">{children}</div>
      )}
    </div>
  )
}
