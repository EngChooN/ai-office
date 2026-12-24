import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { useNow } from '@/features/status'
import { approvalHeadline } from '@shared/approvalEffect'
import { formatElapsed } from '@shared/dashboard'
import { dayKey } from '@shared/recordLogs'
import { CARD_TTL_MS } from '@shared/secretaryTools'
import { cardShownAt, doneRows, failedStepNo, waitingRows, type ShelfRow } from '@shared/secretaryShelf'
import { changeCount, diffHunks } from '@shared/textDiff'
import type { Approval, SecretaryMessage } from '@shared/types'
import { fmtDate, t } from '@shared/i18n'
import { Avatar } from '../StaffCard'
import { LoadingNote, StateBadge, ToneMark } from '../staffPanel/parts'
import { PhaseBadge, useClosedCards } from './cardView'
import { useSecretary } from './SecretaryChat'
import { SecretaryFace } from './SecretaryFace'

// 비서 화면 오른쪽 카드 모음 (시안 secretary.js side): 탭 '확인 대기 n' / '완료·보관 n' + 아래 '비서가 할 수 있는 일'.
// 폰은 대화 위 접힌 줄 "확인 기다리는 카드 n건"을 누르면 같은 목록이 시트로 열린다

const HISTORY_PAGE = 20
const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

function whenLabel(ts: number, now: number) {
  const time = fmtDate(ts, HM)
  if (dayKey(ts) === dayKey(now)) return t('v2staff.appr.today', { time })
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  if (dayKey(ts) === dayKey(y.getTime())) return t('v2staff.appr.yesterday', { time })
  return fmtDate(ts, { month: 'short', day: 'numeric', ...HM })
}

type History = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; messages: SecretaryMessage[]; hasMore: boolean; total: number; isMore?: boolean }

/** 카드 모음 줄 계산 — 페이지(오른쪽 칸)와 폰 접힌 줄이 같이 쓴다 */
export function useShelf() {
  const { messages } = useSecretary()
  const staff = useOffice((s) => s.staff)
  const closed = useClosedCards((s) => s.ids)
  const now = useNow(30_000)
  const approvals = useMemo(() => new Map<string, Approval>(staff.flatMap((s) => s.approvals.map((a) => [a.id, a] as const))), [staff])
  const waiting = useMemo(() => waitingRows(messages, approvals, now, closed), [messages, approvals, now, closed])
  return { messages, waiting, now, closed }
}

