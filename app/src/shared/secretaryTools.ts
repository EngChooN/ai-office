// 비서가 쓰는 OfficeApi 분류 (docs/specs/secretary.md 2절): 조회는 바로 · 변경은 확인 카드 · 제외는 도구에 없음
// Record<OfficeMethod, …>라서 OfficeApi에 메서드가 생기면 여기에 분류를 넣어야 tsc가 통과한다 (scripts/secretary.test.mts가 개수도 확인)

import type { OfficeMethod } from './officeApiShape'
import type { SecretaryCompare } from './types'
import { isPcOnlyPlace, placeLabel, placeLink, type OpenPlace } from './openTargets.ts'
import { settingsGuide } from './secretarySettings.ts'

export type SecretaryToolKind = 'read' | 'change' | 'exclude'
export type SecretaryRisk = 'normal' | 'caution' | 'danger'

interface ToolSpec {
  kind: SecretaryToolKind
  /** 확인 카드 단계 이름 (쉬운 말 동사) — 변경만 */
  label?: string
  risk?: SecretaryRisk
  /** 막은 까닭 묶음과 대신 열 곳 — 제외만. exclude()가 둘 다 받아야 만들어진다 */
  why?: ExcludeWhy
  open?: OpenPlace
}

/**
 * 막은 까닭 묶음 (plan-secretary.md 1-3·2-3). what이 있으면 대표가 부탁할 수 있는 일이라 비서 지침에도 싣는다.
 * open = 대신 열 곳 (메서드마다 더 맞는 곳이 있으면 exclude 둘째 인자로)
 */
export const EXCLUDE_WHY = {
  login: { what: 'AI 계정 로그인', why: '계정 비밀번호를 다루는 일이라 대표님이 직접 하셔야 해요', open: 'settings:providers' },
  terminal: { what: '터미널에서 직원 대화 이어 하기', why: '이 PC의 다른 프로그램을 여는 일이라 직원 설정 창에서 직접 누르셔야 해요', open: 'dashboard' },
  phone: { what: '휴대폰 연결·QR·연결된 휴대폰', why: '이 PC에 들어오는 길을 여는 보안 설정이라 대표님이 직접 켜셔야 해요', open: 'settings:remote' },
  connectMode: { what: '휴대폰 연결 방식', why: '밖에서 붙는 길을 바꾸는 보안 설정이라 대표님이 직접 고르셔야 해요', open: 'settings:connect-mode' },
  pcs: { what: '다른 PC 연결', why: 'PC끼리 서로 허락하는 일이라 두 PC 앞에서 직접 하셔야 해요', open: 'settings:pcs' },
  hooks: { what: '바깥 Claude 창 알림·질문 받기', why: '이 PC의 다른 프로그램 설정을 바꾸는 일이라 대표님이 직접 켜셔야 해요', open: 'settings:hooks' },
  external: { what: '앱 밖 직원 내보내기', why: '다른 프로그램에서 하던 일이 끊길 수 있어 대표님이 직접 고르셔야 해요', open: 'dashboard' },
  skills: { what: '스킬 들이기·승인·지우기', why: '밖에서 받은 것을 설치하는 일이라 내용을 보고 대표님이 승인하셔야 해요', open: 'manuals' },
  services: { what: '서비스 연결(키)', why: '비밀 키를 넣는 일이라 대표님이 직접 하셔야 해요', open: 'services' },
  tools: { what: '연결 도구 추가·다시 확인·삭제', why: '이 PC에서 실행할 프로그램과 비밀값을 정하는 일이라 직원 설정 창의 고급에서 직접 하셔야 해요', open: 'dashboard' },
  memo: { what: '메모', why: '대표님만 쓰는 노트라 비서는 읽지도 쓰지도 않아요', open: 'memo' },
  code: { what: '코드 저장·되돌리기·올리기', why: '밖으로 나가거나 되돌리기 어려운 일이라 바뀐 내용을 보고 직접 누르셔야 해요', open: 'dashboard' },
  layout: { what: '배치 파일 저장·불러오기, 자리 통째로 옮기기', why: '파일을 고르거나 그림을 보며 옮기는 일이라 사무실 화면에서 직접 하셔야 해요', open: 'map' },
  files: { what: '결과물·문서 미리 보기, 문서 고쳐 저장', why: '보면서 고르는 일이라 결과물 화면에서 여는 게 정확해요', open: 'gallery' },
  chatLog: { what: '대화 기록을 파일로 저장', why: '저장할 곳을 고르는 창이 떠야 해서 대화 화면에서 직접 하셔야 해요', open: 'chat' },
  market: { what: '직원 마켓에서 채용', why: '소개를 보고 고르는 일이라 대신 하지 않아요. 직접 고용은 제가 카드로 만들 수 있어요', open: 'hire' },
  quickDelete: { what: '빠른 대화 지우기', why: '대화 기록까지 지워져 되돌릴 수 없어 대표님이 직접 지우셔야 해요', open: 'chat' },
  tutorial: { what: '연습(튜토리얼)', why: '화면 안내를 따라 직접 눌러 보는 연습이라 대신 할 수 없어요', open: 'settings:guide' },
  fault: { what: '고장 안내 닫기·신고 글 만들기', why: '고장 내용을 보고 정하는 일이라 그 직원 화면에서 직접 누르셔야 해요', open: 'dashboard' },
  screen: { why: '화면이 스스로 쓰는 기능이라 비서가 따로 할 일이 없어요', open: 'secretary' },
  self: { why: '비서 자신을 움직이는 기능이에요. 확인 카드의 [실행]은 사람만 눌러요', open: 'secretary' },
} as const satisfies Record<string, { what?: string; why: string; open: OpenPlace }>
export type ExcludeWhy = keyof typeof EXCLUDE_WHY

