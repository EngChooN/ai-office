// '일 시키기' 창 (memo.md 3-5): 보낼 글 → 따로따로/한 일로 묶기 → 업무 이름 → 받을 직원 → 안내 한 줄.
// 만들어질 업무는 뒤쪽과 같은 함수(planMemoAssign)로 계산해 보여 준다. 실패하면 창을 닫지 않고 까닭을 보인다.
import { useEffect, useMemo, useState } from 'react'
import { SendIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useDraft } from '@/lib/drafts'
import { useHeld } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { IS_TOUCH } from '@/shell'
import { heldStaffIds } from '@/features/staffView'
import { Face } from '@/features/today/parts'
import { useOffice } from '@/store'
import { t } from '@shared/i18n'
import { friendlyToastText } from '@shared/ipcError'
import { MEMO_LIMITS, memoDisplayTitle, memoPlain, memoSourceLine, type MemoAssignMode, type MemoAssignResult, type MemoLine, type MemoLinkView } from '@shared/memo'
import { roleLabel } from '@shared/roleLabel'
import type { Staff } from '@shared/types'
import { assignPreview, sameSent } from './memoView'
import { useMemoUi } from './memoStore'
import { useIsMemoOffline } from './phoneMemo'
import type { MemoSession } from './session'
import { stateLabel } from './TaskBits'

const LABEL = 'text-muted-foreground m-0 mb-1.5 text-xs font-bold'
/** 고르는 칸 (시안 .how·.who): 고르면 파란 테두리 */
const CHOICE = 'h-auto min-w-0 justify-start rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-left whitespace-normal text-foreground'
const CHOICE_ON = 'bg-(--sel) shadow-[inset_0_0_0_2px_var(--primary)]'
/** 이보다 많으면 직원 찾기 칸 */
const MANY = 8

export function AssignDialog({ session, lineIds, onClose, onDone }: { session: MemoSession; lineIds: string[] | null; onClose(): void; onDone(): void }) {
  const { held, isOpen } = useHeld(lineIds)
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      {held && (
        <DialogContent
          className="flex max-w-[min(480px,calc(100vw-32px))] flex-col gap-4"
          // 손가락 화면: 이름 칸을 먼저 잡으면 글자판이 올라와 직원 고르는 칸을 가린다 — 창만 잡는다
          onOpenAutoFocus={IS_TOUCH ? (e) => (e.preventDefault(), (e.currentTarget as HTMLElement).focus()) : undefined}
        >
          <AssignForm key={held.join()} session={session} lineIds={held} onClose={onClose} onDone={onDone} />
        </DialogContent>
      )}
    </Dialog>
  )
}

