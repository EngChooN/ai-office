// 오늘의 업무(첫 화면) — 시안 report/a/today.js.
// 목록: 처리 대기(내가 할 일) → 작성하던 업무 지시(이어서 하기) → 진행 중(AI가 하는 일). 오른쪽(넓은 PC): 사무실 숫자 · 최근 결과.
// 상세: 고른 줄(처리 대기는 결재함과 같은 상세 부품). 폰은 목록 1칸, 상세는 새 화면(뒤로 '오늘').
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircleIcon, CheckIcon, CircleMinusIcon, CoffeeIcon, HourglassIcon, PlayIcon, PlusIcon, RotateCcwIcon, SearchIcon, SendIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FilterMenu } from '@/components/filter-menu'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Page } from '@/components/ui/page'
import { readDraft, writeDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useOffice, useWorkMode } from '@/store'
import type { Staff, Task } from '@shared/types'
import type { GalleryEntry } from '@shared/gallery'
import { isDoneNotQuit, isQuitTask } from '@shared/taskQuit'
import { countKinds, currentTaskOf, doneTasks, matchesQuery, pendingQueue, planProgress, runningStaff, wasReviewed, type PendingItem, type PendingKind } from '@shared/todayQueue'
import { doingOf } from '../chatRoomHooks'
import { countsAsStaff } from '@shared/quickChat'
import { isShownWorking } from '@shared/delegation'
import { fmtDate, t } from '@shared/i18n'
import { limitReasonText } from '@shared/limitReason'
import { friendlyToastText } from '@shared/ipcError'
import { useNow } from '../status'
import { PRESENCE_DOT_CLASS, badgeKindOf, heldStaffIds, statusCounts } from '../staffView'
import { DoneTaskDetail, itemView, KindBadge, PendingDetail, retryTask, RunningDetail, useDecidePhases, type ViewCtx } from './PendingDetail'
import { keepsGoneItem } from './decidePhases'
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { collapseScheduleResults, groupLine, rowCount, SCHEDULE_GROUP_KEY } from '@shared/scheduleResultUi'
import { ScheduleResultBadge, ScheduleResultGroupDetail, ScheduleResultRow } from './ScheduleResultDetail'
import { Banner, DetailHint, EmptyCard, Face, fmtDur, fmtWhen, hhmm, LoadingNote, MoreLink, Pane, PaneNote, PaneTabs, PracticeBanner, Row, SectionHead, SkDetail, SkRows, SplitLayout, StatusBadge } from './parts'
import { openResult } from '@/features/results/useResults'
import { usePageSearch } from '@/mobile/ui'
import { PhoneSyncRow } from './PhoneSyncRow'
import { CareAskCard, CareDoneList } from '../life/CareCards'
import { useIsPracticeAsk, useIsTutorialRunning, usePracticeLeadId, useTutorialResultOpened, useTutorialTaskId } from '@/features/Tutorial'
import { IS_REMOTE_SCREEN } from '@/shell'
import { ConnectCard } from '../connect/ConnectEntry'
import { ExampleShelf } from '../examples/ExampleCards'
import { FirstHint } from '../FirstHint'
import { RefineBar } from '../work/RefineBar'
import { toOneLine } from '@shared/refineFilePlanUi'
import { suggestAsk, suggestLabel } from '@shared/suggest'
import { useSuggestions } from '../useSuggestions'

type Sel = { kind: 'pending'; key: string } | { kind: 'running'; staffId: string } | { kind: 'done'; taskId: string }
type Tab = 'today' | 'done'
/** 많음 칩: 전체 · 실패 · 승인(허락·기획·매뉴얼) · 질문(질문·결정·앱 밖) · 검토(결과 검토·예약 결과) */
type KindChip = 'all' | 'failed' | 'approve' | 'ask' | 'review'
const CHIP_KINDS: Record<Exclude<KindChip, 'all'>, PendingKind[]> = { failed: ['failed'], approve: ['approval', 'plan', 'run'], ask: ['question', 'decision', 'external'], review: ['review', 'schedule-result'] }
/** 처리 대기는 이만큼 넘으면 5줄만 보이고 '모두 보기' */
const PEND_FOLD = 6
const PEND_SHOWN = 5
const DONE_PAGE = 30

