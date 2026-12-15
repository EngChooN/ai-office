// 결재함 — 시안 report/a/inbox.js. 처리 대기(종류별 묶음) / 완료·보관(내가 내린 결재 + 자동 처리)을 탭으로 나눈다.
// PC: 목록 320 + 판단 상세 (+ 넓은 PC 오른쪽 240: 자동 승인 규칙 · 오늘 처리). 폰: 목록 1칸 → 상세 새 화면 + 아래 고정 승인/반려.
// 처리하면 줄이 사라지지 않고 상세에 완료 상자가 남으며 기록은 완료·보관으로 옮겨 간다. 결재 버튼은 모두 useDecide(a.id)를 거친다 (today/PendingDetail)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircleIcon, CheckCheckIcon, CheckIcon, FunnelIcon, HelpCircleIcon, PlayIcon, SearchIcon, SettingsIcon, Undo2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FilterSelect, filterPillClass } from '@/components/ui/filter-pill'
import { PopMenu, PopMenuItem } from '@/components/pop-menu'
import { Input } from '@/components/ui/input'
import { Page } from '@/components/ui/page'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { usePageSearch } from '@/mobile/ui'
import { useOffice } from '@/store'
import { FirstHint } from './FirstHint'
import type { ApprovalHistoryFilter, ApprovalRecord, ApprovalTodayCounts } from '@shared/types'
import type { ApprovalRule } from '@shared/approvalRules'
import { ruleLabel } from '@shared/approvalRules'
import { approvalImpact, bulkApprovable, dayBucket, groupInbox, inboxItems, matchesQuery, pendingQueue, type ApprovalItem, type InboxGroup, type PendingItem } from '@shared/todayQueue'
import { countsAsStaff } from '@shared/quickChat'
import { t, type TKey } from '@shared/i18n'
import { useNow } from './status'
import { useIsTutorialRunning } from './Tutorial'
import { itemView, KindBadge, PendingDetail, RecordBadge, RecordDetail, recordMeta, recordTitle, useDecidePhases, type ViewCtx } from './today/PendingDetail'
import { keepsGoneItem } from './today/decidePhases'
import { Adv, Banner, DetailHint, EmptyCard, Face, GroupBand, hhmm, LoadingNote, MoreLink, Pane, PaneNote, PaneTabs, PracticeBanner, Row, SkDetail, SkRows, SplitLayout, StatusBadge } from './today/parts'
import { PresenceList, ROW_ITEM_CLASS } from '@/components/presence-list'

type Tab = 'pending' | 'done'
type Sel = { kind: 'pending'; key: string } | { kind: 'record'; id: number }

const GROUP_LABEL: Record<InboxGroup, TKey> = {
  approval: 'inboxv2.group.approval',
  plan: 'inboxv2.group.plan',
  run: 'inboxv2.group.run',
  ask: 'inboxv2.group.ask',
  review: 'inboxv2.group.review',
  external: 'inboxv2.group.external',
}
const FILTERS: { value: ApprovalHistoryFilter; label: TKey }[] = [
  { value: 'all', label: 'inboxv2.filter.all' },
  { value: 'approved', label: 'inboxv2.filter.approved' },
  { value: 'rejected', label: 'inboxv2.filter.rejected' },
  { value: 'answered', label: 'inboxv2.filter.answered' },
  { value: 'auto', label: 'inboxv2.filter.auto' },
]
/** 처리 대기 줄은 이만큼씩 (넘으면 'n건 더 보기') */
const PAGE = 30
const MORE_STEP = 50
/** 이보다 많으면 '많음' 도구(탭 줄 오른쪽 종류·직원 거르기·한꺼번에 승인) */
const MANY = 8
const RECORD_PAGE = 50

