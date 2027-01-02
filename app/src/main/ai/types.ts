// 공급자 중립 계약 — 직원 세션(AgentRuntime)과 앱 내부 AI(AiBackend). 구현은 공급자별 파일(claude.ts …)에 둔다.
import type { McpConfig } from '../../shared/customMcp.ts'
import type { AiProvider, Attachment, EffortLevel, HelperRun, ModelChoice } from '../../shared/types'
import type { RawCommand } from '../../shared/slashCommands.ts'

export type { AiProvider }
/** 직원 세션에 붙이는 MCP 서버 (stdio·http·sse — 공급자별 설정 형식으로는 각 런타임이 바꾼다) */
export type RuntimeMcpServer = McpConfig

/** 플랜 사용률 이벤트. 사용률은 0~1 비율, 리셋 시각은 초 단위. unifiedWindows는 창별 값(five_hour·seven_day …) */
export interface RateLimitInfo {
  status: 'allowed' | 'allowed_warning' | 'rejected'
  resetsAt?: number
  rateLimitType?: string
  utilization?: number
  unifiedWindows?: Record<string, { utilization?: number; resetsAt?: number }>
}

/** 도구 사용 판정 (결재 결과) */
export type ToolDecision = { behavior: 'allow'; updatedInput?: Record<string, unknown> } | { behavior: 'deny'; message: string; interrupt?: boolean }

/** 공급자가 돌려주는 중립 이벤트 */
export type RuntimeEvent =
  | { type: 'init'; sessionId: string; terminalOnly: string[] }
  | { type: 'rateLimit'; info: RateLimitInfo }
  | { type: 'commands'; commands: RawCommand[] }
  | { type: 'backgroundTasks'; tasks: string[] }
  /** 도우미(서브에이전트) 목록이 바뀜 — 도는 중 + 이번 턴에 끝난 것 */
  | { type: 'helpers'; helpers: HelperRun[] }
  /** 직전 모델 호출에 실은 문맥 크기 */
  | { type: 'context'; tokens: number }
  /** phase: Codex가 도구를 부르기 전에 하는 중간 말이면 'commentary' (그 밖에는 없음) */
  | { type: 'text'; text: string; phase?: 'commentary' }
  /** 쓰고 있는 답 글 조각 (글자가 나오는 대로). 다 쓰면 같은 글이 text로 한 번 더 온다 */
  | { type: 'textDelta'; text: string }
  | { type: 'fileTouched'; path: string }
  /** 업무 단계 목록이 바뀜 (Codex 계획 알림 원문 — parseSteps가 읽는다). Claude는 도구 호출이라 onToolUse로 온다 */
  | { type: 'steps'; input: unknown }
  /** 앱이 보내지 않은 턴을 엔진이 스스로 시작 (Codex /goal 이어 하기) — 이 턴의 result를 업무 끝으로 받는다 */
  | { type: 'autoTurn' }
  /** 한 턴의 끝. costUsd·tokens는 세션 시작부터의 누적 */
  | { type: 'result'; ok: boolean; subtype: string; text: string; numTurns: number; costUsd: number; tokensIn: number; tokensOut: number }
  | { type: 'error'; error: unknown; fault?: import('../../shared/faultTriage.ts').FaultInfo }

/** 생각 깊이·빠른 모드 — 세션을 닫지 않고 바꿀 수 있다 */
export interface RuntimeTuning {
  /** 없으면 엔진·모델 기본 */
  effort?: EffortLevel
  fast: boolean
}

export interface RuntimeStartOpts {
  cwd: string
  /** 공급자 모델 id (undefined = 공급자 기본) */
  modelId: string | undefined
  /** 이어받을 세션 id */
  resumeId: string | null
  approvalMode: 'ask' | 'acceptEdits'
  tuning: RuntimeTuning
  /** 공급자 기본 지침 뒤에 덧붙이는 글 */
  systemPromptAppend: string
  /** Codex 전용: 지시마다 끝에 붙이는 짧은 안내 — 긴 지침 속 안내는 자주 놓치고, 이어받은 대화에는 새 지침(developerInstructions)이 먹지 않는다 (실제 Codex 0.178로 확인) */
  turnNote?: string
  mcpServers: Record<string, RuntimeMcpServer>
  /** 장비 탭에서 고른 연결 도구 이름 전부 (공급자 자체 설정에 있는 서버를 포함 — 고르지 않은 것은 공급자가 끈다) */
  selectedMcp: string[]
  skills: string[] | 'all' | undefined
  disallowedTools: string[]
  /** Codex 전용: 셸 샌드박스에서 네트워크(인터넷·로컬 포트)를 허용 */
  shellNetwork?: boolean
  /** 도구 사용 전 결재 */
  canUseTool(toolName: string, input: Record<string, unknown>, signal: AbortSignal, callId?: string): Promise<ToolDecision>
  /** 도구 실행 직전: deny 사유를 돌려주면 막고, ask면 권한 모드와 상관없이 결재(canUseTool)로 되돌린다. input이면 그 입력으로 바꿔 실행한다 (Claude만). fromHelper = 도우미(서브에이전트) 안에서 부른 도구 */
  onToolUse(toolName: string, input: unknown, fromHelper: boolean, callId?: string): { deny: string } | { ask: true } | { input: Record<string, unknown> } | null
  /** 직원이 턴을 끝내려 한다 — 글을 돌려주면 끝내지 않고 그 말을 듣고 이어 한다. 한 지시에 한 번만 묻는다 */
  onTurnEnding?(): string | null
  /** 일하는 중에 대표가 한 말 — 있으면 지금 턴에 바로 끼워 넣을 글을 돌려준다 (한 말은 한 번만). 하던 일은 끊지 않는다 */
  takeAside?(): string | null
  /** takeAside로 꺼낸 글을 끝내 넣지 못했다 (Codex) — 다시 기다리게 한다 */
  onAsideMissed?(): void
  /** 도우미가 끝나며 한 마지막 말 (Claude만) */
  onHelperSaid?(text: string): void
  /** 브라우저 도구가 끝났다. error: 실패한 까닭 (성공이면 null) */
  onBrowserToolDone(callId: string, error: string | null): void
}

