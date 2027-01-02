// '일 시키기' 창 (memo.md 3-5): 보낼 글 → 따로따로/한 일로 묶기 → 업무 이름 → 직원에게/단체방에 → 받을 직원·방 → 안내 한 줄.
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
import { useChatGroups } from '@/features/chatRoomHooks'
import { heldStaffIds } from '@/features/staffView'
import { Face } from '@/features/today/parts'
import { useOffice } from '@/store'
import { t, type TKey } from '@shared/i18n'
import { friendlyToastText } from '@shared/ipcError'
import { MEMO_LIMITS, memoDisplayTitle, memoPlain, memoSourceLine, type MemoAssignMode, type MemoAssignResult, type MemoLine, type MemoLinkView } from '@shared/memo'
import { roleLabel } from '@shared/roleLabel'
import type { Staff } from '@shared/types'
import { assignRooms, memoRoomTitle, type AssignRoom } from './memoRooms'
import { assignPreview, bodyOf, sameSent } from './memoView'
import { RefineBar } from '@/features/work/RefineBar'
import { useMemoUi } from './memoStore'
import { useIsMemoOffline } from './phoneMemo'
import type { MemoSession } from './session'
import { stateLabel } from './TaskBits'

const LABEL = 'text-muted-foreground m-0 mb-1.5 text-xs font-bold'
/** 고르는 칸 (시안 .how·.who): 고르면 파란 테두리 */
const CHOICE = 'h-auto min-w-0 justify-start rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-left whitespace-normal text-foreground'
const CHOICE_ON = 'bg-(--sel) hover:bg-(--sel) active:bg-(--sel) shadow-[inset_0_0_0_2px_var(--primary)]'
const EMPTY = 'text-muted-foreground m-0 text-[13px]'
/** 이보다 많으면 찾기 칸 */
const MANY = 8

type Side = 'staff' | 'room'
const KIND: Record<AssignRoom['kind'], TKey> = { team: 'memo.assign.room.kind.team', lab: 'memo.assign.room.kind.lab', group: 'memo.assign.room.kind.group' }

