// 직원·조직 > 팀 구성 (시안 docs/design-refresh/renewal/report/a/org.js).
// PC: 목록 320(운영 중 / 끝낸 프로젝트 탭, 팀 n · 프로젝트 n 구역) + 상세 (+ 넓은 PC 오른쪽 240: 무소속 · 끝낸 프로젝트 · 고급 '앱 밖에서 일하는 직원').
// 폰: 목록 한 칸 → 줄을 누르면 상세 새 화면 + 아래 고정 버튼.
// 상세: 사람별 지금 하는 일·상태, 진행 중인 일(단계·진행 막대·[멈추기]), 처리 대기 · 확인 기다림([승인][반려][열어서 확인] / [결과 열기][검토 완료][다시 요청]),
// 숨은 ⋯ 메뉴 대신 보이는 버튼. 프로젝트 끝내기 = 지우지 않고 보관(archiveLab) → '끝낸 프로젝트' 탭, [다시 열기](unarchiveLab).
// 상황: loading(뼈대) · empty(팀 없음) · done(방금 만듦 상자+알림) · error(팀은 만들었지만 일부 저장 실패: 사람별 넣음/못 넣음+[다시 시도]) · many(탭 줄 돋보기·보기 깔때기·더 보기)
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CheckIcon, DownloadIcon, EyeIcon, FileTextIcon, FolderOpenIcon, PauseIcon, PencilIcon, PlusIcon, PresentationIcon, RotateCwIcon, SendIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { ConfirmActions, ConfirmDesc, ConfirmDialogContent, ConfirmTitle } from '@/components/ui/confirm-dialog'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { FilterMenu, TabSearch } from '@/components/filter-menu'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useHeld } from '@/lib/motion'
import { StatusMark, type MarkKind } from '@/components/status-mark'
import { useOffice, useViewLevel, useWorkMode } from '@/store'
import { usePageNew } from '@/mobile/ui'
import { officeOf, teamFloor } from '@shared/officeLevel'
import { labRoomId, roomTeams } from '@shared/chatRooms'
import { fmtDate, t } from '@shared/i18n'
import { hasSendText } from '@shared/approvalEffectUi'
import { inboxItems, matchesQuery, pendingQueue, planProgress, type PendingItem } from '@shared/todayQueue'
import { isDoneNotQuit } from '@shared/taskQuit'
import { isTutorialRunning } from '@shared/tutorial'
import type { Lab, ProcessRun, Staff, Task, Team } from '@shared/types'
import { openRework, openStopTask, openWorkCard } from './work/workUi'
import { approvalImpactItems } from './staffPanel/parts'
import { shownHold, staffStatusText, staffTone } from './staffPanel/staffTone'
import { holdText, useHeldOfStaff } from '@/components/hold-badge'
import { useNow } from './status'
import { itemView, KindBadge, type ViewCtx } from './today/PendingDetail'
import { runDecide, useDecidePhases } from './today/decidePhases'
import { showDecideBlocked } from './useDecide'
import { approvalLock } from '@shared/approvalDetailUi'
import {
  Adv,
  ConfirmButton,
  DetailFrame,
  DetailHint,
  DSec,
  EmptyCard,
  Face,
  FailBox,
  FileLine,
  fmtDur,
  hhmm,
  ImpactLine,
  LoadingNote,
  MoreLink,
  Pane,
  PaneNote,
  PaneTabs,
  ClampQuote,
  Row,
  SectionHead,
  SkDetail,
  SkRows,
  SplitLayout,
  StatusBadge,
} from './today/parts'
import { OrgCreateDialog, type PartialSave } from './OrgCreateDialog'
import { OrgGroupDialog, type OrgDialogKind } from './OrgDialogs'
import { addToTeam, errorText, groupId, groupLeadId, groupMembers, groupName, groupPending, groupRefDocs, groupStatus, groupText, groupWork, isEndedGroup, type OrgGroup } from './orgGroup'
import { ErrorDetail } from './ErrorDetail'
import { friendlyToastText } from '@shared/ipcError'

type Tab = 'live' | 'ended'
type Filter = 'all' | 'waiting' | 'noLead'
/** 이보다 많으면 탭 줄 오른쪽에 돋보기·보기 깔때기를 보인다 (시안 org#many) */
const MANY = 8
/** 구역마다 이만큼씩 보이고 나머지는 '더 보기' */
const PAGE = 20
/** 상세 '확인 기다림'에 바로 보이는 수 (넘으면 결재함으로) */
const PENDING_SHOWN = 3
const NO_LABS: Lab[] = []

interface GroupInfo {
  group: OrgGroup
  id: string
  members: Staff[]
  lead: Staff | null
  pending: PendingItem[]
}

