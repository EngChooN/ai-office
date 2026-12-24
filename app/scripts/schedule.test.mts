import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { isScheduleDue, nextScheduleRun, scheduleActiveFrom } from '../src/shared/schedule.ts'
import { missedScheduleSlots } from '../src/shared/scheduleRuns.ts'
import { isWatchAddressMissing } from '../src/shared/watchSchedule.ts'
import { keyName } from '../src/renderer/lib/keyName.ts'
import { matchCommands } from '../src/shared/slashCommands.ts'
import type { StaffCommand } from '../src/shared/types.ts'

// 2026-11-09은 월요일(1)
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m)
const base = { time: '09:00', weekdays: [1, 2, 3, 4, 5], enabled: true, lastRunDate: null as string | null }

test('예약 다음 실행: 오늘 시각 전이면 오늘, 오늘 이미 돌았으면 다음 고른 요일', () => {
  assert.equal(nextScheduleRun(base, at(9, 8, 30)), at(9, 9).getTime())
  assert.equal(nextScheduleRun({ ...base, lastRunDate: '2026-11-09' }, at(9, 10)), at(10, 9).getTime())
  // 금요일에 돌았으면 주말을 건너뛰고 월요일
  assert.equal(nextScheduleRun({ ...base, lastRunDate: '2026-11-13' }, at(13, 10)), at(16, 9).getTime())
})

test('예약 다음 실행: 시각이 지났는데 오늘 아직 안 돌았으면 지금(곧 실행) — main 실행 판정과 같다', () => {
  const now = at(9, 10)
  assert.equal(isScheduleDue(base, now), true)
  assert.equal(nextScheduleRun(base, now), now.getTime())
  assert.equal(isScheduleDue({ ...base, lastRunDate: '2026-11-09' }, now), false)
  assert.equal(isScheduleDue({ ...base, enabled: false }, now), false)
  assert.equal(isScheduleDue(base, at(8, 10)), false) // 일요일
})

test('예약 다음 실행: 꺼져 있거나 요일이 없으면 null, 같은 요일 하나뿐이면 다음 주', () => {
  assert.equal(nextScheduleRun({ ...base, enabled: false }, at(9, 8)), null)
  assert.equal(nextScheduleRun({ ...base, weekdays: [] }, at(9, 8)), null)
  assert.equal(nextScheduleRun({ ...base, weekdays: [1], lastRunDate: '2026-11-09' }, at(9, 10)), at(16, 9).getTime())
})

test('예약 편집 (#12): 시간·요일을 고쳐 저장하면 다음 실행이 새 값으로 다시 계산된다', () => {
  const now = at(9, 8) // 월 08:00
  const before = { ...base, time: '18:00' }
  assert.equal(nextScheduleRun(before, now), at(9, 18).getTime())
  assert.equal(nextScheduleRun({ ...before, time: '08:30' }, now), at(9, 8, 30).getTime())
  assert.equal(nextScheduleRun({ ...before, weekdays: [3] }, now), at(11, 18).getTime())
  // 오늘 이미 돈 예약은 시각을 늦춰도 오늘 다시 돌지 않는다 (main이 lastRunDate를 유지)
  assert.equal(nextScheduleRun({ ...before, time: '20:00', lastRunDate: '2026-11-09' }, at(9, 19)), at(10, 20).getTime())
})

test('키 이름 (#12): key가 없는 합성 이벤트도 오류 없이 빈 글자, 글자 하나는 소문자', () => {
  assert.equal(keyName({}), '')
  assert.equal(keyName({ key: undefined }), '')
  assert.equal(keyName({ key: 'K' }), 'k')
  assert.equal(keyName({ key: 'ㄱ' }), 'ㄱ')
  assert.equal(keyName({ key: 'Enter' }), 'Enter')
  assert.equal(keyName({ key: 'ArrowUp' }), 'ArrowUp')
})

test('명령 자동완성 (#12): localizedDescription이 빠진 목록(예전 PC)도 오류 없이 거른다', () => {
  const old = [{ name: 'deploy', description: 'Ship to prod', argumentHint: '', isBuiltin: false }] as unknown as StaffCommand[]
  assert.deepEqual(matchCommands(old, 'prod').map((c) => c.name), ['deploy'])
  assert.deepEqual(matchCommands(old, 'zzz'), [])
})

test('자주 쓰는 예약: 4개이고 문구가 사전에 있으며, 페이지 지켜보기는 평일 09:00', () => {
  const src = readFileSync(new URL('../src/renderer/features/schedule/ScheduleDetail.tsx', import.meta.url), 'utf8')
  const rows = [...src.matchAll(/\{ label: '(schedule\.preset\.\w+)', time: '(\d\d:\d\d)', weekdays: ([^,]+|\[[\d, ]+\]), instruction: '(schedule\.preset\.\w+)' \}/g)].map((m) => m.slice(1))
  assert.equal(rows.length, 4)
  for (const [label, , , instruction] of rows) for (const k of [label, instruction]) assert.ok(k in DICT, k)
  assert.deepEqual(rows[3], ['schedule.preset.watch', '09:00', 'WORKDAYS', 'schedule.preset.watchInstruction'])
  assert.equal(DICT['schedule.preset.watch'].ko, '페이지 지켜보기')
  // 예약 실행에는 지식 창고가 붙지 않고 읽는 도구도 없다 — 지난번 내용은 작업 폴더의 파일로 비교한다
  const body = DICT['schedule.preset.watchInstruction']
  for (const [l, file] of [['ko', '지켜보기 기록.md'], ['en', 'watch-notes.md'], ['ja', '見守り記録.md'], ['zh', '关注记录.md']] as const) assert.ok(body[l].includes(file), l)
})

