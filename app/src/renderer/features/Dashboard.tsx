// 직원·조직 › 직원 목록 (시안 docs/design-refresh/renewal/report/a/staff.js).
// PC: 목록 320 + 프로필 상세 (+ 넓은 PC 오른쪽 240: 오늘 요약 · 사무실) / 태블릿: 목록 42% + 프로필 / 폰: 목록 한 칸 → 프로필 새 화면.
// 목록 = '처리 대기 · 대표 확인 필요'(확인 기다림·문제) → '그 밖의 직원 · 급한 순'. 위 '직원 목록 / 팀 구성' 탭은 묶음 탭 줄(NavTabs: dashboard·org)이 그린다.
// 상황: loading(뼈대) · empty(직원 0명) · 문제(맨 위 띠 + 실패 상자) · 많음(구역 건수·모두 보기·팀 거르기) · 결과 없음(필터 지우기)
import { useEffect, useMemo, useState } from 'react'
import { AlertCircleIcon, CoffeeIcon, FilterIcon, HourglassIcon, PlayIcon, SearchIcon, UserPlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { FloatLayer } from '@/components/ui/layer'
import { cn } from '@/lib/utils'
import { useOffice, useWorkMode } from '@/store'
import type { LogEntry, Staff } from '@shared/types'
import { fmtNumber, t, type TKey } from '@shared/i18n'
import { roleLabel } from '@shared/roleLabel'
import { inboxItems, pendingQueue } from '@shared/todayQueue'
import { isTutorialRunning } from '@shared/tutorial'
import { Banner, ToneMark, type Tone } from './staffPanel/parts'
import { DetailHint, EmptyCard, Face, LoadingNote, MoreLink, Pane, SectionHead, SkDetail, SkRows, SplitLayout } from './today/parts'
import { StaffRow } from './StaffRow'
import { StaffProfile, retryStaff } from './staffList/StaffProfile'
import { EMPTY_FILTER, MANY_STAFF, PRESENCE_DOT_CLASS, REST_PAGE, TEAM_ALL, TEAM_NONE, badgeKindOf, heldStaffIds, isFilterOn, matchesStaff, splitStaff, statusCounts, type StaffFilter, type StaffStatusFilter } from './staffView'
import { useNow } from './status'
import { PresenceList, ROW_ITEM_CLASS } from '@/components/presence-list'
import { PhoneSearch } from '@/components/ui/phone-search'

const STATUS_LABEL: Record<Exclude<StaffStatusFilter, 'all'>, TKey> = {
  wait: 'v3staff.badge.wait',
  err: 'v3staff.badge.err',
  work: 'v3staff.badge.work',
  held: 'planHold.stage',
  rest: 'v3staff.badge.rest',
}
/** 요약 줄은 짧은 이름 (시안 '⏳ 확인 6 · ! 문제 1 · ▶ 일하는 중 29 · – 쉬는 중 12' — 390폭에서 한 줄) */
const SUMMARY_LABEL: Record<Exclude<StaffStatusFilter, 'all'>, TKey> = {
  wait: 'v3staff.sum.wait',
  err: 'v3staff.sum.err',
  work: 'v3staff.badge.work',
  held: 'planHold.stage',
  rest: 'v3staff.badge.rest',
}
const SUMMARY_TONE: Record<Exclude<StaffStatusFilter, 'all'>, Tone> = { wait: 'wait', err: 'err', work: 'info', held: 'wait', rest: 'neutral' }
/** 한도로 보류(feedback-1210 hold-A)는 쉬는 중과 따로 — 0이면 칸을 숨긴다 */
const SUMMARY_ORDER = ['wait', 'err', 'work', 'held', 'rest'] as const

/** 요금제 한도로 보류된 일이 있는 직원 id — 스냅샷 planHold.items에서 바로 (저장하지 않음) */
function useHeldStaffIds(): ReadonlySet<string> {
  const items = useOffice((s) => s.planHold?.items)
  return useMemo(() => heldStaffIds(items), [items])
}

export function Dashboard() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const allStaff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const tasks = useOffice((s) => s.tasks)
  const setHireOpen = useOffice((s) => s.setHireOpen)
  const setView = useOffice((s) => s.setView)
  const now = useNow(30_000)
  // 빠른 대화 임시 직원은 직원 목록·인원 수에서 뺀다 (빠른 대화 목록에서 따로 본다)
  const staff = useMemo(() => allStaff.filter((s) => !s.isQuick), [allStaff])
  const hiredTeams = useMemo(() => teams.filter((tm) => tm.kind === 'hired'), [teams])

  const [filter, setFilter] = useState<StaffFilter>(EMPTY_FILTER)
  const [restLimit, setRestLimit] = useState(REST_PAGE)
  const [selId, setSelId] = useState<string | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const doneToday = useTodayDoneCount()
  const held = useHeldStaffIds()

  const counts = useMemo(() => statusCounts(staff, held), [staff, held])
  const filtered = useMemo(() => staff.filter((s) => matchesStaff(s, filter, roleLabel(s.role), hiredTeams, held)), [staff, filter, hiredTeams, held])
  const { need, rest } = useMemo(() => splitStaff(filtered, held), [filtered, held])
  const shownRest = rest.slice(0, restLimit)
  const isMany = staff.length > MANY_STAFF
  const isFiltered = isFilterOn(filter)
  const errored = staff.filter((s) => s.status === 'error')

  // 고른 직원이 없어지면(퇴사 등) 목록 맨 위 직원으로
  const cur = staff.find((s) => s.id === selId) ?? need[0] ?? rest[0] ?? null
  useEffect(() => {
    if (selId && !staff.some((s) => s.id === selId)) {
      setSelId(null)
      setIsPhoneDetail(false)
    }
  }, [selId, staff])
  const open = (id: string) => {
    setSelId(id)
    setIsPhoneDetail(true)
  }
  const update = (patch: Partial<StaffFilter>) => {
    setFilter((f) => ({ ...f, ...patch }))
    setRestLimit(REST_PAGE)
  }
  const clearFilter = () => update(EMPTY_FILTER)

  return (
    <Page
      title={t('navGroup.staffOrg')}
      description={isLoaded ? t('v3staff.desc', { n: fmtNumber(staff.length) }) : undefined}
      // 직원 추가의 한 입구(12-09 B4) — 연습 '직원 추가' 단계도 여기(data-tour=hire)를 가리킨다. 폰은 위 막대 ＋로 (PhoneShell, 시안 staff.js phoneActions: 찾기 + ＋)
      isPhoneHeadHidden
      actions={
        <Button onClick={() => setHireOpen(true)} data-tour="hire">
          <UserPlusIcon /> {t('v3staff.add')}
        </Button>
      }
    >
      {!isLoaded ? (
        <StaffLoading />
      ) : staff.length === 0 ? (
        <SplitLayout
          list={<EmptyCard face={<Face staff={null} size={48} />} title={t('v3staff.empty.title')} desc={t('v3staff.empty.desc')} action={<Button onClick={() => setHireOpen(true)}><UserPlusIcon /> {t('v3staff.add')}</Button>} />}
          detail={<DetailHint title={t('v3staff.hint.title')} desc={t('v3staff.hint.desc')} />}
          aside={<StaffAside staff={staff} doneToday={doneToday} onPick={open} />}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {errored.length > 0 && (
            <Banner
              tone="err"
              title={errored.length === 1 ? t('v3staff.banner.one', { name: errored[0].name }) : t('v3staff.banner.many', { n: errored.length })}
              desc={t('v3staff.banner.desc')}
              actions={
                errored.length === 1 ? (
                  <Button variant="secondary" onClick={() => retryStaff(errored[0], tasks)}>
                    {t('pending.retry')}
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => update({ status: 'err' })}>
                    {t('v3staff.banner.see')}
                  </Button>
                )
              }
            />
          )}
          <SplitLayout
            list={
              <Pane>
                <div className="flex flex-wrap items-baseline justify-between gap-2 pr-4">
                  <SectionHead title={t('v3staff.list.title')} n={staff.length} />
                  {/* 링크(높이 36·폰 48)가 제목 줄 아래로 삐져 줄 높이를 늘리지 않게 아래 여백을 당긴다 — 링크가 있든 없든 제목~막대 16 (12-07 대표 결정). relative = 당긴 만큼도 눌리게 */}
                  {doneToday > 0 && <MoreLink className="relative -mb-3" onClick={() => setView('report')}>{t('v3staff.list.doneToday', { n: fmtNumber(doneToday) })}</MoreLink>}
                </div>
                {/* 요약 줄 = 상태 하나만 고르기라 Segmented (25절). 폰은 꺾지 않고 한 줄 (넘치면 가로로 밀어 본다).
                    제목 글줄과 막대 사이 16 = 제목 아래 4 + 위 12 (12-07 대표 결정, directions §6 카드 안 16) */}
                <div className="phone:overflow-x-auto phone:[scrollbar-width:none] px-4 pt-3 pb-3">
                  <Segmented<StaffStatusFilter>
                    aria-label={t('v3staff.filter.status')}
                    // 칸 = 글자 + 양옆 16 (97절, 12-11 대표 결정 — 꽉 채움 대신), 막대는 가운데(98절). 넘치면 막대 안에서 밀어 본다
                    className="mx-auto"
                    itemClassName="gap-1"
                    value={filter.status}
                    onValueChange={(status) => update({ status })}
                    options={[
                      { value: 'all', label: <>{t('v2results.all')} <span className="text-muted-foreground tabular-nums">{fmtNumber(staff.length)}</span></> },
                      ...SUMMARY_ORDER.filter((k) => counts[k] > 0 || filter.status === k).map((k) => ({
                        value: k,
                        ariaLabel: k === 'held' ? t('planHold.count', { n: fmtNumber(counts[k]) }) : `${t(STATUS_LABEL[k])} ${fmtNumber(counts[k])}`,
                        label: (
                          <>
                            <ToneMark tone={SUMMARY_TONE[k]} className="inline-block" />
                            {t(SUMMARY_LABEL[k])} <span className="text-muted-foreground tabular-nums">{fmtNumber(counts[k])}</span>
                          </>
                        ),
                      })),
                    ]}
                  />
                </div>
                {/* 찾기 + 팀 거르기(많을 때). 상태는 위 요약 줄(Segmented)로 거른다 — PC 상태 펼침 목록은 같은 일이라 뺐다 (12-06 유리 규칙) */}
                <div className="phone:flex-nowrap flex flex-wrap gap-2 px-4 pb-3">
                  {/* 폰: 칸 대신 돋보기 유리 버튼, 누르면 펼침 (108절) */}
                  <PhoneSearch query={filter.query} label={t('v3staff.search')}>
                    <FloatLayer className="relative min-w-0 flex-[1_1_180px]">
                      <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
                      <Input value={filter.query} onChange={(e) => update({ query: e.target.value })} placeholder={t('v3staff.search')} aria-label={t('v3staff.search')} className="h-10 pl-10" />
                    </FloatLayer>
                  </PhoneSearch>
                  {(isMany || hiredTeams.length > 1 || filter.team !== TEAM_ALL) && hiredTeams.length > 0 && (
                    <label className="phone:max-w-[44%] relative inline-flex min-w-0 shrink-0 items-center">
                      <FilterIcon aria-hidden className="text-muted-foreground pointer-events-none absolute left-4 size-4" />
                      <NativeSelect value={filter.team} onChange={(e) => update({ team: e.target.value })} aria-label={t('v3staff.filter.team')} className="phone:w-full phone:min-w-0 phone:truncate h-10 pl-10">
                        <option value={TEAM_ALL}>{t('v3staff.filter.teamAll')}</option>
                        {hiredTeams.map((tm) => (
                          <option key={tm.id} value={tm.id}>
                            {t('v3staff.filter.teamIs', { name: tm.name })}
                          </option>
                        ))}
                        <option value={TEAM_NONE}>{t('v3staff.filter.teamNone')}</option>
                      </NativeSelect>
                    </label>
                  )}
                </div>
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-start gap-2 border-t border-(--line) p-4">
                    <span className="text-muted-foreground phone:text-base text-sm">{t(isFiltered ? 'v3staff.noMatch' : 'v3staff.empty.title')}</span>
                    {isFiltered && (
                      <Button variant="outline" onClick={clearFilter}>
                        {t('v3staff.clearFilter')}
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    {need.length > 0 && (
                      <>
                        <Band label={t('v3staff.grp.need')} n={isMany ? need.length : undefined} isWait />
                        <PresenceList itemClassName={ROW_ITEM_CLASS}>
                          {need.map((s) => (
                            <StaffRow key={s.id} staff={s} isSelected={cur?.id === s.id} onSelect={open} />
                          ))}
                        </PresenceList>
                      </>
                    )}
                    {rest.length > 0 && (
                      <>
                        <Band label={t('v3staff.grp.rest')} n={isMany ? rest.length : undefined} />
                        <PresenceList itemClassName={ROW_ITEM_CLASS}>
                          {shownRest.map((s) => (
                            <StaffRow key={s.id} staff={s} isSelected={cur?.id === s.id} onSelect={open} />
                          ))}
                        </PresenceList>
                      </>
                    )}
                    {rest.length > shownRest.length && (
                      <div className="border-t border-(--line) px-4">
                        <MoreLink onClick={() => setRestLimit(rest.length)}>{t('v3staff.more', { total: fmtNumber(filtered.length), n: fmtNumber(rest.length - shownRest.length) })}</MoreLink>
                      </div>
                    )}
                  </>
                )}
              </Pane>
            }
            detail={cur ? <StaffProfile key={cur.id} staff={cur} now={now} isPhoneOpen={isPhoneDetail} onBack={() => setIsPhoneDetail(false)} /> : <DetailHint title={t('v3staff.hint.title')} desc={t('v3staff.hint.desc')} />}
            aside={<StaffAside staff={staff} doneToday={doneToday} onPick={open} />}
          />
        </div>
      )}
    </Page>
  )
}

