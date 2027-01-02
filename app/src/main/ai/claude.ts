// Claude 공급자: Agent SDK 호출은 이 파일 안에만 있다 (직원 세션 ClaudeRuntime, 앱 내부 AI ClaudeBackend)
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'
import { app } from 'electron'
import type { HookCallback, Query, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { withLanguageTail, withLanguageTurn } from './languageRule.ts'
import type { Attachment, ClaudeModel, HelperRun, ModelChoice } from '../../shared/types'
import { helperEnded, helperStarted, isHelperTask, pruneEnded } from '../../shared/helpers.ts'
import type { RawCommand } from '../../shared/slashCommands.ts'
import { BROWSER_TOOL_PREFIX, browserToolError } from '../../shared/browserTools.ts'
import { t } from '../../shared/i18n/index.ts'
import { HIRED_ENV } from '../external'
import { contextOf } from '../sessionRotate'
import { PendingSends } from './pendingSends'
import { exeName } from '../platform'
import { LoginWatch } from '../../shared/loginError.ts'
import { STEPS_TOOL } from '../../shared/workSteps.ts'
import type { AgentRuntime, AiBackend, AskOptions, AskResult, CancelQueued, RuntimeEvent, RuntimeStartOpts, RuntimeTuning, SecretaryEvent, SecretaryRun, SecretaryRunOpts } from './types'

// SDK는 ESM 전용이라 externals로 두고 require(esm)로 불러온다
// 모듈 객체는 읽기 전용이라 복사해 둔다 — 시험이 query만 바꿔 끼워 어댑터가 SDK에 넘기는 옵션을 볼 수 있게
export const sdk = { ...createRequire(__filename)('@anthropic-ai/claude-agent-sdk') } as typeof import('@anthropic-ai/claude-agent-sdk')

/** 사무실 도구 서버만 늘 불러 두기 (다른 연결 도구는 그대로 필요할 때 찾는다) */
const withOfficeLoaded = (servers: RuntimeStartOpts['mcpServers']): RuntimeStartOpts['mcpServers'] =>
  servers.office ? { ...servers, office: Object.assign({}, servers.office, { alwaysLoad: true }) } : servers

/** 비서에게 여는 기본 도구 — 읽기만 하므로 결재 없이 */
const SECRETARY_WEB_TOOLS = ['WebSearch', 'WebFetch']

/** 설치본에서는 asar 밖으로 풀어 둔 claude 실행 파일을 직접 가리킨다 (asar 안의 파일은 실행할 수 없다) */
const CLAUDE_BINARY = app.isPackaged
  ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@anthropic-ai', `claude-agent-sdk-${process.platform}-${process.arch}`, exeName('claude'))
  : undefined

/** 앱에 들어 있는 claude CLI 경로 (로그인 확인·로그인 창 띄우기용) */
export function claudeBinaryPath() {
  if (CLAUDE_BINARY) return CLAUDE_BINARY
  const pkg = createRequire(__filename).resolve(`@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/package.json`)
  return path.join(path.dirname(pkg), exeName('claude'))
}

const MODEL_ID: Record<ClaudeModel, string | undefined> = {
  default: undefined,
  // Fable·Opus·Sonnet은 별칭이 아니라 버전까지 고정한 전체 이름으로 부른다 (화면·저장값은 'fable'·'opus'·'sonnet').
  // 별칭이 새 버전을 가리키는지와 상관없이 화면 표기(shared/modelNames.ts CLAUDE_VERSION)와 같은 모델을 쓰게 한다
  fable: 'claude-fable-5-2',
  opus: 'claude-opus-5-6',
  sonnet: 'claude-sonnet-5-6',
  haiku: 'haiku',
}
/** Claude 별칭이 아니면(Codex 모델 id 등) 기본 모델 */
export const claudeModelId = (m: ModelChoice) => (Object.hasOwn(MODEL_ID, m) ? MODEL_ID[m as ClaudeModel] : undefined)

const IMAGE_MAX_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const
type ImageType = (typeof IMAGE_TYPES)[number]

/** 지시 + 첨부 → 메시지 내용. 이미지는 직원이 직접 보도록 이미지 블록으로, 나머지는 경로를 알려 읽게 한다 */
function toContent(text: string, attachments: Attachment[]): SDKUserMessage['message']['content'] {
  if (attachments.length === 0) return text
  const images = attachments.filter((a) => (IMAGE_TYPES as readonly string[]).includes(a.mime) && a.size <= IMAGE_MAX_BYTES)
  const files = attachments.filter((a) => !images.includes(a))
  const note = [
    text,
    images.length ? `\n${t('staff.attach.images', { n: images.length, paths: images.map((a) => a.path).join(', ') })}` : '',
    files.length ? `\n${t('staff.attach.files')}\n${files.map((a) => `- ${a.name}: ${a.path}`).join('\n')}` : '',
  ].join('')
  return [
    { type: 'text', text: note },
    ...images.map((a) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: a.mime as ImageType, data: fs.readFileSync(a.path).toString('base64') } })),
  ]
}

