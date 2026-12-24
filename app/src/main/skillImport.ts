import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import dns from 'node:dns'
import https from 'node:https'
import { Readable } from 'node:stream'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { isValidManualName, slugFromTitle, uniqueManualName } from '../shared/manualName.ts'
import {
  IMPORT_TAG_FILE,
  SKILL_IMPORT_LIMITS as LIM,
  SkillImportError,
  isOfficialHost,
  isPrivateHost,
  isScriptFile,
  isUnsafeSkillName,
  makeRisk,
  resolveGithubZip,
  safeArchivePath,
  scanInstructionText,
  worstLevel,
  type ApproveRequest,
  type ApproveResult,
  type GrantRequest,
  type GrantResult,
  type ImportSkillInfo,
  type ImportedSkill,
  type PrepareResult,
  type Risk,
  type RiskLevel,
  type SkillImportSource,
} from '../shared/skillImport.ts'
import { parseManualFile } from './manuals.ts'
import { isRemoteCall } from './remoteContext.ts'

// 외부 업무 방법 가져오기: (a) 임시 폴더에 받아 열어 본다 → (b) 승인하면 설치 → (c) 취소하면 임시 폴더 삭제.
// (a)는 아무것도 실행하지 않고, 설치 위치(~/.claude/skills·프로젝트 .claude/skills)에는 아무것도 쓰지 않는다.
// 설치 위치는 manuals.ts와 같아서 Claude·GPT(codexSkillRoots) 직원이 같은 경로로 읽는다.

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>
export interface SkillImportDeps {
  /** 내 계정 스킬 폴더의 기준(홈). 기본 os.homedir() */
  home?: string
  /** 임시 폴더 기준. 기본 os.tmpdir() */
  tmpdir?: string
  fetch?: FetchFn
  /** 이름 → 실제 접속 IP들 (기본 dns.lookup). 시험에서 가짜로 바꾼다 */
  resolveHost?: (host: string) => Promise<string[]>
  now?: () => number
}

interface StagedSkill {
  info: ImportSkillInfo
  /** 스킬 폴더 (임시 폴더 안 절대 경로) */
  dir: string
  /** 스킬 폴더 기준 상대 경로들 (이 스킬 것만) */
  files: string[]
  /** 준비 때 찍은 파일 내용·검사 결과 지문 — 설치 직전에 같은지 다시 본다 */
  digest: string
}
interface Session {
  tmp: string
  /** 설치 승인 표 — 승인(grant) 통로에서만 만든다. 승인한 이름·위험 확인 값이 함께 묶인다 */
  ticket: { value: string; expires: number; names: Set<string>; acknowledged: boolean } | null
  createdAt: number
  source: string
  skills: Map<string, StagedSkill>
}

const TEXT_EXT = new Set(['.md', '.markdown', '.mdx', '.txt', '.rst', '.yaml', '.yml', '.json', '.toml'])
const STALE_MS = 60 * 60 * 1000
const TICKET_MS = 10 * 60 * 1000
const TMP_PREFIX = 'ai-office-skill-import-'
const norm = (p: string) => p.split(path.sep).join('/')
const inside = (root: string, p: string) => p === root || p.startsWith(root + path.sep)

// ───────── zip 읽기 (node 내장 zlib만) ─────────

