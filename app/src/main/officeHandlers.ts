import { app, BrowserWindow, dialog, shell } from 'electron'
import { copyFile, readFile, stat, writeFile } from 'node:fs/promises'
import { LAYOUT_FILE_MAX } from './officeLayout'
import type { LayoutPreview, LayoutSaveResult } from '../shared/officeLayoutTypes'
import path from 'node:path'
import { safeFileName } from '../shared/chatLogExport'
import type { DeleteTasksCond } from '../shared/boardCleanup'
import type { DemoReaction } from '../shared/gallery'
import type { KnowledgeInput } from '../shared/knowledge'
import type { MemoAssignInput, MemoClaimInput, MemoDeviceRef, MemoSaveInput, MemoSendEditInput } from '../shared/memo'
import type { Zone } from '../shared/economy'
import type { Office3dDoc } from '../shared/office3d'
import type { Gift3d } from '../shared/office3dEvents'
import type { NewsEdit } from '../shared/office3dPaper'
import type { StepEdit } from '../shared/office3dStarts'
import type { GridItem, SeatSetPart } from '../shared/iso/furniture'
import type { OfficeMethod } from '../shared/officeApiShape'
import type { RoomMediaKind } from '../shared/roomMedia'
import type { TutorialInput, TutorialScenario } from '../shared/tutorial'
import { HOOK_PORT, type Attachment, type MeetingOutcomeChoice, type RemoteMode } from '../shared/types'
import { listAgentTemplates } from './agents'
import { findById, saveUploads } from './attachments'
import { openFound, openKnowledgeDoc } from './fileScope'
import { artifactList, artifactOpen, artifactOpenExternal, artifactReveal, artifactVersionList } from './artifacts'
import { askHookInstalled, hooksInstalled, setAskHookInstalled, setHooksInstalled } from './external'
import { openTailscaleApp } from './remote/lan.ts'
import type { Office } from './office'
import type { RemoteService } from './remote/service.ts'
import type { ViewAsk } from './remote/viewAsk.ts'
import type { PairKind } from '../shared/peerProtocol'
import { whenLocalMcpReady } from './mcp/localMcp'
import { InvalidArgsError } from '../shared/errors'
import { t } from '../shared/i18n/index.ts'
import { peerErrorKey } from './peer/peerErrors'
import type { PeerManager } from './peer/peerManager'
import type { Secretary } from './secretary'
import type { OfficeLife } from './officeLife'
import type { CareAction, LifeReply } from '../shared/officeLife'
import { claudeStatus, openClaudeLogin, openCodexLogin, providerStatus } from './setup'
import { startGoal } from './officeStart'
import { hireMarket } from './staffPack'
import * as feature from './featureApi'
import { listServices as serviceList, connectService as serviceConnect, checkService as serviceCheck, disconnectService as serviceDisconnect } from './serviceConnect'

// OfficeApi 메서드 하나 = 처리 함수 하나. PC 화면(IPC)과 휴대폰(원격 v2 /v2/call)이 이 표를 함께 쓴다 — 같은 코드 경로
// 키는 OfficeMethod와 정확히 같아야 한다 (빠지거나 남으면 tsc 오류)

/** 대화 기록을 저장 창으로 고른 곳에 글 파일(.md)로 쓴다 — 저장한 경로, 취소면 null. PC 전용 (원격 v2는 P로 막는다) */
async function saveLogFile(log: { title: string; text: string } | null): Promise<string | null> {
  if (!log) throw new InvalidArgsError(t('chatLog.notFound'))
  const options = {
    title: t('chatLog.saveTitle'),
    defaultPath: path.join(app.getPath('documents'), `${safeFileName(t('chatLog.title', { name: log.title }))}.md`),
    filters: [{ name: t('chatLog.filter'), extensions: ['md', 'txt'] }],
  }
  const win = BrowserWindow.getFocusedWindow()
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  if (r.canceled || !r.filePath) return null
  await writeFile(r.filePath, log.text, 'utf8')
  return r.filePath
}

export type OfficeHandlers = { [K in OfficeMethod]: (...args: never[]) => unknown }

