import { DatabaseSync } from 'node:sqlite'
import type { WorkSteps } from '../shared/workSteps.ts'
import { quickEquipment } from '../shared/quickChat'
import { isThreadOnlyReport } from '../shared/taskThread'
import { isOldNotice, OLD_NOTICE_MARKS } from '../shared/chatNotice'
import { readOfficeNotices, type OfficeNotice } from '../shared/officeNotice'
import type { AutoApproveConfig } from '../shared/autoApprove'
import type { ApprovalRule } from '../shared/approvalRules'
import type { PendingApproval } from './pendingApprovals.ts'
import { isWorkState, normalizeWork } from './workStatus.ts'
import type { KnowledgeEntry } from '../shared/knowledge'
import { sanitizeMemoLines, type MemoLink, type MemoNote, type MemoSentLine } from '../shared/memo'
import type { GalleryEntry, Praise } from '../shared/gallery'
import type { UnreadReports } from '../shared/unreadReports'
import type { SuggestStore } from './secretarySuggest.ts'
import { LANGS, t as tDict, tr, type I18nArg, type I18nText, type TKey } from '../shared/i18n/index.ts'
import { app } from 'electron'
import path from 'node:path'
import {
  type ChatPage,
  DEFAULT_EQUIPMENT,
  EFFORT_LEVELS,
  type EffortChoice,
  type EffortLevel,
  type ApprovalActor,
  type ApprovalHistoryFilter,
  type ApprovalRecord,
  type ApprovalTodayCounts,
  type ApprovalResult,
  type Attachment,
  type SecretaryCard,
  type SecretaryMessage,
  type AutoApproveState,
  type AutoHandled,
  withSettingsDefaults,
  type Equipment,
  type Lab,
  type ChatGroup,
  type ProcessRun,
  type ChatApproval,
  type ChatMessage,
  type ReportKind,
  type ChatReservation,
  type HireInput,
  type LogEntry,
  type LogReplyTo,
  type LogType,
  type Meeting,
  type ModelChoice,
  type PlanUsage,
  type Schedule,
  type Settings,
  type Staff,
  type Task,
  type Team,
} from '../shared/types'
import { parseChecks } from '../shared/checks.ts'
import { parseResume } from '../shared/secretaryProgress'
import { EMPTY_SHOP, type LedgerEntry, type LedgerKind, type ShopState } from '../shared/economy'
import { EMPTY_OFFICE_3D, type Office3dDoc, type Photo3d } from '../shared/office3d'
import type { Paper3d } from '../shared/office3dPaper'
import type { RemoteConfig } from './remote/service.ts'
import { settleGrid } from './shopGrid.ts'
import { cardRoom, labRoomId } from '../shared/chatRooms.ts'
import type { RoomMediaKind } from '../shared/roomMedia'
import { migrateAvatars } from '../shared/pixelLabLook.ts'
import { normalizeRequests, parseRequests } from '../shared/taskRequests.ts'
import { inferTaskRooms, type BackfillChat, type BackfillLog, type BackfillResult, type KnownCard } from './taskRoomBackfill.ts'
import { createWorkBaseStore } from './workBaseStore.ts'
import { createScheduleRunStore, type ScheduleRunStore } from './scheduleRunStore.ts'
import { ensurePeerTables, sqlitePeerStore, type PeerStore } from './peer/peerStore.ts'
import { cleanupLegacyPeerData, type LegacyPeerCleanupResult } from './peer/legacyPeerCleanup.ts'
import { grantedLevels, grantedZones, runIsoMigration, runLevelGrants } from './isoMigrate.ts'
import { runTwoDirMigration } from './isoTwoDirMigrate.ts'

// 사무실의 모든 영속 데이터는 사용자 데이터 폴더의 office.db 한 파일에 둔다
let db: DatabaseSync
let workBaseStore: ReturnType<typeof createWorkBaseStore>
let scheduleRunStore: ScheduleRunStore

/** 연결을 닫는다 (테스트가 닫았다 다시 열기를 재현하는 데 쓴다) */
export function closeDb() {
  try {
    db?.close()
  } catch {
    // 이미 닫힘
  }
}

export function openDb() {
  db = new DatabaseSync(path.join(app.getPath('userData'), 'office.db'))
  db.function('is_old_notice', { deterministic: true }, (text) => (isOldNotice(String(text)) ? 1 : 0))
  db.exec(`
    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, avatar INTEGER NOT NULL,
      model TEXT NOT NULL, cwd TEXT NOT NULL, system_prompt TEXT NOT NULL, approval_mode TEXT NOT NULL,
      session_id TEXT, desk_index INTEGER NOT NULL, hired_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id TEXT NOT NULL, ts INTEGER NOT NULL, type TEXT NOT NULL, text TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS log_staff_ts ON log (staff_id, ts);
    CREATE INDEX IF NOT EXISTS log_ts ON log (ts);
    CREATE INDEX IF NOT EXISTS log_staff_id ON log (staff_id, id);
    CREATE TABLE IF NOT EXISTS usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id TEXT NOT NULL, ts INTEGER NOT NULL,
      cost_usd REAL NOT NULL, tokens_in INTEGER NOT NULL, tokens_out INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS usage_ts ON usage (ts, staff_id);
    CREATE TABLE IF NOT EXISTS saving (
      id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id TEXT NOT NULL, ts INTEGER NOT NULL, tokens INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS saving_ts ON saving (ts);
    CREATE TABLE IF NOT EXISTS team (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, lead_id TEXT, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS task (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, detail TEXT NOT NULL, status TEXT NOT NULL,
      assignee_id TEXT, team_id TEXT, result TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meeting (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS schedule (
      id TEXT PRIMARY KEY, staff_id TEXT NOT NULL, label TEXT NOT NULL, time TEXT NOT NULL, weekdays TEXT NOT NULL,
      instruction TEXT NOT NULL, enabled INTEGER NOT NULL, last_run_date TEXT
    );
    CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, sender TEXT NOT NULL, text TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS translation (key TEXT PRIMARY KEY, text TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS lab (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS knowledge (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS gallery (id TEXT PRIMARY KEY, data TEXT NOT NULL, finished_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS run (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS secretary_message (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, card TEXT, target TEXT, tokens INTEGER, is_error INTEGER
    );
    CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, amount INTEGER NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, key TEXT UNIQUE
    );
    CREATE TABLE IF NOT EXISTS approval_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id TEXT NOT NULL, approval_id TEXT NOT NULL, requested_at INTEGER, decided_at INTEGER NOT NULL,
      result TEXT NOT NULL, actor TEXT NOT NULL, tool_name TEXT NOT NULL, summary TEXT NOT NULL, summary_i18n TEXT, effect_i18n TEXT, answer TEXT
    );
    CREATE INDEX IF NOT EXISTS approval_record_staff ON approval_record (staff_id, decided_at);
    CREATE TABLE IF NOT EXISTS memo_note (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, lines TEXT NOT NULL, version INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS memo_link (
      id TEXT PRIMARY KEY, note_id TEXT NOT NULL, task_id TEXT NOT NULL, line_ids TEXT NOT NULL, bundle INTEGER NOT NULL, sent_text TEXT NOT NULL,
      base_lines TEXT NOT NULL, sent_at INTEGER NOT NULL, end_kind TEXT NOT NULL, quit_at INTEGER, edit_sent_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS memo_link_note ON memo_link (note_id);
    CREATE INDEX IF NOT EXISTS memo_link_task ON memo_link (task_id);
  `)
  workBaseStore = createWorkBaseStore(db)
  // 예약 업무 실행 기록(schedule_run) — 표 모양은 scheduleRunStore.ts가 안다
  scheduleRunStore = createScheduleRunStore(db)
  // 다른 PC 연결(짝 기록 peer) — 표 모양은 peer/peerStore.ts가 안다
  ensurePeerTables(db)
  const staffCols = (db.prepare('PRAGMA table_info(staff)').all() as { name: string }[]).map((c) => c.name)
  const logCols = (db.prepare('PRAGMA table_info(log)').all() as { name: string }[]).map((c) => c.name)
  if (!logCols.includes('text_i18n')) db.exec('ALTER TABLE log ADD COLUMN text_i18n TEXT')
  // 직원 패널 답장 대상(JSON) — 예전 기록은 비어 있다
  if (!logCols.includes('reply_to')) db.exec('ALTER TABLE log ADD COLUMN reply_to TEXT')
  // 단계 카드·취소 표시(JSON) — 예전 기록은 비어 있다
  if (!logCols.includes('extra')) db.exec('ALTER TABLE log ADD COLUMN extra TEXT')
  if (!staffCols.includes('team_id')) db.exec('ALTER TABLE staff ADD COLUMN team_id TEXT')
  if (!staffCols.includes('equipment')) db.exec('ALTER TABLE staff ADD COLUMN equipment TEXT')
  // 참고 문서(JSON 배열). 랩은 data JSON 안에 함께 저장된다
  if (!staffCols.includes('ref_docs')) db.exec('ALTER TABLE staff ADD COLUMN ref_docs TEXT')
  // 튜토리얼 연습 회사 표시 (1 = 연습 — 정리할 때 이 표시로 지운다). 직원·팀·카드는 열, 랩·회의는 data JSON 안에
  if (!staffCols.includes('is_practice')) db.exec('ALTER TABLE staff ADD COLUMN is_practice INTEGER')
  // 모델 공급자 ('claude' | 'codex'). 기존 행은 자동으로 'claude'
  // 대화 기억 길이 ('short'|'normal'|'long'|'full', 없으면 보통)
  if (!staffCols.includes('memory')) db.exec('ALTER TABLE staff ADD COLUMN memory TEXT')
  // 생각 깊이 ('low'…'max', 없으면 엔진 기본)·빠른 모드 (1 = 켬)
  if (!staffCols.includes('effort')) db.exec('ALTER TABLE staff ADD COLUMN effort TEXT')
  if (!staffCols.includes('fast')) db.exec('ALTER TABLE staff ADD COLUMN fast INTEGER')
  if (!staffCols.includes('provider')) db.exec("ALTER TABLE staff ADD COLUMN provider TEXT NOT NULL DEFAULT 'claude'")
  // 빠른 대화 임시 직원 (1 = 빠른 대화). 닫은 시각·제목은 목록·방문자 표시용 — 비면 진행 중·제목 없음
  if (!staffCols.includes('is_quick')) db.exec('ALTER TABLE staff ADD COLUMN is_quick INTEGER')
  if (!staffCols.includes('quick_closed_at')) db.exec('ALTER TABLE staff ADD COLUMN quick_closed_at INTEGER')
  if (!staffCols.includes('quick_title')) db.exec('ALTER TABLE staff ADD COLUMN quick_title TEXT')
  if (!staffCols.includes('quick_old_sessions')) db.exec('ALTER TABLE staff ADD COLUMN quick_old_sessions TEXT')
  // 빠른 대화 사용량 표시 (1 = 빠른 대화 — 업무 수당·보고서 합계에서 뺀다)
  const usageCols = (db.prepare('PRAGMA table_info(usage)').all() as { name: string }[]).map((c) => c.name)
  if (!usageCols.includes('quick')) db.exec('ALTER TABLE usage ADD COLUMN quick INTEGER')
  const taskCols = (db.prepare('PRAGMA table_info(task)').all() as { name: string }[]).map((c) => c.name)
  if (!taskCols.includes('lab_id')) db.exec('ALTER TABLE task ADD COLUMN lab_id TEXT')
  if (!taskCols.includes('parent_id')) db.exec('ALTER TABLE task ADD COLUMN parent_id TEXT')
  if (!taskCols.includes('plan')) db.exec('ALTER TABLE task ADD COLUMN plan TEXT')
  if (!taskCols.includes('meeting_id')) db.exec('ALTER TABLE task ADD COLUMN meeting_id TEXT')
  // 카드별 토큰·비용 (JSON)
  if (!taskCols.includes('usage')) db.exec('ALTER TABLE task ADD COLUMN usage TEXT')
  if (!taskCols.includes('is_practice')) db.exec('ALTER TABLE task ADD COLUMN is_practice INTEGER')
  if (!taskCols.includes('is_autonomous')) db.exec('ALTER TABLE task ADD COLUMN is_autonomous INTEGER')
  if (!taskCols.includes('artifacts')) db.exec('ALTER TABLE task ADD COLUMN artifacts TEXT')
  // 대화방 지시로 저절로 만든 카드 — { room, chatId } (JSON)
  if (!taskCols.includes('from_chat')) db.exec('ALTER TABLE task ADD COLUMN from_chat TEXT')
  if (!taskCols.includes('needs_review')) db.exec('ALTER TABLE task ADD COLUMN needs_review INTEGER')
  // 상태 보드 칸 — { state, waitingSince, reviewCommit } (JSON). 옛 행은 없고 읽을 때 보드 칸에서 기본값
  if (!taskCols.includes('work_status')) db.exec('ALTER TABLE task ADD COLUMN work_status TEXT')
  // 직원이 일하다 만든 카드의 방 ('' = 전체 방, NULL = 정해진 방 없음)
  if (!taskCols.includes('room')) db.exec('ALTER TABLE task ADD COLUMN room TEXT')
  // 못 끝내 할 일로 돌아온 카드 — { at, reason } (JSON)
  if (!taskCols.includes('failure')) db.exec('ALTER TABLE task ADD COLUMN failure TEXT')
  // 상태 보드 단계 시각 기록 — [{ state, at }] (JSON) · 대표가 '다시 요청'한 시각
  if (!taskCols.includes('history')) db.exec('ALTER TABLE task ADD COLUMN history TEXT')
  if (!taskCols.includes('rework_at')) db.exec('ALTER TABLE task ADD COLUMN rework_at INTEGER')
  // 완료 기준·확인 방법(글) · 완료 보고 증거 감지 결과(JSON)
  if (!taskCols.includes('done_when')) db.exec('ALTER TABLE task ADD COLUMN done_when TEXT')
  if (!taskCols.includes('check_how')) db.exec('ALTER TABLE task ADD COLUMN check_how TEXT')
  if (!taskCols.includes('evidence')) db.exec('ALTER TABLE task ADD COLUMN evidence TEXT')
  // 확인 회차 — [{ startedAt, endedAt, issues, isFixed }] (JSON) · 맡길 때 고른 방식 ('fast'·'careful')
  if (!taskCols.includes('checks')) db.exec('ALTER TABLE task ADD COLUMN checks TEXT')
  if (!taskCols.includes('pace')) db.exec('ALTER TABLE task ADD COLUMN pace TEXT')
  // 업무 요청 목록 — [{ id, kind, text, at, chatId, room, toStaffId, state, note }] (JSON). 옛 행은 없고 읽을 때 처음 요청을 채운다
  if (!taskCols.includes('requests')) db.exec('ALTER TABLE task ADD COLUMN requests TEXT')
  // 담당이 이 카드를 끝내며 올린 보고 말풍선 — { chatId, room } (JSON). 옛 행은 없고 찾을 때 보고 기록에서 고른다 (taskReportLink)
  if (!taskCols.includes('report_chat')) db.exec('ALTER TABLE task ADD COLUMN report_chat TEXT')
  // 이 일이 시작된 말에 함께 온 방 브라우저 화면 (그 말의 번호)
  if (!taskCols.includes('screen_chat')) db.exec('ALTER TABLE task ADD COLUMN screen_chat INTEGER')
  // 결재가 올라올 때 하던 업무 카드 id · 모든 직원 오늘 건수용 시각 색인
  const recordCols = (db.prepare('PRAGMA table_info(approval_record)').all() as { name: string }[]).map((c) => c.name)
  if (!recordCols.includes('task_id')) db.exec('ALTER TABLE approval_record ADD COLUMN task_id TEXT')
  db.exec('CREATE INDEX IF NOT EXISTS approval_record_decided ON approval_record (decided_at)')
  // 찾기용 글(search_text): 화면에 보이는 문장을 모든 언어로 번역해 합친 것 — 저장 때 채우고, 예전 기록은 여기서 한 번 채운다
  if (!recordCols.includes('search_text')) db.exec('ALTER TABLE approval_record ADD COLUMN search_text TEXT')
  backfillApprovalSearchText()
  // 첨부(JSON 배열)는 로그·단체방·업무 카드에 붙는다
  const teamCols = (db.prepare('PRAGMA table_info(team)').all() as { name: string }[]).map((c) => c.name)
  if (!teamCols.includes('manuals')) db.exec('ALTER TABLE team ADD COLUMN manuals TEXT')
  if (!teamCols.includes('ref_docs')) db.exec('ALTER TABLE team ADD COLUMN ref_docs TEXT')
  // 팀 자리가 있는 층 (NULL = 1층)
  if (!teamCols.includes('floor')) db.exec('ALTER TABLE team ADD COLUMN floor INTEGER')
  if (!teamCols.includes('is_practice')) db.exec('ALTER TABLE team ADD COLUMN is_practice INTEGER')
  // 팀이 하는 일 한 줄 설명 (0~80자)
  if (!teamCols.includes('description')) db.exec('ALTER TABLE team ADD COLUMN description TEXT')
  for (const table of ['log', 'chat', 'task']) {
    const cols = (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name)
    if (!cols.includes('attachments')) db.exec(`ALTER TABLE ${table} ADD COLUMN attachments TEXT`)
  }
  // 단체방 결재·질문 메시지 ↔ 결재 id·처리 결과 (JSON)
  const chatCols = (db.prepare('PRAGMA table_info(chat)').all() as { name: string }[]).map((c) => c.name)
  if (!chatCols.includes('approval')) db.exec('ALTER TABLE chat ADD COLUMN approval TEXT')
  // 대화방 (팀 id 또는 'lab:<랩 id>'). NULL·빈 값 = 전체 방 — 기존 메시지는 그대로 전체 방
  if (!chatCols.includes('room')) db.exec('ALTER TABLE chat ADD COLUMN room TEXT')
  // 직원이 대표에게 올린 업무 보고 (1) — 바탕화면 비서가 완료 카드로 보여 준다. 기존 메시지는 보고 여부를 모른다(NULL)
  if (!chatCols.includes('is_report')) db.exec('ALTER TABLE chat ADD COLUMN is_report INTEGER')
  // 답장·처리 상태·반응·이어진 카드·예약 표시 (JSON) — 새 칸을 늘리지 않고 한 칸에 모은다
  if (!chatCols.includes('meta')) db.exec('ALTER TABLE chat ADD COLUMN meta TEXT')
  // 비서 답 안에 띄운 결재 카드의 결재 id들 (JSON 배열)
  const secretaryCols = (db.prepare('PRAGMA table_info(secretary_message)').all() as { name: string }[]).map((c) => c.name)
  if (!secretaryCols.includes('approval_ids')) db.exec('ALTER TABLE secretary_message ADD COLUMN approval_ids TEXT')
  if (!secretaryCols.includes('is_brief')) db.exec('ALTER TABLE secretary_message ADD COLUMN is_brief INTEGER')
  // 상한에 걸려 멈춘 안내의 이어 하기 정보 (JSON — secretaryProgress)
  if (!secretaryCols.includes('resume')) db.exec('ALTER TABLE secretary_message ADD COLUMN resume TEXT')
  // 대표가 질문에 붙인 파일 (JSON 배열 — Attachment)
  if (!secretaryCols.includes('attachments')) db.exec('ALTER TABLE secretary_message ADD COLUMN attachments TEXT')
  // 단계 카드·취소 표시(JSON)
  if (!secretaryCols.includes('extra')) db.exec('ALTER TABLE secretary_message ADD COLUMN extra TEXT')
  // 만들거나 켜거나 시각·요일을 고친 때 — 그 앞의 차례는 돌지 않는다 (예전 예약은 NULL = 제한 없음)
  const scheduleCols = db.prepare('PRAGMA table_info(schedule)').all().map((c) => (c as { name: string }).name)
  if (!scheduleCols.includes('active_from')) db.exec('ALTER TABLE schedule ADD COLUMN active_from INTEGER')
  db.exec('CREATE TABLE IF NOT EXISTS chat_reservation (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL)')
  db.exec('CREATE TABLE IF NOT EXISTS chat_group (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL)')
  // 예전 생김새 번호를 PixelLab 꾸미기 번호로 옮기고(보이는 모습 그대로), 옷차림이 겹치는 직원은 뒤에 온 직원만 새 생김새로 (2026-12-08 대표)
  const looks = db.prepare('SELECT id, role, avatar FROM staff ORDER BY hired_at, id').all() as { id: string; role: string; avatar: number }[]
  for (const [id, avatar] of migrateAvatars(looks)) db.prepare('UPDATE staff SET avatar = ? WHERE id = ?').run(avatar, id)
}