/** 비서 질문 + 대표가 붙인 그림 → 메시지 하나짜리 입력 (그림은 직원 대화처럼 이미지 블록으로 — 크기·종류는 비서가 미리 거른다).
 *  메시지 하나를 내고 바로 끝나도 된다: SDK(0.3.304, sdk.mjs Query.streamInput)는 입력을 다 읽은 뒤
 *  hasBidirectionalNeeds()(canUseTool·SDK MCP 서버·hooks 등)면 waitForRunEnd()로 run이 끝날 때(result 뒤 idle, 또는 중단·정리)까지
 *  기다렸다가 transport.endInput()으로 stdin을 닫는다. 비서는 canUseTool·SDK MCP를 넘기므로 결재·도구 제어 응답이 끊기지 않는다.
 *  SDK를 올리면 이 동작이 그대로인지 다시 확인할 것 */
async function* secretaryInput(text: string, images: { path: string; mime: string }[]): AsyncGenerator<SDKUserMessage> {
  const blocks = images
    .filter((a) => (IMAGE_TYPES as readonly string[]).includes(a.mime))
    .flatMap((a) => {
      try {
        return [{ type: 'image' as const, source: { type: 'base64' as const, media_type: a.mime as ImageType, data: fs.readFileSync(a.path).toString('base64') } }]
      } catch {
        return []
      }
    })
  yield { type: 'user', message: { role: 'user', content: [{ type: 'text', text }, ...blocks] }, parent_tool_use_id: null }
}

/** 지시 없이 세션만 띄워 두는 입력 (명령 목록·연결 상태를 묻고 닫는 용도) */
function idleInput() {
  let release = () => {}
  const idle = new Promise<void>((r) => (release = r))
  async function* nothing(): AsyncGenerator<SDKUserMessage> {
    await idle
  }
  return { prompt: nothing(), release: () => release() }
}

const usageTotals = (modelUsage: Record<string, { inputTokens: number; cacheReadInputTokens: number; cacheCreationInputTokens: number; outputTokens: number }>) =>
  Object.values(modelUsage).reduce(
    (acc, u) => ({ tokensIn: acc.tokensIn + u.inputTokens + u.cacheReadInputTokens + u.cacheCreationInputTokens, tokensOut: acc.tokensOut + u.outputTokens }),
    { tokensIn: 0, tokensOut: 0 },
  )

/** 줄 선 지시 하나를 엔진에서 빼는 호출 — 실행 코드에는 있지만 공개 타입에는 없다 (이미 꺼내 갔으면 false) */
type CancelableQuery = Query & { cancelAsyncMessage?(uuid: string): Promise<boolean> }

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

/** 도구 하나가 끝날 때마다 대표가 그사이 한 말을 도구 결과 뒤에 붙여 준다 — 턴을 끊지 않는다. 도우미(agent_id)가 부른 도구에는 붙이지 않는다 */
export const asideHook =
  (take: (() => string | null) | undefined): HookCallback =>
  async (input) => {
    const name = input.hook_event_name
    if ((name !== 'PostToolUse' && name !== 'PostToolUseFailure') || input.agent_id !== undefined) return {}
    const additionalContext = take?.()
    return additionalContext ? { hookSpecificOutput: { hookEventName: name, additionalContext } } : {}
  }

