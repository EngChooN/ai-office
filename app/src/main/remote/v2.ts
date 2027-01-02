// 원격 프로토콜 v2 (docs/specs/remote-protocol-v2.md) — POST /v2/call: OfficeApi 전체를 PC 화면과 같은 처리 함수(officeHandlers)로 보낸다
// 메서드마다 분류(R·S·P·C·U)와 인자 모양을 한 표에 둔다. OfficeApi에 메서드가 생기면 이 표에도 넣어야 tsc가 통과한다

import { REMOTE_BLOCKED_SETTINGS } from '../remoteGuard.ts'
import type { OfficeMethod } from '../../shared/officeApiShape'
import { RETIRED_SETTINGS, TS_PRIVATE_KEYS, type Attachment, type OfficeApi } from '../../shared/types.ts'
import { BODY_MAX_BYTES } from './protocol.ts'
import type { RemoteResponse } from './protocol.ts'
import { isBlocked, isInvalidArgs } from '../../shared/errors.ts'

export const V2_PROTOCOL_VERSION = 2
/** /v2/call 요청 본문 상한 */
export const V2_CALL_BODY_MAX = 1024 * 1024
/** /v2/call 응답 본문 상한 */
export const V2_RESPONSE_MAX = 16 * 1024 * 1024
/** 한 호출 처리 시간 상한 */
export const V2_CALL_TIMEOUT_MS = 120_000
/** 한 토큰에서 동시에 처리 중인 호출 수 */
export const V2_CONCURRENT_MAX = 8
const IDEMPOTENCY_TTL_MS = 10 * 60_000
/** 이보다 큰 응답은 저장하지 않는다 (두 번째 요청은 duplicate_call) */
const IDEMPOTENCY_STORE_MAX = 256 * 1024
const IDEMPOTENCY_KEYS_MAX = 500
const MESSAGE_MAX = 300

// v1 본문 상한(16KB)과 헷갈리지 않게 함께 둔다
export const BODY_LIMITS = { v1: BODY_MAX_BYTES, v2Call: V2_CALL_BODY_MAX }

/**
 * R = 그대로 · S = PC 파일·명령에 영향(원격용 제한: V2_FIELDS로 위험 필드를 빼고 restrict가 안전한 값으로 채운다) · P = PC 전용(422 pc_only) · C = 이 폰 연결이 끊김(confirm 필요) · U = 올리기 경로로(400 use_upload)
 */
export type V2Class = 'R' | 'S' | 'P' | 'C' | 'U'
export type PcOnlyAlternative = 'enter_path' | 'download_file' | 'open_on_pc'

/**
 * 인자 모양 (자리마다 한 글자): s 문자열 · n 숫자 · b 불리언 · o 객체 · a 배열 · S 문자열 배열 · x 아무 JSON 값.
 * 뒤에 ? = 선택(생략·null 가능), 앞에 ~ = null도 받음(필수 자리에서). 첨부 자리는 attach에 따로 적는다
 */
interface MethodSpec {
  cls: V2Class
  args: string
  alternative?: PcOnlyAlternative
  /** Attachment[]를 받는 자리: 숫자 = args[n], 'n.attachments' = args[n] 객체의 attachments */
  attach?: (number | `${number}.attachments`)[]
}

const R = (args = '', attach?: MethodSpec['attach']): MethodSpec => ({ cls: 'R', args, ...(attach ? { attach } : {}) })
const S = (args = ''): MethodSpec => ({ cls: 'S', args })
const P = (alternative: PcOnlyAlternative, args = ''): MethodSpec => ({ cls: 'P', args, alternative })

