// main ↔ renderer 공용 타입

import type { TrustId } from './toolPreset'
import type { RefineResult } from './refineInstruction'
import type { TeamDraft, TeamDraftInput } from './teamDraft'
import type { ProjectDraft, ProjectDraftInput } from './projectDraft'
import type { GuideDraftInput, StaffChange } from './staffTalk'
import type { LayoutApplyResult, LayoutPreview, LayoutSaveResult } from './officeLayoutTypes'
import type { ScheduleResultItem } from './scheduleResultQueue'
import type { ApprovalDetail } from './approvalDetail'
import { EMPTY_COMPANY, sanitizeCompany, type CompanyInfo } from './companyInfo.ts'
import type { LedgerRow, MissionsView, ShopState, Zone } from './economy'
import type { Office3dDoc, Photo3d } from './office3d'
import type { Gift3d, GiftResult } from './office3dEvents'
import type { NewsEdit, Paper3d } from './office3dPaper'
import type { StartInput, StartResult, StepEdit } from './office3dStarts'
import type { RoomMediaKind } from './roomMedia'
import type { GridItem, SeatSetPart } from './iso/furniture'
import type { RefDocReject } from './refDocs'
import type { AutoApproveConfig, AutoKind } from './autoApprove'
import type { StaffCommand } from './slashCommands'
import type { CancelSentResult, LiveSteps, SentItem, SentRef, WorkSteps } from './workSteps'
import type { SecretaryAskResult } from './secretaryQueue'
import type { SecretaryResume, SecretaryResumeResult } from './secretaryProgress'
import type { PlanHoldState } from './planHold'
import type { OfficeNotice } from './officeNotice'
import type { SuggestState } from './suggest'
import type { CareAction, DayStory, LifeReply, LifeState } from './officeLife'
import type { CompanyDraft, CompanyDraftInput } from './companyDraft'
import type { ChangeSummary } from './changeSummary'
import type { ChatTargetPreview, TaskThreadPage } from './taskThread'
import type { ApprovalRule, ApprovalRuleDraft } from './approvalRules'
import type { FaultInfo } from './faultTriage'
import type { CheckStep } from '../main/faultDiagnose'
import type { SkillImportSource, PrepareResult, GrantRequest, GrantResult, ApproveRequest, ApproveResult, ImportedSkill } from './skillImport'
import type { ServiceView, ConnectResult, CheckResult as ServiceCheckResult } from '../main/serviceConnect'
import type { PreviewResult as DocPreviewResult } from '../main/docPreview'
import type { KnowledgeEntry, KnowledgeInput } from './knowledge'
import type { MemoAssignInput, MemoAssignResult, MemoChangedEvent, MemoClaimInput, MemoClaimResult, MemoDeviceRef, MemoNote, MemoNoteDetail, MemoNoteSummary, MemoSaveInput, MemoSaveResult, MemoSendEditInput, MemoSendEditResult, MemoUnmarkResult } from './memo'
import type { DemoDayConfig, DemoReaction, DemoStage, GalleryEntry, Praise } from './gallery'
import type { TutorialInput, TutorialScenario, TutorialSnapshot } from './tutorial'
import type { BoardCleanupPlan, DeleteTasksCond } from './boardCleanup'
import type { CustomMcp, CustomMcpInput } from './customMcp'
import type { PackResult } from './staffPack'
import type { PairKind, PairWindowView, PeerSlotView, PeerView, PhoneSlotView } from './peerProtocol'
import { COMPANY_LEVELS, companyLevelOf } from './officeLevel.ts'
import { DEFAULT_CONNECT_GUIDE, sanitizeConnectGuide, type ConnectGuide } from './connectGuide.ts'
import { DEFAULT_UI_MODE, DEFAULT_UI_SKIN, sanitizeUi, type UiMode, type UiSkin } from './uiTheme.ts'
import { initialSeenHints } from './firstHints.ts'
import type { I18nArg, I18nText, LangSetting } from './i18n/index.ts'

export type StaffKind = 'hired' | 'external'
/** netWait: 인터넷이 끊겨 하던 일을 보관해 두고 연결을 기다리는 중 (연결되면 이어 간다) */
export type StaffStatus = 'idle' | 'working' | 'waiting' | 'offline' | 'error' | 'netWait'

/** 대화방에서 일하는 직원에게 보낼 때: wait = 끝나면 보내기(대기 메시지) · now = 지금 끼어들기 */
export type ChatSendMode = 'wait' | 'now'

/** 보내기 전에 묻는 '받는 업무' 결과 (화면은 이 값을 그대로 보여 주고 그대로 보낸다) */
export type { ChatTargetPreview, ChatTargetCandidate, ChatTargetSource, TaskThreadPage } from './taskThread'
export type ChatReservationAction = 'send' | 'cancel' | 'skip' | 'pause' | 'resume'
/** 직원·내부 AI를 돌리는 공급자 (고용 후 변경 불가) */
export type AiProvider = 'claude' | 'codex'
/** 앱 내부 AI(비서·요약)가 쓸 공급자 — auto는 쓸 수 있는 쪽 (둘 다면 Claude) */
export type InternalAi = 'auto' | 'claude' | 'codex'
/** Claude 모델 별칭 */
export type ClaudeModel = 'default' | 'fable' | 'opus' | 'sonnet' | 'haiku'
/** 직원 모델: Claude는 별칭, Codex는 'default' 또는 model/list의 모델 id */
export type ModelChoice = ClaudeModel | (string & {})
export type ApprovalMode = 'ask' | 'acceptEdits'
/**
 * 새로 뽑는 직원(고용·외부 직원 정식 채용)의 기본 결재 방식 — PC는 '파일 수정만 자동'(위험 경로 쓰기는 훅이 결재로 돌린다),
 * 휴대폰은 자동 승인이 PC 전용이라 '모두 결재'. 외부 연동 직원·팩·체험 직원·기존 직원 저장값은 이 값을 쓰지 않는다
 */
/** 직원이 내 화면을 찍으려 할 때: 물어보기·알아서·못 찍게 (모든 직원에게 똑같이) */
export const STAFF_CAPTURES = ['ask', 'auto', 'never'] as const
export type StaffCapture = (typeof STAFF_CAPTURES)[number]

export const newStaffApprovalMode = (isMobile: boolean): ApprovalMode => (isMobile ? 'ask' : 'acceptEdits')
/** 대화 기억 길이: 대화가 얼마나 길어지면 새 대화로 넘길지 (짧게·보통·길게·최대=넘기지 않음) */
export type MemoryLength = 'short' | 'normal' | 'long' | 'full'
/** 직원이 쓰고 있는 답 글 (text가 비면 다 썼거나 멈춤) */
export interface StaffDraft {
  staffId: string
  text: string
}
/** 생각 깊이(추론 강도): 'default'면 엔진·모델 기본값. Claude·Codex가 함께 받는 단계만 쓴다 */
export const EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type EffortLevel = (typeof EFFORT_LEVELS)[number]
export type EffortChoice = 'default' | EffortLevel

/** 자동결재·자율 진행 중에도 결재함에서 대표를 기다리는 이유 (결재 카드 문구는 이 값으로 고른다) */
export type ApprovalWaitReason =
  | 'risky' // 삭제·푸시·외부 전송 등 위험 명령
  | 'command' // 스크립트 실행·목록에 없는 명령
  | 'danger-path' // 셸 설정·CI·.claude 등 실행 위험 경로 쓰기
  | 'capture' // 화면 캡처
  | 'browser' // 브라우저 조작
  | 'computer' // 컴퓨터 조작
  | 'mcp' // 쓰기·전송 가능성이 있는 외부 도구
  | 'url' // 값이 붙은 주소 요청
  | 'question' // 비서가 답하지 못한 직원의 질문
  | 'written-file' // 방금 고친 파일을 실행하는 명령
  | 'build-script' // 방금 바꾼 package.json 스크립트·Makefile 타깃을 실행하는 명령

/** 결재 카드 추정 줄의 동작 낱말 (위험한 것부터: shared/approvalGuess.ts VERB_ORDER) */
export type EffectVerb = 'read' | 'create' | 'modify' | 'delete' | 'send' | 'fetch' | 'install' | 'run' | 'system'

/**
 * 결재 카드의 영향 표 (shared/approvalImpact.ts) — 파일·밖으로 보냄·돈. 앱이 확실히 모르면 'unknown'으로 두고 단언하지 않는다.
 * files: 'none' 읽기만 · 'change' 만들기/고치기 · 'delete' 지움 (설치·실행처럼 무엇을 바꿀지 모르면 'unknown')
 * external: 'none' 이 PC 안에서만 · 'fetch' 받아오기만 · 'send' 밖으로 보냄
 * money: 'none'은 이 PC 안에서 끝나는 일만 (AI 사용량은 따로 셈) — 그 밖은 'unknown'
 */
export interface ApprovalImpact {
  files: 'none' | 'change' | 'delete' | 'unknown'
  external: 'none' | 'fetch' | 'send' | 'unknown'
  money: 'none' | 'unknown'
}

/** AI 추정 = 글자에서 찾은 낱말 ∪ AI 낱말. unsure면 무엇을 바꾸는지 확인하지 못한 것 */
export interface EffectGuess {
  verbs: EffectVerb[]
  target?: string
  unsure?: true
}

export interface Approval {
  id: string
  staffId: string
  toolName: string
  summary: string
  /** summary를 화면 언어로 다시 만들 키+인자 (컴퓨터 조작 등). 없으면(예전 결재·원문 그대로인 요약) summary를 보인다 */
  summaryI18n?: I18nArg
  /** 카드 제목에 보일 효과 한 문장 (shared/approvalEffect.ts). 없으면(풀 수 없는 명령·질문·예전 결재) 원문만 보인다. 허용 규칙 매칭에는 쓰지 않는다 */
  effectI18n?: I18nText
  /** 브라우저로 입력할 글 전문 (비밀은 가림, shared/approvalEffectUi.ts sendTextOf) — summary는 앞부분만이라 카드에는 이걸 보인다. 표시용이고 허용 판정에는 쓰지 않는다 */
  sendText?: string
  /** 메일 같은 서비스 도구의 받는 사람·제목·본문·첨부 정리본 (shared/approvalDetail.ts) — 표시용, 비밀은 가림. 읽지 못하면 status 'unknown' */
  detail?: ApprovalDetail
  /** 규칙으로 못 푼 셸 명령의 AI 추정 (shared/approvalAiGuess.ts) — 도착하면 채운다. 결재함·직원 패널 카드에만 보이고 허용 판정에는 쓰지 않는다 */
  effectGuess?: EffectGuess
  /** 영향 표 (파일·밖으로 보냄·돈) — 결재가 올라올 때 계산, AI 추정이 오면 다시 계산. 질문·예전 결재엔 없음 */
  impact?: ApprovalImpact
  createdAt: number
  /** 직원의 질문(AskUserQuestion)이면 질문 목록 — 승인·반려 대신 답을 고른다 */
  questions?: StaffQuestion[]
  /** "앞으로 항상 승인"으로 만들 수 있는 규칙 (위험 명령·질문이면 없음) */
  alwaysRule?: ApprovalRuleDraft
  /** 도움 요청으로 받은 일에서 나온 결재면 부탁한 직원의 이름 ("OO 님의 요청" 표시용) */
  requestedBy?: string
  /** 앱을 껐다 켜며 되살린 결재 — 살아 있는 세션 요청이 아니라, 처리하면 새 지시로 이어 간다 */
  isRestored?: boolean
  /** 자동결재·자율 진행 중인데도 기다리는 이유 (자동결재 밖의 평소 결재에는 없다) */
  waitReason?: ApprovalWaitReason
  /** 브라우저 결재 카드의 "이 직원 브라우저 자동 허용" 버튼을 보일지 (자동 허용으로 넘길 수 있는 조작이고 아직 꺼져 있을 때) */
  browserAutoOffer?: boolean
  /** 직원이 브라우저의 로그인·결제 칸 앞에서 기다리는 결재 */
  isSecretField?: boolean
  /** 결재가 올라올 때 직원이 하던 업무 카드 (모르면 없음 — 대화 지시·도움 요청 등) */
  taskId?: string
}

/** 결재 기록의 결과: 승인·반려·질문 답·넘기기(질문 반려)·취소(이미 끝남·되돌림) */
export type ApprovalResult = 'approved' | 'rejected' | 'answered' | 'skipped' | 'canceled'
/** 결재한 쪽: PC 화면·휴대폰·자동결재·"항상 승인" 규칙 ('' = 모름 — 예전 기록에서 옮긴 줄) */
export type ApprovalActor = 'pc' | 'phone' | 'auto' | 'rule' | ''

/** 대표가(또는 자동결재가) 내린 결재 한 건의 기록 — 결재를 처리하는 곳마다 한 줄씩 남는다 (90일 보관) */
export interface ApprovalRecord {
  id: number
  staffId: string
  approvalId: string
  /** 결재 요청이 올라온 시각 (모르면 없음 — 예전 기록·요청 시각을 못 찾은 경우) */
  requestedAt?: number
  decidedAt: number
  result: ApprovalResult
  actor: ApprovalActor
  toolName: string
  /** 원래 명령 원문 */
  summary: string
  summaryI18n?: I18nArg
  /** 쉬운 요약 한 문장 (규칙으로 풀 수 있던 명령만) */
  effectI18n?: I18nText
  answer?: string
  /** 결재가 올라올 때 직원이 하던 업무 카드 (모르면 없음 — 예전 기록·대화 지시 등). 카드가 지워졌을 수 있다 */
  taskId?: string
}

/** 오늘(로컬 자정부터) 처리한 결재 건수 — approvalTodayCounts. 승인·반려는 대표가 직접 한 것, auto는 자동결재·'항상 승인' 규칙 */
export interface ApprovalTodayCounts {
  approved: number
  rejected: number
  auto: number
  /** 대표가 질문에 답한 건수 (자동 답은 auto에 센다) */
  answered: number
}

export type ApprovalHistoryFilter = 'all' | 'approved' | 'rejected' | 'answered' | 'auto'

export interface StaffQuestion {
  question: string
  header: string
  options: { label: string; description: string }[]
  multiSelect: boolean
}

export interface StaffStats {
  tasksDone: number
  toolCalls: number
  approvals: number
  xp: number
  level: number
  /** 다음 레벨까지 진행률 0~1 */
  progress: number
}

/** 직원이 지금 처리 중인(또는 처리를 기다리는) 지시 — 답이 오면 사라진다 */
export interface StaffProgress {
  /** queued: 앞 작업이 끝나면 처리 · working: 처리 중 · approval: 결재 대기 · error: 오류로 멈춤 · netWait: 인터넷 연결 대기 */
  state: 'queued' | 'working' | 'approval' | 'error' | 'netWait'
  /** 현재(가장 먼저 받은) 지시 요약 */
  text: string
  /** 지시가 온 대화방 (없으면 직원 1:1) */
  room?: string
  /** 한 턴에 다른 방의 지시도 섞여 있을 때, 그 방들의 첫 지시 (그 방 상태 줄에 뜬다) — 섞이지 않았으면 생략 */
  others?: { text: string; room?: string; chatId?: number }[]
  /** 현재 지시 뒤에 대기 중인 지시 수 */
  queued: number
  /** 대기 메시지: 일하는 중에 직원 패널에서 보낸 지시 (받은 순서, 입력칸 위에 표시) — 없으면 생략. id는 '지금 보내기'·'취소'에 쓴다 */
  waiting?: { id: string; text: string; /** 대화방에서 보낸 대기 메시지면 그 방 (없으면 직원 패널·전체 방) */ room?: string; /** 일하는 직원이 이미 들었다: now = 곧 답한다 · later = 하던 일 끝나고 하겠다고 답했다 */ heard?: 'now' | 'later' }[]
  /** 현재 지시가 동료의 도움 요청이면 부탁한 직원 이름 ("OO 님이 부탁한 일" 꼬리표) */
  requestedBy?: string
  /** 지금 하는 지시가 대화방 메시지면 그 id */
  chatId?: number
  /** 받은 일 중 대화방 메시지 id들 (지금 하는 것 + 차례를 기다리는 것) */
  chatIds?: number[]
}

/** 직원이 멈춘 이유 (고장 도우미) — 화면은 fault.<kind>.title·body 키와 actions 버튼으로 그린다 */
export type StaffFault = FaultInfo & { at: number; count: number }

export interface Staff {
  id: string
  kind: StaffKind
  name: string
  role: string
  avatar: number
  /** 모델 공급자 (기본 'claude' — 기존 직원은 마이그레이션으로 자동) */
  provider: AiProvider
  model: ModelChoice
  /** 실제 작업 폴더 (지정 안 하면 홈 폴더 — 어떤 프로젝트 일이든 맡길 수 있다) */
  cwd: string
  /** 직접 지정한 작업 폴더 ('' = 지정 안 함) */
  ownCwd?: string
  cwdSource?: 'own' | 'none'
  systemPrompt: string
  approvalMode: ApprovalMode
  sessionId: string | null
  /** 대화 기억 길이 (없으면 보통) */
  memory?: MemoryLength
  /** 생각 깊이 (없으면 엔진 기본) */
  effort?: EffortLevel
  /** 빠른 모드 — 답을 더 빨리 받는 대신 사용량을 더 쓴다 (없으면 끔) */
  fast?: boolean
  teamId: string | null
  /** 소속 랩(프로젝트 팀) — 여러 개 가능 */
  labIds: string[]
  /** 참고 문서 절대 경로 — 작업 전에 먼저 읽는다 (없으면 빈 목록) */
  refDocs?: string[]
  equipment: Equipment
  /** 외부 직원의 Claude Code 프로세스 (해고·채용용) */
  pid: number | null
  status: StaffStatus
  activity: string
  approvals: Approval[]
  costUsd: number
  tokensIn: number
  tokensOut: number
  deskIndex: number
  hiredAt: number
  stats: StaffStats
  /** 회의 중이면 회의 id */
  meetingId: string | null
  /** 지금 상태가 시작된 시각 (대시보드 "12분째"). 앱이 켜진 뒤 처음 본 상태는 그때부터 센다 */
  statusSince: number
  /** 오늘 완료한 업무 수 */
  todayDone: number
  /** 데모데이 칭찬 배지 (박수·MVP 누적, 없으면 0) */
  praise?: Praise
  /** 대표가 아직 안 읽은 보고(완료 보고·지시에 대한 답) 개수 — 직원 패널을 열면 0 (없으면 0) */
  unreadReports?: number
  /** 처리 중인 지시 정보 (없으면 처리할 지시가 없다) — main이 채운다 */
  progress?: StaffProgress | null
  /** 지금 취소할 수 있는 보낸 말 (대표가 보낸 것만, 없으면 생략) — main이 채운다 */
  sent?: SentItem[]
  /** 지금 진행 중인 일의 단계 카드 (없으면 생략) — 대화방·직원 패널 맨 아래에 보인다. main이 채운다 */
  liveSteps?: LiveSteps
  /** 진행 중 칸에 있지만 앞 업무가 끝나길 기다리는 업무 카드 id (대기열·인터넷 대기 보관 포함) — 화면 표시용, main이 채운다 (shared/todayQueue.ts currentTaskOf) */
  queuedTaskIds?: string[]
  /** 지금 자율 진행(묻지 않고 끝까지) 중인지 — 자율 업무를 하는 중이거나 '완전 자율'이 켜져 있으면 true (화면 표시용, main이 채운다) */
  isAutonomous?: boolean
  /** 리더가 쉬는 중(idle)이지만 맡긴 팀원 일이 남아 기다리는 중 — 화면 표시용, main이 채운다 (shared/delegation.ts isAwaitingTeam) */
  awaitingTeam?: boolean
  /** 턴은 끝났지만(쉬는 중 idle) 세션에 남은 백그라운드 작업(도우미·Bash·Monitor) 수 — 화면 표시용, main(hired)이 채운다, 저장 안 함 (shared/delegation.ts isAwaitingTeam) */
  backgroundWaiting?: number
  /** 고장 도우미: 오류로 멈췄을 때 분류 결과 (A~J·쉬운 설명 키·추천 동작·마지막 오류 줄). 다시 일하면 사라진다 */
  fault?: StaffFault
  /** 이번 턴에 띄운 도우미(서브에이전트) — 도는 중 + 이번 턴에 끝난 것. 턴이 끝나면 끝난 것은 빠진다 (화면 표시용, main이 채운다, 저장 안 함) */
  helpers?: HelperRun[]
  /** 지금(또는 방금 끝난) 일의 확인 회차 — 화면 표시용, main이 채운다. 새 일을 시작하면 비운다 */
  checks?: CheckRound[]
  /** 튜토리얼 연습 회사 데이터 — '연습 회사 정리'와 첫 실제 고용 때 지운다 */
  isPractice?: boolean
  /** 빠른 대화 임시 직원 — 인원·책상·수당에서 빠진다 (shared/quickChat.ts countsAsStaff) */
  isQuick?: boolean
  /** 빠른 대화를 닫은 시각 (null·없음 = 진행 중) */
  quickClosedAt?: number | null
  /** 빠른 대화 제목 — 첫 지시 앞부분 ('' = 아직 없음) */
  quickTitle?: string
}