const run = (sql: string, ...params: (string | number | null)[]) => db.prepare(sql).run(...params)
const all = <T>(sql: string, ...params: (string | number | null)[]) => db.prepare(sql).all(...params) as unknown as T[]
const get = <T>(sql: string, ...params: (string | number | null)[]) => db.prepare(sql).get(...params) as unknown as T | undefined
/** JSON 배열 열 (NULL이면 빈 목록) */
const parseList = (raw: string | null): string[] => (raw ? (JSON.parse(raw) as string[]) : [])

// ── 직원 ────────────────────────────────────────────────

interface StaffRow {
  id: string
  name: string
  role: string
  avatar: number
  model: string
  cwd: string
  system_prompt: string
  approval_mode: string
  session_id: string | null
  desk_index: number
  hired_at: number
  team_id: string | null
  equipment: string | null
  ref_docs: string | null
  is_practice: number | null
  provider: string | null
  memory: string | null
  effort: string | null
  fast: number | null
  is_quick: number | null
  quick_closed_at: number | null
  quick_title: string | null
}

export type StoredStaff = Omit<Staff, 'stats' | 'meetingId' | 'labIds' | 'statusSince' | 'todayDone'>

export function loadHiredStaff(): StoredStaff[] {
  return all<StaffRow>('SELECT * FROM staff ORDER BY hired_at').map((r) => {
    const total = usageSince(r.id, 0)
    const equipment: Equipment = r.equipment ? { ...DEFAULT_EQUIPMENT, ...(JSON.parse(r.equipment) as Partial<Equipment>) } : DEFAULT_EQUIPMENT
    return {
      id: r.id,
      kind: 'hired',
      name: r.name,
      role: r.role,
      avatar: r.avatar,
      provider: r.provider === 'codex' ? 'codex' : 'claude',
      model: r.model as Staff['model'],
      cwd: r.cwd,
      ownCwd: r.cwd,
      systemPrompt: r.system_prompt,
      approvalMode: r.approval_mode as Staff['approvalMode'],
      sessionId: r.session_id,
      ...(r.memory && r.memory !== 'normal' ? { memory: r.memory as Staff['memory'] } : {}),
      ...((EFFORT_LEVELS as readonly (string | null)[]).includes(r.effort) ? { effort: r.effort as EffortLevel } : {}),
      ...(r.fast ? { fast: true } : {}),
      teamId: r.team_id,
      // 브라우저를 갖추기 전에 만든 빠른 대화도 여기서 받는다
      equipment: r.is_quick ? quickEquipment(equipment) : equipment,
      refDocs: parseList(r.ref_docs),
      pid: null,
      status: 'idle',
      activity: '',
      approvals: [],
      costUsd: total.costUsd,
      tokensIn: total.tokensIn,
      tokensOut: total.tokensOut,
      deskIndex: r.desk_index,
      hiredAt: r.hired_at,
      ...(r.is_practice ? { isPractice: true } : {}),
      ...(r.is_quick ? { isQuick: true, quickClosedAt: r.quick_closed_at, quickTitle: r.quick_title ?? '' } : {}),
    }
  })
}