function AssignForm({ session, lineIds, onClose, onDone }: { session: MemoSession; lineIds: string[]; onClose(): void; onDone(): void }) {
  const { title: noteTitle, lines, links } = session.getState()
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick && !x.isPractice)))
  const leads = useOffice(useShallow((s) => [...s.teams, ...s.labs].flatMap((x) => (x.leadId ? [x.leadId] : []))))
  const heldItems = useOffice((s) => s.planHold?.items)
  const heldIds = useMemo(() => heldStaffIds(heldItems), [heldItems])
  const [ids, setIds] = useState(lineIds)
  const [mode, setMode] = useState<MemoAssignMode | undefined>()
  const [title, setTitle] = useState<string | null>(null)
  // 받을 직원의 처음 값 = 지난번에 고른 직원 (5절)
  const [last, setLast] = useDraft('memo:staff', '')
  const [who, setWho] = useState(last)
  const [find, setFind] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const isOffline = useIsMemoOffline()

  const name = memoDisplayTitle({ title: noteTitle, lines })
  const p = useMemo(() => assignPreview({ noteTitle: name, lines, lineIds: ids, links, mode }), [name, lines, ids, links, mode])
  const others = useOtherLinks(session.id)
  const same = sameSent(p.drafts, [...links, ...others])
  const target = staff.find((s) => s.id === who && !heldIds.has(s.id))
  const isLead = (id: string) => leads.includes(id)
  const n = p.drafts.length
  const origin = p.sentLines.length ? memoSourceLine(name, lines, lines.indexOf(p.sentLines[0])) : ''
  const ordered = useMemo(() => [...staff].sort((a, b) => Number(b.id === last) - Number(a.id === last)), [staff, last])
  const q = find.trim().toLowerCase()
  const shown = q ? ordered.filter((s) => [s.name, s.role, roleLabel(s.role)].some((x) => x.toLowerCase().includes(q))) : ordered

  const send = async () => {
    if (!target || !n || isSending || isOffline) return
    setIsSending(true)
    setError('')
    try {
      // 화면의 글을 먼저 저장한다 — 뒤쪽은 저장된 글로 업무를 만든다
      if (!(await session.flush())) return setError(t('memo.assign.err.save'))
      const r = await window.office.memoAssign({ noteId: session.id, lineIds: p.sentLines.map((l) => l.id), staffId: target.id, mode: p.mode, baseVersion: session.getState().version, ...(n === 1 && title?.trim() ? { title: title.trim() } : {}) })
      await session.refresh()
      if ('reason' in r) return setError(reasonText(r))
      setLast(target.id)
      if (r.failed.length) {
        // 된 것만 표시가 붙고, 못 만든 줄은 남겨 다시 시킬 수 있게 한다
        setIds(r.failed.flatMap((f) => f.lineIds))
        setTitle(null)
        const why = friendlyToastText(new Error(r.failed[0].message ?? ''), '', 'memo.assign')
        return setError([r.created.length ? t('memo.assign.err.partial', { total: r.total, ok: r.created.length }) : t('memo.assign.err.fail'), why].filter(Boolean).join(' '))
      }
      showToast({ kind: 'ok', title: r.created.length > 1 ? t('memo.assign.doneN', { name: target.name, n: r.created.length }) : t('memo.assign.done', { name: target.name }), taskId: r.created.length === 1 ? r.created[0].taskId : undefined })
      onDone()
    } catch (e) {
      setError([t('memo.assign.err.fail'), friendlyToastText(e, '', 'memo.assign')].filter(Boolean).join(' '))
    } finally {
      setIsSending(false)
    }
  }

  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle>{t('memo.assign')}</DialogTitle>
        <DialogDescription className="sr-only">{t('memo.assign.desc')}</DialogDescription>
      </DialogHeader>
      <section>
        <h3 className={LABEL}>
          {t('memo.assign.text')}
          {origin && <span className="font-semibold"> · {origin}</span>}
        </h3>
        {p.mode === 'each' && n > 1 ? (
          <ol className="m-0 flex max-h-40 list-none flex-col overflow-y-auto rounded-(--r-in) bg-(--surface-2) px-4 py-1" data-memo-drafts>
            {p.drafts.map((d) => (
              <li key={d.lineIds[0]} className="border-(--line) py-2 text-[13.5px] leading-[1.4] not-first:border-t">
                <b className="font-semibold">{d.title}</b>
                {d.alongLineIds?.length || d.lineIds.length > 1 ? <small className="text-muted-foreground block text-xs">{t(p.drafts.some((x) => x.alongLineIds?.length) ? 'memo.assign.withText' : 'memo.assign.withNote')}</small> : null}
              </li>
            ))}
          </ol>
        ) : (
          <div className="max-h-40 overflow-y-auto rounded-(--r-in) bg-(--surface-2) px-4 py-2.5" data-memo-drafts>
            {n ? p.sentLines.map((l) => <PreviewLine key={l.id} line={l} />) : <p className="text-muted-foreground m-0 text-[13px]">{t('memo.assign.none')}</p>}
          </div>
        )}
      </section>
      {p.canSplit && (
        <section>
          <h3 className={LABEL}>{t('memo.assign.how')}</h3>
          <div role="radiogroup" aria-label={t('memo.assign.how')} className="grid grid-cols-2 gap-2">
            {(['each', 'bundle'] as const).map((m) => (
              <Button key={m} variant="ghost" role="radio" aria-checked={p.mode === m} onClick={() => setMode(m)} className={cn(CHOICE, 'flex-col items-start gap-0.5', p.mode === m && CHOICE_ON)}>
                <span>{t(m === 'each' ? 'memo.assign.each' : 'memo.assign.bundle')}</span>
                <small className="text-muted-foreground text-xs font-normal">{t(m === 'each' ? 'memo.assign.eachDesc' : 'memo.assign.bundleDesc')}</small>
              </Button>
            ))}
          </div>
        </section>
      )}
      {n === 1 && (
        <label className="block">
          <span className={cn(LABEL, 'block')}>{t('memo.assign.name')}</span>
          <Input value={title ?? p.drafts[0].title} maxLength={MEMO_LIMITS.taskTitleChars} onChange={(e) => setTitle(e.target.value)} />
        </label>
      )}
      <section>
        <h3 className={LABEL}>{t('memo.assign.who')}</h3>
        {staff.length > MANY && <Input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('memo.assign.find')} aria-label={t('memo.assign.find')} className="mb-2 h-9" />}
        <div role="radiogroup" aria-label={t('memo.assign.who')} className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto" data-memo-who>
          {shown.map((s) => {
            const isHeld = heldIds.has(s.id)
            return (
              <Button key={s.id} variant="ghost" role="radio" aria-checked={target?.id === s.id} disabled={isHeld} onClick={() => setWho(s.id)} className={cn(CHOICE, 'gap-2.5', target?.id === s.id && CHOICE_ON, isHeld && 'opacity-50')}>
                <Face staff={s} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[13px]">{s.name}</span>
                    {isLead(s.id) && <Badge variant="info" className="h-[18px] px-1.5 text-[10.5px]">{t('memo.assign.lead')}</Badge>}
                  </span>
                  <small className="text-muted-foreground block truncate text-[11.5px] font-normal">{isHeld ? t('memo.assign.held') : roleLabel(s.role)}</small>
                </span>
              </Button>
            )
          })}
        </div>
        {!staff.length && <p className="text-muted-foreground m-0 text-[13px]">{t('memo.assign.noStaff')}</p>}
        {staff.length > 0 && !shown.length && <p className="text-muted-foreground m-0 text-[13px]">{t('memo.assign.noFind')}</p>}
      </section>
      <div className="flex flex-col gap-2 text-[12.5px] leading-[1.55]">
        {same && !error && (
          <p className="m-0 rounded-(--r-in) bg-(--wait-bg) px-4 py-2.5 font-semibold text-(--wait)">{t('memo.assign.same', { state: same.status.state ? stateLabel(same.status.state) : '', name: same.staffName ?? '-' })}</p>
        )}
        {error ? (
          <p role="alert" className="m-0 rounded-(--r-in) bg-(--err-bg) px-4 py-2.5 font-semibold text-(--err)">
            {error}
          </p>
        ) : (
          <p className="text-muted-foreground m-0 rounded-(--r-in) bg-(--surface-2) px-4 py-2.5" data-memo-guide>
            {isOffline ? t('memo.offline.assign') : [target && n > 0 ? guideOf(target, isLead(target.id), n) : t('memo.assign.pickWho'), p.dropped ? t('memo.assign.dropped', { n: p.dropped }) : ''].filter(Boolean).join(' ')}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button disabled={!target || !n || isSending || isOffline} onClick={() => void send()} data-memo-submit>
          <SendIcon className="size-4" />
          {n > 1 ? t('memo.assign.goN', { n }) : t('memo.send')}
        </Button>
      </DialogFooter>
    </>
  )
}

