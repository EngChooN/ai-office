// 노트 쓰는 칸 (memo.md 3-1~3-4·3-7): 모양 단추 줄 · 제목 · 저장 상태 · 글 · 고른 글 위 막대 · 줄 고르기 막대 · 고친 글 보내기
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Editor } from '@tiptap/core'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { BoldIcon, CircleCheckIcon, EllipsisIcon, HeadingIcon, ListIcon, ListIndentIncreaseIcon, ListOrderedIcon, SendIcon, SquareCheckIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LayerProvider } from '@/components/ui/layer'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { cn } from '@/lib/utils'
import { onPhoneBack } from '@/mobile/backStack'
import { IS_TOUCH } from '@/shell'
import { Banner, fmtWhen, Pane } from '@/features/today/parts'
import { t } from '@shared/i18n'
import { isMemoOpen, MEMO_LIMITS, type MemoLine, type MemoLinkView } from '@shared/memo'
import { AssignDialog } from './AssignDialog'
import { fromLines, toLines } from './editor/doc'
import { memoExtensions } from './editor/extensions'
import { LINE_TYPES } from './editor/lineId'
import { LineStyle, setLineClasses } from './editor/lineStyle'
import { indent, outdent } from './editor/shapes'
import { LineOverlay } from './LineOverlay'
import { BackButton } from './BackButton'
import { busyOf, canAssignLine, lineMarks, sentList, unsentTodoIds } from './memoView'
import { settleConflict } from './memoStore'
import { CAN_WRITE, useIsMemoOffline, useIsOneColumn } from './phoneMemo'
import type { MemoSession, MemoSessionState } from './session'
import { RoomAndStaff, stateLabel, toneOf } from './TaskBits'
import { TaskInfoDialog } from './TaskInfoDialog'
import './memo.css'

const NONE: ReadonlySet<string> = new Set()

const lineAt = (e: Editor): string | null => {
  const { $head } = e.state.selection
  return LINE_TYPES.includes($head.parent.type.name) ? ($head.parent.attrs.lineId as string | null) : null
}

/** 체크 칸을 눌렀을 때 글을 고친다. 부품의 처리는 편집칸에 초점을 줘 휴대폰 글자판이 올라오고, 읽기 화면에서는 되지도 않는다 */
function toggleCheck(e: Editor, box: HTMLInputElement): boolean {
  const line = box.closest('li')?.querySelector('[data-line-id]')
  if (!line) return false
  const $pos = e.state.doc.resolve(e.view.posAtDOM(line, 0))
  for (let d = $pos.depth; d > 0; d--) {
    if ($pos.node(d).type.name !== 'taskItem') continue
    e.view.dispatch(e.state.tr.setNodeMarkup($pos.before(d), undefined, { ...$pos.node(d).attrs, checked: box.checked }))
    return true
  }
  return false
}

/** 고른 글이 닿은 줄들 — 줄 끝·앞에 커서만 걸친 줄은 빼고, 가운데 낀 빈 줄은 넣는다 */
function touchedLines(e: Editor): string[] {
  const { from, to, empty } = e.state.selection
  if (empty) return []
  const out: string[] = []
  e.state.doc.nodesBetween(from, to, (n, pos) => {
    if (!LINE_TYPES.includes(n.type.name)) return true
    const start = pos + 1
    const end = start + n.content.size
    if (n.attrs.lineId && (Math.max(from, start) < Math.min(to, end) || (start === end && from < start && to > end))) out.push(n.attrs.lineId)
    return false
  })
  return out
}

export const useSession = (s: MemoSession): MemoSessionState => useSyncExternalStore(s.subscribe, s.getState)

