import { serviceById } from '../shared/serviceCatalog'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { EquipmentCatalog, EquipmentMcp, McpSourceKind } from '../shared/types'
import { BROWSER_EQUIPMENT } from '../shared/browserTools.ts'
import { loadCustomMcp, type CustomMcp, type McpConfig } from '../shared/customMcp.ts'
import { t } from '../shared/i18n/index.ts'
import type { TKey } from '../shared/i18n/index.ts'
import { browserUnavailable } from './browser'
import { COMPUTER_EQUIPMENT } from '../shared/computerTools.ts'
import { computerPermissionNotice, computerUnavailable, isSupportedHere } from './computer'
import * as db from './db'
import { safeStorage } from 'electron'
import { migrateMcpRaw, openMcpRaw, rawToBackUp, sealMcpRaw, sealMcpRawStrict, type SecretBox } from './mcpSecret'
import { codexAssets } from './ai/codexAssets'
import { readMcpSources, type McpEntry, type McpSourceInput } from './mcpSources'

// 장비 창고: 이 컴퓨터에 설정된 MCP 서버(출처는 mcpSources)와 스킬을 모아 직원에게 지급할 수 있게 한다

const HOME = os.homedir()

/** Claude Desktop 설정 파일 위치 */
const DESKTOP_CONFIG =
  process.platform === 'win32'
    ? path.join(process.env.APPDATA ?? path.join(HOME, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json')
    : path.join(HOME, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')

/** 마지막 새로 고침에서 받은 claude.ai 커넥터·인증 필요 목록 (앱을 켠 동안만 기억) */
let probed: McpSourceInput['probe'] = null

export function setMcpProbe(probe: McpSourceInput['probe']) {
  probed = probe
}

/** 접속 키(헤더·환경 변수 값)는 운영체제 보관함으로 암호화해 저장한다 (mcpSecret) */
const keychain: SecretBox = {
  available: () => safeStorage.isEncryptionAvailable(),
  encrypt: (text) => safeStorage.encryptString(text),
  decrypt: (data) => safeStorage.decryptString(data),
}
const secretLog = (msg: string) => console.warn(msg)

export function customMcpList(): CustomMcp[] {
  return loadCustomMcp(openMcpRaw(db.loadCustomMcpRaw(), keychain, secretLog))
}

/** requireEncrypted: 새 서비스 키를 넣을 때 — 보관함을 못 쓰면 평문 저장 대신 SecretVaultError로 멈춘다 */
export function saveCustomMcpList(list: CustomMcp[], opts: { requireEncrypted?: boolean } = {}) {
  // 서비스 연결이 넣은 접속 키가 목록에 있으면 어떤 경로(범위만 바꾸기·다른 연결 도구 저장·지우기)로 저장해도 평문으로 다시 쓰지 않는다
  const holdsServiceKey = list.some((m) => serviceById(m.name) && 'url' in m.config && m.config.headers?.Authorization)
  // 암호화할 수 있는지 먼저 확인한 뒤에만 백업·저장을 시작한다 (실패해도 저장소는 그대로)
  const sealed = opts.requireEncrypted || holdsServiceKey ? sealMcpRawStrict(JSON.stringify(list), keychain, secretLog) : null
  // 풀 수 없는 암호문이 저장돼 있으면 덮기 전에 백업 (이미 백업이 있으면 saveCustomMcpBackup이 덮지 않는다)
  const lost = rawToBackUp(db.loadCustomMcpRaw(), keychain, secretLog)
  if (lost) db.saveCustomMcpBackup(lost)
  db.saveCustomMcpRaw(sealed ?? sealMcpRaw(JSON.stringify(list), keychain, secretLog))
}

/** 앱이 켜질 때 한 번 — 예전에 평문으로 저장된 목록을 암호화해 옮긴다 */
export function migrateCustomMcpSecrets() {
  const sealed = migrateMcpRaw(db.loadCustomMcpRaw(), keychain, secretLog)
  if (sealed) db.saveCustomMcpRaw(sealed)
}

/** 모든 출처의 연결 도구와 상태 */
export function mcpEntries(cwd: string): McpEntry[] {
  return readMcpSources({ home: HOME, cwd, desktopConfig: DESKTOP_CONFIG, custom: customMcpList(), probe: probed })
}

/** 이름 → 직원 세션에 넘길 MCP 설정 (불러올 수 없는 것은 뺀다. 덮는 순서는 readMcpSources) */
export function mcpConfigs(cwd: string) {
  const out = new Map<string, { config: McpConfig; source: McpSourceKind }>()
  for (const e of mcpEntries(cwd)) if (e.config && e.status !== 'unsupported') out.set(e.name, { config: e.config, source: e.kind })
  return out
}

/** 앱에 직접 저장한 목록 밖에서 불러온 MCP 이름 (Claude 설정·프로젝트·플러그인·Codex 설정) — 서비스 연결과 이름이 겹치는지 볼 때 쓴다 */
export function importedMcpNames(cwd: string): string[] {
  return [...mcpEntries(cwd).filter((e) => e.kind !== 'custom' && e.kind !== 'builtin').map((e) => e.name), ...codexAssets.mcp.map((m) => m.name)]
}

/** Codex 설정(~/.codex/config.toml)의 MCP 서버 — 이름·전송 방식만 (설정 값은 읽지 않는다). Codex 직원에게만 쓸 수 있다: Codex가 자기 설정으로 직접 띄운다 */
function codexMcpEntries(taken: Set<string>): EquipmentMcp[] {
  // 같은 이름이 Claude 쪽에도 있으면 그 설정을 Codex 직원에게도 넘기므로 한 줄만 둔다
  return codexAssets.mcp.filter((m) => !taken.has(m.name)).map((m) => ({ name: m.name, source: t('equip.source.codex'), detail: m.transport, sourceKind: 'codex' as const, status: 'ok' as const }))
}

function sourceLabel(e: McpEntry) {
  return e.kind === 'plugin' ? t('equip.source.plugin', { name: e.origin ?? '' }) : t(`equip.source.${e.kind}` as TKey)
}

function listSkills(dir: string, source: string) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => {
        let description = ''
        try {
          const md = fs.readFileSync(path.join(dir, d.name, 'SKILL.md'), 'utf8')
          description = md.match(/^description:\s*(.+)$/m)?.[1]?.replace(/^["']|["']$/g, '').slice(0, 120) ?? ''
        } catch {
          // SKILL.md 없는 폴더
        }
        return { name: d.name, source, description }
      })
  } catch {
    return []
  }
}

function computerEntry(): EquipmentMcp {
  const unavailable = computerUnavailable()
  const notice = computerPermissionNotice()
  return { name: COMPUTER_EQUIPMENT, source: t('equip.browser.source'), detail: t('equip.computer.desc'), isBuiltin: true, sourceKind: 'builtin', status: unavailable ? 'unsupported' : 'ok', ...(unavailable ? { unavailable } : {}), ...(notice ? { notice } : {}) }
}

export function equipmentCatalog(cwd: string): EquipmentCatalog {
  const unavailable = browserUnavailable()
  // 앱 기본 장비 '브라우저'는 사용자 MCP 카탈로그와 별개로 늘 첫 줄에 (같은 이름의 사용자 MCP는 가린다)
  const browser = { name: BROWSER_EQUIPMENT, source: t('equip.browser.source'), detail: t('equip.browser.desc'), isBuiltin: true, ...(unavailable ? { unavailable } : {}) }
  const claudeEntries = mcpEntries(cwd)
    .filter((e) => e.name !== BROWSER_EQUIPMENT && e.name !== COMPUTER_EQUIPMENT)
    .map((e) => ({ name: e.name, source: sourceLabel(e), detail: e.detail, sourceKind: e.kind, status: e.status, ...(e.reason ? { reason: e.reason, reasonText: t(`equip.reason.${e.reason}`) } : {}) }))
  const mcp: EquipmentMcp[] = [
    { ...browser, sourceKind: 'builtin', status: unavailable ? 'unsupported' : 'ok' },
    // 앱 기본 장비 '컴퓨터 조작'은 맥·윈도우에서 보인다
    ...(isSupportedHere() ? [computerEntry()] : []),
    ...claudeEntries,
    ...codexMcpEntries(new Set([BROWSER_EQUIPMENT, COMPUTER_EQUIPMENT, ...claudeEntries.map((e) => e.name)])),
  ]
  const userDir = path.join(HOME, '.claude', 'skills')
  const projectDir = path.join(cwd, '.claude', 'skills')
  // 폴더 지정 없는 직원은 홈에서 일해서 프로젝트 스킬 폴더가 내 계정 폴더와 같다 — 두 번 읽지 않는다
  const skills = [...listSkills(userDir, t('equip.source.user')), ...(projectDir === userDir ? [] : listSkills(projectDir, t('equip.source.project')))]
  return { mcpServers: mcp, skills }
}
