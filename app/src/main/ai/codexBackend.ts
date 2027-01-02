import { codexExitError, limitInputOf } from '../../shared/codexExit.ts'
import fs from 'node:fs'
import { spawn, type ChildProcessByStdio } from 'node:child_process'
import type { Readable, Writable } from 'node:stream'
import { HIRED_ENV } from '../external'
import { codexBinaryPath } from './codex'
import { codexMcpConfig } from './codexMcp'
import { parseRateLimits } from './codexAssets'
import { approvalResponse, approvalTool, CODEX_APPROVAL_METHODS, endedBeforeFinal, newCodexState, toolOfItem, translateNotification, type CodexState, isPreamble } from './codexEvents'
import { codexCostUsd } from './codexPricing'
import { codexTierModel } from './aiSelect'
import { faultInfoOf, StderrRing } from '../../shared/faultTriage.ts'
import type { AiBackend, AskOptions, AskResult, RateLimitInfo, RuntimeEvent, RuntimeMcpServer, SecretaryEvent, SecretaryRun, SecretaryRunOpts, AiTier } from './types'

// 앱 내부 AI의 Codex 백엔드: 질문 하나 = app-server 프로세스 하나 + 임시 스레드 하나. 읽기 전용·승인 없음(never)으로 돌고 끝나면 프로세스를 닫는다.

type Json = Record<string, unknown>
interface Rpc {
  id?: number | string
  method?: string
  result?: unknown
  error?: { message?: string }
  params?: Json
}

/** 한 번의 Codex 턴 실행 옵션 */
export interface OneShotOpts {
  cwd: string
  system: string
  prompt: string
  /** 질문과 함께 보낼 그림 파일 경로 (비서 첨부) */
  images?: string[]
  tier: AiTier
  /** 직원의 GPT 모델 id (목록에 있을 때만) */
  modelId?: string
  mcpServers?: Record<string, RuntimeMcpServer>
  /** MCP 도구 호출 승인: true면 허용. 명령·파일 변경 승인은 항상 거절한다 */
  allowTool?: (toolName: string) => boolean
  /** 중립 이벤트 (text·result·error) */
  onEvent: (e: RuntimeEvent) => void
  /** 답하는 중에 온 말 — 도구나 글 하나가 끝날 때마다 묻고, 있으면 지금 턴에 끼워 넣는다 */
  takeAside?: () => string | null
  /** 도구 호출이 시작될 때 */
  onToolStart?: (name: string, input: Record<string, unknown>) => void
  /** 모델 호출 중간의 누적 비용 확인 — true를 돌려주면 턴을 끊는다 */
  shouldStop?: (e: { toolCalls: number; costUsd: number }) => boolean
  signal?: AbortSignal
  /** Codex 웹 검색: true면 실시간 검색을 켜고, false면 끈다 (없으면 Codex 기본값) */
  webSearch?: boolean
  /** true면 쉘 도구(shell·unified_exec)와 플러그인을 아예 빼고 띄운다 (비서 세션) */
  noShell?: boolean
  /** true면 예고·도구 호출만 하고 최종 답 없이 턴이 끝났을 때 같은 스레드에서 이어 쓰게 한다(최대 2번). GPT가 "확인해 볼게요"만 하고 멈추는 일 방지 (비서) */
  requireFinal?: boolean
}

const FINAL_NUDGE = '아직 최종 답을 하지 않았습니다. 필요한 조회는 도구로 마치고, 대표에게 전할 답을 한 번에 써 주세요. 예고만 하고 끝내지 마세요.'

/** 웹 검색 설정 인자. 끌 때는 내장 앱 도구(codex_apps)의 web_run으로도 검색되므로 features.apps도 함께 끈다 (codex.ts 직원 세션과 같다) */
const webSearchArgs = (on: boolean | undefined) => (on === undefined ? [] : on ? ['-c', 'web_search="live"'] : ['-c', 'web_search="disabled"', '-c', 'features.apps=false'])

