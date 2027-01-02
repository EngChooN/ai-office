// 회의 — 시안 report/a/meeting.js. 목록 320 + 회의 상세 (+ 넓은 PC 오른쪽 240: 참석자별 발언·진행 맡음, 회의가 끝나면 안내).
// 탭: '지금'(처리 대기 = 결정 요청·결과 고르기 / 진행 중) · '지난 회의'(결과를 고른 회의, 찾기·거르기·50건씩).
// 새 회의 폼은 상세 자리에 연다. 폰은 목록 1칸 → 상세 새 화면 + 아래 고정 행동
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon, PlusIcon, SearchIcon, SquareIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/select'
import { Page } from '@/components/ui/page'
import { cn } from '@/lib/utils'
import { useOffice } from '@/store'
import { ChatRoomSide, useIsRoomListFolded } from './ChatRoomSide'
import { isMeetingLive, type Meeting, type MeetingDecision } from '@shared/types'
import { meetingChairId } from '@shared/meetingProgress'
import { justAutoResolved, parseActionItems, shouldOpenOutcome } from '@shared/meetingOutcome'
import { t } from '@shared/i18n'
import { CEO_NAME, decisionView, type DecisionState, type DecisionView } from '@shared/meetingDecisions'
import { DuoIcon } from '@/components/duo-icon'
import { FirstHint } from './FirstHint'
import { MeetingOutcomeDialog } from './MeetingOutcomeDialog'
import { useTutorialMeetingId, useTutorialStep } from './Tutorial'
import { useNow } from './status'
import { EmptyCard, Face, fmtDur, fmtWhen, LoadingNote, MoreLink, Pane, PaneNote, PaneTabs, Row, SectionHead, SkDetail, SkRows, SplitLayout, StatusBadge } from './today/parts'
import { MeetingAside, MeetingBadge, MeetingDetail, outcomeKind, type JustDone } from './meeting/MeetingDetail'
import { MeetingForm, useMeetingForm } from './meeting/MeetingForm'
import { filterPast, isNowMeeting, meetingSpan, nowRows, pastMeetings, pendingDecision, type NowRow, type PeriodFilter, type ResultFilter } from './meeting/meetingView'

type Tab = 'now' | 'past'
type Sel = { kind: 'meeting'; id: string } | { kind: 'new' }
/** 지난 회의는 이만큼씩 */
const PAST_STEP = 50
/** 지난 회의가 이보다 많으면 찾기·거르기 */
const MANY = 8

