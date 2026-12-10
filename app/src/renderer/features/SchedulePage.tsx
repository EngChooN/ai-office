// 일정(예약 업무) — 시안 report/a/schedule.js. 예약 목록(다음 실행 순, 켜짐/꺼짐 스위치) + 고른 예약 상세(바로 고치기) (+ 넓은 PC 오른쪽 240: 오늘 예정 · 실행 조건).
// 탭: '예약' · '실행 기록'(모든 예약의 최근 실행). 위 띠: 지금 실행 중(대화 보기·멈추기) / 오늘 실패(다시 시도). 많으면 찾기·켜짐/꺼짐/실패·담당·정렬.
// 폰은 목록 1칸 → 상세 새 화면 + 아래 고정 [지금 실행][저장]
import { useEffect, useMemo, useRef, useState } from 'react'
import { PlusIcon, SearchIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FilterSelect } from '@/components/ui/filter-pill'
import { Page } from '@/components/ui/page'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { FloatLayer } from '@/components/ui/layer'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { StatusMark, type MarkKind } from '@/components/status-mark'
import { useOffice } from '@/store'
import { usePageNew } from '@/mobile/ui'
import type { Schedule, ScheduleRun } from '@shared/types'
import { t } from '@shared/i18n'
import { runList } from '@shared/scheduleRuns'
import { useNow } from './status'
import { DeviceDot } from './results/parts'
import { useResultDevice } from './results/useResults'
import { Banner, DetailHint, EmptyCard, Face, fmtDur, LoadingNote, MoreLink, Pane, PaneNote, PaneTabs, Row, SectionHead, SkDetail, SkRows, SplitLayout, StatusBadge } from './today/parts'
import { hasRunResult, openRunResult, runLine, ScheduleDetail } from './schedule/ScheduleDetail'
import { daysText, filterSchedules, fmtNext, isRunFailed, lastRunMark, lastRunWhen, nextAt, reasonText, runTone, todayPlan, type SortKey, type StateFilter } from './schedule/scheduleView'

type Tab = 'list' | 'log'
type Sel = { kind: 'schedule'; id: string } | { kind: 'new' }
/** 칩처럼 보이는 고르기 (시안 many 줄의 '담당: 전체'·'정렬: 다음 실행 순' 칩: 높이 40·13px 굵게, 폰 48·16).
 *  폰은 시안 칩처럼 글자 폭만큼·꺾쇠 없이 (매뉴얼실 '직원' 칩과 같게). PC는 그대로 */
/** 이보다 많으면 찾기·거르기·정렬 */
const MANY = 8
const STEP = 50
/** 실행 기록 탭: 예약마다 최근 몇 건 */
const LOG_PER = 20

