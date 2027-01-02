// 워크스페이스(내 PC 여러 대 오가며 보기) — 메인·화면이 함께 쓰는 타입과 순수 함수
// 설계: docs/design-refresh/connect-workspace/impl-design-decision.md (상태 판정 statusOf · 읽기/쓰기 표 · 한도)
// 이 PC 화면이 쓰는 OfficeApi에는 넣지 않는다 — 이 PC용 창 API는 window.officeWorkspaces(workspace:* 채널)

import type { OfficeMethod } from './officeApiShape.ts'

/** 이 PC를 빼고 볼 수 있는 다른 PC 수 (보는 쪽 기준, workspace-defaults.md 3번) */
export const WORKSPACE_MAX = 3
/** 끊긴 뒤 '끊김'으로 보이기까지 (안드로이드와 같은 값, workspace-defaults.md 4번) */
export const WORKSPACE_OFFLINE_GRACE_MS = 8_000
/** 화면 보기를 할 수 있는 상대 PC 프로토콜 (v2). 번호는 휴대폰과 같이 쓰므로 올리지 않고, 화면 보기를 아는지는 hello의 허락 상태(permissions)로 가린다 */
export const WORKSPACE_MIN_PEER_PROTOCOL = 2
export const WORKSPACE_NAME_MAX = 30

/** 연결 PC 색 (이 PC는 기존 primary 보라). 실제 색은 CSS 변수 --ws-<색>이 라이트·다크별로 정한다 */
export const WORKSPACE_COLORS = ['teal', 'orange', 'blue'] as const
export type WorkspaceColor = (typeof WORKSPACE_COLORS)[number]
/** 창 버튼 영역(윈도우 titleBarOverlay)처럼 CSS 밖에서 칠할 때 쓰는 색 — index.css의 --ws-* 와 같은 값 */
export const WORKSPACE_COLOR_HEX: Record<WorkspaceColor, { light: string; dark: string }> = {
  teal: { light: '#0E8C7E', dark: '#3DD6C0' },
  orange: { light: '#C8571F', dark: '#FF9A62' },
  blue: { light: '#2F6FD0', dark: '#6FA8FF' },
}

/** 보는 쪽 기기에 저장하는 연결 PC 한 대. 열쇠·주소는 갖지 않는다 — 기존 짝 목록(peerId)이 단일 출처 */
export interface Workspace {
  id: string
  peerId: string
  name: string
  color: WorkspaceColor
  order: number
  /** 마지막으로 이 PC 화면을 연 시각 (꽉 찼을 때 '가장 오래 안 쓴 PC' 표시) */
  lastUsedAt: number
}

/** 화면 보기 연결의 상태 하나 — 드롭다운 행·창 띠·관리 목록·마법사가 같은 값을 그린다 */
export type WorkspaceStatus =
  | 'connecting'
  | 'ready'
  | 'reconnecting'
  | 'offline'
  | 'grantNone'
  | 'grantPending'
  | 'grantDenied'
  | 'peerOutdated'
  | 'selfOutdated'
  | 'unpaired'
  | 'peerFull'

/** 링크(실시간 연결)의 원래 상태 — PeerClient 상태를 그대로 옮긴다 */
export type WorkspaceLinkState = 'idle' | 'connecting' | 'online' | 'offline'

export interface WorkspaceHello {
  protocol: number
  /** 이 열쇠가 화면 보기 권한을 가졌는지 */
  canView: boolean
  /** none = 아직 이 PC가 허락을 요청하지 않음 (거절된 적 없음) */
  grant: 'granted' | 'pending' | 'denied' | 'none'
}

export interface StatusInput {
  link: WorkspaceLinkState
  /** 마지막으로 online이 아니게 된 시각 (처음 붙는 중이면 시도를 시작한 시각) */
  downSince?: number
  hasBeenOnline: boolean
  /** 연결 직후 받은 hello (없으면 아직 확인 전) */
  hello?: WorkspaceHello | null
  /** 마지막 실패 코드 (PeerClient·짝짓기가 이미 구분한 값) */
  error?: string | null
  now: number
}