/** 회의: 직원 여럿이 한 주제로 돌아가며 발언하고, 회의록·결정·할 일을 남긴다 */
export function MeetingPage() {
  const isLoaded = useOffice((s) => s.isLoaded)
  const meetings = useOffice((s) => s.meetings)
  const staff = useOffice((s) => s.staff)
  const teams = useOffice((s) => s.teams)
  const labs = useOffice((s) => s.labs)
  const now = useNow(30_000)
  const form = useMeetingForm()

  const [tab, setTab] = useState<Tab>('now')
  const [sel, setSel] = useState<Sel | null>(null)
  const [isPhoneDetail, setIsPhoneDetail] = useState(false)
  const [outcomeId, setOutcomeId] = useState<string | null>(null)
  // PC: 왼쪽에 단체방 화면과 같은 방 목록 — 대화 묶음 탭 줄이 없어(navGroups showsTabRow) 여기서 단체방으로 돌아간다. 폰은 위 탭 줄로 오가므로 숨긴다
  const boxRef = useRef<HTMLDivElement>(null)
  const isRoomListFolded = useIsRoomListFolded(boxRef)
  const [justDone, setJustDone] = useState<JustDone | null>(null)
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState<PeriodFilter>('all')
  const [result, setResult] = useState<ResultFilter>('all')
  const [teamId, setTeamId] = useState('')
  const [limit, setLimit] = useState(PAST_STEP)

  const { wait, run } = useMemo(() => nowRows(meetings), [meetings])
  const past = useMemo(() => pastMeetings(meetings), [meetings])
  const running = meetings.find(isMeetingLive)
  const filteredPast = filterPast(past, { query, period, result, teamId, staff, now })
  const shownPast = filteredPast.slice(0, limit)
  const nowCount = new Set([...wait, ...run].map((r) => r.meeting.id)).size
  const isFiltering = query.trim() !== '' || period !== 'all' || result !== 'all' || teamId !== ''
  const isLead = (id: string) => teams.some((tm) => tm.leadId === id) || labs.some((l) => l.leadId === id)
  const staffOf = (id: string | null) => (id ? staff.find((x) => x.id === id) : undefined)

  // 방금 시작했거나 결과를 고른 회의: 스냅숏이 따라올 때까지 탭이 맞지 않아도 고른 채로 둔다
  const awaitId = useRef<string | null>(null)
  const openMeeting = (id: string, nextTab?: Tab, isAwaited = false) => {
    if (isAwaited) awaitId.current = id
    if (nextTab) setTab(nextTab)
    setSel({ kind: 'meeting', id })
    setIsPhoneDetail(true)
  }
  const openNew = () => {
    setSel({ kind: 'new' })
    setIsPhoneDetail(true)
  }

  // 끝난 회의는 앱이 결과까지 정리한다(할 일이 있으면 결재함에) — 그 회의를 열어 알린다. 앱이 못 했을 때만 결과 고르기 창
  const prevMeetings = useRef(meetings)
  useEffect(() => {
    const before = prevMeetings.current
    prevMeetings.current = meetings
    for (const m of meetings) {
      const kind = justAutoResolved(before.find((b) => b.id === m.id), m)
      if (!kind) continue
      setJustDone({ id: m.id, kind })
      openMeeting(m.id, 'past', true)
      return
    }
    const ended = meetings.find((m) => shouldOpenOutcome(before.find((b) => b.id === m.id), m))
    if (!ended) return
    setOutcomeId(ended.id)
    setTab('now')
    setSel({ kind: 'meeting', id: ended.id })
  }, [meetings])
  const outcomeMeeting = meetings.find((m) => m.id === outcomeId)

  // 새 회의가 열리면 '지금' 탭에서 그 회의를
  const runningId = running?.id
  useEffect(() => {
    if (!runningId) return
    setTab('now')
    setSel({ kind: 'meeting', id: runningId })
  }, [runningId])

  // 랩 카드의 '랩 회의'·대화방 '이 방 멤버로 회의 열기'·튜토리얼에서 넘어오면 주제·참석자를 채운 새 회의 폼을 연다.
  // 정원(회의실 크기)을 넘는 사람은 빼고 '정원 n명이라 k명은 빠졌어요' 한 줄로 알린다
  const preset = useOffice((s) => s.meetingPreset)
  const setMeetingPreset = useOffice((s) => s.setMeetingPreset)
  useEffect(() => {
    if (!preset) return
    form.setTopic(preset.topic)
    form.setPicked(preset.participantIds.slice(0, form.capacity))
    const skipped = preset.participantIds.length - form.capacity
    form.setNotice(skipped > 0 ? t('meeting.notice.presetCut', { capacity: form.capacity, skipped }) : null)
    setMeetingPreset(null)
    setSel({ kind: 'new' })
    setIsPhoneDetail(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, setMeetingPreset])

  // 튜토리얼 '할 일로 올리기' 단계: 연습 회의를 골라 둔다
  const tutorialMeetingId = useTutorialMeetingId()
  const isTodoStep = useTutorialStep() === 'b3'
  useEffect(() => {
    if (!isTodoStep || !tutorialMeetingId) return
    const m = useOffice.getState().meetings.find((x) => x.id === tutorialMeetingId)
    if (m) openMeeting(m.id, isNowMeeting(m) ? 'now' : 'past')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTodoStep, tutorialMeetingId])

  const nowFirst = wait[0]?.meeting ?? run[0]?.meeting
  const fallback: Sel = tab === 'now' ? (nowFirst ? { kind: 'meeting', id: nowFirst.id } : { kind: 'new' }) : shownPast[0] ? { kind: 'meeting', id: shownPast[0].id } : { kind: 'new' }
  const isValid = (x: Sel | null): boolean => {
    if (!x) return false
    if (x.kind === 'new') return true
    const m = meetings.find((y) => y.id === x.id)
    if (!m) return false
    if (isNowMeeting(m) === (tab === 'now')) {
      if (awaitId.current === m.id) awaitId.current = null
      return true
    }
    return awaitId.current === m.id
  }
  const cur: Sel = sel && isValid(sel) ? sel : fallback
  const curMeeting = cur.kind === 'meeting' ? meetings.find((m) => m.id === cur.id) : undefined
  useEffect(() => {
    if (isValid(sel)) return
    // 폰에서 열어 둔 회의가 다른 탭으로 옮겨 갔거나 지워졌으면 목록으로 (막 시작해 아직 안 온 회의는 기다린다)
    if (sel && !(sel.kind === 'meeting' && sel.id === awaitId.current)) setIsPhoneDetail(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(cur)])
  const isPhoneOpen = isPhoneDetail
  const back = () => setIsPhoneDetail(false)
  const switchTab = (v: Tab) => {
    setTab(v)
    setSel(null)
    setIsPhoneDetail(false)
  }

  return (
    <div ref={boxRef} className="flex h-full min-h-0">
      <div className="phone:hidden flex shrink-0 max-md:hidden md:py-4 md:pl-4 lg:pb-6 lg:pl-6">
        <ChatRoomSide current={undefined} isFolded={isRoomListFolded} />
      </div>
      <div className="min-w-0 flex-1">
        <Page
          title={t('v3meet.title')}
          description={t('v3meet.desc')}
          actions={
            <Button onClick={openNew}>
              <PlusIcon /> {t('v3meet.new')}
            </Button>
          }
        >
          {/* 처음 열 때 한 번: '회의 시작' 버튼 */}
          <FirstHint id="meeting" target="tut-meeting-start" sides={['below', 'left', 'above']} />
          {!isLoaded ? (
            <MeetingLoading />
          ) : (
            <SplitLayout
              list={
                <>
                  <Pane>
                    <PaneTabs
                      label={t('v3meet.title')}
                      value={tab}
                      onChange={switchTab}
                      options={[
                        { value: 'now', label: t('v3meet.tab.now'), n: nowCount },
                        { value: 'past', label: t('v3meet.tab.past'), n: past.length },
                      ]}
                    />
                    {tab === 'now' ? nowList() : pastList()}
                  </Pane>
                  {meetings.length === 0 && (
                    <EmptyCard
                      face={<Face staff={staff.find((s) => s.kind === 'hired' && !s.isQuick)} size={48} />}
                      title={t('v3meet.empty.title')}
                      desc={t('v3meet.empty.desc')}
                      action={
                        <Button onClick={openNew}>
                          <PlusIcon /> {t('v3meet.new')}
                        </Button>
                      }
                    />
                  )}
                </>
              }
              detail={
                cur.kind === 'new' || !curMeeting ? (
                  <MeetingForm form={form} running={running} onStarted={(m) => openMeeting(m.id, isMeetingLive(m) ? 'now' : 'past', true)} isPhoneOpen={isPhoneOpen && cur.kind === 'new'} onBack={back} />
                ) : (
                  <MeetingDetail
                    key={curMeeting.id}
                    meeting={curMeeting}
                    now={now}
                    crumbTab={t(tab === 'now' ? 'v3meet.tab.now' : 'v3meet.tab.past')}
                    justDone={justDone}
                    onChooseOutcome={() => setOutcomeId(curMeeting.id)}
                    isPhoneOpen={isPhoneOpen}
                    onBack={back}
                  />
                )
              }
              aside={<MeetingAside meeting={cur.kind === 'meeting' ? (curMeeting ?? null) : null} />}
            />
          )}
          {outcomeMeeting && (
            <MeetingOutcomeDialog
              meeting={outcomeMeeting}
              onClose={() => setOutcomeId(null)}
              onResolved={(kind) => {
                setJustDone({ id: outcomeMeeting.id, kind })
                openMeeting(outcomeMeeting.id, 'past', true)
              }}
            />
          )}
        </Page>
      </div>
    </div>
  )

  function nowRow(r: NowRow) {
    const m = r.meeting
    const chair = staffOf(meetingChairId(m.participantIds, isLead))
    const isSelected = cur.kind === 'meeting' && cur.id === m.id
    if (r.kind === 'decision') {
      const d = pendingDecision(m)
      return (
        <Row
          key={r.key}
          face={<Face staff={staffOf(d?.askedBy ?? null) ?? chair} />}
          title={m.topic}
          kind={t('v3meet.row.answer')}
          badge={<StatusBadge tone="wait">{t('v3meet.badge.decision')}</StatusBadge>}
          meta={<span>{d ? t('v3meet.row.asked', { name: d.askedByName, dur: fmtDur(now - d.ts) }) : ''}</span>}
          isSelected={isSelected}
          onClick={() => openMeeting(m.id)}
        />
      )
    }
    if (r.kind === 'live') {
      const isPaused = !!pendingDecision(m)
      const rounds = Math.min(Math.floor(m.messages.length / Math.max(m.participantIds.length, 1)) + 1, m.rounds)
      return (
        <Row
          key={r.key}
          face={<Face staff={chair} />}
          title={m.topic}
          kind={m.isPractice || m.kind === 'demo' ? undefined : t('v3meet.meta.rounds', { n: rounds })}
          badge={isPaused ? <StatusBadge tone="wait">{t('v3meet.badge.paused')}</StatusBadge> : <MeetingBadge meeting={m} />}
          meta={<span>{t('v3meet.row.live', { n: m.participantIds.length, dur: fmtDur(now - m.createdAt) })}</span>}
          isSelected={isSelected}
          onClick={() => openMeeting(m.id)}
        />
      )
    }
    const endedAt = m.createdAt + meetingSpan(m)
    return (
      <Row
        key={r.key}
        face={<Face staff={chair} />}
        title={m.topic}
        kind={r.kind === 'pick' ? t('meeting.outcome.choose') : undefined}
        badge={<MeetingBadge meeting={m} />}
        meta={<span>{t('v3meet.row.ended', { when: fmtWhen(endedAt, now) })}</span>}
        isSelected={isSelected}
        onClick={() => openMeeting(m.id)}
      />
    )
  }

  function nowList() {
    return (
      <>
        <SectionHead title={t('v3meet.sec.wait')} n={wait.length} note={t('v3meet.sec.waitNote')} />
        {wait.length ? <div className="mt-1">{wait.map(nowRow)}</div> : <PaneNote>{t('v3meet.sec.waitEmpty')}</PaneNote>}
        <SectionHead title={t('v3meet.sec.run')} n={run.length} note={t('v3meet.sec.runNote')} />
        {run.length ? <div className="mt-1">{run.map(nowRow)}</div> : <PaneNote>{t('v3meet.sec.runEmpty')}</PaneNote>}
      </>
    )
  }

  function pastList() {
    const isMany = past.length > MANY || isFiltering
    const resetLimit = () => setLimit(PAST_STEP)
    return (
      <>
        {isMany && (
          <div className="flex flex-col gap-2 px-4 pt-3 pb-1">
            <div className="relative min-w-0">
              <SearchIcon aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  resetLimit()
                }}
                placeholder={t('v3meet.search')}
                aria-label={t('v3meet.search')}
                className="h-10 pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <NativeSelect value={period} onChange={(e) => (setPeriod(e.target.value as PeriodFilter), resetLimit())} aria-label={t('v3meet.filter.period')}>
                <option value="all">{t('v3meet.filter.periodAll')}</option>
                <option value="week">{t('v3meet.filter.week')}</option>
                <option value="month">{t('v3meet.filter.month')}</option>
              </NativeSelect>
              <NativeSelect value={result} onChange={(e) => (setResult(e.target.value as ResultFilter), resetLimit())} aria-label={t('v3meet.filter.result')}>
                <option value="all">{t('v3meet.filter.resultAll')}</option>
                <option value="plan">{t('meeting.outcome.state.plan')}</option>
                <option value="artifact">{t('meeting.outcome.state.artifact')}</option>
                <option value="skipped">{t('v3meet.kind.minutesOnly')}</option>
                <option value="stopped">{t('v3meet.filter.stopped')}</option>
              </NativeSelect>
              {teams.some((tm) => tm.kind === 'hired') && (
                <NativeSelect value={teamId} onChange={(e) => (setTeamId(e.target.value), resetLimit())} aria-label={t('v3meet.filter.team')}>
                  <option value="">{t('v3meet.filter.teamAll')}</option>
                  {teams
                    .filter((tm) => tm.kind === 'hired')
                    .map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {t('v3meet.filter.teamIs', { name: tm.name })}
                      </option>
                    ))}
                </NativeSelect>
              )}
            </div>
          </div>
        )}
        <SectionHead title={t('v3meet.tab.past')} n={isFiltering ? filteredPast.length : past.length} note={t('v3meet.sec.pastNote')} />
        {past.length === 0 ? (
          <PaneNote>{t('v3meet.sec.pastEmpty')}</PaneNote>
        ) : shownPast.length === 0 ? (
          <PaneNote>{t('today.noMatch')}</PaneNote>
        ) : (
          <div className="mt-1">
            {shownPast.map((m) => {
              const chair = staffOf(meetingChairId(m.participantIds, isLead))
              const decisions = (m.decisions ?? []).length
              const todos = parseActionItems(m.summary).length
              const meta = [fmtWhen(m.createdAt, now), ...(decisions ? [t('v3meet.row.decisions', { n: decisions })] : []), ...(todos ? [t('v3meet.row.todos', { n: todos })] : [])].join(' · ')
              return (
                <Row
                  key={m.id}
                  face={<Face staff={chair} />}
                  title={m.topic}
                  kind={outcomeKind(m)}
                  badge={<MeetingBadge meeting={m} />}
                  meta={<span>{meta}</span>}
                  isSelected={cur.kind === 'meeting' && cur.id === m.id}
                  onClick={() => openMeeting(m.id)}
                />
              )
            })}
          </div>
        )}
        {filteredPast.length > shownPast.length && (
          <div className="border-t border-(--line) px-4">
            <MoreLink onClick={() => setLimit((n) => n + PAST_STEP)}>{t('v3meet.more', { n: Math.min(PAST_STEP, filteredPast.length - shownPast.length), total: filteredPast.length, shown: shownPast.length })}</MoreLink>
          </div>
        )}
      </>
    )
  }
}