export function NoteEditor({ session, focusSeq, onDelete }: { session: MemoSession; focusSeq: number; onDelete(): void }) {
  const state = useSession(session)
  // 바깥에서 글이 바뀌면(다른 기기에서 저장) 편집칸을 새로 만든다 — 되돌리기 기록이 섞이지 않게.
  // 보던 자리와 연 창은 여기서 쥐어, 다른 기기가 쓰는 동안 읽어도 맨 위로 튀거나 창이 닫히지 않는다
  const scrollRef = useRef(0)
  const [assigning, setAssigning] = useState<string[] | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [doneSeq, setDoneSeq] = useState(0)
  return (
    <>
      <NoteBody key={`${session.id}:${state.epoch}`} session={session} state={state} focusSeq={focusSeq} scrollRef={scrollRef} assigning={assigning} setAssigning={setAssigning} setInfo={setInfo} doneSeq={doneSeq} onDelete={onDelete} />
      <AssignDialog session={session} lineIds={assigning} onClose={() => setAssigning(null)} onDone={() => (setAssigning(null), setDoneSeq((n) => n + 1))} />
      <TaskInfoDialog session={session} view={info ? (state.links.find((v) => v.link.id === info) ?? null) : null} onClose={() => setInfo(null)} />
    </>
  )
}

