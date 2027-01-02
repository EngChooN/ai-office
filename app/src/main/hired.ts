import path from 'node:path'
import type { AiProvider, Approval, ApprovalWaitReason, Attachment, CheckRound, ReportStyle, Staff, StaffCapture, StaffFault, StaffQuestion, TaskPace } from '../shared/types'
import { faultInfoOf } from '../shared/faultTriage.ts'
import { findRiskyCommand, isBashPolicyMark, isReadOnlyCommand, READ_ONLY_BASH, RISKY_BASH } from '../shared/bashPolicy'
import { autoWaitReason, deletesFiles, isEditTool } from '../shared/autoApprove'
import { toQuestions } from './external'
import { isRefDocRead } from '../shared/refDocs'
import { ruleDraftFor } from '../shared/approvalRules'
import { effectOf } from '../shared/approvalEffect'
import { maskPasswordInput, sendTextOf } from '../shared/approvalEffectUi'
import { approvalDetailOf } from '../shared/approvalDetail.ts'
import { approvalImpactOf } from '../shared/approvalImpact'
import { t, tk, type I18nArg } from '../shared/i18n/index.ts'
import { reportStyleRule } from '../shared/reportStyle'
import os from 'node:os'
import { insertUsage, saveSessionId } from './db'
import { findCodexRollout, readCodexTail } from './ai/codexSession'
import { findSessionFile, handoffText, readSessionTail, rotateLimits } from './sessionRotate'
import { BROWSER_AUTO_TOOL, BROWSER_EQUIPMENT, BROWSER_TOOL_PREFIX, browserAutoVerdict, browserVerdict, clearsBrowserModal, isBrowserLook, isModalBlock, isSecretBrowserInput, needsFreshLook } from '../shared/browserTools.ts'
import { COMPUTER_EQUIPMENT, COMPUTER_TOOL_PREFIX, computerSummary, computerSummaryI18n, computerVerdict, toolDisplayName } from '../shared/computerTools.ts'
import { parseSlash, type RawCommand } from '../shared/slashCommands.ts'
import { browserOutputDir } from './browser'
import type { Glance } from './browserLive/live.ts'
import type { Wait } from './browserLive/roomTurn.ts'
import { computerPermissionNotice } from './computer'
import { isNetworkError } from '../shared/networkError.ts'
import { helperToolName, isHelperBarredTool, isHelpersOn } from '../shared/helpers.ts'
import { BigWorkWatch, checkerModelNote, withCheckerBrief } from '../shared/bigWork.ts'
import { RunWatch } from '../shared/runWatch.ts'
import { CheckWatch } from '../shared/checks.ts'
import { STEPS_TOOL } from '../shared/workSteps.ts'
import { countsAsStaff } from '../shared/quickChat.ts'
import { lightCodexModel } from './ai/codexPricing'
import { createRuntime, modelIdFor, type AgentRuntime, type RateLimitInfo, type RuntimeEvent, type RuntimeMcpServer, type ToolDecision } from './ai'
import type { RuntimeTuning } from './ai/types'
import { isPreamble } from './ai/codexEvents'