export function insertStaff(id: string, input: HireInput, deskIndex: number, hiredAt: number, isPractice = false, isQuick = false) {
  run(
    `INSERT INTO staff (id, name, role, avatar, model, cwd, system_prompt, approval_mode, session_id, desk_index, hired_at, team_id, is_practice, provider, is_quick)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
    id, input.name, input.role, input.avatar, input.model, input.cwd, input.systemPrompt, input.approvalMode, deskIndex, hiredAt, input.teamId, isPractice ? 1 : null, input.provider ?? 'claude', isQuick ? 1 : null,
  )
}

/** 빠른 대화 닫은 시각(null = 다시 진행 중)·제목 */
export function updateQuickRow(id: string, patch: { closedAt?: number | null; title?: string }) {
  if (patch.closedAt !== undefined) run('UPDATE staff SET quick_closed_at = ? WHERE id = ?', patch.closedAt, id)
  if (patch.title !== undefined) run('UPDATE staff SET quick_title = ? WHERE id = ?', patch.title, id)
}

/** 빠른 대화 사용량 합계 (업무 수당과 따로) */
export function quickUsageTotal() {
  const row = get<{ c: number; i: number; o: number }>(
    'SELECT COALESCE(SUM(cost_usd), 0) c, COALESCE(SUM(tokens_in), 0) i, COALESCE(SUM(tokens_out), 0) o FROM usage WHERE quick = 1',
  )!
  return { costUsd: row.c, tokensIn: row.i, tokensOut: row.o }
}

/** 빠른 대화마다 사용량 합계 (임시 직원 id → 합계, 누적) */
export function quickUsageByStaff(): Record<string, { costUsd: number; tokensIn: number; tokensOut: number }> {
  const rows = all<{ staff_id: string; c: number; i: number; o: number }>(
    'SELECT staff_id, COALESCE(SUM(cost_usd), 0) c, COALESCE(SUM(tokens_in), 0) i, COALESCE(SUM(tokens_out), 0) o FROM usage WHERE quick = 1 GROUP BY staff_id',
  )
  return Object.fromEntries(rows.map((r) => [r.staff_id, { costUsd: r.c, tokensIn: r.i, tokensOut: r.o }]))
}

/** 방 하나의 대화 글을 지운다 (빠른 대화 삭제) */
export function deleteRoomChats(room: string) {
  run('DELETE FROM chat WHERE room = ?', room)
}

export function updateStaffRow(id: string, patch: { teamId?: string | null; name?: string; role?: string; model?: ModelChoice; avatar?: number; systemPrompt?: string; cwd?: string; memory?: Staff['memory']; effort?: EffortChoice; fast?: boolean; approvalMode?: Staff['approvalMode'] }) {
  if (patch.approvalMode !== undefined) run('UPDATE staff SET approval_mode = ? WHERE id = ?', patch.approvalMode, id)
  if (patch.memory !== undefined) run('UPDATE staff SET memory = ? WHERE id = ?', patch.memory, id)
  if (patch.effort !== undefined) run('UPDATE staff SET effort = ? WHERE id = ?', patch.effort === 'default' ? null : patch.effort, id)
  if (patch.fast !== undefined) run('UPDATE staff SET fast = ? WHERE id = ?', patch.fast ? 1 : null, id)
  if (patch.teamId !== undefined) run('UPDATE staff SET team_id = ? WHERE id = ?', patch.teamId, id)
  if (patch.name !== undefined) run('UPDATE staff SET name = ? WHERE id = ?', patch.name, id)
  if (patch.role !== undefined) run('UPDATE staff SET role = ? WHERE id = ?', patch.role, id)
  if (patch.model !== undefined) run('UPDATE staff SET model = ? WHERE id = ?', patch.model, id)
  if (patch.avatar !== undefined) run('UPDATE staff SET avatar = ? WHERE id = ?', patch.avatar, id)
  if (patch.cwd !== undefined) run('UPDATE staff SET cwd = ? WHERE id = ?', patch.cwd, id)
  if (patch.systemPrompt !== undefined) run('UPDATE staff SET system_prompt = ? WHERE id = ?', patch.systemPrompt, id)
}

export function fixStaffEngine(id: string, provider: string, model: string) {
  run('UPDATE staff SET provider = ?, model = ? WHERE id = ?', provider, model, id)
}

export function saveStaffRefDocs(id: string, docs: string[]) {
  run('UPDATE staff SET ref_docs = ? WHERE id = ?', JSON.stringify(docs), id)
}

export function saveEquipment(id: string, equipment: Equipment) {
  run('UPDATE staff SET equipment = ? WHERE id = ?', JSON.stringify(equipment), id)
}

/** 다른 PC 연결의 저장소 (office.db) */
export const peerStore = (): PeerStore => sqlitePeerStore(db)
/** 빌려주기·데려오기(1.3.1까지)의 옛 표·폴더·id를 정리한다 — openDb 뒤, 사무실이 직원·랩을 읽기 전에 (몇 번 불러도 같다) */
export const cleanupLegacyPeer = (userDataDir: string): LegacyPeerCleanupResult => cleanupLegacyPeerData(db, userDataDir)
export const saveWorkBase = (...a: Parameters<typeof workBaseStore.save>) => workBaseStore.save(...a)
export const removeWorkBase = (id: string) => workBaseStore.remove(id)
export const loadWorkBases = () => workBaseStore.load()
/** 예약 업무 실행 기록 (office.ts가 직접 쓴다) */
export const scheduleRuns = (): ScheduleRunStore => scheduleRunStore

export function deleteStaff(id: string) {
  workBaseStore.remove(id)
  run('DELETE FROM staff WHERE id = ?', id)
  run('DELETE FROM schedule WHERE staff_id = ?', id)
  scheduleRunStore.removeStaff(id)
  run('UPDATE task SET assignee_id = NULL WHERE assignee_id = ?', id)
  run('UPDATE team SET lead_id = NULL WHERE lead_id = ?', id)
}

export function saveSessionId(id: string, sessionId: string | null) {
  // 빠른 대화는 바뀌기 전 세션 id를 모아 둔다 — 삭제 때 /clear·폴더 변경 전 기록 파일까지 지운다
  const row = get<{ session_id: string | null; is_quick: number | null; quick_old_sessions: string | null }>('SELECT session_id, is_quick, quick_old_sessions FROM staff WHERE id = ?', id)
  if (row?.is_quick && row.session_id && row.session_id !== sessionId) {
    const old = parseOldSessions(row.quick_old_sessions)
    if (!old.includes(row.session_id)) run('UPDATE staff SET quick_old_sessions = ? WHERE id = ?', JSON.stringify([...old, row.session_id]), id)
  }
  run('UPDATE staff SET session_id = ? WHERE id = ?', sessionId, id)
}

function parseOldSessions(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** 빠른 대화가 쓴 세션 id 전부 (지난 것 + 지금 것, 중복 없이) */
export function quickSessionIds(id: string, current: string | null): string[] {
  const row = get<{ quick_old_sessions: string | null }>('SELECT quick_old_sessions FROM staff WHERE id = ?', id)
  return [...new Set([...parseOldSessions(row?.quick_old_sessions ?? null), ...(current ? [current] : [])])]
}

// ── 로그·사용량 ─────────────────────────────────────────

interface LogRow {
  extra?: string | null
  id: number
  staff_id: string
  ts: number
  type: LogType
  text: string
  text_i18n?: string | null
  reply_to?: string | null
  attachments: string | null
}
const parseAttachments = (raw: string | null): Attachment[] | undefined => (raw ? (JSON.parse(raw) as Attachment[]) : undefined)
const parseI18n = (raw: string | null | undefined): I18nArg | undefined => {
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as I18nArg
  } catch {
    return undefined
  }
}
const parseReplyTo = (raw: string | null | undefined): LogReplyTo | undefined => {
  if (!raw) return undefined
  try {
    const v = JSON.parse(raw) as Partial<LogReplyTo>
    return typeof v.id === 'number' && typeof v.from === 'string' && typeof v.text === 'string' ? { id: v.id, from: v.from, ...(typeof v.name === 'string' ? { name: v.name } : {}), text: v.text } : undefined
  } catch {
    return undefined
  }
}
/** 기록·비서 대화의 덧붙임 칸 (단계 카드·취소 표시, 비서는 끼어들어 멈춘 표시까지) */
export type EntryExtra = Pick<LogEntry, 'steps' | 'isCanceled'>
type ExtraFields = EntryExtra & Pick<SecretaryMessage, 'stopped'>
const parseExtra = (raw: string | null | undefined): ExtraFields => {
  if (!raw) return {}
  try {
    const v = JSON.parse(raw) as ExtraFields
    return { ...(v.steps && Array.isArray(v.steps.items) ? { steps: v.steps } : {}), ...(v.isCanceled ? { isCanceled: true } : {}), ...(v.stopped === 'none' || v.stopped === 'partial' ? { stopped: v.stopped } : {}) }
  } catch {
    return {}
  }
}
const extraJson = (e: Pick<SecretaryMessage, 'steps' | 'isCanceled' | 'stopped'>) => (e.steps || e.isCanceled || e.stopped ? JSON.stringify({ steps: e.steps, isCanceled: e.isCanceled || undefined, stopped: e.stopped }) : null)

const toLog = (r: LogRow): LogEntry => {
  const replyTo = parseReplyTo(r.reply_to)
  return { id: r.id, staffId: r.staff_id, ts: r.ts, type: r.type, text: r.text, textI18n: parseI18n(r.text_i18n), attachments: parseAttachments(r.attachments), ...(replyTo ? { replyTo } : {}), ...parseExtra(r.extra) }
}

export function insertLog(staffId: string, type: LogType, text: string, attachments?: Attachment[], textI18n?: I18nArg, replyTo?: LogReplyTo): LogEntry {
  const ts = Date.now()
  const raw = attachments?.length ? JSON.stringify(attachments) : null
  const i18nRaw = textI18n === undefined ? null : JSON.stringify(textI18n)
  const replyRaw = replyTo ? JSON.stringify(replyTo) : null
  const { lastInsertRowid } = run('INSERT INTO log (staff_id, ts, type, text, text_i18n, reply_to, attachments) VALUES (?, ?, ?, ?, ?, ?, ?)', staffId, ts, type, text, i18nRaw, replyRaw, raw)
  return { id: Number(lastInsertRowid), staffId, ts, type, text, textI18n, attachments: attachments?.length ? attachments : undefined, ...(replyTo ? { replyTo } : {}) }
}

/** 단계 카드가 바뀌거나 지시를 취소했을 때 같은 기록을 고친다 — 바뀐 기록 (없으면 undefined) */
export function updateLog(staffId: string, id: number, patch: EntryExtra & { text?: string; textI18n?: I18nArg }): LogEntry | undefined {
  const cur = logOfStaff(staffId, id)
  if (!cur) return undefined
  const next = { ...cur, ...patch }
  run('UPDATE log SET text = ?, text_i18n = ?, extra = ? WHERE id = ?', next.text, next.textI18n === undefined ? null : JSON.stringify(next.textI18n), extraJson(next), id)
  return next
}

/** 이 기록 뒤에 쌓인 그 직원의 기록 수 */
export const logCountAfter = (staffId: string, id: number) => get<{ n: number }>('SELECT COUNT(*) n FROM log WHERE staff_id = ? AND id > ?', staffId, id)?.n ?? 0

/** 이 글 뒤에 같은 방에 쌓인 글 수 */
export const chatCountAfter = (room: string, id: number) => get<{ n: number }>("SELECT COUNT(*) n FROM chat WHERE COALESCE(room, '') = ? AND id > ?", room, id)?.n ?? 0

/** 시작 전에 회수한 지시의 기록을 지운다 — 지운 기록 */
export function takeLog(staffId: string, id: number): LogEntry | undefined {
  const cur = logOfStaff(staffId, id)
  if (cur) run('DELETE FROM log WHERE id = ?', id)
  return cur
}

/** 앱이 꺼지며 '진행 중'으로 남은 단계 카드를 멈춘 모습으로 (켤 때 한 번) */
export function settleLiveSteps() {
  for (const [table, column] of [['log', 'extra'], ['secretary_message', 'extra'], ['chat', 'meta']] as const)
    run(`UPDATE ${table} SET ${column} = json_set(${column}, '$.steps.isLive', json('false')) WHERE ${column} LIKE '%"isLive":true%' AND json_extract(${column}, '$.steps.isLive') = 1`)
}

/** id로 기록 한 줄 — 그 직원의 기록이 아니면 없는 것으로 (직원 패널 답장 대상 찾기) */
export function logOfStaff(staffId: string, id: number): LogEntry | undefined {
  if (!Number.isInteger(id)) return undefined
  const row = all<LogRow>('SELECT * FROM log WHERE id = ? AND staff_id = ?', id, staffId)[0]
  return row ? toLog(row) : undefined
}

export function logsSince(staffId: string, since: number): LogEntry[] {
  return all<LogRow>('SELECT * FROM log WHERE staff_id = ? AND ts >= ? ORDER BY ts', staffId, since).map(toLog)
}

/** 직원 기록 전체 (대화 기록 파일 저장) — 오래된 것부터, types만 */
export function logsAllOf(staffId: string, types: LogEntry['type'][]): LogEntry[] {
  if (!types.length) return []
  return all<LogRow>(`SELECT * FROM log WHERE staff_id = ? AND type IN (${types.map(() => '?').join(', ')}) ORDER BY id`, staffId, ...types).map(toLog)
}

/** 직원 기록을 최근부터 limit개 (beforeId가 있으면 그보다 앞선 것만). 돌려줄 때는 id 오름차순 */
export function logsPage(staffId: string, limit: number, beforeId?: number): { logs: LogEntry[]; hasMore: boolean } {
  const rows =
    beforeId === undefined
      ? all<LogRow>('SELECT * FROM log WHERE staff_id = ? ORDER BY id DESC LIMIT ?', staffId, limit + 1)
      : all<LogRow>('SELECT * FROM log WHERE staff_id = ? AND id < ? ORDER BY id DESC LIMIT ?', staffId, beforeId, limit + 1)
  const hasMore = rows.length > limit
  return { logs: rows.slice(0, limit).reverse().map(toLog), hasMore }
}

// ── 결재 기록 ─────────────────────────────────────────

type ApprovalRecordRow = {
  id: number
  staff_id: string
  approval_id: string
  requested_at: number | null
  decided_at: number
  result: ApprovalResult
  actor: ApprovalActor
  tool_name: string
  summary: string
  summary_i18n: string | null
  effect_i18n: string | null
  answer: string | null
  task_id?: string | null
}
const parseJson = <T>(raw: string | null): T | undefined => {
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as T
  } catch {
    return undefined
  }
}
const toApprovalRecord = (r: ApprovalRecordRow): ApprovalRecord => ({
  id: r.id,
  staffId: r.staff_id,
  approvalId: r.approval_id,
  ...(r.requested_at !== null ? { requestedAt: r.requested_at } : {}),
  decidedAt: r.decided_at,
  result: r.result,
  actor: r.actor,
  toolName: r.tool_name,
  summary: r.summary,
  ...(r.summary_i18n ? { summaryI18n: parseJson<I18nArg>(r.summary_i18n) } : {}),
  ...(r.effect_i18n ? { effectI18n: parseJson<I18nText>(r.effect_i18n) } : {}),
  ...(r.answer ? { answer: r.answer } : {}),
  ...(r.task_id ? { taskId: r.task_id } : {}),
})

/**
 * 결재 기록 줄에 화면으로 보이는 문장을 모든 언어(LANGS)로 번역해 합친 글 — 보이는 대로 찾히게 하고, 언어를 바꿔도 찾힌다.
 * 보이는 것: 제목(효과 문장 → 쉬운 말 요약 → 원문), 원래 명령, 결과 말·배지·누가 결정했는지, 답
 * (도구 이름·원문 summary·답은 열 자체로도 찾는다)
 */
export function approvalSearchText(r: Pick<ApprovalRecord, 'result' | 'actor' | 'summary' | 'summaryI18n' | 'effectI18n'>): string {
  const shown = r.result === 'approved' && (r.actor === 'auto' || r.actor === 'rule') ? 'auto' : r.result
  const by = ({ auto: 'v2staff.appr.by.auto', rule: 'v2staff.appr.by.rule', phone: 'v2staff.appr.by.phone', pc: 'v2staff.appr.by.me' } as Record<string, TKey>)[r.actor]
  const parts = new Set<string>()
  for (const lang of LANGS) {
    try {
      if (r.effectI18n) parts.add(tr(r.effectI18n, lang))
      parts.add(r.summaryI18n === undefined ? r.summary : tr(r.summaryI18n, lang))
      parts.add(tDict(`v2staff.appr.kind.${shown}` as TKey, undefined, lang))
      parts.add(tDict(`v2staff.appr.badge.${shown}` as TKey, undefined, lang))
      if (by) parts.add(tDict(by, undefined, lang))
    } catch {
      // 번역 실패는 찾기만 덜 될 뿐 — 기록 저장을 막지 않는다
    }
  }
  return [...parts].filter(Boolean).join('\n')
}

/** search_text가 비어 있는 예전 기록을 채운다 (이주 때 1회, 한 번에 다 해도 90일치라 작다) */
function backfillApprovalSearchText(): void {
  const rows = all<ApprovalRecordRow>('SELECT * FROM approval_record WHERE search_text IS NULL')
  if (!rows.length) return
  const upd = db.prepare('UPDATE approval_record SET search_text = ? WHERE id = ?')
  db.exec('BEGIN')
  try {
    for (const r of rows) {
      const rec = toApprovalRecord(r)
      upd.run(approvalSearchText(rec), r.id)
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    console.error('[db] 결재 기록 찾기용 글 채우기 실패 — 새 기록부터만 번역문으로 찾힌다', e)
  }
}

export type NewApprovalRecord = Omit<ApprovalRecord, 'id'>

export function insertApprovalRecord(r: NewApprovalRecord): ApprovalRecord {
  const { lastInsertRowid } = run(
    'INSERT INTO approval_record (staff_id, approval_id, requested_at, decided_at, result, actor, tool_name, summary, summary_i18n, effect_i18n, answer, task_id, search_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    r.staffId, r.approvalId, r.requestedAt ?? null, r.decidedAt, r.result, r.actor, r.toolName, r.summary,
    r.summaryI18n === undefined ? null : JSON.stringify(r.summaryI18n), r.effectI18n ? JSON.stringify(r.effectI18n) : null, r.answer || null, r.taskId || null, approvalSearchText(r),
  )
  return { ...r, id: Number(lastInsertRowid) }
}

/** 직원의 결재 기록을 최신순으로 limit개 (beforeId가 있으면 그보다 앞선 것만). staffId가 null이면 모든 직원 */
export function approvalRecordsPage(staffId: string | null, opts: { beforeId?: number; limit: number; filter?: ApprovalHistoryFilter; query?: string }): { records: ApprovalRecord[]; hasMore: boolean; total: number } {
  const where = ['1 = 1']
  const params: (string | number)[] = []
  if (staffId !== null) {
    where.push('staff_id = ?')
    params.push(staffId)
  }
  // 찾기: 화면에 보이는 문장(search_text: 모든 언어 번역 합본)·원문 요약·답·도구 이름에 글자가 들어 있는 것 (%·_는 글자 그대로)
  const q = opts.query?.trim().slice(0, 100)
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    where.push("(search_text LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' OR answer LIKE ? ESCAPE '\\' OR tool_name LIKE ? ESCAPE '\\')")
    params.push(like, like, like, like)
  }
  const f = opts.filter ?? 'all'
  if (f === 'approved' || f === 'rejected' || f === 'answered') {
    where.push('result = ?')
    params.push(f)
    // '자동' 딱지로 보이는 자동결재·규칙 승인은 '승인'에 섞지 않는다 (shownResult와 같은 규칙)
    if (f === 'approved') where.push("actor NOT IN ('auto', 'rule')")
  } else if (f === 'auto') where.push("actor IN ('auto', 'rule')")
  // 전체 건수는 쪽(beforeId)과 상관없이 같은 조건 — "내가 내린 결재 n" · "n건 중 m건 표시"
  const total = all<{ n: number }>(`SELECT COUNT(*) AS n FROM approval_record WHERE ${where.join(' AND ')}`, ...params)[0]?.n ?? 0
  if (opts.beforeId !== undefined) {
    where.push('id < ?')
    params.push(opts.beforeId)
  }
  const rows = all<ApprovalRecordRow>(`SELECT * FROM approval_record WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`, ...params, opts.limit + 1)
  return { records: rows.slice(0, opts.limit).map(toApprovalRecord), hasMore: rows.length > opts.limit, total }
}

/** since(ms) 이후 모든 직원의 결재 건수 — 승인·반려·답은 대표가 직접 한 것만, 자동결재·규칙은 auto에 (shownResult와 같은 규칙) */
export function approvalCountsSince(since: number): ApprovalTodayCounts {
  const row = all<{ approved: number | null; rejected: number | null; auto: number | null; answered: number | null }>(
    `SELECT
       SUM(CASE WHEN actor IN ('auto', 'rule') THEN 0 WHEN result = 'approved' THEN 1 ELSE 0 END) AS approved,
       SUM(CASE WHEN actor IN ('auto', 'rule') THEN 0 WHEN result = 'rejected' THEN 1 ELSE 0 END) AS rejected,
       SUM(CASE WHEN actor IN ('auto', 'rule') THEN 1 ELSE 0 END) AS auto,
       SUM(CASE WHEN actor IN ('auto', 'rule') THEN 0 WHEN result = 'answered' THEN 1 ELSE 0 END) AS answered
     FROM approval_record WHERE decided_at >= ?`,
    since,
  )[0]
  return { approved: row?.approved ?? 0, rejected: row?.rejected ?? 0, auto: row?.auto ?? 0, answered: row?.answered ?? 0 }
}

/** cutoff(ms)보다 오래된 결재 기록을 지운다. 지운 줄 수를 돌려준다 */
export function pruneApprovalRecords(cutoff: number): number {
  return Number(run('DELETE FROM approval_record WHERE decided_at < ?', cutoff).changes)
}

const APPROVAL_IMPORT_KEY = 'approvalRecordImported'

/**
 * 예전 log(type='approval') 줄을 결재 기록으로 한 번만 옮긴다 (setting 표에 완료 표시). since 이후 줄만.
 * parse가 null을 주는(읽을 수 없는) 줄은 건너뛴다. 옮긴 줄 수를 돌려주고, 이미 했으면 null
 */
export function importLegacyApprovals(since: number, parse: (text: string, textI18n: I18nArg | undefined) => Omit<NewApprovalRecord, 'staffId' | 'decidedAt' | 'approvalId'> | null): number | null {
  if (get<{ value: string }>('SELECT value FROM setting WHERE key = ?', APPROVAL_IMPORT_KEY)) return null
  let n = 0
  db.exec('BEGIN')
  try {
    for (const row of all<LogRow>("SELECT * FROM log WHERE type = 'approval' AND ts >= ? ORDER BY id", since)) {
      const parsed = parse(row.text, parseI18n(row.text_i18n))
      if (!parsed) continue
      insertApprovalRecord({ ...parsed, staffId: row.staff_id, approvalId: '', decidedAt: row.ts })
      n++
    }
    run('INSERT INTO setting (key, value) VALUES (?, ?)', APPROVAL_IMPORT_KEY, String(Date.now()))
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return n
}

const TASK_ROOM_BACKFILL_KEY = 'taskRoomBackfilled'
/** 기록을 볼 때 가장 오래된 카드보다 이만큼 앞부터 (그 카드를 만든 턴의 지시·결과 줄) */
const TASK_ROOM_BACKFILL_LEAD_MS = 24 * 3600_000

/** 방을 채우기 전에 본 카드 수 (방 없는 최상위 카드) — 실제로 바꾸기 전 개수 확인용 */
export function taskRoomBackfillPlan(homeRoom: (staffId: string) => string | undefined): BackfillResult | null {
  if (get<{ value: string }>('SELECT value FROM setting WHERE key = ?', TASK_ROOM_BACKFILL_KEY)) return null
  const tasks = loadTasks().filter((t) => !t.isPractice)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  // 방을 채울지 볼 카드: 최상위·대화 지시 카드 아님·방 없음 (랩 카드는 지금 랩 방으로 가지만, 다른 방 일로 만든 카드면 그 방으로)
  const targets = tasks.filter((t) => !t.parentId && !t.fromChat && t.room === undefined)
  if (!targets.length) return { filled: [], skipped: [] }
  const targetIds = new Set(targets.map((t) => t.id))
  const rootOf = (t: Task) => {
    let cur: Task | undefined = t
    for (let depth = 0; cur?.parentId && depth < 6; depth++) cur = byId.get(cur.parentId)
    return cur && targetIds.has(cur.id) ? cur.id : undefined
  }
  const known: KnownCard[] = tasks.map((t) => ({ id: t.id, title: t.title, createdAt: t.createdAt, room: cardRoom(t.id, (id) => byId.get(id), labRoomId), rootId: rootOf(t) }))
  const since = Math.min(...targets.map((t) => t.createdAt)) - TASK_ROOM_BACKFILL_LEAD_MS
  const logs = all<BackfillLog>(
    "SELECT staff_id AS staffId, ts, type, text FROM log WHERE ts >= ? AND (type IN ('instruction', 'result', 'error') OR (type = 'tool' AND (text LIKE 'mcp\\_\\_office\\_\\_add\\_task %' ESCAPE '\\' OR text LIKE 'mcp\\_\\_office\\_\\_propose\\_plan %' ESCAPE '\\')))",
    since,
  )
  const chats = all<BackfillChat>("SELECT ts, sender, COALESCE(room, '') AS room, text FROM chat WHERE ts >= ?", since)
  const names = new Map(all<{ id: string; name: string }>('SELECT id, name FROM staff').map((s) => [s.id, s.name]))
  return inferTaskRooms({ cards: targets.map((t) => ({ id: t.id, title: t.title, createdAt: t.createdAt })), logs, chats, known, homeRoom, names })
}

/**
 * 예전 카드(카드에 방을 싣기 전 직원이 만든 카드)의 방을 기록으로 찾아 한 번만 채운다 (setting 표에 완료 표시·채운 카드 목록).
 * 확실히 찾은 카드만 바꾸고 나머지는 그대로 둔다. 바꾼 카드와 건너뛴 카드를 돌려주고, 이미 했으면 null
 */
export function backfillTaskRooms(homeRoom: (staffId: string) => string | undefined): BackfillResult | null {
  const plan = taskRoomBackfillPlan(homeRoom)
  if (!plan) return null
  db.exec('BEGIN')
  try {
    for (const f of plan.filled) run('UPDATE task SET room = ? WHERE id = ? AND room IS NULL', f.room, f.id)
    // 채운 카드 목록을 남긴다 — 되돌릴 때 이 카드들의 room만 비우면 된다
    const summary = { at: Date.now(), filled: plan.filled, skipped: plan.skipped.length }
    run('INSERT INTO setting (key, value) VALUES (?, ?)', TASK_ROOM_BACKFILL_KEY, JSON.stringify(summary))
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return plan
}

const MEMO_ROOM_BACKFILL_KEY = 'memoTaskRoomBackfilled'

export interface MemoRoomBackfill {
  filled: { id: string; room: string }[]
  skipped: number
}

/**
 * 메모로 시킨 예전 카드(방을 싣기 전에 만든 것)의 방을 한 번만 채운다 — 보고가 올라간 방(담당의 소속 방, 없으면 전체 방 '')과 같은 값.
 * memo_link에 있는 맨 위 카드(하위 업무 아님)이고 방이 비어 있으며 연습·대화 지시 카드가 아닌 것만. 담당이 없어졌으면 건너뛴다.
 * 채운 카드 목록은 setting에 남기고, 이미 했으면 null (두 번 돌지 않는다). 되돌릴 때는 목록의 카드 room만 비우면 된다
 */
export function backfillMemoTaskRooms(homeRoom: (staffId: string) => string | undefined, staffExists: (staffId: string) => boolean): MemoRoomBackfill | null {
  if (get<{ value: string }>('SELECT value FROM setting WHERE key = ?', MEMO_ROOM_BACKFILL_KEY)) return null
  const linked = new Set(loadMemoLinks().map((l) => l.taskId))
  const filled: MemoRoomBackfill['filled'] = []
  let skipped = 0
  for (const t of loadTasks()) {
    if (!linked.has(t.id) || t.parentId || t.isPractice || t.fromChat || t.room !== undefined) continue
    if (!t.assigneeId || !staffExists(t.assigneeId)) {
      skipped++
      continue
    }
    filled.push({ id: t.id, room: homeRoom(t.assigneeId) ?? '' })
  }
  db.exec('BEGIN')
  try {
    for (const f of filled) run('UPDATE task SET room = ? WHERE id = ? AND room IS NULL', f.room, f.id)
    run('INSERT INTO setting (key, value) VALUES (?, ?)', MEMO_ROOM_BACKFILL_KEY, JSON.stringify({ at: Date.now(), filled, skipped }))
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return { filled, skipped }
}

/** 메모 카드 방 채우기 기록 (채운 카드 목록) — 안 했으면 null */
export function loadMemoRoomBackfillLog(): (MemoRoomBackfill & { at: number }) | null {
  const row = get<{ value: string }>('SELECT value FROM setting WHERE key = ?', MEMO_ROOM_BACKFILL_KEY)
  return row ? (JSON.parse(row.value) as MemoRoomBackfill & { at: number }) : null
}

/** 채우기 기록만 지운다 (다시 돌리게 할 때) — 카드의 방은 그대로 */
export function resetMemoRoomBackfill() {
  run('DELETE FROM setting WHERE key = ?', MEMO_ROOM_BACKFILL_KEY)
}

export function allLogsBetween(since: number, until: number): LogEntry[] {
  return all<LogRow>('SELECT * FROM log WHERE ts >= ? AND ts < ? ORDER BY ts', since, until).map(toLog)
}

/** bound보다 앞의 가장 늦은 기록 시각(before) / bound 이후 가장 이른 기록 시각(after). 없으면 null — 하루 기록 '기록 있는 날 보기' */
export function nearestLogTs(bound: number, direction: 'before' | 'after'): number | null {
  const row = get<{ ts: number | null }>(direction === 'before' ? 'SELECT MAX(ts) ts FROM log WHERE ts < ?' : 'SELECT MIN(ts) ts FROM log WHERE ts >= ?', bound)
  return typeof row?.ts === 'number' ? row.ts : null
}

/** 성장 지표용: 직원별 로그 종류 개수 */
export function logCounts(): { staffId: string; type: LogType; n: number }[] {
  return all<{ staff_id: string; type: LogType; n: number }>('SELECT staff_id, type, COUNT(*) n FROM log GROUP BY staff_id, type').map((r) => ({
    staffId: r.staff_id,
    type: r.type,
    n: r.n,
  }))
}

/** 앱 구조로 아낀 토큰(추정)을 기록한다 */
export function insertSaving(staffId: string, tokens: number) {
  if (tokens > 0) run('INSERT INTO saving (staff_id, ts, tokens) VALUES (?, ?, ?)', staffId, Date.now(), Math.round(tokens))
}

export function savedTokensBetween(since: number, until: number) {
  return get<{ t: number }>('SELECT COALESCE(SUM(tokens), 0) t FROM saving WHERE ts >= ? AND ts < ?', since, until)!.t
}

export function insertUsage(staffId: string, costUsd: number, tokensIn: number, tokensOut: number) {
  // 빠른 대화 직원 사용량은 표시해 두고 업무 수당·보고서 합계에서 뺀다 (따로 합산)
  const quick = get<{ q: number | null }>('SELECT is_quick q FROM staff WHERE id = ?', staffId)?.q ? 1 : null
  run('INSERT INTO usage (staff_id, ts, cost_usd, tokens_in, tokens_out, quick) VALUES (?, ?, ?, ?, ?, ?)', staffId, Date.now(), costUsd, tokensIn, tokensOut, quick)
}

export function usageSince(staffId: string, since: number, until = Number.MAX_SAFE_INTEGER) {
  const row = get<{ c: number; i: number; o: number }>(
    'SELECT COALESCE(SUM(cost_usd), 0) c, COALESCE(SUM(tokens_in), 0) i, COALESCE(SUM(tokens_out), 0) o FROM usage WHERE staff_id = ? AND ts >= ? AND ts < ?',
    staffId, since, until,
  )!
  return { costUsd: row.c, tokensIn: row.i, tokensOut: row.o }
}

/** 기간 전체(전 직원) 사용량 합계 */
export function usageTotalBetween(since: number, until: number) {
  const row = get<{ c: number; i: number; o: number }>(
    'SELECT COALESCE(SUM(cost_usd), 0) c, COALESCE(SUM(tokens_in), 0) i, COALESCE(SUM(tokens_out), 0) o FROM usage WHERE ts >= ? AND ts < ? AND quick IS NULL',
    since, until,
  )!
  return { costUsd: row.c, tokensIn: row.i, tokensOut: row.o }
}

export function usageByStaffBetween(since: number, until: number) {
  return all<{ staff_id: string; c: number; i: number; o: number }>(
    'SELECT staff_id, SUM(cost_usd) c, SUM(tokens_in) i, SUM(tokens_out) o FROM usage WHERE ts >= ? AND ts < ? AND quick IS NULL GROUP BY staff_id',
    since, until,
  )
}

/** 가장 오래된 기록 시각 */
export function firstLogTs() {
  return get<{ ts: number | null }>('SELECT MIN(ts) ts FROM log')!.ts
}

/** 마지막으로 일을 끝낸 기록의 번호 */
export function lastResultId() {
  return get<{ id: number }>("SELECT id FROM log WHERE type = 'result' ORDER BY id DESC LIMIT 1")?.id ?? 0
}

export function resultCountBetween(staffId: string, since: number, until: number) {
  return get<{ n: number }>("SELECT COUNT(*) n FROM log WHERE staff_id = ? AND type = 'result' AND ts >= ? AND ts < ?", staffId, since, until)!.n
}

// ── 팀 ──────────────────────────────────────────────────

/** 팀 설명은 앞뒤 공백을 떼고 80자로 자른다 */
export const TEAM_DESCRIPTION_MAX = 80
export const teamDescription = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, TEAM_DESCRIPTION_MAX) : '')

export function loadTeams(): Team[] {
  return all<{ id: string; name: string; color: string; lead_id: string | null; manuals: string | null; ref_docs: string | null; floor: number | null; is_practice: number | null; description: string | null }>('SELECT * FROM team ORDER BY created_at').map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    leadId: r.lead_id,
    kind: 'hired',
    manuals: parseList(r.manuals),
    refDocs: parseList(r.ref_docs),
    floor: r.floor ?? 1,
    ...(r.description ? { description: r.description } : {}),
    ...(r.is_practice ? { isPractice: true } : {}),
  }))
}

export function insertTeam(t: Team) {
  run('INSERT INTO team (id, name, color, lead_id, created_at, is_practice, description) VALUES (?, ?, ?, ?, ?, ?, ?)', t.id, t.name, t.color, t.leadId, Date.now(), t.isPractice ? 1 : null, teamDescription(t.description) || null)
}

export function updateTeamRow(t: Team) {
  run(
    'UPDATE team SET name = ?, color = ?, lead_id = ?, manuals = ?, ref_docs = ?, floor = ?, description = ? WHERE id = ?',
    t.name, t.color, t.leadId, JSON.stringify(t.manuals ?? []), JSON.stringify(t.refDocs ?? []), t.floor ?? 1, teamDescription(t.description) || null, t.id,
  )
}

export function deleteTeamRow(id: string) {
  run('DELETE FROM team WHERE id = ?', id)
  run('UPDATE staff SET team_id = NULL WHERE team_id = ?', id)
  run('UPDATE task SET team_id = NULL WHERE team_id = ?', id)
}

// ── 업무 보드 ───────────────────────────────────────────

interface TaskRow {
  id: string
  title: string
  detail: string
  status: Task['status']
  assignee_id: string | null
  team_id: string | null
  result: string
  created_at: number
  updated_at: number
  lab_id: string | null
  attachments: string | null
  parent_id: string | null
  plan: string | null
  meeting_id: string | null
  usage: string | null
  is_practice: number | null
  is_autonomous: number | null
  artifacts: string | null
  from_chat?: string | null
  needs_review?: number | null
  screen_chat?: number | null
  work_status?: string | null
  room?: string | null
  failure?: string | null
  history?: string | null
  rework_at?: number | null
  requests?: string | null
  report_chat?: string | null
  done_when?: string | null
  check_how?: string | null
  evidence?: string | null
  checks?: string | null
  pace?: string | null
}

export function loadTasks(): Task[] {
  return all<TaskRow>('SELECT * FROM task ORDER BY created_at').map((r) => normalizeRequests({
    id: r.id,
    title: r.title,
    detail: r.detail,
    status: r.status,
    assigneeId: r.assignee_id,
    teamId: r.team_id,
    labId: r.lab_id,
    attachments: parseAttachments(r.attachments),
    result: r.result,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    parentId: r.parent_id,
    plan: r.plan ? (JSON.parse(r.plan) as Task['plan']) : null,
    meetingId: r.meeting_id ?? null,
    usage: r.usage ? (JSON.parse(r.usage) as Task['usage']) : undefined,
    ...(r.is_practice ? { isPractice: true } : {}),
    ...(r.is_autonomous ? { isAutonomous: true } : {}),
    ...parseArtifacts(r.artifacts),
    ...parseFromChat(r.from_chat),
    ...(r.needs_review ? { needsReview: true } : {}),
    ...(r.screen_chat ? { screenChatId: r.screen_chat } : {}),
    ...(typeof r.room === 'string' ? { room: r.room } : {}),
    ...parseFailure(r.failure),
    ...parseHistory(r.history),
    ...(typeof r.rework_at === 'number' ? { reworkAt: r.rework_at } : {}),
    ...parseRequestsCol(r.requests),
    ...parseReportChat(r.report_chat),
    ...(r.done_when ? { doneWhen: r.done_when } : {}),
    ...(r.check_how ? { checkHow: r.check_how } : {}),
    ...parseEvidence(r.evidence),
    ...parseChecksCol(r.checks),
    ...(r.pace === 'fast' || r.pace === 'careful' ? { pace: r.pace } : {}),
    work: normalizeWork(parseJson<unknown>(r.work_status ?? null), r.status),
  }))
}

function parseChecksCol(raw: string | null | undefined): Pick<Task, 'checks'> {
  const checks = parseChecks(parseJson<unknown>(raw ?? null))
  return checks ? { checks } : {}
}

function parseEvidence(raw: string | null | undefined): Pick<Task, 'evidence'> {
  const v = parseJson<unknown>(raw ?? null)
  if (!v || typeof v !== 'object') return {}
  const o = v as Record<string, unknown>
  return { evidence: { commit: o.commit === true, test: o.test === true, capture: o.capture === true, file: o.file === true } }
}

function parseHistory(raw: string | null | undefined): Pick<Task, 'history'> {
  const v = parseJson<unknown>(raw ?? null)
  if (!Array.isArray(v)) return {}
  const list = v.filter((h): h is NonNullable<Task['history']>[number] => !!h && typeof h === 'object' && isWorkState((h as { state?: unknown }).state) && typeof (h as { at?: unknown }).at === 'number')
  return list.length ? { history: list.map((h) => ({ state: h.state, at: h.at })) } : {}
}

function parseRequestsCol(raw: string | null | undefined): Pick<Task, 'requests'> {
  const list = parseRequests(parseJson<unknown>(raw ?? null))
  return list.length ? { requests: list } : {}
}

function parseReportChat(raw: string | null | undefined): Pick<Task, 'reportChat'> {
  const v = parseJson<{ chatId?: unknown; room?: unknown }>(raw ?? null)
  return v && typeof v.chatId === 'number' ? { reportChat: { chatId: v.chatId, room: typeof v.room === 'string' ? v.room : '' } } : {}
}

function parseFailure(raw: string | null | undefined): Pick<Task, 'failure'> {
  const v = parseJson<{ at?: unknown; reason?: unknown }>(raw ?? null)
  return v && typeof v.at === 'number' ? { failure: { at: v.at, reason: typeof v.reason === 'string' ? v.reason : '' } } : {}
}

function parseFromChat(raw: string | null | undefined): Pick<Task, 'fromChat'> {
  if (!raw) return {}
  try {
    const v = JSON.parse(raw) as Task['fromChat']
    return v && typeof v.chatId === 'number' ? { fromChat: { room: v.room ?? null, chatId: v.chatId } } : {}
  } catch {
    return {}
  }
}

/** 깨진 JSON이어도 카드 목록 전체가 막히지 않도록 빈 목록으로 본다 */
function parseArtifacts(raw: string | null): Pick<Task, 'artifacts'> {
  if (!raw) return {}
  try {
    const list = JSON.parse(raw)
    return Array.isArray(list) && list.length ? { artifacts: list as Task['artifacts'] } : {}
  } catch {
    return {}
  }
}

export function upsertTask(t: Task) {
  run(
    `INSERT INTO task (id, title, detail, status, assignee_id, team_id, result, created_at, updated_at, lab_id, attachments, parent_id, plan, meeting_id, usage, is_practice, is_autonomous, artifacts, from_chat, work_status, room, failure, history, rework_at, requests, report_chat, done_when, check_how, evidence, screen_chat, needs_review, checks, pace) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, detail = excluded.detail, status = excluded.status, assignee_id = excluded.assignee_id,
       team_id = excluded.team_id, result = excluded.result, updated_at = excluded.updated_at, lab_id = excluded.lab_id, attachments = excluded.attachments,
       parent_id = excluded.parent_id, plan = excluded.plan, meeting_id = excluded.meeting_id, usage = excluded.usage, is_practice = excluded.is_practice, is_autonomous = excluded.is_autonomous,
       artifacts = excluded.artifacts, from_chat = excluded.from_chat, work_status = excluded.work_status, room = excluded.room, failure = excluded.failure,
       history = excluded.history, rework_at = excluded.rework_at, requests = excluded.requests, report_chat = excluded.report_chat,
       done_when = excluded.done_when, check_how = excluded.check_how, evidence = excluded.evidence, screen_chat = excluded.screen_chat, needs_review = excluded.needs_review, checks = excluded.checks, pace = excluded.pace`,
    t.id, t.title, t.detail, t.status, t.assigneeId, t.teamId, t.result, t.createdAt, t.updatedAt, t.labId, t.attachments?.length ? JSON.stringify(t.attachments) : null,
    t.parentId ?? null, t.plan ? JSON.stringify(t.plan) : null, t.meetingId ?? null, t.usage ? JSON.stringify(t.usage) : null, t.isPractice ? 1 : null, t.isAutonomous ? 1 : null,
    t.artifacts?.length ? JSON.stringify(t.artifacts) : null,
    t.fromChat ? JSON.stringify(t.fromChat) : null,
    t.work ? JSON.stringify(t.work) : null,
    t.room ?? null,
    t.failure ? JSON.stringify(t.failure) : null,
    t.history?.length ? JSON.stringify(t.history) : null,
    t.reworkAt ?? null,
    t.requests?.length ? JSON.stringify(t.requests) : null,
    t.reportChat ? JSON.stringify(t.reportChat) : null,
    t.doneWhen ?? null,
    t.checkHow ?? null,
    t.evidence ? JSON.stringify(t.evidence) : null,
    t.screenChatId ?? null,
    t.needsReview ? 1 : null,
    t.checks?.length ? JSON.stringify(t.checks) : null,
    t.pace ?? null,
  )
}

export function deleteTaskRow(id: string) {
  run('DELETE FROM task WHERE id = ?', id)
}

// ── 회의 ────────────────────────────────────────────────

export function loadMeetings(limit: number): Meeting[] {
  return all<{ data: string }>('SELECT data FROM meeting ORDER BY created_at DESC LIMIT ?', limit).map((r) => JSON.parse(r.data) as Meeting)
}

export function saveMeeting(m: Meeting) {
  run('INSERT INTO meeting (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', m.id, JSON.stringify(m), m.createdAt)
}

export function deleteMeetingRow(id: string) {
  run('DELETE FROM meeting WHERE id = ?', id)
}

// ── 튜토리얼 ────────────────────────────────────────────

/** 튜토리얼 진행 상태 (앱을 다시 켜도 이어진다) */
export function loadTutorial<T>(): T | null {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'tutorial'")
  return row ? (JSON.parse(row.value) as T) : null
}

export function saveTutorial(v: unknown) {
  run("INSERT INTO setting (key, value) VALUES ('tutorial', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(v))
}

/** 연습 직원이 남긴 기록·단체방 글·사용량을 지운다 (직원 행은 deleteStaff로) */
export function deleteStaffTraces(ids: string[]) {
  for (const id of ids) {
    run('DELETE FROM log WHERE staff_id = ?', id)
    run('DELETE FROM approval_record WHERE staff_id = ?', id)
    run('DELETE FROM chat WHERE sender = ?', id)
    run('DELETE FROM usage WHERE staff_id = ?', id)
  }
}

/** 업무 연습 단체방 글을 지운다 (연습 회사 정리) */
export function deletePracticeChats() {
  run(`DELETE FROM chat WHERE meta LIKE '%"isPractice":true%'`)
}

// ── 예약 업무 ───────────────────────────────────────────

export function loadSchedules(): Schedule[] {
  return all<{ id: string; staff_id: string; label: string; time: string; weekdays: string; instruction: string; enabled: number; last_run_date: string | null; active_from: number | null }>(
    'SELECT * FROM schedule ORDER BY time',
  ).map((r) => ({
    id: r.id,
    staffId: r.staff_id,
    label: r.label,
    time: r.time,
    weekdays: JSON.parse(r.weekdays) as number[],
    instruction: r.instruction,
    enabled: r.enabled === 1,
    lastRunDate: r.last_run_date,
    activeFrom: r.active_from,
  }))
}

export function upsertSchedule(s: Schedule) {
  run(
    `INSERT INTO schedule (id, staff_id, label, time, weekdays, instruction, enabled, last_run_date, active_from) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET staff_id = excluded.staff_id, label = excluded.label, time = excluded.time, weekdays = excluded.weekdays,
       instruction = excluded.instruction, enabled = excluded.enabled, last_run_date = excluded.last_run_date, active_from = excluded.active_from`,
    s.id, s.staffId, s.label, s.time, JSON.stringify(s.weekdays), s.instruction, s.enabled ? 1 : 0, s.lastRunDate, s.activeFrom ?? null,
  )
}

export function deleteScheduleRow(id: string) {
  run('DELETE FROM schedule WHERE id = ?', id)
}

// ── 단체방 ──────────────────────────────────────────────

type ChatRow = { id: number; ts: number; sender: string; text: string; attachments: string | null; approval: string | null; room: string | null; is_report?: number | null; meta?: string | null }

/** chat.meta 칸에 모아 두는 것 */
export type ChatMeta = Pick<ChatMessage, 'replyTo' | 'deliveries' | 'reaction' | 'taskId' | 'scheduled' | 'plan' | 'isPractice' | 'reportKind' | 'reportStep' | 'linkedTask' | 'errorDetail' | 'taskRoute' | 'threadOnly' | 'movedRequestIds' | 'steps' | 'screen'>

function parseChatMeta(raw: string | null | undefined): ChatMeta {
  if (!raw) return {}
  try {
    const v = JSON.parse(raw) as ChatMeta
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

const metaJson = (meta: ChatMeta) => {
  const clean = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)))
  return Object.keys(clean).length ? JSON.stringify(clean) : null
}

const toChatMessage = (r: ChatRow): ChatMessage => ({
  id: r.id,
  ts: r.ts,
  from: r.sender,
  text: r.text,
  attachments: parseAttachments(r.attachments),
  approval: r.approval ? (JSON.parse(r.approval) as ChatApproval) : undefined,
  ...(r.room ? { room: r.room } : {}),
  ...(r.is_report ? { isReport: true } : {}),
  ...parseChatMeta(r.meta),
})

/** room: 팀 대화방(팀 id)·랩 대화방('lab:<랩 id>') — 비우면 전체 방 */
export function insertChat(from: string, text: string, attachments?: Attachment[], approval?: ChatApproval, room?: string, isReport = false, meta: ChatMeta = {}): ChatMessage {
  const ts = Date.now()
  const raw = attachments?.length ? JSON.stringify(attachments) : null
  // 업무가 확실한 직원의 착수·중간 보고는 업무 대화방에만 보인다 (표시를 글에 남겨 두고, 표시 없는 옛 글은 숨기지 않는다)
  if (isReport && isThreadOnlyReport(meta.reportKind, meta.taskId)) meta = { ...meta, threadOnly: true }
  const metaRaw = metaJson(meta)
  const { lastInsertRowid } = run(
    'INSERT INTO chat (ts, sender, text, attachments, approval, room, is_report, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ts,
    from,
    text,
    raw,
    approval ? JSON.stringify(approval) : null,
    room || null,
    isReport ? 1 : null,
    metaRaw,
  )
  return { id: Number(lastInsertRowid), ts, from, text, attachments: attachments?.length ? attachments : undefined, approval, ...(room ? { room } : {}), ...(isReport ? { isReport: true } : {}), ...(metaRaw ? parseChatMeta(metaRaw) : {}) }
}

export function getChat(id: number): ChatMessage | null {
  const row = get<ChatRow>('SELECT * FROM chat WHERE id = ?', id)
  return row ? toChatMessage(row) : null
}

/** 메시지의 meta를 고친다 — 바뀐 메시지 (없으면 null) */
export function updateChatMeta(id: number, change: (meta: ChatMeta) => ChatMeta): ChatMessage | null {
  const row = get<ChatRow>('SELECT * FROM chat WHERE id = ?', id)
  if (!row) return null
  const meta = metaJson(change(parseChatMeta(row.meta)))
  run('UPDATE chat SET meta = ? WHERE id = ?', meta, id)
  return toChatMessage({ ...row, meta })
}

/** 시작 전에 회수한 말을 지운다 — 지운 메시지 (없으면 null) */
export function takeChat(id: number): ChatMessage | null {
  const m = getChat(id)
  if (m) run('DELETE FROM chat WHERE id = ?', id)
  return m
}

/** 메시지 글을 고친다 (중간 글 이어 붙이기) — 바뀐 메시지 (없으면 null) */
export function updateChatText(id: number, text: string): ChatMessage | null {
  const row = get<ChatRow>('SELECT * FROM chat WHERE id = ?', id)
  if (!row) return null
  run('UPDATE chat SET text = ? WHERE id = ?', text, id)
  return toChatMessage({ ...row, text })
}

/** 일반 메시지를 보고로 바꾼다 (마지막 중간 글 = 최종 보고) — 바뀐 메시지 (없으면 null) */
export function markChatReport(id: number, meta: ChatMeta = {}): ChatMessage | null {
  const row = get<ChatRow>('SELECT * FROM chat WHERE id = ?', id)
  if (!row) return null
  const merged = { ...parseChatMeta(row.meta), ...meta }
  // 보고로 바뀌면 종류에 따라 숨김 표시를 다시 정한다 (중간 글이 완료 보고·답이 되면 단체방에도 보인다)
  const metaRaw = metaJson({ ...merged, threadOnly: isThreadOnlyReport(merged.reportKind, merged.taskId) || meta.threadOnly === true ? true : undefined })
  run('UPDATE chat SET is_report = 1, meta = ? WHERE id = ?', metaRaw, id)
  return toChatMessage({ ...row, is_report: 1, meta: metaRaw })
}

/** 이 카드에 이어진 그 종류의 보고 수 (sender: 그 사람이 올린 것만) — 그 사람의 착수 보고가 이미 있나·몇 번째 중간 보고인가 */
export function countChatReports(taskId: string, kind: ReportKind, sender?: string): number {
  return (
    get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM chat WHERE is_report = 1 AND meta LIKE ? AND json_extract(meta, '$.taskId') = ? AND json_extract(meta, '$.reportKind') = ? AND (? IS NULL OR sender = ?)",
      `%${taskId}%`,
      taskId,
      kind,
      sender ?? null,
      sender ?? null,
    )?.n ?? 0
  )
}

const REPORT_FIND_MAX = 50

/** 이 카드에 이어진 보고 말풍선 (최근 것부터) — 보고 말풍선 찾기(taskReportLink) */
export function taskReportChats(taskId: string): ChatMessage[] {
  return all<ChatRow>("SELECT * FROM chat WHERE is_report = 1 AND meta LIKE ? AND json_extract(meta, '$.taskId') = ? ORDER BY id DESC LIMIT ?", `%${taskId}%`, taskId, REPORT_FIND_MAX).map(toChatMessage)
}

/** 그 직원이 from~to 사이에 올린 보고 말풍선 — 카드가 적히지 않은 옛 보고를 시각으로 찾을 때 */
export function reportChatsBetween(sender: string, from: number, to: number): ChatMessage[] {
  return all<ChatRow>('SELECT * FROM chat WHERE is_report = 1 AND sender = ? AND ts BETWEEN ? AND ? ORDER BY id DESC LIMIT ?', sender, from, to, REPORT_FIND_MAX).map(toChatMessage)
}

/** 방의 마지막 메시지 id ('' = 전체 방) */
export function lastChatId(room: string): number | undefined {
  return get<{ id: number }>("SELECT id FROM chat WHERE COALESCE(room, '') = ? ORDER BY id DESC LIMIT 1", room)?.id
}

const CHAT_SEARCH_MAX = 100

/** 예전 버전이 전체 방에 쌓아 둔 앱 안내는 지우지 않고 읽을 때만 뺀다 (chatNotice.ts). 사람이 쓴 말에는 meta(전달 상태)가 있다 */
const SHOWN_SQL = `NOT (sender = 'me' AND COALESCE(room, '') = '' AND attachments IS NULL AND meta IS NULL AND substr(text, 1, 1) IN (${OLD_NOTICE_MARKS.map((c) => `'${c}'`).join(', ')}) AND is_old_notice(text))`

/** 대화 찾기: 글에 query가 들어간 메시지를 최근 것부터. room이 undefined면 모든 방, null이면 전체 방 (앱 안내 글은 뺀다) */
export function searchChat(query: string, room: string | null | undefined, officeSender: string): ChatMessage[] {
  const q = query.trim()
  if (!q) return []
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
  const roomSql = room === undefined ? '' : !room ? " AND COALESCE(room, '') = ''" : ' AND room = ?'
  const params: (string | number)[] = [like, officeSender, ...(room ? [room] : []), CHAT_SEARCH_MAX]
  return all<ChatRow>(`SELECT * FROM chat WHERE text LIKE ? ESCAPE '\\' AND sender != ?${roomSql} AND ${SHOWN_SQL} ORDER BY id DESC LIMIT ?`, ...params).map(toChatMessage)
}

/** 한 메시지와 같은 방의 앞뒤 대화 (오래된 검색 결과로 갈 때 화면에 붙인다) */
export function chatAround(id: number, span = 30): ChatMessage[] {
  const row = get<ChatRow>('SELECT * FROM chat WHERE id = ?', id)
  if (!row) return []
  const room = row.room || ''
  const before = all<ChatRow>(`SELECT * FROM chat WHERE COALESCE(room, '') = ? AND ${SHOWN_SQL} AND id < ? ORDER BY id DESC LIMIT ?`, room, id, span)
  const after = all<ChatRow>(`SELECT * FROM chat WHERE COALESCE(room, '') = ? AND ${SHOWN_SQL} AND id > ? ORDER BY id LIMIT ?`, room, id, span)
  return [...before.reverse(), row, ...after].map(toChatMessage)
}

/** 방 하나의 대화를 최근부터 limit개 (beforeId가 있으면 그보다 앞선 것만) + 방 전체 글 수. 돌려줄 때는 id 오름차순. room '' = 전체 방 */
export function chatPage(room: string, limit: number, beforeId?: number): { messages: ChatMessage[]; hasMore: boolean; total: number } {
  const rows =
    beforeId === undefined
      ? all<ChatRow>(`SELECT * FROM chat WHERE COALESCE(room, '') = ? AND ${SHOWN_SQL} ORDER BY id DESC LIMIT ?`, room, limit + 1)
      : all<ChatRow>(`SELECT * FROM chat WHERE COALESCE(room, '') = ? AND ${SHOWN_SQL} AND id < ? ORDER BY id DESC LIMIT ?`, room, beforeId, limit + 1)
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM chat WHERE COALESCE(room, '') = ? AND ${SHOWN_SQL}`, room)?.n ?? 0
  return { messages: rows.slice(0, limit).reverse().map(toChatMessage), hasMore: rows.length > limit, total }
}