/** 예약 업무: 정해진 시각에 직원에게 지시를 보낸다 (출근 브리핑·퇴근 보고 등) */
export function SchedulePage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const schedules = useOffice((s) => s.schedules)
  const staff = useOffice((s) => s.staff)
  // 다음 실행·n분째 표시는 시각이 지나면 바뀌므로 30초마다 다시 그린다
  const now = useNow(30_000)
  const [tab, setTab] = useState<Tab>('list')
  const [sel, setSel] = useState<Sel | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [saved, setSaved] = useState<{ id: string; at: number } | null>(null)
  const [query, setQuery] = useState('')
  const [state, setState] = useState<StateFilter>('all')
  const [owner, setOwner] = useState('')
  const [sort, setSort] = useState<SortKey>('next')
  const [limit, setLimit] = useState(STEP)
  const [dismissed, setDismissed] = useState<string[]>([])
  // 방금 만든 예약: 스냅숏에 들어오면 고른다 (그 전엔 새 예약 폼 그대로)
  const [pendingId, setPendingId] = useState<string | null>(null)
  useEffect(() => {
    if (!pendingId || !schedules.some((s) => s.id === pendingId)) return
    setSel({ kind: 'schedule', id: pendingId })
    setPendingId(null)
  }, [pendingId, schedules])

  const staffOf = (id: string) => staff.find((x) => x.id === id)
  const isMany = schedules.length > MANY
  const filtered = useMemo(() => filterSchedules(schedules, { query, state, staffId: owner, sort, now }), [schedules, query, state, owner, sort, now])
  const shown = filtered.slice(0, limit)
  const onCount = schedules.filter((s) => s.enabled).length
  const failCount = schedules.filter((s) => isRunFailed(s.lastRun)).length
  const running = schedules.filter((s) => s.lastRun?.result === 'running')
  // 오늘 못 돈 예약 (닫으면 그 실행은 다시 띄우지 않는다)
  const todayKey = new Date(now).toDateString()
  const failedToday = schedules.filter((s) => isRunFailed(s.lastRun) && new Date(s.lastRun!.startedAt).toDateString() === todayKey && !dismissed.includes(s.lastRun!.id))
  const log = useAllRuns(schedules, tab === 'log')

  const fallback: Sel | null = shown[0] ? { kind: 'schedule', id: shown[0].id } : null
  const isValid = (x: Sel | null): x is Sel => !!x && (x.kind === 'new' || schedules.some((s) => s.id === x.id))
  const cur = isValid(sel) ? sel : fallback
  const curSchedule = cur?.kind === 'schedule' ? (schedules.find((s) => s.id === cur.id) ?? null) : null
  useEffect(() => {
    if (sel && !isValid(sel)) setIsPhoneDetail(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedules])
  const open = (x: Sel) => {
    setSel(x)
    setIsPhoneDetail(true)
  }
  const back = () => setIsPhoneDetail(false)
  // 폰: 새 예약은 위 막대 ＋ (시안 schedule.js 폰에는 본문 위 '새 예약' 버튼이 없다)
  usePageNew(() => open({ kind: 'new' }))
  // 폰: 저장하면 목록으로 돌아가고(12-05 대표 결정, 시안 done) 저장한 줄이 보이게 내린다(PC 목록 칸도 같은 줄로, 이미 보이면 그대로). '✓ 방금 저장' 표시는 PC와 같은 규칙으로 잠시 뒤 사라진다
  const listRef = useRef<HTMLDivElement>(null)
  const savedId = saved?.id
  const savedRowShown = !!savedId && shown.some((s) => s.id === savedId)
  useEffect(() => {
    if (!savedId || !savedRowShown) return
    const row = listRef.current?.querySelector<HTMLElement>(`[data-schedule-id="${CSS.escape(savedId)}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }, [savedId, savedRowShown, saved?.at])
  const toggle = (s: Schedule, enabled: boolean) => {
    const { lastRunDate: _d, lastRun: _r, ...rest } = s
    window.office.saveSchedule({ ...rest, enabled }).catch(() => showToast({ kind: 'err', title: t('v3sched.saveFailed'), desc: s.label }))
  }
  const retry = (s: Schedule) => {
    window.office
      .runScheduleNow(s.id)
      .then(() => showToast({ kind: 'ok', title: t('v3sched.ranNow'), desc: t('v3sched.ranNowDesc', { label: s.label, name: staffOf(s.staffId)?.name ?? '' }) }))
      .catch(() => showToast({ kind: 'err', title: t('v3sched.runFailed'), desc: s.label }))
  }

  return (
    <Page
      title={t('v3sched.title')}
      description={t('v3sched.desc')}
      actions={
        schedules.length > 0 || cur?.kind === 'new' ? (
          <Button className="phone:hidden" onClick={() => open({ kind: 'new' })}>
            <PlusIcon /> {t('v3sched.new')}
          </Button>
        ) : undefined
      }
      isPhoneHeadHidden
    >
      {!isLoaded ? (
        <ScheduleLoading />
      ) : (
        <div className="flex flex-col gap-4">
          {running.map((s) => (
            <Banner
              key={s.id}
              tone="info"
              title={t('v3sched.band.running', { label: s.label })}
              desc={t('v3sched.band.runningDesc', { name: staffOf(s.staffId)?.name ?? '', dur: fmtDur(now - s.lastRun!.startedAt) })}
              actions={
                <>
                  <Button variant="secondary" onClick={() => useOffice.getState().select(s.staffId)}>
                    {t('v3sched.seeChat')}
                  </Button>
                  <Button variant="secondary" onClick={() => window.office.stopScheduleRun(s.lastRun!.id).catch(() => showToast({ kind: 'err', title: t('v3sched.stopFailed'), desc: s.label }))}>
                    {t('v3sched.stop')}
                  </Button>
                </>
              }
            />
          ))}
          {failedToday.length > 0 && (
            <Banner
              tone="err"
              title={t('v3sched.band.failed', { n: failedToday.length })}
              desc={failedToday.map((s) => `${s.time} ${s.label} · ${reasonText(s.lastRun!)}`).join(' / ')}
              actions={
                <>
                  {failedToday.length === 1 && (
                    <Button variant="secondary" onClick={() => retry(failedToday[0])}>
                      {t('v3sched.retry')}
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => setDismissed((d) => [...d, ...failedToday.map((s) => s.lastRun!.id)])}>
                    {t('common.close')}
                  </Button>
                </>
              }
            />
          )}
          {isMany && tab === 'list' && (
            <div className="flex flex-wrap items-center gap-2">
              <FloatLayer className="relative min-w-0 flex-[1_1_200px] @min-[640px]/page:max-w-80">
                <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
                <Input value={query} onChange={(e) => (setQuery(e.target.value), setLimit(STEP))} placeholder={t('v3sched.search')} aria-label={t('v3sched.search')} className="h-10 pl-10" />
              </FloatLayer>
              {/* 머리 밑 상태 고르기는 유리 묶음 (25절, 12-06 유리 규칙) */}
              <Segmented<StateFilter>
                className="flex-wrap rounded-[24px]"
                value={state}
                onValueChange={(v) => (setState(v), setLimit(STEP))}
                options={[
                  { value: 'all', label: t('v3sched.chip.all', { n: schedules.length }) },
                  { value: 'on', label: t('v3sched.chip.on', { n: onCount }) },
                  { value: 'off', label: t('v3sched.chip.off', { n: schedules.length - onCount }) },
                  ...(failCount ? [{ value: 'fail' as const, label: t('v3sched.chip.fail', { n: failCount }) }] : []),
                ]}
              />
              {/* 담당·정렬 = 머리 밑 펼침 거르기 단추 → 공용 유리 알약 (25절). 정렬은 늘 값이 있어 중립 */}
              <FilterSelect
                icon={<UsersIcon aria-hidden />}
                label={owner ? t('v3sched.ownerIs', { name: staffOf(owner)?.name ?? '—' }) : t('v3sched.ownerAll')}
                ariaLabel={t('v3sched.owner')}
                value={owner}
                onChange={(v) => (setOwner(v), setLimit(STEP))}
              >
                <option value="">{t('v3sched.ownerAll')}</option>
                {[...new Set(schedules.map((s) => s.staffId))].map((id) => (
                  <option key={id} value={id}>
                    {t('v3sched.ownerIs', { name: staffOf(id)?.name ?? '—' })}
                  </option>
                ))}
              </FilterSelect>
              <FilterSelect label={t(`v3sched.sort.${sort}`)} ariaLabel={t('v3sched.sort')} value={sort} isOn={false} onChange={(v) => setSort(v as SortKey)}>
                <option value="next">{t('v3sched.sort.next')}</option>
                <option value="time">{t('v3sched.sort.time')}</option>
                <option value="name">{t('v3sched.sort.name')}</option>
              </FilterSelect>
            </div>
          )}
          <SplitLayout
            list={
              schedules.length === 0 ? (
                <EmptyCard
                  face={<Face staff={staff.find((s) => s.kind === 'hired' && !s.isQuick)} size={48} />}
                  title={t('v3sched.empty.title')}
                  desc={t('v3sched.empty.desc')}
                  action={
                    <Button size="lg" onClick={() => open({ kind: 'new' })}>
                      <PlusIcon /> {t('v3sched.empty.action')}
                    </Button>
                  }
                />
              ) : (
                <Pane>
                  <PaneTabs
                    label={t('v3sched.title')}
                    value={tab}
                    onChange={(v) => {
                      setTab(v)
                      setIsPhoneDetail(false)
                    }}
                    options={[
                      { value: 'list', label: t('v3sched.tab.list'), n: schedules.length },
                      { value: 'log', label: t('v3sched.tab.log'), n: log.runs ? log.runs.length : undefined },
                    ]}
                  />
                  {tab === 'list' ? listBody() : logBody()}
                </Pane>
              )
            }
            detail={
              cur ? (
                <ScheduleDetail
                  key={cur.kind === 'new' ? 'new' : cur.id}
                  schedule={curSchedule}
                  now={now}
                  savedAt={saved && curSchedule && saved.id === curSchedule.id ? saved.at : null}
                  isPhoneOpen={isPhoneDetail}
                  onBack={back}
                  onSaved={(id) => {
                    setSaved({ id, at: Date.now() })
                    setIsPhoneDetail(false)
                    if (schedules.some((s) => s.id === id)) setSel({ kind: 'schedule', id })
                    else setPendingId(id)
                  }}
                  onDeleted={() => {
                    setSel(null)
                    setIsPhoneDetail(false)
                  }}
                />
              ) : (
                <DetailHint title={t('v3sched.hint.title')} desc={t('v3sched.hint.desc')} />
              )
            }
            aside={schedules.length > 0 ? <TodayAside schedules={schedules} now={now} /> : undefined}
          />
        </div>
      )}
    </Page>
  )

  function listBody() {
    return (
      <>
        <SectionHead title={t('v3sched.sec.list')} n={filtered.length} note={t(isMany ? 'v3sched.sec.noteShown' : 'v3sched.sec.note', { on: onCount, off: schedules.length - onCount, n: shown.length })} />
        {shown.length === 0 ? (
          <PaneNote>{t('today.noMatch')}</PaneNote>
        ) : (
          <div ref={listRef} className="mt-1">
            {shown.map((s) => {
              const next = nextAt(s, now)
              const isSel = cur?.kind === 'schedule' && cur.id === s.id
              const r = s.lastRun
              const badge =
                r?.result === 'running' ? (
                  <StatusBadge tone="info">{t('v3sched.result.running')}</StatusBadge>
                ) : isRunFailed(r) ? (
                  <StatusBadge tone="err">{t('v3sched.badge.fail')}</StatusBadge>
                ) : saved?.id === s.id && now - saved.at < 60_000 ? (
                  <StatusBadge tone="ok">{t('v3sched.badge.justSaved')}</StatusBadge>
                ) : undefined
              const who = staffOf(s.staffId)
              return (
                <div key={s.id} data-schedule-id={s.id} className={cn('relative flex min-w-0 items-start', isSel ? 'bg-(--sel)' : !s.enabled && 'bg-(--page)', '[&+&]:before:absolute [&+&]:before:top-0 [&+&]:before:right-0 [&+&]:before:left-4 [&+&]:before:h-px [&+&]:before:bg-(--line)')}>
                  <button
                    type="button"
                    onClick={() => open({ kind: 'schedule', id: s.id })}
                    aria-current={isSel ? 'true' : undefined}
                    className={cn('flex min-h-16 min-w-0 flex-1 items-start gap-3 py-3 pl-4 text-left focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:-outline-offset-3 focus-visible:outline-solid', !isSel && 'hover:bg-(--fill)')}
                  >
                    <span className={cn('phone:text-base w-12 shrink-0 pt-px text-[15px] leading-[22px] font-bold tabular-nums', !s.enabled && 'text-muted-foreground')}>{s.time}</span>
                    <div className="min-w-0 flex-1">
                      <div className={cn('phone:text-base phone:leading-6 line-clamp-2 text-sm leading-5 font-[650] [overflow-wrap:anywhere]', !s.enabled && 'text-muted-foreground')}>{s.label}</div>
                      <div className="text-muted-foreground phone:text-base mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px]">
                        {badge}
                        <Face staff={who} size={20} />
                        <span>
                          {who?.name ?? t('v3sched.noStaff')} · {daysText(s.weekdays)}
                        </span>
                      </div>
                      <div className="text-muted-foreground phone:text-base mt-0.5 flex flex-wrap gap-x-2 text-xs leading-[18px]">
                        <span>{s.enabled ? (next ? t('v3sched.row.next', { when: fmtNext(next, now) }) : t('v3sched.meta.noNext')) : t('v3sched.row.off')}</span>
                        <LastRun s={s} now={now} />
                      </div>
                    </div>
                  </button>
                  {/* 스위치 + 켜짐/꺼짐 글자 (시안 .schedule-sw: 켜짐은 초록 트랙·초록 글자, 폰도 글자를 보인다) */}
                  <label className="text-muted-foreground phone:text-base flex shrink-0 items-center gap-2 py-3 pr-4 pl-2 text-xs font-semibold">
                    <Switch checked={s.enabled} onCheckedChange={(v) => toggle(s, v)} aria-label={t('v3sched.switchLabel', { label: s.label })} className="[--sw-on-bg:var(--ok)] [--sw-on-solid:var(--ok)]" />
                    <span aria-hidden className={cn(s.enabled && 'text-(--ok)')}>{t(s.enabled ? 'v3sched.sw.on' : 'v3sched.sw.off')}</span>
                  </label>
                </div>
              )
            })}
          </div>
        )}
        {filtered.length > shown.length && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setLimit((n) => n + STEP)}>{t('v3sched.more', { n: Math.min(STEP, filtered.length - shown.length), total: filtered.length })}</MoreLink>
          </div>
        )}
      </>
    )
  }

  function logBody() {
    if (log.error) {
      return (
        <div className="flex flex-col items-start gap-2 border-t border-(--line) p-4">
          <span className="text-muted-foreground phone:text-base text-sm">{t(log.error === 'old' ? 'v3sched.runs.old' : 'v3sched.runs.failed')}</span>
          {log.error === 'failed' && (
            <Button variant="secondary" onClick={log.reload}>
              {t('v3sched.retry')}
            </Button>
          )}
        </div>
      )
    }
    if (!log.runs) {
      return (
        <>
          <div className="px-4 pt-3">
            <LoadingNote text={t('v3sched.runs.loading')} />
          </div>
          <SkRows n={4} />
        </>
      )
    }
    const list = log.runs.slice(0, limit)
    return (
      <>
        <SectionHead title={t('v3sched.tab.log')} n={log.runs.length} note={t('v3sched.log.note', { n: LOG_PER })} />
        {list.length === 0 ? (
          <PaneNote>{t('v3sched.runs.empty')}</PaneNote>
        ) : (
          <div className="mt-1">
            {list.map((r) => {
              const s = schedules.find((x) => x.id === r.scheduleId)
              const reason = r.result === 'done' || r.result === 'running' ? '' : reasonText(r)
              return (
                <Row
                  key={r.id}
                  face={<Face staff={staffOf(r.staffId)} />}
                  title={s?.label ?? t('v3sched.log.gone')}
                  badge={<StatusBadge tone={runTone(r.result)}>{runLine(r, now)}</StatusBadge>}
                  meta={
                    <>
                      <span>{[staffOf(r.staffId)?.name, reason].filter(Boolean).join(' · ')}</span>
                      {hasRunResult(r) && (
                        <MoreLink onClick={() => openRunResult(r)} className="min-h-0 py-0 text-xs">
                          {t('v3sched.run.see')}
                        </MoreLink>
                      )}
                      {s && (
                        <MoreLink onClick={() => open({ kind: 'schedule', id: s.id })} className="min-h-0 py-0 text-xs">
                          {t('v3sched.log.open')}
                        </MoreLink>
                      )}
                    </>
                  }
                  // 직접 고른 예약의 기록만 칠한다 — 자동으로 잡힌 첫 예약까지 칠하면 예약이 하나일 때 기록 전체가 파래짐
                  isSelected={sel?.kind === 'schedule' && sel.id === r.scheduleId}
                />
              )
            })}
          </div>
        )}
        {log.runs.length > list.length && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setLimit((n) => n + STEP)}>{t('v3sched.more', { n: Math.min(STEP, log.runs.length - list.length), total: log.runs.length })}</MoreLink>
          </div>
        )}
      </>
    )
  }
}

/** 실행 기록 탭: 모든 예약의 최근 실행을 모아 최근 것부터 (어느 예약의 마지막 실행이 바뀌면 다시) */
function useAllRuns(schedules: Schedule[], isActive: boolean) {
  const [runs, setRuns] = useState<ScheduleRun[] | null>(null)
  const [error, setError] = useState<'old' | 'failed' | null>(null)
  const [nonce, setNonce] = useState(0)
  const key = schedules.map((s) => `${s.id}:${s.lastRun?.id ?? ''}:${s.lastRun?.result ?? ''}`).join('|')
  useEffect(() => {
    if (!isActive) return
    if (typeof window.office.scheduleRuns !== 'function') return setError('old')
    let isLive = true
    Promise.all(schedules.map((s) => window.office.scheduleRuns(s.id, LOG_PER)))
      .then((lists) => {
        if (!isLive) return
        setRuns(lists.flatMap(runList).sort((a, b) => b.startedAt - a.startedAt))
        setError(null)
      })
      .catch((e) => isLive && setError(e instanceof Error && /No handler|not a function|unknown method/i.test(e.message) ? 'old' : 'failed'))
    return () => {
      isLive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, key, nonce])
  return { runs, error, reload: () => setNonce((n) => n + 1) }
}

/** 목록 '마지막' 줄: 시각 + 결과 표시 (기록이 없으면 마지막 실행 날짜만) */
function LastRun({ s, now }: { s: Schedule; now: number }) {
  const when = lastRunWhen(s, now)
  if (!when) return null
  const mark = lastRunMark(s)
  return (
    <span>
      {t('v3sched.row.last', { when })}
      {mark && <StatusMark kind={mark} className="ml-1" />}
    </span>
  )
}

/** 오른쪽 칸(넓은 PC): 오늘 예정 시간표 · 실행 조건 */
function TodayAside({ schedules, now }: { schedules: Schedule[]; now: number }) {
  const plan = todayPlan(schedules, now)
  const device = useResultDevice()
  const mark = { done: 'done', fail: 'fail', running: 'running', next: 'todo', later: 'todo' } as const satisfies Record<string, MarkKind>
  return (
    <>
      <Pane pad>
        <div className="text-muted-foreground phone:text-base mb-1.5 text-xs font-semibold">{t('v3sched.today.title', { date: new Date(now).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) })}</div>
        {plan.length === 0 ? (
          <span className="text-muted-foreground phone:text-base text-xs">{t('v3sched.today.none')}</span>
        ) : (
          <ul className="phone:text-base m-0 list-none p-0 text-[13px] leading-5">
            {plan.map(({ s, state }) => (
              <li key={s.id} className={cn('flex gap-2.5 py-1', state === 'next' && 'text-primary font-[650]', state === 'running' && 'text-primary font-[650]', state === 'fail' && 'font-[650] text-(--err)')}>
                <time className="text-muted-foreground w-11 shrink-0 tabular-nums">{s.time}</time>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <StatusMark kind={mark[state]} className="mr-1" />
                  {s.label}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Pane>
      <Pane pad>
        <div className="text-muted-foreground phone:text-base mb-1.5 text-xs font-semibold">{t('v3sched.cond.title')}</div>
        <div className="text-muted-foreground phone:text-base text-xs">{t('v3sched.cond.desc')}</div>
        {/* 예약이 도는 기기 (원격 화면이면 연결된 PC와 연결 상태) */}
        <div className="phone:text-base mt-1.5 text-xs">
          <DeviceDot name={`${device.name} · ${t(device.isOn ? 'v3sched.cond.on' : 'v3sched.cond.off')}`} isOn={device.isOn} showOff={false} />
        </div>
      </Pane>
    </>
  )
}

/** 불러오는 중 */
function ScheduleLoading() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingNote text={t('v3sched.loading')} />
      <SplitLayout
        list={
          <Pane>
            <PaneTabs
              label={t('v3sched.title')}
              value="list"
              onChange={() => {}}
              options={[
                { value: 'list', label: t('v3sched.tab.list'), n: '–' },
                { value: 'log', label: t('v3sched.tab.log'), n: '–' },
              ]}
            />
            <SectionHead title={t('v3sched.sec.list')} />
            <SkRows n={4} />
          </Pane>
        }
        detail={<SkDetail tall={96} />}
        aside={
          <Pane pad aria-hidden>
            <span className="block h-[120px] rounded-md bg-(--surface-2)" />
          </Pane>
        }
      />
    </div>
  )
}

