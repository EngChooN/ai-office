// 예약 상세 (시안 report/a/schedule.js briefDetail) — 고른 예약을 그 자리에서 고치고 [저장][지금 실행][끄기][지우기].
// 실행 중: '지금 하는 일' + [대화 보기][멈추기] · 실패: 원인 상자 + [다시 시도] · 저장 직후: 완료 상자 · 아래 '최근 실행' 이력(결과 보기).
// 새 예약은 같은 틀에 '자주 쓰는 예약' 고르기를 위에 둔다
import { useCallback, useEffect, useState } from 'react'
import { CheckIcon, PauseIcon, PlayIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useDraft } from '@/lib/drafts'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { useOffice } from '@/store'
import type { Schedule, ScheduleRun } from '@shared/types'
import { t, type TKey } from '@shared/i18n'
import { ConfirmButton, DetailFrame, DoneBox, DSec, FailBox, fmtDur, hhmm, LoadingNote, MoreLink, Quote, StatusBadge } from '../today/parts'
import { openWorkCard } from '../work/workUi'
import { daysText, fmtNext, fmtPast, isNextSoon, isRunFailed, nextAt, nextLine, reasonText, RESULT_LABEL, runTone, WEEKDAY_KEYS } from './scheduleView'
import { runList } from '@shared/scheduleRuns'
import { scheduleActiveFrom } from '@shared/schedule'
import { isWatchAddressMissing } from '@shared/watchSchedule'
import { friendlyError } from '@shared/ipcError'
import { ErrorDetail } from '../ErrorDetail'

type Draft = Omit<Schedule, 'lastRunDate' | 'lastRun' | 'activeFrom'>
const WORKDAYS = [1, 2, 3, 4, 5]
const emptyDraft = (staffId = ''): Draft => ({ id: crypto.randomUUID(), staffId, label: '', time: '09:00', weekdays: WORKDAYS, instruction: '', enabled: true })
const toDraft = ({ lastRunDate: _l, lastRun: _r, activeFrom: _a, ...sc }: Schedule): Draft => ({ ...sc, weekdays: [...sc.weekdays] })
const sameDraft = (a: Draft, b: Draft) => a.staffId === b.staffId && a.label === b.label && a.time === b.time && a.instruction === b.instruction && [...a.weekdays].sort().join() === [...b.weekdays].sort().join()

/** 자주 쓰는 예약 (출근 브리핑·퇴근 보고·주간 정리·페이지 지켜보기) */
export const PRESETS: { label: TKey; time: string; weekdays: number[]; instruction: TKey }[] = [
  { label: 'schedule.preset.morning', time: '09:00', weekdays: WORKDAYS, instruction: 'schedule.preset.morningInstruction' },
  { label: 'schedule.preset.evening', time: '18:00', weekdays: WORKDAYS, instruction: 'schedule.preset.eveningInstruction' },
  { label: 'schedule.preset.weekly', time: '17:00', weekdays: [5], instruction: 'schedule.preset.weeklyInstruction' },
  { label: 'schedule.preset.watch', time: '09:00', weekdays: WORKDAYS, instruction: 'schedule.preset.watchInstruction' },
]

/** 결과 보기: 보고 말풍선이 있으면 그 대화로, 업무 카드가 있으면 업무 창으로 */
export function openRunResult(run: Pick<ScheduleRun, 'reportChatId' | 'room' | 'taskId'>) {
  const s = useOffice.getState()
  if (run.reportChatId != null) {
    s.openChatRoom(run.room ? run.room : null)
    s.focusChat(run.reportChatId)
    return
  }
  if (run.taskId) openWorkCard(run.taskId)
}
export const hasRunResult = (r: ScheduleRun) => r.reportChatId != null || !!r.taskId