const CHAT_FILES = "json_each(CASE WHEN json_valid(chat.attachments) THEN chat.attachments ELSE '[]' END) f"
/** 첨부 하나(f)의 종류 — shared/roomMedia isMediaOf와 같은 규칙 */
const MEDIA_SQL: Record<RoomMediaKind, string> = {
  photos: "json_extract(f.value, '$.artifact') IS NULL AND json_extract(f.value, '$.mime') LIKE 'image/%'",
  results: "json_extract(f.value, '$.artifact') IS NOT NULL",
}

/** 방 하나에서 사진(또는 결과물)이 붙은 글만 최근부터 limit개 — 대화방 '사진·결과물' 모음 */
export function roomMediaPage(room: string, kind: RoomMediaKind, limit: number, beforeId?: number): ChatPage {
  const inRoom = "COALESCE(room, '') = ? AND attachments IS NOT NULL"
  const rows = all<ChatRow>(
    `SELECT * FROM chat WHERE ${inRoom} AND id < ? AND EXISTS (SELECT 1 FROM ${CHAT_FILES} WHERE ${MEDIA_SQL[kind]}) ORDER BY id DESC LIMIT ?`,
    room,
    beforeId ?? Number.MAX_SAFE_INTEGER,
    limit + 1,
  )
  const n = get<{ msgs: number; files: number }>(`SELECT COUNT(DISTINCT chat.id) msgs, COUNT(*) files FROM chat, ${CHAT_FILES} WHERE ${inRoom} AND ${MEDIA_SQL[kind]}`, room)
  return { messages: rows.slice(0, limit).reverse().map(toChatMessage), hasMore: rows.length > limit, total: n?.msgs ?? 0, media: { total: n?.files ?? 0, lastId: lastChatId(room) ?? 0 } }
}

