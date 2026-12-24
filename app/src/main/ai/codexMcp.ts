import { BROWSER_EQUIPMENT } from '../../shared/browserTools.ts'
import { COMPUTER_EQUIPMENT } from '../../shared/computerTools.ts'
import type { RuntimeMcpServer } from './types.ts'

// 직원 장비(MCP) → Codex app-server의 `-c mcp_servers.<이름>.<키>=<TOML 값>` 인자. 프로세스 없이 테스트할 수 있게 순수 함수로 둔다.
// 비밀 값(토큰·헤더)은 인자(ps에 보인다) 대신 app-server 환경 변수로 넘기고 설정에는 변수 이름만 적는다.

/** TOML 기본 문자열 (JSON 문자열 이스케이프와 호환) */
const tomlString = (v: string) => JSON.stringify(v)
const tomlKey = (k: string) => (/^[A-Za-z0-9_-]+$/.test(k) ? k : tomlString(k))
const tomlArray = (v: string[]) => `[${v.map(tomlString).join(',')}]`
const tomlTable = (v: Record<string, string>) => `{${Object.entries(v).map(([k, x]) => `${tomlKey(k)}=${tomlString(x)}`).join(',')}}`

/** 환경 변수 이름에 쓸 수 있게 */
const envSafe = (s: string) => s.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()

export interface CodexMcpConfig {
  /** app-server 실행 인자 (`-c key=value` 쌍들) */
  args: string[]
  /** app-server 프로세스 환경에 더할 값 */
  env: Record<string, string>
}

/** Codex 설정(config.toml)에 있는 MCP 중 이번 세션에서 꺼야 할 이름 — 장비로 고르지 않은 것, 그리고 서비스 연결인데 이 직원 범위 밖이라 지급에서 빠진 것
 *  (같은 이름이 Codex 설정에 있으면 Codex가 자기 설정으로 직접 띄우므로, 지급 제외만으로는 못 막는다) */
export function codexDisabledMcp(configNames: string[], selected: string[], supplied: Record<string, unknown>, isService: (name: string) => boolean): string[] {
  return configNames.filter((n) => !selected.includes(n) || (isService(n) && !Object.hasOwn(supplied, n)))
}

/** 서버 목록 → 실행 인자·환경. 같은 이름은 뒤의 것이 덮는다 */
export function codexMcpConfig(servers: Record<string, RuntimeMcpServer>, disable: string[] = []): CodexMcpConfig {
  const args: string[] = []
  const env: Record<string, string> = {}
  const set = (name: string, key: string, value: string) => args.push('-c', `mcp_servers.${tomlKey(name)}.${key}=${value}`)
  for (const [name, server] of Object.entries(servers)) {
    if ('url' in server) {
      // Codex는 Streamable HTTP만 지원한다 (sse 설정도 같은 url로 시도한다)
      set(name, 'url', tomlString(server.url))
      const headers = { ...server.headers }
      const authKey = Object.keys(headers).find((k) => k.toLowerCase() === 'authorization')
      const bearer = authKey ? /^Bearer\s+(.+)$/i.exec(headers[authKey])?.[1] : undefined
      if (authKey && bearer) {
        const v = `AI_OFFICE_MCP_${envSafe(name)}_TOKEN`
        env[v] = bearer
        set(name, 'bearer_token_env_var', tomlString(v))
        delete headers[authKey]
      }
      const named: Record<string, string> = {}
      for (const [h, value] of Object.entries(headers)) {
        const v = `AI_OFFICE_MCP_${envSafe(name)}_H_${envSafe(h)}`
        env[v] = value
        named[h] = v
      }
      if (Object.keys(named).length) set(name, 'env_http_headers', tomlTable(named))
    } else {
      set(name, 'command', tomlString(server.command))
      if (server.args?.length) set(name, 'args', tomlArray(server.args))
      if (server.env && Object.keys(server.env).length) set(name, 'env', tomlTable(server.env))
    }
    // 시작이 오래 걸려도(npx 첫 실행 등) 직원이 일을 시작할 수 있게
    set(name, 'startup_timeout_sec', '60')
    // 사무실 도구는 대표 결재(프로젝트 간 협업 승인)를 기다리며 답을 늦게 줄 수 있다 — 기본 60초에 끊기지 않게 하루까지 기다린다
    if (name === 'office') set(name, 'tool_timeout_sec', '86400')
    // 보기만 하는 도구도 앱에 먼저 묻게 한다 — 대표가 직접 조작하는 동안 화면을 읽지 못하게 (허용 여부는 앱이 정한다)
    if (name === BROWSER_EQUIPMENT || name === COMPUTER_EQUIPMENT) set(name, 'default_tools_approval_mode', '"prompt"')
  }
  // 사용자 Codex 설정(config.toml)에 있는 서버 중 직원 장비로 고르지 않은 것은 이 세션에서만 끈다 (설정 파일은 건드리지 않는다)
  for (const name of disable) if (!(name in servers)) args.push('-c', `mcp_servers.${tomlKey(name)}.enabled=false`)
  return { args, env }
}
