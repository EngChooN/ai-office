import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { app, net } from 'electron'
import { z } from 'zod'
import { fmtDate, getLang, resolveLang, setLang, t, tk, tr as trI18n, tx, type I18nArg, type Lang } from '../shared/i18n/index.ts'
import {
  companyFromXp,
  COMPANY_LEVELS,
  isImageAttachment,
  isMeetingLive,
  DEFAULT_EQUIPMENT,
  levelFromXp,
  type Equipment,
  type Lab,
  type ChatGroup,
  type Manual,
  type ManualInput,
  type ManualKind,
  type ProcessRun,
  type ProcessStep,
  type ModelChoice,
  type ApprovalMode,
  type Attachment,
  type ArtifactRef,
  TEAM_COLORS,
  type Approval,
  type AutoApproveState,
  type AutoHandled,
  type ChatMessage,
  type ChatPage,
  type DailyRecord,
  type RecordPage,
  type HireInput,
  type LogEntry,
  type LogReplyTo,
  type LogType,
  type Meeting,
  type MeetingDecision,
  type OfficeSnapshot,
  type Payslip,
  type BudgetPeriod,
  type PeriodUsage,
  type Schedule,
  type ScheduleRun,
  type ScheduleRunReason,
  type DemoDayPreview,
  type ChatDelivery,
  type ChatReservation,
  type ChatReservationAction,
  type ChatReservationInput,
  type ChatSearchHit,
  type ReportKind,
  type Settings,
  type Staff,
  type StaffActivity,
  type StaffQuestion,
  type StaffStats,
  type Task,
  type TaskFailure,
  type TaskPace,
  type CheckRound,
  type TaskRequest,
  type TaskPlan,
  type LineAlert,
  type AiProvider,
  type QuickChatInput,
  type QuickChatStats,
  type EngineChangeResult,
  type PlanUsage,
  type CodexUsageNote,
  type Team,
  type RefDocsSaveResult,
  type RefDocTarget,
  type SecretaryState,
  SECRETARY_ID,
  EFFORT_LEVELS,
  PLAN_WINDOW_LABEL,
  RETIRED_SETTINGS,
  type ChatApproval,
  type ChatSendMode,
  ChangeFile,
  WorkRevertInfo,
  type ApprovalWaitReason,
  type ApprovalActor,
  type ApprovalHistoryFilter,
  type ApprovalRecord,
  type ApprovalTodayCounts,
  type ApprovalResult,
  type ArtifactKind,
  type MeetingOutcome,
  type MeetingOutcomeChoice,
  type TaskReportLink,
  ChatTaskTarget,
  ChatTaskRoute,
  ChatTaskPick,
  ChatTargetPreview,
  ChatTargetCandidate,
  ChatTargetSource,
  TaskThreadPage,
} from '../shared/types'
import { canReopen, isShownInThread, threadTaskIdOf, unreadByTask } from '../shared/taskThread'
import { recordBashWrite, recordWrite, WrittenStore, writtenWaitReason } from '../shared/writtenFiles'
import { buildStaffActivity } from '../shared/staffActivity'
import { bubbleText, canMerge, finishPlan, stripPosted, type MidBubble } from '../shared/midReply'
import { doneCount, isSameSent, parseSteps, type CancelSentResult, type LiveSteps, type SentItem, type SentRef, type WorkStep, type WorkSteps } from '../shared/workSteps.ts'
import { clampRecordLimit, pageLogs, RECORD_PAGE, RECORD_RECENT } from '../shared/recordLogs'
import { answersText } from '../shared/chatApproval'
import { claudeModelLabel, codexModelName } from '../shared/modelNames.ts'
import { defaultProvider, ENGINE_NAME, engineUnsupportedMcp, fitEngineModel, isEngineMismatch } from '../shared/engineModel'
import { hireDefaults } from '../shared/tokenSaving.ts'
import { findCodexCli, lastProviderStatus, openResumeInTerminal, providerStatus } from './setup'
import { cardAwaitsTeam, hasOpenDelegation, openCardDelegations, type DelegationInput } from '../shared/delegation'
import { decisionSections, decisionSectionsOf, decisionsContext, delegatedPrompt, parseDelegatedChoice, recordAnswer, recordDelegated, splitDecision, withDecisionSections } from '../shared/meetingDecisions'
import { isAbsorbedOpen, matchAbsorbed, meetingCardItems, pickPlanCard, planOverview, uniqueById } from '../shared/planTasks'
import { autoOutcome, isMeetingSettled, MEETING_NOTHING_MARK, buildMeetingPlan, failedOutcome, isOutcomeChoice } from '../shared/meetingOutcome'
import { isAskingOnly, shouldNudgeBackground, shouldNudgeLead, shouldSilenceCheckReply } from '../shared/leadNudge'
import { NO_HOLD, planHold, type HeldItem, type PlanHoldState } from '../shared/planHold'
import { summarizeChanges } from '../shared/changeSummary'
import { isScheduleDue, scheduleActiveFrom } from '../shared/schedule'
import { isWatchAddressMissing } from '../shared/watchSchedule'
import { clampScheduleRunLimit, missedScheduleSlots, SCHEDULE_RUN_DETAIL_MAX } from '../shared/scheduleRuns'
import { demoDayPreview } from '../shared/demoPreview'
import { nearestRecordDayOf } from '../shared/recordDayNearest'
import { detectTextQuestion, toTextQuestions } from '../shared/textQuestion'
import { mentionTargets, OFFICE_SENDER, parseMentions } from '../shared/mention'
import { deleteSessionFile, sessionFileSize } from './quickSession'
import { LEGACY_AVATARS } from '../shared/look'
import { delegateFailNotices, failReasonOf } from '../shared/delegateFail'
import { countsAsStaff, QUICK_ROOM_PREFIX, quickEquipment, quickModel, quickRoomId, quickStaffIdOf, quickTitleFrom } from '../shared/quickChat'
import { chatLogMarkdown } from '../shared/chatLogExport'
import { cardRoom, chatResponder, chatRoomMembers, chatRoomMentionTargets, findRoom, GLOBAL_ROOM, groupRoomId, homeRoom, labRoomId, normalizeChatGroup, parseRoom, roomExists, reportOrigins, roomForOrigins as roomForOriginsOf, roomsForOrigins as roomsForOriginsOf, resolveOriginRoom, roomHead } from '../shared/chatRooms'
import { recentOwnerWords, roomContext, taskContext } from './roomContext'
import type { RoomMediaKind } from '../shared/roomMedia'
import type { SuggestState } from '../shared/suggest'
import type { LifeState } from '../shared/officeLife'
import { temperText } from '../shared/temper'
import { checkCompanyDraftInput, COMPANY_DRAFT_SYSTEM, companyDraftPrompt, parseCompanyDraft, type CompanyDraft } from '../shared/companyDraft'
import { labGuideDocs, mergeRefDocs, normalizeRefDocPath, refDocKey, refDocsPrompt, sanitizeRefDocs } from '../shared/refDocs'
import { draftCovered, isSameRule, matchRule, ruleLabel, type ApprovalRule } from '../shared/approvalRules'
import { askDecisionInput, matchPastDecisions, sameAskDecisions } from '../shared/askDecision'
import { findPendingDuplicate } from '../shared/pendingAsk'
import { KNOWLEDGE_MAX, knowledgeBrief, normalizeKnowledge, pastFeedback, pickKnowledge, type KnowledgeEntry, type KnowledgeInput } from '../shared/knowledge'
import { maskSecrets } from '../shared/redact'
import { checkTeamDraftInput, parseTeamDraft, TEAM_DRAFT_SYSTEM, TEAM_REQUEST_MAX, teamDraftPrompt, type TeamDraft } from '../shared/teamDraft.ts'
import { checkProjectDraftInput, parseProjectDraft, PROJECT_DRAFT_SYSTEM, projectDraftPrompt, type ProjectDraft } from '../shared/projectDraft.ts'
import { checkGuideInput, GUIDE_SYSTEM, guidePrompt, parseGuide, parseStaffChange, STAFF_CHANGE_SYSTEM, staffChangePrompt, type StaffChange, type StaffNow, type StaffOptions } from '../shared/staffTalk.ts'
import { refineInputError, refinePrompt, parseRefined, type RefinePurpose, type RefineResult } from '../shared/refineInstruction.ts'
import { backupOf, layoutFileOf, parseLayoutFile, planLayout, restoreLayout, type LayoutBackup, type LayoutFile } from './officeLayout.ts'
import type { LayoutApplyResult, LayoutPreview } from '../shared/officeLayoutTypes.ts'
import { isUnacked, resultItemOf, type ScheduleResultItem } from '../shared/scheduleResultQueue.ts'
import { companyPrompt, sanitizeCompany } from '../shared/companyInfo.ts'
import { REVISION_REASON_MAX, approvalBlockReason } from '../shared/approvalDetail.ts'
import { approvalLock, approvalLockText } from '../shared/approvalDetailUi.ts'
import { approvalHeadline } from '../shared/approvalEffect.ts'
import { maskPasswordInput } from '../shared/approvalEffectUi'
import { MemoService, type MemoDeliver, type MemoHost } from './memo'
import type { MemoAssignInput, MemoAssignResult, MemoChangedEvent, MemoClaimInput, MemoClaimResult, MemoDeviceRef, MemoNote, MemoNoteDetail, MemoNoteSummary, MemoSaveInput, MemoSaveResult, MemoSendEditInput, MemoSendEditResult, MemoUnmarkResult } from '../shared/memo'
import { abortable, demoOutcome, addPraise, cleanSpeech, settleStaleMeeting, dateKeyOf, DEMO_COMMENT_MAX, DEMO_REACTIONS, demoPhaseMs, type DemoPhase, type DemoReaction, type DemoStage, type Praise, demoCoverImages, demoEntries, demoImages, demoLine, demoPresentInput, demoSummary, extractLinks, GALLERY_FILES_MAX, GALLERY_IMAGES_MAX, GALLERY_LIMITS, galleryBody, groupByStaff, isDemoDue, bumpGalleryRefs, looseArtifactEntry, looseImageEntry, storeGalleryEntry, summarize, type GalleryEntry, type GalleryStoreIo, type LooseGalleryWho } from '../shared/gallery'
import { BlockedError, InvalidArgsError } from '../shared/errors'
import { findSameNameTeam } from '../shared/teamName'
import { addUnread, clearUnread, unreadOf, type UnreadReports } from '../shared/unreadReports'
import { planBoardCleanup, selectDoneToDelete, type BoardCleanupPlan, type DeleteTasksCond } from '../shared/boardCleanup'
import { APP_ASK_PREFIX, OneShotAllow, isPersistable, restoredInstruction, splitRestorable, toPending, toRestoredApproval, withPending, withoutPending, type PendingApproval } from './pendingApprovals.ts'
import { approvedHandoffs, enqueue, enqueueAggregate, handedOff, isAggregateLive, isPausedPlan, isReviewSkippable, moveToFront, normalizeMarks, PARALLEL_GROUP_MAX, planGroups, planStepOf, planWarnings, reusedChildren, takeNext, workFolderOf } from '../shared/planHandoff'
import { aggregatesToRedoOnStart, chatReviewsToSettle, closedPlan, finishedStatusOf, isRunningPlan, passesReviewAutomatically, orphanTasksOnStart, plansToAdvanceOnStart, shouldReopenForAnswer, tasksToReturnToTodo } from '../shared/taskResume'
import { isQuitTask } from '../shared/taskQuit'
import { roomWorkList, taskEndedAt } from '../shared/roomWork'
import { initialRequestOf, makeRequest, normalizeRequests, REOPEN_MS, sortedRequest, topTaskId, unresolvedCountOf } from '../shared/taskRequests'
import { remoteSafeEquipment } from '../shared/staffPack'
import * as shopGrid from './shopGrid'
import { buildFloors, MAX_FLOORS, meetingRoomOf } from '../shared/officeLevel'
import { addOfficeNotice, type OfficeNotice, type OfficeNoticeKind } from '../shared/officeNotice'
import { BUDGET_PERIODS, budgetTokens, linkPlanReset, nextBudgetAlert, periodStart, planAlertScope, pruneAlertKeys, stampPlanKey } from '../shared/budget'
import { findById, importFile, importFileAsync, removeAttachment, mimeOf, attachmentById, saveUpload } from './attachments'
import { checkReportContent, checkReportPath, REPORT_FILE_MAX, type ReportFileFail } from './reportFile.ts'
import { DOC_MIME, collectDocArtifacts, docKindOf } from '../shared/docKinds.ts'
import { captureScreenPng, electronCaptureDeps } from './screenCapture'
import { saveArtifactFile } from './artifacts'
import { replaceArtifactRef } from '../shared/artifact'
import type { RemoteOfficePort } from './remote/handler.ts'
import { REMOTE_BLOCKED_SETTINGS, isRemoteManualDeleteAllowed, isRemoteManualDirAllowed, isRemoteManualScopeAllowed, isRemoteRuleBlocked } from './remoteGuard'
import { pickStaffPatch, type StaffPatch } from './staffPatch'
import { applyTrust, isTrustId, type TrustId } from '../shared/toolPreset'
import { isRemoteCall, REMOTE_MARK, remoteMarked, remoteMarkedI18n } from './remoteContext'
import * as db from './db'
import { serviceAccess, serviceOfTool, setServiceHooks } from './serviceConnect'
import { serviceById } from '../shared/serviceCatalog'
import { checkCollab, collabLimit, folderClash, GROUP_MAX_RECIPIENTS, parseApprovedPairs, sameScopes, scopesOf, withApproved, type ApprovedPair, type CollabCheck, type CollabScope } from '../shared/collabPairs'
import { legacyLevelOfXp } from './isoMigrate'
import type { GridItem, SeatSetPart } from '../shared/iso/furniture'
import { ExternalWatcher, upgradeAskHook } from './external'
import { loadDemoLive } from './demoLive'
import { customMcpList, equipmentCatalog, importedMcpNames, mcpConfigs, saveCustomMcpList, setMcpProbe } from './equipment'
import { SecretVaultError } from './mcpSecret'
import { parseCustomMcp, removeCustomMcp, upsertCustomMcp, type CustomMcp, type CustomMcpInput } from '../shared/customMcp.ts'
import { browserMcpConfig, browserProfilePath, createBrowserLock, roomBrowserFolder } from './browser'
import type { RoomCapture } from './browserLive/live'
import { screenNote } from './browserLive/roomScreen'
import { roomBrowserId, roomOfBrowser } from '../shared/browserView'
import type { BrowserLive } from './browserLive/live'
import { computerMcpConfig } from './computer'
import { COMPUTER_EQUIPMENT, computerSummaryI18n } from '../shared/computerTools.ts'
import { BROWSER_AUTO_TOOL, BROWSER_EQUIPMENT, BROWSER_TOOL_PREFIX, browserAskOf } from '../shared/browserTools.ts'
import { CLAUDE_MODEL_CHOICES, EFFORT_CHOICES, parseEffortArg, parseCodexModelArg, parseFastArg, parseModelArg, parseSlash, parseTranslations, pendingDescriptions, slashAction, toStaffCommands, translationPrompt, type RawCommand, type StaffCommand } from '../shared/slashCommands.ts'
import { listManuals, removeManual, saveManual } from './manuals'
import * as feature from './featureApi'
import { cleanTitle, manualLabel, resolveTitle } from '../shared/manualName'
import {
  ACHIEVEMENTS,
  activeTitle,
  longestStreak,
  titleLabel,
  unlockedTitles,
  dailyMissions,
  coinLabel,
  isInSeason,
  isSetComplete,
  earnedOwned,
  grantedCounts,
  LEVEL_REWARD_UNIT,
  priceOf,
  isGridCategory,
  SHOP_SETS,
  shopItem,
  TASK_BONUS,
  todayKey,
  WON_PER_TOKEN,
  type LedgerRow,
  type Metric,
  type MissionDef,
  type MissionProgress,
  type MissionsView,
  type ShopState,
  type Zone,
} from '../shared/economy'
import { ALBUM_MAX, BUILD_LABEL, checkDoc, docCost, EVENT_LABEL, extra3d, extraName, GIFT_LABEL, GOAL_LABEL, START_DONE_LABEL, START_STEP_LABEL, isPhotoImage, isPhotoKey, UNBUILD_LABEL, WISH_LABEL, type Extra3d, type Office3dDoc, type Photo3d } from '../shared/office3d'
import { dropOf, eventsOf, giftsLeft, goalOf, hasGot, isGift3d, isPartyDay, rewardOf, wisherOf, withGot, type DayGift3d, type Gift3d, type GiftResult } from '../shared/office3dEvents'
import { bondsOf } from '../shared/office3dBonds'
import { canClaim, goal3d, goalCounts, withGoalDone } from '../shared/office3dGoals'
import { seasonOf } from '../shared/office3dSeasons'
import { addSpots, hasAllKinds, mondayOf, pressRun, STAND_ITEM, type NewsEdit, type Paper3d } from '../shared/office3dPaper'
import type { PaperText } from '../shared/paperText'
import { sitesOf } from '../shared/office3dSites'
import { isNewCompany } from '../shared/simpleView'
import { arePassesOk, cleanStep, payStarts, STEP_MAX, type Start3d, type StepEdit } from '../shared/office3dStarts'
import { townOf } from '../shared/office3dTown'
import { fillWishes, WISH_COINS, withWishDone, type Wish3d } from '../shared/office3dWishes'
import { shownLevel, withDocWorks, withLevelWork } from '../shared/office3dWorks'
import { applyDoc, fameOf } from '../renderer/map/office3d/build3d'
import { wantOf } from '../renderer/map/office3d/catalog3d'
import { planOffice } from '../renderer/map/office3d/plan3d'
import { isWishMet } from '../renderer/map/office3d/wish3d'
import { ASK_USER_TOOL, askToolOf, HiredStaffManager, stallTiming } from './hired'
import { askAsProvider, askOnce, type createRuntime, type RateLimitInfo } from './ai'
import { createApprovalEffectAi, type AskFn } from './approvalEffectAi'
import { parseLegacyApproval } from './approvalLegacy'
import { effectOf } from '../shared/approvalEffect'
import { aiGuessInput, mergeGuess } from '../shared/approvalAiGuess'
import { approvalImpactOf } from '../shared/approvalImpact'
import { probeMcpStatus, sdk } from './ai/claude'
import { splitFinished } from './ai/pendingSends'
import { buildStaffProgress, summarizeInstruction } from '../shared/staffProgress'
import { quoteBodyOf, replyContextOf, replyTargetOf } from '../shared/replyQuote'
import { internalLabel, teammateOf } from '../shared/instructionHead'
import { expireMissed, isReservationDue, reservationDay, settleMissedOnStart, skipPassedToday } from '../shared/chatReservations'
import { codexBinaryPath } from './ai/codex'
import { codexUsageAfterFailure, readCodexRateLimits, refreshCodexAssets, shareInFlight } from './ai/codexAssets'
import { defineTool, registerLocalMcp, type LocalMcpHandle } from './mcp/localMcp'
import { autoWaitReason, autoActionKey, autoKindOf, autoStep, autoSummaryText, autoWindow, AWAY_ANSWER, normalizeAutoConfig } from '../shared/autoApprove'
import { HELP_MAX_PER_TASK, HELP_TEXT_MAX, HelpLedger, mustUseHelp, helpTargetIds, helpCtxOf, inHelpContext, isHelpWaiting, type HelpCtx } from '../shared/helpRequest'
import { AUTONOMY_TEXT_ASK_MAX, autonomyVerdict, fallbackAnswers, isFullAutonomy, isTaskAutonomous, markProxyAnswers, nextTextAskRetry, resolveAutonomy } from '../shared/autonomy'
import { clipLeaderReport } from '../shared/memberReport'
import { briefBlock, cleanBrief } from '../shared/taskBrief'
import { cleanSize, planSizeWarnings } from '../shared/planSize'
import { evidenceOf } from '../shared/evidence'
import { CHECK_ROUNDS_MAX, checkOutcome } from '../shared/checks'
import { countedLine, fullLine, lineAlertOf, moveCandidates } from '../shared/lineAlert'
import { ownerWaitDue, waitLabel, waitTime } from '../shared/workWait'
import { appendTaskHistory, followTask, hasReviewRound, normalizeWork, noteTaskHistory, rewindTaskHistory, snapshotFor, tagTaskHistory, type ReReview } from './workStatus'
import { commitAll, folderState, headCommit, pushAndPr, repoRoot, restoreFiles, snapshotTree, treeDiff, workBaseStillValid, workChanges } from './review'
import { readCodexExternalDay, readExternalDay } from './transcript'
import { Tutorial } from './tutorial'
import { errorLog } from './errorLog'
import { NET_CHECK_INTERVAL_MS, NetParking } from '../shared/netResume.ts'
import { shouldWait, WaitingMessages } from './waitingMessages'
import { doneAtOf, pickTaskReport, REPORT_NEAR_MS } from './taskReportLink'

const SCHEDULE_TICK_MS = 30_000
/** 결재 기록 보관 기간 (90일) — 앱을 켤 때와 하루에 한 번 지난 줄을 지운다 */
export const APPROVAL_RECORD_KEEP_MS = 90 * 24 * 60 * 60 * 1000
const APPROVAL_PRUNE_EVERY_MS = 24 * 60 * 60 * 1000
const APPROVAL_HISTORY_PAGE = 20
const APPROVAL_HISTORY_PAGE_MAX = 100
const CHAT_HISTORY = 300
const CHAT_TEXT_MAX = 600
/** 결재함 "자동 처리됨" 목록에 남기는 수 */
const AUTO_LOG_MAX = 300
/** 자동 승인한 MCP 호출 인자를 남기는 길이 상한 (L1) */
const AUTO_MCP_SUMMARY_MAX = 2048
/** 자동 승인이 몰릴 때 로그 저장을 묶는 간격 (L4) */
const AUTO_SAVE_DEBOUNCE_MS = 1500
/** 요약에 적는 대신 답한 질문 수 */
/** 업무 카드 보고는 상세 창에서 전체를 보므로 넉넉히 남긴다 */
const TASK_RESULT_MAX = 20_000
const PLAN_CONTEXT_MAX = 16_000
const PREV_RESULT_MAX = 6_000
/** 하위 업무·검토·취합에 함께 보내는 대표의 요청 원문 */
const OWNER_WORDS_MAX = 8_000
const LEDGER_DAYS = 60
const LEDGER_MAX = 300
/** 새로 꺼낸 가구를 놓는 자리 (맵 좌표) */
const MEETING_KEEP = 20
const DEMO_AI_TIMEOUT_MS = 30_000
/** 직원 대화는 30초 안팎 걸린다 */
const LIFE_ASK_MS = 120_000
/** 데모데이 발표: 직원 한 명당 머무는 시간 (회의실 연출) */
const RUN_KEEP = 40
/** 프로세스 단계 지시에 넘겨주는 이전 단계 결과 길이 */
const STEP_CONTEXT_MAX = 2500
const VERDICT_REVISE = /판정\s*[:：]\s*(revise|수정|반려)/i
/** 회의 한 번에 대표에게 묻는 결정 수 상한 */
const MEETING_DECISIONS_MAX = 3
const REPORT_TEXT_MAX = 160
const XP: Partial<Record<LogType, number>> = { result: 30, delegate: 10, approval: 5, tool: 2, instruction: 1 }
/** t가 지역 변수(업무 t 등)에 가려지는 곳용 */
const tr = t

/**
 * 지시가 어디서 왔는지 — 턴이 끝나면 출처에 따라 보드 갱신·팀장 보고를 한다.
 * room: 팀·랩 대화방(팀 id·'lab:<랩 id>')에서 시작된 지시 — 완료 보고·결재·질문·위임 글을 그 방에 올린다 (없으면 전체 방)
 */
/** isAutonomous: 자율 진행으로 받은 일 (지시창에서 켠 지시·자율 직원이 위임한 일 등 — 카드는 카드의 표시를 본다) */
/** 받은 일들이 걸린 업무 카드 (보드 카드 + 대화 지시로 만든 카드) */
/** 답장 말풍선에 남기는 인용 글 길이 (직원에게 함께 전하는 글 길이는 replyContextOf) */
const REPLY_QUOTE_MAX = 140
/** 직원 패널 답장 — 보내는 순간 찾아 복사해 둔 값 (replyTo = 기록에 저장, context = 직원에게 전할 원문) */
type StaffReply = { replyTo: LogReplyTo; context: string }

/** 위임 출처에 이어진 리더의 카드·말풍선 → 팀원 보고·못 끝냄 통보로 리더를 깨울 때 그 카드로 잇는 출처 조각 (cardId·chatId) */
const delegateParentRef = (o: Origin): { cardId?: string; chatId?: number } =>
  o.kind === 'delegate' && o.parentCardId ? { cardId: o.parentCardId, ...(o.parentChatId ? { chatId: o.parentChatId } : {}) } : {}
const cardIdsOf = (origins: readonly Origin[]) => origins.flatMap((o) => (o.kind === 'task' ? [o.taskId] : o.cardId ? [o.cardId] : []))

type Origin = ({ kind: 'user' | 'chat' | 'schedule' } | { kind: 'task'; taskId: string } | { kind: 'delegate'; leadId: string; /** 맡길 때 리더가 하던 업무 카드 — 팀원이 끝낼 때까지 그 카드를 끝내지 않고, 팀원 보고로 리더를 같은 카드로 깨운다 */ parentCardId?: string; /** 그 카드를 시작한 대표의 대화 지시 말풍선 (처리 표시를 마지막 보고까지 이어 간다) */ parentChatId?: number } | { kind: 'help'; fromId: string; reqId: string } | { kind: 'process'; runId: string; stepId: string }) & { room?: string; isAutonomous?: boolean; text?: string; /** 대화방에서 내가 보낸 메시지 id (처리 상태를 그 말풍선에 남긴다) */ chatId?: number; /** 대표가 쓴 그 글 id — 새 대화 인수인계가 이 글부터 뒤를 뺀다. [다시 맡기기]가 chatId를 지워도 남는다 */ wordId?: number; /** 함께 전할 방 브라우저 화면이 온 말 (ChatMessage.screen) */ screenChatId?: number; /** 방 브라우저를 열어 둔 채 보낸 말 — 이 일의 브라우저 도구는 그 방 브라우저에 붙는다 (roomBrowserChats) */ browserChatId?: number; /** 이 대화 지시로 일을 시작하며 만든 업무 카드 */ cardId?: string; /** 도움 요청 사슬(원업무·경로) — 받은 일과 결과로 재개된 일 모두에 붙어 깊이·횟수·순환 제한을 이어 간다 */ help?: HelpCtx; /** 예약 업무 실행 기록 id (kind 'schedule') — 끝·실패·멈춤을 그 기록에 남긴다 */ scheduleRunId?: string; /** 리드 멈춤 방지 자동 점검 지시 (완료 보고 뒤 할 일 없는 답을 가리는 데 쓴다) */ isAutoCheck?: boolean; /** 대표가 직접 보낸 말 — 이것만 취소할 수 있다 */ fromOwner?: boolean; /** 직원 기록(log)의 그 지시 id */ logId?: number; /** 엔진에 넘긴 지시 번호 (시작 전이면 이 번호로 회수한다) */ sendId?: string }
/** 취소 한 번. isConfirmed = 회수됐는지·처리 중인지 엔진 답을 받았다 */
interface CancelJob {
  run: Promise<CancelSentResult>
  isConfirmed: boolean
}
/** 진행 중인 단계 카드 한 장 */
interface StepCard {
  chatId: number
  room: string
  logId: number
  items: WorkStep[]
  /** 목록이 마지막으로 바뀐 시각 */
  at: number
  workId: string
  taskId?: string
}
/** 단계 카드 뒤로 글이 이만큼 쌓이면 새로 올린다 (화면이 처음 불러오는 양보다 적게) */
const STEPS_BURIED = 100
/** 직원에게 보이는 대표 말 번호 (짧게) */
const asideId = (id: string) => id.slice(0, 8)
/** 지시 하나가 하는 업무 카드 */
const cardIdOf = (o: Origin) => (o.kind === 'task' ? o.taskId : o.kind === 'delegate' ? o.parentCardId : o.cardId)

type Counters = Partial<Record<LogType, number>>

/** 사무실 상태의 단일 소스. 고용 직원(SDK)과 외부 직원(관찰)을 합쳐 renderer에 보낸다 */
/** 새 직원의 처음 장비: 매뉴얼은 교육받은 것만, 권한은 고용 때 고른 만큼 */
const hireEquipment = (mode: HireInput['approvalMode']): Equipment => {
  const base: Equipment = { ...DEFAULT_EQUIPMENT, skills: [] }
  return mode === 'acceptEdits' ? applyTrust(base, 'normal').equipment : base
}

export class Office extends EventEmitter<{
  snapshot: [OfficeSnapshot]
  log: [LogEntry]
  /** 결재 기록이 새로 남음 — PC 화면만 받는다 (원본 명령이 들어 있어 휴대폰 스트림에는 보내지 않는다) */
  approvalRecord: [ApprovalRecord]
  chat: [ChatMessage]
  /** 이미 올린 메시지가 바뀜 (결재 처리 결과) — PC 화면만 받는다 */
  chatUpdate: [ChatMessage]
  /** 갤러리 목록이 저장·갱신됨 — PC 화면이 목록을 다시 받는다 */
  galleryChanged: []
  /** 메모가 바뀜 — PC 화면과 휴대폰이 그 노트만 다시 가져간다 (본문은 싣지 않는다) */
  memoChanged: [MemoChangedEvent]
  /** taskId가 있으면 알림을 누를 때 그 업무 카드를 계획 탭으로 연다 */
  notify: [{ title: string; body: string; staffId: string; taskId?: string }]
}> {
  private hired = new Map<string, db.StoredStaff>()
  private external: db.StoredStaff[] = []
  private teams = new Map<string, Team>()
  private labs = new Map<string, Lab>()
  /** 끝낸(보관한) 프로젝트 — 방·시키기·직원 labIds 계산에서 빠지도록 진행 중인 labs와 따로 둔다 */
  private archivedLabs = new Map<string, Lab>()
  /** 여러 팀·프로젝트 단체방 */
  private chatGroups = new Map<string, ChatGroup>()
  private runs: ProcessRun[] = []
  private companyLevel = 0
  private tasks = new Map<string, Task>()
  /** 이번 턴에 AskUserQuestion으로 이미 물은 직원 — 글 질문 자동 등록에서 중복을 막는다 */
  private askedInTurn = new Set<string>()
  /** 글 질문으로 올린 결재 id → 직원·질문 문장 (답하면 새 지시로 보낸다) */
  private textAsks = new Map<string, { staffId: string; question: string; taskId: string | null }>()
  /** 결재 id → 올라올 때 직원이 하던 업무 카드 (결재 기록에 적고 지운다) */
  private approvalTasks = new Map<string, string>()
  /** 저장해 둔 결재·질문 (앱을 껐다 켜도 이어 가려고 — pendingApprovals.ts) */
  private pending: readonly PendingApproval[] = []
  /** 업무별 검토 회차 번호 — 늦게 끝난 HEAD 조회가 다른 회차의 검토 커밋으로 남지 않게 (stampReviewCommit) */
  private reviewRounds = new Map<string, number>()
  private reviewSeq = 0
  /** 앱을 다시 켜며 되살린 결재 id → 저장 내용 (살아 있는 세션 요청이 없어 decide·answerQuestion이 새 지시로 이어 간다) */
  private restoredAsks = new Map<string, PendingApproval>()
  /** 복원 결재를 승인해 다시 실행할 때 한 번만 통과시키는 허용 */
  private oneShot = new OneShotAllow()
  /** 앱을 끄는 중 — 세션이 닫히며 결재가 취소돼도 저장본은 남긴다 */
  private isStopping = false
  /** 자율 진행에서 글 질문을 "스스로 판단해 계속" 재지시로 바꾼 횟수 (업무 카드 id, 카드가 없으면 직원 id별) */
  private textAskRetries = new Map<string, number>()
  /** 직원별로 마지막에 글 질문으로 올린 문장 — 같은 질문을 되풀이해 올리지 않는다 */
  private lastTextAsk = new Map<string, string>()
  /** 직원별로 이번 일에서 마지막에 단체방에 올린 중간 글 말풍선 — 짧은 글 이어 붙이기와 최종 보고 겹침 판단에 쓴다 (결재·질문 카드가 끼면 비운다) */
  private midBubble = new Map<string, MidBubble>()
  /** 직원별로 이번 일에서 단체방에 올린 중간 글 전부 (방·글) — 최종 보고 앞부분이 이미 올린 글이면 떼어 낸다 (카드가 껴도 일이 끝날 때까지 둔다) */
  private midPosted = new Map<string, { room: string; text: string }[]>()
  /** 직원별로 이번 일의 첫 중간 글과 그것을 착수 보고로 표시한 카드 — 카드가 생기면 첫 글을 착수 보고로, 리더가 턴 끝 답을 착수로 내면 되돌린다 (대표 결정 12-06) */
  private midStart = new Map<string, { first: number; start?: { chatId: number; taskId: string } }>()
  /** 플랜 한도 때문에 보류 중인 예약·기획 하위 업무 (다시 계산되므로 저장하지 않는다) */
  private heldJobs: (HeldItem & { parentId?: string })[] = []
  /** 대표가 "바로 시작"한 뒤 이 시각까지는 보류하지 않는다 */
  private holdBypassUntil = 0
  /** 대표가 보류 항목 하나만 "바로 시작"할 때, 그 항목만 이번 한 번 보류 검사를 건너뛴다 ('kind:id') */
  private holdBypassOnce = new Set<string>()
  private meetings: Meeting[] = []
  private schedules = new Map<string, Schedule>()
  /** 일정마다 가장 최근 실행 기록 (스냅숏 lastRun — 원본은 db.scheduleRuns()) */
  /** 지시문 다듬기 진행 중인 호출 (같은 글을 두 번 눌러도 AI는 한 번) */
  private refining = new Map<string, Promise<RefineResult>>()
  /** 배치 불러오기: 미리 본 파일(적용 전)·방금 전 배치(되돌리기) */
  private pendingLayout: { id: string; file: LayoutFile } | null = null
  private layoutBackup: LayoutBackup | null = null
  private lastScheduleRun = new Map<string, ScheduleRun>()
  /** 아직 '확인했어요'를 누르지 않은 예약 결과 (처리 대기 schedule-result) — runId → 기록 */
  private unackedScheduleRuns = new Map<string, ScheduleRun>()
  private chatReservations = new Map<string, ChatReservation>()
  private settings!: Settings
  private counters = new Map<string, Counters>()
  /** 직원별 마지막으로 본 상태와 그 상태가 시작된 시각 */
  private statusSeen = new Map<string, { status: Staff['status']; since: number }>()
  /** 마지막으로 스냅샷을 낸 날 (자정 갱신용) */
  private snapshotDay = startOfDay(new Date())
  private origins = new Map<string, Origin[]>()
  /** 턴을 막 끝낸 직원의 방 — 출처를 비운 뒤 올리는 글 질문도 같은 방에 가게 잠깐 둔다 */
  private finishingRoom = new Map<string, string>()
  /** 마지막으로 하던 일의 방 — 받은 일이 비어도(거절·멈춤·끝난 뒤 늦게 온 글) 소속 방으로 새지 않게 */
  private lastRoom = new Map<string, string>()
  /** 직원별로 직전에 끝낸 업무 카드 — 같은 카드의 반려 피드백이면 대화를 이어 가기 위해 */
  private lastDoneTask = new Map<string, string>()
  /** 직원별 /명령어: raw = 세션 원본(별칭·기본 명령 판정용), list = 자동완성 목록(스냅샷으로 나간다) */
  private commands = new Map<string, { raw: RawCommand[]; list: StaffCommand[] }>()
  /** 목록을 불러오는 중인 직원 (같은 요청이 겹치지 않게) */
  private commandsLoading = new Set<string>()
  /** /명령 설명 번역 (키: 원문 해시 + 언어 → 번역, null = DB에도 없음). 번역 중인 키는 원문 그대로 둔다 */
  private commandText = new Map<string, string | null>()
  private commandTextBusy = new Set<string>()
  /** 규칙으로 못 푼 셸 결재의 AI 추정 (가벼운 모델, 메모리 캐시) */
  private effectAi = createApprovalEffectAi({
    ask: (opts) => this.effectAsk(opts),
    // 플랜 한도로 보류 중이면 부르지 않는다 (규칙 줄·위험 동작 줄만 보인다)
    isPaused: () => this.currentHold('claude').isHeld,
  })
  private planUsage: PlanUsage[] = []
  /** Codex 사용률 (보류·알림 판정에는 쓰지 않는다 — Claude 직원 흐름과 분리) */
  private codexUsage: PlanUsage[] = []
  private codexUsageNote: CodexUsageNote | undefined
  /** Codex 사용률 조회 — 새로고침·앱 시작이 겹쳐도 app-server는 한 번만 부른다 */
  private readonly readCodexUsageShared = shareInFlight(() => this.readCodexUsage())
  /** 촬영용 데모(CLAUDE_OFFICE_DEMO=1)가 채운 결재 — 세션이 없으니 누르면 카드만 처리한다 */
  private demoApprovalIds = new Set<string>()
  private shop!: ShopState
  /** 3D 사무실 꾸미기 (docs/design-refresh/office-tycoon-3d) */
  private office3d!: Office3dDoc
  /** 레벨업 보상을 어디까지 챙겼는지 (매 갱신마다 DB를 두드리지 않게) */
  private rewardedLevel = 0
  /** 기본 지급을 확인한 레벨 (메모리 — 중복은 DB 키 levelgrant:{n}이 막는다) */
  private grantedLevel = 0
  /** 지금까지 오른 최고 회사 레벨 (직원을 내보내도 레벨이 내려가지 않게) */
  private companyLevelMax = 0
  /** 업무 카드는 한 사람에게 한 번에 하나씩 — 일하는 중이면 끝날 때까지 기다리는 카드 */
  /** keepResult: '다시 요청'으로 줄 선 카드 — 차례가 와도 지난 보고를 새 보고가 올 때까지 남긴다 */
  /** 줄에 선 시각(메모리) — 줄 알림 B 조건과 '줄 기다림' 기록 */
  private queuedAt = new Map<string, number>()
  /** 직원별 줄 알림 상태 — 마지막 알림 시각·지난번 줄이 길었나·이미 알린 맨 앞 카드 */
  private lineState = new Map<string, { lastAlertAt: number | null; wasLong: boolean; alerted: Set<string> }>()
  /** 대표 답 대기 다시 알림을 보낸 대기 (taskId:waitingSince) */
  private ownerWaitReminded = new Set<string>()
  /** 이 카드를 하는 동안 캡처 도구(report_image·capture_screen)를 쓴 카드 — 증거 감지용 */
  private captureTasks = new Set<string>()
  private taskQueue = new Map<string, { taskId: string; context: string; keepResult?: boolean; isAggregate?: boolean }[]>()
  /** 인터넷이 끊겨 멈춘 직원의 받은 일·대기 카드 — 연결되면 이어 간다 (저장하지 않는다: 앱을 끄면 사라진다) */
  private netParked = new NetParking<Origin, { taskId: string; context: string; keepResult?: boolean; isAggregate?: boolean }>()
  /** 보낸 지시 원문 (받은 일 origin과 같은 참조로 짝) — 오류로 멈추면 [다시 맡기기]가 같은 글을 다시 보낸다. 받은 일에서 빠지면 버린다 */
  private sentTexts = new Map<string, { origin: Origin; text: string; attachments: Attachment[]; reply?: StaffReply }[]>()
  /** 오류로 못 끝낸 일 (섬 카드 [다시 맡기기] 전까지): 대화·위임 지시 원문 + 업무 카드 id. 저장하지 않는다 */
  private lastFailed = new Map<string, { texts: { origin: Origin; text: string; attachments: Attachment[]; reply?: StaffReply }[]; taskIds: string[] }>()
  /** 보관한 일이 있을 때만 도는 연결 확인 타이머 */
  private netTimer: ReturnType<typeof setInterval> | null = null
  private isNetChecking = false
  /** 대화하려고 멈춘 직원 → 멈춘 업무 카드. 그 직원과 이야기가 끝나면 이어서 맡긴다 */
  private resumeAfterTalk = new Map<string, string[]>()
  /** 깨우지 않는 리더 알림 (팀원에게 직접 온 말, 규칙표 C): 다음에 그 리더에게 가는 지시 끝에 붙여 전한다. 저장하지 않는다 — 요청 목록의 분류 대기는 남는다 */
  private leadNotes = new Map<string, string[]>()
  /** 자동 점검 지시를 받은 직원 — 그 턴이 끝나면 다시 점검하지 않는다 (무한 반복 방지) */
  private autoChecked = new Set<string>()
  /** 완료 보고 뒤 자동 점검을 받은 리드 → 그 턴에 실제로 일을 했는지. 할 일 없이 답만 했으면 대화방에 올리지 않는다 */
  private quietChecks = new Map<string, { hasActed: boolean }>()
  /** 업무 보드에서 직접 멈춘 직원 — 저절로 이어 하지 않는다 */
  private hardStops = new Set<string>()
  /** 회의 결정 대기: 결정 id → 답을 기다리는 회의 진행 */
  /** 대기 중인 회의 결정 → 답을 넣는 함수 (ended = 회의 끝내기로 풀림) */
  private pendingDecisions = new Map<string, (answer: string, ended?: boolean) => void>()
  /** 대표가 끝내라고 한 회의 — 지금 발언이 끝나면 멈춘다 */
  private meetingStops = new Map<string, 'wrapup' | 'discard'>()
  /** 데모데이가 진행 중인지 (두 번째 시작을 막는다) */
  private isDemoRunning = false
  /** 데모데이 회의별 진행 중인 AI 호출 — 끝내기 때 바로 끊는다 */
  private demoAborts = new Map<string, Set<AbortController>>()
  private budgetWarned = new Set<string>()
  /** 대표에게 알린 앱 안내의 최근 기록 — 스냅샷으로 휴대폰에도 간다 */
  private notices: OfficeNotice[] = []
  private manager: HiredStaffManager
  /** 첫 업무 튜토리얼 (모의 진행 — 연습 직원은 세션 없이 대본대로) */
  readonly tutorial: Tutorial
  private watcher: ExternalWatcher
  private emitTimer: NodeJS.Timeout | null = null
  /** 마지막으로 받은 외부 세션 목록의 모양 (그대로면 현황을 다시 보내지 않는다) */
  private externalSig = ''
  private scheduleTimer: NodeJS.Timeout | null = null
  private approvalPrunedAt = 0
  /** 자동결재(대표 부재 중) 상태 */
  private auto: db.StoredAutoApprove = { config: { mode: 'off' }, counts: { edit: 0, command: 0, other: 0, answered: 0, waited: 0 }, wasActive: false, log: [] }
  /** 대표가 결재 옆에서 만든 "앞으로 항상 승인" 규칙 */
  private rules: ApprovalRule[] = []
  /** 회사 지식 창고 (최근에 고친 순) */
  private knowledge: KnowledgeEntry[] = []
  /** 결과물 갤러리 (끝낸 순) */
  private gallery: GalleryEntry[] = []
  /** 업무 카드를 시작한 시각 — 갤러리에 그 동안 올린 캡처만 모은다 (앱을 다시 켜면 카드 만든 시각) */
  private taskStartedAt = new Map<string, number>()
  /** 마지막 데모데이 (같은 날 두 번 열지 않고, 다음엔 그 뒤에 끝낸 업무만) */
  private demoDayLast: { date: string; at: number } | null = null
  private praise: Record<string, Praise> = {}
  /** 직원별 안 읽은 보고 개수 (대표가 직원 패널을 열면 지운다) */
  private unreadReports: UnreadReports = {}
  /** 직원·업무 카드별로 대신 승인해 준 쓰기 기록 (그 파일을 실행하거나 바뀐 스크립트·타깃을 돌리는 명령만 기다린다, H2·A4). 키는 직원id + 카드id */
  /** 작업 폴더(정규화 경로) → 고친 파일 기록 */
  private autoWritten = new WrittenStore((cwd) => fs.realpathSync.native(cwd))
  /** 자동결재가 기다리게 한 이유 — 곧 올라올 결재 카드가 가져간다 (직원별) */
  private waitReasons = new Map<string, ApprovalWaitReason>()
  /**
   * 자동결재 중 직원 질문에 답하는 자리 — 비서 기획에서 이 함수를 바꿔 끼운다 (질문 → 답 표를 돌려준다).
   * 비서가 생기기 전까지는 모든 질문에 "대표 부재 중, 알아서 판단하고 진행"
   */
  /** 비서 대화·카드 — 비서(secretary.ts)가 바꿔 끼운다. 스냅샷으로 PC 화면·휴대폰에 같이 간다 */
  secretaryState: () => SecretaryState | undefined = () => undefined

  /** 예시 칸 제안 — 비서가 바꿔 끼운다. 스냅샷을 만드는 중에 불리므로 snapshot()을 다시 부르면 안 된다 */
  suggestState: (snap: OfficeSnapshot) => SuggestState | undefined = () => undefined

  /** 직원 대화·챙기기용으로 AI를 한 번 부른다 (사용료는 비서 몫). 오래 걸리면 그만둔다 */
  async lifeAsk(o: { system: string; prompt: string; tier: 'light' | 'standard' }): Promise<string> {
    const abortController = new AbortController()
    const timer = setTimeout(() => abortController.abort(), LIFE_ASK_MS)
    try {
      const r = await askOnce({ ...o, cwd: os.homedir(), abortController, onRateLimit: (info) => this.onRateLimit(info) })
      this.recordUsage(SECRETARY_ID, r)
      return r.text
    } finally {
      clearTimeout(timer)
    }
  }
  /** 직원 대화·비서 챙기기 — officeLife가 바꿔 끼운다 (main/index.ts) */
  lifeState: () => LifeState | undefined = () => undefined

  /** 비서 대화가 바뀌면 화면에 다시 보낸다 */
  secretaryChanged() {
    this.scheduleEmit()
  }

  /**
   * 자동결재 중 직원 질문에 대신 답한다 — 비서가 바꿔 끼운다. null이면 답하지 않고 대표를 기다린다(결재함 질문으로 남는다).
   * 고정 답 AWAY_ANSWER는 비서가 아예 없을 때만 (리드 결정 · 한리뷰 Round 2 B1)
   */
  answerWhileAway: (staff: Staff, questions: StaffQuestion[]) => Promise<Record<string, string> | null> = async (_staff, questions) =>
    Object.fromEntries(questions.map((q) => [q.question, AWAY_ANSWER]))

  /** 인터넷이 돌아왔나 (보관한 일이 있을 때 NET_CHECK_INTERVAL_MS마다) — 시험에서는 끊김·복구를 흉내 내는 함수로 바꾼다 */
  private isNetBack: () => Promise<boolean>
  /** 결재 카드 AI 추정 호출 (가벼운 모델) — 시험에서는 가짜로 바꿔 진짜 AI를 부르지 않는다 */
  private effectAsk: AskFn

  /** opts: 시험에서 가짜 엔진(makeRuntime)·연결 확인(isNetBack)·결재 AI 추정(effectAsk)을 끼울 때만 넘긴다 */
  constructor(opts: { makeRuntime?: typeof createRuntime; isNetBack?: () => Promise<boolean>; effectAsk?: AskFn } = {}) {
    super()
    this.isNetBack = opts.isNetBack ?? (async () => net.isOnline() && (await this.isApiReachable()))
    this.effectAsk = opts.effectAsk ?? ((o) => askOnce({ ...o, tier: 'light', cwd: os.homedir(), onRateLimit: (info) => this.onRateLimit(info) }))
    this.manager = new HiredStaffManager({
      update: (id, patch) => this.patch(id, patch),
      log: (id, type, text) => {
        this.log(id, type, text)
        if (type === 'reply' && typeof text === 'string') this.postMidReply(id, text)
      },
      requestApproval: (a) => this.addApproval(a),
      isTalkTurn: (id) => {
        const kind = this.currentOrigins(id).at(-1)?.kind
        return kind === 'chat' || kind === 'user'
      },
      autoDecide: (id, toolName, input, summary, questions) => this.autoDecide(id, toolName, input, summary, questions),
      noteWrite: (id, toolName, input) => this.noteWrite(id, toolName, input),
      takeAside: (id) => this.takeAside(id),
      asideMissed: (id) => this.waitingMsgs.unhear(id),
      takeWaitReason: (id) => this.takeWaitReason(id),
      takeOneShotAllow: (id, toolName, summary) => this.oneShot.take(id, toolName, summary),
      isAutonomous: (id) => this.isAutonomous(id),
      isFullAutonomy: () => isFullAutonomy(this.auto.config),
      cancelApproval: (id) => this.dropApproval(id, '취소됨'),
      rateLimit: (info, provider) => (provider === 'codex' ? this.onCodexRateLimit(info) : this.onRateLimit(info)),
      finished: (id, summary, backgroundTasks, pending, isError) => {
        this.browserLive?.leaveRooms(id)
        this.onFinished(id, summary, backgroundTasks, pending, isError)
      },
      steps: (id, input) => this.onSteps(id, input),
      checks: (id, rounds) => this.onChecks(id, rounds),
      paceOf: (id) => this.paceOf(this.taskOriginOf(id)),
      stopped: (id, isCanceled) => {
        this.browserLive?.leaveRooms(id)
        if (isCanceled) this.onTurnCanceled(id)
        else this.onStopped(id)
      },
      failed: (id, error, pending) => {
        this.browserLive?.leaveRooms(id)
        this.onFailed(id, error, pending)
      },
      officeTools: (id) => this.officeTools(id),
      context: (id) => this.teamContext(id),
      ownerWords: (id, instruction, sendId) =>
        recentOwnerWords(db.ownerChatsTo(id, 20), instruction, undefined, undefined, this.origins.get(id)?.find((o) => o.sendId === sendId)?.wordId),
      companyContext: () => companyPrompt(this.settings.company),
      draft: (id, text) => this.emit('draft', { staffId: id, text }),
      saved: (id, tokens) => db.insertSaving(id, tokens),
      usage: (id, delta) => this.addTaskUsage(id, delta),
      workStarted: (id) => {
        this.waitingMsgs.unhear(id)
        void this.recordWorkStart(id)
      },
      workTool: (id) => this.cardForChatWork(id, true),
      touched: (id, file) => this.recordTouched(id, file),
      refDocs: (id) => {
        const merged = this.refDocsFor(id)
        // 작업 폴더의 CLAUDE.md는 세션이 알아서 읽어 들이므로 안내 목록에서 뺀다 (읽기 허용 경로에는 그대로 둔다)
        const cwd = this.hired.get(id)?.cwd.replace(/[\\/]+$/, '')
        const listed = merged.docs.filter((d) => !cwd || ![`${cwd}/CLAUDE.md`, `${cwd}\\CLAUDE.md`].some((p) => refDocKey(p) === refDocKey(d.path)))
        return { prompt: refDocsPrompt({ ...merged, docs: listed }), paths: merged.docs.map((d) => d.path) }
      },
      staffCapture: () => this.settings.staffCapture,
      reportStyle: () => this.settings.reportStyle,
      codexModels: () => lastProviderStatus()?.codex ?? null,
      browserBlockedNote: (id) => {
        if (!this.browserBlocked.has(id)) return null
        const holder = this.browserLock.holder()
        return t('staff.browser.sharedBusy', { name: (holder && this.hired.get(holder)?.name) || t('staff.browser.someone') })
      },
      // 서비스 연결의 '보내기 전에 항상 물어보기' — 장비로 허용한 도구여도, 자동 결재여도 늘 대표에게 묻는다
      mustAskTool: (id, toolName) => {
        const svc = serviceOfTool(toolName)
        return svc !== null && serviceAccess(db.loadServiceMeta(), svc, id, this.hired.get(id)?.provider).confirm
      },
      serviceToolBlocked: (id, toolName) => {
        const svc = serviceOfTool(toolName)
        return svc !== null && !serviceAccess(db.loadServiceMeta(), svc, id, this.hired.get(id)?.provider).allowed
      },
      // 일이 끝나도 공용 브라우저는 다른 직원이 기다릴 때만 놓는다 (안 그러면 끝날 때마다 창이 닫힌다)
      releaseBrowser: (id) => (this.browserLock.holder() === id && ![...this.browserBlocked].some((b) => b !== id) ? false : this.releaseBrowserFor(id)),
      waitBrowserTurn: (id, signal) => {
        this.showBrowserWait(id)
        return this.browserLive?.waitTurn(id, signal) ?? Promise.resolve('free')
      },
      browserGlance: (id) => this.browserLive?.glance(id) ?? null,
      isBrowserHeld: (id) => (id ? this.browserLive?.needsTurn(id) ?? false : this.isBrowserHeld()),
      equippedMcp: (id) => {
        const s = this.hired.get(id)
        if (!s) return {}
        const catalog = mcpConfigs(s.cwd)
        return Object.fromEntries(
          s.equipment.mcpServers.flatMap((name) => {
            // 기본 장비 '브라우저': 직원별 프로필로 Playwright MCP를 붙인다 (실행 환경이 없으면 빼고 연다)
            if (name === BROWSER_EQUIPMENT) {
              const isShared = this.settings.sharedBrowserLogin === true
              this.browserBlocked.delete(id)
              // 방 브라우저로 하는 일이면 도구는 차례가 오면 그 크롬에 붙는다
              const isInRoom = this.roomBrowserOf(id) !== null
              // 쥔 직원은 일이 끝나도 세션(=크롬)을 열어 둔 채 락을 들고 있다. 쉬는 중이면 지금 닫고 바로 넘겨받는다 (#22)
              const holder = isShared && !isInRoom ? this.browserLock.holder() : null
              if (holder && holder !== id && !this.manager.isWorking(holder) && !this.isBrowserInUse(holder)) this.manager.restart(holder)
              if (isShared && !isInRoom && !this.takeSharedLogin(id)) {
                this.browserBlocked.add(id)
                // 일하는 중이면 끝날 때 닫는다 (다음 지시 때 이 직원이 받는다). 대표가 직접 조작 중이면 건드리지 않는다
                if (holder && !this.isBrowserInUse(holder)) this.manager.restart(holder)
                return []
              }
              const config = browserMcpConfig(s.id, isShared, (profile) => this.browserLive?.endpoint(s.id, profile) ?? null)
              return config ? [[name, config]] : []
            }
            // 기본 장비 '컴퓨터 조작'(맥·윈도우)
            if (name === COMPUTER_EQUIPMENT) {
              const config = computerMcpConfig()
              return config ? [[name, config]] : []
            }
            // 서비스 연결로 등록한 도구는 고른 직원 범위 밖이면 주지 않는다
            if (serviceById(name) && !serviceAccess(db.loadServiceMeta(), name, id, s.provider).allowed) return []
            return catalog.has(name) ? [[name, catalog.get(name)!.config]] : []
          }),
        )
      },
      commands: (id, raw, terminalOnly) => {
        if (!this.hired.has(id)) return
        this.commands.set(id, { raw, list: toStaffCommands(raw, terminalOnly) })
        this.scheduleEmit()
        void this.translateCommands(id)
      },
    }, opts.makeRuntime)
    this.watcher = new ExternalWatcher(
      {
        sync: (external) => {
          // 2초마다 오는 확인: 목록이 그대로면 현황을 다시 보내지 않는다 (폴더·회사 레벨 확인은 예전처럼 매번 돈다)
          const sig = JSON.stringify(external)
          if (sig === this.externalSig) {
            this.syncWorkDirs()
            this.checkCompanyLevel()
            return
          }
          this.externalSig = sig
          this.external = external
          this.scheduleEmit()
        },
        waiting: (s, message) => this.emit('notify', { title: t('notify.attention', { name: s.name }), body: message, staffId: s.id }),
        asked: (s, a) => {
          this.postChat(s.id, t('officeMsg.question', { summary: a.summary }).slice(0, CHAT_TEXT_MAX), undefined, { id: a.id })
          this.emit('notify', { title: t('notify.question', { name: s.name }), body: a.summary.slice(0, 120), staffId: s.id })
        },
      },
      (sessionId) => [...this.hired.values()].some((s) => s.sessionId === sessionId),
      () => new Set([...this.hired.values()].map((s) => s.deskIndex)),
    )
    this.tutorial = new Tutorial({
      hirePractice: (input) => this.hire(input, true).id,
      createPracticeTeam: (name) => {
        const team: Team = { id: crypto.randomUUID(), name, color: TEAM_COLORS[this.teams.size % TEAM_COLORS.length], leadId: null, kind: 'hired', isPractice: true }
        db.insertTeam(team)
        this.teams.set(team.id, team)
        return team
      },
      createPracticeLab: (input) => {
        const lab: Lab = { ...input, id: crypto.randomUUID(), refDocs: [] }
        this.saveLabObj(lab)
        return lab
      },
      setTeamLead: (teamId, leadId) => {
        const team = this.teams.get(teamId)
        if (!team) return
        team.leadId = leadId
        db.updateTeamRow(team)
      },
      staffExists: (id) => this.hired.has(id),
      staffName: (id) => this.hired.get(id)?.name ?? '',
      task: (id) => this.tasks.get(id),
      saveTask: (task) => this.saveTask(task),
      createPracticeTask: ({ meetingId, ...input }) => {
        const task: Task = { ...this.createTask(input), meetingId: meetingId ?? null, isPractice: true }
        this.saveTask(task)
        return task
      },
      postPracticeChat: (from, text, room, meta) => this.postChat(from, text, undefined, undefined, room, Boolean(meta.isReport), { ...meta.taskId ? { taskId: meta.taskId } : {}, ...meta.reportKind ? { reportKind: meta.reportKind } : {}, isPractice: true }).id,
      chatExists: (id) => Boolean(db.getChat(id)),
      // 연습 허락은 addApproval을 거치지 않는다 — 저장·단체방 글·OS 알림·AI 효과 추정이 모두 생기지 않게
      addPracticeApproval: (staffId, approval) => {
        const s = this.hired.get(staffId)
        if (!s) return
        s.approvals = [...s.approvals.filter((a) => a.id !== approval.id), approval]
        this.scheduleEmit()
      },
      dropPracticeApproval: (approvalId) => {
        for (const s of this.hired.values()) if (s.approvals.some((a) => a.id === approvalId)) s.approvals = s.approvals.filter((a) => a.id !== approvalId)
        this.scheduleEmit()
      },
      meeting: (id) => this.meetings.find((m) => m.id === id),
      saveMeeting: (meeting) => {
        const i = this.meetings.findIndex((m) => m.id === meeting.id)
        this.meetings = i < 0 ? [meeting, ...this.meetings].slice(0, MEETING_KEEP) : this.meetings.map((m) => (m.id === meeting.id ? meeting : m))
        db.saveMeeting(meeting)
        this.scheduleEmit()
      },
      setBubble: (staffId, text) => this.patch(staffId, { activity: text, status: text ? 'working' : 'idle' }),
      addFunds: (amount, label, key) => db.addLedger(amount, 'bonus', label, key),
      hasPracticeData: () => this.hasPracticeData(),
      clearPracticeData: () => this.clearPracticeData(),
      changed: () => this.scheduleEmit(),
    })
    // 서비스 연결: 직원 목록을 알려 주고, 범위가 줄거나 끊긴 직원의 열린 세션 연결을 회수한다
    setServiceHooks({
      staff: () => [...this.hired.values()].map((s) => ({ id: s.id, provider: s.provider })),
      importedNames: () => {
        const names = new Set<string>()
        // 직원이 없어도 공통 설정(홈 폴더)의 도구는 본다
        for (const cwd of new Set([os.homedir(), ...[...this.hired.values()].map((s) => s.cwd)])) for (const n of importedMcpNames(cwd)) names.add(n)
        return [...names]
      },
      revoke: (ids) => this.manager.revokeServices(ids),
    })
  }

  start() {
    db.settleLiveSteps()
    this.settings = db.loadSettings()
    this.applyLanguage()
    // 재시작해도 이번 기간에 이미 보낸 예산 알림은 다시 보내지 않는다
    this.budgetWarned = new Set(pruneAlertKeys(db.loadBudgetAlerts(), new Date()))
    this.notices = db.loadOfficeNotices()
    for (const t of db.loadTeams()) this.teams.set(t.id, t)
    for (const l of db.loadLabs()) (l.endedAt ? this.archivedLabs : this.labs).set(l.id, l)
    for (const g of db.loadChatGroups()) this.chatGroups.set(g.id, g)
    // 앱이 꺼지면 진행 중이던 단계의 지시 연결이 끊기므로, 다시 켜면 이어서 할지 확인을 받는다
    this.runs = db
      .loadRuns(RUN_KEEP)
      .map((r) => (r.status === 'running' ? { ...r, status: 'checking', pendingOutput: '앱이 다시 켜졌어요. 이 단계를 다시 진행하거나(반려·다시) 다음 단계로 넘길 수 있어요.' } : r))
    for (const t of db.loadTasks()) this.tasks.set(t.id, this.restoreTaskResult(t))
    this.planUsage = db.loadPlanUsage()
    {
      // 옛 저장값(N시간·매일 시간대)은 꺼짐으로 옮긴다 — 완전 자율만 남았다 (12-11). 켜져 있던 것이 꺼지면 요약도 보내지 않는다
      const saved = db.loadAutoApprove()
      const config = normalizeAutoConfig(saved.config)
      this.auto = { ...this.auto, ...saved, config, wasActive: config.mode === 'full' ? Boolean(saved.wasActive) : false }
    }
    this.rules = db.loadApprovalRules()
    this.collabPairs = parseApprovedPairs(db.loadCollabPairs())
    this.knowledge = db.loadKnowledge()
    this.gallery = db.loadGallery()
    this.demoDayLast = db.loadDemoDayLast()
    this.praise = db.loadPraise()
    this.unreadReports = db.loadUnreadReports()
    this.shop = db.loadShop()
    this.office3d = db.loadOffice3d()
    this.markFounded()
    this.companyLevelMax = db.loadCompanyLevelMax()
    for (const s of db.loadSchedules()) this.schedules.set(s.id, s)
    this.settleScheduleRunsOnStart()
    for (const r of db.loadChatReservations()) this.chatReservations.set(r.id, r)
    // 꺼져 있는 동안 지난 예약은 바로 보내지 않고 '놓침'으로 두어 대표가 고르게 한다
    const missed = settleMissedOnStart([...this.chatReservations.values()], new Date())
    for (const r of missed) this.putReservation(r)
    if (missed.some((r) => r.isMissed)) this.emit('notify', { title: t('chat.reserve.missedTitle'), body: t('chat.reserve.missedBody', { count: missed.filter((r) => r.isMissed).length }), staffId: '' })
    this.meetings = db.loadMeetings(MEETING_KEEP).map((m) => {
      const settled = settleStaleMeeting(m, Date.now())
      // 데모데이는 닫은 결과를 저장까지 해서 다시 켜도 진행 표시(3/7 등)가 남지 않게 한다
      if (settled !== m && m.kind === 'demo') db.saveMeeting(settled)
      return settled
    })
    for (const { staffId, type, n } of db.logCounts()) this.counters.set(staffId, { ...this.counters.get(staffId), [type]: n })
    // 저장해 둔 되돌리기 기록은 폴더가 그대로일 때만 복원한다 (꺼져 있는 동안 파일·커밋·브랜치가 바뀌었으면 버린다)
    const storedBases = [...db.loadWorkBases()]
    this.workBaseCheck = Promise.all(
      storedBases.map(async ([id, { touched, ...base }]) => {
        if (await workBaseStillValid(base)) {
          this.workBases.set(id, base)
          if (touched.length) this.touchedFiles.set(id, new Set(touched))
        } else {
          this.staleWork.add(id)
          db.removeWorkBase(id)
        }
      }),
    ).then(() => undefined)
    for (const s of db.loadHiredStaff()) {
      // 엔진과 모델이 어긋난 직원(예: Claude 엔진에 GPT 모델)은 바로잡는다
      if (isEngineMismatch(s.provider, s.model)) {
        const fit = fitEngineModel(s.provider, s.model, [])
        s.provider = fit.provider
        s.model = fit.model
        db.fixStaffEngine(s.id, fit.provider, fit.model)
      }
      this.hired.set(s.id, s)
      // 익힌 매뉴얼 목록에 중복이 저장된 직원은 한 번 정리해 둔다
      if (Array.isArray(s.equipment.skills) && new Set(s.equipment.skills).size !== s.equipment.skills.length) {
        s.equipment = { ...s.equipment, skills: [...new Set(s.equipment.skills)] }
        db.saveEquipment(s.id, s.equipment)
      }
      const dir = this.workDirOf(s)
      s.cwd = dir.cwd
      s.cwdSource = dir.source
      // 연습 직원은 세션을 만들지 않는다 (지시가 가도 AI를 부르지 않게)
      if (!s.isPractice) this.manager.add(this.liveStaff(s))
    }
    // 예전 카드의 방 채우기 (한 번만) — 직원 소속 방이 필요해 직원을 읽은 뒤에, 이어 하기(resumeTasks) 전에
    this.backfillTaskRooms()
    this.backfillMemoTaskRooms()
    // 칸 배치로 옮기기 (shop.schema가 2가 아닐 때 한 번만) — 회사 레벨이 필요해 직원·기록을 읽은 뒤에
    try {
      const c = this.company()
      this.shop = db.migrateShopToGrid(c.level, legacyLevelOfXp(c.xp))
      this.shop = db.migrateShopToTwoDir(c.level)
    } catch (e) {
      console.error('[office] migrateShopToGrid', e)
    }
    // 평면이 바뀌어 바닥 밖이 된 가구는 서랍으로 (지급보다 먼저 — 새로 놓일 가구는 건드리지 않는다)
    this.settleShop(false)
    // 이미 도달한 레벨의 기본 지급 가구 (처음 한 번: Lv.1 책상·의자는 기본 자리 위치에 놓는다)
    this.grantLevelItems(this.company().level)
    this.watcher.start()
    // 예전 "질문 받기" hook은 고용 직원 질문까지 붙잡았다 — 깔려 있으면 고용 직원을 건너뛰는 명령으로 바꾼다
    try {
      upgradeAskHook()
    } catch (e) {
      console.error('[office] upgradeAskHook', e)
    }
    this.resumeTasks()
    this.applyDemoLive()
    this.tutorial.load()
    // 앱이 꺼져 있는 동안 기간이 끝났으면 켜자마자 요약한다
    this.syncAutoWindow()
    this.restorePendingApprovals()
    // 결재 기록: 예전 기록을 한 번 옮기고(최근 90일), 지난 줄을 지운다 (이후 하루에 한 번)
    this.importLegacyApprovals()
    this.pruneApprovalRecords()
    this.approvalPrunedAt = Date.now()
    this.scheduleTimer = setInterval(() => {
      if (Date.now() - this.approvalPrunedAt >= APPROVAL_PRUNE_EVERY_MS) {
        this.approvalPrunedAt = Date.now()
        this.pruneApprovalRecords()
      }
      this.releaseHeldIfRecovered()
      this.checkWaitAlerts()
      this.runDueSchedules()
      this.runDueChatReservations()
      this.runDemoDayIfDue()
      // 자동결재: 기간이 끝나면 저절로 끄고 요약, 켜져 있으면 남은 시간을 새로 보낸다
      if (this.syncAutoWindow()) this.scheduleEmit()
      // 직원 상태가 그대로면 스냅샷이 안 나가므로, 자정이 지나면 한 번 내보내 "오늘 완료"를 새로 센다
      const day = startOfDay(new Date())
      if (day !== this.snapshotDay) {
        this.snapshotDay = day
        this.scheduleEmit()
      }
    }, SCHEDULE_TICK_MS)
    this.scheduleEmit()
  }

  stop() {
    if (this.scheduleTimer) clearInterval(this.scheduleTimer)
    if (this.netTimer) clearInterval(this.netTimer)
    if (this.emitTimer) clearTimeout(this.emitTimer)
    this.emitTimer = null
    this.tutorial.stop()
    this.isStopping = true
    this.watcher.stop()
    this.manager.stopAll()
  }

  // ── 스냅샷 ────────────────────────────────────────────

  snapshot(): OfficeSnapshot {
    const monthStart = startOfMonth(new Date())
    const monthCostUsd = db.usageByStaffBetween(monthStart, Date.now() + 1).reduce((sum, r) => sum + r.c, 0)
    const projectTeams = new Map<string, Team>()
    const external = this.external.map((s) => {
      const id = `proj:${s.cwd}`
      if (!projectTeams.has(id)) projectTeams.set(id, { id, name: path.basename(s.cwd) || s.cwd, color: TEAM_COLORS[hash(s.cwd) % TEAM_COLORS.length], leadId: null, kind: 'project' })
      return { ...s, teamId: id }
    })
    const snap: OfficeSnapshot = {
      staff: [...[...this.hired.values()].map((s) => this.liveStaff(s)), ...external.map((s) => this.liveStaff(s))],
      teams: [...this.teams.values(), ...projectTeams.values()],
      labs: [...this.labs.values()],
      archivedLabs: [...this.archivedLabs.values()].sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0)),
      chatGroups: [...this.chatGroups.values()],
      runs: this.runs,
      company: { ...this.company(), badge: this.badgeLabel() },
      tasks: [...this.tasks.values()],
      meetings: this.meetings,
      schedules: [...this.schedules.values()].map((s) => {
        const lastRun = this.lastScheduleRun.get(s.id)
        return lastRun ? { ...s, lastRun } : s
      }),
      chatReservations: [...this.chatReservations.values()],
      ...(this.unackedScheduleRuns.size ? { scheduleResults: this.scheduleResultList() } : {}),
      settings: this.settings,
      monthCostUsd,
      planUsage: this.planUsage,
      ...(this.codexUsage.length ? { codexUsage: this.codexUsage } : {}),
      ...(this.codexUsageNote ? { codexUsageNote: this.codexUsageNote } : {}),
      planHold: this.planHoldState(),
      ...(this.notices.length ? { notices: this.notices } : {}),
      funds: this.funds(),
      claimable: this.claimableCount(),
      shop: this.shop,
      office3d: { ...this.office3d, ...this.office3dBest() },
      autoApprove: this.autoApproveStatus(),
      secretary: this.secretaryState(),
      life: this.lifeState(),
      staffCommands: Object.fromEntries([...this.commands].map(([id, c]) => [id, c.list.map((cmd) => ({ ...cmd, localizedDescription: this.describeCommand(cmd) }))])),
      tutorial: this.tutorial.snapshot(),
      ...(this.lineAlertList().length ? { lineAlerts: this.lineAlertList() } : {}),
    }
    return { ...snap, suggest: this.suggestState(snap) }
  }

  /** 실제 작업 폴더: 직접 지정한 폴더, 지정 안 했으면 홈 폴더(범용 — 지시에 나온 어느 프로젝트든 오간다) */
  private workDirOf(s: db.StoredStaff): { cwd: string; source: 'own' | 'none' } {
    if (s.ownCwd && fs.existsSync(s.ownCwd)) return { cwd: s.ownCwd, source: 'own' }
    return { cwd: os.homedir(), source: 'none' }
  }

  /** 작업 폴더가 바뀐 직원은 쉬는 중일 때 그 폴더에서 새 대화로 다시 연다 (일하는 중이면 끝난 뒤 다음 갱신 때) */
  private syncWorkDirs() {
    for (const s of this.hired.values()) this.syncWorkDir(s)
  }

  private syncWorkDir(s: db.StoredStaff) {
    const dir = this.workDirOf(s)
    if (dir.cwd === s.cwd) {
      s.cwdSource = dir.source
      return
    }
    // 인터넷 연결을 기다리는 직원도 같은 세션에서 이어 가야 하니 폴더를 바꾸지 않는다
    if (s.status === 'working' || s.status === 'netWait' || s.approvals.length) return
    s.cwd = dir.cwd
    s.cwdSource = dir.source
    this.manager.resetSession(s.id)
    this.commands.delete(s.id) // 폴더마다 스킬·명령이 다르다
    this.log(s.id, 'status', tk('log.cwdChanged', { dir: dir.cwd }))
  }

  private liveStaff(s: db.StoredStaff): Staff {
    const meeting = this.meetings.find((m) => isMeetingLive(m) && m.participantIds.includes(s.id))
    // Worker가 같은 객체를 계속 갱신하도록 원본에 덧붙여 돌려준다
    const labIds = [...this.labs.values()].filter((l) => l.memberIds.includes(s.id)).map((l) => l.id)
    // 스냅샷을 낼 때마다 상태가 바뀌었는지 보고 바뀐 시각을 남긴다 (고용·외부 직원 공통)
    const seen = this.statusSeen.get(s.id)
    const statusSince = seen && seen.status === s.status ? seen.since : Date.now()
    if (seen?.since !== statusSince) this.statusSeen.set(s.id, { status: s.status, since: statusSince })
    const todayDone = db.resultCountBetween(s.id, startOfDay(new Date()), Date.now() + 1)
    return Object.assign(s, { stats: this.statsOf(s.id), meetingId: meeting?.id ?? null, labIds, statusSince, todayDone, progress: this.progressOf(s), sent: this.sentOf(s.id), liveSteps: this.liveStepsOf(s.id), queuedTaskIds: this.queuedTaskIdsOf(s.id), praise: this.praise[s.id], unreadReports: unreadOf(this.unreadReports, s.id), isAutonomous: this.isAutonomous(s.id), awaitingTeam: this.isAwaitingTeamOf(s) }) as Staff
  }

  /** 차례를 기다리는 업무 카드 (대기열 + 인터넷 대기로 보관한 대기열) — 진행 중 칸이지만 아직 하지 않는 카드 */
  private queuedTaskIdsOf(staffId: string): string[] {
    return [...(this.netParked.peek(staffId)?.queued ?? []), ...(this.taskQueue.get(staffId) ?? [])].map((q) => q.taskId)
  }

  /** 지금 취소할 수 있는 대표 말: 대기 메시지·줄 선 말(회수) + 처리 중·인터넷 대기 중인 말(멈춤) */
  private sentOf(staffId: string): SentItem[] | undefined {
    if (!this.hired.has(staffId)) return undefined
    const origins = this.origins.get(staffId) ?? []
    const started = this.currentOrigins(staffId)
    const item = (o: Origin, isStarted: boolean): SentItem[] => (!o.fromOwner || (o.chatId === undefined && o.logId === undefined) ? [] : [{ ...(o.chatId === undefined ? {} : { chatId: o.chatId }), ...(o.logId === undefined ? {} : { logId: o.logId }), isStarted }])
    const list = [
      ...origins.flatMap((o) => item(o, started.includes(o))),
      ...(this.netParked.peek(staffId)?.origins ?? []).flatMap((o) => item(o, true)),
      ...this.waitingMsgs.list(staffId).flatMap((w) => (w.origin.chatId === undefined ? [] : [{ chatId: w.origin.chatId, isStarted: false }])),
    ]
    return list.length ? list : undefined
  }

  private progressOf(s: db.StoredStaff) {
    if (!this.hired.has(s.id)) return null
    // 방이 안 정해진 지시는 보고가 올라가는 방 중 첫 방(roomsForOrigins의 첫 값)에 묶는다 — 방이 정해진 지시는 보고와 같은 방에 뜬다
    const origins = this.origins.get(s.id) ?? []
    const fallbackRoom = this.roomsForOrigins(s.id, origins)[0]
    return buildStaffProgress({ status: s.status, origins: origins.map((o) => ({ ...o, room: this.originRoomOf(o, fallbackRoom) })), queued: this.manager.backlog(s.id), hasApproval: s.approvals.length > 0, nameOf: (id) => this.hired.get(id)?.name, waiting: this.waitingMsgs.list(s.id).map((w) => ({ id: w.id, text: w.shown ?? w.text, room: this.roomForOrigins(s.id, [w.origin]), ...(w.isPromised ? { heard: 'later' as const } : w.isHeard ? { heard: 'now' as const } : {}) })) })
  }

  /** 부탁받은 일이 오류·중지로 끝나 결과 없이 사라지지 않게: 요청을 닫고(대상당 1건 제한 해제) 부탁한 직원에게 못 마쳤다고 보고한다 */
  private failHelpRequests(staffId: string, ownOrigins: readonly Origin[], why: 'error' | 'stopped') {
    // 재위임 결과를 기다리느라 보류해 둔 요청도 함께 실패로 닫는다 (요청한 리더에게 끊기지 않고 알린다)
    const origins = [...ownOrigins, ...(this.helpHeld.get(staffId) ?? [])]
    this.helpHeld.delete(staffId)
    this.notifyHelpFailed(staffId, origins, why)
    this.helpLedger.release(staffId, [], (id) => this.isHelpLive(id))
  }

  /** 받은 도움 요청을 닫고 부탁한 직원에게 못 마쳤다고 알린다 (정상 보고 대신) */
  private notifyHelpFailed(staffId: string, origins: readonly Origin[], why: 'error' | 'stopped') {
    const name = this.hired.get(staffId)?.name ?? ''
    for (const o of origins) {
      if (o.kind !== 'help') continue
      const resumeCtx = this.helpLedger.close(o.reqId)
      if (!this.hired.has(o.fromId)) continue
      this.instruct(o.fromId, t(why === 'error' ? 'staff.msg.helpFailed.error' : 'staff.msg.helpFailed.stopped', { name }), { kind: 'user', room: o.room, ...(resumeCtx ? { help: resumeCtx } : {}), ...(o.isAutonomous ? { isAutonomous: true } : {}) })
    }
  }

  /** 맡긴 일을 팀원이 오류·중지로 못 끝냈으면 맡긴 리더에게 알린다 (리더가 없으면 건너뜀). 받은 일을 비우기 전에 한 번만 부른다 */
  private failDelegations(staffId: string, origins: readonly Origin[], why: 'error' | 'stopped', error = '') {
    const name = this.hired.get(staffId)?.name ?? ''
    const reason = failReasonOf(error)
    for (const n of delegateFailNotices(origins, (id) => this.hired.has(id))) {
      const text = why === 'error' ? t('staff.msg.delegateFailed.error', { name, reason: reason || '-' }) : t('staff.msg.delegateFailed.stopped', { name })
      this.instruct(n.leadId, text, { kind: 'user', room: n.room, ...(n.isAutonomous ? { isAutonomous: true } : {}), ...(n.parentCardId ? { cardId: n.parentCardId } : {}), ...(n.parentChatId ? { chatId: n.parentChatId } : {}) })
    }
  }

  /** 실행 중 예외(SDK·Codex 오류): 인터넷이 끊긴 것이면 받은 일을 보관해 연결되면 이어 가고, 아니면 받은 일을 정리한다 */
  private onFailed(staffId: string, error: string, pending = 0) {
    this.endSteps(staffId)
    errorLog.record('staff', error) // 피드백에 붙일 최근 오류 기록 (직원 이름은 넣지 않는다)
    // 보관 중에는 돌고 있는 턴이 없다 — 늦게 온 같은 실패(Claude가 세션을 닫으며 "returned an error result"로 다시 던진 것)는 연결 대기를 그대로 둔다
    if (this.netParked.has(staffId)) return void this.patch(staffId, { status: 'netWait', activity: '' })
    if (this.parkForNetwork(staffId, error)) return
    const origins = this.origins.get(staffId) ?? []
    const queued = this.taskQueue.get(staffId) ?? []
    this.keepLastRoom(staffId)
    this.origins.set(staffId, [])
    this.clearWritten(staffId)
    this.midBubble.delete(staffId)
    this.midPosted.delete(staffId)
    this.midStart.delete(staffId)
    this.taskQueue.set(staffId, [])
    this.settleFailed(staffId, error, origins, queued, { pending })
  }

  /** 보낸 지시 원문을 받은 일(origin)과 짝지어 둔다 — 오류로 멈추면 [다시 맡기기]가 같은 글을 다시 보내기 위해. 받은 일에서 이미 빠진 것은 버린다 */
  private rememberSent(staffId: string, origin: Origin, text: string, attachments: Attachment[], reply?: StaffReply) {
    const live = this.origins.get(staffId) ?? []
    this.sentTexts.set(staffId, [...(this.sentTexts.get(staffId) ?? []).filter((e) => live.includes(e.origin)), { origin, text, attachments, ...(reply ? { reply } : {}) }])
  }

  /** 오류로 못 끝낸 일을 기억한다: 업무 카드(하던 것·줄 선 것)는 id만, 대화·위임·부탁 지시는 원문. 매뉴얼 실행은 카드의 [다시 시도](retryRun)가 맡으니 뺀다 */
  private rememberFailed(staffId: string, origins: readonly Origin[], queued: readonly { taskId: string }[]) {
    const texts = (this.sentTexts.get(staffId) ?? []).filter((e) => origins.includes(e.origin) && e.origin.kind !== 'task' && e.origin.kind !== 'process' && !e.origin.cardId)
    const taskIds = [...new Set([...cardIdsOf(origins), ...queued.map((q) => q.taskId)])]
    if (texts.length || taskIds.length) this.lastFailed.set(staffId, { texts, taskIds })
    else this.lastFailed.delete(staffId)
  }

  /** 오류로 멈춘 직원에게 못 끝낸 일을 다시 보낸다 (섬 카드 [다시 맡기기], 12-07 대표): 카드는 담당 그대로 다시 시작, 대화·위임 지시는 같은 글을 다시.
   *  다시 보낼 게 없으면(쉬다가 세션만 끊김) 쉬는 중으로만 돌린다. 한도(session limit)가 안 풀렸으면 같은 오류로 다시 멈춘다 */
  retryFailed(staffId: string) {
    const s = this.hired.get(staffId)
    if (!s) return
    const failed = this.lastFailed.get(staffId)
    this.lastFailed.delete(staffId)
    if (s.status === 'error') void this.patch(staffId, { status: 'idle', activity: '' })
    if (!failed) return
    for (const e of failed.texts) {
      // 지난 말풍선·예약 실행 기록에는 다시 잇지 않는다 (새 지시로 올라간다)
      const origin: Origin = { ...e.origin }
      delete origin.chatId
      delete origin.scheduleRunId
      this.instruct(staffId, e.text, origin, e.attachments, '', false, e.reply)
    }
    this.startTasks(failed.taskIds)
    // 오류로 기획째 멈춘 자기 기획(취합 중·취합 차례 기다림)은 진행 중 칸에 있어 startTasks가 다시 맡기지 않는다 — 기획을 다시 잇는다
    for (const id of failed.taskIds) {
      const t = this.tasks.get(id)
      if (t?.status === 'doing' && t.assigneeId === staffId && t.plan?.status === 'approved' && t.plan.isPaused) this.resumePlan(t.id)
    }
  }

  /** 오류로 끝난 받은 일 정리: 대화방에 알리고, 부탁을 닫고, 업무 카드를 되돌린다 (보관했다 포기한 일도 여기로) */
  /** pending: 받은 일 가운데 아직 엔진에 전하지 않고 줄 서 있던 지시 수 (뒤쪽) — 그 카드는 시작 전이라 실패로 표시하지 않는다 */
  private settleFailed(staffId: string, error: string, origins: Origin[], queued: readonly { taskId: string }[], { notifyLeads = true, isFailure = true, pending = 0 } = {}) {
    // 하던 카드만 '실패' (줄 선 지시·대기 카드는 시작 전이라 그냥 할 일로). 대표·리더가 보관을 풀며 정리한 일은 실패가 아니다
    const failure = isFailure ? { at: Date.now(), reason: failReasonOf(error) } : undefined
    const ran = origins.slice(0, Math.max(0, origins.length - pending))
    // 섬 카드 [다시 맡기기]용: 오류면 못 끝낸 일(지시 원문·카드)을 기억해 둔다. 멈춤 정리는 다시 보낼 게 없다
    if (isFailure) this.rememberFailed(staffId, origins, queued)
    this.sentTexts.delete(staffId)
    for (const o of origins) if (o.kind === 'process') (failure && ran.includes(o) ? this.failRun(o.runId, failure) : this.stopRun(o.runId))
    // 실패가 아닌 정리(대표가 지우기·멈추기·새로 지시, 리더가 바꿔 맡김)는 오류가 아니라 멈춤으로 알린다 (dropWork와 같게)
    const why = isFailure ? 'error' : 'stopped'
    this.failHelpRequests(staffId, origins, why)
    if (notifyLeads) this.failDelegations(staffId, origins, why, isFailure ? error : '')
    for (const o of origins) for (const id of cardIdsOf([o])) this.returnToTodo(id, ran.includes(o) ? failure : undefined)
    // 예약 업무 실행 기록: 하던 것은 실패(오류 원인), 시작 전이었거나 정리면 멈춤
    for (const o of origins) if (o.scheduleRunId) this.finishScheduleOrigins([o], failure && ran.includes(o) ? 'failed' : 'stopped', failure && ran.includes(o) ? { reason: 'error', detail: failure.reason || error } : { reason: 'user_stop' })
    for (const q of queued) this.returnToTodo(q.taskId)
    for (const o of origins) this.setDelivery(o.chatId, staffId, { state: why })
    // 쉬는 중에 세션만 끊긴 경우는 다시 보낼 지시가 없으니 대화방에 알리지 않는다 (상태·기록에는 남는다)
    // 받은 일이 없고 대기 카드만 있으면 그 카드의 방으로 (소속 방으로 새지 않게)
    const errorRoom = this.roomForOrigins(staffId, origins.length ? origins : queued.map((q): Origin => ({ kind: 'task', taskId: q.taskId })))
    const notice = isFailure ? t('chat.runError') : t('officeMsg.stopped')
    if (origins.length || queued.length) this.postChat(staffId, notice, undefined, undefined, errorRoom, false, isFailure ? { errorDetail: error.slice(0, 2000) } : {})
    this.releaseHeld(staffId)
    this.releaseWaiting(staffId)
    this.scheduleEmit()
  }

  // ── 인터넷이 끊겼다 돌아오면 이어 하기 (shared/netResume.ts) ──────────

  /** 인터넷 오류면 받은 일·대기 카드를 꺼내 보관한다. 카드는 진행 중 그대로, 대기 지시도 보내지 않는다. 보관했으면 true */
  private parkForNetwork(staffId: string, error: string) {
    if (!this.hired.has(staffId)) return false
    const origins = this.origins.get(staffId) ?? []
    if (!this.netParked.park(staffId, error, origins, this.taskQueue.get(staffId) ?? [])) return false
    this.keepLastRoom(staffId)
    this.origins.set(staffId, [])
    this.clearWritten(staffId)
    this.midBubble.delete(staffId)
    this.midPosted.delete(staffId)
    this.midStart.delete(staffId)
    this.taskQueue.set(staffId, [])
    this.patch(staffId, { status: 'netWait', activity: '' })
    this.log(staffId, 'status', tk('log.netParked'))
    this.postChat(staffId, t('chat.netParked'), undefined, undefined, this.roomForOrigins(staffId, origins))
    if (!this.netTimer) {
      this.netTimer = setInterval(() => void this.checkNetwork(), NET_CHECK_INTERVAL_MS)
      this.netTimer.unref?.()
    }
    return true
  }

  /** 보관을 풀고 평소 오류처럼 정리한다 (대표가 새로 지시·중지했거나, 오래 연결되지 않았을 때) */
  /** opts.isFailure: 대표가 새로 지시·중지했거나 리더가 바꿔 맡겨 푼 보관은 false (실패 표시 없이 할 일로) */
  private cancelNetPark(staffId: string, opts: { notifyLeads?: boolean; isFailure?: boolean } = {}) {
    const p = this.netParked.cancel(staffId)
    if (!p) return
    this.patch(staffId, { status: 'idle', activity: '' })
    this.settleFailed(staffId, p.error, p.origins, p.queued, opts)
  }

  /** 연결 확인 (보관한 일이 있을 때만 돈다): 오래된 보관은 포기하고, 인터넷이 돌아왔으면 모두 이어 간다 */
  private async checkNetwork() {
    if (this.isNetChecking) return
    this.isNetChecking = true
    try {
      for (const [id, p] of this.netParked.takeExpired()) {
        this.patch(id, { status: 'idle', activity: '' })
        this.settleFailed(id, p.error, p.origins, p.queued)
      }
      if (!this.netParked.size) {
        if (this.netTimer) clearInterval(this.netTimer)
        this.netTimer = null
        return
      }
      if (!(await this.isNetBack())) return
      for (const id of this.netParked.ids()) this.resumeAfterNetwork(id)
    } finally {
      this.isNetChecking = false
    }
  }

  /** 보관 중인 직원이 쓰는 AI 서버에 닿는지 가볍게 본다 (응답 코드와 상관없이 답이 오면 연결된 것) */
  private async isApiReachable() {
    const hosts = new Set(this.netParked.ids().map((id) => (this.hired.get(id)?.provider === 'codex' ? 'https://chatgpt.com' : 'https://api.anthropic.com')))
    for (const url of hosts) {
      try {
        await net.fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) })
      } catch {
        return false
      }
    }
    return true
  }

  /**
   * 연결 대기로 보관한 일에서 지운·멈춘 카드/절차를 뺀다 (연결이 돌아와 다시 시작하지 않게).
   * 하던 일이면 그 직원 보관을 통째로 푼다 — 이어 하기는 같은 세션에 '이어 하라'고만 보내 그 일을 계속하므로 (하던 직원을 멈추는 것과 같다).
   * 차례를 기다리던 카드면 대기열에서만 뺀다
   */
  private dropParked(isDropped: (o: Origin) => boolean, taskId?: string) {
    for (const id of this.netParked.ids()) {
      const p = this.netParked.peek(id)
      if (!p) continue
      if (p.origins.some(isDropped)) this.cancelNetPark(id, { notifyLeads: false, isFailure: false })
      else if (taskId && this.netParked.dropQueued(id, (q) => q.taskId === taskId) && !p.origins.length && !p.queued.length) this.cancelNetPark(id, { notifyLeads: false, isFailure: false })
    }
  }

  /** 보관한 받은 일이 이미 지운 카드·멈춘 절차 단계인지 (다른 길로 지워졌어도 복구 때 건너뛰게) */
  private isStaleOrigin(o: Origin) {
    if (o.kind === 'process') return this.runs.find((r) => r.id === o.runId)?.status !== 'running'
    return cardIdsOf([o]).some((id) => !this.tasks.has(id))
  }

  /** 연결이 돌아왔다: 보관한 받은 일·카드를 되돌리고 같은 세션에 이어 하라고 보낸 뒤, 그동안 미뤄 둔 지시를 보낸다 */
  private resumeAfterNetwork(staffId: string) {
    // 보관 중에 지운 카드·멈춘 절차가 섞였으면 이어 하지 않고 보관을 푼다 (지운 대기 카드는 대기열에서만 뺀다)
    const parked = this.netParked.peek(staffId)
    if (parked?.origins.some((o) => this.isStaleOrigin(o))) return this.cancelNetPark(staffId, { notifyLeads: false, isFailure: false })
    this.netParked.dropQueued(staffId, (q) => !this.tasks.has(q.taskId))
    if (parked && !parked.origins.length && !parked.queued.length) return this.cancelNetPark(staffId, { notifyLeads: false, isFailure: false })
    const p = this.netParked.resume(staffId)
    const s = this.hired.get(staffId)
    if (!p || !s) return
    // 받은 일은 보관한 그대로 되돌린다 — 이어 하라는 지시는 새 출처를 더하지 않는다 (위임·부탁 보고가 두 번 가지 않게)
    this.origins.set(staffId, [...p.origins, ...(this.origins.get(staffId) ?? [])])
    this.taskQueue.set(staffId, [...p.queued, ...(this.taskQueue.get(staffId) ?? [])])
    this.patch(staffId, { status: 'working', activity: '' })
    this.log(staffId, 'status', tk('log.netResumed'))
    this.postChat(staffId, t('chat.netResumed'), undefined, undefined, this.roomForOrigins(staffId, p.origins))
    // 기다리는 동안 취소한 말이 있으면 그 안내도 붙는다 (withLeadNotes)
    const text = this.withLeadNotes(staffId, this.isAutonomous(staffId) ? `${t('staff.msg.netResume')}\n\n${this.autonomousNote()}` : t('staff.msg.netResume'))
    this.manager.instruct(staffId, text, [], false)
    this.releaseHeld(staffId)
    this.releaseWaiting(staffId)
    this.scheduleEmit()
  }

  /** 회사 경험치 = 고용 직원 경험치 합 + 직원 1명당 100. 레벨은 지금까지 오른 최고 레벨 아래로 내려가지 않는다 */
  private company() {
    // 연습 직원·빠른 대화 임시 직원은 회사 경험치에 넣지 않는다 (연습·임시 대화만으로 레벨·레벨업 보상이 생기지 않게)
    const hired = [...this.hired.values()].filter(countsAsStaff)
    return companyFromXp(hired.reduce((sum, s) => sum + this.statsOf(s.id).xp, 0) + hired.length * 100, this.companyLevelMax)
  }

  /** 회사 레벨이 오르면 축하하고 사무실을 넓힌다 (맵은 스냅샷의 company.level로 다시 그린다) */
  private checkCompanyLevel() {
    const c = this.company()
    if (this.companyLevel && c.level > this.companyLevel) {
      this.saveOffice3dDoc(withLevelWork(this.office3d, this.companyLevel, c.level, Date.now()))
      this.postChat('me', t('officeMsg.levelUp', { level: c.level, title: c.title }))
      if (!this.settings.isWorkMode) this.emit('notify', { title: t('notify.levelUp'), body: `Lv.${c.level} ${c.title}`, staffId: '' })
    }
    this.companyLevel = c.level
    if (c.level > this.companyLevelMax) {
      this.companyLevelMax = c.level
      db.saveCompanyLevelMax(c.level)
    }
    // 도달한 레벨마다 한 번씩 보상 (10단계로 바뀌기 전에 오른 레벨도 처음 켤 때 챙겨 준다)
    if (c.level > this.rewardedLevel) {
      for (let lv = 2; lv <= c.level; lv++) db.addLedger(lv * LEVEL_REWARD_UNIT, 'levelup', `Lv.${lv} ${COMPANY_LEVELS[lv - 1].title} 달성 보상`, `levelup:${lv}`)
      this.rewardedLevel = c.level
    }
    this.settleShop(true)
    this.grantLevelItems(c.level)
  }

  /** 바닥 밖·고정 칸에 걸린 가구를 서랍에 넣고 알린다(통로에 걸린 가구는 가까운 빈칸으로 비키기만). 앱 시작 때는 소식 한 줄, 레벨업 때는 알림도 (멱등 — 다시 불러도 뺄 게 없다) */
  private settleShop(isLevelUp: boolean) {
    if (this.shop.schema !== 2) return
    try {
      const { shop, count, moved } = db.settleShopGrid(this.company().level)
      if (!count && !moved) return
      this.shop = shop
      this.scheduleEmit()
      if (!count) return
      const text = t('notify.stowedBody', { count })
      this.postChat('me', `📦 ${text}`)
      if (isLevelUp && !this.settings.isWorkMode) this.emit('notify', { title: t('notify.stowedTitle'), body: text, staffId: '' })
      this.scheduleEmit()
    } catch (e) {
      console.error('[office] settleShop', e)
    }
  }

  /** 도달한 레벨의 기본 지급 가구를 서랍에 (레벨마다 한 번). 칸 배치로 옮기기 전이면 미룬다 */
  private grantLevelItems(level: number) {
    if (level <= this.grantedLevel || this.shop.schema !== 2) return
    try {
      const next = db.grantLevelItems(level)
      this.grantedLevel = level
      if (!next) return
      this.shop = next
      this.scheduleEmit()
    } catch (e) {
      console.error('[office] grantLevelItems', e)
    }
  }

  private statsOf(id: string): StaffStats {
    const c = this.counters.get(id) ?? {}
    const xp = Object.entries(XP).reduce((sum, [type, w]) => sum + (c[type as LogType] ?? 0) * w, 0)
    return { tasksDone: c.result ?? 0, toolCalls: c.tool ?? 0, approvals: c.approval ?? 0, xp, ...levelFromXp(xp) }
  }

  // ── 직원 ──────────────────────────────────────────────

  /** isPractice: 튜토리얼 연습 직원 (세션·인사·기록 없음). 첫 실제 고용이면 남아 있는 연습 회사를 먼저 지운다 */
  hire(input: HireInput, isPractice = false, isQuick = false): Staff {
    if (!isPractice && !isQuick && this.hasPracticeData()) this.tutorial.cleanup()
    // 토큰 절약 모드: 고용 창이 비워 보낸 값만 채운다 (연습 직원은 제외)
    const saver = isPractice ? {} : hireDefaults(this.settings.tokenSaverMode, input.provider ?? defaultProvider(lastProviderStatus()))
    input = { ...input, model: input.model || (saver.model ?? 'default'), memory: input.memory ?? saver.memory, effort: (EFFORT_LEVELS as readonly unknown[]).includes(input.effort) ? input.effort : saver.effort }
    const fit = fitEngineModel(input.provider ?? defaultProvider(lastProviderStatus()), input.model, lastProviderStatus()?.codex.models ?? [])
    input = { ...input, ...fit }
    const id = crypto.randomUUID()
    const hiredAt = Date.now()
    // 빠른 대화 임시 직원은 책상을 차지하지 않는다
    const deskIndex = isQuick ? -1 : this.nextDesk()
    db.insertStaff(id, input, deskIndex, hiredAt, isPractice, isQuick)
    if (input.memory && input.memory !== 'normal') db.updateStaffRow(id, { memory: input.memory })
    if (input.effort) db.updateStaffRow(id, { effort: input.effort })
    const staff: db.StoredStaff = {
      id,
      kind: 'hired',
      ...input,
      provider: input.provider ?? 'claude',
      ownCwd: input.cwd,
      sessionId: null,
      status: 'idle',
      activity: '',
      approvals: [],
      costUsd: 0,
      tokensIn: 0,
      tokensOut: 0,
      deskIndex,
      hiredAt,
      // 새 직원은 교육받은 매뉴얼만 쓴다 (매뉴얼실에서 교육)
      // 파일 고치기를 맡긴 직원은 처음부터 '보통'(검색·파일 보기도 알아서, 프로그램 실행은 결재)
      equipment: isQuick ? quickEquipment({ ...DEFAULT_EQUIPMENT, skills: [] }) : hireEquipment(input.approvalMode),
      pid: null,
      ...(isPractice ? { isPractice: true } : {}),
      ...(isQuick ? { isQuick: true, quickClosedAt: null, quickTitle: '' } : {}),
    }
    this.hired.set(id, staff)
    for (const labId of input.labIds ?? []) {
      const lab = this.labs.get(labId)
      if (lab) this.saveLabObj({ ...lab, memberIds: [...lab.memberIds, id] })
    }
    // 폴더를 안 고르면 홈 폴더에서 범용으로 일한다
    const dir = this.workDirOf(staff)
    staff.cwd = dir.cwd
    staff.cwdSource = dir.source
    const live = this.liveStaff(staff)
    if (isPractice) {
      this.scheduleEmit()
      return live
    }
    this.manager.add(live)
    // 빠른 대화는 인사·고용 기록 없이 바로 대화방으로
    if (isQuick) {
      this.scheduleEmit()
      return live
    }
    if (input.teamId && /팀장/.test(input.role)) {
      const team = this.teams.get(input.teamId)
      if (team && !team.leadId) this.updateTeam(team.id, { leadId: id })
    }
    this.log(id, 'status', tk('log.hired', { role: input.role }))
    this.postChat(id, t('chat.hiredGreeting', { role: input.role, name: input.name }))
    this.scheduleEmit()
    return live
  }

  /** 직원 대화를 Claude Code에서 이어서 연다. 일하는 중이면 막고, 열기 전에 사무실 쪽 세션을 닫아 다음 지시 때 터미널 대화까지 이어받게 한다 */
  async resumeInTerminal(staffId: string): Promise<string> {
    const s = this.hired.get(staffId)
    if (!s) return t('officeMsg.openNoStaff')
    if (!s.sessionId) return t('officeMsg.openNoSession')
    if (s.status === 'working' || s.status === 'waiting' || s.status === 'netWait') return t('officeMsg.openBusy')
    // 열 수 없으면(Codex CLI 없음) 사무실 쪽 세션은 그대로 둔다
    if (s.provider === 'codex' && !(await findCodexCli())) return t('staffPanel.resume.codexMissing')
    this.manager.restart(staffId)
    await openResumeInTerminal(s.cwd, s.sessionId, s.provider)
    return ''
  }

  fire(staffId: string, isSilent = false) {
    const s = this.hired.get(staffId)
    // 화면 밖(비서·휴대폰) 해고도 빠른 대화면 삭제와 같게 — 방 대화·세션 파일을 남기지 않는다
    if (s?.isQuick && !isSilent) return this.deleteQuickChat(staffId)
    // 결재 카드도 정리한다 (안 닫으면 단체방에 눌러도 반응 없는 카드가 남는다) — 엔진 대기는 remove가 거부로 푼다
    if (s) this.closeCards(s, s.approvals, 'canceled')
    this.lastTextAsk.delete(staffId)
    this.finishScheduleOrigins(this.waitingMsgs.list(staffId).map((w) => w.origin), 'stopped', { reason: 'user_stop' })
    this.waitingMsgs.clear(staffId)
    // 받은 일을 모두 내려놓는다 (하던 카드·대기 카드·절차 단계·위임·도움 요청) — 실행은 아래 manager.remove가 끈다
    this.dropWork(staffId, { leavingId: staffId })
    this.hardStops.delete(staffId)
    this.helpHeld.delete(staffId)
    // 인터넷 연결을 기다리며 보관한 카드는 할 일로 되돌린다
    const parked = this.netParked.cancel(staffId)
    if (parked) for (const id of [...parked.origins.flatMap((o) => (o.kind === 'task' ? [o.taskId] : [])), ...parked.queued.map((q) => q.taskId)]) this.returnToTodo(id, undefined, staffId)
    this.manager.remove(staffId)
    this.dropOfficeTools(staffId)
    void this.browserLive?.remove(staffId)
    this.releaseBrowserFor(staffId)
    this.hired.delete(staffId)
    this.commands.delete(staffId)
    db.deleteStaff(staffId)
    this.workBases.delete(staffId)
    this.staleWork.delete(staffId)
    this.touchedFiles.delete(staffId)
    for (const t of this.teams.values()) if (t.leadId === staffId) t.leadId = null
    for (const l of this.labs.values()) {
      if (l.memberIds.includes(staffId) || l.leadId === staffId) this.saveLabObj({ ...l, memberIds: l.memberIds.filter((m) => m !== staffId), leadId: l.leadId === staffId ? null : l.leadId })
    }
    // 끝나지 않은 카드는 담당 없는 할 일로 (진행 중·검토로 남으면 보드 어디에도 안 보인다)
    for (const t of [...this.tasks.values()]) if (t.assigneeId === staffId) this.releaseLeftCard(t.id)
    for (const sc of [...this.schedules.values()]) if (sc.staffId === staffId) this.schedules.delete(sc.id)
    if (s && !isSilent) this.postChat('me', t('officeMsg.staffLeft', { name: s.name }))
    this.markReportsRead(staffId)
    this.scheduleEmit()
  }

  // ── 빠른 대화 (임시 직원 한 명과 주고받는 대화방 — docs/specs/quick-chat-design.md) ──

  /** 새 빠른 대화: 임시 직원을 만든다 (책상·인원·수당 제외). 폴더를 안 고르면 홈 폴더. 결재 방식은 시작 창에서 고른 값(기본 매번 묻기) */
  startQuickChat(input: QuickChatInput): Staff {
    const provider: AiProvider = input.provider === 'codex' ? 'codex' : 'claude'
    return this.hire(
      {
        name: t('quick.staffName'),
        role: t('quick.role'),
        avatar: Math.floor(Math.random() * LEGACY_AVATARS),
        provider,
        model: quickModel(provider, input.model),
        cwd: input.cwd ?? '',
        systemPrompt: '',
        // 대화가 길어져도 새 대화로 넘기지 않는다 (세션 파일이 하나로 남아 삭제 때 함께 지울 수 있다)
        memory: 'full',
        approvalMode: (input.approvalMode ?? this.settings.quickApproval) === 'acceptEdits' ? 'acceptEdits' : 'ask',
        teamId: null,
      },
      false,
      true,
    )
  }

  /** 빠른 대화 방에 보낸 글: 그 임시 직원 한 명에게만 전한다. 닫힌 대화면 다시 진행 중으로, 제목이 없으면 첫 글로 */
  private sendQuickChat(s: db.StoredStaff, text: string, attachments: Attachment[], mode?: ChatSendMode, replyTo?: ChatMessage['replyTo']) {
    const room = quickRoomId(s.id)
    const mine = this.postChat('me', text, attachments, undefined, room, false, replyTo ? { replyTo } : {})
    if (s.quickClosedAt) {
      s.quickClosedAt = null
      db.updateQuickRow(s.id, { closedAt: null })
    }
    const body = text.trim()
    if (!s.quickTitle && body) {
      s.quickTitle = quickTitleFrom(body)
      db.updateQuickRow(s.id, { title: s.quickTitle })
    }
    // Claude Code 세션처럼 머리말 없이 그대로 전한다
    const message = body || t('quick.attachOnly')
    const origin: Origin = { kind: 'chat', room, chatId: mine.id, wordId: mine.id }
    if (mode === 'now' && s.status === 'working') {
      this.setDelivery(mine.id, s.id, { state: 'received' })
      void this.interrupt(s.id, message, attachments, origin)
    } else if (mode) {
      const isHeld = this.instructFromPanel(s.id, message, attachments, origin, body.startsWith('/') ? undefined : body || undefined)
      this.setDelivery(mine.id, s.id, { state: isHeld ? 'waiting' : 'received' })
    } else {
      this.setDelivery(mine.id, s.id, { state: 'received' })
      this.instruct(s.id, message, origin, attachments, '', true)
    }
    this.scheduleEmit()
  }

  /** 빠른 대화 닫기: 하던 일을 멈추고 기록은 보관한다 (사무실엔 방문자로 남는다). 그 방에 다시 글을 보내면 이어서 연다 */
  closeQuickChat(staffId: string) {
    const s = this.hired.get(staffId)
    if (!s?.isQuick || s.quickClosedAt) return
    // 줄 서 있던 말은 버린다 — 멈춘 뒤 다음 말이 저절로 시작되면 닫은 대화가 다시 열린다
    for (const w of this.waitingMsgs.list(s.id)) this.setDelivery(w.origin.chatId, s.id, { state: 'stopped' })
    this.finishScheduleOrigins(this.waitingMsgs.list(s.id).map((w) => w.origin), 'stopped', { reason: 'user_stop' })
    this.waitingMsgs.clear(s.id)
    this.heldLocal.delete(s.id)
    if (s.status === 'working' || s.status === 'waiting' || s.status === 'netWait') {
      this.hardStops.add(s.id)
      void this.interrupt(s.id)
    }
    s.quickClosedAt = Date.now()
    db.updateQuickRow(s.id, { closedAt: s.quickClosedAt })
    this.scheduleEmit()
  }

  /** 빠른 대화 삭제: 일 멈춤 → AI 세션 파일 → 임시 직원·기록·사용량·방 대화. 되돌릴 수 없다 (작업 폴더 파일은 건드리지 않는다) */
  deleteQuickChat(staffId: string) {
    const s = this.hired.get(staffId)
    if (!s?.isQuick) return
    if (s.status === 'working' || s.status === 'waiting' || s.status === 'netWait') this.hardStops.add(s.id)
    // 엔진을 먼저 내려야 세션 파일을 지운 뒤 다시 쓰지 않는다. 파일을 못 지우면 직원·기록을 남겨 다시 지울 수 있게 한다
    const { provider } = s
    this.manager.remove(staffId)
    // /clear 등으로 바뀌기 전 세션까지 모두 (db.saveSessionId가 빠른 대화의 지난 세션 id를 모아 둔다)
    const results = db.quickSessionIds(staffId, s.sessionId).map((id) => deleteSessionFile(provider, id))
    if (results.includes('failed')) {
      this.manager.add(this.liveStaff(s))
      this.hardStops.delete(s.id)
      throw new Error('quick session file delete failed')
    }
    this.fire(staffId, true)
    db.deleteStaffTraces([staffId])
    db.deleteRoomChats(quickRoomId(staffId))
    this.scheduleEmit()
  }

  /** 빠른 대화 관리 창: 빠른 대화 사용량 합계 + 대화마다 AI 세션 파일 크기 (읽기만, 파일이 없으면 0) */
  quickChatStats(): QuickChatStats {
    const sizes: Record<string, number> = {}
    for (const s of this.hired.values()) if (s.isQuick) sizes[s.id] = db.quickSessionIds(s.id, s.sessionId).reduce((sum, id) => sum + sessionFileSize(s.provider, id), 0)
    return { usage: db.quickUsageTotal(), sizes, perChat: db.quickUsageByStaff() }
  }

  /**
   * 직원 엔진(Claude ↔ GPT)을 바꾼다 — 화면·비서 공통 입구. 쉬는 중이고 새 엔진이 준비(설치·로그인)됐을 때만.
   * 모델은 새 엔진 기본값, 세션은 새로 시작(이전 대화는 다른 엔진으로 못 넘긴다). 장비는 그대로 두고 새 엔진에서 못 쓰는 연결 도구만 알린다
   * (세션을 열 때 엔진에 맞는 것만 붙으므로 되돌리면 다시 쓰인다). 업무 기록·카드·이름·직무·지침·랩은 건드리지 않는다
   */
  async changeEngine(staffId: string, provider: AiProvider): Promise<EngineChangeResult> {
    const s = this.hired.get(staffId)
    // 빠른 대화의 엔진 바꾸기는 2차 (맥락 인수인계 필요)
    if (!s || !countsAsStaff(s)) return { error: t('engineChange.error.notHired') }
    // 비서 카드의 엔진 칸은 글로 고칠 수 있어 엉뚱한 값이 올 수 있다
    if (provider !== 'claude' && provider !== 'codex') return { error: t('engineChange.error.notReady', { engine: String(provider) }) }
    if (s.provider === provider) return { error: '' }
    // 상태를 묻는 사이 일을 받았을 수 있어 두 번 본다
    const isBusy = () => s.status === 'working' || s.status === 'waiting' || s.status === 'netWait'
    if (isBusy()) return { error: t('engineChange.error.busy') }
    const status = lastProviderStatus() ?? (await providerStatus().catch(() => null))
    if (status?.[provider].state !== 'ready') return { error: t('engineChange.error.notReady', { engine: ENGINE_NAME[provider] }) }
    if (isBusy()) return { error: t('engineChange.error.busy') }
    const from = s.provider
    const model = fitEngineModel(provider, 'default').model
    db.fixStaffEngine(staffId, provider, model)
    s.provider = provider
    s.model = model
    // Worker는 엔진별 런타임을 만들 때 고르므로 새로 만들고, 저장된 세션 id·누적 기준값을 비워 새 대화로 시작한다
    this.manager.remove(staffId)
    this.manager.add(this.liveStaff(s))
    this.manager.resetSession(staffId)
    this.commands.delete(staffId) // /명령어 목록은 엔진마다 다르다
    const unsupported = engineUnsupportedMcp(equipmentCatalog(s.cwd), s.equipment.mcpServers, provider)
    const vars = { name: s.name, from: ENGINE_NAME[from], to: ENGINE_NAME[provider] }
    this.log(staffId, 'status', tk(unsupported.length ? 'log.engineChangedUnsupported' : 'log.engineChanged', { ...vars, tools: unsupported.join(', ') }))
    this.postChat('me', t('chat.engineChanged', vars))
    this.scheduleEmit()
    return { error: '', unsupported }
  }

  updateStaff(staffId: string, input: StaffPatch) {
    const s = this.hired.get(staffId)
    if (!s) return
    // 결재 방식·장비 같은 다른 필드가 섞여 들어와도(비서 카드) 반영하지 않는다
    const patch = pickStaffPatch(input)
    // 빠른 대화 임시 직원은 팀에 넣지 않는다 (위임·단체방 대상이 되면 안 된다)
    if (s.isQuick) delete patch.teamId
    // 엔진은 changeEngine으로만 바꾸니, 모델이 엔진에 안 맞으면 기본 모델로
    if (patch.model !== undefined) {
      const fit = fitEngineModel(s.provider, patch.model, lastProviderStatus()?.codex.models ?? [])
      patch.model = fit.provider === s.provider ? fit.model : 'default'
    }
    db.updateStaffRow(staffId, patch)
    if (patch.teamId !== undefined && patch.teamId !== s.teamId) {
      for (const t of this.teams.values()) if (t.leadId === staffId && t.id !== patch.teamId) this.updateTeam(t.id, { leadId: null })
    }
    const { cwd, effort, fast, ...rest } = patch
    Object.assign(s, rest)
    // 작업 폴더는 바로 맞춘다 — 쉬는 중이면 다음 지시부터 새 폴더 (일하는 중이면 syncWorkDir가 하던 일을 마친 뒤로 미룬다)
    if (cwd !== undefined) {
      s.ownCwd = cwd
      this.syncWorkDir(s)
    }
    // 생각 깊이·빠른 모드는 세션을 닫지 않고 바로 바꾼다 (없는 값 = 엔진 기본·끔)
    if (effort !== undefined || fast !== undefined) {
      if (effort === 'default') delete s.effort
      else if (effort !== undefined) s.effort = effort
      if (fast === false) delete s.fast
      else if (fast) s.fast = true
      this.manager.retune(staffId)
    }
    // 이름·직무·모델·업무 지침은 세션을 열 때 정해지므로, 바뀌면 다음 지시부터 새 값으로 이어간다
    if (patch.systemPrompt !== undefined || patch.name !== undefined || patch.role !== undefined || patch.model !== undefined) this.manager.restart(staffId)
    this.scheduleEmit()
  }

  /**
   * via: 원격(휴대폰)에서 온 지시면 기록 앞에 붙일 표시 (직원에게 가는 지시 글에는 넣지 않는다).
   * isDirect: 대표가 직접 보낸 말(직원 패널·단체방·휴대폰) — 기다리던 결재는 철회하고, 도구 결재로 멈춰 있었으면 끼어들어 바로 전한다
   */
  instruct(staffId: string, text: string, origin: Origin = { kind: 'user' }, attachments: Attachment[] = [], via = '', isDirect = false, reply?: StaffReply) {
    // 업무 카드 지시는 그 카드의 방으로 (보고·결과물·질문이 지시가 시작된 랩·팀 방에 올라가게)
    if (origin.kind === 'task' && origin.room === undefined) {
      const room = this.taskRoom(origin.taskId)
      if (room !== undefined) origin = { ...origin, room }
    }
    // 직전에 끝낸 같은 카드로 돌아온 대표 피드백(검토 반려)은 새 카드가 아니다 — 대화를 이어 간다
    const isNewCard =
      origin.kind === 'task' &&
      this.lastDoneTask.get(staffId) !== origin.taskId &&
      !this.isSamePlanWork(staffId, origin.taskId) &&
      !(this.origins.get(staffId) ?? []).some((o) => o.kind === 'task' && o.taskId === origin.taskId)
    const s = this.hired.get(staffId)
    // 연습 직원은 AI를 부르지 않는다 (튜토리얼 진행은 대본이 맡는다)
    if (!s || s.isPractice) return
    // 닫아 둔 빠른 대화도 직원 창·끼어들기로 일을 받으면 진행 중으로 돌아온다
    if (s.isQuick && s.quickClosedAt) {
      s.quickClosedAt = null
      db.updateQuickRow(s.id, { closedAt: null })
    }
    // 인터넷 연결을 기다리는 중: 대표가 직접 보낸 말이면 보관을 풀고(평소 오류 정리) 새 지시로 받는다. 그 밖의 지시는 이어 간 뒤에 보낸다
    if (this.netParked.has(staffId)) {
      if (!isDirect) return void this.heldLocal.set(staffId, [...(this.heldLocal.get(staffId) ?? []), { text, origin, attachments, via, isDirect, ...(reply ? { reply } : {}) }])
      this.cancelNetPark(staffId, { isFailure: false })
    }
    // /명령에는 답장을 붙이지 않는다 (직원에게도 말풍선에도 인용을 남기지 않는다)
    if (reply && parseSlash(text)) reply = undefined
    const logged = this.log(staffId, 'instruction', via ? `${via} ${text}` : text, attachments, reply?.replyTo)
    if (this.handleSlash(staffId, text, origin)) return
    const origins = this.origins.get(staffId) ?? []
    // 같은 카드는 받은 업무에 한 번만 (피드백으로 다시 보낼 때도 카드는 하나)
    const isSameTask = origin.kind === 'task' && origins.some((o) => o.kind === 'task' && o.taskId === origin.taskId)
    if (!isSameTask && origin.kind === 'task') this.clearWritten(staffId)
    const sendId = crypto.randomUUID()
    if (!isSameTask) {
      const o: Origin = { ...origin, ...this.browserChatOf(origin), text: origin.text || summarizeInstruction(text), logId: logged.id, sendId, ...(isDirect ? { fromOwner: true } : {}) }
      this.origins.set(staffId, [...origins, o])
      this.rememberSent(staffId, o, text, attachments, reply)
      // 대기하던 말이 새 업무로 바뀌어 담당만 정해 둔 카드는 일을 시작할 때 진행 중이 된다
      const startCard = o.kind === 'chat' && o.cardId ? this.tasks.get(o.cardId) : undefined
      if (startCard && startCard.status === 'todo' && startCard.assigneeId === staffId && !startCard.parentId) {
        this.saveTask({ ...startCard, status: 'doing', updatedAt: Date.now() })
        this.taskStartedAt.set(startCard.id, Date.now())
      }
    }
    // 자율 진행이면 지시 끝에 머리말을 붙인다 — 지침(시스템 프롬프트)은 세션을 새로 열어야 바뀌므로 (끝에 붙여 가벼운 업무 판정은 그대로)
    if (!parseSlash(text) && this.isAutonomous(staffId)) text = `${text}\n\n${this.autonomousNote()}`
    // 인용은 직원에게 넘기기 직전에 맨 앞에 한 번만 (기록·업무 제목에는 넣지 않았다)
    if (reply) text = this.withReplyContext(text, reply)
    text = this.withLeadNotes(staffId, text)
    ;({ text, attachments } = this.withRoomScreen(text, attachments, origin.screenChatId ?? (origin.kind === 'task' && isNewCard ? this.taskScreenChat(origin.taskId) : undefined)))
    text = this.withRoomTools(staffId, text)
    // 공용 로그인을 방이 써서 브라우저 도구 없이 연 세션이면, 방 브라우저를 쓸 수 있게 다시 연다
    if (this.browserBlocked.has(staffId) && this.roomBrowserOf(staffId) && !this.manager.isWorking(staffId)) this.manager.restart(staffId)
    if (isDirect && this.withdrawApprovals(staffId)) {
      // 결재를 기다리며 멈춘 턴은 대기열 지시를 받지 못한다 — 끼어들기처럼 끊고 바로 전한다 (/명령은 앞에 글을 붙이면 깨진다)
      void this.manager.interrupt(staffId, { text: parseSlash(text) ? text : `${t('staff.msg.withdrawn')}\n\n${text}${origins.length ? `\n\n${t('staff.msg.resumeWork')}` : ''}`, attachments, id: sendId })
      return
    }
    // 일하는 동안 미뤄 둔 작업 폴더 변경은 손이 빈 뒤 첫 지시 전에 적용한다 (끝나자마자 이어 받은 다음 업무가 옛 폴더에서 돌지 않게)
    this.syncWorkDir(s)
    this.manager.instruct(staffId, text, attachments, isNewCard, sendId)
  }

  /** 이 직원이 이미 알고 있는 기획의 일인가: 자기가 세운 기획의 단계 검토·취합이거나, 방금 끝낸 단계와 같은 기획의 다음 단계 — 새 대화로 넘기지 않는다 */
  private isSamePlanWork(staffId: string, taskId: string): boolean {
    const task = this.tasks.get(taskId)
    if (task?.plan && task.assigneeId === staffId && (task.plan.isAggregating || task.plan.handoffFor)) return true
    const last = this.tasks.get(this.lastDoneTask.get(staffId) ?? '')
    return Boolean(task?.parentId && last && (last.parentId === task.parentId || last.id === task.parentId))
  }

  // ── 자율 진행 (묻지 않고 끝까지) ───────────────────────

  /** 카드(또는 상위 기획 카드)가 자율 진행인가 */
  private isCardAutonomous(taskId: string) {
    return isTaskAutonomous(this.tasks.get(taskId), (id) => this.tasks.get(id))
  }

  /** 받은 일 목록에 자율 진행이 섞여 있는가 ('완전 자율' 단계는 보지 않는다 — 위임·카드에 물려줄 때 쓴다) */
  private hasAutonomousOrigin(origins: readonly Origin[]) {
    return resolveAutonomy({ isFull: false, origins, isTaskAutonomous: (id) => this.isCardAutonomous(id) })
  }

  /** 이 직원이 지금 자율 진행 중인가: '완전 자율' 기간이거나 자율 업무를 받아 하는 중 (고용 직원만) */
  private isAutonomous(staffId: string) {
    if (!this.hired.has(staffId)) return false
    return isFullAutonomy(this.auto.config) || this.hasAutonomousOrigin(this.origins.get(staffId) ?? [])
  }

  /** 직원에게 붙이는 자율 진행 안내 한 줄 — 완전 자율이면 위험 작업도 해도 된다고(모두 승인됨) 알린다 */
  private autonomousNote() {
    return t(isFullAutonomy(this.auto.config) ? 'staff.msg.fullAutonomous' : 'staff.msg.autonomous')
  }

  /** 지시창에서 '자율 진행'을 켜고 보낸 지시 — 휴대폰에서 켜면 PC에 알린다 (위험 작업은 자율 진행이어도 건너뛴다) */
  instructAutonomous(staffId: string, text: string, attachments: Attachment[] = [], reply?: StaffReply) {
    this.notifyRemoteChange('notify.remoteAutonomy')
    // 카드 없는 지시의 글 질문 재지시 횟수는 새 자율 지시마다 새로 센다
    this.textAskRetries.delete(staffId)
    this.clearWritten(staffId)
    this.instructFromPanel(staffId, text, attachments, { kind: 'user', isAutonomous: true }, undefined, reply)
  }

  /**
   * 대표가 직접 새 지시를 하면 그 직원의 대기 결재를 모두 '철회됨'으로 닫는다 (글 질문 카드 포함).
   * 엔진이 도구 결재로 기다리던 중이었으면 true — 거부로 돌려줬으니 부른 쪽이 끼어들어 새 지시를 전한다
   */
  private withdrawApprovals(staffId: string) {
    const s = this.hired.get(staffId)
    if (!s?.approvals.length) return false
    this.closeCards(s, s.approvals, 'withdrawn')
    return this.manager.withdraw(staffId)
  }

  /** 엔진에 답하지 않고 결재 카드를 닫는다 (철회·대체·퇴사). 엔진 쪽 대기는 부른 쪽이 푼다 */
  private closeCards(s: db.StoredStaff, list: readonly Approval[], result: 'withdrawn' | 'superseded' | 'canceled') {
    if (!list.length) return
    const ids = new Set(list.map((a) => a.id))
    s.approvals = s.approvals.filter((a) => !ids.has(a.id))
    const label = tk(result === 'withdrawn' ? 'log.withdrawn' : result === 'superseded' ? 'log.superseded' : 'log.firedCanceled')
    for (const a of list) {
      this.textAsks.delete(a.id)
      this.restoredAsks.delete(a.id)
      // 앱 결재를 기다리던 도구 호출은 반려로 풀어 준다
      this.appAsks.get(a.id)?.(false)
      this.appAsks.delete(a.id)
      this.unpersistApproval(a.id)
      // 새 지시·퇴사로 닫힌 카드도 기록에 '취소'로 남긴다 ("안 눌렀는데 카드가 사라졌다"를 찾을 수 있게) — 연습 카드는 빼고
      if (!this.demoApprovalIds.delete(a.id)) this.recordApproval(s.id, { approvalId: a.id, requestedAt: a.createdAt, result: 'canceled', actor: '', toolName: a.toolName, summary: a.summary, summaryI18n: a.summaryI18n, effectI18n: a.effectI18n })
      this.log(s.id, 'approval', { list: [label, `: ${a.toolName} `, a.summaryI18n ?? a.summary], sep: '' })
      this.settleChat({ id: a.id, result })
    }
    if (!s.approvals.length && s.status === 'waiting') this.patch(s.id, { status: 'idle', activity: '' })
  }

  /**
   * 앱이 직접 처리하는 /명령: /clear(새 대화), 앱 설정 명령(/model 등), 막힌 기본 명령(안내만). 처리했으면 true — 나머지 /명령은 세션에 그대로 간다
   */
  private handleSlash(staffId: string, text: string, origin: Origin) {
    const s = this.hired.get(staffId)
    const action = slashAction(text, this.commands.get(staffId)?.raw, s?.provider ?? 'claude')
    if (action.kind !== 'clear' && action.kind !== 'blocked' && action.kind !== 'setting') return false
    let notice: string
    if (action.kind === 'clear') {
      notice = t('slash.cleared')
      this.manager.resetSession(staffId)
      this.scheduleEmit()
    } else if (action.kind === 'setting') notice = this.applySettingCommand(staffId, action.name, action.args)
    else notice = t('slash.blocked', { name: action.name })
    this.log(staffId, 'status', notice)
    if (origin.kind === 'chat') this.postChat(OFFICE_SENDER, `${this.hired.get(staffId)?.name}: ${notice}`, undefined, undefined, origin.room)
    return true
  }

  /** /model·/effort·/fast는 직원 설정을 기존 변경 경로(updateStaff)로 바꾸고, 앱에 대응 설정이 없는 /advisor는 안내만 한다. 알려 줄 글을 돌려준다 */
  private applySettingCommand(staffId: string, name: 'model' | 'effort' | 'fast' | 'advisor', args: string) {
    if (name === 'effort') return this.applyEffortCommand(staffId, args)
    if (name === 'fast') return this.applyFastCommand(staffId, args)
    if (name !== 'model') return t('slash.noSetting', { name })
    const staff = this.hired.get(staffId)
    const isCodex = staff?.provider === 'codex'
    const codexModels = lastProviderStatus()?.codex.models ?? []
    const choices = (isCodex ? ['default', ...codexModels] : [...CLAUDE_MODEL_CHOICES]).join(', ')
    const current = staff?.model ?? 'default'
    const shown = (m: string) => (m === 'default' ? m : isCodex ? codexModelName(m) : claudeModelLabel(m, lastProviderStatus()?.claude.modelInfos))
    if (!args.trim()) return t('slash.model.current', { current: shown(current), choices })
    const model = isCodex ? parseCodexModelArg(args, codexModels) : parseModelArg(args)
    if (!model) return t('slash.model.unknown', { arg: args.trim().slice(0, 40), current: shown(current), choices })
    if (model === current) return t('slash.model.same', { model: shown(model) })
    this.updateStaff(staffId, { model })
    return t('slash.model.changed', { model: shown(model) })
  }

  private applyEffortCommand(staffId: string, args: string) {
    const choices = EFFORT_CHOICES.join(', ')
    const current = this.hired.get(staffId)?.effort ?? 'default'
    if (!args.trim()) return t('slash.effort.current', { current, choices })
    const effort = parseEffortArg(args)
    if (!effort) return t('slash.effort.unknown', { arg: args.trim().slice(0, 40), current, choices })
    this.updateStaff(staffId, { effort })
    return t('slash.effort.changed', { effort })
  }

  private applyFastCommand(staffId: string, args: string) {
    const parsed = parseFastArg(args)
    if (parsed === null) return t('slash.fast.unknown', { arg: args.trim().slice(0, 40) })
    const fast = parsed === 'toggle' ? !this.hired.get(staffId)?.fast : parsed
    this.updateStaff(staffId, { fast })
    return t(fast ? 'slash.fast.on' : 'slash.fast.off')
  }

  /** 앱 언어로 보여 줄 명령 설명 — 기본 명령은 사전, 나머지는 번역 캐시 (없으면 원문) */
  private describeCommand(cmd: StaffCommand): string {
    if (cmd.isBuiltin) return tx(`slash.desc.${cmd.name}`, cmd.description)
    return this.cachedCommandText(cmd.description, getLang()) ?? cmd.description
  }

  private cachedCommandText(text: string, lang: Lang): string | null {
    const key = commandTextKey(text, lang)
    if (!this.commandText.has(key)) this.commandText.set(key, db.loadTranslation(key))
    return this.commandText.get(key) ?? null
  }

  /** 이 직원 목록에서 아직 번역 안 된 스킬·커스텀 명령 설명을 Haiku 한 번으로 번역해 캐시하고 스냅샷을 갱신한다 */
  private async translateCommands(staffId: string) {
    const list = this.commands.get(staffId)?.list
    if (!list) return
    const lang = getLang()
    const texts = pendingDescriptions(list, lang, (text) => this.commandTextBusy.has(commandTextKey(text, lang)) || this.cachedCommandText(text, lang) !== null)
    if (!texts.length) return
    const keys = texts.map((text) => commandTextKey(text, lang))
    keys.forEach((k) => this.commandTextBusy.add(k))
    try {
      const { system, prompt } = translationPrompt(texts, lang)
      const r = await askOnce({ prompt, system, tier: 'light', cwd: os.homedir(), onRateLimit: (info) => this.onRateLimit(info) })
      this.recordUsage(staffId, r)
      const done = parseTranslations(texts, r.text)
      texts.forEach((text, i) => {
        const translated = done.get(text)
        // 실패한 설명은 이번 실행 동안 원문으로 두고 다시 묻지 않는다 (다음 실행에 한 번 더)
        this.commandText.set(keys[i], translated ?? text)
        if (translated) db.saveTranslation(keys[i], translated)
      })
    } catch {
      keys.forEach((k, i) => this.commandText.set(k, texts[i]))
    } finally {
      keys.forEach((k) => this.commandTextBusy.delete(k))
      this.scheduleEmit()
    }
  }

  /** 이 직원의 /명령어 목록이 없으면 불러온다 (결과는 스냅샷 staffCommands) */
  async loadStaffCommands(staffId: string) {
    if (!this.hired.has(staffId) || this.commands.has(staffId) || this.commandsLoading.has(staffId)) return
    this.commandsLoading.add(staffId)
    try {
      await this.manager.loadCommands(staffId)
    } catch (e) {
      this.log(staffId, 'error', t('slash.loadFailed', { error: String(e).slice(0, 120) }))
      // 빈 목록이라도 보내야 메뉴가 '불러오는 중…'에 멈추지 않는다. 다음에 세션을 열면 commands 콜백이 덮어쓴다
      if (this.hired.has(staffId) && !this.commands.has(staffId)) {
        this.commands.set(staffId, { raw: [], list: [] })
        this.scheduleEmit()
      }
    } finally {
      this.commandsLoading.delete(staffId)
    }
  }

  /** 대기 메시지: 일하는 중에 직원 패널에서 보낸 지시 — 하던 일이 끝나면 하나씩 보내고, 그때 기록에 넣는다 */
  private waitingMsgs = new WaitingMessages<Origin, Attachment, StaffReply>()

  /** 직원 패널·대화방에서 보낸 지시: 일하는 중이면 대기 메시지로 들고 있다가 끝나면 보낸다 (결재를 기다리는 중·/명령은 지금처럼 바로). shown = 화면에 보일 글 */
  /** 일하는 중이면 대기 메시지로 들고 있다가 끝나면 보낸다. 들고 있으면 true */
  instructFromPanel(staffId: string, text: string, attachments: Attachment[] = [], origin: Origin = { kind: 'user' }, shown?: string, reply?: StaffReply) {
    const s = this.hired.get(staffId)
    if (s && !s.isPractice && shouldWait({ status: s.status, approvals: s.approvals.length, text, isSlash: Boolean(parseSlash(text)) })) {
      this.waitingMsgs.add(staffId, { text, origin, attachments, ...(shown ? { shown } : {}), ...(reply ? { reply } : {}) })
      this.scheduleEmit()
      this.manager.poke(staffId)
      return true
    }
    this.instruct(staffId, text, origin, attachments, '', true, reply)
    return false
  }

  /** 하던 일을 끊지 않고 들려줄 수 있는 말인가 — 대표가 직접 한 말만. 다른 업무 카드에 붙은 말·자율로 맡긴 일은 그 일로 따로 해야 해서 끝난 뒤 전한다 */
  private isAsideable(staffId: string, o: Origin) {
    if ((o.kind !== 'user' && o.kind !== 'chat') || o.scheduleRunId || o.isAutonomous) return false
    return !o.cardId || cardIdsOf(this.currentOrigins(staffId)).includes(o.cardId)
  }

  /** 일하는 중에 대표가 한 말을 지금 턴에 끼워 넣을 글로. 말은 대기 메시지에 그대로 둔다 — 답하지 않고 일이 끝나면 평소처럼 지시로 간다 (말이 사라지지 않게) */
  private takeAside(staffId: string): string | null {
    const fresh = this.waitingMsgs.list(staffId).filter((w) => !w.isHeard && this.isAsideable(staffId, w.origin))
    if (!fresh.length) return null
    const parts = fresh.map((w) => {
      this.waitingMsgs.mark(staffId, w.id, { isHeard: true })
      const { text, attachments } = this.withRoomScreen(w.reply ? this.withReplyContext(w.text, w.reply) : w.text, w.attachments, w.origin.screenChatId)
      const files = attachments.map((a) => `\n- ${a.name}: ${a.path}`).join('')
      return t('staff.msg.aside', { id: asideId(w.id), text: `${text}${files}` })
    })
    this.scheduleEmit()
    return `${parts.join('\n\n')}\n\n${t('staff.msg.asideHow')}`
  }

  /** 직원이 일하면서 대표 말에 답했다 (answer_owner): 답을 그 방·직원 대화에 바로 올린다. later면 답만 올리고 말은 남겨 일이 끝난 뒤 지시로 보낸다 */
  private answerAside(staffId: string, id: string, answer: string, isLater: boolean): string {
    const body = answer.trim()
    const msg = this.waitingMsgs.list(staffId).find((w) => w.isHeard && asideId(w.id) === id.trim())
    if (!msg) return t('staff.tool.answerOwner.gone')
    if (!body) return t('staff.tool.answerOwner.empty')
    const { origin } = msg
    if (isLater) this.waitingMsgs.mark(staffId, msg.id, { isPromised: true })
    else {
      this.waitingMsgs.take(staffId, msg.id)
      this.log(staffId, 'instruction', msg.text, msg.attachments, msg.reply?.replyTo)
    }
    this.log(staffId, 'reply', body)
    if (origin.kind === 'chat') {
      const asked = origin.chatId === undefined ? undefined : db.getChat(origin.chatId)
      const m = this.postChat(staffId, body.slice(0, TASK_RESULT_MAX), undefined, undefined, this.roomForOrigins(staffId, [origin]), false, {
        ...(asked ? { replyTo: { id: asked.id, from: asked.from, text: asked.text.slice(0, 200) } } : {}),
        ...(asked?.threadOnly && asked.taskId ? { taskId: asked.taskId, threadOnly: true } : {}),
      })
      if (!isLater) this.setDelivery(origin.chatId, staffId, { state: 'done', reportId: m.id })
    }
    this.scheduleEmit()
    return t(isLater ? 'staff.tool.answerOwner.later' : 'staff.tool.answerOwner.done')
  }

  /**
   * 직원 패널 답장 대상을 찾는다 (보내는 순간 복사 — 기다리는 동안 기록이 지워져도 전해지게). 화면은 기록 id만 보낸다.
   * 그 직원의 기록이 아니거나 없거나 지시·답·보고가 아닌 기록(도구·상태 줄)이면 undefined — 오류 없이 보통 말로 보낸다
   */
  replyFor(staffId: string, logId?: number): StaffReply | undefined {
    if (typeof staffId !== 'string' || typeof logId !== 'number') return undefined
    const entry = db.logOfStaff(staffId, logId)
    if (!entry || (entry.type !== 'instruction' && entry.type !== 'reply' && entry.type !== 'result')) return undefined
    return { replyTo: replyTargetOf(entry), context: entry.type === 'instruction' ? quoteBodyOf(entry.text) : entry.text }
  }

  /** 직원에게 전하는 글 맨 앞에 원문 인용을 한 번 붙인다 (인용 → 빈 줄 → 내 글) */
  private withReplyContext(text: string, reply: StaffReply) {
    const name = reply.replyTo.from === 'me' ? t('chat.reply.me') : (reply.replyTo.name ?? this.hired.get(reply.replyTo.from)?.name ?? '')
    return `${t('chat.reply.context', { name, text: replyContextOf(reply.context) })}\n\n${text}`
  }

  /** 깨우지 않는 리더 알림을 넣어 둔다 — 리더 턴을 새로 시작하지 않는다 (일하는 중이면 다음 답에, 쉬는 중이면 다음에 깨어날 때 함께) */
  private addLeadNote(leadId: string, note: string) {
    this.leadNotes.set(leadId, [...(this.leadNotes.get(leadId) ?? []), note])
  }

  /** 넣어 둔 리더 알림을 지시 끝에 붙이고 비운다 (/명령은 앞뒤에 글을 붙이면 깨지므로 다음 지시로 미룬다) */
  private withLeadNotes(staffId: string, text: string) {
    const notes = this.leadNotes.get(staffId)
    if (!notes?.length || parseSlash(text)) return text
    this.leadNotes.delete(staffId)
    return `${text}\n\n${notes.join('\n\n')}`
  }

  // ── 방 브라우저 화면 함께 보내기 ───────────────────────

  /** 방 브라우저에서 보고 있는 화면. 읽지 못했으면 null (말은 그대로 보낸다) */
  async readRoomScreen(room: string | undefined): Promise<RoomCapture | null> {
    return (await this.browserLive?.capture(roomBrowserId(room))) ?? null
  }

  /** 화면의 글과 그림을 첨부 저장소에 둔다 — 나중에 이 일을 나눠 받는 직원도 같은 것을 본다 */
  private keepScreen({ page, text, shot }: RoomCapture) {
    const image = shot ? saveUpload(`${t('browserView.room.shotName')}.jpg`, 'image/jpeg', shot) : undefined
    const textId = saveUpload('screen.txt', 'text/plain', Buffer.from(text)).id
    return { image, screen: { ...page, textId, ...(image ? { shotId: image.id } : {}) } }
  }

  /** 엔진에 넘기기 직전에 화면을 붙인다 (기록·업무 제목에는 넣지 않는다). /명령은 뒤에 글을 붙이면 깨진다 */
  private withRoomScreen(text: string, attachments: Attachment[], chatId: number | undefined): { text: string; attachments: Attachment[] } {
    const screen = chatId && !parseSlash(text) ? db.getChat(chatId)?.screen : undefined
    if (!screen) return { text, attachments }
    const file = findById(screen.textId)
    const shot = screen.shotId ? attachmentById(screen.shotId) : null
    const note = screenNote(screen, file ? fs.readFileSync(file, 'utf8') : '', crypto.randomUUID().slice(0, 8), shot?.name ?? null)
    return { text: `${text}\n\n${note}`, attachments: shot && !attachments.some((a) => a.id === shot.id) ? [...attachments, shot] : attachments }
  }

  /** 방 브라우저를 열어 둔 채 보낸 말 → 그 방 브라우저. 닫으면 지운다 (앱을 끄면 브라우저도 꺼지므로 저장하지 않는다) */
  private roomBrowserChats = new Map<number, string>()

  /** 일을 시작할 때 그 일이 쓸 방 브라우저를 정해 둔다 — 하던 중에 방 브라우저를 열어도 쓰던 브라우저가 바뀌지 않게 */
  private browserChatOf(o: Origin): { browserChatId?: number } {
    const isOpen = (id: number) => this.roomBrowserChats.has(id)
    const cardId = cardIdOf(o)
    const id = [o.browserChatId, o.chatId, o.kind === 'delegate' ? o.parentChatId : undefined].find((x) => x && isOpen(x)) ?? (cardId ? this.taskScreenChat(cardId, isOpen) : undefined)
    return id ? { browserChatId: id } : {}
  }

  /** 지금 하는 일을 시킨, 방 브라우저를 열어 둔 채 보낸 말 — 이 일을 나눠 맡길 때 이어 준다 */
  private workBrowserChat(staffId: string): { browserChatId?: number } {
    const o = this.currentOrigins(staffId).findLast((x) => x.browserChatId && this.roomBrowserChats.has(x.browserChatId))
    return o ? { browserChatId: o.browserChatId } : {}
  }

  /** 이 직원이 지금 하는 일이 쓰는 방 브라우저 */
  roomBrowserOf(staffId: string): string | null {
    return this.roomBrowserChats.get(this.workBrowserChat(staffId).browserChatId ?? 0) ?? null
  }

  /** 브라우저를 기다리는 직원의 활동 글: 지금 누구를 기다리나 (쥔 쪽이 바뀌면 다시 부른다) */
  showBrowserWait(staffId: string) {
    const by = this.browserLive?.blockedBy(staffId)
    if (!by) return
    const activity = by === 'user' ? t('browserView.staff.waiting') : t('browserView.staff.waitingTurn', { name: this.hired.get(by.staffId)?.name ?? t('staff.browser.someone') })
    if (this.hired.get(staffId)?.activity !== activity) this.patch(staffId, { activity })
  }

  browserAskOf(staffId: string) {
    return browserAskOf(this.hired.get(staffId)?.approvals ?? [])
  }

  /** 브라우저 도구가 방 브라우저에 붙는다고 알린다 (장비로 브라우저를 가진 직원에게만) */
  private withRoomTools(staffId: string, text: string) {
    const room = roomOfBrowser(this.roomBrowserOf(staffId) ?? '')
    if (room === null || parseSlash(text) || !this.hired.get(staffId)?.equipment.mcpServers.includes(BROWSER_EQUIPMENT)) return text
    return `${text}\n\n[${t('browserView.staff.roomTools', { room: this.roomLabel(room) })}]`
  }

  /** 이 업무(하위 업무면 맨 위 업무)에 화면을 함께 보낸 가장 최근 말 */
  private taskScreenChat(taskId: string, isWanted = (id: number) => Boolean(db.getChat(id)?.screen)): number | undefined {
    const top = this.tasks.get(topTaskId(taskId, (id) => this.tasks.get(id)))
    const own = this.tasks.get(taskId)
    const asked = [...(top?.requests ?? [])].sort((a, b) => b.at - a.at).map((r) => r.chatId)
    return [...asked, top?.fromChat?.chatId, own?.screenChatId, top?.screenChatId].find((id) => id && isWanted(id))
  }

  /** 지금 하는 일을 시킨 말에 함께 온 화면 — 이 일을 나눠 맡기거나 부탁할 때 이어 준다 */
  private workScreenChat(staffId: string): { screenChatId?: number } {
    for (const o of [...this.currentOrigins(staffId)].reverse()) {
      const parentChatId = o.kind === 'delegate' ? o.parentChatId : undefined
      const cardId = cardIdOf(o)
      const id = [o.screenChatId, o.chatId, parentChatId].find((x) => x && db.getChat(x)?.screen) ?? (cardId ? this.taskScreenChat(cardId) : undefined)
      if (id) return { screenChatId: id }
    }
    return {}
  }

  /** 새로 만드는 카드에 남길 말: 화면이 온 말, 화면은 껐어도 방 브라우저를 열어 둔 말 */
  private cardScreenChat(staffId: string): { screenChatId?: number } {
    const id = this.workScreenChat(staffId).screenChatId ?? this.workBrowserChat(staffId).browserChatId
    return id ? { screenChatId: id } : {}
  }

  /** 대기 메시지 '지금 보내기'(하던 일을 멈추고 바로 전한다 — 끼어들기)·'취소' */
  async waitingAction(staffId: string, messageId: string, action: 'now' | 'cancel') {
    const msg = this.waitingMsgs.take(staffId, messageId)
    if (!msg) return
    this.scheduleEmit()
    if (action === 'cancel') {
      this.finishScheduleOrigins([msg.origin], 'stopped', { reason: 'user_stop' })
      this.closeCanceledWork(staffId, msg.origin)
      this.markCanceled(staffId, msg.origin, false)
      return
    }
    this.setDelivery(msg.origin.chatId, staffId, { state: 'received' })
    // 그사이 손이 비었으면 끊을 일이 없다 — 보통 지시로 보낸다
    if (this.hired.get(staffId)?.status !== 'working') return this.instruct(staffId, msg.text, msg.origin, msg.attachments, '', true, msg.reply)
    await this.interruptWith(staffId, msg.text, msg.attachments, msg.origin, msg.reply)
  }

  /** 하던 일이 끝났으면 대기 메시지를 하나 보낸다 (남은 것은 그 답이 끝난 뒤에). 보냈으면 true */
  private releaseWaiting(staffId: string) {
    const next = this.waitingMsgs.shift(staffId)
    if (next) {
      this.setDelivery(next.origin.chatId, staffId, { state: 'received' })
      // 예약 업무는 대표가 직접 보낸 말이 아니다 (결재를 거두지 않는다)
      this.instruct(staffId, next.text, next.origin, next.attachments, '', next.origin.kind !== 'schedule', next.reply)
    }
    return Boolean(next)
  }

  /** 끼어들기: 대화방에서 온 지시는 출처(방)를 남겨 결과가 그 방에 올라가게 한다. 직원 패널 지시는 지금처럼 출처 없이 */
  private async interruptWith(staffId: string, text: string, attachments: Attachment[], origin: Origin, reply?: StaffReply) {
    // 예약 업무도 출처를 남긴다 — 실행 기록이 끝·멈춤을 받게
    if (origin.kind !== 'chat' && origin.kind !== 'schedule') return this.interrupt(staffId, text, attachments, undefined, reply)
    this.log(staffId, 'status', tk('log.interrupted'))
    await this.interrupt(staffId, text, attachments, origin, reply)
  }

  /**
   * 하던 일을 멈춘다. 지시를 같이 주면 멈춘 뒤 그 지시를 바로 받는다 (끼어들기 — 하던 업무 카드는 그대로 이어 간다).
   * origin: 리더가 delegate로 끼어든 지시의 출처 — 끝난 결과가 [팀원 보고]로 리더에게 돌아가게 받은 일에 남긴다
   */
  async interrupt(staffId: string, text?: string, attachments: Attachment[] = [], origin?: Origin, reply?: StaffReply) {
    const s = this.hired.get(staffId)
    if (!s) return
    // 멈추면 방 브라우저 차례도 놓는다 (끼어든 일이 쓰면 다시 줄을 선다)
    this.browserLive?.leaveRooms(staffId)
    // 인터넷 연결을 기다리던 일은 돌고 있는 턴이 없다 — 보관을 풀어 정리하고, 지시가 있으면 새로 보낸다
    if (this.netParked.has(staffId)) {
      this.hardStops.delete(staffId)
      this.cancelNetPark(staffId, { isFailure: false })
      if (text?.trim()) return this.instruct(staffId, text, origin ?? { kind: 'user' }, attachments, '', true, reply)
      this.log(staffId, 'status', tk('log.stopped'))
      return
    }
    if (text?.trim()) {
      // 리더가 끼어든 경우는 누가 멈췄는지 이미 남겼다
      if (!origin) this.log(staffId, 'status', tk('log.interrupted'))
      if (reply && parseSlash(text)) reply = undefined
      const hadWork = Boolean(this.origins.get(staffId)?.length) && !parseSlash(text)
      const logged = this.log(staffId, 'instruction', text, attachments, reply?.replyTo)
      const sendId = crypto.randomUUID()
      // 직원 패널에서 끼어든 말도 받은 일에 남긴다 — 그 말만 골라 취소할 수 있게 (방이 없어 보고가 올라가는 자리는 그대로다)
      const mark = { logId: logged.id, sendId, ...(!origin || origin.kind === 'chat' ? { fromOwner: true } : {}) }
      if (!origin) this.origins.set(staffId, [...(this.origins.get(staffId) ?? []), { kind: 'user', text: summarizeInstruction(text), ...mark }])
      if (origin) {
        // 끊긴 턴은 보고로 치지 않으므로(hired.ts stopping='resume') 받은 일 맨 뒤 = 이어 보낸 지시 몫이다. 같은 리더의 출처가 이미 있으면 보고가 두 번 가지 않게 하나만
        const origins = this.origins.get(staffId) ?? []
        if (!origins.some((o) => o.kind === 'delegate' && origin.kind === 'delegate' && o.leadId === origin.leadId)) this.origins.set(staffId, [...origins, { ...origin, ...this.browserChatOf(origin), text: summarizeInstruction(text), ...mark }])
        if (this.isAutonomous(staffId)) text = `${text}\n\n${this.autonomousNote()}`
      }
      if (reply) text = this.withReplyContext(text, reply)
      text = this.withLeadNotes(staffId, text)
      ;({ text, attachments } = this.withRoomScreen(text, attachments, origin?.screenChatId))
      if (origin) text = this.withRoomTools(staffId, text)
      // 이 말에 답한 턴이 끝나면 하던 일까지 끝난 것으로 친다 — 그 턴에서 하던 일을 마저 하게 한다
      if (hadWork) text = `${text}\n\n${t('staff.msg.resumeWork')}`
      // 기다리던 결재는 '취소됨' 대신 '철회됨'으로 닫고 사유를 함께 전한다
      const withdrew = this.withdrawApprovals(staffId) && !parseSlash(text)
      // 끊긴 턴은 완료 처리를 거치지 않는다 — 다른 일·다른 방에서 끼어들었으면 하던 일의 단계 카드를 여기서 닫고, 같은 일에 더한 지시면 그 카드를 이어 쓴다.
      // 같은 리더가 또 끼어든 지시는 앞 지시 하나로 합쳐 뒀으니 그 지시를 따른다
      const mine = this.origins.get(staffId) ?? []
      const follow = mine.find((o) => o.sendId === sendId) ?? (origin?.kind === 'delegate' ? mine.find((o) => o.kind === 'delegate' && o.leadId === origin.leadId) : undefined)
      if (follow?.room !== undefined) this.stepsOrigin.set(staffId, follow)
      this.turnSteps(staffId)
      await this.manager.interrupt(staffId, { text: withdrew ? `${t('staff.msg.withdrawn')}\n\n${text}` : text, attachments, id: sendId })
      return
    }
    const asked = new Set(s.approvals.map((a) => a.id))
    await this.manager.interrupt(staffId)
    // 엔진이 걷지 않은 확인 카드(글 질문 등)도 닫는다 — 멈춘 뒤 새로 시작한 일의 카드는 건드리지 않는다
    const left = s.approvals.filter((a) => asked.has(a.id))
    for (const a of left) this.manager.decide(a.id, false)
    this.closeCards(s, left, 'withdrawn')
    this.log(staffId, 'status', tk('log.stopped'))
  }

  // ── 보낸 말 취소 ──────────────────────────────────────

  /** 취소를 처리하는 중인 말 — 두 번 눌러도 한 번만 */
  private canceling = new Map<Origin, CancelJob>()

  /**
   * 대표가 보낸 말 하나를 취소한다. 시작 전이면 회수하고, 처리 중이면 그 말만 멈춘 뒤 원래 하던 일을 이어 가게 한다.
   * 그사이 끝났거나 없는 말이면 아무것도 멈추지 않는다('gone'). 이미 고친 파일은 되돌리지 않는다
   */
  async cancelSent(staffId: string, ref: SentRef): Promise<CancelSentResult> {
    if (!this.hired.has(staffId)) return 'gone'
    const isRef = (o: Origin) => o.fromOwner === true && isSameSent(o, ref)
    const waiting = ref.chatId === undefined ? undefined : this.waitingMsgs.list(staffId).find((w) => w.origin.chatId === ref.chatId)
    if (waiting) {
      await this.waitingAction(staffId, waiting.id, 'cancel')
      return 'retracted'
    }
    const [parked] = this.netParked.dropOrigins(staffId, isRef)
    if (parked) return this.cancelParked(staffId, parked)
    const origin = (this.origins.get(staffId) ?? []).find(isRef)
    if (!origin) return 'gone'
    let job = this.canceling.get(origin)
    if (!job) {
      const started: CancelJob = { isConfirmed: false, run: Promise.resolve('gone') }
      this.canceling.set(origin, started)
      started.run = this.cancelOrigin(staffId, origin, () => (started.isConfirmed = true)).finally(() => this.canceling.delete(origin))
      job = started
    }
    return this.cancelAnswer(staffId, origin, job)
  }

  /** 엔진 답이 늦으면 'unknown'으로 먼저 알린다 — 취소는 계속 기다리다가 답이 오면 그 답대로 마무리한다 (회수됐는데 받은 일에 남아 있지 않게) */
  private async cancelAnswer(staffId: string, origin: Origin, job: CancelJob): Promise<CancelSentResult> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), stallTiming.cancelAnswerMs)))
    const r = await Promise.race([job.run, late])
    clearTimeout(timer)
    if (r) return r
    if (job.isConfirmed) return job.run
    return this.origins.get(staffId)?.includes(origin) ? 'unknown' : 'gone'
  }

  /** 인터넷을 기다리며 보관한 말: 남은 일이 있으면 이어 갈 때 이 말은 빼라고 알리고, 없으면 보관을 푼다 */
  private cancelParked(staffId: string, origin: Origin): CancelSentResult {
    this.closeCanceledWork(staffId, origin)
    this.markCanceled(staffId, origin, true)
    const left = this.netParked.peek(staffId)
    if (left?.origins.length) this.addLeadNote(staffId, t('staff.msg.sentCanceled', { text: origin.text ?? '' }))
    else if (!left?.queued.length) this.cancelNetPark(staffId, { notifyLeads: false, isFailure: false })
    this.scheduleEmit()
    return 'canceled'
  }

  private async cancelOrigin(staffId: string, origin: Origin, onConfirmed: () => void): Promise<CancelSentResult> {
    const how = origin.sendId ? await this.manager.cancelQueued(staffId, origin.sendId) : 'running'
    // 기다리는 사이 그 말이 끝났거나 일 전체가 멈췄으면 다른 일을 건드리지 않는다
    const before = this.origins.get(staffId) ?? []
    if (!before.includes(origin)) return 'gone'
    // 처리 중인지 확인하지 못했으면 아무것도 끊지 않는다 — 다른 일을 하고 있을 수 있다
    if (how === 'unknown') return 'unknown'
    onConfirmed()
    const isStarted = how === 'running'
    const current = isStarted ? this.currentOrigins(staffId) : []
    const rest = before.filter((o) => o !== origin)
    if (how !== 'queued') this.keepLastRoom(staffId, [origin])
    this.origins.set(staffId, rest)
    this.closeCanceledWork(staffId, origin)
    this.markCanceled(staffId, origin, isStarted)
    if (how !== 'queued') {
      if (this.stepsOrigin.get(staffId) === origin) this.stepsOrigin.delete(staffId)
      if (rest.length) this.turnSteps(staffId) // 남은 일이 단계 카드의 그 일이면 이어 쓰고, 아니면 닫는다
      else this.endSteps(staffId)
      // 줄 선 말은 엔진이 이어서 답한다. 끊기는 턴에 함께 있던 일만 안내를 보내 이어 가게 한다
      const behind = this.manager.backlog(staffId)
      const cut = isStarted ? rest.filter((o) => current.includes(o)) : rest.slice(0, Math.max(0, rest.length - behind))
      if (cut.length) {
        // 안내의 답이 맨 뒤에 오므로 이어 갈 일도 줄 선 말 뒤로 옮긴다 (답이 제 방에 올라가게)
        this.origins.set(staffId, [...rest.filter((o) => !cut.includes(o)), ...cut])
        const note = t('staff.msg.sentCanceled', { text: origin.text ?? '' })
        await this.manager.cancelRunning(staffId, { text: this.isAutonomous(staffId) ? `${note}\n\n${this.autonomousNote()}` : note, attachments: [] })
      } else await this.manager.cancelRunning(staffId, null)
    }
    this.scheduleEmit()
    return isStarted ? 'canceled' : 'retracted'
  }

  /** 취소한 말로 만든 카드는 '그만둠'으로 닫고(다른 일이 쓰지 않을 때만), 기존 업무에 붙은 요청이면 요청만 뗀다. 승인돼 진행 중인 기획은 두고 [그만두기]로 */
  private closeCanceledWork(staffId: string, origin: Origin) {
    this.finishScheduleOrigins([origin], 'stopped', { reason: 'user_stop' })
    const card = origin.cardId ? this.tasks.get(origin.cardId) : undefined
    const isOwnCard = card?.fromChat !== undefined && card.fromChat?.chatId === origin.chatId
    if (!card || !isOwnCard) return this.cancelLinkedRequest(staffId, origin)
    const isUsed = [...(this.origins.get(staffId) ?? []), ...this.waitingMsgs.list(staffId).map((w) => w.origin)].some((o) => o !== origin && cardIdsOf([o]).includes(card.id))
    if (!isUsed && card.plan?.status !== 'approved') this.quitOne(card.id, Date.now())
  }

  /** 함께 나간 앱 안내 줄("OO 님이 받았어요") — 말을 회수하면 같이 지운다 */
  private sentNotices = new Map<number, number[]>()

  /** 화면 표시: 시작 전에 뺀 말은 지우고(받은 사람이 모두 회수했을 때), 처리 중에 멈춘 말은 '취소됨'으로 남긴다 */
  private markCanceled(staffId: string, origin: Origin, isStarted: boolean) {
    if (origin.logId !== undefined) {
      const entry = isStarted ? db.updateLog(staffId, origin.logId, { isCanceled: true }) : db.takeLog(staffId, origin.logId)
      if (entry) this.emit('log', isStarted ? entry : { ...entry, isRetracted: true })
    }
    if (origin.chatId === undefined) return
    this.setDelivery(origin.chatId, staffId, { state: 'canceled', ...(isStarted ? { isStarted: true as const } : {}) })
    const m = db.getChat(origin.chatId)
    if (!m) return
    if (m.deliveries?.some((d) => d.state !== 'canceled' || d.isStarted)) return void this.emit('chat', m)
    for (const id of [origin.chatId, ...(this.sentNotices.get(origin.chatId) ?? [])]) {
      const gone = db.takeChat(id)
      if (gone) this.emit('chat', { ...gone, isRetracted: true })
    }
    this.sentNotices.delete(origin.chatId)
  }

  /** 취소로 손이 비었다 — 카드를 되돌리거나 멈춤 안내를 올리지 않고, 끝난 것처럼 다음 일로 넘어간다 */
  private onTurnCanceled(staffId: string) {
    void this.persistWork(staffId)
    this.endSteps(staffId)
    this.clearWritten(staffId)
    this.midBubble.delete(staffId)
    this.midPosted.delete(staffId)
    this.midStart.delete(staffId)
    this.startNext(staffId, false)
    this.releaseHeld(staffId)
    this.scheduleEmit()
  }

  // ── 단계 카드 ─────────────────────────────────────────

  /** 지금 일의 단계 카드 (직원마다 한 장) — 목록이 바뀌면 같은 글·기록을 고친다 */
  private stepCards = new Map<string, StepCard>()

  /** 끼어든 지시 — 받은 일 맨 앞(원래 일)의 방이 아니라 이 지시의 방에 단계 카드를 올린다 */
  private stepsOrigin = new Map<string, Origin>()

  private onSteps(staffId: string, input: unknown) {
    const items = parseSteps(input)
    if (!items || !this.hired.has(staffId)) return
    this.cardForChatWork(staffId)
    const doing = items.find((x) => x.state === 'doing')
    if (doing) this.patch(staffId, { activity: doing.text })
    const at = Date.now()
    const cur = this.stepCards.get(staffId)
    // 카드를 올린 뒤 글이 많이 쌓였으면 새로 올린다 — 옛 글에 묻혀 있으면 화면이 불러오지 않은 채라 끝난 뒤 카드가 안 보인다
    if (cur && (db.logCountAfter(staffId, cur.logId) > STEPS_BURIED || db.chatCountAfter(cur.room, cur.chatId) > STEPS_BURIED)) this.closeSteps(staffId, cur)
    else if (cur && this.saveSteps(staffId, { ...cur, items, at }, true)) return
    const { taskId, workId, room, isAsked } = this.stepsPlaceOf(staffId)
    const steps: WorkSteps = { items, isLive: true, workId, at }
    const m = this.postChat(staffId, this.stepsText(items), undefined, undefined, room, false, { steps, ...(taskId ? { taskId, ...(isAsked ? {} : { threadOnly: true as const }) } : {}) })
    const entry = this.log(staffId, 'tool', this.stepsLogText(items), undefined, undefined, { steps })
    this.stepCards.set(staffId, { chatId: m.id, room, logId: entry.id, items, at, workId, taskId })
  }

  /** 지금 하는 일의 단계 카드를 올릴 방과 이어진 업무 */
  private stepsPlaceOf(staffId: string) {
    const current = this.currentOrigins(staffId)
    const picked = this.stepsOrigin.get(staffId)
    const follow = picked && current.includes(picked) ? picked : undefined
    const followCard = follow && (cardIdOf(follow) ?? (follow.chatId ? db.getChat(follow.chatId)?.linkedTask?.taskId : undefined))
    // 리더가 끼어든 지시는 하던 업무에 더한 것 — 리더 쪽 카드가 따로 생겼어도 단계는 하던 업무의 것이다
    const taskId = follow && follow.kind !== 'delegate' ? this.threadMetaOf(followCard).taskId : this.threadTaskOf(staffId)
    const said = follow ?? current[0]
    return {
      taskId,
      workId: taskId ?? `say:${said?.chatId ?? ''}:${said?.logId ?? said?.sendId ?? ''}`,
      room: follow ? this.roomForOrigins(staffId, [follow]) : this.roomOf(staffId),
      // 대화로 시킨 일이 아니면(보드·기획·리더 지시) 중간 글처럼 업무 대화방 글로 센다 — 단체방은 단계 카드만 골라 함께 보인다
      isAsked: (follow ? [follow] : current).some((o) => o.kind === 'chat'),
    }
  }

  /** 화면이 맨 아래에 그릴 진행 중 단계 카드 */
  private liveStepsOf(staffId: string): LiveSteps | undefined {
    const c = this.stepCards.get(staffId)
    return c && { chatId: c.chatId, room: c.room, logId: c.logId, taskId: c.taskId, steps: { items: c.items, isLive: true, workId: c.workId, at: c.at } }
  }

  /** 턴이 끼어든 지시로 바뀐다 — 같은 방의 같은 일이면 단계 카드를 이어 쓰고, 다른 일·다른 방이면 닫는다 */
  private turnSteps(staffId: string) {
    const cur = this.stepCards.get(staffId)
    if (!cur) return
    const place = this.stepsPlaceOf(staffId)
    if (place.workId !== cur.workId || place.room !== cur.room) this.closeSteps(staffId, cur)
  }

  private stepsLogText = (items: readonly WorkStep[]) => tk('steps.log', { done: doneCount(items), total: items.length })
  private stepsText = (items: readonly WorkStep[]) => tr('steps.log', { done: doneCount(items), total: items.length })

  private saveSteps(staffId: string, card: StepCard, isLive: boolean) {
    const steps: WorkSteps = { items: card.items, isLive, workId: card.workId, at: card.at }
    const text = this.stepsText(card.items)
    if (!db.updateChatText(card.chatId, text)) return false
    const m = db.updateChatMeta(card.chatId, (meta) => ({ ...meta, steps }))
    if (m) this.emit('chat', m)
    const entry = db.updateLog(staffId, card.logId, { steps, text, textI18n: this.stepsLogText(card.items) })
    if (entry) this.emit('log', entry)
    this.stepCards.set(staffId, card)
    this.scheduleEmit()
    return true
  }

  /** 끝남·멈춤·오류·연결 끊김: 진행 표시를 멈춘다 */
  private endSteps(staffId: string) {
    this.stepsOrigin.delete(staffId)
    const cur = this.stepCards.get(staffId)
    if (cur) this.closeSteps(staffId, cur)
  }

  private closeSteps(staffId: string, card: StepCard) {
    this.saveSteps(staffId, card, false)
    this.stepCards.delete(staffId)
    this.scheduleEmit()
  }

  /** 중단된 직원의 업무 카드는 할 일로 되돌리고, 기획 하위 업무였으면 기획도 멈춰 둔다 (다음 단계가 저절로 시작되지 않게) */
  private onStopped(staffId: string) {
    // 멈춰도 세션은 대개 열린 채 남아 다음 지시를 받는다 — 그 세션이 쥔 사무실 도구 토큰을 살려 둬야 다시 시켰을 때 파일 붙이기·보고가 된다
    if (!this.manager.isSessionOpen(staffId)) this.dropOfficeTools(staffId)
    void this.persistWork(staffId) // 마지막 수정까지 반영한 폴더 상태로 다시 저장
    // 대화 지시로 만든 카드는 이어 가지 않는다 (예전처럼 멈춘 대화 지시는 다시 시켜야 시작)
    const chatCards = new Set((this.origins.get(staffId) ?? []).flatMap((o) => (o.kind !== 'task' && o.cardId ? [o.cardId] : [])))
    // 받은 일을 비우기 전에 방을 잡아 둔다 — 멈춤 안내가 하던 일의 방에 뜨게 (비운 뒤엔 소속 방으로 샌다)
    const room = this.roomOf(staffId)
    this.lastRoom.set(staffId, room)
    const taskIds = this.dropWork(staffId).filter((id) => !chatCards.has(id))
    // Esc·중단 버튼은 대개 말을 걸려고 멈춘 것 — 이야기가 끝나면 하던 카드(기획이면 기획째)를 이어 간다
    const isHard = this.hardStops.delete(staffId)
    if (!isHard && taskIds.length) {
      this.resumeAfterTalk.set(staffId, taskIds)
      this.postChat(staffId, t('officeMsg.stoppedWillResume'), undefined, undefined, room)
    } else this.postChat(staffId, t('officeMsg.stopped'), undefined, undefined, room)
    this.releaseHeld(staffId)
    this.releaseWaiting(staffId)
  }

  /** 받은 일을 모두 내려놓는다: 업무 카드·대기 카드는 할 일로, 프로세스는 멈추고, 피어 일·도움 요청은 중단으로 닫는다. 되돌린 카드 id */
  private dropWork(staffId: string, { notifyLeads = true, leavingId }: { notifyLeads?: boolean; leavingId?: string } = {}) {
    const origins = this.origins.get(staffId) ?? []
    const queued = this.taskQueue.get(staffId) ?? []
    this.endSteps(staffId)
    this.keepLastRoom(staffId)
    this.origins.set(staffId, [])
    this.clearWritten(staffId)
    this.midBubble.delete(staffId)
    this.midPosted.delete(staffId)
    this.midStart.delete(staffId)
    this.taskQueue.set(staffId, [])
    const taskIds = [...cardIdsOf(origins), ...queued.map((q) => q.taskId)]
    for (const id of taskIds) this.returnToTodo(id, undefined, leavingId)
    for (const o of origins) this.setDelivery(o.chatId, staffId, { state: 'stopped' })
    for (const o of origins) if (o.kind === 'process') this.stopRun(o.runId)
    this.finishScheduleOrigins(origins, 'stopped', { reason: 'user_stop' })
    this.failHelpRequests(staffId, origins, 'stopped')
    if (notifyLeads) this.failDelegations(staffId, origins, 'stopped')
    return taskIds
  }

  /** failure: 담당 직원이 오류로 못 끝냈으면 '실패' 표시를 단다 (직접 중단·바꿔 맡기기는 표시 없이). leavingId: 퇴사로 내려놓는 직원 */
  private returnToTodo(taskId: string, failure?: TaskFailure, leavingId?: string) {
    // 그만둔 뒤 바로 되돌린 카드: 그만둘 때 건 멈춤이 늦게 끝나도 되돌린 모습을 접지 않는다 (reopenQuitTasks)
    if (this.reopenedWhileStopping.delete(taskId)) return
    const t = this.tasks.get(taskId)
    if (!t || t.status !== 'doing') return
    // 승인된 기획 카드(하위 진행·취합 중)는 기획째 멈춰 두고, 나머지는 할 일로 되돌린다
    if (t.plan?.status === 'approved') return this.pausePlan(t.id, leavingId)
    // 확인 대기·다시 기획 중이던 기획안은 접는다 (결재함에 남지 않게)
    this.saveTask({ ...t, status: 'todo', plan: t.plan ? null : t.plan, ...(failure ? { failure } : {}), updatedAt: Date.now() })
    if (t.parentId) this.pausePlan(t.parentId, leavingId)
  }

  /**
   * 담당자가 퇴사한 카드: 완료가 아니면 담당 없는 할 일로 돌리고 기록에 까닭을 남긴다. 완료 카드는 담당만 뗀다.
   * 승인된 기획안은 남긴다 — 하위 업무 연결과 결과를 지키고, 이미 하던 하위 업무는 끝까지 한다. 담당이 없는 동안 advancePlan이
   * 다음 하위 업무·취합을 멈추고, 새 담당을 정하면(assignTask → takeOverPlan) 남은 단계부터 이어 간다. 승인 전 기획안은 접는다
   */
  private releaseLeftCard(taskId: string) {
    const t = this.tasks.get(taskId)
    if (!t) return
    if (t.status === 'done') return this.saveTask({ ...t, assigneeId: null })
    const now = Date.now()
    // 취합 중이었으면 그 취합은 끊겼으니 새 담당이 다시 모은다
    // 진행 중이던 기획이면 '퇴사 인계 대기' 표시를 남긴다 — 새 담당을 정할 때 이 표시가 있어야만 남은 단계부터 잇는다
    const awaitsHandover = isRunningPlan(t)
    const plan = t.plan?.status === 'approved' ? { ...t.plan, isAggregating: false, ...(awaitsHandover ? { awaitsHandover: true } : {}) } : t.plan ? null : t.plan
    this.saveTask({ ...t, status: 'todo', assigneeId: null, plan, history: noteTaskHistory(t.history, 'queued', now, 'assigneeLeft'), updatedAt: now })
    if (t.parentId && t.status === 'doing') this.pausePlan(t.parentId)
    // 인계 대기가 되는 순간 한 번만 알린다 — 리더가 취합 중이든 하위 업무를 기다리며 쉬는 중이든 (pausePlan은 퇴사 리더 안내를 띄우지 않는다)
    if (awaitsHandover && !t.plan?.awaitsHandover)
      this.postChat('me', `⏸ 담당 리더가 퇴사해 "${t.title}" 기획을 잠시 멈췄어요. 새 담당을 정하면 남은 단계부터 이어 가요.`.slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(t.id))
  }

  /** leavingId: 퇴사로 멈추면 그 직원 — 이 기획의 담당 리더면 안내 없이 멈추기만 한다 ('새 담당을 정하면 이어 간다' 안내는 releaseLeftCard가 한 번 띄운다) */
  private pausePlan(taskId: string, leavingId?: string) {
    const task = this.tasks.get(taskId)
    if (!task?.plan || task.plan.status !== 'approved' || task.plan.isPaused) return
    this.saveTask({ ...task, plan: { ...task.plan, isPaused: true }, updatedAt: Date.now() })
    if (leavingId && task.assigneeId === leavingId) return
    this.postChat('me', t('officeMsg.planPaused', { title: task.title }).slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(task.id))
  }

  /** 촬영용 데모: demo-seed가 남긴 실시간 상태(직원 상태·결재·사용률·터미널 세션)를 채운다. 꺼져 있으면 아무것도 안 한다 */
  private applyDemoLive() {
    const demo = loadDemoLive(app.getPath('userData'))
    if (!demo) return
    for (const [id, live] of demo.staff) {
      const s = this.hired.get(id)
      if (!s) continue
      s.status = live.status
      s.activity = live.activity
      s.approvals = live.approvals
      for (const a of live.approvals) this.demoApprovalIds.add(a.id)
    }
    this.planUsage = demo.planUsage
    this.codexUsage = demo.codexUsage
    this.watcher.setDemoSessions(demo.external)
    this.scheduleEmit()
  }

  /** 세션 쪽에서 사라진 결재는 카드도 지운다 (안 지우면 눌러도 반응 없는 카드가 남는다) */
  private dropApproval(approvalId: string, reason: string) {
    for (const s of this.hired.values()) {
      const a = s.approvals.find((x) => x.id === approvalId)
      if (!a) continue
      s.approvals = s.approvals.filter((x) => x.id !== approvalId)
      this.unpersistApproval(approvalId)
      this.recordApproval(s.id, { approvalId, requestedAt: a.createdAt, result: 'canceled', actor: '', toolName: a.toolName, summary: a.summary, summaryI18n: a.summaryI18n, effectI18n: a.effectI18n })
      this.log(s.id, 'approval', `${reason}: ${a.toolName} ${a.summary}`)
      this.patch(s.id, { status: s.approvals.length ? 'waiting' : 'working' })
      this.settleChat({ id: approvalId, result: 'canceled' })
    }
  }

  /** 결재한 쪽: 휴대폰(원격 표시가 붙은 호출·원격 호출 안)이면 phone, 아니면 PC 화면 */
  private actorOf(via: string): ApprovalActor {
    return via || isRemoteCall() ? 'phone' : 'pc'
  }

  /** 결재 기록 한 줄을 남기고 PC 화면에 알린다. 저장에 실패해도 결재 처리는 막지 않는다. 비밀값은 가려서 저장한다 */
  private recordApproval(staffId: string, r: Omit<db.NewApprovalRecord, 'staffId' | 'decidedAt'>) {
    try {
      // 업무 카드: 올라올 때 적어 둔 카드 → (자동결재처럼 카드 없이 바로 처리한 것은) 지금 하던 카드
      const taskId = r.taskId ?? (r.approvalId ? this.approvalTasks.get(r.approvalId) : undefined) ?? this.taskOriginOf(staffId) ?? undefined
      if (r.approvalId) this.approvalTasks.delete(r.approvalId)
      const rec = db.insertApprovalRecord({ ...r, staffId, decidedAt: Date.now(), summary: maskSecrets(r.summary), ...(r.answer ? { answer: maskSecrets(r.answer) } : {}), ...(taskId ? { taskId } : {}) })
      this.emit('approvalRecord', rec)
    } catch (e) {
      console.error('[office] recordApproval', e)
    }
  }

  /** 90일 지난 결재 기록 삭제 */
  private pruneApprovalRecords() {
    try {
      db.pruneApprovalRecords(Date.now() - APPROVAL_RECORD_KEEP_MS)
    } catch (e) {
      console.error('[office] pruneApprovalRecords', e)
    }
  }

  /** 메모로 시킨 예전 카드 중 방이 빈 맨 위 카드의 방을 한 번만 채운다 (보고가 올라간 방과 같은 값) */
  private backfillMemoTaskRooms() {
    try {
      const done = db.backfillMemoTaskRooms((id) => this.homeRoomOf(id), (id) => this.hired.has(id))
      if (!done) return
      for (const f of done.filled) {
        const t = this.tasks.get(f.id)
        if (t && t.room === undefined) this.tasks.set(f.id, { ...t, room: f.room })
      }
      console.log(`[office] backfillMemoTaskRooms: filled ${done.filled.length}, skipped ${done.skipped}`)
    } catch (e) {
      console.error('[office] backfillMemoTaskRooms', e)
    }
  }

  /** 방이 실리기 전 직원이 만든 카드의 방을 기록으로 찾아 한 번만 채운다 (확실한 카드만 — 나머지는 지금처럼 소속 방) */
  private backfillTaskRooms() {
    try {
      const done = db.backfillTaskRooms((id) => this.homeRoomOf(id))
      if (!done) return
      for (const f of done.filled) {
        const t = this.tasks.get(f.id)
        if (t && t.room === undefined) this.tasks.set(f.id, { ...t, room: f.room })
      }
      console.log(`[office] backfillTaskRooms: filled ${done.filled.length}, skipped ${done.skipped.length}`)
    } catch (e) {
      console.error('[office] backfillTaskRooms', e)
    }
  }

  /** 예전 log의 결재 줄을 결재 기록으로 한 번만 옮긴다 (최근 90일) */
  private importLegacyApprovals() {
    try {
      db.importLegacyApprovals(Date.now() - APPROVAL_RECORD_KEEP_MS, (text, i18n) => {
        const l = parseLegacyApproval(text, i18n)
        return l && { result: l.result, actor: l.actor, toolName: l.toolName, summary: maskSecrets(l.summary), ...(l.summaryI18n !== undefined ? { summaryI18n: l.summaryI18n } : {}), ...(l.answer ? { answer: maskSecrets(l.answer) } : {}) }
      })
    } catch (e) {
      console.error('[office] importLegacyApprovals', e)
    }
  }

  approvalHistory(staffId: string, opts: { beforeId?: number; limit?: number; filter?: ApprovalHistoryFilter; query?: string } = {}) {
    const limit = Math.min(Math.max(Math.floor(opts.limit ?? APPROVAL_HISTORY_PAGE), 1), APPROVAL_HISTORY_PAGE_MAX)
    return db.approvalRecordsPage(staffId, { limit, beforeId: opts.beforeId, filter: opts.filter, query: opts.query })
  }

  /** 모든 직원의 결재 기록 (결재함 '완료·보관') — 쪽 나누기·거르기는 approvalHistory와 같다 */
  approvalHistoryAll(opts: { beforeId?: number; limit?: number; filter?: ApprovalHistoryFilter; query?: string } = {}) {
    const limit = Math.min(Math.max(Math.floor(opts.limit ?? APPROVAL_HISTORY_PAGE), 1), APPROVAL_HISTORY_PAGE_MAX)
    return db.approvalRecordsPage(null, { limit, beforeId: opts.beforeId, filter: opts.filter, query: opts.query })
  }

  /** 오늘(이 PC 시간 자정부터) 모든 직원의 결재 건수 */
  approvalTodayCounts(): ApprovalTodayCounts {
    const midnight = new Date()
    midnight.setHours(0, 0, 0, 0)
    return db.approvalCountsSince(midnight.getTime())
  }

  /** 결재를 처리했으면 true (이미 끝난 결재면 false — 원격은 409로 알린다). via: 원격 표시 */
  decide(approvalId: string, allow: boolean, via = '', reason = '') {
    // 업무 연습의 가짜 허락: 연습 엔진이 받는다 (결재 기록·로그·단체방 정리 없이)
    if (this.tutorial.takeApproval(approvalId, allow)) return true
    // 받는 사람 미확인·생략 있는 결재는 허락 불가 (화면 잠금과 별개로 폰·원격 통로까지 여기서 막는다). 반려·수정 요청은 통과
    if (allow) this.assertApprovable(approvalId)
    // 글 질문 카드의 "넘기기" = 답 없이 닫기 (이미 끝난 턴이라 이어갈 도구 호출이 없다)
    if (this.textAsks.has(approvalId)) return this.closeTextAsk(approvalId, null, via)
    if (this.restoredAsks.has(approvalId)) return this.closeRestored(approvalId, { allow }, via)
    // 외부 직원 질문은 "넘기기" = 원래 창에서 답하도록 놓아 준다
    if (this.watcher.release(approvalId)) {
      this.settleChat({ id: approvalId, result: 'skipped' })
      return true
    }
    // 앱이 직접 올린 결재(프로젝트 간 협업 승인)는 기다리던 도구 호출에 답을 돌려준다
    const appAsk = this.appAsks.get(approvalId)
    if (appAsk) {
      this.appAsks.delete(approvalId)
      appAsk(allow)
    } else if (!this.manager.decide(approvalId, allow, reason) && !this.demoApprovalIds.delete(approvalId)) {
      this.dropApproval(approvalId, '이미 끝난 결재')
      return false
    }
    for (const s of this.hired.values()) {
      const a = s.approvals.find((x) => x.id === approvalId)
      if (!a) continue
      s.approvals = s.approvals.filter((x) => x.id !== approvalId)
      this.unpersistApproval(approvalId)
      // 질문을 반려 = 넘기기
      this.recordApproval(s.id, { approvalId, requestedAt: a.createdAt, result: a.questions ? 'skipped' : allow ? 'approved' : 'rejected', actor: this.actorOf(via), toolName: a.toolName, summary: a.summary, summaryI18n: a.summaryI18n, effectI18n: a.effectI18n, ...(reason && !allow ? { answer: reason } : {}) })
      this.log(s.id, 'approval', { list: [via ? `${via} ` : '', tk(allow ? 'log.approved' : 'log.rejected'), `: ${a.toolName} `, a.summaryI18n ?? a.summary, ...(reason && !allow ? [` — ${maskSecrets(reason)}`] : [])], sep: '' })
      this.patch(s.id, { status: s.approvals.length ? 'waiting' : 'working' })
      // 질문을 반려 = 넘기기 (답 없이 알아서 판단)
      this.settleChat({ id: approvalId, result: a.questions ? 'skipped' : allow ? 'approved' : 'rejected' })
    }
    return true
  }

  /** 승인 직전 검사 — 막아야 하면 BlockedError(reason: recipient_unknown | detail_truncated). 질문 카드·detail 없는 결재는 통과 */
  private assertApprovable(approvalId: string) {
    for (const s of this.hired.values()) {
      const a = s.approvals.find((x) => x.id === approvalId)
      if (!a) continue
      if (a.questions) return
      // 까닭 글은 화면과 같은 사전 글귀 (받는 사람 미확인 · 목록 생략 · 본문 잘림)
      const lock = approvalLock(a.detail)
      if (lock) throw new BlockedError(lock.reason, approvalLockText(lock.kind))
      return
    }
  }

  /** 결재를 '사유와 함께 수정 요청'으로 되돌린다 (즉시 반려 decide(id,false)는 그대로). 사유가 비면 거절 — 이미 끝난 결재면 false */
  requestRevision(approvalId: string, reason: string, via = '') {
    const text = String(reason ?? '').trim().slice(0, REVISION_REASON_MAX)
    if (!text) throw new Error('고칠 점을 적어 주세요.')
    // 질문 카드·앱 직접 결재처럼 수정 요청이 뜻 없는 것은 일반 반려로
    return this.decide(approvalId, false, via, text)
  }

  answerQuestion(approvalId: string, answers: Record<string, string>, via = '') {
    if (this.textAsks.has(approvalId)) return this.closeTextAsk(approvalId, answers, via)
    if (this.restoredAsks.has(approvalId)) return this.closeRestored(approvalId, { answers }, via)
    if (!this.watcher.answer(approvalId, answers) && !this.manager.answer(approvalId, answers) && !this.demoApprovalIds.delete(approvalId)) return false
    this.settleChat({ id: approvalId, result: 'answered', answer: answersText(answers) })
    for (const s of this.hired.values()) {
      const a = s.approvals.find((x) => x.id === approvalId)
      if (!a) continue
      s.approvals = s.approvals.filter((x) => x.id !== approvalId)
      this.unpersistApproval(approvalId)
      this.rememberAnswers(s, a, answers)
      this.recordApproval(s.id, { approvalId, requestedAt: a.createdAt, result: 'answered', actor: this.actorOf(via), toolName: a.toolName, summary: a.summary, summaryI18n: a.summaryI18n, answer: answersText(answers) })
      this.log(
        s.id,
        'approval',
        `${via ? `${via} ` : ''}답변: ${Object.entries(answers)
          .map(([q, ans]) => `${q} → ${ans}`)
          .join(' / ')}`,
      )
      this.patch(s.id, { status: s.approvals.length ? 'waiting' : 'working' })
    }
    return true
  }

  /** 원격(휴대폰)이 사무실에 할 수 있는 일 전부 — 상태 보기·결재·질문 답·기획 확인·지시 (그 밖의 기능은 여기로 닿지 않는다) */
  /** 글 질문 카드를 닫는다. 답이 있으면 "질문 → 답"을 그 직원에게 새 지시로 보내 이어 가게 한다 */
  private closeTextAsk(approvalId: string, answers: Record<string, string> | null, via: string) {
    const ask = this.textAsks.get(approvalId)
    if (!ask) return false
    this.textAsks.delete(approvalId)
    this.unpersistApproval(approvalId)
    const s = this.hired.get(ask.staffId)
    if (s) {
      const a = s.approvals.find((x) => x.id === approvalId)
      s.approvals = s.approvals.filter((x) => x.id !== approvalId)
      if (a && answers) this.rememberAnswers(s, a, answers)
      this.recordApproval(s.id, { approvalId, requestedAt: a?.createdAt, result: answers ? 'answered' : 'skipped', actor: this.actorOf(via), toolName: a?.toolName ?? 'AskUserQuestion', summary: a?.summary ?? ask.question, summaryI18n: a?.summaryI18n, ...(answers ? { answer: answersText(answers) } : {}) })
      this.log(s.id, 'approval', { list: [via ? `${via} ` : '', answers ? { list: [tk('log.answered'), `: ${answersText(answers)}`], sep: '' } : tk('log.rejected'), ': ', a ? (a.summaryI18n ?? a.summary) : ask.question], sep: '' })
      this.patch(s.id, { status: s.approvals.length ? 'waiting' : 'idle', activity: '' })
    }
    const asked = this.settleChat(answers ? { id: approvalId, result: 'answered', answer: answersText(answers) } : { id: approvalId, result: 'skipped' })
    if (answers) {
      // 질문으로 끝난 첫 턴은 카드를 검토로 넘겼다 — 답으로 이어지는 턴이 같은 카드의 결과·비용이 되게 다시 진행 중으로 돌리고 그 카드로 지시한다
      const card = ask.taskId ? this.tasks.get(ask.taskId) : undefined
      const isReopened = Boolean(card) && shouldReopenForAnswer(card)
      if (card && isReopened) this.saveTask({ ...card, status: 'doing', updatedAt: Date.now() })
      // 답으로 이어 가는 일의 보고는 질문이 올라간 방으로
      const room = asked ? (asked.room ?? GLOBAL_ROOM) : undefined
      this.instruct(ask.staffId, t('staff.msg.textAnswer', { question: ask.question, answer: Object.values(answers).join(' / ') }), card && isReopened ? { kind: 'task', taskId: card.id, room } : { kind: 'user', room })
    }
    return true
  }

  /**
   * 직원이 AskUserQuestion 없이 글로 물으며 턴을 끝냈으면 결재함 질문으로 대신 올린다.
   * 오탐·중복 방지: 이번 턴에 도구로 물었거나, 점검 턴·팀원 보고·도구 결재가 열려 있거나, 같은 질문이 이미 올라가 있으면 안 올린다.
   * 같은 직원의 이전 글 질문 카드는 '대체됨'으로 닫고 새 카드를 올린다
   */
  private registerTextQuestion(staffId: string, summary: string, origins: Origin[], isAutoCheckTurn: boolean) {
    const s = this.hired.get(staffId)
    const asked = this.askedInTurn.delete(staffId)
    if (!s || asked || isAutoCheckTurn || s.approvals.some((a) => !this.textAsks.has(a.id))) return
    // 팀원 보고는 리드에게 가는 글이고, 예약·프로세스 단계는 대표가 지켜보지 않는다
    if (origins.some((o) => o.kind === 'delegate' || o.kind === 'help' || o.kind === 'process' || o.kind === 'schedule')) return
    const found = detectTextQuestion(summary)
    if (!found) return
    const taskId = origins.flatMap((o) => (o.kind === 'task' ? [o.taskId] : []))[0] ?? null
    // 자율 진행: 결재함에 올리지 않고 "추천안대로 스스로 판단해 계속"을 다시 지시한다 (업무당 횟수 제한 — 넘으면 평소처럼 질문 카드)
    if (isFullAutonomy(this.auto.config) || this.hasAutonomousOrigin(origins)) {
      const retry = nextTextAskRetry(this.textAskRetries, taskId ?? staffId)
      this.textAskRetries = retry.counts
      if (retry.isRetry) {
        this.log(staffId, 'approval', tk('log.autonomousTextAsk', { question: found.question, n: retry.counts.get(taskId ?? staffId) ?? 0, max: AUTONOMY_TEXT_ASK_MAX }))
        const card = taskId ? this.tasks.get(taskId) : undefined
        const isReopened = Boolean(card) && shouldReopenForAnswer(card)
        if (card && isReopened) this.saveTask({ ...card, status: 'doing', updatedAt: Date.now() })
        const room = this.roomForOrigins(staffId, origins)
        this.instruct(staffId, t('staff.msg.autonomousContinue', { question: found.question }), card && isReopened ? { kind: 'task', taskId: card.id, room } : { kind: 'user', room, isAutonomous: true })
        return
      }
    }
    if (this.lastTextAsk.get(staffId) === found.question) return
    // 리더·팀원이 같은 질문을 이미 올려 두었으면 카드를 또 만들지 않는다
    const dup = this.pendingDuplicateOf(staffId, [{ question: found.question, header: '', options: [], multiSelect: false }])
    if (dup) return this.log(staffId, 'approval', tk('log.dupQuestion', { name: dup.staffName, question: dup.question }))
    this.lastTextAsk.set(staffId, found.question)
    this.closeCards(s, s.approvals, 'superseded')
    const approval: Approval = { id: `text:${crypto.randomUUID()}`, staffId, toolName: 'AskUserQuestion', summary: found.question, createdAt: Date.now(), questions: toTextQuestions(found) }
    this.textAsks.set(approval.id, { staffId, question: found.question, taskId })
    this.addApproval(approval)
  }

  // ── 다른 PC 연결 (docs/specs/multi-pc-protocol.md) ─────────────────

  /** A컴 연결 총괄(짝짓기·연결 유지)이 Office에 요청하는 것들 */
  peerPort(): import('./peer/peerManager').PeerOfficePort {
    return {
      changed: () => this.scheduleEmit(),
      ownName: () => os.hostname().replace(/\.local$/, '') || 'Mac',
    }
  }

  /** 업데이트로 빌려주기·데려오기가 없어지며 닫힌 일을 대화방에 한 번 알린다 (legacyPeerCleanup이 센 결과) */
  noticeRetiredPeerWork(r: { closedJobs: number; staffNames: string[]; closedChanges: number }) {
    const names = r.staffNames.join(', ')
    if (r.closedJobs) this.postChat(OFFICE_SENDER, t(names ? 'peer.retired.jobsNamed' : 'peer.retired.jobs', { n: r.closedJobs, names }))
    if (r.closedChanges) this.postChat(OFFICE_SENDER, t('peer.retired.changes', { n: r.closedChanges }))
  }

  /** 맡긴 일이 남았는지 볼 재료 (판정은 shared/delegation.ts) */
  private delegationInputOf(staffId: string, delegates = this.delegatesOf(staffId)): DelegationInput {
    return {
      leadId: staffId,
      members: delegates.map((m) => ({ id: m.id, origins: this.origins.get(m.id) ?? [] })),
      tasks: [...this.tasks.values()],
      assignedTaskIds: [...this.leadAssigned].flatMap(([taskId, leadId]) => (leadId === staffId ? [taskId] : [])),
    }
  }

  /** 리더가 add_task로 팀원에게 배정한 카드 → 리더 (맡긴 일 판정용, 메모리 — 앱을 다시 켜면 하위 업무·지시 출처로만 본다) */
  private leadAssigned = new Map<string, string>()

  /** 쉬는 중인 리더가 맡긴 팀원 일을 기다리는 중인지 (책상·카드·team 도구가 같은 기준) */
  private isAwaitingTeamOf(s: Pick<db.StoredStaff, 'id' | 'status'>) {
    if (s.status !== 'idle' || !this.hired.has(s.id)) return false
    const delegates = this.delegatesOf(s.id)
    // 리더가 아니면(맡길 팀원이 없음) 업무 카드를 훑지 않는다
    if (!delegates.length) return false
    return hasOpenDelegation(this.delegationInputOf(s.id, delegates))
  }

  private hasDelegates(staffId: string) {
    return this.delegatesOf(staffId).length > 0
  }

  /** 인터넷 연결을 기다리는 직원에게 온 지시 (이어 간 뒤에 순서대로 보낸다) */
  private heldLocal = new Map<string, { text: string; origin: Origin; attachments: Attachment[]; via: string; isDirect: boolean; reply?: StaffReply }[]>()

  /** 보관해 둔 지시를 순서대로 보낸다 */
  private releaseHeld(staffId: string) {
    const list = this.heldLocal.get(staffId)
    if (!list?.length) return
    this.heldLocal.delete(staffId)
    for (const h of list) this.instruct(staffId, h.text, h.origin, h.attachments, h.via, h.isDirect, h.reply)
  }

  remotePort(): RemoteOfficePort {
    return {
      view: () => ({ staff: [...this.hired.values()].map((s) => this.liveStaff(s)), tasks: [...this.tasks.values()] }),
      // '재검토 필요'는 상태 응답마다 HEAD를 새로 읽어 계산한다 (비동기 — 앱의 다른 처리를 막지 않는다)
      reReviews: () => this.taskReReviews(),
      decide: (id, allow) => this.decide(id, allow, REMOTE_MARK),
      answerQuestion: (id, answers) => this.answerQuestion(id, answers, REMOTE_MARK),
      reviewPlan: (taskId, isApproved, feedback) => this.reviewPlan(taskId, isApproved, feedback, REMOTE_MARK),
      instruct: (staffId, text) => this.instruct(staffId, text, { kind: 'user' }, [], REMOTE_MARK, true),
    }
  }

  /** 멈춘 직원 진단: 읽기만 한다 (고용 직원만, 최근 24시간 기록 기준) */
  staffActivity(staffId: string): StaffActivity {
    const s = this.hired.get(staffId)
    if (!s) throw new InvalidArgsError(t('officeMsg.errActivityOnlyApp'))
    const now = Date.now()
    const queue = (this.taskQueue.get(staffId) ?? []).map((q) => ({ taskId: q.taskId, title: this.tasks.get(q.taskId)?.title ?? q.taskId }))
    return buildStaffActivity(this.liveStaff(s), db.logsSince(staffId, now - 24 * 3_600_000), queue, now)
  }

  /** 직원 기록: 날짜와 상관없이 최근 RECORD_RECENT개 + 오늘 사용량 (사용량은 오늘 0시부터) */
  getRecord(staffId: string): DailyRecord {
    const since = startOfDay(new Date())
    const hired = this.hired.get(staffId)
    if (hired) return { staffId, ...db.logsPage(staffId, RECORD_RECENT), ...db.usageSince(staffId, since) }
    const ext = this.readExternalRecord(staffId, since)
    if (!ext) return { staffId, logs: [], hasMore: false, costUsd: 0, tokensIn: 0, tokensOut: 0 }
    return { staffId, costUsd: 0, tokensIn: ext.tokensIn, tokensOut: ext.tokensOut, ...pageLogs(ext.logs, RECORD_RECENT) }
  }

  /** 업무 패널에서 위로 올릴 때: beforeId보다 앞선 기록 limit개 */
  getRecordBefore(staffId: string, beforeId: number, limit?: number): RecordPage {
    const n = clampRecordLimit(limit, RECORD_PAGE)
    if (this.hired.has(staffId)) return db.logsPage(staffId, n, beforeId)
    const ext = this.readExternalRecord(staffId, startOfDay(new Date()))
    return ext ? pageLogs(ext.logs, n, beforeId) : { logs: [], hasMore: false }
  }

  /** 외부 직원 세션 기록 전체(파일 처음부터)와 since부터 쓴 토큰. Codex는 ~/.codex/sessions, Claude는 ~/.claude/projects */
  private readExternalRecord(staffId: string, since: number) {
    const ext = this.external.find((s) => s.id === staffId)
    if (!ext?.sessionId) return null
    return ext.provider === 'codex' ? readCodexExternalDay(staffId, ext.sessionId, since, undefined, 0) : readExternalDay(staffId, ext.cwd, ext.sessionId, since, 0)
  }

  private onFinished(staffId: string, summary: string, backgroundTasks: string[] = [], pending = 0, isError = false) {
    void this.persistWork(staffId) // 마지막 수정까지 반영한 폴더 상태로 다시 저장
    const s = this.hired.get(staffId)
    if (!s) return
    const isAutoCheckTurn = this.autoChecked.delete(staffId)
    const quietCheck = this.quietChecks.get(staffId)
    this.quietChecks.delete(staffId)
    // 1회 자동 허용은 승인 뒤 다시 실행하는 그 일 안에서만 (기다리는 지시가 남았으면 그 일이 아직 안 돌았을 수 있어 둔다)
    if (!pending) this.oneShot.revoke(staffId)
    this.endSteps(staffId)
    this.netParked.succeeded(staffId) // 이어 간 일이 정상으로 끝났으면 이어 가기 횟수를 비운다
    // 일하는 중에 받아 아직 답하지 않은 지시는 다음 결과 몫으로 남긴다 (그 답이 지시가 온 방에 올라가게)
    const split = splitFinished(this.origins.get(staffId) ?? [], pending)
    const keep = split.keep
    // 받은 리더가 팀원에게 재위임해 결과를 기다리는 요청은 위로 보고하지 않고 보류한다 — 하위 결과가 모두 돌아오고
    // 리더가 그 결과를 받아 처리한 턴에서 한 번에 취합해 보고한다 (결과가 와 있어도 아직 대기열에 있으면 보류)
    const allDone = [...(this.helpHeld.get(staffId) ?? []), ...split.done]
    // 실패로 끝난 턴이면 취합을 기다릴 것 없이 모두 못 마친 것으로 닫는다 (부탁한 사람에게 실패를 알린다)
    const waitingHelp = isError ? [] : allDone.filter((o) => o.kind === 'help' && o.help && isHelpWaiting(staffId, o.help.rootId, keep, this.helpLedger))
    const origins = allDone.filter((o) => !waitingHelp.includes(o))
    if (waitingHelp.length) this.helpHeld.set(staffId, waitingHelp)
    else this.helpHeld.delete(staffId)
    // 이번 턴에 보고할 일이 없으면(받은 요청을 다시 넘겨 보류·거절해 닫음·줄 선 지시만 남음) 일하던 방에 그대로 올린다
    const rooms = origins.length ? this.roomsForOrigins(staffId, reportOrigins(origins)) : [allDone.length ? this.roomForOrigins(staffId, allDone) : (this.liveLastRoom(staffId) ?? this.roomOf(staffId))]
    const room = rooms[0]
    this.lastRoom.set(staffId, room)
    this.origins.set(staffId, keep)
    this.clearWritten(staffId)
    const mid = this.midBubble.get(staffId)
    const posted = this.midPosted.get(staffId) ?? []
    const turnStart = this.midStart.get(staffId)?.start
    this.midBubble.delete(staffId)
    this.midPosted.delete(staffId)
    this.midStart.delete(staffId)
    const doneTask = origins.find((o) => o.kind === 'task')
    if (doneTask && doneTask.kind === 'task') this.lastDoneTask.set(staffId, doneTask.taskId)
    else this.lastDoneTask.delete(staffId)
    const short = summary.length > CHAT_TEXT_MAX ? `${summary.slice(0, CHAT_TEXT_MAX)}…` : summary
    // 리더에게는 단체방용 600자가 아니라 넉넉한 상한으로 — 결론·결정이 뒤에 있어도 읽게 (넘으면 잘렸다고 알린다)
    const leaderText = clipLeaderReport(summary, (n) => t('staff.msg.memberReportCut', { n }))
    // 실패로 끝난 턴(실행 횟수 초과 등)의 카드는 검토로 넘기지 않고 '실패' 표시를 달아 할 일로 되돌린다
    const failure = isError ? { at: Date.now(), reason: failReasonOf(summary) } : undefined
    // 이 턴의 카드 가운데 맡긴 팀원 일이 아직 남은 카드 — 끝내지 않고 진행 중으로 두며, 이 턴의 답은 중간 보고 (팀원 보고로 같은 카드에서 다시 깨운다)
    const teamWaiting = new Set<string>()
    // 같은 카드로 이어질 지시(줄 선 지시·대기 메시지 — 일하는 중 붙은 업무 요청)가 남은 카드는 닫지 않는다 (그 지시의 턴이 마무리)
    // 취합 차례 항목(taskQueue·끊김 보관 줄)도 센다 — 이 턴이 끝나도 곧 취합이 이어질 카드라 닫으면 취합이 버려진다
    const pendingCards = new Set(cardIdsOf([...keep, ...this.waitingMsgs.list(staffId).map((w) => w.origin)]))
    for (const q of [...(this.taskQueue.get(staffId) ?? []), ...(this.netParked.peek(staffId)?.queued ?? [])]) if (q.isAggregate) pendingCards.add(q.taskId)
    for (const o of origins) {
      const cardId = o.kind === 'task' ? o.taskId : o.cardId
      if (cardId) {
        const t = this.tasks.get(cardId)
        // 리드의 기획안이 확인 대기·하위 업무 진행 중이면 아직 끝난 게 아니다 (취합 보고가 끝나야 검토로) — 실패여도 기획은 그대로 둔다
        const isPlanOpen = Boolean(t?.plan) && !t?.plan?.isAggregating
        if (t && failure && !isPlanOpen) this.returnToTodo(t.id, failure)
        else if (t && t.status === 'doing' && (!t.plan || t.plan.isAggregating) && this.isCardAwaitingTeam(t.id, staffId)) teamWaiting.add(t.id)
        else if (t && t.status === 'doing' && pendingCards.has(t.id)) teamWaiting.add(t.id)
        else if (t && t.status === 'doing' && !isPlanOpen) {
          // 대화창에서 보낸 지시의 카드는 보고가 곧 끝 — 검토 칸을 거치지 않고 완료로 (보드에서 맡긴 카드만 검토, 대표 결정 12-05)
          // 완전 자율이면 기획 단계·기획 카드의 검토를 자동으로 넘긴다 — 검토에 들어가는 이 한 번만이라 두 번 넘기지 않는다
          const isAutoPassed = passesReviewAutomatically(t, isFullAutonomy(this.auto.config))
          const status = isAutoPassed ? 'done' : t.needsReview ? 'review' : finishedStatusOf(t)
          if (isAutoPassed) this.postChat(OFFICE_SENDER, tr('autonomy.reviewPassed', { title: t.title }).slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(t.parentId ?? t.id))
          // 바로 완료로 가는 기획은 updateTask처럼 인계·취합 표시를 뗀다 (끝난 기획이 진행 중으로 읽히지 않게)
          const plan = status === 'done' && t.plan ? { plan: closedPlan(t.plan) } : {}
          this.saveTask({ ...t, ...plan, status, result: summary.slice(0, TASK_RESULT_MAX), updatedAt: Date.now() })
          // 리드가 취합 보고를 올리면 하위 업무·묶은 카드는 확인이 끝난 셈이다 — 대표는 이 카드 하나만 검토한다
          if (t.plan?.isAggregating) this.completeChildren(t.id)
          db.addLedger(TASK_BONUS, 'bonus', `업무 완료: ${t.title}`, `task:${t.id}`)
          void this.recordGallery(t, s, summary)
          if (t.parentId) this.advancePlan(t.parentId)
        }
      }
      // 절차 단계가 실패로 끝나면 다음 단계로 넘기지 않는다 — 절차를 멈추고 이어진 카드는 실패로 할 일에
      if (o.kind === 'process' && failure) this.failRun(o.runId, failure)
      else if (o.kind === 'process') this.onStepDone(o.runId, o.stepId, s, summary)
      // 실패로 끝난 결과(실행 횟수 초과·로그인 실패 등)는 맡긴 리더·부탁한 사람에게 보고 대신 '못 끝냄' 통보로 (아래 failDelegations·notifyHelpFailed)
      if (failure && (o.kind === 'delegate' || o.kind === 'help')) continue
      // 도움 요청으로 받은 일의 결과는 부탁한 사람에게 보고로 돌아간다 (위임과 같은 경로)
      const reportTo = o.kind === 'delegate' ? o.leadId : o.kind === 'help' ? o.fromId : null
      // 결과로 부탁한 사람이 다시 시작해도 사슬(원업무·경로)이 이어지도록 요청을 닫으며 정보를 받아 붙인다
      const resumeCtx = o.kind === 'help' ? this.helpLedger.close(o.reqId) : null
      if (reportTo && this.hired.has(reportTo)) {
        this.instruct(reportTo, t('staff.msg.memberReport', { name: s.name, role: s.role, text: leaderText }), { kind: 'user', room: o.room, ...(resumeCtx ? { help: resumeCtx } : {}), ...(o.isAutonomous ? { isAutonomous: true } : {}), ...delegateParentRef(o) })
      }
    }
    // 리더가 단계 검토를 마쳤다 — 다음 담당에게 넘긴다 (이 턴의 답이 검토 메모로 다음 담당에게 간다. 실패한 턴이어도 기획이 멈추지 않게 넘긴다)
    for (const o of origins) if (o.kind === 'task' && this.tasks.get(o.taskId)?.plan?.handoffFor) this.handOff(o.taskId, isError ? '' : summary)
    if (isError) {
      this.failDelegations(staffId, origins, 'error', summary)
      this.notifyHelpFailed(staffId, origins, 'error')
    }
    // 이 직원이 연 도움 요청 원업무가 모두 끝났으면(열린 요청·돌아올 결과 없음) 센 횟수를 비운다 — 받은 요청은 위에서 닫은 뒤에 본다
    this.helpLedger.release(staffId, keep, (id) => this.isHelpLive(id))
    // 단체방에는 보고 원문을 그대로 남긴다 (긴 보고는 화면에서 접어 보여 준다). 이어진 카드가 있으면 보고에 붙여 '카드 열기'·👍로 쓴다
    const reportTaskId = origins.map((o) => (o.kind === 'task' ? o.taskId : o.cardId)).find((id) => id && this.tasks.has(id))
    let hasFinalReport = false
    // 실패로 끝난 턴은 완료 보고가 아니다 — 방마다 오류 안내만 올리고, 지시 말풍선은 '오류'로 (안 읽은 보고·보고 알림·글 질문 없음)
    if (isError) {
      for (const r of rooms) this.postChat(staffId, t('chat.runError'), undefined, undefined, r, false, { errorDetail: summary.slice(0, 2000) })
      for (const o of origins) this.setDelivery(o.chatId, staffId, { state: 'error' })
      this.finishScheduleOrigins(origins, 'failed', { reason: 'error', detail: failure?.reason || summary })
      this.scheduleEmit()
    } else if (this.isSilentCheck(staffId, quietCheck, origins)) {
      // 완료 보고 뒤 자동 점검에 할 일 없이 답만 했다 — 완료 보고 뒤에 "남은 일은 없습니다"가 또 붙지 않게 대화방에 올리지 않는다
      this.scheduleEmit()
    } else {
      const reports = this.postReports(staffId, s.name, summary, short, origins, rooms, reportTaskId, isAutoCheckTurn, mid, posted, teamWaiting, turnStart)
      hasFinalReport = [...reports.values()].some((m) => m.reportKind === 'final')
      this.noteAggregateReport(staffId, reports, reportTaskId)
      this.noteCardReport(staffId, reports, reportTaskId)
      // 예약 업무 실행 기록: 끝남 + 보고가 올라간 방·말풍선 (대화로 가기)
      for (const o of origins) {
        if (!o.scheduleRunId) continue
        const r = this.originRoomOf(o, room)
        const report = reports.get(r) ?? reports.get(room)
        this.finishScheduleRun(o.scheduleRunId, 'done', { room: r, ...(report ? { reportChatId: report.id } : {}), ...(o.cardId ? { taskId: o.cardId } : {}) })
      }
    }
    // 아직 답할 지시가 남았으면 다음 업무 카드는 그 답까지 마친 뒤에 맡긴다
    // 대표가 일하는 중에 보낸 대기 메시지가 다음 업무 카드보다 먼저다
    if (pending === 0) this.startNext(staffId, origins.some((o) => o.kind === 'task'))
    // 묻는 말에 답만 한 턴의 "확인하겠습니다"는 일 약속이 아니다 — 남은 일 점검으로 다시 깨우지 않는다
    const isAnswerOnly = origins.length > 0 && origins.every((o) => isAskingOnly(this.ownerWordOf(staffId, o)))
    this.checkStall(staffId, summary, isAutoCheckTurn, backgroundTasks, room, this.hasAutonomousOrigin(origins), hasFinalReport, isAnswerOnly)
    this.releaseHeld(staffId)
  }

  /** 카드 없이 대표가 직접 한 말의 원문 — 대화방 말이거나 직원 창 지시. 그 밖(앱이 보낸 지시·카드 일)은 빈 글 */
  private ownerWordOf(staffId: string, o: Origin): string {
    if (o.cardId) return ''
    if (o.kind === 'chat') return (o.chatId && db.getChat(o.chatId)?.text) || ''
    return (o.kind === 'user' && o.fromOwner && o.logId && db.logOfStaff(staffId, o.logId)?.text) || ''
  }

  /** 손이 빈 직원에게 다음 일을 준다: 대기 메시지 → 차례를 기다리던 카드 → (대화만 했으면) 멈췄던 카드 이어 하기 */
  private startNext(staffId: string, hadTask: boolean) {
    if (this.releaseWaiting(staffId)) return
    // 취합만 남은 기획이 업무 카드보다 먼저다 (멈춤·그만둠·담당이 바뀐 취합은 버린다)
    const { next, rest } = takeNext(this.taskQueue.get(staffId) ?? [], (q) => isAggregateLive(this.tasks.get(q.taskId), staffId))
    this.taskQueue.set(staffId, rest)
    if (next?.isAggregate) this.sendAggregate(next.taskId)
    else if (next) this.assignTask(next.taskId, staffId, next.context, { keepResult: next.keepResult })
    else if (!hadTask) this.resumeStopped(staffId)
  }

  /**
   * 취합 중이거나 취합 보고 뒤 확인을 기다리는 기획의 리더가 그 기획 방에 올린 보고 — 마지막 것을 카드에 적는다.
   * 첫 취합 뒤 추가 검토를 맡기고 나중에 최종 보고를 다시 올리면(이어진 카드가 없는 턴) 그 보고로 바뀐다.
   * 다른 카드의 턴(대화 지시 카드의 답 등)이면 적지 않는다 — 이 턴의 카드가 그 기획일 때와 이어진 카드가 없는 턴만
   */
  private noteAggregateReport(staffId: string, reports: ReadonlyMap<string, ChatMessage>, reportTaskId: string | undefined) {
    const open = this.aggregatingPlans(staffId)
    for (const [room, m] of reports) {
      const here = open.filter((x) => this.planRoom(x.id) === room)
      const targets = reportTaskId ? here.filter((x) => x.id === reportTaskId) : here
      for (const x of targets) {
        const cur = this.tasks.get(x.id)
        if (cur?.plan) this.saveTask({ ...cur, plan: { ...cur.plan, reportChatId: m.id } })
      }
    }
  }

  /**
   * 담당이 카드를 끝내며 올린 중간·완료 보고를 그 카드에 적는다 (하위 업무 줄 '보고로 가기'). 카드 방의 말풍선이 먼저.
   * 팀원이 리더 카드에 올린 보고·아직 진행 중인 카드의 보고는 적지 않는다
   */
  private noteCardReport(staffId: string, reports: ReadonlyMap<string, ChatMessage>, taskId: string | undefined) {
    const cur = taskId ? this.tasks.get(taskId) : undefined
    if (!cur || cur.assigneeId !== staffId || (cur.status !== 'review' && cur.status !== 'done')) return
    const m = reports.get(this.planRoom(cur.id)) ?? [...reports.values()][0]
    if (!m || (m.reportKind !== 'step' && m.reportKind !== 'final')) return
    this.saveTask({ ...cur, reportChat: { chatId: m.id, room: m.room ?? GLOBAL_ROOM } })
  }

  /**
   * 보고 종류 (대표 결정 12-06) — 보낸 사람이 리더인지가 아니라 이어진 카드로 정한다. 이 턴의 카드 상태는 이미 끝남으로 옮긴 뒤다.
   * 한 카드 안에서 사람마다 착수 1건 → 중간 n건 → 완료 1건: 팀원에게 맡기거나 기획안을 올리고 기다리는 카드의 첫 답은 착수 보고(그 뒤 기다리는 동안의 답은 보통 답) —
   * 이미 첫 글을 착수 보고로 표시했으면(markMidStart) 그 턴 끝 답부터 보통 답,
   * 기획 하위 카드·맡긴 팀원 일의 보고는 그 단계의 중간 보고(몇/몇 단계), 끝난 카드(단발·취합 뒤 기획)는 완료 보고, 이어진 카드가 없거나 아직 안 끝난 카드면 답.
   * 카드 없는 턴이라도 취합 중·확인 대기 기획의 리더가 그 기획 방에 올린 보고는 최종 보고를 다시 올린 것이라 완료 보고 (noteAggregateReport와 같은 기준).
   */
  private reportMetaFor(staffId: string, reportTaskId: string | undefined, origins: Origin[], teamWaiting: ReadonlySet<string>): (room: string) => db.ChatMeta {
    const t = reportTaskId ? this.tasks.get(reportTaskId) : undefined
    const card = reportTaskId ? { taskId: reportTaskId } : {}
    if (t?.parentId) {
      const step = this.planStepOf(t)
      return () => ({ ...card, reportKind: 'step', ...(step ? { reportStep: step } : {}) })
    }
    const isPlanPending = Boolean(t?.plan) && !t?.plan?.isAggregating && t?.status === 'doing'
    if (t && (teamWaiting.has(t.id) || isPlanPending)) {
      const kind: ReportKind = db.countChatReports(t.id, 'start', staffId) ? 'reply' : 'start'
      return () => ({ ...card, reportKind: kind })
    }
    if (t) {
      const kind: ReportKind = t.status === 'review' || t.status === 'done' ? 'final' : 'reply'
      return () => ({ ...card, reportKind: kind })
    }
    // 리더가 맡긴 일을 끝낸 팀원의 보고는 리더 카드의 중간 보고 (리더가 그 결과를 받아 낸 답은 보통 답, 마지막 정리만 완료 보고)
    const d = origins.find((o): o is Extract<Origin, { kind: 'delegate' }> => o.kind === 'delegate' && Boolean(o.parentCardId && this.tasks.has(o.parentCardId)))
    if (d?.parentCardId) {
      const step = this.delegateStepOf(d.parentCardId, d.leadId)
      return () => ({ taskId: d.parentCardId, reportKind: 'step', reportStep: step })
    }
    const open = this.aggregatingPlans(staffId)
    return (room) => ({ reportKind: open.some((x) => this.planRoom(x.id) === room) ? 'final' : 'reply' })
  }

  /** 기획 하위 카드가 기획의 몇 번째 단계인가 (하위는 적은 순서대로 진행한다) */
  private onChecks(staffId: string, rounds: CheckRound[]) {
    this.patch(staffId, { checks: rounds.length ? rounds : undefined })
    // 대화로 시킨 일의 카드에도 남긴다 (완료 보고가 붙는 카드와 같은 것)
    const taskId = rounds.length ? cardIdsOf(this.origins.get(staffId) ?? []).find((id) => this.tasks.has(id)) : undefined
    const task = taskId ? this.tasks.get(taskId) : undefined
    // 앞 턴에서 받은 확인은 남기고 이번 턴 것만 갈아 끼운다
    if (task) this.saveTask({ ...task, checks: [...(task.checks ?? []).filter((c) => c.startedAt < rounds[0].startedAt), ...rounds].slice(-CHECK_ROUNDS_MAX) })
  }

  /** 대표가 고른 방식 — 나눠 맡은 일은 맨 위 업무를 따른다 */
  private paceOf(taskId: string | null | undefined): TaskPace | undefined {
    const task = taskId ? this.tasks.get(taskId) : undefined
    return task?.pace ?? (task?.parentId ? this.tasks.get(task.parentId)?.pace : undefined)
  }

  private planStepOf(t: Task) {
    const ids = (t.parentId ? this.tasks.get(t.parentId)?.plan?.childIds : undefined) ?? []
    const i = ids.indexOf(t.id)
    return i < 0 ? undefined : { index: i + 1, total: ids.length }
  }

  /** 맡긴 팀원 일이 리더 카드의 몇 번째 단계인가: 이미 올라간 그 카드의 중간 보고 다음 · 전체는 거기에 아직 남은 위임을 더한 수 (중간에 더 맡기면 늘어난다) */
  private delegateStepOf(cardId: string, leadId: string) {
    const index = db.countChatReports(cardId, 'step') + 1
    const live = [...this.origins.entries()].flatMap(([id, os]) => (id === leadId ? [] : os))
    const held = [...this.heldLocal.values()].flatMap((hs) => hs.map((h) => h.origin))
    return { index, total: index + openCardDelegations(cardId, [...live, ...this.netParked.allOrigins(), ...held]) }
  }

  /** 이 직원이 리더로 취합 중이거나 취합 보고 뒤 확인을 기다리는 기획 */
  private aggregatingPlans(staffId: string) {
    return [...this.tasks.values()].filter((x) => x.assigneeId === staffId && x.plan?.isAggregating && (x.status === 'doing' || x.status === 'review'))
  }

  /** 정상으로 끝난 턴의 보고: 방마다 보고를 올리고, 지시 말풍선을 완료로, 안 읽은 보고·알림, 끝 글의 질문 카드 */
  private postReports(staffId: string, name: string, summary: string, short: string, origins: Origin[], rooms: string[], reportTaskId: string | undefined, isAutoCheckTurn: boolean, mid?: MidBubble, posted: readonly { room: string; text: string }[] = [], teamWaiting: ReadonlySet<string> = new Set(), turnStart?: { chatId: number; taskId: string }) {
    const room = rooms[0]
    const metaIn = this.reportMetaFor(staffId, reportTaskId, origins, teamWaiting)
    // 업무 대화방(또는 업무를 정해 보낸 말)에 답하는 글은 그 업무에 이어 적는다 — 담당 리더가 아닌 직원이 받아 카드가 안 이어졌어도 그 방에 보이게.
    // 업무 대화방에서 물은 말의 답은 그 방에만 보인다 (물은 곳이 단체방이면 단체방에도 보인다 — 대표 결정)
    const asked = origins.map((o) => (o.chatId ? db.getChat(o.chatId) : null)).find((c) => c?.linkedTask?.taskId || (c?.taskRoute?.kind === 'task' && c.taskRoute.taskId))
    const askedTask = asked ? topTaskId(asked.linkedTask?.taskId ?? asked.taskRoute?.taskId ?? '', (x) => this.tasks.get(x)) : undefined
    const metas = new Map(
      rooms.map((r) => {
        const m = metaIn(r)
        const tied = askedTask && !m.taskId && this.tasks.has(askedTask) ? { ...m, taskId: askedTask } : m
        return [r, asked?.taskRoute?.inThread && tied.taskId && tied.reportKind === 'reply' ? { ...tied, threadOnly: true as const } : tied]
      }),
    )
    // 여러 방의 지시를 한 턴에 처리했으면 같은 보고를 그 방들 각각에 올린다.
    // 마지막 중간 글이 보고 글 그대로면 같은 글을 또 올리지 않고 그 말풍선을 보고로 바꾼다 (이어 붙인 말풍선이면 끝 조각만 떼어 보고로)
    const reportIn = (r: string): ChatMessage => {
      const meta = metas.get(r)!
      const plan = finishPlan(mid, r, summary, posted.filter((p) => p.room === r).map((p) => p.text))
      if (mid && plan.kind === 'promote') {
        // 끝 글이 곧 착수 보고 글이면 보통 답으로 덮지 않고 착수 보고로 둔다 (중간·완료 보고면 그 종류로 바꾼다)
        const isStartKept = mid.chatId === turnStart?.chatId && meta.reportKind === 'reply'
        const marked = db.markChatReport(mid.chatId, isStartKept ? {} : meta)
        const m = marked && this.surfaceRoomless(marked)
        // 휴대폰도 같은 id로 갈아 끼우도록 'chat'으로 보낸다 (store가 id가 같으면 바꿔 넣는다)
        if (m) return (this.emit('chat', m), m)
      }
      if (mid && plan.kind === 'trim') {
        const m = db.updateChatText(mid.chatId, plan.text)
        if (m) this.emit('chat', m)
      }
      const text = plan.kind === 'post' ? plan.text : summary
      return this.postChat(staffId, text.slice(0, TASK_RESULT_MAX) || t('notify.chatDone'), undefined, undefined, r, true, meta)
    }
    const reports = new Map(rooms.map((r) => [r, reportIn(r)]))
    // 글로 쓴 질문(대표 답이 필요함)이 든 착수·중간 보고는 단체방에서도 보이게 한다 — 질문 카드가 안 올라가는 경우에도 숨어 못 보지 않게
    if (detectTextQuestion(summary)) {
      for (const [r, m] of reports) {
        if (!m.threadOnly) continue
        const shown = db.updateChatMeta(m.id, (meta) => ({ ...meta, threadOnly: undefined }))
        if (shown) (reports.set(r, shown), this.emit('chatUpdate', shown))
      }
    }
    // 이미 있는 업무에 대해 단체방(업무 대화방 아님)에서 물은 말을 받은 턴의 끝 답은 물은 곳에도 보인다 (대표 결정) — 그 말로 새로 시작된 일은 그대로 숨긴다
    for (const [r, m] of reports) {
      if (!m.threadOnly || !m.taskId) continue
      const task = this.tasks.get(m.taskId)
      const isAskedHere = origins.some((o) => {
        const c = o.kind === 'chat' && o.chatId ? db.getChat(o.chatId) : null
        return c?.from === 'me' && !c.taskRoute?.inThread && c.id !== task?.fromChat?.chatId
      })
      if (!isAskedHere) continue
      const shown = db.updateChatMeta(m.id, (meta) => ({ ...meta, threadOnly: undefined }))
      if (shown) (reports.set(r, shown), this.emit('chatUpdate', shown))
    }
    // 팀원 일을 기다리며 진행 중으로 둔 카드의 지시 말풍선은 '완료'가 아니라 '작업 중'으로 (마지막 보고 때 완료로)
    const isWaitingOrigin = (o: Origin) => cardIdsOf([o]).some((id) => teamWaiting.has(id))
    for (const o of origins) this.setDelivery(o.chatId, staffId, { state: isWaitingOrigin(o) ? 'working' : 'done', reportId: (reports.get(this.originRoomOf(o, room)) ?? reports.get(room)!).id })
    // 대표에게 올린 완료 보고 — 직원 카드에 안 읽은 개수로 쌓인다 (패널을 열어 두었으면 화면이 곧바로 읽음 처리한다). 중간 보고·답은 세지 않는다
    if ([...reports.values()].some((m) => m.reportKind === 'final')) {
      this.unreadReports = addUnread(this.unreadReports, staffId)
      db.saveUnreadReports(this.unreadReports)
    }
    this.scheduleEmit()
    // 팀원 일을 기다리는 답이나 착수·중간 보고뿐이면 '보고' 알림을 띄우지 않는다 (끝난 줄 알게 된다)
    const isOnlyWaiting = origins.length > 0 && origins.every((o) => isWaitingOrigin(o))
    const isProgressOnly = [...reports.values()].every((m) => m.reportKind === 'start' || m.reportKind === 'step')
    const outcome = checkOutcome(reportTaskId ? this.tasks.get(reportTaskId)?.checks : this.hired.get(staffId)?.checks)
    const checkNote = outcome ? ` · ${t(`check.out.${outcome.kind}`, { n: outcome.n })}` : ''
    if (!isOnlyWaiting && !isProgressOnly) this.emit('notify', { title: `${t('notify.report', { name })}${checkNote}`, body: short.slice(0, 120) || t('notify.reportDone'), staffId })
    // 글 질문 카드는 직원당 하나(결재함 카드는 방이 없다)라 보고가 여러 방에 갔어도 하나만 올린다 — 알림 방 기준은 보고 방 중 첫 방
    this.finishingRoom.set(staffId, room)
    try {
      this.registerTextQuestion(staffId, summary, origins, isAutoCheckTurn)
    } finally {
      this.finishingRoom.delete(staffId)
    }
    // 방별 보고 말풍선 (예약 업무 실행 기록이 '대화로 가기'에 쓴다)
    return reports
  }

  /**
   * 멈춤 방지: 턴이 끝나면 앱이 다시 깨우지 않으니, 백그라운드 작업을 남겼거나
   * 리드가 "맡길게요"라고만 하고 실제로 맡긴 일·승인 대기 기획안이 없으면 한 번 다시 지시한다
   */
  private checkStall(staffId: string, summary: string, isAutoCheckTurn: boolean, backgroundTasks: string[], room?: string, isAutonomous = false, hasFinalReport = false, isAnswerOnly = false) {
    const auto = isAutonomous ? { isAutonomous: true } : {}
    const isBusy = (this.origins.get(staffId)?.length ?? 0) > 0
    if (shouldNudgeBackground({ isAutoCheckTurn, isBusy, backgroundTasks })) {
      this.autoChecked.add(staffId)
      this.instruct(staffId, t('staff.msg.backgroundNudge', { tasks: backgroundTasks.join(', ') }), { kind: 'user', room, ...auto })
      return
    }
    const delegates = this.delegatesOf(staffId)
    const hasWaitingPlan = [...this.tasks.values()].some((task) => task.assigneeId === staffId && task.plan?.status === 'waiting' && task.status !== 'done')
    const isNudge = shouldNudgeLead({
      isLeader: delegates.length > 0 || this.hasDelegates(staffId),
      isAutoCheckTurn,
      isBusy,
      hasOpenDelegation: hasOpenDelegation(this.delegationInputOf(staffId, delegates)),
      hasWaitingPlan,
      summary,
    })
    if (!isNudge || isAnswerOnly) return
    this.autoChecked.add(staffId)
    // 완료 보고를 낸 턴이면 그 점검의 답은 일을 맡겼을 때만 대화방에 올린다 (onFinished·isSilentCheck)
    if (hasFinalReport) this.quietChecks.set(staffId, { hasActed: false })
    this.instruct(staffId, t('staff.msg.leadNudge'), { kind: 'user', room, isAutoCheck: true, ...auto })
  }

  /** 자동 점검 턴에 맡기기·도움 요청·업무 카드·기획안 도구를 썼다 — 그 턴의 답은 대화방에 올린다 */
  private noteActed(staffId: string) {
    const quiet = this.quietChecks.get(staffId)
    if (quiet) quiet.hasActed = true
  }

  /** 완료 보고 뒤 자동 점검 턴을 할 일 없이 끝냈는지 — 그러면 답을 올리지 않는다 (진짜 남은 일이 있으면 지금처럼 올린다) */
  private isSilentCheck(staffId: string, quiet: { hasActed: boolean } | undefined, origins: Origin[]) {
    const delegates = this.delegatesOf(staffId)
    const hasWaitingPlan = [...this.tasks.values()].some((task) => task.assigneeId === staffId && task.plan?.status === 'waiting' && task.status !== 'done')
    return shouldSilenceCheckReply({
      isQuietCheck: Boolean(quiet),
      hasActed: Boolean(quiet?.hasActed),
      hasOpenWork: hasOpenDelegation(this.delegationInputOf(staffId, delegates)) || hasWaitingPlan,
      // 대표 메시지·팀원 보고 같은 다른 지시를 같은 턴에 함께 답했으면 올린다
      isCheckOnly: origins.every((o) => o.isAutoCheck),
    })
  }

  /** 대화하려고 멈췄던 업무를 이어 간다: 기획 하위 업무면 멈춘 기획을 다시 진행하고, 아니면 카드를 다시 맡긴다 */
  private resumeStopped(staffId: string) {
    const taskIds = this.resumeAfterTalk.get(staffId)
    if (!taskIds) return
    this.resumeAfterTalk.delete(staffId)
    // 멈출 때 기획째 멈춘 자기 기획(취합 중·취합 차례 기다림)은 진행 중 칸에 그대로 있다 — 기획부터 다시 잇는다 (취합이 다른 카드보다 먼저)
    for (const id of taskIds) {
      const t = this.tasks.get(id)
      if (t?.status === 'doing' && t.assigneeId === staffId && t.plan?.status === 'approved' && t.plan.isPaused) this.resumePlan(t.id)
    }
    for (const id of taskIds) {
      const t = this.tasks.get(id)
      if (!t || t.status !== 'todo' || t.assigneeId !== staffId) continue
      const parent = t.parentId ? this.tasks.get(t.parentId) : undefined
      if (parent?.plan?.isPaused) this.resumePlan(parent.id)
      else if (!t.parentId) this.assignTask(t.id, staffId)
    }
  }

  /** 올라온 결재를 저장한다 (데모·다른 PC 중계는 제외) */
  private persistApproval(a: Approval) {
    if (!isPersistable(a) || this.demoApprovalIds.has(a.id)) return
    const first = (this.origins.get(a.staffId) ?? []).flatMap((o) => (o.kind === 'task' ? [o.taskId] : []))[0]
    const taskId = a.taskId ?? this.textAsks.get(a.id)?.taskId ?? first ?? null
    this.pending = withPending(this.pending, toPending(a, taskId))
    this.savePending()
  }

  /** 결재가 닫혔으니 저장본을 지운다 (앱을 끄는 중에 세션이 닫히며 취소된 것은 남긴다) */
  private unpersistApproval(id: string) {
    if (this.isStopping) return
    const next = withoutPending(this.pending, id)
    if (next === this.pending) return
    this.pending = next
    this.savePending()
  }

  private savePending() {
    try {
      db.savePendingApprovals(this.pending)
    } catch (e) {
      console.error('[office] savePendingApprovals', e)
    }
  }

  /** 앱을 켤 때 닫히지 않은 결재를 그 직원의 결재함에 다시 올린다. 7일 넘은 것·퇴사한 직원 것은 로그만 남기고 버린다 */
  private restorePendingApprovals() {
    if (this.demoApprovalIds.size) return
    let stored: PendingApproval[] = []
    try {
      stored = db.loadPendingApprovals()
    } catch (e) {
      console.error('[office] loadPendingApprovals', e)
    }
    if (!stored.length) return
    const { restore, expired, gone } = splitRestorable(stored, Date.now(), (id) => this.hired.has(id))
    for (const p of [...expired, ...gone]) {
      if (this.hired.has(p.staffId)) {
        this.log(p.staffId, 'approval', tk('log.notRestoredExpired', { tool: p.toolName, summary: p.summary.slice(0, 280) }))
        this.recordApproval(p.staffId, { approvalId: p.id, requestedAt: p.createdAt, result: 'canceled', actor: '', toolName: p.toolName, summary: p.summary, summaryI18n: p.summaryI18n, effectI18n: p.effectI18n, ...(p.taskId ? { taskId: p.taskId } : {}) })
      } else console.error('[office] 직원이 없어 결재를 복원하지 않음', p.id)
    }
    this.pending = restore
    this.savePending()
    for (const p of restore) {
      const s = this.hired.get(p.staffId)
      if (!s) continue
      s.approvals = [...s.approvals, toRestoredApproval(p)]
      if (p.taskId) this.approvalTasks.set(p.id, p.taskId)
      this.restoredAsks.set(p.id, p)
      s.status = 'waiting'
      s.activity = p.questions ? t('officeMsg.waitAnswer') : t('officeMsg.waitApproval', { tool: p.toolName })
    }
    for (const id of new Set(restore.map((p) => p.staffId))) this.syncAwaiting(id)
    if (restore.length) this.scheduleEmit()
  }

  /**
   * 되살린 결재를 닫는다. 이 카드는 살아 있는 세션 요청이 아니라서 결과를 새 지시로 보내 이어 간다.
   * 승인이면 같은 작업이 다시 결재에 걸리지 않게 한 번만 자동 허용한다. 연결된 업무 카드는 진행 중으로 되돌린다
   */
  private closeRestored(approvalId: string, decision: { allow: boolean } | { answers: Record<string, string> } | null, via: string) {
    const p = this.restoredAsks.get(approvalId)
    if (!p) return false
    this.restoredAsks.delete(approvalId)
    this.unpersistApproval(approvalId)
    const s = this.hired.get(p.staffId)
    if (s) {
      const a = s.approvals.find((x) => x.id === approvalId)
      s.approvals = s.approvals.filter((x) => x.id !== approvalId)
      if (a && decision && 'answers' in decision) this.rememberAnswers(s, a, decision.answers)
      const decided: ApprovalResult = decision && 'answers' in decision ? 'answered' : p.questions ? 'skipped' : decision?.allow ? 'approved' : 'rejected'
      this.recordApproval(s.id, { approvalId, requestedAt: p.createdAt, result: decided, actor: this.actorOf(via), toolName: p.toolName, summary: p.summary, summaryI18n: p.summaryI18n, effectI18n: p.effectI18n, ...(decision && 'answers' in decision ? { answer: answersText(decision.answers) } : {}) })
      const what = decision && 'answers' in decision ? { list: [tk('log.answered'), `: ${answersText(decision.answers)}`], sep: '' } : tk(decision?.allow ? 'log.approved' : 'log.rejected')
      this.log(s.id, 'approval', { list: [via ? `${via} ` : '', what, ': ', a ? (a.summaryI18n ?? a.summary) : p.summary], sep: '' })
      this.patch(s.id, s.approvals.length ? { status: 'waiting' } : { status: 'idle', activity: '' })
    }
    const answers = decision && 'answers' in decision ? decision.answers : null
    const asked = this.settleChat(answers ? { id: approvalId, result: 'answered', answer: answersText(answers) } : { id: approvalId, result: p.questions ? 'skipped' : decision && 'allow' in decision && decision.allow ? 'approved' : 'rejected' })
    const text = restoredInstruction(p, p.questions ? (answers ? { answers } : null) : decision)
    if (!text || !s) return true
    if (decision && 'allow' in decision && decision.allow && !p.questions) this.oneShot.grant(p.staffId, p.toolName, p.summary)
    const card = p.taskId ? this.tasks.get(p.taskId) : undefined
    const isReopened = Boolean(card) && shouldReopenForAnswer(card)
    if (card && isReopened) this.saveTask({ ...card, status: 'doing', updatedAt: Date.now() })
    // 결재 뒤 이어 가는 일의 보고는 결재가 올라간 방으로
    const room = asked ? (asked.room ?? GLOBAL_ROOM) : undefined
    this.instruct(p.staffId, text, card && isReopened ? { kind: 'task', taskId: card.id, room } : { kind: 'user', room })
    return true
  }

  private addApproval(a: Approval) {
    const s = this.hired.get(a.staffId)
    if (!s) return
    // 도움 요청으로 받은 일에서 나온 결재면 누가 부탁했는지 출처를 붙인다
    const first = (this.origins.get(a.staffId) ?? [])[0]
    const help = first?.kind === 'help' ? first : undefined
    const requester = help ? this.hired.get(help.fromId) : undefined
    if (requester) a = { ...a, requestedBy: requester.name }
    // 하던 업무 카드를 붙인다 (결재함 '관련 업무 보기'·결재 기록용)
    const taskId = a.taskId ?? this.textAsks.get(a.id)?.taskId ?? this.taskOriginOf(a.staffId)
    if (taskId) {
      a = { ...a, taskId }
      this.approvalTasks.set(a.id, taskId)
    }
    s.approvals = [...s.approvals, a]
    this.persistApproval(a)
    if (a.isSecretField) this.browserLive?.noteSecretAsk(s.id)
    // 카드 앞의 중간 글은 이미 방에 올라가 있다 — 카드 뒤의 글이 그 말풍선에 붙거나 최종 보고로 바뀌어 카드 위로 올라가지 않게 끊는다
    this.midBubble.delete(s.id)
    if (a.questions) {
      this.patch(s.id, { status: 'waiting', activity: t('officeMsg.waitAnswer') })
      this.postChat(s.id, t('officeMsg.question', { summary: a.summary }).slice(0, CHAT_TEXT_MAX), undefined, { id: a.id }, undefined, false, this.threadMetaOf(a.taskId))
      this.emit('notify', { title: t('notify.question', { name: s.name }), body: a.summary.slice(0, 120), staffId: s.id })
      return
    }
    this.patch(s.id, { status: 'waiting', activity: t('officeMsg.waitApproval', { tool: a.toolName }) })
    this.postChat(s.id, t('officeMsg.approvalAsk', { tool: a.toolName, summary: a.summary }).slice(0, CHAT_TEXT_MAX), undefined, { id: a.id }, undefined, false, this.threadMetaOf(a.taskId))
    this.emit('notify', { title: t('notify.approval', { name: s.name }), body: (a.detail ? approvalHeadline(a) : `${a.toolName} ${a.summary}`).slice(0, 120), staffId: s.id })
    this.requestEffectGuess(a)
  }

  /** 규칙으로 못 푼 셸 결재에 AI 추정 줄을 채운다 — 카드는 이미 떠 있고, 실패하면 아무것도 안 한다. 사용량은 결재를 올린 직원 몫 */
  private requestEffectGuess(a: Approval) {
    const command = aiGuessInput(a)
    if (!command) return
    void this.effectAi.request(command, getLang(), (u) => this.recordUsage(a.staffId, u)).then((ai) => {
      const s = this.hired.get(a.staffId)
      const cur = s?.approvals.find((x) => x.id === a.id)
      if (!ai || !s || !cur) return
      const effectGuess = mergeGuess(command, ai)
      const next = { ...cur, effectGuess, impact: approvalImpactOf(cur.toolName, { command: cur.summary }, effectGuess) ?? cur.impact }
      s.approvals = s.approvals.map((x) => (x.id === a.id ? next : x))
      this.persistApproval(next)
      this.scheduleEmit()
    })
  }

  // ── 자동결재 (대표 부재 중) ───────────────────────────

  autoApproveStatus(): AutoApproveState {
    const w = autoWindow(this.auto.config)
    return { config: this.auto.config, ...w, counts: this.auto.counts }
  }

  /**
   * 완전 자율 켜기·끄기 — 켜면 끌 때까지(앱을 다시 켜도) 직원별 승인 설정을 무시하고 모든 결재를 승인한다.
   * 켜기는 PC에서만 — 휴대폰(원격)은 끄기만. 끌 때는 그때까지의 요약을 보낸다
   */
  setAutoFull(isFull: boolean): AutoApproveState {
    if (isRemoteCall()) {
      if (isFull) throw new InvalidArgsError(t('autonomy.pcOnly'))
      this.notifyRemoteChange('notify.remoteAuto')
    }
    this.auto = { ...this.auto, config: { mode: isFull ? 'full' : 'off' } }
    this.saveAuto()
    this.syncAutoWindow()
    this.scheduleEmit()
    return this.autoApproveStatus()
  }

  /** 결재함 "자동 처리됨" 목록 (최근 것부터) */
  autoApproveLog(): AutoHandled[] {
    // 명령에 섞인 비밀값은 가려서 (예전에 저장된 기록도) — 화면·휴대폰에 오래 남는다
    return [...this.auto.log].reverse().map((h) => ({ ...h, summary: maskSecrets(h.summary) }))
  }

  private saveAuto() {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer)
      this.autoSaveTimer = null
    }
    db.saveAutoApprove(this.auto)
  }

  /** 자동 승인이 몰릴 때 호출마다 쓰지 않고 1.5초로 묶어 저장한다 (L4) */
  private autoSaveTimer: NodeJS.Timeout | null = null
  private saveAutoSoon() {
    if (this.autoSaveTimer) return
    this.autoSaveTimer = setTimeout(() => {
      this.autoSaveTimer = null
      db.saveAutoApprove(this.auto)
    }, AUTO_SAVE_DEBOUNCE_MS)
    this.autoSaveTimer.unref?.()
  }

  /** 켜지고 꺼지는 순간을 챙긴다: 켜지면 수를 0부터 세고(켜진 표시는 화면 배지가 보여 준다), 꺼지면 요약을 알린다. 켜져 있으면 true */
  private syncAutoWindow() {
    const step = autoStep(this.auto.config, this.auto.wasActive)
    if (step.event === 'start') {
      this.auto = { ...this.auto, wasActive: true, counts: { edit: 0, command: 0, other: 0, answered: 0, waited: 0 } }
      this.saveAuto()
    } else if (step.event === 'end') this.finishAutoWindow()
    return step.isActive
  }

  /** 자동결재가 끝났을 때: 앱 알림으로 요약 (하나하나는 결재함 "자동 처리됨"에) */
  private finishAutoWindow() {
    const c = this.auto.counts
    // "기다리는 것 N건" = 자동결재 기간에 대기로 넘긴 건수 (반려 여부와 무관, QA)
    const text = autoSummaryText({ ...c, waiting: c.waited })
    this.notifyOwner('autoDone', t('notify.autoSummary'), text)
    this.auto = { ...this.auto, wasActive: false }
    this.saveAuto()
  }

  /** 이 직원이 지금 맡은 업무 카드에 묶은 쓰기 기록 (카드가 없으면 카드 없는 지시 하나로 본다) */
  /** 직원의 작업 폴더 — 고친 파일 기록은 업무·직원이 아니라 폴더 단위다 (다른 업무·다른 직원이 같은 폴더에서 실행해도 기다리게) */
  private writtenCwd(staffId: string) {
    const s = this.hired.get(staffId) ?? this.external.find((x) => x.id === staffId)
    return s?.cwd || `staff:${staffId}`
  }

  /**
   * 직원이 파일을 고친다고 기록한다 — 결재 방식·자동결재 켜짐 여부와 상관없이 모든 쓰기를 남긴다
   * (수정은 자율 직원의 즉시 허용 쓰기도 포함. 자동결재가 나중에 켜져도 그전에 고친 파일을 실행하는 명령을 걸러내려고). 고치기 전 내용과 비교해 바뀐 스크립트·타깃만 남긴다
   */
  noteWrite(staffId: string, toolName: string, input: Record<string, unknown>) {
    if (toolName === 'Bash' && typeof input.command === 'string') {
      // 자동 허용된 Bash로 파일을 쓰면 (리다이렉트·tee·cp·mv·sed -i 등) 이후 스크립트·러너 실행을 기다리게 한다
      recordBashWrite(this.autoWritten.rec(this.writtenCwd(staffId)), input.command)
      return
    }
    if (autoKindOf(toolName) !== 'edit') return
    const paths = [input.file_path, input.notebook_path, ...(Array.isArray(input.files) ? input.files : [])].filter((p): p is string => typeof p === 'string' && p !== '')
    const cwd = this.writtenCwd(staffId)
    for (const p of new Set(paths)) {
      let before: string | null = null
      try {
        before = fs.readFileSync(p, 'utf8')
      } catch {
        /* 새 파일 */
      }
      const after = this.contentAfterWrite(toolName, input, before)
      for (const a of this.autoWritten.aliases(p)) recordWrite(this.autoWritten.rec(cwd), a, before, after, after !== null)
    }
  }

  /** 업무 경계에서 '기다리는 이유'만 비운다 — 고친 파일 기록은 폴더 단위로 남긴다 (업무를 바꿔도 우회 못 하게) */
  private clearWritten(staffId: string) {
    this.waitReasons.delete(staffId)
  }

  /** 결재 카드가 가져갈 '기다리는 이유' (한 번 가져가면 비운다) */
  private takeWaitReason(staffId: string) {
    const r = this.waitReasons.get(staffId)
    this.waitReasons.delete(staffId)
    return r
  }

  /** 쓰기 도구 입력으로 고친 뒤 파일 내용을 만든다 (알 수 없으면 null) */
  private contentAfterWrite(toolName: string, input: Record<string, unknown>, before: string | null): string | null {
    if (toolName === 'Write') return typeof input.content === 'string' ? input.content : null
    if (before === null) return null
    const apply = (text: string, e: { old_string?: unknown; new_string?: unknown; replace_all?: unknown }) => {
      if (typeof e.old_string !== 'string' || typeof e.new_string !== 'string') return null
      // 바꿀 글이 디스크 내용에 없으면 어떻게 바뀌었는지 알 수 없다 (→ 전부 바뀐 것으로 본다)
      if (!text.includes(e.old_string)) return null
      return e.replace_all ? text.split(e.old_string).join(e.new_string) : text.replace(e.old_string, () => e.new_string as string)
    }
    if (toolName === 'Edit') return apply(before, input)
    if (toolName === 'MultiEdit' && Array.isArray(input.edits)) {
      let cur: string | null = before
      for (const e of input.edits as Record<string, unknown>[]) cur = cur === null ? null : apply(cur, e)
      return cur
    }
    return null
  }

  /**
   * 결재 요청을 대표 대신 판정한다 (hired.ts가 결재함에 올리기 전에 부른다). 자동결재 밖이거나 기다려야 하면 null → 평소처럼 결재함.
   * 질문은 answerWhileAway로 답을 만들어 돌려준다
   */
  private autoDecide(staffId: string, toolName: string, input: Record<string, unknown>, summary: string, questions?: StaffQuestion[]): Promise<{ answers?: Record<string, string>; deny?: string }> | null {
    if (questions?.length) this.askedInTurn.add(staffId)
    this.waitReasons.delete(staffId)
    // 대표가 전에 답한 같은 질문(최근 30일·엄격한 기준)이면 그 답을 따른다 — 애매하면 평소처럼 결재함
    const past = questions?.length ? this.answerFromPast(staffId, questions) : null
    if (past) return Promise.resolve({ answers: past })
    // 리더·팀원이 이미 올려 대표 답을 기다리는 같은 질문이면 카드를 또 올리지 않고 기다리라고 돌려보낸다
    const dup = questions?.length ? this.pendingDuplicateOf(staffId, questions) : null
    if (dup) {
      this.log(staffId, 'approval', tk('log.dupQuestion', { name: dup.staffName, question: dup.question }))
      return Promise.resolve({ deny: t('staff.deny.dupQuestion', { name: dup.staffName, question: dup.question }) })
    }
    // 브라우저 자동 허용 켜기는 자동결재·자율 진행 중에도 대표가 결재함에서 직접 승인한다 (직원이 스스로 켜지 못하게)
    if (toolName === BROWSER_AUTO_TOOL) {
      this.waitReasons.set(staffId, 'browser')
      return null
    }
    // 대표가 만든 "앞으로 항상 승인" 규칙 — 자동결재 기간과 상관없이 (위험 명령은 matchRule이 늘 거른다)
    if (!questions?.length && matchRule(this.rules, staffId, toolName, input)) {
      this.recordApproval(staffId, { approvalId: '', requestedAt: Date.now(), result: 'approved', actor: 'rule', toolName, summary, effectI18n: effectOf(toolName, input) ?? undefined })
      this.log(staffId, 'approval', tk('log.ruleApprove', { tool: toolName, summary }))
      return Promise.resolve({})
    }
    const s = this.hired.get(staffId)
    if (!s) return null
    // 자율 진행이면 자동결재 시간대와 상관없이 대신 판정한다 (시간대 전환은 그대로 챙긴다)
    const isWindow = this.syncAutoWindow()
    const isAuto = this.isAutonomous(staffId)
    if (!isWindow && !isAuto) return null
    const record = (h: Omit<AutoHandled, 'id' | 'at' | 'staffId' | 'staffName'>) => this.recordAuto(s, h)
    if (questions?.length) {
      // 질문을 받은 때부터 답까지 걸린 시간을 기록에 남긴다 (QA: 대신 답하기 지연 측정)
      const askedAt = Date.now()
      const tookSec = () => Math.round((Date.now() - askedAt) / 1000)
      const took = () => `${tookSec()}초`
      const asked = this.answerWhileAway(this.liveStaff(s), questions)
      // 자율 진행이면 비서가 실패해도(예외) 아래 대체 답으로 간다
      return (isAuto ? asked.catch(() => null) : asked).then((answers) => {
        // 자율 진행: 비서가 보류·실패하면 첫 번째(추천) 선택지로 답하고 기록한다 — 결재함에서 멈추지 않게
        if (!answers && isAuto) {
          const fallback = fallbackAnswers(questions)
          const text = answersText(fallback)
          this.auto.counts = { ...this.auto.counts, answered: this.auto.counts.answered + 1 }
          record({ kind: 'answer', toolName, summary: `${text} (${took()})`, summaryI18n: tk('log.autonomousAnswer', { text: maskSecrets(text) }), category: 'other' })
          this.recordApproval(staffId, { approvalId: '', requestedAt: askedAt, result: 'answered', actor: 'auto', toolName, summary: questions.map((q) => q.question).join(' / '), answer: text })
          this.log(staffId, 'approval', tk('log.autonomousAnswer', { text }))
          return { answers: markProxyAnswers(fallback, (answer) => t('staff.msg.proxyAnswer', { answer })) }
        }
        // 비서가 답하지 못했으면(위험한 질문·근거 없음·실패) 결재함에 올려 대표를 기다린다 — hired.ts는 거절된 약속을 평소 결재로 받는다
        if (!answers) {
          this.auto.counts = { ...this.auto.counts, waited: this.auto.counts.waited + 1 }
          this.saveAutoSoon()
          this.log(staffId, 'approval', tk('log.autoWait', { took: tk('log.sec', { n: tookSec() }) }))
          this.waitReasons.set(staffId, 'question')
          throw new Error('대표를 기다림')
        }
        const text = Object.entries(answers)
          .map(([q, a]) => `${q} → ${a}`)
          .join(' / ')
        this.auto.counts = { ...this.auto.counts, answered: this.auto.counts.answered + 1 }
        const sec = Math.round((Date.now() - askedAt) / 1000)
        record({ kind: 'answer', toolName, summary: `${text} (${took()})`, summaryI18n: { key: 'autoApprove.answerTook', params: { text: maskSecrets(text), sec } }, category: 'other' })
        this.recordApproval(staffId, { approvalId: '', requestedAt: askedAt, result: 'answered', actor: 'auto', toolName, summary: questions.map((q) => q.question).join(' / '), answer: text })
        this.log(staffId, 'approval', tk('log.autoAnswer', { took: tk('log.sec', { n: tookSec() }), text }))
        return { answers: markProxyAnswers(answers, (answer) => t('staff.msg.proxyAnswer', { answer })) }
      })
    }
    // 자동결재 중에 직원이 쓴 파일을 실행하는 명령은 기다린다 (H2 — 승인된 쓰기 + 실행으로 대기 규칙을 우회하지 못하게)
    // 경로 전체가 같고 실제로 실행할 때만, package.json·Makefile은 바뀐 스크립트·타깃을 돌릴 때만 (A4)
    const command = toolName === 'Bash' && typeof input.command === 'string' ? input.command : ''
    const written = this.autoWritten.get(this.writtenCwd(staffId), command)
    const writtenReason = command !== '' && written ? writtenWaitReason(written, command) : null
    const runsWrittenFile = writtenReason !== null
    // 자율 진행: 기다려야 할 도구는 결재함에 올리지 않고 거부한다 — 직원은 보고의 "대표 확인 필요"에 남기고 나머지를 계속한다
    // 대표가 켠 브라우저 자동 허용 — 이동·클릭·입력·제출을 넘긴다 (로그인·결제 칸 입력 등은 그대로 — browserAutoVerdict)
    const autoOpts = { browserAuto: s.equipment.browserAuto === true }
    // 완전 자율이면 직원별 승인 설정과 위험 여부를 보지 않고 전부 승인한다 (대표 결정 12-11) — 건너뛰기·대기 없음
    const isFull = isFullAutonomy(this.auto.config)
    if (isAuto && autonomyVerdict(toolName, input, runsWrittenFile, autoOpts, isFull) === 'deny') {
      this.auto.counts = { ...this.auto.counts, waited: this.auto.counts.waited + 1 }
      record({ kind: 'skipped', toolName, summary, category: autoKindOf(toolName) })
      this.recordApproval(staffId, { approvalId: '', requestedAt: Date.now(), result: 'skipped', actor: 'auto', toolName, summary, effectI18n: effectOf(toolName, input) ?? undefined })
      this.log(staffId, 'approval', tk('log.autonomousSkip', { tool: tk(autoActionKey(toolName)), summary }))
      return Promise.resolve({ deny: t('staff.deny.autonomous', { action: `${toolName} ${maskSecrets(summary)}`.slice(0, 300) }) })
    }
    const waitReason = isFull ? null : (writtenReason ?? autoWaitReason(toolName, input, autoOpts))
    if (waitReason) {
      this.waitReasons.set(staffId, waitReason)
      // 대기로 넘긴 건수 — 요약의 "기다리는 것 N건"
      this.auto.counts = { ...this.auto.counts, waited: this.auto.counts.waited + 1 }
      this.saveAutoSoon()
      return null
    }
    // 승인한 쓰기의 파일 경로는 훅(noteWrite)이 이미 기록했다 — 여기서도 한 번 더 남겨 훅을 거치지 않은 경로도 놓치지 않는다
    if (autoKindOf(toolName) === 'edit') this.noteWrite(staffId, toolName, input)
    const category = autoKindOf(toolName)
    this.auto.counts = { ...this.auto.counts, [category]: this.auto.counts[category] + 1 }
    // 자동 승인한 MCP 호출은 인자를 2KB까지 남긴다 (L1 — 짧은 요약으로 묻히지 않게)
    const logSummary = toolName.startsWith('mcp__') ? `${summary} ${JSON.stringify(maskPasswordInput(toolName, input))}`.slice(0, AUTO_MCP_SUMMARY_MAX) : summary
    // 컴퓨터 조작 요약은 키로도 남겨 화면 언어로 다시 번역한다 (뒤에 붙는 인자 JSON은 원문 그대로)
    const computer = computerSummaryI18n(toolName, input)
    const summaryI18n: I18nArg | undefined = computer ? { list: [computer, maskSecrets(logSummary.slice(summary.length))], sep: '' } : undefined
    record({ kind: 'approval', toolName, summary: logSummary, summaryI18n, category })
    this.recordApproval(staffId, { approvalId: '', requestedAt: Date.now(), result: 'approved', actor: 'auto', toolName, summary: logSummary, summaryI18n, effectI18n: effectOf(toolName, input) ?? undefined })
    this.log(staffId, 'approval', tk('log.autoApprove', { tool: toolName, summary: summaryI18n ?? summary }))
    return Promise.resolve({})
  }

  /** 결재함 "자동 처리됨" 목록에 한 건 남긴다 (비밀값은 가려서) */
  private recordAuto(s: db.StoredStaff, h: Omit<AutoHandled, 'id' | 'at' | 'staffId' | 'staffName'>) {
    this.auto = { ...this.auto, log: [...this.auto.log, { id: crypto.randomUUID(), at: Date.now(), staffId: s.id, staffName: s.name, ...h, summary: maskSecrets(h.summary) }].slice(-AUTO_LOG_MAX) }
    this.saveAutoSoon()
    this.scheduleEmit()
  }

  /** 이 직원과 일로 이어진 직원: 내가 맡길 수 있는 사람·나에게 맡길 수 있는 사람, 지금 일을 주고받은 사람(위임·도움 요청) */
  private askRelatedIds(staffId: string): Set<string> {
    const ids = new Set(this.delegatesOf(staffId).map((m) => m.id))
    for (const s of this.hired.values()) if (this.delegatesOf(s.id).some((m) => m.id === staffId)) ids.add(s.id)
    const linkOf = (o: Origin) => (o.kind === 'delegate' ? o.leadId : o.kind === 'help' ? o.fromId : null)
    for (const o of this.origins.get(staffId) ?? []) {
      const id = linkOf(o)
      if (id) ids.add(id)
    }
    for (const [id, list] of this.origins) if (list.some((o) => linkOf(o) === staffId)) ids.add(id)
    ids.delete(staffId)
    return ids
  }

  /** 관련 직원이 이미 결재함에 올려 기다리는 비슷한 질문 (리더·팀원 중복 질문 막기) */
  private pendingDuplicateOf(staffId: string, questions: readonly StaffQuestion[]) {
    const open = [...this.hired.values()].flatMap((s) => s.approvals.filter((a) => a.questions?.length).map((a) => ({ staffId: s.id, staffName: s.name, questions: a.questions! })))
    return open.length ? findPendingDuplicate(open, this.askRelatedIds(staffId), questions) : null
  }

  /** 지난 결정으로 답할 수 있으면 답(질문 → 답, 출처를 덧붙임)을 만들고 단체방·기록에 남긴다 */
  private answerFromPast(staffId: string, questions: StaffQuestion[]): Record<string, string> | null {
    const s = this.hired.get(staffId)
    const found = s ? matchPastDecisions(this.knowledge, questions, Date.now()) : null
    if (!s || !found) return null
    const answers: Record<string, string> = {}
    for (const { question, match } of found) {
      const name = match.staffName || t('knowledge.byMe')
      answers[question] = t('staff.msg.pastDecision', { answer: match.answer, name })
      this.recordApproval(staffId, { approvalId: '', requestedAt: Date.now(), result: 'answered', actor: 'auto', toolName: 'AskUserQuestion', summary: question, answer: match.answer })
      this.log(staffId, 'approval', tk('log.pastDecision', { name, text: `${question} → ${match.answer}` }))
      this.postChat(staffId, t('chat.pastDecision', { question, answer: match.answer, name }).slice(0, CHAT_TEXT_MAX))
    }
    return answers
  }

  // ── 앞으로 항상 승인 규칙 ──────────────────────────

  /** 규칙 목록 (해고한 직원의 규칙은 빼고) */
  approvalRules(): ApprovalRule[] {
    return this.rules.filter((r) => this.hired.has(r.staffId))
  }

  /** 결재를 승인하면서 규칙을 만든다. 같은 규칙에 들어가는 이 직원의 다른 대기 결재도 함께 승인한다 */
  approveAlways(approvalId: string, via = '') {
    const s = [...this.hired.values()].find((x) => x.approvals.some((a) => a.id === approvalId))
    const approval = s?.approvals.find((a) => a.id === approvalId)
    // 브라우저 결재 카드: 규칙 대신 이 직원의 브라우저 자동 허용을 켠다 (휴대폰에서는 이번 한 번만 승인)
    if (s && approval?.browserAutoOffer) {
      if (!isRemoteCall()) this.setBrowserAuto(s.id, true)
      return this.decide(approvalId, true, via)
    }
    const draft = approval?.alwaysRule
    if (!s || !draft) return false
    // 막힌 결재(받는 사람 미확인·생략 있음)는 규칙도 만들지 않는다
    this.assertApprovable(approvalId)
    // 휴대폰에서는 승인만 — Bash 규칙은 만들지 않는다 (한 번 누른 승인이 앞으로의 모든 명령 허가가 되지 않게)
    if (isRemoteCall() && isRemoteRuleBlocked(draft.toolName)) return this.decide(approvalId, true, via)
    if (!this.rules.some((r) => isSameRule(r, { ...draft, staffId: s.id }))) {
      this.rules = [...this.rules, { id: crypto.randomUUID(), staffId: s.id, toolName: draft.toolName, patterns: draft.patterns, createdAt: Date.now() }]
      db.saveApprovalRules(this.rules)
      this.log(s.id, 'approval', tk('log.ruleAdded', { rule: ruleLabel(draft) }))
      this.notifyRemoteChange('notify.remoteRule')
    }
    const covered = s.approvals.filter((a) => a.alwaysRule && draftCovered(this.rules, s.id, a.alwaysRule)).map((a) => a.id)
    let isDone = false
    for (const id of covered) {
      // 막힌 결재는 이번 일괄 승인에서 건너뛴다 (눌린 결재 자신이면 이유를 그대로 던진다)
      if (id !== approvalId && approvalBlockReason(s.approvals.find((x) => x.id === id)?.detail)) continue
      const ok = this.decide(id, true, via)
      if (id === approvalId) isDone = ok
    }
    return isDone
  }

  /** 브라우저 자동 허용 켜기·끄기 (장비 설정 browserAuto). 세션을 다시 열지 않는다 — 판정은 결재 때마다 이 값을 본다 */
  private setBrowserAuto(staffId: string, on: boolean) {
    const s = this.hired.get(staffId)
    if (!s || (s.equipment.browserAuto === true) === on) return
    s.equipment = { ...s.equipment, browserAuto: on }
    db.saveEquipment(staffId, s.equipment)
    this.log(staffId, 'approval', tk(on ? 'log.browserAutoOn' : 'log.browserAutoOff', {}))
    this.scheduleEmit()
  }

  deleteApprovalRule(ruleId: string) {
    // 해고한 직원의 규칙도 이때 함께 정리한다
    this.rules = this.rules.filter((r) => r.id !== ruleId && this.hired.has(r.staffId))
    db.saveApprovalRules(this.rules)
    this.notifyRemoteChange('notify.remoteRule')
  }

  // ── 회사 지식 창고 ─────────────────────────────────

  knowledgeList(): KnowledgeEntry[] {
    return this.knowledge
  }

  /** 쓰기·고치기 (id가 있으면 고치기). by = 남긴 직원 (대표가 쓰면 null) */
  saveKnowledge(input: KnowledgeInput, by: db.StoredStaff | null = null): KnowledgeEntry {
    const n = normalizeKnowledge(input)
    if (!n) throw new InvalidArgsError(t('knowledge.error.invalid'))
    const docPath = n.docPath ? normalizeRefDocPath(n.docPath, os.homedir()) : null
    if (n.docPath && !docPath) throw new InvalidArgsError(t('knowledge.error.docPath'))
    const prev = n.id ? this.knowledge.find((e) => e.id === n.id) : undefined
    if (n.id && !prev) throw new InvalidArgsError(t('knowledge.error.missing'))
    const now = Date.now()
    const fields = { kind: n.kind, title: n.title, body: n.body, tags: n.tags, docPath }
    const entry: KnowledgeEntry = prev ? { ...prev, ...fields, updatedAt: now } : { id: crypto.randomUUID(), ...fields, staffId: by?.id ?? null, staffName: by?.name ?? '', createdAt: now, updatedAt: now }
    db.saveKnowledgeRow(entry)
    const all = [entry, ...this.knowledge.filter((e) => e.id !== entry.id)]
    // 상한을 넘으면 오래 손대지 않은 것부터 지운다
    for (const old of all.slice(KNOWLEDGE_MAX)) db.deleteKnowledgeRow(old.id)
    this.knowledge = all.slice(0, KNOWLEDGE_MAX)
    return entry
  }

  deleteKnowledge(id: string) {
    this.knowledge = this.knowledge.filter((e) => e.id !== id)
    db.deleteKnowledgeRow(id)
  }

  /** 대표 피드백·결정을 지식 창고에 남긴다 (비었거나 맞지 않으면 조용히 넘어간다) */
  private rememberKnowledge(input: KnowledgeInput, by: db.StoredStaff | null = null) {
    try {
      this.saveKnowledge(input, by)
    } catch {
      // 지식 창고에 못 남겨도 피드백·결정 자체는 그대로 전달된다
    }
  }

  /** 대표가 답한 질문은 질문마다 '결정'으로 남긴다 (승인·반려는 남기지 않는다). 같은 질문의 예전 답은 지우고 최신 답 하나만 둔다 */
  private rememberAnswers(s: db.StoredStaff, a: Approval, answers: Record<string, string>) {
    for (const q of a.questions ?? []) {
      const answer = answers[q.question]?.trim()
      if (!answer) continue
      for (const old of sameAskDecisions(this.knowledge, q)) this.deleteKnowledge(old.id)
      this.rememberKnowledge(askDecisionInput(q, answer), s)
    }
  }

  /** 메뉴바 "전체 멈추기": 일하는 직원을 모두 멈춘다 (업무 카드는 할 일로 — 저절로 이어 하지 않는다) */
  stopAllWork() {
    const working = [...this.hired.values()].filter((s) => s.status === 'working' || s.status === 'waiting' || s.status === 'netWait')
    for (const s of working) {
      this.hardStops.add(s.id)
      void this.interrupt(s.id)
    }
    // 비상 정지 — 자동결재도 함께 끈다 (멈춘 직후 들어오는 예약·휴대폰 지시가 다시 자동 승인되지 않게, M4)
    const autoWasOn = this.auto.config.mode !== 'off'
    if (autoWasOn) this.setAutoFull(false)
    return { stopped: working.length, autoWasOn }
  }

  /** 메뉴바 요약: 오늘 끝낸 업무 수·오늘 비용 */
  todaySummary() {
    const since = startOfDay(new Date())
    const done = [...this.hired.values()].filter(countsAsStaff).reduce((n, s) => n + db.resultCountBetween(s.id, since, Date.now() + 1), 0)
    return { done, costUsd: db.usageTotalBetween(since, Date.now() + 1).costUsd }
  }

  // ── 팀 ────────────────────────────────────────────────

  /** 같은 이름(앞뒤 공백·대소문자 무시)의 팀이 있으면 BlockedError('team_name_taken') — 화면은 message를 그대로 보여 준다 */
  private assertTeamNameFree(name: string, exceptId?: string) {
    const same = findSameNameTeam(name, this.teams.values(), exceptId)
    if (same) throw new BlockedError('team_name_taken', t('officeMsg.teamNameTaken', { name: same.name }))
  }

  createTeam(name: string, color: string): Team {
    this.assertTeamNameFree(name)
    // 앞뒤 공백은 지워서 저장한다 (다 지우면 빈 이름이 되는 경우만 받은 그대로)
    const team: Team = { id: crypto.randomUUID(), name: name.trim() || name, color, leadId: null, kind: 'hired' }
    db.insertTeam(team)
    this.teams.set(team.id, team)
    this.scheduleEmit()
    return team
  }

  updateTeam(teamId: string, patch: { name?: string; color?: string; leadId?: string | null; floor?: number; description?: string }) {
    const t = this.teams.get(teamId)
    if (!t) return
    // 이름을 바꿀 때도 다른 팀과 겹치면 거절 (자기 이름 그대로·대소문자만 바꾸기는 통과)
    if (patch.name !== undefined) {
      this.assertTeamNameFree(patch.name, teamId)
      patch = { ...patch, name: patch.name.trim() || patch.name }
    }
    // 층은 가장 큰 건물의 층수 안에서만 저장한다 (지금 레벨에 없는 층은 그릴 때 1층으로 보정 — 레벨 미리보기로도 미리 정해 둘 수 있게)
    if (patch.floor !== undefined && !(Number.isInteger(patch.floor) && patch.floor >= 1 && patch.floor <= MAX_FLOORS)) delete patch.floor
    // 설명은 80자까지 (비우면 지운다)
    if (patch.description !== undefined) patch = { ...patch, description: db.teamDescription(patch.description) }
    Object.assign(t, patch)
    if (!t.description) delete t.description
    db.updateTeamRow(t)
    if (patch.leadId) {
      const lead = this.hired.get(patch.leadId)
      if (lead && lead.teamId !== teamId) this.updateStaff(lead.id, { teamId })
      if (lead) this.postChat('me', trI18n(tk('officeMsg.leaderSet', { name: lead.name, team: t.name })))
    }
    this.scheduleEmit()
  }

  deleteTeam(teamId: string) {
    this.dropRoomBrowser(teamId)
    db.deleteTeamRow(teamId)
    this.teams.delete(teamId)
    for (const s of this.hired.values()) if (s.teamId === teamId) s.teamId = null
    for (const t of this.tasks.values()) if (t.teamId === teamId) t.teamId = null
    this.scheduleEmit()
  }

  /** from 팀의 직원·카드를 into 팀으로 옮긴 뒤 from 팀을 없앤다 (비서 '팀 합치기' 한 장의 카드) */
  mergeTeams(fromTeamId: string, intoTeamId: string) {
    const from = this.teams.get(fromTeamId)
    const into = this.teams.get(intoTeamId)
    if (!from || !into || from.id === into.id || from.kind !== 'hired' || into.kind !== 'hired') throw new InvalidArgsError(t('officeMsg.errPickTwoTeams'))
    if (from.isPractice || into.isPractice) throw new InvalidArgsError(t('officeMsg.errPracticeTeam'))
    const members = this.membersOf(from.id)
    for (const s of members) this.updateStaff(s.id, { teamId: into.id })
    const tasks = [...this.tasks.values()].filter((x) => x.teamId === from.id)
    for (const x of tasks) this.saveTask({ ...x, teamId: into.id })
    this.deleteTeam(from.id)
    this.postChat('me', t('org.mergeTeams.chat', { from: from.name, into: into.name, n: members.length }))
    return { movedStaff: members.length, movedTasks: tasks.length }
  }

  /** 직원 배치 바꾸기 — 팀 옮기기와 랩 넣고 빼기 (랩은 더하고 빼기만이라 여러 직원을 묶어 옮겨도 서로 덮어쓰지 않는다) */
  moveStaff(staffId: string, move: { teamId?: string | null; joinLabIds?: string[]; leaveLabIds?: string[] }) {
    const s = this.hired.get(staffId)
    if (!s) throw new InvalidArgsError(t('officeMsg.errStaffNotFound'))
    if (!countsAsStaff(s)) throw new InvalidArgsError(t(s.isQuick ? 'officeMsg.errQuickStaff' : 'officeMsg.errPracticeStaff'))
    if (move.teamId && !this.teams.get(move.teamId)) throw new InvalidArgsError(t('officeMsg.errTeamNotFound'))
    if (move.teamId !== undefined && move.teamId !== s.teamId) this.updateStaff(staffId, { teamId: move.teamId })
    for (const id of move.joinLabIds ?? []) {
      const lab = this.labs.get(id)
      if (lab && !lab.isPractice && !lab.memberIds.includes(staffId)) this.saveLabObj({ ...lab, memberIds: [...lab.memberIds, staffId] })
    }
    for (const id of move.leaveLabIds ?? []) {
      const lab = this.labs.get(id)
      if (lab?.memberIds.includes(staffId)) this.saveLabObj({ ...lab, memberIds: lab.memberIds.filter((m) => m !== staffId), leadId: lab.leadId === staffId ? null : lab.leadId })
    }
  }

  private teamOf(staffId: string) {
    const s = this.hired.get(staffId)
    return s?.teamId ? this.teams.get(s.teamId) : undefined
  }

  private membersOf(teamId: string) {
    return [...this.hired.values()].filter((s) => s.teamId === teamId)
  }

  private labsOf(staffId: string) {
    return [...this.labs.values()].filter((l) => l.memberIds.includes(staffId) || l.leadId === staffId)
  }

  /** 이 직원의 리드: 참여한 랩의 리드, 없으면 팀장. 스스로 랩 리드면 없음 */
  private leadOf(staffId: string): string | null {
    if ([...this.labs.values()].some((l) => l.leadId === staffId)) return null
    const labLead = this.labsOf(staffId).find((l) => l.leadId && l.leadId !== staffId && this.hired.has(l.leadId))?.leadId
    if (labLead) return labLead
    const teamLead = this.teamOf(staffId)?.leadId
    return teamLead && teamLead !== staffId && this.hired.has(teamLead) ? teamLead : null
  }

  /** 이 직원이 일을 맡길 수 있는 사람: 팀장이면 팀원, 랩 리드면 랩 멤버 */
  private delegatesOf(staffId: string) {
    const out = new Map<string, db.StoredStaff>()
    const team = this.teamOf(staffId)
    if (team?.leadId === staffId) for (const m of this.membersOf(team.id)) out.set(m.id, m)
    for (const lab of this.labs.values()) {
      if (lab.leadId !== staffId) continue
      for (const id of lab.memberIds) {
        const m = this.hired.get(id)
        if (m && countsAsStaff(m)) out.set(m.id, m)
      }
    }
    out.delete(staffId)
    return [...out.values()]
  }

  /**
   * 리더의 delegate 도구. interrupt: 대상이 일하는 중일 때 하던 일을 어떻게 할지 (비우면 지금처럼 줄을 선다)
   * - continue: 하던 일을 멈추고 새 지시를 먼저 전한다 (대표의 끼어들기와 같다 — 하던 업무 카드는 이어 간다)
   * - replace: 하던 일을 버린다 (받은 카드·대기 카드는 할 일로 — 중단과 같은 정리) 그 뒤 새 지시를 보낸다
   */
  private delegateFrom(staffId: string, member: string, instruction: string, interrupt?: 'continue' | 'replace', brief: { doneWhen?: string; checkHow?: string } = {}): string {
    // 도움 요청으로 받은 일에서는 위임으로 깊이·대상·횟수 제한을 우회하지 못한다 (재위임 결과를 기다리며 보류한 요청도 포함)
    if (inHelpContext(this.helpOriginsOf(staffId))) return t('staff.tool.help.noBypass')
    const candidates = this.delegatesOf(staffId)
    if (candidates.length === 0) return this.helpTargetsOf(staffId).length ? t('staff.tool.delegate.useHelp') : t('staff.tool.delegate.notLeader')
    const target = candidates.find((m) => m.name === member)
    if (!target) return t('staff.tool.notFound', { name: member })
    const lead = this.hired.get(staffId)!
    // 일하는 중일 때만 끼어든다 (쉬는 중이면 그냥 지시)
    const isBusy = Boolean(interrupt) && (this.netParked.has(target.id) || ['working', 'waiting', 'netWait'].includes(target.status))
    this.log(staffId, 'delegate', tk('log.delegate', { name: target.name, text: instruction }))
    this.postChat(staffId, `@${target.name} ${instruction}`.slice(0, CHAT_TEXT_MAX))
    // 자율 업무를 하던 리드가 맡긴 일은 자율로 이어 간다 ('완전 자율' 단계는 기간 동안 따로 적용된다)
    const isAuto = this.hasAutonomousOrigin(this.origins.get(staffId) ?? [])
    // 리더가 하던 카드를 위임에 잇는다 — 팀원이 끝내기 전에 리더 턴이 끝나도 그 카드는 완료가 아니다 (대표 지적 12-06)
    const parent = this.delegateParentOf(staffId)
    const origin: Origin = { kind: 'delegate', leadId: staffId, room: this.roomOf(staffId), ...(isAuto ? { isAutonomous: true } : {}), ...parent, ...this.workScreenChat(staffId), ...this.workBrowserChat(staffId) }
    // 맡긴 직원이 이어서 쓸 수 있게 방 브라우저 차례를 놓는다
    this.browserLive?.yieldTurn(staffId)
    // 완료 기준·확인 방법이 있으면 지시 끝에 항상 붙인다 (없으면 글자 하나도 안 달라진다)
    const briefText = briefBlock(brief)
    const msg = t('staff.msg.delegated', { lead: lead.name, instruction: briefText ? `${instruction}\n\n${briefText}` : instruction })
    if (!isBusy) {
      this.instruct(target.id, msg, origin)
      return t('staff.tool.delegate.done', { name: target.name })
    }
    // 결재 없이 끼어들되, 누가 누구의 일을 멈췄는지 양쪽 기록에 남긴다
    const line = tk(interrupt === 'replace' ? 'log.delegateReplace' : 'log.delegateInterrupt', { lead: lead.name, name: target.name })
    this.log(staffId, 'status', line)
    this.log(target.id, 'status', line)
    // 버리는 일은 지금 정리한다 — 끊긴 턴의 결과는 끼어들기라 보고로 치지 않으므로, 새 지시의 출처만 남는다 (연결 대기 중이면 interrupt가 보관을 풀며 정리한다)
    if (interrupt === 'replace') {
      // 맡긴 리더가 직접 바꾼 일이라 '못 끝냄' 통보는 보내지 않는다 (연결 대기 중이면 보관을 여기서 풀어 정리한다)
      if (this.netParked.has(target.id)) this.cancelNetPark(target.id, { notifyLeads: false, isFailure: false })
      else this.dropWork(target.id, { notifyLeads: false })
      this.resumeAfterTalk.delete(target.id) // 전에 멈춰 둔 카드도 다시 이어 가지 않는다
    }
    void this.interrupt(target.id, interrupt === 'replace' ? `${t('staff.msg.replaced', { lead: lead.name })}\n\n${msg}` : msg, [], origin)
    return t(interrupt === 'replace' ? 'staff.tool.delegate.replaced' : 'staff.tool.delegate.interrupted', { name: target.name })
  }

  /**
   * 위임에 이을 리더의 카드: 지금 하는 지시(줄 선 지시 제외) 가운데 진행 중인 업무 카드 하나와 그 대화 지시 말풍선.
   * 대화 지시 카드는 도구를 처음 쓸 때 생기므로 delegate가 첫 도구여도 여기서 먼저 만든다. 기획 카드는 하위 업무로 따로 닫히니 확인 대기·하위 업무 진행 중에는 잇지 않고, 취합 중(isAggregating)일 때만 잇는다
   */
  private delegateParentOf(staffId: string): { parentCardId?: string; parentChatId?: number } {
    this.cardForChatWork(staffId, true)
    for (const o of this.currentOrigins(staffId)) {
      const id = o.kind === 'task' ? o.taskId : o.cardId
      const t = id ? this.tasks.get(id) : undefined
      if (t && t.status === 'doing' && (!t.plan || t.plan.isAggregating)) return { parentCardId: t.id, ...(o.chatId ? { parentChatId: o.chatId } : {}) }
    }
    return {}
  }

  /** 이 카드에서 맡긴 위임이 아직 남았나: 팀원이 처리 중·인터넷 보관·보관 중 받은 지시, 또는 리더가 아직 처리하지 않은 그 카드의 팀원 보고 */
  private isCardAwaitingTeam(cardId: string, leadId: string) {
    const live = [...this.origins.entries()].flatMap(([id, os]) => (id === leadId ? [] : os))
    const held = [...this.heldLocal.values()].flatMap((hs) => hs.map((h) => h.origin))
    return cardAwaitsTeam(cardId, [...live, ...this.netParked.allOrigins(), ...held], this.origins.get(leadId) ?? [])
  }

  /** 다른 팀·프로젝트의 리더(이 PC에 고용된 사람, 본인·내 시키기 대상 제외) */
  private leaderPeersOf(staffId: string) {
    const leaders = new Set<string>()
    for (const tm of this.teams.values()) if (tm.leadId) leaders.add(tm.leadId)
    for (const l of this.labs.values()) if (l.leadId) leaders.add(l.leadId)
    leaders.delete(staffId)
    for (const m of this.delegatesOf(staffId)) leaders.delete(m.id)
    return [...leaders].filter((id) => this.hired.has(id))
  }

  /** 이 직원이 리더(팀장 또는 랩 리드)인가 */
  private isLeaderStaff(staffId: string) {
    return this.teamOf(staffId)?.leadId === staffId || [...this.labs.values()].some((l) => l.leadId === staffId)
  }

  /**
   * 이 직원이 도움을 요청할 수 있는 사람: 같은 팀·같은 랩의 이 PC 직원(본인 제외) + 리더라면 다른 팀·프로젝트 리더.
   * 랩 리드는 자기 랩 멤버에게 delegate를 쓰므로 다른 리더만, 팀장은 자기 팀원을 뺀 같은 랩 직원과 다른 리더.
   * 리더→리더로 받은 일의 받은 리더는 재위임 1회로 자기 시키기 대상에게도 요청할 수 있다
   */
  private helpTargetsOf(staffId: string) {
    const team = this.teamOf(staffId)
    const labs = this.labsOf(staffId)
    const ids = helpTargetIds(
      staffId,
      { teamMemberIds: team ? this.membersOf(team.id).map((m) => m.id) : [], labMemberIds: labs.map((l) => l.memberIds), isLabLead: labs.some((l) => l.leadId === staffId), isTeamLead: team?.leadId === staffId, leaderPeerIds: this.leaderPeersOf(staffId) },
      (id) => { const m = this.hired.get(id); return Boolean(m && countsAsStaff(m)) },
    )
    const out = new Map(ids.map((id) => [id, this.hired.get(id)!]))
    const ctx = helpCtxOf(this.helpOriginsOf(staffId))
    if (ctx?.leaderChain && this.isLeaderStaff(staffId)) for (const m of this.delegatesOf(staffId)) if (!ctx.path.includes(m.id)) out.set(m.id, m)
    return [...out.values()]
  }

  /** 도움 요청 장부: 요청별 상관 id·원업무별 보낸 수·사슬 */
  private helpLedger = new HelpLedger()
  /** 재위임한 하위 결과를 기다리느라 위로 보고를 미룬 받은 요청 (직원별) */
  private helpHeld = new Map<string, Origin[]>()

  /** 도움 요청 검사에 쓰는 받은 일: 지금 하는 지시 + 재위임 결과를 기다리며 보류한 요청 (보류 중인 리더도 중복·바쁨·사슬 검사에 넣는다) */
  private helpOriginsOf(staffId: string): Origin[] {
    return [...(this.origins.get(staffId) ?? []), ...(this.helpHeld.get(staffId) ?? [])]
  }

  /** 요청이 아직 살아 있는가 — 받은 쪽이 일하는 중이거나 하위 결과를 기다리며 보류 중 */
  private isHelpLive(reqId: string) {
    const isIt = (o: Origin) => o.kind === 'help' && o.reqId === reqId
    return [...this.origins.values(), ...this.helpHeld.values()].some((os) => os.some(isIt))
  }

  /** 앱이 직접 올리고 도구 호출 안에서 기다리는 결재 (id → 승인·반려를 돌려줄 함수). 자동결재·"항상 승인" 규칙을 거치지 않는 대표 전용 카드 */
  private appAsks = new Map<string, (allow: boolean) => void>()
  /** 대표가 승인한 프로젝트 쌍 (협업 첫 요청·단체방 — shared/collabPairs.ts) */
  private collabPairs: ApprovedPair[] = []

  /** 결재 카드를 그 직원 이름으로 올리고 대표의 승인·반려를 기다린다 (반려·철회·퇴사면 false) */
  private askOwner(staffId: string, toolName: string, summary: I18nArg): Promise<boolean> {
    if (!this.hired.has(staffId)) return Promise.resolve(false)
    const id = `${APP_ASK_PREFIX}${crypto.randomUUID()}`
    return new Promise((resolve) => {
      this.appAsks.set(id, resolve)
      this.addApproval({ id, staffId, toolName, summary: trI18n(summary), summaryI18n: summary, createdAt: Date.now() })
    })
  }

  /** 직원의 협업 단위(속한 프로젝트들, 없으면 팀)와 그 작업 폴더(실제 경로) — 직원이 직접 지정한 작업 폴더가 있으면 그 폴더 */
  private collabScopesOf(staffId: string): CollabScope[] {
    const s = this.hired.get(staffId)
    return scopesOf(
      this.labsOf(staffId).map((l) => ({ id: l.id, cwd: this.realDir(l.cwd) })),
      this.teamOf(staffId)?.id ?? null,
      s?.cwdSource === 'own' ? this.realDir(s.cwd) : null,
    )
  }

  /** 동시에 일할 직원들 중 서로 다른 프로젝트·팀인데 같은 폴더를 쓰는 첫 쌍 (리더 간 요청·단체방 병렬 지시 공통) */
  private folderClashOf(staffIds: readonly string[]) {
    return folderClash(
      staffIds.map((id) => {
        const scopes = this.collabScopesOf(id)
        return { name: this.hired.get(id)?.name ?? '', keys: scopes.map((x) => x.key), cwds: scopes.map((x) => x.cwd) }
      }),
    )
  }

  /** 단체방 지시 공통 한도: 한 번에 받는 사람 수·토큰 예산 (막혔으면 방에 남길 안내, 괜찮으면 null) */
  private groupSendBlock(count: number): string | null {
    const limit = collabLimit({ count, max: GROUP_MAX_RECIPIENTS, isOverBudget: this.isOverTokenBudget() })
    if (limit === 'tooMany') return t('chat.group.tooMany', { count, max: GROUP_MAX_RECIPIENTS })
    if (limit === 'overBudget') return t('chat.group.overBudget')
    return null
  }

  /** 폴더 비교용 실제 경로 (없는 폴더면 적힌 그대로) */
  private realDir(d: string | null) {
    if (!d) return null
    try {
      return fs.realpathSync(d)
    } catch {
      return d
    }
  }

  private scopeName(key: string) {
    return key.startsWith('team:') ? (this.teams.get(key.slice(5))?.name ?? '') : (this.labs.get(key)?.name ?? '')
  }

  private rememberCollabPairs(add: readonly ApprovedPair[]) {
    if (!add.length) return
    this.collabPairs = withApproved(this.collabPairs, add)
    db.saveCollabPairs(this.collabPairs)
  }

  /** 토큰 예산(일·주·월 중 하나라도)을 이미 다 썼는가 — 리더끼리 새 협업 요청을 막는 데 쓴다 */
  private isOverTokenBudget() {
    return BUDGET_PERIODS.some((period) => {
      const u = this.periodUsage(period)
      return u.limitTokens > 0 && u.usedTokens >= u.limitTokens
    })
  }

  /**
   * 협업 요청 공통 검사 — 요청 직전과 결재 승인 직후에 같은 함수로 본다 (기다리는 사이 소속·리더 자격·폴더가 바뀔 수 있다):
   * 지금 소속으로 요청할 수 있는 사람인가(권한) → 장부(길이·단계·사슬·중복·바쁨·횟수, 보류 중인 요청 포함) → 쌍 승인·폴더·토큰 예산
   */
  private gateHelp(
    staffId: string,
    member: string,
    request: string,
    approved: readonly ApprovedPair[],
    isBudgetApproved: boolean,
  ): { error: string } | { target: db.StoredStaff; isLeaderToLeader: boolean; fromScopes: CollabScope[]; toScopes: CollabScope[]; collab: CollabCheck; sharedFolder: string | null } {
    const candidates = this.helpTargetsOf(staffId)
    if (candidates.length === 0) return { error: t('staff.tool.help.noTarget') }
    const target = candidates.find((m) => m.name === member)
    if (!target) return { error: t('staff.tool.notFound', { name: member }) }
    const requesterIsLeader = this.isLeaderStaff(staffId)
    const isOwnMember = this.delegatesOf(staffId).some((m) => m.id === target.id)
    const rejected = this.helpLedger.check({ staffId, targetId: target.id, text: request, requesterOrigins: this.helpOriginsOf(staffId), targetOrigins: this.helpOriginsOf(target.id), requesterIsLeader, targetIsOwnMember: isOwnMember })
    if (rejected) return { error: t(`staff.tool.help.${rejected}`, { name: target.name, max: rejected === 'tooLong' ? HELP_TEXT_MAX : HELP_MAX_PER_TASK }) }
    const isLeaderToLeader = requesterIsLeader && this.isLeaderStaff(target.id)
    const fromScopes = this.collabScopesOf(staffId)
    // 받은 리더가 자기 팀원·구성원에게 넘기는 재위임은 자기 조직 안의 일이라 쌍 승인을 묻지 않는다 (위로 받은 요청에서 이미 승인됐다)
    const toScopes = isOwnMember ? fromScopes : this.collabScopesOf(target.id)
    const collab = checkCollab({ from: fromScopes, to: toScopes, approved, isOverBudget: isLeaderToLeader && !isBudgetApproved && this.isOverTokenBudget(), now: Date.now() })
    const clash = this.folderClashOf([staffId, target.id])
    return { target, isLeaderToLeader, fromScopes, toScopes, collab, sharedFolder: clash?.cwd ?? null }
  }

  /** request_help 도구: 같은 팀·프로젝트 동료나 다른 리더에게 협업을 요청한다. 다른 프로젝트로 가는 첫 요청 등은 대표 결재를 기다린다 */
  private async requestHelpFrom(staffId: string, member: string, request: string): Promise<string> {
    let gate = this.gateHelp(staffId, member, request, this.collabPairs, false)
    if ('error' in gate) return gate.error
    const from = this.hired.get(staffId)!
    // 다른 프로젝트로 가는 첫 요청·승인 뒤 폴더가 바뀐 쌍·다른 폴더·예산 초과는 대표 결재 (카드는 일하는 직원 = 요청한 리더 이름으로)
    const first = gate
    if (first.collab.reasons.length) {
      const { collab, fromScopes, toScopes, target } = first
      const where = (scopes: CollabScope[]) => scopes.map((x) => this.scopeName(x.key)).filter(Boolean).join(', ') || '-'
      const reasons: I18nArg[] = collab.reasons.map((r) => (r === 'otherFolder' && collab.otherFolders ? tk('log.collabReason.otherFolder', { a: collab.otherFolders[0], b: collab.otherFolders[1] }) : tk(`log.collabReason.${r}`)))
      const summary = tk('log.collabAsk', { from: from.name, fromWhere: where(fromScopes), name: target.name, toWhere: where(toScopes), reasons: { list: reasons, sep: ' · ' }, text: request.length > 120 ? `${request.slice(0, 120)}…` : request })
      const allowed = await this.askOwner(staffId, 'request_help', summary)
      if (!allowed) return t(collab.reasons.length === 1 && collab.reasons[0] === 'overBudget' ? 'staff.tool.help.overBudget' : 'staff.tool.help.collabRejected', { name: target.name })
      if (!this.hired.has(staffId)) return t('staff.tool.help.collabRejected', { name: target.name })
      // 승인 직후 지금 소속·리더 자격·폴더로 다시 검사한다 — 승인한 쌍·예산만 통과로 치고, 그 사이 바뀐 것이 있으면 보내지 않는다
      // (소속이 겹치도록 바뀌면 재검사에서 결재 이유가 사라지므로, 승인 전후의 소속·폴더를 직접 비교한다)
      const again = this.gateHelp(staffId, member, request, withApproved(this.collabPairs, collab.drafts), collab.reasons.includes('overBudget'))
      if ('error' in again) return again.error
      const isChanged =
        again.target.id !== target.id ||
        again.isLeaderToLeader !== first.isLeaderToLeader ||
        !sameScopes(again.fromScopes, fromScopes) ||
        !sameScopes(again.toScopes, toScopes) ||
        again.collab.reasons.length > 0
      if (isChanged) return t('staff.tool.help.changed', { name: target.name })
      this.rememberCollabPairs(collab.drafts)
      gate = again
    }
    const { target, isLeaderToLeader } = gate
    const myOrigins = this.origins.get(staffId) ?? []
    const opened = this.helpLedger.open(staffId, target.id, this.helpOriginsOf(staffId), isLeaderToLeader)
    // 대표 화면·팀장에게 "A → B: 요약 (도움 요청)" 한 줄 — 채팅과 활동 기록, 가벼운 알림
    const line = tk('log.help', { from: from.name, name: target.name, text: request.length > 80 ? `${request.slice(0, 80)}…` : request })
    this.log(staffId, 'delegate', line)
    this.postChat(staffId, t('log.help', { from: from.name, name: target.name, text: request.slice(0, 80) }).slice(0, CHAT_TEXT_MAX))
    const leadId = this.leadOf(staffId)
    if (leadId) {
      this.log(leadId, 'delegate', line)
      this.emit('notify', { title: t('log.helpNotify', { from: from.name, name: target.name }), body: request.slice(0, 120), staffId: leadId })
    }
    // 리더끼리 보낸 요청은 대표에게도 알린다 (프로젝트·팀 경계를 넘는 일)
    if (isLeaderToLeader) this.emit('notify', { title: t('log.helpLeaderNotify', { from: from.name, name: target.name }), body: request.slice(0, 120), staffId })
    // 자율 진행 중이던 일에서 시작된 요청은 자율로 이어 간다
    const isAuto = this.hasAutonomousOrigin(myOrigins)
    // 두 프로젝트가 같은 폴더를 쓰면 동시에 같은 파일을 고치지 않게 양쪽에 알린다 (막지는 않는다)
    const shared = gate.sharedFolder
    if (shared) {
      this.log(staffId, 'status', tk('log.sameFolderWarn', { from: from.name, name: target.name, cwd: shared }))
      this.postChat(staffId, t('log.sameFolderWarn', { from: from.name, name: target.name, cwd: shared }).slice(0, CHAT_TEXT_MAX))
    }
    this.instruct(target.id, t('staff.msg.helpRequest', { from: from.name, text: request }) + (isLeaderToLeader ? `\n${t('staff.msg.helpLeaderOptions')}` : '') + (shared ? `\n${t('staff.msg.sameFolder', { from: from.name, cwd: shared })}` : ''), { kind: 'help', fromId: staffId, reqId: opened.reqId, help: opened.help, room: this.roomOf(staffId), ...this.workScreenChat(staffId), ...this.workBrowserChat(staffId), ...(isAuto ? { isAutonomous: true } : {}) })
    this.browserLive?.yieldTurn(staffId)
    return t('staff.tool.help.done', { name: target.name }) + (shared ? ` ${t('staff.tool.help.sameFolder', { name: target.name, cwd: shared })}` : '')
  }

  /** 거절: 받은 요청을 닫고 부탁한 리더에게 "할 수 없음"을 알린다 (재위임 보류 중이던 요청도 포함) */
  private declineHelp(staffId: string, reason: string): string {
    const held = this.helpHeld.get(staffId) ?? []
    const own = this.origins.get(staffId) ?? []
    const o = [...own, ...held].find((x) => x.kind === 'help')
    if (!o || o.kind !== 'help') return t('staff.tool.decline.none')
    // 요청을 닫아도 이 턴의 남은 글·답은 요청이 온 방에 — 자리를 빼면 소속 방이나 줄 선 다른 지시의 방으로 샌다
    const rest: Origin = { kind: 'user', room: this.roomForOrigins(staffId, [o]), ...(o.isAutonomous ? { isAutonomous: true } : {}) }
    this.origins.set(staffId, own.map((x) => (x === o ? rest : x)))
    const left = held.filter((x) => x !== o)
    if (left.length) this.helpHeld.set(staffId, left)
    else this.helpHeld.delete(staffId)
    const s = this.hired.get(staffId)
    const resumeCtx = this.helpLedger.close(o.reqId)
    const why = reason.slice(0, 400)
    if (s && this.hired.has(o.fromId)) {
      this.instruct(o.fromId, t('staff.msg.helpDeclined', { name: s.name, role: s.role, text: why }), { kind: 'user', room: o.room, ...(resumeCtx ? { help: resumeCtx } : {}), ...(o.isAutonomous ? { isAutonomous: true } : {}) })
      const from = this.hired.get(o.fromId)
      this.log(staffId, 'status', tk('log.helpDeclined', { name: s.name, from: from?.name ?? '', text: why }))
      this.emit('notify', { title: t('log.helpDeclinedNotify', { name: s.name, from: from?.name ?? '' }), body: why.slice(0, 120), staffId })
    }
    return t('staff.tool.decline.done')
  }

  private teamContext(staffId: string) {
    const team = this.teamOf(staffId)
    const labs = this.labsOf(staffId)
    const lines = [t('staff.ctx.intro')]
    if (team) lines.push(t('staff.ctx.team', { name: team.name, lead: team.leadId === staffId ? t('staff.ctx.leadTeam') : '' }))
    for (const lab of labs)
      lines.push(
        t('staff.ctx.lab', {
          name: lab.name,
          lead: lab.leadId === staffId ? t('staff.ctx.leadLab') : '',
          goal: lab.goal || t('staff.ctx.goalNone'),
          cwd: lab.cwd ? t('staff.ctx.labCwd', { cwd: lab.cwd }) : '',
        }),
      )
    if (!this.hired.get(staffId)?.ownCwd) lines.push(t('staff.ctx.noCwd'))
    const askTool = askToolOf(this.hired.get(staffId)?.provider)
    lines.push(this.hasDelegates(staffId) ? t('staff.ctx.leaderGuide', { tool: askTool }) : t('staff.ctx.memberGuide'))
    // 업무 요청 목록: 일하는 중 붙은 추가·수정 요청을 완료 보고 전에 모두 체크 (49절)
    lines.push(t('staff.ctx.requestGuide'))
    // 자율 진행으로 여는 세션은 "물어보라" 대신 "묻지 말고 끝까지" (앞 안내의 묻기 부분도 이 줄이 덮는다)
    lines.push(this.isAutonomous(staffId) ? t(isFullAutonomy(this.auto.config) ? 'staff.ctx.fullAutonomyGuide' : 'staff.ctx.autonomyGuide', { tool: askTool }) : t('staff.ctx.askGuide', { tool: askTool }))
    return lines.join('\n')
  }

  /** 앱 밖 크롬의 공용 로그인 사용 중 표시 — 그 직원의 세션이 닫히면 놓은 것으로 본다 (Playwright MCP는 세션의 자식 프로세스) */
  private browserLock = createBrowserLock((id) => this.manager.isSessionOpen(id) || this.isBrowserInUse(id))
  private browserBlocked = new Set<string>()
  /** 앱 안 브라우저 (index.ts가 붙인다. 없으면 직원 도구가 예전처럼 바깥 창을 띄운다) */
  browserLive: BrowserLive | null = null
  /** 직원이 지금 일하는 중인가 */
  isStaffWorking(id: string) {
    return this.manager.isWorking(id)
  }
  private isBrowserHeld(id?: string) {
    return this.browserLive?.isUserControlling(id) ?? false
  }
  /** 대표가 쓰거나 보고 있어 공용 로그인을 넘기려고 끄면 안 되는 브라우저인가 */
  private isBrowserInUse(id: string) {
    return this.browserLive?.isInUse(id) ?? false
  }
  /**
   * 이 직원의 도구가 공용 로그인을 써도 되나. 앱이 띄우는 크롬은 여럿이 창을 나눠 쓰므로 앱 밖 크롬만 없으면 되고,
   * 앱 밖 크롬을 쓸 때만(연결 주소 없음) 폴더를 혼자 잡는다 — 같은 폴더를 크롬 둘이 열 수 없다
   */
  private takeSharedLogin(id: string): boolean {
    const live = this.browserLive
    if (!live?.canAttach()) return !live?.isSharedOpen() && this.browserLock.claim(id)
    if (!this.browserLock.isFree(id)) return false
    this.browserLock.release(id)
    return true
  }
  /** 직원·방 브라우저를 앱이 켤 때 쓸 로그인 폴더. 공용 로그인을 다른 직원이 앱 밖 크롬으로 쓰는 중이면 null (쉬는 직원 것은 닫고 켠다) */
  claimBrowserProfile(id: string): string | null {
    const room = roomOfBrowser(id)
    if (room === null ? !this.hired.has(id) : !roomExists(room, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])) throw new Error('unknown staff')
    const isShared = this.settings.sharedBrowserLogin === true
    if (isShared) {
      const holder = this.browserLock.holder()
      if (holder && holder !== id && !this.isBrowserInUse(holder) && !this.manager.isWorking(holder)) this.manager.restart(holder)
      if (!this.browserLock.isFree(id)) return null
    }
    const profile = browserProfilePath(app.getPath('userData'), room === null ? id : roomBrowserFolder(room), isShared)
    fs.mkdirSync(profile, { recursive: true })
    return profile
  }
  /** '다 했어요': 그때 보이던 브라우저 결재 한 건만 거두고 화면을 다시 보게 한다 — 대표가 그 일을 이미 했거나 화면이 바뀌었다. 이미 끝난 결재면 false */
  noteBrowserGiven(id: string, askId: string): boolean {
    if (!this.hired.get(id)?.approvals.some((a) => a.id === askId && a.toolName.startsWith(BROWSER_TOOL_PREFIX))) return false
    this.log(id, 'approval', tk('browserView.log.given'))
    return this.decide(askId, false, '', t('browserView.staff.handedBack'))
  }

  /** 방 브라우저가 닫혔다 — 직원들은 자기 브라우저로 돌아간다 */
  roomBrowserClosed(id: string) {
    for (const [chatId, browserId] of this.roomBrowserChats) if (browserId === id) this.roomBrowserChats.delete(chatId)
  }
  private dropRoomBrowser(room: string) {
    void this.browserLive?.remove(roomBrowserId(room))
  }
  private roomLabel(room: string) {
    return findRoom(room, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])?.name ?? t('chat.room.allName')
  }

  /** 공용 브라우저 락을 쥐었거나 막혀 있던 직원이면 정리하고 true (호출한 쪽이 세션을 닫는다) */
  private releaseBrowserFor(id: string) {
    const held = this.browserLock.holder() === id
    const blocked = this.browserBlocked.delete(id)
    if (held) this.browserLock.release(id)
    return held || blocked
  }

  /** 직원별 사무실 MCP 등록 (해고·종료 때 토큰을 폐기한다) */
  private officeMcp = new Map<string, LocalMcpHandle>()

  /** 세션이 닫혔거나 떠난 직원의 사무실 도구 토큰을 폐기한다 */
  private dropOfficeTools(staffId: string) {
    this.officeMcp.get(staffId)?.dispose()
    this.officeMcp.delete(staffId)
  }

  /** 직원 세션에 붙는 사무실 MCP 서버 (로컬 HTTP, 직원별 토큰) */
  private officeTools(staffId: string) {
    const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] })
    const describe = (m: db.StoredStaff) => `- ${m.name} (${m.role}): ${m.status}${this.isAwaitingTeamOf(m) ? t('staff.tool.team.awaitingTeam') : ''}${m.activity ? ` — ${m.activity}` : ''}`
    const handle = registerLocalMcp(staffId, 'office', [
        defineTool('team', t('staff.tool.team.desc'), {}, async () => {
          const team = this.teamOf(staffId)
          const parts: string[] = []
          if (team)
            parts.push(
              `${t('staff.tool.team.teamHeader', { name: team.name })}\n${this.membersOf(team.id)
                .map((m) => `${describe(m)}${team.leadId === m.id ? t('staff.tool.team.tagLead') : ''}`)
                .join('\n')}`,
            )
          for (const lab of this.labsOf(staffId)) {
            const members = lab.memberIds.map((id) => this.hired.get(id)).filter((m): m is db.StoredStaff => Boolean(m))
            const lines = members.map((m) => `${describe(m)}${lab.leadId === m.id ? t('staff.tool.team.tagLabLead') : ''}`)
            parts.push(`${t('staff.tool.team.labHeader', { name: lab.name, goal: lab.goal || t('staff.ctx.goalNone') })}\n${lines.join('\n')}`)
          }
          if (this.isLeaderStaff(staffId)) {
            const peers = this.leaderPeersOf(staffId).map((id) => this.hired.get(id)!)
            const where = (id: string) => [...[...this.teams.values()].filter((x) => x.leadId === id).map((x) => x.name), ...[...this.labs.values()].filter((x) => x.leadId === id).map((x) => x.name)].join(', ')
            if (peers.length) parts.push(`${t('staff.tool.team.peerLeaders')}\n${peers.map((m) => `${describe(m)} [${where(m.id)}]`).join('\n')}`)
          }
          return text(parts.join('\n\n') || t('staff.tool.team.none'))
        }),
        defineTool(
          'delegate',
          t('staff.tool.delegate.desc'),
          {
            member: z.string().describe(t('staff.tool.delegate.member')),
            instruction: z.string().describe(t('staff.tool.delegate.instruction')),
            interrupt: z.enum(['continue', 'replace']).optional().describe(t('staff.tool.delegate.interrupt')),
            doneWhen: z.string().optional().describe(t('staff.tool.doneWhen')),
            checkHow: z.string().optional().describe(t('staff.tool.checkHow')),
          },
          async ({ member, instruction, interrupt, doneWhen, checkHow }) => (this.noteActed(staffId), text(this.delegateFrom(staffId, member, instruction, interrupt, { doneWhen: cleanBrief(doneWhen), checkHow: cleanBrief(checkHow) }))),
        ),
        ...(this.helpTargetsOf(staffId).length > 0
          ? [
              defineTool(
                'request_help',
                t('staff.tool.help.desc'),
                { member: z.string().describe(t('staff.tool.help.member')), request: z.string().describe(t('staff.tool.help.request')) },
                async ({ member, request }) => (this.noteActed(staffId), text(await this.requestHelpFrom(staffId, member, request))),
              ),
            ]
          : []),
        ...(this.helpTargetsOf(staffId).length > 0 || this.isLeaderStaff(staffId)
          ? [
              defineTool(
                'decline_help',
                t('staff.tool.decline.desc'),
                { reason: z.string().describe(t('staff.tool.decline.reason')) },
                async ({ reason }) => text(this.declineHelp(staffId, reason)),
              ),
            ]
          : []),
        defineTool(
          'answer_owner',
          t('staff.tool.answerOwner.desc'),
          { id: z.string().describe(t('staff.tool.answerOwner.id')), text: z.string().describe(t('staff.tool.answerOwner.text')), later: z.boolean().optional().describe(t('staff.tool.answerOwner.laterArg')) },
          async ({ id, text: answer, later }) => text(this.answerAside(staffId, id, answer, later === true)),
        ),
        defineTool(
          'save_learning',
          t('staff.tool.learning.desc'),
          { title: z.string().describe(t('staff.tool.learning.title')), body: z.string().describe(t('staff.tool.learning.body')), tags: z.array(z.string()).optional().describe(t('staff.tool.learning.tags')) },
          async ({ title, body, tags }) => {
            try {
              const entry = this.saveKnowledge({ kind: 'learning', title, body, tags }, this.hired.get(staffId) ?? null)
              this.log(staffId, 'status', tk('log.learningSaved', { title: entry.title }))
              return text(t('staff.tool.learning.done'))
            } catch {
              return text(t('staff.tool.learning.invalid'))
            }
          },
        ),
        defineTool(
          'browser_auto',
          t('staff.tool.browserAuto.desc'),
          { on: z.boolean().describe(t('staff.tool.browserAuto.on')) },
          async ({ on }) => {
            // 켜기는 결재함에서 대표가 승인한 뒤에야 여기 온다 (hired.ts canUseTool · autoDecide)
            this.setBrowserAuto(staffId, on)
            return text(t(on ? 'staff.tool.browserAuto.onDone' : 'staff.tool.browserAuto.offDone'))
          },
        ),
        defineTool(
          'report_image',
          t('staff.tool.image.desc'),
          { path: z.string().describe(t('staff.tool.image.path')), caption: z.string().describe(t('staff.tool.caption')) },
          async ({ path: file, caption }) => {
            if (!fs.existsSync(file) || !mimeOf(file).startsWith('image/')) return text(t('staff.tool.image.missing'))
            const att = importFile(file)
            this.log(staffId, 'reply', caption, [att])
            this.noteCapture(staffId)
            this.postChat(staffId, caption, [att], undefined, undefined, false, this.threadMetaOf(this.threadTaskOf(staffId)))
            if (!this.taskOriginOf(staffId)) this.recordLooseGallery(staffId, (list, who, now) => ({ entry: looseImageEntry(list, att, caption, who, now), absorbed: null }))
            return text(t('staff.tool.image.done'))
          },
        ),
        defineTool(
          'report_artifact',
          t('staff.tool.artifact.desc'),
          { title: z.string().describe(t('staff.tool.artifact.title')), path: z.string().describe(t('staff.tool.artifact.path')), caption: z.string().optional().describe(t('staff.tool.caption')) },
          async ({ title, path: file, caption }) => {
            const taskId = this.taskOriginOf(staffId)
            // 앱이 붙이는 표시: 회의 결과물 내기 카드면 'meeting', 그 밖엔 대표가 시킨 일('owner') — 지침이 요청받았을 때만 올리게 한다
            const origin = taskId && this.tasks.get(taskId)?.meetingId ? 'meeting' : 'owner'
            const r = saveArtifactFile({ title, source: file, staffId, staffName: this.hired.get(staffId)?.name ?? '', taskId, origin })
            if (!r.ok) return text(t(`staff.tool.artifact.${r.reason}`))
            const att: Attachment = { id: r.ref.id, name: r.ref.name, path: r.file, mime: mimeOf(r.ref.name), size: r.ref.size, artifact: r.ref }
            const body = caption?.trim() || t('staff.tool.artifact.chat', { title: r.ref.title, version: r.ref.version })
            this.log(staffId, 'reply', body, [att])
            this.postChat(staffId, body, [att], undefined, undefined, false, this.threadMetaOf(this.threadTaskOf(staffId)))
            const card = taskId ? this.tasks.get(taskId) : undefined
            if (card) this.saveTask({ ...card, artifacts: [...(card.artifacts ?? []).filter((a) => a.id !== r.ref.id), r.ref] })
            // 카드 없이 올린 결과물은 갤러리에 바로 남긴다 (업무 카드가 가진 결과물이면 그 카드가 검토로 넘어갈 때 남는다)
            else if (![...this.tasks.values()].some((task) => task.artifacts?.some((a) => a.id === r.ref.id))) this.recordLooseGallery(staffId, (list, who, now) => looseArtifactEntry(list, r.ref, caption ?? '', who, now))
            this.bumpArtifactRefs(r.ref)
            return text(t('staff.tool.artifact.done', { version: r.ref.version }))
          },
        ),
        defineTool(
          'report_file',
          t('staff.tool.file.desc'),
          { path: z.string().describe(t('staff.tool.file.path')), caption: z.string().optional().describe(t('staff.tool.caption')) },
          async ({ path: file, caption }) => {
            const fail = (r: ReportFileFail) => text(t(`staff.tool.file.${r}`))
            const kind = docKindOf(file)
            // 그 직원의 작업 폴더 안(실제 경로 기준)의 일반 파일만 — 밖을 가리키는 심볼릭 링크도 거절
            const checked = checkReportPath(file, [this.hired.get(staffId)?.cwd ?? os.homedir()])
            if (!checked.ok) return fail(checked.reason)
            let saved: Attachment
            try {
              saved = await importFileAsync(checked.real, REPORT_FILE_MAX)
            } catch (e) {
              return fail(e instanceof Error && e.message === 'too-large' ? 'tooLarge' : 'missing')
            }
            const bad = await checkReportContent(path.basename(file), saved.path).catch(() => 'badFormat' as const)
            if (bad) {
              removeAttachment(saved.id)
              return fail(bad)
            }
            const att: Attachment = kind ? { ...saved, mime: DOC_MIME[kind] } : saved
            const body = caption?.trim() || t('staff.tool.file.chat', { name: att.name })
            this.log(staffId, 'reply', body, [att])
            this.postChat(staffId, body, [att], undefined, undefined, false, this.threadMetaOf(this.threadTaskOf(staffId)))
            // 업무에서 나온 것이면 그 카드의 결과 파일로 남긴다 (같은 이름은 최신 것만. 이전 첨부는 옛 대화·로그가 쓰니 지우지 않는다)
            const card = this.taskOriginOf(staffId) ? this.tasks.get(this.taskOriginOf(staffId)!) : undefined
            if (!card) return text(t('staff.tool.file.doneLoose'))
            this.saveTask({ ...card, resultFiles: [...(card.resultFiles ?? []).filter((f) => f.name !== att.name), att] })
            return text(t('staff.tool.file.done'))
          },
        ),
        defineTool(
          'capture_screen',
          t('staff.tool.screen.desc'),
          { caption: z.string().describe(t('staff.tool.caption')) },
          async ({ caption }) => {
            // 대표가 직원 브라우저를 직접 조작하는 동안에는 찍지 않는다 — 앱 화면에 비밀번호가 보일 수 있다
            if (this.isBrowserHeld()) return text(t('browserView.staff.noCapture'))
            const file = path.join(os.tmpdir(), `claude-office-capture-${Date.now()}.png`)
            try {
              const png = await captureScreenPng(electronCaptureDeps)
              if (!png) return text(t('staff.tool.screen.fail'))
              fs.writeFileSync(file, png)
            } catch {
              return text(t('staff.tool.screen.fail'))
            }
            const att = importFile(file)
            fs.rmSync(file, { force: true })
            this.log(staffId, 'reply', caption, [att])
            this.noteCapture(staffId)
            this.postChat(staffId, caption, [att], undefined, undefined, false, this.threadMetaOf(this.threadTaskOf(staffId)))
            if (!this.taskOriginOf(staffId)) this.recordLooseGallery(staffId, (list, who, now) => ({ entry: looseImageEntry(list, att, caption, who, now), absorbed: null }))
            return text(t('staff.tool.screen.done'))
          },
        ),
        // Claude 직원은 엔진의 AskUserQuestion을 쓴다 — 같은 도구를 두 개 주지 않는다
        ...(this.hired.get(staffId)?.provider === 'codex'
          ? [
              defineTool(
                ASK_USER_TOOL,
                t('staff.tool.ask.desc'),
                {
                  questions: z
                    .array(
                      z.object({
                        question: z.string().min(1).describe(t('staff.tool.ask.question')),
                        header: z.string().optional().describe(t('staff.tool.ask.header')),
                        options: z.array(z.object({ label: z.string().min(1).describe(t('staff.tool.ask.label')), description: z.string().optional().describe(t('staff.tool.ask.description')) })).describe(t('staff.tool.ask.options')),
                        multiSelect: z.boolean().optional().describe(t('staff.tool.ask.multi')),
                      }),
                    )
                    .min(1)
                    .max(4)
                    .describe(t('staff.tool.ask.questions')),
                },
                async (input) => text(await this.manager.ask(staffId, input)),
              ),
            ]
          : []),
        defineTool(
          'propose_plan',
          t('staff.tool.plan.desc'),
          {
            // 업무 개요를 기획서보다 먼저 받는다 — '이 방의 업무' [업무 개요]에 보인다 (대표 결정 12-05)
            summary: z.string().describe(t('staff.tool.plan.summary')),
            why: z.string().describe(t('staff.tool.plan.why')),
            decided: z.string().optional().describe(t('staff.tool.plan.decided')),
            spec: z.string().describe(t('staff.tool.plan.spec')),
            subtasks: z
              .array(
                z.object({
                  title: z.string(),
                  detail: z.string().describe(t('staff.tool.plan.detail')),
                  assignee: z.string().describe(t('staff.tool.plan.assignee')),
                  parallel: z.boolean().optional().describe(t('staff.tool.plan.parallel')),
                  skipReview: z.boolean().optional().describe(t('staff.tool.plan.skipReview')),
                  doneWhen: z.string().optional().describe(t('staff.tool.doneWhen')),
                  checkHow: z.string().optional().describe(t('staff.tool.checkHow')),
                }),
              )
              .min(1),
            size: z.string().optional().describe(t('staff.tool.plan.size')),
            task: z.string().optional().describe(t('staff.tool.plan.task', { mark: t('staff.msg.boardMark') })),
            title: z.string().optional().describe(t('staff.tool.plan.title')),
            absorbs: z.array(z.string()).optional().describe(t('staff.tool.plan.absorbs')),
          },
          async ({ summary, why, decided, spec, subtasks, size, task: taskTitle, title, absorbs }) => {
            this.noteActed(staffId)
            if (inHelpContext(this.helpOriginsOf(staffId))) return text(t('staff.tool.help.noBypass'))
            // 한 번에 여러 업무를 받았을 수 있으니 카드 제목으로 어느 업무의 기획안인지 고른다
            // 대화방 지시로 저절로 만든 카드도 그 업무의 카드다 — 기획안이 따로 카드를 또 만들지 않게
            const myTasks = cardIdsOf(this.origins.get(staffId) ?? []).flatMap((id) => this.tasks.get(id) ?? [])
            // 회의 결과로 올린 기획안을 '다시 기획'으로 돌려받았으면 리더가 아닌 진행자도 다시 올린다 (담당 후보 = 그 회의 참석자)
            const revisedMeetingPlan = myTasks.find((x) => x.meetingId && x.plan?.status === 'revise' && x.assigneeId === staffId)
            const delegates = this.delegatesOf(staffId)
            const candidates = uniqueById([...delegates, ...(revisedMeetingPlan ? this.meetingPlanPeople(revisedMeetingPlan) : [])])
            if (candidates.length === 0) return text(this.helpTargetsOf(staffId).length ? t('staff.tool.plan.useHelp') : t('staff.tool.plan.notLeader'))
            const unknown = subtasks.filter((st) => !candidates.some((m) => m.name === st.assignee)).map((st) => st.assignee)
            if (unknown.length) return text(t('staff.tool.plan.unknown', { names: unknown.join(', ') }))
            // 이번 턴에 받은 카드가 아니어도 내가 담당한 진행 중 맨 위 업무의 제목을 정확히 적었으면 그 카드 — 다른 일 하는 중에도 그 업무 계획을 고쳐 다시 올린다 (QA 12-09)
            const namedOwn = taskTitle?.trim() ? [...this.tasks.values()].find((x) => !x.parentId && !x.isPractice && x.assigneeId === staffId && x.status !== 'done' && x.title === taskTitle.trim() && !myTasks.includes(x)) : undefined
            if (namedOwn) myTasks.push(namedOwn)
            const picked = pickPlanCard(myTasks, { task: taskTitle, title })
            if ('error' in picked) return text(picked.error)
            // 리더가 아니면 돌려받은 회의 기획안 말고는 기획안을 올리지 못한다
            if (delegates.length === 0 && picked.card?.id !== revisedMeetingPlan?.id) return text(t('staff.tool.plan.notLeader'))
            let task = picked.card
            // 대화 지시로 만든 카드는 제목이 지시 요약이다 — 리드가 붙인 기획 제목으로 바꾼다
            if (task?.fromChat && title?.trim()) task = { ...task, title: title.trim().slice(0, 60) }
            if (!task) {
              const lab = this.labsOf(staffId).find((l) => l.leadId === staffId) ?? null
              task = {
                ...this.createTask({
                  title:
                    title ||
                    spec
                      .split('\n')[0]
                      .replace(/^#+\s*/, '')
                      .slice(0, 60) ||
                    '리드 업무',
                  detail: '',
                  teamId: this.teamOf(staffId)?.id ?? null,
                  labId: lab?.id ?? null,
                  isAutonomous: this.hasAutonomousOrigin(this.origins.get(staffId) ?? []),
                  // 하위 업무·취합 보고가 기획을 시킨 방으로 가게 (하위 카드는 cardRoom이 이 방을 물려받는다)
                  room: this.workRoomOf(staffId),
                  ...this.cardScreenChat(staffId),
                }),
                assigneeId: staffId,
                status: 'doing',
              }
              this.addCurrentOrigin(staffId, { kind: 'task', taskId: task.id, room: this.taskRoom(task.id) ?? this.roomOf(staffId) })
            }
            // 회의 결과 카드에 이미 들어 있는 할 일은 따로 카드가 없다 — 못 찾았다고 알리지 않는다
            const ownItems = meetingCardItems(task.detail)
            const isOwnItem = (a: string) => ownItems.some((it) => it === a.trim() || it.includes(a.trim()) || a.includes(it))
            const absorbed = matchAbsorbed((absorbs ?? []).filter((a) => !isOwnItem(a)), [...this.tasks.values()], task.id)
            // 회의 결과 카드의 기획안이면 결정 섹션을 회의 원본으로 덮어쓴다 (회의 기록이 지워졌으면 카드에 넣어 둔 섹션)
            const prevPlan = task.plan
            const revisedFrom = prevPlan?.childIds?.length && !prevPlan.quitAt && !prevPlan.isAggregating && (prevPlan.status === 'approved' || prevPlan.isRevision) ? prevPlan : undefined
            const meeting = task.meetingId ? this.meetings.find((x) => x.id === task.meetingId) : undefined
            const sections = meeting ? decisionSections(meeting) : task.meetingId ? decisionSectionsOf(task.detail) : null
            // 동시·검토 생략 표시: 앱이 받지 않는 표시는 빼고 저장한다 (저장된 값 = 실제 적용값). 같은 묶음의 같은 직원·같은 폴더는 경고만 한다
            const rawSubtasks = subtasks.map((st) => {
              const m = candidates.find((c) => c.name === st.assignee)!
              return { title: st.title, detail: st.detail, assigneeId: m.id, assigneeName: m.name, ...(st.parallel ? { isParallel: true } : {}), ...(st.skipReview ? { skipsReview: true } : {}), ...(cleanBrief(st.doneWhen) ? { doneWhen: cleanBrief(st.doneWhen) } : {}), ...(cleanBrief(st.checkHow) ? { checkHow: cleanBrief(st.checkHow) } : {}) }
            })
            // 일 크기: 어긋나도 막지 않고 리더에게만 알린다 (연습 기획은 표시를 모두 무시)
            const planSize = task.isPractice ? undefined : cleanSize(size)
            const sizeWarns = planSizeWarnings(planSize, rawSubtasks.map((st) => ({ title: st.title, role: this.hired.get(st.assigneeId ?? '')?.role ?? '' })))
            const markedSubtasks = normalizeMarks(rawSubtasks, (id) => this.hired.get(id ?? '')?.role ?? '', Boolean(task.isPractice))
            const droppedMarks = rawSubtasks.flatMap((st, i) => [
              ...(st.isParallel && !markedSubtasks[i].isParallel ? [`parallel: ${st.title}`] : []),
              ...(st.skipsReview && !markedSubtasks[i].skipsReview ? [`skipReview: ${st.title}`] : []),
            ])
            const warns = planWarnings(markedSubtasks, (id) => workFolderOf(this.hired.get(id ?? '')?.ownCwd, id ? this.labsOf(id).map((l) => l.cwd) : [], this.labsOf(staffId).find((l) => l.leadId === staffId)?.cwd))
            const markNote = [
              droppedMarks.length ? t('staff.tool.plan.ignoredMarks', { list: droppedMarks.join(', '), max: PARALLEL_GROUP_MAX }) : '',
              warns.sameStaff.length ? t('staff.tool.plan.warnSameStaff', { list: warns.sameStaff.map((i) => markedSubtasks[i].title).join(', ') }) : '',
              sizeWarns.includes('smallMany') ? t('staff.tool.plan.sizeSmallMany', { n: markedSubtasks.length }) : '',
              sizeWarns.includes('largeNoCheck') ? t('staff.tool.plan.sizeLargeNoCheck') : '',
              warns.sameFolder.length ? t('staff.tool.plan.warnSameFolder', { list: warns.sameFolder.map(([a, b]) => `${markedSubtasks[a].title} · ${markedSubtasks[b].title}`).join(', ') }) : '',
            ]
              .filter(Boolean)
              .join('\n')
            const plan: TaskPlan = {
              ...(planSize ? { size: planSize } : {}),
              spec: sections ? withDecisionSections(spec, sections) : spec,
              subtasks: markedSubtasks,
              status: 'waiting',
              feedback: '',
              isAggregating: false,
              proposedAt: Date.now(),
              absorbedIds: absorbed.ids,
              overview: planOverview({ summary, why, decided }),
              // 진행 중인 기획을 고쳐 다시 올린다 — 승인 전까지 아직 시작 안 한 단계는 멈추고(advancePlan), 진행 중 단계는 끝까지 한다 (76절)
              ...(revisedFrom ? { isRevision: true, childIds: revisedFrom.childIds, handedOffIds: revisedFrom.handedOffIds, ...(revisedFrom.isFirst ? { isFirst: true } : {}) } : {}),
            }
            // 방이 정해지지 않은 카드(방 없는 보드 카드)로 기획하면 지금 일의 방을 실어 둔다 — 하위 업무·취합 보고가 그 방으로 가게
            const workRoom = this.workRoomOf(staffId)
            const isRoomless = this.taskRoom(task.id) === undefined && workRoom !== undefined
            this.saveTask({ ...task, ...(isRoomless ? { room: workRoom } : {}), plan, status: 'doing', updatedAt: Date.now() })
            const lead = this.hired.get(staffId)!
            // 대화방에 확인 카드로: 카드(기획)의 방, 없으면(보드·직원 패널로 맡긴 일) 리드의 랩 방 → 팀 방 → 지금 방
            const leadLab = this.labsOf(staffId).find((l) => l.leadId === staffId)
            const planRoomId = this.taskRoom(task.id) ?? (leadLab ? labRoomId(leadLab.id) : this.teamOf(staffId)?.id) ?? this.roomOf(staffId)
            // 전체 방은 그대로, 방이 없는 팀·랩(연습·프로젝트)이면 지금 일의 방
            const planRoom = planRoomId === GLOBAL_ROOM ? GLOBAL_ROOM : findRoom(planRoomId, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])?.room
            this.postChat(staffId, t('staff.tool.plan.posted', { title: task.title, n: plan.subtasks.length }), undefined, undefined, planRoom, false, { plan: { taskId: task.id, proposedAt: plan.proposedAt } })
            const absorbNote = absorbs?.length
              ? `${t('staff.tool.plan.absorbFound', { n: absorbed.ids.length })}${absorbed.unmatched.length ? t('staff.tool.plan.absorbMissing', { titles: absorbed.unmatched.join(', ') }) : ''}`
              : ''
            // 자율 진행: 대표 확인 없이 바로 승인해 하위 업무를 시작한다 (결재함 "자동 처리됨"·직원 기록에 남긴다)
            if (this.isAutonomous(staffId) && this.reviewPlan(task.id, true, '', t('autonomy.via'))) {
              this.recordAuto(lead, { kind: 'plan', toolName: 'propose_plan', summary: `${task.title} (${plan.subtasks.map((st) => st.title).join(' · ')})`, category: 'other' })
              return text(`${t('staff.tool.plan.autoApproved', { n: plan.subtasks.length, note: absorbNote })}${markNote ? `\n${markNote}` : ''}`)
            }
            this.emit('notify', { title: t(revisedFrom ? 'notify.planChanged' : 'notify.planConfirm', { name: lead.name }), body: task.title, staffId })
            return text(`${t('staff.tool.plan.asked', { note: absorbNote })}${revisedFrom ? `\n${t('staff.tool.plan.revisionAsked')}` : ''}${markNote ? `\n${markNote}` : ''}`)
          },
        ),
        // 업무 요청 목록 (49절): 추가/수정 가르기 · 완료 보고 전 체크 · 이어진 말을 업무에 붙여 다시 열기 — 내가 담당한 업무만
        defineTool(
          'classify_request',
          t('staff.tool.classifyRequest.desc'),
          { requestId: z.string().describe(t('staff.tool.request.id')), kind: z.enum(['add', 'change', 'new', 'question']) },
          async ({ requestId, kind }) => (this.noteActed(staffId), text(this.classifyRequest(staffId, requestId, kind))),
        ),
        defineTool(
          'check_request',
          t('staff.tool.checkRequest.desc'),
          { requestId: z.string().describe(t('staff.tool.request.id')), state: z.enum(['done', 'skipped', 'doing']), note: z.string().optional().describe(t('staff.tool.request.note')) },
          async ({ requestId, state, note }) => (this.noteActed(staffId), text(this.checkRequest(staffId, requestId, state, note))),
        ),
        defineTool(
          'attach_to_task',
          t('staff.tool.attach.desc'),
          { taskId: z.string().describe(t('staff.tool.attach.taskId')), chatId: z.number().describe(t('staff.tool.attach.chatId')) },
          async ({ taskId, chatId }) => (this.noteActed(staffId), text(this.attachToTask(staffId, taskId, chatId))),
        ),
        defineTool(
          'add_task',
          t('staff.tool.add.desc'),
          { title: z.string(), detail: z.string().optional(), assignee: z.string().optional().describe(t('staff.tool.add.assignee')), doneWhen: z.string().optional().describe(t('staff.tool.doneWhen')), checkHow: z.string().optional().describe(t('staff.tool.checkHow')) },
          async ({ title, detail, assignee, doneWhen, checkHow }) => {
            this.noteActed(staffId)
            // 도움 요청으로 받은 일에서는 업무 카드 생성·배정으로 요청 제한을 우회하지 못한다 (카드는 부탁한 사람·팀장 몫)
            if (inHelpContext(this.helpOriginsOf(staffId))) return text(t('staff.tool.help.noBypass'))
            // 팀장·랩 리드가 아닌 팀원은 카드로 아무에게나 일을 배정하지 못한다 (동료 부탁은 request_help)
            if (mustUseHelp(this.delegatesOf(staffId).length, this.helpTargetsOf(staffId).length)) return text(t('staff.tool.add.useHelp'))
            const lab = this.labsOf(staffId).find((l) => l.leadId === staffId) ?? null
            // 자율 업무를 하다 올린 카드는 자율을 물려받는다
            // 일하던 방을 카드에 실어 둔다 — 이 카드의 보고·질문이 담당자 소속 방이 아니라 그 일이 온 방으로 간다
            const card = this.createTask({ title, detail: detail ?? '', doneWhen, checkHow, teamId: this.teamOf(staffId)?.id ?? null, labId: lab?.id ?? null, isAutonomous: this.hasAutonomousOrigin(this.origins.get(staffId) ?? []), room: this.workRoomOf(staffId), ...this.cardScreenChat(staffId) })
            // 담당자 이름은 나·내 시키기 대상만 인정한다 — 프로젝트·팀 밖 사람에게 카드로 일을 배정하는 우회를 막는다 (밖의 사람은 리더 간 협업 요청으로)
            const assignable = [this.hired.get(staffId), ...this.delegatesOf(staffId)]
            const named = assignee?.trim() ? assignable.find((s) => s?.name === assignee.trim()) : undefined
            // 담당이 없으면 내 리드에게 (리드가 올린 카드는 보드에 남겨 두고 대표·리드가 배정)
            const toId = named?.id ?? this.leadOf(staffId)
            if (!toId) return text(t('staff.tool.add.posted', { title: card.title, note: assignee ? t('staff.tool.add.postedNoMatch', { name: assignee }) : '' }))
            this.assignTask(card.id, toId)
            if (toId !== staffId && this.delegatesOf(staffId).some((m) => m.id === toId)) this.leadAssigned.set(card.id, staffId)
            return text(t('staff.tool.add.assigned', { name: this.hired.get(toId)?.name ?? '', title: card.title, note: assignee && !named ? t('staff.tool.add.sentToLead', { name: assignee }) : '' }))
          },
        ),
    ])
    this.officeMcp.set(staffId, handle)
    return handle.config
  }

  // ── 랩 ────────────────────────────────────────────────

  createLab(input: Omit<Lab, 'id' | 'refDocs' | 'isPractice' | 'endedAt'>): Lab {
    const lab: Lab = { ...input, refDocs: [], id: crypto.randomUUID(), memberIds: [...new Set([...input.memberIds, ...(input.leadId ? [input.leadId] : [])])] }
    this.saveLabObj(lab)
    const names = lab.memberIds.map((id) => this.hired.get(id)?.name).filter(Boolean)
    this.postChat('me', `🧪 ${lab.name} 프로젝트를 꾸렸어요: ${names.join(', ')}${lab.goal ? ` — 목표: ${lab.goal}` : ''}`)
    return lab
  }

  updateLab(labId: string, patch: Partial<Omit<Lab, 'id' | 'refDocs' | 'isPractice' | 'endedAt'>>) {
    const lab = this.labs.get(labId)
    if (!lab) return
    // 참고 문서는 setRefDocs로만 바꾼다
    const next = { ...lab, ...patch, refDocs: lab.refDocs }
    if (next.leadId && !next.memberIds.includes(next.leadId)) next.memberIds = [...next.memberIds, next.leadId]
    this.saveLabObj(next)
  }

  /**
   * 프로젝트 끝내기 = 보관. 줄은 남기고 endedAt을 적어 진행 중 목록(labs)에서 끝낸 목록(archivedLabs)으로 옮긴다.
   * 멤버·리더·목표는 기록으로 그대로 두지만 방·시키기·직원 labIds에서는 빠진다. 카드의 labId도 기록으로 남긴다.
   * 진행 중인 업무 카드(doing)나 절차(running·checking)가 있으면 거절한다 — 먼저 멈추거나 끝내야 한다
   */
  archiveLab(labId: string): Lab {
    const ended = this.archivedLabs.get(labId)
    if (ended) return ended
    const lab = this.labs.get(labId)
    if (!lab) throw new InvalidArgsError(t('officeMsg.labMissing'))
    const busyTasks = [...this.tasks.values()].filter((x) => x.labId === labId && x.status === 'doing').length
    const busyRuns = this.runs.filter((r) => r.scope.kind === 'lab' && r.scope.id === labId && (r.status === 'running' || r.status === 'checking')).length
    if (busyTasks + busyRuns > 0) throw new BlockedError('lab_busy', t('officeMsg.labBusy', { name: lab.name, n: busyTasks + busyRuns }))
    const next: Lab = { ...lab, endedAt: Date.now() }
    db.saveLab(next)
    this.labs.delete(labId)
    this.archivedLabs.set(labId, next)
    this.scheduleEmit()
    return next
  }

  /** 끝낸 프로젝트 다시 열기 — 그사이 퇴사한 멤버·리더는 빼고 진행 중 목록으로 되돌린다 */
  unarchiveLab(labId: string): Lab {
    const live = this.labs.get(labId)
    if (live) return live
    const lab = this.archivedLabs.get(labId)
    if (!lab) throw new InvalidArgsError(t('officeMsg.labMissing'))
    const { endedAt: _e, ...rest } = lab
    const memberIds = rest.memberIds.filter((id) => this.hired.has(id))
    const next: Lab = { ...rest, memberIds, leadId: rest.leadId && this.hired.has(rest.leadId) ? rest.leadId : null }
    this.archivedLabs.delete(labId)
    this.saveLabObj(next)
    return next
  }

  deleteLab(labId: string) {
    this.dropRoomBrowser(labRoomId(labId))
    db.deleteLabRow(labId)
    this.labs.delete(labId)
    this.archivedLabs.delete(labId)
    for (const t of this.tasks.values()) if (t.labId === labId) t.labId = null
    this.scheduleEmit()
  }

  // ── 여러 팀·프로젝트 단체방 ──────────────────────────────

  /**
   * 대표가 팀·프로젝트를 둘 이상 골라 단체방을 만든다. 방은 대화를 모으는 곳일 뿐 — 직원의 결재·허용 규칙, 시키기·협업 요청 대상은
   * 방과 상관없이 조직(팀·프로젝트) 기준 그대로다. 방 안에서 지시하는 사람도 대표뿐이다(직원 글의 @는 지시로 풀지 않는다)
   */
  createChatGroup(input: Omit<ChatGroup, 'id'>): ChatGroup {
    const picked = normalizeChatGroup(input, [...this.teams.values()], [...this.labs.values()])
    if (!picked) throw new Error(t('chat.group.needTwo'))
    const group: ChatGroup = { id: crypto.randomUUID(), color: input.color || TEAM_COLORS[this.chatGroups.size % TEAM_COLORS.length], ...picked }
    db.saveChatGroup(group)
    this.chatGroups.set(group.id, group)
    // 방을 만든 것만으로는 프로젝트 쌍을 승인하지 않는다 — 리더끼리 협업 요청의 자동 통과는 결재 카드에서 따로 승인한다
    this.scheduleEmit()
    const names = [...group.teamIds.map((id) => this.teams.get(id)?.name), ...group.labIds.map((id) => this.labs.get(id)?.name)].filter(Boolean)
    this.postChat(OFFICE_SENDER, t('chat.group.created', { name: group.name, groups: names.join(', ') }), undefined, undefined, groupRoomId(group.id))
    return group
  }

  /** 단체방을 지운다 — 방 글은 남고 전체 방에서 '없어진 방'으로 접힌다. 이 방에서 시작된 일의 보고는 소속 방으로 간다 */
  deleteChatGroup(id: string) {
    if (!this.chatGroups.delete(id)) return
    this.dropRoomBrowser(groupRoomId(id))
    db.deleteChatGroupRow(id)
    this.scheduleEmit()
  }

  private saveLabObj(lab: Lab) {
    // 빠른 대화 임시 직원은 프로젝트 멤버로 넣지 않는다
    if (lab.memberIds.some((id) => this.hired.get(id)?.isQuick)) lab = { ...lab, memberIds: lab.memberIds.filter((id) => !this.hired.get(id)?.isQuick), leadId: lab.leadId && this.hired.get(lab.leadId)?.isQuick ? null : lab.leadId }
    db.saveLab(lab)
    this.labs.set(lab.id, lab)
    this.scheduleEmit()
  }

  // ── 참고 문서 ─────────────────────────────────────────

  /** 직원·팀·랩의 참고 문서 목록을 통째로 바꾼다. 실제로 바뀌면 영향받는 직원 세션을 다시 연다(일하는 중이면 끝난 뒤) */
  setRefDocs(target: RefDocTarget, inputs: string[]): RefDocsSaveResult {
    const { docs, rejected } = sanitizeRefDocs(inputs, os.homedir())
    const prev = target.kind === 'staff' ? this.hired.get(target.id)?.refDocs : target.kind === 'team' ? this.teams.get(target.id)?.refDocs : this.labs.get(target.id)?.refDocs
    if (JSON.stringify(prev ?? []) === JSON.stringify(docs)) return { docs, rejected }
    const affected = new Set<string>()
    if (target.kind === 'staff') {
      const s = this.hired.get(target.id)
      if (!s) return { docs: [], rejected }
      s.refDocs = docs
      db.saveStaffRefDocs(s.id, docs)
      affected.add(s.id)
    } else if (target.kind === 'team') {
      const t = this.teams.get(target.id)
      if (!t) return { docs: [], rejected }
      t.refDocs = docs
      db.updateTeamRow(t)
      for (const m of this.membersOf(t.id)) affected.add(m.id)
    } else {
      const lab = this.labs.get(target.id)
      if (!lab) return { docs: [], rejected }
      this.saveLabObj({ ...lab, refDocs: docs })
      for (const id of [...lab.memberIds, ...(lab.leadId ? [lab.leadId] : [])]) affected.add(id)
    }
    for (const id of affected) this.manager.restart(id)
    this.scheduleEmit()
    return { docs, rejected }
  }

  /** 세션을 열 때 이 직원에게 닿는 참고 문서: 개인 → 팀 → 랩 순, 없는 파일은 빼고 합계 상한까지 */
  private refDocsFor(staffId: string) {
    const team = this.teamOf(staffId)
    return mergeRefDocs(
      [
        { label: '프로젝트 안내', docs: labGuideDocs(this.labsOf(staffId), Boolean(this.hired.get(staffId)?.ownCwd), isFile) },
        { label: '개인', docs: this.hired.get(staffId)?.refDocs ?? [] },
        ...(team ? [{ label: `팀 ${team.name}`, docs: team.refDocs ?? [] }] : []),
        ...this.labsOf(staffId).map((l) => ({ label: `프로젝트 ${l.name}`, docs: l.refDocs ?? [] })),
      ],
      isFile,
    )
  }

  missingFiles(paths: string[]) {
    return paths.filter((p) => !isFile(p))
  }

  // ── 외부 직원: 해고·정식 채용 ─────────────────────────

  /** 외부 Claude Code 프로세스를 끝낸다 (원래 창의 작업도 멈춘다) */
  fireExternal(staffId: string) {
    const s = this.external.find((x) => x.id === staffId)
    if (!s?.pid) return false
    try {
      process.kill(s.pid, 'SIGTERM')
    } catch {
      return false
    }
    this.postChat('me', t('officeMsg.sessionEnded', { name: s.name }))
    return true
  }

  /** 외부 세션을 사무실 직원으로 데려와 같은 대화를 이어받는다. 원래 프로세스는 먼저 끝낸다 */
  recruitExternal(staffId: string, input: { role: string; model: ModelChoice; teamId: string | null; approvalMode: ApprovalMode }) {
    const s = this.external.find((x) => x.id === staffId)
    // Codex 외부 세션은 영입할 수 없다 (Claude 세션 이어받기 기능)
    if (!s?.sessionId || s.provider === 'codex') return null
    if (s.pid) {
      try {
        process.kill(s.pid, 'SIGTERM')
      } catch {
        // 이미 끝난 프로세스
      }
    }
    const staff = this.hire({ name: s.name, role: input.role, avatar: s.avatar, model: input.model, provider: s.provider ?? 'claude', cwd: s.cwd, systemPrompt: '', approvalMode: input.approvalMode, teamId: input.teamId })
    db.saveSessionId(staff.id, s.sessionId)
    const stored = this.hired.get(staff.id)!
    stored.sessionId = s.sessionId
    this.log(staff.id, 'status', tk('log.externalHired'))
    this.scheduleEmit()
    return this.liveStaff(stored)
  }

  /** 외부 직원의 대화를 복사(포크)한 분신을 고용해 지시한다. 원래 창의 대화·프로세스는 건드리지 않는다 */
  async forkExternal(staffId: string, text: string, attachments: Attachment[] = []) {
    const s = this.external.find((x) => x.id === staffId)
    // Codex 외부 세션은 보기 전용 (분신 만들기는 Claude 세션 복사 기능)
    if (!s?.sessionId || s.provider === 'codex') return null
    const fork = await sdk.forkSession(s.sessionId, { dir: s.cwd, title: `${s.name} (사무실 분신)` })
    const clone = this.hire({ name: `${s.name}·분신`, role: '분신', avatar: s.avatar, model: 'default', cwd: s.cwd, systemPrompt: '', approvalMode: 'ask', teamId: null })
    db.saveSessionId(clone.id, fork.sessionId)
    const stored = this.hired.get(clone.id)!
    stored.sessionId = fork.sessionId
    this.log(clone.id, 'status', tk('log.cloned', { name: s.name }))
    this.instruct(clone.id, text, { kind: 'user' }, attachments)
    return this.liveStaff(stored)
  }

  // ── 업무 매뉴얼 ───────────────────────────────────────

  /** 매뉴얼을 찾을 프로젝트 폴더: 고용 직원·랩의 작업 폴더 */
  /** 2.0 새 기능 통로 재료 (고장 도우미·능력 추가·문서 받기) */
  private featureCtx(): feature.FeatureCtx {
    return {
      staff: (id) => this.hired.get(id),
      snapshot: () => this.snapshot(),
      providerStatus: () => providerStatus(),
      browserLock: this.browserLock,
      isWorking: (id) => this.manager.isWorking(id),
      retryFailed: (id) => this.retryFailed(id),
      clearFault: (id) => this.patch(id, { fault: undefined }),
      projectDirs: () => this.projectDirs(),
      builtinDir: () => (app.isPackaged ? path.join(process.resourcesPath, 'builtinSkills') : path.join(app.getAppPath(), 'src', 'main', 'builtinSkills')),
    }
  }
  faultCheck(staffId: string) {
    return feature.faultCheck(this.featureCtx(), staffId)
  }
  faultRestart(staffId: string) {
    feature.faultRestart(this.featureCtx(), staffId)
  }
  faultReleaseBrowserLock(staffId: string) {
    // 쉬는 직원은 세션을 열어 둔 채 락을 들고 있으니 먼저 세션(=크롬)을 닫는다. 일하는 중이면 닫지 않는다 (restart가 끝난 뒤로 미룸)
    if (this.browserLock.holder() === staffId && !this.manager.isWorking(staffId)) this.manager.restart(staffId)
    const ok = feature.faultReleaseBrowserLock(this.featureCtx(), staffId)
    if (ok) this.scheduleEmit()
    return ok
  }
  faultDismiss(staffId: string) {
    const s = this.hired.get(staffId)
    if (!s) return
    this.patch(staffId, { fault: undefined, ...(s.status === 'error' ? { status: 'idle' as const, activity: '' } : {}) })
  }
  faultReportDraft(staffId: string) {
    return feature.faultReportDraft(this.featureCtx(), staffId)
  }
  skillApprove(req: Parameters<typeof feature.skillApprove>[1]) {
    const r = feature.skillApprove(this.featureCtx(), req)
    this.scheduleEmit()
    return r
  }
  skillImported() {
    return feature.skillImported(this.featureCtx())
  }
  skillBuiltinList() {
    return feature.skillBuiltinList(this.featureCtx())
  }
  skillBuiltinPrepare(name: string) {
    return feature.skillBuiltinPrepare(this.featureCtx(), name)
  }
  docPreview(id: string) {
    return feature.docPreview(this.featureCtx(), id)
  }
  docSave(id: string) {
    return feature.docSave(this.featureCtx(), id)
  }

  private projectDirs() {
    return [...[...this.hired.values()].map((s) => s.cwd), ...[...this.labs.values()].flatMap((l) => (l.cwd ? [l.cwd] : []))].filter((d) => fs.existsSync(d))
  }

  listManuals(): Manual[] {
    return listManuals(this.projectDirs())
  }

  saveManual(input: ManualInput, previousPath?: string) {
    const prev = previousPath ? this.listManuals().find((x) => x.path === previousPath) : undefined
    if (previousPath && !prev) throw new InvalidArgsError(t('officeMsg.errManualNotRegistered'))
    // 휴대폰에서 프로젝트 매뉴얼은 등록된 랩 폴더(또는 고치는 매뉴얼이 이미 있는 폴더)에만 — 아무 폴더에 파일을 만들지 못하게
    if (isRemoteCall()) {
      // 전역 매뉴얼(~/.claude/skills)은 모든 프로젝트에 영향 — 만들기·고치기·프로젝트로 옮기기 모두 PC에서만
      if (!isRemoteManualScopeAllowed(input.scope, prev?.scope)) throw new InvalidArgsError(t('officeMsg.errManualGlobalPc'))
      if (input.scope === 'project') {
        const labDirs = [...this.labs.values()].flatMap((l) => (l.cwd ? [l.cwd] : []))
        if (!isRemoteManualDirAllowed(input.projectDir, labDirs, prev?.projectDir ?? null)) throw new InvalidArgsError(t('officeMsg.errManualProjectDir'))
      }
    }
    // 고치기에서 표시 이름을 안 보내면(비서 등) 기존 제목을 지키고, ''면 지운다
    // 이미 있는 매뉴얼은 내부 이름을 바꾸지 않는다 — 직원·랩·팀 연결이 이름 기준이라 끊긴다(화면도 잠금)
    if (prev) input = { ...input, name: prev.name, autoName: false, title: resolveTitle(prev.title, input.title) }
    const m = saveManual(input, previousPath)
    this.scheduleEmit()
    return m
  }

  deleteManual(file: string) {
    const m = this.listManuals().find((x) => x.path === file)
    if (!m) throw new InvalidArgsError(t('officeMsg.errManualNotRegistered'))
    // 전역 매뉴얼은 모든 프로젝트에 영향 — 휴대폰에서는 지우지 못한다
    if (isRemoteCall() && !isRemoteManualDeleteAllowed(m.scope)) throw new InvalidArgsError(t('officeMsg.errManualGlobalPc'))
    removeManual(file)
    for (const s of this.hired.values())
      if (Array.isArray(s.equipment.skills) && s.equipment.skills.includes(m.name)) this.setEquipment(s.id, { ...s.equipment, skills: s.equipment.skills.filter((n) => n !== m.name) })
    this.trainGroups(m.name, [], [])
  }

  /**
   * 지시문으로 다듬기 — 대충 쓴 글을 지시문으로 고친 안을 돌려준다 (원문은 안 바뀐다 · 고르는 건 화면).
   * 메모·새 업무 입력칸·폰 일 시키기가 같이 쓰는 통로. 누를 때만 AI를 한 번 부른다 (사용료는 비서 몫)
   */
  async refineInstruction(text: string, purpose: RefinePurpose = 'task'): Promise<RefineResult> {
    const bad = refineInputError(text)
    if (bad) throw new InvalidArgsError(bad)
    const p: RefinePurpose = purpose === 'memo' || purpose === 'chat' ? purpose : 'task'
    const key = `${p}\n${text}`
    const same = this.refining.get(key)
    if (same) return same
    const run = (async () => {
      const { system, prompt } = refinePrompt(text, p, getLang())
      const r = await askOnce({ prompt, system, tier: 'light', cwd: os.homedir(), onRateLimit: (info) => this.onRateLimit(info) })
      this.recordUsage(SECRETARY_ID, r)
      const out = parseRefined(text, r.text)
      if (!out) throw new Error('다듬지 못했어요. 원문은 그대로예요.')
      return out
    })().finally(() => this.refining.delete(key))
    this.refining.set(key, run)
    return run
  }

  // ── 말로 적으면 AI가 채우기 (저장하지 않는다 — 확인한 뒤 화면이 만든다) ──

  /** AI를 한 번 부른다 (사용료는 비서 몫). 읽지 못한 답이면 오류 */
  private async draftOnce<T>(system: string, prompt: string, parse: (text: string) => T | null): Promise<T> {
    const r = await askOnce({ prompt, system, tier: 'standard', cwd: os.homedir(), onRateLimit: (info) => this.onRateLimit(info) })
    this.recordUsage(SECRETARY_ID, r)
    const out = parse(r.text)
    if (out === null) throw new Error(t('aiTeam.badDraft'))
    return out
  }

  async draftTeam(raw: unknown): Promise<TeamDraft> {
    const input = checkTeamDraftInput(raw)
    if (!input) throw new InvalidArgsError(t('aiTeam.needRequest'))
    const staff = [...this.hired.values()].filter(countsAsStaff)
    const free = staff.filter((s) => !s.teamId).map(({ id, name, role }) => ({ id, name, role }))
    const names = staff.map((s) => s.name)
    return this.draftOnce(TEAM_DRAFT_SYSTEM, teamDraftPrompt(input, free, names), (x) => parseTeamDraft(x, free, names))
  }

  /** 프로젝트는 여러 팀 사람이 함께해도 되어 모든 직원 중에서 고른다 */
  async draftProject(raw: unknown): Promise<ProjectDraft> {
    const input = checkProjectDraftInput(raw)
    if (!input) throw new InvalidArgsError(t('aiTeam.needRequest'))
    const staff = [...this.hired.values()].filter(countsAsStaff).map(({ id, name, role }) => ({ id, name, role }))
    return this.draftOnce(PROJECT_DRAFT_SYSTEM, projectDraftPrompt(input, staff), (x) => parseProjectDraft(x, staff))
  }

  /** 한마디로 회사 차리기: 직원·첫 업무·반복할 일 */
  async draftCompany(raw: unknown): Promise<CompanyDraft> {
    const input = checkCompanyDraftInput(raw)
    if (!input) throw new InvalidArgsError(t('aiTeam.needRequest'))
    const staff = [...this.hired.values()].filter((s) => countsAsStaff(s) && !s.isPractice).map(({ id, name, role }) => ({ id, name, role }))
    return this.draftOnce(COMPANY_DRAFT_SYSTEM, companyDraftPrompt(input, staff), (x) => parseCompanyDraft(x, staff))
  }

  async draftGuide(raw: unknown): Promise<string> {
    const input = checkGuideInput(raw)
    if (!input) throw new InvalidArgsError(t('aiTeam.needRequest'))
    return this.draftOnce(GUIDE_SYSTEM, guidePrompt(input), parseGuide)
  }

  async draftStaffChange(staffId: string, rawRequest: string, isAutonomous: boolean): Promise<StaffChange> {
    const s = this.hired.get(staffId)
    if (!s || !countsAsStaff(s)) throw new InvalidArgsError(t('officeMsg.errStaffNotFoundDot'))
    const request = String(rawRequest ?? '').trim().slice(0, TEAM_REQUEST_MAX)
    if (!request) throw new InvalidArgsError(t('aiTeam.needRequest'))
    const now: StaffNow = { name: s.name, role: s.role, guide: s.systemPrompt, provider: s.provider, model: s.model, effort: s.effort ?? 'default', memory: s.memory ?? 'normal', fast: s.fast === true, isAutonomous, teamId: s.teamId }
    const status = lastProviderStatus()
    const options: StaffOptions = {
      models: s.provider === 'codex' ? ['default', ...(status?.codex.models ?? [])] : ['default', 'haiku', 'sonnet', 'opus', 'fable'],
      teams: [...this.teams.values()].filter((x) => x.kind === 'hired' && !x.isPractice).map(({ id, name }) => ({ id, name })),
      providers: (['claude', 'codex'] as const).filter((p) => p === s.provider || status?.[p].state === 'ready'),
    }
    return this.draftOnce(STAFF_CHANGE_SYSTEM, staffChangePrompt(request, now, options), (x) => parseStaffChange(x, now, options))
  }

  // ── 사무실 배치 저장·불러오기 ─────────────────────────────

  /** 지금 배치를 파일 내용으로 (저장 창은 handlers가 연다) */
  layoutExport(): { file: LayoutFile; itemCount: number } {
    const file = layoutFileOf(this.shop, this.company().level, Date.now())
    return { file, itemCount: file.items.length }
  }

  /** 파일 글을 검사해 '바꾸기 전 미리 보기'를 만든다 (저장 안 함). 종류가 다른 파일이면 InvalidArgsError */
  layoutPreview(text: string, fileName = ''): LayoutPreview {
    const file = parseLayoutFile(text)
    const level = this.company().level
    const plan = planLayout(this.shop, level, file, () => 'preview')
    const id = crypto.randomUUID()
    this.pendingLayout = { id, file }
    return {
      id,
      fileName: String(fileName).slice(0, 200),
      savedAt: file.savedAt,
      fileLevel: file.level,
      level,
      total: plan.total,
      placed: plan.placed,
      missing: plan.missing,
      blocked: plan.blocked,
      surfacesSkipped: plan.surfacesSkipped,
      isBigger: file.level > level,
      current: this.shop.grid.map((g) => ({ itemId: g.itemId, floor: g.floor, gx: g.gx, gy: g.gy, rot: g.rot })),
      next: plan.shop.grid.map((g) => ({ itemId: g.itemId, floor: g.floor, gx: g.gx, gy: g.gy, rot: g.rot })),
    }
  }

  /** 미리 본 배치로 바꾼다. 바꾸기 직전 배치는 '방금 전 배치'로 한 번 남긴다 (되돌리기) */
  layoutApply(previewId: string): LayoutApplyResult {
    const pending = this.pendingLayout
    if (!pending || pending.id !== previewId) throw new InvalidArgsError('미리 보기가 지났어요. 파일을 다시 골라 주세요.')
    const plan = planLayout(this.shop, this.company().level, pending.file, () => crypto.randomUUID())
    this.layoutBackup = backupOf(this.shop, Date.now())
    this.pendingLayout = null
    this.saveShopState(plan.shop)
    return { placed: plan.placed, total: plan.total, missing: plan.missing, blocked: plan.blocked, surfacesSkipped: plan.surfacesSkipped, canUndo: true }
  }

  /** 방금 전 배치로 되돌릴 수 있는가 (앱을 끄면 사라진다) */
  layoutUndoInfo(): { available: boolean; at: number | null } {
    return { available: this.layoutBackup !== null, at: this.layoutBackup?.at ?? null }
  }

  /** 방금 전 배치로 되돌린다. 되돌릴 게 없으면 false */
  layoutUndo(): boolean {
    const b = this.layoutBackup
    if (!b) return false
    this.layoutBackup = null
    this.saveShopState(restoreLayout(this.shop, this.company().level, b))
    return true
  }

  /** 직원에게 매뉴얼 초안을 맡긴다 — 파일은 쓰지 않고 양식에 채울 내용만 돌려준다 */
  async draftManual(staffId: string, request: string, kind: ManualKind) {
    // 직원이 없거나 staffId가 비면(직원 0명 포함) 앱이 직접 쓴다 — 사용량은 비서 몫
    const s = staffId ? this.hired.get(staffId) : undefined
    if (staffId && !s) throw new Error(t('officeMsg.errStaffNotFoundDot'))
    const hiredRoles = [...new Set([...this.hired.values()].filter(countsAsStaff).map((x) => x.role))]
    const roles = (hiredRoles.length ? hiredRoles : ['기획자', '디자이너', '개발자', '리뷰어', 'QA']).join(', ')
    const r = await askOnce({
      cwd: s ? s.cwd : os.homedir(),
      tier: 'standard',
      ...(s ? { model: s.model } : {}),
      system: `${s ? `당신은 ${s.name}(${s.role})입니다. ${s.systemPrompt}` : '당신은 회사 매뉴얼 작성 도우미입니다.'}\n회사 업무 매뉴얼(Claude Code 스킬)을 작성합니다. 바로 따라 할 수 있게 구체적으로 씁니다.\n${t('staff.language')}`,
      prompt: [
        `요청: ${request}`,
        kind === 'process'
          ? `여러 사람이 차례로 넘겨받는 "프로세스 매뉴얼"을 만드세요. 사무실 직무 목록: ${roles}. 각 단계 role은 위 직무에 들어 있는 짧은 키워드(예: "기획자", "리뷰어", "QA", "팀장")로 쓰세요. 리뷰·QA처럼 되돌려 보낼 수 있는 단계는 onRevise에 되돌아갈 단계 id를 쓰세요.`
          : '한 사람이 이 일을 어떤 순서로 하는지 적은 "개인 매뉴얼"을 만드세요.',
        '아래 JSON 하나만 출력하세요 (코드 블록 없이). title은 사람이 읽는 짧은 이름(요청과 같은 언어)입니다:',
        '{"name":"영문-소문자-하이픈","title":"표시 이름","description":"언제 쓰는지 한두 문장","body":"마크다운 본문(절차·주의점)","steps":[{"id":"s1","title":"단계 이름","role":"직무 키워드","instruction":"이 단계 담당에게 줄 지시","needsMyCheck":false,"onRevise":null,"maxLoops":2}]}',
        kind === 'personal' ? 'steps는 빈 배열로 두세요.' : '',
      ].join('\n'),
    })
    this.recordUsage(s ? staffId : SECRETARY_ID, r)
    const json = r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)
    const d = JSON.parse(json) as Record<string, unknown>
    // AI 응답에 칸이 빠지거나 문자열이 아니어도 양식이 터지지 않게 문자열로 정리한다
    const str = (v: unknown) => (typeof v === 'string' ? v : '')
    const title = str(d.title).trim()
    const steps = Array.isArray(d.steps) ? (d.steps as ProcessStep[]) : []
    return { name: str(d.name), ...(title ? { title } : {}), description: str(d.description), body: str(d.body), steps: kind === 'process' ? steps : [] }
  }

  /** 화면·채팅에 보일 매뉴얼 이름: 표시 이름이 있으면 그것, 없으면 내부 이름 */
  private manualLabel(name: string) {
    const m = this.listManuals().find((x) => x.name === name)
    return m ? manualLabel(m) : name
  }

  /** 개인 매뉴얼 교육: 이 매뉴얼을 쓸 수 있는 직원을 정한다 (기존 "전부 사용" 직원은 빼면 나머지 매뉴얼만 남긴다) */
  trainStaff(manualName: string, staffIds: string[]) {
    const all = this.listManuals()
      .filter((m) => m.kind === 'personal')
      .map((m) => m.name)
    for (const s of this.hired.values()) {
      const want = staffIds.includes(s.id)
      const cur = s.equipment.skills
      // 예전 목록에 같은 이름이 두 번 들어간 경우가 있어 늘 중복을 뺀다
      const list = [...new Set(cur === 'all' ? all : cur)]
      const has = cur === 'all' || cur.includes(manualName)
      if (want === has) continue
      const next = want ? [...new Set([...list, manualName])] : list.filter((n) => n !== manualName)
      this.setEquipment(s.id, { ...s.equipment, skills: next })
      if (want) this.postChat(s.id, t('officeMsg.manualReady', { name: this.manualLabel(manualName) }), undefined, undefined, this.homeOrGlobal(s.id))
    }
  }

  /** 프로세스 매뉴얼 교육: 이 매뉴얼로 일할 랩·팀을 정한다 */
  trainGroups(manualName: string, labIds: string[], teamIds: string[]) {
    for (const l of this.labs.values()) {
      const has = (l.manuals ?? []).includes(manualName)
      const want = labIds.includes(l.id)
      if (has !== want) this.saveLabObj({ ...l, manuals: want ? [...(l.manuals ?? []), manualName] : (l.manuals ?? []).filter((n) => n !== manualName) })
    }
    for (const t of this.teams.values()) {
      const has = (t.manuals ?? []).includes(manualName)
      const want = teamIds.includes(t.id)
      if (has === want) continue
      t.manuals = want ? [...(t.manuals ?? []), manualName] : (t.manuals ?? []).filter((n) => n !== manualName)
      db.updateTeamRow(t)
    }
    this.scheduleEmit()
  }

  // ── 프로세스 실행 ─────────────────────────────────────

  private scopeMembers(scope: ProcessRun['scope']) {
    if (scope.kind === 'lab') return (this.labs.get(scope.id)?.memberIds ?? []).map((id) => this.hired.get(id)).filter((m): m is db.StoredStaff => Boolean(m))
    return this.membersOf(scope.id)
  }

  /** 단계 역할에 맞는 직원: 직무에 역할 키워드가 들어 있는 사람 중 지금 쉬는 사람 먼저 */
  private staffForStep(run: ProcessRun, step: ProcessStep) {
    const members = this.scopeMembers(run.scope)
    const key = step.role.trim().toLowerCase()
    const matches = members.filter((m) => m.role.toLowerCase().includes(key) || m.name === step.role)
    return matches.sort((a, b) => Number(a.status !== 'idle') - Number(b.status !== 'idle'))[0]
  }

  startRun(input: { manualName: string; scope: { kind: 'lab' | 'team'; id: string }; input: string; attachments?: Attachment[]; taskId?: string | null; replyTo?: { staffId: string; logId: number } }) {
    const manual = this.listManuals().find((m) => m.name === input.manualName && m.kind === 'process')
    const scopeName = input.scope.kind === 'lab' ? this.labs.get(input.scope.id)?.name : this.teams.get(input.scope.id)?.name
    if (!manual || manual.error || manual.steps.length === 0 || !scopeName) return null
    const now = Date.now()
    // 답장하며 시작하면 입력 글 맨 앞에 원문 인용을 붙인다 (이 직원의 기록이 아니면 무시)
    const reply = input.replyTo ? this.replyFor(input.replyTo.staffId, input.replyTo.logId) : undefined
    const run: ProcessRun = {
      id: crypto.randomUUID(),
      manualName: manual.name,
      manualTitle: cleanTitle(manual.title) || manual.description.split(/[.。]/)[0] || manual.name,
      steps: manual.steps,
      scope: { ...input.scope, name: scopeName },
      input: reply ? this.withReplyContext(input.input, reply) : input.input,
      attachments: input.attachments,
      taskId: input.taskId ?? null,
      status: 'running',
      stepIndex: 0,
      currentStaffId: null,
      history: [],
      loops: {},
      pendingOutput: '',
      createdAt: now,
      updatedAt: now,
    }
    this.runs = [run, ...this.runs].slice(0, RUN_KEEP)
    if (run.taskId) {
      const t = this.tasks.get(run.taskId)
      if (t) this.saveTask({ ...t, status: 'doing', updatedAt: now })
    }
    this.postChat('me', tr('chat.runStarted', { scope: scopeName, manual: manual.name, n: manual.steps.length }))
    this.runStep(run)
    return run
  }

  private saveRunObj(run: ProcessRun) {
    run.updatedAt = Date.now()
    db.saveRun(run)
    this.scheduleEmit()
  }

  private runStep(run: ProcessRun, feedback = '') {
    const step = run.steps[run.stepIndex]
    const staff = this.staffForStep(run, step)
    if (!staff) {
      run.status = 'checking'
      run.pendingOutput = t('officeMsg.processNoStaff', { role: step.role, scope: run.scope.name })
      this.saveRunObj(run)
      return
    }
    run.status = 'running'
    run.currentStaffId = staff.id
    const projectDir = run.scope.kind === 'lab' ? this.labs.get(run.scope.id)?.cwd : null
    const recent = run.history.slice(-3).map((h) => `### ${h.staffName} (${run.steps.find((x) => x.id === h.stepId)?.title ?? h.stepId})\n${h.output.slice(0, STEP_CONTEXT_MAX)}`)
    const text = [
      `[프로세스 "${run.manualTitle || run.manualName}" · ${run.stepIndex + 1}/${run.steps.length}단계: ${step.title}]`,
      step.instruction,
      '',
      `## 일감\n${run.input || '(따로 적은 내용 없음 — 단계 지시대로 진행)'}`,
      projectDir ? `\n프로젝트 폴더: ${projectDir}` : '',
      recent.length ? `\n## 앞 단계 결과\n${recent.join('\n\n')}` : '',
      feedback ? `\n## 대표 피드백 (반영해서 다시)\n${feedback}` : '',
      step.onRevise ? '\n마지막 줄에 반드시 "판정: approve" 또는 "판정: revise"를 쓰세요. revise면 무엇을 고쳐야 하는지 위에 적으세요.' : '',
    ].join('\n')
    this.saveRunObj(run)
    this.instruct(staff.id, text, { kind: 'process', runId: run.id, stepId: step.id }, run.stepIndex === 0 ? (run.attachments ?? []) : [])
  }

  private onStepDone(runId: string, stepId: string, staff: db.StoredStaff, output: string) {
    const run = this.runs.find((r) => r.id === runId)
    if (!run || run.status !== 'running') return
    const step = run.steps[run.stepIndex]
    if (!step || step.id !== stepId) return
    const isRevise = Boolean(step.onRevise) && VERDICT_REVISE.test(output)
    run.history.push({ stepId, staffId: staff.id, staffName: staff.name, output, verdict: step.onRevise ? (isRevise ? 'revise' : 'approve') : 'done', ts: Date.now() })
    if (isRevise && step.onRevise) {
      const loops = (run.loops[step.id] ?? 0) + 1
      const back = run.steps.findIndex((x) => x.id === step.onRevise)
      if (loops <= step.maxLoops && back >= 0) {
        run.loops[step.id] = loops
        run.stepIndex = back
        this.postChat(staff.id, t('officeMsg.processBack', { step: step.title, back: run.steps[back].title, loops, max: step.maxLoops }), undefined, undefined, this.homeOrGlobal(staff.id))
        this.runStep(run, output.slice(0, STEP_CONTEXT_MAX))
        return
      }
      return this.askCheck(run, `${t('officeMsg.processLoopLimit', { max: step.maxLoops })}\n\n${output}`)
    }
    if (step.needsMyCheck && !isFullAutonomy(this.auto.config)) return this.askCheck(run, output)
    // 완전 자율이면 '내 확인' 단계도 기다리지 않고 넘긴다 (실행 중일 때 한 번만 오므로 두 번 넘기지 않는다)
    if (step.needsMyCheck) this.postChat(OFFICE_SENDER, t('autonomy.checkPassed', { name: run.manualTitle || run.manualName, step: step.title }))
    this.advanceRun(run)
  }

  private askCheck(run: ProcessRun, output: string) {
    run.status = 'checking'
    run.pendingOutput = output
    const step = run.steps[run.stepIndex]
    this.saveRunObj(run)
    this.postChat(run.currentStaffId ?? 'me', t('officeMsg.processCheck', { name: run.manualTitle || run.manualName, step: step.title }), undefined, undefined, this.homeOrGlobal(run.currentStaffId ?? 'me'))
    this.emit('notify', { title: t('notify.processConfirm', { title: step.title }), body: output.slice(0, 120), staffId: run.currentStaffId ?? '' })
  }

  private advanceRun(run: ProcessRun) {
    run.stepIndex++
    if (run.stepIndex < run.steps.length) return this.runStep(run)
    run.status = 'done'
    run.currentStaffId = null
    const last = run.history.at(-1)?.output ?? ''
    if (run.taskId) {
      const t = this.tasks.get(run.taskId)
      if (t) {
        // 턴 끝 카드와 같은 규칙 — 완전 자율이면 기획 단계 카드는 검토를 넘기고, 끝났으니 기획의 다음 단계를 잇는다
        const isAutoPassed = passesReviewAutomatically(t, isFullAutonomy(this.auto.config))
        this.saveTask({ ...t, ...(isAutoPassed && t.plan ? { plan: closedPlan(t.plan) } : {}), status: isAutoPassed ? 'done' : 'review', result: last.slice(0, CHAT_TEXT_MAX), updatedAt: Date.now() })
        if (isAutoPassed) this.postChat(OFFICE_SENDER, tr('autonomy.reviewPassed', { title: t.title }).slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(t.parentId ?? t.id))
        if (t.parentId) this.advancePlan(t.parentId)
      }
    }
    this.saveRunObj(run)
    this.postChat('me', tr('chat.runFinished', { manual: run.manualTitle || run.manualName, scope: run.scope.name }))
    this.emit('notify', { title: t('notify.processDone'), body: `${run.manualTitle || run.manualName} · ${run.scope.name}`, staffId: '' })
  }

  /** 확인을 기다리던 단계를 처리했으면 true (이미 처리됐거나 사라진 실행이면 false) */
  reviewRun(runId: string, approve: boolean, feedback: string) {
    const run = this.runs.find((r) => r.id === runId)
    if (!run || run.status !== 'checking') return false
    run.pendingOutput = ''
    if (approve) this.advanceRun(run)
    else this.runStep(run, feedback.trim())
    return true
  }

  /** 절차 단계가 실패로 끝났다: 절차를 멈추고, 이어진 업무 카드는 '실패' 표시로 할 일에 */
  private failRun(runId: string, failure: TaskFailure) {
    const run = this.runs.find((r) => r.id === runId)
    // '실패'로 남겨 두어 화면이 이유와 [다시 시도](retryRun — 실패한 단계부터)를 보인다. 치우려면 stopRun
    if (run && (run.status === 'running' || run.status === 'checking')) {
      run.status = 'failed'
      run.failReason = failure.reason
      run.currentStaffId = null
      this.saveRunObj(run)
    }
    if (run?.taskId) this.returnToTodo(run.taskId, failure)
  }

  /** 실패한 절차를 실패한 단계부터 다시 (처음부터는 startRun). 실패 상태가 아니면 그대로 */
  retryRun(runId: string) {
    const run = this.runs.find((r) => r.id === runId)
    if (!run || run.status !== 'failed' || !run.steps[run.stepIndex]) return
    // 실패 뒤 카드가 지워졌거나, 다른 직원·다른 절차가 이미 맡아 진행/검토/완료로 바뀌었으면 다시 돌리지 않는다 (한 카드를 두 사람이 하지 않게)
    const card = run.taskId ? this.tasks.get(run.taskId) : undefined
    if (run.taskId && !card) throw new InvalidArgsError(t('officeMsg.errRetryRunNoTask'))
    const taskId = run.taskId
    if (card && taskId && (card.status !== 'todo' || this.isBusyTask(taskId) || this.runs.some((r) => r.id !== run.id && r.taskId === taskId && (r.status === 'running' || r.status === 'checking'))))
      throw new InvalidArgsError(t('officeMsg.errRetryRunBusy'))
    delete run.failReason
    run.pendingOutput = ''
    if (card) this.saveTask({ ...card, status: 'doing', updatedAt: Date.now() })
    this.runStep(run)
  }

  stopRun(runId: string) {
    const run = this.runs.find((r) => r.id === runId)
    if (!run || run.status === 'done') return
    run.status = 'stopped'
    run.currentStaffId = null
    this.saveRunObj(run)
  }

  /** 절차를 멈추고, 지금 그 절차 단계를 하던 직원도 멈춘다 (이어 가지 않는 중단) */
  private haltRun(runId: string) {
    const run = this.runs.find((r) => r.id === runId)
    if (!run || run.status === 'done' || run.status === 'stopped') return
    const staffId = run.currentStaffId
    this.stopRun(runId)
    // 인터넷이 끊겨 보관 중인 단계도 푼다 (연결이 돌아와 다시 하지 않게)
    this.dropParked((o) => o.kind === 'process' && o.runId === runId)
    if (staffId && (this.origins.get(staffId) ?? []).some((o) => o.kind === 'process' && o.runId === runId)) {
      this.hardStops.add(staffId)
      void this.interrupt(staffId)
    }
  }

  // ── 장비 ──────────────────────────────────────────────

  equipmentCatalog(cwd: string) {
    return equipmentCatalog(cwd)
  }

  /** claude.ai 커넥터·인증 상태를 Claude에 물어 다시 확인한다 (실패하면 지난 확인·기록으로 둔다) */
  async refreshEquipment(cwd: string, provider?: AiProvider) {
    // Codex 설정의 MCP 서버·스킬도 같이 다시 읽는다 (Codex가 없거나 실패해도 Claude 쪽 확인은 계속)
    if (lastProviderStatus()?.codex.state === 'ready') await refreshCodexAssets(codexBinaryPath(), [cwd || os.homedir()]).catch(() => {})
    // claude.ai 커넥터는 Claude에만 있다 — GPT 직원 탭이거나 Claude가 준비되지 않았으면 Claude를 부르지 않는다 (Codex 기준으로 끝)
    const ps = lastProviderStatus()
    if (provider === 'codex' || (ps && ps.claude.state !== 'ready' && ps.codex.state === 'ready')) return equipmentCatalog(cwd)
    const status = await probeMcpStatus(cwd || os.homedir())
    if (status) {
      setMcpProbe({
        connectors: status.filter((m) => m.scope === 'claudeai' || m.source === 'claudeai').map((m) => m.name),
        needsAuth: status.filter((m) => m.status === 'needs-auth').map((m) => m.name),
      })
    }
    return { ...equipmentCatalog(cwd), ...(status ? {} : { isProbeFailed: true }) }
  }

  customMcpList() {
    return customMcpList()
  }

  saveCustomMcp(input: CustomMcpInput, prevName?: string) {
    const next = upsertCustomMcp(customMcpList(), parseCustomMcp(input, Date.now()), prevName)
    // 이름을 바꾸거나 지우면 그 이름을 지급받은 직원에게선 다음 세션부터 빠진다 (equippedMcp가 없는 이름을 건너뛴다)
    this.saveMcpList(next)
    return next
  }

  /** 서비스 키가 든 목록은 보관함을 못 쓰면 저장하지 않는다 — 쉬운 안내로 멈춘다 */
  private saveMcpList(next: CustomMcp[]) {
    try {
      saveCustomMcpList(next)
    } catch (e) {
      if (e instanceof SecretVaultError) throw new InvalidArgsError(t('service.err.vault'))
      throw e
    }
  }

  deleteCustomMcp(name: string) {
    const next = removeCustomMcp(customMcpList(), name)
    this.saveMcpList(next)
    return next
  }

  /** '어디까지 맡길까요?': 결재 방식과 도구 줄을 한꺼번에 바꾼다 */
  setTrust(staffId: string, trust: TrustId) {
    const s = this.hired.get(staffId)
    if (!s || !isTrustId(trust) || isRemoteCall()) return
    const next = applyTrust(s.equipment, trust)
    db.updateStaffRow(staffId, { approvalMode: next.approvalMode })
    s.approvalMode = next.approvalMode
    this.setEquipment(staffId, next.equipment)
    // 도구 줄이 그대로면 setEquipment가 세션을 다시 열지 않는다 — 결재 방식은 세션을 열 때 정해진다
    this.manager.restart(staffId)
    this.scheduleEmit()
  }

  setEquipment(staffId: string, equipment: Equipment) {
    const s = this.hired.get(staffId)
    if (!s) return
    // 칸이 빠진 값(비서·휴대폰·옛 호출)이 와도 지금 값으로 채운다 — disallowedTools가 비면 다음 지시가 'filter' 오류로 멈췄다
    const given = Object.fromEntries(Object.entries(equipment ?? {}).filter(([, v]) => v !== undefined && v !== null)) as Partial<Equipment>
    equipment = { ...DEFAULT_EQUIPMENT, ...s.equipment, ...given }
    for (const k of ['mcpServers', 'allowedTools', 'disallowedTools'] as const) if (!Array.isArray(equipment[k])) equipment[k] = s.equipment[k] ?? []
    if (equipment.skills !== 'all' && !Array.isArray(equipment.skills)) equipment.skills = s.equipment.skills ?? 'all'
    // 휴대폰이 보낸 값은 Bash 허용을 걸러 내고 "위험 명령 금지"를 못 빼게 한다 (PC 쪽 방어 — 가져온 장비와 같은 규칙)
    if (isRemoteCall()) {
      // 브라우저 자동 허용은 PC에서만 바꾼다
      equipment = { ...remoteSafeEquipment(s.equipment, equipment), browserAuto: s.equipment.browserAuto }
      this.notifyRemoteChange('notify.remoteEquipment', { name: s.name })
    }
    // 브라우저 자동 허용만 바꿨으면 하던 일을 끊지 않는다 (세션 설정과 상관없는 값)
    const prev = s.equipment
    const isOnlyBrowserAuto = [...new Set([...Object.keys(equipment), ...Object.keys(prev)])].every((k) => k === 'browserAuto' || JSON.stringify(equipment[k as keyof Equipment]) === JSON.stringify(prev[k as keyof Equipment]))
    if (isOnlyBrowserAuto) return this.setBrowserAuto(staffId, equipment.browserAuto === true)
    if ((equipment.browserAuto === true) !== (s.equipment.browserAuto === true)) this.log(staffId, 'approval', tk(equipment.browserAuto ? 'log.browserAutoOn' : 'log.browserAutoOff', {}))
    s.equipment = equipment
    db.saveEquipment(staffId, equipment)
    this.manager.restart(staffId)
    this.commands.delete(staffId) // 지급한 스킬이 바뀌면 목록도 바뀐다 — 다음에 세션을 열거나 /를 칠 때 다시 받는다
    this.log(
      staffId,
      'status',
      `장비를 바꿨습니다: MCP ${equipment.mcpServers.length}개 · 스킬 ${equipment.skills === 'all' ? '전부' : `${equipment.skills.length}개`}${equipment.monthlyBudgetUsd ? ` · 월 예산 $${equipment.monthlyBudgetUsd}` : ''}`,
    )
    this.scheduleEmit()
  }

  /** 휴대폰에서 장비·자동결재·자율 진행·규칙이 바뀌면 PC에 알린다 (원격 호출 안에서만) */
  private notifyRemoteChange(bodyKey: 'notify.remoteEquipment' | 'notify.remoteAuto' | 'notify.remoteAutonomy' | 'notify.remoteRule', vars: Record<string, string> = {}) {
    if (!isRemoteCall()) return
    this.emit('notify', { title: t('notify.remoteChange'), body: t(bodyKey, vars), staffId: '' })
  }

  // ── 작업 결과 검토 ────────────────────────────────────

  private cwdOf(staffId: string) {
    const s = this.hired.get(staffId) ?? this.external.find((x) => x.id === staffId)
    return s && fs.existsSync(s.cwd) ? s.cwd : null
  }

  /** 상태 보드 '재검토 필요': 검토 커밋이 있는 카드만 담당 직원 작업 폴더의 HEAD와 비교 (폴더마다 git 한 번, 이 응답 안에서만) */
  async taskReReviews() {
    const heads = new Map<string, Promise<string | null>>()
    const out: Record<string, ReReview> = {}
    await Promise.all(
      [...this.tasks.values()]
        .filter((tk) => tk.work?.reviewCommit)
        .map(async (tk) => {
          out[tk.id] = (await snapshotFor(tk.work!, tk.assigneeId ? this.cwdOf(tk.assigneeId) : null, heads)).reReview
        }),
    )
    return out
  }

  async workChanges(staffId: string) {
    const cwd = this.cwdOf(staffId)
    return cwd ? workChanges(cwd) : { cwd: '', isGit: false, branch: '', files: [], diff: '', hasGh: false, ahead: 0 }
  }

  // 작업 전 되돌리기: 직원별로 "일을 시작한 시점의 폴더 상태"(git 트리)와 직접 고친 파일을 기억한다 (office.db에 저장해 앱을 다시 켜도 남는다)
  private workBases = new Map<string, { cwd: string; root: string; tree: string; at: number; state?: { head: string; branch: string; snap: string }; taskIds?: string[] }>()
  private workBaseCheck: Promise<void> = Promise.resolve()
  /** 앱을 다시 켜는 사이 폴더가 바뀌어 기록을 버린 직원 */
  private staleWork = new Set<string>()
  private async persistWork(staffId: string) {
    const base = this.workBases.get(staffId)
    if (!base) return db.removeWorkBase(staffId)
    const touched = [...(this.touchedFiles.get(staffId) ?? [])]
    const state = (await folderState(base.cwd)) ?? undefined
    // 기다리는 사이 기록이 지워졌으면 되살리지 않는다
    if (this.workBases.get(staffId) === base) db.saveWorkBase(staffId, { ...base, state }, touched)
  }
  private touchedFiles = new Map<string, Set<string>>()

  /** 손이 빈 직원이 새 일을 받을 때 호출. 이전 일의 변경이 아직 남아 있으면 그 시점을 그대로 둔다 (그래야 한꺼번에 되돌릴 수 있다) */
  private async recordWorkStart(staffId: string) {
    const cwd = this.cwdOf(staffId)
    if (!cwd) return
    try {
      const prev = this.workBases.get(staffId)
      const now = await snapshotTree(cwd)
      const root = await repoRoot(cwd)
      if (!now || !root) return
      if (prev && prev.cwd === cwd && (await treeDiff(root, prev.tree, now)).length > 0) return
      this.workBases.set(staffId, { cwd, root, tree: now, at: Date.now() })
      this.touchedFiles.delete(staffId)
      await this.persistWork(staffId)
      this.staleWork.delete(staffId)
    } catch {
      // 기록하지 못하면 되돌리기만 쓸 수 없다
    }
  }

  private recordTouched(staffId: string, file: string) {
    const base = this.workBases.get(staffId)
    const cwd = base?.root
    if (!cwd) return
    const rel = path.relative(cwd, path.resolve(cwd, file))
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return
    const set = this.touchedFiles.get(staffId) ?? new Set<string>()
    set.add(rel.split(path.sep).join('/'))
    this.touchedFiles.set(staffId, set)
    // 파일을 고친 지금 일(업무 카드)을 남긴다 — 되돌리기 창이 '어떤 일의 변경'인지 보여 줄 근거
    const taskId = this.currentTaskCardOf(staffId)
    if (taskId && !base.taskIds?.includes(taskId)) base.taskIds = [...(base.taskIds ?? []), taskId]
    void this.persistWork(staffId)
  }

  /** 지금 도는 턴의 업무 카드 (보드 카드 또는 대화 지시로 만든 카드) */
  private currentTaskCardOf(staffId: string): string | null {
    for (const o of this.currentOrigins(staffId)) {
      const id = o.kind === 'task' ? o.taskId : o.cardId
      if (id) return id
    }
    return null
  }

  /** 되돌릴 파일과 건드리지 않을 파일. 같은 폴더를 쓰는 다른 직원이 있으면 이 직원이 직접 고친 파일만, 다른 직원도 고친 파일은 제외 */
  private async revertPlan(staffId: string) {
    await this.workBaseCheck
    const none = { available: false, stale: this.staleWork.has(staffId), startedAt: 0, files: [] as ChangeFile[], skipped: [] as string[], base: '', cwd: '', root: '', taskIds: [] as string[] }
    const base = this.workBases.get(staffId)
    if (!base || !fs.existsSync(base.cwd)) return none
    const now = await snapshotTree(base.cwd)
    if (!now) return none
    const diff = await treeDiff(base.root, base.tree, now)
    const mine = this.touchedFiles.get(staffId) ?? new Set<string>()
    const others = [...this.workBases.entries()].filter(([id, b]) => id !== staffId && b.root === base.root)
    const sharesFolder = others.length > 0 || [...this.hired.values(), ...this.external].some((s) => s.id !== staffId && s.cwd.startsWith(base.root))
    const othersTouched = new Set(others.flatMap(([id]) => [...(this.touchedFiles.get(id) ?? [])]))
    const files: ChangeFile[] = []
    const skipped: string[] = []
    for (const f of diff) {
      if (!sharesFolder) files.push(f)
      else if (mine.has(f.path) && !othersTouched.has(f.path)) files.push(f)
      else skipped.push(f.path)
    }
    return { available: true, stale: false, startedAt: base.at, files, skipped, base: base.tree, cwd: base.cwd, root: base.root, taskIds: base.taskIds ?? [] }
  }

  async workRevertInfo(staffId: string): Promise<WorkRevertInfo> {
    const { available, stale, startedAt, files, skipped, cwd, taskIds } = await this.revertPlan(staffId)
    // cwd: 실제로 되돌릴 폴더(작업을 시작한 곳) — 그 뒤 일하는 곳을 바꿨어도 창에 이 폴더를 보여 준다
    return { available, stale, startedAt, files, skipped, ...(available ? { cwd, taskIds, summary: summarizeChanges(files, 'revert') } : {}) }
  }

  async revertWork(staffId: string) {
    const st = this.hired.get(staffId)
    if (st && (st.status === 'working' || st.status === 'waiting' || st.status === 'netWait')) return { ok: false, output: t('review.revert.busy'), restored: 0 }
    const plan = await this.revertPlan(staffId)
    if (!plan.available) return { ok: false, output: t('review.revert.unavailable'), restored: 0 }
    if (plan.files.length === 0) return { ok: true, output: t('review.revert.nothing'), restored: 0 }
    const r = await restoreFiles(plan.root, plan.base, plan.files.map((f) => f.path))
    // 남은 변경(건드리지 않은 파일)은 다음 일의 출발점이 되도록 기준을 새로 잡는다
    const fresh = await snapshotTree(plan.cwd)
    if (fresh && r.failed.length === 0) this.workBases.set(staffId, { cwd: plan.cwd, root: plan.root, tree: fresh, at: Date.now() })
    this.touchedFiles.delete(staffId)
    await this.persistWork(staffId)
    if (this.hired.has(staffId)) this.log(staffId, 'status', t('review.revert.log', { n: r.restored }))
    return { ok: r.failed.length === 0, output: r.failed.length ? t('review.revert.partial', { n: r.restored, failed: r.failed.join(', ') }) : t('review.revert.done', { n: r.restored }), restored: r.restored }
  }

  async suggestCommitMessage(staffId: string) {
    const s = this.hired.get(staffId)
    const changes = await this.workChanges(staffId)
    if (!s || !changes.diff.trim()) return ''
    const r = await askOnce({
      cwd: s.cwd,
      tier: 'light',
      system: '커밋 메시지 작성자입니다. 첫 줄은 50자 안의 요약, 빈 줄 뒤에 필요하면 "- " 글머리표로 2~4줄. 메시지 본문만 출력합니다.',
      prompt: `다음 변경의 커밋 메시지를 한국어로 써 주세요.\n\n${changes.diff.slice(0, 30_000)}`,
    })
    this.recordUsage(staffId, r)
    return r.text.replace(/^```\w*\n?|```$/g, '').trim()
  }

  async commitChanges(staffId: string, message: string) {
    const cwd = this.cwdOf(staffId)
    if (!cwd) return { ok: false, output: t('officeMsg.noWorkDir') }
    const r = await commitAll(cwd, message)
    if (r.ok) {
      this.workBases.delete(staffId)
      this.touchedFiles.delete(staffId)
      void this.persistWork(staffId)
    }
    if (r.ok && this.hired.has(staffId)) {
      this.log(staffId, 'commit', tk('log.commit', { text: message.split('\n')[0] }))
      this.postChat(staffId, `✅ 커밋을 결재받았어요: ${message.split('\n')[0]}`)
    }
    return r
  }

  async pushAndCreatePr(staffId: string, title: string, body: string) {
    const cwd = this.cwdOf(staffId)
    if (!cwd) return { ok: false, output: t('officeMsg.noWorkDir') }
    const r = await pushAndPr(cwd, title, body)
    if (r.ok && this.hired.has(staffId)) {
      this.log(staffId, 'commit', tk('log.pr', { text: title }))
      this.postChat(staffId, t('officeMsg.prOpened', { title }))
    }
    return r
  }

  // ── 회사 자금·상점 ────────────────────────────────────

  /** 잔액 = 토큰 수당 + 보너스·보상 − 구매 */
  private funds() {
    return Math.round(db.tokenTotal() * WON_PER_TOKEN + db.ledgerSum())
  }

  ledger(): LedgerRow[] {
    const wages: LedgerRow[] = db
      .tokensByDay(LEDGER_DAYS)
      .map((d) => ({ ts: d.ts, amount: d.t * WON_PER_TOKEN, kind: 'wage', label: `업무 수당 · ${d.day} (토큰 ${Math.round(d.t / 1000).toLocaleString('ko-KR')}K)` }))
    return [...wages, ...db.ledgerEntries(LEDGER_MAX)].sort((a, b) => b.ts - a.ts)
  }

  private saveShopState(next: ShopState) {
    this.shop = next
    db.saveShop(next)
    this.scheduleEmit()
  }

  // ── 3D 사무실 꾸미기 ──

  private saveOffice3dDoc(next: Office3dDoc) {
    this.office3d = next
    db.saveOffice3d(next)
    this.scheduleEmit()
  }

  /** 꾸민 결과를 통째로 저장한다. 방·땅 값은 바뀐 만큼만 치르거나 돌려준다 (되돌리기도 같은 길) */
  saveOffice3d(input: Office3dDoc) {
    const next = checkDoc(input, this.office3d, this.shop)
    if (!next || !arePassesOk(next)) return { ok: false, message: t('d3.save.fail') }
    const cost = docCost(next) - docCost(this.office3d)
    const funds = this.funds()
    if (cost > 0 && funds < cost) return { ok: false, message: t('officeMsg.shopShort', { amount: coinLabel(cost - funds) }) }
    if (cost) db.addLedger(-cost, cost > 0 ? 'purchase' : 'refund', cost > 0 ? BUILD_LABEL : UNBUILD_LABEL)
    this.saveOffice3dDoc(withDocWorks(this.office3d, next, Date.now()))
    return { ok: true, message: '' }
  }

  /** 3D 사무실 평판과 축하할 날인지 — 화면이 받은 것과 같은 자료로 셈한다 */
  private office3dState(now: Date) {
    const { company, staff: all, teams, meetings, tasks } = this.snapshot()
    const staff = all.filter((s) => !s.isQuick)
    const level = shownLevel(company.level, this.office3d, now.getTime())
    const plan = planOffice(level, buildFloors(level, staff, teams, meetings.filter(isMeetingLive)))
    const { tier } = fameOf(applyDoc(plan, this.office3d).plan, this.office3d, wantOf)
    return { tier, level, isParty: isPartyDay(tasks, staff.reduce((n, s) => n + (s.todayDone || 0), 0), now) }
  }

  /** 3D 사무실의 손님 선물(하루 손님 수만큼)과 깜짝 사건 보상(하루 한 번씩) */
  office3dGift(kind: Gift3d = 'gift'): GiftResult {
    if (!isGift3d(kind)) return { ok: false, message: t('d3.gift.done') }
    const wisher = wisherOf(kind)
    if (wisher !== null) return this.grantWish(wisher)
    const goal = goalOf(kind)
    if (goal !== null) return this.grantGoal(goal)
    return this.takeDayGift(kind as DayGift3d)
  }
  private takeDayGift(kind: DayGift3d): GiftResult {
    const now = new Date()
    const day = todayKey(now)
    const { tier, isParty } = this.office3dState(now)
    const doc = this.office3d
    const isOpen = kind === 'gift' ? giftsLeft(doc, tier, day) > 0 : !hasGot(doc, kind, day) && eventsOf({ day, tier, founded: doc.founded, isParty }).includes(kind)
    if (!isOpen) return { ok: false, message: t('d3.gift.done') }
    const coins = rewardOf(kind, { day, tier, founded: doc.founded })
    const nth = kind === 'gift' && doc.today?.day === day ? doc.today.got.filter((k) => k === 'gift').length : 0
    db.addLedger(coins, 'bonus', kind === 'gift' ? GIFT_LABEL : EVENT_LABEL[kind], `${kind}3d:${day}${nth ? `:${nth}` : ''}`)
    const drop = extra3d(dropOf(kind, day, nth, doc.owned) ?? '')
    const next = withGot(doc, kind, day)
    this.saveOffice3dDoc(drop ? { ...next, owned: { ...next.owned, [drop.id]: (next.owned[drop.id] ?? 0) + 1 } } : next)
    return { ok: true, message: t(`d3.got.${kind}`, { reward: coinLabel(coins), name: kind === 'season' ? t(`d3.season.${seasonOf(day)!}`) : '' }), ...(drop ? { itemId: drop.id } : {}) }
  }

  /** 이룬 도전 과제의 보상 */
  private grantGoal(id: string): GiftResult {
    const goal = goal3d(id)
    if (!goal) return { ok: false, message: t('d3.goal.notYet') }
    const { staff, tasks, meetings } = this.snapshot()
    const { tier, level } = this.office3dState(new Date())
    const doc = this.office3d
    const counts = goalCounts(doc, { pals: bondsOf(staff.filter((s) => !s.isQuick).map((s) => s.id), tasks, meetings).length, town: townOf({ level, tier, land: doc.land }).stage })
    if (!canClaim(doc, goal, counts)) return { ok: false, message: t('d3.goal.notYet') }
    db.addLedger(goal.coins, 'bonus', GOAL_LABEL, `goal3d:${id}`)
    const { doc: next, itemId } = withGoalDone(doc, id)
    this.saveOffice3dDoc(next)
    return { ok: true, message: t('d3.got.goal', { reward: coinLabel(goal.coins) }), ...(itemId ? { itemId } : {}) }
  }

  // ── 목표로 시작한 프로젝트 ──

  markStart(labId: string, start: Start3d) {
    this.saveOffice3dDoc({ ...this.office3d, starts: { ...this.office3d.starts, [labId]: start } })
  }
  /** 할 일을 더하거나 뺀다. 이미 시작한 할 일은 빼지 않는다 */
  editGoalStep(labId: string, edit: StepEdit) {
    const start = this.office3d.starts?.[labId]
    const lab = this.labs.get(labId)
    if (!start || !lab) return { ok: false, message: t('officeMsg.labMissing') }
    const live = start.steps.filter((id) => this.tasks.has(id))
    if ('remove' in edit) {
      const task = this.tasks.get(edit.remove)
      if (!live.includes(edit.remove) || task?.status !== 'todo') return { ok: false, message: t('d3.start.busy') }
      this.markStart(labId, { ...start, steps: live.filter((id) => id !== edit.remove) })
      this.deleteTask(edit.remove)
      return { ok: true, message: '' }
    }
    const title = cleanStep(edit.add)
    if (!title || live.length >= STEP_MAX) return { ok: false, message: t('d3.start.full', { n: STEP_MAX }) }
    const task = this.createTask({ title, detail: t('d3.start.freeDetail', { goal: lab.goal || lab.name, step: title }), teamId: null, labId, assigneeId: lab.leadId })
    this.markStart(labId, { ...start, steps: [...live, task.id] })
    return { ok: true, message: '' }
  }
  /** 할 일을 끝낼 때마다 보상을 한 번씩 준다 */
  private payGoals() {
    const paid = payStarts(this.office3d.starts, this.tasks)
    if (!paid) return
    for (const p of paid.pays) db.addLedger(p.coins, 'bonus', p.taskId ? START_STEP_LABEL : START_DONE_LABEL, `start3d:${p.labId}:${p.taskId ?? 'done'}`)
    this.saveOffice3dDoc({ ...this.office3d, starts: paid.starts })
  }

  // ── 직원의 소원 ──

  /** 지금 꾸민 모습에서 소원이 이뤄졌는지 보는 함수 */
  private wishCheck() {
    const staff = [...this.hired.values()].filter((s) => !s.isQuick)
    const level = shownLevel(this.company().level, this.office3d, Date.now())
    const { plan } = applyDoc(planOffice(level, buildFloors(level, staff, [...this.teams.values()], this.meetings.filter(isMeetingLive))), this.office3d)
    return (wish: Wish3d) => isWishMet(wish, plan, this.office3d, this.shop.gear)
  }
  /** 날이 바뀌거나 직원이 바뀌면 소원을 다시 채운다 */
  private wishKey = ''
  private freshenWishes() {
    const ids = [...this.hired.values()].filter((s) => countsAsStaff(s) && !s.isPractice).map((s) => s.id)
    const day = todayKey(new Date())
    const key = `${day}:${ids.join()}`
    if (key === this.wishKey) return
    this.wishKey = key
    const next = fillWishes(this.office3d, ids, day, this.wishCheck())
    if (next === this.office3d) return
    this.office3d = next
    db.saveOffice3d(next)
  }
  private grantWish(staffId: string) {
    const wish = this.office3d.wishes?.open.find((w) => w.id === staffId)
    const name = this.hired.get(staffId)?.name
    if (!wish || !name || !this.wishCheck()(wish)) return { ok: false, message: t('d3.wish.notYet') }
    db.addLedger(WISH_COINS, 'bonus', WISH_LABEL, `wish3d:${staffId}:${wish.kind}`)
    this.saveOffice3dDoc(withWishDone(this.office3d, staffId))
    return { ok: true, message: t('d3.got.wish', { name, reward: coinLabel(WISH_COINS) }) }
  }

  /** 회사를 연 날: 남아 있는 가장 오래된 기록 */
  private markFounded() {
    if (this.office3d.founded) return
    const first = Math.min(db.firstLogTs() ?? Infinity, ...[...this.hired.values()].map((s) => s.hiredAt), Date.now())
    this.office3d = { ...this.office3d, founded: todayKey(new Date(first)) }
    db.saveOffice3d(this.office3d)
  }

  /** 이달에 일을 가장 많이 끝낸 직원. 끝낸 일이 늘 때만 다시 센다 */
  private bestCache: { key: string; top: Pick<Office3dDoc, 'best' | 'runners'> } = { key: '', top: {} }
  private office3dBest(): Pick<Office3dDoc, 'best' | 'runners'> {
    const now = new Date()
    const staff = [...this.hired.values()].filter((s) => !s.isQuick)
    const key = `${todayKey(now)}:${staff.map((s) => s.id).join()}:${db.lastResultId()}`
    if (key === this.bestCache.key) return this.bestCache.top
    const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
    const [best, ...rest] = staff
      .map((s) => ({ staffId: s.id, n: db.resultCountBetween(s.id, from, now.getTime() + 1) }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n)
    this.bestCache = { key, top: best ? { best, ...(rest.length ? { runners: rest.slice(0, 2) } : {}) } : {} }
    return this.bestCache.top
  }

  // ── 조언과 주간 신문 ──

  private papers: Paper3d[] | null = null
  office3dPapers(): Paper3d[] {
    return (this.papers ??= db.loadPapers3d())
  }
  private savePapers(papers: Paper3d[]) {
    this.papers = papers
    db.savePapers3d(papers)
  }
  /** 날이 바뀌거나 회사가 크면 나올 신문이 있는지 본다. 갓 시작한 회사는 일을 세 번 끝낸 뒤부터 */
  private paperKey = ''
  private printPapers() {
    const now = Date.now()
    const level = shownLevel(this.company().level, this.office3d, now)
    const tasks = [...this.tasks.values()]
    const isNew = isNewCompany(tasks, level)
    const key = `${todayKey(new Date(now))}:${level}:${isNew}`
    if (key === this.paperKey) return
    this.paperKey = key
    if (isNew) return
    const since = mondayOf(mondayOf(now) - 1)
    const labs = [...this.labs.values(), ...this.archivedLabs.values()]
    const done = pressRun(
      { doc: this.office3d, level, staff: [...this.hired.values()].filter((s) => countsAsStaff(s)), tasks, meetings: this.meetings, labs, sites: sitesOf(labs, tasks, this.office3d), bought: db.boughtSince(since), answers: db.answersSince(since) },
      this.office3d.news,
      this.office3dPapers(),
      now,
    )
    if (!done) return
    this.savePapers(done.papers)
    const had = new Set(this.office3d.news?.unread)
    const fresh = done.news.unread.filter((id) => !had.has(id))
    // officeLife가 곧 글을 쓰고 finishPaper로 알린다
    const canWrite = fresh.length > 0 && this.settings.isStaffTalkOn && this.settings.isOnboarded
    this.office3d = { ...this.office3d, news: canWrite ? { ...done.news, writing: [...(done.news.writing ?? []), ...fresh] } : done.news }
    db.saveOffice3d(this.office3d)
  }
  /** AI가 글을 다 썼거나(text) 못 썼다(null). 이제 나왔다고 알린다 */
  finishPaper(id: string, text: PaperText | null) {
    const { news } = this.office3d
    if (text) this.savePapers(this.office3dPapers().map((p) => (p.id === id ? { ...p, ai: text } : p)))
    if (!news || (!text && !news.writing?.includes(id))) return
    const { writing, ...rest } = news
    const left = writing?.filter((x) => x !== id) ?? []
    this.saveOffice3dDoc({ ...this.office3d, news: { ...rest, ...(left.length ? { writing: left } : {}), ...(text ? { written: id } : {}) } })
  }
  /** 신문을 펴 봤거나, 화면이 센 놀이 기구 이용을 더하거나, 화보 사진을 붙인다 */
  editOffice3dNews(edit: NewsEdit): GiftResult {
    const { news } = this.office3d
    const fail = { ok: false, message: t('d3.save.fail') }
    if (!news || typeof edit !== 'object' || edit === null) return fail
    if ('spots' in edit) {
      if (typeof edit.spots !== 'object' || edit.spots === null) return fail
      this.saveOffice3dDoc({ ...this.office3d, news: addSpots(news, edit.spots) })
      return { ok: true, message: '' }
    }
    if ('photo' in edit) {
      const paper = this.office3dPapers().find((p) => p.id === edit.photo?.id)
      if (!paper || paper.image || !isPhotoImage(edit.photo.image)) return fail
      this.savePapers(this.office3dPapers().map((p) => (p === paper ? { ...p, image: edit.photo.image } : p)))
      return { ok: true, message: '' }
    }
    const paper = this.office3dPapers().find((p) => p.id === edit.read)
    if (!paper) return fail
    const kinds = paper.kind === 'card' || news.kinds.includes(paper.kind) ? news.kinds : [...news.kinds, paper.kind]
    const isStand = !news.hasStand && hasAllKinds(kinds)
    if (kinds === news.kinds && !isStand && !news.unread.includes(paper.id)) return { ok: true, message: '' }
    const { owned } = this.office3d
    this.saveOffice3dDoc({ ...this.office3d, news: { ...news, unread: news.unread.filter((id) => id !== paper.id), kinds, ...(isStand ? { hasStand: true } : {}) }, ...(isStand ? { owned: { ...owned, [STAND_ITEM]: (owned[STAND_ITEM] ?? 0) + 1 } } : {}) })
    return { ok: true, message: isStand ? t('d3.paper.stand') : '', ...(isStand ? { itemId: STAND_ITEM } : {}) }
  }

  // ── 3D 사무실 앨범 ──

  office3dAlbum(): Photo3d[] {
    return db.loadAlbum3d()
  }
  /** 사진 한 장을 남긴다. image가 null이면 지운다. 같은 순간은 처음 것만 남는다 */
  saveOffice3dPhoto(key: string, image: string | null) {
    if (!isPhotoKey(key) || (image !== null && !isPhotoImage(image))) return { ok: false, message: t('d3.album.fail') }
    const album = db.loadAlbum3d()
    if (image === null) db.saveAlbum3d(album.filter((p) => p.key !== key))
    // 가득 차면 가장 오래된 것부터 비운다
    else if (!album.some((p) => p.key === key)) db.saveAlbum3d([...album, { key, ts: Date.now(), image }].slice(-ALBUM_MAX))
    return { ok: true, message: '' }
  }

  /** 3D에서만 파는 물건 사기 */
  private buyExtra3d(item: Extra3d) {
    const level = this.company().level
    if (level < item.minLevel) return { ok: false, message: t('officeMsg.shopMinLevel', { level: item.minLevel }) }
    if (item.minTier && this.office3dState(new Date()).tier < item.minTier) return { ok: false, message: t('d3.lock.tier', { name: t(`d3.tier.${item.minTier as 1 | 2 | 3 | 4}`) }) }
    const funds = this.funds()
    if (funds < item.price) return { ok: false, message: t('officeMsg.shopShort', { amount: coinLabel(item.price - funds) }) }
    const name = extraName(item)
    db.addLedger(-item.price, 'purchase', `구매: ${name}`)
    this.saveOffice3dDoc({ ...this.office3d, owned: { ...this.office3d.owned, [item.id]: (this.office3d.owned[item.id] ?? 0) + 1 } })
    return { ok: true, message: t('officeMsg.shopBought', { name, where: '', bonus: '' }) }
  }

  buyItem(itemId: string) {
    const extra = extra3d(itemId)
    if (extra?.from) return { ok: false, message: t('d3.lock.present') }
    if (extra) return this.buyExtra3d(extra)
    const item = shopItem(itemId)
    if (!item) return { ok: false, message: t('officeMsg.shopNoItem') }
    const level = this.company().level
    if (level < item.minLevel) return { ok: false, message: t('officeMsg.shopMinLevel', { level: item.minLevel }) }
    if (!isInSeason(item)) return { ok: false, message: t('officeMsg.shopSeason', { season: item.season?.name ?? '' }) }
    // 벽지·바닥·책상·의자는 한 번 사면 여러 곳에 쓴다 — 가구만 여러 개 산다
    if (!isGridCategory(item.category) && this.shop.owned[itemId]) return { ok: false, message: t('officeMsg.shopOwned') }
    const funds = this.funds()
    // 오늘의 특가면 할인된 값으로
    const price = priceOf(item)
    if (funds < price) return { ok: false, message: t('officeMsg.shopShort', { amount: coinLabel(price - funds) }) }
    db.addLedger(-price, 'purchase', `구매: ${item.name}${price < item.price ? ' (특가)' : ''}`)
    const owned = { ...this.shop.owned, [itemId]: (this.shop.owned[itemId] ?? 0) + 1 }
    this.saveShopState({ ...this.shop, owned })
    // 이번 구매로 세트를 다 모으면 완성 보상 (세트마다 한 번)
    const completed = SHOP_SETS.filter((set) => set.itemIds.includes(itemId) && isSetComplete(set, owned))
    for (const set of completed) db.addLedger(set.reward, 'bonus', `세트 완성: ${set.emoji} ${set.name}`, `set:${set.id}`)
    const bonus = completed.length ? t('officeMsg.shopSetDone', { names: completed.map((c) => `${c.emoji} ${c.name}`).join(', '), reward: coinLabel(completed.reduce((s, c) => s + c.reward, 0)) }) : ''
    // 가구는 서랍으로 간다 (김기획 문서 6-1절)
    const where = isGridCategory(item.category) ? t('officeMsg.shopDrawer') : ''
    return { ok: true, message: t('officeMsg.shopBought', { name: item.name, where, bonus }) }
  }

  applySurface(zone: Zone, slot: 'wallpaper' | 'floor', itemId: string | null) {
    if (itemId && (!this.shop.owned[itemId] || shopItem(itemId)?.category !== slot)) return
    this.saveShopState({ ...this.shop, surfaces: { ...this.shop.surfaces, [zone]: { ...this.shop.surfaces[zone], [slot]: itemId ?? undefined } } })
  }

  /** 서랍의 가구 하나를 칸에 놓는다. 메인에서 다시 검사(소유·레벨 포함) — 막히면 BlockedError(원격 422 blocked) */
  placeGridItem(itemId: string, floor: number, gx: number, gy: number, rot: number): { uid: string } {
    const uid = crypto.randomUUID()
    this.saveShopState(shopGrid.placeGridItem(this.shop, this.company().level, uid, itemId, floor, gx, gy, rot))
    return { uid }
  }

  moveGridItem(uid: string, floor: number, gx: number, gy: number, rot: number) {
    this.saveShopState(shopGrid.moveGridItem(this.shop, this.company().level, uid, floor, gx, gy, rot))
  }

  /** 눌러서 켜고 끄는 소품(연출 B)의 켜짐 — 가구 배치와 같이 shop.grid에 저장해 앱을 다시 열어도 남는다 */
  setGridItemOn(uid: string, isOn: boolean) {
    this.saveShopState(shopGrid.setGridItemOn(this.shop, uid, isOn))
  }

  /** 예전 "놓기"(D2): 1층 첫 빈칸에 자동 배치. 자리가 없으면 BlockedError('no_space') */
  placeItem(itemId: string, _x?: number, _y?: number) {
    const next = shopGrid.placeLegacyItem(this.shop, this.company().level, crypto.randomUUID(), itemId)
    if (next) this.saveShopState(next)
  }

  /** 예전 픽셀 옮기기. 칸 배치 가구면 아무것도 안 하고 성공 */
  moveItem(uid: string, x: number, y: number) {
    const next = shopGrid.moveLegacyItem(this.shop, uid, x, y)
    if (next) this.saveShopState(next)
  }

  storeItem(uid: string) {
    this.saveShopState(shopGrid.storeItem(this.shop, uid))
  }

  /** 전부 치우기: 범위(floor 0 = 건물 전체)의 가구를 한 번에 서랍으로. 치운 가구 목록을 돌려준다(되돌리기용) */
  stowAllGrid(floor: number, keepSeats: boolean): GridItem[] {
    const r = shopGrid.stowAll(this.shop, floor > 0 ? floor : null, keepSeats)
    if (r.stowed.length) this.saveShopState(r.shop)
    return r.stowed
  }

  /** 전부 치우기 되돌리기: 치우기 전 배치로 다시 놓는다 */
  restoreGridItems(items: GridItem[]) {
    if (!Array.isArray(items)) return
    this.saveShopState(shopGrid.restoreGrid(this.shop, this.company().level, items))
  }

  /** 책상 세트 옮기기 (책상+의자 한 번에). 겹침·길 막힘은 놓기와 같은 규칙 */
  moveSeatSet(floor: number, parts: SeatSetPart[]) {
    this.saveShopState(shopGrid.moveSeatSet(this.shop, this.company().level, floor, parts))
  }

  setGear(staffId: string, slot: 'desk' | 'chair', itemId: string | null) {
    if (itemId && (!this.shop.owned[itemId] || shopItem(itemId)?.category !== slot)) return
    this.saveShopState({ ...this.shop, gear: { ...this.shop.gear, [staffId]: { ...this.shop.gear[staffId], [slot]: itemId ?? undefined } } })
  }

  // ── 일일 미션·업적 ─────────────────────────────────────

  private metricValue(metric: Metric, since: number) {
    switch (metric) {
      case 'tasks':
        return db.countLedgerKeys('task:', since)
      case 'tokens':
        return db.tokensSince(since)
      case 'meetings':
        return db.countMeetings(since)
      case 'approvals':
        return db.countLogs('approval', since)
      case 'instructions':
        return db.countLogs('instruction', since)
      case 'purchases':
        // 방 짓기는 허물면 값이 돌아오므로 '사기'로 세지 않는다
        return db.countLedgerKind('purchase', since, BUILD_LABEL)
      case 'staff':
        return [...this.hired.values()].filter(countsAsStaff).length
      case 'level':
        return this.company().level
      // 레벨 기본 지급(무료)은 빼고 센다. 세트는 품목마다 직접 산 것이 있어야 완성 — 이미 받은 업적은 그대로(ach: 키)
      case 'items':
        return Object.keys(this.earnedOwned()).length
      case 'sets': {
        const earned = this.earnedOwned()
        return SHOP_SETS.filter((set) => isSetComplete(set, earned)).length
      }
      case 'earned':
        return db.tokenTotal() * WON_PER_TOKEN
      // 출근·야근은 지시 기록에서 (since는 쓰지 않는다 — 업적만 쓰는 값)
      case 'streak':
        return longestStreak(db.instructionDays())
      case 'night':
        return db.countNightInstructions()
      // 방 꾸민 기록은 따로 없어 지금 배치한 물건 수 (칸 배치 + 예전 배치)
      case 'decor':
        return this.shop.grid.length + this.shop.placed.length
    }
  }

  /** 업적이 세는 보유 (무료 기본 지급분을 뺌) */
  private earnedOwned() {
    return earnedOwned(this.shop.owned, grantedCounts(db.loadGrantedLevels(), db.loadGrantedZones()))
  }

  missions(): MissionsView {
    const claimed = db.ledgerKeys('mission:')
    for (const k of db.ledgerKeys('ach:')) claimed.add(k)
    const view = (defs: MissionDef[], keyOf: (d: MissionDef) => string, since: number): MissionProgress[] =>
      defs.map((d) => {
        const key = keyOf(d)
        return { ...d, key, progress: Math.min(d.target, this.metricValue(d.metric, since)), isClaimed: claimed.has(key) }
      })
    const today = todayKey()
    // 숨은 업적은 풀기 전까지 이름·진행·칭호를 가려서 내보낸다 (받을 수 있게 되면 이름이 드러난다)
    // id·key·조건·보상도 가짜 값으로 바꿔 보낸다 (원격 읽기로 숨은 업적 정보가 새지 않게). target 1·progress 0이라 받기 대상도 아니다
    const achievements = view(ACHIEVEMENTS, (d) => `ach:${d.id}`, 0).map((m, i): MissionProgress =>
      m.hidden && !m.isClaimed && m.progress < m.target
        ? { id: `locked-${i}`, key: `locked:${i}`, emoji: '🔒', label: '???', metric: 'tasks', target: 1, reward: 0, progress: 0, isClaimed: false, isLocked: true }
        : m,
    )
    const titles = unlockedTitles(claimed)
    return {
      daily: view(dailyMissions(), (d) => `mission:${today}:${d.id}`, startOfDay(new Date())),
      achievements,
      titles,
      titleId: activeTitle(db.loadTitleId(), titles),
    }
  }

  /** 대표가 쓸 칭호를 고른다 (열리지 않은 id는 무시, null이면 칭호 없음) */
  setTitle(id: string | null) {
    if (id !== null && !unlockedTitles(db.ledgerKeys('ach:')).some((x) => x.id === id)) return
    db.saveTitleId(id)
    this.scheduleEmit()
  }

  /** 이름 옆에 보일 칭호 (고른 칭호가 지금도 열려 있을 때만) */
  private badgeLabel() {
    const picked = db.loadTitleId()
    if (!picked) return undefined
    const titles = unlockedTitles(db.ledgerKeys('ach:'))
    return activeTitle(picked, titles) ? titleLabel(picked) : undefined
  }

  /** 받을 수 있는 보상 수 (사이드바 배지) */
  private claimableCount() {
    const { daily, achievements } = this.missions()
    return [...daily, ...achievements].filter((m) => !m.isClaimed && m.progress >= m.target).length
  }

  claimMission(key: string) {
    const m = [...this.missions().daily, ...this.missions().achievements].find((x) => x.key === key)
    if (!m || m.isClaimed || m.progress < m.target) return { ok: false, message: t('officeMsg.missionNotYet') }
    db.addLedger(m.reward, 'bonus', `${key.startsWith('ach:') ? '업적' : '오늘의 미션'}: ${m.emoji} ${m.label}`, key)
    this.scheduleEmit()
    return { ok: true, message: t('officeMsg.missionClaimed', { emoji: m.emoji, label: m.label, reward: coinLabel(m.reward) }) }
  }

  // ── Claude 플랜 사용률 ────────────────────────────────

  /**
   * 사용률은 0~1 비율, 리셋 시각은 초 단위로 온다.
   * 창별 값은 타입에 없는 unifiedWindows(five_hour·seven_day …)에 함께 오므로 그것을 우선 읽는다 (2026-10 CLI에서 확인)
   */
  private planEntries(info: RateLimitInfo): PlanUsage[] {
    const windows = info.unifiedWindows
    const entries = windows ? Object.entries(windows) : info.rateLimitType ? [[info.rateLimitType, { utilization: info.utilization, resetsAt: info.resetsAt }] as const] : []
    const now = Date.now()
    return entries.map(([type, w]): PlanUsage => {
      const percent = w.utilization === undefined ? null : Math.round(w.utilization * 1000) / 10
      // 막힌 창은 이벤트의 status가 알려 주고, 나머지는 사용률로 판단한다
      const status = type === info.rateLimitType ? info.status : percent !== null && percent >= 100 ? 'rejected' : 'allowed'
      return { type, percent, resetsAt: w.resetsAt ? w.resetsAt * 1000 : null, status, updatedAt: now }
    })
  }

  /** Codex 사용률: 카드에 올리고, GPT 직원의 한도 보류·80/100% 알림에도 쓴다 */
  private onCodexRateLimit(info: RateLimitInfo) {
    const next = this.planEntries(info)
    if (next.length === 0) return
    // 플랜이 바뀌면 창 구성이 달라진다(무료 30일 ↔ 유료 5시간·주간) — 새 값으로 통째로 바꾼다
    this.codexUsage = next
    this.checkPlanUsage('codex')
    this.releaseHeldIfRecovered()
    this.scheduleEmit()
  }

  /** Codex 사용량을 app-server에서 읽어 온다 (로그인 안 됐거나 못 읽으면 그대로 둔다). 진행 중인 조회가 있으면 그 결과를 같이 기다린다 */
  refreshCodexUsage(): Promise<void> {
    return this.readCodexUsageShared()
  }

  private async readCodexUsage() {
    if (lastProviderStatus()?.codex.state !== 'ready') return
    const res = await readCodexRateLimits(codexBinaryPath())
    if (res.info) {
      this.codexUsageNote = undefined
      this.onCodexRateLimit(res.info)
    } else {
      // 이미 읽어 둔 값이 있으면 그대로 두고(보류 판단도 그 값으로), 없을 때만 이유를 화면에 남긴다
      this.codexUsageNote = codexUsageAfterFailure(this.codexUsage, res.note).note
      this.scheduleEmit()
    }
  }

  private onRateLimit(info: RateLimitInfo) {
    const next = this.planEntries(info)
    if (next.length === 0) return
    this.planUsage = [...this.planUsage.filter((p) => !next.some((n) => n.type === p.type)), ...next]
    db.savePlanUsage(this.planUsage)
    this.checkPlanUsage()
    this.releaseHeldIfRecovered()
    this.scheduleEmit()
  }

  /** 사용률은 Claude를 부를 때만 오므로, 가장 짧은 호출(haiku 한 번)로 지금 값을 받아 온다 */
  async refreshPlanUsage() {
    // Claude가 연결 안 된 사람(Codex만)은 Claude 사용률이 없다 — 앱 기본 AI(GPT)를 헛되이 부르지 않고 Codex 값만 읽는다
    const claude = lastProviderStatus()?.claude.state
    if (claude === 'missing' || claude === 'broken' || claude === 'loggedOut') {
      await this.refreshCodexUsage()
      return this.planUsage
    }
    // 비용은 1센트도 안 되고 특정 직원 몫이 아니라 급여 명세서에는 넣지 않는다
    // 새로고침 버튼은 Codex 조회까지 끝나야 멈춘다
    await Promise.all([
      this.refreshCodexUsage(),
      askOnce({ prompt: '.', system: 'Reply with a single dot.', tier: 'light', cwd: os.homedir(), onRateLimit: (info) => this.onRateLimit(info) }),
    ])
    return this.planUsage
  }

  // ── 업무 보드 ─────────────────────────────────────────

  /** 앱이 꺼지면 직원 세션도 끊기므로, 진행 중이던 카드는 할 일로 돌리고 승인된 기획안은 다음 단계부터 이어간다 */
  private resumeTasks() {
    // 연습 카드는 튜토리얼이 이어 간다
    // 끝난 기획에 예전 버전이 남긴 인계·취합 표시를 뗀다 (새 담당이 지난 취합을 다시 돌리거나, 대화방에 종합 보고가 진행 중으로 보이지 않게)
    // 할 일 칸은 두 표시 모두, 검토·완료 칸은 인계 표시만 — 그 칸의 취합 표시는 취합 보고로 넘어온 정상 상태다
    for (const t of this.tasks.values()) {
      if (!t.plan || isRunningPlan(t)) continue
      const isStaleTodo = t.status === 'todo' && (t.plan.awaitsHandover || t.plan.isAggregating)
      if (!isStaleTodo && !t.plan.awaitsHandover) continue
      const { awaitsHandover: _, ...plan } = t.plan
      this.saveTask({ ...t, plan: isStaleTodo ? { ...plan, isAggregating: false } : plan })
    }
    // 담당자가 퇴사한 채 남은 옛 카드부터 담당 없는 할 일로 바로잡는다 (예전 퇴사 처리는 담당만 지우고 진행 중으로 남겼다)
    // 매뉴얼 실행이 살아 있는 카드는 원래 담당 없이 진행 중이라 빼 둔다
    const runTaskIds = new Set(this.runs.flatMap((r) => (r.taskId && (r.status === 'running' || r.status === 'checking') ? [r.taskId] : [])))
    for (const id of orphanTasksOnStart([...this.tasks.values()], new Set(this.hired.keys()), runTaskIds)) this.releaseLeftCard(id)
    // 대화 지시 카드는 검토 없이 완료가 규칙이다(12-05) — 예전 버전이 검토에 쌓아 둔 카드도 완료로. 하위 업무를 잇지 않게 saveTask로만 옮긴다
    for (const id of chatReviewsToSettle([...this.tasks.values()])) {
      const t = this.tasks.get(id)!
      this.saveTask({ ...t, ...(t.plan ? { plan: closedPlan(t.plan) } : {}), status: 'done' })
    }
    // 취합 중에 꺼진 기획은 취합을 다시 맡긴다 (하던 턴은 끊겼다) — 아래 plansToAdvanceOnStart가 이어 간다. 담당이 없으면 위에서 인계 대기가 됐다
    for (const id of aggregatesToRedoOnStart([...this.tasks.values()])) {
      const t = this.tasks.get(id)!
      if (t.plan && t.assigneeId && this.hired.has(t.assigneeId)) this.saveTask({ ...t, status: 'doing', plan: { ...t.plan, isAggregating: false }, updatedAt: Date.now() })
    }
    const all = [...this.tasks.values()]
    for (const id of tasksToReturnToTodo(all)) this.saveTask({ ...this.tasks.get(id)!, status: 'todo', updatedAt: Date.now() })
    for (const id of plansToAdvanceOnStart(all)) this.continuePlan(id)
  }

  /** 예전엔 보고를 단체방 길이로 잘라 저장했다 — 직원 기록에 남은 원문으로 되살린다 */
  private restoreTaskResult(t: Task): Task {
    if (!t.assigneeId || !t.result.endsWith('…') || t.result.length !== CHAT_TEXT_MAX + 1) return t
    const head = t.result.slice(0, -1)
    const full = db
      .logsSince(t.assigneeId, t.createdAt)
      .filter((l) => l.type === 'reply' && l.ts <= t.updatedAt && l.text.length > head.length && l.text.startsWith(head))
      .at(-1)?.text
    if (!full) return t
    const restored = { ...t, result: full.slice(0, TASK_RESULT_MAX) }
    db.upsertTask(restored)
    return restored
  }

  /**
   * 업무 카드를 만든다. assigneeId: 담당을 정해 둔 채 할 일로 · parentId: 그 카드의 하위 업무로 (기획 childIds에는 넣지 않는다)
   * · start: 담당이 있으면 바로 맡긴다(assignTask — 다른 일 중이면 대기열). 없는 직원·카드 id는 무시한다
   */
  createTask(input: { title: string; detail: string; doneWhen?: string; checkHow?: string; teamId: string | null; labId?: string | null; attachments?: Attachment[]; isAutonomous?: boolean; room?: string; screenChatId?: number; assigneeId?: string | null; parentId?: string | null; start?: boolean; pace?: TaskPace }): Task {
    // 업무 연습의 맡기기 걸음: 연습 직원에게 맡긴 일은 연습 카드로 (AI에게 보내지 않는다).
    // 연습 엔진의 createPracticeTask는 담당 없이 부르므로 여기에 다시 걸리지 않는다
    if (input.assigneeId && this.hired.get(input.assigneeId)?.isPractice) {
      const practice = this.tutorial.takeTask(input)
      if (practice) return practice
    }
    const now = Date.now()
    // 휴대폰에서 자율 진행을 켜면 PC에 알린다
    if (input.isAutonomous) this.notifyRemoteChange('notify.remoteAutonomy')
    const { isAutonomous, room, assigneeId: wantAssignee, parentId: wantParent, start, doneWhen, checkHow, ...rest } = input
    const doneWhenText = cleanBrief(doneWhen)
    const checkHowText = cleanBrief(checkHow)
    const assigneeId = wantAssignee && this.hired.has(wantAssignee) ? wantAssignee : null
    const parentId = wantParent && this.tasks.has(wantParent) ? wantParent : null
    const task: Task = { id: crypto.randomUUID(), ...rest, ...(doneWhenText ? { doneWhen: doneWhenText } : {}), ...(checkHowText ? { checkHow: checkHowText } : {}), ...(room !== undefined ? { room } : {}), labId: input.labId ?? null, status: 'todo', assigneeId, result: '', createdAt: now, updatedAt: now, ...(parentId ? { parentId } : {}), ...(isAutonomous ? { isAutonomous: true } : {}) }
    this.saveTask(task)
    if (start && assigneeId) this.assignTask(task.id, assigneeId)
    return this.tasks.get(task.id) ?? task
  }

  updateTask(taskId: string, patch: Partial<Pick<Task, 'title' | 'detail' | 'status' | 'teamId' | 'labId' | 'assigneeId' | 'isAutonomous'>>) {
    const t = this.tasks.get(taskId)
    if (!t) return
    // 휴대폰에서 자율 진행을 켜면 PC에 알린다
    if (patch.isAutonomous && !t.isAutonomous) this.notifyRemoteChange('notify.remoteAutonomy')
    // 기획을 손으로 완료하거나 끝난(검토·완료) 기획을 다른 칸으로 옮기면 인계·취합 표시를 뗀다 — 나중에 다시 맡기면 끝난 업무를 다시 시작하는 것
    const leavesRun = patch.status !== undefined && patch.status !== t.status && (patch.status === 'done' || t.status === 'review' || t.status === 'done')
    const runEnded = leavesRun && t.plan && (t.plan.awaitsHandover || t.plan.isAggregating) ? { plan: closedPlan(t.plan) } : {}
    this.saveTask({ ...t, ...patch, ...runEnded, updatedAt: Date.now() })
    if (t.parentId && patch.status) this.advancePlan(t.parentId)
    // 업무 연습: 처리 대기에서 결과 검토를 마쳐도 '결과 받기' 걸음을 넘긴다
    if (t.isPractice && patch.status === 'done') this.tutorial.notify('resultOpened', taskId)
  }

  /** keepResult: 지난 보고(result)를 비우지 않는다 — '다시 요청'은 새 보고가 올 때까지 남긴다 (대기열을 거쳐도) */
  assignTask(taskId: string, staffId: string, context = '', { keepResult = false }: { keepResult?: boolean } = {}) {
    const task = this.tasks.get(taskId)
    const s = this.hired.get(staffId)
    if (!task || !s) return
    // 연습 카드·연습 직원은 AI 대신 튜토리얼로 (둘 중 하나만 연습이면 시작하지 않는다)
    if (task.isPractice || s.isPractice) return
    // 빠른 대화 임시 직원은 업무 카드를 받지 않는다
    if (!countsAsStaff(s)) return
    // 이미 이 카드를 하는 중이면 다시 보내지 않는다 (시작을 두 번 눌러도 지시는 한 번)
    if (this.isWorkingOn(staffId, taskId)) return
    // 담당이 퇴사해 할 일로 돌아온 기획 카드는 처음부터 다시 기획하지 않고 남은 단계부터 이어 간다
    // (끝난 기획을 손으로 할 일로 옮겨 다시 맡기면 표시가 없으니 아래 일반 업무처럼 새로 시작한다)
    if (task.plan?.awaitsHandover && task.status === 'todo' && isRunningPlan(task)) return this.takeOverPlan(task, staffId)
    this.taskStartedAt.set(taskId, Date.now())
    // 이미 다른 카드를 하는 중이면 대기열에 넣는다 (같이 보내면 한 응답으로 뭉쳐 두 카드가 같은 보고로 끝난다)
    const isBusyWithTask = (this.origins.get(staffId) ?? []).some((o) => o.kind === 'task' && o.taskId !== taskId)
    if (isBusyWithTask) {
      // 기본은 먼저 온 일 먼저(줄 서기). 대표가 결재 카드에서 '이 일 먼저'를 고른 기획의 단계면 맨 앞 — 하던 일은 끝까지 한 다음 (76절)
      const isFirst = Boolean(task.parentId && this.tasks.get(task.parentId)?.plan?.isFirst)
      this.taskQueue.set(staffId, enqueue(this.taskQueue.get(staffId) ?? [], { taskId, context, ...(keepResult ? { keepResult: true } : {}) }, isFirst))
      this.queuedAt.set(taskId, Date.now())
      this.saveTask({ ...task, assigneeId: staffId, status: 'doing', result: keepResult ? task.result : '', plan: task.parentId ? task.plan : null, updatedAt: Date.now() })
      this.log(staffId, 'status', tk('log.queued', { title: task.title }))
      // 줄 섬 알림: 대표가 왜 안 시작하는지 알게
      const busyId = (this.origins.get(staffId) ?? []).flatMap((o) => (o.kind === 'task' && o.taskId !== taskId ? [o.taskId] : []))[0]
      const busy = busyId ? this.tasks.get(busyId) : undefined
      if (busy) this.emit('notify', { title: t('notify.queued', { title: task.title }), body: t('notify.queuedBody', { name: s.name, title: busy.title }), staffId })
      this.checkLine(staffId)
      return
    }
    // 다시 돌리는 카드면 지난 보고·기획안을 비우고 새로 시작한다 (자율 진행의 글 질문 재지시 횟수도 새로)
    this.textAskRetries.delete(taskId)
    const wasQueued = this.queuedAt.delete(taskId)
    this.saveTask({ ...task, assigneeId: staffId, status: 'doing', result: keepResult ? task.result : '', plan: null, updatedAt: Date.now() })
    // 줄에 섰다가 이제 시작 — '줄 기다림'과 '작업'을 가르는 기록 (병목 보기)
    if (wasQueued) {
      const started = this.tasks.get(taskId)
      if (started) this.saveTask({ ...started, history: noteTaskHistory(started.history, 'working', Date.now(), 'started') })
    }
    const leadGuide = !task.parentId && this.delegatesOf(staffId).length ? `\n\n${t('staff.leadGuide')}` : ''
    // 지식 창고에서 이 업무와 관련 있는 상위 몇 개만 짧게 (토큰 절약 — 없으면 아무것도 붙이지 않는다)
    const brief = knowledgeBrief(pickKnowledge(this.knowledge, `${task.title}\n${task.detail}`))
    const knowledge = brief ? `\n\n${brief}` : ''
    const briefText = briefBlock(task)
    const pace = this.paceOf(taskId)
    const paceText = pace ? `\n\n${t(`staff.msg.pace.${pace}`)}` : ''
    this.instruct(staffId, `${t('staff.msg.board', { title: task.title })}${task.detail ? `\n${task.detail}` : ''}${briefText ? `\n\n${briefText}` : ''}${paceText}${context}${knowledge}${leadGuide}`, { kind: 'task', taskId }, task.attachments ?? [])
  }

  /** 직원이 캡처 도구를 썼다 — 지금 하는 카드에 기억해 둔다 (증거 감지) */
  private noteCapture(staffId: string) {
    const id = this.taskOriginOf(staffId)
    if (id) this.captureTasks.add(id)
  }

  /** 줄 알림 목록 — 화면이 [옮기기] 제안으로 쓴다. 줄에 선 카드마다 (알림 보낸 줄만 뜻하지 않고, 줄이 3건 이상이거나 30분을 넘긴 직원의 카드) */
  private lineAlertList(): LineAlert[] {
    const out: LineAlert[] = []
    for (const staffId of this.lineStaffIds()) {
      const st = this.lineState.get(staffId)
      const line = countedLine(this.netParked.peek(staffId)?.queued, this.taskQueue.get(staffId))
      if (!st || !line.length || !(st.wasLong || st.alerted.size)) continue
      const head = line[0]
      const card = this.tasks.get(head.taskId)
      if (!card) continue
      const mv = moveCandidates({ taskId: head.taskId, staffId, isPlanChild: Boolean(card.parentId) }, this.moveCandidateStaff(), this.teamOf(staffId)?.id ?? null)
      out.push({ staffId, taskId: head.taskId, since: this.queuedAt.get(head.taskId) ?? card.updatedAt, lineCount: line.length, candidates: mv.candidates, ...(mv.blocked ? { blocked: mv.blocked } : {}) })
    }
    return out
  }

  /** 줄 계산용 전체 줄 — 인터넷 끊김 보관 줄 + 담당 줄 */
  private fullLineOf(staffId: string) {
    return fullLine(this.netParked.peek(staffId)?.queued, this.taskQueue.get(staffId))
  }

  /** 줄을 살필 직원 — 담당 줄이 있거나 보관 줄만 있는 직원 모두 */
  private lineStaffIds(): string[] {
    return [...new Set([...this.taskQueue.keys(), ...this.netParked.ids()])]
  }

  private moveCandidateStaff() {
    return [...this.hired.values()].filter(countsAsStaff).map((s) => ({
      id: s.id,
      role: s.role,
      teamId: this.teamOf(s.id)?.id ?? null,
      isPractice: Boolean(s.isPractice),
      isBusy: this.liveStaff(s).status !== 'idle',
      queueLength: this.queuedTaskIdsOf(s.id).length,
    }))
  }

  /** 줄이 길거나(3건 이상) 맨 앞 카드가 30분 넘게 기다리면 한 번 알린다 — 옮기기는 사람이 누를 때만 (자동 이동 없음) */
  private checkLine(staffId: string, now = Date.now()) {
    const s = this.hired.get(staffId)
    const queue = this.fullLineOf(staffId)
    if (!s) return
    const st = this.lineState.get(staffId) ?? { lastAlertAt: null, wasLong: false, alerted: new Set<string>() }
    const r = lineAlertOf({ queue: queue.map((q) => ({ taskId: q.taskId, queuedAt: this.queuedAt.get(q.taskId) ?? now, isAggregate: q.isAggregate })), now, lastAlertAt: st.lastAlertAt, wasLong: st.wasLong, alertedTaskIds: st.alerted })
    st.wasLong = r.isLong
    this.lineState.set(staffId, st)
    if (!r.kind) return
    st.lastAlertAt = now
    const headId = r.kind === 'slow' ? r.slowTaskId : queue.find((q) => !q.isAggregate)?.taskId
    if (r.slowTaskId) st.alerted.add(r.slowTaskId)
    const card = headId ? this.tasks.get(headId) : undefined
    const mv = headId && card ? moveCandidates({ taskId: headId, staffId, isPlanChild: Boolean(card.parentId) }, this.moveCandidateStaff(), this.teamOf(staffId)?.id ?? null) : { candidates: [] as string[] }
    const toName = mv.candidates.map((id) => this.hired.get(id)?.name).find(Boolean)
    const body = 'blocked' in mv && mv.blocked ? t('notify.lineBodyPlan') : toName ? t('notify.lineBodyMove', { to: toName }) : t('notify.lineBodyNone')
    const line = queue.filter((q) => !q.isAggregate)
    const title =
      r.kind === 'count'
        ? t('notify.lineLong', { name: s.name, n: line.length })
        : t('notify.lineSlow', { title: card?.title ?? '', time: waitLabel(waitTime(this.queuedAt.get(headId ?? '') ?? now, now) ?? { minutes: 30, isUnderMinute: false }) })
    this.emit('notify', { title, body, staffId, ...(headId ? { taskId: headId } : {}) })
    this.scheduleEmit()
  }

  /** 타이머(30초)마다: 줄 맨 앞 카드 30분 확인 + 대표 답 60분 다시 알림 (같은 대기에 한 번, 여러 건이면 한 번에 묶음) */
  private checkWaitAlerts(now = Date.now()) {
    for (const staffId of this.lineStaffIds()) this.checkLine(staffId, now)
    const due = ownerWaitDue(
      [...this.tasks.values()].filter((x) => !x.isPractice),
      now,
      this.ownerWaitReminded,
    )
    if (!due.length) return
    for (const d of due) this.ownerWaitReminded.add(d.key)
    if (due.length === 1) {
      const d = due[0]
      const name = this.hired.get(d.task.assigneeId ?? '')?.name ?? ''
      this.emit('notify', { title: t('notify.ownerWait', { name, time: waitLabel(waitTime(d.task.work?.waitingSince, now) ?? { minutes: 60, isUnderMinute: false }) }), body: d.task.title, staffId: d.task.assigneeId ?? '', taskId: d.task.id })
    } else {
      this.emit('notify', { title: t('notify.ownerWaitMany', { n: due.length }), body: due.map((d) => d.task.title).join(' · ').slice(0, 120), staffId: '' })
    }
  }

  /** 진행 중인 카드를 멈춰 할 일로 되돌린다. 기획 카드면 진행 중인 하위 업무·취합까지 기획 전체를 멈춘다 */
  stopTask(taskId: string) {
    const t = this.tasks.get(taskId)
    if (!t || t.status !== 'doing') return
    if (t.plan?.status === 'approved') {
      this.pausePlan(t.id)
      for (const c of this.tasks.values()) if (c.parentId === t.id && c.status === 'doing') this.stopTask(c.id)
      // 리더 차례를 기다리던 취합은 대기열에서만 뺀다 (다시 이으면 advancePlan이 새로 줄 세운다)
      if (t.assigneeId) {
        this.taskQueue.set(t.assigneeId, (this.taskQueue.get(t.assigneeId) ?? []).filter((q) => q.taskId !== t.id))
        this.netParked.dropQueued(t.assigneeId, (q) => q.taskId === t.id)
      }
      if (t.plan.isAggregating && t.assigneeId && this.isWorkingOn(t.assigneeId, t.id)) {
        this.hardStops.add(t.assigneeId)
        void this.interrupt(t.assigneeId)
      }
      return
    }
    // 인터넷이 끊겨 보관 중인 카드면 보관에서 뺀다 (연결이 돌아와 다시 하지 않게)
    this.dropParked((o) => cardIdsOf([o]).includes(taskId), taskId)
    const staffId = t.assigneeId
    const queue = staffId ? (this.taskQueue.get(staffId) ?? []) : []
    if (staffId && queue.some((q) => q.taskId === taskId)) {
      // 아직 차례를 기다리던 카드는 대기열에서만 뺀다
      this.taskQueue.set(
        staffId,
        queue.filter((q) => q.taskId !== taskId),
      )
      this.returnToTodo(taskId)
    } else if (staffId && this.isWorkingOn(staffId, taskId)) {
      this.hardStops.add(staffId)
      void this.interrupt(staffId)
    } else this.returnToTodo(taskId)
  }

  /**
   * 검토(또는 완료) 카드를 '다시 요청': 같은 담당에게 고칠 점과 지난 보고를 붙여 다시 맡긴다 (진행 중으로, reworkAt 표시).
   * 카드의 지난 보고(result)는 새 보고가 올 때까지 남긴다. 담당이 없거나 이미 진행 중이면 InvalidArgsError
   */
  reworkTask(taskId: string, feedback: string, memoEdit?: Record<string, string>): Task {
    const task = this.tasks.get(taskId)
    if (!task) throw new InvalidArgsError(t('officeMsg.errReworkNoTask'))
    if (task.status === 'doing') throw new InvalidArgsError(t('officeMsg.errReworkBusy'))
    const staffId = task.assigneeId
    if (!staffId || !this.hired.has(staffId)) throw new InvalidArgsError(t('officeMsg.errReworkNoAssignee'))
    const prevReport = task.result
    const note = String(feedback ?? '').trim()
    const context = [
      note ? `\n\n---\n${t('staff.msg.reworkFeedback', { feedback: note })}` : '',
      prevReport ? `\n\n${t('staff.msg.reworkPrevReport', { report: prevReport.slice(0, PREV_RESULT_MAX) })}` : '',
    ].join('')
    // 지난 보고는 새 보고가 올 때까지 카드에 남긴다 — 담당이 바빠 대기열로 가도 차례가 올 때 비우지 않게 keepResult를 넘긴다
    const since = Date.now()
    this.assignTask(taskId, staffId, context, { keepResult: true })
    const cur = this.tasks.get(taskId)
    // 연습 카드·빠른 대화 직원 등 assignTask가 맡기지 않은 경우
    if (!cur || cur.status !== 'doing') throw new InvalidArgsError(t('officeMsg.errReworkNoAssignee'))
    // 카드 기록에 '다시 요청'을 남긴다 — 검토 → 진행 중(바쁘면 대기)으로 바뀐 그 줄에 까닭을 붙인다
    const now = Date.now()
    this.saveTask({ ...cur, reworkAt: now, history: tagTaskHistory(cur.history, since, cur.work?.state ?? 'working', now, 'rework') })
    // 업무 요청 목록에 수정 요청으로 남긴다 (하위 업무면 맨 위 업무에) — 고칠 점이 없으면 '다시 요청'만
    const topId = topTaskId(taskId, (id) => this.tasks.get(id))
    const top = this.tasks.get(topId)
    // 다시 요청하며 적은 고칠 점은 비슷한 다음 일에도 보여 준다 (이번 지시에는 이미 들어 있으니 맡긴 뒤에 남긴다)
    if (note && !task.isPractice) this.rememberKnowledge({ kind: 'feedback', title: task.title, body: note, tags: [] })
    if (top && !top.isPractice) this.addRequest(topId, { ...makeRequest({ kind: 'change', text: note || t('officeMsg.reworkRequestText'), at: now, toStaffId: staffId, ...(top.fromChat ? { room: top.fromChat.room ?? GLOBAL_ROOM } : top.room !== undefined ? { room: top.room } : {}) }), ...(memoEdit ? { memoEdit } : {}) })
    return this.tasks.get(taskId) ?? cur
  }

  private isWorkingOn(staffId: string, taskId: string) {
    return cardIdsOf(this.origins.get(staffId) ?? []).includes(taskId)
  }

  /** 승인된 기획 카드를 새 담당(리더)이 넘겨받는다: 기획안·하위 업무는 그대로, 멈춘 채로 맡긴 뒤 resumePlan으로 다음 하위 업무나 취합부터 이어 간다 */
  private takeOverPlan(task: Task, staffId: string) {
    if (!task.plan) return
    const { awaitsHandover: _, ...plan } = task.plan
    this.saveTask({ ...task, assigneeId: staffId, status: 'doing', plan: { ...plan, isPaused: true, isAggregating: false }, updatedAt: Date.now() })
    this.resumePlan(task.id)
  }

  /**
   * 멈춘 기획 다시 잇기 — 멈춤 표시가 있거나, 할 일 칸에 내려가 리더 대기열에 없는 기획(isPausedPlan). 할 일 칸 기획은 진행 중으로 돌린다.
   * 줄 섰거나 리더가 하는 중이면 그대로 둔다 (두 번 맡기지 않게)
   */
  resumePlan(taskId: string) {
    const t = this.tasks.get(taskId)
    const staffId = t?.assigneeId
    if (!t?.plan || !isPausedPlan(t, new Set(staffId ? this.queuedTaskIdsOf(staffId) : []))) return
    const isStalled = t.status === 'todo' && !t.plan.isPaused
    if (isStalled && (!staffId || !this.hired.has(staffId) || this.isWorkingOn(staffId, t.id))) return
    // 취합 중에 멈췄으면 하위가 다 끝난 상태라 advancePlan이 취합을 다시 맡긴다
    this.saveTask({ ...t, ...(t.status === 'todo' ? { status: 'doing' as const } : {}), plan: { ...t.plan, isPaused: false, isAggregating: false }, updatedAt: Date.now() })
    this.postChat('me', `▶️ "${t.title}" 기획을 다시 진행해요.`.slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(t.id))
    this.continuePlan(t.id)
  }

  /**
   * 결재 카드 '이 일 먼저' (76절): 이 기획의 단계가 담당 대기열에 서면 맨 앞에 선다 — 하던 일은 끝까지 한 다음.
   * 승인 뒤에 골라도 이미 줄 선 단계를 앞으로 옮긴다. 끄면 다음에 줄 설 때부터 먼저 온 순서
   */
  prioritizePlan(taskId: string, isFirst: boolean): boolean {
    const t = this.tasks.get(taskId)
    if (!t?.plan || t.status === 'done' || t.plan.quitAt) return false
    const { isFirst: _, ...rest } = t.plan
    this.saveTask({ ...t, plan: isFirst ? { ...rest, isFirst: true } : rest, updatedAt: Date.now() })
    if (!isFirst) return true
    const kids = new Set(t.plan.childIds ?? [])
    for (const [staffId, queue] of this.taskQueue) {
      if (queue.some((q) => kids.has(q.taskId))) this.taskQueue.set(staffId, moveToFront(queue, (id) => kids.has(id)))
    }
    return true
  }

  /** 멈췄던 기획 잇기 (앱 시작·다시 진행): 리더가 단계 검토 중이었는데 그 지시가 사라졌으면 검토를 다시 맡긴다 — 중간 보고 알림은 이미 갔다 */
  private continuePlan(taskId: string) {
    const t = this.tasks.get(taskId)
    const handoffFor = t?.plan?.handoffFor
    if (!t?.plan || !handoffFor || t.plan.status !== 'approved' || t.plan.isPaused || t.plan.quitAt || !t.assigneeId) return this.advancePlan(taskId, '', { isResume: true })
    if (this.isWorkingOn(t.assigneeId, t.id)) return
    this.askHandoff(t, undefined, handoffFor, { isResend: true })
  }

  /**
   * 대표가 승인된 기획을 그만둔다 ('이 방의 업무' [그만두기]): 진행 중인 하위 업무·취합을 멈추고(stopTask와 같은 길) 보류 항목을 뺀 뒤,
   * 끝나지 않은 하위 업무와 기획 카드를 '그만둠' 표시로 닫는다. 대화 기록·결과물·끝난 하위 업무의 보고는 그대로 남는다.
   * 멈춘 직원의 턴이 늦게 끝나도 returnToTodo는 진행 중 카드만 되돌리므로 닫힌 카드는 그대로다
   */
  quitPlan(taskId: string) {
    const task = this.tasks.get(taskId)
    if (!task || !this.closePlan(task.id)) return
    this.postChat('me', t('officeMsg.planQuit', { title: task.title }).slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(task.id))
  }

  /** quitPlan의 본체 (안내는 부른 쪽이 올린다) — 닫았으면 true */
  private closePlan(taskId: string): boolean {
    const task = this.tasks.get(taskId)
    // 검토(확인 대기)로 간 기획은 다 끝난 것 — 그만두기가 아니라 [확인]
    if (!task?.plan || task.plan.status !== 'approved' || (task.status !== 'doing' && task.status !== 'todo')) return false
    // 멈춤 안내('이어서 진행을 누르면…') 없이 바로 그만둠 안내만 남게 조용히 멈춤 표시부터
    if (!task.plan.isPaused) this.saveTask({ ...task, plan: { ...task.plan, isPaused: true } })
    this.stopTask(task.id)
    // 담당 퇴사로 할 일에 있던 기획(stopTask가 진행 중 카드만 다룬다)이어도 하던 하위 업무는 멈춘다
    for (const c of this.tasks.values()) if (c.parentId === task.id && c.status === 'doing') this.stopTask(c.id)
    this.heldJobs = this.heldJobs.filter((j) => j.parentId !== task.id)
    // 인터넷을 기다리며 보관된 이 기획의 취합 지시도 뺀다 (연결이 돌아와 그만둔 기획을 취합하지 않게)
    if (task.assigneeId) {
      const kept = (this.heldLocal.get(task.assigneeId) ?? []).filter((h) => !cardIdsOf([h.origin]).includes(task.id))
      if (kept.length) this.heldLocal.set(task.assigneeId, kept)
      else this.heldLocal.delete(task.assigneeId)
    }
    const now = Date.now()
    const quitNote = t('officeMsg.planQuitChild')
    const childIds = new Set(task.plan.childIds ?? [])
    for (const c of this.tasks.values()) {
      if (c.parentId !== task.id || c.status === 'done') continue
      // 기획이 대신 처리하기로 묶었던 보드 카드(회의 할 일 등)는 닫지 않고 기획에서 떼어 원래 할 일로 돌려놓는다
      if (!childIds.has(c.id)) {
        this.saveTask({ ...c, parentId: null, updatedAt: now })
        continue
      }
      // 보고까지 끝내 검토에 있던 하위 업무는 보고 그대로 완료 — '그만둠' 표시는 진행하지 못한 일에만
      const { failure: _, ...rest } = c
      const result = c.status === 'review' ? c.result : (c.result ? `${quitNote}\n${c.result}` : quitNote).slice(0, TASK_RESULT_MAX)
      this.saveTask({ ...rest, status: 'done', result, updatedAt: now })
    }
    const cur = this.tasks.get(task.id) ?? task
    const { failure: _f, ...parent } = cur
    const quitResult = t('officeMsg.planQuitResult')
    this.saveTask({ ...parent, status: 'done', plan: { ...closedPlan(cur.plan ?? task.plan), isPaused: false, quitAt: now }, result: (cur.result ? `${quitResult}\n${cur.result}` : quitResult).slice(0, TASK_RESULT_MAX), updatedAt: now })
    return true
  }

  /** 그만두기 직전 모습: 맨 위 카드 id → 그 카드와 바로 아래 카드(parentId)들 (reopenQuitTasks가 되돌린다 — 앱을 다시 켜면 사라진다) */
  private quitUndo = new Map<string, Task[]>()
  /** 멈춤이 끝나기 전에 되돌린 카드 — 그 멈춤의 returnToTodo를 한 번 건너뛴다 */
  private reopenedWhileStopping = new Set<string>()

  /**
   * 대표가 업무 카드 하나를 그만둔다 ([그만두기]): 진행 중이면 멈추고 '그만둠' 표시로 닫는다. 대화 기록·결과물은 그대로 남는다.
   * 승인된 기획(진행·할 일)은 quitPlan과 같은 길. 하위 카드·이미 완료·없는 카드는 false. 닫으면 그 방 대화에 안내 한 줄
   */
  quitTask(taskId: string): boolean {
    const closed = this.quitOne(String(taskId ?? ''), Date.now())
    if (closed) this.postQuitNotice([closed])
    return Boolean(closed)
  }

  /** 여러 카드를 한꺼번에 그만둔다 (quitTask와 같은 규칙) — 닫은 수. 안내는 방마다 한 줄 */
  quitTasks(taskIds: string[]): number {
    if (!Array.isArray(taskIds)) throw new InvalidArgsError(t('officeMsg.errQuitIds'))
    const now = Date.now()
    const closed = [...new Set(taskIds.map((id) => String(id ?? '')))].flatMap((id) => this.quitOne(id, now) ?? [])
    this.postQuitNotice(closed)
    return closed.length
  }

  /**
   * 그만둔 카드를 그만두기 직전으로 되돌린다 (이번 실행에서 그만둔 것만) — 되돌린 맨 위 카드 수.
   * 진행 중이던 카드는 직원을 다시 시작시키지 않게 할 일로, 승인된 기획은 멈춘 채로(대표가 [이어서 진행]으로 재개). 지워진 카드는 건너뛴다
   */
  reopenQuitTasks(taskIds: string[]): number {
    if (!Array.isArray(taskIds)) throw new InvalidArgsError(t('officeMsg.errQuitIds'))
    let count = 0
    for (const id of new Set(taskIds.map((x) => String(x ?? '')))) {
      const saved = this.quitUndo.get(id)
      if (!saved) continue
      this.quitUndo.delete(id)
      for (const snap of saved) {
        if (!this.tasks.has(snap.id)) continue
        const card = this.reopenedCard(snap)
        // 진행 중 칸으로 돌아가는데 담당의 멈춤이 아직 안 끝났으면, 그 늦은 마무리(returnToTodo)가 이 카드를 다시 접지 않게 표시
        // (그만둘 때 건 멈춤이 아직 안 끝난 때만 — 멈춤이 없으면 그 마무리도 오지 않아 표시가 남는다)
        if (card.status === 'doing' && card.assigneeId && this.hardStops.has(card.assigneeId) && this.isWorkingOn(card.assigneeId, card.id)) this.reopenedWhileStopping.add(card.id)
        this.saveTask(card, { isRestore: true })
        this.memo.onTaskReopened(snap.id)
      }
      count++
    }
    return count
  }

  /** 되돌릴 때의 카드 모습: 진행 중이던 카드는 returnToTodo처럼 할 일로 (확인 대기 기획안·승인된 기획은 진행 중 칸에 그대로 — 기획은 멈춘 채) */
  private reopenedCard(snap: Task): Task {
    if (snap.status !== 'doing') return snap
    // 승인된 기획은 '멈춘 기획' 모습 그대로 진행 중 칸에 — 할 일로 옮기면 취합 보고가 검토로 가지 못한다
    if (snap.plan?.status === 'approved') return { ...snap, plan: { ...snap.plan, isPaused: true, isAggregating: false } }
    // 대표 확인을 기다리던 기획안은 직원이 일하지 않는 상태라 그대로 (결재함에 다시 뜬다)
    if (snap.plan?.status === 'waiting') return snap
    return { ...snap, status: 'todo', plan: snap.plan ? null : snap.plan }
  }

  /** 카드 하나를 '그만둠'으로 닫고(안내는 부른 쪽이) 닫은 카드를 돌려준다. 하위 카드·이미 완료·없는 카드는 null */
  private quitOne(taskId: string, now: number): Task | null {
    const task = this.tasks.get(taskId)
    if (!task || task.parentId || task.status === 'done') return null
    const kids = [...this.tasks.values()].filter((c) => c.parentId === task.id)
    this.quitUndo.set(task.id, [task, ...kids].map((c) => structuredClone(c)))
    if (task.plan?.status === 'approved' && (task.status === 'doing' || task.status === 'todo')) {
      this.closePlan(task.id)
      this.memo.onTaskQuit(task.id, now)
      return this.tasks.get(task.id) ?? null
    }
    // 그 밖(일반 카드·승인 전 기획안·검토 카드): 하던 일을 멈춘다 — 하위를 멈출 때 기획 멈춤 안내가 뜨지 않게 조용히 멈춤 표시부터
    const doingKids = kids.filter((c) => c.status === 'doing')
    if (doingKids.length && task.plan?.status === 'approved' && !task.plan.isPaused) this.saveTask({ ...task, plan: { ...task.plan, isPaused: true } })
    if (task.status === 'doing') this.stopTask(task.id)
    for (const c of doingKids) this.stopTask(c.id)
    // 절차에 이어진 카드면 절차도 멈춘다 (deleteTask와 같은 길)
    for (const run of this.runs) if (run.taskId === task.id) this.haltRun(run.id)
    // 한도·인터넷을 기다리며 보류된 이 카드의 일도 뺀다 (회복돼 그만둔 일을 다시 하지 않게)
    this.heldJobs = this.heldJobs.filter((j) => j.parentId !== task.id && !(j.kind === 'task' && j.id === task.id))
    if (task.assigneeId) {
      const kept = (this.heldLocal.get(task.assigneeId) ?? []).filter((h) => !cardIdsOf([h.origin]).includes(task.id))
      if (kept.length) this.heldLocal.set(task.assigneeId, kept)
      else this.heldLocal.delete(task.assigneeId)
    }
    // 멈추며 접힌 기획안(returnToTodo)도 그만둔 기획으로 남게 원래 기획안 기준으로 닫는다
    const cur = this.tasks.get(task.id) ?? task
    const { failure: _f, ...rest } = cur
    const line = t(task.plan ? 'officeMsg.planQuitResult' : 'officeMsg.taskQuitResult')
    const plan = task.plan ? { plan: { ...closedPlan(task.plan), quitAt: now } } : {}
    this.saveTask({ ...rest, ...plan, status: 'done', result: (cur.result ? `${line}\n${cur.result}` : line).slice(0, TASK_RESULT_MAX), updatedAt: now })
    this.memo.onTaskQuit(task.id, now)
    return this.tasks.get(task.id) ?? null
  }

  /** 그만둠 안내: 방마다 한 줄 — 그 방에서 닫은 게 하나면 카드 이름으로, 여럿이면 개수로 */
  private postQuitNotice(closed: Task[]) {
    const byRoom = new Map<string, Task[]>()
    for (const c of closed) {
      const room = this.planRoom(c.id)
      byRoom.set(room, [...(byRoom.get(room) ?? []), c])
    }
    for (const [room, cards] of byRoom) {
      const one = cards[0]
      const text = cards.length > 1 ? t('officeMsg.tasksQuit', { n: cards.length }) : t(one.plan ? 'officeMsg.planQuit' : 'officeMsg.taskQuit', { title: one.title })
      this.postChat('me', text.slice(0, CHAT_TEXT_MAX), undefined, undefined, room)
    }
  }

  /** 대표가 리드의 기획안을 승인하면 하위 업무를 만들어 배정하고, 다시를 누르면 피드백과 함께 리드에게 돌려보낸다 */
  /** 기획을 처리했으면 true (이미 확인했거나 사라진 기획이면 false). via: 원격 표시 */
  reviewPlan(taskId: string, isApproved: boolean, feedback: string, via = '') {
    const t = this.tasks.get(taskId)
    // 그만둔(완료로 닫힌) 기획안은 승인·다시 기획하지 않는다
    if (!t?.plan || t.plan.status !== 'waiting' || !t.assigneeId || t.status === 'done') return false
    if (t.isPractice) return this.reviewPracticePlan(t, isApproved)
    const leadId = t.assigneeId
    if (via) this.log(leadId, 'status', tr('log.planVia', { via, title: t.title, result: isApproved ? tr('log.planApproved') : tr('log.planRedo') }))
    // 대표 피드백은 지식 창고에도 남겨 다음 업무에 참고하게 한다
    if (feedback.trim()) this.rememberKnowledge({ kind: 'feedback', title: t.title, body: feedback, tags: [] })
    if (!isApproved) {
      this.saveTask({ ...t, plan: { ...t.plan, status: 'revise', feedback }, updatedAt: Date.now() })
      this.instruct(
        leadId,
        `[대표 피드백] "${t.title}" 기획안을 다시 봐 주세요.\n${feedback || '(구체적인 피드백 없음 — 기획을 다듬어 주세요)'}\n고친 뒤 mcp__office__propose_plan으로 다시 올리세요.`,
        { kind: 'task', taskId },
      )
      return true
    }
    // 하위 카드는 리드가 적은 순서대로 하나씩 진행한다 (설계 → 구현 → 리뷰처럼 앞 결과가 다음 입력)
    // 진행 중에 고쳐 올린 기획이면 앞 회차에서 이미 시작했거나 끝난 같은 단계는 그대로 잇는다 (끝난 단계를 다시 하지 않는다, 76절)
    const prevKids = t.plan.isRevision ? (t.plan.childIds ?? []).flatMap((id) => this.tasks.get(id) ?? []) : []
    const reused = reusedChildren(t.plan.subtasks, prevKids)
    const childIds = t.plan.subtasks.map((st, i) => {
      if (reused[i]) return reused[i].id
      const child = this.createTask({ title: st.title, detail: st.detail, doneWhen: st.doneWhen, checkHow: st.checkHow, teamId: t.teamId, labId: t.labId })
      this.saveTask({ ...child, parentId: t.id, assigneeId: st.assigneeId && this.hired.has(st.assigneeId) ? st.assigneeId : null })
      return child.id
    })
    // 다시 올려 승인한 기획이면 앞 회차 하위 업무는 새 하위로 대체됐으니 닫는다 — 진행 중인 단계는 끝까지 하게 둔다
    const now = Date.now()
    for (const old of this.tasks.values()) {
      if (old.parentId === t.id && old.status !== 'done' && !(t.plan.isRevision && old.status === 'doing') && !childIds.includes(old.id) && !t.plan.absorbedIds?.includes(old.id))
        this.saveTask({ ...old, status: 'done', result: `(대체됨) 다시 올린 기획안의 하위 업무로 바뀌었어요.\n${old.result}`.slice(0, TASK_RESULT_MAX), updatedAt: now })
    }
    // 기획이 대신 처리하는 카드는 기획 아래로 넣는다 (보드 칸에선 숨고, 기획이 끝나면 함께 완료)
    for (const id of t.plan.absorbedIds ?? []) {
      const card = this.tasks.get(id)
      if (card && card.status === 'todo' && !card.parentId) this.saveTask({ ...card, parentId: t.id, updatedAt: now })
    }
    // 승인이 곧 시작 신호 — 처음 시작할 단계는 리더 검토 없이 맡긴다
    const kids = childIds.flatMap((id) => this.tasks.get(id) ?? [])
    const { handoffFor: _h, isRevision: _r, ...approved } = t.plan
    this.saveTask({ ...t, plan: { ...approved, status: 'approved', feedback, childIds, handedOffIds: approvedHandoffs(t.plan, kids) }, updatedAt: now })
    this.postChat('me', `✅ "${t.title}" 기획안 승인 — 하위 업무 ${childIds.length}건을 순서대로 진행해요.${feedback ? ` 코멘트: ${feedback}` : ''}`.slice(0, CHAT_TEXT_MAX), undefined, undefined, this.planRoom(t.id))
    this.advancePlan(t.id)
    return true
  }

  /** 연습 카드의 기획안(예전 업무 연습이 만든 것): 승인하면 연습 하위 카드를 만든다 (AI를 부르지 않는다 — 단체방·지식 창고에도 남기지 않는다) */
  private reviewPracticePlan(t: Task, isApproved: boolean) {
    if (!isApproved || !t.plan) return false
    const childIds = t.plan.subtasks.map((st) => {
      const child: Task = { ...this.createTask({ title: st.title, detail: st.detail, teamId: t.teamId, labId: t.labId }), parentId: t.id, assigneeId: st.assigneeId, isPractice: true }
      this.saveTask(child)
      return child.id
    })
    this.saveTask({ ...t, plan: { ...t.plan, status: 'approved', childIds }, updatedAt: Date.now() })
    return true
  }

  /** 기획에 딸린 카드(하위 업무·묶은 카드·앞 회차 하위)를 모두 완료로 */
  private completeChildren(parentId: string) {
    const now = Date.now()
    for (const c of this.tasks.values()) if (c.parentId === parentId && c.status !== 'done') this.saveTask({ ...c, status: 'done', updatedAt: now })
  }

  /**
   * 기획안의 다음 하위 업무를 시작하고, 모두 끝나면 리드에게 결과를 모아 보내 취합 보고를 맡긴다.
   * 단계가 끝나면 바로 넘기지 않고 리더에게 검토를 맡긴다 — 리더 턴이 끝나면 handOff가 다음 담당에게 넘긴다 (76절). leadNote: 리더 검토 메모
   * isResume: 재시작·다시 잇기로 부른 것 — 취합을 다시 맡겨도 '마지막 단계 끝' 알림은 다시 띄우지 않는다
   */
  private advancePlan(parentId: string, leadNote = '', { isResume = false } = {}) {
    const parent = this.tasks.get(parentId)
    // 그만둔 기획은 하위 카드를 손으로 옮겨도 다음 차례를 맡기지 않는다. 고쳐 다시 올린 기획(결재 대기)은 승인 전까지 다음 단계를 시작하지 않는다
    if (!parent?.plan || parent.plan.status !== 'approved' || parent.plan.isAggregating || parent.plan.isPaused || parent.plan.quitAt || !parent.assigneeId) return
    const children = (parent.plan.childIds ?? []).flatMap((id) => this.tasks.get(id) ?? [])
    const isFinished = (c: Task) => c.status === 'review' || c.status === 'done'
    // 검토 생략 표시가 있는 단계는 리더 검토 없이 넘긴다 — 결과가 비었거나 다시 요청한 단계거나 가르지 않은 요청이 있으면 표시가 있어도 리더가 검토한다
    const hasUnsorted = Boolean(parent.requests?.some((r) => r.isUnsorted))
    const step = planStepOf(parent.plan, children, (done, i) => isReviewSkippable(parent.plan?.subtasks[i], this.tasks.get(done.id) ?? {}, hasUnsorted))
    if (step.kind === 'wait') return
    if (step.kind === 'review') return this.askHandoff(parent, step.done?.id, step.next.id)
    if (step.kind === 'assign') {
      const lead = this.hired.get(parent.assigneeId)
      // 검토 없이 바로 넘기는 단계: 넘긴 기록을 남기고 대표에게 알린다 (몰래 넘기지 않는다)
      if (step.auto) {
        const doneKid = children.slice(0, children.findIndex((c) => c.id === step.next.id)).reverse().find(isFinished)
        this.saveTask({ ...parent, plan: handedOff(parent.plan, step.next.id), updatedAt: Date.now() })
        if (doneKid && !isResume) this.emit('notify', { title: t('notify.stepDone', { step: doneKid.title }), body: t('notify.stepDoneSkipped', { lead: lead?.name ?? '', next: this.hired.get(step.next.assigneeId ?? '')?.name ?? t('staff.msg.noAssignee') }), staffId: parent.assigneeId })
      }
      // 같은 묶음의 단계를 모두 맡긴다 (같은 직원이면 assignTask가 줄을 세워 차례로 한다)
      for (const kid of [step.next, ...(step.also ?? [])]) {
        const next = this.tasks.get(kid.id)
        // 앞 단계를 맡기다 다시 들어와 이미 시작한 단계는 건너뛴다
        if (!next || next.status !== 'todo') continue
        // 한도가 거의 찼으면 그 하위 업무를 보류 — 회복되면 이어서 시작한다 (묶음의 다른 단계는 계속 맡긴다)
        if (this.holdJob({ kind: 'task', id: next.id, label: next.title, staffId: next.assigneeId!, parentId })) continue
        const prev = children.filter(isFinished).map((c) => `### ${c.title} — ${this.hired.get(c.assigneeId ?? '')?.name ?? ''}\n${c.result.slice(0, PREV_RESULT_MAX)}`)
        const context = [
          `\n\n---\n${t('staff.msg.parent', { parent: parent.title, lead: lead?.name ?? '', i: children.indexOf(next) + 1, n: children.length })}`,
          this.ownerWords(parent),
          `\n${t('staff.msg.spec')}\n${parent.plan.spec.slice(0, PLAN_CONTEXT_MAX)}`,
          parent.plan.feedback ? `\n${t('staff.msg.feedback')}\n${parent.plan.feedback}` : '',
          prev.length ? `\n${t('staff.msg.prev')}\n${prev.join('\n\n')}` : '',
          leadNote.trim() ? `\n${t('staff.msg.leadNote', { name: lead?.name ?? '' })}\n${leadNote.trim().slice(0, PREV_RESULT_MAX)}` : '',
        ].join('\n')
        this.assignTask(next.id, next.assigneeId!, context)
      }
      return
    }
    this.saveTask({ ...parent, plan: { ...parent.plan, isAggregating: true }, updatedAt: Date.now() })
    const busy = this.sendAggregate(parent.id)
    const last = [...children].reverse().find(isFinished)
    // 마지막 단계도 중간 보고 알림 — 대표 답은 기다리지 않는다. 리더가 다른 업무 중이면 그 뒤 맨 앞에서 쓴다고 알린다
    const lead = this.hired.get(parent.assigneeId)?.name ?? ''
    if (last && !isResume) this.emit('notify', { title: t('notify.stepDone', { step: last.title }), body: busy ? t('notify.stepDoneLastQueued', { lead, title: busy.title }) : t('notify.stepDoneLast', { lead }), staffId: parent.assigneeId })
  }

  /** 대표가 처음 시킨 말과 붙은 추가·수정 요청 원문 — 리더가 옮겨 적다 빠뜨린 조건을 맡은 사람·검토하는 사람이 알아채게 */
  private ownerWords(parent: Task): string {
    const more = (parent.requests ?? []).filter((r) => r.kind !== 'initial' && !r.isUnsorted && r.state !== 'skipped').map((r) => `- ${r.text}`)
    const words = [parent.detail.trim() || parent.title, ...more].join('\n').slice(0, OWNER_WORDS_MAX)
    return `\n${t('staff.msg.ownerWords')}\n${words}`
  }

  /**
   * 취합(완료 보고)을 리더에게 맡긴다. 리더가 다른 일의 턴 중이면 지시를 그 턴에 섞지 않고 대기열 맨 앞(먼저 줄 선 취합 뒤)에 세운다 —
   * 하던 턴은 끊지 않고, 턴이 끝나면 대표 대기 메시지 다음·다른 업무 카드보다 먼저 꺼내 다시 여기로 온다. 줄 세웠으면 리더가 하는 중인 카드
   */
  private sendAggregate(parentId: string): Task | undefined {
    const parent = this.tasks.get(parentId)
    const leadId = parent?.assigneeId
    if (!parent?.plan || !leadId) return
    // 인터넷 연결을 기다리는 중이면 보관한 대기열에 세운다 — 연결되면 이어 가는 일 다음, 먼저 줄 선 취합 뒤에
    if (this.netParked.updateQueued(leadId, (q) => enqueueAggregate(q, { taskId: parentId, context: '' }))) {
      this.log(leadId, 'status', tk('log.aggregateQueued', { title: parent.title }))
      this.scheduleEmit()
      return
    }
    const busyId = (this.origins.get(leadId) ?? []).flatMap((o) => cardIdsOf([o]).filter((id) => id !== parentId))[0]
    if (busyId && this.manager.isWorking(leadId)) {
      this.taskQueue.set(leadId, enqueueAggregate(this.taskQueue.get(leadId) ?? [], { taskId: parentId, context: '' }))
      this.log(leadId, 'status', tk('log.aggregateQueued', { title: parent.title }))
      this.scheduleEmit()
      return this.tasks.get(busyId) ?? parent
    }
    const children = (parent.plan.childIds ?? []).flatMap((id) => this.tasks.get(id) ?? [])
    const results = children.map((c) => `### ${c.title} — ${this.hired.get(c.assigneeId ?? '')?.name ?? t('staff.msg.noAssignee')}\n${c.result || t('staff.msg.noReport')}`).join('\n\n')
    this.instruct(
      leadId,
      `${t('staff.msg.subDone', { title: parent.title })}\n${this.ownerWords(parent)}\n\n${results}`,
      { kind: 'task', taskId: parent.id },
    )
  }

  /** 단계가 끝났다: 리더에게 결과 검토를 맡기고(다음 담당에게 넘기는 건 리더 턴이 끝난 뒤), 대표에게 중간 보고 알림 (기다리지 않음) */
  private askHandoff(parent: Task, doneId: string | undefined, nextId: string, { isResend = false } = {}) {
    if (!parent.plan || !parent.assigneeId) return
    if (!isResend) this.saveTask({ ...parent, plan: { ...parent.plan, handoffFor: nextId }, updatedAt: Date.now() })
    const children = (parent.plan.childIds ?? []).flatMap((id) => this.tasks.get(id) ?? [])
    const next = this.tasks.get(nextId)
    const done = this.tasks.get(doneId ?? '') ?? children.slice(0, Math.max(0, children.findIndex((c) => c.id === nextId))).reverse().find((c) => c.status === 'review' || c.status === 'done')
    const lead = this.hired.get(parent.assigneeId)
    const nextName = this.hired.get(next?.assigneeId ?? '')?.name ?? t('staff.msg.noAssignee')
    if (done && !isResend) this.emit('notify', { title: t('notify.stepDone', { step: done.title }), body: t('notify.stepDoneBody', { lead: lead?.name ?? '', next: nextName }), staffId: parent.assigneeId })
    // 동시 진행 묶음 뒤면 앞 묶음의 끝난 단계 결과를 모두 붙여 한 번에 검토한다
    const groups = planGroups(parent.plan.subtasks, children.length)
    const at = children.findIndex((c) => c.id === nextId)
    const gi = groups.findIndex((g) => g.includes(at))
    const doneKids = gi > 0 && groups[gi - 1].length > 1 ? groups[gi - 1].map((i) => children[i]) : done ? [done] : []
    const doneText = doneKids.map((d) => `### ${d.title} — ${this.hired.get(d.assigneeId ?? '')?.name ?? t('staff.msg.noAssignee')}\n${d.result.slice(0, PREV_RESULT_MAX) || t('staff.msg.noReport')}`).join('\n\n')
    const nextKids = gi >= 0 ? groups[gi].map((i) => children[i]) : []
    const isMany = doneKids.length > 1 || nextKids.length > 1
    this.instruct(
      parent.assigneeId,
      `${isMany ? t('staff.msg.stepReviewMany', { title: parent.title, next: nextKids.map((c) => `"${c.title}"(${this.hired.get(c.assigneeId ?? '')?.name ?? t('staff.msg.noAssignee')})`).join(', ') }) : t('staff.msg.stepReview', { title: parent.title, i: children.findIndex((c) => c.id === nextId), n: children.length, next: next?.title ?? '', name: nextName })}\n${this.ownerWords(parent)}\n\n${doneText}`,
      { kind: 'task', taskId: parent.id },
    )
  }

  /** 리더가 단계 검토를 마쳤다 (리더 턴 끝) — 다음 담당에게 넘긴다. 리더가 그 턴에 기획을 고쳐 다시 올렸으면 승인 때 넘긴다 */
  private handOff(parentId: string, leadNote: string) {
    const parent = this.tasks.get(parentId)
    if (!parent?.plan?.handoffFor || parent.plan.status !== 'approved') return
    this.saveTask({ ...parent, plan: handedOff(parent.plan, parent.plan.handoffFor), updatedAt: Date.now() })
    this.advancePlan(parentId, leadNote)
  }

  /** 카드 한 줄만 지운다 — 결과물·대화 기록은 남고, 하위 카드(parentId)도 보드에 남는다. 진행 중이면 먼저 멈춘다(stopTask와 같은 길) */
  deleteTask(taskId: string) {
    this.surfaceThreadOnlyOf([taskId])
    if (this.tasks.get(taskId)?.status === 'doing') this.stopTask(taskId)
    // 담당 퇴사로 할 일에 있던 기획(stopTask가 진행 중 카드만 다룬다)이어도 하던 하위 업무는 멈춘다 (quitPlan과 같게)
    for (const c of this.tasks.values()) if (c.parentId === taskId && c.status === 'doing') this.stopTask(c.id)
    // 절차에 이어진 카드면 절차도 멈춘다 — 단계를 하던 직원(process 출처라 stopTask가 못 멈춤)도 멈춰 다음 단계가 시작되지 않게
    for (const run of this.runs) if (run.taskId === taskId) this.haltRun(run.id)
    // 메모에서 시킨 업무면 노트 표시의 끝난 모양을 남긴다 (완료 후 정리 / 취소·삭제)
    this.memo.onTaskRemoved(taskId, this.tasks.get(taskId))
    db.deleteTaskRow(taskId)
    this.tasks.delete(taskId)
    this.leadAssigned.delete(taskId)
    this.quitUndo.delete(taskId)
    this.reopenedWhileStopping.delete(taskId)
    this.scheduleEmit()
  }

  /** 지울 업무에 이어진 '업무 대화방에만' 글을 단체방에도 보이게 한다 — 볼 곳이 없어져 두 곳 모두에서 사라지지 않게 (하위 카드만 지워도 같다) */
  private surfaceThreadOnlyOf(taskIds: readonly string[]) {
    const gone = new Set(taskIds)
    for (const m of db.threadOnlyChatsAfter(0)) {
      const id = threadTaskIdOf(m, (x) => x)
      if (!id || !gone.has(id)) continue
      const shown = db.updateChatMeta(m.id, (meta) => ({ ...meta, threadOnly: undefined }))
      if (shown) this.emit('chatUpdate', shown)
    }
  }

  /** 조건에 맞는 완료 카드를 한꺼번에 지운다 (개수 반환) — 미완료·연습·진행/대기 중 카드는 조건과 무관하게 남는다 */
  deleteTasks(cond: DeleteTasksCond): number {
    if (!cond || typeof cond !== 'object' || !Number.isFinite(Number(cond.olderThanDays)) || Number(cond.olderThanDays) < 1) throw new InvalidArgsError(t('officeMsg.errDeleteDays'))
    const busyTaskIds = new Set([...this.tasks.keys()].filter((id) => this.isBusyTask(id)))
    const doomed = selectDoneToDelete([...this.tasks.values()], cond, Date.now(), busyTaskIds)
    this.surfaceThreadOnlyOf(doomed.map((x) => x.id))
    for (const x of doomed) {
      this.memo.onTaskRemoved(x.id, x, 'cleanup')
      db.deleteTaskRow(x.id)
      this.tasks.delete(x.id)
      this.leadAssigned.delete(x.id)
    }
    if (doomed.length) this.scheduleEmit()
    return doomed.length
  }

  /** 중복 카드를 keep 하나로 — 시작 안 한 카드만 합친다 (기획·하위·진행 중·연습 카드는 그대로 둔다) */
  mergeTasks(keepId: string, mergeIds: string[]) {
    const keep = this.tasks.get(keepId)
    if (!keep || keep.isPractice) throw new InvalidArgsError(t('officeMsg.errKeepCard'))
    const merged = mergeIds
      .flatMap((id) => this.tasks.get(id) ?? [])
      .filter((x) => x.id !== keep.id && x.status === 'todo' && !x.isPractice && !x.plan && !x.parentId && !this.isBusyTask(x.id))
    if (merged.length === 0) throw new InvalidArgsError(t('officeMsg.errNoMergeCards'))
    const notes = merged.map((x) => [t('board.merge.from', { title: x.title }), x.detail.trim()].filter(Boolean).join('\n'))
    const attachments = [...(keep.attachments ?? []), ...merged.flatMap((x) => x.attachments ?? [])]
    this.saveTask({
      ...keep,
      detail: [keep.detail.trim(), ...notes].filter(Boolean).join('\n\n---\n'),
      teamId: keep.teamId ?? merged.find((x) => x.teamId)?.teamId ?? null,
      labId: keep.labId ?? merged.find((x) => x.labId)?.labId ?? null,
      ...(attachments.length ? { attachments } : {}),
      updatedAt: Date.now(),
    })
    // 메모 표시는 남는 카드로 옮긴 뒤 지운다 (그냥 지우면 '취소됨'으로 풀린다)
    this.memo.onTasksMerged(keep.id, merged.map((x) => x.id))
    for (const x of merged) this.deleteTask(x.id)
  }

  boardCleanupPlan(): BoardCleanupPlan {
    const busyTaskIds = new Set([...this.tasks.keys()].filter((id) => this.isBusyTask(id)))
    return planBoardCleanup({ tasks: [...this.tasks.values()], staff: [...this.hired.values()], labs: [...this.labs.values()], busyTaskIds, now: Date.now() })
  }

  /** 어느 직원이든 이 카드를 하고 있거나 대기열에 넣어 두었는지 */
  private isBusyTask(taskId: string) {
    return [...this.origins.values(), this.netParked.allOrigins()].some((list) => list.some((o) => o.kind === 'task' && o.taskId === taskId))
  }

  // ── 튜토리얼 연습 회사 ────────────────────────────────

  private hasPracticeData() {
    const all = [...this.hired.values(), ...this.teams.values(), ...this.labs.values(), ...this.tasks.values(), ...this.meetings]
    return all.some((x) => x.isPractice)
  }

  /** 연습 표시가 붙은 카드·회의·직원·랩·팀을 모두 지운다 (직원이 남긴 기록·단체방 글도) — 퇴사 안내 없이 조용히 */
  private clearPracticeData() {
    const staffIds = [...this.hired.values()].filter((s) => s.isPractice).map((s) => s.id)
    for (const t of [...this.tasks.values()]) {
      if (t.isPractice) this.deleteTask(t.id)
      else if (t.assigneeId && staffIds.includes(t.assigneeId)) this.saveTask({ ...t, assigneeId: null })
    }
    for (const m of this.meetings) if (m.isPractice) db.deleteMeetingRow(m.id)
    this.meetings = this.meetings.filter((m) => !m.isPractice)
    for (const id of staffIds) {
      this.manager.remove(id)
      this.dropOfficeTools(id)
      this.releaseBrowserFor(id)
      this.hired.delete(id)
      this.counters.delete(id)
      db.deleteStaff(id)
      for (const sc of [...this.schedules.values()]) if (sc.staffId === id) this.schedules.delete(sc.id)
    }
    db.deleteStaffTraces(staffIds)
    // 업무 연습에서 내가 보낸 지시 (연습 직원 글은 위에서 함께 지워진다)
    db.deletePracticeChats()
    for (const l of [...this.labs.values()]) {
      if (l.isPractice) this.deleteLab(l.id)
      else if (l.memberIds.some((m) => staffIds.includes(m))) this.saveLabObj({ ...l, memberIds: l.memberIds.filter((m) => !staffIds.includes(m)), leadId: l.leadId && staffIds.includes(l.leadId) ? null : l.leadId })
    }
    // 끝낸 연습 프로젝트도 함께 지운다
    for (const l of [...this.archivedLabs.values()]) if (l.isPractice) this.deleteLab(l.id)
    for (const team of [...this.teams.values()]) {
      if (team.isPractice) this.deleteTeam(team.id)
      else if (team.leadId && staffIds.includes(team.leadId)) this.updateTeam(team.id, { leadId: null })
    }
    this.scheduleEmit()
  }

  /** 직원이 맡고 있는 업무 카드에 이번 턴 사용량을 더한다 (여러 장이면 처음 맡은 카드 — 지금 하는 일) */
  private addTaskUsage(staffId: string, delta: { cost: number; tokensIn: number; tokensOut: number }) {
    const origin = (this.origins.get(staffId) ?? []).find((o) => o.kind === 'task')
    const t = origin?.kind === 'task' ? this.tasks.get(origin.taskId) : undefined
    const tokens = delta.tokensIn + delta.tokensOut
    if (!t || (tokens === 0 && delta.cost === 0)) return
    this.saveTask({ ...t, usage: { tokens: (t.usage?.tokens ?? 0) + tokens, costUsd: (t.usage?.costUsd ?? 0) + delta.cost } })
  }

  /** 업무 카드 저장 — 상태 보드 상태(work)는 여기서 보드 칸·대표 응답 대기 여부를 따라 함께 바꾼다 (상태를 바꾸는 곳은 이 한 곳) */
  /** isRestore: 그만두기 되돌리기 — 그만두기 전 모습 그대로라 '원래 상태'를 지우지 않는다 */
  private saveTask(t: Task, { isRestore = false } = {}) {
    // 메모에서 시킨 업무면 그 노트에 상태가 바뀌었을 수 있다고 알린다 (묶어서, 본문 없이)
    this.memoService?.onTaskChanged(t.id)
    // 맨 위 카드에 처음 요청을 채우고, 완료 보고(검토·완료)면 반영 안 된 요청 수를 맞춘다
    t = normalizeRequests(t)
    // 확인 대기·완료에서 벗어나면 전에 다시 열 때 남긴 '원래 상태'는 지난 것이다 — 남겨 두면 나중에 그 말을 뗄 때 일하는 카드가 옛 상태로 닫힌다.
    // 이번에 새로 붙는 요청(지금 다시 여는 말)의 값은 그대로 둔다
    // 끝난 카드를 다시 연 것뿐 아니라, 중지해 할 일이 된 카드·멈춘 기획을 다시 맡겨 시작할 때도 지난 값이다
    const prev = this.tasks.get(t.id)
    const isReopened = (prev?.status === 'review' || prev?.status === 'done') && t.status !== 'review' && t.status !== 'done'
    const isRestarted = (prev?.status === 'todo' && t.status === 'doing') || (prev?.plan?.isPaused && !t.plan?.isPaused && t.status === 'doing')
    // 대화에서 온 카드가 지금 새로 확인 대기에 들어가면 일부러 세운 것이다 (예전 버전이 쌓아 둔 카드는 새로 들어가는 게 아니라 표시가 없다)
    if (t.status === 'review' && prev?.status !== 'review' && t.fromChat) t = { ...t, needsReview: true }
    else if (t.status === 'done' && t.needsReview) {
      const { needsReview: _n, ...rest } = t
      t = rest
    }
    if (!isRestore && (isReopened || isRestarted) && t.requests) {
      const old = new Set(prev.requests?.map((r) => r.id))
      t = { ...t, requests: t.requests.map((r) => (old.has(r.id) ? { ...r, reopenedFrom: undefined } : r)) }
    }
    // 실패 표시는 할 일 칸에서만 — 다시 진행·검토·완료로 옮기면 지운다
    if (t.failure && t.status !== 'todo') {
      const { failure: _f, ...rest } = t
      t = rest
    }
    const cur = t.work ?? normalizeWork(null, this.tasks.get(t.id)?.status ?? t.status)
    const now = Date.now()
    const work = followTask(cur, t.status, this.isAwaitingUser(t), { now })
    if (work !== t.work) t = { ...t, work }
    // 단계 시각 기록 — 실제로 바뀐 때만 (첫 저장이면 시작 단계를 남긴다)
    const prevState = this.tasks.get(t.id)?.work?.state
    if (prevState !== work.state) t = { ...t, history: appendTaskHistory(t.history, work.state, now) }
    // 완료 보고 증거: 검토·완료로 들어가는 순간 한 번 계산해 남긴다 (표시만 — 거절·재지시 없음). 보고 글이 비면 계산하지 않는다
    if (prevState !== work.state && (work.state === 'review' || work.state === 'done') && prevState !== 'review' && prevState !== 'done' && t.result.trim()) {
      t = { ...t, evidence: evidenceOf({ result: t.result, hasCapture: this.captureTasks.has(t.id), artifacts: t.artifacts, resultFiles: t.resultFiles }) }
      this.captureTasks.delete(t.id)
    }
    db.upsertTask(t)
    this.tasks.set(t.id, t)
    if (t.status === 'done' && prev?.status !== 'done' && t.labId && this.office3d?.starts?.[t.labId]) this.payGoals()
    // 검토에 들어간 순간의 코드 버전을 남긴다 (git은 비동기라 저장 뒤에 채운다). 할 일·진행 중으로 돌아가면 그 회차는 무효.
    // 검토 중 대표 응답 대기를 마치고 돌아온 것은 같은 회차 — 기준을 다시 찍지 않는다
    const resumed = cur.state === 'awaitingUser' && (!!cur.reviewCommit || this.reviewRounds.has(t.id))
    if (work.state === 'review' && cur.state !== 'review' && !resumed) this.stampReviewCommit(t.id)
    else if (work.state === 'queued' || work.state === 'working') this.reviewRounds.delete(t.id)
    this.scheduleEmit()
  }

  /**
   * 대표 응답 대기: 대표 확인을 기다리는 기획안, 또는 담당 직원이 이 업무를 하다 올린 결재·질문이 남아 있을 때.
   * 이 업무에 묶인 결재·질문은 칸과 상관없이 본다(턴 끝 글 질문은 카드가 검토로 간 뒤, 재시작 복원은 할 일로 돌린 뒤에 올라온다)
   */
  private isAwaitingUser(t: Task) {
    if (t.status === 'done') return false
    if (t.status === 'doing' && t.plan?.status === 'waiting') return true
    const s = t.assigneeId ? this.hired.get(t.assigneeId) : undefined
    if (!s?.approvals.length) return false
    const open = new Set(s.approvals.map((a) => a.id))
    if (this.pending.some((p) => p.taskId === t.id && open.has(p.id))) return true
    return t.status === 'doing' && this.taskOriginOf(s.id) === t.id
  }

  /** 직원의 결재·질문이 생기거나 닫히면 그 직원이 맡은 (끝나지 않은) 업무의 대기 상태를 다시 맞춘다 */
  private syncAwaiting(staffId: string) {
    for (const t of this.tasks.values()) {
      if (t.assigneeId !== staffId || t.status === 'done') continue
      if ((t.work?.state === 'awaitingUser') !== this.isAwaitingUser(t)) this.saveTask(t)
    }
  }

  /**
   * 검토 회차마다 앱 전체에서 겹치지 않는 번호를 매겨, 조회가 끝났을 때 같은 회차일 때만 검토 커밋을 남긴다.
   * 조회 중에 완료·대표 응답 대기로 넘어가도 같은 회차라 남기고, 진행 중으로 돌아갔다가 다시 검토하면 옛 조회 결과는 버린다
   * (회차를 지웠다가 새로 매겨도 번호가 겹치지 않아야 한다)
   */
  private stampReviewCommit(taskId: string) {
    const round = ++this.reviewSeq
    this.reviewRounds.set(taskId, round)
    const assignee = this.tasks.get(taskId)?.assigneeId
    const cwd = assignee ? this.cwdOf(assignee) : null
    if (!cwd) return
    void headCommit(cwd).then((head) => {
      if (this.reviewRounds.get(taskId) !== round) return
      const t = this.tasks.get(taskId)
      if (head && t?.work && !t.work.reviewCommit && hasReviewRound(t.work.state)) this.saveTask({ ...t, work: { ...t.work, reviewCommit: head } })
    })
  }

  /** 결과물을 고쳐 다시 올리면, 이미 그 결과물을 가진 업무 카드·갤러리 카드도 새 버전으로 바꾼다
   * (검토로 넘어간 뒤 올리면 직원의 업무 출처가 없어 위에서 카드를 못 찾는다) */
  private bumpArtifactRefs(ref: ArtifactRef) {
    for (const task of this.tasks.values()) {
      const next = replaceArtifactRef(task.artifacts, ref)
      if (next) this.saveTask({ ...task, artifacts: next })
    }
    this.gallery = bumpGalleryRefs(this.gallery, ref, db.saveGalleryRow)
    this.emit('galleryChanged')
  }

  // ── 결과물 갤러리·데모데이 ─────────────────────────────

  private taskOriginOf(staffId: string): string | null {
    return (this.origins.get(staffId) ?? []).find((o): o is Extract<Origin, { kind: 'task' }> => o.kind === 'task')?.taskId ?? null
  }

  private galleryIo(): GalleryStoreIo {
    return { get: () => this.gallery, set: (l) => (this.gallery = l), save: db.saveGalleryRow, remove: db.deleteGalleryRow, emit: () => this.emit('galleryChanged'), max: GALLERY_LIMITS }
  }

  /** 업무 카드 없이(위임받은 일·대화 중) 올린 결과물·사진도 갤러리에 남긴다 — 한도·삭제·갱신 신호는 카드 있는 항목과 같다 */
  private recordLooseGallery(staffId: string, build: (list: GalleryEntry[], who: LooseGalleryWho, now: number) => { entry: GalleryEntry; absorbed: string | null } | null) {
    const s = this.hired.get(staffId)
    if (!s) return
    const r = build(this.gallery, { staffId, staffName: s.name, teamId: this.teamOf(staffId)?.id ?? null, labId: this.labsOf(staffId)[0]?.id ?? null }, Date.now())
    if (!r) return
    if (r.absorbed) {
      this.gallery = this.gallery.filter((e) => e.id !== r.absorbed)
      db.deleteGalleryRow(r.absorbed)
    }
    storeGalleryEntry(async () => ({ ...r.entry, origin: 'owner' }), this.galleryIo()).catch((e) => console.error('[office] recordLooseGallery', e))
  }

  // ── 메모 (docs/specs/memo.md) — 구현은 main/memo.ts ─────

  private memoService: MemoService | null = null

  private get memo(): MemoService {
    return (this.memoService ??= new MemoService(this.memoHost()))
  }

  /**
   * 메모 상태 판단용: 할 일 칸 카드가 아직 누군가의 손에 있나 — 인터넷 끊김/한도로 보관 중인 지시의 카드 · 대기 메시지로 이어질 카드 · 지금 하는 중.
   * (줄 서 있는 카드는 isWaitingTurn이 따로 본다.) 줄에도 이것에도 없는 '할 일' 카드는 아무도 하지 않는 '멈춤'이다
   */
  private isTaskHeld(taskId: string): boolean {
    const origins: Origin[] = [...this.origins.values()].flat()
    origins.push(...[...this.heldLocal.values()].flatMap((hs) => hs.map((h) => h.origin)), ...this.netParked.allOrigins())
    for (const id of this.hired.keys()) origins.push(...this.waitingMsgs.list(id).map((w) => w.origin))
    return cardIdsOf(origins).includes(taskId)
  }

  private memoHost(): MemoHost {
    return {
      now: () => Date.now(),
      task: (id) => this.tasks.get(id),
      staff: (id) => {
        const s = this.hired.get(id)
        return s && countsAsStaff(s) ? { id: s.id, name: s.name, teamId: this.teamOf(id)?.id ?? null, isPractice: Boolean(s.isPractice) } : undefined
      },
      isWaitingTurn: (taskId) => {
        const staffId = this.tasks.get(taskId)?.assigneeId
        return Boolean(staffId && this.queuedTaskIdsOf(staffId).includes(taskId))
      },
      isHeld: (taskId) => this.isTaskHeld(taskId),
      // 연습 카드가 아닌 새 카드 — 시작은 연결 기록을 남긴 뒤 startCard에서 (createTask의 start 옵션은 쓰지 않는다)
      // room을 함께 싣는다 — 안 실으면 '이 방의 업무'(cardRoom이 카드의 방만 본다)에서 빠진다
      createCard: (input) => this.createTask({ title: input.title, detail: input.detail, teamId: input.teamId, labId: input.labId ?? null, room: input.room, assigneeId: input.assigneeId }),
      roomTarget: (room) => this.memoRoomTarget(room),
      reportRoomOf: (staffId) => this.homeRoomOf(staffId) ?? GLOBAL_ROOM,
      roomName: (room) => this.roomNameOf(room),
      cardRoomOf: (taskId) => {
        const t = this.tasks.get(taskId)
        if (!t) return null
        return this.taskRoom(taskId) ?? (t.assigneeId ? this.homeRoomOf(t.assigneeId) : undefined) ?? GLOBAL_ROOM
      },
      startCard: (taskId, staffId) => this.assignTask(taskId, staffId),
      discardCard: (taskId) => this.deleteTask(taskId),
      deliverEdit: (taskId, text, tag) => this.memoDeliverEdit(taskId, text, tag),
      changed: (e) => this.emit('memoChanged', e),
    }
  }

  /** 방 이름 — 전체 방·빠른 대화 방·없어진 방은 null */
  private roomNameOf(room: string): string | null {
    return findRoom(room, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])?.name ?? null
  }

  /**
   * 단체방에 시킬 때 받을 리더와 카드에 맞출 팀·프로젝트 (docs/specs/memo.md 3-5):
   * 방의 지금 리더가 받고(그사이 리더가 바뀌어도 맞게 뒤쪽에서 정한다), 카드의 방은 리더의 소속 방이 아니라 고른 방이다.
   * 전체 방·없는 방·빠른 대화 방 → noRoom, 연습 방 → practiceRoom, 리더 없음·리더가 일을 받을 수 없음 → noLeader,
   * 리더에게 요금제 한도로 보류된 일이 있음 → leaderOverBudget (화면의 heldStaffIds와 같은 기준 — 회사 토큰 예산은 보지 않는다)
   */
  private memoRoomTarget(room: string): ReturnType<MemoHost['roomTarget']> {
    const teams = [...this.teams.values()]
    const labs = [...this.labs.values()]
    const groups = [...this.chatGroups.values()]
    const parsed = parseRoom(room)
    if (!parsed || parsed.kind === 'quick') return { ok: false, reason: 'noRoom' }
    const info = findRoom(room, teams, labs, groups)
    if (!info) {
      const practice = parsed.kind === 'team' ? teams.find((t) => t.id === parsed.id)?.isPractice : parsed.kind === 'lab' ? labs.find((l) => l.id === parsed.id)?.isPractice : false
      return { ok: false, reason: practice ? 'practiceRoom' : 'noRoom' }
    }
    const lead = info.leadId ? this.hired.get(info.leadId) : undefined
    if (!lead || !countsAsStaff(lead) || lead.isPractice) return { ok: false, reason: 'noLeader' }
    if (this.heldJobs.some((j) => j.staffId === lead.id)) return { ok: false, reason: 'leaderOverBudget' }
    // 팀 방은 그 팀, 프로젝트 방은 그 프로젝트(팀은 리더의 팀), 여러 팀 방은 리더의 팀 (팀 방 리더가 다른 팀 소속일 수 있어 방의 팀을 우선)
    const teamId = info.kind === 'team' ? info.team.id : (this.teamOf(lead.id)?.id ?? null)
    const labId = info.kind === 'lab' ? info.lab.id : null
    return { ok: true, staffId: lead.id, room: info.room, roomName: info.name, teamId, labId }
  }

  /**
   * 메모에서 고친 글을 그 업무의 수정 요청으로 붙이고 담당에게 전한다 (3-7 · 9-4).
   * 담당이 지금 그 카드를 하는 중이면 같은 카드의 이어 말하기로, 차례를 기다리는 카드면 시작할 때 받는 지시 끝에 붙인다.
   * 검토 칸이면 '다시 요청'과 같은 길(reworkTask)로 다시 맡긴다. 완료된 업무에는 보내지 않는다 (새로 시킨다)
   */
  private memoDeliverEdit(taskId: string, text: string, tag?: Record<string, string>): MemoDeliver {
    const task = this.tasks.get(taskId)
    if (!task || task.isPractice) return { ok: false, reason: 'noTask' }
    if (task.status === 'done') return { ok: false, reason: 'done' }
    const staffId = task.assigneeId
    if (!staffId || !this.hired.has(staffId)) return { ok: false, reason: 'noAssignee' }
    const lastRequestId = () => this.tasks.get(taskId)?.requests?.at(-1)?.id ?? ''
    if (task.status === 'review') {
      try {
        // 표식은 요청과 함께 저장한다 (전달 뒤 따로 저장하면 그 저장만 실패할 때 같은 글이 두 번 간다)
        this.reworkTask(taskId, text, tag)
      } catch (e) {
        // 담당이 지금 맡을 수 없는 경우(퇴사·빠른 대화 등) — 요청을 붙이지 않고 알린다
        if (e instanceof InvalidArgsError) return { ok: false, reason: 'noAssignee' }
        throw e
      }
      return { ok: true, requestId: lastRequestId() }
    }
    const staff = this.hired.get(staffId)
    if (!staff || staff.isPractice) return { ok: false, reason: 'noAssignee' }
    // 시작 전 카드: 담당 줄(taskQueue)과 인터넷 끊김으로 보관한 줄(netParked)을 함께 본다. 취합 차례 항목은 시작 전 카드가 아니다 —
    // sendAggregate()는 detail·context를 읽지 않으므로 '그 밖의 길'로 담당에게 직접 전한다
    const entry = [...(this.taskQueue.get(staffId) ?? []), ...(this.netParked.peek(staffId)?.queued ?? [])].find((q) => q.taskId === taskId && !q.isAggregate)
    const isWorking = this.isWorkingOn(staffId, taskId)
    // 아직 시작하지 않은 카드(실패해 돌아온 것 등) — 다시 맡길 때 받는 내용에 고친 글을 이어 붙인다
    const isIdle = !isWorking && !entry && task.status === 'todo'
    const req = { ...makeRequest({ kind: 'change', text, at: Date.now(), toStaffId: staffId, ...(task.room !== undefined ? { room: task.room } : {}) }), ...(tag ? { memoEdit: tag } : {}) }
    // 표식(요청)은 글이 담당에게 간 뒤에만 남긴다 — 보내다 오류가 나면 표식이 없어 다시 보낼 때 그대로 전달된다.
    // 시작할 때 받는 내용(detail)에 붙이는 길은 요청과 detail을 한 번에 저장한다 (둘 중 하나만 남지 않게).
    // 직원에게 보낸 뒤 요청 저장만 실패하는 좁은 경우는 글을 잃지 않게 한 번 더 보내는 쪽으로 남는다
    if (isWorking) {
      this.instruct(staffId, text, { kind: 'task', taskId })
      this.addRequest(taskId, req)
    } else if (entry || isIdle) {
      // 차례를 기다리는 카드도 detail에 붙인다 — 메모리 대기열의 context에만 붙이면 멈추거나 앱을 껐다 켠 뒤 다시 맡길 때 사라진다.
      // 차례가 오면 assignTask가 그때의 detail을 읽어 시작하므로 context에는 넣지 않는다 (두 번 들어가지 않게)
      this.addRequest(taskId, req, { detail: `${task.detail}\n\n---\n${text}` })
    } else {
      // 담당이 지금 이 카드를 하는 중도, 기다리는 중도 아닌 진행 중 카드(계획 확인 대기·하위 업무 진행 중 등) — 단체방에서 업무에 붙은 말과 같은 규칙으로 전한다:
      // 요청 id 안내를 붙이고 이 카드의 일로 잇는다(카드가 먼저 닫히지 않게). 담당이 다른 일을 하는 중이면 끊지 않고 대기 메시지로 그 뒤에 보낸다
      const note = `\n\n${t('staff.msg.requestLinkedSelf', { title: task.title, requestId: req.id })}`
      // 방 없는 업무(메모로 시킨 일)는 처음 보고가 담당의 소속 방에 올라갔으니 답도 같은 방으로
      // 취합 차례를 기다리는 카드도 카드에 잇는다 — 턴 끝 pendingCards가 취합 항목을 세어 카드가 닫히지 않는다
      const origin: Origin = { kind: 'chat', room: this.taskRoom(taskId) ?? this.homeRoomOf(staffId) ?? GLOBAL_ROOM, cardId: taskId }
      // 인터넷 끊김으로 보관 중이면 대표가 직접 보낸 말처럼 보관을 풀지 않는다 — 보류해 두었다가 연결이 돌아와 이어 간 뒤에 보낸다
      if (this.netParked.has(staffId)) this.instruct(staffId, `${text}${note}`, origin)
      else this.instructFromPanel(staffId, `${text}${note}`, [], origin)
      this.addRequest(taskId, req)
    }
    return { ok: true, requestId: req.id }
  }

  memoList(): MemoNoteSummary[] {
    return this.memo.list()
  }
  memoGet(id: string): MemoNoteDetail | null {
    return this.memo.get(id)
  }
  memoSave(input: MemoSaveInput): MemoSaveResult {
    return this.memo.save(input)
  }
  memoDelete(id: string): MemoNote | null {
    return this.memo.delete(id)
  }
  memoRestore(id: string): MemoNote | null {
    return this.memo.restore(id)
  }
  memoPurge(id: string): boolean {
    return this.memo.purge(id)
  }
  memoClaim(input: MemoClaimInput): MemoClaimResult {
    return this.memo.claim(input)
  }
  memoRelease(noteId: string, device: MemoDeviceRef): void {
    this.memo.release(noteId, device)
  }
  memoAssign(input: MemoAssignInput): MemoAssignResult {
    return this.memo.assign(input)
  }
  memoUnmark(noteId: string, linkId: string): MemoUnmarkResult {
    return this.memo.unmark(noteId, linkId)
  }
  memoSendEdit(input: MemoSendEditInput): MemoSendEditResult {
    return this.memo.sendEdit(input)
  }

  galleryList(): GalleryEntry[] {
    return this.gallery
  }

  deleteGalleryEntry(id: string) {
    this.gallery = this.gallery.filter((e) => e.id !== id)
    db.deleteGalleryRow(id)
    this.emit('galleryChanged')
  }

  /** 업무 카드가 검토로 넘어가면 보고·캡처·바뀐 파일을 한 장으로 남긴다 (같은 카드를 다시 끝내면 덮어쓴다) */
  private async recordGallery(task: Task, s: db.StoredStaff, report: string) {
    try {
      const since = this.taskStartedAt.get(task.id) ?? task.createdAt
      this.taskStartedAt.delete(task.id)
      const images = db
        .logsSince(s.id, since)
        .flatMap((l) => l.attachments ?? [])
        .filter(isImageAttachment)
        .slice(-GALLERY_IMAGES_MAX)
      const docs = collectDocArtifacts(this.tasks.get(task.id)?.resultFiles ?? task.resultFiles).map(({ docKind: _k, ...f }) => f as Attachment)
      await storeGalleryEntry(
        async () => {
          const revert = await this.revertPlan(s.id).catch(() => null)
          const files = (revert?.available ? revert.files : []).slice(0, GALLERY_FILES_MAX).map((f) => ({ path: f.path, added: f.additions, removed: f.deletions }))
          return {
            id: task.id,
            title: task.title,
            staffId: s.id,
            staffName: s.name,
            teamId: task.teamId ?? this.teamOf(s.id)?.id ?? null,
            labId: task.labId,
            summary: summarize(maskSecrets(report)),
            body: galleryBody(maskSecrets(report)),
            links: extractLinks(report),
            images,
            ...((this.tasks.get(task.id)?.artifacts ?? task.artifacts)?.length ? { artifacts: this.tasks.get(task.id)?.artifacts ?? task.artifacts } : {}),
            ...(docs.length ? { docs } : {}),
            files,
            finishedAt: Date.now(),
            startedAt: since,
            ...(task.fromChat ? { fromChat: task.fromChat } : {}),
            ...(task.room !== undefined ? { room: task.room } : {}),
            origin: task.meetingId ? 'meeting' : 'owner',
          }
        },
        this.galleryIo(),
      )
    } catch (e) {
      console.error('[office] recordGallery', e)
    }
  }

  runDemoDayNow() {
    this.runDemoDay(new Date())
  }

  /** 데모데이를 시작하지 않고 발표 대상·순서만 (runDemoDay와 같은 기준). 지난 데모데이 시각도 바꾸지 않는다 */
  demoDayPreview(): DemoDayPreview {
    const isRunning = this.isDemoRunning || this.meetings.some((m) => m.kind === 'demo' && isMeetingLive(m))
    return demoDayPreview(this.gallery, this.demoDayLast?.at ?? null, Date.now(), isRunning)
  }

  private runDemoDayIfDue() {
    const now = new Date()
    if (isDemoDue(this.settings.demoDay, this.demoDayLast?.date ?? null, now)) this.runDemoDay(now)
  }

  /** 데모데이: 지난번 이후 끝낸 업무를 직원별로 회의실에서 차례로 보여 주고(작업물 사진 첨부, 직원별 haiku 한 번 AI 발표 — 설정에서 끄면 정해진 문장·토큰 0), 단체방에 요약·대표 사진·갤러리 링크를 올린다 */
  private runDemoDay(now: Date) {
    if (this.isDemoRunning || this.meetings.some((m) => m.kind === 'demo' && isMeetingLive(m))) return void this.postChat(OFFICE_SENDER, t('gallery.demo.already'))
    const entries = demoEntries(this.gallery, this.demoDayLast?.at ?? null, now.getTime())
    this.demoDayLast = { date: dateKeyOf(now), at: now.getTime() }
    db.saveDemoDayLast(this.demoDayLast)
    const link = `[${t('gallery.demo.link')}](#view=gallery)`
    if (entries.length === 0) {
      this.postChat('me', `🎬 ${t('gallery.demo.empty')}\n${link}`)
      return
    }
    const groups = groupByStaff(entries)
    const summary = demoSummary(entries)
    const meeting: Meeting = {
      id: crypto.randomUUID(),
      topic: t('gallery.demo.topic', { date: fmtDate(now, { month: 'numeric', day: 'numeric' }) }),
      participantIds: groups.map((g) => g.staffId).filter((id) => this.isCountedStaff(id)).slice(0, meetingRoomOf(this.company().level).capacity),
      rounds: 1,
      status: 'running',
      messages: [],
      summary: '',
      createdAt: now.getTime(),
      kind: 'demo',
    }
    meeting.demo = { presenterId: null, phase: 'enter', slides: [], cardTitle: '', index: 0, total: groups.length, startedAt: now.getTime(), durationMs: demoPhaseMs('enter'), mvpId: null }
    this.meetings = [meeting, ...this.meetings].slice(0, MEETING_KEEP)
    db.saveMeeting(meeting)
    this.postChat('me', `🎬 ${t('gallery.demo.start')}`)
    this.scheduleEmit()
    const total = groups.length
    // 끝내기·중단 신호가 오면 남은 시간을 기다리지 않고 바로 깨어난다 (0.5초 단위로 확인, 타이머는 항상 정리)
    const wait = async (ms: number) => {
      const until = Date.now() + ms
      while (Date.now() < until && isLive()) await new Promise<void>((r) => setTimeout(r, Math.min(500, Math.max(0, until - Date.now()))))
    }
    const isLive = () => {
      const m = this.meetings.find((x) => x.id === meeting.id)
      return m && m.status === 'running' && !this.meetingStops.get(m.id) ? m : null
    }
    const setStage = (m: Meeting, patch: Partial<DemoStage> & { phase: DemoPhase }, ms: number) => {
      m.demo = { ...(m.demo as DemoStage), ...patch, startedAt: Date.now(), durationMs: ms }
      db.saveMeeting(m)
      this.scheduleEmit()
    }
    const run = async () => {
      this.isDemoRunning = true
      try {
        await body()
      } finally {
        this.isDemoRunning = false
        // 오류·중단으로 빠져나왔는데 아직 진행 중이면 반드시 마무리한다
        const m = this.meetings.find((x) => x.id === meeting.id)
        this.meetingStops.delete(meeting.id)
        if (m && m.status === 'running') {
          m.status = 'done'
          m.summary = m.summary || summary
          if (m.demo) m.demo = { ...m.demo, presenterId: null, phase: 'remark', slides: [], cardTitle: '', startedAt: Date.now(), durationMs: 0 }
          db.saveMeeting(m)
          this.scheduleEmit()
        }
      }
    }
    const body = async () => {
      for (let i = 0; i < total; i++) {
        const g = groups[i]
        let m = isLive()
        if (!m) break
        const slides = demoImages(g.items)
        // 걸어 나오는 동안 발표 문장을 미리 만든다 (haiku 한 번)
        const speech = this.demoSpeech(meeting.id, g.staffId, g.items)
        setStage(m, { presenterId: g.staffId, phase: 'enter', slides, cardTitle: g.items[0]?.title ?? '', index: i + 1, total }, demoPhaseMs('enter'))
        const [text] = await Promise.all([speech, wait(demoPhaseMs('enter'))])
        m = isLive()
        if (!m) break
        m.messages.push({ staffId: this.hired.has(g.staffId) ? g.staffId : null, name: g.staffName, text, ts: Date.now(), ...(slides.length ? { attachments: slides } : {}) })
        setStage(m, { phase: 'present' }, demoPhaseMs('present', text))
        await wait(demoPhaseMs('present', text))
        m = isLive()
        if (!m) break
        setStage(m, { phase: 'clap' }, demoPhaseMs('clap'))
        await wait(demoPhaseMs('clap'))
      }
      let m = this.meetings.find((x) => x.id === meeting.id)
      if (!m || m.status !== 'running') return
      // 끝내기 신호는 마무리할 때까지 지우지 않는다 (총평 AI·대기 도중에 들어온 신호도 반영하려고 다시 읽는다 — 지우는 건 run의 finally)
      let remark = this.meetingStops.get(m.id) ? null : await this.demoLeadRemark(m.id, groups, entries.length)
      m = this.meetings.find((x) => x.id === meeting.id)
      if (!m || m.status !== 'running') return
      if (this.meetingStops.get(m.id)) remark = null
      if (remark) {
        m.messages.push({ staffId: remark.id, name: remark.name, text: remark.text, ts: Date.now() })
        setStage(m, { presenterId: remark.id, phase: 'remark', slides: [], cardTitle: '' }, demoPhaseMs('remark'))
        await wait(demoPhaseMs('remark'))
        m = this.meetings.find((x) => x.id === meeting.id)
        if (!m || m.status !== 'running') return
      }
      const stop = this.meetingStops.get(m.id)
      const end = demoOutcome(stop, remark)
      remark = end.remark
      m.status = end.status
      m.summary = remark ? `${summary}\n\n💬 ${remark.name}: ${remark.text}` : summary
      if (m.demo) m.demo = { ...m.demo, presenterId: null, phase: 'remark', startedAt: Date.now(), durationMs: 0 }
      db.saveMeeting(m)
      if (end.isSaved) this.postChat('me', `🎬 ${m.summary}\n${link}`.slice(0, CHAT_TEXT_MAX * 2), demoCoverImages(entries))
      this.scheduleEmit()
    }
    void run().catch((e) => console.error('[office] demoDay', e))
  }

  /** 창을 닫으면(맥 Dock·윈도우 트레이에 남아 PC는 계속 돈다) 진행 중인 데모데이를 정리해 끝낸다 — 다시 열었을 때 발표가 이어지지 않게 */
  endLiveDemos() {
    for (const m of this.meetings) if (m.kind === 'demo' && isMeetingLive(m)) this.endMeeting(m.id, 'wrapup')
  }

  /** 대표가 직원 패널을 열어 보고를 확인했다 — 안 읽은 보고 배지를 지운다 (지울 게 없으면 저장·알림 없음) */
  markReportsRead(staffId: string) {
    const next = clearUnread(this.unreadReports, staffId)
    if (next === this.unreadReports) return
    this.unreadReports = next
    db.saveUnreadReports(next)
    this.scheduleEmit()
  }

  /** 대표 반응: 박수·MVP는 칭찬 배지(회의당 MVP 1명, 단체방 축하), 한마디는 지식 창고 피드백. AI 호출 없음 */
  demoReact(meetingId: string, staffId: string, kind: DemoReaction, text?: string) {
    const m = this.meetings.find((x) => x.id === meetingId)
    if (!m || m.kind !== 'demo' || !m.demo) throw new InvalidArgsError(t('gallery.demo.error.noMeeting'))
    if (!DEMO_REACTIONS.includes(kind) || !m.participantIds.includes(staffId)) throw new InvalidArgsError(t('gallery.demo.error.invalid'))
    const name = this.hired.get(staffId)?.name ?? m.messages.find((x) => x.staffId === staffId)?.name ?? ''
    if (kind === 'comment') {
      const body = (text ?? '').trim().slice(0, DEMO_COMMENT_MAX)
      if (!body) throw new InvalidArgsError(t('gallery.demo.error.emptyComment'))
      this.saveKnowledge({ kind: 'feedback', title: t('gallery.demo.feedbackTitle', { name }), body, tags: ['demoday'] })
      return
    }
    if (kind === 'mvp') {
      if (m.demo.mvpId) throw new InvalidArgsError(t('gallery.demo.error.mvpDone'))
      m.demo = { ...m.demo, mvpId: staffId }
      db.saveMeeting(m)
      this.postChat('me', `🏆 ${t('gallery.demo.mvpChat', { name })}`)
    }
    this.praise[staffId] = addPraise(this.praise[staffId], kind)
    db.savePraise(this.praise)
    this.scheduleEmit()
  }

  /** AI 발표를 쓸 수 있는지: 설정이 켜져 있고 플랜 사용량 보류 중이 아닐 때 */
  private canDemoAi() {
    return this.settings.demoDay.isAi && !this.anyHold().isHeld
  }

  /** 데모데이용 AI 호출 — 응답이 안 오면 DEMO_AI_TIMEOUT_MS 뒤에 끊고 실패로 처리한다 (진행이 영영 멈추지 않게) */
  private async askDemoOnce(meetingId: string, staff: db.StoredStaff, opts: Omit<Parameters<typeof askOnce>[0], 'abortController'>) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), DEMO_AI_TIMEOUT_MS)
    // 끝내기가 오면 endMeeting이 이 회의의 호출을 바로 끊는다
    const set = this.demoAborts.get(meetingId) ?? new Set<AbortController>()
    set.add(ac)
    this.demoAborts.set(meetingId, set)
    try {
      return await abortable(askAsProvider(staff.provider, staff.model, { ...opts, abortController: ac }), ac)
    } finally {
      clearTimeout(timer)
      set.delete(ac)
      if (!set.size) this.demoAborts.delete(meetingId)
    }
  }

  /** 직원 한 명의 발표 문장 — haiku 한 번 (입력은 갤러리 요약만). 꺼짐·보류·실패·빈 답이면 정해진 문장 */
  private async demoSpeech(meetingId: string, staffId: string, items: GalleryEntry[]): Promise<string> {
    const fallback = demoLine(items)
    const s = this.hired.get(staffId)
    if (!s || !this.canDemoAi()) return fallback
    try {
      const r = await this.askDemoOnce(meetingId, s, {
        cwd: os.homedir(),
        tier: 'light',
        system: `당신은 ${s.name}(${s.role})입니다. ${s.systemPrompt}\n성격: ${temperText(s.id)}. (위 업무 지침에 말투가 적혀 있으면 그 말투가 먼저입니다)\n데모데이 발표장에서 동료들에게 자기가 끝낸 일을 발표합니다. 2~4문장, 성격이 드러나는 자기 말투로, 무엇을 했고 결과가 뭔지만 말하세요. 인사·목록·제목 없이 발표 문장만 출력합니다. 적혀 있지 않은 결과나 숫자를 지어내지 않습니다.\n${t('staff.language')}`,
        prompt: demoPresentInput(items),
        onRateLimit: (info) => this.onRateLimit(info),
      })
      this.recordUsage(staffId, r)
      return cleanSpeech(r.text) ?? fallback
    } catch {
      return fallback
    }
  }

  /** 리드의 한 줄 총평 (데모데이 끝). AI 꺼짐·보류·실패·리드 없음이면 null → 기존 요약만 */
  private async demoLeadRemark(meetingId: string, groups: { staffName: string; items: GalleryEntry[] }[], count: number): Promise<{ id: string; name: string; text: string } | null> {
    const lead = [...this.teams.values()].map((tm) => (tm.leadId ? this.hired.get(tm.leadId) : undefined)).find(Boolean)
    if (!lead || !this.canDemoAi()) return null
    try {
      const r = await this.askDemoOnce(meetingId, lead, {
        cwd: os.homedir(),
        tier: 'light',
        system: `당신은 ${lead.name}(${lead.role})입니다. ${lead.systemPrompt}\n성격: ${temperText(lead.id)}. (위 업무 지침에 말투가 적혀 있으면 그 말투가 먼저입니다)\n데모데이를 마치며 팀에 한 줄(한 문장) 총평을 합니다. 따뜻하고 구체적으로, 인사·목록 없이 문장만 출력합니다. 발표자에 당신도 있으면 자기 일은 '저'로 말하고 자신을 남처럼 칭찬하지 않습니다.\n${t('staff.language')}`,
        prompt: groups.map((g) => `${g.staffName}: ${g.items.slice(0, 3).map((e) => e.title).join(', ')}`).join('\n').slice(0, 1500) + `\n(총 ${count}건)`,
        onRateLimit: (info) => this.onRateLimit(info),
      })
      this.recordUsage(lead.id, r)
      const text = cleanSpeech(r.text, 200)
      return text ? { id: lead.id, name: lead.name, text } : null
    } catch {
      return null
    }
  }

  // ── 회의실 ────────────────────────────────────────────

  startMeeting(input: { topic: string; participantIds: string[]; rounds: number }): Meeting {
    const meeting: Meeting = {
      id: crypto.randomUUID(),
      topic: input.topic,
      // 회의실 크기(레벨별 최대 인원)를 넘으면 앞에서부터 그만큼만
      // 연습 회의(연습 직원)는 아래에서 따로 받는다 — 빠른 대화 임시 직원만 뺀다
      participantIds: [...new Set(input.participantIds)].filter((id) => this.hired.get(id)?.isPractice || this.isCountedStaff(id)).slice(0, meetingRoomOf(this.company().level).capacity),
      rounds: input.rounds,
      status: 'running',
      messages: [],
      summary: '',
      createdAt: Date.now(),
    }
    if (meeting.participantIds.some((id) => this.hired.get(id)?.isPractice)) return this.startPracticeMeeting(meeting)
    meeting.participantIds = meeting.participantIds.filter((id) => this.isCountedStaff(id))
    this.meetings = [meeting, ...this.meetings].slice(0, MEETING_KEEP)
    db.saveMeeting(meeting)
    this.postChat('me', `📋 회의 시작: ${meeting.topic}`)
    this.scheduleEmit()
    void this.runMeeting(meeting)
    return meeting
  }

  /** 연습 직원이 낀 회의는 AI 대신 튜토리얼 대본이 발언한다. 튜토리얼이 받지 않으면(회의 단계가 아님) 바로 닫는다 */
  private startPracticeMeeting(meeting: Meeting) {
    const practice: Meeting = { ...meeting, isPractice: true }
    this.meetings = [practice, ...this.meetings].slice(0, MEETING_KEEP)
    db.saveMeeting(practice)
    if (!this.tutorial.notify('meetingStarted', practice.id)) {
      practice.status = 'stopped'
      db.saveMeeting(practice)
    }
    this.scheduleEmit()
    return practice
  }

  private meetingPeople(m: Meeting) {
    return m.participantIds.map((id) => this.hired.get(id)).filter((s): s is db.StoredStaff => Boolean(s))
  }

  /** 회의 기획안을 다시 올릴 때 담당 후보: 그 회의 참석자 (회의 기록이 지워졌으면 처음 기획안의 담당자) */
  private meetingPlanPeople(task: Task) {
    const m = this.meetings.find((x) => x.id === task.meetingId)
    const ids = m ? m.participantIds : (task.plan?.subtasks ?? []).flatMap((st) => (st.assigneeId ? [st.assigneeId] : []))
    return ids.map((id) => this.hired.get(id)).filter((s): s is db.StoredStaff => Boolean(s))
  }

  /** 진행자 = 팀장·랩 리드인 참석자, 없으면 첫 참석자. 회의록을 쓰고 위임된 결정을 정하고, 회의 결과(결재·결과물)를 맡는다 */
  private chairOf(people: db.StoredStaff[]): db.StoredStaff | undefined {
    return people.find((p) => this.teamOf(p.id)?.leadId === p.id || this.labsOf(p.id).some((l) => l.leadId === p.id)) ?? people[0]
  }

  private async runMeeting(m: Meeting) {
    const people = this.meetingPeople(m)
    m.decisions = m.decisions ?? []
    const chair = this.chairOf(people)
    const transcript = () => {
      const decided = decisionsContext(m)
      return [m.messages.map((x) => `${x.name}: ${x.text}`).join('\n') || '(아직 발언 없음)', decided && `\n${decided}`].filter(Boolean).join('\n')
    }
    try {
      rounds: for (let round = 0; round < m.rounds; round++) {
        let nothing = 0
        for (const p of people) {
          if (this.meetingStops.has(m.id)) break rounds
          this.patch(p.id, { activity: t('officeMsg.meetingPrep') })
          const canAsk = m.decisions.length < MEETING_DECISIONS_MAX
          const r = await askAsProvider(p.provider, p.model, {
            cwd: p.cwd,
            tier: 'standard',
            system: [
              `당신은 ${p.name}(${p.role})입니다. ${p.systemPrompt}`,
              t('staff.language'),
              '사무실 회의에 참석 중입니다. 자기 직무 관점에서 2~4문장으로 짧게 말하세요. 다른 사람 의견에 동의·반박·보완하세요.',
              canAsk
                ? '대표(사용자)의 판단이 꼭 필요한 결정(방향·범위·우선순위·비용처럼 직원끼리 정하면 안 되는 것)이 있을 때만, 발언 맨 끝 줄에 `[결정 요청] 질문 | 선택지1 | 선택지2 | 선택지3` 형식으로 하나만 남기세요. 사소한 건 묻지 말고, 이미 대표가 결정한 건 다시 묻지 마세요.'
                : '대표에게 더 묻지 말고, 이미 내린 결정을 따르세요.',
              // 첫 바퀴는 모두 말하고, 다음부터는 이야기가 정리되면 바로 끝낸다
              round > 0 ? `앞에서 나온 말을 되풀이하지 마세요. 새로 더할 의견·반박이 없으면 다른 말 없이 ${MEETING_NOTHING_MARK}만 쓰세요.` : '',
            ]
              .filter(Boolean)
              .join('\n'),
            prompt: `회의 주제: ${m.topic}\n\n지금까지:\n${transcript()}\n\n${p.name}로서 발언하세요.`,
          })
          this.recordUsage(p.id, r)
          const said = splitDecision(r.text)
          const { decision } = said
          const isNothing = round > 0 && !decision && said.text.includes(MEETING_NOTHING_MARK)
          if (isNothing) nothing++
          const text = isNothing ? said.text.replaceAll(MEETING_NOTHING_MARK, '').trim() || t('officeMsg.meetingNothing') : said.text
          m.messages.push({ staffId: p.id, name: p.name, text: (text || '(발언 없음)') + (r.usedFallback ? t('meeting.fallbackNote') : ''), ts: Date.now() })
          this.patch(p.id, { activity: text.slice(0, 80) })
          db.saveMeeting(m)
          this.scheduleEmit()
          if (decision && canAsk) {
            const d = await this.askDecision(m, p, decision)
            // 정리하고 끝내기 중이어도 회의록에 들어가도록 정한다 (그냥 끝내기면 생략)
            if (d.kind === 'delegated' && chair && this.meetingStops.get(m.id) !== 'discard') await this.decideDelegated(m, d, chair, transcript())
          }
        }
        if (isMeetingSettled(nothing, people.length)) break
      }
      // "그냥 끝내기"거나 아직 아무도 말하지 않았으면 회의록·결과 카드 없이 끝낸다
      const isDiscarded = this.meetingStops.get(m.id) === 'discard' || (this.meetingStops.has(m.id) && m.messages.length === 0)
      if (isDiscarded) {
        m.status = 'stopped'
        m.summary = t('officeMsg.meetingEnded')
      } else if (chair) {
        // 화면이 "회의록 쓰는 중"을 알 수 있게 (끝내기 신호는 이 메모리에만 있다)
        m.phase = 'minutes'
        db.saveMeeting(m)
        this.scheduleEmit()
        const names = people.map((p) => `${p.name}(${p.role})`).join(', ')
        const r = await askAsProvider(chair.provider, chair.model, {
          cwd: chair.cwd,
          tier: 'standard',
          system: '회의록 작성자입니다. 한국어로 간결하게 씁니다.',
          prompt: `회의 주제: ${m.topic}\n참석자: ${names}\n\n${transcript()}\n\n아래 형식으로 회의록을 써 주세요. 대표가 내린 결정·위임 결정은 앱이 따로 붙이니 쓰지 마세요.\n결론: (한두 문장)\n합의 사항:\n- (참석자끼리 합의한 내용, 없으면 "없음")\n할 일:\n- [할 일] 제목 (담당: 참석자 이름 중 한 명)\n할 일이 없으면 "할 일: 없음".`,
        })
        this.recordUsage(chair.id, r)
        // 결정은 AI가 다시 쓰지 않는다 — 저장된 결정으로 앱이 만든 섹션을 회의록 뒤에 붙인다
        const decisions = m.decisions.length ? decisionSections(m) : ''
        m.summary = [r.text.trim(), decisions].filter(Boolean).join('\n\n')
        // 아래에서 앱이 바로 정리한다: 할 일이 있으면 결재함에(승인 전엔 아무 일도 시작하지 않는다), 없으면 회의록만. 못 하면 pending으로 남아 대표가 고른다
        m.outcome = { state: 'pending', at: Date.now() }
      }
      if (!isDiscarded) {
        m.status = 'done'
        this.postChat(chair?.id ?? 'me', t('officeMsg.minutes', { topic: m.topic, summary: m.summary }).slice(0, CHAT_TEXT_MAX * 2), undefined, undefined, this.homeOrGlobal(chair?.id ?? 'me'))
      }
    } catch (e) {
      m.status = 'failed'
      m.summary = t('officeMsg.meetingAborted', { error: String(e) })
    }
    this.meetingStops.delete(m.id)
    delete m.phase
    for (const p of people) this.patch(p.id, { activity: '' })
    db.saveMeeting(m)
    if (m.status === 'done') this.resolveMeetingOutcome(m.id, autoOutcome(m.summary))
    this.scheduleEmit()
  }

  /** 회의를 멈추고 대표의 답을 기다린다 */
  private askDecision(m: Meeting, p: db.StoredStaff, { question, options, raw }: { question: string; options: string[]; raw: string }) {
    const decision: MeetingDecision = { id: crypto.randomUUID(), askedBy: p.id, askedByName: p.name, question, options, answer: null, ts: Date.now(), raw }
    m.decisions = [...(m.decisions ?? []), decision]
    m.status = 'waiting'
    db.saveMeeting(m)
    this.patch(p.id, { activity: t('officeMsg.meetingDecideAct', { question }).slice(0, 80) })
    this.postChat(p.id, t('officeMsg.meetingAsk', { topic: m.topic, question: `${question}${options.length ? ` (${options.join(' / ')})` : ''}` }), undefined, undefined, this.homeOrGlobal(p.id))
    this.emit('notify', { title: t('notify.meetingDecision', { topic: m.topic }), body: question.slice(0, 120), staffId: p.id })
    this.scheduleEmit()
    return new Promise<MeetingDecision>((resolve) => {
      this.pendingDecisions.set(decision.id, (answer, ended) => {
        recordAnswer(decision, answer, Boolean(ended), Date.now())
        m.status = 'running'
        db.saveMeeting(m)
        if (!this.meetingStops.has(m.id)) this.postChat('me', t('officeMsg.meetingDecided', { question, answer: answer || t('officeMsg.meetingDecideForMe') }))
        this.scheduleEmit()
        resolve(decision)
      })
    })
  }

  /** 대표가 "알아서 정해"라고 한 결정을 진행자가 바로 한 번 정한다 — 결정자·최종 선택·이유를 남기고 다음 발언부터 그 값을 따른다 */
  private async decideDelegated(m: Meeting, d: MeetingDecision, chair: db.StoredStaff, transcript: string) {
    this.patch(chair.id, { activity: t('officeMsg.meetingDelegating') })
    this.scheduleEmit()
    try {
      const r = await askAsProvider(chair.provider, chair.model, {
        cwd: chair.cwd,
        tier: 'standard',
        system: `당신은 ${chair.name}(${chair.role})이고 이 회의의 진행자입니다. ${chair.systemPrompt}\n${t('staff.language')}`,
        prompt: `회의 주제: ${m.topic}\n\n지금까지:\n${transcript}\n\n${delegatedPrompt(d.question, d.options)}`,
      })
      this.recordUsage(chair.id, r)
      const picked = parseDelegatedChoice(r.text, d.options)
      if (!picked) return
      recordDelegated(d, chair, picked, Date.now())
      db.saveMeeting(m)
      this.postChat(chair.id, t('officeMsg.meetingDelegated', { name: chair.name, question: d.question, choice: `${picked.choice}${picked.reason ? ` — ${picked.reason}` : ''}` }).slice(0, CHAT_TEXT_MAX), undefined, undefined, this.homeOrGlobal(chair.id))
    } catch {
      // 정하지 못하면 "위임 · 아직 정하지 않음"으로 남고 회의는 이어진다
    } finally {
      this.patch(chair.id, { activity: '' })
      this.scheduleEmit()
    }
  }

  answerMeetingDecision(meetingId: string, decisionId: string, answer: string) {
    const resolve = this.pendingDecisions.get(decisionId)
    if (!resolve || !this.meetings.some((m) => m.id === meetingId)) return
    this.pendingDecisions.delete(decisionId)
    // 대표가 내린 결정은 지식 창고에 남긴다
    const decision = this.meetings.find((m) => m.id === meetingId)?.decisions?.find((d) => d.id === decisionId)
    if (decision && answer.trim()) this.rememberKnowledge({ kind: 'decision', title: decision.question, body: answer, tags: [] })
    resolve(answer.trim())
  }

  /** 진행 중인 회의를 끝낸다 — 지금 하는 발언이 끝나는 대로 멈추고, 결정 대기 중이면 바로 풀어 준다 */
  endMeeting(meetingId: string, mode: 'wrapup' | 'discard') {
    const m = this.meetings.find((x) => x.id === meetingId)
    if (!m || (m.status !== 'running' && m.status !== 'waiting')) return
    if (m.isPractice) {
      m.status = 'stopped'
      db.saveMeeting(m)
      this.scheduleEmit()
      return
    }
    this.meetingStops.set(m.id, mode)
    for (const ac of this.demoAborts.get(m.id) ?? []) ac.abort()
    for (const d of m.decisions ?? []) {
      const resolve = d.answer === null ? this.pendingDecisions.get(d.id) : undefined
      if (!resolve) continue
      this.pendingDecisions.delete(d.id)
      resolve('', true)
    }
    this.postChat('me', `⏹ 회의를 끝내요${mode === 'wrapup' ? ' — 지금까지 이야기로 회의록을 정리할게요' : ''}: ${m.topic}`.slice(0, CHAT_TEXT_MAX))
  }

  /** 회의 결과 고르기 (종료 선택 창). 고르기 전(pending)일 때만 한 번 — 곧바로 working으로 바꿔 연타·두 창에서 눌러도 한 번만 처리한다 */
  resolveMeetingOutcome(meetingId: string, choice: MeetingOutcomeChoice): boolean {
    if (!isOutcomeChoice(choice)) return false
    const m = this.meetings.find((x) => x.id === meetingId)
    // 앱이 회의록만 남긴 회의는 나중에 결과를 고를 수 있다
    if (!m || (m.outcome?.state !== 'pending' && m.outcome?.state !== 'skipped')) return false
    const save = (outcome: MeetingOutcome) => {
      m.outcome = outcome
      db.saveMeeting(m)
      this.scheduleEmit()
    }
    if (choice.kind === 'skip') {
      save({ state: 'skipped', at: Date.now() })
      return true
    }
    const people = this.meetingPeople(m)
    const chair = this.chairOf(people)
    // 실패는 원인을 남기고 다시 고르기(pending)로 — 회의 화면의 실패 상자·배지. 다시 고르면 새 outcome으로 지워진다
    if (!chair) {
      save(failedOutcome('noChair'))
      return false
    }
    save({ state: 'working', at: Date.now() })
    try {
      const ref = choice.kind === 'plan' ? this.proposeMeetingPlan(m, people, chair) : this.orderMeetingArtifact(m, people, chair, choice.format)
      save({ state: choice.kind, at: Date.now(), ref })
      return true
    } catch (e) {
      console.error('[office] resolveMeetingOutcome', e)
      save(failedOutcome('error', e instanceof Error ? e.message : String(e)))
      return false
    }
  }

  private meetingLab(people: db.StoredStaff[], chair: db.StoredStaff) {
    return this.labsOf(chair.id).find((l) => people.every((p) => l.memberIds.includes(p.id))) ?? null
  }

  /** 결재 올리기: 회의록으로 기획안 한 건을 앱이 바로 만들어 결재함에 (승인 전엔 아무 일도 시작하지 않는다 — propose_plan과 같은 대기 상태) */
  private proposeMeetingPlan(m: Meeting, people: db.StoredStaff[], chair: db.StoredStaff) {
    const built = buildMeetingPlan(m, people, chair, { spec: t('meeting.outcome.planSpec', { topic: m.topic }), itemDetail: t('meeting.outcome.planItem', { topic: m.topic }) })
    const lab = this.meetingLab(people, chair)
    const task = this.createTask({ title: built.title, detail: '', teamId: this.teamOf(chair.id)?.id ?? null, labId: lab?.id ?? null })
    const plan: TaskPlan = { spec: built.spec, subtasks: built.subtasks, status: 'waiting', feedback: '', isAggregating: false, proposedAt: Date.now(), absorbedIds: [] }
    this.saveTask({ ...task, assigneeId: chair.id, meetingId: m.id, plan, status: 'doing', updatedAt: Date.now() })
    // 회의의 프로젝트 방, 없으면 진행자의 소속 방 → 전체 방 (진행자가 하던 일의 방은 이 회의와 상관없다)
    const labRoom = lab && findRoom(labRoomId(lab.id), [...this.teams.values()], [...this.labs.values()])?.room
    const room = labRoom ?? this.homeOrGlobal(chair.id)
    this.postChat(chair.id, t('staff.tool.plan.posted', { title: task.title, n: plan.subtasks.length }), undefined, undefined, room, false, { plan: { taskId: task.id, proposedAt: plan.proposedAt } })
    this.emit('notify', { title: t('notify.planConfirm', { name: chair.name }), body: task.title, staffId: chair.id })
    return task.id
  }

  /** 결과물 내기: 진행자에게 회의록으로 정리 문서·HTML을 만들어 올리는 업무 카드를 맡긴다 (그 카드로 올린 결과물은 'meeting' 표시) */
  private orderMeetingArtifact(m: Meeting, people: db.StoredStaff[], chair: db.StoredStaff, format: ArtifactKind) {
    const lab = this.meetingLab(people, chair)
    const how = t(format === 'html' ? 'meeting.outcome.artifactHtml' : 'meeting.outcome.artifactMd')
    const task = this.createTask({ title: t('meeting.outcome.artifactTitle', { topic: m.topic }).slice(0, 60), detail: `${how}

${m.summary}`, teamId: this.teamOf(chair.id)?.id ?? null, labId: lab?.id ?? null })
    this.saveTask({ ...task, meetingId: m.id })
    this.assignTask(task.id, chair.id)
    return task.id
  }

  startTasks(taskIds: string[]) {
    for (const id of taskIds) {
      const t = this.tasks.get(id)
      if (t?.status === 'todo' && t.assigneeId && !isAbsorbedOpen(t, this.tasks.get(t.parentId ?? ''))) this.assignTask(t.id, t.assigneeId)
    }
  }

  private recordUsage(staffId: string, r: { costUsd: number; tokensIn: number; tokensOut: number }) {
    db.insertUsage(staffId, r.costUsd, r.tokensIn, r.tokensOut)
    const s = this.hired.get(staffId)
    if (s) {
      s.costUsd += r.costUsd
      s.tokensIn += r.tokensIn
      s.tokensOut += r.tokensOut
    }
  }

  // ── 예약 업무 ─────────────────────────────────────────

  saveSchedule(input: Omit<Schedule, 'lastRunDate'>) {
    // 켜진 채로만 막는다 — 이미 저장돼 있던 것을 끄는 길은 열어 둔다
    if (input.enabled && isWatchAddressMissing(input.instruction)) throw new InvalidArgsError(t('v3sched.watchNoAddress'))
    const prev = this.schedules.get(input.id)
    // 스냅숏에서 받은 lastRun을 그대로 돌려보내도 일정에 붙여 두지 않는다 (실행 기록은 따로 저장)
    const { lastRun: _lastRun, ...rest } = input as Omit<Schedule, 'lastRunDate'> & Pick<Schedule, 'lastRun'>
    const s: Schedule = { ...rest, lastRunDate: prev?.lastRunDate ?? null, activeFrom: scheduleActiveFrom(prev, rest, Date.now()) }
    // 한도 때문에 보류해 둔 차례는 옛 시각의 것 — 시각을 고치거나 다시 켰으면 회복돼도 보내지 않는다
    if (prev && s.activeFrom !== (prev.activeFrom ?? null)) this.heldJobs = this.heldJobs.filter((j) => j.kind !== 'schedule' || j.id !== s.id)
    db.upsertSchedule(s)
    this.schedules.set(s.id, s)
    this.scheduleEmit()
  }

  deleteSchedule(id: string) {
    db.deleteScheduleRow(id)
    db.scheduleRuns().removeSchedule(id)
    this.lastScheduleRun.delete(id)
    for (const [runId, r] of this.unackedScheduleRuns) if (r.scheduleId === id) this.unackedScheduleRuns.delete(runId)
    this.schedules.delete(id)
    this.scheduleEmit()
  }

  // ── 예약 업무 실행 기록 ─────────────────────────────────

  /** 실행 기록을 저장하고 스냅숏 lastRun을 고친다 */
  private putScheduleRun(run: ScheduleRun) {
    db.scheduleRuns().put(run)
    if (isUnacked(run)) this.unackedScheduleRuns.set(run.id, run)
    else this.unackedScheduleRuns.delete(run.id)
    const cur = this.lastScheduleRun.get(run.scheduleId)
    if (!cur || cur.id === run.id || run.startedAt >= cur.startedAt) this.lastScheduleRun.set(run.scheduleId, run)
  }

  /** 실행 중인 기록을 끝낸다 (이미 끝났으면 그대로 — 멈추기와 늦게 온 결과가 겹쳐도 한 번만) */
  private finishScheduleRun(runId: string, result: 'done' | 'failed' | 'stopped', extra: { reason?: ScheduleRunReason; detail?: string; room?: string; reportChatId?: number; taskId?: string } = {}) {
    const run = db.scheduleRuns().get(runId)
    if (!run || run.result !== 'running') return
    const detail = extra.detail?.trim().slice(0, SCHEDULE_RUN_DETAIL_MAX)
    this.putScheduleRun({ ...run, ...extra, ...(detail ? { detail } : { detail: undefined }), result, endedAt: Date.now() })
    this.scheduleEmit()
  }

  /** 받은 일 가운데 예약 업무 실행을 한꺼번에 끝낸다 (끝·실패·멈춤 경로 공용) */
  private finishScheduleOrigins(origins: readonly Origin[], result: 'done' | 'failed' | 'stopped', extra: { reason?: ScheduleRunReason; detail?: string } = {}) {
    for (const o of origins) if (o.scheduleRunId) this.finishScheduleRun(o.scheduleRunId, result, { ...extra, ...(o.cardId ? { taskId: o.cardId } : {}) })
  }

  /**
   * 앱을 켰을 때: ① 지난번에 실행 중이던 기록은 '멈춤(앱 꺼짐)'으로 닫고 ② 꺼져 있던 동안 지난 차례는 '놓침'으로 적는다.
   * 놓친 차례는 몰아서 돌리지 않는다 (단체방 예약처럼 꺼져 있던 동안 일은 보내지 않음). 오늘 차례는 평소처럼 켜자마자 돈다
   */
  private settleScheduleRunsOnStart() {
    const store = db.scheduleRuns()
    const now = new Date()
    for (const r of store.running()) store.put({ ...r, result: 'stopped', reason: 'app_quit', endedAt: r.endedAt ?? now.getTime() })
    this.lastScheduleRun = store.latestPerSchedule()
    // 업데이트 첫 실행: 옛 기록은 처리 대기에 올리지 않는다 (그 뒤 생긴 결과만)
    store.settleOldResultsOnce(now.getTime())
    this.unackedScheduleRuns = new Map(store.unacked().map((r) => [r.id, r]))
    this.recordMissedSince(now)
  }

  /** 처리 대기에 올라갈 예약 결과 (오래된 것부터) — 지워진 예약·연습 직원 것은 뺀다 */
  scheduleResultList(): ScheduleResultItem[] {
    const out: ScheduleResultItem[] = []
    for (const r of this.unackedScheduleRuns.values()) {
      const item = resultItemOf(r, this.schedules.get(r.scheduleId))
      if (item) out.push(item)
    }
    return out.sort((a, b) => a.at - b.at)
  }

  /** '확인했어요' — 예약 결과를 처리 대기에서 내린다 (여러 건 한꺼번에). 내린 건수를 돌려준다. 모르는 id·이미 확인한 것은 세지 않는다 */
  ackScheduleResults(runIds: string[]): number {
    const store = db.scheduleRuns()
    let n = 0
    for (const id of Array.isArray(runIds) ? runIds.slice(0, 500) : []) {
      const run = store.get(String(id))
      if (!run || !isUnacked(run)) continue
      this.putScheduleRun({ ...run, ackedAt: Date.now() })
      n++
    }
    if (n) this.scheduleEmit()
    return n
  }

  /** 예약 업무 실행 기록 (최근 것부터) */
  scheduleRuns(scheduleId: string, limit?: number): ScheduleRun[] {
    return db.scheduleRuns().list(scheduleId, clampScheduleRunLimit(limit))
  }

  /**
   * 실행 중인 예약 업무를 멈춘다: 연결 대기 보관·미뤄 둔 지시·대기 메시지에서 그 실행만 빼고,
   * 지금 도는 턴의 일일 때만 직원을 멈춘다 (이어 가지 않는 중단). 하던 다른 일·대기 카드는 그대로 둔다
   */
  stopScheduleRun(runId: string) {
    const run = db.scheduleRuns().get(runId)
    if (!run) throw new InvalidArgsError(t('officeMsg.errScheduleRunNotFound'))
    if (run.result !== 'running') return
    const isThis = (o: Origin) => o.scheduleRunId === runId
    this.dropParked(isThis)
    const local = this.heldLocal.get(run.staffId)
    if (local?.some((h) => isThis(h.origin))) {
      const left = local.filter((h) => !isThis(h.origin))
      if (left.length) this.heldLocal.set(run.staffId, left)
      else this.heldLocal.delete(run.staffId)
    }
    for (const w of this.waitingMsgs.list(run.staffId)) if (isThis(w.origin)) this.waitingMsgs.take(run.staffId, w.id)
    // 엔진 줄에 선 몫(결재 대기 중에 받은 지시 등)은 꺼낼 수 없다 — 끊으면 하던 일까지 지워지므로 기록만 멈춤으로 닫는다 (늦게 온 결과는 finishScheduleRun이 거른다)
    if (this.currentOrigins(run.staffId).some(isThis)) {
      this.hardStops.add(run.staffId)
      void this.interrupt(run.staffId)
    }
    this.finishScheduleRun(runId, 'stopped', { reason: 'user_stop' })
  }

  // ── 플랜 한도 보류 ────────────────────────────────────

  /** 그 엔진의 사용량으로 본 보류 — Claude 직원은 Claude 플랜, GPT 직원은 Codex 한도 */
  private currentHold(provider: AiProvider = 'claude') {
    return planHold(provider === 'codex' ? this.codexUsage : this.planUsage, Date.now(), this.holdBypassUntil)
  }

  /** 상황판·시연용: 어느 엔진이든 막혔으면 보류로 본다 (Claude를 먼저) */
  private anyHold() {
    const c = this.currentHold('claude')
    return c.isHeld ? c : this.currentHold('codex')
  }

  private jobProvider(staffId: string): AiProvider {
    return this.hired.get(staffId)?.provider ?? 'claude'
  }

  private planHoldState(): PlanHoldState {
    // 시작 시각은 항목마다 그 직원 엔진의 한도로 — Claude 직원과 GPT 직원의 회복 시각이 섞이지 않게
    return { ...this.anyHold(), items: this.heldJobs.map(({ parentId: _p, ...item }) => ({ ...item, resumeAt: this.currentHold(this.jobProvider(item.staffId)).resumeAt })) }
  }

  /** 보류해야 하면 목록에 넣고 true (처음 보류될 때 앱 알림으로 한 번 알린다) */
  private holdJob(input: Omit<HeldItem, 'heldAt'> & { parentId?: string }) {
    if (this.holdBypassOnce.has(`${input.kind}:${input.id}`)) return false
    const hold = this.currentHold(this.jobProvider(input.staffId))
    if (!hold.isHeld) return false
    if (this.heldJobs.some((j) => j.kind === input.kind && j.id === input.id)) return true
    const isFirst = this.heldJobs.length === 0
    const job = { ...input, heldAt: Date.now() }
    this.heldJobs = [...this.heldJobs, job]
    this.log(job.staffId, 'status', tk('log.planHeld', { label: job.label }))
    if (isFirst) {
      const body = t('notify.planHeldBody', { percent: Math.round(hold.percent ?? 100), when: fmtDate(hold.resumeAt ?? 0, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })
      this.notifyOwner('held', t('notify.planHeld'), body)
    }
    this.scheduleEmit()
    return true
  }

  /** 한도가 회복됐으면 보류했던 일을 시작한다 */
  private releaseHeldIfRecovered() {
    if (this.heldJobs.length === 0) return
    // 엔진마다 한도가 따로라서, 막힌 엔진의 일은 남기고 회복된 엔진의 일만 시작한다
    const jobs = this.heldJobs.filter((j) => !this.currentHold(this.jobProvider(j.staffId)).isHeld)
    if (jobs.length === 0) return
    this.heldJobs = this.heldJobs.filter((j) => !jobs.includes(j))
    const today = dateKey(new Date())
    for (const j of jobs) {
      if (j.kind === 'schedule') {
        const sc = this.schedules.get(j.id)
        if (sc?.enabled && sc.lastRunDate !== today) this.runSchedule(sc, today)
      } else if (j.parentId) this.advancePlan(j.parentId)
    }
    this.notifyOwner('resumed', t('notify.planResumedTitle'), t('notify.planResumed', { n: jobs.length }))
    this.scheduleEmit()
  }

  /** 대표가 "바로 시작": 보류 중인 일을 지금 시작하고, 원래 회복 시각까지는 다시 보류하지 않는다 */
  releasePlanHold() {
    const resumes = [this.currentHold('claude'), this.currentHold('codex')].map((h) => h.resumeAt ?? 0)
    const resumeAt = Math.max(...resumes)
    if (resumeAt) this.holdBypassUntil = resumeAt
    this.releaseHeldIfRecovered()
  }

  /**
   * 대표가 보류 항목 하나만 "바로 시작": 그 일만 목록에서 빼고 지금 시작한다. 다른 보류 항목과 회복 시각(holdBypassUntil)은 그대로.
   * 없는 항목이면 InvalidArgsError (이미 시작됐거나 한도가 회복돼 풀렸을 수 있다)
   */
  releasePlanHoldItem(itemId: string) {
    const job = this.heldJobs.find((j) => j.id === itemId)
    if (!job) throw new InvalidArgsError(t('planHold.itemMissing'))
    this.heldJobs = this.heldJobs.filter((j) => j !== job)
    const key = `${job.kind}:${job.id}`
    this.holdBypassOnce.add(key)
    try {
      if (job.kind === 'schedule') {
        const today = dateKey(new Date())
        const sc = this.schedules.get(job.id)
        if (sc?.enabled && sc.lastRunDate !== today) this.runSchedule(sc, today)
      } else if (job.parentId) this.advancePlan(job.parentId)
    } finally {
      this.holdBypassOnce.delete(key)
    }
    this.scheduleEmit()
  }

  runScheduleNow(id: string) {
    const s = this.schedules.get(id)
    if (s) this.runSchedule(s, dateKey(new Date()), 'manual')
  }

  private runDueSchedules() {
    const now = new Date()
    const today = dateKey(now)
    // 잠자기 등으로 1분 확인이 날을 넘겨 멈춰 있었으면 그동안 지난 차례도 '놓침'으로 적는다
    if (this.recordMissedSince(now)) this.scheduleEmit()
    for (const s of this.schedules.values()) {
      if (!isScheduleDue(s, now)) continue
      // 한도가 거의 찼으면 오늘 한 것으로 치지 않고 보류 — 회복되면 같은 날 안에 자동으로 돈다
      if (this.holdJob({ kind: 'schedule', id: s.id, label: s.label, staffId: s.staffId })) {
        // 기록은 '건너뜀(보류)'으로 한 번만 — 회복돼 돌면 이 기록이 실행으로 바뀐다
        if (!db.scheduleRuns().findHeld(s.id, today)) {
          this.putScheduleRun({ id: crypto.randomUUID(), scheduleId: s.id, staffId: s.staffId, date: today, trigger: 'auto', startedAt: now.getTime(), endedAt: now.getTime(), result: 'skipped', reason: 'held' })
          this.scheduleEmit()
        }
        continue
      }
      this.runSchedule(s, today)
    }
  }

  /** 지난 확인(살아 있던 시각) 뒤 오늘 0시 전에 지난 차례를 '놓침'으로 적고, 살아 있는 시각을 지금으로 */
  private recordMissedSince(now: Date) {
    const store = db.scheduleRuns()
    const aliveAt = store.aliveAt()
    let isAdded = false
    if (aliveAt !== null) {
      for (const s of this.schedules.values()) {
        for (const slot of missedScheduleSlots(s, aliveAt, now)) {
          this.putScheduleRun({ id: crypto.randomUUID(), scheduleId: s.id, staffId: s.staffId, date: slot.date, trigger: 'auto', startedAt: slot.at, endedAt: slot.at, result: 'missed', reason: 'missed' })
          isAdded = true
        }
      }
    }
    store.saveAliveAt(now.getTime())
    return isAdded
  }

  /**
   * 예약 업무 한 번 실행: 기록을 남기고(그날 보류 기록이 있으면 그것을 실행으로) 직원에게 지시한다.
   * 직원이 없거나 지시가 시작되지 못하면 '실패'로 남기고, 그날 몫은 돈 것으로 친다 (1분마다 같은 실패가 쌓이지 않게)
   */
  private runSchedule(s: Schedule, today: string, trigger: 'auto' | 'manual' = 'auto') {
    const now = Date.now()
    const held = trigger === 'auto' ? db.scheduleRuns().findHeld(s.id, today) : null
    const base: ScheduleRun = { id: held?.id ?? crypto.randomUUID(), scheduleId: s.id, staffId: s.staffId, date: today, trigger, startedAt: now, endedAt: null, result: 'running' }
    const next = { ...s, lastRunDate: today }
    db.upsertSchedule(next)
    this.schedules.set(s.id, next)
    const staff = this.hired.get(s.staffId)
    if (!staff || staff.isPractice) {
      this.putScheduleRun({ ...base, endedAt: now, result: 'failed', reason: 'no_staff' })
      this.scheduleEmit()
      return
    }
    const origin: Origin = { kind: 'schedule', scheduleRunId: base.id }
    this.putScheduleRun({ ...base, room: this.roomForOrigins(s.staffId, [origin]) })
    const text = `[예약 업무 · ${s.label}] ${s.instruction}`
    // 다른 일을 하는 중이면 대기 메시지로 들고 있다가 끝나면 보낸다 — 엔진에 바로 넘기면 하던 일에 섞여 이 실행만 멈출 수 없다
    if (shouldWait({ status: staff.status, approvals: staff.approvals.length, text, isSlash: false })) this.waitingMsgs.add(s.staffId, { text, origin, attachments: [] })
    else this.instruct(s.staffId, text, origin)
    // 지시가 받은 일·대기 메시지·연결 대기 줄 어디에도 들어가지 않았으면(/명령으로 처리됨 등) 실행 중으로 남기지 않는다
    const isQueued =
      (this.origins.get(s.staffId) ?? []).some((o) => o.scheduleRunId === base.id) ||
      this.waitingMsgs.list(s.staffId).some((w) => w.origin.scheduleRunId === base.id) ||
      (this.heldLocal.get(s.staffId) ?? []).some((h) => h.origin.scheduleRunId === base.id)
    if (!isQueued) this.finishScheduleRun(base.id, 'failed', { reason: 'not_started' })
    this.scheduleEmit()
  }

  // ── 단체방 ────────────────────────────────────────────

  chatHistory() {
    return db.recentChat(CHAT_HISTORY)
  }

  /**
   * 단체방: @직원·@팀·@랩·@전체 구성원에게 지시하고, 멘션이 없으면 알맞은 직원 한 명이 받는다.
   * room이 팀 id면 그 팀 방, 'lab:<랩 id>'면 그 랩 방: 부를 수 있는 건 방 참여자와 @전체(= 팀·랩 전원),
   * 아무도 안 부르면 팀장·랩 리드가 받는다.
   * capture: 함께 보내는 방 브라우저 화면 — 받는 직원 모두와 이 일을 나눠 받는 직원에게 간다 (null = 보내려 했지만 읽지 못함)
   */
  sendChat(text: string, attachments: Attachment[] = [], room?: string, mode?: ChatSendMode, replyToId?: number, scheduled?: ChatMessage['scheduled'], taskTargetIn?: ChatTaskTarget, capture?: RoomCapture | null) {
    // 빠른 대화 방은 그 임시 직원에게만 (멘션·단체방 규칙 없음)
    if (room?.startsWith(QUICK_ROOM_PREFIX)) {
      // 지워졌거나 id가 빈 빠른 대화 방(오래된 창·예약·휴대폰)에 온 글은 버린다 — 전체 방으로 흘리지 않는다
      const quick = this.hired.get(quickStaffIdOf(room) ?? '')
      if (!quick?.isQuick) return
      const q = replyToId ? db.getChat(replyToId) : null
      return this.sendQuickChat(quick, text, attachments, mode, q ? { id: q.id, from: q.from, text: q.text.replace(/\s+/g, ' ').trim().slice(0, REPLY_QUOTE_MAX) } : undefined)
    }
    // '받는 업무'에 보인 값 — 있으면 앱의 짐작 규칙보다 우선하고, 보낸 말에는 그 값 그대로 남는다
    const pick = this.resolveTaskPick(taskTargetIn)
    // 업무 대화방에서 보낸 말은 그 업무가 있는 방에 올린다
    if (pick?.inThread && pick.task) room = this.taskRoom(pick.task.id) ?? room
    const route = this.routeChat(text, room, replyToId, pick?.inThread ? pick.task?.assigneeId ?? undefined : undefined)
    const { info, quoted } = route
    // 없어졌거나 방이 없는 팀·랩(project·연습)이면 전체 방으로
    room = route.room
    // 업무 대화방에서 한 말의 앱 안내(누가 받았는지·못 보낸 까닭)는 그 업무 대화방에만
    const say = (line: string) => {
      const notice = this.postChat(OFFICE_SENDER, line, undefined, undefined, room, false, pick?.inThread && pick.task ? { taskId: pick.task.id, threadOnly: true } : {})
      this.sentNotices.set(mine.id, [...(this.sentNotices.get(mine.id) ?? []), notice.id])
      if (this.sentNotices.size > CHAT_HISTORY) this.sentNotices.delete(this.sentNotices.keys().next().value!)
    }
    // 답장: 인용한 말의 앞부분을 말풍선에 남기고, 직원에게는 인용 내용을 함께 전한다
    const replyTo = quoted ? { id: quoted.id, from: quoted.from, text: quoted.text.replace(/\s+/g, ' ').trim().slice(0, REPLY_QUOTE_MAX) } : undefined
    const taskRoute: ChatTaskRoute | undefined = pick ? { kind: pick.kind, ...(pick.task ? { taskId: pick.task.id } : {}), ...(pick.inThread ? { inThread: true } : {}) } : undefined
    const kept = capture && !route.body.startsWith('/') ? this.keepScreen(capture) : undefined
    if (kept?.image) attachments = [...attachments, kept.image]
    const mine = this.postChat('me', text, attachments, undefined, room, false, { ...(kept ? { screen: kept.screen } : {}), ...(replyTo ? { replyTo } : {}), ...(scheduled ? { scheduled } : {}), ...(taskRoute ? { taskRoute } : {}), ...(pick?.inThread ? { threadOnly: true as const } : {}) })
    if (!scheduled && this.browserLive?.isRoomOpen(roomBrowserId(room))) this.roomBrowserChats.set(mine.id, roomBrowserId(room))
    // 앱이 직접 처리하는 단체방 명령: /데모데이
    if (!room && /^\/(데모데이|demoday)$/i.test(text.trim())) return this.runDemoDayNow()
    // 튜토리얼 연습 직원·팀·랩은 단체방 대상에서 뺀다 (AI 호출 없음). 빠른 대화 임시 직원은 자기 방에서만 받는다
    const { hired, teams, labs, body, matched, recipientIds } = route
    if (hired.length === 0) {
      if (!info) return say(t('officeMsg.sendNoStaff'))
      if (info.kind === 'group') return say(t('chat.group.noMembers', { name: info.name }))
      return say(info.kind === 'lab' ? t('chat.labRoom.noMembers', { lab: info.name }) : t('chat.room.noMembers', { team: info.name }))
    }
    // 멘션만 있고 할 말이 없으면 여러 명에게 빈 지시가 가지 않게 막는다. 첨부만 있으면 첨부를 보라고 전한다
    if (!body && attachments.length === 0) return say(t('officeMsg.sendEmpty'))
    if (capture === null) say(t('browserView.room.notRead'))
    // `@이름 /명령`은 머리말 없이 그대로 보내야 세션이 명령으로 알아듣는다
    const head = info ? roomHead(info) : '[단체방]'
    const quote = replyTo ? `${t('chat.reply.context', { name: quoted?.from === 'me' ? t('chat.reply.me') : (this.hired.get(quoted?.from ?? '')?.name ?? ''), text: replyContextOf(quoted?.text ?? '') })}\n\n` : ''
    // 코드 블록으로 시작하는 글은 머리말과 같은 줄에 두면 ``` 가 줄 맨 앞이 아니라 코드로 인식되지 않으니 줄을 바꿔 붙인다
    const headGap = !quote && /^(```|~~~)/.test(body) ? '\n' : ' '
    let message = body.startsWith('/') ? body : `${head}${headGap}${quote}${body || '첨부 파일을 확인해 주세요.'}`
    const origin: Origin = { kind: 'chat', room, chatId: mine.id, wordId: mine.id, ...(kept ? { screenChatId: mine.id } : {}) }
    // 답장한 말의 업무 — 대표가 그 업무 보고·결재에 답장했으면 말은 그 업무에 붙는다 (리더가 다른 일을 하는 중이어도)
    const quotedTaskId = quoted ? (quoted.linkedTask?.taskId ?? quoted.taskId ?? quoted.plan?.taskId) : undefined
    // 말은 업무 한 곳에 한 번만 기록한다 — 받는 직원이 여럿이면 첫 직원 기준 (대표 결정: 받는 직원 여럿이면 기록은 한 번)
    let recorded = false
    // 직원은 방 대화를 읽지 못한다 — 말뜻을 알 수 있게 이 방의 앞 글을 직원에게 가는 글에만 덧붙인다
    // 받는 직원마다 따로 만든다 — 바로 앞 글이 받는 직원 자신의 것이면 빼야 한다
    const before = body.startsWith('/') ? [] : db.roomChatBefore(mine.room, mine.id, 20)
    // 업무 대화방에서 한 말은 방의 앞 글 대신 그 업무방의 앞 글을 붙인다 (방의 글에는 업무방 글이 없고 다른 업무 글이 섞인다)
    const thread = !body.startsWith('/') && pick?.inThread && pick.task ? this.taskThread(pick.task.id, { beforeId: mine.id, limit: 30 }) : null
    // 앱 대화방(mode)은 직원 패널처럼: 일하는 중이면 대기 메시지로 들고 있거나(wait) 하던 일을 멈추고 바로 전한다(now).
    // mode가 없으면(비서·바탕화면 비서·휴대폰) 예전처럼 바로 보낸다
    // 받은 직원마다 처리 상태를 남긴다 (받음 → 작업 중 → 완료). 대기 메시지로 들고 있으면 '대기'
    const deliver = (id: string) => {
      const o: Origin = { ...origin }
      // 업무 요청 목록: 카드로 일하는 중이면 그 맨 위 업무에 추가 요청으로 붙이고(리더 총괄 — 팀원이면 리더에게 알림),
      // 아니면 리더에게 이 방에서 하던·3일 안에 끝난 업무를 붙일 수 있다고 알려 준다 (attach_to_task)
      const isCommand = body.startsWith('/')
      // 팀원에게 직접 온 말은 그 팀원이 받는다 — 리더는 깨우지 않는 알림으로 알고 가르기만 한다 (규칙표 C, 대표 결정 12-09)
      const isFirst = !recorded
      const linked = isCommand || recorded ? undefined : this.linkChatRequest(mine.id, id, body || text, room ?? GLOBAL_ROOM, quotedTaskId, pick)
      if (linked) recorded = true
      // 자기 업무에 붙었으면 요청 id를 알려 준다 (완료 보고 전 check_request). 붙지 않은 리더 지시는 '작은 일은 바로, 큰 일만 계획부터' (12-30)
      const linkNote = linked?.isOwner ? `\n\n${t('staff.msg.requestLinkedSelf', { title: linked.title, requestId: linked.requestId })}` : ''
      // 보인 대로 기록한다: '기록 안 함'은 계획 안내도 없고, 값을 보고 보낸 말에는 붙이기 안내를 빼고, 이미 다른 직원 몫으로 기록했으면 안내하지 않는다
      const noHint = !isFirst || pick !== undefined
      const planNote = !linked && isFirst && pick?.kind !== 'none' && this.hasDelegates(id) ? `\n\n${t('staff.msg.chatPlanFirst', { chatId: mine.id })}` : ''
      const hint = noHint ? '' : this.attachHintFor(id, mine.id, room ?? GLOBAL_ROOM)
      const nameOf = (staffId: string) => this.hired.get(staffId)?.name
      const earlier = thread?.task
        ? taskContext(thread.task.title, thread.messages, nameOf, { isReply: Boolean(replyTo) })
        : roomContext(before, nameOf, { to: id, isPlain: Boolean(replyTo || pick?.inThread) })
      const context = earlier ? `\n\n${earlier}` : ''
      const past = isCommand || linked ? '' : pastFeedback(this.knowledge, body)
      const pastNote = past ? `\n\n${past}` : ''
      const msg = isCommand ? message : linked ? `${message}${context}${linkNote}` : `${message}${context}${pastNote}${hint}${planNote}`
      // 담당 리더 자신의 업무에 붙은 말은 그 카드의 일로 이어 간다 — 대기 메시지로 기다리는 동안 카드가 먼저 닫히지 않게 (턴 끝 pendingCards)
      // 끝난 업무를 이 말로 다시 열었으면 누가 받든 이 턴이 그 카드의 일이다 (아무도 안 맡아 '진행 중'에 갇히지 않게)
      if (linked?.isOwner || linked?.reopened) o.cardId = linked.taskId
      if (mode === 'now' && this.hired.get(id)?.status === 'working') {
        this.setDelivery(mine.id, id, { state: 'received' })
        return void this.interruptWith(id, msg, attachments, o)
      }
      if (mode) {
        const isHeld = this.instructFromPanel(id, msg, attachments, o, isCommand ? undefined : body || undefined)
        return this.setDelivery(mine.id, id, { state: isHeld ? 'waiting' : 'received' })
      }
      this.setDelivery(mine.id, id, { state: 'received' })
      this.instruct(id, msg, o, attachments, '', true)
    }
    if (matched.length === 0) {
      const id = route.responderId
      if (!id) return say(t('officeMsg.sendNoBudget'))
      const blocked = info?.kind === 'group' ? this.groupSendBlock(1) : null
      if (blocked) return say(blocked)
      say(t('officeMsg.sendReceived', { name: this.hired.get(id)?.name ?? '' }))
      return deliver(id)
    }
    // 단체방(여러 팀·프로젝트)은 리더 간 협업과 같은 한도(받는 사람 수·토큰 예산)를 지키고, 같은 폴더를 쓰는 사람끼리 함께 받으면 알린다
    if (info?.kind === 'group') {
      const blocked = this.groupSendBlock(recipientIds.length)
      if (blocked) return say(blocked)
      const clash = this.folderClashOf(recipientIds)
      if (clash) {
        say(t('chat.group.sameFolderWarn', { a: clash.a, b: clash.b, cwd: clash.cwd }))
        if (!body.startsWith('/')) message += `\n${t('chat.group.sameFolderNote', { a: clash.a, b: clash.b, cwd: clash.cwd })}`
      }
    }
    const empty = matched.filter((t) => t.memberIds.length === 0).map((t) => t.name)
    if (empty.length) say(t('officeMsg.sendEmptyGroups', { names: empty.join(', ') }))
    // 직원 한 명만 부른 예전 방식은 안내 줄 없이 그대로
    const isSingleStaff = matched.length === 1 && matched[0].kind === 'staff'
    if (recipientIds.length > 0 && !isSingleStaff) {
      const groups = matched.filter((t) => t.kind !== 'staff' && t.memberIds.length > 0).map((t) => t.name)
      say(groups.length ? t('officeMsg.sendDeliveredGroups', { groups: groups.join(', '), count: recipientIds.length }) : t('officeMsg.sendDelivered', { count: recipientIds.length }))
    }
    for (const id of recipientIds) deliver(id)
  }

  /**
   * 말을 받을 직원 정하기 — 보낼 때(sendChat)와 보내기 전에 묻을 때(previewChatTarget)가 같은 규칙을 쓴다.
   * 멘션이 없으면 답장한 직원 → (업무 대화방이면) 그 업무의 리더 → 글 내용에 맞는 직원 한 명(chatResponder)
   */
  private routeChat(text: string, roomIn: string | undefined, replyToId?: number, threadLeadId?: string) {
    const allTeams = [...this.teams.values()]
    const allLabs = [...this.labs.values()]
    const info = findRoom(roomIn, allTeams, allLabs, [...this.chatGroups.values()])
    const room = info?.room ?? GLOBAL_ROOM
    const quoted = replyToId ? db.getChat(replyToId) : null
    const allHired = [...this.hired.values()].filter(countsAsStaff)
    const hired = info ? chatRoomMembers(info, allHired) : allHired
    const teams = allTeams.filter((x) => !x.isPractice)
    const labs = allLabs.filter((l) => !l.isPractice)
    const targets = info ? chatRoomMentionTargets(info, hired) : mentionTargets(hired, teams, labs)
    const parsedMentions = parseMentions(text, targets)
    const { body } = parsedMentions
    // 멘션 없이 직원 말에 답장하면 그 직원이 받는다
    const replyStaff = quoted && parsedMentions.matched.length === 0 ? hired.find((s) => s.id === quoted.from) : undefined
    const matched = replyStaff ? [{ key: `staff:${replyStaff.id}`, kind: 'staff' as const, name: replyStaff.name, memberIds: [replyStaff.id] }] : parsedMentions.matched
    const recipientIds = replyStaff ? [replyStaff.id] : parsedMentions.recipientIds
    let responderId: string | undefined
    if (matched.length === 0) {
      const leadIds = new Set([...teams, ...labs].map((g) => g.leadId))
      const candidates = hired.map((s) => ({ id: s.id, role: s.role, status: s.status, isOverBudget: false, isLead: leadIds.has(s.id) }))
      // 업무 대화방: 부르는 사람이 없으면 그 업무의 리더(담당)가 받는다
      responderId = (threadLeadId && hired.some((s) => s.id === threadLeadId) ? threadLeadId : undefined) ?? chatResponder(body, info, candidates) ?? undefined
    }
    return { info, room, quoted, hired, teams, labs, body, matched, recipientIds, responderId }
  }

  /** 화면이 보낸 '받는 업무'를 확인한다: 업무는 맨 위 업무로 올리고, 없어졌거나 끝난 지 3일이 지났으면 '새 일' (예약된 말도 같다) */
  private resolveTaskPick(t0: ChatTaskTarget | undefined): { kind: ChatTaskPick; task?: Task; reopen?: boolean; inThread?: boolean } | undefined {
    if (!t0 || (t0.kind !== 'task' && t0.kind !== 'new' && t0.kind !== 'none')) return undefined
    if (t0.kind !== 'task') return { kind: t0.kind }
    const raw = typeof t0.taskId === 'string' ? this.tasks.get(t0.taskId) : undefined
    const top = raw ? this.tasks.get(topTaskId(raw.id, (x) => this.tasks.get(x))) : undefined
    if (!top || top.isPractice || (top.status === 'done' && !canReopen(top, Date.now()))) return { kind: 'new' }
    return { kind: 'task', task: top, reopen: top.status === 'done' || top.status === 'review', ...(t0.inThread ? { inThread: true } : {}) }
  }

  /** 결재·질문 글에 적는 이어진 업무 (맨 위 업무). 업무를 모르면 적지 않는다 — 단체방에만 보인다 */
  private threadMetaOf(taskId: string | undefined | null): db.ChatMeta {
    const top = taskId && this.tasks.has(taskId) ? this.tasks.get(topTaskId(taskId, (x) => this.tasks.get(x))) : undefined
    return top && !top.isPractice ? { taskId: top.id } : {}
  }

  /** 지금 하는 일 맨 위 업무 (하위 업무·위임받은 일이면 맨 위 카드) — 직원이 올리는 글에 이어진 업무로 적는다 */
  private threadTaskOf(staffId: string): string | undefined {
    const id = this.workCardOf(staffId)
    const top = id ? this.tasks.get(topTaskId(id, (x) => this.tasks.get(x))) : undefined
    return top && !top.isPractice ? top.id : undefined
  }

  /**
   * 보내기 전에 '받는 업무'를 묻는다 (화면이 따로 짐작하지 않는다): 이대로 보내면 받게 될 직원을 기준으로 sendChat과 같은 규칙으로 고른 값과, 고를 수 있는 업무 목록.
   * 이 방의 지금 하는 일이 1개 이상이면 show — 0개면 표시 없이 예전처럼 동작
   */
  previewChatTarget(text: string, room: string | null, opts?: { replyTo?: number }): ChatTargetPreview {
    const route = this.routeChat(String(text ?? ''), room || undefined, typeof opts?.replyTo === 'number' ? opts.replyTo : undefined)
    const now = Date.now()
    const list = roomWorkList(route.room, [...this.tasks.values()], (labId) => findRoom(labRoomId(labId), [...this.teams.values()], [...this.labs.values()])?.room, now)
    const recipientId = route.recipientIds[0] ?? route.responderId
    const quoted = route.quoted
    const quotedTaskId = quoted ? (quoted.linkedTask?.taskId ?? quoted.taskId ?? quoted.plan?.taskId) : undefined
    const auto = recipientId ? this.requestTargetOf(recipientId, this.leadOf(recipientId), route.room, quotedTaskId, true) : undefined
    const candidates: ChatTargetCandidate[] = []
    const add = (taskId: string, group: ChatTargetCandidate['group']) => {
      const task = this.tasks.get(taskId)
      if (!task || candidates.some((c) => c.taskId === taskId)) return
      candidates.push({ taskId, title: task.title, group, status: task.status, ...(auto?.id === taskId ? { isPicked: true } : {}) })
    }
    for (const it of list.current) add(it.taskId, 'active')
    // 앱이 고른 업무가 이 방 목록 밖이면(답장한 다른 방 업무 등) 그래도 목록에 넣어 보여 준다
    if (auto) add(auto.id, 'active')
    for (const g of list.past) for (const it of g.items) if (now - (it.endedAt ?? 0) < REOPEN_MS) add(it.taskId, 'recent')
    const working = recipientId && this.hired.get(recipientId)?.status === 'working' ? this.workCardOf(recipientId) : undefined
    const source: ChatTargetSource = !auto ? 'none' : quotedTaskId && topTaskId(quotedTaskId, (x) => this.tasks.get(x)) === auto.id ? 'reply' : working && topTaskId(working, (x) => this.tasks.get(x)) === auto.id ? 'working' : 'recent'
    return {
      show: list.current.length > 0,
      ...(recipientId ? { recipientId, recipientName: this.hired.get(recipientId)?.name ?? '' } : {}),
      target: auto ? { kind: 'task', taskId: auto.id } : { kind: 'new' },
      ...(auto ? { title: auto.title } : {}),
      source,
      candidates,
    }
  }

  /** 업무 대화방: 그 업무(하위 업무 포함)에 확실히 이어진 글을 저장소에서 찾는다 — 방별 300개 한도와 무관 */
  taskThread(taskId: string, opts?: { beforeId?: number; limit?: number }): TaskThreadPage {
    const get = (x: string) => this.tasks.get(x)
    const topId = topTaskId(String(taskId ?? ''), get)
    const task = this.tasks.get(topId)
    if (!task || task.isPractice) return { messages: [], hasMore: false, task: null }
    const limit = Math.min(Math.max(Math.floor(Number(opts?.limit) || 100), 1), 500)
    const beforeId = typeof opts?.beforeId === 'number' && Number.isFinite(opts.beforeId) ? opts.beforeId : undefined
    const family = [...this.tasks.values()].filter((x) => topTaskId(x.id, get) === topId)
    // 이 기능 전에 대화로 시작한 업무는 처음 말이 안 이어져 있다 — 열 때 한 번 잇는다
    for (const x of family) this.linkInitialChat(x)
    const ids = family.map((x) => x.id)
    const page = db.threadChats(ids, (m) => isShownInThread(m, topId, (id) => topTaskId(id, get)), limit, beforeId)
    const now = Date.now()
    const isOld = task.status === 'done' && !canReopen(task, now)
    return { ...page, task: { id: task.id, title: task.title, status: task.status, room: this.taskRoom(task.id) ?? GLOBAL_ROOM, assigneeId: task.assigneeId ?? null, isReadOnly: isOld, reopensOnSend: task.status === 'done' && !isOld } }
  }

  /** 업무별 안 읽은 수: 업무 대화방에만 보이는 직원 글 중 안 읽은 것 (방별 300개 한도와 무관하게 저장소에서 센다) */
  taskThreadUnread(seen: Record<string, number>, baseline: number): Record<string, number> {
    const get = (x: string) => this.tasks.get(x)
    const base = Number.isFinite(baseline) ? baseline : 0
    const marks = Object.values(seen ?? {}).filter((n) => Number.isFinite(n))
    const since = Math.min(base, ...marks)
    const counts = unreadByTask(db.threadOnlyChatsAfter(since), seen ?? {}, base, (id) => topTaskId(id, get))
    // 없는 업무는 세지 않는다
    return Object.fromEntries(Object.entries(counts).filter(([id]) => this.tasks.has(id)))
  }

  /**
   * 지시들이 올라갈 방 (보고 게시·상태 줄 공통 규칙): 지시에 실린 방 → 업무 카드의 방 → 직원의 소속 방 → 전체 방.
   * 전체 방에서 시작된 지시는 GLOBAL_ROOM('')이 실려 있어 소속 방으로 새지 않는다. 돌려주는 값 ''은 전체 방
   */
  private roomForOrigins(staffId: string, origins: readonly Origin[]): string {
    return roomForOriginsOf(origins, (id) => this.taskRoom(id), this.homeRoomOf(staffId), (r) => this.roomAlive(r))
  }

  /** 한 턴에 여러 방의 지시가 섞였으면 방마다 (지시 순서). 섞이지 않았으면 방 하나 */
  private roomsForOrigins(staffId: string, origins: readonly Origin[]): string[] {
    return roomsForOriginsOf(origins, (id) => this.taskRoom(id), this.homeRoomOf(staffId), (r) => this.roomAlive(r))
  }

  /** 지시 하나가 올라갈 방 (섞인 턴에서 지시별 방 — 방이 안 정해지면 rooms[0]) */
  private originRoomOf(o: Origin, fallback: string): string {
    return resolveOriginRoom(o, (id) => this.taskRoom(id), (r) => this.roomAlive(r)) ?? fallback
  }

  private roomAlive(room: string): boolean {
    const quickId = quickStaffIdOf(room)
    if (quickId) return Boolean(this.hired.get(quickId)?.isQuick)
    return roomExists(room, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])
  }

  private homeRoomOf(staffId: string): string | undefined {
    const s = this.hired.get(staffId)
    if (!s || s.isPractice) return undefined
    // 빠른 대화 임시 직원의 결재·질문·보고는 자기 방으로
    if (s.isQuick) return quickRoomId(s.id)
    return homeRoom(s, [...this.teams.values()], [...this.labs.values()])
  }

  /** 회의·프로세스·매뉴얼 교육처럼 하던 일과 상관없는 안내가 올라갈 방 */
  private homeOrGlobal(staffId: string): string {
    return this.homeRoomOf(staffId) ?? GLOBAL_ROOM
  }

  /** 직원이 지금 하는 일의 방 ('' = 전체 방) — 하던 일이 없으면 방금 끝낸 일의 방, 그것도 없으면 소속 방 */
  private roomOf(from: string): string {
    // 턴을 마무리하는 중(글 질문 알림 등)이면 끝낸 일의 방 — 남은 줄 선 지시의 방으로 가지 않게
    const finishing = this.finishingRoom.get(from)
    if (finishing !== undefined) return finishing
    const origins = this.currentOrigins(from)
    if (origins.length) return this.roomForOrigins(from, origins)
    return this.liveLastRoom(from) ?? this.homeRoomOf(from) ?? GLOBAL_ROOM
  }

  /** 받은 일을 비우기 전에 그 일의 방을 적어 둔다 — 취소·오류·연결 끊김 뒤 늦게 온 글이 더 앞선 일의 방으로 가지 않게 */
  private keepLastRoom(staffId: string, origins: Origin[] = this.currentOrigins(staffId)) {
    if (origins.length) this.lastRoom.set(staffId, this.roomForOrigins(staffId, origins))
  }

  private liveLastRoom(staffId: string): string | undefined {
    const room = this.lastRoom.get(staffId)
    return room !== undefined && this.roomAlive(room) ? room : undefined
  }

  /** 지금 도는 턴의 지시들 — 일하는 중에 받아 줄 선 지시(아직 전하지 않은 몫)는 뺀다 (그 방으로 지금 일의 글이 새지 않게) */
  private currentOrigins(staffId: string): Origin[] {
    const origins = this.origins.get(staffId) ?? []
    return origins.slice(0, Math.max(1, origins.length - this.manager.backlog(staffId)))
  }

  /** 지금 턴의 일에 출처를 더한다 (기획 카드 등) — 줄 선 지시 앞에 넣어 줄 선 몫(뒤쪽 backlog개)이 어긋나지 않게 */
  private addCurrentOrigin(staffId: string, origin: Origin) {
    const origins = this.origins.get(staffId) ?? []
    const at = Math.max(0, origins.length - this.manager.backlog(staffId))
    this.origins.set(staffId, [...origins.slice(0, at), origin, ...origins.slice(at)])
  }

  /** 지금 하는 일이 온 방 — 정해진 방이 없으면(직원 패널·방 없는 보드 카드) undefined. 직원이 만드는 카드에 실어 보고가 그 방으로 가게 */
  private workRoomOf(staffId: string): string | undefined {
    for (const o of this.currentOrigins(staffId)) {
      const r = resolveOriginRoom(o, (id) => this.taskRoom(id), (x) => this.roomAlive(x))
      if (r !== undefined) return r
    }
    return undefined
  }

  /** 기획 알림(승인·멈춤·다시 진행)을 올릴 방: 기획 카드의 방, 정해진 방이 없으면 전체 방 */
  private planRoom(taskId: string): string {
    const room = this.taskRoom(taskId)
    return room !== undefined && this.roomAlive(room) ? room : GLOBAL_ROOM
  }

  /** 업무 카드의 방: 대화 지시로 만든 카드면 그 방, 기획 하위 업무면 기획 카드의 방, 랩 카드면 랩 방 (그 밖·방 없는 랩은 전체 방) */
  private taskRoom(taskId: string): string | undefined {
    return cardRoom(taskId, (id) => this.tasks.get(id), (labId) => findRoom(labRoomId(labId), [...this.teams.values()], [...this.labs.values()])?.room)
  }

  /** room을 안 주면 보낸 직원이 처리 중인 지시의 방으로 (결재·질문·위임·중간 보고가 지시 온 방에 올라간다) */
  private postChat(from: string, text: string, attachments?: Attachment[], approval?: ChatApproval, room: string | undefined = this.roomOf(from), isReport = false, meta: db.ChatMeta = {}) {
    const m = this.surfaceRoomless(db.insertChat(from, text, attachments, approval, room, isReport, meta))
    this.emit('chat', m)
    return m
  }

  /** 방이 없는 업무(보드에서 만든 카드 등)는 어느 방의 업무 목록에도 없어 업무 대화방으로 갈 길이 없다 — 그 글은 숨기지 않고 올린 방에도 보인다 */
  private surfaceRoomless(m: ChatMessage): ChatMessage {
    if (!m.threadOnly || !m.taskId || this.taskRoom(m.taskId) !== undefined) return m
    return db.updateChatMeta(m.id, (meta) => ({ ...meta, threadOnly: undefined })) ?? m
  }

  /**
   * 일하는 중 다 쓴 글 하나를 지금 일의 방에 일반 메시지로 올린다 (최종 보고를 기다리지 않고 주고받는 느낌으로).
   * 짧은 글이 이어지면 직전 말풍선에 붙이고, 마지막 글이 최종 보고와 같으면 끝날 때 그 말풍선을 보고로 바꾼다 (postReports)
   */
  private postMidReply(staffId: string, text: string) {
    if (!text.trim() || !this.hired.has(staffId)) return
    // 완료 보고 뒤 자동 점검 턴은 일을 맡기기 전까지 중간 글을 올리지 않는다 (할 일이 없으면 끝까지 조용히, 맡겼으면 턴 끝 답만)
    const quiet = this.quietChecks.get(staffId)
    if (quiet && !quiet.hasActed) return
    const room = this.roomOf(staffId)
    // Codex는 앞서 쓴 문단을 다음 글에 다시 붙여 쓰기도 한다 — 이미 올린 앞부분은 떼고, 같은 글이면 또 올리지 않는다
    const posted = (this.midPosted.get(staffId) ?? []).filter((p) => p.room === room).map((p) => p.text.trim())
    text = stripPosted(text, posted)
    if (posted.includes(text)) return
    const prev = this.midBubble.get(staffId)
    // 착수 보고로 표시한 글에는 뒤 글을 붙이지 않는다 (착수 보고는 받은 일·단계·예상 한두 줄로 남긴다)
    const isStartBubble = prev && prev.chatId === this.midStart.get(staffId)?.start?.chatId
    if (!isStartBubble && canMerge(prev, room, db.lastChatId(room), text)) {
      const pieces = [...prev.pieces, text]
      const m = db.updateChatText(prev.chatId, bubbleText(pieces))
      if (m) {
        this.midBubble.set(staffId, { ...prev, pieces })
        this.midPosted.set(staffId, [...(this.midPosted.get(staffId) ?? []), { room, text }])
        this.emit('chat', m)
        return
      }
    }
    // 지금 하는 일의 맨 위 업무가 있으면 그 업무에 이어 적고 업무 대화방에만 보인다 (끝 글이 완료 보고·답이 되면 단체방에도 보인다 — markChatReport)
    const threadTask = this.threadTaskOf(staffId)
    const m = this.postChat(staffId, text.trim().slice(0, TASK_RESULT_MAX), undefined, undefined, room, false, threadTask ? { taskId: threadTask, threadOnly: true } : {})
    this.midBubble.set(staffId, { chatId: m.id, room, pieces: [text] })
    this.midPosted.set(staffId, [...(this.midPosted.get(staffId) ?? []), { room, text }])
    if (!this.midStart.has(staffId)) this.midStart.set(staffId, { first: m.id })
    this.markMidStart(staffId)
  }

  /**
   * 혼자 하는 일의 착수 보고 (대표 결정 12-06): 이번 일의 첫 중간 글을 지금 일의 카드에 이어 착수 보고로 표시한다.
   * 대화 지시 카드는 도구를 처음 쓸 때 생기니 그때 다시 부른다 (cardForChatWork) — 카드 없이 끝난 대화·질문 답이면 표시하지 않는다
   */
  private markMidStart(staffId: string) {
    const cur = this.midStart.get(staffId)
    if (!cur || cur.start) return
    const taskId = this.startCardOf(staffId)
    if (!taskId) return
    const marked = db.markChatReport(cur.first, { taskId, reportKind: 'start' })
    const m = marked && this.surfaceRoomless(marked)
    if (!m) return
    this.midStart.set(staffId, { ...cur, start: { chatId: m.id, taskId } })
    this.emit('chat', m)
  }

  /**
   * 착수 보고를 이을 지금 일의 카드 — 기획 하위 카드(단계 결과가 중간 보고)·취합 중 기획은 빼고, 그 사람의 착수 보고가 그 카드에 이미 있으면 없음.
   * 리더에게 위임받은 팀원 일은 리더 카드에 잇는다 (팀원도 첫 글이 착수 보고, 끝 보고는 그 카드의 중간 보고)
   */
  private startCardOf(staffId: string): string | undefined {
    for (const o of this.currentOrigins(staffId)) {
      const id = o.kind === 'task' ? o.taskId : o.kind === 'chat' ? o.cardId : o.kind === 'delegate' ? o.parentCardId : undefined
      const t = id ? this.tasks.get(id) : undefined
      if (!t || t.parentId || t.plan?.isAggregating || t.status !== 'doing') continue
      return db.countChatReports(t.id, 'start', staffId) ? undefined : t.id
    }
    return undefined
  }

  /** 내가 보낸 대화방 지시의 처리 상태를 받은 직원 몫만 고친다 (chatId가 없으면 대화방 지시가 아니다) */
  private setDelivery(chatId: number | undefined, staffId: string, patch: Partial<ChatDelivery>) {
    if (!chatId) return
    const m = db.updateChatMeta(chatId, (meta) => {
      const list = meta.deliveries ?? []
      const prev = list.find((d) => d.staffId === staffId)
      // 끝난 상태(완료·오류·멈춤·취소)는 같은 지시의 늦게 온 신호로 되돌리지 않는다
      if (prev && prev.state !== 'received' && prev.state !== 'waiting' && (patch.state === 'received' || patch.state === 'waiting')) return meta
      const next: ChatDelivery = { ...(prev ?? { staffId, state: 'received' }), ...patch }
      return { ...meta, deliveries: prev ? list.map((d) => (d.staffId === staffId ? next : d)) : [...list, next] }
    })
    if (m) this.emit('chatUpdate', m)
  }

  /**
   * 대화방 지시로 직원이 실제로 일을 시작하면(도구를 처음 쓰면) 업무 카드를 저절로 만든다 — 인사·짧은 답에는 카드가 생기지 않는다.
   * 지금 하는 지시(줄 선 지시 제외) 중 아직 카드가 없는 대화방 지시 하나에만
   */
  private cardForChatWork(staffId: string, isWork = false) {
    const s = this.hired.get(staffId)
    // 빠른 대화는 업무 보드에 카드를 만들지 않는다 (Claude Code 세션처럼 대화만)
    if (!s || !countsAsStaff(s) || s.status !== 'working') return
    const origins = this.origins.get(staffId) ?? []
    const current = origins.slice(0, Math.max(1, origins.length - this.manager.backlog(staffId)))
    const o = current.find((x) => x.kind === 'chat' && x.chatId && !x.cardId)
    // 이미 업무 카드로 하는 일이 같이 있으면 그 카드에 붙는다 — 새로 만들지 않는다
    if (!o?.chatId || current.some((x) => x.kind === 'task' || x.cardId)) return
    const chat = db.getChat(o.chatId)
    // 업무 요청 목록에 이미 붙은 말이면 새 카드를 만들지 않는다 (그 업무의 추가·수정 요청)
    if (!chat || chat.linkedTask) return
    // '기록 안 함'으로 보낸 말은 직원이 도구를 써도 업무 카드를 만들지 않는다 (보인 대로 기록한다)
    if (chat.taskRoute?.kind === 'none') return
    // 묻기만 한 말은 답하느라 읽는 도구로는 카드를 만들지 않는다 — 일을 시작하는 도구를 쓸 때 만든다
    if (!isWork && isAskingOnly(chat.text)) return
    const room = o.room || null
    const parsed = parseRoom(room ?? undefined)
    const body = chat.text.replace(/(^|\s)@\S+/g, ' ').trim() || chat.text
    const now = Date.now()
    const task: Task = {
      id: crypto.randomUUID(),
      title: summarizeInstruction(body).slice(0, 60),
      detail: body,
      status: 'doing',
      assigneeId: staffId,
      teamId: parsed?.kind === 'team' ? parsed.id : (s.teamId ?? null),
      labId: parsed?.kind === 'lab' ? parsed.id : null,
      ...(chat.attachments?.length ? { attachments: chat.attachments } : {}),
      result: '',
      createdAt: now,
      updatedAt: now,
      fromChat: { room, chatId: o.chatId },
    }
    // 처음 요청 = 그 대화 지시
    this.saveTask({ ...task, requests: [initialRequestOf(task)] })
    this.linkInitialChat(task)
    this.taskStartedAt.set(task.id, now)
    o.cardId = task.id
    this.setDelivery(o.chatId, staffId, { taskId: task.id })
    this.markMidStart(staffId)
  }

  /** 대화로 시작한 업무의 처음 말을 그 업무에 잇는다 — 업무 대화방이 첫 요청부터 보이게 (이미 다른 업무에 붙었거나 '기록 안 함'이면 그대로) */
  private linkInitialChat(task: Task) {
    const chat = task.fromChat ? db.getChat(task.fromChat.chatId) : null
    if (!chat || chat.from !== 'me' || chat.linkedTask || chat.taskRoute?.kind === 'none') return
    this.setLinkedTask(chat.id, { taskId: task.id, requestId: `${task.id}:initial`, kind: 'initial' })
  }

  // ── 업무 요청 목록 (49절) ─────────────────────────────

  /** 지금 턴이 하는 업무 카드 — 보드 카드·대화 지시 카드·위임받은 일의 리더 카드 (줄 선 지시 제외) */
  private workCardOf(staffId: string): string | undefined {
    for (const o of this.currentOrigins(staffId)) {
      const id = cardIdOf(o)
      if (id && this.tasks.has(id)) return id
    }
    return undefined
  }

  /**
   * 대표가 대기 메시지를 취소: 그 말로 붙은 업무 요청을 떼고, 그 말을 기다리느라 열어 둔 카드는
   * 아무도 그 카드로 일하지 않고 이어질 지시도 없으면 보고가 온 것처럼 닫는다 (진행 중에 갇히지 않게)
   */
  private cancelLinkedRequest(staffId: string, origin: Origin) {
    const chat = origin.chatId ? db.getChat(origin.chatId) : null
    // 여러 명에게 보낸 말이면 마지막 한 명까지 취소했을 때만 뗀다 — 남은 직원은 그 요청으로 계속 일한다
    const isOthers = chat?.deliveries?.some((d) => d.staffId !== staffId && d.state !== 'canceled')
    if (chat?.linkedTask && chat.linkedTask.kind !== 'initial' && !isOthers) {
      this.dropRequest(chat.linkedTask.taskId, chat.linkedTask.requestId)
      this.setLinkedTask(chat.id, undefined)
    }
    const card = origin.cardId ? this.tasks.get(origin.cardId) : undefined
    if (!card || card.status !== 'doing' || (card.plan && !card.plan.isAggregating) || this.isWorkingOn(staffId, card.id) || this.queuedTaskIdsOf(staffId).includes(card.id)) return
    if (this.waitingMsgs.list(staffId).some((w) => w.origin.cardId === card.id)) return
    const plan = card.plan ? { plan: closedPlan(card.plan) } : {}
    this.closeWithoutReport({ ...card, ...plan }, card.needsReview ? 'review' : finishedStatusOf(card))
  }

  /**
   * 업무 요청 자동 연결 (대표 확정 12-07 '리더가 총괄'): 대표 말을 받은 직원이 지금 업무 카드로 일하는 중이면
   * 그 카드의 맨 위 업무(하위 업무면 기획 카드, 위임받은 일이면 리더 카드)에 추가 요청으로 붙이고 말풍선에 linkedTask를 남긴다.
   * 받은 직원이 그 업무의 담당(리더)이 아니면 리더에게 깨우지 않는 알림 (addLeadNote). 연습·빠른 대화·끝난 업무는 붙이지 않는다
   */
  private linkChatRequest(chatId: number, staffId: string, text: string, room: string, quotedTaskId?: string, pick?: { kind: ChatTaskPick; task?: Task; reopen?: boolean }): { taskId?: string; title: string; requestId: string; isOwner: boolean; reopened?: boolean } | undefined {
    const s = this.hired.get(staffId)
    if (!s || s.isPractice || !countsAsStaff(s)) return undefined
    // '기록 안 함': 어느 업무에도 붙이지 않고 리더에게 알리지도 않는다 (그냥 대화)
    if (pick?.kind === 'none') return undefined
    // 팀원에게 직접 온 말은 그 팀원에게 그대로 간다 (규칙표 C, 대표 결정 12-09). 리더에게는 깨우지 않는 알림만 — 리더 글이 대화방에 끼어들지 않게
    const memberLead = this.leadOf(staffId)
    // 대표가 값을 정했으면 짐작하지 않는다 ('새 일'이면 붙일 업무 없음). 값을 안 보낸 말(비서·예전 화면)만 짐작 규칙
    const top = pick ? (pick.kind === 'task' ? pick.task : undefined) : this.requestTargetOf(staffId, memberLead, room, quotedTaskId)
    const leadId = top ? top.assigneeId : memberLead
    if (!top) {
      if (!memberLead) return undefined
      // 붙을 업무가 없어도 리더에게 대화 번호로 알린다 — classify_request가 대화 번호로도 찾는다
      this.addLeadNote(memberLead, t('staff.msg.requestToLeadNoTask', { name: s.name, text: text.slice(0, 300), chatId }))
      return { title: '', requestId: String(chatId), isOwner: false }
    }
    // 일하는 중·계획 진행 중 온 말은 바로 추가 요청으로 확정하지 않고 '분류 대기'로 둔다 — 리더가 classify_request로 추가·수정/새 일을 가른다 (76절)
    const fresh = this.tasks.get(top.id) ?? top
    const reopenFrom = pick?.reopen && (fresh.status === 'done' || fresh.status === 'review') ? fresh.status : undefined
    const req = makeRequest({ kind: 'add', text, at: Date.now(), chatId, room, toStaffId: staffId, isUnsorted: true })
    // 끝난 업무에 말하면 바로 다시 연다 (대표 결정): 리더가 붙이기 도구로 여는 것과 같은 방식. 그 전 상태를 요청에 남겨 취소·질문일 때 되돌린다
    this.addRequest(top.id, reopenFrom ? { ...req, reopenedFrom: reopenFrom } : req, reopenFrom ? this.reopenPatch(fresh) : {})
    if (reopenFrom) this.taskStartedAt.set(top.id, Date.now())
    const reopened = reopenFrom ? { reopened: true } : {}
    if (leadId && leadId !== staffId && this.hired.has(leadId)) {
      this.addLeadNote(leadId, t('staff.msg.requestLinked', { name: s.name, text: req.text.slice(0, 300), title: top.title, requestId: req.id }))
      return { taskId: top.id, title: top.title, requestId: req.id, isOwner: false, ...reopened }
    }
    return { taskId: top.id, title: top.title, requestId: req.id, isOwner: leadId === staffId, ...reopened }
  }

  /** 끝난(확인 대기·완료) 업무를 다시 여는 값: 진행 중으로, 기획이면 취합 중으로 (attach_to_task와 같은 방식) */
  private reopenPatch(task: Task): Partial<Task> {
    return { status: 'doing', ...(task.plan ? { plan: { ...task.plan, isAggregating: true, isPaused: false } } : {}) }
  }

  /**
   * 대표 말이 붙을 맨 위 업무 (76절): ① 답장한 말의 업무 ② 일하는 중이면 지금 업무 — 단, 그 업무가 다른 방이고 이 방에 진행 중 업무가 있으면 이 방 것
   * ③ 쉬는 중이면 이 방에서 진행 중인 기획 업무. 리더면 자기 업무, 팀원이면 리더의 업무(또는 팀원이 스스로 맡아 하던 카드)
   * strict: '받는 업무' 표시가 보이는 말 — 이 방에 맞는 업무가 없으면 다른 방 업무에 붙이지 않는다
   */
  private requestTargetOf(staffId: string, memberLead: string | null, room: string, quotedTaskId?: string, strict = false): Task | undefined {
    const owners = new Set([staffId, ...(memberLead ? [memberLead] : [])])
    const topOf = (id: string | undefined) => (id ? this.tasks.get(topTaskId(id, (x) => this.tasks.get(x))) : undefined)
    const isOpen = (x: Task | undefined): x is Task => Boolean(x && !x.isPractice && x.status !== 'done' && x.assigneeId && owners.has(x.assigneeId))
    const quoted = topOf(quotedTaskId)
    if (isOpen(quoted)) return quoted
    const roomPlans = [...this.tasks.values()]
      .filter((x) => !x.parentId && x.plan && x.status === 'doing' && isOpen(x) && this.taskRoom(x.id) === room)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const working = this.hired.get(staffId)?.status === 'working' ? topOf(this.workCardOf(staffId)) : undefined
    const current = working && !working.isPractice && working.status !== 'done' ? working : undefined
    // 팀원이 리더 몫이 아닌 자기 카드로 일하는 중이면 그 카드 (리더가 맡긴 일이면 리더 카드가 맨 위다)
    if (current && (owners.has(current.assigneeId ?? '') || current.assigneeId === staffId)) {
      // 하던 일이 다른 방 업무이고 이 방에 맞는 업무가 없으면: 표시가 보이는 말(strict)은 '새 일', 표시 없는 비서 등은 지금처럼 하던 업무
      return this.taskRoom(current.id) !== room ? roomPlans[0] ?? (strict ? undefined : current) : current
    }
    return roomPlans[0]
  }

  /** 리더에게 보낸 말에 붙이는 연결 안내: 이 방에서 하던·3일 안에 끝난 그 리더의 맨 위 업무 (attach_to_task로 붙이게) */
  private attachHintFor(staffId: string, chatId: number, room: string): string {
    if (!this.hasDelegates(staffId)) return ''
    const now = Date.now()
    const list = [...this.tasks.values()]
      .filter((x) => !x.parentId && !x.isPractice && x.assigneeId === staffId && this.taskRoom(x.id) === room && (x.status !== 'done' || now - taskEndedAt(x) < REOPEN_MS))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 5)
    if (!list.length) return ''
    const lines = list.map((x) => `- ${x.title} (id: ${x.id}, ${t(x.status === 'done' ? 'staff.msg.requestAttachDone' : 'staff.msg.requestAttachOpen')})`)
    return `\n\n${t('staff.msg.requestAttachHint', { chatId, list: lines.join('\n') })}`
  }

  /** 맨 위 업무에 요청 한 줄을 붙이고, 대화 말이면 말풍선에 연결을 남긴다 */
  private addRequest(taskId: string, req: TaskRequest, patch: Partial<Task> = {}) {
    const task = this.tasks.get(taskId)
    if (!task) return
    this.saveTask({ ...task, ...patch, requests: [...(task.requests ?? []), req], updatedAt: Date.now() })
    if (req.chatId) this.setLinkedTask(req.chatId, { taskId, requestId: req.id, kind: req.kind, ...(req.isUnsorted ? { isUnsorted: true } : {}) })
  }

  private setLinkedTask(chatId: number, linked: ChatMessage['linkedTask']): ChatMessage | null {
    const m = db.updateChatMeta(chatId, (meta) => {
      const next = { ...meta, linkedTask: linked }
      if (linked || !next.threadOnly) return next
      // 떼고 나서 볼 업무 대화방이 없으면(이어진 업무가 없거나 지워짐) 단체방에 보인다 — 두 곳 모두에서 사라지지 않게
      const left = threadTaskIdOf(next, (id) => topTaskId(id, (x) => this.tasks.get(x)))
      return left && this.tasks.has(left) ? next : { ...next, threadOnly: undefined }
    })
    if (m) this.emit('chatUpdate', m)
    return m
  }

  /** 요청 id로 요청과 그 업무 카드 */
  private findRequest(requestId: string): { task: Task; req: TaskRequest } | undefined {
    for (const task of this.tasks.values()) {
      const req = task.requests?.find((r) => r.id === requestId)
      if (req) return { task, req }
    }
    return undefined
  }

  /**
   * 취소·이동으로 카드를 다시 닫는다. 다시 연 뒤 담당의 새 보고가 없었으면 보고 시각(history의 마지막 확인 대기·완료 줄)은 예전 그대로 둔다
   */
  private closeWithoutReport(task: Task, status: 'review' | 'done') {
    const back = rewindTaskHistory(task.history, status)
    const isReported = back && db.taskReportChats(task.id).some((m) => m.from === task.assigneeId && m.ts >= back.since)
    this.saveTask({ ...task, status, ...(back && !isReported ? { history: back.history } : {}), updatedAt: Date.now() })
  }

  /**
   * 요청을 업무에서 뗀다 (처음 요청은 떼지 않는다). 떼어도 리더가 옛 id로 부르면 그 말을 찾도록 말에 옛 id를 남기고,
   * 이 요청 때문에 다시 열었던 업무는 다른 열린 요청이 없으면 원래 상태(확인 대기·완료)로 돌려 준다 — 진행 중에 갇히지 않게
   */
  private dropRequest(taskId: string, requestId: string, opts: { keepOpen?: boolean } = {}) {
    const task = this.tasks.get(taskId)
    const req = task?.requests?.find((r) => r.id === requestId && r.kind !== 'initial')
    if (!task || !req) return
    const all = task.requests ?? []
    let rest = all.filter((r) => r.id !== requestId)
    // 다시 열기 전부터 남아 있던 요청은 끝난 업무의 것이라 따지지 않는다. 다시 연 뒤 온 요청이 남았으면 진행 중으로 두고, 돌아갈 상태를 그 요청에 넘긴다
    // '다시 연 뒤'는 말한 시각이 아니라 붙은 순서로 본다 (예전에 한 말을 나중에 붙일 수 있다)
    const later = all.slice(all.indexOf(req) + 1).find((r) => unresolvedCountOf({ requests: [r] }) > 0)
    if (later && req.reopenedFrom && !later.reopenedFrom) rest = rest.map((r) => (r === later ? { ...r, reopenedFrom: req.reopenedFrom } : r))
    const restore = !opts.keepOpen && !later && task.status === 'doing' ? req.reopenedFrom : undefined
    const plan = restore && task.plan ? { plan: closedPlan(task.plan) } : {}
    if (restore) this.closeWithoutReport({ ...task, requests: rest, ...plan }, restore)
    else this.saveTask({ ...task, requests: rest, updatedAt: Date.now() })
    if (req.chatId) this.rememberMovedRequest(req.chatId, req.id)
  }

  /** 말에 '이 요청 id는 옮겨졌다'를 남긴다 (classify_request가 옛 id로 불려도 그 말을 찾는다) */
  private rememberMovedRequest(chatId: number, requestId: string) {
    db.updateChatMeta(chatId, (meta) => ({ ...meta, movedRequestIds: [...new Set([...(meta.movedRequestIds ?? []), requestId])].slice(-20) }))
  }

  /** 요청을 떼어 업무 보드에 새 카드로 (할 일 · 담당 없음). 대화 말이면 그 말이 새 카드의 처음 요청이 된다. task: 요청이 붙어 있던 업무 (없으면 어디에도 안 붙은 말) */
  private splitRequest(task: Task | undefined, req: TaskRequest): Task {
    if (task) this.dropRequest(task.id, req.id)
    const parsed = parseRoom(req.room || undefined)
    const teamId = task?.teamId ?? (parsed?.kind === 'team' ? parsed.id : null)
    const labId = task?.labId ?? (parsed?.kind === 'lab' ? parsed.id : null)
    const card = this.createTask({ title: summarizeInstruction(req.text).slice(0, 60) || req.text.slice(0, 60), detail: req.text, teamId, labId, ...(req.room !== undefined ? { room: req.room } : {}) })
    const fromChat = req.chatId ? { fromChat: { room: req.room || null, chatId: req.chatId } } : {}
    const next: Task = { ...card, ...fromChat }
    this.saveTask({ ...next, requests: [initialRequestOf(next)] })
    if (req.chatId) this.setLinkedTask(req.chatId, { taskId: card.id, requestId: `${card.id}:initial`, kind: 'initial' })
    return this.tasks.get(card.id) ?? next
  }

  /** 리더 도구 classify_request: 추가/수정 표시, new면 떼어 새 업무로 (분류 대기 표시를 뗀다) */
  private classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new' | 'question'): string {
    const id = requestId.trim()
    // 대화 번호로 불러도 찾는다 — 업무에 붙은 말이면 그 요청, 아직 안 붙은 말(팀원에게 온 새 말·리더에게 온 새 지시)이면 대화 말 그대로 (QA 12-09)
    // 요청 id가 옮겨진 뒤(대표가 [바꾸기]로 새 업무로 떼거나 다른 업무로 옮김)에 불려도 그 말을 찾는다 — 말에 남긴 옛 id로
    const chat = /^\d+$/.test(id) ? db.getChat(Number(id)) : this.findRequest(id) ? null : db.chatByMovedRequest(id)
    const found = this.findRequest(chat?.linkedTask?.requestId ?? id)
    if (!found) {
      if (chat?.from !== 'me') return t('staff.tool.request.notFound')
      // 대표가 '기록 안 함'으로 정한 말은 다시 가르지 않는다 (카드를 새로 만들지 않는다)
      if (chat.taskRoute?.kind === 'none') return t('staff.tool.request.recordNone')
      // 업무를 골라 보낸 말은 새 일로 떼지 않는다 (업무 대화방에서 한 말은 고른 것이 아니라 뗄 수 있다)
      if (kind === 'new' && chat.taskRoute?.kind === 'task' && !chat.taskRoute.inThread) return t('staff.tool.request.pinned')
      return this.classifyChat(staffId, chat, kind)
    }
    const { task, req } = found
    // 대화 지시로 저절로 생긴 카드의 처음 말을 대화 번호로 가르면: 묻는 말은 답만, 추가·수정은 붙일 업무를 고르게 (카드가 생기기 전과 같다)
    if (chat && req.kind === 'initial' && task.assigneeId && kind !== 'new') return this.classifyChat(staffId, chat, kind)
    // 대표가 [바꾸기]로 '새 업무'로 먼저 떼어 낸 말: 그 카드가 이미 있다 — 리더가 '새 일'로 가르면 그 카드를 받아 계획부터 (같은 일의 카드가 둘 생기지 않게)
    if (req.kind === 'initial' && !task.assigneeId && task.fromChat?.chatId === req.chatId) return kind === 'new' ? this.planCardFor(staffId, task) : t('staff.tool.request.initial')
    // 바꾼 뒤 그 말을 받은 팀원이 이미 맡은 카드: 리더가 '새 일'로 불러도 그 카드를 그대로 둔다 (팀원 일을 가져와 계획을 다시 만들지 않는다)
    if (kind === 'new' && req.kind === 'initial' && task.fromChat?.chatId === req.chatId && task.assigneeId && this.delegatesOf(staffId).some((m) => m.id === task.assigneeId)) return t('staff.tool.request.initial')
    if (task.assigneeId !== staffId) return t('staff.tool.request.notYours')
    // 대표가 업무를 정해 보낸 말은 그 업무의 추가·수정·질문으로만 가른다 — 새 일로 떼어 같은 일이 두 곳에 생기지 않게
    const pinned = req.chatId ? db.getChat(req.chatId)?.taskRoute : undefined
    if (kind === 'new' && req.kind !== 'initial' && pinned?.kind === 'task' && !pinned.inThread) return t('staff.tool.request.pinned')
    if (req.kind === 'initial') return kind === 'new' && task.fromChat?.chatId === req.chatId ? this.planCardFor(staffId, task) : t('staff.tool.request.initial')
    // 묻는 말·대화: 요청 목록에서 떼고 답만 (새 카드·계획 없음). 팀원에게 온 말이면 팀원이 이미 받았으니 기록만
    if (kind === 'question') {
      this.dropRequest(task.id, req.id)
      if (req.chatId) this.setLinkedTask(req.chatId, undefined)
      return this.answerAsQuestion(staffId, req.toStaffId)
    }
    if (kind === 'new') {
      const isFromThread = req.chatId ? db.getChat(req.chatId)?.taskRoute?.inThread : false
      const card = this.splitRequest(task, req)
      // 업무 대화방에서 한 말이 새 카드로 갔으면 그 대화방에 어디로 갔는지 남긴다 (그 업무 대화방에만 보인다)
      if (isFromThread) this.postChat(OFFICE_SENDER, tr('chat.threadMoved', { title: card.title }).slice(0, CHAT_TEXT_MAX), undefined, undefined, req.room || GLOBAL_ROOM, false, { taskId: task.id, threadOnly: true })
      // 이 턴이 옛 카드의 일로 남지 않게 새 카드로 옮긴다 (옛 카드에 새 계획·보고가 덮이지 않게)
      for (const o of this.origins.get(staffId) ?? []) if (o.cardId === task.id && o.chatId === req.chatId) o.cardId = card.id
      if (req.chatId) this.setDelivery(req.chatId, staffId, { taskId: card.id })
      return this.hasDelegates(staffId) ? this.planCardFor(staffId, card) : this.takeSplitCard(staffId, card, req.chatId)
    }
    this.saveTask({ ...task, requests: (task.requests ?? []).map((r) => (r.id === req.id ? { ...sortedRequest(r), kind } : r)), updatedAt: Date.now() })
    if (req.chatId) this.setLinkedTask(req.chatId, { taskId: task.id, requestId: req.id, kind })
    // 범위 안 추가는 결재 없이 알림만 (계획은 그대로), 수정은 범위가 바뀌면 고친 계획을 다시 결재에
    // 누르면 그 업무의 계획 카드가 열린다 (대표 결정 12-09 — 범위 판단이 틀렸으면 대표가 바로 확인)
    if (kind === 'add') this.emit('notify', { title: t('notify.requestAdded', { title: task.title }), body: req.text.slice(0, 120), staffId, ...(task.plan ? { taskId: task.id } : {}) })
    // 승인된 계획에 범위 안 추가면 계획을 다시 올리지 않게 분명히 적는다 (QA 12-09: 리더가 승인 전으로 알고 다시 결재에 올림)
    const addHint = kind === 'add' && task.plan?.status === 'approved' ? `\n${t('staff.tool.request.addHint', { title: task.title })}` : ''
    return `${t('staff.tool.request.classified', { title: task.title, kind })}${kind === 'change' ? `\n${t('staff.tool.request.changeHint', { title: task.title })}` : addHint}`
  }

  /** 새 일: 리더 카드로 받는다. 작은 일은 이번 답에서 바로 하고, 큰 일은 propose_plan(task)이 이 카드를 고른다 (12-30: 크기와 상관없이 계획부터 → 큰 일만) */
  private planCardFor(staffId: string, card: Task): string {
    // 팀원 없는 직원은 계획 없이 그 카드를 이어받는다 (이미 있던 카드는 끝날 때 갈 칸을 바꾸지 않는다)
    if (!this.hasDelegates(staffId)) return this.takeSplitCard(staffId, card, card.fromChat?.chatId, false)
    this.saveTask({ ...card, assigneeId: staffId, status: 'doing', updatedAt: Date.now() })
    if (!cardIdsOf(this.origins.get(staffId) ?? []).includes(card.id)) this.addCurrentOrigin(staffId, { kind: 'task', taskId: card.id, room: this.taskRoom(card.id) ?? this.roomOf(staffId) })
    this.emit('notify', { title: t('notify.requestNew'), body: card.title, staffId })
    return t('staff.tool.request.splitPlan', { title: card.title })
  }

  /** 팀원 없는 직원의 '새 일': 새 카드를 부른 직원의 일로 잇는다 — 지금 턴이 그 카드의 일이 되어 완료 보고와 함께 끝난다 */
  private takeSplitCard(staffId: string, card: Task, chatId: number | undefined, needsReview = true): string {
    // 새로 뗀 카드는 대화에서 왔어도 끝나면 확인 대기 — 카드에 적어 두어 앱을 다시 켜도 남는다
    this.saveTask({ ...card, ...(needsReview ? { needsReview } : {}), assigneeId: staffId, status: 'doing', updatedAt: Date.now() })
    if (!this.taskStartedAt.has(card.id)) this.taskStartedAt.set(card.id, Date.now())
    const own = this.currentOrigins(staffId).find((o) => chatId !== undefined && o.chatId === chatId)
    if (own) own.cardId = card.id
    else if (!cardIdsOf(this.origins.get(staffId) ?? []).includes(card.id)) this.addCurrentOrigin(staffId, { kind: 'task', taskId: card.id, room: this.taskRoom(card.id) ?? this.roomOf(staffId) })
    if (chatId !== undefined) this.setDelivery(chatId, staffId, { taskId: card.id })
    return t('staff.tool.request.split', { title: card.title })
  }

  /** 업무에 안 붙은 대화 말을 대화 번호로 가른다: 묻는 말이면 답만, 새 일이면 그 말로 카드(이미 그 말로 생긴 카드가 있으면 그 카드)를 만들어 계획부터 */
  private classifyChat(staffId: string, chat: ChatMessage, kind: 'add' | 'change' | 'new' | 'question'): string {
    const room = chat.room ?? GLOBAL_ROOM
    const toStaffId = this.mentionedMemberOf(staffId, chat.text) ?? (this.delegatesOf(staffId).some((m) => m.id === chat.replyTo?.from) ? chat.replyTo?.from : undefined)
    const body = chat.text.replace(/(^|\s)@\S+/g, ' ').trim() || chat.text
    if (kind === 'question') return this.answerAsQuestion(staffId, toStaffId)
    if (kind !== 'new') return t('staff.tool.request.needAttach', { chatId: chat.id })
    // 대화 지시로 이미 생긴 카드(도구를 쓰면 저절로 생긴다)가 있으면 그 카드로 — 같은 일의 카드가 둘 생기지 않게
    // 끝난 카드도 같은 기준 — 같은 말로 카드가 또 생기지 않게 (끝난 것·팀원이 맡은 것은 다시 열지 않고 그대로 둔다)
    const made = this.cardOfChat(chat.id)
    if (made) return made.status === 'done' || (made.assigneeId && made.assigneeId !== staffId) ? t('staff.tool.request.initial') : this.planCardFor(staffId, made)
    const card = this.splitRequest(undefined, makeRequest({ kind: 'add', text: body, at: chat.ts, chatId: chat.id, room, toStaffId: toStaffId ?? staffId }))
    return this.hasDelegates(staffId) ? this.planCardFor(staffId, card) : this.takeSplitCard(staffId, card, chat.id)
  }

  /** 팀원 이름이 불린 말이면 그 팀원 (대화 번호로 가를 때 누구에게 온 말인지) */
  private mentionedMemberOf(leadId: string, text: string): string | undefined {
    return this.delegatesOf(leadId).find((m) => text.includes(`@${m.name}`))?.id
  }

  /** 묻는 말로 가름: 리더 자신에게 온 말이면 답만, 팀원에게 온 말이면 팀원이 이미 받아 답하므로 기록만 (다시 전하지 않는다, 규칙표 C) */
  private answerAsQuestion(staffId: string, toStaffId: string | null | undefined): string {
    const member = toStaffId && toStaffId !== staffId ? this.hired.get(toStaffId) : undefined
    if (!member) return t('staff.tool.request.question')
    return t('staff.tool.request.questionRecorded', { name: member.name })
  }

  /** 리더 도구 check_request: 요청마다 반영 여부 */
  private checkRequest(staffId: string, requestId: string, state: 'done' | 'skipped' | 'doing', note?: string): string {
    const found = this.findRequest(requestId)
    if (!found) return t('staff.tool.request.notFound')
    const { task } = found
    if (task.assigneeId !== staffId) return t('staff.tool.request.notYours')
    const now = Date.now()
    const memo = note?.trim().slice(0, 500)
    const requests = (task.requests ?? []).map((r) => (r.id === requestId ? { ...r, state, checkedAt: now, ...(memo ? { note: memo } : {}) } : r))
    this.saveTask({ ...task, requests })
    return t('staff.tool.request.checked', { title: task.title, state, n: unresolvedCountOf({ requests }) })
  }

  /**
   * 리더 도구 attach_to_task: 대표가 방에서 리더에게 보낸 말을 그 방의 리더 업무(하던 것 또는 3일 안에 끝난 것)에 붙인다.
   * 검토·완료 칸이면 다시 진행 중으로 열고 이번 턴을 그 카드의 일로 이어 (턴이 끝나면 보고로 다시 닫힌다). 기획 카드는 취합 보고처럼 리더가 마무리
   */
  private attachToTask(staffId: string, taskId: string, chatId: number): string {
    const task = this.tasks.get(taskId)
    if (!task || task.parentId || task.isPractice || task.assigneeId !== staffId) return t('staff.tool.attach.noTask')
    const chat = db.getChat(chatId)
    const room = this.taskRoom(task.id)
    if (!chat || chat.from !== 'me' || room === undefined || (chat.room ?? GLOBAL_ROOM) !== room) return t('staff.tool.attach.noChat')
    if (task.status === 'done' && Date.now() - taskEndedAt(task) >= REOPEN_MS) return t('staff.tool.attach.tooOld')
    // 이미 다른 업무에 붙어 있던 말이면 거기서 뗀다 (같은 업무면 그대로)
    if (chat.linkedTask?.taskId === task.id) return t('staff.tool.attach.done', { title: task.title, reopened: '' })
    if (chat.linkedTask) this.dropRequest(chat.linkedTask.taskId, chat.linkedTask.requestId)
    this.foldAutoCard(staffId, chatId, task.id)
    const body = chat.text.replace(/(^|\s)@\S+/g, ' ').trim() || chat.text
    const req = makeRequest({ kind: 'add', text: body, at: chat.ts, chatId, room, toStaffId: staffId })
    const reopen = task.status === 'review' || task.status === 'done'
    const plan = reopen && task.plan ? { plan: { ...task.plan, isAggregating: true, isPaused: false } } : {}
    this.addRequest(task.id, req, reopen ? { status: 'doing', ...plan } : {})
    if (reopen) {
      // 이번 턴을 그 카드의 일로 — 그 말의 지시에 카드를 잇고, 없으면 카드 출처를 더한다
      const o = (this.origins.get(staffId) ?? []).find((x) => x.chatId === chatId)
      if (o) o.cardId = task.id
      else this.addCurrentOrigin(staffId, { kind: 'user', room, cardId: task.id })
      this.taskStartedAt.set(task.id, Date.now())
      this.setDelivery(chatId, staffId, { taskId: task.id })
    }
    return t('staff.tool.attach.done', { title: task.title, reopened: reopen ? t('staff.tool.attach.reopened') : '' })
  }

  /** 이번 말로 방금 저절로 생긴 빈 카드는 그 말을 앞 업무에 붙이면 거둔다 — 두 카드가 되어 하나가 진행 중에 남지 않게. 이번 턴은 붙인 업무의 일로 잇는다 */
  private foldAutoCard(staffId: string, chatId: number, intoId: string) {
    const card = this.cardOfChat(chatId)
    if (!card || card.id === intoId || card.assigneeId !== staffId || card.status !== 'doing' || card.plan || card.result) return
    if ([...this.tasks.values()].some((x) => x.parentId === card.id)) return
    for (const o of this.origins.get(staffId) ?? []) if (o.cardId === card.id) o.cardId = intoId
    this.setDelivery(chatId, staffId, { taskId: intoId })
    db.deleteTaskRow(card.id)
    this.tasks.delete(card.id)
    this.taskStartedAt.delete(card.id)
  }

  /** 그 대화 말로 이미 생긴 최상위 업무 카드 (끝난 것 포함, 가장 나중 것) */
  private cardOfChat(chatId: number): Task | undefined {
    return [...this.tasks.values()].filter((x) => x.fromChat?.chatId === chatId && !x.parentId && !x.isPractice).sort((a, b) => b.createdAt - a.createdAt)[0]
  }

  /** 이미 있는 카드를 그 말의 '처음 요청'으로 잇는다 (처음 요청이 없던 옛 카드면 만들어 넣는다) */
  private linkChatToCard(card: Task, chatId: number): Task {
    let cur = card
    if (!cur.requests?.some((r) => r.kind === 'initial')) {
      cur = { ...cur, requests: [initialRequestOf(cur), ...(cur.requests ?? [])] }
      this.saveTask(cur)
    }
    const initial = cur.requests?.find((r) => r.kind === 'initial')
    this.setLinkedTask(chatId, { taskId: cur.id, requestId: initial?.id ?? `${cur.id}:initial`, kind: 'initial' })
    return this.tasks.get(cur.id) ?? cur
  }

  /**
   * 새 업무로 바꾼 말을 받은 직원(보낸 말의 처리 표시 첫 직원)의 일로 카드를 잇는다:
   * 일하는 중(줄 선 것 포함)이면 진행 중·담당, 대기 메시지면 담당만(시작할 때 진행 중), 이미 끝냈으면 그 보고를 이어 확인 대기,
   * 리더가 이 말로 팀원에게 맡겼으면 맡긴 일의 리더 카드도 새 카드로. 받은 직원이 없으면 그대로 (담당 없는 할 일)
   */
  private handChatCardToReceiver(chatId: number, cardId: string) {
    const chat = db.getChat(chatId)
    const card = this.tasks.get(cardId)
    if (!chat || !card) return
    // 맡긴 일: 리더 카드 표시를 새 카드로 (팀원이 끝낼 때까지 새 카드를 끝내지 않고, 팀원 보고로 리더를 같은 카드로 깨운다)
    const pools: Origin[] = [...[...this.origins.values()].flat(), ...[...this.heldLocal.values()].flatMap((hs) => hs.map((h) => h.origin)), ...this.netParked.allOrigins(), ...[...this.hired.keys()].flatMap((id) => this.waitingMsgs.list(id).map((w) => w.origin))]
    const delegated = pools.filter((o) => o.kind === 'delegate' && o.parentChatId === chatId)
    for (const o of delegated) if (o.kind === 'delegate') o.parentCardId = cardId
    const leadOfDelegated = delegated.find((o) => o.kind === 'delegate')
    const receiverId = chat.deliveries?.find((d) => this.hired.has(d.staffId))?.staffId ?? (leadOfDelegated?.kind === 'delegate' && this.hired.has(leadOfDelegated.leadId) ? leadOfDelegated.leadId : undefined)
    if (!receiverId) return
    const delivery = chat.deliveries?.find((d) => d.staffId === receiverId)
    const origins = this.origins.get(receiverId) ?? []
    const running = origins.find((o) => o.kind === 'chat' && o.chatId === chatId)
    const held = this.waitingMsgs.list(receiverId).find((w) => w.origin.chatId === chatId)
    const own = running ?? held?.origin
    // 카드 표시: 지금 턴(또는 줄 선 지시·대기 메시지)이 새 카드의 일
    if (own) own.cardId = cardId
    const isOpen = Boolean(running) || delegated.length > 0
    let status: Task['status'] | undefined
    let reportChat: Task['reportChat'] | undefined
    if (isOpen) status = 'doing'
    else if (held) status = 'todo'
    else if (delivery?.state === 'done' && delivery.reportId !== undefined) {
      status = 'review'
      const report = db.getChat(delivery.reportId)
      if (report) reportChat = { chatId: report.id, room: report.room ?? GLOBAL_ROOM }
    } else if (delivery && delivery.state !== 'canceled') status = 'todo'
    else return
    // 이미 담당이 있는 카드(그 말로 직원이 만든 카드)는 담당·상태를 건드리지 않는다 — 가리키는 곳만 맞춘다
    if (!card.assigneeId) {
      this.saveTask({ ...card, assigneeId: receiverId, status, ...(reportChat ? { reportChat } : {}), updatedAt: Date.now() })
      if (reportChat) {
        const report = db.getChat(reportChat.chatId)
        if (report && !report.taskId) {
          const marked = db.markChatReport(report.id, { taskId: card.id, reportKind: report.reportKind ?? 'final' })
          if (marked) this.emit('chatUpdate', marked)
        }
      }
    }
    if (status === 'doing' && this.tasks.get(cardId)?.status === 'doing' && !this.taskStartedAt.has(cardId)) this.taskStartedAt.set(cardId, Date.now())
    this.setDelivery(chatId, receiverId, { taskId: cardId })
  }

  /** 옛 업무가 요청이 빠진 뒤 아무도 하지 않고 이어질 지시도 없는데 진행 중이면 닫는다 (진행 중에 갇히지 않게) */
  private settleIdleCard(cardId: string) {
    const card = this.tasks.get(cardId)
    const staffId = card?.assigneeId
    if (!card || !staffId || card.status !== 'doing' || card.isPractice || (card.plan && !card.plan.isAggregating)) return
    if (unresolvedCountOf(card) > 0 || this.isCardAwaitingTeam(card.id, staffId)) return
    if ([...this.hired.keys()].some((id) => cardIdsOf(this.origins.get(id) ?? []).includes(card.id) || this.waitingMsgs.list(id).some((w) => w.origin.cardId === card.id))) return
    const plan = card.plan ? { plan: closedPlan(card.plan) } : {}
    this.closeWithoutReport({ ...card, ...plan }, card.needsReview ? 'review' : finishedStatusOf(card))
  }

  /**
   * 대표가 말풍선 아래 [바꾸기]로 업무 요청 연결을 고친다: 다른 업무(카드 id — 맨 위 업무로 올려 붙임) · 'new' 새 업무로 · 'none' 기록 안 함.
   * kind('add'|'change')를 주면 추가/수정 요청으로 표시한다 (같은 업무면 표시만 바꾼다).
   * 바뀐 말풍선을 돌려준다 (내 말이 아니거나 고칠 게 없으면 null)
   */
  moveTaskRequest(chatId: number, target: string, kind?: 'add' | 'change' | null): ChatMessage | null {
    const m = this.moveTaskRequestInner(chatId, target, kind)
    // 업무 대화방에서 한 말이 다시 업무에 이어지면 업무 대화방에만 보이게 되돌린다 ('기록 안 함'으로 단체방에 내보냈던 말)
    if (m && target !== 'none' && m.taskRoute?.inThread && m.linkedTask && !m.threadOnly) {
      const shown = db.updateChatMeta(chatId, (meta) => ({ ...meta, threadOnly: true }))
      if (shown) return (this.emit('chatUpdate', shown), shown)
    }
    return m
  }

  private moveTaskRequestInner(chatId: number, target: string, kind?: 'add' | 'change' | null): ChatMessage | null {
    const nextKind = kind === 'add' || kind === 'change' ? kind : undefined
    const chat = db.getChat(chatId)
    if (!chat || chat.from !== 'me') return null
    const linked = chat.linkedTask
    const cur = linked ? this.findRequest(linked.requestId) : undefined
    if (target === 'none') {
      if (cur && cur.req.kind !== 'initial') this.dropRequest(cur.task.id, cur.req.id)
      // 기록 안 함으로 정한 말은 표시를 남겨 리더가 나중에 분류하려 해도 카드를 새로 만들지 않는다
      const m = db.updateChatMeta(chatId, (meta) => ({ ...meta, linkedTask: undefined, threadOnly: undefined, taskRoute: { kind: 'none', ...(meta.taskRoute?.inThread ? { inThread: true } : {}) } }))
      if (m) this.emit('chatUpdate', m)
      return m
    }
    const body = chat.text.replace(/(^|\s)@\S+/g, ' ').trim() || chat.text
    const room = chat.room ?? GLOBAL_ROOM
    // 처음 요청(그 말로 생긴 카드)은 떼지 않는다 — 이미 그 말의 업무다
    if (cur?.req.kind === 'initial') return null
    // 대표가 직접 고르면 분류가 끝난 것이다
    const base = sortedRequest(cur?.req ?? makeRequest({ kind: 'add', text: body, at: chat.ts, chatId, room, toStaffId: null }))
    const req = nextKind ? { ...base, kind: nextKind } : base
    if (target === 'new') {
      // 그 말로 이미 생긴 카드(끝난 것 포함)가 있으면 새로 만들지 않고 그 카드로 잇는다 — 같은 말의 업무가 둘 생기지 않게
      const made = this.cardOfChat(chatId)
      let next: Task
      if (made) {
        if (cur) this.dropRequest(cur.task.id, cur.req.id)
        next = this.linkChatToCard(made, chatId)
      } else {
        next = this.splitRequest(cur?.task, req)
      }
      // 그 말을 받은 직원이 있으면 새 카드가 그 직원의 일로 이어진다 (하던 턴은 끊지 않는다)
      this.handChatCardToReceiver(chatId, next.id)
      if (cur && cur.task.id !== next.id) this.settleIdleCard(cur.task.id)
      return db.getChat(chatId)
    }
    const dest = this.tasks.get(target)
    if (!dest) throw new InvalidArgsError(t('officeMsg.errRequestNoTask'))
    const topId = topTaskId(dest.id, (id) => this.tasks.get(id))
    const top = this.tasks.get(topId)
    if (!top || top.isPractice) throw new InvalidArgsError(t('officeMsg.errRequestNoTask'))
    if (cur?.task.id === top.id) {
      if (!nextKind || (nextKind === cur.req.kind && !cur.req.isUnsorted)) return chat
      this.saveTask({ ...cur.task, requests: (cur.task.requests ?? []).map((r) => (r.id === cur.req.id ? { ...sortedRequest(r), kind: nextKind } : r)), updatedAt: Date.now() })
      return this.setLinkedTask(chatId, { taskId: top.id, requestId: cur.req.id, kind: nextKind })
    }
    if (cur) this.dropRequest(cur.task.id, cur.req.id)
    this.addRequest(top.id, { ...req, id: crypto.randomUUID(), state: 'todo', reopenedFrom: undefined, toStaffId: req.toStaffId ?? top.assigneeId })
    return db.getChat(chatId)
  }

  /** 보고 말풍선 반응: 👍 = 확인 끝 — 이어진 카드가 확인 대기면 완료로 옮긴다 (직원에게 말이 가지 않는다) */
  reactChat(messageId: number, kind: 'like' | 'none') {
    const m = db.updateChatMeta(messageId, (meta) => ({ ...meta, reaction: kind === 'like' ? { kind: 'like', at: Date.now() } : undefined }))
    if (!m) return
    this.emit('chatUpdate', m)
    const task = m.taskId ? this.tasks.get(m.taskId) : undefined
    if (kind === 'like' && task && task.status === 'review') this.updateTask(task.id, { status: 'done' })
  }

  searchChat(query: string, room?: string | null): ChatSearchHit[] {
    const loaded = new Set(db.recentChat(CHAT_HISTORY).map((m) => m.id))
    return db.searchChat(query, room, OFFICE_SENDER).map((message) => ({ message, isOld: !loaded.has(message.id) }))
  }

  chatAround(messageId: number) {
    return db.chatAround(messageId)
  }

  /** 하위 업무 줄 '보고로 가기': 카드에 적힌 보고 → 기획의 최종 보고 → 보고 기록에서 고른 것. 못 찾으면 카드의 방만 */
  findTaskReport(taskId: string): TaskReportLink | null {
    const task = this.tasks.get(taskId)
    if (!task) return null
    const room = this.planRoom(taskId)
    const at = (m: ChatMessage | null | undefined): TaskReportLink | undefined => (m ? { room: m.room ?? GLOBAL_ROOM, chatId: m.id } : undefined)
    const saved = task.reportChat?.chatId ?? task.plan?.reportChatId
    const found = (saved !== undefined ? at(db.getChat(saved)) : undefined) ?? at(this.pickReport(task, room))
    return found ?? { room }
  }

  private pickReport(task: Task, room: string) {
    const doneAt = doneAtOf(task)
    const near = task.assigneeId ? db.reportChatsBetween(task.assigneeId, doneAt - REPORT_NEAR_MS, doneAt + REPORT_NEAR_MS) : []
    return pickTaskReport({ assigneeId: task.assigneeId, doneAt, room, linked: db.taskReportChats(task.id), near })
  }

  /** 방 하나의 이전 대화 더 보기 (limit 기본 100, 최대 500) */
  chatPage(room: string | null, opts?: { beforeId?: number; limit?: number; media?: RoomMediaKind }): ChatPage {
    const limit = Math.min(Math.max(Math.floor(Number(opts?.limit) || 100), 1), 500)
    const beforeId = typeof opts?.beforeId === 'number' && Number.isFinite(opts.beforeId) ? opts.beforeId : undefined
    if (opts?.media === 'photos' || opts?.media === 'results') return db.roomMediaPage(room || GLOBAL_ROOM, opts.media, limit, beforeId)
    return db.chatPage(room || GLOBAL_ROOM, limit, beforeId)
  }

  /** 대화 기록 파일의 보낸 사람 이름 — 대표·사무실 안내·직원(퇴사했으면 id) */
  private logSender(from: string) {
    if (from === 'me') return t('chatLog.me')
    if (from === OFFICE_SENDER) return t('chatLog.office')
    return this.hired.get(from)?.name ?? from
  }

  /** 방 대화 기록 파일(제목·본문). room null·'' = 전체 방, 'quick:<id>' = 빠른 대화 */
  roomChatLog(room: string | null): { title: string; text: string } {
    const r = room || GLOBAL_ROOM
    const quickId = quickStaffIdOf(r)
    const title = !r ? t('chatLog.globalRoom') : quickId ? this.hired.get(quickId)?.quickTitle || t('quick.staffName') : (findRoom(r, [...this.teams.values()], [...this.labs.values()], [...this.chatGroups.values()])?.name ?? r)
    const lines = db.roomChatAll(r).map((m) => ({ ts: m.ts, from: this.logSender(m.from), text: m.text, attachments: m.attachments }))
    return { title, text: chatLogMarkdown(title, lines) }
  }

  /** 직원 1:1 대화 기록 파일(지시·답·결과·오류·위임만 — 도구·상태 줄은 뺀다). 없는 직원이면 null */
  staffChatLog(staffId: string): { title: string; text: string } | null {
    const s = this.hired.get(staffId)
    if (!s) return null
    const lines = db.logsAllOf(staffId, ['instruction', 'reply', 'result', 'error', 'delegate']).map((l) => ({
      ts: l.ts,
      from: l.type === 'instruction' ? (teammateOf(l.text) ?? t(internalLabel(l.text) ? 'chatLog.office' : 'chatLog.me')) : s.name,
      text: l.textI18n ? trI18n(l.textI18n) : l.text,
      attachments: l.attachments,
    }))
    return { title: s.name, text: chatLogMarkdown(s.name, lines) }
  }

  // ── 대화방 예약 보내기·반복 지시 ─────────────────────

  private putReservation(r: ChatReservation) {
    db.upsertChatReservation(r)
    this.chatReservations.set(r.id, r)
    this.scheduleEmit()
  }

  saveChatReservation(input: ChatReservationInput) {
    const prev = this.chatReservations.get(input.id)
    const text = input.text.trim()
    if (!text && !input.attachments?.length) return
    const isOnce = input.kind === 'once'
    const picked = input.taskTarget
    // 비서가 시간·글만 고치면 '받는 업무'가 안 온다 — 같은 방이면 예전 값을 지킨다 (방을 옮기면 옛 업무 대화방에 숨지 않게 푼다)
    const taskTarget: ChatTaskTarget | undefined =
      picked && ['task', 'new', 'none'].includes(picked.kind)
        ? { kind: picked.kind, ...(typeof picked.taskId === 'string' ? { taskId: picked.taskId } : {}), ...(picked.inThread === true ? { inThread: true } : {}) }
        : prev && (prev.room || null) === (input.room || null)
          ? prev.taskTarget
          : undefined
    const next: ChatReservation = {
      id: input.id,
      kind: isOnce ? 'once' : 'repeat',
      text,
      room: input.room || null,
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
      ...(isOnce ? { at: input.at ?? Date.now() } : { time: input.time ?? '09:00', weekdays: input.weekdays?.length ? input.weekdays : [1, 2, 3, 4, 5] }),
      enabled: input.enabled,
      lastRunDate: prev?.lastRunDate ?? null,
      sentCount: prev?.sentCount ?? 0,
      createdAt: prev?.createdAt ?? Date.now(),
      // 만들 때 '받는 업무'에 보인 값 — 보낼 시각까지 그대로 가져간다
      ...(taskTarget ? { taskTarget } : {}),
    }
    // 오후에 '평일 9시 반복'을 만들면 바로 한 번 나가지 않게, 오늘 몫은 건너뛴다
    this.putReservation(skipPassedToday(next, new Date()))
  }

  chatReservationAction(id: string, action: ChatReservationAction): void {
    const r = this.chatReservations.get(id)
    if (!r) return
    if (action === 'cancel') {
      db.deleteChatReservation(id)
      this.chatReservations.delete(id)
      return this.scheduleEmit()
    }
    // 반복 예약은 오늘 이미 보냈으면 또 보내지 않는다 ('지금 보내기' 두 번 누름·비서 연달아 호출)
    if (action === 'send') return r.kind !== 'once' && r.lastRunDate === reservationDay(new Date()) ? undefined : this.sendReservation(r)
    if (action === 'skip') {
      // 한 번 예약을 건너뛰면 지운다. 반복은 오늘 몫만 건너뛴다
      if (r.kind === 'once') return this.chatReservationAction(id, 'cancel')
      return this.putReservation({ ...r, isMissed: false, missedAt: undefined, lastRunDate: reservationDay(new Date()) })
    }
    this.putReservation(action === 'resume' ? skipPassedToday({ ...r, enabled: true }, new Date()) : { ...r, enabled: false })
  }

  private sendReservation(r: ChatReservation) {
    if (r.kind === 'once') {
      db.deleteChatReservation(r.id)
      this.chatReservations.delete(r.id)
      this.scheduleEmit()
    } else this.putReservation({ ...r, isMissed: false, missedAt: undefined, lastRunDate: reservationDay(new Date()), sentCount: r.sentCount + 1 })
    // 방이 없어졌으면 sendChat이 전체 방으로 보낸다
    this.sendChat(r.text, r.attachments ?? [], r.room ?? undefined, 'wait', undefined, { kind: r.kind, reservationId: r.id }, r.taskTarget)
  }

  private runDueChatReservations() {
    const now = new Date()
    for (const r of [...this.chatReservations.values()]) {
      const expired = expireMissed(r, now)
      if (expired) this.putReservation(expired)
      const cur = expired ?? r
      if (isReservationDue(cur, now)) this.sendReservation(cur)
    }
  }

  /** 결재·질문 처리 결과를 단체방 메시지에 남긴다 (어디서 처리했든 — 결재함·단체방·휴대폰) */
  private settleChat(approval: ChatApproval) {
    const m = db.settleChatApproval(approval)
    if (m) this.emit('chatUpdate', m)
    return m
  }

  // ── 기록·급여·보고서 ──────────────────────────────────

  /** since부터 기록. until(그 시각 전까지)이 없으면 지금까지 */
  timeline(since: number, until?: number) {
    const end = typeof until === 'number' && Number.isFinite(until) ? until : Date.now() + 1
    return db.allLogsBetween(since, end)
  }

  /** month: "YYYY-MM" 또는 지금 기준 "day"(오늘)·"week"(이번 주) */
  payslip(month: string): Payslip {
    const [y, mo] = month.split('-').map(Number)
    const isPeriod = month === 'day' || month === 'week'
    const since = isPeriod ? periodStart(month, new Date()) : new Date(y, mo - 1, 1).getTime()
    const until = isPeriod ? Date.now() + 1 : new Date(y, mo, 1).getTime()
    const rows = db.usageByStaffBetween(since, until).map((r) => {
      const s = this.hired.get(r.staff_id)
      // 비서 사용량은 "비서" 한 줄로 (한도 합계에는 같이 든다 — 같은 계정 사용량)
      const isSecretary = r.staff_id === SECRETARY_ID
      return {
        staffId: r.staff_id,
        name: isSecretary ? '비서' : (s?.name ?? '퇴사자'),
        role: isSecretary ? '말로 앱을 쓰는 AI 비서' : (s?.role ?? ''),
        avatar: s?.avatar ?? 0,
        costUsd: r.c,
        tokensIn: r.i,
        tokensOut: r.o,
        tasksDone: db.resultCountBetween(r.staff_id, since, until),
      }
    })
    rows.sort((a, b) => b.costUsd - a.costUsd)
    const totalTokens = rows.reduce((sum, r) => sum + budgetTokens(r), 0)
    const periods = BUDGET_PERIODS.map((period) => (period === 'month' ? { period, usedTokens: totalTokens, limitTokens: this.settings.tokenBudget.month } : this.periodUsage(period)))
    return { month, rows, totalUsd: rows.reduce((sum, r) => sum + r.costUsd, 0), budgetUsd: this.settings.monthlyBudgetUsd, totalTokens, periods, savedTokens: db.savedTokensBetween(since, until) }
  }

  /** 지금이 속한 일·주·월의 예산 토큰 사용량 */
  private periodUsage(period: BudgetPeriod, now = new Date()): PeriodUsage {
    return { period, usedTokens: budgetTokens(db.usageTotalBetween(periodStart(period, now), Date.now() + 1)), limitTokens: this.settings.tokenBudget[period] }
  }

  /** dateMs가 속한 날 앞·뒤에서 가장 가까운 기록 있는 날의 0시 (없으면 null) — 기록은 timeline·dailyReport와 같은 로그 */
  nearestRecordDay(dateMs: number, direction: 'before' | 'after' = 'before'): number | null {
    if (typeof dateMs !== 'number' || !Number.isFinite(dateMs)) throw new InvalidArgsError(t('officeMsg.errRecordDayDate'))
    return nearestRecordDayOf(dateMs, direction === 'after' ? 'after' : 'before', (bound, dir) => db.nearestLogTs(bound, dir))
  }

  /** 하루치 로그·보드·사용량으로 만드는 일일 보고서 (AI 호출 없음) */
  dailyReport(dateMs: number) {
    const day = new Date(dateMs)
    const since = startOfDay(day)
    const until = since + 24 * 60 * 60 * 1000
    const logs = db.allLogsBetween(since, until)
    const lines = [`# ${tr('report.title', { date: fmtDate(day, { month: 'long', day: 'numeric', weekday: 'short' }) })}`, '']
    let total = 0
    // 빠른 대화 사용량은 보고서 합계에 넣지 않는다 (따로 합산)
    for (const s of [...this.hired.values()].filter(countsAsStaff)) {
      const mine = logs.filter((l) => l.staffId === s.id)
      const usage = db.usageSince(s.id, since, until)
      total += usage.costUsd
      if (mine.length === 0) continue
      const count = (t: LogType) => mine.filter((l) => l.type === t).length
      lines.push(`## ${s.name} · ${s.role}`)
      lines.push(tr('report.counts', { i: count('instruction'), r: count('result'), t: count('tool'), a: count('approval'), cost: `$${usage.costUsd.toFixed(3)}` }))
      for (const l of mine.filter((x) => x.type === 'instruction')) lines.push(tr('report.instruction', { text: l.text.replace(/\s+/g, ' ').slice(0, REPORT_TEXT_MAX) }))
      const lastReply = mine.filter((x) => x.type === 'reply').at(-1)
      if (lastReply) lines.push(tr('report.lastReply', { text: lastReply.text.replace(/\s+/g, ' ').slice(0, REPORT_TEXT_MAX) }))
      lines.push('')
    }
    const doneTasks = [...this.tasks.values()].filter((t) => t.updatedAt >= since && t.updatedAt < until && (t.status === 'review' || t.status === 'done'))
    if (doneTasks.length) {
      lines.push(tr('report.board'))
      // 대표가 [그만두기]로 닫은 기획·함께 닫힌 하위 업무는 완료가 아니라 [그만둠]
      for (const t of doneTasks) lines.push(`- [${isQuitTask(t) ? tr('common.quit') : t.status === 'done' ? tr('report.done') : tr('report.review')}] ${t.title}`)
      lines.push('')
    }
    lines.push(tr('report.totalCost', { cost: `$${total.toFixed(3)}` }))
    return lines.join('\n')
  }

  updateSettings(patch: Partial<Settings>) {
    // 원격(휴대폰)에서 막은 설정은 어느 경로로 와도(비서 카드 포함) 여기서 한 번 더 뺀다
    if (isRemoteCall()) patch = Object.fromEntries(Object.entries(patch).filter(([k]) => !(REMOTE_BLOCKED_SETTINGS as readonly string[]).includes(k))) as Partial<Settings>
    // 효과 없는 옛 설정(화분·사무실 색·수다)은 어디서 와도(비서 카드 포함) 바꾸지 않는다
    patch = Object.fromEntries(Object.entries(patch).filter(([k]) => !(RETIRED_SETTINGS as readonly string[]).includes(k))) as Partial<Settings>
    if (patch.company !== undefined) patch = { ...patch, company: sanitizeCompany(patch.company) }
    this.settings = { ...this.settings, ...patch }
    db.saveSettings(this.settings)
    if (patch.language !== undefined) this.applyLanguage()
    this.scheduleEmit()
  }

  /** 설정의 언어를 main 쪽 t()에 반영 (auto면 기기 언어). 화면(navigator.language)과 같은 기준인 app.getLocale()을 쓴다 —
   *  Node의 Intl 로케일은 Finder로 켜면 LANG이 비어 영어로 떨어져 화면과 main 문구 언어가 갈린다 */
  private applyLanguage() {
    setLang(resolveLang(this.settings.language, app.getLocale()))
    // 언어를 바꾸면 그 언어 번역이 없는 /명령 설명만 새로 번역한다
    for (const id of this.commands.keys()) void this.translateCommands(id)
  }

  /** 실제 한도는 엔진(Claude·Codex) 플랜이 정한다 — 앱이 정한 토큰·비용 한도 대신 플랜 사용률이 80%·100%를 넘을 때 알린다 */
  private checkPlanUsage(provider: AiProvider = 'claude') {
    for (const p of provider === 'codex' ? this.codexUsage : this.planUsage) {
      // 이미 초기화된 기간의 남은 값으로는 알리지 않는다
      if (p.percent === null || (p.resetsAt !== null && p.resetsAt <= Date.now())) continue
      const window = `${provider === 'codex' ? 'codex:' : ''}${p.type}`
      if (p.resetsAt !== null) this.linkPlanReset(window, p.resetsAt)
      this.warnBudget(
        provider === 'codex' ? 'usageCodex' : 'usage',
        planAlertScope(window, p.resetsAt, this.budgetWarned, new Date()),
        p.percent / 100,
        (ratio) =>
          (provider === 'codex' ? 'GPT(Codex) · ' : 'Claude · ') + t('notify.planUsageBody', { window: tx(`notify.planWindow.${p.type}`, tx(`planUsage.window.${p.type}`, PLAN_WINDOW_LABEL[p.type] ?? p.type)), percent: Math.round(ratio * 100) }) + (p.resetsAt ? t('notify.planReset', { when: fmtDate(p.resetsAt, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }) : ''),
      )
    }
  }

  /** 초기화 시각을 모른 채 알린 기록을 뒤늦게 온 진짜 시각에 잇는다 (같은 기간에 또 알리지 않게) */
  private linkPlanReset(window: string, resetsAt: number) {
    const linked = linkPlanReset(window, resetsAt, this.budgetWarned)
    if (linked.length === this.budgetWarned.size && linked.every((key) => this.budgetWarned.has(key))) return
    this.budgetWarned = new Set(linked)
    db.saveBudgetAlerts(linked)
  }

  /** 80%·100% 문턱마다 한 번씩만, 한 번에 둘 다 넘으면 높은 쪽만 알린다 */
  private warnBudget(kind: OfficeNoticeKind, scope: string, used: number, message: (ratio: number) => string) {
    const alert = nextBudgetAlert(scope, used, this.budgetWarned)
    if (!alert) return
    for (const key of alert.keys) this.budgetWarned.add(stampPlanKey(key, new Date()))
    this.budgetWarned = new Set(pruneAlertKeys(this.budgetWarned, new Date()))
    db.saveBudgetAlerts([...this.budgetWarned])
    this.notifyOwner(kind, t('notify.planUsage'), message(alert.ratio))
  }

  /** 대화방에 올리지 않는 앱 안내: PC에는 앱 알림으로, 휴대폰·나중에 볼 사람에게는 스냅샷의 최근 기록으로 */
  private notifyOwner(kind: OfficeNoticeKind, title: string, body: string) {
    this.notices = addOfficeNotice(this.notices, { at: Date.now(), kind, title, body })
    db.saveOfficeNotices(this.notices)
    this.emit('notify', { title, body, staffId: '' })
    this.scheduleEmit()
  }

  // ── 공통 ──────────────────────────────────────────────

  private patch(id: string, patch: Partial<db.StoredStaff>) {
    const s = this.hired.get(id)
    if (!s) return
    Object.assign(s, patch)
    if ('status' in patch || 'approvals' in patch) this.syncAwaiting(id)
    this.scheduleEmit()
  }

  /** text가 글자면 그대로, I18nArg(키+인자)면 지금 언어로 풀어 text에 넣고 키는 textI18n에 함께 저장한다 */
  private log(staffId: string, type: LogType, text: Exclude<I18nArg, number>, attachments?: Attachment[], replyTo?: LogReplyTo, extra?: db.EntryExtra): LogEntry {
    const i18n = typeof text === 'string' ? undefined : text
    if (typeof text !== 'string') text = trI18n(text)
    const c = this.counters.get(staffId) ?? {}
    c[type] = (c[type] ?? 0) + 1
    this.counters.set(staffId, c)
    // 원격 표시는 번역 키가 있는 기록에도 붙인다 (화면은 키로 다시 풀기 때문에 text에만 붙이면 표시가 빠진다)
    const marked = remoteMarked(type, text)
    const saved = db.insertLog(staffId, type, marked, attachments, i18n !== undefined && marked !== text ? remoteMarkedI18n(i18n) : i18n, replyTo)
    const entry = extra ? (db.updateLog(staffId, saved.id, extra) ?? saved) : saved
    this.emit('log', entry)
    // 도구를 찾거나 말을 가르는 사무실 도구는 아직 일이 아니다 — 카드를 먼저 만들면 말을 앞 업무에 붙인 뒤 빈 카드가 진행 중으로 남는다
    if (type === 'tool' && !/^(?:ToolSearch|mcp__office__(?:team|classify_request|attach_to_task|answer_owner))\b/.test(marked)) this.cardForChatWork(staffId)
    this.scheduleEmit()
    return entry
  }

  /** 회사 인원으로 세는 고용 직원인지 (연습·빠른 대화 제외) — 회의 참가자 등 */
  private isCountedStaff(id: string) {
    const s = this.hired.get(id)
    return Boolean(s && countsAsStaff(s))
  }

  private nextDesk() {
    // 빠른 대화 임시 직원은 책상이 없다(-1)
    const used = new Set([...this.hired.values(), ...this.external].map((s) => s.deskIndex))
    let i = 0
    while (used.has(i)) i++
    return i
  }

  /** 스트림 이벤트가 몰려도 renderer 갱신은 50ms에 한 번 */
  private scheduleEmit() {
    if (this.emitTimer) return
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null
      this.syncWorkDirs()
      this.checkCompanyLevel()
      this.freshenWishes()
      this.printPapers()
      this.emit('snapshot', this.snapshot())
    }, 50)
  }
}

function isFile(p: string) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x.getTime()
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

/** 번역 캐시 키 — 같은 설명·같은 언어면 직원·명령이 달라도 한 번만 번역한다 */
function commandTextKey(text: string, lang: Lang) {
  return `${lang}:${createHash('sha256').update(text).digest('hex').slice(0, 32)}`
}