/** 결재함: 직원이 허락·답변·검토를 기다리는 일 */
export function InboxPage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  const planFocus = useOffice((s) => s.planFocus)
  const now = useNow(30_000)

  // 연습 중에는 연습 결재만 (메뉴 숫자와 같은 기준, 대표 결정 12-05). 진짜 결재는 연습이 끝나면 다시 보인다
  const isPractice = useIsTutorialRunning()
  const items = useMemo(() => inboxItems(pendingQueue({ staff, tasks, runs, meetings, isPractice })), [staff, tasks, runs, meetings, isPractice])
  const hiddenReal = useMemo(() => (isPractice ? inboxItems(pendingQueue({ staff, tasks, runs, meetings })).length : 0), [staff, tasks, runs, meetings, isPractice])
  const staffById = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff])
  const ctx: ViewCtx = { staffById, tasks, now }

  const [tab, setTab] = useState<Tab>('pending')
  const [query, setQuery] = useState('')
  const search = usePageSearch(query)
  const [group, setGroup] = useState<InboxGroup | 'all'>('all')
  const [owner, setOwner] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [sel, setSel] = useState<Sel | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [isBulkOpen, setIsBulkOpen] = useState(false)
  const seen = useRef(new Map<string, PendingItem>())
  // 연습이 시작·끝나 목록이 통째로 바뀌면 빠진 줄 기억을 비운다 — 끝낸 연습 기획안이 진짜 목록의 상세에 남지 않게
  const seenIsPractice = useRef(isPractice)
  if (seenIsPractice.current !== isPractice) {
    seenIsPractice.current = isPractice
    seen.current.clear()
  }
  for (const it of items) seen.current.set(it.key, it)
  const records = useRecords(tab === 'done')
  const today = useTodayCounts()
  const phases = useDecidePhases()

  // 대화방 기획안 카드 '결재함에서 보기'로 왔으면 그 기획을 고른다
  useEffect(() => {
    if (!planFocus) return
    setTab('pending')
    setSel({ kind: 'pending', key: `plan:${planFocus}` })
    useOffice.getState().openPlanInInbox(null)
  }, [planFocus])
  // 직원 프로필 등 '결재함에서 보기'로 왔으면 그 결재를 고른다 (shared/todayQueue.ts 결재 줄 key = ap:id)
  const approvalFocus = useOffice((s) => s.approvalFocus)
  useEffect(() => {
    if (!approvalFocus) return
    setTab('pending')
    setSel({ kind: 'pending', key: `ap:${approvalFocus}` })
    useOffice.getState().openApprovalInInbox(null)
  }, [approvalFocus])

  const nameOf = (id: string | null) => (id ? (staffById.get(id)?.name ?? '') : '')
  const filtered = items.filter((it) => (group === 'all' || groupOfItem(it) === group) && (!owner || it.staffId === owner) && matchesQuery([itemView(it, ctx).title, nameOf(it.staffId)], query))
  const shown = filtered.slice(0, limit)
  const groups = groupInbox(shown)
  const totalGroups = groupInbox(filtered)
  const isMany = items.length > MANY
  const bulk = bulkApprovable(filtered)
  // 승인으로 묶음이 사라져도 닫힘 움직임 동안 마지막 목록으로 그려 둔다 (29절). 그릴 때마다 새 값이라 같은 묶음이면 같은 값을 넘긴다
  const bulkKey = bulk ? bulk.items.map((it) => it.key).join('\n') : ''
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { held: heldBulk } = useHeld(useMemo(() => bulk, [bulkKey]))
  const shownRecords = records.list.filter((r) => matchesQuery([recordTitle(r), nameOf(r.staffId)], query))

  // 튜토리얼 기획은 먼저 고른다 (안내가 승인 버튼을 가리킨다)
  const tutorialTaskId = useOffice((s) => s.tutorial?.taskId ?? null)
  const fallback: Sel | null =
    tab === 'done'
      ? shownRecords[0]
        ? { kind: 'record', id: shownRecords[0].id }
        : null
      : (() => {
          const tut = tutorialTaskId ? shown.find((x) => x.key === `plan:${tutorialTaskId}`) : undefined
          const first = tut ?? groups[0]?.items[0]
          return first ? { kind: 'pending', key: first.key } : null
        })()
  // 처리 대기 줄은 목록에 있거나, 빠졌어도 여기서 눌러 처리 중·완료·실패 상자를 보여 주는 동안만 붙잡는다.
  // 다른 곳에서 처리돼 빠진 결재는 놓아 다음 줄(없으면 빈 상세)로 — 승인 버튼이 남지 않게 (keepsGoneItem)
  const isValid = (x: Sel | null): x is Sel =>
    !!x && (x.kind === 'pending' ? tab === 'pending' && (items.some((it) => it.key === x.key) || keepsGoneItem(seen.current.get(x.key), phases)) : tab === 'done' && records.list.some((r) => r.id === x.id))
  const cur = isValid(sel) ? sel : fallback
  const curKey = cur ? JSON.stringify(cur) : ''
  useEffect(() => {
    if (isValid(sel)) return
    // 폰에서 열어 둔 줄이 사라졌으면 다른 줄 상세를 대신 띄우지 않고 목록으로
    if (sel) setIsPhoneDetail(false)
    if (cur) setSel(cur)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curKey])
  const isPhoneOpen = isPhoneDetail && cur !== null
  const open = (x: Sel) => {
    setSel(x)
    setIsPhoneDetail(true)
  }
  const back = () => setIsPhoneDetail(false)
  const switchTab = (v: Tab) => {
    setTab(v)
    setSel(null)
    setIsPhoneDetail(false)
  }
  const firstApprovalKey = items.find((x) => x.kind === 'approval')?.key

  const realStaff = staff.filter((s) => s.kind === 'hired' && countsAsStaff(s))
  const crumb = [t('inbox.title'), t(tab === 'done' ? 'pending.tab.done' : 'inboxv2.tab.pending')]

  return (
    <Page
      title={t('inbox.title')}
      description={t('inboxv2.desc')}
      isPhoneHeadHidden={!search.isShown}
      actions={
        // 폰: 위 막대 찾기 버튼을 눌러야 펼쳐진다 (본문이 한 줄 밀리지 않게)
        <div className={cn('phone:w-full relative w-[220px]', !search.isShown && 'phone:hidden')}>
          <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
          <Input ref={search.ref} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('inboxv2.search')} aria-label={t('inboxv2.search')} className="h-10 pl-10" />
        </div>
      }
    >
      {!isLoaded ? (
        <InboxLoading />
      ) : (
        <div className="flex flex-col gap-4">
          <SplitLayout
            list={
              <Pane>
                <PaneTabs
                  label={t('inbox.title')}
                  value={tab}
                  onChange={switchTab}
                  options={[
                    { value: 'pending', label: t('inboxv2.tab.pending'), n: items.length },
                    { value: 'done', label: t('pending.tab.done'), n: records.isLoaded ? (records.total ?? `${records.list.length}${records.hasMore ? '+' : ''}`) : '–' },
                  ]}
                  right={tab === 'done' ? kindFilter() : isMany && pendingFilters()}
                />
                {tab === 'pending' ? pendingList() : doneList()}
              </Pane>
            }
            detail={detail()}
            aside={<InboxAside today={today} onShowDone={() => switchTab('done')} />}
          />
        </div>
      )}
      {/* 진짜 결재가 처음 왔을 때 한 번: 첫 결재의 승인 버튼 */}
      <FirstHint id="inbox" target="first-approve" sides={['above', 'below', 'right']} isOn={tab === 'pending' && cur?.kind === 'pending' && cur.key === firstApprovalKey} />
      {heldBulk && <BulkDialog isOpen={isBulkOpen && Boolean(bulk)} onClose={() => setIsBulkOpen(false)} items={bulk?.items ?? heldBulk.items} ctx={ctx} />}
    </Page>
  )

  function pendingList() {
    return (
      <>
        {isPractice && (
          <div className="px-4 pt-3">
            <PracticeBanner hiddenReal={hiddenReal} />
          </div>
        )}
        {isMany && bulk && (
          <div className="flex px-4 pt-3 pb-1">
            <Button variant="secondary" onClick={() => setIsBulkOpen(true)}>
              <CheckCheckIcon /> {t('inboxv2.bulk.button', { n: bulk.items.length })}
            </Button>
          </div>
        )}
        {items.length === 0 ? (
          <div className="p-4">
            <EmptyCard
              face={<Face staff={realStaff[0]} size={48} />}
              title={t('inboxv2.empty.title')}
              desc={t('inboxv2.empty.desc')}
              className="p-4"
              action={
                <Button variant="outline" onClick={() => switchTab('done')}>
                  {t('inboxv2.empty.seeDone')}
                </Button>
              }
            />
          </div>
        ) : shown.length === 0 ? (
          <PaneNote>{t('today.noMatch')}</PaneNote>
        ) : (
          <div className="mt-3">
            {groups.map((g) => (
              <div key={g.group}>
                <GroupBand label={t(GROUP_LABEL[g.group])} n={totalGroups.find((x) => x.group === g.group)?.items.length ?? g.items.length} />
                {/* 처리한 결재는 작아지며 빠지고, 새 결재는 올라온다 (29절) */}
                <PresenceList itemClassName={ROW_ITEM_CLASS}>
                {g.items.map((it) => {
                  const v = itemView(it, ctx)
                  const ph = it.kind === 'approval' ? phases[it.approval.id] : undefined
                  const badge =
                    ph?.phase === 'busy' ? (
                      <StatusBadge tone="info" icon={<PlayIcon className="size-3" />}>
                        {t('pending.badge.busy')}
                      </StatusBadge>
                    ) : ph?.phase === 'failed' ? (
                      <StatusBadge tone="err" icon={<AlertCircleIcon className="size-3" />}>
                        {t('pending.badge.decideFailed')}
                      </StatusBadge>
                    ) : ph?.phase === 'done' ? (
                      <StatusBadge tone={ph.allow ? 'ok' : 'neutral'} icon={ph.allow ? <CheckIcon className="size-3" /> : <Undo2Icon className="size-3" />}>
                        {t(ph.allow ? 'pending.badge.approvedMine' : 'pending.badge.rejectedMine')}
                      </StatusBadge>
                    ) : (
                      <KindBadge kind={it.kind} />
                    )
                  const meta =
                    ph?.phase === 'busy'
                      ? `${v.who} · ${t(ph.allow ? 'inboxv2.sendingApprove' : 'inboxv2.sendingReject')}`
                      : ph?.phase === 'failed'
                        ? `${v.who} · ${t(ph.allow ? 'pending.meta.approveNotSent' : 'pending.meta.rejectNotSent', { time: hhmm(ph.at) })}`
                        : v.meta
                  return (
                    <Row
                      key={it.key}
                      face={<Face staff={v.staff} />}
                      title={v.title}
                      kind={v.kind}
                      badge={badge}
                      meta={
                        <>
                          <span>{meta}</span>
                          {it.kind === 'external' && (
                            <span className="text-primary inline-flex items-center gap-1 font-semibold">
                              <HelpCircleIcon className="size-3.5" aria-hidden /> {t('inboxv2.whereAnswer')}
                            </span>
                          )}
                        </>
                      }
                      isSelected={cur?.kind === 'pending' && cur.key === it.key}
                      onClick={() => open({ kind: 'pending', key: it.key })}
                    />
                  )
                })}
                </PresenceList>
              </div>
            ))}
          </div>
        )}
        {filtered.length > shown.length && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setLimit((n) => n + MORE_STEP)}>{t('inboxv2.more', { n: Math.min(MORE_STEP, filtered.length - shown.length), total: filtered.length, shown: shown.length })}</MoreLink>
          </div>
        )}
      </>
    )
  }

  /** 처리 대기 거르기 = 깔때기 버튼 하나, 탭 줄 오른쪽 (애플식 — 메일 앱 거르기 메뉴처럼 '종류'·'직원' 두 묶음, 고른 줄에 체크). 찾기는 머리줄 찾기 칸 하나로.
   *  버튼 둘은 탭 줄에 자리가 없어 둘째 줄로 내려갔다 (12-15 QA) — 늘 아이콘만, 거르는 중이면 파랗게 */
  function pendingFilters() {
    const ownerName = realStaff.find((s) => s.id === owner)?.name
    const on = [group !== 'all' && t(GROUP_LABEL[group]), ownerName].filter(Boolean)
    const label = on.length ? `${t('inboxv2.filterMenu')}: ${on.join(' · ')}` : t('inboxv2.filterMenu')
    const item = (key: string, isOn: boolean, text: string, pick: () => void, close: () => void) => (
      <PopMenuItem key={key} icon={<CheckIcon aria-hidden className={cn(!isOn && 'invisible')} />} onClick={() => (pick(), close())} className={cn(isOn && 'font-semibold')}>
        <span className="min-w-0 truncate">{text}</span>
      </PopMenuItem>
    )
    const head = (text: string) => <div className="text-muted-foreground phone:text-sm px-2.5 pt-1.5 pb-0.5 text-xs font-semibold">{text}</div>
    return (
      <PopMenu opens="down" icon={<FunnelIcon aria-hidden />} label={label} buttonClassName={cn(filterPillClass(on.length > 0), 'size-10 justify-center px-0 phone:size-12')}>
        {(close) => (
          <>
            {head(t('inboxv2.filterKind'))}
            {item('k:all', group === 'all', t('inboxv2.chip.all', { n: items.length }), () => setGroup('all'), close)}
            {groupInbox(items).map((g) => item(`k:${g.group}`, group === g.group, t('inboxv2.chip.group', { name: t(GROUP_LABEL[g.group]), n: g.items.length }), () => setGroup(g.group), close))}
            {head(t('inboxv2.filterStaff'))}
            {item('s:all', !owner, t('inboxv2.filter.all'), () => setOwner(''), close)}
            {realStaff.map((s) => item(`s:${s.id}`, owner === s.id, s.name, () => setOwner(s.id), close))}
          </>
        )}
      </PopMenu>
    )
  }

  /** 완료·보관 종류 거르기 = 팝업 버튼(애플 HIG pop-up button — 하나만 고르는 목록, 기본 '전체'). 탭 두 줄이 되지 않게 탭 줄 오른쪽에.
   *  탭 줄이 360px보다 좁으면(PC 목록 판 320) 글자 없이 거르기 아이콘 동그라미만 — 거르는 중이면 파랗게 (106절, 12-11 대표 결정) */
  function kindFilter() {
    return (
      <FilterSelect label={t('inboxv2.kindIs', { name: t(FILTERS.find((f) => f.value === records.filter)?.label ?? 'inboxv2.filter.all') })} value={records.filter} onChange={(v) => records.setFilter(v as ApprovalHistoryFilter)} isOn={records.filter !== 'all'} icon={<FunnelIcon aria-hidden className="hidden @max-[360px]/tabs:block" />} labelClassName="@max-[360px]/tabs:hidden" className="@max-[360px]/tabs:size-10 @max-[360px]/tabs:justify-center @max-[360px]/tabs:px-0 phone:@max-[360px]/tabs:size-12">
        {FILTERS.map((f) => (
          <option key={f.value} value={f.value}>
            {t(f.label)}
          </option>
        ))}
      </FilterSelect>
    )
  }

  function doneList() {
    return (
      <>
        {records.error ? (
          <div className="flex flex-col items-start gap-2 border-t border-(--line) p-4">
            <span className="text-muted-foreground phone:text-base text-sm">{t(records.error === 'old' ? 'inboxv2.done.oldPc' : 'inboxv2.done.loadFailed')}</span>
            {records.error === 'failed' && (
              <Button variant="outline" onClick={records.reload}>
                {t('pending.retry')}
              </Button>
            )}
          </div>
        ) : !records.isLoaded ? (
          <>
            <div className="px-4 pt-3">
              <LoadingNote text={t('approvalTab.loading')} />
            </div>
            <SkRows n={4} />
          </>
        ) : shownRecords.length === 0 ? (
          <PaneNote>{t(query ? 'today.noMatch' : records.filter !== 'all' ? 'approvalTab.emptyFilter' : 'inboxv2.done.empty')}</PaneNote>
        ) : (
          <div className="mt-3">
            {(['today', 'yesterday', 'earlier'] as const).map((b) => {
              const list = shownRecords.filter((r) => dayBucket(r.decidedAt, now) === b)
              if (!list.length) return null
              return (
                <div key={b}>
                  <GroupBand label={t(`inboxv2.day.${b}` as TKey)} n={list.length} />
                  {list.map((r) => (
                    <Row
                      key={r.id}
                      face={<Face staff={staffById.get(r.staffId)} />}
                      title={recordTitle(r)}
                      badge={<RecordBadge r={r} />}
                      meta={<span className="min-w-0 [overflow-wrap:anywhere]">{recordMeta(r, now)}</span>}
                      isSelected={cur?.kind === 'record' && cur.id === r.id}
                      onClick={() => open({ kind: 'record', id: r.id })}
                    />
                  ))}
                </div>
              )
            })}
          </div>
        )}
        {records.hasMore && !records.error && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={records.loadMore}>{t('inboxv2.done.more')}</MoreLink>
          </div>
        )}
      </>
    )
  }

  function detail() {
    if (!cur) return <DetailHint title={t('inboxv2.hint.title')} desc={t('inboxv2.hint.desc')} />
    if (cur.kind === 'record') {
      const r = records.list.find((x) => x.id === cur.id)
      if (!r) return <DetailHint title={t('inboxv2.hint.title')} desc={t('inboxv2.hint.desc')} />
      return <RecordDetail key={r.id} r={r} ctx={ctx} isPhoneOpen={isPhoneOpen} onBack={back} crumb={[t('inbox.title')]} />
    }
    const it = items.find((x) => x.key === cur.key) ?? seen.current.get(cur.key)
    if (!it) return <DetailHint title={t('inboxv2.hint.title')} desc={t('inboxv2.hint.desc')} />
    const sameKind = it.kind === 'approval' && bulk && bulk.items.length > 2 && bulk.items.some((x) => x.key === it.key) ? bulk.items.length : 0
    return (
      <>
        {sameKind > 0 && <Banner tone="info" title={t('inboxv2.bulk.bannerTitle', { n: sameKind })} desc={t('inboxv2.bulk.bannerDesc', { n: sameKind })} />}
        <PendingDetail key={it.key} item={it} ctx={ctx} crumb={crumb} isPhoneOpen={isPhoneOpen} onBack={back} backLabel={t('inbox.title')} onShowRecord={() => switchTab('done')} isFirst={it.key === firstApprovalKey} />
      </>
    )
  }
}

