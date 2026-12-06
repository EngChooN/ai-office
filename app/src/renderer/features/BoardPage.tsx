// 업무 보드 B안 '내 차례 / 직원이 하는 일' (2026-12-04 대표 확정, 시안 report/a/board.js · board/board-process.html).
// 대표가 답하거나 확인할 카드(대표 답 기다림·검토)는 '내 차례'로 맨 위, 진행 중·대기(실패 포함)는 '직원이 하는 일'로 아래,
// 완료는 '완료 N건 보기'로 접는다. 카드마다 5단계 막대. 새 업무는 창으로(＋ 새 업무), 칸 옮기기는 카드 ⋯ 메뉴의 '단계 바꾸기'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronRightIcon, CircleAlertIcon, HourglassIcon, PlayIcon, PlusIcon, RotateCwIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { Badge } from '@/components/ui/badge'
import { DuoIcon } from '@/components/duo-icon'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { isAbsorbedOpen } from '@shared/planTasks'
import { isQuitTask } from '@shared/taskQuit'
import { t } from '@shared/i18n'
import type { ProcessRun, ReReview, Task } from '@shared/types'
import { useManualLabelOf } from '@/components/slash-menu'
import { usePageSearch } from '@/mobile/ui'
import { FirstHint } from './FirstHint'
import { navTourTarget } from './nav'
import { useNow } from './status'
import { Avatar } from './StaffCard'
import {
  activeRuns, groupBoard, isFailed, isFreshReviewed, MANY_TASKS, matchesFilter, mineSummary, PAGE_SIZE, shownCount, weekStart, workSummary, type BoardGroup,
} from './work/boardModel'
import { BoardCard } from './work/BoardCard'
import { sinceLabel } from './work/parts'
import { closeWorkCard, openManualStep, openWaitList, openWorkCard, runWork, useWorkUi } from './work/workUi'
import { TaskCardDialog } from './work/TaskCardDialog'
import { PresenceList } from '@/components/presence-list'

const NO_TASKS: Task[] = []
type Seg = 'all' | 'mine'