const read: ToolSpec = { kind: 'read' }
const exclude = (why: ExcludeWhy, open: OpenPlace = EXCLUDE_WHY[why].open): ToolSpec => ({ kind: 'exclude', why, open })
const change = (label: string, risk: SecretaryRisk = 'normal'): ToolSpec => ({ kind: 'change', label, risk })

export const SECRETARY_TOOLS: Record<OfficeMethod, ToolSpec> = {
  // ── 조회 ──
  snapshot: read,
  getRecord: read,
  // 업무 패널 스크롤용 — 비서는 getRecord의 최근 기록으로 충분하다
  getRecordBefore: exclude('screen', 'dashboard'),
  chatHistory: read,
  timeline: read,
  approvalHistory: exclude('screen', 'inbox'),
  // 결재함 '완료·보관'·오늘 숫자용 화면 조회 — 비서는 autoApproveLog·getRecord로 충분하다
  approvalHistoryAll: exclude('screen', 'inbox'),
  approvalTodayCounts: exclude('screen', 'inbox'),
  reworkTask: change('다시 요청'),
  moveTaskRequest: change('요청을 다른 업무로 옮기기'),
  staffActivity: read,
  dailyReport: read,
  nearestRecordDay: read,
  scheduleRuns: read,
  demoDayPreview: read,
  payslip: read,
  listManuals: read,
  // 고장 점검은 바로, 다시 켜기·잠금 풀기는 카드. 능력 설치·서비스 키는 대표 승인 화면에서만
  faultCheck: read,
  faultRestart: change('고장 난 직원 다시 켜기', 'caution'),
  faultReleaseBrowserLock: change('브라우저 잠금 풀기', 'caution'),
  faultDismiss: exclude('fault'),
  faultReportDraft: exclude('fault'),
  skillPickZip: exclude('skills'),
  skillPrepare: exclude('skills'),
  skillGrant: exclude('skills'),
  skillApprove: exclude('skills'),
  skillCancel: exclude('skills'),
  skillImported: exclude('skills'),
  skillRemove: exclude('skills'),
  skillBuiltinList: exclude('skills'),
  skillBuiltinPrepare: exclude('skills'),
  serviceList: exclude('services'),
  serviceConnect: exclude('services'),
  serviceCheck: exclude('services'),
  serviceDisconnect: exclude('services'),
  docPreview: exclude('files'),
  docSave: exclude('files'),
  autoApproveStatus: read,
  autoApproveLog: read,
  approvalRules: read,
  knowledgeList: read,
  galleryList: read,
  // 메모는 대표가 쓰는 노트다 — 비서도 읽거나 쓰지 않는다 (기획서 2절: 직원·비서가 메모를 읽거나 쓰기는 하지 않을 것)
  memoList: exclude('memo'),
  memoGet: exclude('memo'),
  memoSave: exclude('memo'),
  memoDelete: exclude('memo'),
  memoRestore: exclude('memo'),
  memoPurge: exclude('memo'),
  memoClaim: exclude('memo'),
  memoRelease: exclude('memo'),
  memoAssign: exclude('memo'),
  memoUnmark: exclude('memo'),
  memoSendEdit: exclude('memo'),
  ledger: read,
  missions: read,
  remoteStatus: read,
  claudeStatus: read,
  providerStatus: read,
  hooksStatus: read,
  equipmentCatalog: read,
  listAgentTemplates: read,
  workChanges: read,
  workRevertInfo: read,
  missingFiles: read,
  taskReReviews: read,
  refreshPlanUsage: read,
  draftManual: read,
  boardCleanupPlan: read,

  // ── 변경: 확인 카드 ──
  hire: change('직원 추가'),
  updateStaff: change('직원 정보 바꾸기'),
  instruct: change('지시 보내기'),
  interrupt: change('하던 일 멈추기', 'caution'),
  setRefDocs: change('참고 문서 정하기'),
  setEquipment: change('장비 바꾸기', 'caution'),
  setTrust: change('어디까지 맡길지 바꾸기', 'caution'),
  // 대화가 새로 시작되므로 주의 — 화면과 같은 office.changeEngine (쉬는 중일 때만)
  changeEngine: change('엔진 바꾸기', 'caution'),
  fire: change('퇴사', 'danger'),
  decide: change('결재'),
  // 지시문 다듬기·배치 파일은 화면 버튼 전용
  requestRevision: change('결재 수정 요청', 'caution'),
  ackScheduleResults: change('예약 결과 확인 표시'),
  refineInstruction: exclude('screen', 'board'),
  // 비서는 createTeam·hire·createLab·updateStaff 카드를 스스로 만든다
  draftTeam: exclude('screen', 'hire'),
  draftProject: exclude('screen', 'hire'),
  draftGuide: exclude('screen', 'dashboard'),
  draftCompany: exclude('screen', 'dashboard'),
  prepareTalks: exclude('screen', 'map'),
  talkTold: exclude('screen', 'map'),
  replyWord: exclude('screen', 'map'),
  careAct: exclude('screen', 'map'),
  officeStory: exclude('screen', 'map'),
  draftStaffChange: exclude('screen', 'dashboard'),
  layoutSave: exclude('layout'),
  layoutPreview: exclude('layout'),
  layoutApply: exclude('layout'),
  layoutUndoInfo: exclude('layout'),
  layoutUndo: exclude('layout'),
  answerQuestion: change('질문에 답하기'),
  reviewPlan: change('기획 확인'),
  resumePlan: change('기획 다시 진행'),
  prioritizePlan: change("기획 '이 일 먼저' (담당 대기열 맨 앞)"),
  quitPlan: change('기획 그만두기', 'caution'),
  quitTask: change('업무 그만두기', 'caution'),
  quitTasks: change('업무 여러 개 그만두기', 'caution'),
  reopenQuitTasks: change('그만둔 업무 되돌리기'),
  createTeam: change('팀 만들기'),
  updateTeam: change('팀 바꾸기'),
  deleteTeam: change('팀 없애기', 'danger'),
  // 팀이 하나 없어지므로 위험 — 묶음에 넣을 수 없고 한 장의 카드로만
  mergeTeams: change('팀 합치기', 'danger'),
  moveStaff: change('직원 배치 바꾸기'),
  createLab: change('프로젝트 만들기'),
  updateLab: change('프로젝트 바꾸기'),
  // '프로젝트 끝내기'는 보관(archiveLab, 되돌릴 수 있음). deleteLab은 줄을 아예 지우는 일이라 '없애기'
  deleteLab: change('프로젝트 없애기', 'danger'),
  archiveLab: change('프로젝트 끝내기', 'caution'),
  unarchiveLab: change('끝낸 프로젝트 다시 열기'),
  // 여러 팀·프로젝트 단체방: 카드 [실행]이 프로젝트를 섞는 대표 확인이다. 지우기는 위험 — 한 장에 하나, 휴대폰에서는 막는다
  createChatGroup: change('여러 팀 단체방 만들기'),
  deleteChatGroup: change('단체방 지우기', 'danger'),
  createTask: change('업무 카드 만들기'),
  updateTask: change('업무 카드 바꾸기'),
  assignTask: change('업무 맡기기'),
  deleteTask: change('업무 카드 지우기', 'caution'),
  // 되돌릴 수 없는 대량 삭제 — 묶음에 못 섞고 단독 카드로 (카드에 대상 개수·되돌릴 수 없음 표시)
  deleteTasks: change('완료 카드 한꺼번에 지우기', 'danger'),
  mergeTasks: change('중복 카드 합치기', 'caution'),
  startTasks: change('업무 한꺼번에 시작'),
  stopTask: change('업무 멈추기', 'caution'),
  // 메뉴 막대 '전체 멈추기'와 같은 일 — 완전 자율도 함께 꺼진다
  stopAllWork: change('모든 일 멈추기', 'caution'),
  startMeeting: change('회의 열기'),
  answerMeetingDecision: change('회의 결정 답하기'),
  endMeeting: change('회의 끝내기'),
  resolveMeetingOutcome: change('회의 결과 고르기'),
  saveSchedule: change('예약 업무 저장'),
  deleteSchedule: change('예약 업무 지우기', 'caution'),
  runScheduleNow: change('예약 업무 지금 실행'),
  stopScheduleRun: change('실행 중인 예약 업무 멈추기', 'caution'),
  releasePlanHold: change('한도 보류 중인 업무 바로 시작'),
  releasePlanHoldItem: change('한도 보류 중인 업무 하나 바로 시작'),
  sendChat: change('단체방에 말하기'),
  saveChatReservation: change('대화방 예약 보내기 저장'),
  chatReservationAction: change('대화방 예약 보내기·취소', 'caution'),
  searchChat: read,
  reactChat: exclude('screen', 'chat'),
  chatAround: exclude('screen', 'chat'),
  findTaskReport: exclude('screen', 'board'),
  chatPage: exclude('screen', 'chat'),
  // 업무 대화방 화면용 (보내기 전 '받는 업무' 묻기·업무별 글·안 읽은 수) — 비서는 쓰지 않는다
  previewChatTarget: exclude('screen', 'chat'),
  taskThread: exclude('screen', 'chat'),
  taskThreadUnread: exclude('screen', 'chat'),
  // 대화 기록 파일 저장은 PC 저장 창을 띄운다 — 대표가 직접
  saveRoomChatLog: exclude('chatLog'),
  saveStaffLog: exclude('chatLog', 'dashboard'),
  saveManual: change('매뉴얼 저장'),
  deleteManual: change('매뉴얼 지우기', 'danger'),
  trainStaff: change('직원 교육'),
  trainGroups: change('팀·프로젝트 교육'),
  startRun: change('프로세스 시작'),
  reviewRun: change('프로세스 확인'),
  stopRun: change('프로세스 멈추기', 'caution'),
  retryRun: change('프로세스 다시 시도'),
  retryFailed: change('멈춘 직원에게 다시 맡기기'),
  approveAlways: change('결재 승인하고 앞으로 묻지 않기', 'caution'),
  deleteApprovalRule: change('묻지 않기 규칙 지우기'),
  saveKnowledge: change('지식 창고에 쓰기'),
  deleteKnowledge: change('지식 창고에서 지우기', 'caution'),
  deleteGalleryEntry: change('결과물 갤러리에서 지우기', 'caution'),
  runDemoDayNow: change('데모데이 지금 열기'),
  demoReact: change('데모데이 발표에 반응하기'),
  updateSettings: change('설정 바꾸기'),
  recruitExternal: change('다른 창 직원 영입'),
  forkExternal: change('다른 창 직원 대화 이어받기'),
  // 꾸미기 중 가지고 있는 가구 배치만 (비서 기능 확장 5번). 사는 일·바닥·벽·미션 보상·직원 장식은 아래 제외 그대로
  placeItem: change('가구 빈자리에 놓기'),
  moveItem: change('가구 옮기기'),
  storeItem: change('가구 서랍에 넣기'),
  placeGridItem: change('가구 놓기'),
  moveGridItem: change('가구 옮기기'),
  setGridItemOn: change('소품 켜고 끄기'),
  stowAllGrid: change('가구 전부 서랍에 넣기', 'caution'),
  restoreGridItems: change('치운 가구 되돌리기'),

  // ── 제외 — PC 화면이 필요하거나 연결·보안, 되돌릴 수 없는 외부 전송, 사용자가 즐기는 부분. 까닭과 열 곳을 꼭 적는다 (EXCLUDE_WHY) ──
  // 마켓 채용은 사람이 마켓 창에서 고른다 (비서는 hire로 직접 고용한다)
  hireMarket: exclude('market'),
  waitingAction: change('기다리는 메시지 보내기·취소', 'caution'),
  cancelSent: change('보낸 말 취소', 'caution'),
  // 완전 자율은 끄기만 — 켜기는 대표가 설정에서 직접 (secretaryGuard가 막는다)
  setAutoFull: change('완전 자율 끄기', 'caution'),
  pickFolder: exclude('screen', 'dashboard'),
  // 책상 세트 옮기기는 꾸미기 화면 전용 — 비서는 moveGridItem으로 하나씩
  moveSeatSet: exclude('layout'),
  // 3D 사무실 꾸미기는 문서를 통째로 저장하는 화면 전용 기능 (손님 선물도 화면에서 누르는 재미)
  saveOffice3d: exclude('layout'),
  office3dGift: exclude('layout'),
  office3dAlbum: exclude('layout'),
  office3dPapers: exclude('layout'),
  editOffice3dNews: exclude('layout'),
  // 목표 고르기는 대표가 화면에서 직접 고른다 (비서는 프로젝트·업무 만들기를 쓴다)
  startGoal: exclude('layout'),
  editGoalStep: exclude('layout'),
  saveOffice3dPhoto: exclude('layout'),
  // 채팅 자동완성용 (직원 세션을 잠깐 띄운다) — 비서에게는 필요 없다
  loadStaffCommands: exclude('screen', 'dashboard'),
  // 연결 도구: 확인은 Claude를 잠깐 띄우고, 직접 추가 목록엔 비밀값(env·headers)이 있고, 추가·삭제는 PC에 명령을 심는 일이라 대표가 장비 탭에서만
  refreshEquipment: exclude('tools'),
  customMcpList: exclude('tools'),
  saveCustomMcp: exclude('tools'),
  deleteCustomMcp: exclude('tools'),
  pickFiles: exclude('screen', 'dashboard'),
  openAttachment: exclude('files', 'chat'),
  // 비서가 찾은 파일 열기·폴더에서 보기 — 찾기 결과의 id로만, 확인 카드를 거쳐서 (기존 첨부 열기를 푸는 것이 아니다)
  openFoundFile: change('파일 열기', 'caution'),
  openKnowledgeDoc: exclude('files', 'knowledge'),
  artifactList: read,
  artifactVersions: read,
  artifactOpen: exclude('files'),
  artifactOpenExternal: exclude('files'),
  artifactReveal: exclude('files'),
  saveAttachments: exclude('screen', 'chat'),
  openClaudeLogin: exclude('login'),
  openCodexLogin: exclude('login'),
  resumeInTerminal: exclude('terminal'),
  // 빠른 대화: 시작·닫기는 카드, 지우기는 대표가 직접 (되돌릴 수 없다)
  startQuickChat: change('빠른 대화 시작'),
  closeQuickChat: change('빠른 대화 닫기', 'caution'),
  deleteQuickChat: exclude('quickDelete'),
  quickChatStats: exclude('screen', 'chat'),
  remoteQr: exclude('phone'),
  regenerateRemoteQr: exclude('phone'),
  revokeRemotePhone: exclude('phone'),
  setRemoteEnabled: exclude('phone'),
  setRemoteHost: exclude('connectMode'),
  setRemoteLanOnly: exclude('connectMode'),
  dismissRemoteLanNotice: exclude('phone'),
  setRemoteMode: exclude('connectMode'),
  refreshRemoteTailscale: exclude('connectMode'),
  dismissRemoteTsNotice: exclude('phone'),
  openTailscaleApp: exclude('connectMode'),
  remoteAutoFixPort: exclude('phone'),
  remoteDecideDevice: exclude('phone'),
  // 다른 PC 연결(짝짓기·해제·일 취소)은 대표가 직접 — 비서 도구에 두지 않는다
  peerPairStart: exclude('pcs'),
  peerPairClose: exclude('pcs'),
  peerSlots: exclude('pcs'),
  peerRevokeSlot: exclude('pcs'),
  peerHoldViewAsk: exclude('pcs'),
  peerDecideView: exclude('pcs'),
  peerPairConnect: exclude('pcs'),
  peerList: exclude('pcs'),
  peerUnpair: exclude('pcs'),
  peerReconnect: exclude('pcs'),
  setHooksInstalled: exclude('hooks'),
  setAskHookInstalled: exclude('hooks'),
  commitChanges: exclude('code'),
  revertWork: exclude('code'),
  pushAndCreatePr: exclude('code'),
  suggestCommitMessage: exclude('code'),
  fireExternal: exclude('external'),
  // 상점·꾸미기: 회사 돈을 쓰는 사기는 값·남는 돈이 보이는 주의 카드 (secretaryShop)
  buyItem: change('물건 사기', 'caution'),
  applySurface: change('벽지·바닥 바꾸기'),
  setGear: change('책상·의자 바꾸기'),
  claimMission: change('미션 보상 받기'),
  setTitle: change('칭호 바꾸기'),
  // 튜토리얼은 화면 안내를 따라 사용자가 직접 누른다
  tutorialStart: exclude('tutorial'),
  tutorialAct: exclude('tutorial'),
  tutorialCleanup: exclude('tutorial'),
  // 안 읽은 보고 배지는 대표가 직원 패널을 직접 열어 확인했을 때만 지운다
  markReportsRead: exclude('screen', 'dashboard'),

  // ── 비서 자신 (도구에 넣지 않음) ──
  secretaryAsk: exclude('self'),
  secretaryCancelQueued: exclude('self'),
  secretaryCancelAsk: exclude('self'),
  secretaryStop: exclude('self'),
  secretaryMergeQueued: exclude('self'),
  secretaryResume: exclude('self'),
  secretaryRun: exclude('self'),
  secretaryCancel: exclude('self'),
  secretaryClear: exclude('self'),
  secretaryOpened: exclude('self'),
  secretaryCardHistory: exclude('self'),
}

