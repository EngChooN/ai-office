// 보고·결과물 (시안 docs/design-refresh/renewal/report/a/results.js): 끝난 업무의 결과·보고·첨부·관련 대화를 업무별로 한곳에.
// PC: 거르기 줄 → 목록 320 + 상세 (+ 1400 이상 오른쪽 요약 240) / 폰·좁은 창: 목록 한 칸, 줄을 누르면 상세 화면 + 아래 고정 행동
// 상황: loading(뼈대) · empty(새 업무) · 결과 없음(필터 지우기) · error(불러오기 실패 / 결과 열기 실패 상자+알림) · done(막 모인 결과 상자+알림) · long(더 보기·보고 복사) · many(건수·큰 날짜 묶음·더 보기)
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarIcon, CheckIcon, ChevronRightIcon, FilterIcon, MicIcon, MoreHorizontalIcon, PlusIcon, RotateCwIcon, SearchIcon } from 'lucide-react'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Button } from '@/components/ui/button'
import { filterPillClass } from '@/components/ui/filter-pill'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { FloatLayer } from '@/components/ui/layer'
import { openDemoDay } from '@/features/DemoStageHost'
import { Face as StaffFace, PaneTabs } from '@/features/today/parts'
import { openWorkCard } from '@/features/work/workUi'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice, useWorkMode } from '@/store'
import type { GalleryEntry, GalleryPeriod } from '@shared/gallery'
import { countsAsStaff } from '@shared/quickChat'
import {
  DEFAULT_RESULTS_FILTER,
  RESULT_KINDS,
  RESULTS_PAGE,
  attachmentCount,
  filterResults,
  groupByDay,
  isFiltered,
  resultBadge,
  resultKinds,
  resultsStats,
  type DayKey,
  type ResultKind,
  type ResultsFilter,
} from '@shared/resultsView'
import { fmtDate, fmtNumber, t } from '@shared/i18n'
import { isQuitTask } from '@shared/taskQuit'
import { Card, DeviceDot, Face, KindChip, Label, LoadingNote, Pane, ResultBadge, Skeleton, dayText, whenText } from './parts'
import { ResultDetail, openTaskOnBoard } from './ResultDetail'
import { loadResults, useResultDevice, useResults, useResultsSync, type ResultDevice } from './useResults'
import { PhoneSearch } from '@/components/ui/phone-search'

type ResultState = ReturnType<typeof resultBadge>

const PERIODS: GalleryPeriod[] = ['week', 'month', 'all']

/**
 * 한 칸 배치(폰·본문 폭 680 미만, 시안 theme.css .split): 목록만 보이고 줄을 누르면 상세만 보인다.
 * 배치 판정은 CSS(phone: 변형·화면 틀 폭 @container/page)에서만 한다 — 창 폭이 아니라 본문 폭이라 직원 패널을 넓혀 본문이 줄어도 칸이 겹치지 않는다.
 * 680·832·1180 = 패널을 닫았을 때 예전 창 폭 768·1024·1400에서 메뉴판 폭을 뺀 값.
 * 상세를 연 동안 목록 쪽을 감추는 클래스 / 연 적 없으면 상세 쪽을 감추는 클래스
 */
const SINGLE_HIDE = 'phone:hidden @max-[680px]/page:hidden'

