import type { DatabaseSync } from 'node:sqlite'
import type { ScheduleRun } from '../shared/types.ts'
import { SCHEDULE_RUN_KEEP } from '../shared/scheduleRuns.ts'

// 예약 업무 실행 기록을 office.db에 저장한다 (일정마다 최근 SCHEDULE_RUN_KEEP건) — 표 모양은 여기만 안다

const ALIVE_KEY = 'scheduleAliveAt'
/** 예약 결과를 처리 대기에 올리기 시작한 시각 (옛 기록 한 번 정리했는지) */
const RESULTS_SINCE_KEY = 'scheduleResultsSince'

const parse = (data: string): ScheduleRun | null => {
  try {
    const v = JSON.parse(data) as ScheduleRun
    return typeof v.id === 'string' && typeof v.scheduleId === 'string' && typeof v.startedAt === 'number' ? v : null
  } catch {
    return null // 깨진 기록은 건너뛴다
  }
}

export function createScheduleRunStore(db: DatabaseSync, keep = SCHEDULE_RUN_KEEP) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schedule_run (
      id TEXT PRIMARY KEY, schedule_id TEXT NOT NULL, staff_id TEXT NOT NULL, date TEXT NOT NULL,
      started_at INTEGER NOT NULL, result TEXT NOT NULL, data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS schedule_run_sched ON schedule_run (schedule_id, started_at);
    CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `)
  const rows = (sql: string, ...a: (string | number)[]) => (db.prepare(sql).all(...a) as { data: string }[]).flatMap((r) => parse(r.data) ?? [])
  return {
    /** 넣거나 고친다 (같은 id면 고침). 그 일정의 오래된 기록은 keep건만 남긴다 */
    put(run: ScheduleRun) {
      db.prepare(
        `INSERT INTO schedule_run (id, schedule_id, staff_id, date, started_at, result, data) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET date = excluded.date, started_at = excluded.started_at, result = excluded.result, data = excluded.data`,
      ).run(run.id, run.scheduleId, run.staffId, run.date, run.startedAt, run.result, JSON.stringify(run))
      // 실행 중인 기록은 지우지 않는다 (끝날 때 고칠 곳이 사라지지 않게)
      db.prepare(
        `DELETE FROM schedule_run WHERE schedule_id = ? AND result != 'running' AND id NOT IN (
           SELECT id FROM schedule_run WHERE schedule_id = ? ORDER BY started_at DESC, rowid DESC LIMIT ?)`,
      ).run(run.scheduleId, run.scheduleId, keep)
    },
    get(id: string): ScheduleRun | null {
      return rows('SELECT data FROM schedule_run WHERE id = ?', id)[0] ?? null
    },
    /** 최근 것부터 limit건 */
    list(scheduleId: string, limit: number): ScheduleRun[] {
      return rows('SELECT data FROM schedule_run WHERE schedule_id = ? ORDER BY started_at DESC, rowid DESC LIMIT ?', scheduleId, limit)
    },
    /** 일정마다 가장 최근 기록 (스냅숏의 lastRun) */
    latestPerSchedule(): Map<string, ScheduleRun> {
      const out = new Map<string, ScheduleRun>()
      for (const r of rows('SELECT data FROM schedule_run ORDER BY started_at DESC, rowid DESC')) if (!out.has(r.scheduleId)) out.set(r.scheduleId, r)
      return out
    },
    /** 그날 한도 보류로 건너뛴 기록 (회복돼 돌면 이 기록을 실행으로 바꾼다) */
    findHeld(scheduleId: string, date: string): ScheduleRun | null {
      return rows("SELECT data FROM schedule_run WHERE schedule_id = ? AND date = ? AND result = 'skipped' ORDER BY started_at DESC", scheduleId, date).find((r) => r.reason === 'held') ?? null
    },
    /** 아직 확인하지 않은 결과(끝남·실패·놓침) — 처리 대기에 올릴 것 */
    unacked(): ScheduleRun[] {
      return rows("SELECT data FROM schedule_run WHERE result IN ('done', 'failed', 'missed') AND json_extract(data, '$.ackedAt') IS NULL ORDER BY started_at ASC")
    },
    running(): ScheduleRun[] {
      return rows("SELECT data FROM schedule_run WHERE result = 'running'")
    },
    removeSchedule(scheduleId: string) {
      db.prepare('DELETE FROM schedule_run WHERE schedule_id = ?').run(scheduleId)
    },
    removeStaff(staffId: string) {
      db.prepare('DELETE FROM schedule_run WHERE staff_id = ?').run(staffId)
    },
    /** 앱이 마지막으로 살아 있던 시각 (놓친 차례 판단용, 처음이면 null) */
    aliveAt(): number | null {
      const v = Number((db.prepare('SELECT value FROM setting WHERE key = ?').get(ALIVE_KEY) as { value: string } | undefined)?.value)
      return Number.isFinite(v) && v > 0 ? v : null
    },
    saveAliveAt(ts: number) {
      db.prepare('INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(ALIVE_KEY, String(ts))
    },
    /**
     * 예약 결과를 '처리 대기'에 올리기 시작한 날 처음 한 번: 그 전 기록(예약마다 최대 30건)은 확인한 것으로 내린다 —
     * 업데이트하자마자 옛 기록이 처리 대기에 쏟아지지 않게. 이미 했으면 false
     */
    settleOldResultsOnce(now: number): boolean {
      if (db.prepare('SELECT value FROM setting WHERE key = ?').get(RESULTS_SINCE_KEY)) return false
      for (const r of this.unacked()) this.put({ ...r, ackedAt: now })
      db.prepare('INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(RESULTS_SINCE_KEY, String(now))
      return true
    },
  }
}

export type ScheduleRunStore = ReturnType<typeof createScheduleRunStore>
