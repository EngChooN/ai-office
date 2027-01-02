import { codexExitError, limitInputOf } from '../../shared/codexExit.ts'
import path from 'node:path'
import { withLanguageTail, withLanguageTurn } from './languageRule.ts'
import fs from 'node:fs'
import { spawn, type ChildProcessByStdio } from 'node:child_process'
import type { Readable, Writable } from 'node:stream'
import { app } from 'electron'
import type { Attachment, HelperRun } from '../../shared/types'
import type { RawCommand } from '../../shared/slashCommands.ts'
import { HIRED_ENV } from '../external'
import { exeName } from '../platform'
import { codexDisabledMcp, codexMcpConfig } from './codexMcp'
import { codexAssets, codexQuery, codexSlash, type CodexSlash, codexSkillRoots, parseRateLimits, parseSkills, skillsAsCommands } from './codexAssets'
import { codexCostUsd } from './codexPricing'
import { approvalResponse, approvalSettings, approvalTool, isHelperThread, newCodexState, noteHelperUsage, totalUsage, tuningParams, modelDefaultEffort, pickModel, shellNetworkArgs, PLAN_TOOL_ARGS, NATIVE_ASK_OFF_ARGS, toolOfItem, translateNotification, CODEX_APPROVAL_METHODS, type CodexState } from './codexEvents'
import { codexHelperActivity, pruneEnded } from '../../shared/helpers.ts'
import { BROWSER_EQUIPMENT, browserToolError } from '../../shared/browserTools.ts'
import { t } from '../../shared/i18n/index.ts'
import { serviceById } from '../../shared/serviceCatalog.ts'
import { faultInfoOf, StderrRing, type FaultInfo } from '../../shared/faultTriage.ts'
import { editNeedsAsk } from '../../shared/autoApprove.ts'
import type { AgentRuntime, CancelQueued, RateLimitInfo, RuntimeEvent, RuntimeStartOpts, RuntimeTuning } from './types'

/** Codex app-server 패키지 폴더 (bin/codex-app-server + bin/codex-code-mode-host + codex-path/rg).
 * 설치본: Resources/codex. 개발: AI_OFFICE_CODEX_DIR 또는 app/vendor/codex/<플랫폼>-<arch> (scripts/fetch-codex.mts 가 받는다) */
export function codexPackageDir() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'codex')
  return process.env.AI_OFFICE_CODEX_DIR ?? path.join(app.getAppPath(), 'vendor', 'codex', `${process.platform}-${process.arch}`)
}

export const codexBinaryPath = () => path.join(codexPackageDir(), 'bin', exeName('codex-app-server'))

const CLIENT_INFO = { name: 'ai-office', title: 'AI Office', version: '0' }
/** 마지막 지시 뒤 Codex가 목표(/goal)로 스스로 이어 갈 수 있는 턴 수 — 넘으면 목표를 멈춘다 (끝을 못 내면 몇 초마다 끝없이 돈다) */
export const GOAL_AUTO_TURN_MAX = 20
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

type Json = Record<string, unknown>
interface Rpc {
  id?: number | string
  method?: string
  result?: unknown
  error?: { message?: string }
  params?: Json
}

/** 지시 + 첨부 → turn/start 입력. 이미지는 직접 보게, 나머지는 경로를 알려 읽게 한다 */
export function toCodexInput(text: string, attachments: Attachment[]) {
  const files = attachments.filter((a) => !IMAGE_TYPES.includes(a.mime))
  const note = files.length ? `${text}\n\n${files.map((a) => `- ${a.name}: ${a.path}`).join('\n')}` : text
  return [
    { type: 'text', text: note, text_elements: [] },
    ...attachments.filter((a) => IMAGE_TYPES.includes(a.mime)).map((a) => ({ type: 'localImage', path: a.path })),
  ]
}

