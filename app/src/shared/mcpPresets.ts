// 연결 도구 추가 창(D2)의 추천 서비스 카드와 이름 자동·접속 키→헤더 변환 (UI·store 없음, scripts/mcpPresets.test.mts)
// 주소·헤더 형식은 강백엔 목록(docs/audit/ux-nondev-D2-mcp-list-kang.md, 2026-12-09)에서 공식 문서로 직접 확인된 값만 쓴다
// 키 발급 화면 주소가 '확인 필요'인 서비스는 keyUrl을 두지 않는다 (링크를 걸지 않음)

import { BROWSER_EQUIPMENT } from './browserTools.ts'
import { COMPUTER_EQUIPMENT } from './computerTools.ts'

/** 접속 키를 어떤 헤더로 넘기는지 — 지금 카드는 모두 `Authorization: Bearer 키` */
export type McpAuthStyle = 'bearer'

export interface McpPreset {
  id: string
  /** 저장되는 연결 도구 이름 (앱이 영문·숫자·_·-만 받아 영문 고정) */
  name: string
  url: string
  /** 접속 키 발급 화면 — 공식 문서로 주소를 확인한 서비스만 */
  keyUrl?: string
  authStyle: McpAuthStyle
}

export const MCP_PRESETS: readonly McpPreset[] = [
  // 근거: github/github-mcp-server README "Remote server"·PAT 안내
  { id: 'github', name: 'github', url: 'https://api.githubcopilot.com/mcp/', keyUrl: 'https://github.com/settings/personal-access-tokens/new', authStyle: 'bearer' },
  // 근거: linear.app/docs/mcp FAQ (API 키를 Authorization 헤더로 직접 전달). 키 발급 화면 주소는 확인 필요 → keyUrl 없음
  { id: 'linear', name: 'linear', url: 'https://mcp.linear.app/mcp', authStyle: 'bearer' },
]

/** customMcp.ts NAME_RE(영문·숫자·_·- 1~64자)와 같은 길이 제한 */
export const MCP_NAME_MAX = 64
/** customMcp.ts RESERVED와 같은 예약어 — 자동 이름이 이 이름이 되지 않게 한다 */
const RESERVED_NAMES = new Set(['office', BROWSER_EQUIPMENT, COMPUTER_EQUIPMENT])
/** foo.co.uk·foo.co.kr처럼 둘째 칸이 국가 도메인 묶음이면 한 칸 더 앞을 쓴다 */
const SECOND_LEVEL = new Set(['co', 'com', 'ac', 'or', 'ne', 'go', 'gov', 'org', 'net', 'edu'])

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** 주소면 대표 도메인 한 칸(하위 도메인·경로 제거), 아니면 글자 그대로 */
function baseOf(source: string): string {
  const text = source.trim()
  try {
    const u = new URL(text)
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      const host = u.hostname.replace(/^\[|\]$/g, '')
      if (/^[\d.]+$/.test(host) || host.includes(':')) return slug(host)
      const parts = host.split('.').filter(Boolean)
      if (parts.length < 2) return slug(host)
      const i = parts.length >= 3 && SECOND_LEVEL.has(parts[parts.length - 2]) ? parts.length - 3 : parts.length - 2
      return slug(parts[i])
    }
  } catch {
    // 주소가 아니면 글자 그대로
  }
  return slug(text)
}

/**
 * 주소나 카드 이름에서 연결 도구 이름을 만든다: 영문 소문자·숫자·하이픈, 64자 이하.
 * 이미 있는 이름(taken)이나 예약어와 겹치면 -2, -3… 접미사를 붙인다
 */
export function deriveMcpName(source: string, taken: Iterable<string> = []): string {
  const used = new Set(taken)
  const base = (baseOf(source).slice(0, MCP_NAME_MAX).replace(/-+$/, '') || 'mcp')
  if (!used.has(base) && !RESERVED_NAMES.has(base)) return base
  for (let n = 2; ; n++) {
    const tail = `-${n}`
    const name = `${base.slice(0, MCP_NAME_MAX - tail.length).replace(/-+$/, '')}${tail}`
    if (!used.has(name) && !RESERVED_NAMES.has(name)) return name
  }
}

/** 접속 키 한 칸 → 헤더. 비어 있으면 undefined (앞에 'Bearer '를 붙여 넣어도 한 번만 붙는다) */
export function buildAuthHeaders(key: string, style: McpAuthStyle = 'bearer'): Record<string, string> | undefined {
  const k = key.trim().replace(/^bearer\s+/i, '')
  if (!k) return undefined
  switch (style) {
    case 'bearer':
      return { Authorization: `Bearer ${k}` }
  }
}

/** 주소가 카드 주소와 같으면 그 카드 */
export const presetOfUrl = (url: string): McpPreset | undefined => MCP_PRESETS.find((p) => p.url === url.trim())
