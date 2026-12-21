// 예약 결과 화면 글자·묶음 (shared/scheduleResultUi.ts) — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapseScheduleResults, groupLine, groupRange, groupSummary, groupTitle, isLastAck, isOvernight, resultReason, resultStatus, resultTitle, rowCount, SCHEDULE_GROUP_KEY } from '../src/shared/scheduleResultUi.ts'
import { groupScheduleResults, MISSED_TEXT, type ScheduleResultItem } from '../src/shared/scheduleResultQueue.ts'
import { pendingQueue, type PendingItem } from '../src/shared/todayQueue.ts'
import type { Staff } from '../src/shared/types.ts'
import { keepsGoneItem } from '../src/renderer/features/today/decidePhases.ts'

const at = (h: number, m = 0, dayOffset = 0) => new Date(2026, 11, 21 + dayOffset, h, m).getTime()
const result = (runId: string, o: Partial<ScheduleResultItem> = {}): ScheduleResultItem => ({ runId, scheduleId: `sc-${runId}`, label: `예약 ${runId}`, staffId: 'a', kind: 'done', at: at(7), ...o })
const staff = (id: string, o: Partial<Staff> = {}) => ({ id, name: id, kind: 'hired', status: 'idle', statusSince: 0, approvals: [], ...o }) as unknown as Staff
const queue = (scheduleResults: ScheduleResultItem[], extra: Partial<Parameters<typeof pendingQueue>[0]> = {}) => pendingQueue({ staff: [staff('a')], tasks: [], runs: [], meetings: [], scheduleResults, ...extra })

test('한 줄 제목: 이름 · 시각 끝남/실패(원인)/놓침', () => {
  assert.equal(resultStatus(result('1')), '07:00 끝남')
  assert.equal(resultTitle(result('1', { label: '휴무 안내 메일 정리' })), '휴무 안내 메일 정리 · 07:00 끝남')
  assert.equal(resultTitle(result('1', { label: '메일함 정리', kind: 'failed', detail: '메일을 읽지 못했어요' })), '메일함 정리 · 07:00 실패 · 메일을 읽지 못했어요')
  assert.equal(resultTitle(result('1', { label: '메일함 정리', kind: 'failed' })), '메일함 정리 · 07:00 실패')
  assert.equal(resultTitle(result('1', { label: '주간 정리', kind: 'missed', at: at(8, 5) })), '주간 정리 · 08:05 놓침')
})

test('놓침 원인은 MISSED_TEXT — PC가 꺼졌다고 단정하지 않는다', () => {
  assert.equal(resultReason(result('1', { kind: 'missed' })), MISSED_TEXT)
  assert.doesNotMatch(MISSED_TEXT, /꺼져|꺼진/)
  assert.equal(resultReason(result('1', { kind: 'done', detail: '무시' })), '')
})

test('묶음 요약: 모두 끝남은 밤사이/모두, 섞이면 종류별 수 (0은 뺌)', () => {
  const overnight = groupScheduleResults([result('1', { at: at(7) }), result('2', { at: at(8, 10) })])!
  assert.equal(groupTitle(overnight), '예약 결과 2건 · 밤사이 끝남')
  const daytime = groupScheduleResults([result('1', { at: at(13) }), result('2', { at: at(14) })])!
  assert.equal(groupSummary(daytime), '모두 끝남')
  const mixed = groupScheduleResults([result('1'), result('2'), result('3'), result('4', { kind: 'failed' }), result('5', { kind: 'missed' })])!
  assert.equal(groupTitle(mixed), '예약 결과 5건 · 끝남 3 · 실패 1 · 놓침 1')
  const noMissed = groupScheduleResults([result('1'), result('2', { kind: 'failed' })])!
  assert.equal(groupSummary(noMissed), '끝남 1 · 실패 1')
  assert.equal(groupSummary(groupScheduleResults([result('1', { kind: 'failed' }), result('2', { kind: 'failed' })])!), '모두 실패')
  assert.equal(groupSummary(groupScheduleResults([result('1', { kind: 'missed' }), result('2', { kind: 'missed' })])!), '모두 놓침')
})

