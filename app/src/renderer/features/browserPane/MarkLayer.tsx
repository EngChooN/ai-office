import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type FormEvent, type MouseEvent, type PointerEvent, type RefObject, type SetStateAction } from 'react'
import { t } from '@shared/i18n'
import { useBackLayer } from '@/mobile/backStack'
import { drawMarks, MARK_COLOR, ratioIn, TEXT_SIZE, type Mark, type MarkPoint, type MarkTool } from './mark'

// 화면에 그리기: 그리기 도구를 고른 순간의 중계 그림을 멈춰 놓고 그 위에 그린다. 페이지를 덮어 누르기·키가 페이지로 가지 않는다.
// 도구·되돌리기·첨부는 아래 도구 줄(PageTools)에 있다. [첨부]를 눌렀을 때만 그림 파일을 만들고, 닫으면 아무것도 남지 않는다

export interface Shot {
  image: HTMLImageElement
  /** 화면 1px이 그림의 몇 px인지 (굵기·글자 크기용) */
  unit: number
}

interface Props {
  shot: Shot
  tool: MarkTool
  marks: Mark[]
  setMarks: Dispatch<SetStateAction<Mark[]>>
  /** 그린 그림 — 첨부할 때 읽는다 */
  canvasRef: RefObject<HTMLCanvasElement | null>
  onClose: () => void
}

export function MarkLayer({ shot, tool, marks, setMarks, canvasRef, onClose }: Props) {
  const { image, unit } = shot
  const { naturalWidth: width, naturalHeight: height } = image
  const [drawing, setDrawing] = useState<Mark | null>(null)
  const [textAt, setTextAt] = useState<MarkPoint | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const pointer = useRef<number | null>(null)
  /** 글을 쓰던 중에 그림을 누른 것 — 쓰던 글을 끝내기만 하고 새 칸은 열지 않는다 */
  const wasTyping = useRef(false)

  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    drawMarks(ctx, drawing ? [...marks, drawing] : marks, unit, getComputedStyle(canvas).fontFamily)
  }, [image, unit, marks, drawing, canvasRef])

  const undo = () => setMarks((m) => m.slice(0, -1))
  /** 뒤로가기·Esc: 쓰던 글부터 버리고, 없으면 표시를 닫는다 */
  const back = () => {
    if (!textAt) return onClose()
    if (inputRef.current) inputRef.current.value = ''
    setTextAt(null)
    rootRef.current?.focus()
  }
  useBackLayer(true, back)
  const latest = useRef({ back, undo })
  latest.current = { back, undo }
  useEffect(() => {
    rootRef.current?.focus()
    const handleKey = (e: KeyboardEvent) => {
      // 다른 창이나 대화 입력칸에서 누른 키는 건드리지 않는다
      if (e.isComposing || (e.target !== document.body && !rootRef.current?.closest('[data-browser-pane]')?.contains(e.target as Node))) return
      const isUndo = (e.metaKey || e.ctrlKey) && !e.shiftKey && e.code === 'KeyZ' && e.target !== inputRef.current
      if (e.key !== 'Escape' && !isUndo) return
      e.preventDefault()
      e.stopPropagation()
      if (isUndo) latest.current.undo()
      else latest.current.back()
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [])

  const at = (e: { clientX: number; clientY: number }) => ratioIn(canvasRef.current!.getBoundingClientRect(), e)
  const handleDown = (e: PointerEvent<HTMLCanvasElement>) => {
    wasTyping.current = textAt !== null
    if (tool === 'text' || wasTyping.current || pointer.current !== null || e.button !== 0) return
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrawing({ tool, points: [at(e)] })
  }
  const handleMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointer.current) return
    const p = at(e)
    setDrawing((d) => d && { ...d, points: d.tool === 'pen' ? [...d.points, p] : [d.points[0], p] })
  }
  const handleUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    setDrawing(null)
    if (!drawing) return
    const [from, to = from] = drawing.points
    // 끌지 않고 누르기만 한 화살표·네모는 남기지 않는다
    const isTiny = drawing.tool !== 'pen' && Math.hypot((to.x - from.x) * width, (to.y - from.y) * height) < 6 * unit
    if (!isTiny) setMarks((m) => [...m, drawing])
  }
  const handleCancel = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return
    pointer.current = null
    setDrawing(null)
  }
  // 글자 칸은 누르기가 끝난 뒤에 연다 — 먼저 열면 뒤따르는 mousedown이 포커스를 도로 가져간다
  const handleClick = (e: MouseEvent) => {
    if (tool === 'text' && !wasTyping.current) setTextAt(at(e))
  }
  const finishText = () => {
    const text = inputRef.current?.value.trim()
    if (textAt && text) setMarks((m) => [...m, { tool: 'text', points: [textAt], text }])
    setTextAt(null)
  }
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    // 칸을 벗어나면 onBlur가 글을 남긴다
    inputRef.current?.blur()
    rootRef.current?.focus()
  }
  /** 멈춘 그림의 폭: 칸 안에 다 들어오는 가장 큰 크기 */
  const shown = `min(100cqw, 100cqh * ${width / height})`
  return (
    <div ref={rootRef} tabIndex={-1} role="group" aria-label={t('browserView.mark')} data-browser-mark className="absolute inset-0 z-20 outline-none">
      <div className="size-full overflow-hidden bg-white [container-type:size]">
        <div className="relative mx-auto" style={{ width: shown, aspectRatio: `${width} / ${height}` }}>
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            role="img"
            aria-label={t('browserView.screen')}
            className="block size-full cursor-crosshair touch-none select-none"
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
            onClick={handleClick}
          />
          {textAt && (
            <form onSubmit={handleSubmit} className="absolute -translate-y-1/2" style={{ left: `min(${textAt.x * 100}%, 100% - 120px)`, top: `${textAt.y * 100}%`, right: 0 }}>
              <input
                ref={inputRef}
                autoFocus
                maxLength={100}
                enterKeyHint="done"
                autoComplete="off"
                aria-label={t('browserView.mark.text')}
                placeholder={t('browserView.mark.text')}
                onBlur={finishText}
                style={{ color: MARK_COLOR, fontSize: `calc(${shown} * ${(TEXT_SIZE * unit) / width})` }}
                className="outline-primary placeholder:text-black/45 field-sizing-content max-w-full min-w-24 rounded-sm bg-white/90 px-1 font-semibold outline-2"
              />
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