/** OfficeApi 전체 분류 (규격 5-3절 표). 키가 OfficeMethod와 정확히 같아야 한다 */
export const V2_METHODS: Record<OfficeMethod, MethodSpec> = {
  remoteStatus: R(),
  setRemoteEnabled: { cls: 'C', args: 'b n?' },
  regenerateRemoteQr: { cls: 'C', args: '' },
  revokeRemotePhone: P('open_on_pc', 's'),
  remoteQr: P('open_on_pc'),
  setRemoteHost: R('s'),
  // 전용 모드를 끄면 밖에서 붙을 수 있게 되므로 휴대폰에서는 바꾸지 못한다
  setRemoteLanOnly: P('open_on_pc', 'b'),
  dismissRemoteLanNotice: P('open_on_pc'),
  // 연결 방식은 밖에서 붙는 길을 바꾸므로 휴대폰에서는 바꾸지 못한다
  setRemoteMode: P('open_on_pc', 's'),
  refreshRemoteTailscale: P('open_on_pc'),
  // 다른 PC 연결은 PC 앞에서만 — 휴대폰으로 PC끼리 짝짓거나 일을 맡기지 못한다
  peerPairStart: P('open_on_pc', 's?'),
  peerPairClose: P('open_on_pc'),
  peerSlots: P('open_on_pc'),
  peerRevokeSlot: P('open_on_pc', 's'),
  // 화면 보기 허락은 이 PC 앞에서만 (원격에서 스스로 허락하지 못하게)
  peerHoldViewAsk: P('open_on_pc', 'b'),
  peerDecideView: P('open_on_pc', 's b'),
  peerPairConnect: P('open_on_pc', 's n s'),
  peerList: P('open_on_pc'),
  peerUnpair: P('open_on_pc', 's'),
  peerReconnect: P('open_on_pc', 's'),
  dismissRemoteTsNotice: P('open_on_pc'),
  openTailscaleApp: P('open_on_pc'),
  // 통로 번호 바꾸기·새 휴대폰 승인은 PC 앞에서만 (휴대폰이 다른 휴대폰을 허락하지 못하게)
  remoteAutoFixPort: P('open_on_pc'),
  remoteDecideDevice: P('open_on_pc', 's b'),
  snapshot: R(),
  // 첫 업무 튜토리얼: 모의 진행(AI 호출 없음)이라 휴대폰에서도 그대로
  // 연습(튜토리얼)은 PC에서만 — 휴대폰·원격 화면은 진행 상태를 받지 않고 시작·진행·정리도 못 한다
  tutorialStart: P('open_on_pc', 's'),
  tutorialAct: P('open_on_pc', 'o'),
  tutorialCleanup: P('open_on_pc'),
  hire: S('o'),
  // 마켓 채용: 작업 폴더(기본 폴더)·승인(묻기)·장비(없음)를 PC가 정하고 엔진은 claude·codex만 받는다 — 원격 hire보다 좁다
  hireMarket: S('s s?'),
  fire: R('s'),
  updateStaff: S('s o'),
  // 넷째 자리: { isAutonomous } — 휴대폰에서도 자율 진행으로 보낼 수 있다 (켜면 PC에 알린다)
  instruct: R('s s a? o?', [2]),
  loadStaffCommands: R('s'),
  saveAttachments: { cls: 'U', args: 'a' },
  openAttachment: P('download_file', 's'),
  openFoundFile: P('open_on_pc', 's s'),
  openKnowledgeDoc: P('open_on_pc', 's'),
  artifactList: R(),
  artifactVersions: R('s'),
  artifactOpen: P('open_on_pc', 's n?'),
  artifactOpenExternal: P('open_on_pc', 's n?'),
  artifactReveal: P('open_on_pc', 's n?'),
  interrupt: R('s s? a? o?', [2]),
  waitingAction: R('s s s'),
  cancelSent: R('s o'),
  resumeInTerminal: P('open_on_pc', 's'),
  // 엔진 바꾸기: 로그인 상태·쉬는 중인지는 PC(office.changeEngine)가 다시 확인하고, 엔진 값도 claude·codex만 받는다
  changeEngine: R('s s'),
  // 빠른 대화: 휴대폰에서도 시작·닫기·삭제 (시작은 작업 폴더·승인 방식을 PC가 정한다 — restrict가 기본 폴더와 'ask'로 채움)
  startQuickChat: S('o'),
  closeQuickChat: R('s'),
  deleteQuickChat: R('s'),
  quickChatStats: R(),
  decide: R('s b'),
  requestRevision: R('s s'),
  ackScheduleResults: R('S'),
  refineInstruction: R('s s?'),
  // 배치 파일은 PC의 저장·열기 창을 쓰므로 PC 앞에서만
  layoutSave: P('open_on_pc'),
  layoutPreview: P('open_on_pc'),
  layoutApply: P('open_on_pc', 's'),
  layoutUndoInfo: R(),
  layoutUndo: P('open_on_pc'),
  getRecord: R('s'),
  getRecordBefore: R('s n n?'),
  listAgentTemplates: S('s'),
  pickFolder: P('enter_path'),
  hooksStatus: R(),
  setHooksInstalled: P('open_on_pc', 'b'),
  setAskHookInstalled: P('open_on_pc', 'b'),
  createTeam: R('s s'),
  draftTeam: R('o'),
  draftProject: R('o'),
  draftGuide: R('o'),
  draftCompany: R('o'),
  prepareTalks: R(),
  talkTold: R('s'),
  replyWord: R('s o'),
  careAct: R('s s'),
  officeStory: R(),
  draftStaffChange: R('s s b'),
  updateTeam: R('s o'),
  deleteTeam: R('s'),
  mergeTeams: R('s s'),
  moveStaff: R('s o'),
  createLab: S('o'),
  updateLab: S('s o'),
  deleteLab: R('s'),
  archiveLab: R('s'),
  unarchiveLab: R('s'),
  createChatGroup: R('o'),
  deleteChatGroup: R('s'),
  setRefDocs: S('o S'),
  pickFiles: P('enter_path'),
  missingFiles: S('S'),
  taskReReviews: R(),
  fireExternal: S('s'),
  recruitExternal: S('s o'),
  equipmentCatalog: S('s'),
  // 연결 도구 확인·직접 추가는 PC에서만 (보안 — 폰에서 PC에 실행할 명령을 심지 못하게, 목록엔 비밀값이 있다)
  refreshEquipment: P('open_on_pc', 's'),
  customMcpList: P('open_on_pc'),
  saveCustomMcp: P('open_on_pc', 'o s?'),
  deleteCustomMcp: P('open_on_pc', 's'),
  setEquipment: R('s o'),
  setTrust: P('open_on_pc', 's s'),
  claudeStatus: R(),
  providerStatus: R(),
  openClaudeLogin: P('open_on_pc'),
  openCodexLogin: P('open_on_pc'),
  forkExternal: R('s s a?', [2]),
  listManuals: R(),
  // 2.0 새 기능: 고장 도우미는 폰에서도, 능력 가져오기·서비스 키 저장은 PC에서만 (보안 — 폰에서 PC에 프로그램·키를 심지 못하게)
  faultCheck: R('s'),
  faultRestart: R('s'),
  faultReleaseBrowserLock: R('s'),
  faultDismiss: R('s'),
  faultReportDraft: R('s'),
  skillPickZip: P('open_on_pc'),
  skillPrepare: P('open_on_pc', 'o'),
  skillGrant: P('open_on_pc', 'o'),
  skillApprove: P('open_on_pc', 'o'),
  skillCancel: P('open_on_pc', 's'),
  skillImported: R(),
  skillRemove: P('open_on_pc', 's o?'),
  skillBuiltinList: R(),
  skillBuiltinPrepare: P('open_on_pc', 's'),
  serviceList: R(),
  serviceConnect: P('open_on_pc', 'o'),
  serviceCheck: R('s'),
  serviceDisconnect: P('open_on_pc', 's'),
  docPreview: R('s'),
  docSave: P('download_file', 's'),
  saveManual: S('o s?'),
  deleteManual: S('s'),
  draftManual: R('s s s'),
  trainStaff: R('s S'),
  trainGroups: R('s S S'),
  startRun: R('o', ['0.attachments']),
  reviewRun: R('s b s'),
  stopRun: R('s'),
  retryRun: R('s'),
  retryFailed: R('s'),
  workChanges: S('s'),
  suggestCommitMessage: R('s'),
  commitChanges: S('s s'),
  workRevertInfo: S('s'),
  revertWork: P('open_on_pc', 's'),
  pushAndCreatePr: S('s s s'),
  createTask: R('o', ['0.attachments']),
  updateTask: R('s o'),
  assignTask: R('s s'),
  deleteTask: R('s'),
  deleteTasks: R('o'),
  mergeTasks: R('s S'),
  boardCleanupPlan: R(),
  startMeeting: R('o'),
  answerMeetingDecision: R('s s s'),
  endMeeting: R('s s'),
  resolveMeetingOutcome: R('s o'),
  stopTask: R('s'),
  reworkTask: R('s s'),
  moveTaskRequest: R('n s s?'),
  resumePlan: R('s'),
  prioritizePlan: R('s b'),
  quitPlan: R('s'),
  quitTask: R('s'),
  quitTasks: R('S'),
  reopenQuitTasks: R('S'),
  reviewPlan: R('s b s'),
  answerQuestion: R('s o'),
  // 자동결재: 휴대폰에서도 'N시간' 켜기·끄기 (기획서 — 대표가 밖에서 켜 두고 잠들 수 있게). 매일 시간대는 office가 막는다
  autoApproveStatus: R(),
  // 완전 자율: 휴대폰에서는 끄기만 (켜기는 office가 막는다)
  setAutoFull: R('b'),
  stopAllWork: R(),
  autoApproveLog: R(),
  // 앞으로 항상 승인 규칙: 결재처럼 휴대폰에서도 만들고 지운다
  approveAlways: R('s'),
  approvalRules: R(),
  deleteApprovalRule: R('s'),
  // 회사 지식 창고: 보기·고치기·지우기 (연결 문서 경로는 글자로만 저장하고 열지 않는다)
  knowledgeList: R(),
  saveKnowledge: R('o'),
  deleteKnowledge: R('s'),
  // 결과물 갤러리·데모데이: 보기·지우기·지금 열기 (AI 호출 없이 회의실 연출과 단체방 요약만)
  galleryList: R(),
  deleteGalleryEntry: R('s'),
  // 메모: 휴대폰에서도 읽기·쓰기·시키기 (docs/specs/memo.md 3-11). 쓰기는 한 번에 한 기기 규칙을 메인이 지킨다
  memoList: R(),
  memoGet: R('s'),
  memoSave: R('o'),
  memoDelete: R('s'),
  memoRestore: R('s'),
  memoPurge: R('s'),
  memoClaim: R('o'),
  memoRelease: R('s o'),
  memoAssign: R('o'),
  memoUnmark: R('s s'),
  memoSendEdit: R('o'),
  runDemoDayNow: R(),
  demoDayPreview: R(),
  // 반응은 휴대폰에서도 (발표장 화면 자체는 PC 전용이라 휴대폰은 회의 기록을 본다)
  demoReact: R('s s s s?'),
  // 안 읽은 보고 배지: 휴대폰에서 직원 대화를 열어도 읽은 것으로
  markReportsRead: R('s'),
  refreshPlanUsage: R(),
  ledger: R(),
  buyItem: R('s'),
  saveOffice3d: R('o'),
  office3dGift: R('s?'),
  office3dAlbum: R(),
  office3dPapers: R(),
  editOffice3dNews: R('o'),
  startGoal: R('o'),
  editGoalStep: R('s o'),
  saveOffice3dPhoto: R('s ~s'),
  applySurface: R('s s ~s'),
  placeItem: R('s n? n?'),
  moveItem: R('s n n'),
  storeItem: R('s'),
  placeGridItem: R('s n n n n'),
  moveGridItem: R('s n n n n'),
  setGridItemOn: R('s b'),
  stowAllGrid: R('n b'),
  restoreGridItems: R('a'),
  moveSeatSet: R('n a'),
  setGear: R('s s ~s'),
  missions: R(),
  claimMission: R('s'),
  setTitle: R('~s'),
  startTasks: R('S'),
  saveSchedule: R('o'),
  deleteSchedule: R('s'),
  runScheduleNow: R('s'),
  scheduleRuns: R('s n?'),
  stopScheduleRun: R('s'),
  releasePlanHold: R(),
  releasePlanHoldItem: R('s'),
  chatHistory: R(),
  // 세 번째 room(팀 id 또는 'lab:<랩 id>')은 선택 — 없으면 전체 방 (예전 앱 호환). 네 번째 mode(wait·now)도 선택 — 없으면 예전처럼 바로 보낸다
  // 다섯째 replyTo(답장할 메시지 id)도 선택
  // 여섯째 taskTarget(받는 업무: kind·taskId·inThread)도 선택 — 옛 폰 화면은 안 보내고, 그러면 예전처럼 앱이 짐작한다
  // 일곱째 withScreen(방 브라우저 화면 함께 보내기)도 선택
  sendChat: R('s a? s? s? n? o? b?', [1]),
  previewChatTarget: R('s ~s o?'),
  taskThread: R('s o?'),
  taskThreadUnread: R('x n'),
  reactChat: R('n s'),
  searchChat: R('s ~s?'),
  chatAround: R('n'),
  findTaskReport: R('s'),
  chatPage: R('~s o?'),
  // 대화 기록 파일 저장은 PC 저장 창이 필요하다 — 휴대폰은 이전 대화 더 보기(chatPage)로 읽는다
  saveRoomChatLog: P('open_on_pc', '~s'),
  saveStaffLog: P('open_on_pc', 's'),
  saveChatReservation: R('o'),
  chatReservationAction: R('s s'),
  timeline: R('n n?'),
  approvalHistory: R('s o?'),
  approvalHistoryAll: R('o?'),
  approvalTodayCounts: R(),
  staffActivity: R('s'),
  dailyReport: R('n'),
  nearestRecordDay: R('n s?'),
  payslip: R('s'),
  updateSettings: S('o'),
  // 비서: 말 보내기·카드 실행(대표가 [실행]을 누른 것)·취소·지우기 — 휴대폰에서도 같은 화면
  secretaryAsk: R('s a? s? s?', [1]),
  secretaryCancelQueued: R('n'),
  secretaryCancelAsk: R('n'),
  secretaryStop: R(),
  secretaryMergeQueued: R(),
  secretaryResume: R('n'),
  secretaryRun: R('s o?'),
  secretaryCancel: R('s'),
  secretaryClear: R(),
  secretaryOpened: R(),
  secretaryCardHistory: R('o?'),
}