function extractZip(buf: Buffer, dest: string) {
  const bad = () => new SkillImportError('cannot-open')
  if (buf.length > LIM.archiveBytes) throw new SkillImportError('too-large')
  try {
    let eocd = -1
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) {
        eocd = i
        break
      }
    }
    if (eocd < 0) throw bad()
    const count = buf.readUInt16LE(eocd + 10)
    const cdOffset = buf.readUInt32LE(eocd + 16)
    if (count === 0xffff || cdOffset === 0xffffffff) throw bad() // zip64는 받지 않는다
    if (count > LIM.entries) throw new SkillImportError('too-large')
    // 먼저 목록 전체를 검사한 뒤에만 풀기 시작한다 (나쁜 항목이 하나라도 있으면 아무것도 풀지 않는다)
    interface Ent { rel: string; isDir: boolean; method: number; comp: number; size: number; local: number; exec: boolean }
    const ents: Ent[] = []
    let ptr = cdOffset
    let declared = 0
    for (let i = 0; i < count; i++) {
      if (buf.readUInt32LE(ptr) !== 0x02014b50) throw bad()
      const host = buf.readUInt16LE(ptr + 4) >> 8
      const flags = buf.readUInt16LE(ptr + 8)
      const method = buf.readUInt16LE(ptr + 10)
      const comp = buf.readUInt32LE(ptr + 20)
      const size = buf.readUInt32LE(ptr + 24)
      const nameLen = buf.readUInt16LE(ptr + 28)
      const extraLen = buf.readUInt16LE(ptr + 30)
      const commentLen = buf.readUInt16LE(ptr + 32)
      const attr = buf.readUInt32LE(ptr + 38)
      const local = buf.readUInt32LE(ptr + 42)
      const rawName = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen)
      ptr += 46 + nameLen + extraLen + commentLen
      if (flags & 1) throw bad() // 비밀번호
      if (comp === 0xffffffff || size === 0xffffffff || local === 0xffffffff) throw bad()
      const unixMode = host === 3 ? (attr >>> 16) & 0o177777 : 0
      if ((unixMode & 0o170000) === 0o120000) throw new SkillImportError('unsafe-archive', 'symlink')
      const n = rawName.replace(/\\/g, '/')
      if (n === '' || n === './' || n.startsWith('__MACOSX/') || n.endsWith('.DS_Store')) continue
      const rel = safeArchivePath(n)
      if (!rel) throw new SkillImportError('unsafe-archive', rawName)
      const isDir = n.endsWith('/')
      if (!isDir && method !== 0 && method !== 8) throw bad()
      declared += size
      if (declared > LIM.totalBytes) throw new SkillImportError('too-large')
      ents.push({ rel, isDir, method, comp, size, local, exec: (unixMode & 0o111) !== 0 })
    }
    let total = 0
    for (const e of ents) {
      const out = path.join(dest, e.rel)
      if (!inside(dest, out)) throw new SkillImportError('unsafe-archive', e.rel)
      if (e.isDir) {
        fs.mkdirSync(out, { recursive: true })
        continue
      }
      if (buf.readUInt32LE(e.local) !== 0x04034b50) throw bad()
      const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28)
      const data = buf.subarray(start, start + e.comp)
      if (data.length !== e.comp) throw bad()
      const raw = e.method === 0 ? data : zlib.inflateRawSync(data, { maxOutputLength: Math.max(e.size, 1) })
      if (raw.length !== e.size) throw bad()
      total += raw.length
      if (total > LIM.totalBytes) throw new SkillImportError('too-large')
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.writeFileSync(out, raw, { mode: e.exec ? 0o755 : 0o644 })
    }
  } catch (e) {
    if (e instanceof SkillImportError) throw e
    throw bad() // 범위 밖 읽기·inflate 오류·파일/폴더 충돌 = 깨진 압축
  }
}

// ───────── 폴더 복사 (읽기만 하고 임시 폴더로) ─────────

interface LinkRec {
  /** 임시 폴더 기준 상대 경로 */
  rel: string
  /** 가리키는 실제 경로(원본 쪽). 못 찾으면 null */
  target: string | null
}
function copyFolder(src: string, dest: string): { links: LinkRec[]; realRoot: string } {
  const realRoot = fs.realpathSync(src)
  const links: LinkRec[] = []
  let count = 0
  let bytes = 0
  const walk = (dir: string, rel: string) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (d.name === '.git' || d.name === 'node_modules' || d.name === '.DS_Store') continue
      if (++count > LIM.entries) throw new SkillImportError('too-large')
      const abs = path.join(dir, d.name)
      const r = rel ? `${rel}/${d.name}` : d.name
      if (d.isSymbolicLink()) {
        let target: string | null = null
        try {
          target = fs.realpathSync(abs)
        } catch {
          /* 끊긴 링크 */
        }
        links.push({ rel: r, target })
      } else if (d.isDirectory()) {
        fs.mkdirSync(path.join(dest, r), { recursive: true })
        walk(abs, r)
      } else if (d.isFile()) {
        const st = fs.statSync(abs)
        bytes += st.size
        if (bytes > LIM.totalBytes) throw new SkillImportError('too-large')
        fs.copyFileSync(abs, path.join(dest, r))
      }
    }
  }
  walk(src, '')
  return { links, realRoot }
}