/** 막은 메서드 하나의 까닭과 열 곳. 휴대폰에서 PC 전용 칸이면 링크 대신 "PC 앞에서" (plan-secretary.md 2-3) */
const whereText = (open: OpenPlace, isRemote: boolean) => (isRemote && isPcOnlyPlace(open) ? `PC 앞에서 "${placeLabel(open)}" 칸을 열어 주세요 (휴대폰에서는 링크를 주지 않는다)` : placeLink(open))

/** 제외 메서드 거절 문장: 까닭 + 대신 열 곳 */
export function excludeMessage(m: string, isRemote = false): string {
  const spec = Object.hasOwn(SECRETARY_TOOLS, m) ? SECRETARY_TOOLS[m as OfficeMethod] : undefined
  if (!spec?.why || !spec.open) return `"${m}"는 비서가 쓸 수 없는 기능이에요.`
  return `"${m}"는 비서가 쓸 수 없는 기능이에요 — ${EXCLUDE_WHY[spec.why].why}. 대신 열 곳: ${whereText(spec.open, isRemote)}`
}

/** 비서 지침에 넣는 '대신 하지 않는 일' 표 — 도구 목록에 없는 기능이라 여기서 까닭과 열 곳을 알려 준다 */
export function cannotGuide(isRemote: boolean): string {
  const rows = Object.values(EXCLUDE_WHY).flatMap((w) => ('what' in w ? [`- ${w.what}: ${w.why} → ${whereText(w.open, isRemote)}`] : []))
  const autoOn = '- 완전 자율 켜기: 모든 결재가 묻지 않고 승인되는 일이라 대표님이 직접 켜셔야 해요(끄기는 카드로 할 수 있어요) → '
  return [...rows, autoOn + placeLink('settings:auto')].join('\n')
}

