// 업무 연습 구동부(main/tutorial.ts): 맡기기 → 연습 허락 [허용] → 착수·중간·완료 보고 → 결과 열기 · 재시작·끝내기 때 정리
// db.ts는 electron의 app.getPath만 쓰므로 가짜 app으로 임시 폴더의 실제 sqlite 파일을 연다 (dbArtifacts.test.mts와 같은 방식)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, test } from 'node:test'
import type { Approval, Task } from '../src/shared/types.ts'

register('./dbLoaderHooks.mjs', import.meta.url)
const g = globalThis as unknown as { __testUserData: string }
const dbm = await import('../src/main/db.ts')
const { Tutorial } = await import('../src/main/tutorial.ts')
type Port = ConstructorParameters<typeof Tutorial>[0]
type Tut = InstanceType<typeof Tutorial>

const dirs: string[] = []
const fresh = () => {
  dbm.closeDb()
  g.__testUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'tutorial-approval-'))
  dirs.push(g.__testUserData)
  dbm.openDb()
}
after(() => {
  dbm.closeDb()
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true })
})

/**
 * 메모리 사무실 — 연습 직원·카드·허락(직원별 배열)만 들고, 단체방 글은 실제 DB에 쓴다.
 * 결재 기록·로그 같은 손잡이는 일부러 없다 — 구동부가 부르면 TypeError로 실패한다
 */
function fakeOffice() {
  const staff = new Map<string, string>()
  const tasks = new Map<string, Task>()
  const approvals = new Map<string, Approval[]>()
  const taskInputs: Record<string, unknown>[] = []
  const calls = { hire: 0, addApproval: 0, dropApproval: 0, clear: 0 }
  let n = 0
  const port: Port = {
    hirePractice: (input) => {
      const id = `s${++n}`
      staff.set(id, input.name)
      approvals.set(id, [])
      calls.hire++
      return id
    },
    createPracticeTeam: (name) => ({ id: 'team1', name, color: '#888', leadId: null, kind: 'hired', isPractice: true }),
    createPracticeLab: (input) => ({ ...input, id: 'lab1', refDocs: [] }),
    setTeamLead: () => {},
    staffExists: (id) => staff.has(id),
    staffName: (id) => staff.get(id) ?? '',
    task: (id) => tasks.get(id),
    saveTask: (task) => void tasks.set(task.id, task),
    createPracticeTask: (input) => {
      taskInputs.push({ ...input })
      const task = { id: `t${++n}`, title: input.title, detail: input.detail, status: 'todo', assigneeId: null, teamId: input.teamId, labId: input.labId, result: '', createdAt: 1, updatedAt: 1, parentId: null, plan: null, meetingId: input.meetingId ?? null, isPractice: true } as unknown as Task
      tasks.set(task.id, task)
      return task
    },
    postPracticeChat: (from, text, room, meta) =>
      dbm.insertChat(from, text, undefined, undefined, room, Boolean(meta.isReport), { ...(meta.taskId ? { taskId: meta.taskId } : {}), ...(meta.reportKind ? { reportKind: meta.reportKind } : {}), isPractice: true }).id,
    chatExists: (id) => Boolean(dbm.getChat(id)),
    addPracticeApproval: (staffId, approval) => {
      calls.addApproval++
      const list = approvals.get(staffId)
      assert.ok(list, `없는 직원 ${staffId}에게 허락을 얹었다`)
      approvals.set(staffId, [...list.filter((a) => a.id !== approval.id), approval])
    },
    dropPracticeApproval: (approvalId) => {
      calls.dropApproval++
      for (const [id, list] of approvals) approvals.set(id, list.filter((a) => a.id !== approvalId))
    },
    meeting: () => undefined,
    saveMeeting: () => {},
    setBubble: () => {},
    addFunds: () => {},
    hasPracticeData: () => staff.size > 0,
    clearPracticeData: () => {
      calls.clear++
      // 진짜 office처럼 연습 직원이 사라지면 그 직원의 허락도 함께 사라진다
      staff.clear()
      approvals.clear()
      tasks.clear()
      dbm.deletePracticeChats()
    },
    changed: () => {},
  }
  const allApprovals = () => [...approvals.values()].flat()
  return { port, staff, tasks, approvals, allApprovals, taskInputs, calls }
}