function NoteBody({ session, state, focusSeq, scrollRef, assigning, setAssigning, setInfo, doneSeq, onDelete }: { session: MemoSession; state: MemoSessionState; focusSeq: number; scrollRef: React.RefObject<number>; assigning: string[] | null; setAssigning(ids: string[] | null): void; setInfo(linkId: string): void; /** 시키기를 마친 횟수 — 바뀌면 줄 고르기를 끈다 */ doneSeq: number; onDelete(): void }) {
  const { lines, links } = state
  const isOneColumn = useIsOneColumn()
  const isOffline = useIsMemoOffline()
  /** 체크·시키기도 못 하는 때 */
  const isReadOnly = Boolean(state.lock || state.conflict || state.isGone || isOffline)
  const canType = CAN_WRITE && !isReadOnly
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)
  /** 손가락 화면: 고른 글이 닿은 줄 — 아래 막대가 [일 시키기]로 바뀐다 */
  const [selected, setSelected] = useState<string[]>([])
  const isPicking = picked !== null && !isReadOnly

  const editor = useEditor({
    extensions: [...memoExtensions((text) => t('memo.todo.check', { text })), LineStyle],
    content: fromLines(lines),
    editable: canType,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: 'memo-text', role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('memo.body'), spellcheck: 'false' }, ...(IS_TOUCH ? TOUCH_SCROLL : { scrollMargin: 48, scrollThreshold: 48 }) },
    onUpdate: ({ editor: e }) => {
      const next = { lines: toLines(e.state.doc) }
      if (CAN_WRITE) session.edit(next)
      else void session.editOnce(next)
      session.setCursor(e.isFocused ? lineAt(e) : null)
    },
    onSelectionUpdate: ({ editor: e }) => session.setCursor(e.isFocused ? lineAt(e) : null),
    onFocus: ({ editor: e }) => session.setCursor(lineAt(e)),
    onBlur: () => session.setCursor(null),
  })

  useEffect(() => {
    editor.setEditable(canType && !isPicking, false)
  }, [editor, canType, isPicking])
  const canCheck = !isReadOnly && !isPicking
  const scrollBox = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = scrollBox.current
    if (box) box.scrollTop = scrollRef.current
  }, [scrollRef])
  useEffect(() => {
    const box = scrollBox.current
    if (!IS_TOUCH || !box) return
    const onChange = (e: Event) => {
      const check = e.target
      if (!(check instanceof HTMLInputElement) || check.type !== 'checkbox') return
      e.stopPropagation()
      if (!canCheck || !toggleCheck(editor, check)) check.checked = !check.checked
    }
    // 체크 칸 둘레(넓힌 누르는 자리)를 눌러도 쓰던 초점·글자판을 그대로 둔다
    const onDown = (e: Event) => (e.target as Element).closest('li[data-checked] > label') && e.preventDefault()
    box.addEventListener('change', onChange, true)
    box.addEventListener('mousedown', onDown, true)
    return () => {
      box.removeEventListener('change', onChange, true)
      box.removeEventListener('mousedown', onDown, true)
    }
  }, [editor, canCheck])
  // 글자판이 올라와 칸이 줄면 쓰는 줄을 다시 보이게 (높이는 폰 틀이 --ime로 이미 비운다 — 9-14)
  useEffect(() => {
    const box = scrollBox.current
    if (!IS_TOUCH || !box) return
    let height = box.clientHeight
    const ro = new ResizeObserver(() => {
      const isShorter = box.clientHeight < height
      height = box.clientHeight
      if (isShorter && editor.isFocused) editor.commands.scrollIntoView()
    })
    ro.observe(box)
    return () => ro.disconnect()
  }, [editor])
  useEffect(() => {
    if (focusSeq) focusAt(editor, 'end')
  }, [editor, focusSeq])

  const marks = useMemo(() => lineMarks(links, lines), [links, lines])
  const busy = useMemo(() => busyOf(links), [links])
  const classes = useMemo(() => {
    const out = new Map<string, string>()
    for (const [id, m] of marks.marks) out.set(id, cn('memo-live', m.hasRow && 'memo-row', m.view.status.state === 'done' && 'memo-done'))
    for (const id of marks.released.keys()) out.set(id, 'memo-row')
    return out
  }, [marks])
  useLayoutEffect(() => setLineClasses(editor, classes), [editor, classes])

  const todos = unsentTodoIds(lines, busy)
  const stopPick = useCallback(() => setPicked(null), [])
  useEffect(stopPick, [doneSeq, stopPick])
  useEffect(() => {
    if (!isPicking || assigning) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stopPick()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isPicking, assigning, stopPick])
  // 휴대폰 뒤로 가기는 줄 고르기부터 끈다 (그다음이 목록으로)
  useEffect(() => (isPicking ? onPhoneBack(() => (stopPick(), true)) : undefined), [isPicking, stopPick])
  const pick = (id: string) =>
    setPicked((old) => {
      const next = new Set(old)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const isBlank = lines.length <= 1 && !lines[0]?.text && (lines[0]?.kind ?? 'text') === 'text'
  const pickedNow = isPicking ? [...picked].filter((id) => lines.some((l) => l.id === id && canAssignLine(l, busy))) : []

  const allTodos = todos.length > 0 && (
    <Button variant={IS_TOUCH ? 'secondary' : 'ghost'} size="sm" className={TOUCH_BTN} onClick={() => setPicked(new Set([...(picked ?? []), ...todos]))}>
      {t('memo.pick.allTodos', { n: todos.length })}
    </Button>
  )
  const isSending = state.send === 'countdown' || state.send === 'sending' || (!IS_TOUCH && state.send === 'failed')
  const head = (
    <div className={cn('@container/memobar flex shrink-0 items-center gap-0.5 px-3 pt-3 pb-1', isOneColumn && 'pt-1.5 pb-2')}>
      {isOneColumn && <BackButton />}
      {!IS_TOUCH && <ShapeButtons editor={editor} isDisabled={isReadOnly || isPicking} />}
      <span className="flex-1" />
      <SentMenu links={links} onInfo={(v) => setInfo(v.link.id)} />
      <Button variant={isPicking ? 'default' : 'secondary'} size="sm" disabled={isReadOnly} aria-pressed={isPicking} onClick={() => setPicked(isPicking ? null : new Set())} className={cn('ml-1.5', TOUCH_BTN)} title={t('memo.pick.start')}>
        <CircleCheckIcon className="size-4" />
        <span className={IS_TOUCH ? undefined : 'hidden @min-[480px]/memobar:inline'}>{t(IS_TOUCH ? 'memo.pick.short' : 'memo.pick.start')}</span>
      </Button>
      {CAN_WRITE && (
        <PopMenu icon={<EllipsisIcon className="size-5" />} label={t('memo.more')} opens="down" menuWidth={180}>
          {(close) => (
            <PopMenuItem icon={<Trash2Icon />} className="text-(--err)" onClick={() => (close(), onDelete())}>
              {t('memo.delete')}
            </PopMenuItem>
          )}
        </PopMenu>
      )}
    </div>
  )
  return (
    <div className="flex min-h-0 flex-col">
      {isOneColumn && head}
      <Pane className="relative flex min-h-0 flex-1 flex-col phone:rounded-b-none" aria-label={state.title || t('memo.untitled')}>
        {!isOneColumn && head}
        <StateBands session={session} state={state} isOffline={isOffline} />
        {IS_TOUCH && isPicking && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pt-3 pb-1 text-sm font-semibold" data-memo-pickhint>
            <span className="flex-1">{t('memo.pick.hint')}</span>
            {allTodos}
          </div>
        )}
        <div ref={scrollBox} onScroll={(e) => (scrollRef.current = e.currentTarget.scrollTop)} className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-memo-scroll>
          <div className="shrink-0 pr-5 pl-11">
            <Input
              value={state.title}
              readOnly={!canType || isPicking}
              maxLength={MEMO_LIMITS.titleChars}
              onChange={(e) => session.edit({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'ArrowDown')) return
                e.preventDefault()
                focusAt(editor, 'start')
              }}
              placeholder={t('memo.title')}
              aria-label={t('memo.title')}
              className="h-auto rounded-none bg-transparent px-0 pt-2 pb-0 text-[22px] leading-8 font-extrabold tracking-[-0.2px] focus-visible:shadow-none"
            />
            <div className="text-muted-foreground flex flex-wrap gap-1.5 pb-2 text-xs" aria-live="polite">
              <span>{fmtWhen(state.updatedAt, Date.now())}</span>
              {(CAN_WRITE || state.save !== 'saved') && <span aria-hidden>·</span>}
              {!CAN_WRITE && state.save === 'saved' && <span className="w-full" data-memo-readonly>{t('memo.readOnly')}</span>}
              <span hidden={!CAN_WRITE && state.save === 'saved'} data-memo-save={state.save} className={cn((state.save === 'failed' || state.save === 'tooLong') && 'font-semibold text-(--err)')}>
                {t(state.save === 'saved' ? 'memo.save.saved' : state.save === 'failed' || state.save === 'tooLong' ? 'memo.save.failed' : 'memo.save.saving')}
              </span>
            </div>
          </div>
          <div
            className="memo-paper"
            data-picking={isPicking ? '' : undefined}
            data-touch={IS_TOUCH ? '' : undefined}
            onMouseDown={(e) => {
              // 글 아래 빈 곳을 눌러도 이어서 쓸 수 있게
              if (e.target !== e.currentTarget || !canType || isPicking) return
              e.preventDefault()
              focusAt(editor, 'end')
            }}
          >
            {isBlank && canType && <p aria-hidden className="text-muted-foreground pointer-events-none absolute top-0.5 right-5 left-11 m-0 text-[14.5px] leading-[1.62]">{t('memo.bodyHint')}</p>}
            <EditorContent editor={editor} />
            <SelectionLayer editor={editor} session={session} state={state} isOff={isPicking || !canType || Boolean(assigning)} onAssign={setAssigning} onSelect={IS_TOUCH ? setSelected : undefined}>
              {(hits) => (
                <LineOverlay editor={editor} lines={lines} marks={marks} classes={classes} busy={busy} hits={hits} picked={isPicking ? picked : null} isReadOnly={isReadOnly} onAssign={(id) => setAssigning([id])} onPick={pick} onHold={IS_TOUCH ? (id) => setPicked(new Set([id])) : undefined} onInfo={(v) => setInfo(v.link.id)} />
              )}
            </SelectionLayer>
          </div>
        </div>
        {isPicking ? (
          <FloatBar label={t('memo.pick.start')}>
            <b className="px-2 text-[13px] whitespace-nowrap">{t('memo.pick.count', { n: pickedNow.length })}</b>
            {IS_TOUCH ? <span className="flex-1" /> : allTodos}
            <Button variant="secondary" size="sm" className={TOUCH_BTN} onClick={stopPick}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" className={TOUCH_BTN} disabled={!pickedNow.length} onClick={() => setAssigning(lines.filter((l) => pickedNow.includes(l.id)).map((l) => l.id))}>
              <SendIcon className="size-3.5" />
              {t('memo.assign')}
            </Button>
          </FloatBar>
        ) : isSending ? (
          <EditSendBar session={session} state={state} />
        ) : IS_TOUCH && canType && selected.length > 0 ? (
          <SelectBar editor={editor} ids={selected} lines={lines} busy={busy} onAssign={setAssigning} />
        ) : IS_TOUCH && canType ? (
          <FloatBar label={t('memo.shape.bar')}>
            <ShapeButtons editor={editor} isDisabled={false} hasUndo />
          </FloatBar>
        ) : null}
      </Pane>
    </div>
  )
}