/** 쉘 도구를 끄는 설정 인자. read-only 샌드박스여도 읽기 명령(echo·ls)은 승인 없이 돌기 때문에 도구 자체를 뺀다.
 * 사용자 Codex 플러그인(컴퓨터 사용 cua_repl 등)도 터미널을 대신 조작하려 들어서 함께 끈다 (실제 Codex로 확인) */
const noShellArgs = (on: boolean | undefined) => (on ? ['-c', 'features.shell_tool=false', '-c', 'features.unified_exec=false', '-c', 'features.plugins=false'] : [])

/** 턴 하나를 돌리고 끝나면 프로세스를 닫는다. 실패하면 던진다 (호출한 쪽이 폴백) */
export function runCodexOneShot(o: OneShotOpts): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const binary = codexBinaryPath()
    if (!fs.existsSync(binary)) return reject(new Error('Codex 실행 파일을 찾지 못했습니다'))
    const mcp = codexMcpConfig(o.mcpServers ?? {})
    let child: ChildProcessByStdio<Writable, Readable, Readable>
    try {
      child = spawn(binary, [...mcp.args, ...webSearchArgs(o.webSearch), ...noShellArgs(o.noShell)], { cwd: o.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, ...mcp.env, [HIRED_ENV]: '1' } })
    } catch (e) {
      return reject(e)
    }
    const ring = new StderrRing()
    let lastLimit: RateLimitInfo | null = null
    child.stderr.on('data', (c: Buffer) => ring.push(c))
    let finished = false
    let threadId = ''
    let turnId = ''
    let toolCalls = 0
    let stopped = false
    let nudges = 0
    const state = newCodexState()
    const pending = new Map<number, (r: Rpc) => void>()
    let nextId = 0
    const end = (e?: unknown) => {
      if (finished) return
      finished = true
      o.signal?.removeEventListener('abort', onAbort)
      child.kill()
      if (e) reject(e instanceof Error ? e : new Error(String(e)))
      else resolve()
    }
    const onAbort = () => end(new Error('abort'))
    if (o.signal?.aborted) return end(new Error('abort'))
    o.signal?.addEventListener('abort', onAbort)
    const write = (m: object) => child.stdin.write(`${JSON.stringify(m)}\n`)
    const call = (method: string, params?: object) =>
      new Promise<Rpc>((res) => {
        const id = ++nextId
        pending.set(id, res)
        write({ id, method, ...(params ? { params } : {}) })
      })
    const interrupt = () => {
      if (stopped || !threadId || !turnId) return
      stopped = true
      void call('turn/interrupt', { threadId, turnId })
    }
    child.stdin.on('error', () => {})
    child.on('error', (e) => end(Object.assign(e, { fault: faultInfoOf({ spawnError: e.message, stderrTail: ring.tail() }) })))
    child.on('exit', (code, signal) => {
      const ex = codexExitError({ exitCode: code, signal, stderrTail: ring.tail(), ...limitInputOf(lastLimit) })
      end(Object.assign(new Error(ex.message), { fault: ex.fault }))
    })
    let buf = ''
    child.stdout.on('data', (chunk: Buffer) => {
      buf += chunk.toString('utf8')
      let nl: number
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl)
        buf = buf.slice(nl + 1)
        let m: Rpc
        try {
          m = JSON.parse(line) as Rpc
        } catch {
          continue
        }
        onMessage(m)
      }
    })

    // 답하는 중에 온 다음 질문을 지금 턴에 끼워 넣는다 (못 넣으면 부르는 쪽 줄에 남아 다음 차례에 답한다)
    const steer = () => {
      if (stopped || !threadId || !turnId) return
      const text = o.takeAside?.()
      if (text) void call('turn/steer', { threadId, expectedTurnId: turnId, input: [{ type: 'text', text, text_elements: [] }] })
    }

    const onMessage = (m: Rpc) => {
      if (m.id !== undefined && !m.method) {
        pending.get(m.id as number)?.(m)
        pending.delete(m.id as number)
        return
      }
      const method = m.method ?? ''
      const params = m.params ?? {}
      if (m.id !== undefined) {
        // 서버→클라이언트 요청: MCP 도구 승인만 조건부 허용, 나머지는 거절
        const tool = (CODEX_APPROVAL_METHODS as readonly string[]).includes(method) ? approvalTool(method, params, state) : null
        if (!tool) return write({ id: m.id, error: { code: -32601, message: `지원하지 않는 요청: ${method}` } })
        const allowed = tool.toolName.startsWith('mcp__') && (o.allowTool?.(tool.toolName) ?? false)
        write({ id: m.id, result: approvalResponse(allowed ? { behavior: 'allow' } : { behavior: 'deny', message: '이 도구는 쓸 수 없어요.' }, method) })
        return
      }
      if (o.requireFinal && nudges < 2 && threadId && endedBeforeFinal(method, params, state)) {
        nudges++
        state.awaitingFinal = false
        turnId = ''
        void call('turn/start', { threadId, model: state.model, input: [{ type: 'text', text: FINAL_NUDGE, text_elements: [] }] }).then((r) => {
          if (r.error) end(new Error(r.error.message ?? '지시를 보내지 못했습니다'))
        })
        return
      }
      // 마지막 한도 알림 — 오류 출력 없이 꺼졌을 때 꺼짐 문구에 붙인다 (이슈 #23)
      if (method === 'account/rateLimits/updated') lastLimit = parseRateLimits({ rateLimits: params.rateLimits, ordinaryUsageAllowed: true }) ?? lastLimit
      if (method === 'turn/started') turnId = String((params.turn as Json | undefined)?.id ?? '')
      if (method === 'item/started') {
        const item = params.item as Json | undefined
        const t = item?.type === 'mcpToolCall' ? toolOfItem(item) : null
        if (t) {
          toolCalls++
          o.onToolStart?.(t.toolName, t.input)
        }
      }
      if (method === 'item/completed') steer()
      for (const e of translateNotification(method, params, state)) {
        o.onEvent(e)
        if (e.type === 'error') return end(new Error(String(e.error)))
        if (e.type === 'result') return end()
      }
      if (o.shouldStop?.({ toolCalls, costUsd: translateCost(state) })) interrupt()
    }

    void (async () => {
      const init = await call('initialize', { clientInfo: { name: 'ai-office', title: 'AI Office', version: '0' }, capabilities: { experimentalApi: true } })
      if (init.error) return end(new Error(init.error.message ?? 'Codex 초기화 실패'))
      write({ method: 'initialized' })
      const list = ((await call('model/list', {})).result as { data?: { id: string; isDefault?: boolean; hidden?: boolean }[] } | undefined)?.data ?? []
      const visible = list.filter((x) => !x.hidden)
      const model = o.modelId && visible.some((x) => x.id === o.modelId) ? o.modelId : codexTierModel(o.tier, visible.map((x) => x.id), (visible.find((x) => x.isDefault) ?? visible[0])?.id ?? '')
      state.model = model
      const t = await call('thread/start', { cwd: o.cwd, model, // MCP 도구를 쓸 때만 승인 요청을 받아야 도구 호출이 열린다(never면 막힌다). 명령·파일 변경 승인은 아래에서 모두 거절
        approvalPolicy: o.mcpServers && Object.keys(o.mcpServers).length ? 'on-request' : 'never', sandbox: 'read-only', developerInstructions: o.system, ephemeral: true })
      const thread = (t.result as { thread?: { id?: string } } | undefined)?.thread
      if (!thread?.id) return end(new Error(t.error?.message ?? '대화를 열지 못했습니다'))
      threadId = thread.id
      const r = await call('turn/start', { threadId, model, input: [{ type: 'text', text: o.prompt, text_elements: [] }, ...(o.images ?? []).map((path) => ({ type: 'localImage', path }))] })
      if (r.error) end(new Error(r.error.message ?? '지시를 보내지 못했습니다'))
    })()
  })
}