/** 방 하나의 대화 전체 (파일로 저장하기) — 오래된 것부터 */
export function roomChatAll(room: string): ChatMessage[] {
  return all<ChatRow>("SELECT * FROM chat WHERE COALESCE(room, '') = ? ORDER BY id", room).map(toChatMessage)
}

// ── 대화방 예약 보내기·반복 지시 ──────────────────────────

export function loadChatReservations(): ChatReservation[] {
  return all<{ data: string }>('SELECT data FROM chat_reservation ORDER BY created_at').flatMap((r) => {
    try {
      return [JSON.parse(r.data) as ChatReservation]
    } catch {
      return []
    }
  })
}

export function upsertChatReservation(r: ChatReservation) {
  run('INSERT INTO chat_reservation (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', r.id, JSON.stringify(r), r.createdAt)
}

export function deleteChatReservation(id: string) {
  run('DELETE FROM chat_reservation WHERE id = ?', id)
}

/** 결재 처리 결과를 그 결재의 단체방 메시지에 남긴다 — 바뀐 메시지(없거나 이미 결과가 있으면 null) */
export function settleChatApproval(approval: ChatApproval): ChatMessage | null {
  const row = all<ChatRow>("SELECT * FROM chat WHERE json_extract(approval, '$.id') = ? AND json_extract(approval, '$.result') IS NULL ORDER BY id DESC LIMIT 1", approval.id)[0]
  if (!row) return null
  run('UPDATE chat SET approval = ? WHERE id = ?', JSON.stringify(approval), row.id)
  return toChatMessage({ ...row, approval: JSON.stringify(approval) })
}

