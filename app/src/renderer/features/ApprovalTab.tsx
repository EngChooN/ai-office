import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRightIcon, FunnelIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FilterSelect } from '@/components/ui/filter-pill'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import { IS_REMOTE_SCREEN } from '@/shell'
import type { Approval, ApprovalHistoryFilter, ApprovalRecord, Staff } from '@shared/types'
import { approvalHeadline } from '@shared/approvalEffect'
import { alwaysApproveOffer } from '@shared/approvalRules'
import { formatElapsed } from '@shared/dashboard'
import { APPROVAL_HISTORY_PAGE_SIZE, groupByDay, mergeNewer, prependRecord, shownResult } from '@shared/approvalHistory'
import { dayKey } from '@shared/recordLogs'
import { fmtDate, t, trOr, type TKey } from '@shared/i18n'
import { QuestionBox } from './QuestionBox'
import { WaitReasonLine } from './WaitReasonLine'
import { ApprovalSummary } from './ApprovalSummary'
import { AlwaysApproveButton } from './AutoApprove'
import { Avatar } from './StaffCard'
import { useNow } from './status'
import { useDecide } from './useDecide'
import { AdvDetails, approvalImpactItems, DoneBox, FailBox, ImpactList, LoadingNote, StateBadge, useDeviceName, type Tone } from './staffPanel/parts'
import { PhoneSearch } from '@/components/ui/phone-search'

const DAY_LABEL: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', weekday: 'short' }
const HM: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false }

/** 날짜 머리 글 (오늘 · 11월 13일 (금) / 어제 · … / 11월 10일 (화), 올해가 아니면 연도도) */
export function dayLabel(ts: number) {
  const now = new Date()
  const date = fmtDate(ts, new Date(ts).getFullYear() === now.getFullYear() ? DAY_LABEL : { ...DAY_LABEL, year: 'numeric' })
  const key = dayKey(ts)
  if (key === dayKey(now.getTime())) return t('staffPanel.log.today', { date })
  if (key === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime())) return t('staffPanel.log.yesterday', { date })
  return date
}

/** 기록 줄 시각: 오늘 10:12 / 어제 18:02 / 11월 30일 09:00 */
function whenLabel(ts: number) {
  const now = new Date()
  const time = fmtDate(ts, HM)
  const key = dayKey(ts)
  if (key === dayKey(now.getTime())) return t('v2staff.appr.today', { time })
  if (key === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime())) return t('v2staff.appr.yesterday', { time })
  return fmtDate(ts, { month: 'short', day: 'numeric', ...HM })
}

const FILTERS: ApprovalHistoryFilter[] = ['all', 'approved', 'rejected', 'answered', 'auto']
type Shown = ReturnType<typeof shownResult>
const RESULT_TONE: Record<Shown, Tone> = { approved: 'ok', auto: 'ok', answered: 'ok', rejected: 'neutral', skipped: 'neutral', canceled: 'neutral' }

type Pane = 'wait' | 'hist'
/** 방금 처리한 결재 — 결재 탭 위 완료 상자 */
type Done = { title: string; at: number; allow: boolean }

/**
 * 직원 패널 '결재' 탭 (시안 staff-panel waiting·done·many): 위 칩 두 개로 '기다리는 결재 n' / '내가 내린 결재'를 바꿔 본다.
 * 승인·반려하면 위에 완료 상자 + 알림, 기다리는 결재가 없으면 기록 쪽으로 넘어간다
 */