/** 직원 1명 = 스트리밍 입력 query 1개. 지시가 오면 큐에 넣는다 */
export class ClaudeRuntime implements AgentRuntime {
  readonly provider = 'claude' as const
  private inbox: SDKUserMessage[] = []
  private wake: (() => void) | null = null
  private closed = false
  /** 세션을 다시 열 때마다 올려서 이전 입력 스트림을 끝낸다 */
  private generation = 0
  private q: Query | null = null
  /** 보냈지만 아직 결과가 오지 않은 지시 — SDK가 inbox를 바로 비우므로 따로 센다 */
  private pending = new PendingSends()
  /** 보낸 지시 원본 (결과가 오면 지운다) — 세션을 강제로 닫을 때 줄 선 지시를 다시 보내는 데 쓴다 */
  private sentMsgs = new Map<string, SDKUserMessage>()
  /** 보낼 때 받은 번호 → 다시 보내며 새로 붙인 uuid (closeKeepingQueued) — 번호로 회수할 수 있게 */
  private resentIds = new Map<string, string>()
  /** 이번 세션의 로그인 오류 상태 — 세션을 닫거나 열 때마다 새로 만든다. 결과 전에 닫힌 세션의 오류가 다음 세션 결과에 남지 않게 (#20, 한리뷰 R2) */
  private login = new LoginWatch()
  /** 이번 턴의 도우미(서브에이전트) — 도는 중 + 끝난 것. 턴이 끝나면 끝난 것을 지운다 */
  private helpers: HelperRun[] = []

  constructor(private onEvent: (e: RuntimeEvent) => void) {}

  get isOpen() {
    return this.q !== null
  }
  get queued() {
    return this.pending.count
  }
  get backlog() {
    return this.pending.behind
  }
  get isBusy() {
    return this.pending.count > 0
  }

  dropQueued() {
    this.inbox = []
    this.pending.keepOnly([])
    this.sentMsgs.clear()
    this.resentIds.clear()
  }

  send(text: string, attachments: Attachment[], id: string = crypto.randomUUID()) {
    const uuid = id as NonNullable<SDKUserMessage['uuid']>
    const msg: SDKUserMessage = { type: 'user', message: { role: 'user', content: toContent(withLanguageTurn(text), attachments) }, parent_tool_use_id: null, uuid }
    this.pending.add(uuid)
    this.sentMsgs.set(uuid, msg)
    this.inbox.push(msg)
    this.wake?.()
  }

  async cancelQueued(id: string): Promise<CancelQueued> {
    const uuid = this.resentIds.get(id) ?? id
    const at = this.inbox.findIndex((m) => m.uuid === uuid)
    if (at >= 0) this.inbox.splice(at, 1)
    else {
      if (!this.pending.waiting.includes(uuid)) return 'running'
      const q = this.q as CancelableQuery | null
      if (!q?.cancelAsyncMessage) return 'unknown'
      // null = 답을 받지 못함
      const isCut = await q.cancelAsyncMessage(uuid).catch(() => null)
      // 기다리는 사이 세션이 바뀌었으면 줄 선 지시는 새 번호로 새 세션에 옮겨져 있다 — 옛 세션의 답은 성공이든 실패든 버리고 거기서 다시 찾는다
      if (this.q !== q) return this.cancelQueued(id)
      if (isCut === null) return 'unknown'
      // false = 엔진이 이미 꺼내 갔다 (지금 턴에 합쳐진 말)
      if (!isCut) return 'running'
    }
    this.forget(uuid)
    return this.isBusy ? 'behind' : 'idle'
  }

  private forget(uuid: string) {
    this.pending.drop(uuid)
    this.pruneSent()
  }

  /** 세션에 넘긴 지시는 닫힌 세션에서 결과가 오지 않는다 — 아직 inbox에 있는 것만 다음 세션 몫으로 남긴다 */
  private forgetDelivered() {
    this.pending.keepOnly(this.inbox.flatMap((m) => (m.uuid ? [m.uuid] : [])))
    this.pruneSent()
  }