// ── 객체 인자: 메서드별 허용 필드 ─────────────────────────

/** args[I]의 객체 타입 (선택 자리면 undefined를 뺀다) */
type ObjectArg<M extends OfficeMethod, I extends number> = NonNullable<Parameters<OfficeApi[M]>[I]>
/** 그 자리 타입의 필드를 빠짐없이·더하지 않고 적게 한다 (OfficeApi 타입이 바뀌면 tsc가 알려 준다) */
const fieldsOf = <M extends OfficeMethod, I extends number>(_method: M, _index: I, fields: Record<keyof ObjectArg<M, I>, true>) => Object.keys(fields)
/** 원격에서 일부러 뺀 필드(excluded)를 적은 목록 — 뺀 이름을 코드에 남겨 두고, 나머지는 빠짐없이 적게 한다 */
const fieldsExcept = <M extends OfficeMethod, I extends number, X extends keyof ObjectArg<M, I>>(_method: M, _index: I, _excluded: readonly X[], fields: Record<Exclude<keyof ObjectArg<M, I>, X>, true>) => Object.keys(fields)

/**
 * 객체를 받는 자리마다 남길 필드 (폰이 보낸 나머지 필드는 버린다 — 병합 메서드에 id·첨부 path 같은 필드가 끼어들지 않게).
 * 한 단계(맨 위 필드)만 고른다. answerQuestion(질문 → 답 표)은 키가 질문이라 고르지 않는다
 */