/** threadChats가 한 번에 읽는 후보 수의 아래값 — 작은 쪽을 청해도 잘게 여러 번 읽지 않게 */
const THREAD_BATCH_MIN = 100

/**
 * 업무 대화방: 이 업무들(맨 위 + 하위)에 이어진 글을 최근부터 limit개 (방별 300개 한도와 무관).
 * 메타에 업무 id가 든 글을 후보로 잡고 match로 정확히 걸러 낸다. 후보에는 다른 업무 글이 섞이므로, 통과한 글이 limit+1개(더 있는지 알 만큼)가 될 때까지만 나눠 읽는다
 */
export function threadChats(taskIds: readonly string[], match: (m: ChatMessage) => boolean, limit: number, beforeId?: number): { messages: ChatMessage[]; hasMore: boolean } {
  if (!taskIds.length) return { messages: [], hasMore: false }
  const likes = taskIds.map(() => 'meta LIKE ?').join(' OR ')
  const args = taskIds.map((id) => `%"taskId":"${id.replace(/[%_"\\]/g, '')}"%`)
  const batch = Math.max(limit + 1, THREAD_BATCH_MIN)
  const found: ChatMessage[] = []
  let cursor = beforeId ?? Number.MAX_SAFE_INTEGER
  while (found.length <= limit) {
    const rows = all<ChatRow>(`SELECT * FROM chat WHERE id < ? AND meta IS NOT NULL AND (${likes}) ORDER BY id DESC LIMIT ?`, cursor, ...args, batch)
    found.push(...rows.map(toChatMessage).filter(match))
    if (rows.length < batch) break
    cursor = rows[rows.length - 1].id
  }
  return { messages: found.slice(0, limit).reverse(), hasMore: found.length > limit }
}

/** 업무 대화방에만 보이는 글 중 이 id 뒤의 것 (업무별 안 읽은 수) */
export function threadOnlyChatsAfter(sinceId: number): ChatMessage[] {
  return all<ChatRow>(`SELECT * FROM chat WHERE id > ? AND meta LIKE '%"threadOnly":true%' ORDER BY id`, Math.max(0, Math.floor(sinceId))).map(toChatMessage).filter((m) => m.threadOnly)
}

