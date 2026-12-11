// 하루 기록 (시안 docs/design-refresh/renewal/report/a/report.js): 날짜 줄 → 요약 4칸(누르면 그 종류만) → 직원별 묶음 목록 + 고른 기록 상세 + (넓은 PC) 오늘 보고서 칸.
// 폰: 목록 한 칸, 줄을 누르면 기록 상세 화면 / 좁은 창: 목록 42% + 상세 / PC: 목록 320 + 상세 (+ 넓으면 보고서 240)
// 상황: loading(윤곽) · empty(새 업무 + 기록 있는 날 보기) · progress(이어서 붙는 중 띠·▶ 진행 중 줄) · done(복사 알림) · error(실패 상자 + 알림) · long(더 보기·원문 복사) · many(3건씩·시간순 50건씩)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, ChevronRightIcon, CopyIcon, FilterIcon, PlusIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { copyText } from '@/lib/copyText'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { StatusMark } from '@/components/status-mark'
import { useOffice } from '@/store'
import type { LogEntry, Staff } from '@shared/types'
import { fmtDate, fmtNumber, t, trOr } from '@shared/i18n'
import { appendLive, filterDay, groupByStaff, oneLine, RECORD_FILTERS, shiftDay, startOfDay, summarizeDay, type DaySummary, type RecordFilter } from '@shared/recordDay'
import { countsAsStaff } from '@shared/quickChat'
import { isShownWorking } from '@shared/delegation'
import { Banner, DetailHint, EmptyCard, Face, hhmm, LoadingNote, MoreLink, Pane, PaneNote, PaneTabs, SectionHead, SkDetail, SkRows, SplitLayout } from './today/parts'
import { DateBar, LogLine, StatCard, StatSkeleton, lineKindOf, logLineText, runFor, runText } from './report/parts'
import { ReportDetail, RunDetail } from './report/ReportDetail'

/** 한 묶음에 처음 보이는 줄 수 */
const GROUP_PREVIEW = 3
/** 시간순은 이만큼씩 */
const TIME_PAGE = 50
/** 이보다 많으면 '직원별 3건씩 · 시간순은 50건씩' 안내 */
const MANY = 30

type Status = 'loading' | 'ready' | 'error'
type Sel = { kind: 'log'; id: number } | { kind: 'run'; staffId: string }

const toDateInput = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const shortDate = (ms: number) => fmtDate(ms, { month: 'long', day: 'numeric' })

/** 지금 일하는 직원 (하루 기록의 '▶ 진행 중' 줄) */
const isRunning = (s: Staff) => isShownWorking(s) && s.kind === 'hired'

