// 예약 업무 실행 기록(저장·상한·보류·놓침), 데모데이 미리보기, 기록 있는 가장 가까운 날 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createScheduleRunStore } from '../src/main/scheduleRunStore.ts'
import { clampScheduleRunLimit, missedScheduleSlots, runList, SCHEDULE_RUN_KEEP, SCHEDULE_RUN_PAGE } from '../src/shared/scheduleRuns.ts'
import { demoDayPreview, DEMO_PREVIEW_TITLES } from '../src/shared/demoPreview.ts'
import { nearestRecordDayOf } from '../src/shared/recordDayNearest.ts'
import { DEMO_CLAP_MS, DEMO_ENTER_MS, DEMO_REMARK_MS, DEMO_PRESENT_MIN_MS, type GalleryEntry } from '../src/shared/gallery.ts'
import { setLang } from '../src/shared/i18n/index.ts'
import type { ScheduleRun } from '../src/shared/types.ts'

setLang('ko')

const DAY = 24 * 60 * 60 * 1000
const tmpDb = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'co-sr-')), 'office.db')
const run = (id: string, over: Partial<ScheduleRun> = {}): ScheduleRun => ({ id, scheduleId: 'sc1', staffId: 's1', date: '2026-12-04', trigger: 'auto', startedAt: 1000, endedAt: 2000, result: 'done', ...over })

test('실행 기록: 최근 것부터, 고치면 같은 줄, 다시 열어도 남는다', () => {
  const file = tmpDb()
  const a = createScheduleRunStore(new DatabaseSync(file))
  a.put(run('r1', { startedAt: 100 }))
  a.put(run('r2', { startedAt: 300, result: 'running', endedAt: null }))
  a.put(run('r3', { startedAt: 200, result: 'missed', reason: 'missed' }))
  a.put(run('x', { scheduleId: 'sc2', startedAt: 50 }))
  assert.deepEqual(a.list('sc1', 10).map((r) => r.id), ['r2', 'r3', 'r1'])
  assert.deepEqual(a.list('sc1', 2).map((r) => r.id), ['r2', 'r3'])
  a.put({ ...a.get('r2')!, result: 'failed', reason: 'error', detail: '로그인 필요', endedAt: 400 })
  const b = createScheduleRunStore(new DatabaseSync(file)) // 앱을 다시 켠 것
  assert.equal(b.get('r2')?.result, 'failed')
  assert.equal(b.get('r2')?.detail, '로그인 필요')
  assert.equal(b.list('sc1', 10).length, 3)
  assert.equal(b.latestPerSchedule().get('sc1')?.id, 'r2')
  assert.equal(b.latestPerSchedule().get('sc2')?.id, 'x')
  assert.equal(b.get('nope'), null)
})

test('실행 기록 상한: 일정마다 keep건만, 실행 중인 기록은 남긴다', () => {
  const s = createScheduleRunStore(new DatabaseSync(':memory:'), 3)
  s.put(run('live', { startedAt: 1, result: 'running', endedAt: null }))
  for (let i = 1; i <= 5; i++) s.put(run(`r${i}`, { startedAt: 10 + i }))
  s.put(run('other', { scheduleId: 'sc2', startedAt: 0 }))
  const ids = s.list('sc1', 100).map((r) => r.id)
  assert.deepEqual(ids, ['r5', 'r4', 'r3', 'live'])
  assert.equal(s.list('sc2', 10).length, 1, '다른 일정은 건드리지 않는다')
  assert.deepEqual(s.running().map((r) => r.id), ['live'])
  assert.equal(SCHEDULE_RUN_KEEP >= SCHEDULE_RUN_PAGE, true)
})

test('보류 기록 찾기·지우기(일정·직원)·살아 있던 시각', () => {
  const file = tmpDb()
  const s = createScheduleRunStore(new DatabaseSync(file))
  s.put(run('h', { result: 'skipped', reason: 'held' }))
  s.put(run('o', { scheduleId: 'sc2', staffId: 's2' }))
  assert.equal(s.findHeld('sc1', '2026-12-04')?.id, 'h')
  assert.equal(s.findHeld('sc1', '2026-12-05'), null, '다른 날은 아니다')
  s.put({ ...s.get('h')!, result: 'running', reason: undefined, endedAt: null })
  assert.equal(s.findHeld('sc1', '2026-12-04'), null, '실행으로 바뀌면 더는 보류가 아니다')
  s.removeSchedule('sc1')
  assert.equal(s.list('sc1', 10).length, 0)
  s.removeStaff('s2')
  assert.equal(s.list('sc2', 10).length, 0)
  assert.equal(s.aliveAt(), null)
  s.saveAliveAt(12345)
  assert.equal(createScheduleRunStore(new DatabaseSync(file)).aliveAt(), 12345)
})

test('limit: 숫자가 아니면 기본, 1~상한으로', () => {
  assert.equal(clampScheduleRunLimit(undefined), SCHEDULE_RUN_PAGE)
  assert.equal(clampScheduleRunLimit('5'), SCHEDULE_RUN_PAGE)
  assert.equal(clampScheduleRunLimit(0), 1)
  assert.equal(clampScheduleRunLimit(9999), SCHEDULE_RUN_KEEP)
  assert.equal(clampScheduleRunLimit(4.7), 4)
})

