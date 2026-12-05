// 사무실 보기 오른쪽 칸 (시안 report/a/office.js staffList·askCard·aside) — 지도는 보조, 직원 상태는 늘 글자 목록으로도 보여 준다.
// 직원 목록: 문제 생김 → 확인 필요(줄 안에서 바로 승인·반려) → 일하는 중 → 쉬는 중. 많으면 이름·직무 찾기 · 층 칩 · '모두 보기 n명'.
// 넓은 PC: 고른 직원 요약 칸(지금 하는 일 · 대화 열기 · 일 시키기 · 오늘 끝낸 일). 자리 부족 띠(dev-reference §6-2: 'n명은 소파에서 일해요' + [꾸미기 열기])
import { useMemo, useState } from 'react'
import { CheckIcon, RotateCcwIcon, SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useOffice, useViewLevel } from '@/store'
import { buildFloors } from '@shared/officeLevel'
import { approvalImpact, currentTaskOf, doneTasks, matchesQuery } from '@shared/todayQueue'
import { isDoneNotQuit } from '@shared/taskQuit'
import { approvalHeadline } from '@shared/approvalEffect'
import { maskSecrets } from '@shared/redact'
import { roleLabel } from '@shared/roleLabel'
import { formatElapsed } from '@shared/dashboard'
import { isMeetingLive, type Approval, type Staff, type Task } from '@shared/types'
import { t } from '@shared/i18n'
import { useNow } from '@/features/status'
import { useDecide } from '@/features/useDecide'
import { Banner, Face, fmtDur, fmtWhen, ImpactLine, MoreLink, Pane, PaneNote, SkRows, StatusBadge } from '@/features/today/parts'
import { impactShortItems, StateBadge, ToneMark, type Tone } from '@/features/staffPanel/parts'
import { staffStatusText, staffTone } from '@/features/staffPanel/staffTone'
import { useSeatStatus } from './iso/seatStatus'

/** 사무실에 있는 직원 — 빠른 대화 임시 직원은 사무실 그림·층 인원·목록에서 뺀다 */
export function useOfficeStaff(): Staff[] {
  const staff = useOffice((s) => s.staff)
  return useMemo(() => staff.filter((s) => !s.isQuick), [staff])
}