export function BoardPage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const tasks = useOffice((s) => s.tasks)
  const staff = useOffice((s) => s.staff)
  const labs = useOffice((s) => s.labs)
  const runs = useOffice((s) => s.runs)
  const openNewTask = useOffice((s) => s.openNewTask)
  const now = useNow(60_000)
  const [seg, setSeg] = useState<Seg>('all')
  const [labId, setLabId] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [isWeek, setIsWeek] = useState(false)
  const [query, setQuery] = useState('')
  // 폰 찾기 칸: 위 막대 오른쪽 찾기 버튼 하나로 펼친다 (시안 board phoneActions — 본문 안 찾기 버튼은 두지 않는다)
  const search = usePageSearch(query)
  const [pages, setPages] = useState<Record<BoardGroup, number>>({ mine: 0, work: 0, done: 0 })
  const [isDoneOpen, setIsDoneOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const selectedId = useWorkUi((s) => s.card?.taskId ?? null)
  const onMenu = useCallback((id: string | null) => setMenuId(id), [])

  // 카드마다 전체 목록을 뒤지지 않게 id→카드, 부모→하위 카드, 카드→매뉴얼 실행 표를 한 번만 만든다
  const { byId, childrenOf } = useMemo(() => {
    const byId = new Map(tasks.map((tk) => [tk.id, tk]))
    const childrenOf = new Map<string, Task[]>()
    for (const tk of tasks) {
      if (!tk.parentId) continue
      const list = childrenOf.get(tk.parentId)
      if (list) list.push(tk)
      else childrenOf.set(tk.parentId, [tk])
    }
    return { byId, childrenOf }
  }, [tasks])
  const runOf = useMemo(() => {
    const m = new Map<string, ProcessRun>()
    for (const r of runs) if (r.taskId && r.status !== 'stopped' && r.status !== 'done' && (!m.has(r.taskId) || m.get(r.taskId)!.updatedAt < r.updatedAt)) m.set(r.taskId, r)
    return m
  }, [runs])
  const staffById = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff])
  // 기획에 묶인 카드는 기획 카드 상세에서만 보인다 (기획이 끝나면 함께 완료)
  const visible = useMemo(() => tasks.filter((tk) => !isAbsorbedOpen(tk, tk.parentId ? byId.get(tk.parentId) : undefined)), [tasks, byId])
  const nameOf = useCallback((id: string | null) => (id ? (staffById.get(id)?.name ?? '') : ''), [staffById])
  const filtered = useMemo(() => visible.filter((tk) => matchesFilter(tk, { query, labId, assigneeId }, nameOf)), [visible, query, labId, assigneeId, nameOf])
  const groups = useMemo(() => {
    const g = groupBoard(filtered)
    if (isWeek) g.done = g.done.filter((tk) => tk.updatedAt >= weekStart(now))
    return g
  }, [filtered, isWeek, now])
  // 완료 묶음의 수: 그만둔 카드는 완료 수에서 빼고 '그만둠 n개'로 따로 (카드는 묶음 안에 회색 배지로 그대로)
  const doneQuit = useMemo(() => groups.done.filter(isQuitTask).length, [groups.done])
  const doneSuffix = doneQuit > 0 ? ` · ${t('common.quitCount', { n: doneQuit })}` : ''
  const allMine = useMemo(() => groupBoard(visible).mine.length, [visible])
  const failed = useMemo(() => visible.filter(isFailed).sort((a, b) => (b.failure?.at ?? 0) - (a.failure?.at ?? 0)), [visible])
  const assignees = useMemo(() => staff.filter((s) => s.kind === 'hired' && !s.isQuick), [staff])
  // 방금 검토를 끝낸 카드가 생기면 완료 묶음을 펼쳐 초록 카드를 보여 준다 (시안 board done)
  const freshId = useMemo(() => groups.done.find((tk) => isFreshReviewed(tk, now))?.id ?? null, [groups.done, now])
  useEffect(() => {
    if (freshId) setIsDoneOpen(true)
  }, [freshId])

  // 메뉴가 열린 카드가 사라지면 닫는다
  useEffect(() => {
    if (menuId && !byId.has(menuId)) setMenuId(null)
  }, [menuId, byId])
  // 거르기를 바꾸면 '모두 보기'를 접는다
  useEffect(() => setPages({ mine: 0, work: 0, done: 0 }), [query, labId, assigneeId, seg, isWeek])

  const card = (tk: Task) => (
    <BoardCard
      key={tk.id}
      task={tk}
      parent={tk.parentId ? byId.get(tk.parentId) : undefined}
      subtasks={childrenOf.get(tk.id) ?? NO_TASKS}
      assignee={tk.assigneeId ? staffById.get(tk.assigneeId) : undefined}
      run={runOf.get(tk.id)}
      now={now}
      isSelected={selectedId === tk.id}
      isMenuOpen={menuId === tk.id}
      isUnder={menuId !== null && menuId !== tk.id}
      onMenu={onMenu}
    />
  )
  const isUnder = menuId !== null
  const isMany = visible.length > MANY_TASKS
  const hasFilter = Boolean(query || labId || assigneeId || isWeek)

  const actions = (
    <>
      <label className="relative phone:hidden">
        <span className="sr-only">{t('wk.board.search')}</span>
        <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('wk.board.search')} className="h-10 w-[200px] pl-9" />
      </label>
      <Button type="button" onClick={() => openNewTask()} className="phone:hidden">
        <PlusIcon />
        {t('wk.board.new')}
      </Button>
    </>
  )

  return (
    <Page title={t('board.title')} description={t('wk.board.desc')} actions={actions} isPhoneHeadHidden className="flex flex-col gap-4">
      {/* 처음 열 때 한 번: 사이드바 '업무 보드' 옆 (폰은 화면 아래) */}
      <FirstHint id="board" target={navTourTarget('board')} sides={['right', 'below']} />
      {search.isShown && (
        <label className="hidden phone:block">
          <span className="sr-only">{t('wk.board.search')}</span>
          <Input ref={search.ref} type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('wk.board.search')} />
        </label>
      )}
      {!isLoaded ? (
        <BoardLoading />
      ) : visible.length === 0 ? (
        <BoardEmpty onNew={() => openNewTask()} />
      ) : (
        <>
          {failed.length > 0 && <FailBand failed={failed} />}
          <ManualRuns now={now} />
          {/* 폰: 첫 줄 전체/내 차례, 둘째 줄 프로젝트·담당 (시안 board.js) — 묶음 칸을 한 줄 전체로. PC는 한 줄로 이어 감싼다 */}
          <div className="flex flex-wrap items-center gap-2" aria-hidden={isUnder || undefined}>
            <div className="phone:w-full">
              <Segmented<Seg>
                aria-label={t('wk.board.filter')}
                value={seg}
                onValueChange={setSeg}
                options={[
                  { value: 'all', label: t('wk.board.all', { n: visible.length }) },
                  {
                    value: 'mine',
                    label: (
                      <>
                        <HourglassIcon aria-hidden className="size-4" />
                        {t('wk.board.mineSeg', { n: allMine })}
                      </>
                    ),
                  },
                ]}
              />
            </div>
            {labs.length > 0 && (
              <ChipSelect label={t('wk.board.project', { name: labs.find((l) => l.id === labId)?.name ?? t('wk.board.anyAll') })} value={labId} onChange={setLabId}>
                <option value="">{t('wk.board.anyAll')}</option>
                {labs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </ChipSelect>
            )}
            <ChipSelect label={t('wk.board.assignee', { name: assigneeId === 'none' ? t('wk.meta.none') : (staffById.get(assigneeId)?.name ?? t('wk.board.anyAll')) })} value={assigneeId} onChange={setAssigneeId}>
              <option value="">{t('wk.board.anyAll')}</option>
              <option value="none">{t('wk.meta.none')}</option>
              {assignees.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </ChipSelect>
            {(isMany || isWeek) && (
              <ChipSelect label={t('wk.board.period', { name: isWeek ? t('wk.board.periodWeek') : t('wk.board.anyAll') })} value={isWeek ? 'week' : ''} onChange={(v) => setIsWeek(v === 'week')}>
                <option value="">{t('wk.board.anyAll')}</option>
                <option value="week">{t('wk.board.periodWeek')}</option>
              </ChipSelect>
            )}
          </div>
          {hasFilter && filtered.length === 0 ? (
            <GroupEmpty>{t('wk.board.noMatch')}</GroupEmpty>
          ) : (
            <>
              <MineGroup tasks={groups.mine} now={now} pages={pages.mine} setPages={(n) => setPages((p) => ({ ...p, mine: n }))} card={card} isFirst={visible.every((tk) => tk.status === 'todo')} hasFresh={freshId !== null} />
              {seg === 'all' && (
                <>
                  <WorkGroup tasks={groups.work} pages={pages.work} setPages={(n) => setPages((p) => ({ ...p, work: n }))} card={card} isUnder={isUnder} />
                  <details open={isDoneOpen} onToggle={(e) => setIsDoneOpen(e.currentTarget.open)} aria-hidden={(isUnder && !groups.done.some((tk) => tk.id === menuId)) || undefined} className="group rounded-(--r-card) bg-(--surface) px-4 shadow-(--shadow-card) open:pb-3">
                    <summary className="text-primary flex min-h-12 cursor-pointer list-none items-center gap-2 text-[15px] leading-[22px] font-semibold group-open:mb-2 phone:text-base [&::-webkit-details-marker]:hidden">
                      <span aria-hidden className="w-4 group-open:hidden">
                        ＋
                      </span>
                      <span aria-hidden className="hidden w-4 group-open:inline">
                        −
                      </span>
                      {t('wk.done.show', { n: groups.done.length - doneQuit })}
                      {doneSuffix}
                    </summary>
                    {isDoneOpen && (
                      <div className="flex flex-col gap-2">
                        <CardGrid><PresenceList>{groups.done.slice(0, shownCount('done', groups.done.length, pages.done)).map(card)}</PresenceList></CardGrid>
                        <MoreLinks group="done" total={groups.done.length} pages={pages.done} setPages={(n) => setPages((p) => ({ ...p, done: n }))} moreKey="wk.done.more" moreN={groups.done.length - doneQuit} moreSuffix={doneSuffix} />
                      </div>
                    )}
                  </details>
                </>
              )}
              {isMany && <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-sm">{t('wk.board.manyNote')}</p>}
            </>
          )}
        </>
      )}
    </Page>
  )
}

/** 거르기 칩 모양 선택칸: 회색 알약에 '프로젝트: 전체 ▾' — 투명한 네이티브 선택칸을 위에 겹쳐 누름·키보드를 받는다 */
function ChipSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <span
      className={cn(
        'relative inline-flex min-h-10 max-w-64 shrink-0 items-center gap-1.5 rounded-(--r-pill) px-4 text-[13px] font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus) has-[:focus-visible]:outline-solid phone:min-h-12 phone:text-base',
        value ? 'bg-foreground text-white dark:bg-(--sel) dark:text-foreground' : 'bg-(--fill) text-foreground hover:bg-(--fill-hover)',
      )}
    >
      <span className="truncate">{label}</span>
      <ChevronDownIcon aria-hidden className="size-4 shrink-0" />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0">
        {children}
      </select>
    </span>
  )
}