/** 폰 단추 최소 크기(48)를 머리·막대 안에서는 44로 — 360 폭에서도 한 줄에 들어가게 */
const TOUCH_BTN = 'phone:min-h-11 phone:text-sm'
/** 쓰는 줄이 아래에 떠 있는 막대에 가리지 않게 */
const TOUCH_MARGIN = { top: 24, right: 0, bottom: 92, left: 0 }
const TOUCH_SCROLL = { scrollMargin: TOUCH_MARGIN, scrollThreshold: TOUCH_MARGIN }

/** 손가락 화면에서 글을 골랐을 때 — 글 위에는 기기의 복사 메뉴가 떠서, 아래 모양 막대 자리에 둔다 (9-15) */
function SelectBar({ editor, ids, lines, busy, onAssign }: { editor: Editor; ids: string[]; lines: readonly MemoLine[]; busy: ReadonlySet<string>; onAssign(ids: string[]): void }) {
  const n = lines.filter((l) => ids.includes(l.id) && canAssignLine(l, busy)).length
  return (
    <FloatBar label={t('memo.select.bar')}>
      <BoldButton editor={editor} className={TOUCH_BTN} />
      <TodoButton editor={editor} className={TOUCH_BTN} />
      <span className="flex-1" />
      <Button size="sm" className={TOUCH_BTN} disabled={!n} onMouseDown={(e) => e.preventDefault()} onClick={() => onAssign(ids)}>
        <SendIcon className="size-3.5" />
        {t('memo.select.assign', { n })}
      </Button>
    </FloatBar>
  )
}