/** 다시 짝지어야 하는 실패 (열쇠가 폐기됐거나 인증서가 바뀜) */
const UNPAIRED_ERRORS = new Set(['unauthorized', 'forbidden', 'token_revoked', 'SPKI_MISMATCH', 'http_401', 'http_403'])

/** 화면 보기 상태 판정 — 이 함수 말고 다른 곳에서 상태를 정하지 않는다 */
export function statusOf(input: StatusInput): WorkspaceStatus {
  const { link, hello, error, now } = input
  if (error && UNPAIRED_ERRORS.has(error)) return 'unpaired'
  if (error === 'protocol_unsupported') return 'selfOutdated'
  if (error === 'slots_full') return 'peerFull'
  // 연결은 됐는데 hello에 답이 없다 — '연결하는 중'에 머물지 않고 끊김으로 (다시 시도는 링크가 한다)
  if (error === 'unreachable') return 'offline'
  if (link === 'online') {
    if (!hello) return 'connecting'
    if (hello.protocol < WORKSPACE_MIN_PEER_PROTOCOL || !hello.canView) return 'peerOutdated'
    if (hello.grant === 'none') return 'grantNone'
    if (hello.grant === 'pending') return 'grantPending'
    if (hello.grant === 'denied') return 'grantDenied'
    return 'ready'
  }
  const isGraceOver = input.downSince !== undefined && now - input.downSince >= WORKSPACE_OFFLINE_GRACE_MS
  if (input.hasBeenOnline) return isGraceOver ? 'offline' : 'reconnecting'
  return link === 'offline' && isGraceOver ? 'offline' : 'connecting'
}

/** 창을 만들거나 보여 줄 수 있는 상태 — 확인 전·옛 PC·허락 전에는 창을 열지 않는다 */
export const canOpenWindow = (s: WorkspaceStatus) => s === 'ready' || s === 'reconnecting' || s === 'offline'

/** 다른 PC 창 맨 위 아일랜드의 연결 표시 (52절 A안) — 평소 / 기다리는 중(상태 글: 다시 연결하는 중 등) / 끊김.
 *  connection은 이 창과 그 PC 사이 통로(remote/ui) 상태 — 통로가 닫히면 목록 상태와 상관없이 끊김 */
export type PcLinkView = { kind: 'ready' } | { kind: 'waiting'; status: WorkspaceStatus } | { kind: 'offline' }
export function pcLinkView(status: WorkspaceStatus, connection: 'connecting' | 'open' | 'reconnecting' | 'closed'): PcLinkView {
  if (status === 'offline' || connection === 'closed') return { kind: 'offline' }
  if (status !== 'ready') return { kind: 'waiting', status }
  if (connection === 'reconnecting') return { kind: 'waiting', status: 'reconnecting' }
  return { kind: 'ready' }
}

export type MethodAccess = 'read' | 'write'

/**
 * 원격 창에서 부르는 메서드의 읽기/쓰기 구분. 끊긴 동안·확인 전에는 쓰기를 메인에서 막는다.
 * 키가 OfficeMethod 전부여야 하는 타입이라 OfficeApi에 메서드가 생기면 tsc가 실패한다.
 * 애매하면 write로 둔다(빠뜨려도 막히는 쪽으로 실패). 저쪽 PC에서 무언가를 열거나 AI를 부르는 것도 write
 */
