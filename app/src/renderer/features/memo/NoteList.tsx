// 노트 목록 (memo.md 3-1): 찾기 · 최근에 고친 순 · 시킨 일 요약 · 맨 아래 지운 메모
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { fmtWhen, LoadingNote, Pane } from '@/features/today/parts'
import { t, type TKey } from '@shared/i18n'
import { memoPlain, type MemoNoteSummary } from '@shared/memo'
import { countChips } from './memoView'
import { deadNotes, liveNotes, loadNotes, openNote, purgeNote, restoreNote, useMemoUi } from './memoStore'
import { CAN_WRITE } from './phoneMemo'
import { LoadFail } from './LoadFail'
import { useSession } from './NoteEditor'
import type { MemoSession } from './session'

const CHIP: Record<string, TKey> = { need: 'memo.count.need', failed: 'memo.count.failed', stopped: 'memo.count.stopped', review: 'memo.count.review', working: 'memo.count.working' }

/** 본문까지 찾는다 — 찾을 때만 노트 글을 받아 두고, 고쳐진 노트만 다시 받는다 */
function useBodies(notes: readonly MemoNoteSummary[], isOn: boolean) {
  const cache = useRef(new Map<string, { version: number; text: string }>())
  const [seq, setSeq] = useState(0)
  useEffect(() => {
    if (!isOn) return
    let isOff = false
    const stale = notes.filter((n) => cache.current.get(n.id)?.version !== n.version)
    void Promise.all(
      stale.map(async (n) => {
        const d = await window.office.memoGet(n.id).catch(() => null)
        if (d) cache.current.set(n.id, { version: d.note.version, text: d.note.lines.map((l) => memoPlain(l.text)).join('\n').toLowerCase() })
      }),
    ).then(() => !isOff && stale.length && setSeq((v) => v + 1))
    return () => {
      isOff = true
    }
  }, [notes, isOn])
  return useMemo(() => (id: string) => cache.current.get(id)?.text ?? '', [seq]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function NoteList({ className, onExample }: { className?: string; /** 폰 빈 목록의 [예시 메모로 시작] */ onExample?: () => void }) {
  const { notes, load, openId, session } = useMemoUi()
  const [query, setQuery] = useState('')
  const [isTrashOpen, setIsTrashOpen] = useState(false)
  const live = useMemo(() => liveNotes(notes), [notes])
  const dead = useMemo(() => deadNotes(notes), [notes])
  const q = query.trim().toLowerCase()
  const bodyOf = useBodies(live, Boolean(q))
  const shown = q ? live.filter((n) => n.displayTitle.toLowerCase().includes(q) || bodyOf(n.id).includes(q)) : live
  return (
    <Pane className={cn('flex min-h-0 flex-col', className)} aria-label={t('memo.list')}>
      {/* 찾기 칸은 단체방 목록(ChatRoomList)과 같은 유리 알약 — 뒤 띠 없이 떠 있고 목록이 그 밑으로 지나간다. 목록은 칸 높이(12+32+12, 폰 12+44+12)만큼 띄워 시작 */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-4 pt-3">
          <label className="glass-field pointer-events-auto flex h-8 items-center gap-2 rounded-full px-3 phone:h-9 phone:px-3.5">
            <SearchIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('memo.search')} aria-label={t('memo.search')} className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none phone:text-base" />
          </label>
        </div>
        {/* 폭을 꽉 채운 줄은 폰에서 누름 영역(ui/button TouchArea)이 4px 밖으로 나간다 → 가로로는 넘기지 않는다 */}
        <div className="min-h-0 flex-1 scroll-pt-14 overflow-x-hidden overflow-y-auto pt-14 pb-3 phone:scroll-pt-[68px] phone:pt-[68px] phone:pb-[calc(var(--phone-foot,0px)+12px)]">
          {load === 'loading' && (
            <div className="p-4">
              <LoadingNote text={t('memo.loading')} />
            </div>
          )}
          {load !== 'loading' && load !== 'ok' && (
            <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-[13px] text-muted-foreground phone:text-base">
              <LoadFail why={load} onRetry={() => (useMemoUi.setState({ load: 'loading' }), void loadNotes())} />
            </div>
          )}
          {load === 'ok' && q && !shown.length && <p className="text-muted-foreground m-0 px-4 py-6 text-center text-[13px]">{t('memo.searchNone', { q: query.trim() })}</p>}
          {load === 'ok' && !q && !live.length && (
            <div className="text-muted-foreground flex flex-col items-center gap-3 px-4 py-6 text-center text-[13px] phone:text-base">
              {t('memo.listEmpty')}
              {onExample && (
                <Button variant="secondary" onClick={onExample}>
                  {t('memo.empty.example')}
                </Button>
              )}
            </div>
          )}
          {!CAN_WRITE && load === 'ok' && !q && <p className={cn('text-muted-foreground m-0 px-4 pb-2 text-[13px] leading-[1.5]', !live.length && 'text-center')}>{t('memo.readOnly')}</p>}
          <ul className="m-0 list-none p-0" data-memo-list>
            {shown.map((n) => (
              <li key={n.id} className="relative not-first:before:absolute not-first:before:inset-x-4 not-first:before:top-0 not-first:before:border-t not-first:before:border-(--line)">
                {n.id === openId && session ? <OpenRow note={n} session={session} /> : <NoteRow note={n} title={n.displayTitle} preview={n.title ? n.preview : ''} />}
              </li>
            ))}
          </ul>
          {CAN_WRITE && dead.length > 0 && !q && (
            <div className="mt-1.5 border-t border-(--line)">
              <Button variant="ghost" aria-expanded={isTrashOpen} onClick={() => setIsTrashOpen((v) => !v)} className="text-muted-foreground h-11 w-full justify-start rounded-none px-4 phone:px-4 text-[12.5px]">
                <Trash2Icon className="size-4" />
                {t('memo.trash', { n: dead.length })}
                <ChevronDownIcon className={cn('ml-auto size-4 transition-transform', isTrashOpen && 'rotate-180')} />
              </Button>
              {isTrashOpen && (
                <ul className="m-0 list-none p-0 pt-2" data-memo-trash>
                  {dead.map((n) => (
                    <li key={n.id} className="px-4 pb-3">
                      <b className="block truncate text-[13.5px] font-semibold">{n.displayTitle || t('memo.untitled')}</b>
                      <small className="text-muted-foreground block pb-1.5 text-xs">{t('memo.trash.when', { when: fmtWhen(n.deletedAt ?? 0, Date.now()) })}</small>
                      <span className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => void restoreNote(n.id)}>
                          {t('memo.trash.restore')}
                        </Button>
                        <Button size="sm" variant="secondary" className="text-(--err)" onClick={() => void purgeNote(n)}>
                          {t('memo.trash.purge')}
                        </Button>
                      </span>
                    </li>
                  ))}
                  <li className="text-muted-foreground px-4 text-xs">{t('memo.trash.hint')}</li>
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </Pane>
  )
}

/** 연 노트는 저장 전이라도 지금 쓰는 글로 보인다 */
function OpenRow({ note, session }: { note: MemoNoteSummary; session: MemoSession }) {
  const s = useSession(session)
  const texts = s.lines.map((l) => memoPlain(l.text).trim()).filter(Boolean)
  const own = s.title.trim()
  return <NoteRow note={note} title={own || (texts[0] ?? '')} preview={own ? (texts[0] ?? '') : (texts[1] ?? '')} isOpen />
}

function NoteRow({ note: n, title, preview, isOpen }: { note: MemoNoteSummary; title: string; preview: string; isOpen?: boolean }) {
  return (
    <Button
      variant="ghost"
      aria-current={isOpen ? 'true' : undefined}
      onClick={() => void openNote(n.id)}
      data-memo-note={n.id}
      className={cn('text-foreground h-auto w-full flex-col items-stretch gap-0.5 rounded-none px-4 phone:px-4 py-2.5 text-left font-normal whitespace-normal', isOpen && 'bg-(--sel) hover:bg-(--sel)')}
    >
      <b className="truncate text-sm leading-[1.35] phone:text-base font-semibold">{title || t('memo.untitled')}</b>
      {preview && <span className="text-muted-foreground truncate text-[12.5px] leading-[1.4] phone:text-sm">{preview}</span>}
      <span className="text-muted-foreground flex flex-wrap items-center gap-1.5 pt-1 text-[11.5px] phone:text-xs">
        {fmtWhen(n.updatedAt, Date.now())}
        {countChips(n.counts).map((c) => (
          <Badge key={c.key} variant={c.tone} className="h-5 px-2 text-[11px]">
            {t(CHIP[c.key], { n: c.n })}
          </Badge>
        ))}
      </span>
    </Button>
  )
}
