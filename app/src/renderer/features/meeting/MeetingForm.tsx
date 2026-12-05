// 새 회의 폼 (시안 report/a/meeting.js newForm) — 상세 자리에 연다. 라벨은 입력 위, 팀·프로젝트 칩(3상태) · 직원 칩 · 인원 · 발언 바퀴 · [회의 시작].
// 폼 값은 화면(MeetingPage)이 들고 있어 다른 회의를 봤다 와도 남는다
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckIcon, FlaskConicalIcon, MinusIcon, PlayIcon, UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { useOffice } from '@/store'
import type { Meeting } from '@shared/types'
import { meetingRoomOf, nextMeetingRoomLevel } from '@shared/officeLevel'
import { t } from '@shared/i18n'
import { buildGroups, groupState, toggleGroup, type PickGroup } from '../meetingPick'
import { DetailFrame, Face } from '../today/parts'

const ROUND_OPTIONS = ['1', '2', '3'] as const

export type MeetingFormState = ReturnType<typeof useMeetingForm>

/** 새 회의 폼 값 + 회의실 크기 (회사 레벨) */
export function useMeetingForm() {
  const [topic, setTopic] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [rounds, setRounds] = useState(2)
  const [notice, setNotice] = useState<string | null>(null)
  const level = useOffice((s) => s.company.level)
  const capacity = meetingRoomOf(level).capacity
  // 인원 초과 안내는 몇 초 뒤 사라진다
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])
  const reset = () => {
    setTopic('')
    setPicked([])
    setNotice(null)
  }
  return { topic, setTopic, picked, setPicked, rounds, setRounds, notice, setNotice, level, capacity, reset }
}