export function OrgPage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const teams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'hired')))
  const externalTeams = useOffice(useShallow((s) => s.teams.filter((tm) => tm.kind === 'project')))
  const labs = useOffice((s) => s.labs)
  const archived = useOffice((s) => s.archivedLabs ?? NO_LABS)
  const staff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  const now = useNow(30_000)

  const [tab, setTab] = useState<Tab>('live')
  const [selId, setSelId] = useState<string | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [creating, setCreating] = useState(false)
  // 폰: 새 팀·프로젝트는 위 막대 ＋ (시안 org.js phoneActions — 본문 위 버튼 없음)
  usePageNew(() => setCreating(true))
  const [newId, setNewId] = useState<string | null>(null)
  const [partial, setPartial] = useState<PartialSave | null>(null)
  const [dialog, setDialog] = useState<{ kind: OrgDialogKind; id: string } | null>(null)
  // 창들은 닫힘 움직임 동안 마지막 값으로 그려 둔다 (29절)
  const { held: heldCreating, isOpen: isCreateOpen } = useHeld(creating)
  const { held: heldDialog, isOpen: isDialogOpen } = useHeld(dialog)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(PAGE)

  const hired = useMemo(() => staff.filter((s) => s.kind === 'hired' && !s.isQuick), [staff])
  const staffById = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff])
  // 연습 중엔 결재함·메뉴 숫자처럼 연습 항목만 센다
  const isPractice = useOffice((s) => isTutorialRunning(s.tutorial))
  const scheduleResults = useOffice((s) => s.scheduleResults)
  const pendingAll = useMemo(() => inboxItems(pendingQueue({ staff, tasks, runs, meetings, scheduleResults, isPractice })), [staff, tasks, runs, meetings, scheduleResults, isPractice])
  const ctx: ViewCtx = { staffById, tasks, now }

  const info = (group: OrgGroup): GroupInfo => {
    const members = groupMembers(group, hired)
    return { group, id: groupId(group), members, lead: members.find((m) => m.id === groupLeadId(group)) ?? null, pending: groupPending(pendingAll, members) }
  }
  const liveTeams = teams.map((team) => info({ kind: 'team', team }))
  const liveLabs = labs.map((lab) => info({ kind: 'project', lab }))
  const ended = archived.map((lab) => info({ kind: 'project', lab }))
  const live = [...liveTeams, ...liveLabs]
  const hasTools = tab === 'live' ? live.length > MANY : ended.length > MANY
  const leadName = (g: GroupInfo) => g.lead?.name ?? ''
  const passes = (g: GroupInfo) =>
    (filter === 'all' || (filter === 'waiting' ? g.pending.length > 0 : !g.lead)) && matchesQuery([groupName(g.group), leadName(g), groupText(g.group)], query)
  const shownTeams = liveTeams.filter(passes)
  const shownLabs = liveLabs.filter(passes)
  const shownEnded = ended.filter((g) => matchesQuery([groupName(g.group), leadName(g)], query))
  const visible = tab === 'live' ? [...shownTeams.slice(0, limit), ...shownLabs.slice(0, limit)] : shownEnded

  const all = tab === 'live' ? live : ended
  const cur = all.find((g) => g.id === selId) ?? visible[0] ?? null
  const isPhoneOpen = isPhoneDetail && cur !== null
  // 고른 줄이 사라지면(다른 곳에서 없앰·끝냄) 폰 상세를 닫는다
  useEffect(() => {
    if (selId && !all.some((g) => g.id === selId)) setIsPhoneDetail(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId, all.length])

  const open = (id: string) => {
    setSelId(id)
    setIsPhoneDetail(true)
    if (id !== newId) setNewId(null)
  }
  const switchTab = (v: Tab, id: string | null = null) => {
    setTab(v)
    setSelId(id)
    setIsPhoneDetail(Boolean(id))
    setLimit(PAGE)
  }

  const handleCreated = (id: string) => {
    setNewId(id)
    setPartial(null)
    switchTab('live', id)
    setIsPhoneDetail(true)
    // 스냅숏이 오기 전이라 이름은 다음 그리기에서 읽는다
    setTimeout(() => {
      const s = useOffice.getState()
      const team = s.teams.find((x) => x.id === id)
      const lab = s.labs.find((x) => x.id === id)
      const g: OrgGroup | null = team ? { kind: 'team', team } : lab ? { kind: 'project', lab } : null
      if (!g) return
      const lead = s.staff.find((x) => x.id === groupLeadId(g))
      showToast({
        kind: 'ok',
        title: t('v3org.toast.created', { name: groupName(g) }),
        desc: lead ? t('v3org.toast.createdLead', { lead: lead.name }) : t('v3org.toast.createdNoLead'),
        actions: lead ? [{ label: t('v3org.firstWork'), onClick: () => setDialog({ kind: 'work', id }) }] : undefined,
      })
    }, 300)
  }
  const handlePartial = (p: PartialSave) => {
    setPartial(p)
    setNewId(null)
    switchTab('live', p.teamId)
    setIsPhoneDetail(true)
    toastPartial(p, () => void retryPartial(p))
  }
  const retryPartial = async (p: PartialSave) => {
    const r = await addToTeam(p.teamId, p.failed)
    const added = [...p.added, ...r.added]
    const leadOk = p.leadId && added.includes(p.leadId) ? p.leadId : null
    let isLeadSaved = p.isLeadSaved
    let reason = r.reason
    if (!isLeadSaved) {
      try {
        await window.office.updateTeam(p.teamId, { leadId: leadOk, ...(p.description ? { description: p.description } : {}) })
        isLeadSaved = leadOk === p.leadId
      } catch (e) {
        reason ||= errorText(e)
      }
    }
    if (r.failed.length || !isLeadSaved) {
      const next = { ...p, added, failed: r.failed, isLeadSaved, reason }
      setPartial(next)
      toastPartial(next, () => void retryPartial(next))
      return
    }
    setPartial(null)
    handleCreated(p.teamId)
  }

  const counts = { waiting: live.filter((g) => g.pending.length > 0).length, noLead: live.filter((g) => !g.lead).length }
  const isEmpty = isLoaded && live.length === 0
  const dialogGroup = heldDialog ? (live.find((g) => g.id === heldDialog.id) ?? ended.find((g) => g.id === heldDialog.id))?.group : undefined

  return (
    <Page
      title={t('navGroup.staffOrg')}
      description={t('v3org.sub', { teams: teams.length, labs: labs.length })}
      actions={
        <Button className="phone:hidden" onClick={() => setCreating(true)}>
          <PlusIcon /> {t('v3org.new')}
        </Button>
      }
      isPhoneHeadHidden
    >
      <div className="flex flex-col gap-4">
        {!isLoaded ? (
          <>
            <LoadingNote text={t('v3org.loading')} />
            <SplitLayout
              list={
                <Pane>
                  <SkRows n={4} />
                </Pane>
              }
              detail={<SkDetail />}
            />
          </>
        ) : (
          <SplitLayout
            list={
              <>
                <Pane>
                  <PaneTabs
                    label={t('nav.org')}
                    value={tab}
                    onChange={(v) => switchTab(v)}
                    options={[
                      { value: 'live', label: t('v3org.tab.live'), n: live.length },
                      { value: 'ended', label: t('v3org.tab.ended'), n: ended.length },
                    ]}
                    // 많을 때만 찾기·보기 거르기 — 탭 줄 오른쪽 돋보기·깔때기로 한 줄 (애플식). 보기 거르기는 운영 중에만 (끝난 탭은 찾기만)
                    right={
                      hasTools && (
                        <div className="flex items-center gap-2">
                          {tab === 'live' && viewFilter()}
                          <TabSearch query={query} onChange={setQuery} label={t('v3org.search')} />
                        </div>
                      )
                    }
                  />
                  {tab === 'live' ? liveList() : endedList()}
                </Pane>
                {tab === 'live' && !isEmpty && (
                  <button type="button" onClick={() => setCreating(true)} className="focus-ring flex min-w-0 items-center gap-3 rounded-(--r-card) bg-(--fill) px-4 py-3 text-left hover:bg-(--fill-hover)">
                    <PlusIcon aria-hidden className="size-5 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <b className="phone:text-base block text-sm leading-5">{t('v3org.new')}</b>
                      <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.newHint')}</span>
                    </span>
                  </button>
                )}
              </>
            }
            detail={detail()}
            aside={<OrgAside hired={hired} teams={teams} ended={ended} tasks={tasks} externalTeams={externalTeams} staff={staff} onShowEnded={(id) => switchTab('ended', id)} />}
          />
        )}
      </div>

      {heldCreating && <OrgCreateDialog open={isCreateOpen} onClose={() => setCreating(false)} onCreated={handleCreated} onPartial={handlePartial} />}
      {heldDialog && dialogGroup && <OrgGroupDialog open={isDialogOpen} kind={heldDialog.kind} group={dialogGroup} onClose={() => setDialog(null)} />}
    </Page>
  )

  /** 보기 거르기 = 깔때기 하나 (전체·확인 기다림·리더 없음 중 하나, 결재함 pendingFilters와 같은 꼴) */
  function viewFilter() {
    const opts: { value: Filter; text: string; name: string }[] = [
      { value: 'all', text: t('v3org.chip.all', { n: live.length }), name: '' },
      { value: 'waiting', text: t('v3org.chip.waiting', { n: counts.waiting }), name: t('v3staff.badge.wait') },
      { value: 'noLead', text: t('v3org.chip.noLead', { n: counts.noLead }), name: t('v3org.noLead') },
    ]
    return (
      <FilterMenu
        on={filter === 'all' ? [] : [opts.find((o) => o.value === filter)?.name ?? '']}
        groups={[{ head: t('v3org.filter.view'), items: opts.map((o) => ({ key: o.value, isOn: filter === o.value, text: o.text, pick: () => setFilter(o.value) })) }]}
      />
    )
  }

  function row(g: GroupInfo) {
    const st = groupStatus(g.members, g.pending.length)
    const isPartial = partial?.teamId === g.id
    const badge = isPartial ? (
      <StatusBadge tone="err">{t('v3org.st.partial')}</StatusBadge>
    ) : newId === g.id ? (
      <StatusBadge tone="ok">{t('v3org.st.justMade')}</StatusBadge>
    ) : isEndedGroup(g.group) ? (
      <StatusBadge tone="ok">{t('v3org.st.ended', { date: endedDate(g.group) })}</StatusBadge>
    ) : (
      <StatusBadge tone={st.tone}>{st.text}</StatusBadge>
    )
    return (
      <Row
        key={g.id}
        face={<Face staff={g.lead ?? g.members[0]} />}
        title={groupName(g.group)}
        badge={badge}
        meta={
          // 종류 꼬리표(팀·프로젝트)는 뒤 글과 한 덩어리 — 줄이 넘치면 꼬리표만 남지 않고 같이 내려간다 (시안 org 목록 줄)
          <span className="inline-flex min-w-0 items-center gap-2">
            <KindTag kind={g.group.kind} />
            <span className="min-w-0">{g.lead ? t('v3org.row.lead', { name: g.lead.name, n: g.members.length }) : t('v3org.row.noLead', { n: g.members.length })}</span>
          </span>
        }
        isSelected={cur?.id === g.id}
        onClick={() => open(g.id)}
      />
    )
  }

  function liveList() {
    if (isEmpty)
      return (
        <div className="p-4">
          <EmptyCard
            className="p-4"
            face={<Face staff={hired[0]} size={48} />}
            title={t('v3org.empty.title')}
            desc={t('v3org.empty.desc')}
            action={
              <Button onClick={() => setCreating(true)}>
                <PlusIcon /> {t('v3org.new')}
              </Button>
            }
          />
        </div>
      )
    if (shownTeams.length + shownLabs.length === 0)
      return (
        <div className="flex flex-col items-start gap-2 border-t border-(--line) p-4">
          <span className="text-muted-foreground phone:text-base text-sm">{t('v3org.noMatch')}</span>
          <Button
            variant="outline"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
          >
            {t('v3org.clearFilter')}
          </Button>
        </div>
      )
    const left = Math.max(0, shownTeams.length - limit) + Math.max(0, shownLabs.length - limit)
    return (
      <>
        {shownTeams.length > 0 && (
          <>
            <SectionHead title={t('orgCard.kind.team')} n={shownTeams.length} />
            <div className="mt-2 border-t border-(--line)">{shownTeams.slice(0, limit).map(row)}</div>
          </>
        )}
        {shownLabs.length > 0 && (
          <>
            <SectionHead title={t('orgCard.kind.project')} n={shownLabs.length} />
            <div className="mt-2 border-t border-(--line)">{shownLabs.slice(0, limit).map(row)}</div>
          </>
        )}
        {left > 0 && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setLimit((n) => n + PAGE)}>{t('v3org.more', { total: shownTeams.length + shownLabs.length, n: Math.min(left, PAGE * 2) })}</MoreLink>
          </div>
        )}
      </>
    )
  }

  function endedList() {
    if (ended.length === 0) return <PaneNote>{t('v3org.ended.empty')}</PaneNote>
    if (shownEnded.length === 0) return <PaneNote>{t('v3org.noMatch')}</PaneNote>
    return <div className="mt-3 border-t border-(--line)">{shownEnded.map(row)}</div>
  }

  function detail(): ReactNode {
    if (isEmpty && tab === 'live') return <EmptyDetail hired={hired} />
    if (!cur) return <DetailHint title={t('v3org.hint.title')} desc={t('v3org.hint.desc')} />
    return (
      <GroupDetail
        key={cur.id}
        g={cur}
        ctx={ctx}
        teams={teams}
        tasks={tasks}
        runs={runs}
        isNew={newId === cur.id}
        partial={partial?.teamId === cur.id ? partial : null}
        onRetry={() => (partial ? retryPartial(partial) : Promise.resolve())}
        onDialog={(kind) => setDialog({ kind, id: cur.id })}
        onEnded={(id) => switchTab('ended', id)}
        onReopened={(id) => switchTab('live', id)}
        isPhoneOpen={isPhoneOpen}
        onBack={() => setIsPhoneDetail(false)}
      />
    )
  }
}

