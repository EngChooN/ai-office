// 연습 구동부 — shared/tutorial.ts의 대본(상태기계)을 실제 사무실 데이터로 옮긴다.
// AI를 부르지 않는다: 연습 직원은 세션이 없고, 보고·결과·허락·회의 발언은 대본 문구로 채운다.

import { t } from '../shared/i18n/index.ts'
import type { Approval, HireInput, Lab, Meeting, ReportKind, Task, Team } from '../shared/types'
import {
  endTutorial,
  enterEffects,
  IDLE_TUTORIAL,
  onEvent,
  remainingWait,
  skipStep,
  startScenario,
  tutorialSnapshot,
  wantsApproval,
  DONE_STEP,
  type CastRole,
  type PracticeCast,
  type PracticeReport,
  type TutorialEffect,
  type TutorialInput,
  type TutorialScenario,
  type TutorialSnapshot,
  type TutorialState,
  type Transition,
} from '../shared/tutorial.ts'
import * as db from './db'

/** office가 내어 주는 손잡이 — 연습 데이터는 모두 isPractice 표시를 달고 만든다 */
export interface TutorialPort {
  hirePractice(input: HireInput): string
  createPracticeTeam(name: string): Team
  createPracticeLab(input: Omit<Lab, 'id'>): Lab
  setTeamLead(teamId: string, leadId: string): void
  staffExists(id: string): boolean
  staffName(id: string): string
  task(id: string): Task | undefined
  saveTask(task: Task): void
  /** 담당 없이 만든다 — 담당을 넣으면 office.createTask가 다시 연습으로 가로챈다 */
  createPracticeTask(input: { title: string; detail: string; teamId: string; labId: string; meetingId?: string }): Task
  /** 연습 단체방 글 (연습 표시를 달아 정리할 때 함께 지운다) — 새 글 id */
  postPracticeChat(from: string, text: string, room: string, meta: { isReport?: boolean; taskId?: string; reportKind?: ReportKind }): number
  chatExists(id: number): boolean
  /** 연습 허락을 직원 결재 목록에 바로 얹는다 — 저장·단체방 글·OS 알림·AI 효과 추정을 하지 않는다 (addApproval을 거치지 않음) */
  addPracticeApproval(staffId: string, approval: Approval): void
  /** 연습 허락을 모든 직원의 결재 목록에서 뺀다 */
  dropPracticeApproval(approvalId: string): void
  meeting(id: string): Meeting | undefined
  saveMeeting(meeting: Meeting): void
  /** 말풍선 (빈 글이면 지우고 쉬는 상태로) */
  setBubble(staffId: string, text: string): void
  addFunds(amount: number, label: string, key: string): void
  hasPracticeData(): boolean
  clearPracticeData(): void
  changed(): void
}

/** 저장하는 진행 상태 — 대본 상태 + 이번 연습에서 만든 데이터 id */
interface Saved {
  state: TutorialState
  cast: PracticeCast | null
  taskId: string | null
  meetingId: string | null
  todoIds: string[]
  /** 업무 연습: 보고가 올라가는 방 ('' = 전체 방, null = 아직) · 올린 보고 글 id (다시 켜도 두 번 올리지 않게) */
  chatRoom: string | null
  chatIds: Partial<Record<PracticeReport, number>>
  /** 지금 떠 있는 연습 허락 id — 허락 걸음에서만 있다 (persist가 맞춘다) */
  approvalId: string | null
}

const EMPTY: Saved = { state: IDLE_TUTORIAL, cast: null, taskId: null, meetingId: null, todoIds: [], chatRoom: null, chatIds: {}, approvalId: null }
/** 연습 직원 아바타 (기존 캐릭터 중 고정 3종) */
const CAST_AVATARS: Record<CastRole, number> = { lead: 5, designer: 18, dev: 13 }
/** 업무 연습의 보고는 전체 방에 올린다 (연습 카드는 업무 대화방을 열지 않는다) */
const PRACTICE_ROOM = ''

export class Tutorial {
  private saved: Saved = EMPTY
  private timer: NodeJS.Timeout | null = null

  private port: TutorialPort

