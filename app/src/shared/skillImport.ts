// 외부 업무 방법(스킬) 가져오기 — 타입과 위험 판정 순수 함수 (파일·네트워크는 main/skillImport.ts)
// 화면 문구는 i18n 키(skillImport.risk.<code> 등)로 쓰므로 여기서는 code만 다룬다.

export type RiskLevel = 'green' | 'yellow' | 'red' | 'blocked'
export type RiskCode = 'script' | 'dangerous-command' | 'unsafe-name' | 'unsafe-link' | 'asks-secret' | 'unknown-source' | 'too-large'
export interface Risk {
  code: RiskCode
  level: Exclude<RiskLevel, 'green'>
  fileHint?: string
}
export type SkillProvider = 'claude' | 'codex'

export type SkillImportSource = { kind: 'link'; url: string } | { kind: 'zip'; path: string } | { kind: 'folder'; path: string }

export interface ImportSkillInfo {
  name: string
  description: string
  fileCount: number
  totalBytes: number
  risks: Risk[]
  level: RiskLevel
  providers: SkillProvider[]
}
export interface PrepareResult {
  importId: string
  skills: ImportSkillInfo[]
  sourceTrust: 'official' | 'unknown'
}

/** 승인(skillGrant) — PC 창에서 대표가 직접 누른 때만. 위험 확인 체크도 여기서 받는다 */
export interface GrantRequest {
  importId: string
  names: string[]
  /** "위험 내용을 읽었고 그래도 쓰겠어요" 체크 — red가 하나라도 있으면 true여야 한다 */
  acknowledgedRisks: boolean
}
export interface GrantResult {
  /** 설치(skillApprove)에 그대로 돌려줄 1회용 표 — 10분 */
  approvalTicket: string
}

export interface ApproveRequest {
  importId: string
  /** prepare가 준 승인 표 — 없거나 틀리면 설치하지 않는다 */
  approvalTicket?: string
  names: string[]
  scope: 'user' | 'project'
  projectDir?: string
  /** (참고용) 위험 확인 값은 승인(skillGrant) 때 받은 것만 쓴다 — 여기 값은 무시한다 */
  acknowledgedRisks?: boolean
  /** 이름을 바꿔 설치할 때 원래 이름 → 새 이름 */
  rename?: Record<string, string>
  /** 같은 이름이 이미 있을 때: 이름을 바꿔 설치 / 건너뛰기 (덮어쓰지 않는다) */
  onExists: 'rename' | 'skip'
}
export interface ApproveResult {
  installed: { name: string; originalName: string; scope: 'user' | 'project'; dir: string }[]
  skipped: { name: string; reason: 'exists' }[]
}

export interface ImportedSkill {
  name: string
  scope: 'user' | 'project'
  projectDir: string | null
  dir: string
  /** 링크 주소, 로컬은 'zip'·'folder' */
  source: string
  importedAt: number
  level: RiskLevel
}

export type SkillImportErrorCode =
  | 'bad-source' // 주소·경로 형식이 틀림 (https 아님 등)
  | 'not-found' // 주소·폴더에서 찾지 못함
  | 'network' // 받는 중 인터넷 끊김
  | 'cannot-open' // 깨졌거나 비밀번호가 걸렸거나 열 수 없는 압축
  | 'too-large' // 상한 초과
  | 'unsafe-archive' // 경로 탈출·심볼릭 링크 항목이 든 압축
  | 'no-skill' // 업무 방법(SKILL.md)이 없음
  | 'unknown-import' // 없는(이미 끝난) importId
  | 'blocked' // 설치 불가 항목
  | 'needs-acknowledge' // 빨간 항목인데 확인 체크 없음
  | 'bad-scope' // 프로젝트 폴더 없음 등
  | 'unknown-skill' // names에 없는 이름
  | 'ticket-invalid' // 승인 표가 없거나 틀렸거나 시간이 지남 (검사 결과가 바뀐 경우 포함)
  | 'pc-only' // 이 PC 창이 아닌 곳(원격·직원 도구)에서 설치하려 함
  | 'not-imported' // 가져온 것이 아니라 지우지 않음

/** i18n 키가 되는 오류 코드 — 화면은 `skillImport.error.${code}` */
export class SkillImportError extends Error {
  code: SkillImportErrorCode
  constructor(code: SkillImportErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code)
    this.name = 'SkillImportError'
    this.code = code
  }
}

export const IMPORT_TAG_FILE = '.ai-office-import.json'

export const SKILL_IMPORT_LIMITS = {
  /** 받는·여는 압축 파일 크기 */
  archiveBytes: 50 * 1024 * 1024,
  /** 풀었을 때 전체 크기 (압축 폭탄 방지) */
  totalBytes: 100 * 1024 * 1024,
  entries: 5000,
  skills: 50,
  /** 이 크기를 넘는 스킬은 노랑 '용량이 커요' */
  largeSkillBytes: 10 * 1024 * 1024,
  redirects: 5,
  /** 지시문 검사는 이 크기까지만 읽는다 */
  textScanBytes: 1024 * 1024,
}