const groupOfItem = (it: PendingItem): InboxGroup | null => (it.kind === 'question' || it.kind === 'decision' ? 'ask' : it.kind === 'failed' ? null : it.kind)

/** 완료·보관: 모든 직원의 결재 기록 (거르기·쪽 나누기), 새 기록이 오면 다시 받는다 */
function useRecords(isActive: boolean) {
  const [filter, setFilterState] = useState<ApprovalHistoryFilter>('all')
  const [list, setList] = useState<ApprovalRecord[]>([])
  const [hasMore, setHasMore] = useState(false)
  // 같은 거르기 조건의 전체 건수 (옛 PC는 안 준다 → 'n+')
  const [total, setTotal] = useState<number | undefined>(undefined)
  const [isLoaded, setIsLoaded] = useState(false)
  const [error, setError] = useState<'old' | 'failed' | null>(null)
  const load = useCallback(async (f: ApprovalHistoryFilter, beforeId?: number) => {
    if (typeof window.office.approvalHistoryAll !== 'function') return setError('old')
    try {
      const page = await window.office.approvalHistoryAll({ filter: f, limit: RECORD_PAGE, beforeId })
      setList((prev) => (beforeId ? [...prev, ...page.records] : page.records))
      setHasMore(page.hasMore)
      setTotal(page.total)
      setError(null)
    } catch (e) {
      // 옛 PC(원격 창): 그 메서드를 모른다
      setError(e instanceof Error && /No handler|not a function|unknown method/i.test(e.message) ? 'old' : 'failed')
    } finally {
      setIsLoaded(true)
    }
  }, [])
  // 탭 숫자를 위해 한 번은 바로 받고, 새 기록이 오면 다시
  useEffect(() => {
    void load(filter)
    const off = window.office.onApprovalRecord?.(() => void load(filter))
    return () => off?.()
  }, [filter, load])
  useEffect(() => {
    if (isActive) void load(filter)
  }, [isActive, filter, load])
  return {
    filter,
    setFilter: (f: ApprovalHistoryFilter) => {
      setIsLoaded(false)
      setFilterState(f)
    },
    list,
    hasMore,
    total,
    isLoaded,
    error,
    reload: () => void load(filter),
    loadMore: () => void load(filter, list.at(-1)?.id),
  }
}