const translateCost = (s: CodexState) => codexCostUsd(s.model, s.usage)

export class CodexBackend implements AiBackend {
  readonly provider = 'codex' as const

  /** 도구 없이 한 번만 답을 받는 호출. 읽기 전용·승인 없음 */
  async ask(opts: AskOptions): Promise<AskResult> {
    let text = ''
    let res: AskResult = { text: '', costUsd: 0, tokensIn: 0, tokensOut: 0 }
    await runCodexOneShot({
      cwd: opts.cwd,
      system: opts.system,
      prompt: opts.prompt,
      tier: opts.tier,
      modelId: opts.modelId,
      signal: opts.abortController?.signal,
      onEvent: (e) => {
        if (e.type === 'result') {
          text = e.ok ? e.text : ''
          res = { text: text.trim(), costUsd: e.costUsd, tokensIn: e.tokensIn, tokensOut: e.tokensOut }
        }
      },
    })
    return res
  }

  /** 비서: 질문 하나 = 새 스레드 하나. 비서 도구(MCP)만 허용하고 턴·비용 상한은 앱이 센다 */
  secretary(o: SecretaryRunOpts): SecretaryRun {
    const queue: SecretaryEvent[] = []
    let wake: (() => void) | null = null
    let done = false
    const push = (e: SecretaryEvent) => {
      queue.push(e)
      wake?.()
    }
    const ac = new AbortController()
    let limit: 'max_turns' | 'max_budget' | null = null
    let lastUsage = { costUsd: 0, tokensIn: 0, tokensOut: 0 }
    const prefix = `mcp__${o.toolsName}__`
    // 비서 답에서 예고 한 줄은 붙잡아 두고 진짜 답이 오면 버린다. 끝까지 답이 없으면 빈 화면이 되지 않게 내보낸다
    const held: string[] = []
    let answered = false
    void runCodexOneShot({
      cwd: o.cwd,
      system: o.system,
      prompt: o.prompt,
      ...(o.images?.length ? { images: o.images.map((x) => x.path) } : {}),
      tier: o.tier,
      mcpServers: { [o.toolsName]: o.tools },
      allowTool: (name) => name.startsWith(prefix),
      webSearch: o.webSearch,
      noShell: true,
      requireFinal: true,
      takeAside: o.takeAside,
      signal: ac.signal,
      onToolStart: (name, input) => push({ type: 'tool', name, input }),
      shouldStop: ({ toolCalls, costUsd }) => {
        if (limit) return false
        if (toolCalls > o.maxTurns) limit = 'max_turns'
        else if (costUsd > o.maxBudgetUsd) limit = 'max_budget'
        return limit !== null
      },
      onEvent: (e) => {
        if (e.type === 'text') {
          const text = e.text.trim()
          if (e.phase === 'commentary' && isPreamble(text)) held.push(text)
          else {
            answered = true
            push({ type: 'text', text })
          }
        }
        if (e.type === 'result') {
          if (!answered && e.ok && !limit) for (const text of held) push({ type: 'text', text })
          lastUsage = { costUsd: e.costUsd, tokensIn: e.tokensIn, tokensOut: e.tokensOut }
          push({ type: 'result', subtype: limit ?? (e.ok ? 'success' : 'error'), ...lastUsage })
        }
      },
    })
      .catch(() => {
        if (!queue.some((x) => x.type === 'result')) push({ type: 'result', subtype: 'error', ...lastUsage })
      })
      .finally(() => {
        done = true
        wake?.()
      })
    async function* events(): AsyncGenerator<SecretaryEvent> {
      while (true) {
        if (queue.length) yield queue.shift()!
        else if (done) return
        else await new Promise<void>((r) => (wake = r))
      }
    }
    return { events: events(), close: () => ac.abort() }
  }
}
