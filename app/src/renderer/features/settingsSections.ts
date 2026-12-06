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
} as const

// AI 계정(ProviderCards PROVIDER_SECTION_ID)·자동 승인(AutoApprove AUTO_APPROVE_SECTION_ID)은 그 파일의 id를 글자 그대로 적는다 (이 파일은 화면 부품을 싣지 않게)
const PROVIDERS_ID = 'settings-providers'
const AUTO_APPROVE_ID = 'settings-auto-approve'

/** '간단히'에도 있는 칸 — 나머지 칸으로 가는 바로가기는 '모두 보기'로 바꿔서 연다 (시안 E) */
export const SIMPLE_SECTIONS: ReadonlySet<string> = new Set([SECTION_ID.workMode, SECTION_ID.tray, SECTION_ID.phone, SECTION_ID.version, PROVIDERS_ID, AUTO_APPROVE_ID])

/** 접는 줄(›) — 바로가기로 열면 펼친다 */
export const FOLD_SECTIONS: ReadonlySet<string> = new Set([PROVIDERS_ID, AUTO_APPROVE_ID, SECTION_ID.deskPet, SECTION_ID.pcs])