/** 부서. 고용 직원 팀은 사용자가 만들고, 외부 직원은 프로젝트 폴더별 가상 팀(proj:)으로 묶는다 */
export interface Team {
  id: string
  name: string
  color: string
  leadId: string | null
  kind: 'hired' | 'project'
  /** 이 팀에 교육한 프로세스 매뉴얼 이름 */
  manuals?: string[]
  /** 팀원 모두가 작업 전에 읽는 참고 문서 */
  refDocs?: string[]
  /** 팀이 하는 일 한 줄 설명 (0~80자, 선택) */
  description?: string
  /** 팀 자리가 있는 층 (없으면 1층). 이 레벨에 없는 층이면 그릴 때 1층으로 보정한다 */
  floor?: number
  /** 튜토리얼 연습 회사 데이터 — '연습 회사 정리'와 첫 실제 고용 때 지운다 */
  isPractice?: boolean
}

export type RefDocTarget = { kind: 'staff' | 'team' | 'lab'; id: string }
export interface RefDocsSaveResult {
  docs: string[]
  rejected: { input: string; reason: RefDocReject }[]
}

/** 랩: 여러 팀에서 한 명씩 뽑아 꾸리는 프로젝트 팀 (팀과 교차) */
export interface Lab {
  id: string
  name: string
  color: string
  goal: string
  cwd: string | null
  leadId: string | null
  memberIds: string[]
  /** 이 랩에 교육한 프로세스 매뉴얼 이름 */
  manuals?: string[]
  /** 랩 멤버 모두가 작업 전에 읽는 참고 문서 */
  refDocs?: string[]
  /** 튜토리얼 연습 회사 데이터 — '연습 회사 정리'와 첫 실제 고용 때 지운다 */
  isPractice?: boolean
  /**
   * 프로젝트를 끝낸(보관한) 시각(ms). 없거나 null이면 진행 중.
   * 끝낸 프로젝트는 snapshot.labs가 아니라 snapshot.archivedLabs에 있다 — 방·시키기·직원 labIds에서 빠지고 멤버 기록만 남는다
   */
  endedAt?: number | null
}

/** 여러 팀·프로젝트 단체방: 대표가 팀·프로젝트를 골라 만드는 방. 참여자는 고른 팀·프로젝트 방 참여자를 합친 사람들 */
export interface ChatGroup {
  id: string
  name: string
  color: string
  teamIds: string[]
  labIds: string[]
  /** 주 팀 — 이 팀 리더가 방의 리더(멘션 없는 글을 받아 기획·배정). 옛 단체방은 없음(리더 없음, 방 안에서 알맞은 한 명) */
  leadTeamId?: string
}

/** 업무 매뉴얼 = Claude Code 스킬. 개인 매뉴얼은 직원에게, 프로세스 매뉴얼은 팀·랩에 교육한다 */
export type ManualKind = 'personal' | 'process'
export type ManualScope = 'project' | 'user'

/** 프로세스 매뉴얼의 한 단계 — 담당은 역할(직무 키워드)로 정하고 실행 때 그 랩·팀의 해당 직원이 맡는다 */
export interface ProcessStep {
  id: string
  title: string
  /** 직원 직무에 이 말이 들어 있으면 담당 (예: "리뷰어", "QA", "팀장") */
  role: string
  instruction: string
  /** 끝나면 내 확인을 받고 넘어간다 */
  needsMyCheck: boolean
  /** 결과가 "판정: revise"면 이 단계로 되돌아간다 */
  onRevise: string | null
  maxLoops: number
}

export interface Manual {
  name: string
  /** 화면에 보이는 이름(한글 등). 없으면 name을 보여 준다 */
  title?: string
  description: string
  kind: ManualKind
  scope: ManualScope
  /** project일 때 그 프로젝트 폴더 */
  projectDir: string | null
  path: string
  body: string
  steps: ProcessStep[]
  /** 단계 JSON이 잘못됐을 때 사유 — 있으면 실행하지 않는다 */
  error?: string
  /** 마지막으로 고친 시각(ms, SKILL.md 파일 mtime). 읽지 못하면 없음 */
  updatedAt?: number
}

export interface ManualInput {
  /** 영문 내부 이름. 비우거나 autoName이면 새로 만들 때 자동으로 정하고 겹치면 -2를 붙인다 */
  name: string
  autoName?: boolean
  title?: string
  description: string
  kind: ManualKind
  scope: ManualScope
  projectDir: string | null
  body: string
  steps: ProcessStep[]
}

export type RunStatus = 'running' | 'checking' | 'done' | 'failed' | 'stopped'

export interface RunStepRecord {
  stepId: string
  staffId: string | null
  staffName: string
  output: string
  verdict: 'approve' | 'revise' | 'done'
  ts: number
}

/** 프로세스 매뉴얼 한 번 실행 */
export interface ProcessRun {
  id: string
  manualName: string
  manualTitle: string
  steps: ProcessStep[]
  /** 담당을 찾을 범위 */
  scope: { kind: 'lab' | 'team'; id: string; name: string }
  input: string
  attachments?: Attachment[]
  taskId: string | null
  status: RunStatus
  stepIndex: number
  currentStaffId: string | null
  history: RunStepRecord[]
  loops: Record<string, number>
  /** checking일 때 확인을 기다리는 단계 결과 */
  pendingOutput: string
  /** status가 failed일 때 실패 이유 (오류 첫 줄, 짧게) — 실패한 단계는 stepIndex. 다시 시도는 retryRun */
  failReason?: string
  createdAt: number
  updatedAt: number
}

/** 도우미(서브에이전트) 한 명 — title은 직원이 붙인 일 제목 그대로(번역 안 함), 시각은 PC 시계 ms */
/** 확인 한 회차 (shared/checks.ts). endedAt이 없으면 확인하는 중 */
export interface CheckRound {
  startedAt: number
  endedAt?: number
  /** 찾은 문제 수 — 끝났는데 null이면 수를 알 수 없다 */
  issues?: number | null
  /** 문제를 찾은 뒤 파일을 고쳤다 */
  isFixed?: boolean
}

/** 일을 맡길 때 고른 방식: 빠르게(확인 없이) · 꼼꼼하게(작은 일도 확인). 없으면 직원이 일 크기로 정한다 */
export type TaskPace = 'fast' | 'careful'

export interface HelperRun {
  id: string
  title: string
  startedAt: number
  endedAt?: number
}

/** 직원에게 지급하는 장비: MCP 서버·스킬·도구 권한·월 예산 */
export interface Equipment {
  mcpServers: string[]
  /** 'all'이면 쓸 수 있는 스킬 전부 */
  skills: string[] | 'all'
  allowedTools: string[]
  disallowedTools: string[]
  /** 0이면 제한 없음 */
  monthlyBudgetUsd: number
  /** true면 간단한 업무(분류·요약·정리)도 직원의 모델 그대로 쓴다 (기본: 가벼운 모델로 자동 전환) */
  lightModelOff?: boolean
  /** true면 GPT(Codex) 직원의 셸이 인터넷·로컬 포트를 쓸 수 있다 (기본 false — 작업 폴더 안 쓰기 샌드박스는 네트워크가 꺼져 있다) */
  shellNetwork?: boolean
  /** true면 자동결재·자율 진행 중 브라우저 이동·클릭·입력·제출을 결재 없이 한다 (로그인·결제 칸 입력 등은 그대로 기다린다 — browserAutoVerdict). 대표만 켠다 */
  browserAuto?: boolean
  /** true면 일할 때 늘 도우미(서브에이전트)에게 나눠 맡기라고 지시하고, 도우미 안에서는 사무실 도구·또 다른 도우미를 막는다 (Claude·GPT 직원 모두 — shared/helpers.ts) */
  helpers?: boolean
}

export interface EquipmentCatalog {
  /**
   * 첫 줄은 앱 기본 장비 '브라우저'(name = BROWSER_EQUIPMENT, isBuiltin) — 사용자 MCP 카탈로그와 별개로 늘 있다.
   * unavailable: 이 컴퓨터에서 쓸 수 없는 이유(쉬운 말). 있으면 칩을 끄고 이 문장을 보여 준다
   */
  mcpServers: EquipmentMcp[]
  skills: { name: string; source: string; description: string }[]
  /** refreshEquipment에서 Claude에 묻지 못해 지난 확인 결과로 돌려줬는지 */
  isProbeFailed?: boolean
}

/** 연결 도구 출처: Claude Desktop · ~/.claude/settings.json · 플러그인 · 내 계정(~/.claude.json) · 이 폴더(로컬) · 프로젝트 .mcp.json · 직접 추가 · claude.ai 커넥터 */
export type McpSourceKind = 'builtin' | 'desktop' | 'settings' | 'plugin' | 'user' | 'local' | 'project' | 'custom' | 'claudeai' | 'codex'
/** needsAuth: 로그인(OAuth)이 필요 · claudeai: claude.ai 커넥터라 붙일 수 없음 · badConfig: 설정 형식을 알 수 없음 */
export type McpStatusReason = 'needsAuth' | 'claudeai' | 'badConfig'

export interface EquipmentMcp {
  name: string
  /** 출처 이름 (화면 언어로) */
  source: string
  /** 명령 또는 URL — 비밀값(env·headers)은 싣지 않는다 */
  detail: string
  isBuiltin?: boolean
  unavailable?: string
  /** 쓸 수는 있지만 먼저 해 둘 일 (맥 권한 안내 등) */
  notice?: string
  sourceKind?: McpSourceKind
  /** ok = 사용 가능 · auth = 인증 필요(지급은 된다) · unsupported = 불러올 수 없음(지급 불가) */
  status?: 'ok' | 'auth' | 'unsupported'
  reason?: McpStatusReason
  /** 이유 문장 (화면 언어로) */
  reasonText?: string
}

export const DEFAULT_EQUIPMENT: Equipment = { mcpServers: [], skills: 'all', allowedTools: [], disallowedTools: [], monthlyBudgetUsd: 0 }

/** 회사 레벨 — 직원 수·실적으로 오르고, 오를수록 사무실이 커진다 */
export interface Company {
  level: number
  xp: number
  progress: number
  nextXp: number
  title: string
  /** 대표가 고른 칭호 이름 (없거나 안 열렸으면 없음) */
  badge?: string
}

// 레벨표는 shared/officeLevel.ts의 LEVEL_TABLE 한 곳에 있다 (예전 이름 COMPANY_LEVELS도 거기서 계산해 내보낸다)
export { COMPANY_LEVELS } from './officeLevel.ts'

/** 첫 실행 점검: 앱에 든 Claude Code 로그인 상태와, 터미널용 claude 설치 여부 */
export interface ClaudeStatus {
  isLoggedIn: boolean
  email: string
  authMethod: string
  hasTerminalClaude: boolean
}

/** 공급자 준비 상태: 실행 파일이 없음 · 있으나 실행/버전 조회 실패 · 로그인 안 됨 · 쓸 수 있음 · 확인 못 함(시간 초과, 직전 상태도 없음) */
export type ProviderState = 'missing' | 'broken' | 'loggedOut' | 'ready' | 'unknown'

/** 공급자(Claude·Codex) 한 곳의 설치·로그인 상태 */
export interface ProviderStatus {
  state: ProviderState
  /** 로그인 계정(이메일, 없으면 빈 문자열) */
  account: string
  /** 로그인 방식: claude.ai · chatgpt · apiKey 등 */
  authMethod: string
  /** 플랜 종류: free · plus · pro · max 등 (모르면 빈 문자열) */
  plan: string
  /** 쓸 수 있는 모델 id (Codex는 model/list, Claude는 빈 배열) */
  models: string[]
  /** 기본으로 고를 모델 id */
  defaultModel: string
  /** 감지 실패 사유 (없으면 빈 문자열) */
  error: string
  /** 모델별 표시 정보 — Codex는 model/list의 displayName·description·isDefault, Claude는 별칭(opus 등)이 실제 이어진 모델(resolvedModel)과 이름. 못 받았으면 없음 */
  modelInfos?: ProviderModelInfo[]
  /** 모델별 사용량 점(1~5) — 단가표에 있는 모델만. 단가 숫자는 내보내지 않는다 */
  modelDots?: Record<string, number>
}

/** 공급자가 알려 준 모델 한 건 (보여 주기용) */
export interface ProviderModelInfo {
  id: string
  displayName: string
  description: string
  isDefault: boolean
  /** Claude 별칭이 실제 이어진 모델 id (예: 'claude-opus-5-5') */
  resolvedModel?: string
}

export type ProvidersStatus = Record<AiProvider, ProviderStatus>

/** 직원 엔진 바꾸기 결과 — error가 비면 바뀐 것(같은 엔진이면 아무것도 안 함). unsupported: 새 엔진에서 못 쓰는 지급된 연결 도구 */
export interface EngineChangeResult {
  error: string
  unsupported?: string[]
}

export interface ChangeFile {
  path: string
  status: string
  additions: number
  deletions: number
}

export interface WorkChanges {
  cwd: string
  isGit: boolean
  branch: string
  files: ChangeFile[]
  diff: string
  hasGh: boolean
  ahead: number
  /** 비개발자용 쉬운 요약 (파일마다 쉬운 이름·바뀐 점 한 줄 + 맨 위 문장) — main이 화면 언어로 붙인다. 예전 PC는 없음 */
  summary?: ChangeSummary
}

/** 작업 시작 시점 이후 이 직원이 바꾼 파일 (변경 탭의 요약과 '작업 전으로 되돌리기') */
export interface WorkRevertInfo {
  /** 작업 시작 시점 기록이 있고 git 폴더일 때만 true */
  available: boolean
  /** 앱이 꺼져 있는 동안 폴더(파일·커밋·브랜치)가 바뀌어 기록을 버렸으면 true */
  stale?: boolean
  /** 작업을 시작한 시각 (ms) */
  startedAt: number
  /** 되돌릴 파일 */
  files: ChangeFile[]
  /** 같은 폴더의 다른 직원도 바꿔서 건드리지 않을 파일 경로 */
  skipped: string[]
  /** 실제로 되돌릴 폴더 (작업을 시작할 때의 일하는 곳 — 그 뒤 일하는 곳을 바꿨으면 지금과 다르다) */
  cwd?: string
  /** 되돌릴 파일을 실제로 고친 일(업무 카드) id, 기록 순서 */
  taskIds?: string[]
  /** 되돌리면 어떻게 되는지 쉬운 요약 (files 기준, '새 파일 → 지움' 같은 줄) — 예전 PC는 없음 */
  summary?: ChangeSummary
}

export type LogType = 'instruction' | 'reply' | 'tool' | 'approval' | 'status' | 'result' | 'error' | 'delegate' | 'commit'

export interface LogEntry {
  id: number
  staffId: string
  ts: number
  type: LogType
  text: string
  /** 있으면 화면에서 이 키로 다시 번역한다 (없으면 text 그대로 — 예전 기록·원문 오류) */
  textI18n?: I18nArg
  attachments?: Attachment[]
  /** 직원 패널 답장: 어느 말에 대한 답인지 (원래 기록 id·보낸 쪽·짧은 글). text에는 대표가 쓴 글만 있고 인용은 여기 따로 — 없으면 보통 말 */
  replyTo?: LogReplyTo
  /** 업무 단계 카드 — 직원이 목록을 고치면 같은 기록이 바뀐다 */
  steps?: WorkSteps
  /** 처리 중에 취소한 지시 (흐리게 '취소됨') */
  isCanceled?: true
  /** 시작 전에 회수해 지운 기록 — 화면에서 뺀다 (저장소에는 남지 않는다) */
  isRetracted?: true
}

/** 직원 패널 답장 대상 (저장용 — 말풍선 위 한 줄 인용). from = 'me'(대표) · 직원 id · 'teammate'(다른 팀원이 보낸 지시·도움 요청 — 이름은 name) */
export interface LogReplyTo {
  /** 원래 기록 id (그 직원의 log id) */
  id: number
  from: string
  /** from이 'teammate'일 때 보낸 팀원 이름 (기록에는 id가 없고 이름만 남는다) */
  name?: string
  /** 한 줄로 줄인 글 (140자) */
  text: string
}

/** 멈춘 직원 진단 — 직원 세션 활동 한 장 (읽기 전용) */
export interface StaffActivity {
  staffId: string
  name: string
  status: StaffStatus
  statusSince: number
  activity: string
  /** 최근 24시간 기록의 마지막 시각 (없으면 null) */
  lastActivityAt: number | null
  idleMs: number | null
  pendingApprovals: { id: string; toolName: string; summary: string; createdAt: number; isQuestion: boolean }[]
  recentTools: { ts: number; text: string }[]
  recentErrors: { ts: number; text: string }[]
  queue: { taskId: string; title: string }[]
}

export type TaskStatus = 'todo' | 'doing' | 'review' | 'done'