/** 오늘 처리 숫자 (승인·반려·자동) */
function useTodayCounts(): ApprovalTodayCounts | null {
  const [counts, setCounts] = useState<ApprovalTodayCounts | null>(null)
  useEffect(() => {
    if (typeof window.office.approvalTodayCounts !== 'function') return
    const load = () =>
      void window.office
        .approvalTodayCounts()
        .then(setCounts)
        .catch(() => {})
    load()
    const off = window.office.onApprovalRecord?.(load)
    return () => off?.()
  }, [])
  return counts
}

/** 오른쪽 칸(넓은 PC): 접힌 '자동 승인 규칙 n개' · 오늘 처리 숫자 */
function InboxAside({ today, onShowDone }: { today: ApprovalTodayCounts | null; onShowDone: () => void }) {
  const staff = useOffice((s) => s.staff)
  const [rules, setRules] = useState<ApprovalRule[]>([])
  useEffect(() => {
    let isActive = true
    const load = () =>
      void window.office
        .approvalRules()
        .then((r) => isActive && setRules(r))
        .catch(() => {})
    load()
    const off = window.office.onApprovalRecord?.(load)
    return () => {
      isActive = false
      off?.()
    }
  }, [])
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? '—'
  return (
    <>
      <Adv tag={t('pending.adv.advanced')} note={t('inboxv2.rules.title', { n: rules.length })}>
        {rules.length === 0 ? (
          <span className="text-muted-foreground phone:text-base text-xs">{t('rule.empty')}</span>
        ) : (
          <div>
            {rules.slice(0, 5).map((r, i) => (
              <div key={r.id} className={`phone:text-base flex min-w-0 items-center gap-2.5 py-2.5 text-[13px] leading-5 ${i > 0 ? 'border-t border-(--line)' : ''}`}>
                <CheckIcon aria-hidden className="size-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <b className="block font-mono text-xs break-all">{ruleLabel(r)}</b>
                  <span className="text-muted-foreground text-xs">{nameOf(r.staffId)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <span className="text-muted-foreground phone:text-base text-xs">{t('inboxv2.rules.note')}</span>
        <div>
          <Button variant="ghost" onClick={() => useOffice.getState().setView('settings')}>
            <SettingsIcon /> {t('inboxv2.rules.change')}
          </Button>
        </div>
      </Adv>
      <Pane pad>
        <div className="text-muted-foreground phone:text-base mb-1.5 text-xs font-semibold">{t('inboxv2.today.title')}</div>
        <div className="phone:text-base text-xs">{today ? t('inboxv2.today.line', { ok: today.approved, no: today.rejected, auto: today.auto }) : '–'}</div>
        <MoreLink onClick={onShowDone}>{t('inboxv2.today.seeDone')}</MoreLink>
      </Pane>
    </>
  )
}

/** 불러오는 중: 띠 + 탭 숫자 '–' + 목록 4줄·상세·오른쪽 뼈대 */
function InboxLoading() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingNote text={t('inboxv2.loading')} />
      <SplitLayout
        list={
          <Pane>
            <PaneTabs
              label={t('inbox.title')}
              value="pending"
              onChange={() => {}}
              options={[
                { value: 'pending', label: t('inboxv2.tab.pending'), n: '–' },
                { value: 'done', label: t('pending.tab.done'), n: '–' },
              ]}
            />
            <SkRows n={4} />
          </Pane>
        }
        detail={<SkDetail tall={140} />}
        aside={
          <Pane pad aria-hidden className="flex flex-col gap-2.5">
            <span className="block h-3.5 w-4/5 rounded-md bg-(--surface-2)" />
            <span className="block h-3.5 w-[55%] rounded-md bg-(--surface-2)" />
          </Pane>
        }
      />
    </div>
  )
}

/** 같은 종류 허락 요청 한꺼번에 승인: 목록·직원·영향(돈·외부 전송)을 보여 주는 확인 창 */
function BulkDialog({ isOpen, onClose, items, ctx }: { isOpen: boolean; onClose: () => void; items: ApprovalItem[]; ctx: ViewCtx }) {
  const [isBusy, setIsBusy] = useState(false)
  const sendsOut = items.filter((it) => approvalImpact(it.approval).outside !== 'none' && approvalImpact(it.approval).outside !== 'fetch').length
  // 질문은 답해야 하므로 여기 없다. 한 건씩 결과를 확인한다(결재 기록은 PC가 남긴다)
  const handleAll = async () => {
    setIsBusy(true)
    let failed = 0
    for (const it of items) {
      try {
        if (!(await window.office.decide(it.approval.id, true))) failed++
      } catch {
        failed++
      }
    }
    setIsBusy(false)
    onClose()
    if (failed) showToast({ kind: 'err', title: t('inboxv2.bulk.failed', { n: failed }), desc: t('inboxv2.bulk.failedDesc') })
    else showToast({ title: t('inboxv2.bulk.done', { n: items.length }), desc: t('inboxv2.bulk.doneDesc') })
  }
  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[min(640px,calc(100vw-32px))]">
        <DialogHeader>
          <DialogTitle>{t('inboxv2.bulk.title', { n: items.length })}</DialogTitle>
          <DialogDescription>{t(sendsOut ? 'inboxv2.bulk.descOut' : 'inboxv2.bulk.desc', { n: sendsOut })}</DialogDescription>
        </DialogHeader>
        <ul className="m-0 flex max-h-[45vh] list-none flex-col overflow-y-auto rounded-(--r-in) bg-(--surface-2) p-0">
          {items.map((it, i) => {
            const v = itemView(it, ctx)
            const imp = approvalImpact(it.approval)
            return (
              <li key={it.key} className={`phone:text-base flex min-w-0 items-start gap-2.5 px-3 py-2.5 text-[13px] leading-5 ${i > 0 ? 'border-t border-(--line)' : ''}`}>
                <Face staff={v.staff} size={20} />
                <div className="min-w-0 flex-1">
                  <b className="block [overflow-wrap:anywhere]">{v.title}</b>
                  <span className="text-muted-foreground text-xs">
                    {v.who} · {t(`pending.impact.short.outside.${imp.outside}` as TKey)}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={isBusy} onClick={() => void handleAll()}>
            <CheckCheckIcon /> {t('inboxv2.bulk.confirm', { n: items.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