function GroupHead({ title, n, hint }: { title: string; n: number | string; hint: ReactNode }) {
  return (
    <>
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <h2 className="m-0 text-lg leading-[26px] font-bold">{title}</h2>
        <span className="text-base leading-6 font-bold">{typeof n === 'number' ? t('wk.count', { n }) : n}</span>
      </div>
      <p className="text-muted-foreground m-0 text-[13px] leading-5 phone:text-sm phone:leading-[22px]">{hint}</p>
    </>
  )
}

function GroupEmpty({ children }: { children: ReactNode }) {
  return <div className="text-muted-foreground rounded-(--r-card) bg-(--surface) px-3 py-5 text-center text-sm leading-[22px] phone:text-base">{children}</div>
}

/** moreN·moreSuffix: '모두 보기'에 적을 수가 카드 수와 다를 때 (완료 묶음 — 그만둠을 빼고 '· 그만둠 n개'를 덧붙임) */
function MoreLinks({ group, total, pages, setPages, moreKey, moreN = total, moreSuffix = '' }: { group: BoardGroup; total: number; pages: number; setPages: (n: number) => void; moreKey: 'wk.mine.more' | 'wk.work.more' | 'wk.done.more'; moreN?: number; moreSuffix?: string }) {
  const shown = shownCount(group, total, pages)
  if (total <= shownCount(group, total, 0)) return null
  const linkClass = 'text-primary focus-ring min-h-10 rounded-full px-3 text-sm font-semibold hover:bg-(--fill) phone:min-h-12 phone:text-base'
  return (
    <div className="flex flex-wrap justify-center gap-2 rounded-(--r-in) bg-(--surface)">
      {pages === 0 ? (
        <button type="button" className={linkClass} onClick={() => setPages(1)}>
          {t(moreKey, { n: moreN })}
          {moreSuffix}
          <ChevronRightIcon aria-hidden className="ml-0.5 inline size-4 align-[-3px]" />
        </button>
      ) : (
        <>
          {shown < total && (
            <button type="button" className={linkClass} onClick={() => setPages(pages + 1)}>
              {t('wk.group.next', { n: total - shown })}
            </button>
          )}
          <button type="button" className={linkClass} onClick={() => setPages(0)}>
            {t('wk.group.less')}
          </button>
        </>
      )}
    </div>
  )
}

