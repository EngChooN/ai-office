import type { ToolDecision, RuntimeEvent, RuntimeTuning } from './types.ts'
import { codexTierModel } from './aiSelect.ts'
import { codexCostUsd, type CodexUsage } from './codexPricing.ts'
import { codexFamily, splitCodexModels } from '../../shared/modelNames.ts'

// Codex app-server 알림·승인 요청 → 공급자 중립 이벤트/도구 판정. 프로세스 없이 테스트할 수 있게 순수 함수로 둔다.
// 이름·필드는 app-server 0.164 실측 기준 (스키마 생성기가 번들에 없어 실제 응답으로 확인했다).

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** MCP 도구 호출 승인은 MCP 'elicitation' 요청으로 온다 (_meta.codex_approval_kind = mcp_tool_call) */
export const MCP_ELICITATION_METHOD = 'mcpServer/elicitation/request'
export const CODEX_APPROVAL_METHODS = ['item/commandExecution/requestApproval', 'item/fileChange/requestApproval', MCP_ELICITATION_METHOD] as const

/** 한 세션(스레드)의 변환 상태 */
export interface CodexState {
  model: string | undefined
  /** 스레드 시작부터의 누적 토큰 (재개해도 이어진다) */
  usage: CodexUsage
  /** 진행 중인 파일 변경 아이템 → 바뀌는 경로 (승인 요청에는 경로가 없다) */
  fileChanges: Map<string, string[]>
  /** 마지막 도구 호출·예고(commentary) 뒤에 최종 답(final_answer)이 아직 없다 — 이 상태로 턴이 끝나면 예고만 하고 멈춘 것 */
  awaitingFinal: boolean
  /** 도우미(하위 에이전트) 대화별 누적 토큰 — 비용·토큰은 직원 대화와 합쳐 알린다 */
  helperUsage: Map<string, CodexUsage>
}

export const newCodexState = (model?: string): CodexState => ({
  model,
  usage: { inputTokens: 0, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0 },
  fileChanges: new Map(),
  awaitingFinal: false,
  helperUsage: new Map(),
})

/** 직원 대화 + 도우미 대화 누적 토큰 */
export function totalUsage(state: CodexState): CodexUsage {
  const sum = { ...state.usage }
  for (const u of state.helperUsage.values()) {
    sum.inputTokens += u.inputTokens
    sum.cachedInputTokens += u.cachedInputTokens
    sum.cacheWriteInputTokens += u.cacheWriteInputTokens
    sum.outputTokens += u.outputTokens
  }
  return sum
}

/**
 * 직원 본인 대화가 아닌 도우미(하위 에이전트) 대화의 알림인가. Codex는 도우미 대화의 답 글·턴 시작/끝·토큰도 같은 연결로 보낸다 (실제 Codex 0.164로 확인) —
 * 그대로 받으면 도우미 답이 직원 답으로 나가고 도우미 턴 끝이 직원 턴 끝으로 잡힌다
 */
export const isHelperThread = (params: Json, mainId: string | null) => mainId !== null && typeof params.threadId === 'string' && params.threadId !== mainId

/** 도우미 대화의 알림 → 누적 토큰만 적어 둔다 (나머지는 직원 대화에 넘기지 않는다) */
export function noteHelperUsage(method: string, params: Json, state: CodexState) {
  if (method === 'thread/tokenUsage/updated') state.helperUsage.set(str(params.threadId), usageOf(obj(params.tokenUsage).total))
}

const usageOf = (v: unknown): CodexUsage => {
  const u = obj(v)
  return { inputTokens: num(u.inputTokens), cachedInputTokens: num(u.cachedInputTokens), cacheWriteInputTokens: num(u.cacheWriteInputTokens), outputTokens: num(u.outputTokens) }
}

const changePaths = (item: Json): string[] => (Array.isArray(item.changes) ? item.changes.map((c) => str(obj(c).path)).filter(Boolean) : [])

/** 파일 변경의 바뀐 줄 수. 고친 파일은 diff(@@ …)로, 새 파일은 내용 그대로 온다. 모르면 0 */
const changedLines = (item: Json): number =>
  (Array.isArray(item.changes) ? item.changes : []).reduce((n: number, c) => {
    const lines = str(obj(c).diff).split('\n')
    return n + (lines.some((l) => l.startsWith('@@')) ? lines.filter((l) => /^[+-](?![+-]{2} )/.test(l)).length : lines.filter(Boolean).length)
  }, 0)

/** 도구 이름·입력을 결재 흐름(Claude 도구 이름)에 맞춘다. 직원 장비·결재 규칙이 그대로 통하도록 */
export function toolOfItem(item: Json): { toolName: string; input: Record<string, unknown> } | null {
  switch (item.type) {
    case 'commandExecution':
      return { toolName: 'Bash', input: { command: commandText(item) } }
    case 'fileChange': {
      const paths = changePaths(item)
      const lines = changedLines(item)
      return { toolName: 'Edit', input: { file_path: paths[0] ?? '', ...(paths.length > 1 ? { files: paths } : {}), ...(lines ? { changed_lines: lines } : {}) } }
    }
    case 'mcpToolCall':
      // 내장 앱 도구의 웹 검색(codex_apps.search_service.web_run)은 웹 검색으로 본다 — '웹 없음' 장비가 막을 수 있게
      if (str(item.server) === 'codex_apps' && /web/i.test(str(item.tool))) return { toolName: 'WebSearch', input: obj(item.arguments) }
      return { toolName: `mcp__${str(item.server)}__${str(item.tool)}`, input: obj(item.arguments) }
    case 'webSearch':
      return { toolName: 'WebSearch', input: { query: str(item.query) } }
    default:
      return null
  }
}