export interface Task {
  id: string
  title: string
  detail: string
  status: TaskStatus
  assigneeId: string | null
  teamId: string | null
  labId: string | null
  attachments?: Attachment[]
  /** 담당 직원이 이 카드를 하며 올린 아티팩트 (같은 아티팩트는 최신 버전만) */
  artifacts?: ArtifactRef[]
  /** 담당 직원이 report_file로 올린 문서 파일(docx·xlsx·pptx·pdf·csv) — 첨부 저장소 사본, 같은 이름은 최신 것만 */
  resultFiles?: Attachment[]
  result: string
  createdAt: number
  updatedAt: number
  /** 리드가 나눈 하위 업무면 상위 카드 */
  parentId?: string | null
  /** 리드의 기획안 (대표 확인 → 하위 업무 배정 → 취합) */
  plan?: TaskPlan | null
  /** 회의 결과 카드면 그 회의 — 기획안을 올릴 때 결정 섹션을 이 회의의 원본으로 덮어쓴다 */
  meetingId?: string | null
  /** 이 카드를 하는 동안 담당 직원이 쓴 토큰·비용 (맡은 동안의 턴만 센다) */
  usage?: TaskUsage
  /** 튜토리얼 연습 회사 데이터 — '연습 회사 정리'와 첫 실제 고용 때 지운다 */
  isPractice?: boolean
  /** 자율 진행: 묻지 않고 끝까지 (질문은 대신 답·기획안은 자동 승인·위험 작업은 건너뛰고 보고). 하위 업무·위임받은 일도 따른다 */
  isAutonomous?: boolean
  /** 대화방 지시로 직원이 일을 시작하며 저절로 만든 카드 — 어느 방의 어느 메시지인지 */
  fromChat?: { room: string | null; chatId: number }
  /** 대화에서 온 카드인데 대표 확인이 필요하다(새 일로 뗀 카드 등) — 앱을 다시 켜도 '확인 대기'가 남는다. 완료로 가면 지운다 */
  needsReview?: boolean
  /** 이 일이 시작된 말에 방 브라우저 화면이 함께 왔으면 그 말 — 맡은 직원도 같은 화면을 받는다 (fromChat이 없는 카드) */
  screenChatId?: number
  /** 직원이 일하다 만든 카드(add_task·기획안)면 그 일이 온 방 ('' = 전체 방) — 보고가 소속 방으로 새지 않게 */
  room?: string
  /** 담당 직원이 오류·실행 횟수 초과 등으로 못 끝내 할 일로 돌아온 카드 — 다시 진행·옮기면 지운다 (직접 중단·인터넷 대기는 실패가 아니다) */
  failure?: TaskFailure
  /** 상태 보드 칸 (main/workStatus.ts) — 옛 기록은 없고, 읽을 때 보드 칸에서 기본값을 만든다 */
  work?: WorkStatus
  /** 상태 보드 단계가 바뀐 시각 기록 (오래된 순, 최근 50개 — main/workStatus.ts TASK_HISTORY_MAX) — 옛 카드엔 없다 */
  history?: { state: WorkState; at: number; note?: TaskHistoryNote }[]
  /** 대표가 검토 카드를 '다시 요청'(reworkTask)한 마지막 시각 */
  reworkAt?: number
  /** 업무 요청 목록 (맨 위 업무만): 처음 요청 + 일하는 중 붙은 추가·수정 요청 — shared/taskRequests.ts. 옛 카드는 읽을 때 처음 요청 하나를 채운다 */
  requests?: TaskRequest[]
  /** 담당이 이 카드를 끝내며 올린 보고 말풍선 (중간·완료 보고) — 하위 업무 줄 '보고로 가기'. 옛 카드엔 없다 (findTaskReport가 보고 기록에서 찾는다) */
  reportChat?: TaskReportChat
  /** 완료 보고(검토·완료) 때 반영 체크가 안 된 추가·수정 요청 수 — 화면 노란 표시. 저장하지 않고 저장·읽기 때 계산 (normalizeRequests) */
  unresolvedRequests?: number
  /** 완료 기준 — 무엇이 되면 끝인지 (선택, 500자). 값이 있으면 직원 지시문에 항상 붙는다 (shared/taskBrief.ts) */
  doneWhen?: string
  /** 확인 방법 — 무엇을 돌리거나 보면 확인되는지 (선택, 500자) */
  checkHow?: string
  /** 완료 보고의 증거 감지 결과 — 끝날 때 한 번 계산 (shared/evidence.ts). 칸이 없는 옛 카드엔 '증거 없음' 표시를 달지 않는다 */
  evidence?: TaskEvidence
  /** 이 일을 하며 받은 확인 (오래된 순) — 옛 카드엔 없다 */
  checks?: CheckRound[]
  /** 맡길 때 고른 방식 (shared/checks.ts) */
  pace?: TaskPace
}

/** 완료 보고에서 보인 증거 종류 — 하나도 없을 때만 화면에 작은 '증거 없음' 표시 */
export interface TaskEvidence {
  commit: boolean
  test: boolean
  capture: boolean
  file: boolean
}

/** 줄 긴 직원 알림 한 건 — 화면이 [옮기기] 제안으로 쓴다 (옮기기는 사람 클릭으로만) */
export interface LineAlert {
  staffId: string
  taskId: string
  /** 줄에 선 시각 */
  since: number
  /** 줄 건수 — 보관 줄 + 담당 줄, 취합 차례 제외. 없으면(옛 데이터) 화면이 queuedTaskIds 길이로 대신 센다 */
  lineCount?: number
  /** 옮길 수 있는 같은 직무의 쉬는 직원 (최대 2명) */
  candidates: string[]
  /** 옮길 수 없는 까닭 — plan: 기획에 묶인 단계 */
  blocked?: 'plan'
}

/** 보고 말풍선 위치 — room '' = 전체 방 */
export interface TaskReportChat {
  chatId: number
  room: string
}

/** 카드의 보고 말풍선 찾기 결과 — chatId가 없으면 못 찾은 것이고, room은 그 카드의 방(그 방 맨 아래로 간다) */
export interface TaskReportLink {
  room: string
  chatId?: number
}

/** 요청 종류: 처음 요청 · 추가 요청 · 수정 요청(다시 요청 포함) */
export type TaskRequestKind = 'initial' | 'add' | 'change'

/** 업무 요청 한 줄 */
export interface TaskRequest {
  id: string
  kind: TaskRequestKind
  /** 대표가 보낸 말 (멘션 뺀 본문) */
  text: string
  at: number
  /** 대화방 메시지 id (그 말풍선 아래 표시·[바꾸기]) — 업무 보드 '다시 요청'은 없음 */
  chatId?: number
  /** 그 말이 온 방 ('' = 전체 방) */
  room?: string
  /** 말을 받은 직원 */
  toStaffId: string | null
  /** 반영 체크: 할 일 · 하는 중 · 반영함 · 반영 안 함(건너뜀) */
  state: 'todo' | 'doing' | 'done' | 'skipped'
  /** 리더가 체크하며 남긴 말 */
  note?: string
  /** 리더가 마지막으로 체크한 시각 */
  checkedAt?: number
  /** 분류 대기: 일하는 중 온 말이라 리더가 classify_request로 추가·수정/새 일을 가르기 전 (76절) */
  isUnsorted?: boolean
  /** 이 말 때문에 끝난 업무를 다시 열었다 — 그 전 상태. 요청을 떼면(취소·질문·옮김) 업무를 그 상태로 돌려 준다 */
  reopenedFrom?: 'review' | 'done'
  /** 메모에서 고친 글로 붙은 요청 — 기록 id → 그때 보낸 글의 지문. 전달은 됐는데 기록 저장이 실패했을 때 같은 글을 또 보내지 않으려고 견준다 */
  memoEdit?: Record<string, string>
}

/** 카드 기록 한 줄에 붙는 까닭 — assigneeLeft: 담당자가 퇴사해 할 일로 돌아옴 (officeMsg.taskAssigneeLeft) */
/** 단계 기록 줄의 까닭: 담당자 퇴사로 할 일로 돌아옴 · 대표가 '다시 요청'함 */
export type TaskHistoryNote = 'assigneeLeft' | 'rework' | 'started'

export interface TaskFailure {
  at: number
  /** 오류 첫 줄 (짧게) */
  reason: string
}

/** 상태 보드: 할 일 → 진행 중 → (대표 응답 대기) → 검토 중 → 완료. 규칙·계산은 main/workStatus.ts */
export type WorkState = 'queued' | 'working' | 'awaitingUser' | 'review' | 'done'

export interface WorkStatus {
  state: WorkState
  /** 대표 응답 대기에 들어간 시각 — 그 상태일 때만 값이 있다 */
  waitingSince: number | null
  /** 검토에 들어갈 때의 커밋 — 다시 진행하면 지운다 */
  reviewCommit: string | null
}

/** '재검토 필요' 세 값: 검토 커밋≠HEAD → needed · 같음 → clear · 커밋 없음·HEAD 조회 실패 → unknown(표시 끔) */
export type ReReview = 'needed' | 'clear' | 'unknown'

/** 데스크톱·휴대폰이 읽는 상태 보드 한 칸. 읽는 쪽은 v로 분기하지 않는다 — 모르는 칸은 무시, 없는 칸은 기본값 */
export interface WorkStatusSnapshot extends WorkStatus {
  v: number
  reReview: ReReview
}

export interface TaskUsage {
  tokens: number
  costUsd: number
}

export interface PlanSubtask {
  title: string
  detail: string
  assigneeId: string | null
  assigneeName: string
  /** 바로 앞 단계와 겹치지 않아 같이 시작해도 된다 — 참일 때만 저장 (앱이 무시한 표시는 저장하지 않는다). 없으면 순서대로 */
  isParallel?: boolean
  /** 작은 단계라 이 단계 결과를 리더 검토 없이 다음으로 넘겨도 된다 — 참일 때만 저장. 없으면 리더 검토 */
  skipsReview?: boolean
  /** 완료 기준·확인 방법 (선택) — 하위 카드를 만들 때 카드로 옮긴다 */
  doneWhen?: string
  checkHow?: string
}

/** waiting: 대표 확인 대기 · revise: 피드백 받고 다시 기획 중 · approved: 하위 업무 진행 중 */
export type PlanStatus = 'waiting' | 'revise' | 'approved'

export interface TaskPlan {
  /** 리더가 정한 일 크기 — 없으면 지금과 같다. 앱은 어긋날 때 리더에게만 알린다 */
  size?: 'small' | 'medium' | 'large'
  spec: string
  subtasks: PlanSubtask[]
  status: PlanStatus
  feedback: string
  /** 하위 업무가 다 끝나 리드에게 취합을 맡겼는지 (취합 보고가 올라와 검토로 가도 남는다 — 진행 중 판정은 status 'doing'과 함께 볼 것) */
  isAggregating: boolean
  /** 취합을 맡긴 뒤 리더가 기획 방에 올린 마지막 보고 메시지 id — 추가 검토 뒤 최종 보고를 다시 올리면 바뀐다 ('이 방의 업무' 종합 보고 [보기]) */
  reportChatId?: number
  /** 대표가 기획 진행을 멈춤 — 다시 진행을 누를 때까지 다음 하위 업무를 시작하지 않는다 */
  isPaused?: boolean
  /** 담당 리더가 퇴사해 새 담당을 기다리는 기획 — 새 담당을 정하면 처음부터 기획하지 않고 남은 단계부터 이어 간다 */
  awaitsHandover?: boolean
  /** 승인 후 만든 하위 카드 — 이 순서대로 하나씩 진행한다 */
  childIds?: string[]
  /** 이 기획이 대신 처리하는 보드 카드 (회의에서 나온 할 일 등) — 기획이 끝나면 함께 완료 */
  absorbedIds?: string[]
  proposedAt: number
  /** 업무 개요 — 리더가 기획안을 올릴 때 같이 적는다 ('이 방의 업무' [업무 개요]). 그 전에 올린 기획엔 없다 */
  overview?: PlanOverview
  /** 대표가 '이 방의 업무' [그만두기]로 닫은 시각 — 남은 하위 업무는 진행하지 않고 닫았다 */
  quitAt?: number
  /** 단계가 끝나 리더가 결과를 검토하는 중인 다음 하위 카드 — 리더 턴이 끝나면 그 카드를 맡긴다 (76절, 앱이 몰래 넘기지 않음) */
  handoffFor?: string
  /** 리더가 검토하고 넘긴(또는 승인으로 바로 시작한) 하위 카드 */
  handedOffIds?: string[]
  /** 이미 승인된 기획을 리더가 고쳐 다시 올렸다 — 승인 전까지 아직 시작 안 한 단계는 멈춘다 */
  isRevision?: boolean
  /** 대표가 결재 카드에서 '이 일 먼저'를 골랐다 — 담당이 바쁘면 그 사람 대기열 맨 앞에 선다 */
  isFirst?: boolean
}

export interface PlanOverview {
  /** 한 줄 요약 */
  summary: string
  /** 왜 하나요 · 끝나면 대표 눈에 무엇이 달라지나요 */
  why: string
  /** 기획을 올릴 때까지 대표가 정한 것 (없으면 빈 값) */
  decided?: string
}

export interface MeetingMessage {
  staffId: string | null
  name: string
  text: string
  ts: number
  /** 발표에 곁들인 작업물 사진 (데모데이) */
  attachments?: Attachment[]
}

/** 회의 중 참석자가 대표(사용자)에게 묻는 결정 */
export interface MeetingDecision {
  id: string
  askedBy: string
  askedByName: string
  /** 골라낸 질문 전문 (자르지 않는다) */
  question: string
  options: string[]
  /** null = 대기 · '' = 위임("알아서 정해") 또는 회의 끝내기로 풀림 · 그 밖 = 대표의 답. 옛 화면·폰이 읽으므로 뜻을 바꾸지 않는다 */
  answer: string | null
  /** 물은 시각 */
  ts: number
  // 아래는 모두 선택 — 옛 데이터·옛 PC에는 없다. 읽을 때는 shared/meetingDecisions의 decisionView로 보정한다
  /** 결정 유형 (답한 뒤 채움) */
  kind?: 'direct' | 'delegated'
  /** 결정한 사람: 'me' = 대표, 위임이면 정한 직원 id */
  decidedById?: string
  decidedByName?: string
  /** 최종 선택값 — direct면 answer와 같고, delegated면 직원이 고른 값 */
  choice?: string
  /** 위임 결정의 이유 한 줄 */
  reason?: string
  /** 결정 시각 (direct = 답한 때, delegated = 직원이 정한 때) */
  decidedAt?: number
  /** "[결정 요청] …" 줄 원문 그대로 (골라내기 전) */
  raw?: string
  /** 대표가 답하지 않은 채 회의를 끝내 풀린 결정 — 위임이 아니다 */
  endedByMeeting?: true
}

export interface Meeting {
  id: string
  topic: string
  participantIds: string[]
  rounds: number
  /** waiting = 결정 대기로 멈춤 · stopped = 대표가 중간에 끝냄(회의록 없이) */
  status: 'running' | 'waiting' | 'done' | 'failed' | 'stopped'
  decisions?: MeetingDecision[]
  messages: MeetingMessage[]
  summary: string
  createdAt: number
  /** demo = 데모데이 (앱이 결과물 갤러리로 만든 발표 — AI 호출 없음) */
  kind?: 'demo'
  /** 데모데이 발표장 연출용 진행 상태 (kind demo일 때만) */
  demo?: DemoStage
  /** 튜토리얼 연습 회사 데이터 — '연습 회사 정리'와 첫 실제 고용 때 지운다 */
  isPractice?: boolean
  /** minutes = 발언을 마치고 진행자가 회의록을 쓰는 중 (끝내기 신호는 main 메모리에만 있어 화면이 알 수 있게 저장한다) */
  phase?: 'minutes'
  /** 회의록을 낸 뒤 대표가 고를 결과 (없으면 예전 회의 = 이미 처리됨) — shared/meetingOutcome */
  outcome?: MeetingOutcome
}

/** 회의 결과 고르기: pending = 고르기 전 · working = 처리 중(연타·두 창 중복 방지) · plan = 결재에 올림 · artifact = 결과물 내기 맡김 · skipped = 회의록만 */
export interface MeetingOutcome {
  state: 'pending' | 'working' | 'plan' | 'artifact' | 'skipped'
  at: number
  /** plan이면 기획안 카드 id · artifact면 결과물 업무 카드 id (회의 카드 '결과 보기') */
  ref?: string
  /** 결과 처리에 실패한 시각 — 실패하면 state는 pending(다시 고르기)으로 돌아가고 이 값이 남는다. 다시 고르면 지운다 */
  failedAt?: number
  /** 실패 원인: noChair = 참석 직원이 없어 맡길 사람이 없음 · error = 카드를 만들다 오류 */
  failReason?: MeetingOutcomeFailReason
  /** error일 때 오류 원문 (고급 '자세히'에만) */
  failDetail?: string
}
export type MeetingOutcomeFailReason = 'noChair' | 'error'
export type MeetingOutcomeChoice = { kind: 'plan' } | { kind: 'artifact'; format: ArtifactKind } | { kind: 'skip' }

export interface Schedule {
  id: string
  staffId: string
  label: string
  /** HH:MM */
  time: string
  /** 0=일 ~ 6=토 */
  weekdays: number[]
  instruction: string
  enabled: boolean
  lastRunDate: string | null
  /** 이 시각(ms) 뒤의 차례부터 돈다 — 만들거나 켜거나 시각·요일을 고친 때. main이 정한다 (예전 예약은 없음 = 제한 없음) */
  activeFrom?: number | null
  /** 가장 최근 실행 기록 (스냅숏에만 — 저장하지 않는다). result가 'running'이면 지금 실행 중 */
  lastRun?: ScheduleRun
}

/** 예약 업무 실행 결과: 실행 중 · 끝남 · 실패 · 건너뜀(한도 보류로 그날 못 돎) · 놓침(앱이 꺼져 있었음) · 멈춤 */
export type ScheduleRunResult = 'running' | 'done' | 'failed' | 'skipped' | 'missed' | 'stopped'
/**
 * 실패·건너뜀·멈춤 원인: no_staff 맡은 직원 없음(퇴사·연습 직원 등) · held 요금 한도 보류 · missed 앱이 꺼져 놓침 ·
 * error 일하다 오류 · not_started 지시가 시작되지 못함 · user_stop 대표가 멈춤 · app_quit 실행 중에 앱이 꺼짐
 */
export type ScheduleRunReason = 'no_staff' | 'held' | 'missed' | 'error' | 'not_started' | 'user_stop' | 'app_quit'

/** 예약 업무 한 번 실행한 기록 (일정마다 최근 SCHEDULE_RUN_KEEP건만 남긴다) */
export interface ScheduleRun {
  id: string
  scheduleId: string
  staffId: string
  /** 이 실행이 맡은 날 YYYY-MM-DD (그 PC 시간대) */
  date: string
  /** auto = 정해진 시각에 저절로 · manual = [지금 실행] */
  trigger: 'auto' | 'manual'
  /** 시작 시각 (놓침이면 원래 돌았어야 할 시각) */
  startedAt: number
  /** 끝난 시각 (실행 중이면 null) */
  endedAt: number | null
  result: ScheduleRunResult
  reason?: ScheduleRunReason
  /** 실패 원인 글 (엔진 오류 요약 등, 짧게) */
  detail?: string
  /** 보고가 올라간 대화방 ('' = 전체 방, 'team id', 'lab:<id>') */
  room?: string
  /** 끝났을 때 올린 보고 말풍선 id (대화로 가기) */
  reportChatId?: number
  /** 이어진 업무 카드 id (있을 때만) */
  taskId?: string
  /** 대표가 '확인했어요'를 눌러 처리 대기에서 내린 시각 (없으면 아직 대기 중) */
  ackedAt?: number
}

/** 데모데이 열기 전 미리보기: ready 열 수 있음 · empty 지난번 이후 끝낸 결과물이 없음 · running 이미 진행 중 */
export interface DemoDayPreview {
  state: 'ready' | 'empty' | 'running'
  /** 발표할 결과물 수 */
  entryCount: number
  /** 이 시각 뒤에 끝낸 결과물이 대상 (지난 데모데이, 처음이면 1주 전) */
  since: number
  /** 발표 순서대로 (처음 끝낸 순) */
  presenters: { staffId: string; staffName: string; count: number; titles: string[] }[]
  /** 대략 걸리는 시간 (ms, AI 발표 문장 길이에 따라 달라진다) */
  estimatedMs: number
}

/** 지시·보고·단체방·업무 카드에 붙는 파일 (앱 첨부 폴더에 복사해 둔다) */
export interface Attachment {
  id: string
  name: string
  path: string
  mime: string
  size: number
  /** report_artifact로 올린 결과물이면 그 아티팩트 (path는 그 버전의 복사본) — 화면은 파일 칩 대신 아티팩트 카드로 보여 준다 */
  artifact?: ArtifactRef
}

/** 아티팩트: 직원이 만든 HTML·마크다운 결과물 하나 (고쳐 올리면 같은 id의 새 버전) */
export type ArtifactKind = 'html' | 'md'
export interface ArtifactRef {
  id: string
  title: string
  kind: ArtifactKind
  /** 올린 시점의 버전 (1부터) */
  version: number
  /** 원본 파일 이름 */
  name: string
  size: number
}
/** 목록 한 줄 — 최신 버전 기준 */
/** 결과물을 올린 까닭 (앱이 붙인다): owner = 대표가 시킨 일 · meeting = 회의 결과물 내기. 없으면 이번 정리 전의 예전 결과물 */
export type ArtifactOrigin = 'owner' | 'meeting'
export interface ArtifactInfo extends ArtifactRef {
  origin?: ArtifactOrigin
  staffId: string
  staffName: string
  /** 올릴 때 하던 업무 카드 (없으면 null) */
  taskId: string | null
  /** 최신 버전을 올린 시각 */
  updatedAt: number
  /** 전체 버전 수 (= version) */
  versionCount: number
}
export interface ArtifactVersionInfo {
  version: number
  name: string
  size: number
  createdAt: number
}
/** 크게 보기 창에 줄 것: url은 전용 주소(office-artifact://, 휴대폰은 셸의 미리보기 주소)라 sandbox iframe에만 넣는다. 다른 버전으로 바꿀 땐 iframe을 새로 만든다 */
export interface ArtifactView extends ArtifactRef {
  url: string
  /** 원본 보기용 텍스트 (html·md 그대로) */
  source: string
  versions: ArtifactVersionInfo[]
}

