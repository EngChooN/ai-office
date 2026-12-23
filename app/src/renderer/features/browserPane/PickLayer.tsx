import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { XIcon } from 'lucide-react'
import type { BrowserElement } from '@shared/browserView'
import { t } from '@shared/i18n'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { useBackLayer } from '@/mobile/backStack'
import { IS_TOUCH } from '@/shell'
import { modifiersOf } from './keys'
import { ratioIn, type MarkPoint } from './mark'
import { pictureBox } from './PageView'

// 요소 지정: 중계 화면을 덮어 누르기가 페이지로 가지 않는다. 마우스는 가리키면 테두리·누르면 고르기,
// 손가락은 댄 채 옮기며 맞추고 떼면 고르기. 페이지는 계속 살아 있어, 새 그림이 올 때마다 테두리도 다시 맞춘다

export function PickLayer({ staffId, imgRef, canScroll, onClose, onPick }: { staffId: string; imgRef: RefObject<HTMLImageElement | null>; canScroll: boolean; onClose: () => void; onPick: (el: BrowserElement) => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [found, setFound] = useState<BrowserElement | null>(null)
  const point = useRef<MarkPoint | null>(null)
  /** 한 번에 하나만 묻고, 그사이 움직였으면 끝난 뒤 가장 새 자리로 한 번 더 */
  const asking = useRef({ isBusy: false, isAgain: false })
  const isGone = useRef(false)

  const ask = async () => {
    const a = asking.current
    if (a.isBusy) return void (a.isAgain = true)
    a.isBusy = true
    do {
      a.isAgain = false
      const at = point.current
      const el = at && (await window.officeBrowser?.element(staffId, at).catch(() => null))
      if (isGone.current) return
      setFound((point.current && el) || null)
    } while (a.isAgain)
    a.isBusy = false
  }
  const latest = useRef({ ask, onClose })
  latest.current = { ask, onClose }
  useBackLayer(true, onClose)
  useEffect(() => {
    isGone.current = false
    rootRef.current?.focus()
    const img = imgRef.current
    const handleFrame = () => void (point.current && latest.current.ask())
    img?.addEventListener('load', handleFrame)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return
      const pane = rootRef.current?.closest('[data-browser-pane]')
      // 다른 곳(대화 입력칸·창)의 Esc, 이 칸의 열린 메뉴·주소 칸의 Esc는 그쪽 것이다
      if (e.target !== document.body && !pane?.contains(e.target as Node)) return
      if (e.target instanceof HTMLInputElement || pane?.querySelector('[aria-expanded=true]')) return
      e.preventDefault()
      e.stopPropagation()
      latest.current.onClose()
    }
    window.addEventListener('keydown', handleKey, true)
    return () => {
      isGone.current = true
      img?.removeEventListener('load', handleFrame)
      window.removeEventListener('keydown', handleKey, true)
    }
  }, [imgRef])

  const at = (e: { clientX: number; clientY: number }) => ratioIn(pictureBox(imgRef.current!), e)
  const isOnPicture = (e: PointerEvent) => {
    const p = pictureBox(imgRef.current!)
    return e.clientX >= p.left && e.clientX <= p.left + p.width && e.clientY >= p.top && e.clientY <= p.top + p.height
  }
  const aim = (e: PointerEvent) => {
    point.current = isOnPicture(e) ? at(e) : null
    if (point.current) void ask()
    else setFound(null)
  }
  const pick = async (e: PointerEvent) => {
    if (e.button !== 0 || !isOnPicture(e)) return
    // 페이지가 그새 움직였을 수 있어 누른 자리를 다시 읽는다
    const el = await window.officeBrowser?.element(staffId, at(e)).catch(() => null)
    if (isGone.current) return
    if (el) onPick(el)
    else showToast({ kind: 'err', title: t('browserView.pick.failed') })
  }

  const frame = () => {
    const root = rootRef.current!.getBoundingClientRect()
    const p = pictureBox(imgRef.current!)
    const { box } = found!
    const top = p.top - root.top + box.y * p.height
    const height = box.height * p.height
    return { box: { left: p.left - root.left + box.x * p.width, top, width: box.width * p.width, height }, isLabelInside: top < 26, room: root.width }
  }
  const shown = found && imgRef.current && rootRef.current ? frame() : null
  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="group"
      aria-label={t('browserView.pick')}
      data-browser-pick
      className="absolute inset-0 z-[6] cursor-crosshair touch-none overflow-hidden outline-none select-none"
      onPointerDown={(e) => {
        e.preventDefault()
        rootRef.current?.focus()
        aim(e)
      }}
      onPointerMove={aim}
      onPointerUp={(e) => void pick(e)}
      onPointerLeave={() => ((point.current = null), setFound(null))}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={(e) => canScroll && window.officeBrowser?.input(staffId, { kind: 'wheel', ...at(e), dx: e.deltaX, dy: e.deltaY, modifiers: modifiersOf(e) })}
    >
      {shown && found && (
        <>
          {/* 어느 사이트 위에서도 보이게 흰 줄을 한 겹 더 두른다 */}
          <div data-pick-box style={shown.box} className="border-primary bg-primary/15 pointer-events-none absolute rounded-[3px] border-2 shadow-[0_0_0_1px_#fff]" />
          <p style={{ left: Math.max(4, Math.min(shown.box.left, shown.room - 244)), top: shown.isLabelInside ? shown.box.top + shown.box.height + 4 : shown.box.top - 26 }} className="bg-popover text-popover-foreground pointer-events-none absolute flex h-[22px] max-w-60 items-center gap-1.5 rounded-md px-1.5 text-xs shadow-(--shadow-card)">
            <span className="truncate font-semibold">{found.name}</span>
            <span className="text-muted-foreground shrink-0">{`${found.size.width}×${found.size.height}`}</span>
          </p>
        </>
      )}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
        <div className="bg-popover text-popover-foreground pointer-events-auto flex max-w-full cursor-default items-center gap-1 rounded-full py-1 pr-1 pl-3.5 text-[13px] shadow-(--shadow-card)" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onPointerMove={(e) => (e.stopPropagation(), (point.current = null), setFound(null))}>
          <span role="status" className="break-keep">
            {t(IS_TOUCH ? 'browserView.pick.hintTouch' : 'browserView.pick.hint')}
          </span>
          <Button type="button" size="icon" variant="ghost" className="size-7 rounded-full phone:size-11" aria-label={t('browserView.pick.close')} title={t('browserView.pick.close')} onClick={onClose}>
            <XIcon />
          </Button>
        </div>
      </div>
    </div>
  )
}