/** 카드 목록 (12-06 8단계 A안): 순서는 그대로, 넓은 보드에선 2~3열. 열 수는 창이 아니라 보드 폭(@container/page)으로 — 직원 패널을 열면 줄어든다 */
/** 카드 칸. 안의 카드는 PresenceList로 감싸 새 카드는 올라오고 빠진 카드는 작아지며 사라진다 (29절) */
function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 grid-cols-1 gap-2 @min-[760px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-3">{children}</div>
}

function MineGroup({ tasks, now, pages, setPages, card, isFirst, hasFresh }: { tasks: Task[]; now: number; pages: number; setPages: (n: number) => void; card: (tk: Task) => ReactNode; isFirst: boolean; hasFresh: boolean }) {
  const sum = mineSummary(tasks)
  const parts = [
    sum.plans && t('wk.mine.sumPlans', { n: sum.plans }),
    sum.reviews && t('wk.mine.sumReviews', { n: sum.reviews }),
    sum.asks && t('wk.mine.sumAsks', { n: sum.asks }),
    sum.oldest && t('wk.mine.sumOldest', { time: sinceLabel(sum.oldest, now) }),
  ].filter(Boolean)
  const hint = (
    <>
      {parts.length ? parts.join(' · ') : t('wk.mine.hint')}
      {tasks.length > 1 && (
        <>
          {' · '}
          <button type="button" onClick={openWaitList} className="text-primary focus-ring rounded-sm font-semibold hover:underline phone:min-h-12">
            {t('wk.mine.openList')}
          </button>
        </>
      )}
    </>
  )
  return (
    <section aria-label={`${t('wk.mine.title')} ${t('wk.count', { n: tasks.length })}`} className="flex min-w-0 flex-col gap-2">
      <GroupHead title={t('wk.mine.title')} n={tasks.length} hint={hint} />
      {tasks.length === 0 ? (
        <GroupEmpty>
          {isFirst ? t('wk.mine.emptyFirst') : (
            <>
              <DuoIcon name="done" size={16} className="mr-1 inline align-[-3px]" />
              {t(hasFresh ? 'wk.mine.emptyFresh' : 'wk.mine.empty')}
            </>
          )}
        </GroupEmpty>
      ) : (
        <CardGrid><PresenceList>{tasks.slice(0, shownCount('mine', tasks.length, pages)).map(card)}</PresenceList></CardGrid>
      )}
      <MoreLinks group="mine" total={tasks.length} pages={pages} setPages={setPages} moreKey="wk.mine.more" />
    </section>
  )
}