export function ApprovalTab({ staff, onSeeResult }: { staff: Staff; onSeeResult?: () => void }) {
  const n = staff.approvals.length
  const [pane, setPane] = useState<Pane>(n > 0 ? 'wait' : 'hist')
  // '내가 내린 결재' 거르기 — 칩은 위 줄 오른쪽 끝에 있고 기록 목록이 이 값으로 거른다
  const [filter, setFilter] = useState<ApprovalHistoryFilter>('all')
  const [done, setDone] = useState<Done | null>(null)
  // 누른 결재 — 카드가 결과를 받기 전에 목록에서 빠져도(스냅샷이 먼저 옴) 완료로 본다
  const pressed = useRef(new Map<string, Omit<Done, 'at'>>())
  const finish = useCallback(
    (id: string) => {
      const p = pressed.current.get(id)
      if (!p) return
      pressed.current.delete(id)
      setDone({ ...p, at: Date.now() })
      showToast({
        title: t(p.allow ? 'v2staff.appr.doneApproved' : 'v2staff.appr.doneRejected'),
        desc: p.allow ? t('v2staff.appr.toastDesc', { title: p.title, name: staff.name }) : p.title,
        actions: p.allow && onSeeResult ? [{ label: t('v2staff.appr.seeResult'), onClick: onSeeResult }] : undefined,
      })
    },
    [staff.name, onSeeResult],
  )
  const pendingKey = staff.approvals.map((a) => a.id).join(',')
  useEffect(() => {
    const now = new Set(pendingKey.split(','))
    for (const id of [...pressed.current.keys()]) if (!now.has(id)) finish(id)
  }, [pendingKey, finish])
  // 기다리는 결재가 다 끝나면 기록으로, 새로 들어오면 기다리는 쪽으로
  const prevN = useRef(n)
  useEffect(() => {
    if (n === 0 && prevN.current > 0) setPane('hist')
    if (n > prevN.current) setPane('wait')
    prevN.current = n
  }, [n])

  // '내가 내린 결재 n' — 전체 건수만 한 줄로 묻는다 (결재가 끝날 때마다 다시). 옛 PC·실패면 숫자 없이
  const [histTotal, setHistTotal] = useState<number | undefined>(undefined)
  useEffect(() => {
    let isLive = true
    window.office
      .approvalHistory(staff.id, { limit: 1 })
      .then((page) => isLive && setHistTotal(page.total))
      .catch(() => isLive && setHistTotal(undefined))
    return () => {
      isLive = false
    }
  }, [staff.id, pendingKey])

  const isHired = staff.kind === 'hired'
  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4">
      {/* 직원 창의 떠 있는 머리 판(--head-h) 자리 — 내용이 판 밑에서 시작해 내리면 판 밑으로 지나간다 (99절) */}
      <div aria-hidden className="h-(--head-h) shrink-0" />
      {/* 넓으면 한 줄 — 기다리는/내린 결재는 왼쪽, 거르기 칩은 오른쪽 끝 (12-09 대표). 좁으면 칩이 다음 줄로.
          막대 줄은 판 아래(--head-h)에 붙어 떠 있고 내리면 내용이 판·막대 밑으로 흐리게 지나간다 — 정보 탭과 같은 .float-bar (99절, 12-11 대표 '대화처럼 떠 있게, 흐림 띠 없이') */}
      {/* 탭 두 줄 금지 (107절, 12-11 대표): 거르기 5개 탭은 같은 줄 오른쪽 팝업 버튼 '종류: 전체 ▾'로. 줄이 400px보다 좁으면 거르기 아이콘만(PC 32 = 안쪽 탭 높이·폰 44 — 최소 폭 직원 창에서도 '내가 내린 결재 829' 옆에 들어가게) — 받은 함 106절과 같은 틀 */}
      <div className="float-bar @container/bar sticky top-(--head-h) z-10 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-3 px-4 py-3">
        <Segmented<Pane>
          size="sm"
          aria-label={t('approvalTab.tab')}
          value={pane}
          onValueChange={setPane}
          options={[
            { value: 'wait', label: t('v2staff.appr.waitChip', { n }) },
            { value: 'hist', label: histTotal !== undefined ? t('v2staff.appr.histChipN', { n: histTotal }) : t('v2staff.appr.histChip') },
          ]}
        />
        {pane === 'hist' && (
          <FilterSelect label={t('inboxv2.kindIs', { name: t(`approvalTab.filter.${filter}`) })} ariaLabel={t('approvalTab.history')} value={filter} onChange={(v) => setFilter(v as ApprovalHistoryFilter)} isOn={filter !== 'all'} icon={<FunnelIcon aria-hidden className="hidden @max-[400px]/bar:block" />} labelClassName="@max-[400px]/bar:hidden" className="@max-[400px]/bar:size-8 @max-[400px]/bar:min-h-8 @max-[400px]/bar:justify-center @max-[400px]/bar:px-0 phone:@max-[400px]/bar:size-11 phone:@max-[400px]/bar:min-h-11">
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {t(`approvalTab.filter.${f}`)}
              </option>
            ))}
          </FilterSelect>
        )}
      </div>
      {done && (
        <div className="px-4 pt-3">
          <DoneBox title={t(done.allow ? 'v2staff.appr.doneApproved' : 'v2staff.appr.doneRejected')}>
            {t(done.allow ? 'v2staff.appr.doneDesc' : 'v2staff.appr.doneRejectedDesc', { title: done.title, time: fmtDate(done.at, HM), name: staff.name })}
          </DoneBox>
        </div>
      )}
      {pane === 'wait' ? (
        n === 0 ? (
          <p className="text-muted-foreground px-4 py-3 text-sm phone:text-base">{t('v2staff.appr.none')}</p>
        ) : (
          <>
            <div className="bg-(--wait-bg) border-t px-4 pt-2 pb-1.5 text-xs leading-[18px] font-bold text-(--wait) phone:text-base phone:leading-6">{t('v2staff.appr.sub', { n })}</div>
            <div className="flex flex-col gap-3 px-4 pt-3">
              {/* 오래된 순 (먼저 온 결재부터) */}
              {[...staff.approvals]
                .sort((a, b) => a.createdAt - b.createdAt)
                .map((a) => (
                  <ApprovalCard
                    key={a.id}
                    approval={a}
                    staff={staff}
                    isHired={isHired}
                    onPress={(allow) => pressed.current.set(a.id, { title: approvalHeadline(a), allow })}
                    onSettled={(ok) => (ok ? finish(a.id) : pressed.current.delete(a.id))}
                  />
                ))}
            </div>
          </>
        )
      ) : (
        <ApprovalHistory staff={staff} pendingKey={pendingKey} filter={filter} />
      )}
    </section>
  )
}