  private pruneSent() {
    const live = new Set<string>([this.pending.head, ...this.pending.waiting])
    for (const id of this.sentMsgs.keys()) if (!live.has(id)) this.sentMsgs.delete(id)
    for (const [id, uuid] of this.resentIds) if (!live.has(uuid)) this.resentIds.delete(id)
  }

  async interrupt() {
    await this.q?.interrupt()
  }

  closeKeepingQueued() {
    // 이미 세션에 넘어가 결과가 안 온 줄 선 지시(맨 앞 처리 중 지시는 뺀다) — 닫으면 결과가 오지 않으니 inbox 앞에 다시 넣는다
    const inInbox = new Set<string | undefined>(this.inbox.map((m) => m.uuid))
    // 같은 sessionId로 resume하므로 CLI가 uuid로 중복을 거를 수 있다 — 새 uuid를 붙여 다시 보낸다.
    // 주의: SDK가 줄 선 지시를 끊긴 턴에 이미 합쳤을 수 있어 일부 작업이 겹칠 수 있다(보고 중복은 없다).
    const originalOf = new Map([...this.resentIds].map(([id, uuid]) => [uuid, id]))
    const renamed: [string, string][] = []
    const redo = this.pending.waiting.flatMap((id) => {
      const m = this.sentMsgs.get(id)
      if (inInbox.has(id) || !m) return []
      const uuid = crypto.randomUUID()
      renamed.push([originalOf.get(id) ?? id, uuid])
      return [{ ...m, uuid }]
    })
    this.close()
    this.inbox.unshift(...redo)
    this.pending.replace(this.inbox.flatMap((m) => (m.uuid ? [m.uuid] : [])))
    for (const m of redo) if (m.uuid) this.sentMsgs.set(m.uuid, m)
    for (const [id, uuid] of renamed) this.resentIds.set(id, uuid)
  }

  setModel(modelId: string | undefined) {
    void this.q?.setModel(modelId)
  }

  /** 생각 깊이 null은 모델 기본으로 되돌린다. 빠른 모드는 앱 설정 그대로 */
  setTuning(tuning: RuntimeTuning) {
    this.q?.applyFlagSettings({ effortLevel: tuning.effort ?? null, fastMode: tuning.fast }).catch(() => {})
  }

  close() {
    this.generation++
    this.wake?.()
    this.q?.close()
    this.q = null
    this.login = new LoginWatch()
    this.forgetDelivered()
    this.setHelpers([]) // 세션과 함께 도우미도 끝난다
  }

  private setHelpers(next: HelperRun[]) {
    if (next === this.helpers || (next.length === 0 && this.helpers.length === 0)) return
    this.helpers = next
    this.onEvent({ type: 'helpers', helpers: next })
  }

  dispose() {
    this.closed = true
    this.wake?.()
    this.q?.close()
  }

  async loadCommands(opts: { cwd: string; skills: string[] | 'all' | undefined }): Promise<RawCommand[]> {
    if (this.q) return this.q.supportedCommands()
    const idle = idleInput()
    const probe = sdk.query({
      prompt: idle.prompt,
      options: {
        cwd: opts.cwd,
        pathToClaudeCodeExecutable: CLAUDE_BINARY,
        persistSession: false,
        settingSources: ['user', 'project', 'local'],
        skills: opts.skills,
        env: { ...process.env, [HIRED_ENV]: '1' },
      },
    })
    try {
      return await probe.supportedCommands()
    } finally {
      idle.release()
      probe.close()
    }
  }

  private async *messages(gen: number): AsyncGenerator<SDKUserMessage> {
    while (!this.closed && gen === this.generation) {
      if (this.inbox.length === 0) await new Promise<void>((r) => (this.wake = r))
      while (this.inbox.length && gen === this.generation) yield this.inbox.shift()!
    }
  }