function toastPartial(p: PartialSave, retry: () => void) {
  const name = useOffice.getState().teams.find((x) => x.id === p.teamId)?.name ?? ''
  showToast({
    kind: 'err',
    title: t('v3org.toast.partial', { name }),
    desc: p.failed.length ? t('v3org.toast.partialDesc', { n: p.failed.length }) : t('v3org.toast.partialLead'),
    actions: [{ label: t('v3org.retry'), onClick: retry }],
  })
}

const endedDate = (g: OrgGroup) => (g.kind === 'project' && g.lab.endedAt ? fmtDate(g.lab.endedAt, { month: 'short', day: 'numeric' }) : '')

function KindTag({ kind }: { kind: OrgGroup['kind'] }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-full px-2 text-[11px] leading-4 font-bold phone:text-sm', kind === 'project' ? 'bg-(--sel) text-(--primary-press) dark:text-primary' : 'text-muted-foreground bg-(--fill)')}>
      {t(kind === 'team' ? 'orgCard.kind.team' : 'orgCard.kind.project')}
    </span>
  )
}

const TONE_MARK: Partial<Record<string, MarkKind>> = { ok: 'done', wait: 'wait', err: 'fail', info: 'running', neutral: 'none' }

type MemberNote = { mark: MarkKind; text: string }