  constructor(port: TutorialPort) {
    this.port = port
  }

  /**
   * 앱을 켤 때: 회의 연습은 저장된 단계를 이어 간다 (지금 단계에 들어올 때 한 일을 한 번 더 — 모두 여러 번 해도 같은 결과).
   * 업무 연습이 끝나기 전에 앱이 꺼졌으면 이어 가지 않고 연습 회사를 정리한다 — 허락은 메모리에만 있어 되살릴 수 없다
   */
  load() {
    const saved = db.loadTutorial<Saved>()
    this.saved = saved ? { ...EMPTY, ...saved, approvalId: null, state: { ...IDLE_TUTORIAL, ...saved.state } } : EMPTY
    if (this.saved.state.scenario === 'task' && this.saved.state.step !== DONE_STEP) return this.cleanup()
    // 연습 회사가 사라졌으면(다른 경로로 지움) 진행도 접는다
    if (this.saved.cast && !this.port.staffExists(this.saved.cast.leadId)) this.saved = { ...EMPTY, state: endTutorial(this.saved.state) }
    this.run(enterEffects(this.saved.state))
    this.persist(this.saved)
    this.scheduleTimer()
  }

  stop() {
    if (this.timer) clearTimeout(this.timer)
  }

  snapshot(): TutorialSnapshot {
    const { state, cast, taskId, meetingId, chatRoom } = this.saved
    return tutorialSnapshot(state, { hasPractice: this.port.hasPracticeData(), cast, taskId, meetingId, chatRoom })
  }

  /** 시나리오 시작 — 연습 회사가 없으면 만든다 (업무 연습은 리드 1명, 회의 연습은 3명) */
  start(scenario: TutorialScenario) {
    if (scenario !== 'task' && scenario !== 'meeting') return
    const cast = this.ensureCast(scenario)
    this.saved = scenario === 'task' ? { ...this.saved, cast, taskId: null, chatRoom: null, chatIds: {} } : { ...this.saved, cast, meetingId: null, todoIds: [] }
    this.apply(startScenario(this.saved.state, scenario, Date.now()))
  }

  /** 화면이 보내는 진행 입력 */
  act(input: TutorialInput) {
    const now = Date.now()
    switch (input.type) {
      case 'skipStep':
        return this.apply(skipStep(this.saved.state, now))
      case 'showNow':
        return this.apply(onEvent(this.saved.state, { type: 'timer' }, now))
      case 'createTodos':
        if (!this.saved.meetingId) return
        this.run([{ kind: 'createTodos' }])
        this.persist(this.saved)
        return this.apply(onEvent(this.saved.state, { type: 'todosCreated' }, now))
      case 'end':
        // 업무 연습은 끝 창을 닫으면 연습 카드·직원까지 정리한다. 회의 연습은 연습 회사를 남긴다 (첫 직원을 데려올 때 정리)
        if (this.saved.state.scenario === 'task') return this.cleanup()
        this.run([{ kind: 'bubbles', lines: {} }])
        return this.persist({ ...this.saved, state: endTutorial(this.saved.state) })
      default:
        return this.apply(onEvent(this.saved.state, input, now))
    }
  }

  /** office가 카드·회의를 처리하며 알려 준다. 이번 연습의 카드·회의일 때만 단계를 넘긴다 — 받아들였으면 true */
  notify(type: 'resultOpened' | 'meetingStarted', id: string): boolean {
    const tr = onEvent(this.saved.state, { type }, Date.now())
    if (!tr) return false
    if (type === 'meetingStarted') this.saved = { ...this.saved, meetingId: id }
    else if (id !== this.saved.taskId) return false
    this.apply(tr)
    return true
  }

  /**
   * 오늘의 업무에서 연습 직원에게 맡긴 일: 맡기기 걸음이면 연습 카드로 만들고(AI에게 보내지 않는다) 다음 걸음으로.
   * 맡기기 걸음이 아니면 null — office는 원래대로 카드를 만든다 (연습 직원이라 assignTask가 멈춘다)
   */
  takeTask(input: { title: string; detail: string }): Task | null {
    if (!this.saved.cast || !onEvent(this.saved.state, { type: 'taskCreated' }, Date.now())) return null
    const task = this.makeTask(input)
    if (!task) return null
    this.apply(onEvent(this.saved.state, { type: 'taskCreated' }, Date.now()))
    return this.port.task(task.id) ?? task
  }

