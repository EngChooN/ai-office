// 하위 업무 줄 '보고로 가기' — 보고 말풍선 고르기(옛 카드는 담당·시각으로)와 화면 연결 (pnpm test)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { doneAtOf, pickTaskReport, REPORT_NEAR_MS } from '../src/main/taskReportLink.ts'
import type { ChatMessage } from '../src/shared/types.ts'

const read = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8')
const msg = (id: number, over: Partial<ChatMessage> = {}): ChatMessage => ({ id, ts: id * 1000, from: 's1', text: `m${id}`, isReport: true, ...over })
const base = { assigneeId: 's1', doneAt: 50_000, room: 'lab:a' }

test('카드에 이어진 보고 중 담당이 올린 마지막 결과 보고 — 착수 보고·보통 답은 뺀다', () => {
  const linked = [msg(10, { taskId: 'c', reportKind: 'step' }), msg(12, { taskId: 'c', reportKind: 'step', from: 's2' }), msg(14, { taskId: 'c', reportKind: 'start' }), msg(15, { taskId: 'c', reportKind: 'reply' })]
  assert.equal(pickTaskReport({ ...base, linked, near: [] })?.id, 10)
  // 담당 것이 없으면 누가 올렸든 마지막 결과 보고
  assert.equal(pickTaskReport({ ...base, assigneeId: 's9', linked, near: [] })?.id, 12)
})

test('이어진 보고가 없는 옛 카드: 담당이 끝난 시각 무렵 올린 보고 중 같은 방·가까운 것', () => {
  const near = [
    msg(40, { room: 'lab:a' }),
    msg(51, { room: 'team1' }),
    msg(56, { room: 'lab:a' }),
    // 다른 카드에 이어진 보고·다른 사람·착수 보고는 고르지 않는다
    msg(50, { room: 'lab:a', taskId: 'other' }),
    msg(49, { room: 'lab:a', from: 's2' }),
    msg(52, { room: 'lab:a', reportKind: 'start' }),
  ]
  assert.equal(pickTaskReport({ ...base, linked: [], near })?.id, 56)
  assert.equal(pickTaskReport({ ...base, room: 'team1', linked: [], near })?.id, 51)
})

test('끝난 시각에서 너무 먼 보고·담당 없는 카드는 못 찾은 것으로 (방 맨 아래로 간다)', () => {
  const far = msg(1, { ts: base.doneAt + REPORT_NEAR_MS + 1 })
  assert.equal(pickTaskReport({ ...base, linked: [], near: [far] }), undefined)
  assert.equal(pickTaskReport({ ...base, assigneeId: null, linked: [], near: [msg(50)] }), undefined)
})

test('끝난 시각: 마지막 검토·완료 기록, 기록이 없으면 마지막으로 바뀐 때', () => {
  assert.equal(doneAtOf({ updatedAt: 9, history: [{ state: 'working', at: 1 }, { state: 'review', at: 3 }, { state: 'done', at: 5 }, { state: 'working', at: 7 }] }), 5)
  assert.equal(doneAtOf({ updatedAt: 9 }), 9)
})

test('main: 담당이 끝낸 카드에 보고 말풍선을 적고, 카드 칸으로 저장한다', () => {
  const office = read('main/office.ts')
  const db = read('main/db.ts')
  assert.match(office, /this\.noteCardReport\(staffId, reports, reportTaskId\)/)
  assert.match(office, /cur\.assigneeId !== staffId/)
  assert.match(db, /ADD COLUMN report_chat TEXT/)
  assert.match(db, /report_chat = excluded\.report_chat/)
})

test('화면: 끝난 단계에만 [›], 못 찾으면 방 맨 아래 + 안내 (업무 카드·대화방 업무 상세)', () => {
  const card = read('renderer/features/work/TaskCardDialog.tsx')
  const room = read('renderer/features/roomWork/RoomWorkDetail.tsx')
  const extras = read('renderer/features/ChatExtras.tsx')
  assert.match(card, /const hasReport = kind === 'done' \|\| kind === 'review'/)
  assert.match(card, /goToTaskReport\(tk\.id\)/)
  assert.match(room, /goToTaskReport\(reportOf\)/)
  assert.match(extras, /chatToBottom: true/)
  assert.match(extras, /t\('wk\.sub\.reportMissing'\)/)
})
