// 업무 보드 B안 계산 (renderer/features/work/boardModel.ts): 묶음·순서·5단계·배지·카드 버튼·단계 바꾸기·하위 업무·되돌리기·조사 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  activeRuns, badgeOf, canMoveTo, cardActions, FRESH_MS, isFreshReviewed, subKind, groupBoard, groupOf, josa, matchesFilter, mineSummary, movePlan, planProgress, planReporters, planWho,
  revertCounts, revertTarget, revertTaskTitles, shownCount, sortSubtasks, stageIndex, subjectName, subtaskStats, weekStart, workSummary,
} from '../src/renderer/features/work/boardModel.ts'
import type { ProcessRun, Task, WorkState } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
const task = (over: Partial<Task> = {}): Task => ({
  id: over.id ?? 't', title: '일', detail: '', status: 'todo', assigneeId: null, teamId: null, labId: null, result: '', createdAt: NOW - 1000, updatedAt: NOW - 1000, ...over,
})
const w = (state: WorkState, waitingSince: number | null = null) => ({ state, waitingSince, reviewCommit: null })

test('묶음: 대표 답 기다림·검토 = 내 차례, 대기·진행 중(실패 포함) = 직원, 완료 = 완료', () => {
  assert.equal(groupOf(task({ status: 'doing', work: w('awaitingUser', NOW) })), 'mine')
  assert.equal(groupOf(task({ status: 'review' })), 'mine')
  assert.equal(groupOf(task({ status: 'todo', failure: { at: 1, reason: 'x' } })), 'work')
  assert.equal(groupOf(task({ status: 'doing' })), 'work')
  assert.equal(groupOf(task({ status: 'done' })), 'done')
})

test('순서: 내 차례는 답 기다림(오래된 순) 먼저, 직원은 실패 → 진행 중 → 대기', () => {
  const g = groupBoard([
    task({ id: 'r', status: 'review', updatedAt: NOW }),
    task({ id: 'a2', status: 'doing', work: w('awaitingUser', NOW - 10) }),
    task({ id: 'a1', status: 'doing', work: w('awaitingUser', NOW - 100) }),
    task({ id: 'q', status: 'todo', updatedAt: NOW }),
    task({ id: 'f', status: 'todo', failure: { at: 1, reason: 'x' }, updatedAt: 1 }),
    task({ id: 'd', status: 'doing' }),
  ])
  assert.deepEqual(g.mine.map((x) => x.id), ['a1', 'a2', 'r'])
  assert.deepEqual(g.work.map((x) => x.id), ['f', 'd', 'q'])
  assert.deepEqual(workSummary(g.work), { doing: 1, waiting: 2, held: 0, failed: 1 })
  const ms = mineSummary(g.mine)
  assert.equal(ms.reviews, 1)
  assert.equal(ms.oldest, NOW - 100)
})

test('5단계 막대 위치는 WorkState 순서, work 없으면 칸에서', () => {
  assert.equal(stageIndex(task({ status: 'todo' })), 0)
  assert.equal(stageIndex(task({ status: 'doing', work: w('awaitingUser') })), 2)
  assert.equal(stageIndex(task({ status: 'review' })), 3)
  assert.equal(stageIndex(task({ status: 'done' })), 4)
})

test('찾기: 제목·설명·담당 이름, 프로젝트·담당 거르기', () => {
  const tk = task({ title: 'Sales 표', assigneeId: 's1', labId: 'L' })
  const nameOf = (id: string | null) => (id === 's1' ? '류데이터' : '')
  assert.ok(matchesFilter(tk, { query: 'sales' }, nameOf))
  assert.ok(matchesFilter(tk, { query: '데이터' }, nameOf))
  assert.ok(!matchesFilter(tk, { labId: 'X' }, nameOf))
  assert.ok(!matchesFilter(tk, { assigneeId: 'none' }, nameOf))
  assert.ok(matchesFilter(task(), { assigneeId: 'none' }, nameOf))
})