  start(o: RuntimeStartOpts) {
    this.setHelpers([])
    const q = sdk.query({
      prompt: this.messages(this.generation),
      options: {
        cwd: o.cwd,
        pathToClaudeCodeExecutable: CLAUDE_BINARY,
        model: o.modelId,
        resume: o.resumeId ?? undefined,
        permissionMode: o.approvalMode === 'acceptEdits' ? 'acceptEdits' : 'default',
        systemPrompt: { type: 'preset', preset: 'claude_code', append: withLanguageTail(o.systemPromptAppend) },
        settingSources: ['user', 'project', 'local'],
        effort: o.tuning.effort,
        // 빠른 모드는 앱 설정이 정한다 (사용자 설정 파일 값보다 앞선다)
        settings: { fastMode: o.tuning.fast },
        // 답 글을 글자가 나오는 대로 받는다 (stream_event → textDelta)
        includePartialMessages: true,
        // 고용 직원 표시: 사용자 설정의 "질문 받기" hook이 이 세션은 건너뛴다 (질문은 canUseTool → 결재함·대신 답하기로)
        // 단계 카드: 목록을 한 번에 통째로 넘기는 TodoWrite를 쓰게 한다 — 두 설정이 함께 있어야 엔진이 이 도구를 연다
        env: { ...process.env, [HIRED_ENV]: '1', CLAUDE_CODE_ENABLE_TASKS: '0' },
        allowedTools: [STEPS_TOOL],
        // 사무실 도구는 늘 바로 쓰게 — 미뤄 두면 새 대화마다 도구 찾기(ToolSearch)로 한 번 더 오간다
        mcpServers: withOfficeLoaded(o.mcpServers),
        // 사용자·프로젝트 .mcp.json과 claude.ai 커넥터(Gmail·Slack 등)는 붙이지 않는다 — 장비 탭에서 켠 것만 (도구 설명이 매 호출마다 문맥에 실린다)
        // 플러그인·Claude Desktop·직접 추가 MCP도 strict에선 SDK가 읽지 않으므로 equipment가 설정을 읽어 위 mcpServers로 넘긴다.
        // claude.ai 커넥터는 mcpServers로 넘길 수 있는 형식(stdio·http·sse·sdk)이 아니라 붙일 수 없다 (장비 탭에 '불러올 수 없음')
        strictMcpConfig: true,
        skills: o.skills,
        disallowedTools: o.disallowedTools,
        canUseTool: (toolName, input, { signal, toolUseID }) => o.canUseTool(toolName, input, signal, toolUseID),
        hooks: {
          PreToolUse: [
            {
              hooks: [
                async (input) => {
                  if (input.hook_event_name === 'PreToolUse') {
                    // agent_id는 도우미(서브에이전트) 안에서 부른 도구일 때만 온다
                    const verdict = o.onToolUse(input.tool_name, input.tool_input, input.agent_id !== undefined, input.tool_use_id)
                    if (verdict && 'ask' in verdict) return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask' } }
                    if (verdict && 'input' in verdict) return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', updatedInput: verdict.input } }
                    if (verdict) return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: verdict.deny } }
                  }
                  return {}
                },
              ],
            },
          ],
          // 직원 본인의 턴 끝만 온다 (도우미의 끝은 SubagentStop). 이미 한 번 돌려보낸 턴이면 그대로 끝낸다
          Stop: [
            {
              hooks: [
                async (input) => {
                  if (input.hook_event_name !== 'Stop' || input.stop_hook_active) return {}
                  const reason = o.onTurnEnding?.()
                  return reason ? { decision: 'block' as const, reason } : {}
                },
              ],
            },
          ],
          SubagentStop: [
            {
              hooks: [
                async (input) => {
                  if (input.hook_event_name === 'SubagentStop' && input.last_assistant_message) o.onHelperSaid?.(input.last_assistant_message)
                  return {}
                },
              ],
            },
          ],
          PostToolUse: [{ hooks: [asideHook(o.takeAside)] }, { matcher: `${BROWSER_TOOL_PREFIX}.*`, hooks: [async (input) => (input.hook_event_name === 'PostToolUse' && o.onBrowserToolDone(input.tool_use_id, browserToolError(input.tool_response)), {})] }],
          PostToolUseFailure: [{ hooks: [asideHook(o.takeAside)] }, { matcher: `${BROWSER_TOOL_PREFIX}.*`, hooks: [async (input) => (input.hook_event_name === 'PostToolUseFailure' && o.onBrowserToolDone(input.tool_use_id, input.error || 'failed'), {})] }],
        },
      },
    })
    this.q = q
    this.login = new LoginWatch()
    void this.consume(q)
    q.supportedCommands().then(
      (raw) => this.q === q && this.onEvent({ type: 'commands', commands: raw }),
      () => {}, // 목록을 못 받아도 지시는 그대로 된다
    )
  }

  private async consume(q: Query) {
    try {
      for await (const m of q) {
        // 닫힌(교체된) 세션의 늦은 이벤트는 새 세션의 지시를 건드리지 않게 버린다
        if (this.q !== q) break
        this.translate(m)
      }
    } catch (e) {
      if (this.q === q) this.onEvent({ type: 'error', error: e })
    } finally {
      if (this.q === q) {
        // 엔진이 오류 없이 스스로 끝났는데 결과를 못 받은 지시가 남았다 — 알리지 않으면 직원이 '일하는 중'에 멈추고 대기 메시지가 영영 안 나간다
        const isCutOff = this.pending.count > 0
        this.q = null
        if (isCutOff) this.onEvent({ type: 'error', error: new Error(t('staff.err.engineEnded')) })
        this.forgetDelivered()
        this.setHelpers([])
      }
    }
  }

  private translate(m: SDKMessage) {
    const emit = this.onEvent
    if (m.type === 'rate_limit_event') return emit({ type: 'rateLimit', info: m.rate_limit_info })
    if (m.type === 'stream_event') {
      // 직원 본인의 답 글만 (도우미 안의 글은 보고가 아니다)
      const ev = m.event
      if (m.parent_tool_use_id === null && ev.type === 'content_block_delta' && ev.delta.type === 'text_delta' && ev.delta.text) emit({ type: 'textDelta', text: ev.delta.text })
      return
    }
    if (m.type === 'system' && m.subtype === 'commands_changed') return emit({ type: 'commands', commands: m.commands })
    if (m.type === 'system' && m.subtype === 'background_tasks_changed') return emit({ type: 'backgroundTasks', tasks: m.tasks.filter((task) => !task.ambient).map((task) => task.description) })
    if (m.type === 'system' && m.subtype === 'task_started') {
      if (isHelperTask(m)) this.setHelpers(helperStarted(this.helpers, { id: m.task_id, title: m.description, at: Date.now() }))
      return
    }
    if (m.type === 'system' && m.subtype === 'task_notification') return this.setHelpers(helperEnded(this.helpers, m.task_id, Date.now()))
    if (m.type === 'system' && m.subtype === 'init') return emit({ type: 'init', sessionId: m.session_id, terminalOnly: m.terminal_slash_commands ?? [] })
    if (m.type === 'assistant') {
      const ctx = contextOf(m.message.usage)
      if (ctx) emit({ type: 'context', tokens: ctx })
      // 로그인 안 됨 글(영어 원문)은 보고로 남기지 않는다 — 결과에서 쉬운 안내로 바꿔 오류로 넘긴다 (#20)
      if (this.login.see(m.error)) return
      for (const b of m.message.content) {
        if (b.type === 'text' && b.text.trim()) emit({ type: 'text', text: b.text })
        if (b.type === 'tool_use' && EDIT_TOOLS.has(b.name)) {
          const input = b.input as Record<string, unknown>
          const file = input.file_path ?? input.notebook_path
          if (typeof file === 'string') emit({ type: 'fileTouched', path: file })
        }
      }
      return
    }
    if (m.type === 'result') {
      // 이 턴이 처리한 지시를 먼저 지운다 — 결과를 받은 쪽이 queued로 "남은 지시가 있나"를 본다
      this.pending.settle(m.user_message_uuids ?? (m.user_message_uuid ? [m.user_message_uuid] : undefined))
      this.pruneSent()
      // API 오류는 subtype success·is_error true로 온다 ("API Error: Can't reach the API server … (ENOTFOUND)", "API Error: 500 …") — 실패로 넘긴다.
      // 받는 쪽은 결과 글을 오류 사유로 쓰고, 인터넷 오류면 받은 일을 보관했다가 이어 간다
      // 로그인 안 됨도 실패로 — 받는 쪽은 결과 글(4개 언어 안내)을 오류 사유로 보여 준다 (#20)
      const isLoginFail = this.login.settle(m.is_error, m.subtype === 'success' ? m.result : '')
      emit({ type: 'result', ok: m.subtype === 'success' && !m.is_error && !isLoginFail, subtype: m.subtype, text: isLoginFail ? t('claude.loginNeeded.staff') : m.subtype === 'success' ? m.result : '', numTurns: m.num_turns, costUsd: m.total_cost_usd, ...usageTotals(m.modelUsage) })
      this.setHelpers(pruneEnded(this.helpers))
    }
  }
}