/** 이 예약의 최근 실행 기록 — 마지막 실행이 바뀌면 다시 받는다 */
export function useScheduleRuns(scheduleId: string | null, limit: number, reloadKey: string) {
  const [runs, setRuns] = useState<ScheduleRun[] | null>(null)
  const [error, setError] = useState<'old' | 'failed' | null>(null)
  const load = useCallback(async () => {
    if (!scheduleId) return
    if (typeof window.office.scheduleRuns !== 'function') return setError('old')
    try {
      setRuns(runList(await window.office.scheduleRuns(scheduleId, limit)))
      setError(null)
    } catch (e) {
      setError(e instanceof Error && /No handler|not a function|unknown method/i.test(e.message) ? 'old' : 'failed')
    }
  }, [scheduleId, limit])
  useEffect(() => {
    void load()
  }, [load, reloadKey])
  return { runs, error, reload: () => void load() }
}

/** 실행 기록 한 줄 글: '✓ 끝남 · 오늘 09:00 · 직접 실행' (원인은 따로) */
export function runLine(r: ScheduleRun, now: number) {
  return [t(RESULT_LABEL[r.result]), fmtPast(r.startedAt, now), ...(r.trigger === 'manual' ? [t('v3sched.run.manual')] : [])].join(' · ')
}

