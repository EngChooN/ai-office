// 보고·결과물 (시안 docs/design-refresh/results-2026 A안): 결과물(처음) · 보고 · 하루 기록 세 탭.
// 결과물 탭: 화면·문서를 한 개씩 큰 카드로(ResultCards), 누르면 크게 보기(ResultViewer)
// 보고 탭 (시안 docs/design-refresh/renewal/report/a/results.js): 끝난 업무의 보고·결과물·관련 대화를 업무별로.
// PC: 탭 줄 → 목록 320 + 상세 (+ 1400 이상 오른쪽 요약 240) / 폰·좁은 창: 목록 한 칸, 줄을 누르면 상세 화면 + 아래 고정 행동
// 상황: loading(뼈대) · empty(새 업무) · 결과 없음(필터 지우기) · error(불러오기 실패 / 결과 열기 실패 상자+알림) · done(막 모인 결과 상자+알림) · long(더 보기·보고 복사) · many(건수·큰 날짜 묶음·더 보기)
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarIcon, ChevronRightIcon, EllipsisIcon, MicIcon, PlusIcon, RotateCwIcon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { FilterMenu, TabSearch, TAB_ICON_CLASS } from '@/components/filter-menu'
import { Page } from '@/components/ui/page'
import { openDemoDay } from '@/features/DemoStageHost'
import { onPhoneBack } from '@/mobile/backStack'
import { Face as StaffFace } from '@/features/today/parts'
import { openWorkCard } from '@/features/work/workUi'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice, useWorkMode } from '@/store'
import { hasGalleryOutputs, type GalleryEntry, type GalleryPeriod } from '@shared/gallery'
import { countsAsStaff } from '@shared/quickChat'
import {
  DEFAULT_RESULTS_FILTER,
  ITEM_KINDS,
  RESULT_KINDS,
  RESULTS_PAGE,
  attachmentCount,
  currentItem,
  dedupeItems,
  expandItems,
  filterItems,
  filterResults,
  groupByDay,
  isFiltered,
  itemsFilterOf,
  pickItem,
  resultBadge,
  resultKinds,
  resultsStats,
  type DayKey,
  type PickedItem,
  type ResultItem,
  type ResultKind,
  type ResultsFilter,
} from '@shared/resultsView'
import { fmtDate, fmtNumber, t } from '@shared/i18n'
import { isQuitTask } from '@shared/taskQuit'
import { Card, DeviceDot, Face, KindChip, Label, LoadingNote, Pane, ResultBadge, Skeleton, dayText, whenText } from './parts'
import { CardsSkeleton, NoItemsCard, ResultCards } from './ResultCards'
import { DETAIL_BACK_ID, ResultDetail, openTaskOnBoard } from './ResultDetail'
import { ResultViewer } from './ResultViewer'
import { ResultsTabs } from './ResultsTabs'
import { loadResults, useResultDevice, useResults, useResultsSync, type ResultDevice, type ResultsTab } from './useResults'

type ResultState = ReturnType<typeof resultBadge>

const PERIODS: GalleryPeriod[] = ['week', 'month', 'all']

/**
 * 한 칸 배치(폰·본문 폭 680 미만, 시안 theme.css .split): 목록만 보이고 줄을 누르면 상세만 보인다.
 * 배치 판정은 CSS(phone: 변형·화면 틀 폭 @container/page)에서만 한다 — 창 폭이 아니라 본문 폭이라 직원 패널을 넓혀 본문이 줄어도 칸이 겹치지 않는다.
 * 680·832·1180 = 패널을 닫았을 때 예전 창 폭 768·1024·1400에서 메뉴판 폭을 뺀 값.
 * 상세를 연 동안 목록 쪽을 감추는 클래스 / 연 적 없으면 상세 쪽을 감추는 클래스
 */
const SINGLE_HIDE = 'phone:hidden @max-[680px]/page:hidden'

/** 목록 줄 — 상세에서 돌아올 때 초점을 돌려줄 곳 */
const rowId = (id: string) => `result-row-${id}`

