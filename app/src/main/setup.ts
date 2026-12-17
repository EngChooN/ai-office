import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { shell } from 'electron'
import type { ClaudeStatus, ProvidersStatus } from '../shared/types'
import { claudeBinaryPath, probeClaudeModels } from './ai/claude'
import { CLAUDE_LOGIN_ARGS, loginClaudeInBrowser } from './ai/claudeLogin'
import { codexBinaryPath } from './ai/codex'
import { loginCodex } from './ai/codexLogin'
import { classifyClaude, isRunFailure, isTimedOut, keepPrevOnUnknown, probeCodex } from './ai/providerStatus'
import { demoProviders } from './demoLive'
import { IS_WINDOWS, toolEnv, WHICH } from './platform'

// 첫 실행 점검: 로그인 상태 확인과 로그인 창 띄우기

const run = promisify(execFile)
const STATUS_TIMEOUT_MS = 15_000
const HOME = os.homedir()
/** 공식 설치 스크립트·npm 전역 설치가 claude를 두는 곳들 */
const TERMINAL_CLAUDE_PATHS = IS_WINDOWS
  ? [path.join(HOME, '.local', 'bin', 'claude.exe'), path.join(process.env.APPDATA ?? path.join(HOME, 'AppData', 'Roaming'), 'npm', 'claude.cmd')]
  : [path.join(HOME, '.local', 'bin', 'claude'), path.join(HOME, '.claude', 'local', 'claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude']

export async function claudeStatus(): Promise<ClaudeStatus> {
  const hasTerminalClaude = TERMINAL_CLAUDE_PATHS.some((p) => fs.existsSync(p)) || (await whichClaude())
  try {
    const { stdout } = await run(claudeBinaryPath(), ['auth', 'status'], { timeout: STATUS_TIMEOUT_MS })
    const s = JSON.parse(stdout) as { loggedIn?: boolean; email?: string; authMethod?: string }
    return { isLoggedIn: Boolean(s.loggedIn), email: s.email ?? '', authMethod: s.authMethod ?? '', hasTerminalClaude }
  } catch {
    return { isLoggedIn: false, email: '', authMethod: '', hasTerminalClaude }
  }
}

/** 마지막으로 감지한 공급자 상태 — 앱 내부 AI가 쓸 공급자·폴백을 정할 때 본다 (아직 모르면 null) */
let lastProviders: ProvidersStatus | null = null
export const lastProviderStatus = () => lastProviders

/** 클로드 별칭이 실제 이어진 모델 이름 — 받아 두고 6시간 동안 쓴다. 못 받으면 비워 두고(화면은 앱에 적어 둔 이름), 5분 뒤 다시 시도 */
let claudeModelInfos: Awaited<ReturnType<typeof probeClaudeModels>> = null
let claudeModelsAt = 0
let claudeModelsBusy = false
function refreshClaudeModels() {
  const ttl = claudeModelInfos ? 6 * 3600_000 : 5 * 60_000
  if (claudeModelsBusy || Date.now() - claudeModelsAt < ttl) return
  claudeModelsBusy = true
  claudeModelsAt = Date.now()
  void probeClaudeModels(HOME)
    .then((list) => {
      if (list?.length) claudeModelInfos = list
    })
    .catch(() => {})
    .finally(() => {
      claudeModelsBusy = false
    })
}

/** 공급자(Claude·Codex)별 설치·로그인 상태 — 설정 화면 카드·온보딩 게이트용 */
export async function providerStatus(): Promise<ProvidersStatus> {
  const demo = demoProviders()
  if (demo) return (lastProviders = demo)
  const bin = claudeBinaryPath()
  const claude = (async () => {
    if (!fs.existsSync(bin)) return classifyClaude(false, null)
    try {
      const { stdout } = await run(bin, ['auth', 'status'], { timeout: STATUS_TIMEOUT_MS })
      return classifyClaude(true, JSON.parse(stdout))
    } catch (e) {
      return classifyClaude(true, null, e instanceof Error ? e.message : String(e), isRunFailure(e), isTimedOut(e))
    }
  })()
  const [c, x] = await Promise.all([claude, probeCodex(codexBinaryPath())])
  if (c.state === 'ready') refreshClaudeModels() // 기다리지 않는다 — 앱 켜는 속도를 늦추지 않고, 받으면 다음 확인부터 실린다
  const withModels = c.state === 'ready' && claudeModelInfos ? { ...c, modelInfos: claudeModelInfos.map((m) => ({ ...m, isDefault: false })) } : c
  lastProviders = { claude: keepPrevOnUnknown(lastProviders?.claude, withModels), codex: keepPrevOnUnknown(lastProviders?.codex, x) }
  return lastProviders
}

async function whichClaude() {
  try {
    // 맥은 로그인 셸의 PATH(.zshrc 등)까지 봐야 해서 zsh로 찾는다
    if (IS_WINDOWS) await run(WHICH, ['claude'], { timeout: STATUS_TIMEOUT_MS, env: toolEnv() })
    else await run('/bin/zsh', ['-lc', 'command -v claude'], { timeout: STATUS_TIMEOUT_MS })
    return true
  } catch {
    return false
  }
}

/** 로그인: 먼저 앱이 직접 띄워 로그인 주소를 브라우저로 열고, 주소를 못 잡거나 브라우저를 못 열면 예전처럼 터미널 창에서 연다 */
export async function openClaudeLogin() {
  // 'cancelled'(다시 누름·앱 종료로 취소)는 터미널도 열지 않는다 — 새 호출이 이어받는다
  if ((await loginClaudeInBrowser(claudeBinaryPath(), (url) => shell.openExternal(url))) !== 'fallback') return
  // 윈도우: 따로 떼어 낸(detached) 콘솔 프로그램은 자기 명령 창을 띄운다
  if (IS_WINDOWS) {
    const child = spawn(claudeBinaryPath(), CLAUDE_LOGIN_ARGS, { detached: true, stdio: 'ignore' })
    // 실행 파일이 없거나 못 띄우면 main 프로세스가 죽지 않게 기록만 남긴다 (화면은 "다시 확인"으로 상태를 본다)
    child.on('error', (e) => console.error('[setup] 로그인 창을 열지 못했습니다:', e))
    child.unref()
    return
  }
  const cmd = `'${claudeBinaryPath().replaceAll("'", "'\\''")}' ${CLAUDE_LOGIN_ARGS.join(' ')}`
  const script = `tell application "Terminal"\nactivate\ndo script "${cmd.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"\nend tell`
  await run('osascript', ['-e', script])
  return true
}

/** Codex는 앱이 직접 app-server로 로그인한다: 기본 브라우저가 열리고, 인증이 끝나면 성공('')으로 돌아온다 */
export const openCodexLogin = () => loginCodex(codexBinaryPath(), (url) => shell.openExternal(url))

/** 터미널에서 쓸 claude: 사용자가 설치한 것이 있으면 그것, 없으면 앱에 들어 있는 것 */
function terminalClaude() {
  return TERMINAL_CLAUDE_PATHS.find((p) => fs.existsSync(p)) ?? claudeBinaryPath()
}

const TERMINAL_CODEX_PATHS = IS_WINDOWS
  ? [path.join(process.env.APPDATA ?? path.join(HOME, 'AppData', 'Roaming'), 'npm', 'codex.cmd'), path.join(HOME, '.local', 'bin', 'codex.exe')]
  : [path.join(HOME, '.local', 'bin', 'codex'), path.join(HOME, '.npm-global', 'bin', 'codex'), '/opt/homebrew/bin/codex', '/usr/local/bin/codex']

/** 사용자 PC에 설치된 codex CLI (앱 번들의 codex-app-server는 resume을 못 한다). 흔한 설치 위치 → PATH 순, 없으면 null */
export async function findCodexCli(): Promise<string | null> {
  const known = TERMINAL_CODEX_PATHS.find((p) => fs.existsSync(p))
  if (known) return known
  try {
    // 맥은 로그인 셸의 PATH(.zshrc 등)까지 봐야 해서 zsh로 찾는다
    const { stdout } = IS_WINDOWS ? await run(WHICH, ['codex'], { timeout: STATUS_TIMEOUT_MS, env: toolEnv() }) : await run('/bin/zsh', ['-lc', 'command -v codex'], { timeout: STATUS_TIMEOUT_MS })
    return stdout.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? null
  } catch {
    return null
  }
}

/** 사무실 직원의 대화를 Claude Code(터미널)에서 이어서 연다. 세션은 시작한 폴더 기준으로 저장돼 있어 그 폴더에서 --resume 한다 */
export async function openResumeInTerminal(cwd: string, sessionId: string, provider: 'claude' | 'codex' = 'claude'): Promise<boolean> {
  const isCodex = provider === 'codex'
  const bin = isCodex ? await findCodexCli() : terminalClaude()
  if (!bin) return false
  const args = isCodex ? ['resume', sessionId] : ['--resume', sessionId]
  if (IS_WINDOWS) {
    const child = spawn(bin, args, { cwd, detached: true, stdio: 'ignore', env: toolEnv(), shell: /\.(cmd|bat)$/i.test(bin) })
    child.on('error', (e) => console.error('[setup] 이어서 열 창을 열지 못했습니다:', e))
    child.unref()
    return true
  }
  const quote = (v: string) => `'${v.replaceAll("'", "'\\''")}'`
  const cmd = `cd ${quote(cwd)} && ${quote(bin)} ${args.map(quote).join(' ')}`
  const script = `tell application "Terminal"\nactivate\ndo script "${cmd.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"\nend tell`
  await run('osascript', ['-e', script])
  return true
}