/** 화면에서 고른 파일을 main으로 보낼 때 */
export interface UploadFile {
  name: string
  mime: string
  data: ArrayBuffer
}

export const isImageAttachment = (a: Attachment) => a.mime.startsWith('image/')
/** 화면에서 첨부를 보여 주는 주소 (main이 office-file 프로토콜로 내어 준다) */
// 첨부 주소: PC는 office-file 스킴, 모바일 빌드는 안드로이드 셸이 가로채는 같은 출처 경로 (vite define, 없으면 PC 값)
const OFFICE_FILE_BASE = typeof __OFFICE_FILE_BASE__ === 'undefined' ? 'office-file://file/' : __OFFICE_FILE_BASE__
export const attachmentUrl = (a: Attachment) => `${OFFICE_FILE_BASE}${a.id}`

export interface ChatMessage {
  id: number
  ts: number
  /** 'me' 또는 직원 id */
  from: string
  text: string
  attachments?: Attachment[]
  /** 결재 요청·직원 질문 메시지면 그 결재 — 단체방에서 바로 처리하고 결과를 보여 준다 */
  approval?: ChatApproval
  /** 팀 대화방이면 그 팀 id, 랩 대화방이면 'lab:<랩 id>' (없으면 전체 방) */
  room?: string
  /** 직원이 대표에게 올린 업무 보고 (바탕화면 비서의 완료 카드) — 인사·중간 글·첨부·결재 글은 아니다 */
  isReport?: boolean
  /** 보고 종류 — start: 착수 보고 · step: 단계 하나가 끝난 중간 보고 · final: 완료 보고(확인 버튼) · reply: 업무 카드 없는 답·대화(보통 말풍선). 없으면 옛 메시지 (reportKindOf) */
  reportKind?: ReportKind
  /** 중간 보고가 몇 번째 단계인지 ('중간 보고 · 2/3단계') — 기획 하위 카드는 기획 순서, 맡긴 팀원 일은 끝난 순서·그때까지 맡긴 수 */
  reportStep?: ReportStep
  /** 답장: 인용한 메시지 (보낼 때의 글 앞부분) */
  replyTo?: ChatReplyRef
  /** 내가 보낸 지시가 받은 직원마다 어디까지 갔는지 (받음·대기·완료·오류·멈춤) */
  deliveries?: ChatDelivery[]
  /** 보고 말풍선에 누른 반응 (👍 = 확인 끝) */
  reaction?: { kind: 'like'; at: number }
  /** 이 보고(또는 지시)와 이어진 업무 카드 */
  taskId?: string
  /** 예약·반복으로 보낸 말 */
  scheduled?: { kind: 'once' | 'repeat'; reservationId: string }
  /** 리드가 올린 기획안 확인 요청 — 그 카드의 기획안 (다시 올리면 proposedAt이 바뀐다) */
  plan?: { taskId: string; proposedAt: number }
  /** 업무 연습(튜토리얼) 단체방 글 — 연습 회사를 정리하면 함께 지운다 */
  isPractice?: boolean
  /** 내가 보낸 말이 업무 요청 목록에 붙은 곳 — 말풍선 아래 "'업무'에 추가 요청으로 기록했어요 · 바꾸기" (kind 'initial' = 새 업무로 뗌) */
  linkedTask?: { taskId: string; requestId: string; kind: TaskRequestKind; isUnsorted?: boolean }
  /** 오류로 멈춘 안내의 프로그램 원문 — 말풍선에서 [자세히]로 접어 보인다 */
  errorDetail?: string
  /** 내가 보낸 말의 '받는 업무' — 보낼 때 고른 값과 말한 곳 (linkedTask가 없는 '새 일'·'기록 안 함'도 남는다). 없으면 옛 말·예전 화면 */
  taskRoute?: ChatTaskRoute
  /** 업무 대화방에만 보이는 글 — 업무가 확실한 착수·중간 보고·중간 글. 없으면(옛 글 포함) 단체방에도 보인다 */
  threadOnly?: true
  /** 이 말에 붙었다가 옮겨진 요청 id들 (리더가 옛 id로 분류하려 해도 말을 찾는다) */
  movedRequestIds?: string[]
  /** 업무 단계 카드 — 직원이 목록을 고치면 같은 글이 바뀐다 */
  steps?: WorkSteps
  /** 함께 보낸 방 브라우저 화면. 보이던 글(textId)과 입력칸을 가린 그림(shotId)은 첨부 저장소에 있다 */
  screen?: { url: string; title: string; textId: string; shotId?: string }
  /** 시작 전에 회수해 지운 말 — 화면에서 뺀다 (저장소에는 남지 않는다) */
  isRetracted?: true
}

/** 업무 대화방 '받는 업무' 값: task = 그 업무 · new = 새 일 · none = 기록 안 함 */
export type ChatTaskPick = 'task' | 'new' | 'none'
/** 보내는 말에 실리는 '받는 업무' — 화면에 보인 값 그대로 (앱 뒤쪽은 다시 짐작하지 않는다) */
export interface ChatTaskTarget {
  kind: ChatTaskPick
  /** kind가 task일 때 그 업무 (하위 업무여도 맨 위 업무로 올려 붙인다) */
  taskId?: string
  /** 업무 대화방 안에서 보낸 말 — 받는 직원은 그 업무의 리더, 단체방에는 안 보인다 */
  inThread?: boolean
}
/** 말풍선에 저장되는 '받는 업무' */
export interface ChatTaskRoute {
  kind: ChatTaskPick
  taskId?: string
  /** 업무 대화방에서 한 말 */
  inThread?: boolean
}

/** 한 업무 카드 안에서는 착수(start) 1건 → 중간(step) n건 → 완료(final) 1건 순서 (대표 결정 12-06) */
export type ReportKind = 'start' | 'step' | 'final' | 'reply'
export interface ReportStep {
  index: number
  total: number
}

/** 화면에 보일 보고 종류 — 보고가 아니면 null. 종류가 없는 옛 보고는 업무 카드가 이어져 있으면 완료 보고, 아니면 답 (대표 결정 12-06) */
export const reportKindOf = (m: Pick<ChatMessage, 'isReport' | 'reportKind' | 'taskId'>): ReportKind | null =>
  !m.isReport ? null : (m.reportKind ?? (m.taskId ? 'final' : 'reply'))

export interface ChatReplyRef {
  id: number
  from: string
  text: string
}

/** received: 직원에게 전함 · waiting: 하던 일이 끝나면 전함(대기 메시지) · done: 보고함 · error: 오류로 멈춤 · stopped: 멈춤 · canceled: 대기 메시지를 취소함 */
/** working: 리더가 팀원에게 맡기고 결과를 기다리는 중 (팀원 보고를 받아 마지막 보고를 내면 done) */
export type ChatDeliveryState = 'received' | 'waiting' | 'working' | 'done' | 'error' | 'stopped' | 'canceled'

export interface ChatDelivery {
  staffId: string
  state: ChatDeliveryState
  /** 끝난 보고 메시지 id */
  reportId?: number
  /** 일을 시작하며 만든 업무 카드 */
  taskId?: string
  /** state가 canceled일 때: 처리 중에 멈춘 것 (없으면 시작 전에 뺀 것) */
  isStarted?: true
}

/** 대화방 예약 보내기·반복 지시: once는 at(시각)에 한 번, repeat는 기존 예약 업무처럼 time·weekdays에 */
export interface ChatReservation {
  id: string
  kind: 'once' | 'repeat'
  text: string
  /** 보낼 방 (비면 전체 방) */
  room: string | null
  attachments?: Attachment[]
  /** once: 보낼 시각(ms) */
  at?: number
  /** repeat: HH:MM */
  time?: string
  /** repeat: 0=일 ~ 6=토 */
  weekdays?: number[]
  enabled: boolean
  lastRunDate: string | null
  /** 반복으로 보낸 횟수 */
  sentCount: number
  /** 만들 때 '받는 업무'에 보인 값 — 보낼 시각에 진행 중이거나 끝난 지 3일 안이면 그 업무, 아니면 새 일 (다시 짐작하지 않는다) */
  taskTarget?: ChatTaskTarget
  /** 앱이 꺼져 있어 보낼 시각을 놓쳤다 — 앱을 켜면 보낼지 묻는다 (반복은 다음 날이 되면 저절로 풀린다) */
  isMissed?: boolean
  /** 놓친 보낼 시각 */
  missedAt?: number
  createdAt: number
}

export type ChatReservationInput = Omit<ChatReservation, 'lastRunDate' | 'sentCount' | 'createdAt' | 'isMissed' | 'missedAt'>

export interface ChatSearchHit {
  message: ChatMessage
  /** 방 안에서 지금 화면에 불러온 범위 밖이면 true (그 메시지까지 불러와야 한다) */
  isOld: boolean
}

/** 방 하나의 대화 한 쪽 (이전 대화 더 보기) — messages는 id 오름차순 */
export interface ChatPage {
  messages: ChatMessage[]
  /** 이보다 앞선 글이 더 있는지 */
  hasMore: boolean
  /** 방 전체 글 수 ("이전 대화 더 보기 (1,240개)") */
  total: number
  /** opts.media로 물었을 때만: 방 전체의 그 종류 첨부 수와, 물어본 때 방의 마지막 글 id. 예전 PC는 media를 몰라 없다 */
  media?: { total: number; lastId: number }
}

/** approved·rejected: 결재 승인·반려 / answered: 질문에 답함 / skipped: 질문 넘김 / canceled: 세션 쪽에서 사라짐 */
/** withdrawn: 대표가 직접 새 지시를 해서 거둠 · superseded: 같은 직원의 새 글 질문으로 바뀜 */
export type ChatApprovalResult = 'approved' | 'rejected' | 'answered' | 'skipped' | 'canceled' | 'withdrawn' | 'superseded'

export interface ChatApproval {
  id: string
  result?: ChatApprovalResult
  /** 질문에 단 답 (answered일 때) */
  answer?: string
}

export type ThemeId = 'wood' | 'mint' | 'night' | 'pastel'
/** 낮밤: 시간 따라·낮·저녁·밤 */
export type DayNight = 'auto' | 'day' | 'evening' | 'night'

export type BudgetPeriod = 'day' | 'week' | 'month'
/** 기간별 토큰 상한 (0 = 제한 없음) */
export type TokenBudget = Record<BudgetPeriod, number>

/** 보고 말투: 쉬운 말(기본, 비개발자용) · 전문가(용어·경로 그대로) */
export type ReportStyle = 'easy' | 'expert'

/** 빠른 대화 시작 창에서 고른 값 */
export interface QuickChatInput {
  provider: AiProvider
  /** 작업 폴더 (없으면 홈 폴더) */
  cwd?: string
  approvalMode: ApprovalMode
  /** 쓸 AI 종류 (없으면 'default'). 고른 엔진에 맞지 않는 값은 'default'로 바뀐다 */
  model?: ModelChoice
}

/** 빠른 대화 관리 창: 빠른 대화 사용량 합계(업무 수당과 따로) + 대화마다 AI 세션 파일 크기(바이트, 못 찾으면 0) */
export interface QuickChatStats {
  usage: { costUsd: number; tokensIn: number; tokensOut: number }
  sizes: Record<string, number>
  /** 대화(임시 직원 id)마다 사용량 누적 합계 — 쓴 적 없는 대화는 빠진다 (옛 PC는 없음) */
  perChat?: Record<string, { costUsd: number; tokensIn: number; tokensOut: number }>
}

/** 지금 아무 효과가 없어 설정 화면·비서·휴대폰에서 바꾸지 않는 설정 (12-06). 값은 옛 데이터 옮기기용으로 남기고 updateSettings가 버린다 */
export const RETIRED_SETTINGS = ['theme', 'plants', 'isChatterOn'] as const satisfies readonly (keyof Settings)[]

export interface Settings {
  /** 월 비용 예산 — 토큰 예산과 함께 보조 지표로 남긴다 */
  monthlyBudgetUsd: number
  tokenBudget: TokenBudget
  /** 옛 사무실 색 — 지금 사무실 그림은 읽지 않는다 (RETIRED_SETTINGS) */
  theme: ThemeId
  /** 사무실 그림의 낮·밤 (바깥 UI 화면 모드 uiMode와 따로). 사무실 보기 '사무실 설정'에서 바꾼다 */
  dayNight: DayNight
  /** 바깥 UI 화면 모드 — 'system'이면 기기의 라이트·다크를 따른다 */
  uiMode: UiMode
  /** 바깥 UI 화면 테마 — 'classic' 기존 디자인, 'game' 도트 게임 테마. 설정 '화면 테마'에서 바꾼다 */
  uiSkin: UiSkin
  /** 옛 화분 개수 — 옛 데이터 옮기기(isoMigrate)만 읽는다 (RETIRED_SETTINGS) */
  plants: number
  /** 옛 휴게실 수다 말풍선 — 지금 사무실 그림은 읽지 않는다 (RETIRED_SETTINGS) */
  isChatterOn: boolean
  /** 오래 비웠다 돌아와 비서를 열면 밤사이 요약 한 번 */
  isSecretaryBriefOn: boolean
  /** 비서가 작은 일을 해 두고, 필요할 때 먼저 묻는다 (main/officeLife.ts) */
  isSecretaryCareOn: boolean
  /** 직원끼리의 대화와 대표에게 건네는 한마디를 AI가 쓴다 */
  isStaffTalkOn: boolean
  /** 근무시간 밖이면 사무실 그림 속 쉬던 직원은 퇴근한다 (그림만 — 말을 걸면 시간 밖에도 일한다). 사무실 보기 '사무실 설정'에서 바꾼다 */
  workHours: { isEnabled: boolean; start: string; end: string }
  /** 꾸미기 모드에서 옮긴 소품 위치 (소품 키 → 기본 위치에서의 이동량) */
  layout: Record<string, { dx: number; dy: number }>
  /** 메뉴바 아이콘 */
  isTrayOn: boolean
  /** 바탕화면 비서 캐릭터 (맥 전용, 설치하면 켜져 있다) */
  isDeskPetOn: boolean
  /** 바탕화면 비서 캐릭터 키(px) — shared/deskPet.ts PET_SIZE_RANGE */
  deskPetSize: number
  /** 바탕화면 비서 캐릭터 투명도(%) — shared/deskPet.ts PET_OPACITY_RANGE */
  deskPetOpacity: number
  /** 폰 연결이 켜진 동안만 PC가 잠들지 않게 한다 (기본 꺼짐 — 폰 연결이 꺼지면 스위치가 켜져 있어도 자동으로 풀린다) */
  isKeepAwakeOn: boolean
  /** 우리 회사 정보 — 모든 직원의 새 대화 맨 앞에 붙는다 (shared/companyInfo.ts). 비어 있으면 아무 것도 안 붙는다 */
  company: CompanyInfo
  /** 로그인할 때 앱을 자동으로 켠다 (창은 숨기고 켠다 — 예약 업무가 돌도록) */
  launchAtLogin: boolean
  /** 첫 실행 안내를 마쳤는지 */
  isOnboarded: boolean
  /** 첫 실행 마법사에서 고른 기본 작업 폴더 — 고용 창의 폴더 칸을 미리 채운다 ('' = 없음). 지금 첫 실행 안내에는 폴더 단계가 없고, 예전에 고른 값만 쓴다 */
  defaultCwd: string
  /** 화면을 처음 열 때 한 번 뜨는 힌트 중 본 것 (shared/firstHints.ts FIRST_HINT_IDS) */
  seenHints: string[]
  /** '힌트 모두 끄기' */
  isHintsOff: boolean
  /** 휴대폰·PC 연결 안내의 저장값 — 연결된 기기·하던 안내·오늘 화면 카드 기록 (shared/connectGuide.ts). 휴대폰에서는 바꿀 수 없다 */
  connectGuide: ConnectGuide
  /** 업무 모드: 회사에 띄워 둘 때 게임 요소(자금·상점·레벨·말풍선)를 숨기고 대시보드로 시작한다 */
  isWorkMode: boolean
  /** 0.9.0 안내("이제 연결된 휴대폰이 PC를 전부 조작할 수 있어요")를 봤는지 — 한 번만 띄운다 */
  isFullAccessNoticeSeen: boolean
  /** 0.14.0 안내 띠("GPT 직원도 고용할 수 있어요")를 닫거나 눌렀는지 — 업데이트한 사람에게 한 번만 띄운다 */
  isProviderBannerSeen: boolean
  /** 앱 내부 AI(비서·요약·회의 정리)의 공급자. 한쪽이 로그아웃·만료되면 다른 쪽으로 넘어간다 */
  internalAi: InternalAi
  /** 앱 언어 — 'auto'면 기기 언어를 따른다(지원하지 않으면 영어). 직원 안내문·안드로이드 앱도 이 값을 읽는다 */
  language: LangSetting
  /** 데모데이: 매주 정한 시간에 회의실에서 결과물을 보여 주고 단체방에 요약 */
  demoDay: DemoDayConfig
  /** 직원이 일하며 화면을 캡처해 보고에 붙이는 걸 결재 없이 허용 (끄면 장비로 지급받은 직원만). 기본 켬 */
  staffCapture: StaffCapture
  /** 비서가 웹 검색·웹 읽기로 최신 정보를 찾아 답한다 (Claude·GPT 비서 모두). 기본 켬 */
  isSecretaryWebOn: boolean
  /** 모든 직원이 브라우저 로그인(프로필)을 하나로 같이 쓴다. 없으면 꺼짐 — 직원별 따로 */
  sharedBrowserLogin?: boolean
  /** 토큰 절약 모드: 새로 고용하는 직원의 기본값만 Haiku + 기억 짧게 (Codex는 기억만). 기존 직원은 바꾸지 않는다. 없으면 끔 */
  tokenSaverMode?: boolean
  /** 직원·비서의 답변·보고 말투. 없으면 쉬운 말 — shared/reportStyle.ts */
  reportStyle?: ReportStyle
  /** 빠른 대화에서 파일 고칠 때 결재 방식 (시작 창 기본값). 없으면 매번 묻기 */
  quickApproval?: ApprovalMode
}

/** Codex 사용률을 못 읽은 이유 — 실행 파일 없음·응답 없음·응답 해석 실패·5시간/주간 창 없음 */
export type CodexUsageNote = 'binary' | 'noResponse' | 'unreadable' | 'noWindow'