export const SECRETARY_SELF_METHODS = ['secretaryAsk', 'secretaryCancelQueued', 'secretaryCancelAsk', 'secretaryStop', 'secretaryMergeQueued', 'secretaryResume', 'secretaryRun', 'secretaryCancel', 'secretaryClear', 'secretaryOpened'] as const

export const methodsOfKind = (kind: SecretaryToolKind) => (Object.keys(SECRETARY_TOOLS) as OfficeMethod[]).filter((m) => SECRETARY_TOOLS[m].kind === kind)

export const isReadMethod = (m: string): m is OfficeMethod => Object.hasOwn(SECRETARY_TOOLS, m) && SECRETARY_TOOLS[m as OfficeMethod].kind === 'read'
export const isChangeMethod = (m: string): m is OfficeMethod => Object.hasOwn(SECRETARY_TOOLS, m) && SECRETARY_TOOLS[m as OfficeMethod].kind === 'change'

/** 카드 한 장의 단계 상한 (넘으면 비서가 나눠 제안하거나 묶음 단계로) */
export const CARD_STEPS_MAX = 8

/**
 * 묶음 단계: 한 단계 안에 같은 성격의 변경을 여러 개 (보드 정리·가구 전부 치우기처럼 8단계를 넘는 일).
 * OfficeApi 메서드가 아니라 비서 카드만의 형식이다 — 항목은 각각 변경 메서드이고, 앞 단계를 참조하지 않는다
 */