export const V2_FIELDS: Partial<Record<OfficeMethod, Record<number, string[]>>> = {
  // owned·today·founded·works·best는 메인이 가진 값만 쓴다
  saveOffice3d: { 0: ['v', 'items', 'base', 'rooms', 'surfaces', 'land', 'grades', 'names', 'policy', 'sites', 'tastes', 'prints'] },
  draftTeam: { 0: fieldsOf('draftTeam', 0, { request: true, draft: true, change: true }) },
  draftProject: { 0: fieldsOf('draftProject', 0, { request: true, draft: true, change: true }) },
  draftCompany: { 0: fieldsOf('draftCompany', 0, { request: true, draft: true, change: true }) },
  // 종류마다 필드가 달라 직접 적는다
  replyWord: { 1: ['kind', 'text'] },
  draftGuide: { 0: fieldsOf('draftGuide', 0, { role: true, guide: true, request: true }) },
  startGoal: { 0: fieldsOf('startGoal', 0, { key: true, what: true, who: true, steps: true, staffId: true, plan: true }) },
  // 더하기와 빼기의 필드가 달라 직접 적는다
  editGoalStep: { 1: ['add', 'remove'] },
  editOffice3dNews: { 0: ['read', 'spots', 'photo'] },
  // 원격은 작업 폴더·승인 방식을 정하지 못한다 (restrict가 기본 폴더와 'ask'로 채운다)
  hire: { 0: fieldsExcept('hire', 0, ['cwd', 'approvalMode'], { name: true, role: true, avatar: true, model: true, provider: true, systemPrompt: true, teamId: true, labIds: true, memory: true, effort: true }) },
  startQuickChat: { 0: fieldsExcept('startQuickChat', 0, ['cwd', 'approvalMode'], { provider: true, model: true }) },
  updateStaff: { 1: fieldsExcept('updateStaff', 1, ['cwd'], { teamId: true, name: true, role: true, model: true, avatar: true, systemPrompt: true, memory: true, effort: true, fast: true }) },
  // 메모: 화면이 보낸 필드만 (줄 목록은 main/memo.ts가 한 번 더 검사한다)
  memoSave: { 0: fieldsOf('memoSave', 0, { id: true, title: true, lines: true, baseVersion: true, deviceId: true, deviceKind: true }) },
  memoClaim: { 0: fieldsOf('memoClaim', 0, { noteId: true, takeOver: true, deviceId: true, deviceKind: true }) },
  memoRelease: { 1: fieldsOf('memoRelease', 1, { deviceId: true, deviceKind: true }) },
  memoAssign: { 0: fieldsOf('memoAssign', 0, { noteId: true, lineIds: true, staffId: true, room: true, mode: true, title: true, baseVersion: true, detail: true }) },
  memoSendEdit: { 0: fieldsOf('memoSendEdit', 0, { noteId: true, linkIds: true }) },
  updateTeam: { 1: fieldsOf('updateTeam', 1, { name: true, color: true, leadId: true, floor: true, description: true }) },
  approvalHistory: { 1: fieldsOf('approvalHistory', 1, { beforeId: true, limit: true, filter: true, query: true }) },
  chatPage: { 1: fieldsOf('chatPage', 1, { beforeId: true, limit: true, media: true }) },
  sendChat: { 5: fieldsOf('sendChat', 5, { kind: true, taskId: true, inThread: true }) },
  previewChatTarget: { 2: fieldsOf('previewChatTarget', 2, { replyTo: true }) },
  taskThread: { 1: fieldsOf('taskThread', 1, { beforeId: true, limit: true }) },
  secretaryCardHistory: { 0: fieldsOf('secretaryCardHistory', 0, { beforeId: true, limit: true }) },
  approvalHistoryAll: { 0: fieldsOf('approvalHistoryAll', 0, { beforeId: true, limit: true, filter: true, query: true }) },
  // 랩 작업 폴더는 직원 작업 폴더처럼 PC에서만 (restrict가 새 랩은 폴더 없음으로 채운다)
  createLab: { 0: fieldsExcept('createLab', 0, ['cwd'], { name: true, color: true, goal: true, leadId: true, memberIds: true, manuals: true }) },
  updateLab: { 1: fieldsExcept('updateLab', 1, ['cwd'], { name: true, color: true, goal: true, leadId: true, memberIds: true, manuals: true }) },
  createChatGroup: { 0: fieldsOf('createChatGroup', 0, { name: true, color: true, teamIds: true, labIds: true, leadTeamId: true }) },
  setRefDocs: { 0: fieldsOf('setRefDocs', 0, { kind: true, id: true }) },
  recruitExternal: { 1: fieldsExcept('recruitExternal', 1, ['approvalMode'], { role: true, model: true, teamId: true }) },
  // 원격은 MCP·스킬·예산·도우미 쓰기만 — Bash 같은 허용·금지 도구와 셸 네트워크 허용은 PC에서만
  setEquipment: { 1: fieldsExcept('setEquipment', 1, ['allowedTools', 'disallowedTools', 'shellNetwork', 'browserAuto'], { mcpServers: true, skills: true, monthlyBudgetUsd: true, lightModelOff: true, helpers: true }) },
  saveManual: { 0: fieldsOf('saveManual', 0, { name: true, autoName: true, title: true, description: true, kind: true, scope: true, projectDir: true, body: true, steps: true }) },
  startRun: { 0: fieldsOf('startRun', 0, { manualName: true, scope: true, input: true, attachments: true, taskId: true, replyTo: true }) },
  instruct: { 3: fieldsOf('instruct', 3, { isAutonomous: true, replyTo: true }) },
  cancelSent: { 1: fieldsOf('cancelSent', 1, { chatId: true, logId: true }) },
  interrupt: { 3: fieldsOf('interrupt', 3, { replyTo: true }) },
  // 자율 진행 켜기도 휴대폰에서 (위험 작업은 자율 진행이어도 건너뛰고, 켜면 PC에 알린다)
  createTask: { 0: fieldsOf('createTask', 0, { title: true, detail: true, teamId: true, labId: true, attachments: true, isAutonomous: true, assigneeId: true, parentId: true, start: true, doneWhen: true, pace: true }) },
  deleteTasks: { 0: fieldsOf('deleteTasks', 0, { olderThanDays: true, teamId: true, labId: true }) },
  moveStaff: { 1: fieldsOf('moveStaff', 1, { teamId: true, joinLabIds: true, leaveLabIds: true }) },
  // isAutonomous 켜기·끄기 모두 (켜면 office가 PC에 알린다)
  updateTask: { 1: fieldsOf('updateTask', 1, { title: true, detail: true, status: true, teamId: true, labId: true, assigneeId: true, isAutonomous: true }) },
  // 완전 자율 단계는 PC에서만
  saveKnowledge: { 0: fieldsOf('saveKnowledge', 0, { id: true, kind: true, title: true, body: true, tags: true, docPath: true }) },
  startMeeting: { 0: fieldsOf('startMeeting', 0, { topic: true, participantIds: true, rounds: true }) },
  // 고르기는 종류마다 필드가 달라(artifact만 format) 공통 키로 고를 수 없어 직접 적는다
  resolveMeetingOutcome: { 1: ['kind', 'format'] },
  // 진행 입력은 종류마다 필드가 달라(view는 화면 이름만 더) 공통 키로 고를 수 없어 직접 적는다
  tutorialAct: { 0: ['type', 'view'] },
  saveSchedule: { 0: fieldsOf('saveSchedule', 0, { id: true, staffId: true, label: true, time: true, weekdays: true, instruction: true, enabled: true }) },
  // 첨부는 휴대폰에서 받지 않는다 (경로를 믿을 수 없다)
  // 첨부는 휴대폰에서 받지 않는다 (경로를 믿을 수 없다)
  saveChatReservation: { 0: fieldsExcept('saveChatReservation', 0, ['attachments'], { id: true, kind: true, text: true, room: true, at: true, time: true, weekdays: true, enabled: true, taskTarget: true }) },
  secretaryRun: { 1: fieldsOf('secretaryRun', 1, { fromStep: true, edits: true, revised: true, excluded: true, undo: true }) },
  updateSettings: {
    // 막는 목록은 REMOTE_BLOCKED_SETTINGS 한 곳 — 비서 카드 실행도 같은 목록으로 막는다 (secretaryCore)
    // 화면 캡처 허용·공용 브라우저 로그인은 PC에서만 (폰에서 대표 화면 캡처 권한을 켜지 못하게). 바탕화면 비서·로그인 시 자동 실행·메뉴 막대도 PC에서만 (화면 모드는 폰에서도 바꾼다 — 모르는 값은 restrictRemoteArgs가 버린다. 옛 색 테마 uiTheme은 허용 필드가 아니라 조용히 빠진다)
    // 기본 작업 폴더도 PC에서만 (원격에서 바꾸면 새 고용·지시의 작업 폴더 제한이 우회된다). 효과 없는 옛 설정(RETIRED_SETTINGS)은 받지 않는다
    0: fieldsExcept('updateSettings', 0, [...REMOTE_BLOCKED_SETTINGS, ...RETIRED_SETTINGS], { monthlyBudgetUsd: true, tokenBudget: true, dayNight: true, uiMode: true, uiSkin: true, isSecretaryBriefOn: true, isSecretaryCareOn: true, isStaffTalkOn: true, workHours: true, layout: true, isOnboarded: true, seenHints: true, isHintsOff: true, isWorkMode: true, isFullAccessNoticeSeen: true, isProviderBannerSeen: true, internalAi: true, language: true, demoDay: true, isSecretaryWebOn: true, tokenSaverMode: true, reportStyle: true, quickApproval: true }),
  },
}