/** 명령 문자열: 셸 감싸기(`/bin/zsh -lc "…"`)를 벗기고 실제 명령만 보인다 */
export function commandText(item: Json): string {
  const actions = Array.isArray(item.commandActions) ? item.commandActions.map((a) => str(obj(a).command)).filter(Boolean) : []
  return actions.length ? actions.join(' && ') : str(item.command)
}

/** 승인 요청 → 도구 판정 입력. 알 수 없는 요청이면 null (호출한 쪽이 거절한다) */
export function approvalTool(method: string, params: Json, state: CodexState): { toolName: string; input: Record<string, unknown> } | null {
  if (method === 'item/commandExecution/requestApproval') return toolOfItem({ type: 'commandExecution', command: params.command, commandActions: params.commandActions })
  if (method === 'item/fileChange/requestApproval') {
    const paths = state.fileChanges.get(str(params.itemId)) ?? []
    return toolOfItem({ type: 'fileChange', changes: paths.map((path) => ({ path })) })
  }
  if (method === MCP_ELICITATION_METHOD) {
    const meta = obj(params._meta)
    if (meta.codex_approval_kind !== 'mcp_tool_call') return null
    // 도구 이름은 메시지(`Allow the <서버> MCP server to run tool "<도구>"?`)에만 있다
    const tool = /run tool "(.+)"/.exec(str(params.message))?.[1]
    return tool ? { toolName: `mcp__${str(params.serverName)}__${tool}`, input: obj(meta.tool_params) } : null
  }
  return null
}

/** 결재 결과 → app-server 응답. 거절(+중단)이면 턴을 끊는 cancel */
export function approvalResponse(d: ToolDecision, method?: string) {
  const answer = d.behavior === 'allow' ? 'accept' : d.interrupt ? 'cancel' : 'decline'
  return method === MCP_ELICITATION_METHOD ? { action: answer, content: null } : { decision: answer }
}

/**
 * 직원 결재 방식 → Codex 승인 정책. 파일 쓰기는 작업 폴더 안으로 가둔다.
 * Claude의 acceptEdits는 파일 수정만 자동이고 셸은 묻는다 — Codex의 on-request는 셸을 묻지 않고 돌리므로 두 방식 모두 untrusted로 두고,
 * acceptEdits의 파일 수정 자동 승인은 승인 요청을 받는 쪽(codex.ts onRequest)에서 한다
 */
/**
 * 생각 깊이·빠른 모드 → turn/start 칸. Codex는 턴에 준 값을 다음 턴에도 이어 쓴다 (실제 Codex 0.164로 확인):
 * - 빠른 모드: model/list의 serviceTiers가 알려 주는 'priority' 등급. null을 보내면 보통('default')으로 돌아간다
 * - 생각 깊이: null을 보내도 앞 턴 값이 남는다 — '기본'은 모델 기본값(defaultReasoningEffort)을 명시해 되돌린다. 모르면 null
 */
export const tuningParams = (t: RuntimeTuning, modelDefaultEffort?: string) => ({ effort: t.effort ?? modelDefaultEffort ?? null, serviceTier: t.fast ? 'priority' : null })

/** model/list에서 고른 모델의 기본 생각 깊이 */
export const modelDefaultEffort = (list: { id: string; defaultReasoningEffort?: string }[], model: string | undefined) => list.find((m) => m.id === model)?.defaultReasoningEffort

export function approvalSettings(_mode: 'ask' | 'acceptEdits') {
  return { approvalPolicy: 'untrusted', sandbox: 'workspace-write' } as const
}

/** 셸 네트워크 허용 시 app-server 프로세스에 넘기는 -c 설정 (workspace-write 샌드박스의 network_access) */
export const shellNetworkArgs = (on: boolean | undefined): string[] => (on ? ['-c', 'sandbox_workspace_write.network_access=true'] : [])

/** 단계 카드: 계획 도구(update_plan)는 기본이 꺼짐이라 켜야 turn/plan/updated 알림이 온다 (실제 Codex 0.178로 확인) */
export const PLAN_TOOL_ARGS = ['-c', 'tools.update_plan={enabled=true}']

/**
 * Codex 자체 질문 도구(request_user_input_async)를 끈다 — 부르면 곧바로 돌아오고 선택지는 글로만 와서, 직원이 답을 못 받은 채 턴을 끝내거나 1분씩 자며 기다린다.
 * 멈춰 기다리는 request_user_input은 기본 모드에서 개발 중 기능이라 쓰지 않는다. 대신 사무실 도구 ask_user로 묻게 한다 (실제 Codex 0.178로 확인)
 */