const tierModel = (o: { tier: 'light' | 'standard'; model?: ModelChoice }): ModelChoice => o.model ?? (o.tier === 'light' ? 'haiku' : 'default')

export class ClaudeBackend implements AiBackend {
  readonly provider = 'claude' as const

  /** 도구 없이 한 번만 답을 받는 호출 (회의 발언·보고서 요약). 비용은 호출한 쪽에서 기록한다 */
  async ask(opts: AskOptions): Promise<AskResult> {
    const q = sdk.query({
      prompt: opts.prompt,
      options: {
        cwd: opts.cwd,
        pathToClaudeCodeExecutable: CLAUDE_BINARY,
        model: claudeModelId(tierModel(opts)),
        tools: [],
        maxTurns: 1,
        persistSession: false,
        // 기다리는 쪽이 시간 초과로 포기하면 호출도 멈춘다 (비서 대신 답하기)
        abortController: opts.abortController,
        permissionMode: 'dontAsk',
        settingSources: [],
        systemPrompt: opts.system,
      },
    })
    let text = ''
    let costUsd = 0
    let tokensIn = 0
    let tokensOut = 0
    const login = new LoginWatch()
    for await (const m of q) {
      if (m.type === 'rate_limit_event') opts.onRateLimit?.(m.rate_limit_info)
      if (m.type === 'assistant') login.see(m.error)
      if (m.type === 'result') {
        // 로그인 안 됨 글을 답으로 쓰지 않는다 — 던져서 다른 공급자(Codex)로 넘기거나 부른 쪽이 실패로 처리한다 (#20)
        if (login.settle(m.is_error, m.subtype === 'success' ? m.result : '')) throw new Error(m.subtype === 'success' ? m.result : 'authentication_failed')
        if (m.subtype === 'success') text = m.result
        costUsd = m.total_cost_usd
        ;({ tokensIn, tokensOut } = usageTotals(m.modelUsage))
      }
    }
    return { text: text.trim(), costUsd, tokensIn, tokensOut }
  }