const LEVEL_OF: Record<RiskCode, Risk['level']> = {
  script: 'red',
  'dangerous-command': 'red',
  'unsafe-name': 'blocked',
  'unsafe-link': 'blocked',
  'asks-secret': 'yellow',
  'unknown-source': 'yellow',
  'too-large': 'yellow',
}
export const RISK_CODES = Object.keys(LEVEL_OF) as RiskCode[]

export const makeRisk = (code: RiskCode, fileHint?: string): Risk => ({ code, level: LEVEL_OF[code], ...(fileHint ? { fileHint } : {}) })

const RANK: Record<RiskLevel, number> = { green: 0, yellow: 1, red: 2, blocked: 3 }
export const worstLevel = (risks: Risk[]): RiskLevel => risks.reduce<RiskLevel>((w, r) => (RANK[r.level] > RANK[w] ? r.level : w), 'green')

const SCRIPT_EXT = new Set(['.sh', '.bash', '.zsh', '.fish', '.csh', '.ksh', '.command', '.ps1', '.psm1', '.bat', '.cmd', '.vbs', '.wsf', '.py', '.pyw', '.js', '.mjs', '.cjs', '.ts', '.rb', '.pl', '.php', '.lua', '.exe', '.dll', '.com', '.msi', '.scr', '.jar', '.so', '.dylib', '.app', '.scpt', '.applescript', '.reg', '.lnk'])

/** 실행 파일·스크립트인지 — 확장자, 파일 첫 바이트(#! · MZ · ELF · Mach-O), 실행 권한 비트로 본다 */
export function isScriptFile(rel: string, head?: Uint8Array, mode?: number): boolean {
  const dot = rel.lastIndexOf('.')
  if (dot > rel.lastIndexOf('/') && SCRIPT_EXT.has(rel.slice(dot).toLowerCase())) return true
  if (mode !== undefined && (mode & 0o111) !== 0) return true
  if (head && head.length >= 2) {
    if (head[0] === 0x23 && head[1] === 0x21) return true // #!
    if (head[0] === 0x4d && head[1] === 0x5a) return true // MZ
    if (head.length >= 4) {
      const w = (head[0] << 24) | (head[1] << 16) | (head[2] << 8) | head[3]
      if (w === 0x7f454c46 || w === 0xfeedface || w === 0xfeedfacf || w === 0xcefaedfe || w === 0xcffaedfe || w === 0xcafebabe) return true
    }
  }
  return false
}

const DANGEROUS = [
  /\b(curl|wget)\b/i,
  /(^|[\s;&|`$(])sudo\b/i,
  /(^|[\s;&|`$(])rm\s+(-[a-z-]+\s+)*[^\s]/,
  /\b(rmdir|shred|mkfs)\b\s/i,
  /\bdel\s+\/[a-z]/i,
  /\b(Invoke-WebRequest|Invoke-Expression|Invoke-RestMethod|iwr|iex|certutil|bitsadmin)\b/i,
  /\|\s*(ba|z)?sh\b/,
  /\bchmod\s+(-\w+\s+)?[+0-7]/,
  /\b(download|fetch|install)\b[^\n]{0,60}https?:\/\//i,
  /https?:\/\/[^\s)]*\s+(?:으로|를|을)?\s*(?:다운로드|내려받)/,
  /(다운로드|내려받)[^\n]{0,40}https?:\/\//,
  /관리자\s*권한|runas\b/i,
]
const SECRET = [
  /\b(password|passwd|passphrase|api[ _-]?key|secret|access[ _-]?token|credentials?)\b[^\n]{0,40}\b(enter|paste|type|provide|input|ask|share|send)\b/i,
  /\b(enter|paste|type|provide|input|ask|share|send)\b[^\n]{0,40}\b(password|passwd|passphrase|api[ _-]?key|secret|access[ _-]?token|credentials?)\b/i,
  /(비밀번호|패스워드|암호|API\s*키|토큰|시크릿)[^\n]{0,20}(입력|넣|붙여|알려|물어|요청)/,
  /(입력|넣|붙여|알려|물어)[^\n]{0,20}(비밀번호|패스워드|API\s*키|토큰|시크릿)/,
  /(パスワード|APIキー|トークン)[^\n]{0,20}(入力|貼り付け|教えて)/,
  /(输入|粘贴|提供)[^\n]{0,12}(密码|密钥|API\s*密钥|令牌)/,
]