// ───────── 내려받기 ─────────

const defaultResolve = async (host: string) => (await dns.promises.lookup(host, { all: true, verbatim: true })).map((a) => a.address)

/** 검사한 IP로만 접속하는 https 요청 (이름 풀이가 검사 뒤에 바뀌어도 그 주소로는 가지 않는다) */
function pinnedFetch(address: string): FetchFn {
  return (url, init) =>
    new Promise<Response>((resolve, reject) => {
      const u = new URL(url)
      const family = address.includes(':') ? 6 : 4
      const req = https.request(
        { host: u.hostname, port: u.port ? Number(u.port) : 443, servername: u.hostname, path: u.pathname + u.search, method: 'GET', headers: init?.headers as Record<string, string>, signal: init?.signal ?? undefined, lookup: ((_h: string, o: { all?: boolean }, cb: (...a: unknown[]) => void) => (o?.all ? cb(null, [{ address, family }]) : cb(null, address, family))) as never },
        (r) => {
          const headers = new Headers()
          for (const [k, v] of Object.entries(r.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
          const status = r.statusCode ?? 0
          if ([101, 204, 205, 304].includes(status)) {
            r.resume()
            resolve(new Response(null, { status, headers }))
          } else resolve(new Response(Readable.toWeb(r) as unknown as ReadableStream, { status, headers }))
        },
      )
      req.on('error', reject)
      req.end()
    })
}

async function download(url: string, fetchFn: FetchFn | undefined, resolveHost: (host: string) => Promise<string[]>): Promise<Buffer> {
  let cur = url
  for (let hop = 0; hop <= LIM.redirects; hop++) {
    let u: URL
    try {
      u = new URL(cur)
    } catch {
      throw new SkillImportError('bad-source')
    }
    if (u.protocol !== 'https:' || isPrivateHost(u.hostname) || u.username || u.password) throw new SkillImportError('bad-source')
    // 이름을 실제 접속 주소로 풀어 하나라도 내부 주소면 막는다 (이동 주소마다 다시 한다)
    let addrs: string[]
    try {
      addrs = await resolveHost(u.hostname.replace(/^\[|\]$/g, ''))
    } catch {
      throw new SkillImportError('network')
    }
    if (!addrs.length || addrs.some((a) => isPrivateHost(a))) throw new SkillImportError('bad-source')
    const doFetch = fetchFn ?? pinnedFetch(addrs[0])
    let res: Response
    try {
      res = await doFetch(u.toString(), { redirect: 'manual', signal: AbortSignal.timeout(60_000), headers: { 'user-agent': 'ai-office' } })
    } catch {
      throw new SkillImportError('network')
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) throw new SkillImportError('not-found')
      cur = new URL(loc, u).toString()
      continue
    }
    if (res.status >= 500) throw new SkillImportError('network')
    if (!res.ok) throw new SkillImportError('not-found')
    const len = Number(res.headers.get('content-length') ?? 0)
    if (len > LIM.archiveBytes) throw new SkillImportError('too-large')
    try {
      const chunks: Uint8Array[] = []
      let got = 0
      if (res.body) {
        const reader = res.body.getReader()
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          got += value.length
          if (got > LIM.archiveBytes) {
            void reader.cancel().catch(() => {})
            throw new SkillImportError('too-large')
          }
          chunks.push(value)
        }
      } else {
        const ab = Buffer.from(await res.arrayBuffer())
        if (ab.length > LIM.archiveBytes) throw new SkillImportError('too-large')
        chunks.push(ab)
      }
      return Buffer.concat(chunks)
    } catch (e) {
      if (e instanceof SkillImportError) throw e
      throw new SkillImportError('network')
    }
  }
  throw new SkillImportError('network', 'too many redirects')
}