  /** 비서: 질문 하나 = 새 query 하나 (세션을 이어 쓰지 않는다) */
  secretary(o: SecretaryRunOpts): SecretaryRun {
    const q = sdk.query({
      prompt: o.images?.length ? secretaryInput(o.prompt, o.images) : o.prompt,
      options: {
        cwd: o.cwd,
        pathToClaudeCodeExecutable: app.isPackaged ? claudeBinaryPath() : undefined,
        persistSession: false,
        // 모델 고정(사용자 기본값이 비싼 모델일 수 있다)·턴·비용 상한 (한리뷰 M1)
        model: claudeModelId(tierModel(o)),
        maxTurns: o.maxTurns,
        maxBudgetUsd: o.maxBudgetUsd,
        // 기본 도구(파일 읽기·쓰기·Bash)는 주지 않는다 — 비서 MCP 도구와, 설정이 켜져 있으면 웹 검색·웹 읽기만
        tools: o.webSearch ? [...SECRETARY_WEB_TOOLS] : [],
        settingSources: [],
        mcpServers: { [o.toolsName]: o.tools },
        systemPrompt: o.system,
        ...(o.takeAside ? { hooks: { PostToolUse: [{ hooks: [asideHook(o.takeAside)] }], PostToolUseFailure: [{ hooks: [asideHook(o.takeAside)] }] } } : {}),
        canUseTool: async (toolName) =>
          toolName.startsWith(`mcp__${o.toolsName}__`) || (o.webSearch && SECRETARY_WEB_TOOLS.includes(toolName)) ? { behavior: 'allow' } : { behavior: 'deny', message: '비서는 이 도구를 쓸 수 없어요.' },
      },
    })
    async function* events(): AsyncGenerator<SecretaryEvent> {
      for await (const m of q) {
        if (m.type === 'assistant') {
          // 로그인 안 됨: 영어 원문 대신 비서가 쉬운 안내를 띄운다 (#20)
          if (m.error === 'authentication_failed') {
            yield { type: 'loginNeeded' }
            continue
          }
          for (const b of m.message.content) {
            if (b.type === 'text' && b.text.trim()) yield { type: 'text', text: b.text.trim() }
            if (b.type === 'tool_use') yield { type: 'tool', name: b.name, input: b.input as Record<string, unknown> }
          }
        } else if (m.type === 'result') {
          const subtype = m.subtype === 'success' ? 'success' : m.subtype === 'error_max_turns' ? 'max_turns' : m.subtype === 'error_max_budget_usd' ? 'max_budget' : 'error'
          yield { type: 'result', subtype, costUsd: m.total_cost_usd, ...usageTotals(m.modelUsage) }
        }
      }
    }
    return { events: events(), close: () => q.close() }
  }
}

