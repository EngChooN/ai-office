// 노트 목록 (memo.md 3-1): 찾기 · 최근에 고친 순 · 시킨 일 요약 · 맨 아래 지운 메모
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { fmtWhen, LoadingNote, Pane } from '@/features/today/parts'
import { t, type TKey } from '@shared/i18n'
import { memoPlain, type MemoNoteSummary } from '@shared/memo'
import { countChips } from './memoView'
import { deadNotes, liveNotes, loadNotes, openNote, purgeNote, restoreNote, useMemoUi } from './memoStore'
import { CAN_WRITE } from './phoneMemo'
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
      <div className="relative mx-3.5 mt-3.5 mb-1.5 shrink-0">
        <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('memo.search')} aria-label={t('memo.search')} className="h-[38px] pl-9 phone:h-11" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3 phone:pb-[calc(var(--phone-foot,0px)+12px)]">
        {load === 'loading' && (
          <div className="p-4">
            <LoadingNote text={t('memo.loading')} />
          </div>
        )}
        {load === 'error' && (
          <div role="alert" className="flex flex-col items-center gap-2 px-4 py-6 text-center text-[13px] text-muted-foreground">
            {t('memo.loadFail')}
            <Button size="sm" variant="secondary" onClick={() => (useMemoUi.setState({ load: 'loading' }), void loadNotes())}>
              {t('memo.retry')}
            </Button>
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
        {!CAN_WRITE && load === 'ok' && !q && <p className="text-muted-foreground m-0 px-4 pb-2 text-[13px] leading-[1.5]">{t('memo.readOnly')}</p>}
        <ul className="m-0 list-none p-0" data-memo-list>
          {shown.map((n) => (
            <li key={n.id} className="relative not-first:before:absolute not-first:before:inset-x-4 not-first:before:top-0 not-first:before:border-t not-first:before:border-(--line)">
              {n.id === openId && session ? <OpenRow note={n} session={session} /> : <NoteRow note={n} title={n.displayTitle} preview={n.title ? n.preview : ''} />}
            </li>
          ))}
        </ul>
        {CAN_WRITE && dead.length > 0 && !q && (
          <div className="mt-1.5 border-t border-(--line)">
            <Button variant="ghost" aria-expanded={isTrashOpen} onClick={() => setIsTrashOpen((v) => !v)} className="text-muted-foreground h-11 w-full justify-start rounded-none px-4 text-[12.5px]">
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
      className={cn('text-foreground h-auto w-full flex-col items-stretch gap-0.5 rounded-none px-4 py-2.5 text-left font-normal whitespace-normal', isOpen && 'bg-(--sel) hover:bg-(--sel)')}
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
