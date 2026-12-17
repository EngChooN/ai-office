// 글 위에 겹쳐 두는 것: 색 띠·상태 그림·상태 한 줄·[시키기]·줄 고르기 동그라미 (memo.md 3-4·3-6).
// 편집칸 안에 넣지 않고 줄 자리를 재어 겹쳐 둔다 — 한글 조합과 줄 번호를 건드리지 않게.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { CheckIcon, GripVerticalIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { IS_TOUCH } from '@/shell'
import { t } from '@shared/i18n'
import { memoPlain, type MemoLine, type MemoLinkView } from '@shared/memo'
import { canAssignLine, type LineMarks } from './memoView'
import { useIsMemoOffline } from './phoneMemo'
import { mainAction, StateIcon, stateLabel, TONE_BAR, TONE_SOFT, toneOf } from './TaskBits'

interface Box {
  id: string
  top: number
  height: number
  /** 첫 글줄 높이 (그림·단추를 첫 줄 가운데에) */
  first: number
  left: number
  /** 할 일 체크 칸 왼쪽 (할 일 줄만) */
  check: number | null
}

function useBoxes(editor: Editor, lines: readonly MemoLine[], classes: unknown): Box[] {
  const [boxes, setBoxes] = useState<Box[]>([])
  const measure = useCallback(() => {
    if (editor.isDestroyed) return
    const base = editor.view.dom.parentElement?.parentElement?.getBoundingClientRect()
    if (!base) return
    const next = [...editor.view.dom.querySelectorAll<HTMLElement>('[data-line-id]')].map((el) => {
      const r = el.getBoundingClientRect()
      const css = getComputedStyle(el)
      const label = el.previousElementSibling ? null : el.parentElement?.previousElementSibling
      return {
        id: el.dataset.lineId as string,
        top: r.top - base.top,
        height: r.height,
        first: parseFloat(css.lineHeight) + 2 * parseFloat(css.paddingTop),
        left: r.left - base.left,
        check: label?.tagName === 'LABEL' ? label.getBoundingClientRect().left - base.left : null,
      }
    })
    setBoxes((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
  }, [editor])
  useLayoutEffect(measure, [measure, lines, classes])
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    ro.observe(editor.view.dom)
    return () => ro.disconnect()
  }, [editor, measure])
  return boxes
}

/** 누를 때 편집칸의 초점을 빼앗지 않는다 */
const keepFocus = (e: React.MouseEvent) => e.preventDefault()

