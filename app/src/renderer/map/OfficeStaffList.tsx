// 사무실 보기 오른쪽 칸 (시안 report/a/office.js staffList·askCard·aside) — 지도는 보조, 직원 상태는 늘 글자 목록으로도 보여 준다.
// 직원 목록(A안 12-06): 높이 고정 칸 안에서만 스크롤. 맨 위 '확인 필요 n · 이름 … 결재 보기 ›' 한 줄(승인·반려는 결재함) → 한 줄 직원(문제 생김 → 확인 필요 → 일하는 중 → 쉬는 중). 많으면 이름·직무 찾기 · 층 칩.
// 넓은 PC: 고른 직원 요약 칸(지금 하는 일 · 대화 열기 · 일 시키기 · 오늘 끝낸 일). 자리 부족 띠(dev-reference §6-2: 'n명은 소파에서 일해요' + [꾸미기 열기])
import { useMemo, useState } from 'react'
import { SearchIcon, SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { FloatLayer } from '@/components/ui/layer'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { buildFloors, roofFloorOf } from '@shared/officeLevel'
import { currentTaskOf, doneTasks, matchesQuery } from '@shared/todayQueue'
import { isDoneNotQuit } from '@shared/taskQuit'
import { approvalHeadline } from '@shared/approvalEffect'
import { maskSecrets } from '@shared/redact'
import { roleLabel } from '@shared/roleLabel'
import { formatElapsed } from '@shared/dashboard'
import { isMeetingLive, type Staff, type Task } from '@shared/types'
import { t } from '@shared/i18n'
import { useNow } from '@/features/status'
import { Banner, Face, fmtDur, fmtWhen, MoreLink, Pane, PaneNote, SkRows } from '@/features/today/parts'
import { StateBadge, ToneMark, type Tone } from '@/features/staffPanel/parts'
import { shownHold, staffStatusText, staffTone } from '@/features/staffPanel/staffTone'
import { HoldBadge, useHeldOfStaff } from '@/components/hold-badge'
import { heldStaffIds } from '@/features/staffView'
import { useSeatStatus } from './iso/seatStatus'
import { useFloorVisits } from './iso/floorVisits'
import { useShownLevel } from './office3d/shown3d'

/** 사무실에 있는 직원 — 빠른 대화 임시 직원은 사무실 그림·층 인원·목록에서 뺀다 */
export function useOfficeStaff(): Staff[] {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => staff.filter((s) => !s.isQuick), [staff])
}

/** 직원 id → 층 (지도와 같은 배정) */
export function useStaffFloors() {
  const level = useShownLevel()
  const staff = useOfficeStaff()
  const teams = useOffice((s) => s.teams)
  const meetings = useOffice((s) => s.meetings)
  return useMemo(() => {
    const floors = buildFloors(level, staff, teams, meetings.filter(isMeetingLive))
    const floorOf = new Map<string, number>()
    for (const f of floors) for (const s of f.staff) floorOf.set(s.id, f.floor)
    return { floors, floorOf }
  }, [level, staff, teams, meetings])
}

/** 목록 순서: 문제 생김 → 확인 필요 → 일하는 중 → 쉬는 중 */
const GROUP_ORDER: Tone[] = ['err', 'wait', 'info', 'neutral']
const groupTone = (s: Staff): Tone => {
  const tone = staffTone(s)
  return tone === 'err' || tone === 'wait' || tone === 'info' ? tone : 'neutral'
}

/** 상태별 수 (범례·층 요약). held = 한도 보류 항목이 있는 직원 id — 쉬는 중으로 보일 직원 중 보류는 neutral 대신 held로 센다 */
export function toneCounts(staff: readonly Staff[], held: ReadonlySet<string> = new Set()): Record<'err' | 'wait' | 'info' | 'neutral' | 'held', number> {
  const out = { err: 0, wait: 0, info: 0, neutral: 0, held: 0 }
  for (const s of staff) {
    const tone = groupTone(s)
    if (tone === 'neutral' && shownHold(s, held.has(s.id) || null)) out.held++
    else out[tone as 'err' | 'wait' | 'info' | 'neutral']++
  }
  return out
}