/** 불러오는 중: 띠 + 탭 숫자 '–' + 목록·상세·오른쪽 뼈대 */
function MeetingLoading() {
  return (
    <div className="flex flex-col gap-4">
      <LoadingNote text={t('v3meet.loading')} />
      <SplitLayout
        list={
          <Pane>
            <PaneTabs
              label={t('v3meet.title')}
              value="now"
              onChange={() => {}}
              options={[
                { value: 'now', label: t('v3meet.tab.now'), n: '–' },
                { value: 'past', label: t('v3meet.tab.past'), n: '–' },
              ]}
            />
            <SectionHead title={t('v3meet.sec.wait')} />
            <SkRows n={2} />
            <SectionHead title={t('v3meet.sec.run')} />
            <SkRows n={1} />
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

/** 마음이 바뀌면 회의를 중간에 끝낸다 — 지금 하는 발언까지만 듣고 멈춘다 */
export function EndMeetingButtons({ meetingId, className }: { meetingId: string; className?: string }) {
  const [ending, setEnding] = useState<'wrapup' | 'discard' | null>(null)
  const end = (mode: 'wrapup' | 'discard') => {
    setEnding(mode)
    void window.office.endMeeting(meetingId, mode)
  }
  if (ending) return <p className={cn('text-muted-foreground text-xs', className)}>{ending === 'wrapup' ? t('meeting.end.endingWrapup') : t('meeting.end.endingDiscard')}</p>
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button size="sm" variant="outline" onClick={() => end('wrapup')}>
        <SquareIcon /> {t('meeting.end.wrapup')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => end('discard')}>
        {t('meeting.end.discard')}
      </Button>
    </div>
  )
}

// 결정 상태별 색 (docs/specs/meeting-decisions-design.md 1절 매핑표) — 연한 바탕·라벨. 12-06 6단계: 왼쪽 굵은 색 줄은 없애고 상태는 라벨 배지가
const DECISION_STYLE: Record<DecisionState, { box: string; label: string }> = {
  pending: { box: 'bg-status-waiting/10', label: 'text-status-waiting bg-status-waiting/20' },
  direct: { box: 'bg-status-working/10', label: 'text-status-working bg-status-working/20' },
  delegated: { box: 'bg-muted/40', label: 'text-primary bg-primary/15' },
  ended: { box: 'bg-muted/40', label: 'text-muted-foreground bg-muted' },
  unanswered: { box: 'bg-muted/40', label: 'text-muted-foreground bg-muted' },
}

/** 결정 배지 문구 — decisionView().label은 요약·회의록용 한국어라 화면은 상태로 다시 만든다 */
export function decisionLabel(view: DecisionView, meeting: Meeting) {
  switch (view.state) {
    case 'pending':
      return t('meeting.decision.label.pending')
    case 'direct':
      return t('meeting.decision.label.direct')
    case 'ended':
    case 'unanswered':
      return t('meeting.decision.label.unanswered')
    case 'delegated':
      if (view.deciderName) return t('meeting.decision.label.delegatedTo', { name: view.deciderName === CEO_NAME ? t('meeting.decision.ceo') : view.deciderName })
      if (view.isLegacy) return t('meeting.decision.label.delegatedNoRecord')
      return t(isMeetingLive(meeting) ? 'meeting.decision.label.delegatedDeciding' : 'meeting.decision.label.delegatedUndecided')
  }
}

/** 회의 중 대표(나)에게 온 결정 요청: 선택지·직접 입력·"알아서 정해". 답한 뒤엔 유형 라벨과 최종 선택을 보여 준다 */
export function DecisionBox({ meeting, decision }: { meeting: Meeting; decision: MeetingDecision }) {
  const [custom, setCustom] = useState('')
  const answer = (text: string) => void window.office.answerMeetingDecision(meeting.id, decision.id, text)
  const view = decisionView(decision, meeting)
  const isPending = view.state === 'pending'
  const style = DECISION_STYLE[view.state]
  // 위임인데 결정자를 모르면(옛 데이터·아직 못 정함) 라벨을 덜 강조한다
  const labelClass = view.state === 'delegated' && !view.deciderName ? 'text-muted-foreground bg-primary/15' : style.label
  return (
    <div className={cn('flex flex-col gap-2 rounded-lg border p-3 text-sm', style.box)}>
      <div className="flex items-center gap-2 text-xs">
        <span className="min-w-0 flex-1">
          <span className="font-semibold"><DuoIcon name="ask" size={14} className="mr-1" />{decision.askedByName}</span>
          <span className="text-muted-foreground"> {t('meeting.decision.request')}</span>
        </span>
        <Badge className={cn('border-transparent', labelClass)}>{decisionLabel(view, meeting)}</Badge>
      </div>
      {/* 답하기 전엔 전문을 보고 답하도록 펼친 채로, 답한 결정만 2줄로 접는다 */}
      <DecisionQuestion text={view.question} isCollapsible={!isPending} />
      {isPending ? (
        <>
          {decision.options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {decision.options.map((o) => (
                <Button key={o} size="sm" variant="outline" onClick={() => answer(o)}>
                  {o}
                </Button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('meeting.decision.customPlaceholder')} className="h-8 text-xs" />
            <Button size="sm" onClick={() => answer(custom)} disabled={!custom.trim()}>
              {t('meeting.decision.answer')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => answer('')}>
              {t('meeting.decision.auto')}
            </Button>
          </div>
        </>
      ) : (
        view.choice && (
          <div className="flex flex-col gap-0.5 text-xs">
            <span>→ {view.choice}</span>
            {view.reason && <span className="text-muted-foreground">{view.reason}</span>}
          </div>
        )
      )}
    </div>
  )
}

const canAnimateHeight = () => CSS.supports('interpolate-size', 'allow-keywords') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 결정 질문: 접으면 2줄(…), '더 보기/접기' 버튼으로만 펼친다. 2줄 이하면 버튼을 그리지 않는다 */
function DecisionQuestion({ text, isCollapsible }: { text: string; isCollapsible: boolean }) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  // 말줄임(…)은 접는 움직임이 끝난 뒤에 다시 건다
  const [isClamped, setIsClamped] = useState(true)
  const [hasMore, setHasMore] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !isCollapsible) return
    const measure = () => setHasMore(el.scrollHeight > parseFloat(getComputedStyle(el).lineHeight) * 2 + 1)
    measure()
    // 창 크기·폰 회전으로 폭이 바뀌면 다시 잰다
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isCollapsible, text])
  const isFolding = isCollapsible && hasMore
  const toggle = () => {
    if (!isOpen) {
      setIsClamped(false)
      setIsOpen(true)
      return
    }
    setIsOpen(false)
    if (!canAnimateHeight()) setIsClamped(true)
  }
  return (
    <>
      <div
        id={id}
        ref={ref}
        onTransitionEnd={(e) => e.propertyName === 'height' && !isOpen && setIsClamped(true)}
        className={cn(
          'font-medium break-words whitespace-pre-wrap select-text',
          isFolding && 'overflow-hidden [interpolate-size:allow-keywords] transition-[height] motion-reduce:transition-none',
          isFolding && (isOpen ? 'h-auto duration-200 ease-out' : 'h-[2lh] duration-150 ease-in'),
          isCollapsible && isClamped && 'line-clamp-2',
        )}
      >
        {text}
      </div>
      {isFolding && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={toggle}
          className="text-muted-foreground active:bg-accent h-7 self-start px-2 text-xs"
        >
          {isOpen ? t('meeting.question.collapse') : t('meeting.question.more')}
          <ChevronDownIcon className={cn('size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none', isOpen && 'rotate-180')} />
        </Button>
      )}
    </>
  )
}