/** 직원 1명 = app-server 프로세스 1개 + 스레드 1개. 지시는 큐에 쌓고 턴이 끝나면 다음을 보낸다 */
export class CodexRuntime implements AgentRuntime {
  readonly provider = 'codex' as const
  private child: ChildProcessByStdio<Writable, Readable, Readable> | null = null
  private inbox: { id: string; text: string; attachments: Attachment[]; slash?: CodexSlash }[] = []
  private opts: RuntimeStartOpts | null = null
  private modelId: string | undefined
  /** state.model을 고를 때 요청했던 모델 (undefined = Codex 기본) — 요청이 바뀌면 다시 고른다 */
  private modelAsked: string | undefined
  private tuning: RuntimeTuning = { fast: false }
  /** 지금 모델의 기본 생각 깊이 ('기본'으로 되돌릴 때 명시해 보낸다) */
  private defaultEffort: string | undefined
  private state: CodexState = newCodexState()
  private threadId: string | null = null
  private turnId: string | null = null
  private turnActive = false
  /** 이번 지시에서 이미 한 번 돌려보냈다 */
  private isNudged = false
  private interruptPending = false
  /** 대표 말을 지금 턴에 넣는 중 / 이 턴은 받지 않는다 (정리·검토 명령 턴) */
  private isSteering = false
  private unsteerable: string | null = null
  /** 세션을 다시 열 때마다 올려서 이전 프로세스의 늦은 이벤트를 버린다 */
  private generation = 0
  private nextId = 0
  private pending = new Map<number, (r: Rpc) => void>()
  /** onToolUse가 막으라고 한 아이템 → 사유 (승인 요청에서 거절한다) */
  private denied = new Map<string, string>()
  /** 승인 요청이 도착한 항목 — 막아야 하는 도구가 승인 없이 돌고 있는지 가려낸다 */
  private asked = new Set<string>()
  private aborts = new Set<AbortController>()
  private skillCleanup: (() => void) | null = null
  private skillRoots: string[] = []
  /** 마지막 지시 뒤 Codex가 목표로 스스로 연 턴 수 — GOAL_AUTO_TURN_MAX에 닿으면 목표를 멈춘다 */
  private autoTurns = 0
  /** 한도를 넘어 Codex가 연 목표 턴을 끊는 중 — 그 턴의 알림은 버린다 */
  private quietStop = false
  /** 마지막 한도 알림 — 오류 출력 없이 꺼졌을 때 꺼짐 문구에 붙인다 (이슈 #23) */
  private lastLimit: RateLimitInfo | null = null
  /** 지금 도는 도우미(하위 에이전트) — 직원 대화의 subAgentActivity로 고친다 */
  private helpers: HelperRun[] = []
  /** 도우미 대화 → 진행 중인 턴 (막아야 하는 도구를 쓰면 그 도우미 턴만 끊는다) */
  private helperTurns = new Map<string, string>()

  constructor(private onEvent: (e: RuntimeEvent) => void) {}

  get isOpen() {
    return this.child !== null
  }
  get queued() {
    return this.inbox.length
  }
  get backlog() {
    return this.inbox.length
  }
  get isBusy() {
    return this.turnActive || this.inbox.length > 0
  }

  dropQueued() {
    this.inbox = []
  }

  async cancelQueued(id: string): Promise<CancelQueued> {
    const at = this.inbox.findIndex((x) => x.id === id)
    if (at < 0) return 'running'
    this.inbox.splice(at, 1)
    return this.isBusy ? 'behind' : 'idle'
  }

  send(text: string, attachments: Attachment[], id: string = crypto.randomUUID()) {
    this.autoTurns = 0
    this.inbox.push({ id, text, attachments, slash: codexSlash(text) ?? undefined })
    void this.pump()
  }

  poke() {
    void this.steer()
  }

  /** 일하는 중에 대표가 한 말을 지금 턴에 끼워 넣는다 (turn/steer — 턴을 끊지 않는다). 못 넣으면 되돌려 일이 끝난 뒤 전한다 */
  private async steer() {
    const turnId = this.turnId
    if (this.isSteering || !this.threadId || !turnId || !this.turnActive || this.interruptPending || this.quietStop || this.unsteerable === turnId) return
    const text = this.opts?.takeAside?.()
    if (!text) return
    const { opts, generation } = this
    this.isSteering = true
    const r = await this.call('turn/steer', { threadId: this.threadId, expectedTurnId: turnId, input: toCodexInput(text, []) })
    if (generation !== this.generation) return
    this.isSteering = false
    if (r.error) {
      this.unsteerable = turnId
      opts?.onAsideMissed?.()
    } else void this.steer() // 그사이 또 온 말
  }