/** 객체 자리에서 허용 필드만 남긴다 (없는 필드는 만들지 않는다) */
export function pickFields(method: OfficeMethod, args: unknown[]): unknown[] {
  const table = V2_FIELDS[method]
  if (!table) return args
  return args.map((v, i) => {
    const allowed = table[i]
    if (!allowed || !isPlainObject(v)) return v
    return Object.fromEntries(allowed.filter((k) => Object.hasOwn(v, k)).map((k) => [k, v[k]]))
  })
}

/** 결과가 "이미 처리됐는지" 알려 주는 결정 호출 — false면 409 already_decided (v1과 같은 판정) */
const DECISION_METHODS = new Set<OfficeMethod>(['decide', 'requestRevision', 'answerQuestion', 'reviewPlan'])

// ── 인자 검사 ────────────────────────────────────────────

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function matches(kind: string, v: unknown) {
  switch (kind) {
    case 's':
      return typeof v === 'string'
    case 'n':
      return typeof v === 'number' && Number.isFinite(v)
    case 'b':
      return typeof v === 'boolean'
    case 'o':
      return isPlainObject(v)
    case 'a':
      return Array.isArray(v)
    case 'S':
      return Array.isArray(v) && v.every((x) => typeof x === 'string')
    default:
      return true
  }
}