export function ReportPage() {
  const staff = useOffice((s) => s.staff)
  const liveLogs = useOffice((s) => s.liveLogs)
  const setView = useOffice((s) => s.setView)
  const openNewTask = useOffice((s) => s.openNewTask)
  const [dayStart, setDayStart] = useState(() => startOfDay(Date.now()))
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const [filter, setFilter] = useState<RecordFilter>('all')
  const [staffId, setStaffId] = useState<string | null>(null)
  const [isByTime, setIsByTime] = useState(false)
  const [timeLimit, setTimeLimit] = useState(TIME_PAGE)
  const [sel, setSel] = useState<Sel | null>(null)
  const [isPhoneOpen, setIsPhoneOpen] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  /** 화면을 연 뒤 이어서 붙은 기록 — 옅은 파랑으로 보이고 띠에 'n건' */
  const [newIds, setNewIds] = useState<Set<number>>(() => new Set())
  /** 빈 날: 가장 가까운 기록 있는 날 (없으면 null) */
  const [nearDay, setNearDay] = useState<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const nextDay = shiftDay(dayStart, 1)
  const today = startOfDay(Date.now())
  const isToday = dayStart === today

  // 날짜를 빠르게 넘기면 늦게 온 앞 응답을 버린다
  const loadSeq = useRef(0)
  const load = useCallback(() => {
    const my = ++loadSeq.current
    setStatus('loading')
    setLogs([])
    setNewIds(new Set())
    setNearDay(null)
    window.office.timeline(dayStart, nextDay).then(
      (got) => {
        if (my !== loadSeq.current) return
        // 받는 사이 들어온 새 기록도 놓치지 않게 붙인다
        setLogs(appendLive(got, useOffice.getState().liveLogs, dayStart, nextDay))
        setStatus('ready')
      },
      () => {
        if (my !== loadSeq.current) return
        setStatus('error')
        showToast({ kind: 'err', title: t('v3report.error.toast'), desc: t('v3report.error.toastDesc', { date: shortDate(dayStart) }), actions: [{ label: t('v3report.retry'), onClick: () => load() }] })
      },
    )
  }, [dayStart, nextDay])
  useEffect(load, [load])

  // 새 기록은 다시 읽지 않고 이날 것만 뒤에 붙인다 (liveLogs는 500개로 잘리므로 길이 대신 마지막 기록을 본다)
  const lastLiveId = liveLogs.at(-1)?.id
  useEffect(() => {
    if (lastLiveId === undefined || status !== 'ready') return
    // 방금 붙은 줄(도구 사용 제외)은 옅은 파랑 + 띠의 'n건'
    const added = appendLive(logs, useOffice.getState().liveLogs, dayStart, nextDay).slice(logs.length)
    if (added.length === 0) return
    setLogs((cur) => appendLive(cur, useOffice.getState().liveLogs, dayStart, nextDay))
    const shownIds = added.filter((l) => l.type !== 'tool').map((l) => l.id)
    if (shownIds.length) setNewIds((s) => new Set([...s, ...shownIds]))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- logs는 붙일 것을 셀 때만 읽는다
  }, [lastLiveId, dayStart, nextDay, status])

  const running = useMemo(() => (isToday ? staff.filter(isRunning) : []), [staff, isToday])
  const isEmpty = status === 'ready' && logs.length === 0 && running.length === 0

  // 빈 날: 가장 가까운 기록 있는 날 (앞쪽 먼저, 없으면 뒤쪽)
  useEffect(() => {
    if (!isEmpty) return
    let isLive = true
    void (async () => {
      const before = await window.office.nearestRecordDay(dayStart, 'before').catch(() => null)
      const day = before ?? (await window.office.nearestRecordDay(dayStart, 'after').catch(() => null))
      if (isLive) setNearDay(day !== null && day <= today ? day : null)
    })()
    return () => {
      isLive = false
    }
  }, [isEmpty, dayStart, today])

  const summary = useMemo(() => summarizeDay(logs), [logs])
  const shown = useMemo(() => filterDay(logs, { filter, staffId, isToolsShown: false }), [logs, filter, staffId])
  // 진행 중 줄은 거르지 않았을 때만 (직원을 골랐으면 그 직원만)
  const runShown = useMemo(() => (filter === 'all' ? running.filter((s) => !staffId || s.id === staffId) : []), [running, filter, staffId])
  const groups = useMemo(() => {
    const base = groupByStaff(shown)
    const runIds = new Set(runShown.map((s) => s.id))
    // 일하는 직원 묶음이 먼저 (기록이 아직 없으면 빈 묶음을 만든다)
    const withRun = runShown.map((s) => base.find((g) => g.staffId === s.id) ?? { staffId: s.id, items: [], counts: { done: 0, instruction: 0, approval: 0, error: 0 } })
    return [...withRun, ...base.filter((g) => !runIds.has(g.staffId))]
  }, [shown, runShown])
  const timeShown = shown.slice(0, timeLimit)
  const dayStaffIds = useMemo(() => [...new Set(logs.map((l) => l.staffId))], [logs])
  const staffOf = (id: string) => staff.find((s) => s.id === id)

  // 고른 줄이 거르기로 사라졌으면 맨 위 줄 (진행 중 먼저)
  const firstSel: Sel | null = runShown[0] ? { kind: 'run', staffId: runShown[0].id } : shown[0] ? { kind: 'log', id: shown[0].id } : null
  const isValid = (x: Sel | null): x is Sel => !!x && (x.kind === 'run' ? runShown.some((s) => s.id === x.staffId) : shown.some((l) => l.id === x.id))
  const cur = isValid(sel) ? sel : firstSel
  const curLog = cur?.kind === 'log' ? shown.find((l) => l.id === cur.id) : undefined
  const curRun = cur?.kind === 'run' ? runShown.find((s) => s.id === cur.staffId) : undefined
  const isSel = (x: Sel) => !!cur && cur.kind === x.kind && (x.kind === 'run' ? cur.kind === 'run' && cur.staffId === x.staffId : cur.kind === 'log' && cur.id === x.id)
  const open = (x: Sel) => {
    setSel(x)
    setIsPhoneOpen(true)
  }

  const resetView = () => {
    setSel(null)
    setIsPhoneOpen(false)
    setTimeLimit(TIME_PAGE)
  }
  const goDay = (ms: number) => {
    setDayStart(ms)
    resetView()
  }
  const pickFilter = (f: RecordFilter) => {
    setFilter((c) => (c === f && f !== 'all' ? 'all' : f))
    resetView()
  }
  const clearFilter = () => {
    setFilter('all')
    setStaffId(null)
    resetView()
  }

  const copyReport = async () => {
    const isOk = await window.office
      .dailyReport(dayStart)
      .then(copyText)
      .catch(() => false)
    if (!isOk) {
      showToast({ kind: 'err', title: t('v3report.copy.failTitle'), desc: t('v3report.copy.failDesc'), actions: [{ label: t('v3report.retry'), onClick: () => void copyReport() }] })
      return
    }
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 4000)
    showToast({ kind: 'ok', title: t('v3report.copy.doneTitle'), desc: t('v3report.copy.doneDesc', { date: shortDate(dayStart) }), actions: [{ label: t('v3report.copy.again'), onClick: () => void copyReport() }] })
  }

  const showNew = () => {
    const newest = [...logs].filter((l) => newIds.has(l.id)).sort((a, b) => b.ts - a.ts)[0]
    setNewIds(new Set())
    clearFilter()
    if (newest) setSel({ kind: 'log', id: newest.id })
    listRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const dateText = fmtDate(dayStart, { month: 'long', day: 'numeric', weekday: 'short' })
  const dayTitle = isToday ? t('recordDay.today', { date: dateText }) : dayStart === shiftDay(today, -1) ? t('recordDay.yesterday', { date: dateText }) : dateText
  const hasLogs = status === 'ready' && logs.length > 0
  /** 이날 기록 수 (도구 사용 제외 — 목록에 보이는 것) */
  const dayCount = useMemo(() => logs.filter((l) => l.type !== 'tool').length, [logs])
  const isFiltered = filter !== 'all' || staffId !== null

  const dateBar = (
    <DateBar
      label={dayTitle}
      value={toDateInput(dayStart)}
      max={toDateInput(today)}
      isLast={dayStart >= today}
      onPrev={() => goDay(shiftDay(dayStart, -1))}
      onNext={() => goDay(nextDay)}
      onPick={(v) => goDay(new Date(`${v}T00:00:00`).getTime())}
      right={
        // 시안 done: 날짜 줄 오른쪽(폰은 아랫줄)에 '✓ 복사했어요'. 폰은 머리 버튼이 없으니 복사 전에도 여기서 복사한다
        hasLogs &&
        (isCopied ? (
          <Button variant="secondary" onClick={() => void copyReport()}>
            <CheckIcon /> {t('recordDay.copied')}
          </Button>
        ) : (
          <Button variant="secondary" className="hidden phone:inline-flex" onClick={() => void copyReport()}>
            <CopyIcon /> {t('recordDay.copy')}
          </Button>
        ))
      }
    />
  )

  return (
    <Page
      title={t('v3report.title')}
      description={t('v3report.desc')}
      // 폰: 복사 버튼은 날짜 줄에 (시안 report done 390) — 머리 줄을 따로 두지 않는다
      isPhoneHeadHidden
      actions={
        hasLogs && (
          <Button variant="secondary" onClick={() => void copyReport()}>
            <CopyIcon />
            {t('recordDay.copy')}
          </Button>
        )
      }
    >
      <div className="flex min-w-0 flex-col gap-4">
        {/* 결과물 찾기·기간 줄(기간 막대 46px)과 같은 높이 — 탭으로 오갈 때 목록 판이 같은 자리에서 시작하게 (113절) */}
        <div className={cn('flex min-h-[46px] flex-col justify-center', isPhoneOpen && 'phone:hidden')}>{dateBar}</div>

        {status === 'loading' && <LoadingView date={shortDate(dayStart)} />}

        {status === 'error' && <ErrorView date={shortDate(dayStart)} isToday={isToday} onRetry={load} onToday={() => goDay(today)} />}

        {isEmpty && (
          <SplitLayout
            list={
              <EmptyCard
                face={<Face staff={staff.find((s) => s.kind === 'hired' && countsAsStaff(s))} size={48} />}
                title={t('v3report.empty.title')}
                desc={t('v3report.empty.desc', { date: shortDate(dayStart) })}
                action={
                  <div className="flex flex-col items-center gap-2">
                    <Button size="lg" onClick={() => openNewTask()}>
                      <PlusIcon /> {t('v3report.empty.newTask')}
                    </Button>
                    {nearDay !== null && (
                      <MoreLink onClick={() => goDay(nearDay)} className="inline-flex items-center gap-0.5">
                        {t('v3report.empty.nearDay', { date: shortDate(nearDay) })}
                        <ChevronRightIcon className="size-3.5" />
                      </MoreLink>
                    )}
                  </div>
                }
              />
            }
            detail={<DetailHint title={t('v3report.hint.title')} desc={t('v3report.hint.desc')} />}
          />
        )}

        {status === 'ready' && !isEmpty && (
          <>
            {/* 칩 줄(종류·직원·직원별/시간순)은 기록이 많은 날만 (시안: done 29건엔 없음, many 221건엔 있음). 종류 거르기는 위 숫자 칸으로도 된다.
                거르는 중이거나 시간순이면 되돌릴 수 있게 남긴다 */}
            {(dayCount > MANY || isFiltered || isByTime) && (
              <FilterRow
                className={cn(isPhoneOpen && 'phone:hidden')}
                total={logs.filter((l) => l.type !== 'tool' && (!staffId || l.staffId === staffId)).length}
                filter={filter}
                onFilter={(f) => {
                  setFilter(f)
                  resetView()
                }}
                staffIds={[...new Set([...dayStaffIds, ...(staffId ? [staffId] : [])])]}
                staffId={staffId}
                staffName={(id) => staffOf(id)?.name ?? t('common.formerStaff')}
                onStaff={(id) => {
                  setStaffId(id)
                  resetView()
                }}
                isByTime={isByTime}
                onByTime={(v) => {
                  setIsByTime(v)
                  setTimeLimit(TIME_PAGE)
                }}
              />
            )}
            <SplitLayout
              list={
                <div ref={listRef} className="scroll-mt-24">
                  <Pane>
                    <PaneTabs<'results' | 'daily'>
                      label={t('v2results.tabs')}
                      memoryKey="results"
                      value="daily"
                      onChange={(v) => v === 'results' && setView('gallery')}
                      options={[
                        { value: 'results', label: t('v2results.tab.byTask') },
                        { value: 'daily', label: t('v2results.tab.dailyLog'), n: fmtNumber(shown.length + runShown.length) },
                      ]}
                    />
                    <SectionHead
                      title={t(isByTime ? 'v3report.list.byTime' : 'v3report.list.byStaff')}
                      n={fmtNumber(shown.length + runShown.length)}
                      note={shown.length > MANY ? t('v3report.list.noteMany', { n: GROUP_PREVIEW, m: TIME_PAGE }) : t('v3report.list.note')}
                    />
                    {shown.length === 0 && runShown.length === 0 ? (
                      <PaneNote>
                        <span className="flex-1">{isFiltered ? t('recordDay.emptyFilter') : t('recordDay.empty')}</span>
                        {isFiltered && (
                          <Button variant="secondary" size="sm" onClick={clearFilter}>
                            {t('v3report.clearFilter')}
                          </Button>
                        )}
                      </PaneNote>
                    ) : isByTime ? (
                      <div className="mt-2 border-t border-(--line) py-2">
                        {runShown.map((s) => (
                          <RunLine key={s.id} staff={s} isSelected={isSel({ kind: 'run', staffId: s.id })} onClick={() => open({ kind: 'run', staffId: s.id })} withName />
                        ))}
                        {timeShown.map((l) => (
                          <ReportLogLine key={l.id} log={l} who={staffOf(l.staffId)} withName isSelected={isSel({ kind: 'log', id: l.id })} isNew={newIds.has(l.id)} onClick={() => open({ kind: 'log', id: l.id })} />
                        ))}
                        {shown.length > timeLimit && (
                          <div className="px-4">
                            <MoreLink onClick={() => setTimeLimit((n) => n + TIME_PAGE)}>{t('recordDay.showMore', { n: fmtNumber(Math.min(TIME_PAGE, shown.length - timeLimit)) })}</MoreLink>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2">
                        {groups.map((g) => (
                          <StaffGroup
                            key={g.staffId}
                            who={staffOf(g.staffId)}
                            counts={g.counts}
                            items={g.items}
                            run={runShown.find((s) => s.id === g.staffId)}
                            isSel={isSel}
                            newIds={newIds}
                            onOpen={open}
                          />
                        ))}
                      </div>
                    )}
                  </Pane>
                </div>
              }
              detail={
                curRun ? (
                  <RunDetail key={`run-${curRun.id}`} staff={curRun} dayLogs={logs} crumbDate={shortDate(dayStart)} isPhoneOpen={isPhoneOpen} onBack={() => setIsPhoneOpen(false)} />
                ) : curLog ? (
                  <ReportDetail key={curLog.id} log={curLog} who={staffOf(curLog.staffId)} crumbDate={shortDate(dayStart)} isPhoneOpen={isPhoneOpen} onBack={() => setIsPhoneOpen(false)} />
                ) : (
                  <DetailHint title={t('v3report.hint.title')} desc={t('v3report.hint.desc')} />
                )
              }
              // 113절(12-11 대표 결정 ①, 결과물 틀로): 숫자 4칸(2×2) → 안내 띠 → 오늘 보고서 순서로 오른쪽 칸에 — 목록 판이 결과물과 같은 높이(날짜 줄 바로 아래)에서 시작한다.
              // 0인 날은 숫자 칸 대신 다음 행동 (D27) — 기록이 하나라도 있으면 4칸. 오른쪽 칸이 아래로 내려가는 폭(640~1150)에선 4칸 한 줄
              aside={
                (logs.length > 0 || running.length > 0) && (
                  <>
                    {logs.length > 0 && (
                      <div className={cn(ASIDE_STAT_GRID, isPhoneOpen && 'phone:hidden')}>
                        <SumCards summary={summary} filter={filter} onPick={pickFilter} />
                      </div>
                    )}
                    {running.length > 0 && (
                      <div className={cn(isPhoneOpen && 'phone:hidden')}>
                        <Banner
                          tone="info"
                          title={t('v3report.live.title')}
                          desc={[
                            t('v3report.live.working', { n: running.length }),
                            newIds.size > 0 && t('v3report.live.added', { n: newIds.size }),
                            logs.length > 0 && t('v3report.live.latest', { time: hhmm(Math.max(...logs.map((l) => l.ts))) }),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          actions={
                            newIds.size > 0 && (
                              <Button variant="secondary" onClick={showNew}>
                                {t('v3report.live.show')}
                              </Button>
                            )
                          }
                        />
                      </div>
                    )}
                    {logs.length > 0 && <ReportAside date={shortDate(dayStart)} isToday={isToday} summary={summary} logs={logs} isCopied={isCopied} onCopy={() => void copyReport()} />}
                  </>
                )
              }
            />
          </>
        )}
      </div>
    </Page>
  )
}

/** 오른쪽 칸 숫자 4칸 — 오른쪽 칸(1150↑)·폰은 2×2, 오른쪽 칸이 목록 아래로 내려가는 폭(640~1150)은 한 줄 4칸 */
const ASIDE_STAT_GRID = 'grid grid-cols-2 gap-3 @min-[640px]/page:grid-cols-4 @min-[1150px]/page:grid-cols-2'

/** 요약 4칸: 끝낸 일 · 내린 지시 · 결재 · 문제 생김 (누르면 그 종류만) */
function SumCards({ summary, filter, onPick }: { summary: DaySummary; filter: RecordFilter; onPick: (f: RecordFilter) => void }) {
  return (
    <>
      <StatCard
        label={t('recordDay.sum.done')}
        value={fmtNumber(summary.done)}
        sub={summary.artifacts > 0 ? t('recordDay.sum.artifacts', { n: fmtNumber(summary.artifacts) }) : undefined}
        isOn={filter === 'done'}
        onClick={() => onPick('done')}
      />
      <StatCard label={t('recordDay.sum.instruction')} value={fmtNumber(summary.instruction)} isOn={filter === 'instruction'} onClick={() => onPick('instruction')} />
      <StatCard
        label={t('recordDay.sum.approval')}
        value={fmtNumber(summary.approval.total)}
        sub={summary.approval.total > 0 ? t('recordDay.sum.approvalDetail', { a: summary.approval.approved, r: summary.approval.rejected, auto: summary.approval.auto }) : undefined}
        isOn={filter === 'approval'}
        onClick={() => onPick('approval')}
      />
      <StatCard label={t('v3report.sum.error')} value={fmtNumber(summary.error)} isBad={summary.error > 0} isOn={filter === 'error'} onClick={() => onPick('error')} />
    </>
  )
}

/** 칩 줄: 전체 n · 끝낸 일 · 지시 · 결재 · 문제 | 직원: 모두 · 직원별/시간순 (시안 #many) */
function FilterRow({
  className,
  total,
  filter,
  onFilter,
  staffIds,
  staffId,
  staffName,
  onStaff,
  isByTime,
  onByTime,
}: {
  className?: string
  total: number
  filter: RecordFilter
  onFilter: (f: RecordFilter) => void
  staffIds: string[]
  staffId: string | null
  staffName: (id: string) => string
  onStaff: (id: string | null) => void
  isByTime: boolean
  onByTime: (v: boolean) => void
}) {
  const staffLabel = t('v3report.staffFilter', { name: staffId ? staffName(staffId) : t('v3report.staffAll') })
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}>
      {/* 머리 밑 종류 고르기는 유리 묶음, 직원 ▾는 유리 거르기 알약 (25절, 12-06 유리 규칙) */}
      <Segmented<RecordFilter>
        className="flex-wrap rounded-[24px]"
        value={filter}
        onValueChange={onFilter}
        options={RECORD_FILTERS.map((f) => ({ value: f, label: f === 'all' ? t('v3report.chip.all', { n: fmtNumber(total) }) : t(`recordDay.filter.${f}`) }))}
      />
      <span className="grow" />
      <PopMenu
        opens="down"
        label={staffLabel}
        buttonClassName={filterPillClass(staffId !== null)}
        icon={
          <>
            <FilterIcon />
            {staffLabel}
          </>
        }
      >
        {(close) =>
          [null, ...staffIds].map((id) => (
            <PopMenuItem
              key={id ?? 'all'}
              icon={<CheckIcon className={cn(staffId !== id && 'invisible')} />}
              onClick={() => {
                onStaff(id)
                close()
              }}
            >
              {id ? staffName(id) : t('v3report.staffAll')}
            </PopMenuItem>
          ))
        }
      </PopMenu>
      <Segmented<'staff' | 'time'>
        aria-label={t('v3report.viewMode')}
        value={isByTime ? 'time' : 'staff'}
        onValueChange={(v) => onByTime(v === 'time')}
        options={[
          { value: 'staff', label: t('recordDay.byStaff') },
          { value: 'time', label: t('recordDay.byTime') },
        ]}
      />
    </div>
  )
}

/** 기록 한 줄 (시간순이면 앞에 얼굴·이름) */
function ReportLogLine({ log, who, withName, isSelected, isNew, onClick }: { log: LogEntry; who?: Staff; withName?: boolean; isSelected: boolean; isNew: boolean; onClick: () => void }) {
  return (
    <LogLine
      time={hhmm(log.ts)}
      kind={lineKindOf(log)}
      type={log.type}
      text={logLineText(log)}
      who={withName && <WhoTag who={who} />}
      isSelected={isSelected}
      isNew={isNew}
      onClick={onClick}
    />
  )
}

function WhoTag({ who }: { who?: Staff }) {
  return (
    <span className="mb-0.5 flex items-center gap-1.5 font-semibold">
      <Face staff={who} size={20} />
      {who?.name ?? t('common.formerStaff')}
    </span>
  )
}

/** '▶ 진행 중' 줄: 지금 하는 일 · n분째 */
function RunLine({ staff, isSelected, onClick, withName }: { staff: Staff; isSelected: boolean; onClick: () => void; withName?: boolean }) {
  return (
    <LogLine
      time={hhmm(staff.statusSince)}
      kind="run"
      text={t('v3report.run.line', { what: runText(staff), dur: runFor(staff) })}
      who={withName && <WhoTag who={staff} />}
      isSelected={isSelected}
      isNew
      onClick={onClick}
    />
  )
}

/** 직원별 묶음 (시안 .report-grp): 얼굴 32 · 이름 · 종류별 수 → 3줄 → 'n건 더 보기' */
function StaffGroup({
  who,
  counts,
  items,
  run,
  isSel,
  newIds,
  onOpen,
}: {
  who?: Staff
  counts: { done: number; instruction: number; approval: number; error: number }
  items: LogEntry[]
  run?: Staff
  isSel: (x: Sel) => boolean
  newIds: Set<number>
  onOpen: (x: Sel) => void
}) {
  const [isAll, setIsAll] = useState(false)
  const preview = GROUP_PREVIEW - (run ? 1 : 0)
  const rest = items.length - preview
  const visible = isAll ? items : items.slice(0, preview)
  const countText = [run && t('v3report.group.running'), counts.error > 0 && t('recordDay.groupError', { n: counts.error }), t('recordDay.groupCount', { done: counts.done, ins: counts.instruction, ap: counts.approval })].filter(Boolean).join(' · ')
  return (
    <div className="border-t border-(--line)">
      <div className="flex items-center gap-2.5 px-4 pt-3 pb-1">
        <Face staff={who} size={32} />
        <div className="min-w-0 flex-1">
          <b className="phone:text-base block text-sm leading-5">{who?.name ?? t('common.formerStaff')}</b>
          <span className={cn('phone:text-base text-xs leading-[18px]', counts.error > 0 ? 'text-(--err)' : 'text-muted-foreground')}>{countText}</span>
        </div>
      </div>
      {run && <RunLine staff={run} isSelected={isSel({ kind: 'run', staffId: run.id })} onClick={() => onOpen({ kind: 'run', staffId: run.id })} />}
      {visible.map((l) => (
        <ReportLogLine key={l.id} log={l} isSelected={isSel({ kind: 'log', id: l.id })} isNew={newIds.has(l.id)} onClick={() => onOpen({ kind: 'log', id: l.id })} />
      ))}
      {rest > 0 ? (
        <div className="px-4 pb-1">
          <MoreLink onClick={() => setIsAll((v) => !v)}>{isAll ? t('recordDay.showLess') : t('recordDay.showMore', { n: fmtNumber(rest) })}</MoreLink>
        </div>
      ) : (
        <div className="h-2" />
      )}
    </div>
  )
}

/** 오른쪽 '오늘 보고서' 칸 (시안 reportAside): 미리보기 글 + [보고서 복사] */
function ReportAside({ date, isToday, summary, logs, isCopied, onCopy }: { date: string; isToday: boolean; summary: DaySummary; logs: LogEntry[]; isCopied: boolean; onCopy: () => void }) {
  const firstError = logs.find((l) => l.type === 'error')
  const lines = [
    t('v3report.preview.head', { date }),
    `· ${t('recordDay.sum.done')} ${fmtNumber(summary.done)}${summary.artifacts > 0 ? ` (${t('recordDay.sum.artifacts', { n: fmtNumber(summary.artifacts) })})` : ''}`,
    `· ${t('recordDay.sum.instruction')} ${fmtNumber(summary.instruction)}`,
    `· ${t('recordDay.sum.approval')} ${fmtNumber(summary.approval.total)}${summary.approval.total > 0 ? ` (${t('recordDay.sum.approvalDetail', { a: summary.approval.approved, r: summary.approval.rejected, auto: summary.approval.auto })})` : ''}`,
    summary.error > 0 && `· ${t('v3report.sum.error')} ${fmtNumber(summary.error)}${firstError ? `: ${oneLine(trOr(firstError.textI18n, firstError.text)).slice(0, 40)}` : ''}`,
  ].filter(Boolean)
  return (
    <Pane pad className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="phone:text-base text-sm">{isToday ? t('v3report.aside.today') : t('v3report.aside.day', { date })}</b>
        {isCopied && (
          <span role="status" className="phone:text-base text-xs font-semibold text-(--ok)">
            <StatusMark kind="done" className="mr-1" />
            {t('recordDay.copied')}
          </span>
        )}
      </div>
      <div className="phone:text-base rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap">{lines.join('\n')}</div>
      <Button variant={isCopied ? 'secondary' : 'default'} className="mt-2 w-full" onClick={onCopy}>
        {isCopied ? <CheckIcon /> : <CopyIcon />}
        {isCopied ? t('recordDay.copied') : t('recordDay.copy')}
      </Button>
    </Pane>
  )
}

/** 불러오는 중: 안내 한 줄 + 요약·목록·상세·보고서 윤곽 */
function LoadingView({ date }: { date: string }) {
  return (
    <>
      <LoadingNote text={t('v3report.loading', { date })} />
      <SplitLayout
        list={
          <Pane aria-hidden>
            <SectionHead title={t('v3report.list.byStaff')} n="–" />
            <SkRows n={4} />
          </Pane>
        }
        detail={<SkDetail tall={140} />}
        aside={
          <>
            <StatSkeleton className={ASIDE_STAT_GRID} />
            <Pane pad aria-hidden className="phone:hidden">
              <span className="block h-40 rounded-md bg-(--surface-2)" />
            </Pane>
          </>
        }
      />
    </>
  )
}

/** 못 불러옴: 실패 상자 [다시 시도][오늘 기록 보기] + (PC) 그날 숫자 칸 '–' */
function ErrorView({ date, isToday, onRetry, onToday }: { date: string; isToday: boolean; onRetry: () => void; onToday: () => void }) {
  return (
    <SplitLayout
      list={
        <div role="alert" className="rounded-(--r-in) bg-(--err-bg) p-4">
          <b className="phone:text-base block text-sm leading-5 text-(--err)">! {t('recordDay.loadFailed')}</b>
          <div className="phone:text-base mt-0.5 text-[13px] leading-5">{t('v3report.error.desc')}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={onRetry}>
              <RotateCwIcon /> {t('v3report.retry')}
            </Button>
            {!isToday && (
              <Button variant="secondary" onClick={onToday}>
                {t('v3report.error.today')}
              </Button>
            )}
          </div>
        </div>
      }
      detail={
        <Pane className="phone:hidden flex flex-col gap-3 p-5">
          <h2 className="m-0 text-lg leading-[26px] font-semibold">{t('v3report.error.dayTitle', { date })}</h2>
          <div className="grid grid-cols-2 gap-3">
            {[t('recordDay.sum.done'), t('recordDay.sum.instruction'), t('recordDay.sum.approval'), t('v3report.sum.error')].map((label) => (
              <StatCard key={label} label={label} value="–" sub={t('v3report.error.notLoaded')} />
            ))}
          </div>
          <p className="text-muted-foreground m-0 text-sm">{t('v3report.error.fillHint')}</p>
        </Pane>
      }
    />
  )
}
