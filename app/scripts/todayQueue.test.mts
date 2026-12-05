// 오늘의 업무·결재함 '처리 대기' 계산 (shared/todayQueue.ts) — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  approvalImpact,
  bulkApprovable,
  countKinds,
  currentTaskOf,
  dayBucket,
  doneTasks,
  durationParts,
  groupInbox,
  inboxItems,
  matchesQuery,
  officeCounts,
  pendingCounts,
  pendingQueue,
  planProgress,
  runningStaff,
  taskTimeline,
} from '../src/shared/todayQueue.ts'
import type { Approval, Meeting, ProcessRun, Staff, Task } from '../src/shared/types.ts'

const staff = (id: string, o: Partial<Staff> = {}) => ({ id, name: id, kind: 'hired', status: 'idle', statusSince: 0, approvals: [], ...o }) as unknown as Staff
const approval = (id: string, o: Partial<Approval> = {}): Approval => ({ id, staffId: 's', toolName: 'Bash', summary: 'ls', createdAt: 10, ...o })
const task = (id: string, o: Partial<Task> = {}) => ({ id, title: id, detail: '', status: 'todo', assigneeId: 'a', teamId: null, labId: null, result: '', createdAt: 1, updatedAt: 1, ...o }) as Task
const run = (id: string, o: Partial<ProcessRun> = {}) => ({ id, status: 'running', updatedAt: 5, currentStaffId: 'a', steps: [], stepIndex: 0, history: [], ...o }) as unknown as ProcessRun
const meeting = (id: string, answer: string | null) => ({ id, status: 'running', topic: 't', decisions: [{ id: `d-${id}`, askedBy: 'a', askedByName: 'A', question: 'q', options: [], answer, ts: 7 }] }) as unknown as Meeting

test('처리 대기: 실패 → 허락 → 질문 → 기획 → 매뉴얼 → 결정 → 검토 → 앱 밖, 같은 종류는 오래 기다린 것부터', () => {
  const items = pendingQueue({
    staff: [
      staff('a', { approvals: [approval('late', { createdAt: 50 }), approval('q', { questions: [{ question: '?', header: '', options: [], multiSelect: false }], createdAt: 1 }), approval('early', { createdAt: 20 })] }),
      staff('x', { kind: 'external', status: 'waiting', statusSince: 3 }),
    ],
    tasks: [task('rev', { status: 'review', updatedAt: 9 }), task('fail', { failure: { at: 4, reason: 'r' } }), task('plan', { plan: { status: 'waiting', proposedAt: 2 } as Task['plan'] }), task('done', { status: 'done' })],
    runs: [run('r1', { status: 'checking' }), run('r2')],
    meetings: [meeting('m1', null), meeting('m2', 'yes')],
  })
  assert.deepEqual(
    items.map((x) => x.key),
    ['failed:fail', 'ap:early', 'ap:late', 'ap:q', 'plan:plan', 'run:r1', 'dec:d-m1', 'review:rev', 'ext:x'],
  )
  // 결재함: 실패는 빼고 질문·결정은 한 묶음
  const groups = groupInbox(inboxItems(items))
  assert.deepEqual(
    groups.map((g) => [g.group, g.items.length]),
    [['approval', 2], ['plan', 1], ['run', 1], ['ask', 2], ['review', 1], ['external', 1]],
  )
  const n = countKinds(items)
  assert.equal(n.failed, 1)
  assert.equal(n.approval, 2)
  assert.equal(n.question, 1)
})

test('결재가 있는 앱 밖 직원은 결재 줄로만 (중복 없음)', () => {
  const items = pendingQueue({ staff: [staff('x', { kind: 'external', status: 'waiting', approvals: [approval('e')] })], tasks: [], runs: [], meetings: [] })
  assert.deepEqual(
    items.map((x) => x.kind),
    ['approval'],
  )
})

test('처리 대기 숫자: 배지·아래 탭이 결재함·오늘의 업무 목록과 같은 수 (결과 검토 포함, 실패는 오늘만)', () => {
  const input = {
    staff: [staff('a', { approvals: [approval('p1'), approval('p2')] }), staff('x', { kind: 'external', status: 'waiting' })],
    tasks: [task('rev1', { status: 'review' }), task('rev2', { status: 'review' }), task('fail', { failure: { at: 4, reason: 'r' } }), task('plan', { plan: { status: 'waiting' } as Task['plan'] })],
    runs: [run('r1', { status: 'checking' })],
    meetings: [meeting('m1', null)],
  }
  const all = pendingQueue(input)
  assert.deepEqual(pendingCounts(input), { today: all.length, inbox: inboxItems(all).length })
  // 허락 2 + 앱 밖 1 + 검토 2 + 기획 1 + 매뉴얼 1 + 결정 1 = 8, 오늘의 업무는 실패 1 더해 9
  assert.deepEqual(pendingCounts(input), { today: 9, inbox: 8 })
  assert.deepEqual(pendingCounts({ staff: [], tasks: [], runs: [], meetings: [] }), { today: 0, inbox: 0 })
})