/** 구역 머리 (시안 .staff-grp): 처리 대기는 노란 바탕 */
function Band({ label, n, isWait = false }: { label: string; n?: number; isWait?: boolean }) {
  return (
    <div className={cn('phone:text-base flex justify-between gap-2 border-t border-(--line) px-4 pt-2.5 pb-1.5 text-xs font-bold', isWait ? 'bg-(--wait-bg) text-(--wait)' : 'text-muted-foreground bg-(--surface-2)')}>
      <span className="min-w-0">{label}</span>
      {n != null && <span className="shrink-0 tabular-nums">{t('v3staff.grp.n', { n: fmtNumber(n) })}</span>}
    </div>
  )
}

const startOfToday = (now: number) => new Date(new Date(now).setHours(0, 0, 0, 0)).getTime()

/** 오늘 끝낸 일(결과 보고) 수 — 오늘 기록을 한 번 읽고 실시간 기록을 더한다. 자정이 지나면 다시 센다 */
function useTodayDoneCount() {
  const liveLogs = useOffice((s) => s.liveLogs)
  const today = startOfToday(useNow(60_000))
  const [base, setBase] = useState<LogEntry[]>([])
  useEffect(() => {
    let isActive = true
    void window.office
      .timeline(today)
      .then((logs) => isActive && setBase(logs))
      .catch(() => {})
    return () => {
      isActive = false
    }
  }, [today])
  return useMemo(() => {
    const ids = new Set(base.filter((l) => l.type === 'result').map((l) => l.id))
    for (const l of liveLogs) if (l.type === 'result' && l.ts >= today) ids.add(l.id)
    return ids.size
  }, [base, liveLogs, today])
}