export const BATCH_METHOD = 'batch'
export const BATCH_LABEL = '여러 항목 한 번에'
/** 묶음 한 단계의 항목 상한 */
export const BATCH_ITEMS_MAX = 40

/** 카드 한 장에 붙이는 비교 보기 상한 · 글 비교 한쪽 글자 수 · 그림 한 장 크기(data URL 글자 수 — 폰으로도 가므로 작게) */
export const COMPARE_MAX = 4
export const COMPARE_TEXT_MAX = 20_000
export const COMPARE_IMAGE_MAX = 400_000
const IMAGE_SRC = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/

/** 비교 보기를 카드에 붙일 수 있는 모양으로 거른다 — 그림은 data URL만, 크기를 넘으면 뺀다 */
export function cleanCompares(list: readonly { kind: string; label: string; before: string; after: string }[]): SecretaryCompare[] {
  const out: SecretaryCompare[] = []
  for (const c of list) {
    if (out.length >= COMPARE_MAX) break
    const label = String(c.label ?? '').slice(0, 80)
    if (c.kind === 'text' && typeof c.before === 'string' && typeof c.after === 'string' && c.before !== c.after)
      out.push({ kind: 'text', label, before: c.before.slice(0, COMPARE_TEXT_MAX), after: c.after.slice(0, COMPARE_TEXT_MAX) })
    else if (c.kind === 'image' && [c.before, c.after].every((s) => typeof s === 'string' && s.length <= COMPARE_IMAGE_MAX && IMAGE_SRC.test(s))) out.push({ kind: 'image', label, before: c.before, after: c.after })
  }
  return out
}
/** 이 시간이 지나면 [실행]을 막는다 (그사이 상태가 바뀌었을 수 있다) */
export const CARD_TTL_MS = 10 * 60_000