/**
 * 연결 도구 확인 (Claude 전용 — claude.ai 커넥터): 장비 제한 없이 Claude를 잠깐 띄워 MCP 서버 상태를 묻고 닫는다.
 * 지시를 보내지 않아 모델 비용은 들지 않는다. 한 번도 못 받으면 null (그때까지 받은 마지막 목록을 돌려준다)
 */
export async function probeMcpStatus(cwd: string, timeoutMs = 20_000) {
  const idle = idleInput()
  const probe = sdk.query({
    prompt: idle.prompt,
    options: { cwd, pathToClaudeCodeExecutable: CLAUDE_BINARY, persistSession: false, settingSources: ['user', 'project', 'local'], env: { ...process.env, [HIRED_ENV]: '1' } },
  })
  // claude.ai 커넥터는 띄우고 1~2초 뒤에야 목록에 오른다 — 3초가 지나고 연결 중(pending)이 없고 두 번 연달아 같으면 끝
  const startedAt = Date.now()
  let last: Awaited<ReturnType<Query['mcpServerStatus']>> | null = null
  try {
    while (Date.now() - startedAt < timeoutMs) {
      const now = await probe.mcpServerStatus()
      const same = last !== null && last.map((m) => `${m.name}:${m.status}`).join() === now.map((m) => `${m.name}:${m.status}`).join()
      last = now
      if (Date.now() - startedAt >= 3000 && same && now.every((m) => m.status !== 'pending')) break
      await new Promise((r) => setTimeout(r, 1000))
    }
    return last
  } catch {
    return last
  } finally {
    idle.release()
    probe.close()
  }
}

/**
 * 클로드 모델 별칭이 실제로 이어진 모델 이름 (SDK supportedModels — 글을 보내지 않아 비용이 들지 않는다).
 * 못 받으면 null — 부르는 쪽이 앱에 적어 둔 이름(shared/modelNames.ts)을 쓴다
 */
export async function probeClaudeModels(cwd: string, timeoutMs = 15_000): Promise<{ id: string; displayName: string; description: string; resolvedModel?: string }[] | null> {
  const idle = idleInput()
  const probe = sdk.query({
    prompt: idle.prompt,
    options: { cwd, pathToClaudeCodeExecutable: CLAUDE_BINARY, persistSession: false, settingSources: [], env: { ...process.env, [HIRED_ENV]: '1' } },
  })
  const timer = setTimeout(() => probe.close(), timeoutMs)
  try {
    const list = await probe.supportedModels()
    return list.map((m) => ({ id: m.value, displayName: m.displayName, description: m.description, resolvedModel: m.resolvedModel }))
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    idle.release()
    probe.close()
  }
}