  /**
   * 알림 줄·처리 대기·트레이·폰의 허락 처리: 연습 허락이면 받아들인다 (결재 기록·로그·단체방 정리 없이). 연습 허락이 아니면 false.
   * [반려]는 넘어가지 않는다 — 화면이 '연습에서는 [허용]만' 안내를 띄운다
   */
  takeApproval(approvalId: string, allow: boolean): boolean {
    if (!this.saved.approvalId || approvalId !== this.saved.approvalId) return false
    if (allow) this.apply(onEvent(this.saved.state, { type: 'approved' }, Date.now()))
    return true
  }

  /** 연습 회사 정리 — 연습 표시가 붙은 랩·팀·직원·카드·회의를 모두 지운다 (해 본 시나리오 기록은 남긴다) */
  cleanup() {
    if (this.timer) clearTimeout(this.timer)
    // 허락은 연습 직원과 함께 지워지지만, 직원 정리 방식이 바뀌어도 남지 않게 먼저 뺀다
    if (this.saved.approvalId) this.port.dropPracticeApproval(this.saved.approvalId)
    this.port.clearPracticeData()
    this.persist({ ...EMPTY, state: endTutorial(this.saved.state) })
  }

  // ── 내부 ──────────────────────────────────────────────

  private apply(tr: Transition | null) {
    if (!tr) return
    this.saved = { ...this.saved, state: tr.state }
    // 효과가 만든 카드·회의 id까지 함께 저장한다
    this.run(tr.effects)
    this.persist(this.saved)
    this.scheduleTimer()
  }

  /** 저장 — 연습 허락을 지금 단계에 맞추는 유일한 곳이다 (허락 걸음이면 얹고, 아니면 뺀다) */
  private persist(next: Saved) {
    this.saved = this.syncApproval(next)
    db.saveTutorial({ ...this.saved, approvalId: null })
    this.port.changed()
  }

  private syncApproval(next: Saved): Saved {
    const lead = next.cast?.leadId
    const want = Boolean(lead && this.port.staffExists(lead) && wantsApproval(next.state))
    if (want && !next.approvalId) {
      const approvalId = crypto.randomUUID()
      this.port.addPracticeApproval(lead!, practiceApproval(approvalId, lead!, Date.now(), next.taskId))
      return { ...next, approvalId }
    }
    if (!want && next.approvalId) {
      this.port.dropPracticeApproval(next.approvalId)
      return { ...next, approvalId: null }
    }
    return next
  }

  /** 대기 단계면 남은 시간 뒤에 저절로 넘긴다 (앱을 꺼 둔 사이 지났으면 바로) */
  private scheduleTimer() {
    if (this.timer) clearTimeout(this.timer)
    const wait = remainingWait(this.saved.state, Date.now())
    if (wait === null) return
    this.timer = setTimeout(() => this.apply(onEvent(this.saved.state, { type: 'timer' }, Date.now())), wait)
  }

  /** 연습 회사 — 업무 연습은 리드 1명만. 회의 연습인데 리드만 있으면(업무 연습 도중) 정리하고 3명으로 새로 만든다 */
  private ensureCast(scenario: TutorialScenario): PracticeCast {
    const cast = this.saved.cast
    const isFull = Boolean(cast?.designerId && cast.devId)
    if (cast && this.port.staffExists(cast.leadId) && (scenario === 'task' || isFull)) return cast
    if (cast) {
      this.port.clearPracticeData()
      this.saved = { ...this.saved, cast: null, taskId: null, meetingId: null, todoIds: [], chatRoom: null, chatIds: {} }
    }
    const team = this.port.createPracticeTeam(t('tutorial.cast.team'))
    const hire = (role: CastRole, nameKey: Parameters<typeof t>[0], roleKey: Parameters<typeof t>[0]) =>
      this.port.hirePractice({ name: t(nameKey), role: t(roleKey), avatar: CAST_AVATARS[role], model: 'haiku', cwd: '', systemPrompt: '', approvalMode: 'ask', teamId: team.id })
    const leadId = hire('lead', 'tutorial.cast.lead', 'tutorial.cast.leadRole')
    const designerId = scenario === 'meeting' ? hire('designer', 'tutorial.cast.designer', 'tutorial.cast.designerRole') : null
    const devId = scenario === 'meeting' ? hire('dev', 'tutorial.cast.dev', 'tutorial.cast.devRole') : null
    this.port.setTeamLead(team.id, leadId)
    const memberIds = [leadId, designerId, devId].filter((id): id is string => Boolean(id))
    const lab = this.port.createPracticeLab({ name: t('tutorial.cast.lab'), color: team.color, goal: t('tutorial.cast.labGoal'), cwd: null, leadId, memberIds, isPractice: true })
    return { labId: lab.id, teamId: team.id, leadId, designerId, devId }
  }