  async interrupt() {
    // 기다리던 결재는 먼저 걷는다 (Claude SDK는 중단 때 canUseTool 신호를 끊는다 — 안 하면 결재함에 남는다)
    this.abortApprovals()
    if (!this.threadId || !this.turnActive) return
    // turn/start 응답 전이라 turnId가 아직 없으면 turn/started를 받는 대로 중단한다
    if (!this.turnId) return void (this.interruptPending = true)
    await this.call('turn/interrupt', { threadId: this.threadId, turnId: this.turnId }).catch(() => {})
  }

  setModel(modelId: string | undefined) {
    this.modelId = modelId
  }

  /** 다음 turn/start부터 — 턴마다 명시해 보낸다 */
  setTuning(tuning: RuntimeTuning) {
    this.tuning = tuning
  }

  close() {
    this.generation++
    for (const a of this.aborts) a.abort()
    this.aborts.clear()
    this.child?.kill()
    this.child = null
    this.skillCleanup?.()
    this.skillCleanup = null
    this.threadId = null
    this.turnId = null
    this.turnActive = false
    this.interruptPending = false
    this.quietStop = false
    this.helperTurns.clear()
    this.setHelpers([]) // 세션과 함께 도우미도 끝난다
    for (const r of this.pending.values()) r({ error: { message: 'closed' } })
    this.pending.clear()
  }

  private setHelpers(next: HelperRun[]) {
    if (next === this.helpers || (next.length === 0 && this.helpers.length === 0)) return
    this.helpers = next
    this.onEvent({ type: 'helpers', helpers: next })
  }

  private abortApprovals() {
    for (const a of this.aborts) a.abort()
    this.aborts.clear()
  }

  /** Codex는 줄 선 지시를 앱 쪽 inbox에 두므로 닫아도 남는다 */
  closeKeepingQueued() {
    this.close()
  }

  dispose() {
    this.inbox = []
    this.close()
  }

  /** 기본 명령(/compact·/review·/goal)은 앱이 연결해 두고, 나머지는 스킬 목록으로 채운다 (프로젝트 스킬까지 보려고 작업 폴더로 한 번 묻는다) */
  async loadCommands(opts: { cwd: string }): Promise<RawCommand[]> {
    const [r] = await codexQuery(codexBinaryPath(), [['skills/list', { cwds: [opts.cwd] }]])
    return skillsAsCommands(r ? parseSkills(r) : codexAssets.skills)
  }