export function TodayPage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  const openNewTask = useOffice((s) => s.openNewTask)
  const now = useNow(30_000)

  const staffById = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff])
  // 연습 중에는 연습 업무만 남기고 위에 '연습 중이에요' 띠 (대표 결정 12-05) — 진짜 업무와 섞여 헷갈리지 않게
  const isPractice = useIsTutorialRunning()
  const scheduleResults = useOffice((s) => s.scheduleResults)
  const items = useMemo(() => pendingQueue({ staff, tasks, runs, meetings, scheduleResults, isPractice }), [staff, tasks, runs, meetings, scheduleResults, isPractice])
  // 연습 때문에 숨긴 진짜 처리 대기 — 띠에 건수만 알려 묻히지 않게
  const hiddenReal = useMemo(() => (isPractice ? pendingQueue({ staff, tasks, runs, meetings, scheduleResults }).length : 0), [staff, tasks, runs, meetings, scheduleResults, isPractice])
  // 연습 중 '진행 중'에는 일하는 연습 직원만 (업무 연습의 보고를 기다리는 동안 보인다)
  const running = useMemo(() => (isPractice ? staff.filter((s) => s.isPractice && s.kind === 'hired' && isShownWorking(s)) : runningStaff(staff)), [staff, isPractice])
  // 업무 연습: 맡기기 걸음에는 '새 일 맡기기' 칸을 열고, 결과 받기 걸음에는 연습 완료 보고 줄을 가리킨다
  const isPracticeAsk = useIsPracticeAsk()
  const tutorialTaskId = useTutorialTaskId()
  const done = useMemo(() => (isPractice ? [] : doneTasks(tasks)), [tasks, isPractice])
  // 완료 수는 그만둔 카드를 빼고 센다 (목록에는 회색 '그만둠'으로 남는다)
  const doneCount = useMemo(() => done.filter(isDoneNotQuit).length, [done])
  const ctx: ViewCtx = { staffById, tasks, now }

  const [tab, setTab] = useState<Tab>('today')
  const [query, setQuery] = useState('')
  const search = usePageSearch(query, () => setQuery(''))
  const [chip, setChip] = useState<KindChip>('all')
  const [owner, setOwner] = useState('')
  const [isAllShown, setIsAllShown] = useState(false)
  // 예약 결과 묶음(2건 이상)을 펼쳤는지
  const [isResultsOpen, setIsResultsOpen] = useState(false)
  const [doneLimit, setDoneLimit] = useState(DONE_PAGE)
  // 고른 줄 (폰은 이것이 있을 때만 상세 화면을 연다). 없으면 PC는 맨 위 줄을 보여 준다
  const [sel, setSel] = useState<Sel | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [justReviewed, setJustReviewed] = useState<string | null>(null)
  // 처리해서 목록에서 빠진 줄도 상세는 끝 상자와 함께 남긴다
  const seen = useRef(new Map<string, PendingItem>())
  // 연습이 시작·끝나 목록이 통째로 바뀌면 빠진 줄 기억을 비운다 — 끝낸 연습 기획안이 진짜 목록의 상세에 남지 않게
  const seenIsPractice = useRef(isPractice)
  if (seenIsPractice.current !== isPractice) {
    seenIsPractice.current = isPractice
    seen.current.clear()
  }
  for (const it of items) seen.current.set(it.key, it)

  // 새로 실패한 일은 닫을 때까지 남는 알림으로 (처음 열 때 이미 있던 것은 위 띠로만)
  const failedKeys = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!isLoaded) return
    const nowFailed = items.filter((x) => x.kind === 'failed')
    const before = failedKeys.current
    failedKeys.current = new Set(nowFailed.map((x) => x.key))
    if (!before) return
    const fresh = nowFailed.find((x) => !before.has(x.key))
    if (fresh?.kind === 'failed')
      showToast({ kind: 'err', title: t('today.toast.failed', { title: fresh.task.title }), desc: (fresh.task.failure?.reason && limitReasonText(fresh.task.failure.reason)) || undefined, actions: fresh.task.assigneeId ? [{ label: t('pending.retry'), onClick: () => void retryTask(fresh.task) }] : undefined })
  }, [items, isLoaded])

  const nameOf = (id: string | null) => (id ? (staffById.get(id)?.name ?? '') : '')
  const kindsOn = chip === 'all' ? null : CHIP_KINDS[chip]
  const shownItems = items.filter((it) => (!kindsOn || kindsOn.includes(it.kind)) && (!owner || it.staffId === owner) && matchesQuery([itemView(it, ctx).title, nameOf(it.staffId)], query))
  const shownRunning = running.filter((s) => (!owner || s.id === owner) && matchesQuery([s.name, s.activity, currentTaskOf(s, tasks)?.title], query))
  const shownDone = done.filter((tk) => (!owner || tk.assigneeId === owner) && matchesQuery([tk.title, nameOf(tk.assigneeId)], query))
  const shownQuit = shownDone.filter(isQuitTask).length
  // 예약 결과가 2건 이상이면 한 줄 묶음 — 접기·'모두 보기'는 줄 기준, 남은 수는 건수(묶음은 그 건수)로 센다
  const shownRows = collapseScheduleResults(shownItems)
  const isFolded = !isAllShown && shownRows.length > PEND_FOLD
  const visibleRows = isFolded ? shownRows.slice(0, PEND_SHOWN) : shownRows
  const hiddenCount = shownRows.slice(visibleRows.length).reduce((n, r) => n + rowCount(r), 0)
  // 묶음 상세·고르기는 거르기와 상관없이 전체 예약 결과로 (2건 이상일 때만 있다)
  const resultGroup = collapseScheduleResults(items.filter((it) => it.kind === 'schedule-result')).find((r) => r.type === 'group')
  const failed = items.filter((x) => x.kind === 'failed')
  const realTasks = tasks.filter((tk) => !tk.isPractice)
  const isEmpty = isLoaded && !isPractice && realTasks.length === 0 && items.length === 0 && running.length === 0

  const phases = useDecidePhases()
  // 지금 상세에 보일 것
  const fallback: Sel | null = tab === 'done' ? (shownDone[0] ? { kind: 'done', taskId: shownDone[0].id } : null) : visibleRows[0] ? { kind: 'pending', key: visibleRows[0].key } : shownRunning[0] ? { kind: 'running', staffId: shownRunning[0].id } : null
  // 처리 대기 줄: 목록에 있거나, 빠졌어도 여기서 눌러 처리 중·완료·실패 상자를 보여 주는 동안만 (다른 곳에서 처리된 결재는 놓아 다음 줄로 — keepsGoneItem)
  // 예약 결과 묶음은 2건 이상 남아 있는 동안만
  const isValid = (x: Sel | null): x is Sel =>
    !!x && (x.kind === 'pending' ? (x.key === SCHEDULE_GROUP_KEY ? !!resultGroup : items.some((it) => it.key === x.key) || keepsGoneItem(seen.current.get(x.key), phases)) : x.kind === 'running' ? running.some((s) => s.id === x.staffId) : tasks.some((tk) => tk.id === x.taskId))
  // 찾기·거르기로 목록에서 빠진 줄은 상세에도 남기지 않는다 (처리해서 빠진 줄의 완료 상자는 그대로)
  const isFilteredOut = (x: Sel) =>
    x.kind === 'pending' ? items.some((it) => it.key === x.key) && !shownItems.some((it) => it.key === x.key) : x.kind === 'running' ? !shownRunning.some((s) => s.id === x.staffId) : tab === 'done' && !shownDone.some((tk) => tk.id === x.taskId)
  const isShownSel = (x: Sel | null): x is Sel => isValid(x) && !isFilteredOut(x)
  const cur = isShownSel(sel) ? sel : fallback
  // PC는 맨 위 줄을 고른 것으로 붙잡아 둔다 — 처리해서 목록에서 빠져도 그 상세(완료 상자)가 남게
  const curKey = cur ? JSON.stringify(cur) : ''
  useEffect(() => {
    if (isShownSel(sel)) return
    // 폰에서 열어 둔 줄이 사라졌으면 다른 줄 상세를 대신 띄우지 않고 목록으로
    if (sel) setIsPhoneDetail(false)
    if (cur) setSel(cur)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curKey])
  const isPhoneOpen = isPhoneDetail && cur !== null
  // 업무 연습 '결과 받기': 사용자가 연습 완료 보고 줄을 눌러 열었을 때만 (PC가 맨 위 줄을 저절로 보여 준 것은 세지 않는다)
  const openedItem = isPhoneDetail && cur?.kind === 'pending' ? seen.current.get(cur.key) : undefined
  useTutorialResultOpened(openedItem?.kind === 'review' ? openedItem.task.id : null)
  const back = () => setIsPhoneDetail(false)
  const open = (x: Sel) => {
    setSel(x)
    setIsPhoneDetail(true)
  }
  const crumbRoot = t('nav.today')

  const head = (
    <Page
      title={t('nav.today')}
      description={fmtDate(now, { month: 'long', day: 'numeric', weekday: 'long' })}
      isPhoneHeadHidden={!search.isShown}
      actions={
        <>
          {/* 폰: 위 막대 찾기 버튼을 눌러야 펼쳐진다 (본문이 한 줄 밀리지 않게) */}
          <div className={cn('phone:w-full relative w-[220px] max-w-full', !search.isShown && 'phone:hidden')}>
            <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
            <Input ref={search.ref} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('today.search')} aria-label={t('today.search')} className="h-10 pl-10" />
          </div>
          <Button className="phone:hidden" onClick={() => openNewTask()}>
            <PlusIcon /> {t('shell.newTask')}
          </Button>
        </>
      }
    >
      {!isLoaded ? <Loading /> : isEmpty ? <EmptyToday staff={staff} /> : body()}
    </Page>
  )
  return head

  function body() {
    return (
      <div className="flex flex-col gap-4">
        {isPractice && <PracticeBanner hiddenReal={hiddenReal} />}
        {failed.length > 0 && failed[0].kind === 'failed' && (
          <Banner
            tone="err"
            title={t('today.banner.failed', { n: failed.length })}
            desc={t('today.banner.failedDesc', { title: failed[0].task.title })}
            actions={
              failed[0].task.assigneeId && (
                <Button variant="secondary" onClick={() => failed[0].kind === 'failed' && void retryTask(failed[0].task)}>
                  <RotateCcwIcon /> {t('pending.retry')}
                </Button>
              )
            }
          />
        )}
        {/* 휴대폰·PC 연결 카드 — 연습 중에는 연습 업무만 보이게 숨긴다 */}
        {!IS_REMOTE_SCREEN && !isPractice && <ConnectCard pendingDecisions={items.length} />}
        {!isPractice && <CareAskCard />}
        {!isPractice && <CareDoneList />}
        <SplitLayout list={list()} detail={detail()} aside={<TodayAside />} />
      </div>
    )
  }

  function list() {
    return (
      <>
        {/* 폰 앱: 마지막 확인 · 새로고침 (시안 6번 폰) */}
        <PhoneSyncRow />
        <Pane>
          <PaneTabs
            label={t('nav.today')}
            value={tab}
            onChange={(v) => {
              setTab(v)
              setSel(null)
              setIsPhoneDetail(false)
            }}
            options={[
              { value: 'today', label: t('today.tab.today'), n: items.length + running.length },
              { value: 'done', label: t('pending.tab.done'), n: doneCount },
            ]}
            right={filters()}
          />
          {tab === 'today' ? (
            <>
              <SectionHead title={t('today.pending')} n={shownItems.length} note={t('today.pendingNote')} />
              {visibleRows.length > 0 ? (
                <div className="mt-1">
                  {visibleRows.map((row) => {
                    // 예약 결과 2건 이상: '예약 결과 5건 · 밤사이 끝남 · 펼치기' 한 줄 (누르면 묶음 상세 + 펼침/접기), 펼치면 아래로 한 건씩
                    if (row.type === 'group') {
                      const g = row.group
                      const line = groupLine(g)
                      const worst = g.failed ? 'failed' : g.missed ? 'missed' : 'done'
                      const Chevron = isResultsOpen ? ChevronUpIcon : ChevronDownIcon
                      return (
                        <Fragment key={row.key}>
                          <Row
                            face={<Face staff={staffById.get(g.items[0].staffId)} />}
                            title={line.title}
                            kind={t(isResultsOpen ? 'scheduleResult.group.close' : 'scheduleResult.group.open')}
                            badge={<ScheduleResultBadge kind={worst} />}
                            meta={<span>{line.meta}</span>}
                            right={<Chevron aria-hidden className="text-muted-foreground mt-1.5 size-4 shrink-0" />}
                            isSelected={cur?.kind === 'pending' && cur.key === row.key}
                            onClick={() => {
                              setIsResultsOpen((x) => !x)
                              open({ kind: 'pending', key: row.key })
                            }}
                          />
                          {/* 펼친 줄은 묶음 줄과 같은 형제로 (줄 사이 선이 이어지게) */}
                          {isResultsOpen &&
                            row.items.map((it) =>
                              it.kind === 'schedule-result' ? (
                                <ScheduleResultRow key={it.key} result={it.result} staff={staffById.get(it.result.staffId)} now={now} isSelected={cur?.kind === 'pending' && cur.key === it.key} onClick={() => open({ kind: 'pending', key: it.key })} />
                              ) : null,
                            )}
                        </Fragment>
                      )
                    }
                    const it = row.item
                    const v = itemView(it, ctx)
                    const ph = it.kind === 'approval' ? phases[it.approval.id] : undefined
                    return (
                      <Row
                        key={it.key}
                        face={<Face staff={v.staff} />}
                        title={v.title}
                        kind={v.kind}
                        badge={ph?.phase === 'busy' ? <StatusBadge tone="info" icon={<PlayIcon className="size-3" />}>{t('pending.badge.busy')}</StatusBadge> : ph?.phase === 'failed' ? <StatusBadge tone="err" icon={<AlertCircleIcon className="size-3" />}>{t('pending.badge.decideFailed')}</StatusBadge> : it.kind === 'schedule-result' ? <ScheduleResultBadge kind={it.result.kind} /> : <KindBadge kind={it.kind} />}
                        meta={<span>{ph?.phase === 'busy' ? `${v.who} · ${t(ph.allow ? 'inboxv2.sendingApprove' : 'inboxv2.sendingReject')}` : ph?.phase === 'failed' ? `${v.who} · ${t(ph.allow ? 'pending.meta.approveNotSent' : 'pending.meta.rejectNotSent', { time: hhmm(ph.at) })}` : v.meta}</span>}
                        isSelected={cur?.kind === 'pending' && cur.key === it.key}
                        onClick={() => open({ kind: 'pending', key: it.key })}
                        tour={it.kind === 'review' && it.task.id === tutorialTaskId ? 'tut-result' : undefined}
                      />
                    )
                  })}
                </div>
              ) : (
                <PaneNote>
                  <CheckIcon className="size-4" aria-hidden /> {query || chip !== 'all' || owner ? t('today.noMatch') : t('today.noPending')}
                </PaneNote>
              )}
              {!(items.length > 0) && !query && chip === 'all' && !owner && tab === 'today' && (!isPractice || isPracticeAsk) && (
                <div className="flex flex-col gap-3 border-t border-(--line) p-4">
                  <div className="text-base font-semibold">{t('today.again.title')}</div>
                  {/* 연습 맡기기 걸음에는 진짜 '새 업무' 창으로 가는 입구를 숨긴다 */}
                  {!isPractice && (
                    <div>
                      <Button size="lg" onClick={() => openNewTask()}>
                        <PlusIcon /> {t('shell.newTask')}
                      </Button>
                    </div>
                  )}
                  <TryTask staff={staff} title="" />
                </div>
              )}
              {isFolded && (
                <div className="border-t border-(--line) px-4">
                  <MoreLink onClick={() => setIsAllShown(true)}>{t('today.showAll', { n: hiddenCount })}</MoreLink>
                </div>
              )}
            </>
          ) : (
            <>
              <SectionHead title={t('pending.tab.done')} n={shownDone.length - shownQuit} note={shownQuit > 0 ? `${t('today.doneNote')} · ${t('common.quitCount', { n: shownQuit })}` : t('today.doneNote')} />
              {shownDone.length > 0 ? (
                <div className="mt-1">
                  {shownDone.slice(0, doneLimit).map((tk) => {
                    const isQuit = isQuitTask(tk)
                    return (
                      <Row
                        key={tk.id}
                        face={<Face staff={tk.assigneeId ? staffById.get(tk.assigneeId) : null} />}
                        title={tk.title}
                        badge={
                          isQuit ? (
                            <StatusBadge tone="neutral" icon={<CircleMinusIcon className="size-3" />}>
                              {t('common.quit')}
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="ok" icon={<CheckIcon className="size-3" />}>
                              {t(wasReviewed(tk) ? 'pending.badge.reviewDone' : 'pending.badge.done')}
                            </StatusBadge>
                          )
                        }
                        meta={<span>{[nameOf(tk.assigneeId), t(isQuit ? 'pending.meta.quitAt' : 'pending.meta.doneAt', { when: fmtWhen(tk.updatedAt, now) })].filter(Boolean).join(' · ')}</span>}
                        isSelected={cur?.kind === 'done' && cur.taskId === tk.id}
                        onClick={() => open({ kind: 'done', taskId: tk.id })}
                      />
                    )
                  })}
                </div>
              ) : (
                <PaneNote>{t('today.noDone')}</PaneNote>
              )}
              {shownDone.length > doneLimit && (
                <div className="border-t border-(--line) px-4">
                  <MoreLink onClick={() => setDoneLimit((n) => n + DONE_PAGE)}>{t('today.moreDone', { n: shownDone.length - doneLimit })}</MoreLink>
                </div>
              )}
            </>
          )}
        </Pane>
        {tab === 'today' && <ContinueCards staff={staff} />}
        {tab === 'today' && (
          <Pane>
            <SectionHead title={t('pending.running')} n={shownRunning.length} note={t('today.runningNote')} />
            {shownRunning.length > 0 ? (
              <div className="mt-1">
                {shownRunning.map((s) => {
                  const task = currentTaskOf(s, tasks)
                  const parent = task?.parentId ? tasks.find((x) => x.id === task.parentId) : task
                  const prog = parent ? planProgress(parent, tasks) : null
                  const meta = [s.name, t('pending.meta.for', { dur: fmtDur(now - s.statusSince) }), prog ? t('pending.stepOf', { i: Math.min(prog.done + 1, prog.total), n: prog.total }) : null, task ? t('today.recent', { time: hhmm(task.updatedAt) }) : null].filter(Boolean).join(' · ')
                  return (
                    <Row
                      key={s.id}
                      face={<Face staff={s} />}
                      title={task?.title || s.activity || doingOf(s) || s.name}
                      badge={<StatusBadge tone="info" icon={<PlayIcon className="size-3" />}>{t('pending.running')}</StatusBadge>}
                      meta={<span>{meta}</span>}
                      isSelected={cur?.kind === 'running' && cur.staffId === s.id}
                      onClick={() => open({ kind: 'running', staffId: s.id })}
                    />
                  )
                })}
              </div>
            ) : (
              <PaneNote>{t(running.length > 0 ? 'today.noMatch' : 'today.noRunning')}</PaneNote>
            )}
          </Pane>
        )}
      </>
    )
  }

  /** 거르기 = 탭 줄 오른쪽 깔때기 하나 (애플식 — '종류'·'담당' 두 묶음, 고른 줄에 체크). 머리 밑 종류 묶음·담당 알약 줄이 목록을 한두 줄 밀어냈다.
   *  오늘 탭은 처리 대기가 많을 때만(전처럼). 완료 탭은 담당 거르기가 이미 걸려 있어 늘 보이고, 종류(처리 대기 종류)는 완료 업무에 없어 담당 묶음만 */
  function filters() {
    const isMany = items.length > PEND_FOLD
    if (tab === 'today' && !isMany) return null
    const counts = countKinds(items)
    const realStaff = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
    const kinds: { value: KindChip; text: string }[] = [
      { value: 'all', text: t('today.chip.all', { n: items.length }) },
      { value: 'failed', text: t('today.chip.failed', { n: counts.failed }) },
      { value: 'approve', text: t('today.chip.approve', { n: counts.approval + counts.plan + counts.run }) },
      { value: 'ask', text: t('today.chip.ask', { n: counts.question + counts.decision + counts.external }) },
      { value: 'review', text: t('today.chip.review', { n: counts.review + counts['schedule-result'] }) },
    ]
    const ownerGroup = {
      head: t('today.owner'),
      items: [{ key: 'o:all', isOn: !owner, text: t('today.ownerAll'), pick: () => setOwner('') }, ...realStaff.map((s) => ({ key: `o:${s.id}`, isOn: owner === s.id, text: s.name, pick: () => setOwner(s.id) }))],
    }
    const ownerOn = owner ? t('today.ownerIs', { name: nameOf(owner) }) : ''
    if (tab === 'done') return <FilterMenu on={[ownerOn].filter(Boolean)} groups={[ownerGroup]} />
    const on = [chip !== 'all' ? (kinds.find((k) => k.value === chip)?.text ?? '') : '', ownerOn].filter(Boolean)
    return <FilterMenu on={on} groups={[{ head: t('inboxv2.filterKind'), items: kinds.map((k) => ({ key: `k:${k.value}`, isOn: chip === k.value, text: k.text, pick: () => setChip(k.value) })) }, ownerGroup]} />
  }

  function detail() {
    if (!cur) return <DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />
    if (cur.kind === 'pending' && cur.key === SCHEDULE_GROUP_KEY) {
      if (resultGroup?.type !== 'group') return <DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />
      return (
        <ScheduleResultGroupDetail
          key={resultGroup.group.items.map((r) => r.runId).join(',')}
          group={resultGroup.group}
          items={resultGroup.items}
          ctx={ctx}
          crumb={[crumbRoot]}
          isPhoneOpen={isPhoneOpen}
          onBack={back}
          backLabel={t('today.back')}
          onOpenItem={(key) => {
            setIsResultsOpen(true)
            open({ kind: 'pending', key })
          }}
        />
      )
    }
    if (cur.kind === 'pending') {
      const it = items.find((x) => x.key === cur.key) ?? seen.current.get(cur.key)
      if (!it) return <DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />
      return (
        <PendingDetail
          key={it.key}
          item={it}
          ctx={ctx}
          crumb={[crumbRoot]}
          isPhoneOpen={isPhoneOpen}
          onBack={back}
          backLabel={t('today.back')}
          onReviewed={(task: Task) => {
            // 시안 done: 목록은 '오늘 할 일' 그대로 두고 상세만 완료 상자로 (완료·보관 숫자만 하나 늘어난다)
            setJustReviewed(task.id)
            setSel({ kind: 'done', taskId: task.id })
          }}
          onShowRecord={() => useOffice.getState().setView('inbox')}
        />
      )
    }
    if (cur.kind === 'running') {
      const s = staffById.get(cur.staffId)
      if (!s) return <DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />
      return <RunningDetail key={s.id} staff={s} task={currentTaskOf(s, tasks)} ctx={ctx} runs={runs} isPhoneOpen={isPhoneOpen} onBack={back} crumb={[crumbRoot]} />
    }
    const task = tasks.find((x) => x.id === cur.taskId)
    if (!task) return <DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />
    return <DoneTaskDetail key={task.id} task={task} ctx={ctx} isJustReviewed={justReviewed === task.id} isPhoneOpen={isPhoneOpen} onBack={back} crumb={[crumbRoot]} />
  }
}