function BoldButton({ editor, className }: { editor: Editor; className?: string }) {
  return (
    <Button variant="ghost" size="sm" className={className} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>
      <BoldIcon className="size-3.5" />
      {t('memo.shape.bold')}
    </Button>
  )
}

function TodoButton({ editor, className }: { editor: Editor; className?: string }) {
  return (
    <Button variant="ghost" size="sm" className={className} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleTaskList().run()}>
      <SquareCheckIcon className="size-3.5" />
      {t('memo.select.toTodo')}
    </Button>
  )
}

/** 노트 칸 아래 가운데에 떠 있는 유리 막대 — 뒤에 바탕 띠를 깔지 않는다 */
function FloatBar({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="mo-rise glass-field text-foreground memo-bar absolute bottom-4 left-1/2 z-[3] flex h-12 max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full px-2" data-touch={IS_TOUCH ? '' : undefined} data-memo-bar>
      <LayerProvider value="plate">{children}</LayerProvider>
    </div>
  )
}

/** 지금 바로 글 쓸 자리로 — 부품의 focus 명령은 한 박자 늦어, 이어 친 첫 글자가 앞 칸에 들어간다 */
function focusAt(editor: Editor, at: 'start' | 'end') {
  editor.commands.setTextSelection(at === 'start' ? 0 : editor.state.doc.content.size)
  editor.view.focus()
  editor.commands.scrollIntoView()
}