test('배지: 실패·기획·다시 요청·방금 검토 완료', () => {
  assert.equal(badgeOf(task({ failure: { at: 1, reason: 'x' } }), NOW), 'failed')
  const plan = { spec: '', subtasks: [], feedback: '', isAggregating: false, proposedAt: 1 }
  assert.equal(badgeOf(task({ status: 'doing', work: w('awaitingUser'), plan: { ...plan, status: 'waiting' } }), NOW), 'planWaiting')
  assert.equal(badgeOf(task({ status: 'doing', plan: { ...plan, status: 'approved', isPaused: true } }), NOW), 'planPaused')
  assert.equal(badgeOf(task({ status: 'doing', plan: { ...plan, status: 'approved', isAggregating: true } }), NOW), 'aggregating')
  // 다시 요청 뒤 차례 기다림 / 하는 중 / 새 보고가 오면 보통 검토
  assert.equal(badgeOf(task({ status: 'doing', work: w('queued'), reworkAt: NOW - 50, history: [{ state: 'review', at: NOW - 100 }] }), NOW), 'reworked')
  assert.equal(badgeOf(task({ status: 'doing', work: w('working'), reworkAt: NOW - 50 }), NOW), 'reworkedWorking')
  assert.equal(badgeOf(task({ status: 'review', reworkAt: NOW - 50, history: [{ state: 'review', at: NOW - 10 }] }), NOW), 'review')
  const reviewed = task({ status: 'done', history: [{ state: 'review', at: NOW - 100 }, { state: 'done', at: NOW - 50 }] })
  assert.equal(badgeOf(reviewed, NOW), 'reviewed')
  assert.equal(badgeOf(reviewed, NOW + FRESH_MS), 'done')
})

test('카드 버튼: 상황별 (시안 board.js)', () => {
  const o = { hasChat: false, runChecking: false, hasRun: false }
  assert.deepEqual(cardActions(task({ assigneeId: 's' }), o), ['start'])
  assert.deepEqual(cardActions(task(), o), ['pickAssignee'])
  assert.deepEqual(cardActions(task({ assigneeId: 's', failure: { at: 1, reason: 'x' } }), { ...o, hasChat: true }), ['retry', 'relatedChat'])
  assert.deepEqual(cardActions(task({ status: 'doing', assigneeId: 's' }), o), ['chat', 'stop'])
  assert.deepEqual(cardActions(task({ status: 'doing', assigneeId: 's' }), { ...o, hasRun: true }), [])
  assert.deepEqual(cardActions(task({ status: 'review' }), o), ['reviewDone', 'rework'])
  assert.deepEqual(cardActions(task({ status: 'done' }), o), ['result'])
  const plan = { spec: '', subtasks: [], feedback: '', isAggregating: false, proposedAt: 1 }
  assert.deepEqual(cardActions(task({ status: 'doing', work: w('awaitingUser'), plan: { ...plan, status: 'waiting' } }), o), ['approve', 'reject', 'openPlan'])
  assert.deepEqual(cardActions(task({ status: 'doing', plan: { ...plan, status: 'approved', isPaused: true } }), o), ['resume'])
  // 멈춤 표시 없이 할 일 칸에 남은 기획도 [이어서 진행] — 리더 대기열에 줄 섰으면 아님
  const stalled = task({ status: 'todo', assigneeId: 's', plan: { ...plan, status: 'approved', isAggregating: true } })
  assert.deepEqual(cardActions(stalled, o), ['resume'])
  assert.equal(badgeOf(stalled, NOW), 'planPaused')
  assert.notDeepEqual(cardActions(stalled, o, new Set([stalled.id])), ['resume'])
  assert.deepEqual(cardActions({ ...stalled, assigneeId: null }, o), ['pickAssignee'], '담당 없는 인계 대기는 담당 정하기')
  assert.deepEqual(cardActions(task({ status: 'doing', assigneeId: 's', work: w('awaitingUser') }), { ...o, runChecking: true }), ['check'])
})

