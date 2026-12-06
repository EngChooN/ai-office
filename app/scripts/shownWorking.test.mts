// 화면용 '일하는 중' 판정 — 맡긴 일(팀원 일·백그라운드 작업)을 기다리는 직원도 오늘·대시보드·보고서·데스크펫·대화방이 같은 기준으로 일하는 중으로 본다 (dev-reference §43)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isShownWorking, shownStatusOf } from '../src/shared/delegation.ts'
import { officeCounts, runningStaff } from '../src/shared/todayQueue.ts'
import { petWorkingCount } from '../src/shared/deskPet.ts'
import { summarizeRoomPeople } from '../src/shared/chatRoomLayout.ts'
import type { Staff } from '../src/shared/types.ts'

const staff = (id: string, o: Partial<Staff> = {}) => ({ id, name: id, kind: 'hired', status: 'idle', statusSince: 0, approvals: [], ...o }) as unknown as Staff

const working = staff('w', { status: 'working', statusSince: 5 })
const lead = staff('l', { awaitingTeam: true, statusSince: 3 })
const bg = staff('b', { backgroundWaiting: 2, statusSince: 1 })
const rest = staff('r')
const waiting = staff('q', { status: 'waiting' })
const all = [rest, waiting, working, lead, bg]

test('isShownWorking: 일하는 중 + 팀원 일·백그라운드 작업을 기다리는 쉬는 직원', () => {
  assert.deepEqual(all.filter(isShownWorking).map((s) => s.id), ['w', 'l', 'b'])
  // 쉬는 중이 아니면 기다림 표시는 판정에 안 들어간다 (오류·꺼짐 뒤 남은 값)
  assert.equal(isShownWorking(staff('e', { status: 'error', backgroundWaiting: 1 })), false)
  assert.equal(isShownWorking(staff('o', { status: 'offline', awaitingTeam: true })), false)
  assert.equal(isShownWorking(staff('z', { backgroundWaiting: 0 })), false)
})

test('shownStatusOf: 기다리는 직원은 working, 나머지는 실제 상태', () => {
  assert.deepEqual(all.map(shownStatusOf), ['idle', 'waiting', 'working', 'working', 'working'])
})

test('오늘 진행 중·사무실 숫자·데스크펫·대화방 요약이 같은 기준으로 센다', () => {
  assert.deepEqual(runningStaff(all).map((s) => s.id), ['b', 'l', 'w'])
  assert.deepEqual(officeCounts(all), { working: 3, waiting: 1, idle: 1 })
  assert.equal(petWorkingCount(all), 3)
  assert.deepEqual(summarizeRoomPeople(all), { total: 5, working: 3 })
})