// ───────── 스킬 찾기·위험 살피기 ─────────

function findSkillDirs(root: string): string[] {
  const out: string[] = []
  const walk = (dir: string, depth: number) => {
    if (depth > 8) return
    let ents: fs.Dirent[]
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    if (ents.some((e) => e.name === 'SKILL.md' && e.isFile())) out.push(dir)
    for (const e of ents) if (e.isDirectory() && e.name !== 'node_modules' && e.name !== '.git') walk(path.join(dir, e.name), depth + 1)
  }
  walk(root, 0)
  return out
}

function listFiles(dir: string, skillDirs: Set<string>): string[] {
  const out: string[] = []
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name)
      if (e.isDirectory()) {
        if (!skillDirs.has(abs)) walk(abs) // 안에 든 다른 스킬은 따로 센다
      } else if (e.isFile()) out.push(norm(path.relative(dir, abs)))
    }
  }
  walk(dir)
  return out
}

function readHead(file: string): Buffer {
  const fd = fs.openSync(file, 'r')
  try {
    const b = Buffer.alloc(4)
    const n = fs.readSync(fd, b, 0, 4, 0)
    return b.subarray(0, n)
  } finally {
    fs.closeSync(fd)
  }
}

function inspectSkill(dir: string, files: string[], name: string, links: { rel: string; outside: boolean }[], untrustedLink: boolean): Risk[] {
  const risks: Risk[] = []
  const add = (r: Risk) => {
    if (!risks.some((x) => x.code === r.code)) risks.push(r)
  }
  if (isUnsafeSkillName(name)) add(makeRisk('unsafe-name'))
  const out = links.find((l) => l.outside)
  if (out) add(makeRisk('unsafe-link', out.rel))
  let bytes = 0
  for (const rel of files) {
    const abs = path.join(dir, rel)
    const st = fs.statSync(abs)
    bytes += st.size
    if (isScriptFile(rel, readHead(abs), st.mode)) add(makeRisk('script', rel))
    const dot = rel.lastIndexOf('.')
    if (TEXT_EXT.has(dot >= 0 ? rel.slice(dot).toLowerCase() : '') || rel === 'SKILL.md') {
      const fd = fs.openSync(abs, 'r')
      let text = ''
      try {
        const b = Buffer.alloc(Math.min(st.size, LIM.textScanBytes))
        fs.readSync(fd, b, 0, b.length, 0)
        text = b.toString('utf8')
      } finally {
        fs.closeSync(fd)
      }
      for (const code of scanInstructionText(text)) add(makeRisk(code, rel))
    }
  }
  if (bytes > LIM.largeSkillBytes) add(makeRisk('too-large'))
  if (untrustedLink) add(makeRisk('unknown-source'))
  return risks
}

/** SKILL.md frontmatter의 name: 줄을 바꾼다 (이름을 바꿔 설치할 때 폴더 이름과 맞춘다) */
function renameInSkillMd(text: string, name: string): string {
  const m = text.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/)
  if (!m) return text
  const body = /^name:/m.test(m[2]) ? m[2].replace(/^name:.*$/m, `name: ${name}`) : `name: ${name}\n${m[2]}`
  return m[1] + body + text.slice(m[1].length + m[2].length)
}