/** 불러오는 중: 위 띠 + 목록·상세·오른쪽 뼈대 (탭 숫자 '–') */
function Loading() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingNote text={t('today.loading')} />
      <SplitLayout
        list={
          <>
            <Pane>
              <PaneTabs
                label={t('nav.today')}
                value="today"
                onChange={() => {}}
                options={[
                  { value: 'today', label: t('today.tab.today'), n: '–' },
                  { value: 'done', label: t('pending.tab.done'), n: '–' },
                ]}
              />
              <SectionHead title={t('today.pending')} />
              <SkRows n={3} />
            </Pane>
            <Pane>
              <SectionHead title={t('pending.running')} />
              <SkRows n={2} />
            </Pane>
          </>
        }
        detail={<SkDetail />}
        aside={
          <Pane pad aria-hidden>
            <span className="block h-40 rounded-md bg-(--surface-2)" />
          </Pane>
        }
      />
    </div>
  )
}

/** 작성하던 업무 지시 · 이어서 하기 — 직원 지시칸에 적다 만 글(lib/drafts `staff:<id>:draft`) */
function ContinueCards({ staff }: { staff: Staff[] }) {
  const [, setTick] = useState(0)
  const drafts = staff
    .filter((s) => s.kind === 'hired' && countsAsStaff(s))
    .map((s) => ({ staff: s, text: readDraft(`staff:${s.id}:draft`, '') }))
    .filter((d) => d.text.trim())
    .slice(0, 2)
  if (!drafts.length) return null
  return (
    <>
      {drafts.map(({ staff: s, text }) => (
        <Pane key={s.id} pad>
          <h3 className="phone:text-base m-0 line-clamp-2 text-[15px] leading-[22px] font-semibold [overflow-wrap:anywhere]">{text.split('\n')[0]}</h3>
          <div className="text-muted-foreground phone:text-base mt-0.5 mb-1.5 text-xs font-semibold">{t('today.continue.label')}</div>
          <div className="text-muted-foreground phone:text-base text-xs">
            {t('today.continue.to', { name: s.name })} · <span className="font-semibold text-(--ok)">{t('today.continue.saved')}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => useOffice.getState().select(s.id)}>
              {t('today.continue.go')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                writeDraft(`staff:${s.id}:draft`, '', '')
                setTick((n) => n + 1)
              }}
            >
              {t('today.continue.clear')}
            </Button>
          </div>
        </Pane>
      ))}
    </>
  )
}