const chats = () => dbm.recentChat(100)
const reportsOf = (kind: string) => chats().filter((m) => m.isReport && m.reportKind === kind)

/** 연습을 시작해 맡기기까지 (x1 → x2) */
function startToApproval(port: Port) {
  const tut = new Tutorial(port)
  tut.load()
  tut.start('task')
  assert.equal(tut.snapshot().step, 'x1')
  assert.ok(tut.takeTask({ title: '로그인 화면 만들기', detail: '간단히' }))
  assert.equal(tut.snapshot().step, 'x2')
  return tut
}

test('허락은 허락 걸음(x2)에서만 — 들어올 때 1번 얹고, 위험 표시는 모두 none', () => {
  fresh()
  const { port, allApprovals, calls } = fakeOffice()
  const tut = new Tutorial(port)
  tut.load()
  tut.start('task')
  assert.equal(allApprovals().length, 0, 'x1에는 허락이 없다')
  tut.takeTask({ title: '로그인 화면', detail: '' })
  assert.equal(tut.snapshot().step, 'x2')
  assert.equal(calls.addApproval, 1)
  const [approval] = allApprovals()
  assert.equal(allApprovals().length, 1)
  assert.equal(approval.staffId, tut.snapshot().cast!.leadId)
  assert.deepEqual(approval.impact, { files: 'none', external: 'none', money: 'none' })
  assert.equal(approval.taskId, tut.snapshot().taskId)
  // 다음 걸음들에서는 허락이 없다
  tut.takeApproval(approval.id, true)
  for (const step of ['x2wait', 'x3wait', 'x4']) {
    assert.equal(tut.snapshot().step, step)
    assert.equal(allApprovals().length, 0, step)
    if (step !== 'x4') tut.act({ type: 'showNow' })
  }
  assert.equal(calls.addApproval, 1, '허락은 한 번만 얹는다')
  tut.stop()
})

test('[허용]: 허락을 빼고 x2wait로, 착수 보고 1개', () => {
  fresh()
  const { port, allApprovals } = fakeOffice()
  const tut = startToApproval(port)
  const [approval] = allApprovals()
  assert.equal(tut.takeApproval(approval.id, true), true)
  assert.equal(allApprovals().length, 0)
  assert.equal(tut.snapshot().step, 'x2wait')
  const reports = chats().filter((m) => m.isReport)
  assert.equal(reports.length, 1)
  assert.equal(reports[0].reportKind, 'start')
  assert.equal(reports[0].isPractice, true)
  assert.equal(reports[0].from, tut.snapshot().cast!.leadId)
  tut.stop()
})

test('[반려]: 받아들이지만(true) 걸음은 x2 그대로, 허락도 그대로', () => {
  fresh()
  const { port, allApprovals, calls } = fakeOffice()
  const tut = startToApproval(port)
  const [approval] = allApprovals()
  assert.equal(tut.takeApproval(approval.id, false), true)
  assert.equal(tut.snapshot().step, 'x2')
  assert.deepEqual(allApprovals().map((a) => a.id), [approval.id])
  assert.equal(calls.dropApproval, 0)
  assert.equal(chats().filter((m) => m.isReport).length, 0)
  tut.stop()
})

test('허락 걸음 도중 건너뛰기: 허락이 빠지고 x2wait로', () => {
  fresh()
  const { port, allApprovals } = fakeOffice()
  const tut = startToApproval(port)
  assert.equal(allApprovals().length, 1)
  tut.act({ type: 'skipStep' })
  assert.equal(tut.snapshot().step, 'x2wait')
  assert.equal(allApprovals().length, 0)
  tut.stop()
})