export interface OfficeSnapshot {
  staff: Staff[]
  teams: Team[]
  /** 진행 중인 프로젝트(랩)만 — 끝낸 프로젝트는 archivedLabs */
  labs: Lab[]
  /** 끝낸(보관한) 프로젝트 — endedAt이 있다. 최근에 끝낸 것부터 */
  archivedLabs?: Lab[]
  company: Company
  runs: ProcessRun[]
  tasks: Task[]
  meetings: Meeting[]
  schedules: Schedule[]
  /** 아직 확인하지 않은 예약 결과(성공·실패·놓침) — '처리 대기'에 schedule-result 종류로 올라간다 (없으면 빈 배열과 같다) */
  scheduleResults?: ScheduleResultItem[]
  /** 대화방 예약 보내기·반복 지시 */
  chatReservations?: ChatReservation[]
  /** 여러 팀·프로젝트 단체방 */
  chatGroups?: ChatGroup[]
  settings: Settings
  monthCostUsd: number
  /** Claude 구독 사용률 (직원이 일할 때 Claude가 알려 준 마지막 값) */
  planUsage: PlanUsage[]
  /** Codex(ChatGPT 플랜) 사용률 — 5시간·주간, 무료 플랜은 30일 하나. Codex에 로그인한 적이 없으면 없다 */
  codexUsage?: PlanUsage[]
  /** Codex 사용률을 못 읽은 이유 코드 (화면은 planUsage.codexNote.*로 번역). 읽었거나 Codex 미연결이면 없다 */
  codexUsageNote?: CodexUsageNote
  /** 플랜 한도가 높아 보류 중인 일 (옛 main이면 없을 수 있다) */
  planHold?: PlanHoldState
  /** 대표에게 알린 앱 안내의 최근 기록, 오래된 것부터 (옛 main이거나 아직 없으면 없다) */
  notices?: OfficeNotice[]
  /** 회사 자금 잔액 (원) */
  funds: number
  shop: ShopState
  /** 3D 사무실 꾸미기 (옛 main이면 없다) */
  office3d?: Office3dDoc
  /** 받을 수 있는 미션·업적 보상 수 */
  claimable: number
  /** 자동결재(대표 부재 중) 상태 — 앱 상단·메뉴바·설정이 같은 값을 본다 */
  autoApprove: AutoApproveState
  /** 비서 대화·확인 카드 (옛 main이면 비어 있을 수 있다) — 휴대폰 앱도 스냅샷으로 같이 받는다 */
  secretary?: SecretaryState
  /** 예시 칸에 보일 기록 맞춤 제안 (옛 main이면 없다 → 고정 예시) */
  suggest?: SuggestState
  /** 직원 대화·한마디, 비서가 묻는 것과 해 둔 일 (옛 main이면 없다) */
  life?: LifeState
  /** 직원별 /명령어 자동완성 목록 (세션을 연 적 있는 직원만 — 없으면 loadStaffCommands로 불러온다). 막힌 기본 명령은 이미 빠져 있다 */
  staffCommands?: Record<string, StaffCommand[]>
  /** 첫 업무 튜토리얼 진행 상태 (옛 main이면 없다) */
  tutorial?: TutorialSnapshot
  /** 줄 긴 직원 알림·옮기기 제안 (줄이 3건 이상이거나 30분 넘게 기다리는 카드 — 옮기기는 사람 클릭으로만, 기존 updateTask 담당 바꾸기) */
  lineAlerts?: LineAlert[]
}

/** 자동결재가 대신 처리한 한 건 (결재함 "자동 처리됨" 목록) */
export interface AutoHandled {
  id: string
  at: number
  staffId: string
  staffName: string
  /** approval = 대신 승인, answer = 질문에 대신 답함, skipped = 자율 진행이라 위험 작업을 건너뜀, plan = 자율 진행이라 기획안을 자동 승인 */
  kind: 'approval' | 'answer' | 'skipped' | 'plan'
  toolName: string
  /** 승인한 도구 요약, 또는 "질문 → 답" */
  summary: string
  /** summary를 화면 언어로 다시 만들 키+인자. 없으면(예전 기록) summary를 보인다 */
  summaryI18n?: I18nArg
  /** 요약 집계용 (수정·명령·기타). 질문은 'other' */
  category: AutoKind
}

export interface AutoApproveState {
  config: AutoApproveConfig
  /** 지금 대신 결재하는 중인지 */
  isActive: boolean
  /** 끝나는 시각 — 완전 자율은 끌 때까지라 늘 null */
  endsAt: number | null
  /** 매일 시간대인데 지금은 밖이면 다음 시작 시각 */
  startsAt: number | null
  /** 이번에 켜진 뒤 대신 처리한 수 (켜질 때마다 0부터). waited = 대기로 넘긴 건수(반려 여부와 무관) */
  counts: { edit: number; command: number; other: number; answered: number; waited: number }
}

/** Claude 플랜 사용 한도 — 토큰 수가 아니라 사용률(%)과 리셋 시각만 제공된다 */
export interface PlanUsage {
  /** five_hour · seven_day · seven_day_opus · seven_day_sonnet … */
  type: string
  /** 0~100, 모르면 null */
  percent: number | null
  /** ms, 모르면 null */
  resetsAt: number | null
  status: 'allowed' | 'allowed_warning' | 'rejected'
  updatedAt: number
}

/** 플랜 한도 이름 (사용률 창 종류) */
export const PLAN_WINDOW_LABEL: Record<string, string> = {
  five_hour: '5시간',
  seven_day: '7일',
  thirty_day: '30일',
  seven_day_opus: '7일 · Opus',
  seven_day_sonnet: '7일 · Sonnet',
  seven_day_overage_included: '7일 (추가 사용 포함)',
  overage: '추가 사용',
}

export interface HireInput {
  name: string
  role: string
  avatar: number
  /** 생략하면 'claude' */
  provider?: AiProvider
  model: ModelChoice
  cwd: string
  systemPrompt: string
  approvalMode: ApprovalMode
  teamId: string | null
  labIds?: string[]
  /** 대화 기억 길이 — 생략하면 보통 (토큰 절약 모드면 짧게) */
  memory?: MemoryLength
  /** 생각 깊이 — 생략하면 기본 (토큰 절약 모드의 GPT 직원은 낮게) */
  effort?: EffortLevel
}

export interface AgentTemplate {
  name: string
  description: string
  model: ModelChoice
  prompt: string
  source: string
}

/** 직원 기록: 날짜와 상관없이 최근 기록(logs)과 오늘 사용량(costUsd·tokens)은 따로 센다 */
export interface DailyRecord {
  staffId: string
  /** 최근 기록 (id 오름차순, 날짜와 상관없이 최근 RECORD_RECENT개) */
  logs: LogEntry[]
  /** logs보다 앞선 기록이 더 있음 (getRecordBefore로 이어 불러온다). 예전 PC는 보내지 않는다 */
  hasMore?: boolean
  costUsd: number
  tokensIn: number
  tokensOut: number
}

/** 이전 기록 한 묶음 (id 오름차순) */
export interface RecordPage {
  logs: LogEntry[]
  hasMore: boolean
}

export interface PayslipRow {
  staffId: string
  name: string
  role: string
  avatar: number
  costUsd: number
  tokensIn: number
  tokensOut: number
  tasksDone: number
}

export interface PeriodUsage {
  period: BudgetPeriod
  usedTokens: number
  limitTokens: number
}

export interface Payslip {
  month: string
  rows: PayslipRow[]
  totalUsd: number
  budgetUsd: number
  /** 그 달의 예산 토큰 (budgetTokens 기준) */
  totalTokens: number
  /** 일·주는 지금 기준, 월은 조회한 달 기준 */
  periods: PeriodUsage[]
  /** 앱 구조(새 대화 인수인계 등)로 아낀 토큰 — 추정치 */
  savedTokens: number
}

export interface HooksStatus {
  installed: boolean
  /** 외부 직원 질문을 사무실에서 받는 hook */
  isAskInstalled: boolean
  port: number
}

// ── 원격 접속 (휴대폰) — 화면에 보내는 상태에는 비밀(토큰·해시·키)이 없다 ──
/** 최근 접속 기록 한 줄 (토큰·본문은 남기지 않는다) */
export interface AccessEntry {
  at: number
  ip: string
  method: string
  /** 쿼리 문자열은 뺀 경로 */
  path: string
  status: number
  /** 오류면 오류 코드 */
  error?: string
}

export type UpnpState =
  { state: 'off' } | { state: 'trying' } | { state: 'ok'; externalAddress: string | null; isCarrierShared: boolean; isDoubleNat: boolean } | { state: 'failed'; reason: 'no_gateway' | 'refused' }

/** 원격 연결 방식: Tailscale(추천·신규 기본) · 같은 네트워크 전용 · 고급(공유기 포트 열기) */
export type RemoteMode = 'tailscale' | 'lan' | 'router'
/** Tailscale 상태: 설치 안 됨 · 로그인 필요 · 꺼짐 · 켜짐(주소 있음) */
export type TsState = 'notInstalled' | 'needsLogin' | 'stopped' | 'running'

/** Tailscale 계정 (이 PC 화면 전용) */
export interface TsAccount {
  /** 로그인 이름 (보통 이메일) */
  loginName: string
  /** 표시 이름 ('' = 없음) */
  displayName: string
}
/** 기기 종류: 휴대폰(android·iOS) · PC(macOS·windows·linux) · 그 밖/모름 */
export type TsDeviceKind = 'phone' | 'pc' | 'other'
/** 같은 계정의 다른 기기 한 대 (이 PC 화면 전용) */
export interface TsDevice {
  /** 기기 이름 (HostName, 없으면 MagicDNS 이름 앞부분, 그것도 없으면 '') */
  name: string
  /** Tailscale이 알려 준 OS 문자열 그대로 ('' = 모름) */
  os: string
  kind: TsDeviceKind
  /** 지금 켜져 있다 (제어 서버 접속 기준) */
  isOnline: boolean
}
/** 휴대폰·다른 PC로 나가는 응답과 비서(AI)가 읽는 조회 결과에서 반드시 빼는 RemoteStatus 칸 — main/remote/v2.ts stripAttachmentPaths, main/secretaryCompact.ts compactGeneric이 쓴다 */
export const TS_PRIVATE_KEYS: readonly string[] = ['tsAccount', 'tsDevices']

/** 화면에 보내는 원격 상태 — 비밀(토큰·해시·키)은 없다 */
export interface RemoteStatus {
  isEnabled: boolean
  isListening: boolean
  port: number
  host: string
  /** 휴대폰이 실제로 붙을 주소 (직접 입력 → 공유기 외부 주소 → 이 PC의 내부 주소 순) */
  connectHost: string | null
  /** 내부 주소밖에 몰라 같은 와이파이에서만 붙을 수 있는지 */
  isLanOnly: boolean
  /** 같은 네트워크 전용 모드 설정 (isLanOnly와 달리 사용자가 고른 모드 — 켜면 공유기 포트를 열지 않고 내부 주소에만 귀를 연다) */
  lanOnly: boolean
  /** 예전 사용자에게 전용 모드 안내를 아직 안 보여 줬는지 (true면 한 번 보여 주고 dismissRemoteLanNotice 호출) */
  isLanNoticePending: boolean
  /** 연결 방식 (lanOnly는 mode === 'lan'과 같다) */
  mode: RemoteMode
  /** Tailscale 상태 (mode가 tailscale일 때 3초마다 다시 읽는다 — refreshRemoteTailscale) */
  tsState: TsState
  /** running일 때 이 PC의 Tailscale 주소 (100.64/10) */
  tsAddress: string | null
  /** MagicDNS 이름 (표시용) */
  tsName: string | null
  /** 이 PC에 로그인한 Tailscale 계정 — 이 PC 화면 전용 (휴대폰·다른 PC로 나가는 응답에서는 빠진다: TS_PRIVATE_KEYS). 읽지 못했거나 Tailscale이 꺼져 있으면 null·없음 = '모름' */
  tsAccount?: TsAccount | null
  /** 같은 계정으로 로그인한 다른 기기 (이 PC 제외) — 이 PC 화면 전용. 읽지 못했으면 null·없음 = '모름' (빈 배열은 '없음') */
  tsDevices?: TsDevice[] | null
  /** 예전 사용자에게 Tailscale 안내를 아직 안 보여 줬는지 (true면 한 번 보여 주고 dismissRemoteTsNotice 호출) */
  isTsNoticePending: boolean
  fingerprint: string | null
  upnp: UpnpState
  /** 켜기 실패 (포트를 이미 다른 프로그램이 씀 등) */
  error: 'port_in_use' | 'start_failed' | 'no_network' | null
  /** 잠금(한 곳 또는 전체)이 걸려 있으면 가장 늦게 풀리는 시각 */
  lockedUntil: number | null
  recentAccess: AccessEntry[]
  /** 지금 토큰으로 휴대폰이 붙은 적이 있는지 (있으면 새 휴대폰은 QR 다시 만들기로) */
  isTokenUsed: boolean
  /** 연결된(승인받아 기기 토큰을 받은) 휴대폰 목록 — 여러 대가 동시에 붙고 각각 끊을 수 있다 (revokeRemotePhone) */
  phones: PhoneSlotView[]
  /** 휴대폰이 마지막으로 접속한 시각 (메모리만 — PC 앱을 다시 켜거나 새 QR을 만들면 null). 요청마다 화면에 알리지는 않는다 */
  phoneSeenAt: number | null
  /** 저장된 연결 키를 읽지 못해 새로 만들었는지 — 휴대폰은 새 QR로 다시 연결해야 한다 */
  isKeyRegenerated: boolean
  /** 항상 true — 전체 기능 스위치는 없앴다(원격이 켜져 있으면 v2를 바로 쓴다). 모바일 미리보기 셸이 이 모양으로 상태를 만들고, 이미 나간 화면 묶음이 읽어도 깨지지 않게 남긴다 */
  isFullAccess: true
  /** QR을 지금 보여 줄 수 있는지 (토큰 원문이 메모리에 있음 — 휴대폰이 이 토큰으로 처음 붙으면 false) */
  isQrReady: boolean
  /** 지금 열린 짝짓기 창의 종류 (닫혀 있으면 null) — 사용자가 코드를 끄면 화면도 코드를 거둔다. 연결 성공·코드 3번 틀림으로는 닫히지 않는다 */
  pairOpen: PairKind | null
  /** 코드를 3번 틀려 새 코드로 바뀐 마지막 시각 (코드 자체는 싣지 않는다 — 화면이 이 값이 바뀌면 새 코드를 다시 읽는다) */
  pairRotatedAt: number | null
  /** 지금 QR(휴대폰 토큰)이 만료되는 시각 — 5분. 이미 연결된 휴대폰 토큰이거나 QR이 없으면 null (예전 PC·미리보기 셸은 없음) */
  qrExpiresAt?: number | null
  /** 승인을 기다리는 새 휴대폰 — 있으면 PC 화면에 승인 창을 띄우고 remoteDecideDevice로 결정한다 (없으면 null) */
  deviceRequest?: RemoteDeviceRequest | null
  /** 마지막 휴대폰 연결 실패 (PC 화면 띠). at이 바뀌면 새 실패 */
  lastConnectFail?: RemoteConnectFail | null
}

/** 승인을 기다리는 새 휴대폰 (원격 상태 deviceRequest) */
export interface RemoteDeviceRequest {
  /** remoteDecideDevice에 넘길 id */
  id: string
  /** 휴대폰 주소 (표시용) */
  ip: string
  /** 연결 코드로 짝지었으면 휴대폰이 알려 준 이름, QR이면 null */
  label: string | null
  /** QR로 왔는지 연결 코드로 왔는지 */
  via: 'qr' | 'code'
  requestedAt: number
  /** 이때까지 결정하지 않으면 거절(approval_timeout) */
  expiresAt: number
}

/** 휴대폰 연결 실패 이유: 연결 코드 틀림 · QR 만료 · PC에서 반려 · 승인 시간 초과 */
export type RemoteConnectFailReason = 'wrong_code' | 'qr_expired' | 'denied' | 'approval_timeout'

export interface RemoteConnectFail {
  reason: RemoteConnectFailReason
  at: number
  ip: string | null
  /** wrong_code: 코드가 바뀌기 전까지 남은 기회 (모르면 없음) */
  remaining?: number
}

/** 연결 통로 자동으로 고치기 결과. ok면 port가 새 통로 번호. reason — not_enabled: 원격이 꺼져 있음 · no_free_port: 빈 번호를 못 찾음 · start_failed: 새 번호로도 켜지 못함 */
export type RemoteAutoFixResult = { ok: true; port: number; status: RemoteStatus } | { ok: false; reason: 'not_enabled' | 'no_free_port' | 'start_failed'; status: RemoteStatus }

/** 지금 보여 줄 연결 QR (토큰이 담겨 있으므로 화면에만, 파일·클립보드로 남기지 않는다) */
/** 짝짓기 성공 결과: 연결된 PC + 눈으로 확인할 지문 앞 8자리 */
export type PeerPairResult = PeerView & { fingerprint: string }

export interface RemoteQr {
  image: string
  host: string
  /** 같은 와이파이에서 쓰는 이 PC의 주소 (외부 주소와 같으면 null) */
  lan: string | null
  port: number
  /** 이 QR이 만료되는 시각 (5분, 모르면 null — 예전 PC는 없음) */
  expiresAt?: number | null
}

export interface OfficeApi {
  /** 앱이 도는 OS (process.platform: 'darwin' · 'win32' …) — 화면 문구·여백을 OS에 맞춘다 */
  readonly platform: string
  /** OS 버전 (macOS 15.1 · Windows 10.0.26100 …) — 피드백 이슈에 채운다. 휴대폰 원격 화면은 빈 문자열 */
  readonly osVersion: string

  /** 원격 접속(휴대폰): 상태·켜기/끄기·QR 다시 만들기(이전 토큰 폐기)·지금 QR·연결 주소 */
  remoteStatus(): Promise<RemoteStatus>
  setRemoteEnabled(isEnabled: boolean, port?: number): Promise<RemoteStatus>
  regenerateRemoteQr(): Promise<RemoteStatus>
  /** 연결된 휴대폰 한 대만 끊는다 (다른 휴대폰은 그대로). 없는 id면 아무 일도 없다 */
  revokeRemotePhone(phoneId: string): Promise<RemoteStatus>
  remoteQr(): Promise<RemoteQr | null>
  setRemoteHost(host: string): Promise<RemoteStatus>
  setRemoteLanOnly(isLanOnly: boolean): Promise<RemoteStatus>
  /** 연결 방식 바꾸기. 열린 연결은 끊기고 새 주소로 다시 열린다 (토큰은 그대로) */
  setRemoteMode(mode: RemoteMode): Promise<RemoteStatus>
  /** Tailscale 상태를 지금 다시 읽고 상태를 돌려준다 (Tailscale 모드 화면이 3초마다 부른다) */
  refreshRemoteTailscale(): Promise<RemoteStatus>
  dismissRemoteTsNotice(): Promise<RemoteStatus>
  /** Tailscale 앱 열기 (고정 대상만 — 맥 `open -a Tailscale`, 윈도우 Program Files의 tailscale-ipn.exe). 못 열면 이유를 돌려준다. PC에서만 */
  openTailscaleApp(): Promise<{ ok: true } | { ok: false; reason: 'not_installed' | 'failed' | 'unsupported' }>
  dismissRemoteLanNotice(): Promise<RemoteStatus>
  /** 연결 통로 충돌(error 'port_in_use') [자동으로 고치기]: 빈 통로 번호를 골라 설정을 바꾸고 다시 켠다. PC에서만 (원격 v2는 open_on_pc) */
  remoteAutoFixPort(): Promise<RemoteAutoFixResult>
  /** 새 휴대폰 연결 승인(true)·반려(false). id는 RemoteStatus.deviceRequest.id — 이미 끝났거나 다른 요청이면 false. PC에서만 */
  remoteDecideDevice(id: string, isApproved: boolean): Promise<boolean>

  /** 다른 PC 연결 (docs/specs/multi-pc-protocol.md). B컴: 짝짓기 창 열기(시간 제한 없음, 코드·지문)·닫기, 이 PC에 연결된 PC 슬롯 목록·해제. 휴대폰용(kind 'phone')은 QR 옆에 코드를 보여 준다 */
  peerPairStart(kind?: PairKind): Promise<PairWindowView>
  peerPairClose(): Promise<void>
  peerSlots(): Promise<PeerSlotView[]>
  peerRevokeSlot(slotId: string): Promise<void>
  /** 다른 PC의 '화면 보기' 요청을 이 창 안에서 물을지. true면 새 요청에 네이티브 상자를 띄우지 않고 대기(PeerSlotView.viewPending)로 둔다(알림은 뜬다). false면 남은 요청을 네이티브 상자로 묻는다 — 창이 닫히거나 새로고침돼도 false로 돌아간다. PC에서만 */
  peerHoldViewAsk(isHeld: boolean): Promise<void>
  /** 대기 중인 '화면 보기' 요청을 허락(true)·거절(false). 이미 정했거나 없는 슬롯이면 false. PC에서만 */
  peerDecideView(slotId: string, isAllowed: boolean): Promise<boolean>
  /** A컴: IP(Tailscale 주소)+코드로 짝짓기 → 연결된 PC · 목록 · 끊기(B컴에도 알림) · 다시 연결 */
  peerPairConnect(host: string, port: number, code: string): Promise<PeerPairResult>
  peerList(): Promise<PeerView[]>
  peerUnpair(peerId: string): Promise<void>
  peerReconnect(peerId: string): Promise<void>