test('단계 바꾸기: 진행 중이면 먼저 멈춤, 진행 중으로는 담당이 있어야', () => {
  assert.deepEqual(movePlan({ status: 'doing', assigneeId: 's' }, 'todo'), [{ kind: 'stop' }])
  assert.deepEqual(movePlan({ status: 'doing', assigneeId: 's' }, 'done'), [{ kind: 'stop' }, { kind: 'status', status: 'done' }])
  assert.deepEqual(movePlan({ status: 'todo', assigneeId: 's' }, 'doing'), [{ kind: 'assign', staffId: 's' }])
  assert.equal(movePlan({ status: 'todo', assigneeId: null }, 'doing'), null)
  assert.equal(canMoveTo({ status: 'todo', assigneeId: null }, 'doing'), false)
  assert.equal(canMoveTo({ status: 'todo', assigneeId: null }, 'todo'), false)
  assert.equal(canMoveTo({ status: 'todo', assigneeId: null }, 'review'), true)
})

test('하위 업무: 실패가 맨 위, 건수, 기획 진행은 이번 기획안 하위만', () => {
  const list = [
    task({ id: 'd', status: 'done', createdAt: 1 }),
    task({ id: 'f', status: 'todo', failure: { at: 1, reason: 'x' }, createdAt: 2 }),
    task({ id: 'w', status: 'doing', createdAt: 3 }),
    task({ id: 'q', status: 'todo', createdAt: 4 }),
  ]
  assert.deepEqual(sortSubtasks(list).map((x) => x.id), ['f', 'w', 'q', 'd'])
  assert.deepEqual(subtaskStats(list), { all: 4, failed: 1, working: 1, todo: 1, review: 0, done: 1, quit: 0 })
  const plan = { spec: '', subtasks: [], feedback: '', isAggregating: false, proposedAt: 1, status: 'approved' as const, childIds: ['d', 'w', 'zz'] }
  assert.deepEqual(planProgress({ plan }, list), { done: 1, total: 2, quit: 0 })
  assert.equal(planProgress({ plan: null }, list), null)
  assert.deepEqual(planWho([{ assigneeName: '백서버' }, { assigneeName: '채컬러' }, { assigneeName: '백서버' }]), [{ name: '백서버', n: 2 }, { name: '채컬러', n: 1 }])
})

test('많음: 묶음마다 앞 몇 건, 모두 보기는 50건씩', () => {
  assert.equal(shownCount('mine', 9, 0), 5)
  assert.equal(shownCount('work', 46, 1), 46)
  assert.equal(shownCount('done', 280, 1), 50)
  assert.equal(shownCount('done', 280, 2), 100)
  const mon = new Date(weekStart(new Date(2026, 11, 4, 15).getTime()))
  assert.equal(mon.getDay(), 1)
  assert.equal(mon.getDate(), 30) // 2026-12-04(금) → 11-30(월)
})

test('매뉴얼 진행 구역: 확인 기다림 먼저, 멈춘 것·오래된 실패는 뺀다', () => {
  const run = (id: string, status: ProcessRun['status'], updatedAt: number) => ({ id, status, updatedAt }) as ProcessRun
  const out = activeRuns([run('a', 'running', NOW - 5), run('b', 'checking', NOW - 1), run('c', 'stopped', NOW), run('d', 'failed', NOW - 10), run('e', 'failed', NOW - 2 * 86_400_000)], NOW)
  assert.deepEqual(out.map((r) => r.id), ['b', 'd', 'a'])
})

test('되돌리기 파일 종류: 새 파일·지운 파일·고친 파일', () => {
  assert.deepEqual(revertCounts([{ status: '??' }, { status: 'A' }, { status: 'M' }, { status: 'D' }, { status: 'R' }]), { new: 2, deleted: 1, modified: 2 })
})

test('조사: 한국어 화면이면 받침에 따라 이/가, 다른 언어는 이름 그대로', () => {
  assert.equal(subjectName('백서버', true), '백서버가')
  assert.equal(subjectName('표테스트', true), '표테스트가')
  assert.equal(subjectName('김민준', true), '김민준이')
  assert.equal(subjectName('Bob', true), 'Bob가')
  assert.equal(subjectName('백서버', false), '백서버')
  assert.equal(subjectName('', true), '')
  assert.equal(josa('홈페이지 검토', '을를'), '를')
  assert.equal(josa('주간 매출 요약', '을를'), '을')
})