/** 완료·보관 전체 (main 카드 모음) — 카드가 끝날 때마다 첫 쪽을 다시 받는다 */
function useHistory(messages: readonly SecretaryMessage[]) {
  const [history, setHistory] = useState<History>({ state: 'loading' })
  const seq = useRef(0)
  const settledKey = messages
    .filter((m) => m.card && m.card.status !== 'pending' && m.card.status !== 'running')
    .map((m) => `${m.card!.id}:${m.card!.status}`)
    .join(',')
  const load = useCallback(async (beforeId?: number) => {
    const my = ++seq.current
    if (beforeId !== undefined) setHistory((h) => (h.state === 'ready' ? { ...h, isMore: true } : h))
    try {
      const page = await window.office.secretaryCardHistory({ beforeId, limit: HISTORY_PAGE })
      if (my !== seq.current) return
      setHistory((h) => ({ state: 'ready', messages: beforeId !== undefined && h.state === 'ready' ? [...h.messages, ...page.messages] : page.messages, hasMore: page.hasMore, total: page.total }))
    } catch {
      if (my !== seq.current) return
      setHistory((h) => (beforeId !== undefined && h.state === 'ready' ? { ...h, isMore: false } : { state: 'failed' }))
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load, settledKey])
  return { history, load }
}

/** 줄 보조 글 (시안 m) */
function rowMeta(r: ShelfRow, now: number, isDone: boolean, nameOf: (id: string) => string) {
  if (r.kind === 'ask') return `${nameOf(r.approval.staffId)} · ${formatElapsed(now - r.approval.createdAt)}`
  // 카드 머리와 같은 시각 (끝난 카드는 끝난 시각) — 메시지 시각 r.ts는 카드를 제안한 때라 다르다
  if (isDone) return whenLabel(cardShownAt(r.card), now)
  const c = r.card
  const changes = c.kind === 'edit' && c.edit ? t('v2sec.meta.changes', { n: changeCount(diffHunks(c.edit.original, c.edit.revised)) }) : ''
  if (r.phase === 'old') return t('v2sec.meta.recheck')
  if (r.phase === 'err') {
    const no = failedStepNo(c)
    return t('v2sec.meta.resume', { done: Math.max(0, no - 1), total: c.steps.length })
  }
  if (r.phase === 'wait') {
    const left = Math.max(1, Math.ceil((CARD_TTL_MS - (now - c.createdAt)) / 60_000))
    return changes || `${t('v2sec.meta.steps', { n: c.steps.length })} · ${t('v2sec.meta.left', { n: left })}`
  }
  return changes || t('v2sec.meta.steps', { n: c.steps.length })
}

/** 카드 모음 한 줄 (시안 R.row) — 누르면 대화에서 그 카드로 간다 (화면 밖의 옛 카드는 못 간다) */
function ShelfItem({ row, now, isDone, isSelected, canGo, onGo }: { row: ShelfRow; now: number; isDone: boolean; isSelected: boolean; canGo: boolean; onGo: () => void }) {
  const staff = useOffice((s) => s.staff)
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? ''
  const who = row.kind === 'ask' ? staff.find((s) => s.id === row.approval.staffId) : undefined
  const title = row.kind === 'ask' ? (row.approval.questions ? (row.approval.questions[0]?.question ?? '') : approvalHeadline(row.approval)) : row.card.kind === 'edit' && row.card.edit ? row.card.edit.targetLabel : row.card.title
  const kind = row.kind === 'ask' ? t('v2sec.kind.ask') : row.card.kind === 'edit' ? t('v2sec.kind.edit') : t('v2sec.kind.card')
  return (
    <button
      type="button"
      onClick={onGo}
      disabled={!canGo}
      title={canGo ? undefined : t('v2sec.side.notHere')}
      aria-current={isSelected || undefined}
      className={cn('relative flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left not-first:border-t', isSelected ? 'bg-(--sel)' : 'hover:bg-(--fill)', !canGo && 'cursor-default hover:bg-transparent')}
    >
      {who ? <Avatar avatar={who.avatar} name={who.name} teamId={who.teamId} className="size-8 shrink-0" /> : <SecretaryFace className="size-8" />}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">
          <b className="font-semibold">{title}</b>
          <span className="text-muted-foreground"> · {kind}</span>
        </span>
        <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs phone:text-base">
          {row.kind === 'ask' ? <StateBadge tone="wait">{t('v2sec.badge.approvalWait')}</StateBadge> : <PhaseBadge card={row.card} phase={row.phase} />}
          <span className="min-w-0">{rowMeta(row, now, isDone, nameOf)}</span>
        </span>
      </span>
      {canGo && <ChevronRightIcon aria-hidden className="text-muted-foreground mt-1.5 size-4 shrink-0" />}
    </button>
  )
}

/** 확인 대기 탭에 처음 보이는 줄 수 */
const WAIT_SHOWN = 5

/** 카드 모음 판 — 확인 대기 / 완료·보관 탭 */
export function CardShelf({ onGo, selectedId, className, isLoading }: { onGo: (msgId: number) => void; selectedId: number | null; className?: string; isLoading?: boolean }) {
  const { messages, waiting, now, closed } = useShelf()
  const { history, load } = useHistory(messages)
  const [tab, setTab] = useState<'wait' | 'done'>('wait')
  // 확인 대기가 많으면 앞의 몇 줄만 — "확인 대기 모두 보기 n건 ›"로 펼친다
  const [isAllWait, setIsAllWait] = useState(false)
  const done = useMemo(() => doneRows(history.state === 'ready' ? history.messages : null, messages, waiting, now, closed), [history, messages, waiting, now, closed])
  const loaded = new Set(messages.map((m) => m.id))
  const doneN = history.state === 'ready' ? Math.max(history.total, done.length) : done.length
  const isWaitCut = tab === 'wait' && !isAllWait && waiting.length > WAIT_SHOWN
  const rows = tab === 'wait' ? (isWaitCut ? waiting.slice(0, WAIT_SHOWN) : waiting) : done
  const isEmptyAll = waiting.length === 0 && doneN === 0
  return (
    <section aria-label={t('v2sec.side.label')} className={cn('bg-card overflow-hidden rounded-(--r-card) shadow-(--shadow-card)', className)}>
      <div className="p-[13px] pb-0 phone:p-2.5 phone:pb-0">
        <Segmented
          role="tablist"
          aria-label={t('v2sec.side.label')}
          value={tab}
          onValueChange={setTab}
          options={[
            { value: 'wait', label: <>{t('v2sec.side.wait')} <span className="text-muted-foreground font-semibold">{isLoading ? '–' : waiting.length}</span></> },
            { value: 'done', label: <>{t('v2sec.side.done')} <span className="text-muted-foreground font-semibold">{isLoading ? '–' : doneN}</span></> },
          ]}
        />
      </div>
      <div className="mt-3">
        {isLoading ? (
          <div aria-hidden className="flex flex-col">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-3">
                <span className="bg-(--surface-2) size-8 shrink-0 rounded-full" />
                <span className="flex flex-1 flex-col gap-2">
                  <span className="bg-(--surface-2) h-3.5 w-4/5 rounded-md" />
                  <span className="bg-(--surface-2) h-3.5 w-1/2 rounded-md" />
                </span>
              </div>
            ))}
          </div>
        ) : tab === 'done' && history.state === 'loading' && done.length === 0 ? (
          <LoadingNote className="px-4 pb-4">{t('approvalTab.loading')}</LoadingNote>
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground flex items-start gap-1.5 px-4 pb-4 text-[13px] leading-5 phone:text-base phone:leading-6">
            {isEmptyAll ? t('v2sec.side.empty') : tab === 'wait' ? (
              <>
                <ToneMark tone="ok" className="mt-1 text-(--ok)" />
                {t('v2sec.side.emptyWait')}
              </>
            ) : (
              t('v2sec.side.emptyDone')
            )}
          </p>
        ) : (
          <div className="flex flex-col">
            {rows.map((r) => (
              <ShelfItem key={r.kind === 'ask' ? `a:${r.approval.id}` : `c:${r.card.id}`} row={r} now={now} isDone={tab === 'done'} isSelected={selectedId === r.msgId} canGo={loaded.has(r.msgId)} onGo={() => onGo(r.msgId)} />
            ))}
          </div>
        )}
        {isWaitCut && (
          <div className="border-t px-4 py-2">
            <button type="button" onClick={() => setIsAllWait(true)} className="text-primary py-2 text-[13px] font-semibold phone:text-base">
              {`${t('v2sec.side.moreWait', { n: waiting.length })} ›`}
            </button>
          </div>
        )}
        {tab === 'done' && history.state === 'failed' && (
          <div className="flex flex-wrap items-center gap-2 border-t px-4 py-2 text-[13px] phone:text-base">
            <span className="text-muted-foreground">{t('v2sec.side.loadFailed')}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              {t('v2sec.side.retry')}
            </Button>
          </div>
        )}
        {tab === 'done' && history.state === 'ready' && history.hasMore && (
          <div className="border-t px-4 py-2">
            <button type="button" disabled={history.isMore} onClick={() => void load(history.messages.at(-1)?.id)} className="text-primary py-2 text-[13px] font-semibold disabled:opacity-50 phone:text-base">
              {history.isMore ? t('approvalTab.loading') : `${t('v2sec.side.moreDone', { n: history.total, shown: done.length })} ›`}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/** 비서가 할 수 있는 일 카드 (시안 side 아래) */
export function CanHelpCard({ className }: { className?: string }) {
  return (
    <section className={cn('bg-card rounded-(--r-card) p-4 shadow-(--shadow-card)', className)}>
      <h3 className="text-muted-foreground mb-1.5 text-xs leading-[18px] font-semibold phone:text-base">{t('v2sec.canHelp.title')}</h3>
      <ul className="flex flex-col gap-1 text-[13px] leading-5 phone:text-base phone:leading-6">
        {(['v2sec.canHelp.1', 'v2sec.canHelp.2', 'v2sec.canHelp.3'] as const).map((k) => (
          <li key={k}>• {t(k)}</li>
        ))}
      </ul>
    </section>
  )
}