function WorkGroup({ tasks, pages, setPages, card, isUnder }: { tasks: Task[]; pages: number; setPages: (n: number) => void; card: (tk: Task) => ReactNode; isUnder: boolean }) {
  const sum = workSummary(tasks)
  const ready = tasks.filter((tk) => tk.status === 'todo' && tk.assigneeId)
  return (
    <section aria-label={`${t('wk.work.title')} ${t('wk.count', { n: tasks.length })}`} className="flex min-w-0 flex-col gap-2">
      <GroupHead title={t('wk.work.title')} n={tasks.length} hint={`${t('wk.work.hint', { doing: sum.doing, waiting: sum.waiting })}${sum.failed ? ` ${t('wk.work.hintFail', { n: sum.failed })}` : ''}`} />
      {ready.length > 0 && (
        <div aria-hidden={isUnder || undefined} className="flex flex-wrap items-center gap-2 rounded-(--r-in) bg-(--surface) px-2.5 py-2 text-[13px] leading-5 font-semibold phone:text-base">
          <span className="min-w-0 flex-[1_1_120px]">{t('wk.work.allGo', { n: ready.length })}</span>
          <Button type="button" variant="secondary" onClick={() => void runWork(t('wk.work.title'), () => window.office.startTasks(ready.map((tk) => tk.id)))}>
            <PlayIcon />
            {t('wk.work.startAll', { n: ready.length })}
          </Button>
        </div>
      )}
      {tasks.length === 0 ? <GroupEmpty>{t('wk.work.empty')}</GroupEmpty> : <CardGrid><PresenceList>{tasks.slice(0, shownCount('work', tasks.length, pages)).map(card)}</PresenceList></CardGrid>}
      <MoreLinks group="work" total={tasks.length} pages={pages} setPages={setPages} moreKey="wk.work.more" />
    </section>
  )
}

/** 맨 위 빨간 띠: 끝내지 못하고 대기로 돌아온 일 (담당 있는 실패 카드를 모두 다시 맡긴다) */
function FailBand({ failed }: { failed: Task[] }) {
  const first = failed[0]
  const retry = failed.filter((tk) => tk.assigneeId)
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--r-card) bg-(--err-bg) px-4 py-3">
      <CircleAlertIcon aria-hidden className="size-5 shrink-0 text-(--err)" />
      <div className="min-w-0 flex-[1_1_240px] text-sm leading-5 phone:text-base phone:leading-6">
        <b className="block text-(--err)">{t('wk.failBand.title', { n: failed.length })}</b>
        <span className="[overflow-wrap:anywhere]">
          {first.title}
          {first.failure?.reason ? `: ${first.failure.reason}` : ''}
          {failed.length > 1 ? ` · ${t('wk.failBand.more', { n: failed.length - 1 })}` : ''}
        </span>
      </div>
      {retry.length > 0 && (
        <Button type="button" variant="secondary" onClick={() => void runWork(first.title, async () => { for (const tk of retry) await window.office.assignTask(tk.id, tk.assigneeId!) })}>
          <RotateCwIcon />
          {t('wk.act.retry')}
        </Button>
      )}
    </div>
  )
}