export function AssignDialog({ session, lineIds, onClose, onDone }: { session: MemoSession; lineIds: string[] | null; onClose(): void; onDone(): void }) {
  const { held, isOpen } = useHeld(lineIds)
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()} win={{ w: 600 }}>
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
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useChatGroups()
  const leads = useMemo(() => new Set([...teams, ...labs].map((x) => x.leadId)), [teams, labs])
  const heldItems = useOffice((s) => s.planHold?.items)
  const heldIds = useMemo(() => heldStaffIds(heldItems), [heldItems])
  const [ids, setIds] = useState(lineIds)
  const [mode, setMode] = useState<MemoAssignMode | undefined>()
  const [title, setTitle] = useState<string | null>(null)
  // 처음 값 = 지난번에 시킨 쪽과 대상 (3-5 ②). 쪽마다 고른 것을 따로 들고 있고, 시키기가 된 뒤에만 기억한다
  const [lastSide, setLastSide] = useDraft<Side>('memo:side', 'staff')
  const [last, setLast] = useDraft('memo:staff', '')
  const [lastRoom, setLastRoom] = useDraft('memo:room', '')
  const [side, setSide] = useState<Side>(lastSide)
  const [who, setWho] = useState(last)
  const [roomId, setRoomId] = useState(lastRoom)
  const [find, setFind] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const isOffline = useIsMemoOffline()
  // 4번 다듬기: [이걸로 바꾸기]로 고른 글 — 업무 한 장일 때만, 그때 보낼 글(basis)이 그대로일 때만 쓴다 (메모 원문은 안 바뀐다)
  const [refined, setRefined] = useState<{ basis: string; text: string } | null>(null)

  const name = memoDisplayTitle({ title: noteTitle, lines })
  const p = useMemo(() => assignPreview({ noteTitle: name, lines, lineIds: ids, links, mode }), [name, lines, ids, links, mode])
  const others = useOtherLinks(session.id)
  const same = sameSent(p.drafts, [...links, ...others])
  const toRoom = side === 'room'
  const rooms = useMemo(() => assignRooms({ teams, labs, groups, staff, heldIds, last: lastRoom }), [teams, labs, groups, staff, heldIds, lastRoom])
  const room = rooms.find((r) => r.room === roomId && !r.blocked)
  const person = staff.find((s) => s.id === who && !heldIds.has(s.id))
  /** 일을 받을 사람 — 단체방이면 그 방의 리더 */
  const target = toRoom ? room?.lead : person
  const n = p.drafts.length
  const sendBody = n === 1 ? bodyOf(p.drafts[0].detail) : ''
  const refinedNow = refined && n === 1 && refined.basis === sendBody ? refined.text : null
  const origin = p.sentLines.length ? memoSourceLine(name, lines, lines.indexOf(p.sentLines[0])) : ''
  const ordered = useMemo(() => [...staff].sort((a, b) => Number(b.id === last) - Number(a.id === last)), [staff, last])
  // 찾기 칸이 없을 만큼 적으면 남은 찾기 글자는 무시한다
  const canFind = (toRoom ? rooms : staff).length > MANY
  const q = canFind ? find.trim().toLowerCase() : ''
  const shown = q ? ordered.filter((s) => [s.name, s.role, roleLabel(s.role)].some((x) => x.toLowerCase().includes(q))) : ordered
  const shownRooms = q ? rooms.filter((r) => [r.title, r.lead?.name ?? ''].some((x) => x.toLowerCase().includes(q))) : rooms
  /** 고르기 — 보내는 동안은 바꾸지 않는다 (앞에서 고른 곳의 결과가 새로 고른 곳의 것처럼 보이지 않게) */
  const pick = (set: () => void) => {
    if (isSending) return
    set()
    setError('')
  }
  const guide = !target ? (toRoom ? (rooms.length ? t('memo.assign.pickRoom') : '') : t('memo.assign.pickWho')) : !n ? '' : toRoom && room ? roomGuideOf(room, target, n) : guideOf(target, leads.has(target.id), n)
  const notice = isOffline ? t('memo.offline.assign') : [guide, p.dropped ? t('memo.assign.dropped', { n: p.dropped }) : ''].filter(Boolean).join(' ')

  const send = async () => {
    if (!target || !n || isSending || isOffline) return
    setIsSending(true)
    setError('')
    try {
      // 화면의 글을 먼저 저장한다 — 뒤쪽은 저장된 글로 업무를 만든다
      if (!(await session.flush())) return setError(t('memo.assign.err.save'))
      const r = await window.office.memoAssign({ noteId: session.id, lineIds: p.sentLines.map((l) => l.id), staffId: target.id, ...(toRoom && room ? { room: room.room } : {}), mode: p.mode, baseVersion: session.getState().version, ...(n === 1 && title?.trim() ? { title: title.trim() } : {}), ...(refinedNow ? { detail: refinedNow } : {}) })
      await session.refresh()
      if ('reason' in r) return setError(reasonText(r))
      if (r.created.length) {
        setLastSide(side)
        if (toRoom) setLastRoom(roomId)
        else setLast(target.id)
      }
      if (r.failed.length) {
        // 된 것만 표시가 붙고, 못 만든 줄은 남겨 다시 시킬 수 있게 한다
        setIds(r.failed.flatMap((f) => f.lineIds))
        setTitle(null)
        const why = friendlyToastText(new Error(r.failed[0].message ?? ''), '', 'memo.assign')
        return setError([r.created.length ? t('memo.assign.err.partial', { total: r.total, ok: r.created.length }) : t('memo.assign.err.fail'), why].filter(Boolean).join(' '))
      }
      // 실제로 받은 리더와 방으로 알린다 — 누르는 사이 리더가 바뀌었을 수 있다 (to가 없는 예전 PC 앱은 방을 모르고 리더에게 바로 시킨다)
      const to = r.to as typeof r.to | undefined
      const sent = { name: to?.staffName ?? target.name, n: r.created.length, room: memoRoomTitle(to?.room, to?.roomName) }
      const done = toRoom && sent.room ? (sent.n > 1 ? t('memo.assign.doneRoomN', sent) : t('memo.assign.doneRoom', sent)) : sent.n > 1 ? t('memo.assign.doneN', sent) : t('memo.assign.done', sent)
      showToast({ kind: 'ok', title: done, taskId: r.created.length === 1 ? r.created[0].taskId : undefined })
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
        ) : refinedNow ? (
          // 다듬은 글로 보낼 때: 그 글을 보이고 원문으로 되돌릴 수 있게 (메모 원문은 그대로)
          <div className="flex flex-col gap-1.5">
            <div className="selectable max-h-40 overflow-y-auto rounded-(--r-in) bg-(--surface-2) px-4 py-2.5 text-[13px] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]" data-memo-drafts>
              {refinedNow}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-muted-foreground text-sm">{t('refine.sendingRefined')}</span>
              <Button variant="ghost" onClick={() => setRefined(null)} disabled={isSending}>
                {t('refine.undo')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="max-h-40 overflow-y-auto rounded-(--r-in) bg-(--surface-2) px-4 py-2.5" data-memo-drafts>
            {n ? p.sentLines.map((l) => <PreviewLine key={l.id} line={l} />) : <p className="text-muted-foreground m-0 text-[13px]">{t('memo.assign.none')}</p>}
          </div>
        )}
      </section>
      <RefineBar
        text={refinedNow ?? sendBody}
        purpose="memo"
        isMemo
        onApply={(v) => setRefined({ basis: sendBody, text: v })}
        startLabel={n > 1 ? t('memo.assign.goN', { n }) : t('memo.send')}
        lockReason={n > 1 ? t('refine.lockMany', { bundle: t('memo.assign.bundle') }) : undefined}
      />
      {p.canSplit && (
        <section>
          <h3 className={LABEL}>{t('memo.assign.how')}</h3>
          <TwoWay<MemoAssignMode>
            label={t('memo.assign.how')}
            value={p.mode}
            onPick={(v) => pick(() => setMode(v))}
            options={[
              { value: 'each', title: t('memo.assign.each'), desc: t('memo.assign.eachDesc') },
              { value: 'bundle', title: t('memo.assign.bundle'), desc: t('memo.assign.bundleDesc') },
            ]}
          />
        </section>
      )}
      {n === 1 && (
        <label className="block">
          <span className={cn(LABEL, 'block')}>{t('memo.assign.name')}</span>
          <Input value={title ?? p.drafts[0].title} maxLength={MEMO_LIMITS.taskTitleChars} onChange={(e) => setTitle(e.target.value)} />
        </label>
      )}
      <section>
        <h3 className={LABEL}>{t('memo.assign.to')}</h3>
        <TwoWay<Side>
          label={t('memo.assign.to')}
          value={side}
          onPick={(v) => pick(() => (setSide(v), setFind('')))}
          options={[
            { value: 'staff', title: t('memo.assign.to.staff'), desc: t('memo.assign.to.staffDesc') },
            { value: 'room', title: t('memo.assign.to.room'), desc: t('memo.assign.to.roomDesc') },
          ]}
        />
        <div className="mt-3">
          {canFind && <FindInput value={find} onChange={setFind} label={t(toRoom ? 'memo.assign.room.find' : 'memo.assign.find')} />}
          {toRoom ? (
            <>
              {shownRooms.length > 0 && (
                <div role="radiogroup" aria-label={t('memo.assign.to.room')} className="flex max-h-48 flex-col gap-2 overflow-y-auto" data-memo-rooms>
                  {shownRooms.map((r) => (
                    <RoomRow key={r.room} room={r} isOn={room?.room === r.room} onPick={() => pick(() => setRoomId(r.room))} />
                  ))}
                </div>
              )}
              {!shownRooms.length && <p className={EMPTY}>{t(rooms.length ? 'memo.assign.room.noFind' : 'memo.assign.room.none')}</p>}
            </>
          ) : (
            <>
            <div role="radiogroup" aria-label={t('memo.assign.who')} className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto" data-memo-who>
              {shown.map((s) => {
                const isHeld = heldIds.has(s.id)
                return (
                  <Button key={s.id} variant="ghost" role="radio" aria-checked={person?.id === s.id} disabled={isHeld} onClick={() => pick(() => setWho(s.id))} className={cn(CHOICE, 'gap-2.5', person?.id === s.id && CHOICE_ON, isHeld && 'opacity-50')}>
                    <Face staff={s} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px]">{s.name}</span>
                        {leads.has(s.id) && <Badge variant="info" className="h-[18px] px-1.5 text-[10.5px]">{t('memo.assign.lead')}</Badge>}
                      </span>
                      <small className="text-muted-foreground block truncate text-[11.5px] font-normal">{isHeld ? t('memo.assign.held') : roleLabel(s.role)}</small>
                    </span>
                  </Button>
                )
              })}
            </div>
              {!staff.length && <p className={EMPTY}>{t('memo.assign.noStaff')}</p>}
              {staff.length > 0 && !shown.length && <p className={EMPTY}>{t('memo.assign.noFind')}</p>}
            </>
          )}
        </div>
      </section>
      <div className="flex flex-col gap-2 text-[12.5px] leading-[1.55] empty:hidden">
        {same && !error && (
          <p className="m-0 rounded-(--r-in) bg-(--wait-bg) px-4 py-2.5 font-semibold text-(--wait)">{t('memo.assign.same', { state: same.status.state ? stateLabel(same.status.state) : '', name: same.staffName ?? '-' })}</p>
        )}
        {error ? (
          <p role="alert" className="m-0 rounded-(--r-in) bg-(--err-bg) px-4 py-2.5 font-semibold text-(--err)">
            {error}
          </p>
        ) : notice ? (
          <p className="text-muted-foreground m-0 rounded-(--r-in) bg-(--surface-2) px-4 py-2.5 [overflow-wrap:anywhere]" data-memo-guide>
            {notice}
          </p>
        ) : null}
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