/** 인자 개수·자리별 타입 검사. 틀린 자리(예: "args[1]")를 돌려주고, 맞으면 null. 선택 자리는 생략·null 가능, 남는 인자는 거절 */
export function checkArgs(spec: string, args: unknown[]): string | null {
  const slots = spec ? spec.split(' ') : []
  if (args.length > slots.length) return `args[${slots.length}]`
  for (const [i, slot] of slots.entries()) {
    const isOptional = slot.endsWith('?')
    const isNullable = slot.startsWith('~')
    const kind = slot.replace(/[?~]/g, '')
    const v = args[i]
    if (v === undefined || v === null) {
      if (isOptional || (isNullable && v === null)) continue
      return `args[${i}]`
    }
    if (!matches(kind, v)) return `args[${i}]`
  }
  return null
}

// ── 첨부: id만 믿는다 ────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** 저장소에서 id로 첨부를 찾는다 (없으면 null) — 이름·mime·크기·경로는 저장소 값을 쓴다 */
export type AttachmentLookup = (id: string) => Attachment | null

/**
 * 인자 안의 첨부를 저장소 값으로 바꾼다. 폰이 보낸 path·name·mime·size는 버리고 id만 쓴다.
 * id가 UUID가 아니거나 저장소에 없으면 그 자리("args[2]")를 돌려준다
 */
export function resolveAttachments(args: unknown[], spec: MethodSpec, lookup: AttachmentLookup): { args: unknown[] } | { bad: string } {
  const out = [...args]
  for (const where of spec.attach ?? []) {
    const [indexText, field] = String(where).split('.')
    const index = Number(indexText)
    const holder = field ? out[index] : null
    const list = field ? (isPlainObject(holder) ? holder[field] : undefined) : out[index]
    if (list === undefined || list === null) continue
    if (!Array.isArray(list)) return { bad: `args[${index}]` }
    const resolved: Attachment[] = []
    for (const item of list) {
      const id = isPlainObject(item) ? item.id : undefined
      const found = typeof id === 'string' && UUID.test(id) ? lookup(id) : null
      if (!found) return { bad: `args[${index}]` }
      resolved.push(found)
    }
    if (field) out[index] = { ...(holder as Record<string, unknown>), [field]: resolved }
    else out[index] = resolved
  }
  return { args: out }
}

// ── 응답에서 첨부 경로 빼기 ───────────────────────────────

const isAttachment = (o: Record<string, unknown>) => typeof o.id === 'string' && typeof o.name === 'string' && typeof o.mime === 'string' && typeof o.size === 'number' && 'path' in o

/** 값 전체를 돌며 Attachment 모양의 객체에서 path(PC의 절대 경로)를, 어느 객체에서든 Tailscale 계정·기기(TS_PRIVATE_KEYS)를 뺀다. 매뉴얼 path 같은 다른 path는 그대로 */
export function stripAttachmentPaths<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => stripAttachmentPaths(v)) as T
  if (!isPlainObject(value)) return value
  const out: Record<string, unknown> = {}
  const drop = isAttachment(value)
  // Tailscale 계정·기기 이름은 이 PC 화면에서만 쓴다 — 휴대폰·다른 PC로 나가는 모든 응답·이벤트에서 뺀다
  for (const [k, v] of Object.entries(value)) if (!(drop && k === 'path') && !TS_PRIVATE_KEYS.includes(k)) out[k] = stripAttachmentPaths(v)
  return out as T
}

// ── 같은 요청 다시 보내기 (Idempotency-Key) ──────────────

type Stored = { hash: string; at: number; response: RemoteResponse | null; isDone: boolean }

/** (토큰, 키)마다 10분 동안 한 번만 처리하고, 두 번째부터는 저장한 응답을 돌려준다 */
export class IdempotencyStore {
  private items = new Map<string, Stored>()

  private sweep(now: number) {
    for (const [k, v] of this.items) if (now - v.at > IDEMPOTENCY_TTL_MS) this.items.delete(k)
    while (this.items.size >= IDEMPOTENCY_KEYS_MAX) this.items.delete(this.items.keys().next().value!)
  }

  /** 새 요청이면 'new'(자리를 잡는다), 처리 중이면 'in_progress', 끝났으면 저장한 응답(못 저장했으면 'duplicate'), 다른 본문이면 'mismatch' */
  begin(key: string, bodyHash: string, now: number): 'new' | 'in_progress' | 'duplicate' | 'mismatch' | RemoteResponse {
    const found = this.items.get(key)
    if (found && now - found.at <= IDEMPOTENCY_TTL_MS) {
      if (found.hash !== bodyHash) return 'mismatch'
      if (!found.isDone) return 'in_progress'
      return found.response ?? 'duplicate'
    }
    this.sweep(now)
    this.items.set(key, { hash: bodyHash, at: now, response: null, isDone: false })
    return 'new'
  }

  finish(key: string, response: RemoteResponse, size: number) {
    const found = this.items.get(key)
    if (found) this.items.set(key, { ...found, isDone: true, response: size <= IDEMPOTENCY_STORE_MAX ? response : null })
  }