/** 옛 요청 id가 붙었던 말 (요청이 옮겨져 id가 바뀐 뒤에도 리더가 그 id로 찾는다) */
export function chatByMovedRequest(requestId: string): ChatMessage | null {
  const safe = requestId.replace(/[%_"\\]/g, '')
  const row = get<ChatRow>('SELECT * FROM chat WHERE meta LIKE ? ORDER BY id DESC LIMIT 1', `%"movedRequestIds":%"${safe}"%`)
  const m = row ? toChatMessage(row) : null
  return m?.movedRequestIds?.includes(requestId) ? m : null
}

/** 그 방에서 beforeId보다 앞선 최근 글 (최신 먼저) — 직원에게 함께 넘기는 앞 글용 */
export function roomChatBefore(room: string | undefined, beforeId: number, limit: number): ChatMessage[] {
  return all<ChatRow>(`SELECT * FROM chat WHERE id < ? AND COALESCE(room, '') = ? AND ${SHOWN_SQL} ORDER BY id DESC LIMIT ?`, beforeId, room ?? '', limit).map(toChatMessage)
}

/** 대표가 그 직원에게 방에서 보낸 최근 말 (최신 먼저) — 새 대화로 넘길 때 인수인계용 */
export function ownerChatsTo(staffId: string, limit: number): ChatMessage[] {
  return all<ChatRow>("SELECT * FROM chat WHERE sender = 'me' AND meta LIKE ? ORDER BY id DESC LIMIT ?", `%"staffId":"${staffId.replace(/[%_"\\]/g, '')}"%`, limit).map(toChatMessage)
}

/** 방마다 최근 limit개씩 (전체 방 + 팀·랩 방들) — 바쁜 팀 방이 전체 방 기록을 밀어내지 않게 */
export function recentChat(limit: number): ChatMessage[] {
  return all<ChatRow>(
    `SELECT * FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY COALESCE(room, '') ORDER BY id DESC) AS rn FROM chat WHERE ${SHOWN_SQL}) WHERE rn <= ? ORDER BY id`,
    limit,
  ).map(toChatMessage)
}

// ── 비서 대화 ───────────────────────────────────────────

interface SecretaryRow {
  id: number
  ts: number
  role: SecretaryMessage['role']
  text: string
  card: string | null
  target: string | null
  tokens: number | null
  is_error: number | null
  approval_ids: string | null
  is_brief: number | null
  resume: string | null
  attachments?: string | null
  extra?: string | null
}

/** 이어 하기 정보가 깨졌으면 버튼만 빼고 대화는 그대로 읽는다 (한리뷰) */
const resumeOf = (raw: string | null) => {
  const resume = raw ? parseResume(raw) : undefined
  return resume ? { resume } : {}
}

/** 붙인 파일 기록이 깨졌으면 파일만 빼고 대화는 그대로 읽는다 */
const secretaryAttachmentsOf = (raw: string | null | undefined): { attachments?: Attachment[] } => {
  try {
    const list = raw ? (JSON.parse(raw) as unknown) : null
    return Array.isArray(list) && list.length ? { attachments: list as Attachment[] } : {}
  } catch {
    return {}
  }
}

const toSecretaryMessage = (r: SecretaryRow): SecretaryMessage & { target?: unknown } => ({
  id: r.id,
  ts: r.ts,
  role: r.role,
  text: r.text,
  ...(r.card ? { card: JSON.parse(r.card) as SecretaryCard } : {}),
  ...(r.target ? { target: JSON.parse(r.target) as unknown } : {}),
  ...(r.tokens ? { tokens: r.tokens } : {}),
  ...(r.is_error ? { isError: true } : {}),
  ...(r.approval_ids ? { approvalIds: JSON.parse(r.approval_ids) as string[] } : {}),
  ...(r.is_brief ? { isBrief: true } : {}),
  ...resumeOf(r.resume),
  ...secretaryAttachmentsOf(r.attachments),
  ...parseExtra(r.extra),
})

export function insertSecretaryMessage(m: Omit<SecretaryMessage, 'id'>, target?: unknown): SecretaryMessage {
  const { lastInsertRowid } = run(
    'INSERT INTO secretary_message (ts, role, text, card, target, tokens, is_error, approval_ids, is_brief, resume, attachments, extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    m.ts, m.role, m.text, m.card ? JSON.stringify(m.card) : null, target ? JSON.stringify(target) : null, m.tokens ?? null, m.isError ? 1 : null, m.approvalIds?.length ? JSON.stringify(m.approvalIds) : null, m.isBrief ? 1 : null, m.resume ? JSON.stringify(m.resume) : null, m.attachments?.length ? JSON.stringify(m.attachments) : null, extraJson(m),
  )
  return { ...m, id: Number(lastInsertRowid) }
}

export function updateSecretaryMessage(m: SecretaryMessage) {
  run('UPDATE secretary_message SET text = ?, card = ?, tokens = ?, is_error = ?, resume = ?, attachments = ?, extra = ? WHERE id = ?', m.text, m.card ? JSON.stringify(m.card) : null, m.tokens ?? null, m.isError ? 1 : null, m.resume ? JSON.stringify(m.resume) : null, m.attachments?.length ? JSON.stringify(m.attachments) : null, extraJson(m), m.id)
}

/** 차례를 기다리던 질문을 빼거나 합쳐 사라진 말풍선 */
export function deleteSecretaryMessage(id: number) {
  run('DELETE FROM secretary_message WHERE id = ?', id)
}

/** 보관 기간 안의 대화 (오래된 것은 지운다) */
export function loadSecretaryMessages(keepSince: number, limit: number) {
  run('DELETE FROM secretary_message WHERE ts < ?', keepSince)
  return all<SecretaryRow>('SELECT * FROM secretary_message ORDER BY id DESC LIMIT ?', limit).reverse().map(toSecretaryMessage)
}

/** 8개 밖으로 밀려난 오래된 대화의 요약 (없으면 null) — 대화와 같은 보관 기간을 쓴다 */
/**
 * 처리가 끝난 비서 카드가 달린 메시지 — 최근부터 limit개, beforeId보다 앞선 것만 + 전체 수. since보다 오래된 메시지는 뺀다.
 * 끝난 것 = 완료·실패·취소·만료·대체, 그리고 staleBefore보다 먼저 만든 대기·실행·다시 비교 카드(앱이 꺼지거나 시간이 지나 저장만 안 바뀐 것 — 상태는 부르는 쪽이 고친다)
 */
export function secretaryCardsPage(opts: { since: number; staleBefore: number; limit: number; beforeId?: number }): { messages: SecretaryMessage[]; hasMore: boolean; total: number } {
  const ended = "card IS NOT NULL AND ts >= ? AND (json_extract(card, '$.status') NOT IN ('pending', 'running', 'stale') OR json_extract(card, '$.createdAt') < ?)"
  const rows =
    opts.beforeId === undefined
      ? all<SecretaryRow>(`SELECT * FROM secretary_message WHERE ${ended} ORDER BY id DESC LIMIT ?`, opts.since, opts.staleBefore, opts.limit + 1)
      : all<SecretaryRow>(`SELECT * FROM secretary_message WHERE ${ended} AND id < ? ORDER BY id DESC LIMIT ?`, opts.since, opts.staleBefore, opts.beforeId, opts.limit + 1)
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM secretary_message WHERE ${ended}`, opts.since, opts.staleBefore)?.n ?? 0
  const messages = rows.slice(0, opts.limit).map((r) => {
    const { target: _t, ...m } = toSecretaryMessage(r)
    return m
  })
  return { messages, hasMore: rows.length > opts.limit, total }
}

export function secretarySummary(): { text: string; upTo: number; coveredTs: number } | null {
  const raw = get<{ value: string }>("SELECT value FROM setting WHERE key = 'secretaryContextSummary'")?.value
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as { text?: unknown; upTo?: unknown; coveredTs?: unknown }
    return typeof v.text === 'string' && typeof v.upTo === 'number' && typeof v.coveredTs === 'number' ? { text: v.text, upTo: v.upTo, coveredTs: v.coveredTs } : null
  } catch {
    return null
  }
}

export function saveSecretarySummary(s: { text: string; upTo: number; coveredTs: number } | null) {
  run("INSERT INTO setting (key, value) VALUES ('secretaryContextSummary', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", s ? JSON.stringify(s) : '')
}

/** 비서를 마지막으로 연 시각 (ms, 없으면 null) — 매일 요약이 "그동안"의 시작점으로 쓴다 */
export function secretarySeenAt(): number | null {
  const v = Number(get<{ value: string }>("SELECT value FROM setting WHERE key = 'secretaryBriefSeenAt'")?.value)
  return Number.isFinite(v) && v > 0 ? v : null
}

export function saveSecretarySeenAt(ts: number) {
  run("INSERT INTO setting (key, value) VALUES ('secretaryBriefSeenAt', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(ts))
}

/** 예시 칸 제안: AI가 다듬은 글과 마지막으로 부른 날 (main/secretarySuggest.ts) */
export function secretarySuggest(): SuggestStore | null {
  const raw = get<{ value: string }>("SELECT value FROM setting WHERE key = 'secretarySuggest'")?.value
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<SuggestStore>
    return typeof v.day === 'string' && typeof v.lang === 'string' && Array.isArray(v.seen) && v.lines && typeof v.lines === 'object' ? (v as SuggestStore) : null
  } catch {
    return null
  }
}

export function saveSecretarySuggest(s: SuggestStore) {
  run("INSERT INTO setting (key, value) VALUES ('secretarySuggest', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(s))
}

/** 직원 대화·비서 챙기기 기록 (main/officeLife.ts). 없거나 깨졌으면 null — 모양은 그쪽이 다시 본다 */
export function officeLife(): unknown {
  const raw = get<{ value: string }>("SELECT value FROM setting WHERE key = 'officeLife'")?.value
  try {
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

export function saveOfficeLife(s: unknown) {
  run("INSERT INTO setting (key, value) VALUES ('officeLife', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(s))
}

export function clearSecretaryMessages() {
  run('DELETE FROM secretary_message')
}

// ── 설정 ────────────────────────────────────────────────

export function loadSettings(): Settings {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'settings'")
  return withSettingsDefaults(row ? (JSON.parse(row.value) as Partial<Settings>) : {})
}

export function saveSettings(s: Settings) {
  run("INSERT INTO setting (key, value) VALUES ('settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(s))
}

/** 번역 캐시 (키: 원문 해시 + 언어) — /명령 설명처럼 같은 글을 다시 번역하지 않게 */
export function loadTranslation(key: string): string | null {
  return get<{ text: string }>('SELECT text FROM translation WHERE key = ?', key)?.text ?? null
}

export function saveTranslation(key: string, text: string) {
  run('INSERT INTO translation (key, text) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET text = excluded.text', key, text)
}

/** 장비 탭에서 직접 추가한 연결 도구(MCP) — JSON 배열 그대로 (검사·복원은 shared/customMcp) */
export function loadCustomMcpRaw(): string | null {
  return get<{ value: string }>("SELECT value FROM setting WHERE key = 'customMcp'")?.value || null
}

export function saveCustomMcpRaw(json: string) {
  run("INSERT INTO setting (key, value) VALUES ('customMcp', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", json)
}

/** 외부 서비스 연결의 비밀 아닌 부가 정보(쓸 직원 범위·보내기 전 확인·최근 점검) — JSON 그대로 (접속 키는 customMcp 쪽에 암호화돼 있다, main/serviceConnect) */
export function loadServiceMeta(): string | null {
  return get<{ value: string }>("SELECT value FROM setting WHERE key = 'serviceConnect'")?.value || null
}

export function saveServiceMeta(json: string) {
  run("INSERT INTO setting (key, value) VALUES ('serviceConnect', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", json)
}

/** 풀 수 없게 된 암호화 목록의 원본 백업 — 보관함이 복구되면 되살릴 수 있게 덮어쓰기 전에 한 번 둔다 (이미 있으면 덮지 않는다) */
export function loadCustomMcpBackup(): string | null {
  return get<{ value: string }>("SELECT value FROM setting WHERE key = 'customMcp.undecryptable'")?.value || null
}

export function saveCustomMcpBackup(raw: string) {
  run("INSERT INTO setting (key, value) VALUES ('customMcp.undecryptable', ?) ON CONFLICT(key) DO NOTHING", raw)
}

/** 업데이트 알림에서 [나중에]로 건너뛴 버전 (없으면 null) */
export function loadSkippedUpdate(): string | null {
  return get<{ value: string }>("SELECT value FROM setting WHERE key = 'skippedUpdate'")?.value || null
}

export function saveSkippedUpdate(version: string) {
  run("INSERT INTO setting (key, value) VALUES ('skippedUpdate', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", version)
}

/** 이번 기간에 이미 보낸 예산 알림 키 */
export function loadBudgetAlerts(): string[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'budgetAlerts'")
  return row ? (JSON.parse(row.value) as string[]) : []
}

export function saveBudgetAlerts(keys: string[]) {
  run("INSERT INTO setting (key, value) VALUES ('budgetAlerts', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(keys))
}

/** 대표에게 알린 앱 안내의 최근 기록 (사용량·한도 보류/재개·완전 자율 마침) — 휴대폰을 나중에 열어도 보이게 */
export function loadOfficeNotices(): OfficeNotice[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'officeNotices'")
  try {
    return row ? readOfficeNotices(JSON.parse(row.value)) : []
  } catch {
    return []
  }
}

export function saveOfficeNotices(list: readonly OfficeNotice[]) {
  run("INSERT INTO setting (key, value) VALUES ('officeNotices', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(list))
}

/** 자동결재 상태 (기간 설정·이번에 대신 처리한 수·처리 목록) — 앱을 다시 켜도 이어서 세고 끝날 때 요약한다 */
export interface StoredAutoApprove {
  config: AutoApproveConfig
  counts: AutoApproveState['counts']
  /** 이번 기간에 시간대 안에 있었는지 (끝난 순간을 알아채 요약을 보낸다) */
  wasActive: boolean
  log: AutoHandled[]
}

export function loadAutoApprove(): Partial<StoredAutoApprove> {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'autoApprove'")
  return row ? (JSON.parse(row.value) as Partial<StoredAutoApprove>) : {}
}

export function saveAutoApprove(v: StoredAutoApprove) {
  run("INSERT INTO setting (key, value) VALUES ('autoApprove', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(v))
}

/** 대표가 승인한 프로젝트 쌍 (프로젝트 간 협업 첫 요청·단체방 — shared/collabPairs.ts) */
export function loadCollabPairs(): unknown {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'collabPairs'")
  try {
    return row ? JSON.parse(row.value) : []
  } catch {
    return []
  }
}

export function saveCollabPairs(list: readonly unknown[]) {
  run("INSERT INTO setting (key, value) VALUES ('collabPairs', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(list))
}

/** 결재함에 올라와 아직 닫히지 않은 결재·질문 (앱을 껐다 켜도 이어 가려고 저장) */
export function loadPendingApprovals(): PendingApproval[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'pendingApprovals'")
  try {
    const v = row ? JSON.parse(row.value) : []
    return Array.isArray(v) ? (v as PendingApproval[]) : []
  } catch {
    return []
  }
}

export function savePendingApprovals(list: readonly PendingApproval[]) {
  run("INSERT INTO setting (key, value) VALUES ('pendingApprovals', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(list))
}

/** "앞으로 항상 승인" 규칙 */
export function loadApprovalRules(): ApprovalRule[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'approvalRules'")
  return row ? (JSON.parse(row.value) as ApprovalRule[]) : []
}

export function saveApprovalRules(rules: ApprovalRule[]) {
  run("INSERT INTO setting (key, value) VALUES ('approvalRules', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(rules))
}

/** 회사 지식 창고 (최근에 고친 순) */
export function loadKnowledge(): KnowledgeEntry[] {
  return all<{ data: string }>('SELECT data FROM knowledge ORDER BY updated_at DESC').map((r) => JSON.parse(r.data) as KnowledgeEntry)
}

export function saveKnowledgeRow(e: KnowledgeEntry) {
  run('INSERT INTO knowledge (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at', e.id, JSON.stringify(e), e.updatedAt)
}

export function deleteKnowledgeRow(id: string) {
  run('DELETE FROM knowledge WHERE id = ?', id)
}

// ── 메모(노트) — docs/specs/memo.md 9-2 ──────────────────

interface MemoNoteRow {
  id: string
  title: string
  lines: string
  version: number
  created_at: number
  updated_at: number
  deleted_at: number | null
}

interface MemoLinkRow {
  id: string
  note_id: string
  task_id: string
  line_ids: string
  bundle: number
  sent_text: string
  base_lines: string
  sent_at: number
  end_kind: string
  quit_at: number | null
  edit_sent_at: number | null
}

const memoNoteOf = (r: MemoNoteRow): MemoNote => ({
  id: r.id,
  title: r.title,
  lines: sanitizeMemoLines(parseJson<unknown>(r.lines)) ?? [],
  version: r.version,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at ?? null,
})

const memoLinkOf = (r: MemoLinkRow): MemoLink => ({
  id: r.id,
  noteId: r.note_id,
  taskId: r.task_id,
  lineIds: parseList(r.line_ids),
  bundle: Boolean(r.bundle),
  sentText: r.sent_text,
  baseLines: (parseJson<MemoSentLine[]>(r.base_lines) ?? []).filter((b) => b && typeof b.id === 'string' && typeof b.text === 'string'),
  sentAt: r.sent_at,
  end: r.end_kind === 'cleaned' || r.end_kind === 'cancelled' || r.end_kind === 'unmarked' ? r.end_kind : 'none',
  quitAt: r.quit_at ?? null,
  editSentAt: r.edit_sent_at ?? null,
})

export function loadMemoNotes(): MemoNote[] {
  return all<MemoNoteRow>('SELECT * FROM memo_note ORDER BY updated_at DESC').map(memoNoteOf)
}

export function loadMemoNote(id: string): MemoNote | undefined {
  const r = get<MemoNoteRow>('SELECT * FROM memo_note WHERE id = ?', id)
  return r ? memoNoteOf(r) : undefined
}

export function saveMemoNoteRow(n: MemoNote) {
  run(
    `INSERT INTO memo_note (id, title, lines, version, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, lines = excluded.lines, version = excluded.version, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
    n.id,
    n.title,
    JSON.stringify(n.lines),
    n.version,
    n.createdAt,
    n.updatedAt,
    n.deletedAt,
  )
}

/** 노트와 그 시킨 기록을 함께 지운다 */
export function deleteMemoNoteRow(id: string) {
  run('DELETE FROM memo_link WHERE note_id = ?', id)
  run('DELETE FROM memo_note WHERE id = ?', id)
}

export function loadMemoLinks(): MemoLink[] {
  return all<MemoLinkRow>('SELECT * FROM memo_link ORDER BY sent_at').map(memoLinkOf)
}

export function loadMemoLinksOfNote(noteId: string): MemoLink[] {
  return all<MemoLinkRow>('SELECT * FROM memo_link WHERE note_id = ? ORDER BY sent_at', noteId).map(memoLinkOf)
}

export function loadMemoLinksOfTask(taskId: string): MemoLink[] {
  return all<MemoLinkRow>('SELECT * FROM memo_link WHERE task_id = ? ORDER BY sent_at', taskId).map(memoLinkOf)
}

export function loadMemoLink(id: string): MemoLink | undefined {
  const r = get<MemoLinkRow>('SELECT * FROM memo_link WHERE id = ?', id)
  return r ? memoLinkOf(r) : undefined
}

export function saveMemoLinkRow(l: MemoLink) {
  run(
    `INSERT INTO memo_link (id, note_id, task_id, line_ids, bundle, sent_text, base_lines, sent_at, end_kind, quit_at, edit_sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET task_id = excluded.task_id, line_ids = excluded.line_ids, base_lines = excluded.base_lines, end_kind = excluded.end_kind, quit_at = excluded.quit_at, edit_sent_at = excluded.edit_sent_at`,
    l.id,
    l.noteId,
    l.taskId,
    JSON.stringify(l.lineIds),
    l.bundle ? 1 : 0,
    l.sentText,
    JSON.stringify(l.baseLines),
    l.sentAt,
    l.end,
    l.quitAt,
    l.editSentAt,
  )
}

export function deleteMemoLinkRow(id: string) {
  run('DELETE FROM memo_link WHERE id = ?', id)
}

/** 합쳐져 사라지는 업무의 시킨 기록을 남는 업무로 옮긴다 */
export function moveMemoLinksToTask(fromTaskId: string, toTaskId: string) {
  run('UPDATE memo_link SET task_id = ? WHERE task_id = ?', toTaskId, fromTaskId)
}

// ── 결과물 갤러리·데모데이 ──────────────────────────────

export function loadGallery(): GalleryEntry[] {
  return all<{ data: string }>('SELECT data FROM gallery ORDER BY finished_at DESC').map((r) => JSON.parse(r.data) as GalleryEntry)
}

export function saveGalleryRow(e: GalleryEntry) {
  run('INSERT INTO gallery (id, data, finished_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, finished_at = excluded.finished_at', e.id, JSON.stringify(e), e.finishedAt)
}

export function deleteGalleryRow(id: string) {
  run('DELETE FROM gallery WHERE id = ?', id)
}

/** 마지막으로 데모데이를 연 날짜·시각 (같은 날 두 번 열지 않고, 다음 데모데이는 그 뒤에 끝낸 업무만 보여 준다) */
export function loadDemoDayLast(): { date: string; at: number } | null {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'demoDayLast'")
  return row ? (JSON.parse(row.value) as { date: string; at: number }) : null
}

export function saveDemoDayLast(v: { date: string; at: number }) {
  run("INSERT INTO setting (key, value) VALUES ('demoDayLast', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(v))
}

/** 직원별 데모데이 칭찬 배지 (박수·MVP 누적) */
export function loadPraise(): Record<string, Praise> {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'praise'")
  return row ? (JSON.parse(row.value) as Record<string, Praise>) : {}
}

export function savePraise(v: Record<string, Praise>) {
  run("INSERT INTO setting (key, value) VALUES ('praise', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(v))
}

/** 직원별 안 읽은 보고 개수 (앱을 다시 켜도 배지가 남게) */
export function loadUnreadReports(): UnreadReports {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'unreadReports'")
  return row ? (JSON.parse(row.value) as UnreadReports) : {}
}

export function saveUnreadReports(v: UnreadReports) {
  run("INSERT INTO setting (key, value) VALUES ('unreadReports', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(v))
}

/** 원격 접속 설정 (토큰 해시·폐기 목록 포함 — Settings와 따로 둬서 화면으로 가지 않는다) */
export function loadRemoteConfig(): Partial<RemoteConfig> {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'remote'")
  return row ? (JSON.parse(row.value) as Partial<RemoteConfig>) : {}
}

export function saveRemoteConfig(c: RemoteConfig) {
  run("INSERT INTO setting (key, value) VALUES ('remote', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(c))
}

/** Claude 플랜 사용률 — 앱을 다시 켜도 마지막 값을 보여 준다 */
export function loadPlanUsage(): PlanUsage[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'planUsage'")
  return row ? (JSON.parse(row.value) as PlanUsage[]) : []
}

export function savePlanUsage(list: PlanUsage[]) {
  run("INSERT INTO setting (key, value) VALUES ('planUsage', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(list))
}

// ── 회사 자금·상점 ────────────────────────────────────

/** 보너스·보상·구매를 적는다. key가 같으면 한 번만 (레벨업 보상·업무 보너스 중복 방지) */
export function addLedger(amount: number, kind: LedgerKind, label: string, key: string | null = null) {
  run('INSERT OR IGNORE INTO ledger (ts, amount, kind, label, key) VALUES (?, ?, ?, ?, ?)', Date.now(), Math.round(amount), kind, label, key)
}

export function ledgerSum() {
  return get<{ s: number }>('SELECT COALESCE(SUM(amount), 0) s FROM ledger')!.s
}

export function ledgerEntries(limit: number): LedgerEntry[] {
  return all<LedgerEntry>('SELECT id, ts, amount, kind, label FROM ledger ORDER BY ts DESC LIMIT ?', limit)
}

/** 고용 직원이 지금까지 쓴 토큰 (수당 계산용) */
export function tokenTotal() {
  return get<{ t: number }>('SELECT COALESCE(SUM(tokens_in + tokens_out), 0) t FROM usage WHERE quick IS NULL')!.t
}

/** 날짜별 토큰 사용량 (장부에 하루치 수당으로 묶어 보여 준다) */
export function tokensByDay(limit: number) {
  return all<{ day: string; t: number; ts: number }>(
    "SELECT date(ts / 1000, 'unixepoch', 'localtime') day, SUM(tokens_in + tokens_out) t, MAX(ts) ts FROM usage WHERE quick IS NULL GROUP BY day ORDER BY day DESC LIMIT ?",
    limit,
  )
}

// ── 미션·업적용 집계 ──

// 빠른 대화 임시 직원의 기록은 미션·업적에 넣지 않는다
const NOT_QUICK_LOG = 'staff_id NOT IN (SELECT id FROM staff WHERE is_quick = 1)'

export function countLogs(type: string, since: number) {
  return get<{ n: number }>(`SELECT COUNT(*) n FROM log WHERE type = ? AND ts >= ? AND ${NOT_QUICK_LOG}`, type, since)!.n
}

/** 지시를 보낸 날짜들 ('YYYY-MM-DD', 이 PC 시간대) — 연속 출근 업적용. 따로 출근 기록을 남기지 않고 기존 지시 기록에서 뽑는다 */
export function instructionDays(): string[] {
  return all<{ d: string }>(`SELECT DISTINCT strftime('%Y-%m-%d', ts / 1000, 'unixepoch', 'localtime') d FROM log WHERE type = 'instruction' AND ${NOT_QUICK_LOG}`).map((r) => r.d)
}

/** 22시~다음 날 6시(이 PC 시간대)에 보낸 지시 수 — 야근 업적용 */
export function countNightInstructions(): number {
  return get<{ n: number }>(`SELECT COUNT(*) n FROM log WHERE type = 'instruction' AND ${NOT_QUICK_LOG} AND (CAST(strftime('%H', ts / 1000, 'unixepoch', 'localtime') AS INTEGER) >= 22 OR CAST(strftime('%H', ts / 1000, 'unixepoch', 'localtime') AS INTEGER) < 6)`)!.n
}

/** 고른 칭호 id 하나만 저장한다 (없으면 null) */
export function loadTitleId(): string | null {
  return get<{ value: string }>("SELECT value FROM setting WHERE key = 'titleId'")?.value || null
}

export function saveTitleId(id: string | null) {
  run("INSERT INTO setting (key, value) VALUES ('titleId', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", id ?? '')
}

export function countMeetings(since: number) {
  return get<{ n: number }>('SELECT COUNT(*) n FROM meeting WHERE created_at >= ?', since)!.n
}

/** 장부 키 접두어로 센다 (task: 업무 완료, mission: 미션 …) */
export function countLedgerKeys(prefix: string, since: number) {
  return get<{ n: number }>('SELECT COUNT(*) n FROM ledger WHERE key LIKE ? AND ts >= ?', `${prefix}%`, since)!.n
}

export function countLedgerKind(kind: LedgerKind, since: number, exceptLabel = '') {
  return get<{ n: number }>('SELECT COUNT(*) n FROM ledger WHERE kind = ? AND ts >= ? AND label <> ?', kind, since, exceptLabel)!.n
}

export function tokensSince(since: number) {
  return get<{ t: number }>('SELECT COALESCE(SUM(tokens_in + tokens_out), 0) t FROM usage WHERE ts >= ? AND quick IS NULL', since)!.t
}

/** 이미 받은 보상 키 */
export function ledgerKeys(prefix: string): Set<string> {
  return new Set(all<{ key: string }>('SELECT key FROM ledger WHERE key LIKE ?', `${prefix}%`).map((r) => r.key))
}

export function loadShop(): ShopState {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'shop'")
  return row ? { ...EMPTY_SHOP, ...(JSON.parse(row.value) as Partial<ShopState>) } : EMPTY_SHOP
}

export function saveShop(shop: ShopState) {
  run("INSERT INTO setting (key, value) VALUES ('shop', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(shop))
}

export function loadOffice3d(): Office3dDoc {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'office3d'")
  return row ? { ...EMPTY_OFFICE_3D, ...(JSON.parse(row.value) as Partial<Office3dDoc>) } : EMPTY_OFFICE_3D
}

export function saveOffice3d(doc: Office3dDoc) {
  run("INSERT INTO setting (key, value) VALUES ('office3d', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(doc))
}

export function loadAlbum3d(): Photo3d[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'office3dAlbum'")
  return row ? (JSON.parse(row.value) as Photo3d[]) : []
}

export function saveAlbum3d(album: Photo3d[]) {
  run("INSERT INTO setting (key, value) VALUES ('office3dAlbum', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(album))
}

/** 주간 신문 묶음, 최근 것이 앞이다 */
export function loadPapers3d(): Paper3d[] {
  const row = get<{ value: string }>("SELECT value FROM setting WHERE key = 'office3dPapers'")
  return row ? (JSON.parse(row.value) as Paper3d[]) : []
}

export function savePapers3d(papers: Paper3d[]) {
  run("INSERT INTO setting (key, value) VALUES ('office3dPapers', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(papers))
}

/** 그때부터 산 물건 (장부의 글 그대로) */
export function boughtSince(since: number) {
  return all<{ ts: number; label: string }>("SELECT ts, label FROM ledger WHERE kind = 'purchase' AND label LIKE '구매: %' AND ts >= ? ORDER BY ts", since)
}

/** 그때부터 대표가 직접 답한 결재와 질문 (저절로 승인된 것은 뺀다) */
export function answersSince(since: number) {
  return all<{ asked: number | null; at: number }>("SELECT requested_at asked, decided_at at FROM approval_record WHERE actor IN ('pc', 'phone') AND result IN ('approved', 'rejected', 'answered') AND decided_at >= ?", since)
}

/** 칸 배치로 옮기기 (한 번만, 트랜잭션 하나) — 옮긴 상점 상태를 돌려준다 */
export function migrateShopToGrid(level: number, legacyLevel: number): ShopState {
  return runIsoMigration(db, { level, legacyLevel })
}

/** 두 방향(r0·r3)으로 옮기기 (한 번만, 트랜잭션 하나) — 옮긴 상점 상태를 돌려준다 */
export function migrateShopToTwoDir(level: number): ShopState {
  return runTwoDirMigration(db, { level })
}

/** 도달한 레벨의 기본 지급 가구 (레벨마다 한 번, 트랜잭션 하나) — 바뀌었으면 새 상점 상태, 아니면 null */
export function grantLevelItems(level: number): ShopState | null {
  return runLevelGrants(db, level)
}

/** 바닥 밖·고정 칸에 걸린 가구를 서랍으로, 통로에 걸린 가구는 가까운 빈칸으로 (settleGrid) — 저장하고 뺀 개수를 돌려준다 */
export function settleShopGrid(level: number): { shop: ShopState; count: number; moved: number } {
  const cur = loadShop()
  const { shop, removed, moved } = settleGrid(cur, level)
  if (removed.length || moved.length) saveShop(shop)
  return { shop, count: removed.length, moved: moved.length }
}

/** 기본 지급을 이미 받은 레벨들 — 업적이 무료 지급분을 빼고 센다 */
export function loadGrantedLevels(): number[] {
  return grantedLevels(db)
}

/** 구역 지급을 이미 받은 구역들 */
export function loadGrantedZones(): string[] {
  return grantedZones(db)
}

/** 지금까지 오른 최고 회사 레벨 — 레벨은 내려가지 않는다 (office-iso-tech.md 5-3절). 없으면 0 */
export function loadCompanyLevelMax(): number {
  return Number(get<{ value: string }>("SELECT value FROM setting WHERE key = 'companyLevelMax'")?.value) || 0
}

export function saveCompanyLevelMax(level: number) {
  run("INSERT INTO setting (key, value) VALUES ('companyLevelMax', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", String(level))
}

// ── 랩 ──────────────────────────────────────────────────

export function loadLabs(): Lab[] {
  return all<{ data: string }>('SELECT data FROM lab ORDER BY created_at').map((r) => JSON.parse(r.data) as Lab)
}

export function saveLab(lab: Lab) {
  run('INSERT INTO lab (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', lab.id, JSON.stringify(lab), Date.now())
}

export function deleteLabRow(id: string) {
  run('DELETE FROM lab WHERE id = ?', id)
  run('UPDATE task SET lab_id = NULL WHERE lab_id = ?', id)
}

// ── 여러 팀·프로젝트 단체방 ─────────────────────────────

export function loadChatGroups(): ChatGroup[] {
  return all<{ data: string }>('SELECT data FROM chat_group ORDER BY created_at').map((r) => JSON.parse(r.data) as ChatGroup)
}

export function saveChatGroup(g: ChatGroup) {
  run('INSERT INTO chat_group (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', g.id, JSON.stringify(g), Date.now())
}

export function deleteChatGroupRow(id: string) {
  run('DELETE FROM chat_group WHERE id = ?', id)
}

// ── 프로세스 실행 ───────────────────────────────────────

export function loadRuns(limit: number): ProcessRun[] {
  return all<{ data: string }>('SELECT data FROM run ORDER BY created_at DESC LIMIT ?', limit).map((r) => JSON.parse(r.data) as ProcessRun)
}

export function saveRun(r: ProcessRun) {
  run('INSERT INTO run (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data', r.id, JSON.stringify(r), r.createdAt)
}
