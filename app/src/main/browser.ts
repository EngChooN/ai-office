import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { app } from 'electron'
import type { McpConfig } from '../shared/customMcp.ts'
import { t } from '../shared/i18n/index.ts'
import { SHARED_FOLDER } from './browserLive/share.ts'
import { IS_WINDOWS, toolEnv } from './platform'

// 브라우저 장비: 직원 전용 크롬 창(Playwright MCP)을 세션에 붙인다. 대표의 크롬·로그인과는 프로필을 나눈다

/** 받아 실행할 MCP 패키지 버전 — @latest는 새 판이 나오면 말없이 바뀌므로 확인한 버전으로 고정한다 */
const PLAYWRIGHT_MCP_VERSION = '0.0.83'
/** 받아 실행할 MCP 패키지 (npx가 처음 한 번 내려받는다) */
const PLAYWRIGHT_MCP = `@playwright/mcp@${PLAYWRIGHT_MCP_VERSION}`

const HOME = os.homedir()

/** PATH 밖에 흔히 node가 깔리는 곳 (Finder·탐색기로 앱을 열면 PATH가 짧다) */
function nodeDirs() {
  const dirs = IS_WINDOWS
    ? [path.join(process.env.ProgramFiles ?? 'C:\\Program Files', 'nodejs'), path.join(process.env.APPDATA ?? path.join(HOME, 'AppData', 'Roaming'), 'npm'), path.join(HOME, 'AppData', 'Local', 'Volta', 'bin')]
    : [path.join(HOME, '.volta', 'bin'), path.join(HOME, '.local', 'share', 'fnm', 'aliases', 'default', 'bin')]
  // nvm: 가장 높은 버전 하나
  const nvm = IS_WINDOWS ? process.env.NVM_SYMLINK : path.join(HOME, '.nvm', 'versions', 'node')
  if (nvm && !IS_WINDOWS) {
    try {
      const latest = fs
        .readdirSync(nvm)
        .filter((v) => /^v\d+/.test(v))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0]
      if (latest) dirs.push(path.join(nvm, latest, 'bin'))
    } catch {
      // nvm 없음
    }
  } else if (nvm) dirs.push(nvm)
  return dirs
}

/** 실행할 명령 앞부분: 맥은 npx, 윈도우는 node + npx-cli.js (npx.cmd를 cmd로 감싸면 빈칸 든 경로의 따옴표가 깨진다) */
let found: { command: string; prefix: string[]; dir: string } | null = null

/** npx와 node가 같이 있는 폴더를 찾는다 (npx는 node로 도는 스크립트라 둘 다 필요). 찾으면 기억하고, 못 찾으면 다음에 다시 본다(그사이 설치할 수 있다) */
export function findNpx() {
  if (found) return found
  const searchPath = (toolEnv().PATH ?? '').split(path.delimiter)
  const dirs = [...searchPath, ...nodeDirs()].filter(Boolean)
  for (const dir of dirs) {
    if (IS_WINDOWS) {
      const cli = path.join(dir, 'node_modules', 'npm', 'bin', 'npx-cli.js')
      if (fs.existsSync(path.join(dir, 'node.exe')) && fs.existsSync(cli)) found = { command: path.join(dir, 'node.exe'), prefix: [cli], dir }
    } else if (fs.existsSync(path.join(dir, 'npx')) && fs.existsSync(path.join(dir, 'node'))) found = { command: path.join(dir, 'npx'), prefix: [], dir }
    if (found) break
  }
  return found
}

/** 이 컴퓨터에서 브라우저 장비를 못 쓰는 이유 (쓸 수 있으면 null) */
export function browserUnavailable(): string | null {
  return findNpx() ? null : t('equip.browser.needNode')
}

/** 직원별 브라우저 프로필 폴더 — 한 번 로그인하면 다음에도 유지된다 */
export function browserProfileDir(staffId: string) {
  return path.join(app.getPath('userData'), 'browser', staffId)
}

/** 브라우저 프로필 폴더 — 기본은 직원별(browser/<staffId>/profile), 공용 로그인을 켜면 모두가 browser/_shared/profile 하나를 쓴다 */
export function browserProfilePath(userData: string, staffId: string, isShared: boolean) {
  return path.join(userData, 'browser', isShared ? SHARED_FOLDER : staffId, 'profile')
}