export function ResultsPage() {
  useResultsSync()
  const tab = useResults((s) => s.tab)
  const isItems = tab === 'items'
  const status = useResults((s) => s.status)
  const entries = useResults((s) => s.entries)
  const pickId = useResults((s) => s.pickId)
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const labs = useOffice((s) => s.labs)
  const setView = useOffice((s) => s.setView)
  const openNewTask = useOffice((s) => s.openNewTask)
  const isWorkMode = useWorkMode()
  const device = useResultDevice()

  const [filter, setFilter] = useState<ResultsFilter>(DEFAULT_RESULTS_FILTER)
  const [limit, setLimit] = useState(RESULTS_PAGE)
  const [itemLimit, setItemLimit] = useState(RESULTS_PAGE)
  const [picked, setPicked] = useState<PickedItem | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const updateFilter = (patch: Partial<ResultsFilter>) => {
    setFilter((f) => ({ ...f, ...patch }))
    setLimit(RESULTS_PAGE)
    setItemLimit(RESULTS_PAGE)
  }
  const clearFilter = (patch: Partial<ResultsFilter> = {}) => {
    setFilter({ ...DEFAULT_RESULTS_FILTER, ...patch })
    setLimit(RESULTS_PAGE)
    setItemLimit(RESULTS_PAGE)
  }

  const now = Date.now()
  const shown = useMemo(() => filterResults(entries, filter, Date.now()), [entries, filter])
  const groups = useMemo(() => groupByDay(shown, Date.now(), filter.period === 'all' ? 'range' : 'day', limit), [shown, filter.period, limit])
  const items = useMemo(() => filterItems(entries, filter, Date.now()), [entries, filter])
  const itemGroups = useMemo(() => groupByDay(items, Date.now(), 'span', itemLimit), [items, itemLimit])
  // 크게 보는 결과물은 목록을 다시 받을 때마다 최신 값으로 찾는다 (다시 올라온 결과물의 이전·다음·버전 수)
  const bigItem = useMemo(() => picked && currentItem(entries, items, picked), [picked, entries, items])
  const openBig = (item: ResultItem) => setPicked(pickItem(items, item))
  const hasItems = useMemo(() => entries.some(hasGalleryOutputs), [entries])
  const totalItems = useMemo(() => dedupeItems(expandItems(entries)).length, [entries])
  // 지금 탭에서 실제로 걸리는 조건 (보고 탭의 '파일·보고'는 결과물 탭에서 무시)
  const tabFilter = isItems ? itemsFilterOf(filter) : filter
  const tabCount = isItems ? items.length : shown.length
  const stats = useMemo(() => resultsStats(entries, Date.now()), [entries])
  // 결과 줄 배지: 검토 대기 / 완료 / 그만둠 (업무가 지워졌으면 완료)
  const taskStatus = useMemo(() => new Map(tasks.map((x) => [x.id, resultBadge(x.status, isQuitTask(x))])), [tasks])
  // 고른 게 없으면 맨 위 결과 (한 칸 배치에선 줄을 눌러야 상세가 보인다)
  const selected = shown.find((e) => e.id === selectedId) ?? shown[0] ?? null
  const showDetail = !isItems && isDetailOpen && selected !== null
  const listHide = showDetail && SINGLE_HIDE

  const showTab = (v: ResultsTab) => useResults.setState({ tab: v })
  const select = (id: string) => {
    setSelectedId(id)
    setIsDetailOpen(true)
  }
  // 상세 → 목록: 보던 줄로 돌아간다 (한 칸 배치에서만 목록이 새로 나타난다)
  const selectedRow = selected?.id
  const backToList = useCallback(() => {
    setIsDetailOpen(false)
    requestAnimationFrame(() => {
      const row = selectedRow === undefined ? null : document.getElementById(rowId(selectedRow))
      row?.scrollIntoView({ block: 'center' })
      row?.focus({ preventScroll: true })
    })
  }, [selectedRow])
  // 휴대폰 뒤로 가기: 상세가 화면을 덮었을 때(뒤로 단추가 보일 때)만 목록으로
  useEffect(() => {
    if (!showDetail) return
    return onPhoneBack(() => {
      if (!document.getElementById(DETAIL_BACK_ID)?.offsetParent) return false
      backToList()
      return true
    })
  }, [showDetail, backToList])

  // 다른 화면의 '결과 보기'로 들어오면 그 결과를 고른다 (기간 밖이면 '전체'로). 아직 결과가 없는 업무(검토 전에 지운 결과 등)면 카드의 보고 탭을 연다
  useEffect(() => {
    if (!pickId || status !== 'ready') return
    const e = entries.find((x) => x.id === pickId)
    useResults.getState().pick(null)
    if (!e) {
      if (useOffice.getState().tasks.some((x) => x.id === pickId)) openWorkCard(pickId, 'report')
      return
    }
    if (!filterResults([e], filter, Date.now()).length) clearFilter({ period: 'all' })
    showTab('reports')
    setPicked(null)
    select(e.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickId, status, entries])

  // 검토를 끝낸 카드(검토 → 완료)가 생기면 알리고, 보고 탭이면 그 결과를 고른다 (시안 done)
  const prevStatus = useRef<Map<string, string> | null>(null)
  useEffect(() => {
    const prev = prevStatus.current
    prevStatus.current = new Map(tasks.map((x) => [x.id, x.status]))
    if (!prev) return
    for (const task of tasks) {
      if (task.status !== 'done' || prev.get(task.id) !== 'review') continue
      const e = useResults.getState().entries.find((x) => x.id === task.id)
      if (!e) continue
      // 결과물 탭을 보는 중이면 화면을 바꾸지 않고 알리기만 한다
      if (useResults.getState().tab === 'reports') setSelectedId(e.id)
      showToast({
        kind: 'ok',
        title: t('v2results.toast.collected'),
        desc: t('v2results.toast.collectedDesc', {
          title: e.title,
          n: attachmentCount(e),
        }),
        actions: [
          {
            label: t('v2results.relTask'),
            onClick: () => openTaskOnBoard(task.id),
          },
        ],
      })
    }
  }, [tasks])

  // 바로 시작하지 않고 열기 확인 창(발표 수·순서) 또는 빈 상태 창을 먼저 띄운다 (시안 dlg-system demoday-open)
  const handleDemo = () => openDemoDay()
  const openDailyLog = () => setView('report')

  const headActions = (
    <>
      <div className="phone:hidden flex flex-wrap items-center gap-2">
        {/* 데모데이는 게임 화면(회의실 발표)이라 업무 모드에서 숨긴다 (fill-spec B8-①) */}
        {!isWorkMode && (
          <Button variant="secondary" onClick={() => void handleDemo()}>
            <MicIcon />
            {t('v2results.demoOpen')}
          </Button>
        )}
        <Button variant="secondary" onClick={openDailyLog}>
          <CalendarIcon />
          {t('v2results.dailyLog')}
        </Button>
      </div>
    </>
  )

  const isEmpty = status === 'ready' && entries.length === 0
  // 빈 안내 얼굴: 첫 직원 (없으면 빈 원) — 결재함·오늘의 업무 빈 화면과 같다
  const emptyFace = <StaffFace staff={staff.find((s) => s.kind === 'hired' && countsAsStaff(s))} size={48} />
  const hasAside = status === 'ready' && entries.length > 0

  // 탭 줄 하나 — 판 안이 아니라 바탕에 바로. 찾기·거르기는 오른쪽 단추
  const tabs = (
    <ResultsTabs
      value={tab}
      counts={status === 'ready' ? { items: items.length, reports: shown.length } : undefined}
      right={
        status === 'ready' && (
          <div className="flex items-center gap-2 phone:gap-1">
            {/* 기본은 최근 30일만 보인다는 표시 — 보고 탭은 목록 머리에, 폰은 아래 줄에, 거르는 중이면 조건 줄에 이미 있다 */}
            {isItems && entries.length > 0 && !isFiltered(tabFilter) && <span className="phone:hidden text-muted-foreground text-xs whitespace-nowrap">{t(`gallery.period.${filter.period}`)}</span>}
            <TabSearch query={filter.query} onChange={(q) => updateFilter({ query: q })} label={t('v2results.search')} />
            <ResultsFilterMenu filter={tabFilter} kinds={isItems ? ITEM_KINDS : RESULT_KINDS} labs={labs} onChange={updateFilter} />
          </div>
        )
      }
    />
  )
  // 결과가 없을 때: 조건을 걸었으면 '맞는 것 없음', 아니면 기간 밖일 수 있다고 알린다
  const noMatch = isFiltered(tabFilter) ? <NoMatchCard onClear={() => clearFilter()} /> : <FilterHintCard onClear={() => clearFilter({ period: 'all' })} />

  return (
    <Page title={t('navGroup.results')} description={t('v2results.desc')} actions={headActions} isPhoneHeadHidden>
      <div className="flex flex-col gap-4">
        <div className={cn(listHide)}>{tabs}</div>
        {/* 거르는 중이면 'n건 중 m건'. 폰은 머리 단추가 없어 ⋯(데모데이·하루 기록)도 이 줄에 — 거르지 않을 땐 기간만 적는다 */}
        {status === 'ready' && (
          <div className={cn('flex min-h-10 items-center gap-2', !(entries.length > 0 && isFiltered(tabFilter)) && 'phone:flex hidden', listHide)}>
            {entries.length > 0 && isFiltered(tabFilter) ? (
              <div className="min-w-0 flex-1">
                <MatchLine total={isItems ? totalItems : entries.length} n={tabCount} filter={tabFilter} labName={labs.find((l) => l.id === filter.labId)?.name} onClear={() => clearFilter()} />
              </div>
            ) : (
              <span className="text-muted-foreground min-w-0 flex-1 px-1 text-sm">{entries.length > 0 && t('v2results.note', { period: t(`gallery.period.${filter.period}`) })}</span>
            )}
            <PopMenu opens="down" className="phone:block ml-auto hidden shrink-0" icon={<EllipsisIcon />} label={t('v2results.moreMenuAria')} buttonClassName={cn(filterPillClass(), TAB_ICON_CLASS)}>
              {(close) => (
                <>
                  {/* 데모데이는 게임 화면(회의실 발표)이라 업무 모드에서 숨긴다 (fill-spec B8-①) */}
                  {!isWorkMode && (
                    <PopMenuItem icon={<MicIcon />} onClick={() => (close(), handleDemo())}>
                      {t('v2results.demoOpen')}
                    </PopMenuItem>
                  )}
                  <PopMenuItem icon={<CalendarIcon />} onClick={() => (close(), openDailyLog())}>
                    {t('v2results.dailyLog')}
                  </PopMenuItem>
                </>
              )}
            </PopMenu>
          </div>
        )}
        {status === 'loading' && <LoadingState isItems={isItems} />}
        {status === 'error' && <LoadFailState />}
        {status === 'ready' &&
          isItems &&
          (isEmpty ? (
            <EmptyCard face={emptyFace} onNew={() => openNewTask()} />
          ) : !hasItems ? (
            <NoItemsCard onReports={() => showTab('reports')} />
          ) : items.length === 0 ? (
            noMatch
          ) : (
            <ResultCards groups={itemGroups} left={items.length - itemLimit} now={now} onOpen={openBig} onMore={() => setItemLimit((n) => n + RESULTS_PAGE)} />
          ))}
        {status === 'ready' && !isItems && (
          <div
            className={cn(
              'grid grid-cols-1 items-start gap-4',
              '@min-[680px]/page:grid-cols-[minmax(260px,42%)_minmax(0,1fr)] @min-[832px]/page:grid-cols-[320px_minmax(0,1fr)] @min-[832px]/page:gap-6',
              hasAside && '@min-[1180px]/page:grid-cols-[320px_minmax(0,1fr)_240px]',
              'phone:grid-cols-1!',
            )}
          >
            <div className={cn('flex min-w-0 flex-col gap-4', listHide)}>
              {isEmpty ? (
                // 시안 results empty: 기간 등 거르기가 걸려 있으면 '필터 때문에 안 보일 수도' 판도 같이
                <>
                  <EmptyCard face={emptyFace} onNew={() => openNewTask()} />
                  {(filter.period !== 'all' || isFiltered(filter)) && <FilterHintCard onClear={() => clearFilter({ period: 'all' })} />}
                </>
              ) : shown.length === 0 ? (
                noMatch
              ) : (
                <ResultList
                  groups={groups}
                  count={shown.length}
                  filter={filter}
                  left={shown.length - limit}
                  selectedId={selected?.id ?? null}
                  taskStatus={taskStatus}
                  device={device}
                  now={now}
                  onSelect={select}
                  onMore={() => setLimit((n) => n + RESULTS_PAGE)}
                />
              )}
            </div>
            <div className={cn('flex min-w-0 flex-col gap-4', !showDetail && SINGLE_HIDE)}>
              {selected ? (
                <ResultDetail key={selected.id} entry={selected} device={device} onBack={backToList} onOpen={openBig} />
              ) : (
                <Pane className="flex flex-col gap-2 p-5">
                  <h2 className="m-0 text-base leading-6 font-bold">{t('v2results.pick.title')}</h2>
                  <p className="text-muted-foreground m-0 text-sm">{t('v2results.pick.desc')}</p>
                </Pane>
              )}
            </div>
            {hasAside && <Aside className={listHide || undefined} stats={stats} device={device} onDailyLog={openDailyLog} />}
          </div>
        )}
      </div>
      <ResultViewer item={bigItem} shown={items} onChange={openBig} onClose={() => setPicked(null)} />
    </Page>
  )
}

/** 깔때기 거르기: 기간 · 종류 · 프로젝트 세 묶음 (프로젝트는 있을 때만). 찾기는 옆 돋보기 */
function ResultsFilterMenu({ filter, kinds, labs, onChange }: { filter: ResultsFilter; kinds: ResultKind[]; labs: { id: string; name: string }[]; onChange: (patch: Partial<ResultsFilter>) => void }) {
  const lab = labs.find((l) => l.id === filter.labId)
  // 켜짐 = 기본(이번 달·전체·전체)이 아닌 것 — 결과 수 줄(isFiltered)과 같은 기준
  const on = [filter.period !== DEFAULT_RESULTS_FILTER.period ? t(`gallery.period.${filter.period}`) : '', filter.kind ? t(`v2results.kind.${filter.kind}`) : '', lab?.name ?? ''].filter(Boolean)
  return (
    <FilterMenu
      on={on}
      groups={[
        { head: t('payroll.range.label'), items: PERIODS.map((p) => ({ key: `p:${p}`, isOn: filter.period === p, text: t(`gallery.period.${p}`), pick: () => onChange({ period: p }) })) },
        { head: t('inboxv2.filterKind'), items: [null, ...kinds].map((k) => ({ key: `k:${k ?? 'all'}`, isOn: filter.kind === k, text: k ? t(`v2results.kind.${k}`) : t('v2results.all'), pick: () => onChange({ kind: k }) })) },
        ...(labs.length > 0
          ? [{ head: t('wk.fact.project'), items: [null, ...labs].map((l) => ({ key: `l:${l?.id ?? 'all'}`, isOn: (filter.labId ?? null) === (l?.id ?? null), text: l ? l.name : t('v2results.all'), pick: () => onChange({ labId: l?.id ?? null }) })) }]
          : []),
      ]}
    />
  )
}

/** "342건 중 61건 · 조건: ‘검토’ · 화면 · 앱 · 전체 기간 · 필터 지우기" (시안 many) */
function MatchLine({ total, n, filter, labName, onClear, className }: { className?: string; total: number; n: number; filter: ResultsFilter; labName?: string; onClear: () => void }) {
  const conds = [
    filter.query.trim() && `‘${filter.query.trim()}’`,
    filter.kind && t(`v2results.kind.${filter.kind}`),
    labName,
    filter.period === 'all' ? t('v2results.allPeriod') : t(`gallery.period.${filter.period}`),
  ].filter(Boolean)
  return (
    <div className={cn('text-muted-foreground flex min-w-0 flex-wrap items-center gap-2 text-xs leading-[18px]', className)}>
      <b className="text-foreground">
        {t('v2results.matchCount', {
          total: fmtNumber(total),
          n: fmtNumber(n),
        })}
      </b>
      <span>· {t('v2results.conditions', { list: conds.join(' · ') })}</span>
      <button type="button" onClick={onClear} className="text-primary focus-ring rounded py-2 text-[13px] leading-5 font-semibold">
        {t('v2results.clearFilter')}
      </button>
    </div>
  )
}

function dayLabel(key: DayKey, now: number): string {
  switch (key.kind) {
    case 'today':
    case 'yesterday':
      return t(`v2results.day.${key.kind}`)
    case 'week':
    case 'month':
    case 'lastMonth':
      return t(`v2results.day.${key.kind}`)
    case 'day':
      return dayText(key.at, now)
    case 'recent':
    case 'last7':
    case 'before':
      return t(`v2results.day.${key.kind}`)
    case 'monthOf':
      return fmtDate(key.at, { year: 'numeric', month: 'long' })
  }
}

/** 보고 탭의 목록 판: 머리 '완료·보관 n' → 날짜 묶음 → 줄 → 'n건 더 보기' (시안 results.js list()) */
function ResultList({
  groups,
  count,
  filter,
  left,
  selectedId,
  taskStatus,
  device,
  now,
  onSelect,
  onMore,
}: {
  groups: ReturnType<typeof groupByDay<GalleryEntry>>
  count: number
  filter: ResultsFilter
  left: number
  selectedId: string | null
  taskStatus: Map<string, ResultState>
  device: ResultDevice
  now: number
  onSelect: (id: string) => void
  onMore: () => void
}) {
  const isRange = filter.period === 'all'
  const note = filter.query.trim()
    ? t('v2results.noteSearch', { q: filter.query.trim() })
    : t('v2results.note', {
        period: filter.period === 'all' ? t('v2results.allPeriod') : t(`gallery.period.${filter.period}`),
      })
  return (
    <Pane>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2 px-4 pt-4 pb-1">
        <h2 className="m-0 text-[15px] leading-[22px] font-bold">
          {t('v2results.listTitle')} <span className="text-primary">{fmtNumber(count)}</span>
        </h2>
        <span className="text-muted-foreground text-xs leading-[18px]">{note}</span>
      </div>
      {groups.map((g) => (
        <div key={'at' in g.key ? `${g.key.kind}-${g.key.at}` : g.key.kind}>
          <div className="text-muted-foreground border-t border-(--line) bg-(--page) px-4 pt-2.5 pb-1.5 text-xs leading-[18px] font-bold">
            {isRange
              ? t('v2results.dayCount', {
                  label: dayLabel(g.key, now),
                  n: fmtNumber(g.total),
                })
              : dayLabel(g.key, now)}
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {g.items.map((e, i) => (
              <li key={e.id}>
                <ResultRow
                  entry={e}
                  isSelected={e.id === selectedId}
                  hasLine={i > 0 && e.id !== selectedId && g.items[i - 1].id !== selectedId}
                  state={taskStatus.get(e.id) ?? 'done'}
                  device={device}
                  now={now}
                  onSelect={() => onSelect(e.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {left > 0 && (
        <div className="border-t border-(--line) px-4 py-2">
          <button type="button" onClick={onMore} className="text-primary focus-ring inline-flex items-center gap-0.5 rounded py-2 text-[13px] leading-5 font-semibold">
            {t('v2results.moreRows', {
              n: fmtNumber(Math.min(RESULTS_PAGE, left)),
              left: fmtNumber(left),
            })}
            <ChevronRightIcon className="size-3.5" />
          </button>
        </div>
      )}
    </Pane>
  )
}

/** 결과 한 줄 (시안 resRow): 얼굴 · 제목 / 배지 · 종류 칩 · 담당 · 시각 / 기기 · 첨부 없음 */
function ResultRow({
  entry: e,
  isSelected,
  hasLine,
  state,
  device,
  now,
  onSelect,
}: {
  entry: GalleryEntry
  isSelected: boolean
  hasLine: boolean
  state: ResultState
  device: ResultDevice
  now: number
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      id={rowId(e.id)}
      onClick={onSelect}
      aria-current={isSelected ? 'true' : undefined}
      className={cn(
        'focus-ring relative flex min-h-16 w-full min-w-0 items-start gap-3 px-4 py-3 text-left phone:min-h-[88px] phone:py-3.5',
        isSelected ? 'phone:bg-card bg-(--sel) @max-[680px]/page:bg-card' : 'bg-card hover:bg-(--fill)',
        hasLine && 'before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-(--line)',
      )}
    >
      <Face staffId={e.staffId} name={e.staffName} size={32} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm leading-5 font-semibold [overflow-wrap:anywhere] phone:text-base phone:leading-6">{e.title}</span>
        <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
          <ResultBadge state={state} />
          {resultKinds(e).map(([k, n]) => (
            <KindChip key={k} kind={k} n={n} />
          ))}
          <span>
            {e.staffName} · {whenText(e.finishedAt, now)}
          </span>
        </span>
        <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1 text-xs leading-[18px]">
          <DeviceDot name={device.name} isOn={device.isOn} />
          {attachmentCount(e) === 0 && <span>· {t('v2results.noAttach')}</span>}
        </span>
      </span>
      <ChevronRightIcon className="text-muted-foreground mt-1.5 size-4 shrink-0" />
    </button>
  )
}

/** 오른쪽 요약: 최근 30일 숫자 · 결과가 있는 기기 · 하루 기록 (넓은 PC는 오른쪽 240, 그보다 좁으면 아래) */
function Aside({ stats, device, className, onDailyLog }: { stats: ReturnType<typeof resultsStats>; device: ResultDevice; className?: string; onDailyLog: () => void }) {
  const stat = (label: string, n: number) => (
    // 시안 theme.css .stat: 선 없이 둥근 작은 판(모서리 --r-card, 옅은 그림자만)
    <div className="bg-card min-w-0 rounded-(--r-card) px-4 py-3 shadow-(--shadow-card)">
      <span className="text-muted-foreground block text-xs leading-[18px]">{label}</span>
      <b className="text-2xl leading-8 font-bold">{fmtNumber(n)}</b>
    </div>
  )
  return (
    // data-toast-narrow: 넓은 PC에서 알림 카드를 이 칸 폭(240)에 맞춘다 (시안 theme.css .app:has(.split.has-aside)~.toast-host)
    <aside
      data-toast-narrow
      className={cn('flex min-w-0 flex-col gap-4 @min-[680px]/page:col-span-full @min-[680px]/page:grid @min-[680px]/page:grid-cols-3 @min-[1180px]/page:col-span-1 @min-[1180px]/page:flex phone:flex! phone:col-span-1', className)}
    >
      <Card>
        <Label>{t('v2results.stats.title')}</Label>
        <div className="grid grid-cols-2 gap-2">
          {stat(t('v2results.stats.total'), stats.total)}
          {stat(t('v2results.stats.report'), stats.report)}
          {stat(t('v2results.stats.screen'), stats.screen)}
          {stat(t('v2results.stats.docFile'), stats.docFile)}
        </div>
      </Card>
      <Card>
        <Label>{t('v2results.devices')}</Label>
        <div className="flex min-w-0 items-center gap-2.5 py-2.5">
          <div className="min-w-0 flex-1">
            <b className="block text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{device.name}</b>
            <DeviceDot name={device.isOn ? t('v2results.device.on') : t('v2results.device.off')} isOn={device.isOn} showOff={false} />
          </div>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b className="text-sm">{t('v2results.dailyCard')}</b>
          <button type="button" onClick={onDailyLog} className="text-primary focus-ring inline-flex items-center rounded py-2 text-[13px] leading-5 font-semibold">
            {t('v2results.todayLog')}
            <ChevronRightIcon className="size-3.5" />
          </button>
        </div>
        <div className="text-muted-foreground text-xs leading-[18px]">{t('v2results.dailyCardDesc')}</div>
      </Card>
    </aside>
  )
}

/** 거르기 도움말 판: '필터 때문에 안 보일 수도 있어요' + 필터 지우기 (시안 results empty 아래 카드) */
function FilterHintCard({ onClear }: { onClear: () => void }) {
  return (
    <Card>
      <Label>{t('v2results.filterHint.title')}</Label>
      <div className="text-muted-foreground text-xs leading-[18px]">{t('v2results.filterHint.desc')}</div>
      <div className="mt-4">
        <Button variant="secondary" onClick={onClear}>
          {t('v2results.clearFilter')}
        </Button>
      </div>
    </Card>
  )
}

/** 빈 안내: 직원 얼굴(시안 R.empty f) · 제목 · 설명 · 새 업무. 얼굴은 결재함·오늘의 업무 빈 화면과 같은 부품 */
function EmptyCard({ face, onNew }: { face: ReactNode; onNew: () => void }) {
  return (
    <div className="bg-card rounded-card flex flex-col items-center p-8 text-center">
      {face}
      <h4 className="mt-3 mb-1 text-lg leading-[26px] font-bold">{t('v2results.empty.title')}</h4>
      <p className="text-muted-foreground m-0 text-sm leading-[22px]">{t('v2results.empty.desc')}</p>
      <Button className="mt-4" onClick={onNew}>
        <PlusIcon />
        {t('shell.newTask')}
      </Button>
    </div>
  )
}

function NoMatchCard({ onClear }: { onClear: () => void }) {
  return (
    <div className="bg-card rounded-card flex flex-col items-center p-8 text-center">
      <h4 className="mt-0 mb-1 text-lg leading-[26px] font-bold">{t('v2results.noMatch.title')}</h4>
      <p className="text-muted-foreground m-0 text-sm leading-[22px]">{t('v2results.noMatch.desc')}</p>
      <Button variant="secondary" className="mt-4" onClick={onClear}>
        {t('v2results.clearFilter')}
      </Button>
    </div>
  )
}

/** 불러오는 중: 글자 안내 + 목록·상세·오른쪽 뼈대 (시안 loading) */
function LoadingState({ isItems }: { isItems: boolean }) {
  if (isItems)
    return (
      <>
        <LoadingNote>{t('v2results.loading')}</LoadingNote>
        <CardsSkeleton />
      </>
    )
  return (
    <>
      <LoadingNote>{t('v2results.loading')}</LoadingNote>
      <div
        aria-hidden
        className="grid grid-cols-1 items-start gap-4 @min-[680px]/page:grid-cols-[minmax(260px,42%)_minmax(0,1fr)] @min-[832px]/page:grid-cols-[320px_minmax(0,1fr)] @min-[832px]/page:gap-6 @min-[1180px]/page:grid-cols-[320px_minmax(0,1fr)_240px]"
      >
        <Pane>
          <div className="px-4 pt-4 pb-1 text-[15px] leading-[22px] font-bold">{t('v2results.listTitle')}</div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex min-h-16 items-start gap-3 px-4 py-3">
              <span className="size-8 shrink-0 rounded-full bg-(--surface-2)" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="w-4/5" />
                <Skeleton className="w-[55%]" />
              </div>
            </div>
          ))}
        </Pane>
        <Pane className="phone:hidden flex flex-col gap-3 p-5 @max-[680px]/page:hidden">
          <Skeleton className="h-5 w-[45%]" />
          <Skeleton className="w-4/5" />
          <Skeleton className="w-[55%]" />
          <Skeleton className="h-[180px]" />
        </Pane>
        <Card className="hidden @min-[1180px]/page:block">
          <Skeleton className="h-[120px]" />
        </Card>
      </div>
    </>
  )
}

/** 목록을 받지 못함: 실패 상자 + 다시 시도 */
function LoadFailState() {
  const [isBusy, setIsBusy] = useState(false)
  const retry = async () => {
    setIsBusy(true)
    await loadResults() // 또 실패하면 loadResults가 알린다
    setIsBusy(false)
  }
  return (
    <div role="alert" className="rounded-card max-w-[720px] bg-(--err-bg) p-4">
      <b className="block text-sm leading-5 text-(--err)">! {t('v2results.loadFail.title')}</b>
      <div className="mt-0.5 text-[13px] leading-5">{t('v2results.loadFail.desc')}</div>
      <Button variant="secondary" className="mt-3" disabled={isBusy} onClick={() => void retry()}>
        <RotateCwIcon />
        {t('v2results.retry')}
      </Button>
    </div>
  )
}