const ACTIVITY_MAX = 80
/** 인수인계 글이 차지하는 토큰 (직전 보고 상한 4000자 안팎) */
const HANDOFF_TOKENS = 2_000
/** 한 번 지시에 모델을 부르는 평균 횟수 — 아낀 양은 "문맥 × 이 횟수"로 보수적으로 추정한다 */
const SAVED_CALLS_PER_TURN = 5
/** 시스템 프롬프트에 덧붙이는 글 전체·직원 지침 길이 상한 (글자) */
const PROMPT_MAX = 16_000
const PERSONA_MAX = 4000
/** 같은 화면 보기 요청인지 가리는 글: 도구 이름 + 넣은 값 (칸 순서는 상관없이) */
const lookKey = (tool: string, input: unknown) => `${tool} ${JSON.stringify(Object.entries((input ?? {}) as object).sort(([a], [b]) => (a < b ? -1 : 1)))}`
const capPrompt = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}\n…` : text)

/** 간단한 업무로 보는 업무 카드: 짧고, 분류·요약·번역 말이 있고, 만들기·고치기 말이 없다. '정리·취합·집계'는 숫자 계산이나 판단이 들어가는 일이 많아 뺐다 (12-30) */
const LIGHT_WORDS = /분류|요약|번역|classif|summar|translat|分類|要約|分类|摘要/i
const HEAVY_WORDS = /구현|수정|개발|코드|버그|리뷰|테스트|설계|디버|리팩|implement|refactor|debug|\bfix\b|\bcode\b|\bbuild\b|review|test|design|実装|修正|开发|修复/i
const LIGHT_TEXT_MAX = 800
/** 묻는 말에 답하는 법은 지시문 맨 끝에 붙인다 — 앞의 보고·자율 문단에 덮이지 않고, 길이 한도(PROMPT_MAX)에 잘리지도 않게 한도 밖에 둔다 */
export function withAnswerGuide(staff: Staff, prompt: string) {
  if (!countsAsStaff(staff)) return prompt
  const guide = staff.provider === 'codex' ? `${t('staff.answerGuide')} ${t('staff.answerGuide.length')}` : t('staff.answerGuide')
  return `${prompt}\n${guide}`
}

export function isLightTask(text: string) {
  const mark = `[${t('staff.msg.boardMark')}]`
  return text.startsWith(mark) && text.length <= LIGHT_TEXT_MAX && LIGHT_WORDS.test(text) && !HEAVY_WORDS.test(text)
}
export interface HiredHooks {
  /** 새 대화로 넘길 때 함께 적을 대표의 최근 말 (없으면 빈 배열) */
  ownerWords?(staffId: string, instruction: string, sendId: string): string[]
  update(staffId: string, patch: Partial<Staff>): void
  log(staffId: string, type: 'reply' | 'tool' | 'result' | 'error' | 'status', text: Exclude<I18nArg, number>): void
  requestApproval(approval: Approval): void
  /**
   * 자동결재(대표 부재 중): 결재함에 올리기 전에 대표 대신 판정한다. null이면 평소처럼 결재함.
   * 질문이면 answers(질문 → 답)를 채워 돌려준다. deny가 있으면 결재함에 올리지 않고 그 사유로 거부한다 (자율 진행의 위험 작업)
   */
  autoDecide(staffId: string, toolName: string, input: Record<string, unknown>, summary: string, questions?: StaffQuestion[]): Promise<{ answers?: Record<string, string>; deny?: string }> | null
  /** 직원이 파일을 고치려 한다고 기록 (결재 방식과 상관없이 — 나중에 그 파일을 실행하는 명령을 걸러내려고) */
  noteWrite(staffId: string, toolName: string, input: Record<string, unknown>): void
  /** 복원 결재를 승인해 다시 실행하는 도구면 한 번만 결재 없이 통과 (같은 직원·도구·요약) */
  takeOneShotAllow(staffId: string, toolName: string, summary: string): boolean
  /** 서비스 연결의 '보내기 전에 항상 물어보기' 도구인가 — 맞으면 자동 허용·자동 결재 없이 늘 결재함으로 */
  mustAskTool?(staffId: string, toolName: string): boolean
  /** 서비스 연결 도구인데 이 직원이 쓸 수 있는 범위 밖인가 — 도구를 부르는 순간마다 다시 본다 (범위를 줄여도 열린 세션에서 바로 막힌다) */
  serviceToolBlocked?(staffId: string, toolName: string): boolean
  /** 자동결재가 대표를 기다리게 한 이유 (이번 결재 카드에 붙인다) */
  /** 일하는 중에 대표가 한 말 (지금 턴에 끼워 넣을 글). 없으면 null */
  takeAside?(staffId: string): string | null
  /** 끼워 넣지 못했다 — 다시 기다리게 */
  asideMissed?(staffId: string): void
  takeWaitReason(staffId: string): ApprovalWaitReason | undefined
  /** 지금 자율 진행 중인가 (위험 명령 금지를 강제로 켠다) */
  isAutonomous(staffId: string): boolean
  /** 지금 '완전 자율'이 켜져 있는가 — 켜져 있으면 위험 명령·실행 위험 경로 막기도 푼다 */
  isFullAutonomy(): boolean
  /** Claude 구독 사용률 알림 (값이 바뀔 때만 온다) */
  rateLimit(info: RateLimitInfo, provider: AiProvider): void
  /** 세션이 결재 요청을 거둬들임 (취소·세션 재시작) */
  cancelApproval(approvalId: string): void
  /**
   * backgroundTasks: 턴이 끝날 때 세션에 아직 돌고 있는 백그라운드 작업 설명 (끝나도 직원을 다시 깨우지 않으니 점검용).
   * pending: 일하는 중에 받아 아직 답하지 않은 지시 수 (다음 결과로 이어서 답한다)
   */
  finished(staffId: string, summary: string, backgroundTasks: string[], pending: number, isError?: boolean): void
  /** 손이 빈 직원이 새 지시를 받아 일을 시작함 (작업 전 상태를 기록하는 시점) */
  workStarted(staffId: string): void
  /** 일을 시작하는 도구(파일 수정·바꾸는 명령·계획·맡기기)를 쓰기 직전 */
  workTool?(staffId: string): void
  /** 직원이 파일 수정 도구로 건드린 파일 경로 (같은 폴더를 쓰는 다른 직원의 변경과 가르는 용도) */
  touched(staffId: string, filePath: string): void
  /** 한 턴에 쓴 토큰·비용 (업무 카드별 비용에 더한다) */
  usage(staffId: string, delta: { cost: number; tokensIn: number; tokensOut: number }): void
  /** 앱 구조로 아낀 토큰(추정)을 급여 명세서용으로 기록 */
  saved(staffId: string, tokens: number): void
  /** 직원이 업무 단계 목록을 쓰거나 고침 (Claude TodoWrite 입력 또는 Codex 계획 알림 원문) */
  steps?(staffId: string, input: unknown): void
  /** 확인 회차가 바뀜 (새 일을 시작하면 빈 배열) */
  checks?(staffId: string, rounds: CheckRound[]): void
  /** 지금 하는 업무에 대표가 고른 방식 */
  paceOf?(staffId: string): TaskPace | undefined
  /** 대표가 하던 일을 멈춤 (보고 없이 끝남). isCanceled = 일 전체가 아니라 보낸 말 하나를 취소해 손이 빔 */
  stopped(staffId: string, isCanceled?: boolean): void
  /** 실행 중 예외로 멈춤 (보고 없이 끝남 — 받은 일 정리·대화방 알림) */
  /** pending: 오류 때 버린 줄 선 지시 수 (아직 엔진에 전하지 않은 몫) */
  failed(staffId: string, error: string, pending?: number): void
  /** 사무실 MCP 도구(팀 조회·위임·보드). 직원마다 같은 서버를 붙이고 권한은 도구 안에서 판단한다 */
  officeTools(staffId: string): RuntimeMcpServer
  /** 공용 로그인을 다른 곳에서 써서 브라우저 도구를 못 붙였으면 직원에게 줄 안내 */
  browserBlockedNote?(staffId: string): string | null
  /** 한가해졌을 때 공용 브라우저 락을 쥐었거나 막혀 있던 직원이면 놓고 true — 세션을 닫아 크롬을 끝내고 다음 지시 때 다시 연다 */
  releaseBrowser?(staffId: string): boolean
  /** 대표가 조작하는 동안, 또는 방 브라우저에서 다른 직원 차례인 동안 기다린다 */
  waitBrowserTurn?(staffId: string, signal: AbortSignal): Promise<Wait>
  /** 이 직원의 브라우저 도구가 waitBrowserTurn을 거쳐야 하나. staffId가 없으면 대표가 어느 브라우저든 직접 조작하는 중인가 */
  isBrowserHeld?(staffId?: string): boolean
  /** 이 직원이 지금 화면을 보기 시작했다 */
  browserGlance?(staffId: string): Glance | null
  /** 직원이 쓰고 있는 답 글 (글자가 나오는 대로, 몰아서). 빈 글 = 다 썼거나 멈춤 */
  draft?(staffId: string, text: string): void
  /** 세션 시작 시 덧붙이는 팀 맥락 */
  context(staffId: string): string
  /** 설정 '우리 회사' — 새 대화 맨 앞에 붙는 글 (비어 있으면 '') */
  companyContext?(): string
  /** 세션 시작 시 정하는 참고 문서: 프롬프트 안내와 결재 없이 읽을 경로 (둘이 어긋나지 않게 한 번에 받는다) */
  refDocs(staffId: string): { prompt: string; paths: string[] }
  /** 지급된 MCP 서버 설정 (장비) */
  /** 설정의 '직원이 내 화면 찍을 때' — 모든 직원에게 똑같다 */
  staffCapture(): StaffCapture
  /** 설정의 '보고 말투' (없으면 쉬운 말) */
  reportStyle?(): ReportStyle | undefined
  /** 지금 턴이 대표의 말(대화방·직원 창)에서 시작했는가 — 그런 턴의 GPT 예고 줄은 일을 시작할 때까지 붙잡는다 */
  isTalkTurn?(id: string): boolean
  /** 마지막으로 확인한 GPT(Codex) 모델 목록·기본 모델 — 쉬운 일을 가벼운 모델로 돌릴 때 */
  codexModels?(): { models: string[]; defaultModel: string } | null
  equippedMcp(staffId: string): Record<string, RuntimeMcpServer>
  /** 세션이 알려 준 /명령어 목록 (세션을 열 때·목록이 바뀔 때·미리 불러올 때). terminalOnly = 터미널 화면 전용 명령 이름 */
  commands(staffId: string, raw: RawCommand[], terminalOnly: string[]): void
}

/** 지시를 보낸 뒤 엔진에서 첫 이벤트가 이만큼 안 오면 멈춘 것으로 본다 / 끼어들기(interrupt) 응답을 이만큼 기다린 뒤 강제로 끊는다 (시험에서 줄여 쓴다) */
export const stallTiming = { firstResponseMs: 5 * 60_000, interruptMs: 10_000, /** 보낸 말 회수 답을 기다렸다가 화면에 '확인 중'으로 알리기까지 */ cancelAnswerMs: 3000 }

/** 쓰고 있는 답 글을 화면에 보내는 간격 — 글자마다 보내지 않고 이만큼 모아 보낸다 */
export const DRAFT_FLUSH_MS = 80

/** 직원 설정 → 엔진의 생각 깊이·빠른 모드 */
export const tuningOf = (s: Pick<Staff, 'effort' | 'fast'>): RuntimeTuning => ({ ...(s.effort ? { effort: s.effort } : {}), fast: s.fast === true })

const OFFICE_TOOL_PREFIX = 'mcp__office__'
const CAPTURE_TOOL = `${OFFICE_TOOL_PREFIX}capture_screen`
const QUESTION_TOOL = 'AskUserQuestion'
/** GPT 직원이 묻는 사무실 도구 (Claude의 AskUserQuestion 자리) — 결재·기록은 AskUserQuestion과 같게 남긴다 */
export const ASK_USER_TOOL = 'ask_user'
/** 직원에게 알려 줄 묻기 도구 이름 */
export const askToolOf = (provider: Staff['provider'] | undefined) => (provider === 'codex' ? `${OFFICE_TOOL_PREFIX}${ASK_USER_TOOL}` : QUESTION_TOOL)

/** 묻는 말에 답하느라 읽는 것이 아니라 일을 시작한 도구인가: 파일 수정·바꾸는 명령·계획·맡기기 */
const WORK_OFFICE_TOOLS = ['propose_plan', 'delegate', 'request_help', ASK_USER_TOOL].map((n) => `${OFFICE_TOOL_PREFIX}${n}`)
const isWorkStart = (toolName: string, command: unknown) =>
  isEditTool(toolName) || (typeof command === 'string' && !isReadOnlyCommand(command)) || WORK_OFFICE_TOOLS.includes(toolName) || toolName === QUESTION_TOOL

/** 끊고 이어 보낼 지시. id가 있으면 그 번호로 나중에 회수할 수 있다 */
type FollowUp = { text: string; attachments: Attachment[]; id?: string }

/** 직원 1명 = 세션(AgentRuntime) 1개. 지시가 오면 세션에 넘기고, 결재는 canUseTool에서 대기한다 */
class Worker {
  private rt: AgentRuntime
  private pending = new Map<string, (r: ToolDecision) => void>()
  /** 답을 기다리는 질문 도구의 원래 입력 */
  private questionInputs = new Map<string, Record<string, unknown>>()
  /** 지시를 받아 결과가 나오기 전까지 — 이때 세션을 닫으면 하던 일이 끊긴다 */
  private isRunning = false
  /** 일하는 중에 장비·지침·폴더가 바뀌면 끝난 뒤에 적용한다 */
  private pendingRestart: 'restart' | 'reset' | null = null
  /** 중단을 요청한 뒤 끊긴 결과를 기다리는 중 — resume이면 끊고 바로 새 지시를 이어 받는다 (끼어들기), cancel이면 줄 선 지시가 있을 때만 이어 가고 없으면 쉰다 (보낸 말 취소) */
  private stopping: 'stop' | 'resume' | 'cancel' | null = null
  /** 끊기 응답을 기다리느라 아직 엔진에 넘기지 않은 끼어든 지시 번호 — 그 전에 취소하면 빼서 보내지 않는다 */
  private followUps = new Set<string>()
  /** 끊기 요청마다 올린다 — 마지막 요청만 세션을 강제로 닫고, 세션을 닫은 경로도 올려서 늦은 요청이 새 세션을 다시 닫지 않게 한다 */
  private interruptSeq = 0
  private baseline: { cost: number; tokensIn: number; tokensOut: number }
  /** 직전에 모델을 부를 때 보낸 문맥 크기 (null: 아직 모름 — 앱을 켠 뒤 첫 지시 때 기록 끝부분에서 읽는다) */
  private contextTokens: number | null = null
  /** 지금 세션이 쓰는 모델 (간단한 업무 카드는 직원 모델 대신 가벼운 모델) */
  private modelNow: Staff['model']
  /** 새 대화로 넘길 때 인수인계로 붙일 직전 보고 */
  private lastReport = ''
  /** 보낸 /명령 이름 (결과가 올 때까지) — /compact처럼 모델이 돌지 않는 명령도 끝난 보고로 친다 */
  private slashPending: string | null = null
  /** 방금 턴이 실패 결과로 끝났다 — Claude가 세션을 닫으며 같은 실패를 예외로 다시 던지면 다음 일의 실패로 치지 않는다 */
  private isErrorEchoExpected = false
  /** 세션 init이 알려 준 터미널 화면 전용 명령 */
  private terminalOnly: string[] = []
  /** 세션에서 돌고 있는 백그라운드 작업 (SDK background_tasks_changed — 받을 때마다 통째로 바꾼다) */
  private backgroundTasks: string[] = []
  /** 정상으로 끝난 턴 뒤에만 남은 백그라운드 작업을 기다림으로 보인다 — 멈춤·오류 뒤에는 보이지 않는다 */
  private isBackgroundShown = false
  /** 화면에 알린 기다리는 백그라운드 작업 수 (Staff.backgroundWaiting) */
  private shownBackground = 0
  /** 지시를 보낸 뒤 첫 이벤트를 기다리는 감시 (이벤트가 하나라도 오면 풀린다) */
  private firstResponseTimer: ReturnType<typeof setTimeout> | null = null
  /** 쓰고 있는 답 글 (다 쓰면 기록으로 남기고 비운다) */
  private draft = ''
  private draftTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private staff: Staff,
    private hooks: HiredHooks,
    makeRuntime: typeof createRuntime,
  ) {
    // 이어받는 세션의 첫 result는 이전 누적을 포함하므로, 이미 기록한 값부터 차감한다
    this.baseline = { cost: staff.costUsd, tokensIn: staff.tokensIn, tokensOut: staff.tokensOut }
    this.modelNow = staff.model
    this.rt = makeRuntime(staff.provider, (e) => this.handle(e))
  }

  private modelId(m: Staff['model']) {
    return modelIdFor(this.staff.provider, m)
  }

  private pickModel(text: string): Staff['model'] {
    const s = this.staff
    if (s.equipment.lightModelOff || !isLightTask(text)) return s.model
    // 가벼운 일 → Claude는 Haiku, GPT는 모델 목록에서 단가가 가장 싼 모델 (지금 모델보다 쌀 때만)
    if (s.provider !== 'codex') return s.model === 'haiku' ? s.model : 'haiku'
    const codex = this.hooks.codexModels?.()
    return (codex && lightCodexModel(codex.models, s.model === 'default' ? codex.defaultModel || undefined : s.model)) ?? s.model
  }

  /** fresh: 업무 카드를 새로 받는 지시 — 이전 대화가 길지 않아도 새 대화로 시작하고 직전 보고만 넘긴다 */
  send(text: string, attachments: Attachment[] = [], fresh = false, sendId: string = crypto.randomUUID()) {
    const slash = parseSlash(text)
    if (slash && !this.isRunning) this.slashPending = slash.name
    // 손이 빈 상태에서 받은 새 지시만 — 일하는 중 끼어든 말은 같은 대화에 이어야 한다. /명령은 앞에 인수인계를 붙이면 명령이 깨지므로 넘기지 않는다
    // 모델 판정은 인수인계를 붙이기 전 원문 지시로 한다 (붙인 뒤엔 길이·단어 규칙이 깨진다)
    const light = !this.isRunning && !slash ? this.pickModel(text) : this.modelNow
    if (!this.isRunning && !slash) text = this.rotateIfLong(text, fresh, sendId)
    if (light !== this.modelNow) {
      this.modelNow = light
      this.rt.setModel(this.modelId(light))
    }
    if (!this.isRunning && !slash) this.hooks.workStarted(this.staff.id)
    if (!this.isRunning && this.checks.reset()) this.tellChecks([])
    const wasRunning = this.isRunning
    this.rt.send(text, attachments, sendId)
    if (!this.rt.isOpen) this.start()
    this.isRunning = true
    if (!wasRunning) this.watchFirstResponse()
    this.syncBackground()
    this.hooks.update(this.staff.id, { status: 'working', activity: '지시 확인 중', fault: undefined })
  }

  /**
   * 턴은 끝났지만(손은 빔) 세션에 백그라운드 작업(도우미·Bash·Monitor)이 남아 있으면 그 수를 화면에 알린다.
   * 상태는 idle 그대로라 새 지시·업무 배정·대기 메시지는 막지 않고, 화면만 '일하는 중'으로 그린다 (shared/delegation.ts isAwaitingTeam)
   */
  private syncBackground(force = false) {
    const n = !this.isRunning && this.isBackgroundShown ? this.backgroundTasks.length : 0
    if (n === this.shownBackground && !force) return
    const had = this.shownBackground
    this.shownBackground = n
    if (n) this.hooks.update(this.staff.id, { backgroundWaiting: n, activity: t('staff.backgroundWaiting', { n }) })
    else this.hooks.update(this.staff.id, had && !this.isRunning ? { backgroundWaiting: 0, activity: '' } : { backgroundWaiting: 0 })
  }

  /** 멈춤·오류로 끝나면 남은 백그라운드 작업이 있어도 기다림으로 보이지 않는다 (뒤이어 상태·활동을 덮어쓴다) */
  private hideBackground() {
    this.isBackgroundShown = false
    this.syncBackground()
  }

  private clearFirstResponseTimer() {
    if (this.firstResponseTimer) clearTimeout(this.firstResponseTimer)
    this.firstResponseTimer = null
  }

  /** 엔진이 지시에 첫 반응(이벤트)도 안 하면 '지시 확인 중'에 영영 멈추므로, 일정 시간 뒤 오류로 바꾸고 엔진을 끊는다 */
  private watchFirstResponse() {
    this.clearFirstResponseTimer()
    this.firstResponseTimer = setTimeout(() => {
      this.firstResponseTimer = null
      if (!this.isRunning) return
      this.abandonSession(t('staff.err.noResponse', { min: Math.max(1, Math.round(stallTiming.firstResponseMs / 60_000)) }))
    }, stallTiming.firstResponseMs)
    this.firstResponseTimer.unref?.()
  }

  /** 응답 없는 엔진을 강제로 닫고 오류로 정리한다 — 받은 일 정리·대표 알림은 failed가 맡고, 다음 지시는 세션을 새로 열어 받는다 */
  private abandonSession(error: string) {
    this.clearFirstResponseTimer()
    this.dropPreambles()
    this.interruptSeq++
    this.stopping = null
    this.isRunning = false
    const pending = this.rt.backlog
    this.rt.dropQueued()
    this.rt.close()
    this.clearDraft()
    this.hideBackground()
    this.hooks.update(this.staff.id, { status: 'error', activity: error.slice(0, ACTIVITY_MAX) })
    this.hooks.log(this.staff.id, 'error', error)
    this.hooks.failed(this.staff.id, error, pending)
    this.applyPendingRestart()
  }

  /** reason이 있으면 반려 대신 '고쳐 달라'(수정 요청)로 사유를 전한다 */
  decide(approvalId: string, allow: boolean, reason = '') {
    const resolve = this.pending.get(approvalId)
    if (!resolve) return false
    this.pending.delete(approvalId)
    const isQuestion = this.questionInputs.delete(approvalId)
    resolve(allow ? { behavior: 'allow' } : { behavior: 'deny', message: isQuestion ? t('staff.deny.skipped') : reason ? t('staff.deny.revise', { reason }) : t('staff.deny.rejected') })
    return true
  }

  /** 질문 도구는 답(질문 문장 → 답)을 입력에 채워 허용하면 그 답으로 이어간다 */
  answer(approvalId: string, answers: Record<string, string>) {
    const resolve = this.pending.get(approvalId)
    const input = this.questionInputs.get(approvalId)
    if (!resolve || !input) return false
    this.pending.delete(approvalId)
    this.questionInputs.delete(approvalId)
    resolve({ behavior: 'allow', updatedInput: { ...input, answers } })
    return true
  }

  /** 대표가 직접 새 지시를 해서 기다리던 결재를 거둔다 — 거부로 돌려주며 사유를 전한다. 기다리던 게 있었으면 true */
  withdraw() {
    const had = this.pending.size > 0
    for (const resolve of this.pending.values()) resolve({ behavior: 'deny', message: t('staff.deny.withdrawn') })
    this.pending.clear()
    this.questionInputs.clear()
    return had
  }

  poke() {
    if (this.isRunning && !this.stopping) this.rt.poke?.()
  }

  async interrupt(followUp?: FollowUp) {
    if (!this.isRunning || !this.rt.isOpen) {
      // 이미 손이 빈 직원이면 끊을 턴이 없다 — 붙들린 업무 카드만 정리한다
      if (followUp) this.send(followUp.text, followUp.attachments, false, followUp.id)
      else this.hooks.stopped(this.staff.id)
      return
    }
    await this.breakTurn(followUp ? 'resume' : 'stop', followUp)
  }

  private async breakTurn(kind: 'stop' | 'resume' | 'cancel', followUp?: FollowUp) {
    this.stopping = kind
    const followId = followUp?.id ?? crypto.randomUUID()
    if (followUp) this.followUps.add(followId)
    const seq = ++this.interruptSeq
    // 엔진이 응답하지 않으면 끊기를 무한정 기다리지 않는다 — 시간이 지나면 세션을 강제로 닫고 새로 시작한다
    const isAnswered = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), stallTiming.interruptMs)
      this.rt.interrupt().then(
        () => (clearTimeout(timer), resolve(true)),
        () => (clearTimeout(timer), resolve(false)),
      )
    })
    // 기다리는 사이 결과가 와서 중단 처리가 끝났거나, 더 나중 끊기 요청·다른 경로가 있으면 여기서 세션을 닫지 않는다
    const isHandled = this.stopping === null || seq !== this.interruptSeq
    if (!isAnswered && !isHandled) {
      const isStop = this.stopping === 'stop'
      this.interruptSeq++
      this.clearFirstResponseTimer()
      this.stopping = null
      this.isRunning = false
      this.hooks.log(this.staff.id, 'status', tk(!isStop ? 'staff.err.forceClosed' : 'staff.err.forceStopped'))
      this.dropPreambles()
      this.clearDraft()
      if (isStop) {
        this.followUps.clear()
        this.rt.dropQueued()
        this.rt.close()
        this.hideBackground()
        this.hooks.update(this.staff.id, { status: 'idle', activity: '' })
        this.hooks.stopped(this.staff.id)
        this.applyPendingRestart()
        return
      }
      // 끼어들기: 일하는 중 받은 줄 선 지시는 새 세션에서 다시 보낸다 (정상 끼어들기와 같다)
      this.rt.closeKeepingQueued()
      this.applyPendingRestart()
      if (this.followUps.size === 0) {
        if (!this.rt.isBusy) return this.finishCanceled()
        this.isRunning = true
        if (!this.rt.isOpen) this.start()
        this.watchFirstResponse()
        return
      }
    }
    // 기다리는 사이 이 말을 취소했으면(followUps에서 빠짐) 보내지 않는다
    if (followUp && this.followUps.delete(followId)) this.send(followUp.text, followUp.attachments, false, followId)
  }

  /**
   * 아직 시작하지 않은 지시 하나를 회수한다. queued = 줄에서만 빠짐(하던 일은 그대로),
   * cut = 회수했지만 하던 일이 이미 끊겼거나 남은 일이 없음 → 부른 쪽이 cancelRunning으로 마무리한다,
   * running = 이미 시작했다고 확인됨, unknown = 확인하지 못함 (아무것도 끊지 않는다)
   */
  async cancelQueued(sendId: string): Promise<'queued' | 'cut' | 'running' | 'unknown'> {
    if (this.followUps.delete(sendId)) return 'cut'
    const r = await this.rt.cancelQueued(sendId)
    if (r === 'running' || r === 'unknown') return r
    // 끊는 중인지는 답을 받은 뒤에 본다 — 늦게 온 답이면 그사이 끊기가 끝나고 다른 일을 하고 있을 수 있다
    return this.stopping !== null || r === 'idle' ? 'cut' : 'queued'
  }

  /** 처리 중인 말을 취소한다. note가 있으면 끊은 뒤 그 안내로 남은 일을 이어 가고, 없으면 줄 선 지시로 넘어가거나 쉰다 */
  async cancelRunning(note: FollowUp | null) {
    // 대표가 일 전체를 멈추는 중이면 그쪽이 마무리한다
    if (this.stopping === 'stop') return
    // 이미 끊는 중이거나, 끊긴 결과가 먼저 와서 엔진이 놀고 있으면 다시 끊지 않는다
    if (this.isRunning && (this.stopping || !this.rt.isBusy)) {
      if (note) this.send(note.text, note.attachments, false, note.id)
      else if (this.stopping) this.stopping = 'cancel'
      else if (this.followUps.size === 0) this.finishCanceled()
      return
    }
    if (note) return this.interrupt(note)
    if (!this.isRunning || !this.rt.isOpen) return this.finishCanceled()
    await this.breakTurn('cancel')
  }

  /** 취소로 할 일이 없어짐 — 손을 놓고 다음 일을 받게 한다 */
  private finishCanceled(usage: Partial<Staff> = {}) {
    this.clearFirstResponseTimer()
    this.slashPending = null
    this.isRunning = false
    this.clearDraft()
    this.hideBackground()
    this.hooks.update(this.staff.id, { status: 'idle', activity: '', ...usage })
    this.hooks.stopped(this.staff.id, true)
    this.applyPendingRestart()
  }

  /** 대화가 길어졌으면 새 대화로 시작하고, 지시 앞에 직전 보고를 인수인계로 붙인다 (이전 대화는 기록에 그대로 남는다) */
  private rotateIfLong(text: string, fresh: boolean, sendId: string) {
    const sessionId = this.staff.sessionId
    // 대화 기억 '최대'면 넘기지 않는다
    const limits = rotateLimits(this.staff.memory)
    if (!sessionId || !limits) return text
    if (this.contextTokens === null) {
      const codex = this.staff.provider === 'codex'
      const file = codex ? findCodexRollout(path.join(os.homedir(), '.codex', 'sessions'), sessionId) : findSessionFile(path.join(os.homedir(), '.claude', 'projects'), sessionId)
      const tail = file ? (codex ? readCodexTail(file) : readSessionTail(file)) : { contextTokens: 0, lastText: '' }
      this.contextTokens = tail.contextTokens
      if (!this.lastReport) this.lastReport = tail.lastText
    }
    // 새 업무 카드는 짧은 이전 대화도 넘기지 않는다 (인수인계 몫 정도는 남겨 두고 세 본다)
    if (this.contextTokens < (fresh ? limits.card : limits.chat)) return text
    this.hooks.saved(this.staff.id, (this.contextTokens - HANDOFF_TOKENS) * SAVED_CALLS_PER_TURN)
    this.hooks.log(this.staff.id, 'status', tk('log.rotated', { k: Math.round(this.contextTokens / 1000) }))
    this.resetSession()
    this.hooks.update(this.staff.id, { sessionId: null })
    return handoffText(this.lastReport, text, this.hooks.ownerWords?.(this.staff.id, text, sendId))
  }

  /** 작업 폴더가 바뀌면 그 폴더에서 새 대화로 시작한다 (대화 기록은 폴더별로 저장돼 이어받을 수 없다) */
  resetSession() {
    if (this.isRunning) {
      this.pendingRestart = 'reset'
      return
    }
    this.closeSession()
    this.staff.sessionId = null
    this.baseline = { cost: 0, tokensIn: 0, tokensOut: 0 }
    this.contextTokens = 0
    saveSessionId(this.staff.id, null)
  }

  /** 장비가 바뀌면 세션을 닫아 두고, 다음 지시 때 같은 대화를 새 설정으로 이어서 연다 */
  restart() {
    if (this.isRunning) {
      if (!this.pendingRestart) this.pendingRestart = 'restart'
      return
    }
    this.closeSession()
  }

  /**
   * 서비스 연결 범위가 줄거나 끊김 — 열려 있는 세션의 연결을 회수한다.
   * 쉬는 중이면 지금 닫아 다음 지시 때 새 설정으로 연다. 일하는 중이면:
   * · 클로드: 도구를 쓰는 순간마다 범위를 다시 확인하니(실행 전 단계) 서비스 요청이 나가기 전에 막힌다 → 끝난 뒤 닫는다
   * · GPT: 엔진이 이미 연 연결을 밖에서 막을 방법이 없어, 엔진을 지금 닫고 같은 대화를 새 설정으로 다시 열어 하던 일을 이어 가게 한다 (줄 선 지시는 그대로)
   */
  revokeServices() {
    if (!this.isRunning) return this.closeSession()
    if (this.staff.provider !== 'codex') return this.restart()
    this.interruptSeq++
    this.clearFirstResponseTimer()
    this.stopping = null
    // 예약된 '새 대화 시작'은 지우지 않는다 — 이번 턴이 끝날 때 적용된다 (지금 적용하면 하던 일의 대화가 사라진다)
    if (this.pendingRestart !== 'reset') this.pendingRestart = null
    this.hooks.log(this.staff.id, 'status', t('service.revoked.notice'))
    this.rt.closeKeepingQueued()
    this.closeSession()
    this.send(t('service.revoked.notice'), [])
    // send는 이미 일하는 중이라 감시를 걸지 않는다 — 새 엔진이 응답하지 않을 때를 위해 다시 건다
    this.watchFirstResponse()
  }

  /** 생각 깊이·빠른 모드가 바뀜 — 세션을 닫지 않고 바로 (일하는 중이면 다음 모델 호출부터) */
  retune() {
    this.rt.setTuning(tuningOf(this.staff))
  }

  /** 답 글 조각을 모아 두었다가 DRAFT_FLUSH_MS마다 한 번 보낸다 */
  private pushDraft(text: string) {
    this.draft += text
    if (this.draftTimer) return
    this.draftTimer = setTimeout(() => {
      this.draftTimer = null
      if (this.draft) this.hooks.draft?.(this.staff.id, this.draft)
    }, DRAFT_FLUSH_MS)
    this.draftTimer.unref?.()
  }

  /** 붙잡아 둔 GPT 예고 줄("~로 분류하고", "확인하겠습니다") — 답만 하고 끝나면 버리고, 일을 시작하면 착수 보고로 내보낸다 */
  private heldPreambles: string[] = []
  /** 이 턴에서 일을 시작했다 — 그 뒤 진행 글은 붙잡지 않는다 */
  private hasStartedWork = false

  private dropPreambles() {
    this.heldPreambles = []
    this.hasStartedWork = false
  }

  private releasePreambles() {
    this.hasStartedWork = true
    for (const text of this.heldPreambles.splice(0)) this.hooks.log(this.staff.id, 'reply', text)
  }

  /** 다 쓴 글이 기록으로 가거나 턴이 끝나면 쓰고 있던 글을 지운다 */
  private clearDraft() {
    if (this.draftTimer) clearTimeout(this.draftTimer)
    this.draftTimer = null
    if (!this.draft) return
    this.draft = ''
    this.hooks.draft?.(this.staff.id, '')
  }

  /** 다음 지시 때 새 설정으로 다시 열리도록 세션을 닫는다 (결재 대기는 취소) */
  private closeSession() {
    this.dropPreambles()
    this.modelNow = this.staff.model
    this.abortAsks()
    for (const id of this.pending.keys()) this.hooks.cancelApproval(id)
    for (const resolve of this.pending.values()) resolve({ behavior: 'deny', message: t('staff.deny.equip'), interrupt: true })
    this.pending.clear()
    this.rt.close()
    this.clearDraft()
    // 세션을 닫으면 백그라운드 작업도 함께 끝난다 (닫힌 세션은 목록 변경을 더 알려 주지 않는다)
    this.backgroundTasks = []
    this.syncBackground()
  }

  get isSessionOpen() {
    return this.rt.isOpen
  }

  private decideTool: ((toolName: string, input: Record<string, unknown>, signal: AbortSignal) => Promise<ToolDecision>) | null = null
  /** 사무실 묻기 도구로 답을 기다리는 질문 — 턴이 끝나거나 세션을 닫으면 거둔다 */
  private asks = new Set<AbortController>()

  /** 사무실 묻기 도구(ask_user): AskUserQuestion과 같은 길(지난 답·중복·대신 답하기·결재함)로 묻고 답을 글로 돌려준다 */
  async ask(input: Record<string, unknown>): Promise<string> {
    if (!this.isRunning || this.stopping || !this.decideTool) return t('staff.deny.cancelled')
    const ac = new AbortController()
    this.asks.add(ac)
    try {
      const r = await this.decideTool(QUESTION_TOOL, input, ac.signal)
      if (r.behavior === 'deny') return r.message
      const answers = Object.entries((r.updatedInput?.answers ?? {}) as Record<string, string>)
      return answers.length ? answers.map(([q, a]) => `${q} → ${a}`).join('\n') : t('staff.deny.skipped')
    } finally {
      this.asks.delete(ac)
    }
  }

  private abortAsks() {
    for (const ac of this.asks) ac.abort()
    this.asks.clear()
  }

  /** 지시를 받아 일하는 중 (세션이 열려 있어도 결과를 낸 뒤면 쉬는 중) */
  get isWorking() {
    return this.isRunning
  }

  stop() {
    this.clearFirstResponseTimer()
    for (const resolve of this.pending.values()) resolve({ behavior: 'deny', message: t('staff.deny.fired'), interrupt: true })
    this.pending.clear()
    this.abortAsks()
    this.rt.dispose()
    this.clearDraft()
  }

  /**
   * /명령어 목록을 불러온다. 세션이 열려 있으면 그 세션에 묻고, 없으면 같은 폴더·설정으로 잠깐 띄워 묻고 닫는다 (지시를 보내지 않아 비용이 들지 않는다)
   */
  async loadCommands() {
    const wasOpen = this.rt.isOpen
    const raw = await this.rt.loadCommands({ cwd: this.staff.cwd, skills: this.staff.equipment.skills })
    // 그사이 진짜 세션이 열렸으면 그쪽 목록이 더 정확하다
    if (wasOpen || !this.rt.isOpen) this.hooks.commands(this.staff.id, raw, this.terminalOnly)
  }

  private start() {
    const s = this.staff
    const refDocs = this.hooks.refDocs(s.id)
    const refDocPaths = new Set(refDocs.paths)
    const mcpServers = this.hooks.equippedMcp(s.id)
    const blockedNote = this.hooks.browserBlockedNote?.(s.id) ?? ''
    const browserGuide = mcpServers[BROWSER_EQUIPMENT] ? t('staff.browser.guide', { dir: browserOutputDir(s.id) }) : blockedNote
    // 맥 권한이 빠진 채 누르면 클릭이 무시되고 시스템 설정만 열리니, 시작할 때 빠진 권한을 미리 알려 준다
    const computerNotice = mcpServers[COMPUTER_EQUIPMENT] ? computerPermissionNotice() : null
    const computerGuide = mcpServers[COMPUTER_EQUIPMENT] ? [t('staff.computer.guide'), computerNotice && t('staff.computer.noPermission', { notice: computerNotice })].filter(Boolean).join('\n') : ''
    const stepsGuide = t(s.provider === 'codex' ? 'staff.stepsGuide.codex' : 'staff.stepsGuide')
    // 백그라운드 작업 목록은 CLI 프로세스 단위라 새로 열면 비운다
    this.backgroundTasks = []
    const decideTool = (toolName: string, input: Record<string, unknown>, signal: AbortSignal): Promise<ToolDecision> => {
      // 대표가 브라우저를 직접 조작하는 동안에는 앱 화면도 찍지 못한다 — 칸에 비밀번호가 보일 수 있다
      if (toolName.startsWith(COMPUTER_TOOL_PREFIX) && this.hooks.isBrowserHeld?.()) return Promise.resolve<ToolDecision>({ behavior: 'deny', message: t('browserView.staff.noCapture') })
      // 브라우저 조회(스냅샷·스크린샷·탭 목록)는 결재 없이. 이동·클릭·입력 등은 아래 평소 흐름(결재함·자동결재 판정)으로
      if (browserVerdict(toolName, input) === 'allow' || computerVerdict(toolName, input) === 'allow') return Promise.resolve<ToolDecision>({ behavior: 'allow' })
      const command = toolName === 'Bash' && typeof input.command === 'string' ? input.command : null
      // 사무실 내부 도구(팀 조회·위임)와 장비로 허용한 도구는 결재 없이 쓴다
      // 화면 캡처는 대표 화면이 그대로 찍히므로 설정 한 곳에서만 정한다: 알아서면 바로, 물어보기(기본)면 결재, 못 찍게면 거절
      // 브라우저 자동 허용 켜기는 장비·규칙과 상관없이 늘 대표 승인을 거친다 (끄기는 바로)
      const isBrowserAutoGrant = toolName === BROWSER_AUTO_TOOL && input.on !== false
      if (this.hooks.serviceToolBlocked?.(s.id, toolName) === true) return Promise.resolve<ToolDecision>({ behavior: 'deny', message: t('service.deny.scope') })
      const mustAsk = this.hooks.mustAskTool?.(s.id, toolName) === true
      if (mustAsk) return this.askApproval(toolName, input, signal)
      const isCapture = toolName === CAPTURE_TOOL
      if (isCapture && this.hooks.staffCapture() === 'never') return Promise.resolve<ToolDecision>({ behavior: 'deny', message: t('staff.deny.capture') })
      // 파일 고치기·프로그램 실행을 통째로 맡겼어도 지우기·설치·돈·외부로 보내기·실행 위험 경로는 아래 평소 흐름(결재함·자동결재 판정)으로 묻는다
      const isHeldBack = (command !== null || isEditTool(toolName)) && (autoWaitReason(toolName, input) !== null || (command !== null && deletesFiles(command)))
      const isAllowed =
        !isBrowserAutoGrant &&
        (toolName === STEPS_TOOL || (toolName.startsWith(OFFICE_TOOL_PREFIX) && (!isCapture || this.hooks.staffCapture() === 'auto')) ||
        (!isCapture && !isHeldBack && s.equipment.allowedTools.some((t) => toolName === t || toolName.startsWith(`mcp__${t}__`))) ||
        (command !== null && s.equipment.allowedTools.includes(READ_ONLY_BASH) && isReadOnlyCommand(command)) ||
        // 등록된 참고 문서를 읽는 건 결재 없이 ("모두 결재" 직원도)
        isRefDocRead(toolName, input, refDocPaths, os.homedir()))
      if (isAllowed) return Promise.resolve<ToolDecision>({ behavior: 'allow' })
      const questions = toolName === QUESTION_TOOL ? toQuestions(input) : undefined
      // 비밀번호 칸은 요약에서 ***로 가려져 다른 비밀번호와 구별되지 않는다 — 한 번 허용으로 넘기지 않고 다시 묻는다
      if (!questions && maskPasswordInput(toolName, input) === input && this.hooks.takeOneShotAllow(s.id, toolName, summarizeInput(input, toolName))) return Promise.resolve<ToolDecision>({ behavior: 'allow' })
      const auto = this.hooks.autoDecide(s.id, toolName, input, summarizeInput(input, toolName), questions)
      if (!auto) return this.askApproval(toolName, input, signal, questions)
      // 대신 답(비서 등)을 만들다 실패하면 평소처럼 대표를 기다린다
      return auto.then(
        (r): ToolDecision => (r.deny ? { behavior: 'deny', message: r.deny } : r.answers ? { behavior: 'allow', updatedInput: { ...input, answers: r.answers } } : { behavior: 'allow' }),
        () => this.askApproval(toolName, input, signal, questions),
      )
    }
    this.decideTool = decideTool
    this.rt.start({
      cwd: s.cwd,
      modelId: this.modelId(this.modelNow),
      resumeId: s.sessionId,
      approvalMode: s.approvalMode === 'acceptEdits' ? 'acceptEdits' : 'ask',
      tuning: tuningOf(s),
      // 직원 지침은 정체성 바로 뒤 — 맨 끝에 두면 참고 문서가 길 때 한도(PROMPT_MAX)에 먼저 잘려 특기가 사라진다
      systemPromptAppend: withAnswerGuide(s, capPrompt([this.hooks.companyContext?.() ?? '', t('staff.identity', { name: s.name, role: s.role }), capPrompt(s.systemPrompt, PERSONA_MAX), t('staff.language'), t('staff.asideGuide'), reportStyleRule(this.hooks.reportStyle?.()), this.hooks.context(s.id), refDocs.prompt, browserGuide, computerGuide, t(this.hooks.staffCapture() === 'auto' ? 'staff.captureGuide' : 'staff.captureGuide.ask'), countsAsStaff(s) ? t('staff.startReport') : '', countsAsStaff(s) ? t('staff.reportProof') : '', stepsGuide, countsAsStaff(s) ? t('staff.bigWorkGuide', { tool: helperToolName(s.provider), model: checkerModelNote(s), brief: t(s.provider === 'codex' ? 'staff.checkerAsk' : 'staff.checkerMark', { brief: t('staff.checkerBrief') }) }) : '', isHelpersOn(s) ? t('staff.helpers.guide', { tool: helperToolName(s.provider) }) : ''].filter(Boolean).join('\n'), PROMPT_MAX)),
      turnNote: s.provider === 'codex' ? `${t('staff.stepsTurn.codex')}\n${t('staff.askTurn.codex')}` : undefined,
      mcpServers: { ...mcpServers, office: this.hooks.officeTools(s.id) },
      selectedMcp: s.equipment.mcpServers,
      shellNetwork: s.provider === 'codex' && s.equipment.shellNetwork === true,
      skills: s.equipment.skills,
      disallowedTools: s.equipment.disallowedTools.filter((t) => !isBashPolicyMark(t)),
      canUseTool: (toolName, input, signal, callId) => (toolName.startsWith(BROWSER_TOOL_PREFIX) ? this.inBrowserTurn(toolName, input, signal, callId, () => decideTool(toolName, input, signal)) : decideTool(toolName, input, signal)),
      onBrowserToolDone: (callId, error) => {
        const glance = this.looks.get(callId)?.glance
        this.looks.delete(callId)
        if (!glance) return
        if (error === null) glance.saw()
        else if (isModalBlock(error)) this.modalGlance = glance
      },
      onTurnEnding: () => {
        if (this.stopping || !countsAsStaff(s)) return null
        const pace = this.hooks.paceOf?.(s.id)
        // GPT는 도우미를 부른 것을 도구로 알 수 없어 큰 일 확인은 Claude만 본다
        if (s.provider !== 'codex' && this.bigWork.takeNudge(pace)) {
          this.hooks.log(s.id, 'status', tk('log.bigWorkNudge'))
          return t('staff.bigWorkNudge')
        }
        if (!this.runWatch.takeNudge(pace)) return null
        this.hooks.log(s.id, 'status', tk('log.runNudge'))
        return t('staff.runNudge')
      },
      // 끊는 중이면 들려주지 않는다 (끊긴 턴은 답할 수 없다)
      takeAside: () => (this.isRunning && !this.stopping ? (this.hooks.takeAside?.(s.id) ?? null) : null),
      onAsideMissed: () => this.hooks.asideMissed?.(s.id),
      onHelperSaid: (text) => this.tellChecks(this.checks.helperSaid(text, Date.now())),
      onToolUse: (toolName, toolInput, fromHelper, callId) => {
        this.lookStarted(toolName, toolInput, callId)
        // 일을 시작하는 도구면 붙잡은 예고를 착수 보고로 낸다 — 아래 결재·막힘 갈래보다 앞서. 중단 중 늦게 온 도구는 빼고
        if (!fromHelper && !this.stopping && isWorkStart(toolName, (toolInput as { command?: unknown } | undefined)?.command)) {
          this.releasePreambles()
          this.hooks.workTool?.(s.id)
        }
        // 도우미는 (도우미 쓰기를 켜지 않았어도 큰 일 마무리 확인에 쓴다) 사무실 도구(위임·보고·결재)와 또 다른 도우미를 못 쓴다 — 보고가 겹치고 비용이 불어난다
        if (fromHelper && isHelperBarredTool(toolName, OFFICE_TOOL_PREFIX)) {
          this.hooks.log(s.id, 'tool', `막힘 (도우미): ${toolName}`.slice(0, ACTIVITY_MAX))
          return { deny: t('staff.deny.helperTool') }
        }
        // 서비스 연결 도구는 실행 직전에 범위를 다시 본다 — 장비 지급 뒤 범위를 줄였거나 설정 파일에 같은 이름이 있어도 범위 밖이면 거절
        if (this.hooks.serviceToolBlocked?.(s.id, toolName) === true) {
          this.hooks.log(s.id, 'tool', `막힘 (서비스 범위): ${toolName}`.slice(0, ACTIVITY_MAX))
          return { deny: t('service.deny.scope') }
        }
        // 대표가 직접 조작 중이거나 아직 내 차례가 아닌 브라우저: 허용 규칙이 있는 도구도 위 차례 기다리기를 거치게 한다
        if (toolName.startsWith(BROWSER_TOOL_PREFIX) && this.hooks.isBrowserHeld?.(s.id)) return { ask: true }
        // '항상 물어보기' 서비스 도구는 settings.json 허용 규칙·장비 허용보다 앞서 묻는다 (실행 전 훅이 ask를 내면 허용 규칙이 있어도 승인 절차로 간다)
        if (this.hooks.mustAskTool?.(s.id, toolName) === true) return { ask: true }
        // "위험 명령 금지"는 결재 판단보다 앞서 막는다 (settings.json 허용 규칙·자율 장비로도 못 뚫게). 자율 진행 중에는 장비 설정과 상관없이 켠다
        const command = toolName === 'Bash' ? (toolInput as { command?: unknown }).command : undefined
        const risky = typeof command === 'string' && !this.hooks.isFullAutonomy() && (s.equipment.disallowedTools.includes(RISKY_BASH) || this.hooks.isAutonomous(s.id)) ? findRiskyCommand(command) : null
        // GPT 엔진은 disallowedTools를 엔진이 알지 못하니 여기서 막는다 (도구 이름은 Claude 이름으로 맞춰져 온다)
        const barred = s.provider === 'codex' ? s.equipment.disallowedTools.find((x) => !isBashPolicyMark(x) && (toolName === x || toolName.startsWith(`mcp__${x}__`))) : undefined
        if (barred) {
          this.hooks.log(s.id, 'tool', `막힘 (${barred}): ${toolName}`.slice(0, ACTIVITY_MAX))
          return { deny: t('staff.deny.risky', { risky: barred }) }
        }
        if (risky) {
          this.hooks.log(s.id, 'tool', `막힘 (${risky}): ${command}`.slice(0, ACTIVITY_MAX))
          // 자율 진행 중이면 대표에게 부탁하라는 대신 건너뛰고 보고에 남기라고 알린다
          return { deny: this.hooks.isAutonomous(s.id) ? t('staff.deny.autonomous', { action: `${risky}: ${String(command).slice(0, 200)}` }) : t('staff.deny.risky', { risky }) }
        }
        // 도우미가 돌려 본 것도 돌려 본 것이다
        this.runWatch.note(toolName, toolInput)
        if (!fromHelper) {
          this.bigWork.note(toolName, toolInput)
          this.tellChecks(this.checks.tool(toolName, toolInput, Date.now()))
        }
        if (isEditTool(toolName) || toolName === 'Bash') this.hooks.noteWrite(s.id, toolName, toolInput as Record<string, unknown>)
        // 파일 수정 자동 승인(acceptEdits)이어도 실행 위험 경로(.git/hooks·.github/workflows·.husky·.claude …)는 묻는다. 자율 진행 중이면 거부
        if (!this.hooks.isFullAutonomy() && s.approvalMode === 'acceptEdits' && isEditTool(toolName) && autoWaitReason(toolName, toolInput as Record<string, unknown>) === 'danger-path') {
          this.hooks.log(s.id, 'tool', `위험 경로 쓰기: ${summarizeInput(toolInput, toolName)}`.slice(0, ACTIVITY_MAX))
          if (this.hooks.isAutonomous(s.id)) return { deny: t('staff.deny.autonomous', { action: `${toolName}: ${summarizeInput(toolInput, toolName).slice(0, 200)}` }) }
          return { ask: true }
        }
        // 단계 목록은 기록 한 줄이 아니라 단계 카드로 보인다 (도우미 것은 직원의 단계가 아니다)
        if (toolName === STEPS_TOOL) {
          // 끊는 중인 턴의 늦은 목록은 버린다 — 끼어든 새 지시의 카드로 보이지 않게
          if (!fromHelper && !this.stopping) this.hooks.steps?.(s.id, toolInput)
          return null
        }
        const shownTool = toolName === askToolOf('codex') ? QUESTION_TOOL : toolName
        const text = `${toolDisplayName(shownTool)} ${summarizeInput(toolInput, shownTool)}`.slice(0, ACTIVITY_MAX)
        this.hooks.update(s.id, { activity: text })
        this.hooks.log(s.id, 'tool', text)
        // Claude는 '파일 수정 자동' 상태에서 작업 폴더 안 rm을 묻지 않고 돌린다 — 지우기는 결재 판단으로 보낸다
        if (s.approvalMode === 'acceptEdits' && typeof command === 'string' && deletesFiles(command)) return { ask: true }
        // 확인을 맡기는 부탁이면 확인하는 방법을 앱이 붙인다 (Claude만)
        const briefed = fromHelper || s.provider === 'codex' ? null : withCheckerBrief(toolName, toolInput)
        return briefed && { input: briefed }
      },
    })
  }

  /** 이번 턴에 쓴 코드의 양 — 큰 일을 확인 없이 끝내면 한 번 돌려보낸다 */
  private bigWork = new BigWorkWatch()
  /** 이번 턴에 고치고 아직 돌려 보지 않은 코드 */
  private runWatch = new RunWatch()
  /** 이번 일의 확인 회차 */
  private checks = new CheckWatch()
  private isHelperRunning = false
  private tellChecks(rounds: CheckRound[] | null) {
    if (rounds) this.hooks.checks?.(this.staff.id, rounds)
  }
  /** 화면 보기 도구가 끝나기를 기다리는 것 (도구 호출 번호 → 보기 시작한 때) */
  private looks = new Map<string, { key: string; glance: Glance; isAllowed: boolean }>()
  /** 알림 창·파일 고르기에 막혀 화면을 못 봤다 — 그것에 답하는 것만 먼저 풀어 준다 */
  private modalGlance: Glance | null = null

  /** 화면 보기 도구를 불렀다 */
  private lookStarted(toolName: string, input: unknown, callId: string | undefined) {
    if (!callId || !isBrowserLook(toolName)) return
    const glance = this.hooks.browserGlance?.(this.staff.id)
    if (glance) this.looks.set(callId, { key: lookKey(toolName, input), glance, isAllowed: false })
  }

  /**
   * 화면 보기가 허락됐다: 기다렸을 수 있으니 지금부터 다시 센다.
   * GPT 승인 요청에는 호출 번호가 없어 도구와 넣은 값으로 찾는다. 똑같은 요청이 여럿이면 어느 것의 허락인지 모르므로 모두 첫 허락 때부터 센다
   * — 실제 시작보다 늦게 잡는 일이 없어, 옛 화면을 새 화면으로 잘못 치지 않는다
   */
  private lookAllowed(toolName: string, input: Record<string, unknown>, callId: string | undefined) {
    if (!isBrowserLook(toolName)) return
    const glance = this.hooks.browserGlance?.(this.staff.id)
    if (!glance) return
    const key = lookKey(toolName, input)
    if (callId) return void this.looks.set(callId, { key, glance, isAllowed: true })
    for (const look of this.looks.values()) if (look.key === key && !look.isAllowed) Object.assign(look, { glance, isAllowed: true })
  }

  /** 브라우저 도구는 대표가 직접 조작하거나 방 브라우저가 다른 직원 차례인 동안 기다린다 — 결재를 받는 사이 바뀌었으면 한 번 더 */
  private async inBrowserTurn(toolName: string, input: Record<string, unknown>, signal: AbortSignal, callId: string | undefined, decide: () => Promise<ToolDecision>): Promise<ToolDecision> {
    // 조작 중이 아니면 기다림 없이 지난다 (결재가 예전처럼 바로 올라간다)
    const isHeld = () => this.hooks.isBrowserHeld?.(this.staff.id) === true
    const blocked = async (): Promise<ToolDecision | null> => {
      const turn = (await this.hooks.waitBrowserTurn?.(this.staff.id, signal)) ?? 'free'
      if (turn === 'cancelled') return { behavior: 'deny', message: t('staff.deny.cancelled') }
      // 기다리는 동안 화면이 바뀌었을 수 있다 — 옛 화면을 보고 정한 누르기는 돌려보내고 다시 보게 한다 (보기만 하는 도구는 그대로)
      if (turn === 'closed') return { behavior: 'deny', message: t('browserView.staff.roomClosed') }
      if (clearsBrowserModal(toolName, input) && this.modalGlance?.isCurrent()) return null
      return turn !== 'free' && needsFreshLook(toolName, input) ? { behavior: 'deny', message: t(turn === 'turn' ? 'browserView.staff.yourTurn' : 'browserView.staff.handedBack') } : null
    }
    const before = isHeld() ? await blocked() : null
    if (before) return before
    const decision = await decide()
    const after = decision.behavior === 'allow' && isHeld() ? await blocked() : null
    if (after) return after
    if (decision.behavior === 'allow') this.lookAllowed(toolName, input, callId)
    return decision
  }

  private askApproval(toolName: string, input: Record<string, unknown>, signal: AbortSignal, questions?: StaffQuestion[]) {
    const approval: Approval = {
      id: `${this.staff.id}:${crypto.randomUUID()}`,
      staffId: this.staff.id,
      toolName,
      summary: questions ? questions.map((q) => q.question).join(' / ') : summarizeInput(input, toolName),
      // 화면 언어가 바뀌어도 다시 번역되게 (컴퓨터 조작 요약만 — 나머지 요약은 입력 원문이라 번역할 게 없다)
      summaryI18n: (!questions && computerSummaryI18n(toolName, input)) || undefined,
      // 카드 제목의 효과 한 줄 — 표시용이라 summary(규칙·일회 허용 매칭 키)는 그대로 둔다
      effectI18n: (!questions && effectOf(toolName, input)) || undefined,
      sendText: questions ? undefined : sendTextOf(toolName, input),
      detail: (!questions && approvalDetailOf(toolName, input)) || undefined,
      // 영향 표 (파일·밖으로 보냄·돈) — AI 추정이 오면 office.ts가 다시 계산한다
      impact: questions ? undefined : approvalImpactOf(toolName, input),
      createdAt: Date.now(),
      waitReason: this.hooks.takeWaitReason(this.staff.id) ?? (this.staff.approvalMode === 'acceptEdits' && isEditTool(toolName) && autoWaitReason(toolName, input) === 'danger-path' ? 'danger-path' : undefined),
      questions,
      // 결재 카드의 "앞으로 항상 승인" — 위험 명령·질문이면 붙지 않는다
      alwaysRule: questions ? undefined : (ruleDraftFor(toolName, input) ?? undefined),
      // 로그인·결제 칸 앞에서 기다린다 — 브라우저 칸이 [다 했어요]를 띄운다
      ...(!questions && toolName.startsWith(BROWSER_TOOL_PREFIX) && isSecretBrowserInput(toolName.slice(BROWSER_TOOL_PREFIX.length), input) ? { isSecretField: true } : {}),
      // 브라우저 결재 카드의 "이 직원 브라우저 자동 허용" — 자동 허용으로 넘길 수 있는 조작이고 아직 꺼져 있을 때만
      ...(!questions && this.staff.equipment.browserAuto !== true && browserVerdict(toolName, input) === 'wait' && browserAutoVerdict(toolName, input) === 'allow' ? { browserAutoOffer: true } : {}),
    }
    // 대신 답하기를 기다리는 사이 턴이 끝났으면 카드를 올리지 않는다 (답을 받을 곳이 없다)
    if (signal.aborted) return Promise.resolve<ToolDecision>({ behavior: 'deny', message: t('staff.deny.cancelled') })
    return new Promise<ToolDecision>((resolve) => {
      this.pending.set(approval.id, resolve)
      if (questions) this.questionInputs.set(approval.id, input)
      signal.addEventListener('abort', () => {
        this.pending.delete(approval.id)
        this.questionInputs.delete(approval.id)
        this.hooks.cancelApproval(approval.id)
        resolve({ behavior: 'deny', message: t('staff.deny.cancelled') })
      })
      this.hooks.requestApproval(approval)
    })
  }

  get backlog() {
    return this.rt.backlog
  }

  private handle(m: RuntimeEvent) {
    const id = this.staff.id
    this.clearFirstResponseTimer() // 엔진이 응답했다
    // 다음 턴이 실제로 움직이기 시작했으면 이후 예외는 그 턴의 것이다
    if (m.type === 'text' || m.type === 'textDelta' || m.type === 'fileTouched' || m.type === 'autoTurn') this.isErrorEchoExpected = false
    // 턴이 끝나면(성공·실패) 쓰다 만 글은 지운다 — 끝 보고는 기록으로 온다
    if (m.type === 'error' || m.type === 'result') {
      this.bigWork.reset()
      this.runWatch.reset()
      if (m.type === 'error' || !this.isHelperRunning) this.tellChecks(this.checks.settle(Date.now()))
      // 답 없이 예고만 하고 끝났으면 빈 화면이 되지 않게 내보낸다. 실패·중단한 턴의 예고는 버린다
      if (m.type === 'result' && m.ok && !this.stopping) this.releasePreambles()
      this.dropPreambles()
      this.clearDraft()
      this.abortAsks()
      this.looks.clear()
    }
    if (m.type === 'error') {
      this.isRunning = false
      // 받은 일은 office가 모두 정리한다 — 남은 입력이 출처 없이 다시 실행되지 않게 같이 버린다 (버린 수는 시작 전 몫이라 실패로 치지 않게 넘긴다)
      // 앞 턴의 실패 결과를 다시 던진 것이면 지금 받은 일은 아직 돌지 않았다 — 모두 시작 전 몫으로 넘긴다
      const isEcho = this.isErrorEchoExpected && /returned an error result/i.test(String(m.error))
      this.isErrorEchoExpected = false
      const pending = isEcho ? Number.MAX_SAFE_INTEGER : this.rt.backlog
      this.rt.dropQueued()
      this.hideBackground()
      // 고장 도우미: 종류(A~J)와 쉬운 설명 키·추천 동작을 직원에게 붙인다 (엔진이 분류를 못 줬으면 글로 판정)
      const info = m.fault ?? faultInfoOf({ message: String(m.error) })
      const prev = this.staff.fault
      const fault: StaffFault = { ...info, at: Date.now(), count: prev && prev.code === info.code && Date.now() - prev.at < 30 * 60_000 ? prev.count + 1 : 1 }
      this.hooks.update(id, { status: 'error', activity: String(m.error).slice(0, ACTIVITY_MAX), fault })
      this.hooks.log(id, 'error', String(m.error))
      this.hooks.failed(id, String(m.error), pending)
      // 오류·종료로 끝나도 예약된 새 대화·재시작은 적용한다 (안 하면 다음 지시가 이전 대화에서 돈다)
      if (this.pendingRestart) this.applyPendingRestart()
      return
    }
    if (m.type === 'rateLimit') {
      this.hooks.rateLimit(m.info, this.staff.provider)
      return
    }
    if (m.type === 'commands') {
      this.hooks.commands(id, m.commands, this.terminalOnly)
      return
    }
    if (m.type === 'helpers') {
      this.isHelperRunning = m.helpers.some((h) => h.endedAt === undefined)
      this.tellChecks(this.checks.helpers(this.isHelperRunning, Date.now()))
      this.hooks.update(id, { helpers: m.helpers })
      return
    }
    if (m.type === 'backgroundTasks') {
      this.backgroundTasks = m.tasks
      this.syncBackground()
      return
    }
    if (m.type === 'init') {
      this.terminalOnly = m.terminalOnly
      if (m.sessionId !== this.staff.sessionId) {
        if (this.staff.sessionId) this.baseline = { cost: 0, tokensIn: 0, tokensOut: 0 }
        this.staff.sessionId = m.sessionId
        saveSessionId(id, m.sessionId)
        this.hooks.update(id, { sessionId: m.sessionId })
      }
      return
    }
    if (m.type === 'context') {
      this.contextTokens = m.tokens
      return
    }
    if (m.type === 'textDelta') {
      this.pushDraft(m.text)
      return
    }
    if (m.type === 'text') {
      // 다 쓴 글(단체방 메시지)을 먼저 보내고 '쓰는 중' 상자를 지운다 — 글이 잠깐 사라지는 틈이 없게
      if (m.phase === 'commentary' && !this.hasStartedWork && isPreamble(m.text.trim()) && this.hooks.isTalkTurn?.(id)) {
        this.heldPreambles.push(m.text)
        this.clearDraft()
        return
      }
      // 긴 진행 글이 먼저 나가면 순서가 뒤바뀐다 — 붙잡은 줄을 앞에 낸다. 최종 답이면 붙잡은 줄은 버린다
      if (m.phase === 'commentary') this.releasePreambles()
      else this.heldPreambles = []
      this.hooks.log(id, 'reply', m.text)
      this.clearDraft()
      this.hooks.update(id, { activity: m.text.replace(/\s+/g, ' ').slice(0, ACTIVITY_MAX) })
      return
    }
    if (m.type === 'fileTouched') {
      this.hooks.touched(id, m.path)
      return
    }
    // Codex 단계 목록 — 끊는 중인 턴의 늦은 목록은 버린다 (Claude는 onToolUse에서 같은 처리)
    if (m.type === 'steps') {
      if (!this.stopping) {
        this.releasePreambles()
        this.hooks.steps?.(id, m.input)
      }
      return
    }
    // 손이 빈 뒤 엔진이 스스로 연 턴(Codex 목표 이어 하기)은 새 업무로 받는다 — 안 그러면 끝 결과를 버려 '작업 중'에 멈춘다
    if (m.type === 'autoTurn') {
      if (this.isRunning) return
      this.isRunning = true
      this.hooks.workStarted(id)
      this.syncBackground()
      this.hooks.update(id, { status: 'working', activity: '' })
      return
    }
    if (m.type === 'result') {
      this.isErrorEchoExpected = !m.ok
      // costUsd·tokens는 세션 단위 누적값 → 직전 기록과의 차이만 저장
      const totals = { tokensIn: m.tokensIn, tokensOut: m.tokensOut }
      const delta = {
        cost: Math.max(0, m.costUsd - this.baseline.cost),
        tokensIn: Math.max(0, totals.tokensIn - this.baseline.tokensIn),
        tokensOut: Math.max(0, totals.tokensOut - this.baseline.tokensOut),
      }
      this.baseline = { cost: m.costUsd, ...totals }
      insertUsage(id, delta.cost, delta.tokensIn, delta.tokensOut)
      this.hooks.usage(id, delta)
      this.staff.costUsd += delta.cost
      this.staff.tokensIn += delta.tokensIn
      this.staff.tokensOut += delta.tokensOut

      // 중단으로 끊긴 결과는 보고로 치지 않는다 — 끼어들기면 이어 보낸 지시를 계속하고, 그냥 중단이면 손을 놓는다
      if (this.stopping) {
        const kind = this.stopping
        this.stopping = null
        const spent = { costUsd: this.staff.costUsd, tokensIn: this.staff.tokensIn, tokensOut: this.staff.tokensOut }
        if (kind === 'resume' || (kind === 'cancel' && (this.rt.isBusy || this.followUps.size > 0))) {
          this.hooks.update(id, spent)
          return
        }
        if (kind === 'cancel') return this.finishCanceled(spent)
        this.isRunning = false
        this.hideBackground()
        this.hooks.update(id, { status: 'idle', activity: '', costUsd: this.staff.costUsd, tokensIn: this.staff.tokensIn, tokensOut: this.staff.tokensOut })
        this.hooks.stopped(id)
        this.applyPendingRestart()
        return
      }

      // 지시와 상관없는 결과는 사용량만 남긴다 — 손이 빈 뒤 끝난 백그라운드 작업이 연 턴, 모델이 한 번도 돌지 않은 0턴.
      // 이걸 완료로 치면 새 지시가 바로 끝난 것처럼 빈 보고가 가고, 일하는 중인데 대기로 보인다
      const slash = this.slashPending
      this.slashPending = null
      if (!this.isRunning || (m.ok && m.numTurns === 0 && !slash)) {
        this.hooks.update(id, { costUsd: this.staff.costUsd, tokensIn: this.staff.tokensIn, tokensOut: this.staff.tokensOut })
        // 손이 빈 뒤 연 턴의 글이 활동 칸을 덮었을 수 있어, 아직 남은 작업이 있으면 기다림 문구를 다시 건다
        if (!this.isRunning) this.syncBackground(true)
        return
      }

      // 인터넷이 끊겨 실패한 턴은 오류로 넘긴다 — office가 받은 일을 보관했다가 연결되면 같은 세션에서 이어 간다
      if (!m.ok && isNetworkError(m.text)) {
        this.isRunning = false
        this.rt.dropQueued()
        this.hideBackground()
        this.hooks.update(id, { status: 'error', activity: m.text.slice(0, ACTIVITY_MAX), costUsd: this.staff.costUsd, tokensIn: this.staff.tokensIn, tokensOut: this.staff.tokensOut })
        this.hooks.log(id, 'error', m.text)
        this.hooks.failed(id, m.text)
        this.applyPendingRestart()
        return
      }
      const isError = !m.ok
      // /compact처럼 답 글이 없는 명령은 "실행했어요"로 보고한다
      // 실패 글이 있으면(로그인 안 됨 안내 등) 그것을 사유로
      const summary = m.ok ? m.text || (slash ? t('slash.ran', { name: slash }) : '') : m.text || `오류로 중단 (${m.subtype})`
      if (!isError && summary.trim()) this.lastReport = summary
      // 성공 보고 본문은 이미 assistant 텍스트로 기록됐으므로 완료 로그는 짧게 남긴다
      this.hooks.log(id, isError ? 'error' : 'result', isError ? summary : tk('log.taskDone', { n: m.numTurns }))
      this.hooks.update(id, {
        status: isError ? 'error' : this.rt.queued ? 'working' : 'idle',
        activity: isError ? summary : '',
        costUsd: this.staff.costUsd,
        tokensIn: this.staff.tokensIn,
        tokensOut: this.staff.tokensOut,
      })
      this.isRunning = this.rt.queued > 0
      this.isBackgroundShown = !isError
      this.hooks.finished(id, summary, isError ? [] : this.backgroundTasks, this.rt.queued, isError)
      // finished에서 다음 일을 받았으면(손이 다시 참) 기다림을 보이지 않는다
      this.syncBackground()
      this.applyPendingRestart()
    }
  }

  /** 일하는 동안 미뤄 둔 재시작은 손이 비었을 때 적용한다 (finished에서 다음 업무가 왔으면 또 미룬다) */
  private applyPendingRestart() {
    if (this.isRunning) return
    if (!this.pendingRestart) {
      // 백그라운드 작업이 돌고 있으면 닫지 않는다 (함께 죽는다)
      if (this.backgroundTasks.length === 0 && this.hooks.releaseBrowser?.(this.staff.id)) this.closeSession()
      return
    }
    const kind = this.pendingRestart
    this.pendingRestart = null
    if (kind === 'reset') this.resetSession()
    else this.closeSession()
    this.hooks.releaseBrowser?.(this.staff.id)
  }
}

function summarizeInput(input: unknown, toolName = ''): string {
  if (!input || typeof input !== 'object') return ''
  // 이 요약이 결재·활동 기록, 대화방, 알림으로 간다 — 자르기 전에 비밀번호 칸을 가린다
  const o = maskPasswordInput(toolName, input as Record<string, unknown>)
  const computer = computerSummary(toolName, o)
  if (computer) return computer
  const key = ['skill', 'command', 'file_path', 'path', 'pattern', 'url', 'query', 'description'].find((k) => typeof o[k] === 'string')
  return key ? String(o[key]) : JSON.stringify(o).slice(0, ACTIVITY_MAX)
}

export class HiredStaffManager {
  private workers = new Map<string, Worker>()

  /** makeRuntime: 시험에서 가짜 엔진을 끼울 때만 바꾼다 */
  constructor(
    private hooks: HiredHooks,
    private makeRuntime: typeof createRuntime = createRuntime,
  ) {}

  add(staff: Staff) {
    this.workers.set(staff.id, new Worker(staff, this.hooks, this.makeRuntime))
  }

  remove(staffId: string) {
    this.workers.get(staffId)?.stop()
    this.workers.delete(staffId)
  }

  isSessionOpen(staffId: string) {
    return this.workers.get(staffId)?.isSessionOpen ?? false
  }

  /** 직원이 사무실 묻기 도구로 물은 질문 → 답 글 */
  ask(staffId: string, input: Record<string, unknown>): Promise<string> {
    return this.workers.get(staffId)?.ask(input) ?? Promise.resolve(t('staff.deny.cancelled'))
  }

  isWorking(staffId: string) {
    return this.workers.get(staffId)?.isWorking ?? false
  }

  instruct(staffId: string, text: string, attachments: Attachment[] = [], fresh = false, sendId?: string) {
    this.workers.get(staffId)?.send(text, attachments, fresh, sendId)
  }

  /** 일하는 중에 대표가 말을 걸었다 — 바로 끼워 넣을 수 있는 엔진이면 지금 */
  poke(staffId: string) {
    this.workers.get(staffId)?.poke()
  }

  interrupt(staffId: string, followUp?: FollowUp) {
    return this.workers.get(staffId)?.interrupt(followUp)
  }

  async cancelQueued(staffId: string, sendId: string) {
    return (await this.workers.get(staffId)?.cancelQueued(sendId)) ?? 'unknown'
  }

  async cancelRunning(staffId: string, note: FollowUp | null) {
    await this.workers.get(staffId)?.cancelRunning(note)
  }

  /** 처리 중인 지시 뒤에 줄 선 지시 수 */
  backlog(staffId: string) {
    return this.workers.get(staffId)?.backlog ?? 0
  }

  withdraw(staffId: string) {
    return this.workers.get(staffId)?.withdraw() ?? false
  }

  restart(staffId: string) {
    this.workers.get(staffId)?.restart()
  }

  revokeServices(staffIds: string[]) {
    for (const id of staffIds) this.workers.get(id)?.revokeServices()
  }

  retune(staffId: string) {
    this.workers.get(staffId)?.retune()
  }

  resetSession(staffId: string) {
    this.workers.get(staffId)?.resetSession()
  }

  loadCommands(staffId: string) {
    return this.workers.get(staffId)?.loadCommands()
  }

  decide(approvalId: string, allow: boolean, reason = '') {
    for (const w of this.workers.values()) if (w.decide(approvalId, allow, reason)) return true
    return false
  }

  answer(approvalId: string, answers: Record<string, string>) {
    for (const w of this.workers.values()) if (w.answer(approvalId, answers)) return true
    return false
  }

  stopAll() {
    for (const w of this.workers.values()) w.stop()
  }
}