  /** 처리 전에 거절된 요청은 자리를 비운다 (같은 키로 다시 보낼 수 있게) */
  cancel(key: string) {
    this.items.delete(key)
  }
}

// ── 오류 응답 ────────────────────────────────────────────

const V2_MESSAGE: Record<string, string> = {
  invalid_request: '요청 내용을 확인해 주세요',
  invalid_args: '요청 내용이 맞지 않아요',
  confirm_required: '이 휴대폰의 연결이 끊어져요. 확인한 뒤 다시 보내 주세요',
  use_upload: '파일은 올리기 경로로 보내 주세요',
  invalid_attachment: '첨부를 다시 올려 주세요',
  unknown_method: '없는 기능이에요. 앱이나 PC를 업데이트해 주세요',
  already_decided: '이미 처리됐어요',
  in_progress: '아직 처리 중이에요',
  duplicate_call: '이미 처리한 요청이에요',
  response_too_large: '결과가 너무 커요. 범위를 좁혀 주세요',
  pc_only: 'PC에서 해 주세요',
  blocked: '그 자리에는 놓을 수 없어요',
  rate_limited: '요청이 너무 잦아요. 잠시 뒤에 다시 시도하세요',
  call_failed: 'PC에서 처리하지 못했어요',
  call_timeout: 'PC에서 오래 걸리고 있어요. 결과는 화면이 새로 고쳐질 때 보여요',
  payload_too_large: '보낼 내용이 너무 커요',
  unsupported_media_type: '지원하지 않는 형식이에요',
  length_required: '파일 크기를 알 수 없어요',
  file_not_found: '파일을 찾을 수 없어요',
  not_found: '없는 기능이에요',
  method_not_allowed: '지원하지 않는 방식이에요',
  pair_failed: '짝짓기 코드가 맞지 않아요',
  pair_closed: '연결 코드가 꺼져 있어요. PC에서 코드를 켜고 새 코드를 확인해 주세요',
  scope_denied: '이 연결로는 할 수 없는 일이에요',
  job_not_found: '그 일을 찾을 수 없어요',
  peer_feature_removed: '다른 PC 직원에게 일 맡기기는 없어진 기능이에요. 두 PC 모두 AI Office를 업데이트해 주세요',
}

const V2_STATUS: Record<string, number> = {
  invalid_request: 400,
  invalid_args: 400,
  confirm_required: 400,
  use_upload: 400,
  invalid_attachment: 400,
  unknown_method: 404,
  file_not_found: 404,
  not_found: 404,
  method_not_allowed: 405,
  pair_failed: 401,
  pair_closed: 410,
  scope_denied: 403,
  job_not_found: 404,
  peer_feature_removed: 410,
  already_decided: 409,
  in_progress: 409,
  duplicate_call: 409,
  length_required: 411,
  payload_too_large: 413,
  response_too_large: 413,
  unsupported_media_type: 415,
  pc_only: 422,
  blocked: 422,
  rate_limited: 429,
  call_failed: 500,
  call_timeout: 504,
}

export function v2Fail(code: keyof typeof V2_STATUS & string, extra: { method?: string; message?: string; alternative?: PcOnlyAlternative; retryAfterSec?: number; allow?: string; reason?: string } = {}): RemoteResponse {
  const headers: Record<string, string> = {}
  if (extra.retryAfterSec !== undefined) headers['Retry-After'] = String(extra.retryAfterSec)
  if (extra.allow) headers.Allow = extra.allow
  const body: Record<string, unknown> = { protocolVersion: V2_PROTOCOL_VERSION, error: code, message: extra.message ?? V2_MESSAGE[code] ?? '' }
  if (extra.method) body.method = extra.method
  if (extra.alternative) body.alternative = extra.alternative
  if (extra.reason) body.reason = extra.reason
  if (extra.retryAfterSec !== undefined) body.retryAfterSec = extra.retryAfterSec
  return { status: V2_STATUS[code] ?? 500, headers, body }
}