/** 한도 보류 항목이 있는 직원 id */
export function useHeldStaffIds(): ReadonlySet<string> {
  const items = useOffice((s) => s.planHold?.items)
  return useMemo(() => heldStaffIds(items), [items])
}

/** 이보다 많으면 찾기 칸을 보인다 */
const MANY = 8
/** 줄 보조 글: 하는 일 · 몇 분째 / 승인 요청 · 기다림 / 최근: 끝낸 일 · 언제 */
function rowMeta(s: Staff, tasks: readonly Task[], lastDone: Map<string, Task>, now: number): string {
  const tone = groupTone(s)
  const elapsed = formatElapsed(now - s.statusSince)
  if (tone === 'wait') {
    const a = s.approvals[0]
    const what = a ? (a.questions ? (a.questions[0]?.question ?? '') : maskSecrets(approvalHeadline(a))) : s.activity
    return [what, a ? t('pending.meta.waited', { dur: fmtDur(now - a.createdAt) }) : elapsed].filter(Boolean).join(' · ')
  }
  if (tone === 'info' || tone === 'err') return [s.progress?.text || currentTaskOf(s, tasks)?.title || s.activity, elapsed].filter(Boolean).join(' · ')
  const done = lastDone.get(s.id)
  return done ? t('v3office.row.recent', { title: done.title, when: fmtWhen(done.updatedAt, now) }) : ''
}