test('끝까지: 카드 검토 칸·결과, 완료 보고만 카드와 이어짐, 보고 3개 각 1번 → 끝내기에서 정리', () => {
  fresh()
  const { port, tasks, allApprovals, calls } = fakeOffice()
  const tut = startToApproval(port)
  const taskId = tut.snapshot().taskId!
  assert.equal(tut.takeApproval(allApprovals()[0].id, true), true)
  tut.act({ type: 'showNow' })
  assert.equal(tut.snapshot().step, 'x3wait')
  tut.act({ type: 'showNow' })
  assert.equal(tut.snapshot().step, 'x4')
  // 다른 카드의 결과를 열어도 넘어가지 않는다
  assert.equal(tut.notify('resultOpened', 'other-task'), false)
  assert.equal(tut.snapshot().step, 'x4')
  assert.equal(tut.notify('resultOpened', taskId), true)
  assert.equal(tut.snapshot().step, 'done')
  const card = tasks.get(taskId)!
  assert.equal(card.status, 'review')
  assert.match(card.result, /^## /)
  assert.ok(card.result.length > 3)
  const start = reportsOf('start')
  const step = reportsOf('step')
  const final = reportsOf('final')
  assert.deepEqual([start.length, step.length, final.length], [1, 1, 1])
  assert.equal(start[0].taskId, undefined)
  assert.equal(step[0].taskId, undefined)
  assert.equal(final[0].taskId, taskId)
  assert.equal(final[0].text, card.result)
  for (const m of [...start, ...step, ...final]) assert.equal(m.room, undefined, '보고는 전체 방에')
  assert.equal(tut.snapshot().chatRoom, '')
  // 끝내기: 업무 연습은 연습 회사까지 정리한다
  tut.act({ type: 'end' })
  assert.equal(calls.clear, 1)
  assert.equal(allApprovals().length, 0)
  const snap = tut.snapshot()
  assert.equal(snap.hasPractice, false)
  assert.equal(snap.scenario, null)
  assert.deepEqual(snap.completed, ['task'])
  assert.equal(chats().filter((m) => m.isPractice).length, 0)
  tut.stop()
})

test('재시작: 허락 걸음에서 꺼졌으면 이어 가지 않고 정리한다 (해 본 기록은 남김)', () => {
  fresh()
  const { port, allApprovals, calls } = fakeOffice()
  // 이전에 한 번 끝낸 기록을 만든 뒤 다시 시작해 x2에서 멈춘다
  const first = startToApproval(port)
  first.act({ type: 'skipStep' })
  first.act({ type: 'skipStep' })
  first.act({ type: 'skipStep' })
  first.act({ type: 'skipStep' })
  assert.equal(first.snapshot().step, 'done')
  first.start('task')
  first.takeTask({ title: '두 번째', detail: '' })
  assert.equal(first.snapshot().step, 'x2')
  assert.equal(allApprovals().length, 1)
  first.stop()
  const clearsBefore = calls.clear
  const again = new Tutorial(port)
  again.load()
  assert.equal(calls.clear, clearsBefore + 1)
  assert.equal(allApprovals().length, 0)
  const snap = again.snapshot()
  assert.equal(snap.scenario, null)
  assert.equal(snap.step, null)
  assert.deepEqual(snap.completed, ['task'])
  assert.equal(snap.hasPractice, false)
  again.stop()
})

test('재시작: 축하 화면(done)에서 꺼졌으면 정리하지 않고 그대로', () => {
  fresh()
  const { port, calls } = fakeOffice()
  const first = startToApproval(port)
  while (first.snapshot().step !== 'done') first.act({ type: 'skipStep' })
  first.stop()
  const clearsBefore = calls.clear
  const again = new Tutorial(port)
  again.load()
  assert.equal(calls.clear, clearsBefore)
  assert.equal(again.snapshot().scenario, 'task')
  assert.equal(again.snapshot().step, 'done')
  assert.equal(again.snapshot().hasPractice, true)
  again.stop()
})

test('takeTask: 맡기기 걸음(x1)에서만 연습 카드로 받는다 — 담당은 리드·진행 중, 만들 때는 담당 없이', () => {
  fresh()
  const { port, tasks, taskInputs } = fakeOffice()
  const tut = new Tutorial(port)
  tut.load()
  assert.equal(tut.takeTask({ title: '시작 전', detail: '' }), null, '연습 밖')
  tut.start('task')
  const task = tut.takeTask({ title: '  로그인 화면  ', detail: '자세히' })
  assert.ok(task)
  assert.equal(tasks.size, 1)
  assert.equal(task.id, tut.snapshot().taskId)
  assert.equal(task.title, '로그인 화면')
  assert.equal(task.assigneeId, tut.snapshot().cast!.leadId)
  assert.equal(task.status, 'doing')
  assert.equal(taskInputs.length, 1)
  assert.ok(!('assigneeId' in taskInputs[0]), 'createPracticeTask에 담당을 넘기지 않는다')
  assert.ok(!('start' in taskInputs[0]))
  // x2에서는 더 받지 않는다 (office가 원래대로 처리)
  assert.equal(tut.snapshot().step, 'x2')
  assert.equal(tut.takeTask({ title: '또', detail: '' }), null)
  assert.equal(tasks.size, 1)
  assert.equal(tut.snapshot().step, 'x2')
  tut.stop()
})

test('알 수 없는 허락 id는 받지 않는다 — false, 걸음 그대로', () => {
  fresh()
  const { port, allApprovals } = fakeOffice()
  const tut = new Tutorial(port)
  tut.load()
  tut.start('task')
  assert.equal(tut.takeApproval('다른-id', true), false, '허락이 없는 걸음')
  tut.takeTask({ title: '로그인', detail: '' })
  assert.equal(tut.takeApproval('다른-id', true), false)
  assert.equal(tut.takeApproval('다른-id', false), false)
  assert.equal(tut.snapshot().step, 'x2')
  assert.equal(allApprovals().length, 1)
  tut.stop()
})

test('연습 직원: 업무 연습은 1명, 회의 연습은 3명 — 업무 연습 도중 회의 연습을 시작하면 정리하고 3명', () => {
  fresh()
  const a = fakeOffice()
  const task = new Tutorial(a.port)
  task.load()
  task.start('task')
  assert.equal(a.calls.hire, 1)
  assert.equal(a.staff.size, 1)
  const cast = task.snapshot().cast!
  assert.equal(cast.designerId, null)
  assert.equal(cast.devId, null)
  task.takeTask({ title: '로그인', detail: '' })
  assert.equal(a.allApprovals().length, 1)
  task.start('meeting')
  assert.equal(a.calls.clear, 1)
  assert.equal(a.staff.size, 3)
  assert.equal(a.allApprovals().length, 0, '회의 연습엔 허락이 없다')
  assert.ok(task.snapshot().cast!.designerId && task.snapshot().cast!.devId)
  assert.equal(task.snapshot().taskId, null)
  task.stop()

  fresh()
  const b = fakeOffice()
  const meeting = new Tutorial(b.port)
  meeting.load()
  meeting.start('meeting')
  assert.equal(b.calls.hire, 3)
  assert.equal(b.staff.size, 3)
  meeting.stop()
})

test('같은 걸음의 효과를 다시 돌려도 보고 글은 두 번 올라가지 않는다', () => {
  fresh()
  const { port, allApprovals } = fakeOffice()
  const tut = startToApproval(port)
  tut.takeApproval(allApprovals()[0].id, true)
  tut.act({ type: 'showNow' })
  assert.equal(tut.snapshot().step, 'x3wait')
  const count = () => chats().filter((m) => m.isReport).length
  assert.equal(count(), 2, '착수·중간 보고')
  // 다시 켤 때처럼 지금 걸음에 들어올 때 한 일을 한 번 더 돌린다 (업무 연습은 재시작 때 정리되므로 run을 직접 부른다)
  const run = (tut as unknown as { run: (effects: unknown[]) => void }).run.bind(tut)
  run([
    { kind: 'work', phase: 'start' },
    { kind: 'report', report: 'start' },
    { kind: 'report', report: 'step' },
  ])
  run([
    { kind: 'report', report: 'start' },
    { kind: 'report', report: 'step' },
  ])
  assert.equal(count(), 2)
  assert.deepEqual([reportsOf('start').length, reportsOf('step').length], [1, 1])
  tut.act({ type: 'showNow' })
  assert.equal(count(), 3)
  assert.equal(reportsOf('final').length, 1)
  ;(tut as Tut).stop()
})