/** 사람 한 명 칸 (시안 .org-mem .m): 얼굴 · 이름(★ 리더) · 지금 하는 일·상태 */
function MemberCard({ s, isLead, tasks, now, note, isFailed }: { s: Staff; isLead: boolean; tasks: readonly Task[]; now: number; note?: MemberNote; isFailed?: boolean }) {
  const select = useOffice((st) => st.select)
  const tone = staffTone(s)
  // 쉬는 중인데 요금제 한도로 보류된 일이 있으면 '한도로 보류 · 오후 6:30 시작'(주황) — 직원 목록과 같은 판정
  const held = shownHold(s, useHeldOfStaff(s.id))
  const task = tasks.find((x) => x.assigneeId === s.id && x.status === 'doing' && !(s.queuedTaskIds ?? []).includes(x.id))
  const line: MemberNote =
    note ??
    (held
      ? { mark: 'wait', text: holdText(held) }
      : tone === 'info' && task
        ? { mark: 'running', text: t('v3org.mem.doing', { title: task.title, dur: fmtDur(now - s.statusSince) }) }
        : { mark: TONE_MARK[tone] ?? 'none', text: staffStatusText(s) })
  return (
    <button
      type="button"
      onClick={() => select(s.id)}
      className={cn('focus-ring flex min-h-14 min-w-0 items-center gap-2.5 rounded-(--r-in) px-2.5 py-2 text-left', isFailed ? 'bg-(--err-bg)' : 'bg-(--surface-2) hover:bg-(--fill)')}
    >
      <Face staff={s} size={32} />
      <span className="phone:text-base min-w-0 flex-1 text-[13px] leading-5">
        <b className="block font-[650] [overflow-wrap:anywhere]">
          {s.name}
          {isLead && ` · ${t('v3org.leadBadge')}`}
        </b>
        <span className={cn('phone:text-sm block text-xs leading-[18px] [overflow-wrap:anywhere]', isFailed ? 'font-semibold text-(--err)' : held && !note ? 'font-semibold text-(--wait)' : 'text-muted-foreground')}>
          <StatusMark kind={line.mark} className="mr-1" />
          {line.text}
        </span>
      </span>
    </button>
  )
}