  /** 이번 연습 카드 — 없으면 만들어 리드에게 맡긴 채(진행 중) 둔다. 맡기기 걸음을 건너뛰면 예시 제목으로 */
  private makeTask(input?: { title: string; detail: string }): Task | null {
    const cast = this.saved.cast
    if (!cast) return null
    const found = this.saved.taskId ? this.port.task(this.saved.taskId) : undefined
    if (found) return found
    const made = this.port.createPracticeTask({
      title: input?.title.trim() || t('tutorial.task.card.title'),
      detail: input?.detail.trim() || t('tutorial.task.card.detail'),
      teamId: cast.teamId,
      labId: cast.labId,
    })
    const task: Task = { ...made, assigneeId: cast.leadId, status: 'doing', updatedAt: Date.now() }
    this.port.saveTask(task)
    this.saved = { ...this.saved, taskId: task.id, chatRoom: PRACTICE_ROOM }
    return task
  }

  /**
   * 연습 직원의 보고 — 이미 올렸으면(다시 켬·건너뜀) 그대로. 착수·중간 보고는 카드와 잇지 않는다:
   * 카드와 이으면 업무 대화방에만 보이는데 연습 카드는 업무 대화방을 열지 않는다. 완료 보고만 카드와 이어 [결과 보기]를 단다
   */
  private postReport(report: PracticeReport, cast: PracticeCast) {
    const posted = this.saved.chatIds[report]
    if (posted !== undefined && this.port.chatExists(posted)) return
    const task = this.makeTask()
    if (!task) return
    const room = this.saved.chatRoom ?? PRACTICE_ROOM
    const id =
      report === 'final'
        ? this.port.postPracticeChat(cast.leadId, practiceResult(), room, { isReport: true, taskId: task.id, reportKind: 'final' })
        : this.port.postPracticeChat(cast.leadId, t(report === 'start' ? 'tutorial.task.report.start' : 'tutorial.task.report.step'), room, { isReport: true, reportKind: report })
    this.saved = { ...this.saved, chatIds: { ...this.saved.chatIds, [report]: id } }
  }

  private run(effects: TutorialEffect[]) {
    for (const effect of effects) this.runOne(effect)
  }