function guideOf(s: Staff, isLead: boolean, n: number): string {
  if (isLead) return n > 1 ? t('memo.assign.guide.leadN', { n }) : t('memo.assign.guide.lead', { name: s.name })
  if (s.status === 'working' || s.status === 'waiting') return t('memo.assign.guide.busy', { name: s.name })
  return n > 1 ? t('memo.assign.guide.staffN', { name: s.name }) : t('memo.assign.guide.staff', { name: s.name })
}

function reasonText(r: Extract<MemoAssignResult, { reason: string }>): string {
  switch (r.reason) {
    case 'conflict':
      return t('memo.assign.err.conflict')
    case 'noStaff':
    case 'practice':
      return t('memo.assign.err.noStaff')
    case 'tooMany':
      return t('memo.assign.err.tooMany', { n: MEMO_LIMITS.assignLines })
    case 'noNote':
      return t('memo.gone')
    default:
      return t('memo.assign.none')
  }
}

/** 다른 노트에서 시킨 안 끝난 일 — 같은 글을 이미 시켰는지 견준다 (3-8, 막지는 않는다) */
function useOtherLinks(noteId: string): MemoLinkView[] {
  const [links, setLinks] = useState<MemoLinkView[]>([])
  useEffect(() => {
    let isOff = false
    const open = useMemoUi.getState().notes.filter((x) => x.id !== noteId && x.counts.open > 0)
    void Promise.all(open.map((x) => window.office.memoGet(x.id).catch(() => null))).then((all) => !isOff && setLinks(all.flatMap((d) => d?.links ?? [])))
    return () => {
      isOff = true
    }
  }, [noteId])
  return links
}

/** 보낼 글 한 줄 — 노트에 쓴 모양 그대로 */
function PreviewLine({ line: l }: { line: MemoLine }) {
  const mark = l.kind === 'list' ? (l.ordered ? '1.' : '•') : ''
  return (
    <div className={cn('flex gap-2 py-0.5 text-[13px] leading-[1.5]', l.indent && 'pl-5', l.kind === 'heading' && 'font-bold')}>
      {l.kind === 'todo' && <span aria-hidden className="mt-1 size-3 shrink-0 rounded-[4px] shadow-[inset_0_0_0_1.5px_var(--text-2)]" />}
      {mark && <span aria-hidden className="text-muted-foreground shrink-0">{mark}</span>}
      <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{memoPlain(l.text)}</span>
    </div>
  )
}