export const METHOD_ACCESS: Record<OfficeMethod, MethodAccess> = {
  snapshot: 'read',
  tutorialStart: 'write',
  tutorialAct: 'write',
  tutorialCleanup: 'write',
  hire: 'write',
  hireMarket: 'write',
  fire: 'write',
  updateStaff: 'write',
  instruct: 'write',
  loadStaffCommands: 'read',
  interrupt: 'write',
  waitingAction: 'write',
  cancelSent: 'write',
  decide: 'write',
  requestRevision: 'write',
  ackScheduleResults: 'write',
  refineInstruction: 'write',
  layoutSave: 'write',
  layoutPreview: 'write',
  layoutApply: 'write',
  layoutUndoInfo: 'read',
  layoutUndo: 'write',
  getRecord: 'read',
  getRecordBefore: 'read',
  listAgentTemplates: 'read',
  pickFolder: 'write',
  pickFiles: 'write',
  missingFiles: 'read',
  taskReReviews: 'read',
  setRefDocs: 'write',
  hooksStatus: 'read',
  setHooksInstalled: 'write',
  setAskHookInstalled: 'write',
  createTeam: 'write',
  draftTeam: 'write',
  draftProject: 'write',
  draftGuide: 'write',
  draftCompany: 'write',
  prepareTalks: 'write',
  talkTold: 'write',
  replyWord: 'write',
  careAct: 'write',
  officeStory: 'read',
  draftStaffChange: 'write',
  updateTeam: 'write',
  deleteTeam: 'write',
  mergeTeams: 'write',
  moveStaff: 'write',
  createTask: 'write',
  updateTask: 'write',
  assignTask: 'write',
  deleteTask: 'write',
  deleteTasks: 'write',
  mergeTasks: 'write',
  boardCleanupPlan: 'read',
  startMeeting: 'write',
  saveSchedule: 'write',
  deleteSchedule: 'write',
  runScheduleNow: 'write',
  scheduleRuns: 'read',
  stopScheduleRun: 'write',
  releasePlanHold: 'write',
  releasePlanHoldItem: 'write',
  chatHistory: 'read',
  sendChat: 'write',
  previewChatTarget: 'read',
  taskThread: 'read',
  taskThreadUnread: 'read',
  reactChat: 'write',
  searchChat: 'read',
  chatAround: 'read',
  findTaskReport: 'read',
  chatPage: 'read',
  // 저장 창은 그 PC 화면에 뜬다 — 저쪽 PC에서 무언가를 여는 것이라 write
  saveRoomChatLog: 'write',
  saveStaffLog: 'write',
  saveChatReservation: 'write',
  chatReservationAction: 'write',
  timeline: 'read',
  approvalHistory: 'read',
  approvalHistoryAll: 'read',
  approvalTodayCounts: 'read',
  staffActivity: 'read',
  dailyReport: 'read',
  nearestRecordDay: 'read',
  payslip: 'read',
  updateSettings: 'write',
  createLab: 'write',
  updateLab: 'write',
  deleteLab: 'write',
  archiveLab: 'write',
  unarchiveLab: 'write',
  createChatGroup: 'write',
  deleteChatGroup: 'write',
  fireExternal: 'write',
  recruitExternal: 'write',
  equipmentCatalog: 'read',
  refreshEquipment: 'write',
  customMcpList: 'read',
  saveCustomMcp: 'write',
  deleteCustomMcp: 'write',
  setEquipment: 'write',
  setTrust: 'write',
  workChanges: 'read',
  suggestCommitMessage: 'write',
  commitChanges: 'write',
  workRevertInfo: 'read',
  revertWork: 'write',
  pushAndCreatePr: 'write',
  claudeStatus: 'read',
  providerStatus: 'read',
  openClaudeLogin: 'write',
  openCodexLogin: 'write',
  resumeInTerminal: 'write',
  changeEngine: 'write',
  startQuickChat: 'write',
  closeQuickChat: 'write',
  deleteQuickChat: 'write',
  quickChatStats: 'read',
  forkExternal: 'write',
  answerMeetingDecision: 'write',
  endMeeting: 'write',
  resolveMeetingOutcome: 'write',
  stopTask: 'write',
  reworkTask: 'write',
  moveTaskRequest: 'write',
  resumePlan: 'write',
  prioritizePlan: 'write',
  quitPlan: 'write',
  quitTask: 'write',
  quitTasks: 'write',
  reopenQuitTasks: 'write',
  reviewPlan: 'write',
  answerQuestion: 'write',
  autoApproveStatus: 'read',
  setAutoFull: 'write',
  autoApproveLog: 'read',
  approveAlways: 'write',
  approvalRules: 'read',
  deleteApprovalRule: 'write',
  knowledgeList: 'read',
  saveKnowledge: 'write',
  deleteKnowledge: 'write',
  galleryList: 'read',
  deleteGalleryEntry: 'write',
  // 메모: 읽기만 끊긴 동안에도 (쓰기·시키기는 '연결되면 할 수 있어요'로 막힌다, 3-11)
  memoList: 'read',
  memoGet: 'read',
  memoSave: 'write',
  memoDelete: 'write',
  memoRestore: 'write',
  memoPurge: 'write',
  memoClaim: 'write',
  memoRelease: 'write',
  memoAssign: 'write',
  memoUnmark: 'write',
  memoSendEdit: 'write',
  runDemoDayNow: 'write',
  demoDayPreview: 'read',
  demoReact: 'write',
  markReportsRead: 'write',
  refreshPlanUsage: 'write',
  ledger: 'read',
  buyItem: 'write',
  saveOffice3d: 'write',
  office3dGift: 'write',
  office3dAlbum: 'read',
  office3dPapers: 'read',
  editOffice3dNews: 'write',
  startGoal: 'write',
  editGoalStep: 'write',
  saveOffice3dPhoto: 'write',
  applySurface: 'write',
  placeItem: 'write',
  moveItem: 'write',
  storeItem: 'write',
  placeGridItem: 'write',
  moveGridItem: 'write',
  setGridItemOn: 'write',
  stowAllGrid: 'write',
  restoreGridItems: 'write',
  moveSeatSet: 'write',
  setGear: 'write',
  missions: 'read',
  claimMission: 'write',
  setTitle: 'write',
  startTasks: 'write',
  saveAttachments: 'write',
  openAttachment: 'write',
  openFoundFile: 'write',
  openKnowledgeDoc: 'write',
  artifactList: 'read',
  artifactVersions: 'read',
  artifactOpen: 'read',
  artifactOpenExternal: 'write',
  artifactReveal: 'write',
  listManuals: 'read',
  stopAllWork: 'write',
  faultCheck: 'read',
  faultRestart: 'write',
  faultReleaseBrowserLock: 'write',
  faultDismiss: 'write',
  faultReportDraft: 'read',
  skillPickZip: 'read',
  skillPrepare: 'write',
  skillGrant: 'write',
  skillApprove: 'write',
  skillCancel: 'write',
  skillImported: 'read',
  skillRemove: 'write',
  skillBuiltinList: 'read',
  skillBuiltinPrepare: 'write',
  serviceList: 'read',
  serviceConnect: 'write',
  serviceCheck: 'read',
  serviceDisconnect: 'write',
  docPreview: 'read',
  docSave: 'read',
  saveManual: 'write',
  deleteManual: 'write',
  draftManual: 'write',
  trainStaff: 'write',
  trainGroups: 'read',
  startRun: 'write',
  reviewRun: 'write',
  stopRun: 'write',
  retryRun: 'write',
  retryFailed: 'write',
  remoteStatus: 'read',
  setRemoteEnabled: 'write',
  regenerateRemoteQr: 'write',
  revokeRemotePhone: 'write',
  // 연결 QR에는 짝짓기 비밀이 들어 있다 — 읽기여도 막는 쪽으로
  remoteQr: 'write',
  setRemoteHost: 'write',
  setRemoteLanOnly: 'write',
  dismissRemoteLanNotice: 'write',
  setRemoteMode: 'write',
  refreshRemoteTailscale: 'write',
  dismissRemoteTsNotice: 'write',
  openTailscaleApp: 'write',
  remoteAutoFixPort: 'write',
  remoteDecideDevice: 'write',
  peerPairStart: 'write',
  peerPairClose: 'write',
  peerSlots: 'read',
  peerRevokeSlot: 'write',
  peerHoldViewAsk: 'write',
  peerDecideView: 'write',
  peerPairConnect: 'write',
  peerList: 'read',
  peerUnpair: 'write',
  peerReconnect: 'write',
  secretaryAsk: 'write',
  secretaryCancelQueued: 'write',
  secretaryCancelAsk: 'write',
  secretaryStop: 'write',
  secretaryMergeQueued: 'write',
  secretaryResume: 'write',
  secretaryRun: 'write',
  secretaryCancel: 'write',
  secretaryClear: 'write',
  secretaryOpened: 'write',
  secretaryCardHistory: 'read',
}