export function createOfficeHandlers(office: Office, remoteApi: () => RemoteService, secretary: () => Secretary, peerApi: () => PeerManager, viewAsk: Pick<ViewAsk, 'hold' | 'isBoxOpen'>, life: () => OfficeLife): OfficeHandlers {
  // 연결·짝짓기 실패는 화면 언어의 쉬운 문장으로 알린다 (원인 코드는 문구 키로 옮긴다)
  const peerCall = async <T>(run: () => T | Promise<T>): Promise<T> => {
    try {
      return await run()
    } catch (e) {
      throw new InvalidArgsError(t(peerErrorKey(e)))
    }
  }
  // 앱을 켠 직후엔 도구 서버가 아직 안 떴을 수 있다 — 지시를 보내기 전에 기다리고, 못 뜨면 안내만 띄운다
  const needMcp = async () => {
    if (!(await whenLocalMcpReady())) throw new InvalidArgsError(t('mcp.notReady'))
  }
  return {
    snapshot: () => office.snapshot(),
    remoteStatus: () => remoteApi().status(),
    setRemoteEnabled: (isEnabled: boolean, port?: number) => (isEnabled ? remoteApi().enable(port) : remoteApi().disable()),
    regenerateRemoteQr: () => remoteApi().regenerate(),
    revokeRemotePhone: (phoneId: string) => remoteApi().revokePhoneSlot(phoneId),
    remoteQr: () => remoteApi().qr(),
    setRemoteHost: (host: string) => remoteApi().setHost(host),
    setRemoteLanOnly: (isLanOnly: boolean) => remoteApi().setLanOnly(isLanOnly),
    dismissRemoteLanNotice: () => remoteApi().dismissLanNotice(),
    setRemoteMode: (mode: RemoteMode) => remoteApi().setMode(mode),
    refreshRemoteTailscale: () => remoteApi().refreshTailscale(),
    dismissRemoteTsNotice: () => remoteApi().dismissTsNotice(),
    openTailscaleApp: () => openTailscaleApp(),
    remoteAutoFixPort: () => remoteApi().autoFixPort(),
    remoteDecideDevice: (id: string, isApproved: boolean) => remoteApi().decideDevice(id, isApproved),
    peerPairStart: async (kind?: PairKind) => {
      const v = await remoteApi().openPairing(kind === 'phone' ? 'phone' : kind === 'view' ? 'view' : 'peer')
      if (!v) throw new InvalidArgsError(t('peer.error.pair_off'))
      return v
    },
    peerPairClose: () => remoteApi().closePairing(),
    peerSlots: () => remoteApi().peerSlots().map((s) => ({ ...s, isAskedInBox: viewAsk.isBoxOpen(s.id) })),
    peerRevokeSlot: (slotId: string) => void remoteApi().revokePeerSlot(slotId),
    peerHoldViewAsk: (isHeld: boolean) => viewAsk.hold(isHeld === true),
    peerDecideView: (slotId: string, isAllowed: boolean) => remoteApi().decidePeerView(slotId, isAllowed),
    peerPairConnect: (host: string, port: number, code: string) => peerCall(() => peerApi().pairConnect(host, port, code)),
    peerList: () => peerApi().list(),
    peerUnpair: (peerId: string) => peerCall(() => peerApi().unpair(peerId)),
    peerReconnect: (peerId: string) => peerApi().reconnect(peerId),
    hire: (input: Parameters<Office['hire']>[0]) => office.hire(input),
    hireMarket: (id: string, provider?: unknown) => hireMarket(office, id, provider ?? undefined),
    fire: (id: string) => office.fire(id),
    updateStaff: (id: string, patch: Parameters<Office['updateStaff']>[1]) => office.updateStaff(id, patch),
    // opts.replyTo: 직원 패널 답장 — 원래 기록 id (옛 휴대폰 앱처럼 값이 없으면 지금과 똑같이 보낸다)
    instruct: async (id: string, text: string, attachments?: Parameters<Office['instruct']>[3], opts?: { isAutonomous?: boolean; replyTo?: number }) => {
      await needMcp()
      const reply = office.replyFor(id, opts?.replyTo)
      return opts?.isAutonomous ? office.instructAutonomous(id, text, attachments ?? [], reply) : office.instructFromPanel(id, text, attachments ?? [], undefined, undefined, reply)
    },
    saveAttachments: (files: Parameters<typeof saveUploads>[0]) => saveUploads(files),
    openAttachment: async (id: string) => {
      const file = findById(id)
      if (!file) return
      // PC에 열 앱이 없는 안드로이드 설치 파일(apk)은 저장 창으로 내려받는다
      if (path.extname(file).toLowerCase() === '.apk') {
        const win = BrowserWindow.getFocusedWindow()
        const options = { defaultPath: path.join(app.getPath('downloads'), path.basename(file).slice(`${id}__`.length)) }
        const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
        if (!r.canceled && r.filePath) await copyFile(file, r.filePath)
        return
      }
      await shell.openPath(file)
    },
    openFoundFile: (id: string, how: 'open' | 'reveal') => openFound(office.snapshot(), String(id), how === 'reveal' ? 'reveal' : 'open'),
    openKnowledgeDoc: async (id: string) => {
      const doc = office.knowledgeList().find((e) => e.id === String(id))?.docPath
      if (!doc) throw new Error('연결 문서가 없는 지식이에요.')
      await openKnowledgeDoc(doc)
    },
    artifactList: () => artifactList(),
    artifactVersions: (id: string) => artifactVersionList(String(id)),
    artifactOpen: (id: string, version?: number) => artifactOpen(String(id), typeof version === 'number' ? version : undefined),
    artifactOpenExternal: (id: string, version?: number) => artifactOpenExternal(String(id), typeof version === 'number' ? version : undefined),
    artifactReveal: async (id: string, version?: number) => artifactReveal(String(id), typeof version === 'number' ? version : undefined),
    interrupt: (id: string, text?: string, attachments?: Attachment[], opts?: { replyTo?: number }) => office.interrupt(id, text, attachments, undefined, office.replyFor(id, opts?.replyTo)),
    waitingAction: (id: string, messageId: string, action: string) => office.waitingAction(id, messageId, action === 'now' ? 'now' : 'cancel'),
    cancelSent: (id: string, ref: Parameters<Office['cancelSent']>[1]) => office.cancelSent(id, ref),
    resumeInTerminal: (id: string) => office.resumeInTerminal(id),
    changeEngine: (id: string, provider: Parameters<Office['changeEngine']>[1]) => office.changeEngine(id, provider),
    startQuickChat: (input: Parameters<Office['startQuickChat']>[0]) => office.startQuickChat(input),
    closeQuickChat: (id: string) => office.closeQuickChat(id),
    deleteQuickChat: (id: string) => office.deleteQuickChat(id),
    quickChatStats: () => office.quickChatStats(),
    decide: (approvalId: string, allow: boolean) => office.decide(approvalId, allow),
    requestRevision: (approvalId: string, reason: string) => office.requestRevision(String(approvalId ?? ''), String(reason ?? '')),
    ackScheduleResults: (runIds: string[]) => office.ackScheduleResults(runIds),
    refineInstruction: (text: string, purpose?: string) => office.refineInstruction(String(text ?? ''), purpose === 'memo' || purpose === 'chat' ? purpose : 'task'),
    layoutSave: async (): Promise<LayoutSaveResult> => {
      const { file, itemCount } = office.layoutExport()
      const options = { title: '사무실 배치 저장', defaultPath: path.join(app.getPath('documents'), `사무실-배치-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: '사무실 배치', extensions: ['json'] }] }
      const win = BrowserWindow.getFocusedWindow()
      const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
      if (r.canceled || !r.filePath) return { ok: false, path: null, itemCount }
      await writeFile(r.filePath, JSON.stringify(file, null, 2), 'utf8')
      return { ok: true, path: r.filePath, itemCount }
    },
    layoutPreview: async (): Promise<LayoutPreview | null> => {
      const options = { title: '사무실 배치 불러오기', properties: ['openFile' as const], filters: [{ name: '사무실 배치', extensions: ['json'] }] }
      const win = BrowserWindow.getFocusedWindow()
      const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
      if (r.canceled || !r.filePaths[0]) return null
      const file = r.filePaths[0]
      const info = await stat(file)
      if (info.size > LAYOUT_FILE_MAX) throw new InvalidArgsError('사무실 배치 파일이 아니에요. 이 앱에서 저장한 배치 파일을 골라 주세요.')
      return office.layoutPreview(await readFile(file, 'utf8'), path.basename(file))
    },
    layoutApply: (previewId: string) => office.layoutApply(String(previewId ?? '')),
    layoutUndoInfo: () => office.layoutUndoInfo(),
    layoutUndo: () => office.layoutUndo(),
    getRecord: (id: string) => office.getRecord(id),
    getRecordBefore: (id: string, beforeId: number, limit?: number) => office.getRecordBefore(id, beforeId, limit),
    listAgentTemplates: (cwd: string) => listAgentTemplates(cwd),
    pickFolder: async () => {
      const r = await dialog.showOpenDialog({ properties: ['openDirectory'] })
      return r.canceled ? null : r.filePaths[0]
    },
    pickFiles: async () => {
      const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'] })
      return r.canceled ? [] : r.filePaths
    },
    missingFiles: (paths: string[]) => office.missingFiles(paths),
    taskReReviews: () => office.taskReReviews(),
    setRefDocs: (target: Parameters<Office['setRefDocs']>[0], docs: string[]) => office.setRefDocs(target, docs),
    hooksStatus: () => ({ installed: hooksInstalled(), isAskInstalled: askHookInstalled(), port: HOOK_PORT }),
    setHooksInstalled: (installed: boolean) => ({ installed: setHooksInstalled(installed), isAskInstalled: askHookInstalled(), port: HOOK_PORT }),
    setAskHookInstalled: (installed: boolean) => ({ installed: hooksInstalled(), isAskInstalled: setAskHookInstalled(installed), port: HOOK_PORT }),
    draftTeam: (input: unknown) => office.draftTeam(input),
    draftProject: (input: unknown) => office.draftProject(input),
    draftGuide: (input: unknown) => office.draftGuide(input),
    draftCompany: (input: unknown) => office.draftCompany(input),
    draftStaffChange: (staffId: string, request: string, isAutonomous: boolean) => office.draftStaffChange(staffId, request, isAutonomous),
    createTeam: (name: string, color: string) => office.createTeam(name, color),
    updateTeam: (id: string, patch: Parameters<Office['updateTeam']>[1]) => office.updateTeam(id, patch),
    deleteTeam: (id: string) => office.deleteTeam(id),
    mergeTeams: (fromId: string, intoId: string) => office.mergeTeams(fromId, intoId),
    moveStaff: (id: string, move: Parameters<Office['moveStaff']>[1]) => office.moveStaff(id, move),
    createTask: (input: Parameters<Office['createTask']>[0]) => office.createTask(input),
    tutorialStart: (scenario: TutorialScenario) => office.tutorial.start(scenario),
    tutorialAct: (input: TutorialInput) => office.tutorial.act(input),
    tutorialCleanup: () => office.tutorial.cleanup(),
    updateTask: (id: string, patch: Parameters<Office['updateTask']>[1]) => office.updateTask(id, patch),
    assignTask: (taskId: string, staffId: string) => office.assignTask(taskId, staffId),
    deleteTask: (id: string) => office.deleteTask(id),
    deleteTasks: (cond: DeleteTasksCond) => office.deleteTasks(cond),
    mergeTasks: (keepId: string, mergeIds: string[]) => office.mergeTasks(keepId, mergeIds),
    boardCleanupPlan: () => office.boardCleanupPlan(),
    startMeeting: (input: Parameters<Office['startMeeting']>[0]) => office.startMeeting(input),
    answerMeetingDecision: (meetingId: string, decisionId: string, answer: string) => office.answerMeetingDecision(meetingId, decisionId, answer),
    endMeeting: (meetingId: string, mode: 'wrapup' | 'discard') => office.endMeeting(meetingId, mode),
    resolveMeetingOutcome: (meetingId: string, choice: MeetingOutcomeChoice) => office.resolveMeetingOutcome(meetingId, choice),
    stopTask: (taskId: string) => office.stopTask(taskId),
    reworkTask: (taskId: string, feedback: string) => office.reworkTask(String(taskId ?? ''), String(feedback ?? '')),
    moveTaskRequest: (chatId: number, target: string, kind?: 'add' | 'change') => office.moveTaskRequest(Number(chatId), String(target ?? ''), kind),
    resumePlan: (taskId: string) => office.resumePlan(taskId),
    prioritizePlan: (taskId: string, isFirst: boolean) => office.prioritizePlan(String(taskId ?? ''), Boolean(isFirst)),
    quitPlan: (taskId: string) => office.quitPlan(taskId),
    quitTask: (taskId: string) => office.quitTask(taskId),
    quitTasks: (taskIds: string[]) => office.quitTasks(taskIds),
    reopenQuitTasks: (taskIds: string[]) => office.reopenQuitTasks(taskIds),
    reviewPlan: (taskId: string, isApproved: boolean, feedback: string) => office.reviewPlan(taskId, isApproved, feedback),
    answerQuestion: (approvalId: string, answers: Record<string, string>) => office.answerQuestion(approvalId, answers),
    autoApproveStatus: () => office.autoApproveStatus(),
    setAutoFull: (isFull: boolean) => office.setAutoFull(Boolean(isFull)),
    stopAllWork: () => office.stopAllWork(),
    autoApproveLog: () => office.autoApproveLog(),
    approveAlways: (approvalId: string) => office.approveAlways(approvalId),
    approvalRules: () => office.approvalRules(),
    deleteApprovalRule: (ruleId: string) => office.deleteApprovalRule(ruleId),
    knowledgeList: () => office.knowledgeList(),
    saveKnowledge: (input: KnowledgeInput) => office.saveKnowledge(input),
    deleteKnowledge: (id: string) => office.deleteKnowledge(id),
    galleryList: () => office.galleryList(),
    deleteGalleryEntry: (id: string) => office.deleteGalleryEntry(id),
    memoList: () => office.memoList(),
    memoGet: (id: string) => office.memoGet(String(id ?? '')),
    memoSave: (input: MemoSaveInput) => office.memoSave(input),
    memoDelete: (id: string) => office.memoDelete(String(id ?? '')),
    memoRestore: (id: string) => office.memoRestore(String(id ?? '')),
    memoPurge: (id: string) => office.memoPurge(String(id ?? '')),
    memoClaim: (input: MemoClaimInput) => office.memoClaim(input),
    memoRelease: (noteId: string, device: MemoDeviceRef) => office.memoRelease(String(noteId ?? ''), device),
    memoAssign: (input: MemoAssignInput) => office.memoAssign(input),
    memoUnmark: (noteId: string, linkId: string) => office.memoUnmark(String(noteId ?? ''), String(linkId ?? '')),
    memoSendEdit: (input: MemoSendEditInput) => office.memoSendEdit(input),
    runDemoDayNow: () => office.runDemoDayNow(),
    demoDayPreview: () => office.demoDayPreview(),
    demoReact: (meetingId: string, staffId: string, kind: DemoReaction, text?: string) => office.demoReact(meetingId, staffId, kind, text),
    markReportsRead: (staffId: string) => office.markReportsRead(staffId),
    refreshPlanUsage: () => office.refreshPlanUsage(),
    ledger: () => office.ledger(),
    buyItem: (itemId: string) => office.buyItem(itemId),
    saveOffice3d: (doc: Office3dDoc) => office.saveOffice3d(doc),
    office3dGift: (kind?: Gift3d) => office.office3dGift(kind ?? undefined),
    office3dAlbum: () => office.office3dAlbum(),
    office3dPapers: () => office.office3dPapers(),
    editOffice3dNews: (edit: NewsEdit) => office.editOffice3dNews(edit),
    startGoal: (input: unknown) => startGoal(office, input),
    editGoalStep: (labId: string, edit: StepEdit) => office.editGoalStep(labId, edit),
    saveOffice3dPhoto: (key: string, image: string | null) => office.saveOffice3dPhoto(key, image),
    applySurface: (zone: Zone, slot: 'wallpaper' | 'floor', itemId: string | null) => office.applySurface(zone, slot, itemId),
    placeItem: (itemId: string, x?: number, y?: number) => office.placeItem(itemId, x, y),
    moveItem: (uid: string, x: number, y: number) => office.moveItem(uid, x, y),
    storeItem: (uid: string) => office.storeItem(uid),
    placeGridItem: (itemId: string, floor: number, gx: number, gy: number, rot: number) => office.placeGridItem(itemId, floor, gx, gy, rot),
    moveGridItem: (uid: string, floor: number, gx: number, gy: number, rot: number) => office.moveGridItem(uid, floor, gx, gy, rot),
    setGridItemOn: (uid: string, isOn: boolean) => office.setGridItemOn(uid, isOn),
    stowAllGrid: (floor: number, keepSeats: boolean) => office.stowAllGrid(floor, keepSeats),
    restoreGridItems: (items: GridItem[]) => office.restoreGridItems(items),
    moveSeatSet: (floor: number, parts: SeatSetPart[]) => office.moveSeatSet(floor, parts),
    setGear: (staffId: string, slot: 'desk' | 'chair', itemId: string | null) => office.setGear(staffId, slot, itemId),
    missions: () => office.missions(),
    claimMission: (key: string) => office.claimMission(key),
    setTitle: (id: string | null) => office.setTitle(id),
    startTasks: (ids: string[]) => office.startTasks(ids),
    saveSchedule: (s: Parameters<Office['saveSchedule']>[0]) => office.saveSchedule(s),
    deleteSchedule: (id: string) => office.deleteSchedule(id),
    runScheduleNow: (id: string) => office.runScheduleNow(id),
    scheduleRuns: (id: string, limit?: number) => office.scheduleRuns(String(id ?? ''), typeof limit === 'number' ? limit : undefined),
    stopScheduleRun: (runId: string) => office.stopScheduleRun(String(runId ?? '')),
    releasePlanHold: () => office.releasePlanHold(),
    releasePlanHoldItem: (itemId: string) => office.releasePlanHoldItem(itemId),
    chatHistory: () => office.chatHistory(),
    sendChat: async (text: string, attachments?: Parameters<Office['sendChat']>[1], room?: string, mode?: string, replyTo?: number, taskTarget?: Parameters<Office['sendChat']>[6], withScreen?: boolean) => {
      await needMcp()
      const screen = withScreen === true ? await office.readRoomScreen(room) : undefined
      return office.sendChat(text, attachments ?? [], room ?? undefined, mode === 'wait' || mode === 'now' ? mode : undefined, typeof replyTo === 'number' ? replyTo : undefined, undefined, taskTarget && typeof taskTarget === 'object' ? taskTarget : undefined, screen)
    },
    previewChatTarget: (text: string, room: string | null, opts?: { replyTo?: number }) => office.previewChatTarget(String(text ?? ''), room ?? null, opts),
    taskThread: (taskId: string, opts?: { beforeId?: number; limit?: number }) => office.taskThread(String(taskId ?? ''), opts),
    taskThreadUnread: (seen: Record<string, number>, baseline: number) => office.taskThreadUnread(seen && typeof seen === 'object' ? seen : {}, Number(baseline) || 0),
    reactChat: (id: number, kind: string) => office.reactChat(id, kind === 'like' ? 'like' : 'none'),
    searchChat: (query: string, room?: string | null) => office.searchChat(String(query ?? ''), room === null ? null : typeof room === 'string' ? room : undefined),
    chatAround: (id: number) => office.chatAround(id),
    findTaskReport: (taskId: string) => office.findTaskReport(taskId),
    chatPage: (room: string | null, opts?: { beforeId?: number; limit?: number; media?: RoomMediaKind }) => office.chatPage(room, opts),
    saveRoomChatLog: (room: string | null) => saveLogFile(office.roomChatLog(room)),
    saveStaffLog: (staffId: string) => saveLogFile(office.staffChatLog(staffId)),
    saveChatReservation: (input: Parameters<Office['saveChatReservation']>[0]) => office.saveChatReservation(input),
    chatReservationAction: (id: string, action: string) =>
      office.chatReservationAction(id, action === 'send' || action === 'skip' || action === 'pause' || action === 'resume' ? action : 'cancel'),
    timeline: (since: number, until?: number) => office.timeline(since, typeof until === 'number' ? until : undefined),
    approvalHistory: (staffId: string, opts?: { beforeId?: number; limit?: number; filter?: string; query?: string }) => {
      const f = opts?.filter
      return office.approvalHistory(String(staffId ?? ''), {
        beforeId: typeof opts?.beforeId === 'number' ? opts.beforeId : undefined,
        limit: typeof opts?.limit === 'number' ? opts.limit : undefined,
        filter: f === 'approved' || f === 'rejected' || f === 'answered' || f === 'auto' ? f : 'all',
        query: typeof opts?.query === 'string' ? opts.query : undefined,
      })
    },
    approvalHistoryAll: (opts?: { beforeId?: number; limit?: number; filter?: string; query?: string }) => {
      const f = opts?.filter
      return office.approvalHistoryAll({
        beforeId: typeof opts?.beforeId === 'number' ? opts.beforeId : undefined,
        limit: typeof opts?.limit === 'number' ? opts.limit : undefined,
        filter: f === 'approved' || f === 'rejected' || f === 'answered' || f === 'auto' ? f : 'all',
        query: typeof opts?.query === 'string' ? opts.query : undefined,
      })
    },
    approvalTodayCounts: () => office.approvalTodayCounts(),
    staffActivity: (id: string) => office.staffActivity(id),
    dailyReport: (date: number) => office.dailyReport(date),
    nearestRecordDay: (date: number, direction?: string) => office.nearestRecordDay(date, direction === 'after' ? 'after' : 'before'),
    payslip: (month: string) => office.payslip(month),
    updateSettings: (patch: Parameters<Office['updateSettings']>[0]) => office.updateSettings(patch),
    createLab: (input: Parameters<Office['createLab']>[0]) => office.createLab(input),
    claudeStatus: () => claudeStatus(),
    providerStatus: () => providerStatus(),
    listManuals: () => office.listManuals(),
    faultCheck: (staffId: string) => office.faultCheck(String(staffId)),
    faultRestart: (staffId: string) => office.faultRestart(String(staffId)),
    faultReleaseBrowserLock: (staffId: string) => office.faultReleaseBrowserLock(String(staffId)),
    faultDismiss: (staffId: string) => office.faultDismiss(String(staffId)),
    faultReportDraft: (staffId: string) => office.faultReportDraft(String(staffId)),
    skillPickZip: () => feature.skillPickZip(),
    skillPrepare: (source: Parameters<typeof feature.skillPrepare>[0]) => feature.skillPrepare(source),
    skillGrant: (req: Parameters<typeof feature.skillGrant>[0]) => feature.skillGrant(req),
    skillApprove: (req: Parameters<Office['skillApprove']>[0]) => office.skillApprove(req),
    skillCancel: (importId: string) => feature.skillCancel(importId),
    skillImported: () => office.skillImported(),
    skillRemove: (name: string, where?: { scope?: 'user' | 'project'; projectDir?: string }) => feature.skillRemove(name, where),
    skillBuiltinList: () => office.skillBuiltinList(),
    skillBuiltinPrepare: (name: string) => office.skillBuiltinPrepare(String(name)),
    serviceList: () => serviceList(),
    serviceConnect: (input: Parameters<typeof serviceConnect>[0]) => serviceConnect(input),
    serviceCheck: (id: string) => serviceCheck(String(id)),
    serviceDisconnect: (id: string) => serviceDisconnect(String(id)),
    docPreview: (id: string) => office.docPreview(String(id)),
    docSave: (id: string) => office.docSave(String(id)),
    saveManual: (input: Parameters<Office['saveManual']>[0], prev?: string) => office.saveManual(input, prev),
    deleteManual: (file: string) => office.deleteManual(file),
    draftManual: (staffId: string, request: string, kind: Parameters<Office['draftManual']>[2]) => office.draftManual(staffId, request, kind),
    trainStaff: (name: string, ids: string[]) => office.trainStaff(name, ids),
    trainGroups: (name: string, labIds: string[], teamIds: string[]) => office.trainGroups(name, labIds, teamIds),
    startRun: (input: Parameters<Office['startRun']>[0]) => office.startRun(input),
    reviewRun: (id: string, approve: boolean, feedback: string) => office.reviewRun(id, approve, feedback),
    stopRun: (id: string) => office.stopRun(id),
    retryRun: (id: string) => office.retryRun(id),
    retryFailed: (id: string) => office.retryFailed(id),
    openClaudeLogin: () => openClaudeLogin(),
    openCodexLogin: () => openCodexLogin(),
    forkExternal: (id: string, text: string, attachments?: Parameters<Office['forkExternal']>[2]) => office.forkExternal(id, text, attachments ?? []),
    updateLab: (id: string, patch: Parameters<Office['updateLab']>[1]) => office.updateLab(id, patch),
    deleteLab: (id: string) => office.deleteLab(id),
    archiveLab: (id: string) => office.archiveLab(id),
    unarchiveLab: (id: string) => office.unarchiveLab(id),
    createChatGroup: (input: Parameters<Office['createChatGroup']>[0]) => office.createChatGroup(input),
    deleteChatGroup: (id: string) => office.deleteChatGroup(id),
    fireExternal: (id: string) => office.fireExternal(id),
    recruitExternal: (id: string, input: Parameters<Office['recruitExternal']>[1]) => office.recruitExternal(id, input),
    equipmentCatalog: (cwd: string) => office.equipmentCatalog(cwd),
    refreshEquipment: (cwd: string) => office.refreshEquipment(cwd),
    customMcpList: () => office.customMcpList(),
    saveCustomMcp: (input: Parameters<Office['saveCustomMcp']>[0], prevName?: string) => office.saveCustomMcp(input, prevName),
    deleteCustomMcp: (name: string) => office.deleteCustomMcp(name),
    loadStaffCommands: (staffId: string) => office.loadStaffCommands(staffId),
    setTrust: (id: string, trust: Parameters<Office['setTrust']>[1]) => office.setTrust(id, trust),
    setEquipment: (id: string, eq: Parameters<Office['setEquipment']>[1]) => office.setEquipment(id, eq),
    workChanges: (id: string) => office.workChanges(id),
    suggestCommitMessage: (id: string) => office.suggestCommitMessage(id),
    commitChanges: (id: string, message: string) => office.commitChanges(id, message),
    workRevertInfo: (id: string) => office.workRevertInfo(id),
    revertWork: (id: string) => office.revertWork(id),
    pushAndCreatePr: (id: string, title: string, body: string) => office.pushAndCreatePr(id, title, body),
    // 비서: 실행(secretaryRun)은 대표가 카드에서 누른 것 — 카드 안의 단계는 이 표의 다른 처리 함수로 돈다
    secretaryAsk: (text: string, attachments?: Attachment[], mode?: string, place?: string) => secretary().ask(text, attachments, mode === 'now' ? 'now' : 'wait', place),
    // 살아 있는 사무실·먼저 챙기는 비서 (officeLife.ts)
    prepareTalks: () => life().prepareTalks(),
    talkTold: (id: string) => life().talkTold(id),
    replyWord: (id: string, reply: LifeReply) => life().replyWord(id, reply),
    careAct: (id: string, action: CareAction) => life().careAct(id, action),
    officeStory: () => life().story(),
    secretaryCancelQueued: (msgId: number) => secretary().cancelQueued(msgId),
    secretaryCancelAsk: (msgId: number) => secretary().cancelAsk(msgId),
    secretaryStop: () => secretary().stopAnswer(),
    secretaryResume: (noticeId: number) => secretary().resume(noticeId),
    secretaryMergeQueued: () => secretary().mergeQueued(),
    secretaryRun: (cardId: string, options?: Parameters<Secretary['run']>[1]) => secretary().run(cardId, options ?? {}),
    secretaryCancel: (cardId: string) => secretary().cancel(cardId),
    secretaryClear: () => secretary().clear(),
    secretaryOpened: () => secretary().opened(),
    secretaryCardHistory: (opts?: { beforeId?: number; limit?: number }) => secretary().cardHistory(opts),
  }
}