test("예약 '곧 실행': 시각이 지나 바로 도는 차례는 지금 시각 대신 '곧 실행'으로, 문장에 끼워 어색해지지 않게", () => {
  const view = readFileSync(new URL('../src/renderer/features/schedule/scheduleView.ts', import.meta.url), 'utf8')
  assert.match(view, /isNextSoon = \(at: number, now: number\) => at <= now/)
  assert.match(view, /if \(isNextSoon\(at, now\)\) return t\('schedule\.nextRunSoon'\)/)
  const detail = readFileSync(new URL('../src/renderer/features/schedule/ScheduleDetail.tsx', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../src/renderer/features/SchedulePage.tsx', import.meta.url), 'utf8')
  // '다음 {when}' 꼴 문구는 nextLine으로만 그린다 ('다음 곧 실행' 방지)
  for (const src of [detail, page]) assert.doesNotMatch(src, /\bt\('v3sched\.(?:row\.next|meta\.next|saved\.next)'/)
  assert.match(detail, /isNextSoon\(next, now\) \? 'v3sched\.saved\.descSoon' : 'v3sched\.saved\.desc'/)
})

test('일정 화면 날짜는 컴퓨터 언어가 아니라 앱 언어를 따른다', () => {
  for (const f of ['SchedulePage.tsx', 'schedule/ScheduleDetail.tsx', 'schedule/scheduleView.ts'])
    assert.doesNotMatch(readFileSync(new URL(`../src/renderer/features/${f}`, import.meta.url), 'utf8'), /toLocale(?:Date|Time)?String\(\s*(?:\)|undefined|\[\])/, f)
})

test('예약 저장: 새로 만들기·켜기·시각이나 요일 고치기는 지금부터, 그 밖에는 그대로', () => {
  const now = at(9, 10).getTime()
  const old = { ...base, activeFrom: 5 }
  assert.equal(scheduleActiveFrom(null, base, now), now)
  assert.equal(scheduleActiveFrom({ ...old, enabled: false }, base, now), now)
  assert.equal(scheduleActiveFrom(old, { ...base, time: '08:00' }, now), now)
  assert.equal(scheduleActiveFrom(old, { ...base, weekdays: [1] }, now), now)
  assert.equal(scheduleActiveFrom(old, { ...base, weekdays: [5, 4, 3, 2, 1] }, now), 5)
  assert.equal(scheduleActiveFrom(old, { ...base, enabled: false }, now), 5)
  assert.equal(scheduleActiveFrom(base, base, now), null, '예전 예약은 제한 없음 그대로')
})

test('예약 다음 실행: 지난 시각으로 저장하면 내일, 오늘 뒤 시각으로 다시 고치면 오늘 — 저장 전 차례는 놓침도 아니다', () => {
  const now = at(9, 10)
  const s = { ...base, activeFrom: now.getTime() }
  assert.equal(isScheduleDue(s, now), false)
  assert.equal(nextScheduleRun(s, now), at(10, 9).getTime())
  assert.equal(isScheduleDue(s, at(10, 9)), true)
  assert.equal(nextScheduleRun({ ...s, time: '11:00' }, now), at(9, 11).getTime())
  assert.equal(isScheduleDue({ ...s, time: '11:00' }, at(9, 11)), true)
  assert.deepEqual(missedScheduleSlots(s, at(8, 0).getTime(), at(11, 8)).map((x) => x.date), ['2026-11-10'])
})

test('페이지 지켜보기 주소: 안내문 그대로·지움·말만 적음은 막고, 주소가 있거나 다른 지시면 통과', () => {
  for (const [lang, body] of Object.entries(DICT['schedule.preset.watchInstruction'])) {
    const empty = body.replace(/\s*[(（][^()（）]*[)）]$/, '')
    assert.equal(isWatchAddressMissing(body), true, lang)
    assert.equal(isWatchAddressMissing(empty), true, lang)
    assert.equal(isWatchAddressMissing(`${empty} 뉴스`), true, lang)
    for (const ok of ['https://example.com/a.md', 'example.com', 'http://localhost:3000']) assert.equal(isWatchAddressMissing(`${empty} ${ok}`), false, `${lang} ${ok}`)
    assert.equal(isWatchAddressMissing(`${body} https://example.com`), false, lang)
  }
  assert.equal(isWatchAddressMissing('어제 한 일을 정리해 줘'), false)
  assert.equal(isWatchAddressMissing(''), false)
})