/** 두 칸 고르기: 제목 + 작은 설명 한 줄 */
function TwoWay<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { value: T; title: string; desc: string }[]; onPick(v: T): void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <Button key={o.value} variant="ghost" role="radio" aria-checked={value === o.value} onClick={() => onPick(o.value)} className={cn(CHOICE, 'flex-col items-start gap-0.5', value === o.value && CHOICE_ON)}>
          <span>{o.title}</span>
          <small className="text-muted-foreground text-xs font-normal">{o.desc}</small>
        </Button>
      ))}
    </div>
  )
}

function FindInput({ value, onChange, label }: { value: string; onChange(v: string): void; label: string }) {
  return <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} className="mb-2 h-9" />
}

/** 방 한 줄: 방 제목 + 종류 꼬리표, 아래에 받을 리더나 못 고르는 까닭. 못 고르는 방은 이름만 흐리고 까닭은 읽히게 둔다 */
function RoomRow({ room: r, isOn, onPick }: { room: AssignRoom; isOn: boolean; onPick(): void }) {
  let sub = t('memo.assign.room.noLead')
  if (r.lead) sub = t(r.blocked ? 'memo.assign.room.leadHeld' : 'memo.assign.room.lead', { name: r.lead.name })
  return (
    <Button variant="ghost" role="radio" aria-checked={isOn} disabled={Boolean(r.blocked)} title={r.title} onClick={onPick} className={cn(CHOICE, 'min-h-14 flex-col items-stretch justify-center gap-0.5 disabled:bg-(--surface-2)', isOn && CHOICE_ON)}>
      <span className="flex items-start gap-1.5">
        {/* 못 고르는 줄은 눌러서 전체 이름을 볼 수 없으니 줄을 바꿔 다 보인다 */}
        <span className={cn('min-w-0 flex-1 text-[13px] leading-5', r.blocked ? '[overflow-wrap:anywhere]' : 'truncate')}>{r.title}</span>
        <Badge variant={isOn ? 'info' : 'neutral'} className="h-[18px] shrink-0 bg-(--surface) px-1.5 text-[11px]">{t(KIND[r.kind])}</Badge>
      </span>
      <small className="text-muted-foreground text-xs leading-[18px] font-normal [overflow-wrap:anywhere]">{sub}</small>
    </Button>
  )
}

const isBusy = (s: Staff) => s.status === 'working' || s.status === 'waiting'

function roomGuideOf(r: AssignRoom, lead: Staff, n: number): string {
  const x = { name: lead.name, room: r.title, n }
  if (n > 1) return t('memo.assign.guide.roomN', x)
  return isBusy(lead) ? t('memo.assign.guide.roomBusy', x) : t('memo.assign.guide.room', x)
}

function guideOf(s: Staff, isLead: boolean, n: number): string {
  if (isLead) return n > 1 ? t('memo.assign.guide.leadN', { n }) : t('memo.assign.guide.lead', { name: s.name })
  if (isBusy(s)) return t('memo.assign.guide.busy', { name: s.name })
  return n > 1 ? t('memo.assign.guide.staffN', { name: s.name }) : t('memo.assign.guide.staff', { name: s.name })
}

function reasonText(r: Extract<MemoAssignResult, { reason: string }>): string {
  switch (r.reason) {
    case 'conflict':
      return t('memo.assign.err.conflict')
    case 'noStaff':
    case 'practice':
      return t('memo.assign.err.noStaff')
    case 'noRoom':
    case 'noLeader':
    case 'practiceRoom':
    case 'leaderOverBudget':
      return t('memo.assign.err.noRoom')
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