/** 방 브라우저의 폴더 이름. 방 값의 ':'는 윈도우 폴더 이름에 쓸 수 없다 */
export const roomBrowserFolder = (room: string) => `_room-${room.replace(/[^\w-]/g, '_') || 'all'}`

/**
 * 앱 밖 크롬(직원 도구가 스스로 띄운 창)의 공용 프로필 사용 중 표시 (메모리에만). 크롬은 같은 프로필을 동시에 못 열어서 한 번에 한 직원만 붙인다.
 * 앱이 띄우는 크롬은 하나를 창으로 나눠 쓰므로 잡지 않고, 비어 있는지만 본다 (browserLive/share.ts).
 * 사용 중 직원의 세션이 닫혀 있으면(isAlive=false) 놓은 것으로 보고 다음 직원이 넘겨받는다
 */
export function createBrowserLock(isAlive: (staffId: string) => boolean = () => true) {
  let holder: string | null = null
  const isFree = (staffId: string) => !holder || holder === staffId || !isAlive(holder)
  return {
    /** 다른 직원이 쓰는 중이 아닌가 (잡지는 않는다) */
    isFree,
    /** 잡았으면 true, 다른 직원이 쓰는 중이면 false */
    claim(staffId: string): boolean {
      if (!isFree(staffId)) return false
      holder = staffId
      return true
    },
    release(staffId: string) {
      if (holder === staffId) holder = null
    },
    holder: () => holder,
    /** 쉬는(세션이 닫힌) 직원이 잡고 있는 잠금을 풀어 준다. 일하는 중이면 풀지 않고 false */
    releaseIfIdle(staffId: string): boolean {
      if (holder !== staffId) return false
      if (isAlive(staffId)) return false
      holder = null
      return true
    },
  }
}

export type BrowserLock = ReturnType<typeof createBrowserLock>

/** 고장 도우미: 쉬고 있는 직원이 잡은 공용 브라우저 잠금을 풀어 준다. 풀었으면 true */
export function releaseBrowserLockOf(lock: Pick<BrowserLock, 'holder' | 'releaseIfIdle'>, staffId: string): boolean {
  return lock.holder() === staffId && lock.releaseIfIdle(staffId)
}

/** 스크린샷이 저장되는 폴더 (보고에 이미지로 붙일 때 이 경로를 쓴다) */
export function browserOutputDir(staffId: string) {
  return path.join(browserProfileDir(staffId), 'output')
}

/** 크롬에 붙을 주소를 담은 파일 (나만 읽기). 열쇠는 앱을 켤 때마다 새로 만들어 지난 파일로는 못 붙는다 */
function writeConnectFile(staffId: string, cdpEndpoint: string) {
  const file = path.join(browserProfileDir(staffId), 'connect.json')
  fs.writeFileSync(file, JSON.stringify({ browser: { cdpEndpoint } }), { mode: 0o600 })
  fs.chmodSync(file, 0o600)
  return file
}

/**
 * 세션 mcpServers에 넣을 Playwright MCP 설정. 실행 환경이 없으면 null.
 * endpoint(로그인 폴더): 앱이 띄운 크롬에 붙을 주소 — 있으면 그 화면이 앱 안에 보인다. 없으면(크롬이 없는 PC 등) 예전처럼 도구가 바깥 창을 띄운다.
 * 주소에는 비밀 열쇠가 있어 실행 인자·환경 변수(다른 프로그램이 볼 수 있다) 대신 나만 읽는 파일로 넘긴다
 */
export function browserMcpConfig(staffId: string, isShared = false, endpoint: (profile: string) => string | null = () => null): McpConfig | null {
  const npx = findNpx()
  if (!npx) return null
  const profile = browserProfilePath(app.getPath('userData'), staffId, isShared)
  const output = browserOutputDir(staffId)
  fs.mkdirSync(profile, { recursive: true })
  fs.mkdirSync(output, { recursive: true })
  const url = endpoint(profile)
  const args = ['-y', PLAYWRIGHT_MCP, ...(url ? ['--config', writeConnectFile(staffId, url)] : ['--user-data-dir', profile]), '--output-dir', output]
  const env = { ...toolEnv(), PATH: [npx.dir, toolEnv().PATH].filter(Boolean).join(path.delimiter) } as Record<string, string>
  return { type: 'stdio', command: npx.command, args: [...npx.prefix, ...args], env }
}