/** 매뉴얼로 진행 중 구역 (B5-②): PC는 펼친 판, 폰은 접힌 한 줄(48px) */
function ManualRuns({ now }: { now: number }) {
  const allRuns = useOffice((s) => s.runs)
  const runs = useMemo(() => activeRuns(allRuns, now), [allRuns, now])
  const staff = useOffice((s) => s.staff)
  const labelOf = useManualLabelOf()
  if (runs.length === 0) return null
  const checking = runs.filter((r) => r.status === 'checking').length
  const failedN = runs.filter((r) => r.status === 'failed').length
  // '확인 필요 1 · 실패 1' — 0인 쪽은 뺀다
  const note = [checking > 0 && t('wk.manual.noteCheck', { n: checking }), failedN > 0 && t('wk.manual.noteFail', { n: failedN })].filter(Boolean).join(' · ')
  const rows = runs.map((r) => {
    const step = r.steps[r.stepIndex]
    const who = staff.find((s) => s.id === r.currentStaffId)?.name ?? r.history[r.history.length - 1]?.staffName ?? ''
    const i = Math.min(r.stepIndex + 1, r.steps.length)
    const next = r.steps[r.stepIndex + 1]
    const sub =
      r.status === 'checking'
        ? next
          ? t('wk.manual.stepDone', { i, step: step?.title ?? '', name: who, next: next.title })
          : t('wk.manual.step', { i, step: step?.title ?? '', name: who })
        : `${t('wk.manual.step', { i, step: step?.title ?? '', name: who })}${r.status === 'failed' && r.failReason ? ` · ${r.failReason}` : ''}`
    return (
      <div key={r.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-(--line) px-4 py-2.5">
        <div className="min-w-0 flex-[1_1_200px]">
          <b className="block text-sm leading-5 [overflow-wrap:anywhere] phone:text-base phone:leading-6">{labelOf(r.manualName)}</b>
          <span className="text-muted-foreground text-xs leading-[18px] phone:text-base phone:leading-6">{sub}</span>
        </div>
        <span role="img" aria-label={t('wk.manual.dots', { i, n: r.steps.length })} className="text-primary text-[13px] font-bold tracking-[1px] whitespace-nowrap phone:text-base">
          {'●'.repeat(i)}
          {'○'.repeat(Math.max(0, r.steps.length - i))}
          <em className="text-muted-foreground ml-1 font-semibold tracking-normal not-italic">
            {i}/{r.steps.length}
          </em>
        </span>
        {r.status === 'checking' ? <Badge variant="wait">{t('wk.stage.awaitingUser')}</Badge> : r.status === 'failed' ? <Badge variant="err">{t('wk.manual.failed')}</Badge> : <Badge variant="info">{t('wk.stage.working')}</Badge>}
        {r.status === 'checking' && (
          <Button type="button" variant="secondary" onClick={() => openManualStep(r.id)}>
            {t('wk.act.check')}
          </Button>
        )}
        {r.status === 'failed' && (
          <Button type="button" variant="secondary" onClick={() => void runWork(labelOf(r.manualName), () => window.office.retryRun(r.id))}>
            <RotateCwIcon />
            {t('wk.act.retry')}
          </Button>
        )}
      </div>
    )
  })
  const title = (
    <>
      <DuoIcon name="manual" size={18} />
      {t('wk.manual.title', { n: runs.length })}
    </>
  )
  return (
    <>
      <section className="rounded-(--r-card) bg-(--surface) pt-4 shadow-(--shadow-card) phone:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pb-2">
          <h2 className="m-0 flex items-center gap-1.5 text-base leading-6 font-bold">{title}</h2>
          {note && <span className="text-muted-foreground text-[13px]">{note}</span>}
        </div>
        {rows}
      </section>
      <details className="group hidden rounded-(--r-card) bg-(--surface) phone:block">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-2 text-base leading-6 font-semibold [&::-webkit-details-marker]:hidden">
          {title}
          {note && <span className="text-muted-foreground font-normal"> · {note}</span>}
          <ChevronRightIcon aria-hidden className="ml-auto size-4 rotate-90 group-open:-rotate-90" />
        </summary>
        {rows}
      </details>
    </>
  )
}

function BoardLoading() {
  const sk = (n: number) =>
    Array.from({ length: n }, (_, i) => (
      <div key={i} aria-hidden className="flex flex-col gap-2 rounded-(--r-card) bg-(--surface) p-3">
        <span className="h-4 w-3/5 animate-pulse rounded-full bg-(--fill) motion-reduce:animate-none" />
        <span className="h-3 w-2/5 animate-pulse rounded-full bg-(--fill) motion-reduce:animate-none" />
      </div>
    ))
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <p role="status" className="text-muted-foreground m-0 flex items-center gap-2 text-sm phone:text-base">
        <span aria-hidden className="border-primary/30 border-t-primary size-4 animate-spin rounded-full border-2 motion-reduce:animate-none" />
        {t('wk.board.loading')}
      </p>
      <section className="flex flex-col gap-2">
        <GroupHead title={t('wk.mine.title')} n="–" hint={t('wk.mine.hint')} />
        {sk(2)}
      </section>
      <section className="flex flex-col gap-2">
        <GroupHead title={t('wk.work.title')} n="–" hint={t('wk.board.loadingHint')} />
        {sk(3)}
      </section>
    </div>
  )
}