export function ScheduleDetail({
  schedule: sc,
  now,
  savedAt,
  isPhoneOpen,
  onBack,
  onSaved,
  onDeleted,
}: {
  schedule: Schedule | null
  now: number
  /** 이 화면에서 방금 저장한 시각 (완료 상자) */
  savedAt: number | null
  isPhoneOpen: boolean
  onBack: () => void
  onSaved: (id: string) => void
  onDeleted: () => void
}) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const allStaff = useOffice((s) => s.staff)
  const key = sc?.id ?? 'new'
  const [fresh] = useState<Draft>(() => emptyDraft(staff.length === 1 ? staff[0].id : ''))
  const base = sc ? toDraft(sc) : fresh
  // 쓰던 내용은 다른 화면에 갔다 와도 남는다 (예약 하나 몫)
  const [kept, setKept] = useDraft<{ id: string; draft: Draft } | null>('schedule:form2', null)
  const draft = kept?.id === key ? kept.draft : base
  const isDirty = !sameDraft(draft, base) || !sc
  const update = (patch: Partial<Draft>) => setKept({ id: key, draft: { ...draft, ...patch } })
  const [isSaving, setIsSaving] = useState(false)
  const [isRunningNow, setIsRunningNow] = useState(false)
  const [isStopping, setIsStopping] = useState(false)
  const runs = useScheduleRuns(sc?.id ?? null, 5, `${sc?.lastRun?.id ?? ''}:${sc?.lastRun?.result ?? ''}`)

  const who = allStaff.find((x) => x.id === draft.staffId)
  const isNoAddress = isWatchAddressMissing(draft.instruction)
  const isValid = !!draft.staffId && draft.label.trim() !== '' && draft.instruction.trim() !== '' && !isNoAddress && draft.weekdays.length > 0 && !!draft.time
  const last = sc?.lastRun
  const isRunning = last?.result === 'running'
  const isFailed = isRunFailed(last)
  const next = sc ? nextAt(sc, now) : null

  const save = async () => {
    if (!isValid || isSaving) return
    setIsSaving(true)
    try {
      const enabled = sc?.enabled ?? true
      const activeFrom = scheduleActiveFrom(sc, { ...draft, enabled }, Date.now())
      await window.office.saveSchedule({ ...draft, enabled, label: draft.label.trim(), instruction: draft.instruction.trim() })
      setKept(null)
      const nx = nextAt({ ...draft, enabled, lastRunDate: sc?.lastRunDate ?? null, activeFrom }, Date.now())
      showToast({ kind: 'ok', title: t('v3sched.saved.toast'), desc: `${draft.label.trim()}${nx ? ` · ${nextLine('v3sched.saved.next', nx, Date.now())}` : ''}` })
      onSaved(draft.id)
    } catch (e) {
      showToast({ kind: 'err', title: t('v3sched.saveFailed'), desc: friendlyError(e, draft.label.trim(), [t('v3sched.watchNoAddress')]).text })
    } finally {
      setIsSaving(false)
    }
  }
  const runNow = async () => {
    if (!sc || isRunningNow) return
    setIsRunningNow(true)
    try {
      await window.office.runScheduleNow(sc.id)
      showToast({ kind: 'ok', title: t('v3sched.ranNow'), desc: t('v3sched.ranNowDesc', { label: sc.label, name: who?.name ?? '' }) })
    } catch {
      showToast({ kind: 'err', title: t('v3sched.runFailed'), desc: sc.label })
    } finally {
      setIsRunningNow(false)
    }
  }
  const stop = async () => {
    if (!last || isStopping) return
    setIsStopping(true)
    try {
      await window.office.stopScheduleRun(last.id)
    } catch {
      showToast({ kind: 'err', title: t('v3sched.stopFailed'), desc: sc?.label })
    } finally {
      setIsStopping(false)
    }
  }
  const toggleOn = () => {
    if (!sc) return
    window.office.saveSchedule({ ...toDraft(sc), enabled: !sc.enabled }).catch((e) => showToast({ kind: 'err', title: t('v3sched.saveFailed'), desc: friendlyError(e, sc.label, [t('v3sched.watchNoAddress')]).text }))
  }
  const remove = async () => {
    if (!sc) return
    try {
      await window.office.deleteSchedule(sc.id)
      if (kept?.id === key) setKept(null)
      showToast({ kind: 'ok', title: t('v3sched.deleted'), desc: sc.label })
      onDeleted()
    } catch {
      showToast({ kind: 'err', title: t('v3sched.deleteFailed'), desc: sc.label })
    }
  }

  const saveBtn = (size?: 'lg', variant: 'default' | 'secondary' = 'default') => (
    <Button size={size} variant={variant} disabled={!isValid || isSaving || (!isDirty && !!sc)} onClick={() => void save()}>
      {isSaving ? t('v3sched.busy') : t('v3sched.save')}
    </Button>
  )
  const runBtn = (size?: 'lg') => (
    <Button size={size} variant="secondary" disabled={isRunningNow || isRunning} onClick={() => void runNow()}>
      {!size && <PlayIcon />} {isRunningNow ? t('v3sched.busy') : t('schedule.runNow')}
    </Button>
  )
  const chatBtn = (size?: 'lg', variant: 'default' | 'secondary' = 'default') => (
    <Button size={size} variant={variant} onClick={() => sc && useOffice.getState().select(sc.staffId)}>
      {t('v3sched.seeChat')}
    </Button>
  )
  const stopBtn = (size?: 'lg') => (
    <Button size={size} variant="secondary" disabled={isStopping} onClick={() => void stop()}>
      {!size && <PauseIcon />} {isStopping ? t('v3sched.busy') : t('v3sched.stop')}
    </Button>
  )
  const retryBtn = (size?: 'lg') => (
    <Button size={size} disabled={isRunningNow} onClick={() => void runNow()}>
      {!size && <RotateCcwIcon />} {isRunningNow ? t('v3sched.busy') : t('v3sched.retry')}
    </Button>
  )
  const onOffBtn = sc && (
    <Button variant="ghost" onClick={toggleOn}>
      {t(sc.enabled ? 'v3sched.turnOff' : 'v3sched.turnOn')}
    </Button>
  )
  const deleteBtn = sc && (
    <ConfirmButton
      label={t('v3sched.delete')}
      icon={<Trash2Icon />}
      title={t('v3sched.deleteTitle', { label: sc.label })}
      desc={t('v3sched.deleteDesc')}
      confirmLabel={t('v3sched.delete')}
      isDanger
      onConfirm={remove}
    />
  )

  const actions = !sc ? (
    saveBtn()
  ) : isRunning ? (
    <>
      {chatBtn()}
      {stopBtn()}
    </>
  ) : isFailed ? (
    <>
      {retryBtn()}
      {saveBtn(undefined, 'secondary')}
      {onOffBtn}
      {deleteBtn}
    </>
  ) : (
    <>
      {saveBtn()}
      {runBtn()}
      {onOffBtn}
      {deleteBtn}
    </>
  )
  const phoneActions = !sc ? (
    saveBtn('lg')
  ) : isRunning ? (
    <>
      {stopBtn('lg')}
      {chatBtn('lg')}
    </>
  ) : isFailed && !isDirty ? (
    <>
      {runBtn('lg')}
      {retryBtn('lg')}
    </>
  ) : (
    <>
      {runBtn('lg')}
      {saveBtn('lg')}
    </>
  )

  const badge = !sc ? undefined : isRunning ? (
    <StatusBadge tone="info">{t('v3sched.result.running')}</StatusBadge>
  ) : isFailed ? (
    <StatusBadge tone="err">{t('v3sched.badge.failed')}</StatusBadge>
  ) : sc.enabled ? (
    <StatusBadge tone="ok">{t('v3sched.badge.on')}</StatusBadge>
  ) : (
    <StatusBadge tone="neutral">{t('v3sched.badge.off')}</StatusBadge>
  )
  const meta = sc
    ? [`${daysText(sc.weekdays)} ${sc.time}`, isRunning && last ? t('v3sched.meta.runningFor', { dur: fmtDur(now - last.startedAt) }) : next ? nextLine('v3sched.meta.next', next, now) : t('v3sched.meta.noNext')].join(' · ')
    : undefined

  return (
    <DetailFrame
      crumb={[t('v3sched.title'), t(sc ? 'v3sched.crumb' : 'v3sched.new')]}
      title={sc ? sc.label : t('v3sched.newTitle')}
      badge={badge}
      staff={sc ? who : undefined}
      name={sc ? who?.name : undefined}
      meta={meta}
      actions={actions}
      phoneActions={phoneActions}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v3sched.title')}
      phoneTitle={t(sc ? 'v3sched.phoneEdit' : 'v3sched.new')}
      top={
        <>
          {savedAt && sc && !isDirty && (
            <DoneBox
              icon={<CheckIcon className="size-5" />}
              title={t('v3sched.saved.title', { time: hhmm(savedAt) })}
              desc={next ? t(isNextSoon(next, now) ? 'v3sched.saved.descSoon' : 'v3sched.saved.desc', { when: fmtNext(next, now), name: who?.name ?? '', label: sc.label }) : t('v3sched.saved.descOff')}
            />
          )}
          {isRunning && last && (
            <DSec title={t('v3sched.sec.now')}>
              <Quote>{t('v3sched.now.desc', { name: who?.name ?? '' })}</Quote>
              <div className="text-muted-foreground phone:text-base mt-1.5 text-xs">{t('v3sched.now.meta', { dur: fmtDur(now - last.startedAt), time: hhmm(last.startedAt) })}</div>
            </DSec>
          )}
          {isFailed && last && (
            <FailBox title={t(last.result === 'skipped' ? 'v3sched.fail.skippedTitle' : 'v3sched.fail.title', { time: hhmm(last.startedAt) })}>
              {reasonText(last)} {t('v3sched.fail.desc', { next: next ? fmtNext(next, now) : t('v3sched.meta.noNext') })}
              <ErrorDetail raw={last.detail} className="mt-1" />
            </FailBox>
          )}
          {!sc && (
            <DSec title={t('v3sched.presets')}>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <Chip key={p.label} selected={draft.label === t(p.label)} onClick={() => update({ label: t(p.label), time: p.time, weekdays: p.weekdays, instruction: t(p.instruction) })}>
                    {t(p.label)}
                  </Chip>
                ))}
              </div>
            </DSec>
          )}
        </>
      }
    >
      <DSec title={t('v3sched.sec.form')}>
        <div className="grid min-w-0 grid-cols-1 gap-4 @min-[900px]/page:grid-cols-2">
          <Field label={t('v3sched.f.name')} isRequired>
            <Input value={draft.label} onChange={(e) => update({ label: e.target.value })} placeholder={t('schedule.namePlaceholder')} />
          </Field>
          <Field label={t('schedule.staff')} isRequired>
            <NativeSelect value={draft.staffId} onChange={(e) => update({ staffId: e.target.value })} className="w-full">
              <option value="">{t('v3sched.f.pickStaff')}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t('v3sched.f.time')}>
            <Input type="time" value={draft.time} onChange={(e) => update({ time: e.target.value })} className="phone:w-40 w-32" />
          </Field>
          <Field label={t('v3sched.f.days')}>
            <div className="grid max-w-[420px] grid-cols-7 gap-1.5" role="group" aria-label={t('v3sched.f.days')}>
              {WEEKDAY_KEYS.map((k, d) => {
                const isOn = draft.weekdays.includes(d)
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => update({ weekdays: isOn ? draft.weekdays.filter((x) => x !== d) : [...draft.weekdays, d].sort() })}
                    className={cn(
                      'phone:h-12 phone:text-base flex h-10 items-center justify-center rounded-full text-[13px] font-semibold focus-visible:outline-3 focus-visible:outline-(--focus) focus-visible:outline-solid',
                      isOn ? 'bg-foreground text-white dark:bg-(--sel) dark:text-foreground' : 'text-muted-foreground bg-(--fill)',
                    )}
                  >
                    {t(k)}
                  </button>
                )
              })}
            </div>
          </Field>
          <div className="@min-[900px]/page:col-span-2">
            <Field label={t('v3sched.f.instruction')} isRequired side={draft.instruction.length > 200 ? t('v3sched.f.chars', { n: draft.instruction.length }) : undefined}>
              <Textarea value={draft.instruction} onChange={(e) => update({ instruction: e.target.value })} placeholder={t('schedule.instructionPlaceholder')} className="min-h-24" aria-invalid={isNoAddress || undefined} />
              {isNoAddress && (
                <span role="alert" className="text-destructive phone:text-base text-xs">
                  {t('v3sched.watchNoAddress')}
                </span>
              )}
              <span className="text-muted-foreground phone:text-base text-xs">{t('v3sched.f.instructionHelp')}</span>
            </Field>
          </div>
        </div>
        {sc && isDirty && <p className="text-muted-foreground phone:text-base mt-2 mb-0 text-xs">{t('v3sched.unsaved')}</p>}
      </DSec>
      {sc && <RecentRuns runs={runs} now={now} />}
    </DetailFrame>
  )
}