/** 오른쪽 칸(넓은 PC): 사무실 숫자 · 최근 결과 3줄 */
function TodayAside() {
  const staff = useOffice((s) => s.staff)
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  const now = useNow(60_000)
  const real = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  // 직원 목록·사무실 범례와 같은 판정으로 센다 — 한도로 보류·문제 생김은 '쉬는 중'과 따로
  const heldItems = useOffice((s) => s.planHold?.items)
  const held = useMemo(() => heldStaffIds(heldItems), [heldItems])
  const counts = statusCounts(real, held)
  const recent = useRecentResults()
  const staffById = new Map(staff.map((s) => [s.id, s]))
  return (
    <>
      <Pane pad>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="phone:text-base m-0 text-[15px] leading-[22px] font-semibold">{t('today.office')}</h3>
          {!isWorkMode && <MoreLink onClick={() => setView('map')}>{t('today.officeOpen')}</MoreLink>}
        </div>
        {real.length > 0 && (
          <div className="flex flex-wrap gap-1.5 rounded-(--r-in) bg-(--surface-2) p-2.5">
            {real.slice(0, 12).map((s) => (
              <button key={s.id} type="button" title={s.name} aria-label={s.name} onClick={() => useOffice.getState().select(s.id)} className="focus-ring relative rounded-full">
                <Face staff={s} size={28} />
                <span aria-hidden className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-(--surface-2) ${PRESENCE_DOT_CLASS[badgeKindOf(s, held.has(s.id))]}`} />
              </button>
            ))}
          </div>
        )}
        <div className="text-muted-foreground phone:text-base mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1">
            <PlayIcon aria-hidden className="size-3" /> {t('today.officeWorking', { n: counts.work })}
          </span>
          <span className="inline-flex items-center gap-1">
            <HourglassIcon aria-hidden className="size-3" /> {t('today.officeWaiting', { n: counts.wait })}
          </span>
          {counts.err > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-(--err)">
              <AlertCircleIcon aria-hidden className="size-3" /> {t('today.officeError', { n: counts.err })}
            </span>
          )}
          {counts.held > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-(--wait)">
              <HourglassIcon aria-hidden className="size-3" /> {t('planHold.count', { n: counts.held })}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <CoffeeIcon aria-hidden className="size-3" /> {t('today.officeIdle', { n: counts.rest })}
          </span>
        </div>
      </Pane>
      {recent.length > 0 && (
        <Pane pad>
          <div className="mb-1 flex items-center justify-between gap-2">
            <h3 className="phone:text-base m-0 text-[15px] leading-[22px] font-semibold">{t('today.recentResults')}</h3>
            <MoreLink onClick={() => setView('gallery')}>{t('today.resultsOpen')}</MoreLink>
          </div>
          {recent.map((r, i) => (
            <button key={r.id} type="button" onClick={() => openResult(r.id)} className={`flex w-full min-w-0 items-center gap-2.5 py-2.5 text-left ${i > 0 ? 'border-t border-(--line)' : ''}`}>
              <Face staff={staffById.get(r.staffId)} size={28} />
              <span className="min-w-0 flex-1">
                <b className="phone:text-base block truncate text-sm leading-5 font-semibold">{r.title}</b>
                <span className="text-muted-foreground phone:text-base text-xs">
                  {resultKind(r)} · {fmtWhen(r.finishedAt, now)}
                </span>
              </span>
            </button>
          ))}
        </Pane>
      )}
    </>
  )
}

/** '화면 2 · 문서 1' / '보고 · 첨부 없음' */
function resultKind(r: GalleryEntry): string {
  const files = r.files.length + (r.artifacts?.length ?? 0) + (r.docs?.length ?? 0)
  const parts = [r.images.length ? t('today.kind.images', { n: r.images.length }) : null, files ? t('today.kind.files', { n: files }) : null].filter(Boolean)
  return parts.length ? parts.join(' · ') : t('today.kind.reportOnly')
}

/** 최근 결과 3개 (보고·결과물 목록 앞쪽) — 바뀌면 다시 받는다 */
function useRecentResults(): GalleryEntry[] {
  const [list, setList] = useState<GalleryEntry[]>([])
  useEffect(() => {
    let isActive = true
    const load = () =>
      void window.office
        .galleryList()
        .then((all) => isActive && setList([...all].sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 3)))
        .catch(() => {})
    load()
    const off = window.office.onGalleryChanged?.(load)
    return () => {
      isActive = false
      off?.()
    }
  }, [])
  return list
}

/** '일 맡기기' 칸(예시 칩 → 입력칸, 받을 직원 고르기). 직원이 없으면 '첫 직원 데려오기'. 빈 화면 두 곳(처음·처리 대기 없음)에서 쓴다 */
/** isPhoneExamples: 예시 칩을 숨긴 PC 빈 화면(예시 카드가 대신함)에서도 폰은 맡기기 버튼 아래에 예시 3개를 한 열로 (시안 7번 폰) */
function TryTask({ staff, title = t('today.try.title'), isExamplesHidden, isPhoneExamples }: { staff: Staff[]; title?: string; isExamplesHidden?: boolean; isPhoneExamples?: boolean }) {
  // 업무 연습의 맡기기 걸음: 받는 사람은 연습 직원 한 명, 보낼 글은 첫 예시로만 (보고·결과 글이 그 예시 내용이라 다른 일을 적으면 안 맞는다)
  const practiceLeadId = usePracticeLeadId()
  const isPracticeAsk = useIsPracticeAsk() && Boolean(practiceLeadId)
  const real = isPracticeAsk ? staff.filter((s) => s.id === practiceLeadId) : staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  const [text, setText] = useState('')
  const [assignee, setAssignee] = useState(() => (real.find((s) => s.status === 'idle') ?? real[0])?.id ?? '')
  const [isBusy, setIsBusy] = useState(false)
  const target = real.find((s) => s.id === assignee) ?? real[0]
  // 예시: 버튼 이름(결과가 그려지는 말)과 누르면 채워지는 글 (시안 7번 가안)
  const allExamples = [
    { label: t('today.try.ex1'), fill: t('today.try.fill1') },
    { label: t('today.try.ex2'), fill: t('today.try.fill2') },
    { label: t('today.try.ex3'), fill: t('today.try.fill3') },
  ]
  const fixed: { key: string; label: string; fill: string; staffId?: string | null }[] = (isPracticeAsk ? allExamples.slice(0, 1) : allExamples).map((ex) => ({ key: ex.label, ...ex }))
  // 일을 맡겨 본 사람에게는 고정 예시 대신 기록에서 뽑은 제안 (없으면 칸을 숨긴다)
  const suggestions = useSuggestions({ max: 3 })
  const examples = suggestions ? suggestions.map((s) => ({ key: s.key, label: suggestLabel(s), fill: toOneLine(suggestAsk(s)), staffId: s.staffId })) : fixed
  const pick = (ex: (typeof examples)[number]) => {
    setText(ex.fill)
    // 하던 직원이 이어서 하게 (그 사이 나간 직원이면 고른 사람 그대로)
    if (ex.staffId && real.some((s) => s.id === ex.staffId)) setAssignee(ex.staffId)
  }
  // 예시로 채운 글 그대로면 '초안만 작성' 표시 (보내야 시작)
  const isExampleText = fixed.some((ex) => ex.fill === text.trim())
  const send = async () => {
    const body = text.trim()
    if (!body || !target || (isPracticeAsk && body !== fixed[0].fill)) return
    setIsBusy(true)
    try {
      await window.office.createTask({ title: body.split('\n')[0].slice(0, 80), detail: body, teamId: target.teamId, assigneeId: target.id, start: true })
      setText('')
      showToast({ title: t('today.try.sent', { name: target.name }), desc: body.split('\n')[0].slice(0, 80) })
    } catch (e) {
      showToast({ kind: 'err', title: t('today.try.failed'), desc: friendlyToastText(e, '', 'TodayPage.send') || undefined })
    } finally {
      setIsBusy(false)
    }
  }
  return (
        <>
            {title && <h3 className="m-0 text-base leading-6 font-semibold">{title}</h3>}
            {real.length === 0 ? (
              <>
                <p className="text-muted-foreground phone:text-base m-0 text-sm">{t('today.try.noStaff')}</p>
                <div>
                  {/* 직원 추가 입구는 직원·조직 머리 한 곳 (12-09 B4) — 그 화면으로 보낸다 */}
                  <Button onClick={() => useOffice.getState().setView('dashboard')}>
                    <UsersIcon /> {t('shell.goHire')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* 처음 한 번: '새 일' 칸 옆 말풍선 (폰은 화면 아래). 이미 진짜 일을 맡겨 본 사람에게는 안 뜬다 (shared/firstHints) */}
                <FirstHint id="today" target="today-ask" sides={['right', 'below', 'above']} />
                {/* 연습 맡기기 걸음은 예시 버튼부터 눌러야 해서(입력칸은 읽기 전용) 예시~맡기기 버튼을 한 강조로 묶는다. 간격은 바깥 묶음 그대로 */}
                <div data-tour="today-ask-group" className="flex flex-col gap-[inherit]">
                  {(!isExamplesHidden || suggestions) && examples.length > 0 && (
                    <>
                      <div className="text-muted-foreground phone:text-base text-xs font-semibold">{t(suggestions ? 'suggest.head' : 'today.try.hint')}</div>
                      <div className="flex flex-wrap gap-2">
                        {examples.map((ex) => (
                          // 공용 버튼은 줄어들지 않아서(shrink-0) max-w-full이 있어야 긴 제안이 칸 안에서 줄바꿈된다. 모서리 24: 한 줄이면 알약 그대로, 여러 줄이면 둥근 네모
                          <Button key={ex.key} variant="outline" className="h-auto min-h-10 max-w-full rounded-[24px] py-2 text-left whitespace-normal [overflow-wrap:anywhere]" onClick={() => pick(ex)}>
                            {ex.label}
                          </Button>
                        ))}
                      </div>
                    </>
                  )}
                  <div data-tour="today-ask" className="flex flex-wrap items-center gap-2">
                    <Input
                      value={text}
                      readOnly={isPracticeAsk}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) void send()
                      }}
                      placeholder={t('today.try.ph')}
                      aria-label={t('today.try.ph')}
                      className="min-w-0 flex-[1_1_220px]"
                    />
                    <Button disabled={!text.trim() || isBusy || !target} onClick={() => void send()}>
                      <SendIcon /> {t('today.try.send', { name: target?.name ?? '' })}
                    </Button>
                  </div>
                  {isExamplesHidden && isPhoneExamples && !suggestions && (
                    <div className="phone:flex hidden flex-col gap-2">
                      <div className="text-muted-foreground text-base font-semibold">{t('today.try.hintPhone')}</div>
                      {examples.map((ex) => (
                        <Button key={ex.key} variant="outline" size="lg" className="text-foreground h-auto min-h-12 w-full justify-start text-left text-base font-normal whitespace-normal" onClick={() => pick(ex)}>
                          {ex.label}
                        </Button>
                      ))}
                    </div>
                  )}
                  {/* 예시로 채운 글이면 범위 표시 — 초안만 쓰고 보내거나 올리지 않는다 (시안 7번) */}
                  {isExampleText && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-sm font-semibold">{t('today.try.draftOnly')}</span>
                      <span className="text-muted-foreground text-sm">{t('today.try.draftOnlyNote')}</span>
                    </div>
                  )}
                  {/* 4번 지시문으로 다듬기 — 입력칸 아래 줄을 따로. 연습 맡기기 걸음(예시 글만 보냄)에서는 뺀다 */}
                  {!isPracticeAsk && <RefineBar text={text} purpose="task" onApply={(v) => setText(toOneLine(v))} startLabel={t('today.try.send', { name: target?.name ?? '' })} />}
                </div>
                {real.length > 1 && (
                  <label className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs">
                    {t('today.try.who')}
                    <NativeSelect value={target?.id ?? ''} onChange={(e) => setAssignee(e.target.value)} className="h-9">
                      {real.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                )}
              </>
            )}
    </>
  )
}

/** 비었을 때: 큰 안내 + '첫 일 맡기기' + 업무 예시 카드 6장(이런 일 시켜 보세요 — 예시는 카드로 보여 주고 입력칸의 예시 칩은 뺀다) */
function EmptyToday({ staff }: { staff: Staff[] }) {
  // 직원이 없으면 입력칸도 없다 — 빈 얼굴 자리를 빼고 '직원 먼저' 안내로
  const face = staff.find((x) => x.kind === 'hired' && countsAsStaff(x))
  return (
    <SplitLayout
      list={
        <>
          <PhoneSyncRow />
          {/* 폰은 설명을 한 줄로 줄여 첫 화면에 예시 3개까지 보이게 (시안 7번 폰) */}
          <EmptyCard
            face={face && <Face staff={face} size={48} />}
            title={t('today.empty.title')}
            desc={
              face ? (
                <>
                  <span className="phone:hidden">{t('today.empty.desc')}</span>
                  <span className="phone:inline hidden">{t('today.empty.descPhone')}</span>
                </>
              ) : (
                t('today.empty.descNoStaff')
              )
            }
          />
          <Pane pad className="flex flex-col gap-2.5">
            <TryTask staff={staff} isExamplesHidden isPhoneExamples />
          </Pane>
          <ExampleShelf className="mt-1" />
        </>
      }
      detail={<DetailHint title={t('today.hint.title')} desc={t('today.hint.desc')} />}
      aside={<TodayAside />}
    />
  )
}