  start(o: RuntimeStartOpts) {
    this.opts = o
    this.modelId = o.modelId
    this.tuning = o.tuning
    this.state = newCodexState(o.modelId)
    const gen = this.generation
    try {
      const binary = codexBinaryPath()
      if (!fs.existsSync(binary)) throw new Error('Codex 실행 파일을 찾지 못했습니다')
      // 장비·office MCP는 -c 인자로 넘기고 비밀 값은 환경 변수로 (사용자 config.toml의 MCP는 Codex가 따로 읽는다)
      // 사용자 Codex 설정의 MCP 서버는 장비로 고른 것만 켠다
      const mcp = codexMcpConfig(o.mcpServers, codexDisabledMcp(codexAssets.mcp.map((m) => m.name), o.selectedMcp, o.mcpServers, (n) => serviceById(n) !== undefined))
      // 장비의 Claude 형식 스킬을 Codex가 읽도록 (open에서 skills/extraRoots/set)
      this.skillCleanup?.()
      const skills = codexSkillRoots(o.cwd, o.skills)
      this.skillRoots = skills.roots
      this.skillCleanup = skills.cleanup
      // 장비에서 웹을 막았으면 Codex 웹 검색을 끈다. 내장 앱 도구(codex_apps)의 web_run으로도 검색이 되므로 features.apps도 함께 끈다 (실제 Codex 0.164로 확인)
      const noWeb = o.disallowedTools.some((x) => x === 'WebSearch' || x === 'WebFetch')
      const child = spawn(binary, [...mcp.args, ...(noWeb ? ['-c', 'web_search="disabled"', '-c', 'features.apps=false'] : []), ...shellNetworkArgs(o.shellNetwork), ...PLAN_TOOL_ARGS, ...NATIVE_ASK_OFF_ARGS], { cwd: o.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, ...mcp.env, [HIRED_ENV]: '1' } })
      this.child = child
      const ring = new StderrRing()
      child.stderr.on('data', (c: Buffer) => ring.push(c))
      const startedAt = Date.now()
      let buf = ''
      child.stdout.on('data', (chunk: Buffer) => {
        buf += chunk.toString('utf8')
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl)
          buf = buf.slice(nl + 1)
          try {
            this.onMessage(JSON.parse(line) as Rpc, gen)
          } catch {
            /* 로그 줄은 무시 */
          }
        }
      })
      child.stdin.on('error', () => {})
      child.on('error', (e) => this.failed(gen, e, faultInfoOf({ spawnError: e.message, stderrTail: ring.tail() })))
      child.on('exit', (code, signal) => {
        // 시작 후 5초 안에 끝나는 일이 이어지면 '시작하자마자 죽음'으로 본다
        this.quickExits = Date.now() - startedAt < 5000 ? this.quickExits + 1 : 0
        const ex = codexExitError({ exitCode: code, signal, stderrTail: ring.tail(), quickRepeat: this.quickExits, ...limitInputOf(this.lastLimit) })
        this.failed(gen, new Error(ex.message), ex.fault)
      })
    } catch (e) {
      this.failed(gen, e, faultInfoOf({ spawnError: e instanceof Error ? e.message : String(e) }))
      return
    }
    void this.open(o, gen)
  }

  /** 프로세스가 죽으면 세션을 닫고 오류를 알린다 (닫은 뒤의 종료는 무시) */
  private quickExits = 0

  private failed(gen: number, e: unknown, fault?: FaultInfo) {
    if (gen !== this.generation || !this.child) return
    this.close()
    this.onEvent({ type: 'error', error: e instanceof Error ? e.message : e, ...(fault ? { fault } : {}) })
  }

  private write(o: object) {
    this.child?.stdin.write(`${JSON.stringify(o)}\n`)
  }

  private call(method: string, params?: object): Promise<Rpc> {
    return new Promise((resolve) => {
      const id = ++this.nextId
      this.pending.set(id, resolve)
      this.write({ id, method, ...(params ? { params } : {}) })
    })
  }

  /** initialize → 모델 고르기 → 스레드 시작/재개. 끝나면 쌓인 지시를 보낸다 */
  private async open(o: RuntimeStartOpts, gen: number) {
    const live = () => gen === this.generation
    await this.call('initialize', { clientInfo: CLIENT_INFO, capabilities: { experimentalApi: true } })
    if (!live()) return
    this.write({ method: 'initialized' })
    // 스킬 루트는 실패해도 일은 계속 (스킬만 빠진다)
    if (this.skillRoots.length) await this.call('skills/extraRoots/set', { extraRoots: this.skillRoots })
    if (!live()) return
    const model = await this.resolveModel(this.modelId)
    if (!live()) return
    this.state.model = model
    const settings = { cwd: o.cwd, model, ...approvalSettings(o.approvalMode) }
    let r = o.resumeId ? await this.call('thread/resume', { threadId: o.resumeId, ...settings }) : null
    // 이어받을 기록이 사라졌으면 새 대화로 시작한다 (새 id가 init으로 알려지고 누적 기준이 초기화된다)
    if (!r || r.error) r = await this.call('thread/start', { ...settings, developerInstructions: withLanguageTail(o.systemPromptAppend) })
    if (!live()) return
    const thread = (r.result as { thread?: { id?: string } } | undefined)?.thread
    if (!thread?.id) return this.failed(gen, new Error(r.error?.message ?? '대화를 열지 못했습니다'))
    this.threadId = thread.id
    this.onEvent({ type: 'init', sessionId: thread.id, terminalOnly: [] })
    void this.pump()
  }

  /** model/list에서 모델을 골라 항상 명시한다 (목록을 못 받으면 요청값 그대로, 없으면 Codex 기본) */
  private async resolveModel(wanted: string | undefined) {
    this.modelAsked = wanted
    const r = await this.call('model/list', {})
    const data = (r.result as { data?: { id: string; isDefault?: boolean; hidden?: boolean; defaultReasoningEffort?: string }[] } | undefined)?.data
    const model = data?.length ? pickModel(data, wanted) : wanted
    this.defaultEffort = data ? modelDefaultEffort(data, model) : undefined
    return model
  }

  private async pump() {
    if (!this.threadId || this.turnActive || !this.inbox.length) return
    const next = this.inbox.shift()!
    this.turnActive = true
    this.isNudged = false
    const gen = this.generation
    // 요청 모델이 바뀌었으면 다시 고른다 — 쉬운 일에 가벼운 모델로 갔다가 기본(undefined)으로 돌아올 때도
    const model = this.modelId !== this.modelAsked ? await this.resolveModel(this.modelId) : this.state.model
    if (gen !== this.generation) return
    this.state.model = model
    const r = next.slash
      ? await this.call(next.slash.method, { threadId: this.threadId, ...next.slash.params })
      : await this.call('turn/start', { threadId: this.threadId, model, ...tuningParams(this.tuning, this.defaultEffort), input: toCodexInput(withLanguageTurn(next.text, this.opts?.turnNote), next.attachments) })
    if (gen !== this.generation) return
    if (next.slash && !r.error) return this.afterSlash(next.slash, r)
    if (r.error) {
      this.turnActive = false
      this.onEvent({ type: 'error', error: r.error.message ?? '지시를 보내지 못했습니다' })
    }
  }

  /** 직원이 끝내려 할 때 앱이 할 말이 있으면(돌려 보지 않은 코드) 끝난 것으로 알리지 않고 같은 대화에서 이어 하게 한다. 한 지시에 한 번, 새 지시가 기다리면 하지 않는다 */
  private keepGoing(params: Json, gen: number): boolean {
    if ((params.turn as Json | undefined)?.status !== 'completed' || this.isNudged || this.quietStop || this.interruptPending || this.autoTurns || this.inbox.length) return false
    const text = this.opts?.onTurnEnding?.()
    if (!text) return false
    this.isNudged = true
    this.turnId = null
    this.abortApprovals()
    this.denied.clear()
    this.asked.clear()
    const failed = () => {
      if (gen !== this.generation) return
      // 이어 하지 못하면 원래 끝난 대로 알린다
      this.interruptPending = false
      for (const e of translateNotification('turn/completed', params, this.state)) this.onEvent(e)
      this.turnActive = false
      this.setHelpers(pruneEnded(this.helpers))
      void this.pump()
    }
    this.call('turn/start', { threadId: this.threadId, model: this.state.model, ...tuningParams(this.tuning, this.defaultEffort), input: toCodexInput(withLanguageTurn(text, this.opts?.turnNote), []) }).then((r) => r.error && failed(), failed)
    return true
  }

  /** 명령 요청 성공 후: 턴을 여는 명령(compact·review)은 turn/completed까지 기다리고, 목표 설정·해제는 바로 끝낸다 */
  private afterSlash(slash: CodexSlash, r: Rpc) {
    if (slash.method === 'review/start') {
      // review 턴은 turn/started 알림이 오지 않아 응답에서 turnId를 잡는다 (중단 가능하게)
      const id = ((r.result as { turn?: { id?: string } } | undefined)?.turn?.id) ?? ''
      if (id && !this.turnId) this.turnId = id
      return
    }
    if (slash.method === 'thread/compact/start') return
    const text =
      slash.method === 'thread/goal/clear' ? t('codex.goal.cleared') : slash.arg === 'pause' ? t('codex.goal.paused') : slash.arg === 'resume' ? t('codex.goal.resumed') : t('codex.goal.set', { goal: slash.arg })
    this.turnActive = false
    this.onEvent({ type: 'text', text })
    const usage = totalUsage(this.state)
    this.onEvent({ type: 'result', ok: true, subtype: 'success', text, numTurns: 1, costUsd: codexCostUsd(this.state.model, usage), tokensIn: usage.inputTokens, tokensOut: usage.outputTokens })
    void this.pump()
  }

  /** 목표 이어 하기 횟수 초과: 목표를 멈추고(지운 것은 아님) 알린다 */
  private async pauseGoal(gen: number) {
    if (!this.threadId) return
    const r = await this.call('thread/goal/set', { threadId: this.threadId, status: 'paused', origin: 'automatic' })
    if (gen !== this.generation || r.error) return
    this.onEvent({ type: 'text', text: t('codex.goal.limit', { n: GOAL_AUTO_TURN_MAX }) })
  }

  private onMessage(m: Rpc, gen: number) {
    if (gen !== this.generation) return
    if (m.id !== undefined && !m.method) {
      this.pending.get(m.id as number)?.(m)
      this.pending.delete(m.id as number)
      return
    }
    const method = m.method ?? ''
    const params = m.params ?? {}
    if (m.id !== undefined) return void this.onRequest(m.id, method, params, gen)
    if (isHelperThread(params, this.threadId)) return this.onHelperMessage(method, params)
    if (method === 'turn/started') {
      // 보낸 지시가 없는데 열린 턴 — 목표(/goal)를 이어 가려고 Codex가 스스로 연 것
      if (!this.turnActive) {
        // 목표를 끝내지 못하면 몇 초마다 끝없이 턴을 연다 — 정한 횟수에 닿으면 이 턴까지만 하고 목표를 멈춘다.
        // Codex는 멈춤을 턴 사이에 받으면서 다음 턴을 이미 열기도 한다 — 한도를 넘은 턴은 알리지 않고 바로 끊는다
        if (++this.autoTurns > GOAL_AUTO_TURN_MAX) {
          this.quietStop = true
          this.interruptPending = true
        } else {
          this.onEvent({ type: 'autoTurn' })
          if (this.autoTurns === GOAL_AUTO_TURN_MAX) void this.pauseGoal(gen)
        }
      }
      this.turnActive = true
      this.turnId = String((params.turn as Json | undefined)?.id ?? '')
      if (this.interruptPending) {
        this.interruptPending = false
        void this.interrupt()
      } else void this.steer()
    }
    // 계정 사용량이 바뀌면 알려 준다 (app-server가 보내는 알림 — 없으면 새로 고침 때 읽는다)
    if (method === 'account/rateLimits/updated') {
      const info = parseRateLimits({ rateLimits: params.rateLimits, ordinaryUsageAllowed: true })
      if (info) {
        this.lastLimit = info
        this.onEvent({ type: 'rateLimit', info })
      }
    }
    if (method === 'item/started') {
      const item = params.item as Json | undefined
      if (item?.type === 'subAgentActivity') this.setHelpers(codexHelperActivity(this.helpers, item, Date.now()))
      else this.onItemStarted(item)
    }
    if (method === 'item/completed') {
      this.onItemDone(params.item as Json | undefined)
      void this.steer()
    }
    if (method === 'turn/completed' && this.keepGoing(params, gen)) return
    // 한도를 넘어 끊은 턴은 사용량 외에는 앱에 알리지 않는다 (업무로 받지 않았다)
    const events = translateNotification(method, params, this.state)
    if (!this.quietStop) for (const e of events) this.onEvent(e)
    if (method === 'turn/completed') {
      this.quietStop = false
      this.turnActive = false
      this.turnId = null
      this.interruptPending = false
      this.abortApprovals()
      this.denied.clear()
      this.asked.clear()
      this.setHelpers(pruneEnded(this.helpers))
      void this.pump()
    }
  }

  /**
   * 도우미 대화의 알림: 토큰은 비용에 더하고, 도구 시작은 도우미 도구 막기에, 턴 번호는 끊을 때 쓴다. 파일 변경은 직원이 바꾼 파일로 알린다.
   * 답 글·턴 시작/끝·오류는 직원 대화로 넘기지 않는다 (도우미 결과는 직원이 받아 정리한다)
   */
  private onHelperMessage(method: string, params: Json) {
    const thread = String(params.threadId)
    noteHelperUsage(method, params, this.state)
    if (method === 'turn/started') this.helperTurns.set(thread, String((params.turn as Json | undefined)?.id ?? ''))
    if (method === 'turn/completed') this.helperTurns.delete(thread)
    if (method === 'item/started') this.onItemStarted(params.item as Json | undefined, thread)
    if (method === 'item/completed') this.onItemDone(params.item as Json | undefined)
    if (method === 'item/started' || method === 'item/completed') {
      // 파일 변경 경로만 받는다 — '최종 답 없이 멈춤' 판정은 직원 대화 것이라 되돌린다
      const awaiting = this.state.awaitingFinal
      for (const e of translateNotification(method, params, this.state)) if (e.type === 'fileTouched') this.onEvent(e)
      this.state.awaitingFinal = awaiting
    }
  }

  /** 도구 실행 시작: 활동 표시·위험 명령 판정 (결재 전에 한 번). helperThread = 도우미 대화에서 부른 도구 */
  private onItemStarted(item: Json | undefined, helperThread?: string) {
    const tool = item ? toolOfItem(item) : null
    if (!item || !tool || !this.opts) return
    const verdict = this.opts.onToolUse(tool.toolName, tool.input, helperThread !== undefined, String(item.id))
    if (!verdict || !('deny' in verdict)) return // ask는 승인 요청 쪽(onRequest)이 결재로 돌린다
    const id = String(item.id)
    this.denied.set(id, verdict.deny)
    // 승인 정책상 묻지 않고 도는 도구(읽기 명령·웹 검색 등)는 승인 응답으로 막을 수 없으니, 요청이 오지 않으면 턴을 끊는다
    const gen = this.generation
    setTimeout(() => {
      if (gen !== this.generation || !this.turnActive || !this.denied.has(id) || this.asked.has(id)) return
      // 도우미 도구면 그 도우미 턴만 끊는다 (직원은 도우미가 멈춘 것을 받아 이어 간다)
      const helperTurn = helperThread && this.helperTurns.get(helperThread)
      if (helperThread) return void (helperTurn && this.call('turn/interrupt', { threadId: helperThread, turnId: helperTurn }).catch(() => {}))
      void this.interrupt()
    }, 1500)
  }

  /** 브라우저 도구가 끝났다 — 화면을 실제로 봤는지 알린다 */
  private onItemDone(item: Json | undefined) {
    if (item?.type !== 'mcpToolCall' || item.server !== BROWSER_EQUIPMENT) return
    this.opts?.onBrowserToolDone(String(item.id), item.status === 'completed' && !item.error ? browserToolError(item.result) : JSON.stringify(item.error ?? item.result ?? item.status))
  }

  /** 서버→클라이언트 요청: 승인은 결재 흐름으로, 모르는 요청은 오류로 돌려준다 */
  private async onRequest(id: number | string, method: string, params: Json, gen: number) {
    const reply = (result: object) => gen === this.generation && this.write({ id, result })
    if (!(CODEX_APPROVAL_METHODS as readonly string[]).includes(method) || !this.opts) {
      if (gen === this.generation) this.write({ id, error: { code: -32601, message: `지원하지 않는 요청: ${method}` } })
      return
    }
    this.asked.add(String(params.itemId))
    const deny = this.denied.get(String(params.itemId))
    if (deny) return void reply(approvalResponse({ behavior: 'deny', message: deny }, method))
    const tool = approvalTool(method, params, this.state)
    if (!tool) return void reply(approvalResponse({ behavior: 'deny', message: '알 수 없는 승인 요청' }, method))
    // 결재 방식 '파일 수정 자동 승인'(Claude acceptEdits와 같은 수준): 파일 수정만 바로 허용하고 셸·기타는 평소 결재로
    if (this.opts.approvalMode === 'acceptEdits' && tool.toolName === 'Edit' && !editNeedsAsk(tool.input, this.opts.cwd)) return void reply(approvalResponse({ behavior: 'allow' }, method))
    const ac = new AbortController()
    this.aborts.add(ac)
    try {
      reply(approvalResponse(await this.opts.canUseTool(tool.toolName, tool.input, ac.signal, params.itemId == null ? undefined : String(params.itemId)), method))
    } catch {
      reply(approvalResponse({ behavior: 'deny', message: '결재를 처리하지 못했습니다' }, method))
    } finally {
      this.aborts.delete(ac)
    }
  }
}