export function LineOverlay({
  editor,
  lines,
  marks,
  classes,
  busy,
  hits,
  picked,
  isReadOnly,
  onAssign,
  onPick,
  onHold,
  onInfo,
}: {
  editor: Editor
  lines: readonly MemoLine[]
  marks: LineMarks
  classes: unknown
  busy: ReadonlySet<string>
  /** 드래그가 닿은 줄 — 통째로 간다는 것을 보여 준다 */
  hits: ReadonlySet<string>
  /** 줄 고르기 중이면 고른 줄, 아니면 null */
  picked: ReadonlySet<string> | null
  isReadOnly: boolean
  onAssign(lineId: string): void
  onPick(lineId: string): void
  /** 손가락 화면: 줄 왼쪽 손잡이를 길게 누르면 그 줄부터 고르기 시작 */
  onHold?(lineId: string): void
  onInfo(view: MemoLinkView): void
}) {
  const boxes = useBoxes(editor, lines, classes)
  const byId = new Map(lines.map((l) => [l.id, l]))
  const isLit = (id: string) => (picked ? picked.has(id) : hits.has(id))
  return (
    <>
      {/* 고른 줄의 바탕은 글 뒤에 깐다 — 글자가 흐려지지 않게 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {boxes.map((b) => isLit(b.id) && <span key={b.id} className="absolute right-3 left-9 bg-(--sel)" style={{ top: b.top, height: b.height }} />)}
      </div>
      <div className="pointer-events-none absolute inset-0 z-[1]" data-memo-overlay>
        {boxes.map((b) => {
          const line = byId.get(b.id)
          if (!line) return null
          const mark = marks.marks.get(b.id)
          const released = marks.released.get(b.id)
          const can = canAssignLine(line, busy)
          const state = mark?.view.status.state
          const isPicked = picked?.has(b.id) ?? false
          return (
            <div key={b.id} data-line={b.id} className="absolute inset-x-0" style={{ top: b.top, height: b.height }}>
              {mark && (
                <span
                  aria-hidden
                  className={cn('absolute left-[26px] w-[3px]', TONE_BAR[toneOf(mark.view)], mark.isFirst ? 'top-1 rounded-t-full' : 'top-0', mark.isLast ? 'bottom-1 rounded-b-full' : 'bottom-0')}
                />
              )}
              {mark && state && line.kind === 'todo' && b.check !== null && (
                <span aria-hidden className={cn('absolute flex size-5 items-center justify-center rounded-full', TONE_SOFT[toneOf(mark.view)])} style={{ left: b.check - 1, top: (b.first - 20) / 2 }}>
                  <StateIcon state={state} className="size-3" />
                </span>
              )}
              {mark?.hasRow && state && (
                <div className={cn('absolute right-4 bottom-1 flex h-7 min-w-0 items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground phone:h-9 [&_button]:phone:min-h-9 [&_button]:phone:min-w-0 [&_button]:phone:px-0 [&_button]:phone:text-xs', !picked && '[&_button]:pointer-events-auto')} style={{ left: b.left }} data-memo-status={state}>
                  <Button variant="ghost" onMouseDown={keepFocus} onClick={() => onInfo(mark.view)} className="h-6 shrink-0 rounded-full p-0" title={t('memo.info.title')}>
                    <Badge variant={toneOf(mark.view)}>{stateLabel(state)}</Badge>
                  </Button>
                  {/* 폰 폭에 '시킨 뒤 고침'까지 한 줄에 들어가게 — 이때 직원·묶음은 눌러서 뜨는 창에서 본다 */}
                  {mark.view.staffName && !(IS_TOUCH && mark.isEdited) && <span className="min-w-0 shrink truncate">{mark.view.staffName}</span>}
                  {mark.group && !(IS_TOUCH && mark.isEdited) && <b className="text-foreground shrink-0 font-semibold">{t('memo.group', mark.group)}</b>}
                  <RowAction view={mark.view} />
                  {mark.isEdited && (
                    <Button variant="ghost" onMouseDown={keepFocus} onClick={() => onInfo(mark.view)} className="h-6 shrink-0 rounded-full p-0" title={t('memo.info.sentText')} data-memo-edited>
                      <Badge variant="wait">{t(IS_TOUCH ? 'memo.edited.short' : 'memo.edited')}</Badge>
                    </Button>
                  )}
                </div>
              )}
              {released && (
                <div className="absolute bottom-1 flex h-7 items-center" style={{ left: b.left }} data-memo-released>
                  <Badge variant="neutral">{t(released === 'quit' ? 'memo.released.quit' : 'memo.released.cancelled')}</Badge>
                </div>
              )}
              {!picked && !isReadOnly && can && line.kind === 'todo' && (
                <Button variant="secondary" size="sm" onMouseDown={keepFocus} onClick={() => onAssign(b.id)} className="hit-44 pointer-events-auto absolute right-5 h-6 px-2.5 text-xs phone:min-h-7 phone:min-w-0 phone:text-xs" style={{ top: (b.first - (IS_TOUCH ? 28 : 24)) / 2 }} data-memo-send>
                  {t('memo.send')}
                </Button>
              )}
              {onHold && !picked && !isReadOnly && can && <Grip onHold={() => onHold(b.id)} />}
              {picked && can && (
                <Button
                  variant="ghost"
                  role="checkbox"
                  aria-checked={isPicked}
                  aria-label={memoPlain(line.text)}
                  onClick={() => onPick(b.id)}
                  className="pointer-events-auto absolute inset-0 h-full justify-start rounded-lg bg-transparent! p-0 pl-2 phone:min-h-0 phone:min-w-0"
                >
                  <span aria-hidden className={cn('absolute left-2 flex size-[22px] items-center justify-center rounded-full', isPicked ? 'bg-(--primary-fill) text-white' : 'shadow-[inset_0_0_0_2px_var(--text-3)]')} style={{ top: (b.first - 22) / 2 }}>
                    {isPicked && <CheckIcon className="size-3.5" strokeWidth={3} />}
                  </span>
                </Button>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

function RowAction({ view }: { view: MemoLinkView }) {
  const isOffline = useIsMemoOffline()
  const act = mainAction(view)
  if (!act) return null
  return (
    <Button variant="ghost" disabled={isOffline && act.isWrite} onMouseDown={keepFocus} onClick={act.run} className="h-6 shrink-0 px-1.5 text-xs disabled:bg-transparent!">
      {act.label}
      <span aria-hidden>›</span>
    </Button>
  )
}

const HOLD_MS = 450
/** 이만큼 움직이면 길게 누르기가 아니라 화면 내리기다 */
const HOLD_SLOP = 8

/** 줄 왼쪽 손잡이 — 글 위를 길게 누르면 기기의 글 고르기가 뜨므로, 줄 고르기는 여기서만 받는다 (9-14) */
function Grip({ onHold }: { onHold(): void }) {
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const stop = () => {
    clearTimeout(press.current?.timer)
    press.current = null
  }
  useEffect(() => stop, [])
  return (
    <span
      aria-hidden
      title={t('memo.pick.hold')}
      onPointerDown={(e) => {
        stop()
        press.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => (stop(), navigator.vibrate?.(10), onHold()), HOLD_MS) }
      }}
      onPointerMove={(e) => press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > HOLD_SLOP && stop()}
      onPointerUp={stop}
      onPointerCancel={stop}
      onMouseDown={keepFocus}
      onContextMenu={(e) => e.preventDefault()}
      className="pointer-events-auto absolute inset-y-0 left-0 flex w-[42px] touch-pan-y items-start justify-start pt-[7px] pl-1.5 text-(--text-3) select-none"
      data-memo-grip
    >
      <GripVerticalIcon className="size-4 opacity-60" />
    </span>
  )
}