export function MeetingForm({
  form,
  running,
  onStarted,
  isPhoneOpen,
  onBack,
}: {
  form: MeetingFormState
  running: Meeting | undefined
  onStarted: (m: Meeting) => void
  isPhoneOpen: boolean
  onBack: () => void
}) {
  const staff = useOffice(useShallow((s) => s.staff.filter((x) => x.kind === 'hired' && !x.isQuick)))
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const groups = useMemo(() => buildGroups(staff, teams, labs), [staff, teams, labs])
  const [isStarting, setIsStarting] = useState(false)
  const { topic, picked, capacity, rounds } = form
  const isFull = picked.length >= capacity
  const nextLevel = nextMeetingRoomLevel(form.level)
  const canStart = topic.trim() !== '' && picked.length >= 2 && !running && !isStarting

  const toggle = (id: string) => {
    if (!picked.includes(id) && isFull) {
      form.setNotice(t('meeting.notice.full', { capacity }))
      return
    }
    form.setNotice(null)
    form.setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }
  const handleGroup = (g: PickGroup) => {
    const r = toggleGroup(picked, g, capacity)
    form.setPicked(r.picked)
    form.setNotice(r.skipped === 0 ? null : r.added === 0 ? t('meeting.notice.full', { capacity }) : t('meeting.notice.partial', { capacity, total: r.added + r.skipped, added: r.added }))
  }
  const start = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!canStart) return
    setIsStarting(true)
    try {
      const m = await window.office.startMeeting({ topic: topic.trim(), participantIds: picked, rounds })
      form.reset()
      onStarted(m)
    } catch {
      showToast({ kind: 'err', title: t('v3meet.form.startFailed'), desc: topic.trim() })
    } finally {
      setIsStarting(false)
    }
  }
  const startButton = (size?: 'lg') => (
    <Button type="submit" form="meeting-new" size={size} disabled={!canStart} data-tour={size ? undefined : 'tut-meeting-start'}>
      <PlayIcon /> {isStarting ? t('v3meet.busy') : t('meeting.start')}
    </Button>
  )

  return (
    <DetailFrame
      crumb={[t('v3meet.title'), t('v3meet.form.crumb')]}
      title={t('v3meet.form.title')}
      meta={t('v3meet.form.desc')}
      phoneActions={startButton('lg')}
      isPhoneOpen={isPhoneOpen}
      onBack={onBack}
      backLabel={t('v3meet.title')}
      phoneTitle={t('v3meet.form.crumb')}
    >
      <form id="meeting-new" onSubmit={start} className="flex min-w-0 flex-col gap-5">
        <label className="flex flex-col gap-1.5">
          <span className="phone:text-base text-[13px] font-semibold">
            {t('v3meet.form.topic')} <span className="text-muted-foreground font-normal">{t('v3meet.form.required')}</span>
          </span>
          <Input value={topic} onChange={(e) => form.setTopic(e.target.value)} placeholder={t('v3meet.form.topicPh')} />
        </label>
        {groups.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="phone:text-base text-[13px] font-semibold">{t('v3meet.form.groups')}</span>
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <GroupChip key={g.key} group={g} picked={picked} max={capacity} isFull={isFull} onClick={() => handleGroup(g)} />
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="phone:text-base text-[13px] font-semibold">{t('v3meet.form.staff')}</span>
          {staff.length === 0 ? (
            <span className="text-muted-foreground phone:text-base text-sm">{t('v3meet.form.noStaff')}</span>
          ) : (
            <div className="flex flex-wrap gap-2">
              {staff.map((s) => (
                <Chip key={s.id} selected={picked.includes(s.id)} onClick={() => toggle(s.id)} className="pl-1.5">
                  <Face staff={s} size={20} /> {s.name}
                </Chip>
              ))}
            </div>
          )}
          <div className={cn('phone:text-base text-xs tabular-nums', isFull ? 'text-(--wait)' : 'text-muted-foreground')}>
            {isFull ? t('v3meet.form.full', { count: picked.length, capacity }) : `${t('meeting.attendance', { count: picked.length, capacity })} · ${t('meeting.minTwo')}`}
          </div>
          {form.notice && (
            <div role="status" className="phone:text-base text-xs font-semibold text-(--wait)">
              {form.notice}
            </div>
          )}
          {nextLevel && <div className="text-muted-foreground phone:text-base text-xs">{t('meeting.roomGrows', { level: nextLevel, capacity: meetingRoomOf(nextLevel).capacity })}</div>}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="phone:text-base text-[13px] font-semibold">{t('meeting.rounds')}</span>
          {/* 시안 meeting .meeting-seg: 트랙은 칸 폭 전체, 칸은 글자 폭(앞에서부터) · 고른 칸이 트랙 높이를 꽉 채운다 */}
          <Segmented
            aria-label={t('meeting.rounds')}
            className="w-full max-w-none p-0 phone:p-0"
            itemClassName="text-[13px] font-semibold"
            value={String(rounds) as (typeof ROUND_OPTIONS)[number]}
            onValueChange={(v) => form.setRounds(Number(v))}
            options={ROUND_OPTIONS.map((r) => ({ value: r, label: t('meeting.roundN', { n: r }) }))}
          />
        </div>
        <div className="phone:hidden flex flex-wrap items-center gap-3">
          {startButton()}
          {running && <span className="text-muted-foreground text-xs">{t('v3meet.form.oneAtATime')}</span>}
        </div>
        {running && <span className="text-muted-foreground phone:block hidden text-base">{t('v3meet.form.oneAtATime')}</span>}
      </form>
    </DetailFrame>
  )
}

/** 팀·프로젝트 칩: 구성원 선택 정도에 따라 해제·일부·전부 */
function GroupChip({ group: g, picked, max, isFull, onClick }: { group: PickGroup; picked: string[]; max: number; isFull: boolean; onClick: () => void }) {
  const { state, selected } = groupState(g, picked, max)
  const Icon = g.kind === 'team' ? UsersIcon : FlaskConicalIcon
  const total = g.memberIds.length
  return (
    <Chip
      selected={state === 'on'}
      aria-pressed={state === 'on' ? true : state === 'partial' ? 'mixed' : false}
      onClick={onClick}
      title={isFull && state !== 'on' ? t('meeting.group.full', { max }) : g.kind === 'team' ? t('meeting.group.team', { count: total }) : t('meeting.group.lab', { count: total })}
      className={cn(state === 'partial' && 'shadow-[inset_0_0_0_2px_var(--primary)]')}
    >
      <Icon className="size-4" style={{ color: state === 'on' ? undefined : g.color }} />
      <span className="max-w-[10rem] truncate">{g.name}</span>
      <span className="tabular-nums opacity-80">{selected > 0 && selected < total ? `${selected}/${total}` : total}</span>
      {state === 'partial' && <MinusIcon className="size-3.5" />}
      {state === 'on' && <CheckIcon className="size-3.5" />}
    </Chip>
  )
}
