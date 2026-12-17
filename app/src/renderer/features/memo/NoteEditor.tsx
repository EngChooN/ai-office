// 노트 쓰는 칸 (memo.md 3-1~3-4·3-7): 모양 단추 줄 · 제목 · 저장 상태 · 글 · 고른 글 위 막대 · 줄 고르기 막대 · 고친 글 보내기
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { Editor } from '@tiptap/core'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { BoldIcon, CircleCheckIcon, EllipsisIcon, HeadingIcon, ListIcon, ListIndentIncreaseIcon, ListOrderedIcon, SendIcon, SquareCheckIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LayerProvider } from '@/components/ui/layer'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { cn } from '@/lib/utils'
import { Banner, fmtWhen, Pane } from '@/features/today/parts'
import { t } from '@shared/i18n'
import { isMemoOpen, MEMO_LIMITS, type MemoLinkView } from '@shared/memo'
import { AssignDialog } from './AssignDialog'
import { fromLines, toLines } from './editor/doc'
import { memoExtensions } from './editor/extensions'
import { LINE_TYPES } from './editor/lineId'
import { LineStyle, setLineClasses } from './editor/lineStyle'
import { indent, outdent } from './editor/shapes'
import { LineOverlay } from './LineOverlay'
import { busyOf, canAssignLine, lineMarks, sentList, unsentTodoIds } from './memoView'
import { settleConflict } from './memoStore'
import type { MemoSession, MemoSessionState } from './session'
import { stateLabel, toneOf } from './TaskBits'
import { TaskInfoDialog } from './TaskInfoDialog'
import './memo.css'

const NONE: ReadonlySet<string> = new Set()

const lineAt = (e: Editor): string | null => {
  const { $head } = e.state.selection
  return LINE_TYPES.includes($head.parent.type.name) ? ($head.parent.attrs.lineId as string | null) : null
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
  // 바깥에서 글이 바뀌면(다른 기기에서 저장) 편집칸을 새로 만든다 — 되돌리기 기록이 섞이지 않게
  return <NoteBody key={`${session.id}:${state.epoch}`} session={session} state={state} focusSeq={focusSeq} onDelete={onDelete} />
}