function Field({ label, isRequired, side, children }: { label: string; isRequired?: boolean; side?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="phone:text-base flex items-baseline gap-1.5 text-[13px] font-semibold">
        {label}
        {isRequired && <span className="text-muted-foreground font-normal">{t('v3sched.f.required')}</span>}
        {side && <span className="text-muted-foreground ml-auto text-xs font-normal">{side}</span>}
      </span>
      {children}
    </label>
  )
}

/** 최근 실행 5건 — 결과·원인, 보고가 있으면 '결과 보기' */
function RecentRuns({ runs, now }: { runs: ReturnType<typeof useScheduleRuns>; now: number }) {
  return (
    <DSec title={t('v3sched.sec.recent')}>
      {runs.error ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground phone:text-base text-sm">{t(runs.error === 'old' ? 'v3sched.runs.old' : 'v3sched.runs.failed')}</span>
          {runs.error === 'failed' && (
            <Button variant="secondary" onClick={runs.reload}>
              {t('v3sched.retry')}
            </Button>
          )}
        </div>
      ) : runs.runs === null ? (
        <LoadingNote text={t('v3sched.runs.loading')} />
      ) : runs.runs.length === 0 ? (
        <span className="text-muted-foreground phone:text-base text-sm">{t('v3sched.runs.empty')}</span>
      ) : (
        <ul className="phone:text-base m-0 flex list-none flex-col p-0 text-[13px] leading-5">
          {runs.runs.map((r) => (
            <RunLine key={r.id} run={r} now={now} />
          ))}
        </ul>
      )}
    </DSec>
  )
}

/** 실행 기록 한 줄 (상세 '최근 실행') */
export function RunLine({ run: r, now }: { run: ScheduleRun; now: number }) {
  const tone = runTone(r.result)
  const reason = r.result === 'done' || r.result === 'running' ? '' : reasonText(r)
  return (
    <li className={cn('flex min-w-0 flex-wrap items-baseline gap-x-2.5 py-1', tone === 'err' && 'font-[650] text-(--err)', tone === 'info' && 'text-primary font-[650]')}>
      <time className="text-muted-foreground w-11 shrink-0 tabular-nums phone:w-14">{hhmm(r.startedAt)}</time>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {runLine(r, now)}
        {reason && ` · ${reason}`}
      </span>
      {hasRunResult(r) && <MoreLink onClick={() => openRunResult(r)}>{t('v3sched.run.see')}</MoreLink>}
    </li>
  )
}