test('놓친 차례: 꺼져 있던 동안 지난 요일·시각만, 오늘은 빼고, 오래된 것부터', () => {
  const now = new Date(2026, 11, 4, 10, 0) // 금요일 10:00
  const sc = { time: '09:00', weekdays: [1, 2, 3, 4, 5], enabled: true, lastRunDate: '2026-11-30' }
  // 화요일 12시에 꺼짐 → 수·목 09:00을 놓침 (화 09:00은 켜져 있을 때, 오늘 금 09:00은 켜자마자 평소처럼 돈다)
  const off = new Date(2026, 11, 1, 12, 0).getTime()
  assert.deepEqual(missedScheduleSlots(sc, off, now).map((x) => x.date), ['2026-12-02', '2026-12-03'])
  assert.equal(missedScheduleSlots(sc, off, now)[0].at, new Date(2026, 11, 2, 9, 0).getTime())
  // 요일이 안 맞으면 없음, 꺼진 일정도 없음
  assert.deepEqual(missedScheduleSlots({ ...sc, weekdays: [0, 6] }, off, now), [])
  assert.deepEqual(missedScheduleSlots({ ...sc, enabled: false }, off, now), [])
  // 어제 저녁까지 켜져 있었으면 놓친 것 없음
  assert.deepEqual(missedScheduleSlots(sc, new Date(2026, 11, 3, 20, 0).getTime(), now), [])
  // 오래 꺼져 있었으면 최근 maxDays일만
  const longOff = now.getTime() - 30 * DAY
  assert.equal(missedScheduleSlots({ ...sc, weekdays: [0, 1, 2, 3, 4, 5, 6], lastRunDate: null }, longOff, now, 7).length, 7)
  // 그날 이미 돌았다고 적힌 날은 빼기
  assert.deepEqual(missedScheduleSlots({ ...sc, lastRunDate: '2026-12-03' }, off, now).map((x) => x.date), ['2026-12-02'])
})

const NOW = new Date(2026, 11, 4, 17, 0).getTime()
const entry = (id: string, over: Partial<GalleryEntry> = {}): GalleryEntry => ({ id, title: id, staffId: 's1', staffName: '김개발', teamId: null, labId: null, summary: '', links: [], images: [], files: [], finishedAt: NOW - DAY, ...over })

test('데모데이 미리보기: 순서·수·제목, 빈 경우·진행 중 구분, 시작 기록은 안 바꿈', () => {
  const gallery = [
    entry('b1', { staffId: 's2', staffName: '이디자', finishedAt: NOW - 3 * DAY }),
    entry('a1', { finishedAt: NOW - 2 * DAY }),
    entry('b2', { staffId: 's2', staffName: '이디자', finishedAt: NOW - DAY }),
    entry('a2'),
    entry('a3'),
    entry('a4'),
    entry('old', { finishedAt: NOW - 20 * DAY }),
  ]
  const p = demoDayPreview(gallery, null, NOW, false)
  assert.equal(p.state, 'ready')
  assert.equal(p.entryCount, 6, '지난번이 없으면 1주 안만')
  assert.equal(p.since, NOW - 7 * DAY)
  assert.deepEqual(p.presenters.map((x) => [x.staffId, x.count]), [['s2', 2], ['s1', 4]], '처음 끝낸 순서대로')
  assert.equal(p.presenters[1].titles.length, DEMO_PREVIEW_TITLES)
  assert.ok(p.estimatedMs >= 2 * (DEMO_ENTER_MS + DEMO_PRESENT_MIN_MS + DEMO_CLAP_MS) + DEMO_REMARK_MS)
  // 지난 데모데이 뒤로 끝낸 것만
  assert.equal(demoDayPreview(gallery, NOW - 1.5 * DAY, NOW, false).entryCount, 4)
  const empty = demoDayPreview(gallery, NOW - 1000, NOW, false)
  assert.equal(empty.state, 'empty')
  assert.deepEqual([empty.entryCount, empty.presenters.length, empty.estimatedMs], [0, 0, 0])
  assert.equal(demoDayPreview(gallery, null, NOW, true).state, 'running')
})

test('기록 있는 가장 가까운 날: 앞·뒤, 없으면 null, 그날은 빼고 0시로', () => {
  const logs = [new Date(2026, 10, 30, 23, 59).getTime(), new Date(2026, 11, 2, 0, 0).getTime(), new Date(2026, 11, 9, 8, 30).getTime()]
  const find = (bound: number, dir: 'before' | 'after') => {
    const hits = logs.filter((ts) => (dir === 'before' ? ts < bound : ts >= bound))
    return hits.length ? (dir === 'before' ? Math.max(...hits) : Math.min(...hits)) : null
  }
  const dec4 = new Date(2026, 11, 4, 15, 0).getTime()
  assert.equal(nearestRecordDayOf(dec4, 'before', find), new Date(2026, 11, 2).getTime())
  assert.equal(nearestRecordDayOf(dec4, 'after', find), new Date(2026, 11, 9).getTime())
  // 그날 기록은 보지 않는다 (12월 2일에서 앞 → 11월 30일)
  assert.equal(nearestRecordDayOf(new Date(2026, 11, 2, 12).getTime(), 'before', find), new Date(2026, 10, 30).getTime())
  assert.equal(nearestRecordDayOf(new Date(2026, 10, 30, 1).getTime(), 'before', find), null)
  assert.equal(nearestRecordDayOf(new Date(2026, 11, 9, 1).getTime(), 'after', find), null)
})

test('runList: 원격 응답이 null·빈칸이어도 목록으로 (폰 실행 기록 탭이 멈추지 않게)', () => {
  const run = { id: 'r1', scheduleId: 's', staffId: 'a', date: '2026-12-05', trigger: 'auto', startedAt: 1, endedAt: 2, result: 'done' }
  assert.deepEqual(runList(null), [])
  assert.deepEqual(runList(undefined), [])
  assert.deepEqual(runList({}), [])
  assert.deepEqual(runList([null, run, undefined, 3]), [run])
})