/** 직원 id → 층 (지도와 같은 배정) */
export function useStaffFloors() {
  const level = useViewLevel()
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

/** 목록 묶음 순서: 문제 생김 → 확인 필요 → 일하는 중 → 쉬는 중 */
const GROUPS: { tone: Tone; label: 'v3office.group.error' | 'v3office.group.waiting' | 'v3office.group.working' | 'v3office.group.idle'; band: string }[] = [
  { tone: 'err', label: 'v3office.group.error', band: 'bg-(--err-bg) text-(--err)' },
  { tone: 'wait', label: 'v3office.group.waiting', band: 'bg-(--wait-bg) text-(--wait)' },
  { tone: 'info', label: 'v3office.group.working', band: 'bg-(--surface-2) text-muted-foreground' },
  { tone: 'neutral', label: 'v3office.group.idle', band: 'bg-(--surface-2) text-muted-foreground' },
]
const groupTone = (s: Staff): Tone => {
  const tone = staffTone(s)
  return tone === 'err' || tone === 'wait' || tone === 'info' ? tone : 'neutral'
}

/** 상태별 수 (범례·층 요약) */
export function toneCounts(staff: readonly Staff[]): Record<'err' | 'wait' | 'info' | 'neutral', number> {
  const out = { err: 0, wait: 0, info: 0, neutral: 0 }
  for (const s of staff) out[groupTone(s) as keyof typeof out]++
  return out
}

/** 이보다 많으면 찾기 칸을 보인다 */
const MANY = 8
/** 처음 보이는 줄 수 (넘으면 '모두 보기 n명') */
const PAGE = 30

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

export function OfficeStaffList({ isLoading = false }: { isLoading?: boolean }) {
  const staff = useOfficeStaff()
  const tasks = useOffice((s) => s.tasks)
  const selectedId = useOffice((s) => s.selectedId)
  const select = useOffice((s) => s.select)
  const setView = useOffice((s) => s.setView)
  const isInside = useOffice((s) => s.isInside)
  const isDecorating = useOffice((s) => s.isDecorating)
  const viewFloor = useOffice((s) => s.viewFloor)
  const { floors, floorOf } = useStaffFloors()
  const now = useNow(30_000)
  const [query, setQuery] = useState('')
  const [isAllFloors, setIsAllFloors] = useState(false)
  const [isAll, setIsAll] = useState(false)

  const lastDone = useMemo(() => {
    const m = new Map<string, Task>()
    // 그만둔 카드는 '최근 끝낸 일'이 아니다
    for (const tk of doneTasks(tasks)) if (tk.assigneeId && !m.has(tk.assigneeId) && isDoneNotQuit(tk)) m.set(tk.assigneeId, tk)
    return m
  }, [tasks])

  // 건물 안에서 층이 여럿이면 보는 층 직원만 (칩으로 모든 층) — 밖에서는 건물 안 전체
  const isFloorFiltered = isInside && floors.length > 1 && !isAllFloors
  const inScope = isFloorFiltered ? staff.filter((s) => (floorOf.get(s.id) ?? 1) === viewFloor) : staff
  const isMany = staff.length > MANY
  const shown = query.trim() ? inScope.filter((s) => matchesQuery([s.name, s.role, roleLabel(s.role), s.activity], query)) : inScope
  const doneToday = staff.reduce((n, s) => n + (s.todayDone || 0), 0)
  const title = !isInside ? t('v3office.list.building') : floors.length > 1 && !isAllFloors ? t('v3office.list.floor', { floor: viewFloor }) : isMany ? t('v3office.list.all') : t('v3office.list.floor', { floor: viewFloor })

  if (isLoading)
    return (
      <Pane>
        <ListHead title={t('v3office.list.floor', { floor: viewFloor })} />
        <SkRows n={4} />
      </Pane>
    )

  if (staff.length === 0)
    return (
      <Pane className="phone:hidden">
        <ListHead title={t('v3office.list.floor', { floor: viewFloor })} n={0} />
        <p className="text-muted-foreground m-0 px-4 pb-4 text-[13px] leading-5">{t('v3office.empty.list')}</p>
      </Pane>
    )

  let left = isAll ? Infinity : PAGE
  return (
    <Pane aria-label={title}>
      <ListHead title={title} n={inScope.length} right={doneToday > 0 ? <MoreLink onClick={() => setView('gallery')}>{t('v3office.list.doneToday', { n: doneToday })} ›</MoreLink> : undefined} />
      {(isMany || floors.length > 1) && (
        <div className="flex flex-wrap gap-2 px-4 pt-1 pb-3">
          {isMany && (
            <div className="relative min-w-40 flex-1">
              <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('v3office.list.search')} aria-label={t('v3office.list.search')} className="phone:h-12 h-10 pl-10" />
            </div>
          )}
          {isInside && floors.length > 1 && (
            <Chip selected={!isAllFloors} onClick={() => setIsAllFloors((v) => !v)}>
              {t('v3office.list.floorFilter', { floor: viewFloor })}
            </Chip>
          )}
        </div>
      )}
      {shown.length === 0 ? (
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
        GROUPS.map((g) => {
          const rows = shown.filter((s) => groupTone(s) === g.tone).sort((a, b) => (a.statusSince || 0) - (b.statusSince || 0))
          if (rows.length === 0 || left <= 0) return null
          const visible = rows.slice(0, left)
          left -= visible.length
          return (
            <section key={g.tone} aria-label={t(g.label)}>
              <h3 className={cn('phone:text-base m-0 border-t border-(--line) px-4 pt-2 pb-1.5 text-xs leading-[18px] font-bold', g.band)}>
                {t(g.label)} <span className="tabular-nums">{rows.length}</span>
              </h3>
              {visible.map((s) => (
                <div key={s.id}>
                  <StaffRow staff={s} meta={rowMeta(s, tasks, lastDone, now)} isSelected={s.id === selectedId} onClick={isDecorating ? undefined : () => select(s.id)} />
                  {g.tone === 'wait' && s.approvals[0] && <AskCard approval={s.approvals[0]} more={s.approvals.length - 1} now={now} />}
                </div>
              ))}
            </section>
          )
        })
      )}
      {!isAll && shown.length > PAGE && (
        <div className="border-t border-(--line) px-4 py-1">
          <MoreLink onClick={() => setIsAll(true)}>{t('v3office.list.more', { n: shown.length })} ›</MoreLink>
        </div>
      )}
    </Pane>
  )
}

function ListHead({ title, n, right }: { title: string; n?: number; right?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 px-4 pt-3 pb-1">
      <h2 className="phone:text-base phone:leading-6 m-0 text-[15px] leading-[22px] font-bold">
        {title}
        {n != null && <span className="text-primary ml-1 tabular-nums">{n}</span>}
      </h2>
      {right}
    </div>
  )
}