/** 다 고친 뒤 한 번 보내기 — 보내기 직전 5초 동안 취소할 수 있다 (3-7) */
function EditSendBar({ session, state }: { session: MemoSession; state: MemoSessionState }) {
  return (
    <FloatBar label={t('memo.send.soon')}>
      <b role="status" className="truncate px-2 text-[13px]" data-memo-sending={state.send}>
        {t(state.send === 'countdown' ? 'memo.send.soon' : state.send === 'sending' ? 'memo.send.now' : 'memo.send.failed')}
      </b>
      {state.send !== 'sending' && (
        <Button variant="secondary" size="sm" className={cn('ml-auto', TOUCH_BTN)} onMouseDown={(e) => e.preventDefault()} onClick={() => session.cancelSend()}>
          {t('common.cancel')}
        </Button>
      )}
    </FloatBar>
  )
}

function ShapeButtons({ editor, isDisabled, hasUndo }: { editor: Editor; isDisabled: boolean; /** 휴대폰 글자판에는 되돌리기가 없을 수 있다 (9-14) */ hasUndo?: boolean }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      bold: e.isActive('bold'),
      ul: e.isActive('bulletList'),
      ol: e.isActive('orderedList'),
      todo: e.isActive('taskList'),
      isIn: isIndented(e),
      canUndo: e.can().undo(),
    }),
  })
  const heading = () => {
    const c = editor.chain().focus()
    if (on.h1) c.setHeading({ level: 2 }).run()
    else if (on.h2) c.setParagraph().run()
    else c.clearNodes().setHeading({ level: 1 }).run()
  }
  const move = () => {
    if (on.isIn) outdent(editor)
    else indent(editor)
    editor.commands.focus()
  }
  const items = [
    { icon: HeadingIcon, label: t('memo.shape.heading'), isOn: on.h1 || on.h2, run: heading },
    { icon: BoldIcon, label: t('memo.shape.bold'), isOn: on.bold, run: () => editor.chain().focus().toggleBold().run() },
    { icon: ListIcon, label: t('memo.shape.list'), isOn: on.ul, run: () => editor.chain().focus().toggleBulletList().run() },
    { icon: ListOrderedIcon, label: t('memo.shape.ordered'), isOn: on.ol, run: () => editor.chain().focus().toggleOrderedList().run() },
    { icon: SquareCheckIcon, label: t('memo.shape.todo'), isOn: on.todo, run: () => editor.chain().focus().toggleTaskList().run() },
    { icon: ListIndentIncreaseIcon, label: t('memo.shape.indent'), isOn: on.isIn, run: move },
  ]
  return (
    <div role="toolbar" aria-label={t('memo.shape.bar')} className={cn('flex shrink-0 items-center gap-0.5', hasUndo && 'w-full justify-between gap-0')}>
      {hasUndo && (
        <Button variant="ghost" size="icon" disabled={!on.canUndo} aria-label={t('memo.undo')} title={t('memo.undo')} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().undo().run()} className="size-9 bg-transparent! phone:min-h-11 phone:min-w-11">
          <Undo2Icon className="size-[17px]" strokeWidth={2.2} />
        </Button>
      )}
      {items.map(({ icon: Icon, label, isOn, run }) => (
        <Button key={label} variant="ghost" size="icon" disabled={isDisabled} aria-pressed={isOn} aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={run} className={cn('size-9 phone:min-h-11 phone:min-w-11', isOn && 'text-primary bg-(--sel)')}>
          <Icon className="size-[17px]" strokeWidth={2.2} />
        </Button>
      ))}
    </div>
  )
}

/** 목록 줄 안으로 한 단계 들어가 있나 */
function isIndented(e: Editor): boolean {
  const { $from } = e.state.selection
  let items = 0
  let outer = 0
  for (let d = $from.depth; d > 0; d--)
    if (['listItem', 'taskItem'].includes($from.node(d).type.name)) {
      items++
      outer = d
    }
  return items > 1 || (items === 1 && $from.index(outer) > 0)
}

