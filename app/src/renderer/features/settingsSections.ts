/** 설정 화면에서 바로가기(requestSettingsSection)·스크롤로 찾아가는 섹션 id — 섹션이 있는 분류는 SettingsPage의 SECTION_CATEGORY */
export const SECTION_ID = {
  workMode: 'settings-work-mode',
  tray: 'settings-tray',
  workHours: 'settings-work-hours',
  deskPet: 'settings-desk-pet',
  remote: 'settings-remote',
  hooks: 'settings-hooks',
} as const

/** 분류 아래 '고급 설정' 접기 안에 있는 섹션 — 바로가기로 열면 접기를 펼친다 */
// 자동 승인(AutoApprove.tsx AUTO_APPROVE_SECTION_ID)도 AI·업무 › 고급 접기 안
export const ADV_SECTIONS: ReadonlySet<string> = new Set([SECTION_ID.workHours, SECTION_ID.hooks, 'settings-auto-approve'])