/** 진행 막대 */
function Bar({ value }: { value: number }) {
  return (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-(--fill)" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <i className="bg-primary block h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, value * 100))}%` }} />
    </div>
  )
}

function GroupDetail({
  g,
  ctx,
  teams,
  tasks,
  runs,
  isNew,
  partial,
  onRetry,
  onDialog,
  onEnded,
  onReopened,
  isPhoneOpen,
  onBack,
}: {
  g: GroupInfo
  ctx: ViewCtx
  teams: Team[]
  tasks: readonly Task[]
  runs: readonly ProcessRun[]
  isNew: boolean
  partial: PartialSave | null
  onRetry: () => Promise<void>
  onDialog: (kind: OrgDialogKind) => void
  onEnded: (id: string) => void
  onReopened: (id: string) => void
  isPhoneOpen: boolean
  onBack: () => void
}) {
  const openChatRoom = useOffice((s) => s.openChatRoom)
  const setView = useOffice((s) => s.setView)
  const setMeetingPreset = useOffice((s) => s.setMeetingPreset)
  const staff = useOffice((s) => s.staff)
  const level = useViewLevel()
  const isWorkMode = useWorkMode()
  const [isRetrying, setIsRetrying] = useState(false)
  const { group, members, lead, pending } = g
  const isEnded = isEndedGroup(group)
  const name = groupName(group)
  const kindName = t(group.kind === 'team' ? 'orgCard.kind.team' : 'orgCard.kind.project')
  const st = groupStatus(members, pending.length)
  const text = groupText(group)
  const docs = groupRefDocs(group)
  const work = isEnded ? { tasks: [], runs: [] } : groupWork(group, members, tasks, runs)
  const room = isEnded ? null : group.kind === 'team' ? (roomTeams([group.team]).length > 0 ? group.team.id : null) : group.lab.isPractice ? null : labRoomId(group.lab.id)
  const { floors } = officeOf(level)
  const floor = group.kind === 'team' && floors >= 2 && !isWorkMode ? teamFloor(group.team, level, teams, staff.filter((s) => !s.isQuick)) : null
  const doneCount = group.kind === 'project' ? tasks.filter((x) => x.labId === group.lab.id && isDoneNotQuit(x)).length : 0
  const failedStaff = (partial?.failed ?? []).map((id) => ctx.staffById.get(id)).filter((s): s is Staff => Boolean(s))

  const metaParts = [t('v3org.meta.people', { n: members.length })]
  if (floor) metaParts.push(t('v3org.floor', { n: floor }))
  if (isEnded) metaParts.push(t('v3org.meta.results', { n: doneCount }))

  const retry = async () => {
    setIsRetrying(true)
    await onRetry()
    setIsRetrying(false)
  }
  const reopen = async () => {
    try {
      await window.office.unarchiveLab(g.id)
      showToast({ kind: 'ok', title: t('v3org.toast.reopened', { name }) })
      onReopened(g.id)
    } catch (e) {
      showToast({ kind: 'err', title: t('v3org.toast.reopenFailed'), desc: friendlyToastText(e, '', 'OrgPage.reopen') || undefined })
    }
  }

  const badge = partial ? (
    <StatusBadge tone="err">{t('v3org.st.partial')}</StatusBadge>
  ) : isNew ? (
    <StatusBadge tone="ok">{t('v3org.st.justMade')}</StatusBadge>
  ) : isEnded ? (
    <StatusBadge tone="ok">{t('v3org.st.ended', { date: endedDate(group) })}</StatusBadge>
  ) : (
    <StatusBadge tone={st.tone}>{st.text}</StatusBadge>
  )

  const actions = isEnded ? (
    <Button onClick={() => void reopen()}>
      <RotateCwIcon /> {t('v3org.reopen')}
    </Button>
  ) : partial ? (
    <>
      <Button onClick={() => void retry()} disabled={isRetrying}>
        <RotateCwIcon /> {t('v3org.retry')}
      </Button>
      <Button variant="secondary" disabled>
        <SendIcon /> {t('orgCard.work')}
      </Button>
    </>
  ) : (
    <>
      <Button variant={isNew ? 'secondary' : 'default'} onClick={() => onDialog('work')}>
        <SendIcon /> {t('orgCard.work')}
      </Button>
      {room && (
        <Button variant="secondary" onClick={() => openChatRoom(room)}>
          {t('orgCard.chat')}
        </Button>
      )}
      <Button variant="ghost" onClick={() => onDialog('info')}>
        <PencilIcon /> {t('orgCard.menu.info')}
      </Button>
      {group.kind === 'project' && <EndProjectButton lab={group.lab} onEnded={onEnded} />}
    </>
  )
  const phoneActions = isEnded ? (
    <Button size="lg" onClick={() => void reopen()}>
      <RotateCwIcon /> {t('v3org.reopen')}
    </Button>
  ) : partial ? (
    <>
      <Button size="lg" variant="secondary" onClick={onBack}>
        {t('common.close')}
      </Button>
      <Button size="lg" onClick={() => void retry()} disabled={isRetrying}>
        {t('v3org.retry')}
      </Button>
    </>
  ) : (
    <Button size="lg" onClick={() => onDialog('work')}>
      <SendIcon /> {t('orgCard.work')}
    </Button>
  )

  const shownPending = pending.slice(0, PENDING_SHOWN)

  return (
    <DetailFrame
      crumb={[t('navGroup.staffOrg'), t('nav.org'), isEnded ? t('v3org.tab.ended') : kindName]}
      title={name}
      badge={
        <>
          {badge}
          <KindTag kind={group.kind} />
        </>
      }
      staff={lead}
      name={lead ? t('v3org.leadIs', { name: lead.name }) : t('v3org.noLead')}
      meta={metaParts.join(' · ')}
      actions={actions}
      phoneActions={phoneActions}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('nav.org')}
      phoneTitle={name}
      top={
        <>
          {isNew && !partial && (
            <div role="status" className="rounded-(--r-in) bg-(--ok-bg) p-4">
              <div className="flex items-center gap-1.5 text-base leading-6 font-bold text-(--ok)">
                <CheckIcon className="size-4" /> {t('v3org.done.title', { name })}
              </div>
              <div className="phone:text-base mt-1 text-[13px] leading-5">{lead ? t('v3org.done.desc', { lead: lead.name }) : t('v3org.done.descNoLead')}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => onDialog('work')}>
                  <SendIcon /> {lead ? t('v3org.firstWork') : t('orgCard.work')}
                </Button>
                {room && (
                  <Button variant="secondary" onClick={() => openChatRoom(room)}>
                    {t('v3org.openRoom')}
                  </Button>
                )}
              </div>
            </div>
          )}
          {partial && (
            <FailBox title={t('v3org.partial.title')}>
              {failedStaff.length ? t('v3org.partial.desc', { names: failedStaff.map((s) => s.name).join(', ') }) : t('v3org.partial.descLead')}
              <ErrorDetail raw={partial.reason} />
            </FailBox>
          )}
          {!isEnded && !lead && members.length > 0 && <div className="phone:text-base rounded-(--r-in) bg-(--wait-bg) px-3 py-2.5 text-[13px] leading-5">{t('v3org.noLeadHint')}</div>}
          {isEnded && <div className="phone:text-base text-muted-foreground rounded-(--r-in) bg-(--surface-2) px-3 py-2.5 text-[13px] leading-5">{t('v3org.ended.note')}</div>}
          {shownPending.length > 0 && (
            <DSec title={t('v3org.waiting.title', { n: pending.length })}>
              <div className="rounded-(--r-in) bg-(--wait-bg) px-3">
                {shownPending.map((it, i) => (
                  <PendingRow key={it.key} it={it} ctx={ctx} isFirst={i === 0} />
                ))}
              </div>
              {pending.length > shownPending.length && <MoreLink onClick={() => setView('inbox')}>{t('v3org.waiting.more', { n: pending.length })}</MoreLink>}
            </DSec>
          )}
        </>
      }
    >
      <DSec title={t(group.kind === 'project' ? 'orgCard.goal' : 'orgCard.create.what')}>
        {text ? (
          <ClampQuote text={text} />
        ) : isEnded ? (
          <span className="text-muted-foreground phone:text-base text-[13px]">{t('v3org.goalNone')}</span>
        ) : (
          <div className="phone:text-base flex flex-wrap items-center gap-2 rounded-(--r-in) bg-(--surface-2) px-3 py-2 text-[13px] leading-5">
            <span className="text-muted-foreground min-w-0 flex-1">{t(group.kind === 'team' ? 'orgCard.whatEmpty' : 'orgCard.goalEmpty')}</span>
            <Button variant="secondary" size="sm" onClick={() => onDialog('info')}>
              {t('orgCard.write')}
            </Button>
          </div>
        )}
      </DSec>

      <DSec
        title={t('v3org.people', { n: partial ? `${members.length}/${members.length + failedStaff.length}` : members.length })}
        side={
          !isEnded && (
            <MoreLink onClick={() => onDialog('people')} className="min-h-0 py-0">
              {t('orgCard.menu.members')}
            </MoreLink>
          )
        }
      >
        {members.length + failedStaff.length === 0 ? (
          <span className="text-muted-foreground phone:text-base text-[13px]">{t('orgCard.nobody')}</span>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-2">
            {members.map((s) => (
              <MemberCard
                key={s.id}
                s={s}
                isLead={s.id === lead?.id}
                tasks={tasks}
                now={ctx.now}
                note={partial ? { mark: 'done', text: t(s.id === lead?.id ? 'v3org.partial.addedLead' : 'v3org.partial.added') } : undefined}
              />
            ))}
            {failedStaff.map((s) => (
              <MemberCard key={s.id} s={s} isLead={false} tasks={tasks} now={ctx.now} note={{ mark: 'fail', text: t('v3org.partial.failed') }} isFailed />
            ))}
          </div>
        )}
      </DSec>

      {work.tasks.length + work.runs.length > 0 && (
        <DSec title={t('v3org.progress.title', { n: work.tasks.length + work.runs.length })}>
          <div className="flex flex-col gap-2">
            {work.tasks.map(({ staff: s, task }) => {
              const pp = planProgress(task, tasks)
              return (
                <div key={task.id} className="flex min-w-0 items-start gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
                  <Face staff={s} size={28} />
                  <div className="phone:text-base min-w-0 flex-1 text-[13px] leading-5">
                    <button type="button" onClick={() => openWorkCard(task.id)} className="block text-left font-[650] [overflow-wrap:anywhere] hover:underline">
                      {task.title}
                      {pp && ` (${t('v3org.work.steps', { done: pp.done, total: pp.total })})`}
                    </button>
                    <span className="text-muted-foreground phone:text-sm text-xs">{t('v3org.progress.line', { name: s.name, dur: fmtDur(ctx.now - s.statusSince), time: hhmm(task.updatedAt) })}</span>
                    {pp && <Bar value={pp.total ? pp.done / pp.total : 0} />}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => openStopTask(task.id, task.plan ? 'plan' : 'task')}>
                    <PauseIcon /> {t('v3org.stop')}
                  </Button>
                </div>
              )
            })}
            {work.runs.map((r) => {
              const s = r.currentStaffId ? ctx.staffById.get(r.currentStaffId) : undefined
              return (
                <div key={r.id} className="flex min-w-0 items-start gap-2.5 rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
                  <Face staff={s} size={28} />
                  <div className="phone:text-base min-w-0 flex-1 text-[13px] leading-5">
                    <b className="block font-[650] [overflow-wrap:anywhere]">
                      {r.manualTitle} ({t('v3org.progress.step', { i: Math.min(r.stepIndex + 1, r.steps.length), n: r.steps.length })})
                    </b>
                    <span className="text-muted-foreground phone:text-sm text-xs">
                      {r.status === 'checking' ? t('v3org.progress.checking') : t('v3org.progress.running', { dur: fmtDur(ctx.now - r.createdAt) })}
                      {s && ` · ${s.name}`}
                    </span>
                    <Bar value={r.steps.length ? r.stepIndex / r.steps.length : 0} />
                  </div>
                  <ConfirmButton
                    label={t('v3org.stop')}
                    icon={<PauseIcon />}
                    size="sm"
                    title={t('v3org.stopRun.title', { name: r.manualTitle })}
                    desc={t('v3org.stopRun.desc')}
                    confirmLabel={t('v3org.stop')}
                    isDanger
                    onConfirm={async () => {
                      try {
                        await window.office.stopRun(r.id)
                      } catch (e) {
                        showToast({ kind: 'err', title: t('v3org.stopRun.failed'), desc: friendlyToastText(e, '', 'OrgPage.stopRun') || undefined })
                      }
                    }}
                  />
                </div>
              )
            })}
          </div>
        </DSec>
      )}

      {docs.length > 0 && (
        <DSec
          title={t('v3org.docs', { n: docs.length })}
          side={
            !isEnded && (
              <MoreLink onClick={() => onDialog('refDocs')} className="min-h-0 py-0">
                {t('v3org.docsEdit')}
              </MoreLink>
            )
          }
        >
          <div className="flex flex-col gap-2">
            {docs.map((d) => (
              <FileLine key={d} name={d.split(/[\\/]/).pop() || d} sub={d} />
            ))}
          </div>
        </DSec>
      )}

      {!isEnded && (
        <Adv tag={t('pending.adv.advanced')} note={t('v3org.adv.note')}>
          <div className="flex flex-wrap gap-2">
            {docs.length === 0 && (
              <Button variant="secondary" size="sm" onClick={() => onDialog('refDocs')}>
                <FileTextIcon /> {t('orgCard.menu.refDocs')}
              </Button>
            )}
            {group.kind === 'project' && (
              <Button variant="secondary" size="sm" onClick={() => onDialog('workplace')}>
                <FolderOpenIcon /> {t('orgCard.menu.workplace')}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMeetingPreset({ topic: t(group.kind === 'team' ? 'orgCard.meetingTopic' : 'lab.meetingTopic', { name }), participantIds: members.map((m) => m.id) })
                setView('meeting')
              }}
            >
              <PresentationIcon /> {t('orgCard.menu.meeting')}
            </Button>
            {group.kind === 'project' && window.officePack && (
              <Button variant="secondary" size="sm" onClick={() => void exportLab(group.lab.id)}>
                <DownloadIcon /> {t('orgCard.menu.export')}
              </Button>
            )}
            {group.kind === 'team' && (
              <ConfirmButton
                label={t('orgCard.menu.deleteTeam')}
                icon={<Trash2Icon />}
                size="sm"
                className="text-(--err)"
                title={t('v3org.deleteTeam.title', { name })}
                desc={t('v3org.deleteTeam.desc')}
                confirmLabel={t('orgCard.menu.deleteTeam')}
                isDanger
                onConfirm={async () => {
                  try {
                    await window.office.deleteTeam(group.team.id)
                  } catch (e) {
                    showToast({ kind: 'err', title: t('v3org.deleteTeam.failed'), desc: friendlyToastText(e, '', 'OrgPage.deleteTeam') || undefined })
                  }
                }}
              />
            )}
          </div>
          {group.kind === 'team' && floors >= 2 && !isWorkMode && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.floorPick')}</span>
              {/* 층 고르기 = 하나만 고르기라 Segmented (25절) */}
              <Segmented
                aria-label={t('v3org.floorPick')}
                value={String(floor)}
                onValueChange={(v) => Number(v) !== floor && void window.office.updateTeam(group.team.id, { floor: Number(v) })}
                options={Array.from({ length: floors }, (_, i) => ({ value: String(i + 1), label: t('v3org.floor', { n: i + 1 }) }))}
              />
            </div>
          )}
        </Adv>
      )}
    </DetailFrame>
  )
}

async function exportLab(labId: string) {
  try {
    const r = await window.officePack?.exportLab(labId)
    if (r) showToast({ kind: r.ok ? 'ok' : 'err', title: r.message })
  } catch {
    showToast({ kind: 'err', title: t('pack.err.write') })
  }
}

/** 처리 대기 한 건 (시안 .org-q): 얼굴 · 제목 · 종류·기다린 시간 · (허락이면 영향 한 줄) · 버튼 */
function PendingRow({ it, ctx, isFirst }: { it: PendingItem; ctx: ViewCtx; isFirst: boolean }) {
  const openPlanInInbox = useOffice((s) => s.openPlanInInbox)
  const setView = useOffice((s) => s.setView)
  const approvalId = it.kind === 'approval' ? it.approval.id : ''
  const phase = useDecidePhases((s) => (approvalId ? s[approvalId] : undefined))
  const [isBusy, setIsBusy] = useState(false)
  const v = itemView(it, ctx)
  const isSending = phase?.phase === 'busy'
  const openInInbox = () => (it.kind === 'plan' ? openPlanInInbox(it.task.id) : it.kind === 'approval' ? useOffice.getState().openApprovalInInbox(it.approval.id) : setView('inbox'))
  const decide = (allow: boolean) => {
    if (it.kind !== 'approval') return
    const id = it.approval.id
    // 허락이 잠긴 결재(받는 사람 미확인·생략 있음)는 여기서 보내지 않고 결재함 상세로 — 까닭과 [고쳐 달라]가 거기 있다
    if (allow && approvalLock(it.approval.detail)) return openInInbox()
    void runDecide(id, allow, undefined, () => window.office.decide(id, allow)).then((blocked) => blocked && showDecideBlocked(id, blocked))
  }
  const completeReview = async (task: Task) => {
    setIsBusy(true)
    try {
      await window.office.updateTask(task.id, { status: 'done' })
      showToast({ kind: 'ok', title: t('pending.toast.reviewed'), desc: t('pending.toast.movedDone', { title: task.title }) })
    } catch (e) {
      showToast({ kind: 'err', title: t('pending.fail.reviewTitle'), desc: friendlyToastText(e, '', 'OrgPage.review') || undefined })
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 py-3', !isFirst && 'border-t border-(--wait)/25')}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Face staff={v.staff} size={28} />
        <div className="min-w-0 flex-1">
          <b className="phone:text-base block text-sm leading-5 font-[650] [overflow-wrap:anywhere]">{v.title}</b>
          <span className="text-muted-foreground phone:text-sm flex flex-wrap items-center gap-1.5 text-xs">
            <KindBadge kind={it.kind} />
            {v.meta}
          </span>
        </div>
      </div>
      {it.kind === 'approval' && <ImpactLine items={approvalImpactItems(it.approval)} />}
      {phase?.phase === 'failed' && <span className="phone:text-base text-xs font-semibold text-(--err)">{t('pending.badge.decideFailed')}</span>}
      <div className="flex flex-wrap gap-2">
        {it.kind === 'approval' && phase?.phase !== 'done' && (
          <>
            {/* 보낼 글이 있으면 옆의 [열기]로 전문을 읽고 승인한다 */}
            {!hasSendText(it.approval) && (
              <Button variant="secondary" size="sm" disabled={isSending} onClick={() => decide(true)}>
                <CheckIcon /> {t('v3org.approve')}
              </Button>
            )}
            <Button variant="secondary" size="sm" disabled={isSending} onClick={() => decide(false)}>
              {t('v3org.reject')}
            </Button>
          </>
        )}
        {it.kind === 'review' ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => openWorkCard(it.task.id, 'report')}>
              <EyeIcon /> {t('v3org.openResult')}
            </Button>
            <Button variant="secondary" size="sm" disabled={isBusy} onClick={() => void completeReview(it.task)}>
              {t('pending.review.done')}
            </Button>
            {it.task.assigneeId && (
              <Button variant="ghost" size="sm" onClick={() => openRework(it.task.id)}>
                {t('pending.rework')}
              </Button>
            )}
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={openInInbox}>
            <EyeIcon /> {t('v3org.openCheck')}
          </Button>
        )}
      </div>
    </div>
  )
}

/** 프로젝트 끝내기 = 보관 (앱 안 확인 창). 진행 중인 일이 있으면 메인이 거절한 이유(lab_busy)를 창 안에 보여 준다 */
function EndProjectButton({ lab, onEnded }: { lab: Lab; onEnded: (id: string) => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const handleEnd = async () => {
    setIsBusy(true)
    setError('')
    try {
      await window.office.archiveLab(lab.id)
      setIsOpen(false)
      showToast({ kind: 'ok', title: t('v3org.toast.ended', { name: lab.name }), desc: t('v3org.toast.endedDesc'), actions: [{ label: t('v3org.toast.seeEnded'), onClick: () => onEnded(lab.id) }] })
    } catch (e) {
      setError(errorText(e))
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <>
      <Button variant="ghost" onClick={() => (setError(''), setIsOpen(true))}>
        {t('orgCard.menu.endProject')}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} win="ask">
        <ConfirmDialogContent>
          <ConfirmTitle>{t('v3org.end.title', { name: lab.name })}</ConfirmTitle>
          <ConfirmDesc>{t('v3org.end.desc')}</ConfirmDesc>
          {error && (
            <div className="mb-3.5">
              <FailBox title={t('v3org.end.blocked')}><ErrorDetail raw={error} /></FailBox>
            </div>
          )}
          <ConfirmActions disabled={isBusy} confirmLabel={error ? t('v3org.retry') : t('orgCard.menu.endProject')} onConfirm={() => void handleEnd()} onCancel={() => setIsOpen(false)} />
        </ConfirmDialogContent>
      </Dialog>
    </>
  )
}

/** 팀이 하나도 없을 때 상세 자리: 모두 무소속 */
function EmptyDetail({ hired }: { hired: Staff[] }) {
  const tasks = useOffice((s) => s.tasks)
  const now = useNow(60_000)
  if (hired.length === 0) return <DetailHint title={t('v3org.empty.noStaffTitle')} desc={t('orgCard.create.noStaff')} />
  return (
    <Pane className="phone:hidden flex flex-col gap-3 p-5">
      <h2 className="m-0 text-lg leading-[26px] font-semibold">{t('v3org.empty.allFree', { n: hired.length })}</h2>
      <p className="text-muted-foreground m-0 text-sm">{t('v3org.empty.allFreeDesc')}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-2">
        {hired.map((s) => (
          <MemberCard key={s.id} s={s} isLead={false} tasks={tasks} now={now} />
        ))}
      </div>
    </Pane>
  )
}

/** 오른쪽 칸: 무소속 · 끝낸 프로젝트 · 보관 · 고급 '앱 밖에서 일하는 직원' */
function OrgAside({
  hired,
  teams,
  ended,
  tasks,
  externalTeams,
  staff,
  onShowEnded,
}: {
  hired: Staff[]
  teams: Team[]
  ended: GroupInfo[]
  tasks: readonly Task[]
  externalTeams: Team[]
  staff: Staff[]
  onShowEnded: (id: string | null) => void
}) {
  const select = useOffice((s) => s.select)
  const free = hired.filter((s) => !s.teamId || !teams.some((tm) => tm.id === s.teamId))
  const external = staff.filter((s) => externalTeams.some((tm) => tm.id === s.teamId))
  const line = 'phone:min-h-10 flex min-h-11 w-full min-w-0 items-center gap-2.5 py-1.5 text-left'
  return (
    <>
      <Pane pad className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="phone:text-base m-0 text-[15px] leading-[22px] font-bold">{t('org.unassigned')}</h3>
          <span className="text-muted-foreground phone:text-base text-xs">{t('org.memberCount', { n: free.length })}</span>
        </div>
        {free.length === 0 ? (
          <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.aside.allIn')}</span>
        ) : (
          free.slice(0, 6).map((s) => (
            <button key={s.id} type="button" className={line} onClick={() => select(s.id)}>
              <Face staff={s} size={28} />
              <span className="phone:text-base min-w-0 flex-1 text-[13px] leading-5">
                <b className="block [overflow-wrap:anywhere]">{s.name}</b>
                <span className="text-muted-foreground phone:text-sm text-xs">{t('v3org.aside.freeHint')}</span>
              </span>
            </button>
          ))
        )}
        {free.length > 6 && <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.aside.moreFree', { n: free.length - 6 })}</span>}
      </Pane>
      <Pane pad className="flex flex-col gap-1">
        <h3 className="text-muted-foreground phone:text-base m-0 text-xs font-bold">{t('v3org.aside.ended')}</h3>
        {ended.length === 0 ? (
          <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.ended.empty')}</span>
        ) : (
          <>
            {ended.slice(0, 2).map((g) => (
              <button key={g.id} type="button" className={line} onClick={() => onShowEnded(g.id)}>
                <span className="phone:text-base min-w-0 flex-1 text-[13px] leading-5">
                  <b className="block [overflow-wrap:anywhere]">{groupName(g.group)}</b>
                  <span className="text-muted-foreground phone:text-sm text-xs">
                    {t('v3org.aside.endedLine', { date: endedDate(g.group), n: tasks.filter((x) => x.labId === g.id && isDoneNotQuit(x)).length })}
                  </span>
                </span>
              </button>
            ))}
            <MoreLink onClick={() => onShowEnded(null)}>{t('v3org.aside.seeEnded', { n: ended.length })}</MoreLink>
          </>
        )}
      </Pane>
      {external.length > 0 && (
        <Adv tag={t('pending.adv.advanced')} note={t('v3org.aside.external', { n: external.length })}>
          <span className="text-muted-foreground phone:text-base text-xs">{t('v3org.aside.externalDesc', { n: external.length })}</span>
          {external.map((s) => (
            <button key={s.id} type="button" className={line} onClick={() => select(s.id)}>
              <Face staff={s} size={28} />
              <span className="phone:text-base min-w-0 flex-1 text-[13px] [overflow-wrap:anywhere]">{s.name}</span>
              <span className="text-muted-foreground phone:text-sm text-xs">{staffStatusText(s)}</span>
            </button>
          ))}
        </Adv>
      )}
    </>
  )
}