function NoteBody({ session, state, focusSeq, onDelete }: { session: MemoSession; state: MemoSessionState; focusSeq: number; onDelete(): void }) {
  const { lines, links } = state
  const isReadOnly = Boolean(state.lock || state.conflict || state.isGone)
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)
  const [assigning, setAssigning] = useState<string[] | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const isPicking = picked !== null && !isReadOnly

  const editor = useEditor({
    extensions: [...memoExtensions(), LineStyle],
    content: fromLines(lines),
    editable: !isReadOnly,
    shouldRerenderOnTransaction: false,
    editorProps: { attributes: { class: 'memo-text', role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('memo.body'), spellcheck: 'false' }, scrollMargin: 48, scrollThreshold: 48 },
    onUpdate: ({ editor: e }) => {
      session.edit({ lines: toLines(e.state.doc) })
      session.setCursor(e.isFocused ? lineAt(e) : null)
    },
    onSelectionUpdate: ({ editor: e }) => session.setCursor(e.isFocused ? lineAt(e) : null),
    onFocus: ({ editor: e }) => session.setCursor(lineAt(e)),
    onBlur: () => session.setCursor(null),
  })

  useEffect(() => {
    editor.setEditable(!isReadOnly && !isPicking, false)
  }, [editor, isReadOnly, isPicking])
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
  useEffect(() => {
    if (!isPicking || assigning) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stopPick()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isPicking, assigning, stopPick])
  const pick = (id: string) =>
    setPicked((old) => {
      const next = new Set(old)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const infoView = info ? (links.find((v) => v.link.id === info) ?? null) : null
  const isBlank = lines.length <= 1 && !lines[0]?.text && (lines[0]?.kind ?? 'text') === 'text'
  const pickedNow = isPicking ? [...picked].filter((id) => lines.some((l) => l.id === id && canAssignLine(l, busy))) : []

  return (
    <Pane className="relative flex min-h-0 flex-col" aria-label={state.title || t('memo.untitled')}>
      <div className="@container/memobar flex shrink-0 items-center gap-0.5 px-3 pt-3 pb-1">
        <ShapeButtons editor={editor} isDisabled={isReadOnly || isPicking} />
        <span className="flex-1" />
        <SentMenu links={links} onInfo={(v) => setInfo(v.link.id)} />
        <Button variant={isPicking ? 'default' : 'secondary'} size="sm" disabled={isReadOnly} aria-pressed={isPicking} onClick={() => setPicked(isPicking ? null : new Set())} className="ml-1.5" title={t('memo.pick.start')}>
          <CircleCheckIcon className="size-4" />
          <span className="hidden @min-[480px]/memobar:inline">{t('memo.pick.start')}</span>
        </Button>
        <PopMenu icon={<EllipsisIcon className="size-5" />} label={t('memo.more')} opens="down" menuWidth={180}>
          {(close) => (
            <PopMenuItem icon={<Trash2Icon />} className="text-(--err)" onClick={() => (close(), onDelete())}>
              {t('memo.delete')}
            </PopMenuItem>
          )}
        </PopMenu>
      </div>
      <StateBands session={session} state={state} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-memo-scroll>
        <div className="shrink-0 pr-5 pl-11">
          <Input
            value={state.title}
            readOnly={isReadOnly || isPicking}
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
            <span aria-hidden>·</span>
            <span data-memo-save={state.save} className={cn((state.save === 'failed' || state.save === 'tooLong') && 'font-semibold text-(--err)')}>
              {t(state.save === 'saved' ? 'memo.save.saved' : state.save === 'failed' || state.save === 'tooLong' ? 'memo.save.failed' : 'memo.save.saving')}
            </span>
          </div>
        </div>
        <div
          className="memo-paper"
          data-picking={isPicking ? '' : undefined}
          onMouseDown={(e) => {
            // 글 아래 빈 곳을 눌러도 이어서 쓸 수 있게
            if (e.target !== e.currentTarget || isReadOnly || isPicking) return
            e.preventDefault()
            focusAt(editor, 'end')
          }}
        >
          {isBlank && <p aria-hidden className="text-muted-foreground pointer-events-none absolute top-0.5 right-5 left-11 m-0 text-[14.5px] leading-[1.62]">{t('memo.bodyHint')}</p>}
          <EditorContent editor={editor} />
          <SelectionLayer editor={editor} session={session} state={state} isOff={isPicking || isReadOnly || Boolean(assigning)} onAssign={setAssigning}>
            {(hits) => (
              <LineOverlay editor={editor} lines={lines} marks={marks} classes={classes} busy={busy} hits={hits} picked={isPicking ? picked : null} isReadOnly={isReadOnly} onAssign={(id) => setAssigning([id])} onPick={pick} onInfo={(v) => setInfo(v.link.id)} />
            )}
          </SelectionLayer>
        </div>
      </div>
      {isPicking ? (
        <FloatBar label={t('memo.pick.start')}>
          <b className="px-2 text-[13px] whitespace-nowrap">{t('memo.pick.count', { n: pickedNow.length })}</b>
          {todos.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setPicked(new Set([...picked, ...todos]))}>
              {t('memo.pick.allTodos', { n: todos.length })}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={stopPick}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" disabled={!pickedNow.length} onClick={() => setAssigning(lines.filter((l) => pickedNow.includes(l.id)).map((l) => l.id))}>
            <SendIcon className="size-3.5" />
            {t('memo.assign')}
          </Button>
        </FloatBar>
      ) : (
        <EditSendBar session={session} state={state} />
      )}
      <AssignDialog
        session={session}
        lineIds={assigning}
        onClose={() => setAssigning(null)}
        onDone={() => {
          setAssigning(null)
          stopPick()
        }}
      />
      <TaskInfoDialog session={session} view={infoView} onClose={() => setInfo(null)} />
    </Pane>
  )
}

/** 노트 칸 아래 가운데에 떠 있는 유리 막대 — 뒤에 바탕 띠를 깔지 않는다 */
function FloatBar({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="mo-rise glass-field text-foreground absolute bottom-4 left-1/2 z-[3] flex h-12 max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full px-2" data-memo-bar>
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
  if (state.send !== 'countdown' && state.send !== 'sending' && state.send !== 'failed') return null
  return (
    <FloatBar label={t('memo.send.soon')}>
      <b role="status" className="truncate px-2 text-[13px]" data-memo-sending={state.send}>
        {t(state.send === 'countdown' ? 'memo.send.soon' : state.send === 'sending' ? 'memo.send.now' : 'memo.send.failed')}
      </b>
      {state.send !== 'sending' && (
        <Button variant="secondary" size="sm" onMouseDown={(e) => e.preventDefault()} onClick={() => session.cancelSend()}>
          {t('common.cancel')}
        </Button>
      )}
    </FloatBar>
  )
}

function ShapeButtons({ editor, isDisabled }: { editor: Editor; isDisabled: boolean }) {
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
    <div role="toolbar" aria-label={t('memo.shape.bar')} className="flex shrink-0 items-center gap-0.5">
      {items.map(({ icon: Icon, label, isOn, run }) => (
        <Button key={label} variant="ghost" size="icon" disabled={isDisabled} aria-pressed={isOn} aria-label={label} title={label} onMouseDown={(e) => e.preventDefault()} onClick={run} className={cn('size-9', isOn && 'text-primary bg-(--sel)')}>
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
function SelectionLayer({ editor, state, isOff, onAssign, children }: { editor: Editor; session: MemoSession; state: MemoSessionState; isOff: boolean; onAssign(ids: string[]): void; children(hits: ReadonlySet<string>): React.ReactNode }) {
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
      {!isOff && at && ids.length > 0 && (
        <div ref={barRef} role="toolbar" aria-label={t('memo.select.bar')} onMouseDown={(e) => e.preventDefault()} style={{ top: at.top, left: at.left }} className="glass-field text-foreground absolute z-[3] flex h-[46px] items-center gap-0.5 rounded-full px-1.5 whitespace-nowrap" data-memo-bubble>
          <LayerProvider value="plate">
            <Button variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleBold().run()}>
              <BoldIcon className="size-3.5" />
              {t('memo.shape.bold')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => editor.chain().focus().toggleTaskList().run()}>
              <SquareCheckIcon className="size-3.5" />
              {t('memo.select.toTodo')}
            </Button>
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
function StateBands({ session, state }: { session: MemoSession; state: MemoSessionState }) {
  const [isSettling, setIsSettling] = useState(false)
  const settle = async (isKeepMine: boolean) => {
    setIsSettling(true)
    await settleConflict(session, isKeepMine).finally(() => setIsSettling(false))
  }
  const band = state.isGone ? (
    <Banner tone="err" title={t('memo.gone')} />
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
      title={t(state.lock.kind === 'phone' ? 'memo.lock.phone' : 'memo.lock.pc')}
      actions={
        <Button size="sm" disabled={state.lock.isMoving} onClick={() => void session.takeOver()}>
          {t(state.lock.isMoving ? 'memo.lock.moving' : 'memo.lock.take')}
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
      buttonClassName="h-8 w-auto gap-1.5 px-3 text-sm text-primary"
    >
      {(close) =>
        list.length ? (
          <div className="flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto" data-memo-sentlist>
            {list.map((v) => (
              <Button key={v.link.id} variant="ghost" onClick={() => (close(), onInfo(v))} className="text-foreground h-auto flex-col items-start gap-1 rounded-(--r-menu-item) px-3 py-2 text-left font-normal whitespace-normal">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant={toneOf(v)}>{v.status.state && stateLabel(v.status.state)}</Badge>
                  {v.staffName}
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