/** 지시문(글) 안의 위험 신호 코드들 — 실행하지 않고 글자만 본다 */
export function scanInstructionText(text: string): RiskCode[] {
  const out: RiskCode[] = []
  if (DANGEROUS.some((re) => re.test(text))) out.push('dangerous-command')
  if (SECRET.some((re) => re.test(text))) out.push('asks-secret')
  return out
}

/** 스킬 이름이 경로를 가리킬 수 있는지 ('.'·경로 문자·제어 문자·빈 이름) — 이러면 설치 불가 */
export const isUnsafeSkillName = (name: string) => !name.trim() || /[./\\:\u0000-\u001f]/.test(name) || name.startsWith('~')

const OFFICIAL_HOSTS = ['github.com', 'codeload.github.com', 'raw.githubusercontent.com', 'gitlab.com']
export const isOfficialHost = (host: string) => OFFICIAL_HOSTS.includes(host.toLowerCase())

const privateV4 = (a: number, b: number) =>
  a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19)) || a >= 224

/** IPv6 글자 → 16비트 8토막. 형식이 아니면 null (끝에 IPv4가 붙은 모양도 받는다) */
function parseV6(h: string): number[] | null {
  let s = h.split('%')[0]
  const v4 = s.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const n = v4.slice(1).map(Number)
    if (n.some((x) => x > 255)) return null
    s = s.slice(0, v4.index) + ((n[0] << 8) | n[1]).toString(16) + ':' + ((n[2] << 8) | n[3]).toString(16)
  }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const side = (x: string) => (x ? x.split(':') : [])
  const head = side(halves[0])
  const tail = halves.length === 2 ? side(halves[1]) : []
  if (halves.length === 1 ? head.length !== 8 : head.length + tail.length > 7) return null
  const groups = [...head, ...(halves.length === 2 ? Array(8 - head.length - tail.length).fill('0') : []), ...tail]
  if (groups.some((g) => !/^[0-9a-f]{1,4}$/i.test(g))) return null
  return groups.map((g) => parseInt(g, 16))
}

/** 안에서 연결하지 않을 주소(내 컴퓨터·사설망·링크로컬·IPv4를 감싼 IPv6 포함). 이름(localhost 등)도 받는다 */
export function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (m) return privateV4(Number(m[1]), Number(m[2]))
  if (h.includes(':')) {
    const g = parseV6(h)
    if (!g) return true // 읽을 수 없는 주소는 막는다
    const zeros = (n: number) => g.slice(0, n).every((x) => x === 0)
    if (zeros(7) && g[7] <= 1) return true // :: , ::1
    // IPv4를 감싼 모양: ::ffff:a.b.c.d(매핑) · ::a.b.c.d(호환) · 64:ff9b::a.b.c.d(NAT64)
    if ((zeros(5) && (g[5] === 0xffff || g[5] === 0)) || (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0))) return privateV4(g[6] >> 8, g[6] & 255)
    if ((g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xff00) === 0xff00) return true // 사설(fc00::/7)·링크로컬(fe80::/10)·멀티캐스트
  }
  return false
}

/** GitHub 저장소 주소 → 받을 zip 주소 + 그 안의 하위 폴더. 형식이 아니면 null */
export function resolveGithubZip(u: URL): { zipUrl: string; subpath: string } | null {
  if (u.hostname.toLowerCase() !== 'github.com' || u.port) return null
  let segs: string[]
  try {
    segs = u.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return null
  }
  if (segs.length < 2 || segs.some((s) => s === '..' || s === '.' || /[\\\u0000]/.test(s))) return null
  const owner = segs[0]
  const repo = segs[1].replace(/\.git$/, '')
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null
  const [kind, ref, ...rest] = segs.slice(2)
  if (!kind) return { zipUrl: `https://github.com/${owner}/${repo}/archive/HEAD.zip`, subpath: '' }
  if (kind === 'tree' && ref) return { zipUrl: `https://codeload.github.com/${owner}/${repo}/zip/${encodeURIComponent(ref)}`, subpath: rest.join('/') }
  if (kind === 'blob' && ref && rest.length) {
    // 파일 주소(…/SKILL.md)면 그 파일이 든 폴더를 가리킨 것으로 본다
    return { zipUrl: `https://codeload.github.com/${owner}/${repo}/zip/${encodeURIComponent(ref)}`, subpath: rest.slice(0, -1).join('/') }
  }
  if (kind === 'archive') return { zipUrl: u.toString(), subpath: '' }
  return null
}

/** 압축 안 경로를 안전한 상대 경로로 — ../·절대 경로·드라이브·NUL이면 null (zip-slip 차단) */
export function safeArchivePath(name: string): string | null {
  const n = name.replace(/\\/g, '/')
  if (!n || n.includes('\u0000') || n.startsWith('/') || /^[a-zA-Z]:/.test(n)) return null
  const parts = n.split('/').filter((p) => p && p !== '.')
  if (parts.some((p) => p === '..')) return null
  return parts.length ? parts.join('/') : null
}