test('되돌리기: 실제로 되돌릴 폴더는 저장된 기준 폴더, 일하는 곳을 바꿨으면 다르다고 알림', () => {
  assert.deepEqual(revertTarget({ cwd: '/w/A' }, '/w/B'), { cwd: '/w/A', isOther: true })
  assert.deepEqual(revertTarget({ cwd: '/w/A/' }, '/w/A'), { cwd: '/w/A/', isOther: false })
  // 예전 기록(폴더 정보 없음)은 지금 일하는 곳
  assert.deepEqual(revertTarget({}, '/w/B'), { cwd: '/w/B', isOther: false })
  assert.deepEqual(revertTarget(null, '/w/B'), { cwd: '/w/B', isOther: false })
})

test('되돌리기: 일 이름은 실제로 파일을 고친 일만, 최근 것부터 — 연결 기록이 없으면 빈 목록', () => {
  const tasks = [task({ id: 'a', title: '첫 일' }), task({ id: 'b', title: '둘째 일' }), task({ id: 'c', title: '제목만 바꾼 일', updatedAt: NOW })]
  assert.deepEqual(revertTaskTitles(['a', 'b'], tasks), ['둘째 일', '첫 일'])
  assert.deepEqual(revertTaskTitles(undefined, tasks), [])
  assert.deepEqual(revertTaskTitles(['gone', 'a'], tasks), ['첫 일'])
})

test('매뉴얼 실행이 실패한 카드: 그 단계부터 다시 시도가 먼저, 관련 대화가 있으면 함께', () => {
  const doing = task({ status: 'doing', work: w('working') })
  assert.deepEqual(cardActions(doing, { hasChat: false, runChecking: false, hasRun: false, runFailed: true }), ['retryRun'])
  assert.deepEqual(cardActions(doing, { hasChat: true, runChecking: false, hasRun: false, runFailed: true }), ['retryRun', 'relatedChat'])
  assert.deepEqual(cardActions(doing, { hasChat: false, runChecking: false, hasRun: false }), ['chat', 'stop'])
})

test('보고 모으는 중: 이번 기획안 하위 담당 이름만, 겹치면 한 번', () => {
  const plan = { spec: '', subtasks: [], status: 'approved' as const, feedback: '', isAggregating: true, childIds: ['c1', 'c2', 'c3'], proposedAt: 0 }
  const kids = [task({ id: 'c1', assigneeId: 'a' }), task({ id: 'c2', assigneeId: 'b' }), task({ id: 'c3', assigneeId: 'a' }), task({ id: 'old', assigneeId: 'z' })]
  const names: Record<string, string> = { a: '채컬러', b: '표테스트', z: '옛사람' }
  assert.deepEqual(planReporters({ plan }, kids, (id) => (id ? (names[id] ?? '') : '')), ['채컬러', '표테스트'])
  assert.deepEqual(planReporters({ plan: undefined }, kids, () => 'x'), [])
})