  /** 비서 (docs/specs/secretary.md): 말 보내기 · 확인 카드 실행(첨삭은 고른 수정본·고친 값과 함께) · 카드 취소 · 대화 지우기. 대화는 스냅샷 secretary로 받는다 */
  /** 줄이 꽉 찼거나 너무 잦으면 받지 않고 ok:false — 화면은 입력창에 글을 남긴다 */
  /** attachments: saveAttachments로 저장한 첨부 (id로 저장소에서 다시 찾는다 — 20MB 넘는 것·10개 넘는 것은 빼고 결과 dropped로 알린다). 글 없이 첨부만 보내도 된다 */
  /** mode now = 답하는 중이면 그 답을 멈추고 먼저 답한다 (끼어들기). 기본 wait = 차례를 기다린다 */
  /** place: 말한 창의 이름 ('이거'가 무엇인지 비서가 알게) */
  secretaryAsk(text: string, attachments?: Attachment[], mode?: ChatSendMode, place?: string): Promise<SecretaryAskResult>
  /** 사무실을 보는 동안: 직원끼리 나눌 이야기가 적으면 미리 써 둔다 (shared/officeLife.ts) */
  prepareTalks(): Promise<void>
  /** 그 이야기를 사무실에서 나눴다 */
  talkTold(id: string): Promise<void>
  replyWord(id: string, reply: LifeReply): Promise<void>
  /** 비서가 물은 것에 답하거나(yes·no), 해 둔 일을 되돌린다(undo) */
  careAct(id: string, action: CareAction): Promise<void>
  officeStory(): Promise<DayStory>
  /** 차례를 기다리는 질문 빼기 · 대기 질문을 하나로 합쳐 묻기 (이미 답을 시작했으면 false) */
  secretaryCancelQueued(msgId: number): Promise<boolean>
  secretaryMergeQueued(): Promise<boolean>
  /** 보낸 질문 취소: 기다리면 빼고(retracted), 답하는 중이면 멈춘다(canceled) */
  secretaryCancelAsk(msgId: number): Promise<CancelSentResult>
  /** 지금 하는 답 중지 — 대화는 그대로 */
  secretaryStop(): Promise<boolean>
  /** 상한에 걸려 멈춘 안내의 [이어서 하기] — 앞 시도에서 한 일을 넘겨 새로 답한다 (비서가 쉬고 있을 때만) */
  secretaryResume(noticeId: number): Promise<SecretaryResumeResult>
  secretaryRun(cardId: string, options?: SecretaryRunOptions): Promise<SecretaryCard | null>
  secretaryCancel(cardId: string): Promise<void>
  secretaryClear(): Promise<void>
  /** 비서 화면을 열었다 — 오늘 처음이거나 오래 비웠다 돌아왔다면 매일 요약을 대화에 올린다 */
  secretaryOpened(): Promise<void>
  /** 비서 카드 모음 '완료·보관' 전체: 처리가 끝난 카드(완료·실패·취소·만료·대체)를 최근부터 limit개(기본 50, 최대 200). beforeId(메시지 id)보다 앞선 것만. 보관 기간(30일) 안의 것만 */
  secretaryCardHistory(opts?: { beforeId?: number; limit?: number }): Promise<SecretaryCardPage>
  onRemoteStatus(cb: (status: RemoteStatus) => void): () => void
  snapshot(): Promise<OfficeSnapshot>
  /** 첫 업무 튜토리얼 (모의 진행 — AI 호출 없음): 시나리오 시작(연습 회사가 없으면 만든다) · 진행(화면이 본 일·건너뛰기·지금 보기·끝내기) · 연습 회사 정리 */
  tutorialStart(scenario: TutorialScenario): Promise<void>
  tutorialAct(input: TutorialInput): Promise<void>
  tutorialCleanup(): Promise<void>
  hire(input: HireInput): Promise<Staff>
  /** 직원 마켓 채용 (파일 가져오기와 같은 검증·채용 길). provider를 빼면 PC가 준비된 엔진으로 정한다 */
  hireMarket(id: string, provider?: AiProvider): Promise<PackResult>
  fire(staffId: string): Promise<void>
  updateStaff(staffId: string, patch: { teamId?: string | null; name?: string; role?: string; model?: ModelChoice; avatar?: number; systemPrompt?: string; cwd?: string; memory?: MemoryLength; effort?: EffortChoice; fast?: boolean }): Promise<void>
  /** text가 /명령이면 세션에 그대로 보낸다. /clear는 새 대화로, 막힌 기본 명령은 보내지 않고 직원 기록에 안내를 남긴다 */
  /** opts.isAutonomous: 자율 진행(묻지 않고 끝까지)으로 맡긴다 — PC에서만 */
  /** opts.replyTo: 답장할 원래 기록 id (이 직원의 기록이 아니거나 /명령이면 무시하고 보통 말로 보낸다) */
  instruct(staffId: string, text: string, attachments?: Attachment[], opts?: { isAutonomous?: boolean; replyTo?: number }): Promise<void>
  /** 이 직원의 /명령어 목록을 (아직 없으면) 불러온다. 결과는 스냅샷 staffCommands로 온다 */
  loadStaffCommands(staffId: string): Promise<void>
  saveAttachments(files: UploadFile[]): Promise<Attachment[]>
  openAttachment(id: string): Promise<void>
  /** 비서가 찾은 파일 열기(open)·폴더에서 보기(reveal) — 찾기 결과 id로만, PC 앞에서만 */
  openFoundFile(id: string, how: 'open' | 'reveal'): Promise<void>
  /** 지식 창고 연결 문서 열기(허용 형식이 아니면 폴더에서 보기) — 지식 id로만, PC 앞에서만 */
  openKnowledgeDoc(id: string): Promise<void>
  /** 아티팩트 전체 (최신 순) */
  artifactList(): Promise<ArtifactInfo[]>
  artifactVersions(id: string): Promise<ArtifactVersionInfo[]>
  /** 크게 보기용 정보 — version을 생략하면 최신. 없으면 null */
  artifactOpen(id: string, version?: number): Promise<ArtifactView | null>
  /** 기본 브라우저로 연다 (PC 전용) */
  artifactOpenExternal(id: string, version?: number): Promise<void>
  /** 파일 위치를 연다 (PC 전용) */
  artifactReveal(id: string, version?: number): Promise<void>
  /** 하던 일을 멈춘다. 지시를 같이 주면 멈춘 뒤 바로 그 지시를 받는다 (끼어들기) */
  interrupt(staffId: string, text?: string, attachments?: Attachment[], opts?: { replyTo?: number }): Promise<void>
  /** 대기 메시지 처리: now = 하던 일을 멈추고 바로 전한다 (끼어들기), cancel = 보내지 않고 지운다 */
  waitingAction(staffId: string, messageId: string, action: 'now' | 'cancel'): Promise<void>
  /** 보낸 말 하나 취소: 시작 전이면 회수, 처리 중이면 그 말만 멈춘다 (원래 하던 일은 이어 간다) */
  cancelSent(staffId: string, ref: SentRef): Promise<CancelSentResult>
  /** 직원 대화를 Claude Code(터미널)에서 이어서 연다. 못 열면 이유 문장, 열었으면 '' */
  resumeInTerminal(staffId: string): Promise<string>
  /** 직원 엔진(Claude ↔ GPT)을 바꾼다. 쉬는 중·새 엔진 준비됐을 때만, 대화는 새로 시작 (PC 전용) */
  changeEngine(staffId: string, provider: AiProvider): Promise<EngineChangeResult>
  /** 새 빠른 대화 — 임시 직원을 만든다 (인원·책상·수당 제외). 대화는 room 'quick:<직원 id>'의 sendChat으로 */
  startQuickChat(input: QuickChatInput): Promise<Staff>
  /** 빠른 대화 닫기 — 일을 멈추고 기록은 보관 */
  closeQuickChat(staffId: string): Promise<void>
  /** 빠른 대화 삭제 — 대화 기록·AI 세션 파일·임시 직원을 함께 지운다 (되돌릴 수 없음) */
  deleteQuickChat(staffId: string): Promise<void>
  /** 빠른 대화 관리 창 — 사용량 합계와 대화마다 세션 파일 크기 (읽기만) */
  quickChatStats(): Promise<QuickChatStats>
  decide(approvalId: string, allow: boolean): Promise<boolean>
  /** 결재를 '사유와 함께 수정 요청'으로 되돌린다 — 직원은 사유를 받아 고쳐서 다시 올린다. 이미 끝난 결재면 false. 사유가 비면 오류 */
  requestRevision(approvalId: string, reason: string): Promise<boolean>
  /** 예약 결과를 '확인했어요' 처리해 처리 대기에서 내린다 (여러 건 한꺼번에). 내린 건수 */
  ackScheduleResults(runIds: string[]): Promise<number>
  /** 지시문으로 다듬기 — 원문은 그대로, 다듬은 안을 돌려준다 (누를 때만 AI 호출) */
  refineInstruction(text: string, purpose?: 'memo' | 'task' | 'chat'): Promise<RefineResult>
  /** 사무실 배치를 파일로 저장 (저장 창). 창을 닫으면 ok:false */
  layoutSave(): Promise<LayoutSaveResult>
  /** 배치 파일 고르기 → 바꾸기 전 미리 보기 (취소하면 null, 다른 종류의 파일이면 오류) */
  layoutPreview(): Promise<LayoutPreview | null>
  /** 미리 본 배치로 바꾼다 (안 가진 가구는 빼고 놓는다) */
  layoutApply(previewId: string): Promise<LayoutApplyResult>
  /** 방금 전 배치로 되돌릴 수 있는지 */
  layoutUndoInfo(): Promise<{ available: boolean; at: number | null }>
  /** 방금 전 배치로 되돌린다 */
  layoutUndo(): Promise<boolean>
  getRecord(staffId: string): Promise<DailyRecord>
  /** beforeId보다 앞선 기록 limit개 (기본 RECORD_PAGE) — 업무 패널에서 위로 올릴 때 */
  getRecordBefore(staffId: string, beforeId: number, limit?: number): Promise<RecordPage>
  listAgentTemplates(cwd: string): Promise<AgentTemplate[]>
  pickFolder(): Promise<string | null>
  hooksStatus(): Promise<HooksStatus>
  setHooksInstalled(installed: boolean): Promise<HooksStatus>
  setAskHookInstalled(installed: boolean): Promise<HooksStatus>

  createTeam(name: string, color: string): Promise<Team>
  updateTeam(teamId: string, patch: { name?: string; color?: string; leadId?: string | null; floor?: number; description?: string }): Promise<void>
  deleteTeam(teamId: string): Promise<void>
  /** from 팀의 직원·카드를 into 팀으로 옮기고 from 팀을 없앤다 (한 번에) */
  mergeTeams(fromTeamId: string, intoTeamId: string): Promise<{ movedStaff: number; movedTasks: number }>
  /** 직원 배치 바꾸기: 팀 옮기기와 랩 넣고 빼기를 한 번에 (랩은 지금 멤버에 더하고 빼기만 — 다른 멤버는 그대로) */
  moveStaff(staffId: string, move: { teamId?: string | null; joinLabIds?: string[]; leaveLabIds?: string[] }): Promise<void>

  // 참고 문서는 setRefDocs로만 바꾼다 (경로 검사·상한·세션 다시 열기를 한 곳에서)
  createLab(input: Omit<Lab, 'id' | 'refDocs' | 'isPractice' | 'endedAt'>): Promise<Lab>
  createChatGroup(input: Omit<ChatGroup, 'id'>): Promise<ChatGroup>
  deleteChatGroup(id: string): Promise<void>
  updateLab(labId: string, patch: Partial<Omit<Lab, 'id' | 'refDocs' | 'isPractice' | 'endedAt'>>): Promise<void>
  /** 줄을 지운다 (연습 회사 정리용). 화면의 '프로젝트 끝내기'는 archiveLab */
  deleteLab(labId: string): Promise<void>
  /** 프로젝트 끝내기 = 보관. 진행 중인 업무·절차가 있으면 BlockedError('lab_busy'). 이미 끝낸 프로젝트면 그대로 돌려준다 */
  archiveLab(labId: string): Promise<Lab>
  /** 끝낸 프로젝트 다시 열기 */
  unarchiveLab(labId: string): Promise<Lab>

  /** 참고 문서 목록 전체를 저장한다. 저장된(정규화된) 목록과 받지 않은 입력을 돌려준다 */
  setRefDocs(target: RefDocTarget, docs: string[]): Promise<RefDocsSaveResult>
  /** 참고 문서로 쓸 파일 고르기 (여러 개) */
  pickFiles(): Promise<string[]>
  /** 이 중 없는 파일 */
  missingFiles(paths: string[]): Promise<string[]>
  /** 상태 보드 '재검토 필요': 검토 커밋이 있는 카드만 task id → 값 (없는 카드는 판단 불가). HEAD를 읽으므로 비동기 */
  taskReReviews(): Promise<Record<string, ReReview>>

  fireExternal(staffId: string): Promise<boolean>
  recruitExternal(staffId: string, input: { role: string; model: ModelChoice; teamId: string | null; approvalMode: ApprovalMode }): Promise<Staff | null>

  equipmentCatalog(cwd: string): Promise<EquipmentCatalog>
  /** claude.ai 커넥터·인증 상태를 다시 확인하고(잠깐 Claude를 띄워 묻는다) 목록을 돌려준다 */
  refreshEquipment(cwd: string, provider?: AiProvider): Promise<EquipmentCatalog>
  /** 직접 추가한 연결 도구 (편집용 — env·headers 포함이라 PC 전용) */
  customMcpList(): Promise<CustomMcp[]>
  /** 직접 추가·수정 (prevName = 고칠 항목 이름). 형식이 틀리면 invalid_args */
  saveCustomMcp(input: CustomMcpInput, prevName?: string): Promise<CustomMcp[]>
  deleteCustomMcp(name: string): Promise<CustomMcp[]>
  setEquipment(staffId: string, equipment: Equipment): Promise<void>
  /** 직원 설정 '어디까지 맡길까요?' — 결재 방식과 도구 줄을 한꺼번에 (PC에서만) */
  setTrust(staffId: string, trust: TrustId): Promise<void>

  // ── 고장 도우미 (2.0) ──
  /** 연결 점검: 인터넷→프로그램→로그인→짧은 시험→브라우저 잠금 5단계 결과 (직원 종류에 맞게) */
  faultCheck(staffId: string): Promise<CheckStep[]>
  /** [다시 시작]: 그 직원 세션을 닫고 멈춘 일을 이어서 시작 */
  faultRestart(staffId: string): Promise<void>
  /** [{이름}에게서 풀기]: 쉬는 직원이 잡은 공용 브라우저 잠금 풀기 — 풀었으면 true, 일하는 중이면 false */
  faultReleaseBrowserLock(staffId: string): Promise<boolean>
  /** [나중에]: 고장 카드 닫기 */
  faultDismiss(staffId: string): Promise<void>
  /** [문제 알리기]: 이슈 글 초안 (제목·본문, 가려진 오류 줄 포함) */
  faultReportDraft(staffId: string): Promise<{ title: string; body: string }>

  // ── 능력 추가 (2.0): 외부 스킬 가져오기 — 살펴보기 → 승인해야 설치 ──
  skillPickZip(): Promise<string | null>
  skillPrepare(source: SkillImportSource): Promise<PrepareResult>
  /** 승인: 검사 결과를 본 대표가 PC 창에서 누를 때만 1회용 표를 준다 (준비 → 승인 → 설치) */
  skillGrant(req: GrantRequest): Promise<GrantResult>
  skillApprove(req: ApproveRequest): Promise<ApproveResult>
  skillCancel(importId: string): Promise<void>
  skillImported(): Promise<ImportedSkill[]>
  skillRemove(name: string, where?: { scope?: 'user' | 'project'; projectDir?: string }): Promise<boolean>
  /** 기본 제공 '문서 만들기' 능력(워드·엑셀·PPT) 목록과 설치 여부 */
  skillBuiltinList(): Promise<{ name: string; description: string; installed: boolean }[]>
  /** 기본 제공 능력도 같은 살펴보기·승인 길로 설치한다 */
  skillBuiltinPrepare(name: string): Promise<PrepareResult>

  // ── 서비스 연결 (2.0): 10곳 ──
  serviceList(): Promise<ServiceView[]>
  serviceConnect(input: { id: string; token?: string; scope: 'all' | string[]; confirmBeforeWrite: boolean; readOnly?: boolean }): Promise<ConnectResult>
  serviceCheck(id: string): Promise<ServiceCheckResult>
  serviceDisconnect(id: string): Promise<ServiceView[]>

  // ── 문서 받기 (2.0): docx·xlsx·pptx ──
  /** 간단 미리보기 (id = 첨부 id 또는 비서가 찾은 파일 id). 내려받기는 PC는 docSave, 폰은 /v2/files/{id} */
  docPreview(id: string): Promise<DocPreviewResult>
  /** 저장 창으로 고른 곳에 복사 — 저장한 경로, 취소면 null (PC 전용) */
  docSave(id: string): Promise<string | null>

  claudeStatus(): Promise<ClaudeStatus>
  providerStatus(): Promise<ProvidersStatus>
  openClaudeLogin(): Promise<void>
  /** Codex ChatGPT 로그인: 브라우저를 열고 인증이 끝날 때까지 기다린다. 성공이면 '', 실패면 사유 */
  openCodexLogin(): Promise<string>
  /** 외부 직원의 대화를 복사한 분신에게 지시 (원래 창은 그대로) */
  forkExternal(staffId: string, text: string, attachments?: Attachment[]): Promise<Staff | null>

  listManuals(): Promise<Manual[]>
  saveManual(input: ManualInput, previousPath?: string): Promise<Manual>
  deleteManual(path: string): Promise<void>
  /** 적은 말로 팀·직원 초안을 만든다 (AI 한 번, 저장하지 않음 — 확인한 뒤 화면이 createTeam·hire로 만든다) */
  draftTeam(input: TeamDraftInput): Promise<TeamDraft>
  /** 적은 말로 프로젝트 초안을 만든다 (AI 한 번, 저장하지 않음 — 확인한 뒤 hire·startGoal(plan)로 만든다) */
  draftProject(input: ProjectDraftInput): Promise<ProjectDraft>
  /** 한마디로 직원·첫 업무·반복할 일 초안을 만든다 (AI 한 번, 저장하지 않음) */
  draftCompany(input: CompanyDraftInput): Promise<CompanyDraft>
  /** 업무 지침을 대신 써 준다 (AI 한 번, 저장하지 않음) */
  draftGuide(input: GuideDraftInput): Promise<string>
  /** 직원 설정에서 바꿀 값을 말에서 찾아 준다 (AI 한 번, 저장하지 않음). isAutonomous: 화면이 들고 있는 '중간 확인 없이' 값 */
  draftStaffChange(staffId: string, request: string, isAutonomous: boolean): Promise<StaffChange>
  /** 직원에게 매뉴얼 초안을 맡긴다 (저장하지 않고 양식에 채울 내용을 돌려줌) */
  draftManual(staffId: string, request: string, kind: ManualKind): Promise<Pick<ManualInput, 'name' | 'title' | 'description' | 'body' | 'steps'>>
  /** 개인 매뉴얼 교육: 직원 목록을 통째로 정한다 */
  trainStaff(manualName: string, staffIds: string[]): Promise<void>
  /** 프로세스 매뉴얼 교육: 랩·팀 목록을 통째로 정한다 */
  trainGroups(manualName: string, labIds: string[], teamIds: string[]): Promise<void>
  startRun(input: { manualName: string; scope: { kind: 'lab' | 'team'; id: string }; input: string; attachments?: Attachment[]; taskId?: string | null; replyTo?: { staffId: string; logId: number } }): Promise<ProcessRun | null>
  /** 확인 단계: approve = 다음으로, 피드백을 주면 그 단계를 다시 */
  reviewRun(runId: string, approve: boolean, feedback: string): Promise<boolean>
  stopRun(runId: string): Promise<void>
  /** 실패한 절차(status failed)를 실패한 단계부터 다시 — 처음부터는 startRun */
  retryRun(runId: string): Promise<void>