/** PC 화면이 보이던 오류 문장을 첫 줄만, 경로·토큰처럼 보이는 낱말은 가려서 (스택·절대 경로는 보내지 않는다) */
export function safeErrorMessage(e: unknown) {
  const first = String(e instanceof Error ? e.message : e).split('\n')[0]
  return first
    .replace(/(?:[A-Za-z]:)?[\\/][^\s'"]*/g, '…')
    .replace(/[A-Za-z0-9_-]{32,}/g, '…')
    .slice(0, MESSAGE_MAX)
}

// ── 처리 ────────────────────────────────────────────────

export interface V2CallDeps {
  /** PC 화면과 같은 처리 함수 표 (officeHandlers) */
  call(method: OfficeMethod, args: unknown[]): unknown
  attachment: AttachmentLookup
  /** S 분류(PC 파일·명령에 영향) 호출의 인자를 원격용으로 제한한다 (없으면 그대로) */
  restrict?(method: OfficeMethod, args: unknown[]): unknown[]
  /** 매뉴얼 경로 검사용: 지금 있는 매뉴얼의 path 목록 */
  manualPaths(): Promise<string[]>
  /** 원격 설정: 지금 포트 (포트를 바꾸는 setRemoteEnabled인지 판단) */
  currentPort(): number
  now: number
  timeoutMs?: number
}

export interface V2CallResult {
  response: RemoteResponse
  /** 응답을 보낸 뒤에 할 일 (연결이 끊기는 설정 변경은 응답이 폰에 닿은 다음에) */
  after?: () => unknown
}

const ok = (result: unknown, now: number): RemoteResponse => ({ status: 200, headers: {}, body: { protocolVersion: V2_PROTOCOL_VERSION, serverTime: now, ok: true, result: result === undefined ? null : result } })

/** 포트를 바꾸기 전 알릴 말 (PC 화면의 확인 창과 같은 내용) — 바꾼 포트는 저장되어 앱을 다시 켜도 그대로다 */
export const PORT_CHANGE_NOTICE = '포트를 바꾸면 연결된 휴대폰이 끊기고, 새 QR을 다시 찍어야 해요. 바꾼 포트는 앱을 다시 켜도 그대로예요. 공유기에서 직접 포트포워딩했다면 공유기 설정도 바꿔야 해요.'

const isPortChange = (method: OfficeMethod, args: unknown[], currentPort: number) => {
  const [isEnabled, port] = args as [boolean, number | undefined | null]
  return method === 'setRemoteEnabled' && isEnabled && port !== undefined && port !== null && port !== currentPort
}

/** 연결이 끊기는 호출인지 (규격 4-4절): QR 다시 만들기는 항상, 원격 설정은 끄기·포트 바꾸기만 */
function needsConfirm(method: OfficeMethod, args: unknown[], currentPort: number) {
  if (method === 'regenerateRemoteQr') return true
  if (method !== 'setRemoteEnabled') return false
  const [isEnabled, port] = args as [boolean, number | undefined | null]
  return !isEnabled || (port !== undefined && port !== null && port !== currentPort)
}

/** /v2/call 본문을 검사하고 메서드를 부른다 (인증·잠금·속도 제한은 앞에서 끝났다) */
export async function handleV2Call(body: unknown, deps: V2CallDeps): Promise<V2CallResult> {
  if (!isPlainObject(body) || typeof body.method !== 'string') return { response: v2Fail('invalid_request') }
  const method = body.method
  if (!Object.hasOwn(V2_METHODS, method)) return { response: v2Fail('unknown_method') }
  const name = method as OfficeMethod
  const spec = V2_METHODS[name]
  const rawArgs = body.args === undefined ? [] : body.args
  if (!Array.isArray(rawArgs)) return { response: v2Fail('invalid_args', { method, message: 'args는 배열이어야 해요' }) }
  if (body.confirm !== undefined && typeof body.confirm !== 'boolean') return { response: v2Fail('invalid_request', { method }) }

  if (spec.cls === 'P') return { response: v2Fail('pc_only', { method, alternative: spec.alternative, message: '휴대폰에서는 할 수 없어요. PC에서 해 주세요' }) }
  if (spec.cls === 'U') return { response: v2Fail('use_upload', { method }) }
  const bad = checkArgs(spec.args, rawArgs)
  if (bad) return { response: v2Fail('invalid_args', { method, message: `${bad}의 값이 맞지 않아요` }) }
  // 객체 인자는 메서드별 허용 필드만 (첨부는 그다음 id로 저장소 값으로 바꾼다)
  const resolved = resolveAttachments(pickFields(name, rawArgs), spec, deps.attachment)
  if ('bad' in resolved) return { response: v2Fail('invalid_attachment', { method, message: `${resolved.bad}의 첨부를 다시 올려 주세요` }) }
  const args = spec.cls === 'S' && deps.restrict ? deps.restrict(name, resolved.args) : resolved.args

  // 매뉴얼은 지금 있는 매뉴얼의 경로만 (폰이 아무 파일 경로나 지우거나 덮어쓰지 못하게)
  if (name === 'deleteManual' || (name === 'saveManual' && typeof args[1] === 'string')) {
    const target = name === 'deleteManual' ? args[0] : args[1]
    if (!(await deps.manualPaths()).includes(target as string)) return { response: v2Fail('invalid_args', { method, message: `args[${name === 'deleteManual' ? 0 : 1}]의 매뉴얼을 찾을 수 없어요` }) }
  }

  if (spec.cls === 'C' && needsConfirm(name, args, deps.currentPort())) {
    if (body.confirm !== true) return { response: v2Fail('confirm_required', { method, ...(isPortChange(name, args, deps.currentPort()) ? { message: PORT_CHANGE_NOTICE } : {}) }) }
    // 응답을 먼저 보낸 뒤 바꾼다 (이 폰에 응답이 닿도록). 결과는 지금 상태
    const status = await deps.call('remoteStatus', [])
    return { response: ok(stripAttachmentPaths(status), deps.now), after: () => deps.call(name, args) }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), deps.timeoutMs ?? V2_CALL_TIMEOUT_MS)
    timer.unref?.()
  })
  try {
    const result = await Promise.race([Promise.resolve(deps.call(name, args)), timeout])
    if (result === 'timeout') return { response: v2Fail('call_timeout', { method }) }
    if (DECISION_METHODS.has(name) && result === false) return { response: v2Fail('already_decided', { method }) }
    // decide·answerQuestion·reviewPlan은 Office가 처리 여부(boolean)를 돌려준다 — PC 화면처럼 결과는 비운다
    const out = DECISION_METHODS.has(name) ? null : stripAttachmentPaths(result)
    return { response: ok(out, deps.now) }
  } catch (e) {
    // 처리 함수가 "입력이 잘못됐다"(InvalidArgsError)를 던지면 500이 아니라 400 invalid_args로
    if (isInvalidArgs(e)) return { response: v2Fail('invalid_args', { method, message: safeErrorMessage(e) || V2_MESSAGE.invalid_args }) }
    // 칸 배치를 놓기 검사가 막으면 422 blocked + 이유 (out_of_bounds·fixed_tile·overlap·not_owned·level_locked·blocks_path, 예전 placeItem은 no_space)
    if (isBlocked(e)) return { response: v2Fail('blocked', { method, reason: e.reason, message: safeErrorMessage(e) || V2_MESSAGE.blocked }) }
    return { response: v2Fail('call_failed', { method, message: safeErrorMessage(e) || V2_MESSAGE.call_failed }) }
  } finally {
    clearTimeout(timer)
  }
}

/** 응답을 보낼 JSON 문자열 (16MB를 넘으면 response_too_large로 바꾼다) */
export function encodeV2Response(r: RemoteResponse, method?: string): { response: RemoteResponse; text: string } {
  const text = JSON.stringify(r.body)
  if (Buffer.byteLength(text) <= V2_RESPONSE_MAX) return { response: r, text }
  const big = v2Fail('response_too_large', method ? { method } : {})
  return { response: big, text: JSON.stringify(big.body) }
}