function BoardEmpty({ onNew }: { onNew: () => void }) {
  const face = useOffice((s) => s.staff.find((x) => x.kind === 'hired' && !x.isQuick))
  return (
    <>
      <section className="flex flex-col gap-2">
        <GroupHead title={t('wk.mine.title')} n={0} hint={t('wk.mine.hint')} />
        <GroupEmpty>{t('wk.mine.emptyFirst')}</GroupEmpty>
      </section>
      <section className="flex flex-col gap-2">
        <GroupHead title={t('wk.work.title')} n={0} hint={t('wk.work.hintEmpty')} />
        <div className="flex flex-col items-center gap-3 rounded-(--r-card) bg-(--surface) px-6 py-8 text-center">
          {face && <Avatar avatar={face.avatar} name={face.name} teamId={face.teamId} className="size-14" />}
          <h3 className="m-0 text-lg leading-[26px] font-bold">{t('wk.empty.title')}</h3>
          <p className="text-muted-foreground m-0 max-w-md text-sm leading-[22px] phone:text-base phone:leading-6">{t('wk.empty.desc')}</p>
          <Button type="button" onClick={onNew}>
            <PlusIcon />
            {t('wk.board.new')}
          </Button>
        </div>
      </section>
      <div className="text-primary rounded-(--r-card) bg-(--surface) px-4 py-3 text-[15px] font-semibold shadow-(--shadow-card)">{t('wk.done.show', { n: 0 })}</div>
    </>
  )
}

/** 보드를 켜 둔 채 커밋만 바뀌어도 '재검토 필요'가 따라오게 다시 묻는 간격 */
const REREVIEW_POLL_MS = 30_000

/** 카드 id → '재검토 필요' 값. 카드 목록이 바뀔 때·창으로 돌아올 때·30초마다 새로 묻고, 늦게 온 옛 답은 버린다 (실패하면 표시 없음) */
export function useReReviews(tasks: Task[]) {
  const [reReviews, setReReviews] = useState<Record<string, ReReview>>({})
  const hasReviewCommit = tasks.some((tk) => tk.work?.reviewCommit)
  useEffect(() => {
    if (!hasReviewCommit) return setReReviews({})
    let isCurrent = true
    let seq = 0
    const ask = () => {
      const mine = ++seq
      window.office.taskReReviews().then(
        (r) => isCurrent && mine === seq && setReReviews(r),
        () => isCurrent && mine === seq && setReReviews({}),
      )
    }
    ask()
    const timer = setInterval(ask, REREVIEW_POLL_MS)
    window.addEventListener('focus', ask)
    return () => {
      isCurrent = false
      clearInterval(timer)
      window.removeEventListener('focus', ask)
    }
  }, [tasks, hasReviewCommit])
  return reReviews
}

/** 카드 상세 (회의실 '결과 보기'도 이 창으로) — 업무 카드 창(TaskCardDialog)을 열고 닫기만 밖에서 정한다 */
export function TaskDetail({ task, isOpen, onOpenChange }: { task: Task; subtasks?: Task[]; reReview?: ReReview; isOpen: boolean; onOpenChange: (isOpen: boolean) => void }) {
  return <TaskCardDialog taskId={task.id} open={isOpen} onOpenChange={onOpenChange} />
}

// 보드 밖(오늘의 업무·결재함)에서 카드 상세를 열 때
export { openWorkCard, closeWorkCard }