/** 카드 위험도: 단계 중 가장 높은 것 */
export function cardRisk(methods: string[]): SecretaryRisk {
  const order: SecretaryRisk[] = ['normal', 'caution', 'danger']
  return methods.reduce<SecretaryRisk>((acc, m) => {
    const r = isChangeMethod(m) ? (SECRETARY_TOOLS[m].risk ?? 'normal') : 'normal'
    return order.indexOf(r) > order.indexOf(acc) ? r : acc
  }, 'normal')
}

/**
 * 비서가 부를 수 있는 메서드의 인자 모양 (OfficeApi 시그니처를 짧게). 비서 지침과 "인자가 틀렸어요" 답에 그대로 넣어
 * 모델이 위치 인자를 짐작하지 않게 한다. 조회·변경 메서드는 모두 있어야 한다 (scripts/secretary.test.mts)
 */
export const SECRETARY_SIGNATURES: Partial<Record<OfficeMethod, string>> = {
  snapshot: '()',
  getRecord: '(staffId)',
  chatHistory: '()',
  timeline: '(sinceMs: number, untilMs?: number)',
  staffActivity: '(staffId)',
  dailyReport: '(dateMs: number)',
  nearestRecordDay: '(dateMs: number, direction?: "before" | "after")',
  scheduleRuns: '(scheduleId, limit?: number)',
  demoDayPreview: '()',
  payslip: '(month: "YYYY-MM")',
  listManuals: '()',
  autoApproveStatus: '()',
  autoApproveLog: '()',
  approvalRules: '()',
  knowledgeList: '()',
  galleryList: '()',
  artifactList: '()',
  artifactVersions: '(id: string)',
  ledger: '()',
  missions: '()',
  remoteStatus: '()',
  claudeStatus: '()',
  providerStatus: '()',
  hooksStatus: '()',
  equipmentCatalog: '(cwd)',
  listAgentTemplates: '(cwd)',
  workChanges: '(staffId)',
  workRevertInfo: '(staffId)',
  missingFiles: '(paths: string[])',
  taskReReviews: '() → { taskId: "needed"|"clear"|"unknown" } 검토 뒤 코드가 바뀐 카드',
  refreshPlanUsage: '()',
  draftManual: '(staffId — 비우면("") 앱 기본 AI, request, kind: "personal"|"process")',
  boardCleanupPlan: '() → { steps, omitted } — steps를 그대로 propose 단계로',
  hire: '({ name, role, avatar: number, provider?: "claude"|"codex", model: "default"|"fable"|"opus"|"sonnet"|"haiku"|(GPT 모델 id), cwd, systemPrompt, approvalMode: "ask"|"acceptEdits", teamId: string|null, labIds?: string[] })',
  updateStaff: '(staffId, { teamId?, name?, role?, model?, avatar?: number, systemPrompt?, cwd?, effort?: 생각 깊이 "default"|"low"|"medium"|"high"|"xhigh"|"max", memory?: 기억 길이 "short"|"normal"|"long"|"full", fast?: 빠르게 boolean })',
  openFoundFile: '(foundId — find_files가 준 id, how: "open"|"reveal")',
  instruct: '(staffId, text)',
  interrupt: '(staffId, text?)',
  setRefDocs: '({ kind: "staff"|"team"|"lab", id }, docs: string[])',
  setTrust: '(staffId, "ask"(매번 물어보기)|"normal"(보통: 파일·검색은 알아서, 프로그램 실행은 결재)|"free"(많이 맡기기: 지우기·설치·돈·외부로 보내기·처음 보는 프로그램만 결재))',
  setEquipment: '(staffId, { mcpServers: string[], skills: string[]|"all", allowedTools: string[], disallowedTools: string[], monthlyBudgetUsd: number }) — 전체 객체를 넘긴다: staff_detail의 지금 값에서 바꿀 칸만 고치고 allowedTools·disallowedTools는 그대로',
  changeEngine: '(staffId, provider: "claude"|"codex") — 쉬는 직원만. 모델은 새 엔진 기본값, 대화(세션)는 새로 시작',
  fire: '(staffId)',
  decide: '(approvalId, allow: boolean)',
  answerQuestion: '(approvalId, answers: { 질문 문장: 답 })',
  reviewPlan: '(taskId, isApproved: boolean, feedback)',
  resumePlan: '(taskId)',
  prioritizePlan: '(taskId, isFirst)',
  quitPlan: '(taskId)',
  quitTask: '(taskId) → boolean — 하위 카드·완료 카드는 false',
  quitTasks: '(taskIds: string[]) → 닫은 수',
  reopenQuitTasks: '(taskIds: string[]) → 되돌린 수 — 앱을 켠 뒤 그만둔 카드만',
  createTeam: '(name, color: "#rrggbb")',
  updateTeam: '(teamId, { name?, color?, leadId?, floor?, description? })',
  deleteTeam: '(teamId)',
  mergeTeams: '(fromTeamId, intoTeamId) — from 팀의 직원·카드를 into 팀으로 옮기고 from 팀을 없앰',
  moveStaff: '(staffId, { teamId?: string|null, joinLabIds?: string[], leaveLabIds?: string[] })',
  createLab: '({ name, color: "#rrggbb", goal, cwd: string|null, leadId: string|null, memberIds: string[] })',
  updateLab: '(labId, { name?, color?, goal?, cwd?, leadId?, memberIds? })',
  deleteLab: '(labId) — 프로젝트 줄을 아예 지움(되돌릴 수 없음). 대표가 "끝내기"라고 하면 archiveLab',
  archiveLab: '(labId) — 프로젝트 끝내기(보관, 되돌릴 수 있음). 진행 중인 업무·절차가 있으면 거절되니 먼저 멈추거나 끝낸다',
  unarchiveLab: '(labId) — 끝낸 프로젝트 다시 열기 (snapshot.archivedLabs의 id)',
  createTask: '({ title, detail, teamId: string|null, labId?: string|null })',
  updateTask: '(taskId, { title?, detail?, status?: "todo"|"doing"|"review"|"done", teamId?, labId?, assigneeId? })',
  assignTask: '(taskId, staffId)',
  deleteTask: '(taskId)',
  deleteTasks: '({ olderThanDays: number(1 이상), teamId?: string, labId?: string }) — 완료 카드 중 그 일수 이상 지난 것만 한 번에 지움(되돌릴 수 없음, 미완료·연습 카드는 안 지움, 개수 제한 없음). 정리 때는 boardCleanupPlan의 doneDelete.args를 그대로',
  mergeTasks: '(keepId, mergeIds: string[]) — 시작 안 한 카드만 keep에 합침',
  startTasks: '(taskIds: string[])',
  stopTask: '(taskId)',
  startMeeting: '({ topic, participantIds: string[], rounds: 1|2|3 })',
  answerMeetingDecision: '(meetingId, decisionId, answer)',
  endMeeting: '(meetingId, mode: "wrapup"|"discard")',
  resolveMeetingOutcome: '(meetingId, choice: { kind: "plan" } | { kind: "artifact", format: "md"|"html" } | { kind: "skip" }) — 회의록이 나온 뒤 고르기 전(outcome.state "pending") 회의만. plan = 회의록으로 기획안을 결재함에, artifact = 진행자에게 결과물 만들기를 맡김, skip = 회의록만',
  saveSchedule: '({ id (새로 만들면 새 UUID, 고치면 기존 id), staffId, label, time: "HH:MM", weekdays: number[] (0=일~6=토), instruction, enabled: boolean })',
  deleteSchedule: '(scheduleId)',
  runScheduleNow: '(scheduleId)',
  stopScheduleRun: '(runId)',
  releasePlanHold: '()',
  releasePlanHoldItem: '(itemId — snapshot.planHold.items[].id) — 보류 중인 그 일 하나만 바로 시작',
  sendChat: '(text, attachments: [] (비서는 늘 빈 목록), room: 팀 id·"lab:<프로젝트 id>"·null(전체 방), mode: "wait"(기본 — 일하는 직원에게는 하던 일이 끝나면 전함)|"now"(대표가 바로·끼어들어 달라고 할 때만), replyTo?: 답장할 글 번호(chatHistory의 #번호)) — 실제 함수와 같은 순서',
  saveChatReservation: '({ id (새로 만들면 새 UUID), kind: "once"|"repeat", text (@이름 지시 포함), room: 팀 id·"lab:<프로젝트 id>"·null(전체 방), at?: ms (once), time?: "HH:MM", weekdays?: number[] (repeat, 0=일~6=토), enabled: boolean }) — 고칠 때는 기존 id와 기존 room을 그대로 넣는다. 받는 업무는 앱이 지키고, 방을 바꾸면 풀린다',
  chatReservationAction: '(id, action: "send"|"cancel"|"skip"|"pause"|"resume")',
  searchChat: '(query, room?: 팀 id·"lab:<프로젝트 id>"·null(전체 방) — 비우면 모든 방)',
  saveManual: '({ name, title?: 화면에 보일 이름(한글 가능 — 고치기에서 빼면 기존 값 유지), description, kind: "personal"|"process", scope: "user"|"project", projectDir: string|null, body, steps: { id, title, role, instruction, needsMyCheck: boolean, onRevise: string|null, maxLoops: number }[] (personal이면 []) }, previousPath? — 고치기·이름 바꾸기는 원래 경로)',
  deleteManual: '(path)',
  trainStaff: '(manualName, staffIds: string[])',
  trainGroups: '(manualName, labIds: string[], teamIds: string[])',
  startRun: '({ manualName, scope: { kind: "lab"|"team", id }, input, taskId?: string|null })',
  reviewRun: '(runId, approve: boolean, feedback)',
  stopRun: '(runId)',
  retryRun: '(runId) — 실패한 절차를 실패한 단계부터',
  retryFailed: '(staffId) — 오류로 멈춘 직원에게 못 끝낸 카드·지시를 같은 내용으로 다시',
  approveAlways: '(approvalId)',
  deleteApprovalRule: '(ruleId)',
  saveKnowledge: '({ id?, kind: "learning"|"feedback"|"decision", title, body, tags?: string[], docPath?: string|null })',
  deleteKnowledge: '(id)',
  deleteGalleryEntry: '(id)',
  runDemoDayNow: '()',
  demoReact: "(meetingId, staffId, 'clap'|'mvp'|'comment', text?)",
  updateSettings: settingsGuide().replace(/^updateSettings/, ''),
  reworkTask: '(taskId, feedback: 고칠 점) — 검토·완료 카드를 같은 담당에게 다시 맡김',
  requestRevision: '(approvalId, reason: 고칠 점) — 결재를 까닭과 함께 되돌림 (질문에는 쓰지 않는다)',
  moveTaskRequest: '(chatId: number — chatHistory의 #번호 중 대표 글, target: 업무 id|"new"(새 업무로)|"none"(기록 안 함), kind?: "add"|"change")',
  waitingAction: '(staffId, messageId — staff_detail의 기다리는 메시지 id, action: "now"(하던 일을 멈추고 바로)|"cancel")',
  cancelSent: '(staffId, { chatId: number — chatHistory의 #번호 }) — 보낸 말 거두기. 이미 끝난 일은 못 거둔다',
  createChatGroup: '({ name, color: "#rrggbb", teamIds: string[], labIds: string[], leadTeamId?: string }) — 팀·프로젝트를 합쳐 둘 이상',
  deleteChatGroup: '(groupId — 현황 org의 단체방 id) — 이 단계 하나만 담은 카드로',
  startQuickChat: '({ provider: "claude"|"codex", model?: string }) — 파일 고칠 때 묻는 방식은 설정을 따른다',
  closeQuickChat: '(staffId — 현황 people의 빠른 대화 id) — 하던 일을 멈추고 기록은 남김',
  ackScheduleResults: '(runIds: string[] — 현황 schedules의 확인 안 한 결과 id)',
  faultCheck: '(staffId) — 고장 점검 (바꾸지 않음)',
  faultRestart: '(staffId) — 고장 표시를 지우고 못 끝낸 일을 다시 맡김',
  faultReleaseBrowserLock: '(staffId — 브라우저를 잡고 있는 직원. faultCheck가 알려 준다)',
  setAutoFull: '(false) — 끄기만 된다',
  stopAllWork: '() — 일하는 직원을 모두 멈추고 완전 자율도 끔',
  recruitExternal: '(staffId, { role, model, teamId: string|null, approvalMode: "ask"|"acceptEdits" })',
  forkExternal: '(staffId, text)',
  buyItem: '(itemId — shop_items로 찾은 id) — 하나 사기. 같은 것을 여러 개면 단계를 여러 번. 가구는 서랍으로 가니 놓으려면 다음 단계에 placeGridItem',
  applySurface: '(zone: "work"(업무 구역)|"meeting"(회의실), slot: "wallpaper"|"floor", itemId: string|null(기본으로)) — 가진 것이거나 앞 단계에서 산 것. 구역을 말하지 않았으면 두 구역 모두',
  setGear: '(staffId, slot: "desk"|"chair", itemId: string|null(기본으로)) — 가진 것이거나 앞 단계에서 산 것',
  claimMission: '(key — 조회 missions의 key. 다 채우고 아직 안 받은 것만)',
  setTitle: '(titleId — 조회 missions의 titles id, 없애려면 null)',
  placeItem: '(itemId) — 서랍의 가구를 1층 첫 빈자리에 (칸을 정하려면 placeGridItem)',
  moveItem: '(uid, x, y) — 예전 방식. 칸 배치 가구는 moveGridItem',
  storeItem: '(uid) — 놓인 가구 하나를 서랍으로',
  placeGridItem: '(itemId, floor, gx, gy, rot: 0|1|2|3) — 서랍의 가구(또는 앞 단계에서 산 가구)를 칸에. 자리는 shop_items(floor)가 준 값을 쓴다',
  moveGridItem: '(uid, floor, gx, gy, rot: 0|1|2|3)',
  setGridItemOn: '(uid, isOn: boolean) — 켜고 끄는 소품만',
  stowAllGrid: '(floor: 0이면 건물 전체, keepSeats: boolean — true면 직원 책상·의자는 남김)',
  restoreGridItems: '(items) — 직접 만들지 않는다: 치운 뒤 앱이 되돌리기 카드를 올리고, 다시 필요하면 undo_stow 도구',
}

/** 비서 지침에 넣는 메서드 표 */
export const signatureGuide = () =>
  (['read', 'change'] as const)
    .map((kind) => `${kind === 'read' ? '조회(read 도구)' : '변경(propose 도구)'}:\n${methodsOfKind(kind).map((m) => `- ${m}${SECRETARY_SIGNATURES[m] ?? '()'}`).join('\n')}`)
    .join('\n') + `\n${BATCH_GUIDE}`

/** 묶음 단계 쓰는 법 (지침·propose 설명에 붙인다) */
export const BATCH_GUIDE = `- ${BATCH_METHOD}: 같은 성격의 변경이 많을 때 한 단계로 묶는다. { method: "${BATCH_METHOD}", label: "묶음 이름", items: [{ method, args, label? }, …] } (항목 ${BATCH_ITEMS_MAX}개까지, 항목은 위 변경 메서드 중 하나, 앞 단계 "$n" 참조 불가). 대표가 카드에서 항목마다 뺄 수 있다`