export const NATIVE_ASK_OFF_ARGS = ['-c', 'tools.experimental_request_user_input={enabled=false}']

/**
 * model/list 결과에서 모델을 고른다: 요청한 모델이 목록에 있으면 그것, 아니면 기본(isDefault), 그것도 없으면 첫 번째.
 * 골라 둔 GPT 모델이 목록에서 빠졌으면(예: gpt-5.6-terra) 같은 계열의 지금 세대로, 계열을 모르면(gpt-5.5) 속 작업과 같은 규칙으로 — 말없이 가장 비싼 기본(Astra)으로 넘어가지 않게
 */
export function pickModel(list: { id: string; isDefault?: boolean; hidden?: boolean }[], wanted: string | undefined): string | undefined {
  if (wanted && list.some((m) => m.id === wanted)) return wanted
  const visible = list.filter((m) => !m.hidden)
  const base = (visible.find((m) => m.isDefault) ?? list.find((m) => m.isDefault) ?? visible[0] ?? list[0])?.id
  if (!base || !wanted?.startsWith('gpt-')) return base
  const ids = visible.map((m) => m.id)
  const family = codexFamily(wanted)
  return (family && splitCodexModels(ids, '').current.find((id) => codexFamily(id) === family)) || codexTierModel('standard', ids, base)
}

/** 한 턴의 상태 → result 이벤트의 subtype */
export const turnSubtype = (status: string) => (status === 'completed' ? 'success' : status === 'interrupted' ? 'interrupted' : 'error')

/** "~살펴볼게요"·"~로 분류하고" 같은 예고 한 줄인가 — 여러 줄이거나 링크가 있거나 긴 글은 답 본문일 수 있어 아니다 */
export const isPreamble = (text: string) => text.length <= 200 && !text.includes('\n') && !/https?:\/\/|\]\(/.test(text)

const TOOL_ITEMS = ['mcpToolCall', 'commandExecution', 'fileChange', 'webSearch']

/** 도구 호출이나 예고(commentary) 뒤 최종 답 없이 턴이 완료됐는가 */
export const endedBeforeFinal = (method: string, params: Json, state: CodexState) => method === 'turn/completed' && str(obj(params.turn).status) === 'completed' && state.awaitingFinal

/** 알림 하나 → 중립 이벤트들 (상태는 state에 쌓는다) */
export function translateNotification(method: string, params: Json, state: CodexState): RuntimeEvent[] {
  if (method === 'item/started') {
    const item = obj(params.item)
    if (item.type === 'fileChange') state.fileChanges.set(str(item.id), changePaths(item))
    if (TOOL_ITEMS.includes(str(item.type))) state.awaitingFinal = true
    return []
  }
  // 쓰고 있는 답 글 — 다 쓰면 item/completed로 전체 글이 한 번 더 온다
  if (method === 'item/agentMessage/delta') return str(params.delta) ? [{ type: 'textDelta', text: str(params.delta) }] : []
  if (method === 'item/completed') {
    const item = obj(params.item)
    if (item.type === 'agentMessage' && str(item.text).trim()) state.awaitingFinal = item.phase === 'commentary'
    if (item.type === 'agentMessage') return str(item.text).trim() ? [{ type: 'text', text: str(item.text), ...(item.phase === 'commentary' ? { phase: 'commentary' as const } : {}) }] : []
    if (item.type === 'fileChange') {
      const paths = changePaths(item)
      state.fileChanges.delete(str(item.id))
      return item.status === 'completed' ? paths.map((path) => ({ type: 'fileTouched' as const, path })) : []
    }
    return []
  }
  // 계획 전체가 매번 통째로 온다: { plan: [{ step, status: pending | inProgress | completed }], explanation }
  if (method === 'turn/plan/updated') return [{ type: 'steps', input: { plan: params.plan } }]
  if (method === 'thread/tokenUsage/updated') {
    const tu = obj(params.tokenUsage)
    state.usage = usageOf(tu.total)
    const last = usageOf(tu.last)
    return last.inputTokens ? [{ type: 'context', tokens: last.inputTokens }] : []
  }
  if (method === 'turn/completed') {
    const turn = obj(params.turn)
    const status = str(turn.status)
    const items = Array.isArray(turn.items) ? turn.items.map(obj) : []
    const finals = items.filter((i) => i.type === 'agentMessage' && str(i.text).trim())
    const final = finals.find((i) => i.phase === 'final_answer') ?? finals[finals.length - 1]
    const usage = totalUsage(state)
    return [
      {
        type: 'result',
        ok: status === 'completed',
        subtype: turnSubtype(status),
        text: status === 'completed' ? str(final?.text) : '',
        numTurns: 1,
        costUsd: codexCostUsd(state.model, usage),
        tokensIn: usage.inputTokens,
        tokensOut: usage.outputTokens,
      },
    ]
  }
  if (method === 'error') {
    const err = obj(params.error)
    // 재시도 예정이면 곧 이어지는 알림을 기다린다
    return params.willRetry ? [] : [{ type: 'error', error: str(err.message) || '알 수 없는 Codex 오류' }]
  }
  return []
}