  workChanges(staffId: string): Promise<WorkChanges>
  suggestCommitMessage(staffId: string): Promise<string>
  commitChanges(staffId: string, message: string): Promise<{ ok: boolean; output: string }>
  /** 작업 시작 시점 이후 이 직원이 바꾼 파일 요약 */
  workRevertInfo(staffId: string): Promise<WorkRevertInfo>
  /** 이 직원이 바꾼 파일만 작업 시작 시점으로 되돌린다 (다른 직원이 바꾼 파일은 그대로) */
  revertWork(staffId: string): Promise<{ ok: boolean; output: string; restored: number }>
  pushAndCreatePr(staffId: string, title: string, body: string): Promise<{ ok: boolean; output: string }>

  /**
   * isAutonomous(자율 진행) 켜기는 PC에서만. assigneeId: 담당을 정한 채 할 일로 · parentId: 하위 업무로(기획 childIds엔 안 넣음)
   * · start: 담당이 있으면 바로 맡긴다(= createTask + assignTask). 없는 직원·카드 id는 무시. 돌려주는 카드는 맡긴 뒤 상태
   */
  createTask(input: { title: string; detail: string; teamId: string | null; labId?: string | null; attachments?: Attachment[]; isAutonomous?: boolean; assigneeId?: string | null; parentId?: string | null; start?: boolean; doneWhen?: string; pace?: TaskPace }): Promise<Task>
  /** isAutonomous: 휴대폰에서는 끄기만 */
  updateTask(taskId: string, patch: Partial<Pick<Task, 'title' | 'detail' | 'status' | 'teamId' | 'labId' | 'assigneeId' | 'isAutonomous'>>): Promise<void>
  assignTask(taskId: string, staffId: string): Promise<void>
  deleteTask(taskId: string): Promise<void>
  /** 중복 카드를 keep 카드 하나로: 설명·첨부를 keep에 덧붙이고 나머지는 지운다 (시작 안 한 카드만) */
  /** 조건(완료 + N일 이상 지난 것 등)에 맞는 완료 카드를 한꺼번에 지우고 지운 개수를 돌려준다 */
  deleteTasks(cond: DeleteTasksCond): Promise<number>
  mergeTasks(keepId: string, mergeIds: string[]): Promise<void>
  /** 업무 보드 정리안 — 비서 확인 카드의 묶음 단계 모양 (실행하지 않음, 연습 카드 제외) */
  boardCleanupPlan(): Promise<BoardCleanupPlan>

  startMeeting(input: { topic: string; participantIds: string[]; rounds: number }): Promise<Meeting>
  answerMeetingDecision(meetingId: string, decisionId: string, answer: string): Promise<void>
  /** 진행 중인 회의를 끝낸다. wrapup이면 지금까지 나온 이야기로 회의록·결과 카드를 만들고, discard면 아무것도 남기지 않는다 */
  endMeeting(meetingId: string, mode: 'wrapup' | 'discard'): Promise<void>
  /** 회의 결과 고르기 (종료 선택 창) — 고르기 전(pending) 회의만. 처리했으면 true */
  resolveMeetingOutcome(meetingId: string, choice: MeetingOutcomeChoice): Promise<boolean>
  /** 진행 중인 카드를 멈춰 할 일로 되돌린다 (기획 카드면 기획 전체를 멈춤) */
  stopTask(taskId: string): Promise<void>
  /** 오류로 멈춘 직원에게 못 끝낸 일(카드·대화 지시)을 같은 내용으로 다시 보낸다. 다시 보낼 게 없으면 쉬는 중으로만 */
  retryFailed(staffId: string): Promise<void>
  /**
   * 검토(·완료) 카드 '다시 요청': 같은 담당에게 고칠 점(feedback)과 지난 보고를 붙여 다시 맡긴다 → 진행 중, reworkAt 표시.
   * 카드의 지난 보고(result)는 새 보고가 올 때까지 남는다. 카드 없음·담당 없음·이미 진행 중이면 오류(InvalidArgs)
   */
  reworkTask(taskId: string, feedback: string): Promise<Task>
  /** 대표가 말풍선 아래 [바꾸기]로 업무 요청 연결을 고친다 — 다른 업무(카드 id)로 · 'new' 새 업무로 · 'none' 기록 안 함. kind를 주면 추가/수정 요청 표시 (같은 업무면 표시만 바꿈) */
  moveTaskRequest(chatId: number, target: string, kind?: 'add' | 'change'): Promise<ChatMessage | null>
  /** 멈춘 기획을 다시 진행한다 */
  resumePlan(taskId: string): Promise<void>
  /** 결재 카드 '이 일 먼저': 이 기획의 단계가 담당 대기열 맨 앞에 선다 (하던 일은 끝까지). 끝난·없는 기획이면 false */
  prioritizePlan(taskId: string, isFirst: boolean): Promise<boolean>
  /** 승인된 기획을 그만둔다: 진행 중인 일을 멈추고 남은 하위 업무와 기획을 닫는다 (대화 기록·결과물은 남는다) */
  quitPlan(taskId: string): Promise<void>
  /** 업무 카드 하나를 그만둔다 (진행 중이면 멈추고 '그만둠'으로 닫음, 승인된 기획은 quitPlan과 같음). 하위 카드·완료·없는 카드면 false */
  quitTask(taskId: string): Promise<boolean>
  /** 여러 카드를 한꺼번에 그만둔다 (quitTask와 같은 규칙, 안내는 방마다 한 줄) — 닫은 수 */
  quitTasks(taskIds: string[]): Promise<number>
  /** 그만둔 카드를 그만두기 직전으로 되돌린다 (앱을 켠 뒤 그만둔 것만, 진행 중이던 일은 할 일·멈춘 기획으로) — 되돌린 수 */
  reopenQuitTasks(taskIds: string[]): Promise<number>
  reviewPlan(taskId: string, isApproved: boolean, feedback: string): Promise<boolean>
  /** 직원 질문에 답한다 (질문 문장 → 답, 여러 개 고르면 쉼표로). 답하지 않고 넘기려면 decide(id, false) */
  answerQuestion(approvalId: string, answers: Record<string, string>): Promise<boolean>
  /** 완전 자율(대표 부재 중): 지금 상태 · 대신 처리한 목록(최근 것부터) */
  autoApproveStatus(): Promise<AutoApproveState>
  /** '완전 자율' 켜기·끄기 — 켜면 끌 때까지 모든 결재를 승인한다. 켜기는 PC에서만 */
  setAutoFull(isFull: boolean): Promise<AutoApproveState>
  /** 전체 멈추기 (메뉴 막대와 같은 일): 일하는 직원을 모두 멈추고 완전 자율도 끈다 */
  stopAllWork(): Promise<{ stopped: number; autoWasOn: boolean }>
  autoApproveLog(): Promise<AutoHandled[]>
  /** 이 결재를 승인하고 같은 직원의 같은 종류 요청은 앞으로 자동 승인 (규칙을 만들 수 없는 결재면 false) */
  approveAlways(approvalId: string): Promise<boolean>
  /** "앞으로 항상 승인" 규칙 목록 · 지우기 */
  approvalRules(): Promise<ApprovalRule[]>
  deleteApprovalRule(ruleId: string): Promise<void>
  /** 회사 지식 창고: 목록(최근 순) · 쓰기/고치기(id가 있으면) · 지우기 */
  knowledgeList(): Promise<KnowledgeEntry[]>
  saveKnowledge(input: KnowledgeInput): Promise<KnowledgeEntry>
  deleteKnowledge(id: string): Promise<void>
  /** 결과물 갤러리: 끝난 업무 카드(최근 순) · 지우기 · 데모데이 지금 열기 */
  galleryList(): Promise<GalleryEntry[]>
  deleteGalleryEntry(id: string): Promise<void>
  /** 메모(노트) — docs/specs/memo.md. 목록은 지운 메모(deletedAt)도 함께 준다 */
  memoList(): Promise<MemoNoteSummary[]>
  /** 노트 한 장 + 시킨 기록(지금 상태 포함) + 쓰는 기기. 없으면 null */
  memoGet(id: string): Promise<MemoNoteDetail | null>
  /** 저장 — baseVersion이 저장된 버전과 다르면 거절하고 최신 글을 돌려준다. 새 노트는 baseVersion 0 */
  memoSave(input: MemoSaveInput): Promise<MemoSaveResult>
  /** 지우기(지운 메모 30일) · 되살리기 · 완전히 지우기 */
  memoDelete(id: string): Promise<MemoNote | null>
  memoRestore(id: string): Promise<MemoNote | null>
  memoPurge(id: string): Promise<boolean>
  /** 한 번에 한 기기만 쓰기: 쓰는 중이라고 알리거나 [여기서 쓰기]로 넘겨받는다. 30초 안에 다시 부르지 않으면 풀린다 */
  memoClaim(input: MemoClaimInput): Promise<MemoClaimResult>
  /** 쓰던 기기가 저장을 마치고 내려놓는다 (노트를 닫을 때·넘겨주기에 응할 때) */
  memoRelease(noteId: string, device: MemoDeviceRef): Promise<void>
  /** 일 시키기: 업무 만들기와 연결 기록을 한 번에. 여러 장 중 일부만 되면 created·failed로 나눠 알린다 */
  memoAssign(input: MemoAssignInput): Promise<MemoAssignResult>
  /** 완료된 줄을 [표시 떼기]로 보통 줄로 되돌린다 (다시 시킬 수 있게) */
  memoUnmark(noteId: string, linkId: string): Promise<MemoUnmarkResult>
  /** 시킨 줄을 고친 글을 그 업무의 추가·수정 요청으로 보내고 담당에게 전한다 (완료된 업무에는 보내지 않는다) */
  memoSendEdit(input: MemoSendEditInput): Promise<MemoSendEditResult>
  runDemoDayNow(): Promise<void>
  /** 데모데이를 시작하지 않고 발표 수·직원·순서만 본다 (열기 확인 창·빈 상태 창용) */
  demoDayPreview(): Promise<DemoDayPreview>
  /** 데모데이 발표에 대표가 반응: 박수·MVP(회의당 1명)·한마디(지식 창고 피드백) */
  demoReact(meetingId: string, staffId: string, kind: DemoReaction, text?: string): Promise<void>
  /** 대표가 직원 패널을 열어 보고를 확인했다 — 그 직원 카드의 안 읽은 보고 배지를 지운다 */
  markReportsRead(staffId: string): Promise<void>
  /** haiku를 한 번 짧게 불러 Claude 플랜 사용률을 지금 값으로 받아 온다 */
  refreshPlanUsage(): Promise<PlanUsage[]>
  /** 회사 자금 입출금 내역 (최근 순) */
  ledger(): Promise<LedgerRow[]>
  buyItem(itemId: string): Promise<{ ok: boolean; message: string }>
  /** 3D 사무실 꾸미기를 통째로 저장한다. 방·땅 값은 바뀐 만큼 치르거나 돌려받는다 */
  saveOffice3d(doc: Office3dDoc): Promise<{ ok: boolean; message: string }>
  /** 3D 사무실 손님 선물(하루 손님 수만큼) 또는 깜짝 사건 보상(하루 한 번) */
  office3dGift(kind?: Gift3d): Promise<GiftResult>
  /** 3D 사무실 회사 앨범 (오래된 순) */
  office3dAlbum(): Promise<Photo3d[]>
  /** 주간 신문 묶음, 최근 것이 앞이다 */
  office3dPapers(): Promise<Paper3d[]>
  /** 신문을 펴 봄 · 놀이 기구 이용 수 · 화보 사진 */
  editOffice3dNews(edit: NewsEdit): Promise<GiftResult>
  /** 목표를 골라 담당 직원·프로젝트·할 일 카드를 준비한다 (일은 시작하지 않는다) */
  startGoal(input: StartInput): Promise<StartResult>
  /** 목표의 할 일을 더하거나 뺀다 */
  editGoalStep(labId: string, edit: StepEdit): Promise<{ ok: boolean; message: string }>
  /** 앨범에 사진을 남긴다. image가 null이면 그 사진을 지운다 */
  saveOffice3dPhoto(key: string, image: string | null): Promise<{ ok: boolean; message: string }>
  /** 구역 벽지·바닥 적용 (null = 레벨 기본으로) */
  applySurface(zone: Zone, slot: 'wallpaper' | 'floor', itemId: string | null): Promise<void>
  /** 산 가구를 맵에 꺼내 놓는다 (x·y 생략 시 빈 곳) */
  placeItem(itemId: string, x?: number, y?: number): Promise<void>
  moveItem(uid: string, x: number, y: number): Promise<void>
  /** 배치한 가구를 창고로 돌려놓는다 (칸 배치·예전 배치 둘 다) */
  storeItem(uid: string): Promise<void>
  /** 서랍의 가구를 칸에 놓는다 (floor는 1부터, rot 0~3). 막히면 거절 — 원격은 422 blocked { reason } */
  placeGridItem(itemId: string, floor: number, gx: number, gy: number, rot: number): Promise<{ uid: string }>
  /** 놓인 칸 가구를 옮기거나 돌린다. 막히면 거절 — 원격은 422 blocked { reason } */
  moveGridItem(uid: string, floor: number, gx: number, gy: number, rot: number): Promise<void>
  /** 눌러서 켜고 끄는 소품(연출 B)을 켜거나 끈다 — shop.grid에 저장. B가 아닌 가구면 거절(400) */
  setGridItemOn(uid: string, isOn: boolean): Promise<void>
  /** 전부 치우기: floor 0 = 건물 전체. 놓인 가구를 한 번에 서랍으로 넣고 치운 가구를 돌려준다 */
  stowAllGrid(floor: number, keepSeats: boolean): Promise<GridItem[]>
  /** 전부 치우기 되돌리기: 치우기 전 가구를 다시 놓는다 */
  restoreGridItems(items: GridItem[]): Promise<void>
  /** 책상 세트(책상+의자)를 한 번에 옮긴다. 아직 저장되지 않은 기본 자리(uid가 auto:로 시작)는 새 uid(toUid)로 저장 가구가 된다 */
  moveSeatSet(floor: number, parts: SeatSetPart[]): Promise<void>
  /** 직원 책상·의자 적용 (null = 기본) */
  setGear(staffId: string, slot: 'desk' | 'chair', itemId: string | null): Promise<void>
  missions(): Promise<MissionsView>
  claimMission(key: string): Promise<{ ok: boolean; message: string }>
  /** 쓸 칭호 고르기 (null = 칭호 없음, 열리지 않은 id는 무시) */
  setTitle(id: string | null): Promise<void>
  /** 담당자가 정해진 할 일 카드를 한꺼번에 시작(지시) */
  startTasks(taskIds: string[]): Promise<void>

  /** lastRun(스냅숏 전용)은 보내도 저장하지 않는다 */
  saveSchedule(schedule: Omit<Schedule, 'lastRunDate' | 'lastRun' | 'activeFrom'>): Promise<void>
  deleteSchedule(scheduleId: string): Promise<void>
  runScheduleNow(scheduleId: string): Promise<void>
  /** 예약 업무 실행 기록 (최근 것부터, limit 기본 20·최대 SCHEDULE_RUN_KEEP) */
  scheduleRuns(scheduleId: string, limit?: number): Promise<ScheduleRun[]>
  /** 실행 중인 예약 업무를 멈춘다 (하던 직원도 멈춤). 이미 끝났으면 그대로. 없는 기록이면 400 */
  stopScheduleRun(runId: string): Promise<void>
  /** 한도 때문에 보류 중인 예약·보드 업무를 지금 시작한다 (회복 시각까지는 다시 보류하지 않는다) */
  releasePlanHold(): Promise<void>
  /** 보류 중인 항목 하나(HeldItem.id)만 지금 시작한다. 다른 보류 항목·회복 시각은 그대로. 없는 항목이면 InvalidArgsError */
  releasePlanHoldItem(itemId: string): Promise<void>

  chatHistory(): Promise<ChatMessage[]>
  /** room: 팀 대화방(팀 id)·랩 대화방('lab:<랩 id>') — 비우면 전체 방 */
  /** mode: 앱 대화방에서 보낼 때 — wait = 일하는 직원에게는 대기 메시지로, now = 하던 일을 멈추고 바로 (없으면 예전처럼 바로) */
  /** replyTo: 답장할 메시지 id — 멘션이 없으면 그 메시지를 보낸 직원이 받는다 */
  /** taskTarget: '받는 업무'에 보인 값(특정 업무·새 일·기록 안 함) — 주면 앱의 짐작 규칙보다 우선. 없으면 예전처럼 짐작 (맨 뒤 선택 값 — 옛 휴대폰 화면 호환) */
  /** withScreen: 그 방 브라우저에서 보고 있는 화면을 함께 보낸다 (화면은 앱 뒤쪽이 보내는 순간에 읽는다) */
  sendChat(text: string, attachments?: Attachment[], room?: string, mode?: ChatSendMode, replyTo?: number, taskTarget?: ChatTaskTarget, withScreen?: boolean): Promise<void>
  /** 보내기 전에 '받는 업무'를 묻는다 — 실제 보낼 때와 같은 규칙. 받을 직원·앱이 고른 업무·고를 수 있는 업무 목록 */
  previewChatTarget(text: string, room: string | null, opts?: { replyTo?: number }): Promise<ChatTargetPreview>
  /** 업무 대화방: 그 업무에 확실히 이어진 글(하위 업무 포함)을 저장소에서 찾아 최근부터 limit개 (기본 100, 최대 500) — 단체방 300개 한도와 무관 */
  taskThread(taskId: string, opts?: { beforeId?: number; limit?: number }): Promise<TaskThreadPage>
  /** 업무별 안 읽은 수 (업무 대화방에만 보이는 직원 글) — seen: 업무별 마지막으로 본 글 id, baseline: 기록 없는 업무의 기준 id */
  taskThreadUnread(seen: Record<string, number>, baseline: number): Promise<Record<string, number>>
  /** 보고 말풍선 반응: like = 👍 확인 끝 (이어진 업무 카드가 확인 대기면 완료로) · none = 취소 */
  reactChat(messageId: number, kind: 'like' | 'none'): Promise<void>
  /** 대화 찾기: room이 undefined면 모든 방, null이면 전체 방, 문자열이면 그 방 */
  searchChat(query: string, room?: string | null): Promise<ChatSearchHit[]>
  /** 한 메시지 앞뒤 대화 (화면에 불러온 범위 밖의 검색 결과로 갈 때) */
  chatAround(messageId: number): Promise<ChatMessage[]>
  /** 카드(하위 업무)를 끝내며 올린 보고 말풍선 — 카드가 없으면 null */
  findTaskReport(taskId: string): Promise<TaskReportLink | null>
  /** 방 하나의 이전 대화 더 보기: 최근부터 limit개(기본 100, 최대 500), beforeId가 있으면 그보다 앞선 것만. room null·'' = 전체 방. total = 방 전체 글 수.
   * media를 주면 사진(photos)이나 결과물(results)이 붙은 글만 찾는다 */
  chatPage(room: string | null, opts?: { beforeId?: number; limit?: number; media?: RoomMediaKind }): Promise<ChatPage>
  /** 방 대화 기록을 글 파일(.md)로 저장 — PC 저장 창을 띄운다. 저장한 경로 (취소면 null). room null·'' = 전체 방 */
  saveRoomChatLog(room: string | null): Promise<string | null>
  /** 직원 1:1 대화 기록을 글 파일(.md)로 저장 — PC 저장 창. 저장한 경로 (취소면 null) */
  saveStaffLog(staffId: string): Promise<string | null>
  /** 대화방 예약·반복 지시 저장 (id가 같으면 고친다) */
  saveChatReservation(input: ChatReservationInput): Promise<void>
  /** send = 지금 보내기 · cancel = 지우기 · skip = 놓친 반복을 이번만 건너뛰기 · pause/resume = 반복 멈추기·다시 */
  chatReservationAction(id: string, action: ChatReservationAction): Promise<void>