test('연습 중: 배지·오늘의 업무·결재함 모두 연습 항목만 (숫자 = 목록), 연습 밖에선 진짜 항목만 (끝내기만 하고 정리 전인 연습 카드가 진짜 일처럼 안 보임)', () => {
  const input = {
    staff: [staff('real', { approvals: [approval('real-ap')] }), staff('p', { isPractice: true, approvals: [approval('p-ap')] } as Partial<Staff>)],
    tasks: [task('real-rev', { status: 'review' }), task('p-plan', { isPractice: true, plan: { status: 'waiting', proposedAt: 2 } as Task['plan'] })],
    runs: [],
    meetings: [meeting('real-m', null), { ...meeting('p-m', null), isPractice: true } as Meeting],
  }
  const practice = pendingQueue({ ...input, isPractice: true })
  assert.deepEqual(
    practice.map((x) => x.key),
    ['ap:p-ap', 'plan:p-plan', 'dec:d-p-m'],
  )
  assert.deepEqual(pendingCounts({ ...input, isPractice: true }), { today: practice.length, inbox: inboxItems(practice).length })
  const real = pendingQueue({ ...input, isPractice: false })
  assert.deepEqual(real.map((x) => x.key).sort(), ['ap:real-ap', 'dec:d-real-m', 'review:real-rev'])
  assert.deepEqual(pendingCounts({ ...input, isPractice: false }), { today: 3, inbox: 3 })
  assert.deepEqual(pendingCounts(input), { today: 3, inbox: 3 })
})

test('진행 중: 일하는 진짜 직원만(빠른 대화·연습 제외), 오래 일한 순 / 지금 카드는 가장 최근 진행 중', () => {
  const list = runningStaff([staff('b', { status: 'working', statusSince: 9 }), staff('a', { status: 'working', statusSince: 2 }), staff('q', { status: 'working', isQuick: true } as Partial<Staff>), staff('i')])
  assert.deepEqual(
    list.map((s) => s.id),
    ['a', 'b'],
  )
  const cards = [task('t1', { status: 'doing', updatedAt: 3 }), task('t2', { status: 'doing', updatedAt: 8 }), task('t3', { status: 'review', updatedAt: 99 })]
  assert.equal(currentTaskOf({ id: 'a' }, cards)?.id, 't2')
  // 차례를 기다리는 카드(대기열)는 더 최근에 바뀌었어도 '지금 하는 일'이 아니다
  assert.equal(currentTaskOf({ id: 'a', queuedTaskIds: ['t2'] }, cards)?.id, 't1')
  assert.equal(currentTaskOf({ id: 'a', queuedTaskIds: ['t1', 't2'] }, cards), null)
  assert.equal(currentTaskOf({ id: 'z' }, []), null)
})

test('기획 단계 진행·완료 목록·사무실 숫자', () => {
  const all = [task('c1', { status: 'done' }), task('c2', { status: 'doing' }), task('c3', { status: 'done', updatedAt: 9 }), task('p', { status: 'done', isPractice: true })]
  assert.deepEqual(planProgress({ plan: { childIds: ['c1', 'c2'] } as Task['plan'] }, all), { done: 1, total: 2, quit: 0 })
  assert.equal(planProgress({ plan: null }, all), null)
  // 그만둔 기획: 그만두기 전 보고까지 낸 c1은 완료, '(그만둠)' 줄로 닫힌 q1·q2는 완료 수에서 빠지고 quit으로 따로 센다
  const quitKids = [
    ...all,
    task('q1', { status: 'done', result: '(그만둠) 대표가 기획을 그만둬 진행하지 않았어요.' }),
    task('q2', { status: 'done', result: '(그만둠) 대표가 기획을 그만둬 진행하지 않았어요.\n하던 메모' }),
  ]
  assert.deepEqual(planProgress({ plan: { childIds: ['c1', 'q1', 'q2'] } as Task['plan'] }, quitKids), { done: 1, total: 3, quit: 2 })
  // 그만둔 기획 카드 자체(plan.quitAt)는 목록(doneTasks)에는 남는다
  const quitPlan = task('qp', { status: 'done', updatedAt: 20, plan: { childIds: ['q1'], quitAt: 20 } as Task['plan'] })
  assert.equal(doneTasks([...all, quitPlan])[0].id, 'qp')
  assert.deepEqual(
    doneTasks(all).map((x) => x.id),
    ['c3', 'c1'],
  )
  assert.deepEqual(officeCounts([staff('a', { status: 'working' }), staff('b', { approvals: [approval('1')] }), staff('c'), staff('q', { isQuick: true } as Partial<Staff>)]), { working: 1, waiting: 1, idle: 1 })
})