/** 고른 글 위에 뜨는 유리 막대 (3-3) — 마우스로 끄는 동안은 숨기고, 놓으면 뜬다 */
function SelectionLayer({ editor, state, isOff, onAssign, onSelect, children }: { editor: Editor; session: MemoSession; state: MemoSessionState; isOff: boolean; onAssign(ids: string[]): void; /** 있으면 글 위 막대 대신 고른 줄만 알린다 (손가락 화면은 아래 막대가 맡는다) */ onSelect?(ids: string[]): void; children(hits: ReadonlySet<string>): React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const isDown = useRef(false)
  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const read = () => {
      if (editor.isDestroyed) return
      const next = editor.isFocused && !editor.view.composing ? touchedLines(editor) : []
      setIds((old) => (old.join() === next.join() ? old : next))
      const base = editor.view.dom.parentElement?.parentElement
      if (!next.length || isDown.current || !base) return setAt(null)
      const b = base.getBoundingClientRect()
      const s = editor.view.coordsAtPos(editor.state.selection.from)
      const e = editor.view.coordsAtPos(editor.state.selection.to)
      const scroll = base.closest('[data-memo-scroll]')?.getBoundingClientRect()
      // 위에 자리가 없으면 고른 글 아래에
      const isBelow = scroll ? s.top - 56 < scroll.top : false
      setAt({ left: s.left - b.left, top: (isBelow ? e.bottom + 8 : s.top - 54) - b.top })
    }
    const down = () => {
      isDown.current = true
      setAt(null)
    }
    const up = () => {
      isDown.current = false
      // 놓은 뒤의 고르기가 편집칸에 들어온 다음에 잰다
      setTimeout(read, 0)
    }
    const dom = editor.view.dom
    dom.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    editor.on('transaction', read)
    editor.on('focus', read)
    editor.on('blur', read)
    return () => {
      dom.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      editor.off('transaction', read)
      editor.off('focus', read)
      editor.off('blur', read)
    }
  }, [editor])
  useEffect(() => onSelect?.(ids), [ids, onSelect])
  // 막대가 칸 오른쪽 밖으로 나가지 않게
  useLayoutEffect(() => {
    const bar = barRef.current
    const base = bar?.offsetParent
    if (!bar || !base || !at) return
    bar.style.left = `${Math.max(8, Math.min(at.left, base.clientWidth - bar.offsetWidth - 12))}px`
  })
  const busy = busyOf(state.links)
  const can = state.lines.filter((l) => ids.includes(l.id) && canAssignLine(l, busy))
  const hits = useMemo(() => (isOff ? NONE : new Set(ids)), [ids, isOff])
  return (
    <>
      {children(hits)}
      {!isOff && !onSelect && at && ids.length > 0 && (
        <div ref={barRef} role="toolbar" aria-label={t('memo.select.bar')} onMouseDown={(e) => e.preventDefault()} style={{ top: at.top, left: at.left }} className="glass-field text-foreground absolute z-[3] flex h-[46px] items-center gap-0.5 rounded-full px-1.5 whitespace-nowrap" data-memo-bubble>
          <LayerProvider value="plate">
            <BoldButton editor={editor} />
            <TodoButton editor={editor} />
            <Button size="sm" disabled={!can.length} onClick={() => onAssign(ids)}>
              <SendIcon className="size-3.5" />
              {t('memo.select.assign', { n: can.length })}
            </Button>
          </LayerProvider>
        </div>
      )}
    </>
  )
}

