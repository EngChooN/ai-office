// 외부 서비스 연결 카탈로그 (기획서 v2-features §2.4, 조사일 2026-12-10) — 상수만, electron 없음 (scripts/serviceConnect.test.mts)
// 주소·로그인 방식은 공식 문서 기준 조사값. 실제 로그인으로 확인한 것은 없다(추정 포함)
import type { TKey } from './i18n/index.ts'

export type ServiceId = 'gmail' | 'google-drive' | 'google-calendar' | 'notion' | 'slack' | 'github' | 'linear' | 'canva' | 'figma' | 'atlassian' | 'ms365'
export type ServiceAuth = 'oauth' | 'token' | 'oauth-with-setup' | 'admin-approval'
export type ServiceRequirement = 'google-cloud-setup' | 'slack-app' | 'admin-approval'
/** ready = 바로 연결 · needs-setup = 사용자 설정 필요 · needs-admin = 관리자 승인·등록 필요 · unsupported-yet = 아직 연결 못 함 */
export type ServiceStatus = 'ready' | 'needs-setup' | 'needs-admin' | 'unsupported-yet'

export interface ServiceDef {
  /** 저장되는 연결 도구 이름(customMcp)이기도 하다 — 영문·숫자·-만 */
  id: ServiceId
  nameKey: TKey
  /** 쉬운 설명 · 권한 안내 · 필요한 설정 문구 (i18n 키) */
  easyKey: TKey
  permKey: TKey
  setupKey?: TKey
  /** 공식 원격 MCP 주소. 확인 못 한 서비스는 '' */
  url: string
  transport: 'http' | 'sse'
  auth: ServiceAuth
  difficulty: 'easy' | 'medium' | 'hard'
  /** 읽기 전용 주소 (있으면 쓰기 없이 연결 가능) */
  readOnlyUrl?: string
  /** 접속 키 만드는 곳 (공식 문서로 확인된 것만) */
  keyHelpUrl?: string
  requires?: ServiceRequirement[]
  status: ServiceStatus
  /** "무엇을 시킬 수 있나요" 목록 (i18n 키) */
  capabilities: TKey[]
  /** 보내기·수정 같은 쓰기 권한이 있나 — true면 연결할 때 '보내기 전에 항상 물어보기' 기본값 true */
  writes: boolean
}

export const SERVICE_CATALOG: readonly ServiceDef[] = [
  { id: 'gmail', nameKey: 'service.gmail.name', easyKey: 'service.gmail.easy', permKey: 'service.gmail.perm', setupKey: 'service.setup.google', url: 'https://gmailmcp.googleapis.com/mcp/v1', transport: 'http', auth: 'oauth-with-setup', difficulty: 'hard', requires: ['google-cloud-setup'], status: 'needs-setup', capabilities: ['service.gmail.cap1', 'service.gmail.cap2'], writes: true },
  { id: 'google-drive', nameKey: 'service.drive.name', easyKey: 'service.drive.easy', permKey: 'service.drive.perm', setupKey: 'service.setup.google', url: 'https://drivemcp.googleapis.com/mcp/v1', transport: 'http', auth: 'oauth-with-setup', difficulty: 'hard', requires: ['google-cloud-setup'], status: 'needs-setup', capabilities: ['service.drive.cap1', 'service.drive.cap2'], writes: true },
  { id: 'google-calendar', nameKey: 'service.calendar.name', easyKey: 'service.calendar.easy', permKey: 'service.calendar.perm', setupKey: 'service.setup.google', url: 'https://calendarmcp.googleapis.com/mcp/v1', transport: 'http', auth: 'oauth-with-setup', difficulty: 'hard', requires: ['google-cloud-setup'], status: 'needs-setup', capabilities: ['service.calendar.cap1', 'service.calendar.cap2'], writes: true },
  { id: 'notion', nameKey: 'service.notion.name', easyKey: 'service.notion.easy', permKey: 'service.notion.perm', url: 'https://mcp.notion.com/mcp', transport: 'http', auth: 'oauth', difficulty: 'easy', status: 'ready', capabilities: ['service.notion.cap1', 'service.notion.cap2'], writes: true },
  { id: 'slack', nameKey: 'service.slack.name', easyKey: 'service.slack.easy', permKey: 'service.slack.perm', setupKey: 'service.setup.slack', url: 'https://mcp.slack.com/mcp', transport: 'http', auth: 'admin-approval', difficulty: 'hard', requires: ['slack-app', 'admin-approval'], status: 'needs-admin', capabilities: ['service.slack.cap1', 'service.slack.cap2'], writes: true },
  { id: 'github', nameKey: 'service.github.name', easyKey: 'service.github.easy', permKey: 'service.github.perm', url: 'https://api.githubcopilot.com/mcp/', transport: 'http', auth: 'token', difficulty: 'easy', keyHelpUrl: 'https://github.com/settings/personal-access-tokens/new', status: 'ready', capabilities: ['service.github.cap1', 'service.github.cap2'], writes: true },
  { id: 'linear', nameKey: 'service.linear.name', easyKey: 'service.linear.easy', permKey: 'service.linear.perm', url: 'https://mcp.linear.app/mcp', transport: 'http', auth: 'token', difficulty: 'easy', readOnlyUrl: 'https://mcp.linear.app/mcp/readonly', status: 'ready', capabilities: ['service.linear.cap1', 'service.linear.cap2'], writes: true },
  { id: 'canva', nameKey: 'service.canva.name', easyKey: 'service.canva.easy', permKey: 'service.canva.perm', url: 'https://mcp.canva.com/mcp', transport: 'http', auth: 'oauth', difficulty: 'medium', status: 'ready', capabilities: ['service.canva.cap1', 'service.canva.cap2'], writes: true },
  { id: 'figma', nameKey: 'service.figma.name', easyKey: 'service.figma.easy', permKey: 'service.figma.perm', setupKey: 'service.setup.figma', url: 'https://mcp.figma.com/mcp', transport: 'http', auth: 'admin-approval', difficulty: 'hard', requires: ['admin-approval'], status: 'needs-admin', capabilities: ['service.figma.cap1', 'service.figma.cap2'], writes: false },
  { id: 'atlassian', nameKey: 'service.atlassian.name', easyKey: 'service.atlassian.easy', permKey: 'service.atlassian.perm', url: 'https://mcp.atlassian.com/v2/mcp', transport: 'http', auth: 'oauth', difficulty: 'medium', status: 'ready', capabilities: ['service.atlassian.cap1', 'service.atlassian.cap2'], writes: true },
  // 공개 문서에서 주소를 찾지 못했다 — 연결 불가, 카드에 '준비 중'으로만 보인다
  { id: 'ms365', nameKey: 'service.ms365.name', easyKey: 'service.ms365.easy', permKey: 'service.ms365.perm', setupKey: 'service.setup.ms365', url: '', transport: 'http', auth: 'admin-approval', difficulty: 'hard', requires: ['admin-approval'], status: 'unsupported-yet', capabilities: ['service.ms365.cap1', 'service.ms365.cap2'], writes: true },
]

export const serviceById = (id: string): ServiceDef | undefined => SERVICE_CATALOG.find((s) => s.id === id)