test('시간 나누기·날짜 묶음·찾기', () => {
  assert.deepEqual(durationParts(72 * 60_000), { d: 0, h: 1, m: 12 })
  assert.deepEqual(durationParts(-5), { d: 0, h: 0, m: 0 })
  assert.deepEqual(durationParts(26 * 3600_000), { d: 1, h: 2, m: 0 })
  const now = new Date(2026, 11, 4, 15, 0).getTime()
  assert.equal(dayBucket(new Date(2026, 11, 4, 0, 1).getTime(), now), 'today')
  assert.equal(dayBucket(new Date(2026, 11, 3, 23, 59).getTime(), now), 'yesterday')
  assert.equal(dayBucket(new Date(2026, 11, 2, 12).getTime(), now), 'earlier')
  assert.equal(matchesQuery(['홈페이지 검토', '백서버'], ''), true)
  assert.equal(matchesQuery(['홈페이지 검토', '백서버'], '서버'), true)
  assert.equal(matchesQuery(['Landing', null], 'land'), true)
  assert.equal(matchesQuery(['a', undefined], 'z'), false)
})

test('처리 이력: history가 있으면 그대로, 옛 카드는 만든 때(+ 끝난 때)', () => {
  const h = [
    { state: 'working' as const, at: 2 },
    { state: 'review' as const, at: 5 },
  ]
  assert.equal(taskTimeline({ history: h, createdAt: 1, updatedAt: 9, status: 'review' }), h)
  assert.deepEqual(taskTimeline({ createdAt: 1, updatedAt: 9, status: 'done' }), [
    { state: 'queued', at: 1 },
    { state: 'done', at: 9 },
  ])
  assert.deepEqual(taskTimeline({ createdAt: 1, updatedAt: 1, status: 'todo' }), [{ state: 'queued', at: 1 }])
})

test('승인 영향: 읽기는 바뀌는 것 없음, 설치는 파일·받기, 보내기는 밖으로, 모르면 unknown', () => {
  assert.deepEqual(approvalImpact({ toolName: 'Read', summary: '' }), { files: 'none', outside: 'none', install: false, run: false, system: false, money: 'none' })
  assert.equal(approvalImpact({ toolName: 'Edit', summary: '' }).files, 'modify')
  assert.equal(approvalImpact({ toolName: 'WebFetch', summary: '' }).outside, 'fetch')
  const npm = approvalImpact({ toolName: 'Bash', summary: 'npm install @pay/checkout' })
  assert.equal(npm.install, true)
  assert.notEqual(npm.outside, 'none')
  assert.equal(approvalImpact({ toolName: 'Bash', summary: 'rm -rf build' }).files, 'delete')
  assert.equal(approvalImpact({ toolName: 'Bash', summary: 'curl -X POST -d @a.json https://x.io' }).outside, 'send')
  // AI가 확신하지 못하면 모른다
  assert.deepEqual(approvalImpact({ toolName: 'Bash', summary: 'ls', effectGuess: { verbs: ['read'], unsure: true } }).outside, 'unknown')
  // 브라우저·외부 도구는 모른다
  assert.equal(approvalImpact({ toolName: 'mcp__x__send', summary: '' }).outside, 'unknown')
})

test('승인 영향: 앱 안쪽이 실은 impact가 있으면 그것을 따르고, 돈은 확실할 때만 none', () => {
  // 화면 계산은 모른다고 하지만 앱 안쪽이 규칙으로 푼 값을 따른다
  const fromMain = approvalImpact({ toolName: 'Bash', summary: 'git push', impact: { files: 'none', external: 'send', money: 'unknown' } })
  assert.equal(fromMain.outside, 'send')
  assert.equal(fromMain.files, 'none')
  assert.equal(fromMain.money, 'unknown')
  // 'change'는 화면 계산이 새로 만듦을 알면 create, 아니면 modify
  assert.equal(approvalImpact({ toolName: 'Write', summary: '', impact: { files: 'change', external: 'none', money: 'none' } }).files, 'create')
  assert.equal(approvalImpact({ toolName: 'Edit', summary: '', impact: { files: 'change', external: 'none', money: 'none' } }).files, 'modify')
  // 예전 결재(impact 없음): 받기·설치·모름은 돈을 단언하지 않는다
  assert.equal(approvalImpact({ toolName: 'Edit', summary: '' }).money, 'none')
  assert.equal(approvalImpact({ toolName: 'WebFetch', summary: '' }).money, 'unknown')
  assert.equal(approvalImpact({ toolName: 'Bash', summary: 'npm install @pay/checkout' }).money, 'unknown')
  assert.equal(approvalImpact({ toolName: 'mcp__x__send', summary: '' }).money, 'unknown')
})

test('한꺼번에 승인: 질문이 아닌 같은 도구 요청이 2건 이상일 때 가장 많은 묶음', () => {
  const items = pendingQueue({
    staff: [staff('a', { approvals: [approval('1'), approval('2', { toolName: 'Edit' }), approval('3'), approval('4', { questions: [] })] })],
    tasks: [],
    runs: [],
    meetings: [],
  })
  const bulk = bulkApprovable(items)
  assert.equal(bulk?.toolName, 'Bash')
  assert.deepEqual(
    bulk?.items.map((x) => x.approval.id),
    ['1', '3'],
  )
  assert.equal(bulkApprovable(items.filter((x) => x.key !== 'ap:3')), null)
})