test('그만둠: 그만둔 기획·함께 닫힌 하위는 회색 배지, 완료 수·진행에서 빼고 따로 센다', () => {
  const QUIT_NOTE = '(그만둠) 대표가 기획을 그만둬 진행하지 않았어요.'
  const reviewedHist = [{ state: 'review' as const, at: NOW - 100 }, { state: 'done' as const, at: NOW - 50 }]
  const plan = { spec: '', subtasks: [], feedback: '', isAggregating: false, proposedAt: 1, status: 'approved' as const, childIds: ['ok', 'q1', 'q2', 'w'] }
  // 그만둔 기획 카드(plan.quitAt) · 그때 닫힌 하위(결과 첫 줄 안내) · 그 전에 보고까지 끝낸 하위(완료 그대로)
  const quitPlan = task({ id: 'p', status: 'done', plan: { ...plan, quitAt: NOW - 50 }, history: reviewedHist })
  const quitKid = task({ id: 'q1', status: 'done', result: `${QUIT_NOTE}\n\n이전 메모`, createdAt: 1, history: reviewedHist })
  const quitKid2 = task({ id: 'q2', status: 'done', result: QUIT_NOTE, createdAt: 2 })
  const okKid = task({ id: 'ok', status: 'done', result: '보고 끝', createdAt: 3, history: reviewedHist })
  const working = task({ id: 'w', status: 'doing', createdAt: 4 })
  assert.equal(badgeOf(quitPlan, NOW), 'quit')
  assert.equal(badgeOf(quitKid, NOW), 'quit')
  assert.equal(badgeOf(okKid, NOW), 'reviewed')
  // 결과 첫 줄이 아니면 그만둠이 아니다 · 끝나지 않은 카드도 아니다
  assert.equal(badgeOf(task({ status: 'done', result: `보고\n${QUIT_NOTE}` }), NOW), 'done')
  assert.equal(badgeOf(task({ status: 'review', result: QUIT_NOTE }), NOW), 'review')
  // 방금 검토 완료(초록)는 그만둔 카드에 붙지 않는다
  assert.equal(isFreshReviewed(quitPlan, NOW), false)
  assert.equal(isFreshReviewed(quitKid, NOW), false)
  assert.equal(isFreshReviewed(okKid, NOW), true)
  const kids = [quitKid, quitKid2, okKid, working]
  assert.equal(subKind(quitKid2), 'quit')
  assert.deepEqual(subtaskStats(kids), { all: 4, failed: 0, working: 1, todo: 0, review: 0, done: 1, quit: 2 })
  // 그만둠은 완료 뒤 맨 끝
  assert.deepEqual(sortSubtasks(kids).map((x) => x.id), ['w', 'ok', 'q1', 'q2'])
  assert.deepEqual(planProgress({ plan }, kids), { done: 1, total: 4, quit: 2 })
})

test('한도 보류: 대기 카드만 보류로 — 배지·버튼·요약·하위 줄 (feedback-1210 hold-A)', () => {
  const held = new Set(['h', 'h2', 'd'])
  const heldTk = task({ id: 'h', assigneeId: 's' })
  const noOne = task({ id: 'h2' })
  // 보류 목록에 남아 있어도 이미 진행 중이면 원래 단계 (메인이 목록에서 빼기 전 잠깐)
  const doing = task({ id: 'd', status: 'doing', assigneeId: 's' })
  const plain = task({ id: 'q', assigneeId: 's' })
  assert.equal(badgeOf(heldTk, NOW, undefined, held), 'held')
  assert.equal(badgeOf(doing, NOW, undefined, held), 'working')
  assert.equal(badgeOf(heldTk, NOW), 'queued')
  // Map(useHeldTasks)도 받는다
  assert.equal(badgeOf(heldTk, NOW, undefined, new Map([['h', 1]])), 'held')
  // 실패가 보류보다 앞선다
  assert.equal(badgeOf(task({ id: 'h', failure: { at: 1, reason: 'x' } }), NOW, undefined, held), 'failed')
  const o = { hasChat: false, runChecking: false, hasRun: false }
  assert.deepEqual(cardActions(heldTk, o, undefined, held), ['startNow'])
  assert.deepEqual(cardActions(noOne, o, undefined, held), ['pickAssignee'])
  assert.deepEqual(cardActions(plain, o, undefined, held), ['start'])
  assert.deepEqual(workSummary([heldTk, noOne, doing, plain], undefined, held), { doing: 1, waiting: 1, held: 2, failed: 0 })
  // 하위 줄: 'held'는 '할 일' 칸으로 세고 할 일과 같은 순서
  assert.equal(subKind(heldTk, undefined, held), 'held')
  assert.equal(subKind(heldTk), 'todo')
  const kids = [task({ id: 'h', createdAt: 1 }), task({ id: 'q', createdAt: 2 }), task({ id: 'd', status: 'doing', createdAt: 3 })]
  assert.deepEqual(sortSubtasks(kids, undefined, held).map((x) => x.id), ['d', 'h', 'q'])
  assert.deepEqual(subtaskStats(kids), { all: 3, failed: 0, working: 1, todo: 2, review: 0, done: 0, quit: 0 })
})