export function OfficeStaffList({ isLoading = false, className, headExtra, footer }: { isLoading?: boolean; className?: string; /** 머리 줄 오른쪽 끝에 더 붙일 것 (폰의 상세·오늘 단추) */ headExtra?: React.ReactNode; /** 목록 맨 끝(스크롤 안)에 붙일 것 (좁은 화면의 자리 부족 띠) */ footer?: React.ReactNode }) {
  const staff = useOfficeStaff()
  const tasks = useOffice((s) => s.tasks)
  const selectedId = useOffice((s) => s.selectedId)
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const isInside = useOffice((s) => s.isInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const viewFloor = useOffice((s) => s.viewFloor)
  const level = useShownLevel()
  const visits = useFloorVisits((s) => s.visits)
  const { floors, floorOf } = useStaffFloors()
  const now = useNow(30_000)
  const [query, setQuery] = useState('')
  const [isAllFloors, setIsAllFloors] = useState(false)

  const lastDone = useMemo(() => {
    const m = new Map<string, Task>()
    // 그만둔 카드는 '최근 끝낸 일'이 아니다
    for (const tk of doneTasks(tasks)) if (tk.assigneeId && !m.has(tk.assigneeId) && isDoneNotQuit(tk)) m.set(tk.assigneeId, tk)
    return m
  }, [tasks])

  // 건물 안에서 층이 여럿이면 보는 층 직원만 (칩으로 모든 층) — 밖에서는 건물 안 전체
  const isFloorFiltered = isInside && floors.length > 1 && !isAllFloors
  // 옥상에는 앉는 직원이 없다 — 놀러 올라온 쉬는 직원을 보여 준다
  const isRoof = viewFloor === roofFloorOf(level)
  const inScope = isFloorFiltered ? staff.filter((s) => (isRoof ? visits[s.id]?.floor === viewFloor : (floorOf.get(s.id) ?? 1) === viewFloor)) : staff
  const floorTitle = isRoof ? t('v3office.list.roof') : t('v3office.list.floor', { floor: viewFloor })
  const isMany = staff.length > MANY
  const shown = query.trim() ? inScope.filter((s) => matchesQuery([s.name, s.role, roleLabel(s.role), s.activity], query)) : inScope
  const rows = [...shown].sort((a, b) => GROUP_ORDER.indexOf(groupTone(a)) - GROUP_ORDER.indexOf(groupTone(b)) || (a.statusSince || 0) - (b.statusSince || 0))
  const doneToday = staff.reduce((n, s) => n + (s.todayDone || 0), 0)
  const title = !isInside ? t('v3office.list.building') : floors.length > 1 && !isAllFloors ? floorTitle : isMany ? t('v3office.list.all') : floorTitle
  const pane = cn('flex min-h-0 flex-col', className)

  if (isLoading)
    return (
      <Pane className={pane}>
        <ListHead title={floorTitle} />
        <SkRows n={4} />
      </Pane>
    )

  if (staff.length === 0)
    return (
      <Pane className={cn(pane, 'phone:hidden')}>
        <ListHead title={floorTitle} n={0} />
        <p className="text-muted-foreground m-0 px-4 pb-4 text-[13px] leading-5">{t('v3office.empty.list')}</p>
      </Pane>
    )

  return (
    // 칸 높이는 밖(지도 카드)이 정한다 — 머리·찾기는 그대로 두고 아래 목록만 칸 안에서 스크롤한다 (직원이 늘어도 페이지는 길어지지 않음)
    <Pane aria-label={title} className={pane}>
      <ListHead
        title={title}
        n={inScope.length}
        right={
          <>
            {doneToday > 0 && (
              <MoreLink onClick={() => setView('gallery')} className={cn(headExtra != null && 'phone:hidden')}>
                {t('v3office.list.doneToday', { n: doneToday })} ›
              </MoreLink>
            )}
            {headExtra}
          </>
        }
      />
      {(isMany || floors.length > 1) && (
        <div className="flex shrink-0 flex-wrap gap-2 px-4 pt-1 pb-3 @max-[639px]/page:pb-2">
          {isMany && (
            <FloatLayer className="relative min-w-40 flex-1">
              <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 z-10 left-3 size-4 -translate-y-1/2" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3office.list.search')} aria-label={t('v3office.list.search')} className="phone:h-10 h-10 pl-10 @max-[639px]/page:h-10" />
            </FloatLayer>
          )}
          {isInside && floors.length > 1 && (
            <Chip selected={!isAllFloors} onClick={() => setIsAllFloors((v) => !v)}>
              {isRoof ? t('v3office.list.roofFilter') : t('v3office.list.floorFilter', { floor: viewFloor })}
            </Chip>
          )}
        </div>
      )}
      <ApprovalLine staff={staff} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {rows.length === 0 ? (
          <PaneNote>
            {query.trim() ? (
              <>
                {t('v3office.list.noMatch')}
                <MoreLink onClick={() => setQuery('')} className="ml-auto">
                  {t('v3office.list.clear')}
                </MoreLink>
              </>
            ) : (
              t('v3office.list.floorEmpty')
            )}
          </PaneNote>
        ) : (
          rows.map((s) => <StaffRow key={s.id} staff={s} meta={rowMeta(s, tasks, lastDone, now)} isSelected={s.id === selectedId} onClick={isDecorating ? undefined : () => select(s.id)} />)
        )}
        {footer}
      </div>
    </Pane>
  )
}

function ListHead({ title, n, right }: { title: string; n?: number; right?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-2 px-4 pt-3 pb-1">
      <h2 className="phone:text-base phone:leading-6 m-0 text-[15px] leading-[22px] font-bold">
        {title}
        {n != null && <span className="text-primary ml-1 tabular-nums">{n}</span>}
      </h2>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  )
}

/** 목록 맨 위 한 줄: '확인 필요 n · 이름 …   결재 보기 ›' — 승인·반려는 결재함에서 (1건이면 그 결재를 바로 연다) */
function ApprovalLine({ staff }: { staff: readonly Staff[] }) {
  const waiting = staff.filter((s) => s.approvals.length > 0)
  if (waiting.length === 0) return null
  const n = waiting.reduce((sum, s) => sum + s.approvals.length, 0)
  const names = waiting.map((s) => s.name).join(', ')
  const handleOpen = () => {
    const st = useOffice.getState()
    if (n === 1) st.openApprovalInInbox(waiting[0].approvals[0].id)
    else st.setView('inbox')
  }
  return (
    <button
      type="button"
      onClick={handleOpen}
      className="phone:min-h-10 phone:text-base flex min-h-10 w-full min-w-0 shrink-0 items-center gap-2 bg-(--wait-bg) px-4 text-left text-[13px] leading-5 text-(--wait) hover:brightness-[.97] focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-(--focus) focus-visible:outline-solid"
    >
      <ToneMark tone="wait" className="shrink-0" />
      <span className="min-w-0 flex-1 truncate font-semibold">{t('v3office.list.waitLine', { n, names })}</span>
      <span className="shrink-0 font-bold whitespace-nowrap">{t('v3office.list.toInbox')} ›</span>
    </button>
  )
}

/** 직원 한 줄: 얼굴 · 이름 · 직무 · 상태 (누르면 직원 패널). 하는 일은 마우스를 올리면 보인다 */
function StaffRow({ staff: s, meta, isSelected, onClick }: { staff: Staff; meta: string; isSelected: boolean; onClick?: () => void }) {
  const tone = staffTone(s)
  // 쉬는 중인데 한도로 보류된 일이 있으면 '쉬는 중' 대신 주황 '한도로 보류 · 오후 6:30 시작' (직원 목록과 같은 판정)
  const held = shownHold(s, useHeldOfStaff(s.id))
  const body = (
    <>
      <Face staff={s} size={28} />
      <div className="phone:text-base phone:leading-6 min-w-0 flex-1 truncate text-sm leading-5">
        <b className="font-[650]">{s.name}</b>
        <span className="text-muted-foreground"> · {roleLabel(s.role)}</span>
        {/* 하는 일: 화면 읽기용 (보이는 줄은 한 줄로 압축, 마우스는 title) */}
        {meta && <span className="sr-only">, {meta}</span>}
      </div>
      {held ? (
        <HoldBadge item={held} isCompact className="shrink-0" />
      ) : (
        <StateBadge tone={tone} className="shrink-0">
          {staffStatusText(s)}
        </StateBadge>
      )}
    </>
  )
  const cls = cn('flex min-h-11 w-full min-w-0 items-center gap-2.5 border-t border-(--line) px-4 py-1.5 text-left first:border-t-0', isSelected ? 'bg-(--sel)' : 'bg-(--surface)')
  if (!onClick)
    return (
      <div className={cls} title={meta || undefined}>
        {body}
      </div>
    )
  return (
    <button type="button" onClick={onClick} title={meta || undefined} aria-current={isSelected ? 'true' : undefined} className={cn(cls, !isSelected && 'hover:bg-(--fill)', 'focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:-outline-offset-3 focus-visible:outline-solid')}>
      {body}
    </button>
  )
}

/** 넓은 PC 오른쪽: 고른 직원 요약 (고른 직원이 없으면 먼저 볼 직원 — 확인 필요 → 문제 → 일하는 중) */
export function OfficeAside({ className, onAction }: { className?: string; /** 버튼을 누른 뒤 (띄운 [상세·오늘]을 닫는다) */ onAction?: () => void }) {
  const staff = useOfficeStaff()
  const tasks = useOffice((s) => s.tasks)
  const selectedId = useOffice((s) => s.selectedId)
  const select = useOffice((s) => s.select)
  const openNewTask = useOffice((s) => s.openNewTask)
  const openStaffSettings = useOffice((s) => s.openStaffSettings)
  const setView = useOffice((s) => s.setView)
  const { floorOf } = useStaffFloors()
  const now = useNow(30_000)
  const order: Tone[] = ['wait', 'err', 'info', 'neutral']
  const s = staff.find((x) => x.id === selectedId) ?? [...staff].sort((a, b) => order.indexOf(groupTone(a)) - order.indexOf(groupTone(b)))[0]
  if (!s) return null
  const tone = staffTone(s)
  const doneToday = staff.reduce((n, x) => n + (x.todayDone || 0), 0)
  const line = groupTone(s) === 'neutral' ? t('v2staff.aside.idle') : rowMeta(s, tasks, new Map(), now)
  return (
    <aside aria-label={t('v3office.aside.label')} className={cn('min-w-0 gap-4', className)}>
      <Pane pad className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <Face staff={s} size={48} />
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[15px] leading-[22px]">{s.name}</b>
            <div className="text-muted-foreground text-xs leading-[18px]">{t('v3office.aside.where', { role: roleLabel(s.role), floor: floorOf.get(s.id) ?? 1 })}</div>
            <div className="text-muted-foreground text-xs leading-[18px]">{t('v3office.aside.level', { level: s.stats.level, n: s.stats.tasksDone })}</div>
          </div>
        </div>
        <hr className="m-0 border-(--line)" />
        <div>
          <div className="text-muted-foreground mb-1 text-xs font-bold">{t('v3office.aside.now')}</div>
          <p className="m-0 flex items-start gap-1.5 text-[13px] leading-5 [overflow-wrap:anywhere]">
            <ToneMark tone={tone} className={cn('mt-1', tone === 'err' && 'text-(--err)', tone === 'wait' && 'text-(--wait)', tone === 'info' && 'text-primary')} />
            <span className="line-clamp-3">{line}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              select(s.id)
              onAction?.()
            }}
          >
            {t('v3office.aside.openChat')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              openNewTask({ assigneeId: s.id })
              onAction?.()
            }}
          >
            {t('v3office.aside.assign')}
          </Button>
          {/* 직원 설정 창 (12-16 C안) — 대화를 거치지 않고 바로 */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              openStaffSettings(s.id)
              onAction?.()
            }}
            aria-label={t('staffPanel.settings.title')}
            title={t('staffPanel.settings.title')}
          >
            <SettingsIcon />
          </Button>
        </div>
      </Pane>
      <Pane pad className="flex flex-col gap-1">
        <div className="text-muted-foreground text-xs font-bold">{t('v3office.aside.today')}</div>
        <p className="m-0 flex items-center gap-1.5 text-[13px] leading-5">
          <ToneMark tone="ok" className="text-(--ok)" />
          {t('v3office.aside.doneToday', { n: doneToday })}
        </p>
        <MoreLink
          onClick={() => {
            setView('gallery')
            onAction?.()
          }}
          className="self-start"
        >
          {t('v3office.aside.results')} ›
        </MoreLink>
      </Pane>
    </aside>
  )
}

/** 자리 부족 띠 (보는 층에서 책상을 못 받은 직원이 있을 때): 'n명은 소파에서 일해요' + [꾸미기 열기] */
export function SeatShortBand() {
  const seat = useSeatStatus()
  const isDecorating = useOffice((s) => s.isDecorating)
  const setInside = useOffice((s) => s.setInside)
  const setDecorating = useOffice((s) => s.setDecorating)
  if (seat.short <= 0 || isDecorating) return null
  const desc = [t('v3office.seat.desc'), seat.next ? t('v3office.seat.next', { level: seat.next.level, cap: seat.next.cap }) : ''].filter(Boolean).join(' ')
  return (
    <Banner
      tone="info"
      title={t('v3office.seat.title', { n: seat.short })}
      desc={desc}
      actions={
        <Button
          variant="secondary"
          onClick={() => {
            setInside(true)
            setDecorating(true)
          }}
        >
          {t('v3office.seat.open')}
        </Button>
      }
    />
  )
}