/** 기다리는 결재·질문 카드 하나 (시안 .staff-panel-card: 왼쪽 노란 줄) — 승인·반려는 누르자마자 '처리 중', 결과를 확인한 뒤에 카드를 치운다 */
function ApprovalCard({ approval: a, staff, isHired, onPress, onSettled }: { approval: Approval; staff: Staff; isHired: boolean; onPress: (allow: boolean) => void; onSettled: (ok: boolean) => void }) {
  const { isBusy, isDone, isFailed, decide, last } = useDecide(a.id)
  const now = useNow(30_000)
  const device = useDeviceName()
  useEffect(() => {
    if (isDone) onSettled(true)
    else if (isFailed) onSettled(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 결과가 바뀔 때 한 번
  }, [isDone, isFailed])
  if (isDone) return null
  const press = (allow: boolean) => {
    onPress(allow)
    void decide(allow)
  }
  const offer = isHired ? alwaysApproveOffer(a, IS_REMOTE_SCREEN) : null
  return (
    <article className="bg-(--surface-2) flex flex-col gap-2 rounded-(--r-in) p-3">
      <div className="flex flex-wrap items-center gap-2">
        <StateBadge tone={a.questions ? 'question' : 'wait'}>{t(a.questions ? 'v2staff.appr.badgeQ' : 'v2staff.appr.badgeWait')}</StateBadge>
        <span className="text-muted-foreground text-xs phone:text-base">{t('v2staff.appr.waited', { time: formatElapsed(now - a.createdAt), device })}</span>
      </div>
      {a.requestedBy && <div className="text-muted-foreground text-xs phone:text-base">{t('approval.requestedBy', { name: a.requestedBy })}</div>}
      {a.questions ? (
        <>
          <WaitReasonLine reason={a.waitReason} />
          {/* 질문: 선택지·직접 답하기는 그대로, 버튼 이름은 시안대로. 하던 일 멈추기는 진행 띠의 [멈추기]로 */}
          <QuestionBox approval={a} answerLabel={t('v2staff.appr.answer')} skipLabel={t('v2staff.appr.skip')} hideStop />
        </>
      ) : (
        <>
          <ApprovalSummary approval={a} boxClassName="bg-card" />
          {/* 영향 목록 (시안 R.impact): 파일·밖으로 보내기·설치 */}
          <ImpactList items={approvalImpactItems(a)} />
          {/* 결재 실패 (234): 결재함 inbox:error와 같은 상자 — 누른 쪽·까닭(이미 끝남 / 전하지 못함)·기기 이름 + [다시 시도] */}
          {isFailed && last && (
            <FailBox title={t(last.allow ? 'pending.fail.approveTitle' : 'pending.fail.rejectTitle')}>
              {t(last.failKind === 'stale' ? 'pending.fail.staleDesc' : 'pending.fail.errorDesc', { name: staff.name, device })}
            </FailBox>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={isBusy} onClick={() => press(isFailed && last ? last.allow : true)}>
              {isFailed && last ? t('pending.retry') : t('v2staff.appr.approve')}
            </Button>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => press(false)}>
              {t('v2staff.appr.reject')}
            </Button>
            {isBusy && <span className="text-muted-foreground text-xs phone:text-base">{t('approval.processing')}</span>}
          </div>
          {offer && (
            <AdvDetails note={t('v2staff.appr.autoAdv')}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-[13px] leading-5 phone:text-base phone:leading-6">{t('v2staff.appr.autoDesc', { name: staff.name })}</span>
                <AlwaysApproveButton approval={a} staffName={staff.name} isDisabled={isBusy} />
              </div>
            </AdvDetails>
          )}
        </>
      )}
    </article>
  )
}

type Load = { state: 'loading' } | { state: 'failed'; isOldPc: boolean } | { state: 'ready'; records: readonly ApprovalRecord[]; hasMore: boolean; isMoreLoading?: boolean; total?: number }

/** '내가 내린 결재': (거르기 칩 5개는 위 줄 오른쪽) · 찾기 칸(PC가 찾음 — 옛 PC면 불러온 기록 안에서) · 날짜 묶음 "오늘 · n건" · 이전 기록 더 보기 (n건 중 m건) */
function ApprovalHistory({ staff, pendingKey, filter }: { staff: Staff; pendingKey: string; filter: ApprovalHistoryFilter }) {
  const staffId = staff.id
  const [query, setQuery] = useState('')
  // 글자를 칠 때마다 부르지 않게 잠깐 기다렸다가 PC에 묻는다
  const [asked, setAsked] = useState('')
  useEffect(() => {
    const id = window.setTimeout(() => setAsked(query.trim()), 300)
    return () => window.clearTimeout(id)
  }, [query])
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  // 걸러보기를 빠르게 바꾸면 늦게 온 앞 응답을 버린다
  const seq = useRef(0)

  const fetchPage = useCallback(
    async (beforeId?: number) => {
      const my = ++seq.current
      if (beforeId === undefined) setLoad({ state: 'loading' })
      else setLoad((l) => (l.state === 'ready' ? { ...l, isMoreLoading: true } : l))
      try {
        const page = await window.office.approvalHistory(staffId, { beforeId, limit: APPROVAL_HISTORY_PAGE_SIZE, filter, query: asked || undefined })
        if (my !== seq.current) return
        setLoad((l) => ({ state: 'ready', records: beforeId !== undefined && l.state === 'ready' ? [...l.records, ...page.records] : page.records, hasMore: page.hasMore, total: page.total }))
      } catch (e) {
        if (my !== seq.current) return
        // 휴대폰 화면에서 예전 PC는 이 기능을 모른다
        setLoad({ state: 'failed', isOldPc: (e as { code?: string }).code === 'unknown_method' })
      }
    },
    [staffId, filter, asked],
  )

  useEffect(() => {
    void fetchPage()
  }, [fetchPage])

  // 새로 내린 결재는 다시 부르지 않고 맨 앞에 붙인다
  useEffect(
    () =>
      window.office.onApprovalRecord((rec) => {
        // 찾는 중이면 맞는지 알 수 없어 붙이지 않는다 (찾기를 지우면 다시 받는다)
        if (rec.staffId !== staffId || asked) return
        setLoad((l) => {
          if (l.state !== 'ready') return l
          const records = prependRecord(l.records, rec, filter)
          return { ...l, records, total: l.total !== undefined && records !== l.records ? l.total + 1 : l.total }
        })
      }),
    [staffId, filter, asked],
  )

  // 기다리던 결재가 하나라도 끝나면 첫 쪽을 조용히 다시 받아 새 줄만 앞에 붙인다 — 휴대폰은 결재 기록 알림을 받지 않는다
  const prevPending = useRef(pendingKey)
  useEffect(() => {
    const now = new Set(pendingKey.split(','))
    const isClosed = prevPending.current !== '' && prevPending.current.split(',').some((id) => !now.has(id))
    prevPending.current = pendingKey
    if (!isClosed) return
    const my = seq.current
    void window.office
      .approvalHistory(staffId, { limit: APPROVAL_HISTORY_PAGE_SIZE, filter, query: asked || undefined })
      .then((page) => {
        if (my !== seq.current) return
        setLoad((l) => (l.state === 'ready' ? { ...l, records: mergeNewer(l.records, page.records), total: page.total } : l))
      })
      .catch(() => {})
  }, [pendingKey, staffId, filter, asked])

  // 찾기: PC가 찾아 준다. 옛 PC(전체 건수를 안 줌 = 찾기도 모름)면 불러온 기록 안에서 (쉬운 문장·원래 명령·답)
  const q = query.trim().toLowerCase()
  const shown = useMemo(() => {
    if (load.state !== 'ready') return []
    if (!q || load.total !== undefined) return load.records
    return load.records.filter((r) => [approvalHeadline(r), trOr(r.summaryI18n, r.summary), r.answer ?? ''].some((s) => s.toLowerCase().includes(q)))
  }, [load, q])

  return (
    <div className="flex flex-col">
      {/* 찾기 칸도 위 막대와 같은 B안 유리(.glass-field) — 상점 찾기 칸과 같다 (12-09 대표 '왜 리퀴드가 아니냐') */}
      {/* 폰: 칸 대신 오른쪽 돋보기 유리 버튼, 누르면 펼침 (108절) */}
      <PhoneSearch query={query} onClear={() => setQuery('')} label={t('v2staff.appr.search')} buttonClassName="mx-4 mb-3 self-end">
        <label className="glass-field mx-4 mb-3 flex h-8 items-center gap-2 rounded-(--r-pill) px-3 phone:h-11 phone:px-3.5">
          <SearchIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('v2staff.appr.search')}
            aria-label={t('v2staff.appr.search')}
            className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-[13px] shadow-none focus-visible:ring-0 phone:text-base dark:bg-transparent"
          />
        </label>
      </PhoneSearch>
      {load.state === 'loading' ? (
        <LoadingNote className="px-4 py-3">{t('approvalTab.loading')}</LoadingNote>
      ) : load.state === 'failed' ? (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm phone:text-base">
          <span className="text-muted-foreground">{t(load.isOldPc ? 'approvalTab.oldPc' : 'approvalTab.loadFailed')}</span>
          {!load.isOldPc && (
            <Button size="sm" variant="outline" onClick={() => void fetchPage()}>
              {t('approvalTab.retry')}
            </Button>
          )}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground px-4 py-3 text-sm phone:text-base">{q ? t('v2staff.appr.searchNone') : t(filter === 'all' ? 'approvalTab.empty' : 'approvalTab.emptyFilter')}</p>
      ) : (
        <>
          {groupByDay(shown).map((g) => (
            <div key={g.key} className="flex flex-col">
              <div className="text-muted-foreground bg-(--surface-2) border-t px-4 pt-2 pb-1.5 text-xs leading-[18px] font-bold phone:text-base phone:leading-6">{t('v2staff.appr.day', { day: dayLabel(g.ts), n: g.records.length })}</div>
              {g.records.map((r) => (
                <HistoryRow key={r.id} record={r} staff={staff} />
              ))}
            </div>
          ))}
          {load.hasMore && (
            <div className="border-t px-4 py-2">
              <button type="button" disabled={load.isMoreLoading} onClick={() => void fetchPage(load.records.at(-1)?.id)} className="text-primary py-2 text-[13px] font-semibold disabled:opacity-50 phone:text-base">
                {load.isMoreLoading ? t('approvalTab.loading') : `${load.total !== undefined ? t('v2staff.appr.moreOf', { total: load.total, n: load.records.length }) : t('v2staff.olderMore')} ›`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** 기록 한 줄 (시안 R.row): 얼굴 · 제목 · 종류 / 배지 · "오늘 10:12 · 내가 결정". 누르면 원래 명령이 펼쳐진다 */
function HistoryRow({ record: r, staff }: { record: ApprovalRecord; staff: Staff }) {
  const [isOpen, setIsOpen] = useState(false)
  const result = shownResult(r)
  const command = trOr(r.summaryI18n, r.summary)
  const by = r.result === 'answered' && r.answer ? `“${r.answer}”` : r.actor === 'auto' ? t('v2staff.appr.by.auto') : r.actor === 'rule' ? t('v2staff.appr.by.rule') : r.actor === 'phone' ? t('v2staff.appr.by.phone') : r.actor === 'pc' ? t('v2staff.appr.by.me') : ''
  return (
    <div className="border-t first:border-t-0">
      <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((v) => !v)} className="hover:bg-(--fill) flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left">
        <Avatar avatar={staff.avatar} name={staff.name} teamId={staff.teamId} className="size-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6', !isOpen && 'line-clamp-2')}>
            <b className="font-semibold">{approvalHeadline(r)}</b>
            <span className="text-muted-foreground"> · {t(`v2staff.appr.kind.${result}` as TKey)}</span>
          </span>
          <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs phone:text-base">
            <StateBadge tone={RESULT_TONE[result]}>{t(`v2staff.appr.badge.${result}` as TKey)}</StateBadge>
            <span className="min-w-0 truncate">
              {whenLabel(r.decidedAt)}
              {by && ` · ${by}`}
            </span>
          </span>
        </span>
        <ChevronRightIcon aria-hidden className={cn('text-muted-foreground mt-1.5 size-4 shrink-0 transition-transform', isOpen && 'rotate-90')} />
      </button>
      {isOpen && (
        <div className="mx-4 mb-3 flex flex-col gap-1 pl-11 text-xs phone:text-base">
          <span className="text-muted-foreground">
            {t('v2staff.appr.command')} · {r.toolName}
          </span>
          <pre className="bg-(--surface-2) max-h-40 overflow-auto rounded-lg p-2 font-mono text-[11px] break-all whitespace-pre-wrap">{command}</pre>
        </div>
      )}
    </div>
  )
}
