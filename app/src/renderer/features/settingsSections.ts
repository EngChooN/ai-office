import type { TKey } from '@shared/i18n'

/** 설정 화면에서 바로가기(requestSettingsSection)·스크롤로 찾아가는 칸 id.
 *  근무시간·낮밤은 사무실 보기의 '사무실 설정'으로 옮겼다 — 그쪽 바로가기는 map/officeSettingsOpen openOfficeSettings */
export const SECTION_ID = {
  workMode: 'settings-work-mode',
  tray: 'settings-tray',
  deskPet: 'settings-desk-pet',
  /** '모두 보기'의 '연결' 묶음 (휴대폰 연결 · 연결한 휴대폰 · 여러 PC · 연결 방식) */
  remote: 'settings-remote',
  /** '간단히'의 휴대폰 연결 스위치 줄 */
  phone: 'settings-phone',
  /** '연결' 묶음의 '여러 PC 연결' 접는 줄 */
  pcs: 'settings-pcs',
  hooks: 'settings-hooks',
  version: 'settings-version',
  /** '모두 보기'의 자동 승인 규칙 접는 줄 · 화면 찍기 · 빠른 대화 파일 고칠 때 — '간단히'엔 이름 줄만 (SIMPLE_HIDDEN_ROWS) */
  approvalRules: 'settings-approval-rules',
  capture: 'settings-capture',
  quickApproval: 'settings-quick-approval',
  // 비서 답의 '칸 바로 열기'가 찾아가는 칸 (shared/openTargets.ts)
  language: 'settings-language',
  uiMode: 'settings-ui-mode',
  transparency: 'settings-transparency',
  reportStyle: 'settings-report-style',
  secretary: 'settings-secretary',
  internalAi: 'settings-internal-ai',
  saver: 'settings-saver',
  demoDay: 'settings-demo-day',
  login: 'settings-login',
  keepAwake: 'settings-keep-awake',
  connectMode: 'settings-connect-mode',
  guide: 'settings-guide',
} as const

// AI 계정(ProviderCards PROVIDER_SECTION_ID)·자동 승인(AutoApprove AUTO_APPROVE_SECTION_ID)은 그 파일의 id를 글자 그대로 적는다 (이 파일은 화면 부품을 싣지 않게)
const PROVIDERS_ID = 'settings-providers'
const AUTO_APPROVE_ID = 'settings-auto-approve'

/** '간단히'에도 있는 칸 — 나머지 칸으로 가는 바로가기는 '모두 보기'로 바꿔서 연다 (시안 E) */
export const SIMPLE_SECTIONS: ReadonlySet<string> = new Set([SECTION_ID.workMode, SECTION_ID.tray, SECTION_ID.phone, SECTION_ID.version, SECTION_ID.language, SECTION_ID.uiMode, SECTION_ID.transparency, SECTION_ID.reportStyle, SECTION_ID.login, SECTION_ID.keepAwake, PROVIDERS_ID, AUTO_APPROVE_ID])

/** 접는 줄(›) — 바로가기로 열면 펼친다 */
export const FOLD_SECTIONS: ReadonlySet<string> = new Set([PROVIDERS_ID, AUTO_APPROVE_ID, SECTION_ID.deskPet, SECTION_ID.pcs, SECTION_ID.approvalRules, SECTION_ID.demoDay, SECTION_ID.connectMode, SECTION_ID.guide])

/**
 * '간단히'에서 빠진 설정의 이름·한 줄 설명 줄 (C5 대표 결정, 12-09) — 누르면 requestSettingsSection(id)로 '모두 보기'의 그 칸을 연다.
 * 이 id들은 SIMPLE_SECTIONS에 넣지 않는다 (넣으면 '모두 보기'로 바뀌지 않는다). isPcOnly: 원격(휴대폰) 화면에선 켜고 끌 수 없어 줄을 숨긴다.
 * 업무 모드에서도 '모두 보기'에 그대로 있는 칸이라 숨기지 않는다.
 */
export const SIMPLE_HIDDEN_ROWS: readonly { id: string; label: TKey; desc: TKey; isPcOnly: boolean }[] = [
  { id: SECTION_ID.approvalRules, label: 'rule.title', desc: 'v3set.e.rules.desc', isPcOnly: false },
  { id: SECTION_ID.capture, label: 'v3set.e.capture.label', desc: 'v3set.e.capture.desc', isPcOnly: true },
  { id: SECTION_ID.quickApproval, label: 'v3set.e.quick.label', desc: 'uxd.settings.hidden.quickDesc', isPcOnly: true },
]

/** 지금 화면에 보일 이름 줄 */
export const simpleHiddenRows = (isRemote: boolean) => SIMPLE_HIDDEN_ROWS.filter((r) => !(isRemote && r.isPcOnly))