  /** since부터 기록. untilMs가 있으면 그 시각 전까지만 (없으면 지금까지) */
  timeline(sinceMs: number, untilMs?: number): Promise<LogEntry[]>
  /** 직원이 내린 결재 기록 — 최신순. beforeId보다 앞선 것만, 기본 limit 20. filter 'auto' = 자동결재·규칙 */
  /** query = 찾을 글자(요약·효과·답), total = 같은 조건(쪽과 무관)의 전체 건수 — 옛 PC는 total을 안 준다 */
  approvalHistory(staffId: string, opts?: { beforeId?: number; limit?: number; filter?: ApprovalHistoryFilter; query?: string }): Promise<{ records: ApprovalRecord[]; hasMore: boolean; total?: number }>
  /** 모든 직원의 결재 기록 (결재함 '완료·보관') — 최신순, 쪽 나누기·거르기는 approvalHistory와 같다 */
  approvalHistoryAll(opts?: { beforeId?: number; limit?: number; filter?: ApprovalHistoryFilter; query?: string }): Promise<{ records: ApprovalRecord[]; hasMore: boolean; total?: number }>
  /** 오늘(PC 시간 자정부터) 모든 직원의 결재 건수 — 승인·반려·답은 대표가 직접, auto는 자동결재·규칙 */
  approvalTodayCounts(): Promise<ApprovalTodayCounts>
  /** 직원 한 명의 세션 활동 (마지막 활동·상태·대기 결재·최근 도구·오류·대기열) — 읽기 전용 */
  staffActivity(staffId: string): Promise<StaffActivity>
  dailyReport(dateMs: number): Promise<string>
  /** dateMs가 속한 날보다 앞(before)·뒤(after)에서 가장 가까운 기록 있는 날의 0시(ms). 없으면 null — 기록 = timeline·dailyReport와 같은 로그 */
  nearestRecordDay(dateMs: number, direction?: 'before' | 'after'): Promise<number | null>
  payslip(month: string): Promise<Payslip>
  updateSettings(patch: Partial<Settings>): Promise<void>

  onSnapshot(cb: (snapshot: OfficeSnapshot) => void): () => void
  onLog(cb: (entry: LogEntry) => void): () => void
  /** 직원이 쓰고 있는 답 글 (글자가 나오는 대로 — 다 쓰면 기록(onLog)으로 오고 빈 글로 지운다). PC 화면만 받는다 */
  onDraft(cb: (draft: StaffDraft) => void): () => void
  /** 결재 기록이 새로 남음 (PC 화면만 받는다 — 휴대폰 스트림에는 보내지 않는다) */
  onApprovalRecord(cb: (record: ApprovalRecord) => void): () => void
  onChat(cb: (message: ChatMessage) => void): () => void
  onFocus(cb: (staffId: string) => void): () => void
  /** 갤러리 저장이 끝남 — 갤러리 화면이 목록을 다시 받는 신호 */
  onGalleryChanged(cb: () => void): () => void
  /** 메모가 바뀜(글·쓰는 기기·시킨 기록) — 본문은 싣지 않는다. 받은 쪽이 그 노트만 memoGet으로 다시 가져간다 */
  onMemoChanged(cb: (event: MemoChangedEvent) => void): () => void
}

export const ROLE_PRESETS = ['팀장', '프론트엔드 개발자', '백엔드 개발자', '코드 리뷰어', 'QA', '기획자', '리서처', '디자이너', '고객 응대(CS)', '마케터', '심부름 직원', '자유 직무'] as const
export const TEAM_COLORS = ['#e8925a', '#4a7fe0', '#58b07a', '#9b6ad6', '#e0c04a', '#e05a7a', '#46b8c0', '#8a8a9c'] as const
export const HOOK_PORT = 47823
/** 자동결재 꺼짐 상태 (스냅샷을 받기 전 화면 초기값) */
export const AUTO_APPROVE_OFF: AutoApproveState = { config: { mode: 'off' }, isActive: false, endsAt: null, startsAt: null, counts: { edit: 0, command: 0, other: 0, answered: 0, waited: 0 } }

export const DEFAULT_SETTINGS: Settings = {
  monthlyBudgetUsd: 50,
  tokenBudget: { day: 0, week: 0, month: 0 },
  theme: 'wood',
  dayNight: 'auto',
  uiMode: DEFAULT_UI_MODE,
  uiSkin: DEFAULT_UI_SKIN,
  plants: 3,
  isChatterOn: true,
  isSecretaryBriefOn: true,
  isSecretaryCareOn: true,
  isStaffTalkOn: true,
  workHours: { isEnabled: false, start: '09:00', end: '19:00' },
  layout: {},
  isTrayOn: true,
  isDeskPetOn: true,
  deskPetSize: 112,
  deskPetOpacity: 100,
  isKeepAwakeOn: false,
  company: EMPTY_COMPANY,
  launchAtLogin: false,
  isOnboarded: false,
  defaultCwd: '',
  seenHints: [],
  isHintsOff: false,
  connectGuide: DEFAULT_CONNECT_GUIDE,
  isWorkMode: false,
  isFullAccessNoticeSeen: false,
  isProviderBannerSeen: false,
  internalAi: 'claude',
  language: 'auto',
  demoDay: { isEnabled: false, weekday: 5, time: '17:00', isAi: true },
  staffCapture: 'ask',
  isSecretaryWebOn: true,
}

/** 저장된(또는 옛 버전) 설정의 빈 칸을 기본값으로 채운다 — 토큰 예산이 없던 설정은 USD 예산은 두고 토큰 한도를 "제한 없음"으로 */
export function withSettingsDefaults(saved: Partial<Settings>): Settings {
  // 옛 색 테마 값(uiTheme: 'retro' 등)이 남아 있어도 조용히 버린다 — 색 테마는 없어졌다
  // 옛 '직원 화면 찍기 허용'(isStaffCaptureOn)은 처음부터 켜져 있어 고른 값인지 알 수 없다 — 버리고 '물어보기'로 시작한다
  const { uiTheme: _oldUiTheme, isStaffCaptureOn: _oldCapture, ...rest } = saved as Partial<Settings> & { uiTheme?: unknown; isStaffCaptureOn?: unknown }
  saved = rest
  // '끄기(늘 낮 모습)'는 '낮'과 같아 없앴다
  if ((saved.dayNight as string) === 'off') saved.dayNight = 'day'
  return { ...DEFAULT_SETTINGS, ...saved, ...sanitizeUi(saved), seenHints: initialSeenHints(saved), connectGuide: sanitizeConnectGuide(saved.connectGuide), company: sanitizeCompany(saved.company), tokenBudget: { ...DEFAULT_SETTINGS.tokenBudget, ...saved.tokenBudget }, demoDay: { ...DEFAULT_SETTINGS.demoDay, ...saved.demoDay } }
}

/** 토큰 수 짧게 (999,950 이상은 반올림하면 1000.0K가 되므로 M으로 올린다) */
export function formatTokens(n: number) {
  if (n >= 999_950) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

/** 레벨 n → n+1 필요 XP = 100 × n */
export function levelFromXp(xp: number) {
  let level = 1
  let need = 100
  let rest = xp
  while (rest >= need) {
    rest -= need
    level++
    need = 100 * level
  }
  return { level, progress: rest / need }
}

/** levelMax: 지금까지 오른 최고 레벨 — 레벨은 내려가지 않는다 (경험치가 그 문턱보다 적으면 진행률 0) */
export function companyFromXp(xp: number, levelMax = 1): Company {
  const level = companyLevelOf(xp, levelMax)
  const cur = COMPANY_LEVELS[level - 1].xp
  const next = COMPANY_LEVELS[level]?.xp ?? cur
  return { level, xp, nextXp: next, progress: next > cur ? Math.max(0, (xp - cur) / (next - cur)) : 1, title: COMPANY_LEVELS[level - 1].title }
}

/** 진행 중(발언 중이거나 결정 대기)인 회의 */
export const isMeetingLive = (m: Meeting) => m.status === 'running' || m.status === 'waiting'

// ── 비서 ────────────────────────────────────────────

export type SecretaryStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped'

/** 확인 카드의 한 단계 = OfficeApi 호출 하나 (앞 단계 결과는 "$1.id"처럼 참조) */
export interface SecretaryStep {
  method: string
  /** 하는 일 — 쉬운 말 (예: "팀 만들기 — 개발팀") */
  label: string
  /** 핵심 값 한 줄 */
  detail: string
  /** label·detail을 화면 언어로 보이기 위한 키+인자 (detail은 줄마다). 없는 예전 카드는 label·detail 글자 그대로 */
  labelI18n?: I18nText
  detailI18n?: I18nText[]
  args: unknown[]
  status: SecretaryStepStatus
  error?: string
  /** 카드에서 고칠 수 있는 글자 값: 이름 → 지금 값 (예: { 이름: "김프론트" }) */
  editable?: Record<string, string>
  /** 실행 결과에서 뒤 단계가 참조하는 값 (id·이름) */
  result?: Record<string, string>
  /** 비서(모델)가 붙인 설명 — 보조로만 보인다. 카드의 본문(detail)은 앱이 실제 인자로 만든다 */
  note?: string
  /** 이 단계의 위험도와 이유 (인자 값으로 정한다) */
  risk?: 'normal' | 'caution' | 'danger'
  riskReason?: string
  /** 사는 단계의 값 — 카드에 보인 값보다 비싸졌으면 실행하지 않는다 */
  price?: number
  /** 묶음 단계(method "batch")의 항목들 — 카드에서 항목마다 뺄 수 있다. 실행은 위에서 아래로, 한 항목이 실패해도 나머지는 한다 */
  items?: SecretaryBatchItem[]
}

/** 묶음 단계의 한 항목 = OfficeApi 호출 하나 (앞 단계를 참조하지 않는다) */
export interface SecretaryBatchItem {
  method: string
  label: string
  /** 앱이 실제 인자로 만든 한 줄 */
  detail: string
  labelI18n?: I18nText
  detailI18n?: I18nText[]
  args: unknown[]
  status: SecretaryStepStatus
  error?: string
  note?: string
  risk?: 'normal' | 'caution' | 'danger'
  riskReason?: string
  /** 사는 단계의 값 — 카드에 보인 값보다 비싸졌으면 실행하지 않는다 */
  price?: number
  /** 대표가 카드에서 뺀 항목 — 실행하지 않는다 (이어서 하기에서도) */
  isExcluded?: boolean
}

/**
 * 확인 카드에 붙이는 비교 보기 — 앱이 실제 값으로 만든다 (모델이 적은 글이 아니다).
 * text: 원문 ↔ 수정본 · image: 전 ↔ 후 그림 (data:image/png|jpeg|webp;base64). 끝난 카드에서는 그림을 지운다(src가 빈 글)
 */
export interface SecretaryCompare {
  kind: 'text' | 'image'
  /** 무엇을 비교하는지 (예: "매뉴얼 feature-flow", "1층 배치") */
  label: string
  before: string
  after: string
}

export interface SecretaryEdit {
  /** 무엇을 다듬는지 (예: "오큐에이 업무 지침") */
  targetLabel: string
  original: string
  revised: string
  /** 바꾼 이유 (최대 3줄) */
  reasons: string[]
  /** 적용한 뒤 원문 (복사용) */
  appliedOriginal?: string
}

export interface SecretaryCard {
  id: string
  kind: 'confirm' | 'edit'
  title: string
  steps: SecretaryStep[]
  risk: 'normal' | 'caution' | 'danger'
  /** 앱이 확인한 주의할 점 (이름 겹침·위험한 값 등) */
  warnings: string[]
  /** 비서(모델)가 적은 참고 — 앱 확인이 아니라서 따로 보인다 */
  notes?: string[]
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled' | 'expired' | 'replaced' | 'stale'
  createdAt: number
  /** 실행이 끝난(모두 했어요·중간에 멈춤) 시각 — 예전 카드는 없음 */
  finishedAt?: number
  edit?: SecretaryEdit
  /** 원문 ↔ 수정본 · 전 ↔ 후 비교 보기 (확인 카드에 함께 보인다) */
  compares?: SecretaryCompare[]
  /** '바뀌는 것' 목록 — 쉬운 말(메서드별 건수 + AI 사용 여부/돈·밖으로 보내기 없음). 확인 카드만, 예전 카드는 없음 */
  impact?: I18nText[]
  /** 확인 없이 바로 바꾼 가벼운 화면 설정 — before로 [되돌리기]. isPcOnly면 휴대폰에서는 되돌리지 못한다 */
  instant?: { before: Partial<Settings>; after: Partial<Settings>; isPcOnly?: boolean; /** done = 되돌렸다 · changed = 그사이 다른 값으로 바뀌어 되돌리지 않았다 */ undo?: 'done' | 'changed' }
}

/** 비서 카드 모음 한 쪽 — 카드가 달린 비서 메시지, id 내림차순(최근 먼저) */
export interface SecretaryCardPage {
  messages: SecretaryMessage[]
  hasMore: boolean
  /** 보관 기간 안의 끝난 카드 전체 수 ("완료·보관 312") */
  total: number
}

export interface SecretaryRunOptions {
  /** 실패한 단계부터 이어서 */
  fromStep?: number
  /** [고치기]로 바꾼 값: 단계 번호 → { 이름: 새 값 } */
  edits?: Record<number, Record<string, string>>
  /** 첨삭 [일부 적용]으로 고른 최종 글 */
  revised?: string
  /** 묶음 단계에서 뺀 항목: 단계 번호 → 항목 번호들 (모두 1부터) */
  excluded?: Record<number, number[]>
  /** 바로 바꾼 카드(instant)의 [되돌리기] */
  undo?: boolean
}

export interface SecretaryMessage {
  id: number
  ts: number
  role: 'me' | 'secretary' | 'notice'
  text: string
  card?: SecretaryCard
  /** 이번 답에 쓴 토큰 (도구를 여러 번 쓴 답만) */
  tokens?: number
  isError?: boolean
  /** 답 안에 띄울 결재 카드의 결재 id들 — 화면이 지금 결재 목록에서 찾아 그리고, 없으면 "이미 처리됐어요" */
  approvalIds?: string[]
  /** 매일 요약 — 아래에 [다시 안 보기]가 붙는다 */
  isBrief?: boolean
  /** 상한에 걸려 멈춘 안내(notice) — 아래에 [이어서 하기]가 붙는다 */
  resume?: SecretaryResume
  /** 대표가 질문('me')에 붙인 파일 */
  attachments?: Attachment[]
  /** 다른 일을 하는 중에 먼저 답한 질문 — 답 위에 그 질문을 한 줄로 보인다 */
  answerTo?: string
  /** 답하는 중에 취소한 질문 (흐리게 '취소됨') */
  isCanceled?: boolean
  /** 끼어들어 답을 멈춘 질문 ('답을 멈춤'). none = 답한 것이 없어 앞 대화·요약에서 뺀다, partial = 답하던 데까지는 앞 대화에 남긴다 */
  stopped?: 'none' | 'partial'
  /** 비서가 밝힌 진행 단계 카드 — 고치면 같은 메시지가 바뀐다 */
  steps?: WorkSteps
}

export interface SecretaryState {
  messages: SecretaryMessage[]
  isBusy: boolean
  /** 답 쓰는 중 한 줄 ("직원 목록을 보는 중…") */
  activity: string
  usageTodayTokens: number
  /** 토큰 한도에 닿아 조회·사용법만 답하는 중 */
  isLimited: boolean
  /** 8개 밖으로 밀려난 오래된 대화의 요약 (없으면 빈 글) */
  summary: string
  /** 요약에 담긴 대화의 기간(처음·끝 시각)과 개수 — "11월 28일 ~ 12월 2일 · 대화 214개". 예전 PC는 없음 */
  summaryFrom?: number
  summaryTo?: number
  summaryCount?: number
  /** 차례를 기다리는 질문('me' 메시지 id, 먼저 답할 순서) */
  queued: number[]
  /** 지금 답하는 질문('me' 메시지 id) — 취소 버튼을 붙일 자리. 예전 PC는 없음 */
  answering?: number
}

export const EMPTY_SECRETARY: SecretaryState = { messages: [], isBusy: false, activity: '', usageTodayTokens: 0, isLimited: false, summary: '', queued: [] }

/** 사용량(usage) 표에서 비서 몫을 가리키는 id — 직원 id와 겹치지 않는다 */
export const SECRETARY_ID = 'secretary'

/** 메뉴바 "비서에게 말하기" → 화면에 비서 빠른 창을 열라는 표시 (onFocus로 온다, 직원 id와 겹치지 않는다) */
export const SECRETARY_FOCUS = '__secretary__'

/** 바탕화면 비서 "앱에서 열기" → 화면에 비서 화면을 열라는 표시 (확인 카드는 그 화면에서 이어 한다) */
export const SECRETARY_PAGE_FOCUS = '__secretary_page__'

/** 메뉴바 "결재함·업무 보드·설정 열기" → 화면을 그 뷰로 바꾸라는 표시 (뒤에 뷰 이름이 붙는다, onFocus로 온다) */
export const VIEW_FOCUS_PREFIX = '__view__:'

/** onFocus로 온 값이 화면 이동 표시면 그 뷰 이름, 아니면 null (직원 id와 구분) */
export const viewFromFocus = (focus: string): string | null => (focus.startsWith(VIEW_FOCUS_PREFIX) ? focus.slice(VIEW_FOCUS_PREFIX.length) : null)

/** 바탕화면 비서 글 속 화면 링크(#view=키) → 큰 창에서 그 링크를 열라는 표시 (뒤에 링크 키가 붙는다, onFocus로 온다) */
export const LINK_FOCUS_PREFIX = '__link__:'

/** onFocus로 온 값이 화면 링크 표시면 그 키, 아니면 null */
export const linkFromFocus = (focus: string): string | null => (focus.startsWith(LINK_FOCUS_PREFIX) ? focus.slice(LINK_FOCUS_PREFIX.length) : null)

/** 바탕화면 비서 결재 카드 "앱에서 열기" → 그 직원 창을 결재 탭으로 열라는 표시 (뒤에 직원 id가 붙는다, onFocus로 온다) */
export const APPROVALS_FOCUS_PREFIX = '__approvals__:'

/** onFocus로 온 값이 결재 탭 열기 표시면 그 직원 id, 아니면 null */
export const approvalsFromFocus = (focus: string): string | null => (focus.startsWith(APPROVALS_FOCUS_PREFIX) ? focus.slice(APPROVALS_FOCUS_PREFIX.length) || null : null)

/** 알림 "계획은 그대로예요" 누름 → 그 업무 카드를 계획 탭으로 열라는 표시 (뒤에 업무 id가 붙는다, onFocus로 온다 — 대표 결정 12-09) */
export const PLAN_FOCUS_PREFIX = '__plan__:'

/** onFocus로 온 값이 계획 열기 표시면 그 업무 id, 아니면 null */
export const planFromFocus = (focus: string): string | null => (focus.startsWith(PLAN_FOCUS_PREFIX) ? focus.slice(PLAN_FOCUS_PREFIX.length) || null : null)