/** idle = 회수했고 남은 일이 없음 · behind = 회수했고 다른 일이 남음 · running = 이미 시작했다고 확인됨 · unknown = 확인하지 못함 (다른 일을 끊으면 안 된다) */
export type CancelQueued = 'idle' | 'behind' | 'running' | 'unknown'

/** 직원 1명 = 세션 1개 */
export interface AgentRuntime {
  readonly provider: AiProvider
  /** 세션이 열려 있나 */
  readonly isOpen: boolean
  /** 아직 처리하지 않은 지시 수 */
  readonly queued: number
  /** 지금 처리 중인 지시 뒤에 줄 선 지시 수 */
  readonly backlog: number
  /** 처리 중이거나 줄 선 지시가 하나라도 있나 (끊긴 결과가 온 뒤 이어 할 것이 있는지) */
  readonly isBusy: boolean
  start(opts: RuntimeStartOpts): void
  /** id: 나중에 이 지시만 회수할 때 쓰는 번호 (없으면 새로 만든다) */
  send(text: string, attachments: Attachment[], id?: string): void
  /** 아직 시작하지 않은 지시 하나를 회수한다. 엔진이 답할 때까지 기다린다 (오래 걸릴 수 있어 기다릴 시간은 부르는 쪽이 정한다) */
  cancelQueued(id: string): Promise<CancelQueued>
  /** 지금 턴을 끊는다 (결과는 result 이벤트로 온다) */
  interrupt(): Promise<void>
  /** 대표가 일하는 중에 말을 걸었다 — 바로 끼워 넣을 수 있는 엔진(Codex)이면 지금 넣는다. 없으면 다음 도구가 끝날 때 */
  poke?(): void
  setModel(modelId: string | undefined): void
  /** 생각 깊이·빠른 모드를 바꾼다 — 세션이 열려 있으면 다음 모델 호출부터, 아니면 다음 start에서 */
  setTuning(tuning: RuntimeTuning): void
  /** 아직 시작하지 않은 지시를 버린다 (실행 오류 뒤 — 출처를 잃은 지시가 다시 실행되지 않게) */
  dropQueued(): void
  /** 세션만 닫는다 — 다음 send 때 다시 열 수 있다 */
  close(): void
  /** 세션을 닫되, 일하는 중 받아 아직 결과가 안 온 줄 선 지시는 새 세션에서 다시 보내도록 남긴다 (끼어들기 강제 종료용). 처리 중이던 지시는 버린다 */
  closeKeepingQueued(): void
  /** 영구 종료 */
  dispose(): void
  /** 슬래시 명령 목록 (세션이 없으면 잠깐 띄워 묻고 닫는다) */
  loadCommands(opts: { cwd: string; skills: string[] | 'all' | undefined }): Promise<RawCommand[]>
}

export type AiTier = 'light' | 'standard'

export interface AskOptions {
  prompt: string
  system: string
  /** light = 요약·분류, standard = 계획·정리. 공급자별 실제 모델은 백엔드가 정한다 */
  tier: AiTier
  /** 특정 직원의 모델로 돌려야 할 때의 힌트 (Claude 별칭) */
  model?: ModelChoice
  /** Codex 직원의 모델 id — 쓸 수 있는 모델 목록에 있을 때만 쓰고, 없으면 tier 기본 */
  modelId?: string
  cwd: string
  onRateLimit?: (info: RateLimitInfo) => void
  abortController?: AbortController
}
export interface AskResult {
  text: string
  costUsd: number
  tokensIn: number
  tokensOut: number
}

export interface SecretaryRunOpts {
  prompt: string
  system: string
  cwd: string
  tier: AiTier
  model?: ModelChoice
  maxTurns: number
  maxBudgetUsd: number
  /** 비서 도구 서버 이름 — 이 이름의 도구만 허용한다 */
  toolsName: string
  tools: RuntimeMcpServer
  /** 웹 검색·웹 읽기를 연다 (설정 '비서 웹 검색'). 파일·명령 도구는 이와 상관없이 막는다 */
  webSearch: boolean
  /** 답하는 중에 대표가 한 다음 질문 — 도구가 끝날 때마다 묻고, 있으면 지금 답에 끼워 넣는다 */
  takeAside?(): string | null
  /** 대표가 붙인 그림 — 질문과 함께 AI가 직접 본다 (png·jpeg·gif·webp, 5MB까지만 넘긴다 — shared/secretaryAttach) */
  images?: { path: string; mime: string }[]
}
export type SecretaryEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string; input: Record<string, unknown> }
  /** Claude Code 로그인이 안 돼 답을 못 함 (#20) */
  | { type: 'loginNeeded' }
  | { type: 'result'; subtype: 'success' | 'max_turns' | 'max_budget' | 'error'; costUsd: number; tokensIn: number; tokensOut: number }
export interface SecretaryRun {
  events: AsyncIterable<SecretaryEvent>
  close(): void
}

/** 앱 내부 AI (비서·요약·askOnce) */
export interface AiBackend {
  readonly provider: AiProvider
  ask(opts: AskOptions): Promise<AskResult>
  secretary(opts: SecretaryRunOpts): SecretaryRun
}