/** 직원 한 줄: 얼굴 · 이름 · 직무 · 상태 배지 · 하는 일 (누르면 직원 패널) */
function StaffRow({ staff: s, meta, isSelected, onClick }: { staff: Staff; meta: string; isSelected: boolean; onClick?: () => void }) {
  const tone = staffTone(s)
  const body = (
    <>
      <Face staff={s} size={32} />
      <div className="min-w-0 flex-1">
        <div className="phone:text-base phone:leading-6 line-clamp-2 text-sm leading-5 [overflow-wrap:anywhere]">
          <b className="font-[650]">{s.name}</b>
          <span className="text-muted-foreground"> · {roleLabel(s.role)}</span>
        </div>
        <div className="text-muted-foreground phone:text-base phone:leading-6 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
          <StateBadge tone={tone}>{staffStatusText(s)}</StateBadge>
          {meta && <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{meta}</span>}
        </div>
      </div>
    </>
  )
  const cls = cn('flex min-h-16 w-full min-w-0 items-start gap-3 border-t border-(--line) px-4 py-3 text-left first:border-t-0', isSelected ? 'bg-(--sel)' : 'bg-(--surface)')
  if (!onClick) return <div className={cls}>{body}</div>
  return (
    <button type="button" onClick={onClick} aria-current={isSelected ? 'true' : undefined} className={cn(cls, !isSelected && 'hover:bg-(--fill)', 'focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:-outline-offset-3 focus-visible:outline-solid')}>
      {body}
    </button>
  )
}

/**
 * 확인 필요 줄 안 승인 카드 (시안 askCard): 승인 대기 · 기다린 시간 → 요청 제목 → 영향 한 줄 → [반려][승인] → 결재함에서 자세히 보기.
 * 승인·반려는 결재함과 같은 useDecide(처리 중 → 완료면 카드가 사라짐, 실패면 다시 누르게). 질문은 여기서 답하지 않고 결재함으로
 */
function AskCard({ approval: a, more, now }: { approval: Approval; more: number; now: number }) {
  const { isBusy, isDone, isFailed, decide } = useDecide(a.id)
  if (isDone) return null
  const isQuestion = Boolean(a.questions)
  const title = isQuestion ? (a.questions?.[0]?.question ?? '') : maskSecrets(approvalHeadline(a))
  return (
    <div className="mx-4 mb-3 flex flex-col gap-2 rounded-(--r-card) bg-(--surface) p-3 shadow-[inset_0_0_0_2px_#E7B949]">
      <div className="text-muted-foreground phone:text-base flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge tone="wait" icon={<ToneMark tone="wait" />}>
          {t(isQuestion ? 'pending.badge.question' : 'pending.badge.approval')}
        </StatusBadge>
        <span>{t('pending.meta.waited', { dur: fmtDur(now - a.createdAt) })}</span>
        {more > 0 && <span>· {t('v3office.ask.more', { n: more })}</span>}
      </div>
      <b className="phone:text-base text-sm leading-5 [overflow-wrap:anywhere]">{title}</b>
      {!isQuestion && <ImpactLine items={impactShortItems(approvalImpact(a))} />}
      {isFailed && (
        <p role="alert" className="phone:text-base m-0 text-xs text-(--err)">
          {t('v3office.ask.failed')}
        </p>
      )}
      {!isQuestion && (
        <div className="flex flex-wrap gap-2 [&>*]:flex-[1_1_auto]">
          <Button variant="secondary" disabled={isBusy} onClick={() => void decide(false)}>
            {t('inbox.reject')}
          </Button>
          <Button disabled={isBusy} aria-busy={isBusy} onClick={() => void decide(true)}>
            {isFailed ? <RotateCcwIcon /> : <CheckIcon />}
            {isBusy ? t('approval.processing') : t('inbox.approve')}
          </Button>
        </div>
      )}
      <MoreLink onClick={() => useOffice.getState().openApprovalInInbox(a.id)} className="self-start py-1">
        {t(isQuestion ? 'v3office.ask.answerInInbox' : 'v3office.ask.inInbox')} ›
      </MoreLink>
    </div>
  )
}

/** 넓은 PC 오른쪽: 고른 직원 요약 (고른 직원이 없으면 먼저 볼 직원 — 확인 필요 → 문제 → 일하는 중) */
export function OfficeAside({ className }: { className?: string }) {
  const staff = useOfficeStaff()
  const tasks = useOffice((s) => s.tasks)
  const selectedId = useOffice((s) => s.selectedId)
  const select = useOffice((s) => s.select)
  const openNewTask = useOffice((s) => s.openNewTask)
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
          <Button onClick={() => select(s.id)}>{t('v3office.aside.openChat')}</Button>
          <Button variant="secondary" onClick={() => openNewTask({ assigneeId: s.id })}>
            {t('v3office.aside.assign')}
          </Button>
        </div>
      </Pane>
      <Pane pad className="flex flex-col gap-1">
        <div className="text-muted-foreground text-xs font-bold">{t('v3office.aside.today')}</div>
        <p className="m-0 flex items-center gap-1.5 text-[13px] leading-5">
          <ToneMark tone="ok" className="text-(--ok)" />
          {t('v3office.aside.doneToday', { n: doneToday })}
        </p>
        <MoreLink onClick={() => setView('gallery')} className="self-start">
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