/** 스킬 파일 내용 + 검사 결과를 한 값으로 — 준비 뒤에 임시 폴더가 바뀌었는지 설치 직전에 알아본다 */
function skillDigest(sk: Pick<StagedSkill, 'dir' | 'files' | 'info'>): string {
  const h = createHash('sha256')
  h.update(JSON.stringify({ name: sk.info.name, level: sk.info.level, risks: sk.info.risks.map((r) => r.code).sort() }))
  for (const rel of [...sk.files].sort()) {
    h.update('\0' + rel + '\0')
    h.update(fs.readFileSync(path.join(sk.dir, rel)))
  }
  return h.digest('hex')
}

/** 앱이 꺼진 사이 남은 가져오기 임시 폴더 지우기 — 한 시간 넘은 것만 (다른 창이 쓰는 중인 것은 건드리지 않는다). 지운 개수를 돌려준다 */
export function sweepImportTmp(base: string, nowMs: number): number {
  let n = 0
  let ents: fs.Dirent[]
  try {
    ents = fs.readdirSync(base, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const e of ents) {
    if (!e.isDirectory() || !e.name.startsWith(TMP_PREFIX)) continue
    const dir = path.join(base, e.name)
    try {
      if (nowMs - fs.statSync(dir).mtimeMs <= STALE_MS) continue
      fs.rmSync(dir, { recursive: true, force: true })
      n++
    } catch {
      /* 지우지 못해도 다음에 다시 */
    }
  }
  return n
}

export function createSkillImporter(deps: SkillImportDeps = {}) {
  const home = () => deps.home ?? os.homedir()
  const tmpBase = () => deps.tmpdir ?? os.tmpdir()
  const now = () => (deps.now ?? Date.now)()
  const sessions = new Map<string, Session>()

  const dropSession = (id: string) => {
    const s = sessions.get(id)
    sessions.delete(id)
    if (s) fs.rmSync(s.tmp, { recursive: true, force: true })
  }

  /** (a) 임시 폴더에만 받아 열어 본다. 설치도 실행도 아니다 */
  async function prepareSkillImport(source: SkillImportSource): Promise<PrepareResult> {
    for (const [id, s] of sessions) if (now() - s.createdAt > STALE_MS) dropSession(id)
    sweepImportTmp(tmpBase(), now())
    const tmp = fs.mkdtempSync(path.join(tmpBase(), TMP_PREFIX))
    const stage = path.join(tmp, 'src')
    fs.mkdirSync(stage)
    try {
      let subpath = ''
      let links: LinkRec[] = []
      let realRoot = ''
      let trust: PrepareResult['sourceTrust'] = 'unknown'
      let sourceLabel: string = source.kind
      if (source.kind === 'link') {
        let u: URL
        try {
          u = new URL(source.url.trim())
        } catch {
          throw new SkillImportError('bad-source')
        }
        if (u.protocol !== 'https:' || isPrivateHost(u.hostname)) throw new SkillImportError('bad-source')
        // 다른 포트(github.com:8443 등)는 공식 주소가 아니다 — 포트를 바꿔 공식인 척하지 못하게
        trust = isOfficialHost(u.hostname) && !u.port ? 'official' : 'unknown'
        sourceLabel = `${u.origin}${u.pathname}`
        const gh = resolveGithubZip(u)
        let zipUrl: string
        if (gh) {
          zipUrl = gh.zipUrl
          subpath = gh.subpath
        } else if (u.pathname.toLowerCase().endsWith('.zip')) zipUrl = u.toString()
        else throw new SkillImportError('not-found')
        extractZip(await download(zipUrl, deps.fetch, deps.resolveHost ?? defaultResolve), stage)
      } else if (source.kind === 'zip') {
        let st: fs.Stats
        try {
          st = fs.statSync(source.path)
        } catch {
          throw new SkillImportError('not-found')
        }
        if (!st.isFile()) throw new SkillImportError('bad-source')
        if (st.size > LIM.archiveBytes) throw new SkillImportError('too-large')
        extractZip(fs.readFileSync(source.path), stage)
      } else {
        let st: fs.Stats
        try {
          st = fs.statSync(source.path)
        } catch {
          throw new SkillImportError('not-found')
        }
        if (!st.isDirectory()) throw new SkillImportError('bad-source')
        ;({ links, realRoot } = copyFolder(source.path, stage))
      }

      // 압축은 보통 최상위 폴더 하나(repo-main/)로 감싸 있다
      let searchRoot = stage
      let origPrefix = ''
      const top = fs.readdirSync(stage, { withFileTypes: true })
      if (source.kind !== 'folder' && top.length === 1 && top[0].isDirectory()) searchRoot = path.join(stage, top[0].name)
      if (subpath) {
        const sub = path.resolve(searchRoot, subpath)
        if (!inside(searchRoot, sub) || !fs.existsSync(sub)) throw new SkillImportError('not-found')
        searchRoot = sub
      }
      if (source.kind === 'folder') origPrefix = realRoot

      const dirs = findSkillDirs(searchRoot).slice(0, LIM.skills * 2)
      const dirSet = new Set(dirs)
      const skills = new Map<string, StagedSkill>()
      for (const dir of dirs) {
        let parsed
        try {
          parsed = parseManualFile(path.join(dir, 'SKILL.md'), 'user', null)
        } catch {
          parsed = null
        }
        const rawHead = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').replace(/\r\n?/g, '\n').match(/^---\n([\s\S]*?)\n---/)
        // frontmatter에 name·description이 둘 다 있는 폴더만 스킬로 본다
        if (!parsed || !rawHead || !/^name:\s*\S/m.test(rawHead[1]) || !parsed.description.trim()) continue
        if (skills.has(parsed.name)) continue
        const files = listFiles(dir, dirSet)
        const relDir = norm(path.relative(stage, dir))
        const mine = links
          .filter((l) => relDir === '' || l.rel === relDir || l.rel.startsWith(relDir + '/'))
          .map((l) => {
            const origDir = path.join(origPrefix, relDir)
            return { rel: relDir ? l.rel.slice(relDir.length + 1) : l.rel, outside: !l.target || !inside(origDir, l.target) }
          })
        const risks = inspectSkill(dir, files, parsed.name, mine, source.kind === 'link' && trust === 'unknown')
        const totalBytes = files.reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0)
        const info: ImportSkillInfo = { name: parsed.name, description: parsed.description, fileCount: files.length, totalBytes, risks, level: worstLevel(risks), providers: ['claude', 'codex'] }
        skills.set(parsed.name, { dir, files, info, digest: skillDigest({ dir, files, info }) })
        if (skills.size >= LIM.skills) break
      }
      if (!skills.size) throw new SkillImportError('no-skill')
      const importId = randomUUID()
      // 준비는 검사 결과·미리보기만 돌려준다 — 승인 표는 grantSkillImport(PC 창 승인 통로)에서만 나온다
      sessions.set(importId, { tmp, ticket: null, createdAt: now(), source: sourceLabel, skills })
      return { importId, skills: [...skills.values()].map((s) => s.info), sourceTrust: trust }
    } catch (e) {
      fs.rmSync(tmp, { recursive: true, force: true })
      if (e instanceof SkillImportError) throw e
      throw new SkillImportError('cannot-open', e instanceof Error ? e.message : String(e))
    }
  }

  /** (b-1) 승인 — 대표가 PC 창에서 "설치할게요"를 누른 때만. 1회용 표를 만든다 (원격·직원 도구는 거절). 위험 확인 체크도 여기서만 받는다 */
  function grantSkillImport(req: GrantRequest): GrantResult {
    if (isRemoteCall()) throw new SkillImportError('pc-only')
    const s = sessions.get(req.importId)
    if (!s) throw new SkillImportError('unknown-import')
    if (now() - s.createdAt > STALE_MS) {
      dropSession(req.importId)
      throw new SkillImportError('unknown-import')
    }
    const names = [...new Set(Array.isArray(req.names) ? req.names : [])]
    const picked = names.map((n) => {
      const sk = s.skills.get(n)
      if (!sk) throw new SkillImportError('unknown-skill', n)
      return sk
    })
    if (!picked.length) throw new SkillImportError('unknown-skill')
    if (picked.some((p) => p.info.level === 'blocked')) throw new SkillImportError('blocked')
    const acknowledged = req.acknowledgedRisks === true
    if (picked.some((p) => p.info.level === 'red') && !acknowledged) throw new SkillImportError('needs-acknowledge')
    s.ticket = { value: randomBytes(24).toString('hex'), expires: now() + TICKET_MS, names: new Set(names), acknowledged }
    return { approvalTicket: s.ticket.value }
  }

  /** (b-2) 설치 — 여기서만 설치 위치에 쓴다. 승인 표가 맞고 검사를 모두 통과해야 첫 파일을 쓴다 */
  function approveSkillImport(req: ApproveRequest): ApproveResult {
    if (isRemoteCall()) throw new SkillImportError('pc-only')
    const s = sessions.get(req.importId)
    if (!s) throw new SkillImportError('unknown-import')
    // 승인 표: 준비 단계가 준 1회용 표와 같아야 하고, 시간이 지나지 않아야 한다
    if (!s.ticket || typeof req.approvalTicket !== 'string' || req.approvalTicket !== s.ticket.value || now() > s.ticket.expires) throw new SkillImportError('ticket-invalid')
    const picked = [...new Set(req.names)].map((n) => {
      const sk = s.skills.get(n)
      if (!sk) throw new SkillImportError('unknown-skill', n)
      return sk
    })
    if (!picked.length) throw new SkillImportError('unknown-skill')
    // 준비 때 보여 준 검사 결과·파일 그대로인지 확인 — 바뀌었으면 이 가져오기를 버린다
    for (const p of picked) {
      let now_: string
      try {
        now_ = skillDigest(p)
      } catch {
        now_ = ''
      }
      if (now_ !== p.digest) {
        dropSession(req.importId)
        throw new SkillImportError('ticket-invalid', 'changed')
      }
    }
    if (picked.some((p) => p.info.level === 'blocked')) throw new SkillImportError('blocked')
    // 승인한 이름만 설치하고, 위험 확인 값은 승인 통로가 받은 것만 쓴다 (설치 요청의 값은 믿지 않는다)
    if (picked.some((p) => !s.ticket!.names.has(p.info.name))) throw new SkillImportError('ticket-invalid')
    const acknowledged = s.ticket.acknowledged
    if (picked.some((p) => p.info.level === 'red') && !acknowledged) throw new SkillImportError('needs-acknowledge')
    let root: string
    if (req.scope === 'user') root = path.join(home(), '.claude', 'skills')
    else if (req.scope === 'project') {
      if (!req.projectDir || !path.isAbsolute(req.projectDir) || !fs.existsSync(req.projectDir)) throw new SkillImportError('bad-scope')
      root = path.join(req.projectDir, '.claude', 'skills')
    } else throw new SkillImportError('bad-scope')
    // 이름 정하기 (쓰기 전에 모두 검사)
    const targets = picked.map((p) => {
      const want = req.rename?.[p.info.name] ?? p.info.name
      if (isUnsafeSkillName(want)) throw new SkillImportError('blocked', want)
      return { sk: p, want: isValidManualName(want) ? want : slugFromTitle(want) }
    })

    const result: ApproveResult = { installed: [], skipped: [] }
    const made: string[] = []
    try {
      fs.mkdirSync(root, { recursive: true })
      for (const { sk, want } of targets) {
        let name = want
        let dest = ''
        for (;;) {
          dest = path.join(root, name)
          try {
            fs.mkdirSync(dest) // 이미 있으면 EEXIST — 덮어쓰지 않는다
            break
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
            if (req.onExists === 'skip') {
              dest = ''
              break
            }
            name = uniqueManualName(want, (n) => fs.existsSync(path.join(root, n)))
          }
        }
        if (!dest) {
          result.skipped.push({ name: want, reason: 'exists' })
          continue
        }
        made.push(dest)
        for (const rel of sk.files) {
          const from = path.join(sk.dir, rel)
          const to = path.join(dest, rel)
          fs.mkdirSync(path.dirname(to), { recursive: true })
          if (rel === 'SKILL.md' && name !== sk.info.name) fs.writeFileSync(to, renameInSkillMd(fs.readFileSync(from, 'utf8'), name))
          else fs.copyFileSync(from, to)
        }
        const tag = { source: s.source, importedAt: now(), originalName: sk.info.name, level: sk.info.level, risks: sk.info.risks.map((r) => r.code), acknowledged }
        fs.writeFileSync(path.join(dest, IMPORT_TAG_FILE), JSON.stringify(tag, null, 2))
        result.installed.push({ name, originalName: sk.info.name, scope: req.scope, dir: dest })
      }
    } catch (e) {
      for (const d of made) fs.rmSync(d, { recursive: true, force: true })
      throw e
    }
    dropSession(req.importId) // 표는 여기서 함께 사라진다 (1회용)
    return result
  }

  /** (c) 취소 — 임시 폴더를 지운다 (이미 없어도 오류 아님) */
  function cancelSkillImport(importId: string): void {
    dropSession(importId)
  }

  function readTag(dir: string): { source: string; importedAt: number; level: RiskLevel } | null {
    try {
      const t = JSON.parse(fs.readFileSync(path.join(dir, IMPORT_TAG_FILE), 'utf8')) as Record<string, unknown>
      return { source: typeof t.source === 'string' ? t.source : '', importedAt: typeof t.importedAt === 'number' ? t.importedAt : 0, level: (['green', 'yellow', 'red', 'blocked'] as const).find((l) => l === t.level) ?? 'green' }
    } catch {
      return null
    }
  }

  /** 가져온 스킬(꼬리표 파일이 있는 것)만 — 내 계정 + 주어진 프로젝트 폴더들 */
  function listImportedSkills(projectDirs: string[] = []): ImportedSkill[] {
    const out: ImportedSkill[] = []
    const scan = (root: string, scope: ImportedSkill['scope'], projectDir: string | null) => {
      let ents: fs.Dirent[]
      try {
        ents = fs.readdirSync(root, { withFileTypes: true })
      } catch {
        return
      }
      for (const e of ents) {
        if (!e.isDirectory()) continue
        const dir = path.join(root, e.name)
        const tag = readTag(dir)
        if (tag) out.push({ name: e.name, scope, projectDir, dir, ...tag })
      }
    }
    const userRoot = path.join(home(), '.claude', 'skills')
    scan(userRoot, 'user', null)
    for (const d of new Set(projectDirs)) {
      const r = path.join(d, '.claude', 'skills')
      if (r !== userRoot) scan(r, 'project', d)
    }
    return out
  }

  /** 가져온 스킬 지우기 — 꼬리표가 없는(직접 만든) 스킬은 지우지 않는다 */
  function removeImportedSkill(name: string, where: { scope?: 'user' | 'project'; projectDir?: string } = {}): boolean {
    if (!isValidManualName(name)) return false
    const root = where.scope === 'project' ? (where.projectDir ? path.join(where.projectDir, '.claude', 'skills') : null) : path.join(home(), '.claude', 'skills')
    if (!root) throw new SkillImportError('bad-scope')
    const dir = path.join(root, name)
    if (!readTag(dir)) {
      if (fs.existsSync(dir)) throw new SkillImportError('not-imported')
      return false
    }
    fs.rmSync(dir, { recursive: true, force: true })
    return true
  }

  return { prepareSkillImport, grantSkillImport, approveSkillImport, cancelSkillImport, listImportedSkills, removeImportedSkill, pendingImportCount: () => sessions.size }
}

const defaultImporter = createSkillImporter()
export const { prepareSkillImport, grantSkillImport, approveSkillImport, cancelSkillImport, listImportedSkills, removeImportedSkill } = defaultImporter