/** 오른쪽 칸(넓은 PC, 좁으면 목록 아래): 오늘 요약(끝낸 일·확인 필요) · 사무실(얼굴 — 누르면 그 직원 프로필) */
function StaffAside({ staff, doneToday, onPick }: { staff: Staff[]; doneToday: number; onPick: (id: string) => void }) {
  const allStaff = useOffice((s) => s.staff)
  const tasks = useOffice((s) => s.tasks)
  const runs = useOffice((s) => s.runs)
  const meetings = useOffice((s) => s.meetings)
  const setView = useOffice((s) => s.setView)
  const isWorkMode = useWorkMode()
  // 확인 필요 = 결재함 처리 대기와 같은 수 (연습 중엔 결재함처럼 연습 항목만)
  const isPractice = useOffice((s) => isTutorialRunning(s.tutorial))
  const waiting = useMemo(() => inboxItems(pendingQueue({ staff: allStaff, tasks, runs, meetings, isPractice })).length, [allStaff, tasks, runs, meetings, isPractice])
  const held = useHeldStaffIds()
  const counts = statusCounts(staff, held)
  return (
    <>
      <Pane pad>
        <h3 className="phone:text-base m-0 mb-2 text-[15px] leading-[22px] font-semibold">{t('v3staff.aside.today')}</h3>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={t('v3staff.aside.done')} n={doneToday} />
          <Stat label={t('v3staff.aside.wait')} n={waiting} />
        </div>
        <MoreLink onClick={() => setView('gallery')}>{t('v3staff.aside.toResults')}</MoreLink>
      </Pane>
      {staff.length > 0 && (
        <Pane pad>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="phone:text-base m-0 text-[15px] leading-[22px] font-semibold">{t('v3staff.aside.office')}</h3>
            {!isWorkMode && <MoreLink onClick={() => setView('map')}>{t('v3staff.aside.officeOpen')}</MoreLink>}
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-(--r-in) bg-(--surface-2) p-2.5">
            {staff.slice(0, 12).map((s) => (
              <button key={s.id} type="button" title={s.name} aria-label={s.name} onClick={() => onPick(s.id)} className="focus-ring relative rounded-full">
                <Face staff={s} size={28} />
                <span aria-hidden className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-(--surface-2) ${PRESENCE_DOT_CLASS[badgeKindOf(s, held.has(s.id))]}`} />
              </button>
            ))}
          </div>
          <div className="text-muted-foreground phone:text-base mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1">
              <PlayIcon aria-hidden className="size-3" /> {t('v3staff.badge.work')} {fmtNumber(counts.work)}
            </span>
            <span className="inline-flex items-center gap-1">
              <HourglassIcon aria-hidden className="size-3" /> {t('v3staff.badge.wait')} {fmtNumber(counts.wait)}
            </span>
            {counts.err > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-(--err)">
                <AlertCircleIcon aria-hidden className="size-3" /> {t('v3staff.badge.err')} {fmtNumber(counts.err)}
              </span>
            )}
            {counts.held > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-(--wait)">
                <HourglassIcon aria-hidden className="size-3" /> {t('planHold.count', { n: fmtNumber(counts.held) })}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <CoffeeIcon aria-hidden className="size-3" /> {t('v3staff.badge.rest')} {fmtNumber(counts.rest)}
            </span>
          </div>
        </Pane>
      )}
    </>
  )
}

function Stat({ label, n }: { label: string; n: number }) {
  return (
    <div className="rounded-(--r-in) bg-(--surface-2) px-3 py-2.5">
      <span className="text-muted-foreground phone:text-base block text-xs">{label}</span>
      <b className="text-2xl leading-8 font-bold tabular-nums">{fmtNumber(n)}</b>
    </div>
  )
}

/** 불러오는 중: 한 줄 + 목록 4줄·프로필·오른쪽 뼈대 */
function StaffLoading() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingNote text={t('v3staff.loading')} />
      <SplitLayout
        list={
          <Pane>
            <SectionHead title={t('v3staff.list.title')} />
            <SkRows n={4} />
          </Pane>
        }
        detail={<SkDetail tall={96} />}
        aside={
          <Pane pad aria-hidden className="flex flex-col gap-2.5">
            <span className="block h-40 rounded-md bg-(--surface-2)" />
          </Pane>
        }
      />
    </div>
  )
}