/** 화면이 보낸 이름의 구분 — 표에 없는 이름(옛·새 화면, 잘못된 값)은 write */
export function accessOf(method: string): MethodAccess {
  return Object.hasOwn(METHOD_ACCESS, method) ? METHOD_ACCESS[method as OfficeMethod] : 'write'
}

export type CallGate = { ok: true } | { ok: false; code: 'workspace_offline' | 'workspace_not_ready' }

/**
 * 원격 창 요청을 저쪽 PC로 보내도 되는지 — 메인 브리지가 부른다(권위 있는 막는 곳).
 * ready: 모두 · 붙는 중·다시 붙는 중·끊김: 읽기만 · 그 밖(옛 PC·허락 전·짝 풀림): 모두 막음
 */
export function gateCall(method: string, status: WorkspaceStatus): CallGate {
  if (status === 'ready') return { ok: true }
  if (status === 'connecting' || status === 'reconnecting' || status === 'offline') return accessOf(method) === 'read' ? { ok: true } : { ok: false, code: 'workspace_offline' }
  return { ok: false, code: 'workspace_not_ready' }
}

/** 하나 더 연결할 수 있는지 (이 PC 제외 3대) */
export const canAddWorkspace = (list: readonly Workspace[]) => list.length < WORKSPACE_MAX