  private runOne(effect: TutorialEffect) {
    const cast = this.saved.cast
    if (!cast) return
    const now = Date.now()
    switch (effect.kind) {
      case 'makeTask':
        this.makeTask()
        return
      case 'report':
        this.postReport(effect.report, cast)
        return
      case 'work': {
        const task = this.makeTask()
        if (!task) return
        if (effect.phase === 'start') {
          if (task.status !== 'doing') this.port.saveTask({ ...task, status: 'doing', updatedAt: now })
        } else if (task.status !== 'review' && task.status !== 'done') this.port.saveTask({ ...task, status: 'review', result: practiceResult(), updatedAt: now })
        return
      }
      case 'startMeeting':
        this.ensureMeeting(cast, now)
        return
      case 'talk': {
        const meeting = this.ensureMeeting(cast, now)
        const lines = this.meetingLines(cast).slice(0, effect.count)
        this.port.saveMeeting({ ...meeting, status: 'running', messages: lines.map((l, i) => ({ ...l, ts: meeting.createdAt + (i + 1) * 1000 })) })
        return
      }
      case 'wrapMeeting': {
        const meeting = this.ensureMeeting(cast, now)
        const decisions = [t('tutorial.meeting.decision1'), t('tutorial.meeting.decision2')]
        const summary = [t('tutorial.meeting.wrap.bubble'), `${t('tutorial.label.decisions')}:`, ...decisions.map((d) => `- ${d}`)].join('\n')
        const lines = this.meetingLines(cast)
        this.port.saveMeeting({ ...meeting, status: 'done', summary, messages: lines.map((l, i) => ({ ...l, ts: meeting.createdAt + (i + 1) * 1000 })) })
        return
      }
      case 'createTodos': {
        if (!this.saved.meetingId || this.saved.todoIds.some((id) => this.port.task(id))) return
        const todos = [
          { title: t('tutorial.meeting.todo1'), detail: t('tutorial.meeting.decision1') },
          { title: t('tutorial.meeting.todo2'), detail: t('tutorial.meeting.decision2') },
        ]
        const todoIds = todos.map((todo) => this.port.createPracticeTask({ ...todo, teamId: cast.teamId, labId: cast.labId, meetingId: this.saved.meetingId! }).id)
        this.saved = { ...this.saved, todoIds }
        return
      }
      case 'bubbles':
        for (const role of ['lead', 'designer', 'dev'] as const) {
          const id = cast[`${role}Id`]
          const key = effect.lines[role]
          if (id) this.port.setBubble(id, key ? t(key) : '')
        }
        return
      case 'complete':
        if (effect.amount > 0) this.port.addFunds(effect.amount, t('tutorial.reward.label', { name: t(effect.scenario === 'task' ? 'tutorial.picker.task' : 'tutorial.picker.meeting') }), `tutorial:${effect.scenario}`)
        return
    }
  }

  private ensureMeeting(cast: PracticeCast, now: number): Meeting {
    const found = this.saved.meetingId ? this.port.meeting(this.saved.meetingId) : undefined
    if (found) return found
    const meeting: Meeting = {
      id: crypto.randomUUID(),
      topic: t('tutorial.meeting.topic'),
      participantIds: [cast.leadId, cast.designerId, cast.devId].filter((id): id is string => Boolean(id)),
      rounds: 1,
      status: 'running',
      messages: [],
      summary: '',
      createdAt: now,
      isPractice: true,
    }
    this.port.saveMeeting(meeting)
    this.saved = { ...this.saved, meetingId: meeting.id }
    return meeting
  }

  private meetingLines(cast: PracticeCast) {
    const line = (staffId: string | null, key: Parameters<typeof t>[0]) => (staffId ? [{ staffId, name: this.port.staffName(staffId), text: t(key) }] : [])
    return [...line(cast.leadId, 'tutorial.meeting.say.lead'), ...line(cast.designerId, 'tutorial.meeting.say.designer'), ...line(cast.devId, 'tutorial.meeting.say.dev')]
  }
}

/**
 * 연습 허락 — 위험 없는 일(파일·외부·돈 모두 없음)이라 알림 줄에 [허용]이 뜬다 (impact가 없으면 위험으로 보고 [허용]을 숨긴다, shared/island.ts).
 * effectI18n·alwaysRule은 넣지 않는다 (AI 효과 추정·'항상 허용'을 부르지 않는다)
 */
export function practiceApproval(id: string, staffId: string, now: number, taskId: string | null): Approval {
  return {
    id,
    staffId,
    toolName: t('tutorial.task.approval.tool'),
    summary: t('tutorial.task.approval.summary'),
    impact: { files: 'none', external: 'none', money: 'none' },
    createdAt: now,
    ...(taskId ? { taskId } : {}),
  }
}

function practiceResult() {
  return [
    `## ${t('tutorial.task.result.title')}`,
    t('tutorial.task.result.summary'),
    '',
    // 결과 세 줄(휴무 안내문)은 한 줄씩 — 시안 7번 연습 결과
    ...t('tutorial.task.result.changes').split('\n'),
    '',
    `_${t('tutorial.task.result.note')}_`,
  ].join('\n')
}