export function ResultsPage() {
  useResultsSync()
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isMoreOpen, setIsMoreOpen] = useState(false)

  const updateFilter = (patch: Partial<ResultsFilter>) => {
    setFilter((f) => ({ ...f, ...patch }))
    setLimit(RESULTS_PAGE)
  }
  const clearFilter = (patch: Partial<ResultsFilter> = {}) => {
    setFilter({ ...DEFAULT_RESULTS_FILTER, ...patch })
    setLimit(RESULTS_PAGE)
  }

  const now = Date.now()
  const shown = useMemo(() => filterResults(entries, filter, Date.now()), [entries, filter])
  const groups = useMemo(() => groupByDay(shown, Date.now(), filter.period === 'all' ? 'range' : 'day', limit), [shown, filter.period, limit])
  const stats = useMemo(() => resultsStats(entries, Date.now()), [entries])
  // 결과 줄 배지: 검토 대기 / 완료 / 그만둠 (업무가 지워졌으면 완료)
  const taskStatus = useMemo(() => new Map(tasks.map((x) => [x.id, resultBadge(x.status, isQuitTask(x))])), [tasks])
  // 고른 게 없으면 맨 위 결과 (한 칸 배치에선 줄을 눌러야 상세가 보인다)
  const selected = shown.find((e) => e.id === selectedId) ?? shown[0] ?? null
  const showDetail = isDetailOpen && selected !== null
  const listHide = showDetail && SINGLE_HIDE

  const select = (id: string) => {
    setSelectedId(id)
    setIsDetailOpen(true)
  }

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
    select(e.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickId, status, entries])

  // 검토를 끝낸 카드(검토 → 완료)가 생기면 그 결과를 고르고 알린다 (시안 done)
  const prevStatus = useRef<Map<string, string> | null>(null)
  useEffect(() => {
    const prev = prevStatus.current
    prevStatus.current = new Map(tasks.map((x) => [x.id, x.status]))
    if (!prev) return
    for (const task of tasks) {
      if (task.status !== 'done' || prev.get(task.id) !== 'review') continue
      const e = useResults.getState().entries.find((x) => x.id === task.id)
      if (!e) continue
      setSelectedId(e.id)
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
  const handleDemo = () => {
    setIsMoreOpen(false)
    openDemoDay()
  }
  const openDailyLog = () => {
    setIsMoreOpen(false)
    setView('report')
  }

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

  return (
    <Page title={t('navGroup.results')} description={t('v2results.desc')} actions={headActions}>
      <div className="flex flex-col gap-4">
        <Filters filter={filter} labs={labs} onChange={updateFilter} onMore={() => setIsMoreOpen(true)} className={listHide || undefined} />
        {status === 'ready' && entries.length > 0 && isFiltered(filter) && (
          <MatchLine className={listHide || undefined} total={entries.length} n={shown.length} filter={filter} labName={labs.find((l) => l.id === filter.labId)?.name} onClear={() => clearFilter()} />
        )}
        {status === 'loading' && <LoadingState />}
        {status === 'error' && <LoadFailState />}
        {status === 'ready' && (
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
                isFiltered(filter) ? (
                  <NoMatchCard onClear={() => clearFilter()} />
                ) : (
                  <>
                    <EmptyCard face={emptyFace} onNew={() => openNewTask()} />
                    <FilterHintCard onClear={() => clearFilter({ period: 'all' })} />
                  </>
                )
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
                  onDailyLog={openDailyLog}
                />
              )}
            </div>
            <div className={cn('flex min-w-0 flex-col gap-4', !showDetail && SINGLE_HIDE)}>
              {selected ? (
                <ResultDetail key={selected.id} entry={selected} device={device} onBack={() => setIsDetailOpen(false)} />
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

      {/* 폰 머리 ⋯ (시안 many 폰: 아래 시트 '더 할 일') */}
      <Dialog open={isMoreOpen} onOpenChange={setIsMoreOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('v2results.moreMenu')}</DialogTitle>
            <DialogDescription className="sr-only">{t('v2results.moreMenuAria')}</DialogDescription>
          </DialogHeader>
          <div role="menu" className="flex flex-col">
            {!isWorkMode && (
              <button type="button" role="menuitem" onClick={() => void handleDemo()} className="hover:bg-fill focus-ring flex min-h-12 items-center gap-2.5 rounded-full px-2 text-left text-base">
                <MicIcon className="size-5" />
                {t('v2results.demoOpen')}
              </button>
            )}
            <button type="button" role="menuitem" onClick={openDailyLog} className="hover:bg-fill focus-ring flex min-h-12 items-center gap-2.5 rounded-full px-2 text-left text-base">
              <CalendarIcon className="size-5" />
              {t('v2results.dailyLog')}
            </button>
          </div>
          <Button variant="secondary" size="lg" className="w-full" onClick={() => setIsMoreOpen(false)}>
            {t('common.close')}
          </Button>
        </DialogContent>
      </Dialog>
    </Page>
  )
}

/** 거르기 줄: 찾기 · 기간 묶음 · 종류 · 프로젝트 (시안 .results-filter) */
function Filters({ filter, labs, onChange, onMore, className }: { filter: ResultsFilter; labs: { id: string; name: string }[]; onChange: (patch: Partial<ResultsFilter>) => void; onMore: () => void; className?: string }) {
  const lab = labs.find((l) => l.id === filter.labId)
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center gap-2', className)}>
      {/* 폰: 칸 대신 돋보기 유리 버튼, 누르면 펼침 (108절) */}
      <PhoneSearch query={filter.query} label={t('v2results.search')}>
        <FloatLayer className="relative min-w-0 flex-[1_1_220px] max-w-[360px] phone:max-w-none phone:flex-1">
          <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 z-10 left-4 size-4 -translate-y-1/2" />
          <Input type="search" value={filter.query} onChange={(e) => onChange({ query: e.target.value })} placeholder={t('v2results.search')} aria-label={t('v2results.search')} className="pl-10" />
        </FloatLayer>
      </PhoneSearch>
      {/* 폰 머리 ⋯ (시안 phoneActions): 위 막대는 공통 틀이라 찾기 칸 옆에 둔다 */}
      <Button size="icon" variant="ghost" className="glass glass-btn phone:inline-flex hidden size-12 shrink-0 rounded-full" onClick={onMore} aria-label={t('v2results.moreMenuAria')} aria-haspopup="menu">
        <MoreHorizontalIcon className="size-5" />
      </Button>
      {/* 폰: 칩은 찾기 줄 아래에서 줄을 바꿔 감싼다 — 오른쪽에서 잘리지 않게 (시안 results-filter flex-wrap). PC는 찾기 칸 옆으로 이어 감싼다 */}
      <div className="phone:flex phone:w-full phone:flex-wrap phone:gap-2 contents">
      {/* 기간: 머리 밑 하나만 고르기 줄은 유리 묶음 (25절) */}
      <Segmented
        aria-label={t('payroll.range.label')}
        value={filter.period}
        onValueChange={(p) => onChange({ period: p })}
        options={PERIODS.map((p) => ({ value: p, label: t(`gallery.period.${p}`) }))}
      />
      <PopMenu
        opens="down"
        label={t('v2results.kindFilter', {
          name: filter.kind ? t(`v2results.kind.${filter.kind}`) : t('v2results.all'),
        })}
        buttonClassName={filterPillClass(filter.kind !== null)}
        icon={
          <>
            <FilterIcon />
            {t('v2results.kindFilter', {
              name: filter.kind ? t(`v2results.kind.${filter.kind}`) : t('v2results.all'),
            })}
          </>
        }
      >
        {(close) =>
          [null, ...RESULT_KINDS].map((k: ResultKind | null) => (
            <PopMenuItem
              key={k ?? 'all'}
              icon={<CheckIcon className={cn(filter.kind !== k && 'invisible')} />}
              onClick={() => {
                onChange({ kind: k })
                close()
              }}
            >
              {k ? t(`v2results.kind.${k}`) : t('v2results.all')}
            </PopMenuItem>
          ))
        }
      </PopMenu>
      {labs.length > 0 && (
        <PopMenu
          opens="down"
          label={t('v2results.projFilter', {
            name: lab?.name ?? t('v2results.all'),
          })}
          buttonClassName={filterPillClass(lab !== undefined)}
          icon={t('v2results.projFilter', {
            name: lab?.name ?? t('v2results.all'),
          })}
        >
          {(close) =>
            [null, ...labs].map((l) => (
              <PopMenuItem
                key={l?.id ?? 'all'}
                icon={<CheckIcon className={cn((filter.labId ?? null) !== (l?.id ?? null) && 'invisible')} />}
                onClick={() => {
                  onChange({ labId: l?.id ?? null })
                  close()
                }}
              >
                {l ? l.name : t('v2results.all')}
              </PopMenuItem>
            ))
          }
        </PopMenu>
      )}
      </div>
    </div>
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
    case 'monthOf':
      return fmtDate(key.at, { year: 'numeric', month: 'long' })
  }
}

/** 목록 판: 탭 '업무별 결과 n · 하루 기록' → 머리 '완료·보관 n' → 날짜 묶음 → 줄 → 'n건 더 보기' (시안 results.js list()) */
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
  onDailyLog,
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
  onDailyLog: () => void
}) {
  const isRange = filter.period === 'all'
  const note = filter.query.trim()
    ? t('v2results.noteSearch', { q: filter.query.trim() })
    : t('v2results.note', {
        period: filter.period === 'all' ? t('v2results.allPeriod') : t(`gallery.period.${filter.period}`),
      })
  return (
    <Pane>
      {/* 하루 기록은 따로 화면(report)이라 탭을 누르면 그 화면으로 간다 — 위쪽 묶음 탭 줄 대신 (navGroups OWN_TAB_VIEWS) */}
      <PaneTabs<'byTask' | 'dailyLog'>
        label={t('v2results.tabs')}
        memoryKey="results"
        value="byTask"
        onChange={(v) => v === 'dailyLog' && onDailyLog()}
        options={[
          { value: 'byTask', label: t('v2results.tab.byTask'), n: fmtNumber(count) },
          { value: 'dailyLog', label: t('v2results.tab.dailyLog') },
        ]}
      />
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
function LoadingState() {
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