/** 꽉 찼을 때 해제 후보로 보여 줄 가장 오래 안 쓴 PC */
export const leastRecentlyUsed = (list: readonly Workspace[]): Workspace | null => (list.length ? list.reduce((a, b) => (b.lastUsedAt < a.lastUsedAt ? b : a)) : null)

/** 새 PC에 줄 색: 아직 안 쓴 색 중 첫 번째 (다 쓰면 첫 색) */
export const nextFreeColor = (list: readonly Workspace[]): WorkspaceColor => WORKSPACE_COLORS.find((c) => !list.some((w) => w.color === c)) ?? WORKSPACE_COLORS[0]

export const isWorkspaceColor = (v: unknown): v is WorkspaceColor => typeof v === 'string' && (WORKSPACE_COLORS as readonly string[]).includes(v)

/** 이름 정리: 앞뒤 공백·줄바꿈 제거, 길이 제한. 비면 기본 이름 */
export const cleanWorkspaceName = (raw: unknown, fallback: string) => {
  const s = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, WORKSPACE_NAME_MAX) : ''
  return s || fallback.slice(0, WORKSPACE_NAME_MAX)
}

/** 화면에 내려 주는 목록 한 줄 (상태·결재 수 포함) */
export interface WorkspaceView extends Workspace {
  status: WorkspaceStatus
  /** 그 PC의 결재 대기 수 (드롭다운 숫자 점) */
  pending: number
}

/** 어느 창이 지금 앞에 있는지: 'self' = 이 PC */
export type WorkspaceTarget = 'self' | string

export interface WorkspacesState {
  list: WorkspaceView[]
  /** 이 창이 보고 있는 대상 (이 PC 창이면 'self') */
  current: WorkspaceTarget
}

export type WorkspaceAddResult = { ok: true; workspace: Workspace } | { ok: false; code: 'full' | 'duplicate' | 'unknown_peer' }

/** 이 PC 창용 API (preload → window.officeWorkspaces). 원격 창에는 list·switchTo·onChange만 있다 */
export interface OfficeWorkspacesApi {
  state(): Promise<WorkspacesState>
  switchTo(target: WorkspaceTarget): Promise<boolean>
  onChange(cb: (state: WorkspacesState) => void): () => void
  add?(input: { peerId: string; name: string; color: WorkspaceColor }): Promise<WorkspaceAddResult>
  update?(id: string, patch: { name?: string; color?: WorkspaceColor }): Promise<boolean>
  /** 저쪽 PC에 화면 보기 허락을 다시 요청 (거절됐거나 대기가 사라졌을 때) */
  requestGrant?(id: string): Promise<boolean>
  remove?(id: string): Promise<boolean>
}