/** 저장 실패·다른 기기·겹침 안내 (3-11·3-13) — 글은 늘 화면에 그대로 있다 */
function StateBands({ session, state, isOffline }: { session: MemoSession; state: MemoSessionState; isOffline: boolean }) {
  const [isSettling, setIsSettling] = useState(false)
  const settle = async (isKeepMine: boolean) => {
    setIsSettling(true)
    await settleConflict(session, isKeepMine).finally(() => setIsSettling(false))
  }
  const band = state.isGone ? (
    <Banner tone="err" title={t('memo.gone')} />
  ) : isOffline ? (
    <Banner tone="wait" title={t(state.save !== 'saved' ? 'memo.offline.unsaved' : CAN_WRITE ? 'memo.offline.note' : 'memo.offline.noteRead')} />
  ) : state.conflict ? (
    <Banner
      tone="wait"
      title={t('memo.conflict.title')}
      desc={t('memo.conflict.desc')}
      actions={
        <>
          <Button size="sm" disabled={isSettling} onClick={() => void settle(true)}>
            {t('memo.conflict.mine')}
          </Button>
          <Button size="sm" variant="secondary" disabled={isSettling} onClick={() => void settle(false)}>
            {t('memo.conflict.theirs')}
          </Button>
        </>
      }
    />
  ) : state.lock ? (
    <Banner
      tone="info"
      title={t(state.lock.kind === 'phone' ? 'memo.lock.phone' : IS_TOUCH ? 'memo.lock.pcFar' : 'memo.lock.pc')}
      desc={state.save === 'failed' ? t('memo.lock.unsaved') : undefined}
      actions={
        <Button size="sm" disabled={state.lock.isMoving} onClick={() => void session.takeOver()}>
          {t(state.lock.isMoving ? 'memo.lock.moving' : CAN_WRITE ? 'memo.lock.take' : 'memo.lock.takeRead')}
        </Button>
      }
    />
  ) : state.save === 'tooLong' ? (
    <Banner tone="err" title={t('memo.save.tooLong', { n: MEMO_LIMITS.noteChars.toLocaleString() })} />
  ) : state.save === 'failed' ? (
    <Banner
      tone="err"
      title={t('memo.save.failedDesc')}
      actions={
        <Button size="sm" variant="secondary" onClick={() => void session.flush()}>
          {t('memo.retry')}
        </Button>
      }
    />
  ) : IS_TOUCH && state.send === 'failed' ? (
    <Banner
      tone="wait"
      title={t('memo.send.failed')}
      actions={
        <Button size="sm" variant="secondary" onClick={() => session.cancelSend()}>
          {t('common.cancel')}
        </Button>
      }
    />
  ) : null
  return band && <div className="shrink-0 px-4 pt-1 pb-1">{band}</div>
}

/** '시킨 일 n' — 이 노트에서 시킨 일 모음 (3-6). n은 아직 안 끝난 일 */
function SentMenu({ links, onInfo }: { links: readonly MemoLinkView[]; onInfo(v: MemoLinkView): void }) {
  const list = sentList(links)
  const open = list.filter((v) => isMemoOpen(v.status)).length
  return (
    <PopMenu
      icon={
        <>
          {t('memo.sent')}
          {open > 0 && <span className="rounded-full bg-(--primary-fill) px-1.5 text-[11px] leading-[18px] font-bold text-white tabular-nums">{open}</span>}
        </>
      }
      label={t('memo.sentN', { n: open })}
      opens="down"
      menuWidth={320}
      buttonVariant="secondary"
      buttonClassName="h-8 w-auto gap-1.5 px-3 text-sm text-primary phone:min-h-11 phone:text-sm"
    >
      {(close) =>
        list.length ? (
          <div className="flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto" data-memo-sentlist>
            {list.map((v) => (
              <Button key={v.link.id} variant="ghost" onClick={() => (close(), onInfo(v))} className="text-foreground h-auto flex-col items-start gap-1 rounded-(--r-menu-item) px-3 py-2 text-left font-normal whitespace-normal">
                <span className="flex max-w-full items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant={toneOf(v)}>{v.status.state && stateLabel(v.status.state)}</Badge>
                  <RoomAndStaff view={v} />
                </span>
                <b className="line-clamp-2 text-[13.5px] leading-[1.35] font-semibold">{v.taskTitle ?? v.link.baseLines[0]?.text}</b>
                {v.isTextGone && <span className="text-xs text-muted-foreground">{t('memo.textGone')}</span>}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground m-0 px-3 py-3 text-[13px] leading-5">{t('memo.sentEmpty')}</p>
        )
      }
    </PopMenu>
  )
}