test('밤사이: 전날 18시 ~ 그날 9시 전 안에만', () => {
  assert.equal(isOvernight([{ at: at(23, 0, -1) }, { at: at(7) }]), true)
  assert.equal(isOvernight([{ at: at(7) }, { at: at(9, 30) }]), false)
  assert.equal(isOvernight([{ at: at(15, 0, -1) }, { at: at(7) }]), false)
  assert.equal(isOvernight([]), false)
})

test('목록 묶음 줄: 한 종류면 제목에 요약, 섞이면 보조 줄로', () => {
  assert.deepEqual(groupLine(groupScheduleResults([result('1'), result('2', { at: at(8, 10) })])!), { title: '예약 결과 2건 · 밤사이 끝남', meta: '07:00 ~ 08:10' })
  const mixed = groupScheduleResults([result('1'), result('2', { kind: 'failed', at: at(7, 30) }), result('3', { kind: 'missed', at: at(8, 10) })])!
  assert.deepEqual(groupLine(mixed), { title: '예약 결과 3건', meta: '07:00 ~ 08:10 · 끝남 1 · 실패 1 · 놓침 1' })
})

test('묶음 시각 범위', () => {
  assert.equal(groupRange(groupScheduleResults([result('1', { at: at(8, 10) }), result('2', { at: at(7) })])!), '07:00 ~ 08:10')
  assert.equal(groupRange(groupScheduleResults([result('1'), result('2')])!), '07:00')
})

test('목록 줄: 0건이면 묶음 없음, 1건이면 그대로, 2건 이상이면 첫 자리에 묶음 한 줄 (숫자 = 목록)', () => {
  assert.deepEqual(collapseScheduleResults(queue([])), [])
  const one = collapseScheduleResults(queue([result('1')]))
  assert.equal(one.length, 1)
  assert.equal(one[0].type, 'item')
  assert.equal(one[0].key, 'sr:1')

  const approvals = [{ id: 'ap1', staffId: 'a', toolName: 'Bash', summary: 'ls', createdAt: 1 }]
  const items = queue([result('2', { at: at(8) }), result('1', { at: at(7) }), result('3', { kind: 'failed', at: at(7, 30) })], { staff: [staff('a', { approvals } as Partial<Staff>)] })
  const rows = collapseScheduleResults(items)
  assert.deepEqual(rows.map((r) => r.key), ['ap:ap1', SCHEDULE_GROUP_KEY])
  const g = rows[1]
  assert.equal(g.type, 'group')
  if (g.type !== 'group') return
  assert.equal(g.group.count, 3)
  // 펼친 줄은 오래된 것부터, 각자 처리 대기 줄(sr:runId)
  assert.deepEqual(g.items.map((x: PendingItem) => x.key), ['sr:1', 'sr:3', 'sr:2'])
  assert.equal(rows.reduce((n, r) => n + rowCount(r), 0), items.length)
})

test('연습 중에는 예약 결과가 안 보인다 (진짜 직원의 결과)', () => {
  assert.equal(queue([result('1'), result('2')], { isPractice: true }).length, 0)
  assert.equal(queue([result('1'), result('2')]).length, 2)
})

test('확인해서 빠진 예약 결과는 상세가 붙잡지 않고 다음 줄로 (keepsGoneItem)', () => {
  const [it] = queue([result('1')])
  assert.equal(keepsGoneItem(it, {}), false)
})

test('마지막 결과까지 확인하는가', () => {
  const all = [result('1'), result('2')]
  assert.equal(isLastAck(all, ['1']), false)
  assert.equal(isLastAck(all, ['1', '2']), true)
  assert.equal(isLastAck(undefined, ['1']), true)
})
