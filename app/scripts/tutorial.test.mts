// 연습 튜토리얼 모의 진행 엔진 단위 테스트 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DONE_STEP,
  endTutorial,
  enterEffects,
  IDLE_TUTORIAL,
  mainProgress,
  onEvent,
  remainingWait,
  skipStep,
  startScenario,
  stepsOf,
  TUTORIAL_REWARD,
  tutorialSnapshot,
  wantsApproval,
  type TutorialEvent,
  type TutorialState,
  type Transition,
} from '../src/shared/tutorial.ts'

const NOW = 1_000_000

/** 이벤트를 차례로 넣어 본다 (받아들이지 않은 이벤트가 있으면 실패) */
function play(state: TutorialState, events: TutorialEvent[]) {
  const effects: Transition['effects'] = []
  for (const event of events) {
    const tr = onEvent(state, event, NOW)
    assert.ok(tr, `${state.step}에서 ${JSON.stringify(event)}를 받아야 한다`)
    state = tr.state
    effects.push(...tr.effects)
  }
  return { state, effects }
}

const kinds = (effects: Transition['effects']) => effects.map((e) => e.kind).filter((k) => k !== 'bubbles')
const reports = (effects: Transition['effects']) => effects.flatMap((e) => (e.kind === 'report' ? [e.report] : []))
const at = (step: string): TutorialState => ({ scenario: 'task', step, stepAt: NOW, completed: [], reward: 0 })

test('업무 맡기기: 맡기기 → 허용 → 착수 보고 → 중간 보고 → 결과 열기에서 완료, 보상을 준다', () => {
  const start = startScenario(IDLE_TUTORIAL, 'task', NOW)
  assert.equal(start.state.step, 'x1')
  const { state, effects } = play(start.state, [{ type: 'taskCreated' }, { type: 'approved' }, { type: 'timer' }, { type: 'timer' }, { type: 'resultOpened' }])
  assert.equal(state.step, DONE_STEP)
  assert.deepEqual(state.completed, ['task'])
  assert.equal(state.reward, TUTORIAL_REWARD)
  // 보고는 들어갈 때마다 앞 보고까지 다시 맞춘다 (구동부가 두 번 올리지 않는다)
  assert.deepEqual(reports(effects), ['start', 'start', 'step', 'start', 'step', 'final'])
  assert.deepEqual(effects.find((e) => e.kind === 'complete'), { kind: 'complete', scenario: 'task', amount: TUTORIAL_REWARD })
})

test('업무 맡기기 대본: 걸음 순서·넘어가는 조건·효과 종류 (AI를 부르는 효과 없음)', () => {
  assert.deepEqual(
    stepsOf('task').map((st) => st.id),
    ['x1', 'x2', 'x2wait', 'x3wait', 'x4'],
  )
  assert.deepEqual(
    stepsOf('task').map((st) => st.until),
    ['taskCreated', 'approved', 'timer', 'timer', 'resultOpened'],
  )
  const kindsInScript = stepsOf('task').flatMap((st) => [...(st.enter ?? []), ...(st.skip ?? [])].map((e) => e.kind))
  for (const k of kindsInScript) assert.ok(['makeTask', 'work', 'report'].includes(k), k)
  // 허락 걸음은 x2 하나
  assert.deepEqual(
    stepsOf('task').filter((st) => st.approval).map((st) => st.id),
    ['x2'],
  )
})

test('진행 표시: 직접 하는 단계만 센다 — 업무 연습 4단계, 기다리는 단계는 앞 번호', () => {
  assert.deepEqual(mainProgress('task', 'x1'), { n: 1, total: 4 })
  assert.deepEqual(mainProgress('task', 'x2'), { n: 2, total: 4 })
  assert.deepEqual(mainProgress('task', 'x2wait'), { n: 2, total: 4 })
  assert.deepEqual(mainProgress('task', 'x3wait'), { n: 3, total: 4 })
  assert.deepEqual(mainProgress('task', 'x4'), { n: 4, total: 4 })
  assert.deepEqual(mainProgress('meeting', 'b1'), { n: 1, total: 5 })
  assert.deepEqual(mainProgress('meeting', 'b2say2'), { n: 2, total: 5 })
})

test('wantsApproval: 허락 걸음(x2)에서만 true — 다른 걸음·축하 화면·연습 밖은 false', () => {
  for (const st of stepsOf('task')) assert.equal(wantsApproval(at(st.id)), st.id === 'x2', st.id)
  let s = startScenario(IDLE_TUTORIAL, 'meeting', NOW).state
  for (let i = 0; i < stepsOf('meeting').length; i++) {
    assert.equal(wantsApproval(s), false, s.step!)
    s = skipStep(s, NOW)!.state
  }
  assert.equal(wantsApproval(at(DONE_STEP)), false)
  assert.equal(wantsApproval(IDLE_TUTORIAL), false)
})

test('회의 열기: 발언 3개 → 정리 → 결정을 할 일 카드로 → 끝', () => {
  const start = startScenario(IDLE_TUTORIAL, 'meeting', NOW)
  const { state, effects } = play(start.state, [
    { type: 'view', view: 'meeting' },
    { type: 'meetingStarted' },
    { type: 'timer' },
    { type: 'timer' },
    { type: 'timer' },
    { type: 'timer' },
    { type: 'todosCreated' },
    { type: 'view', view: 'board' },
    { type: 'finish' },
  ])
  assert.equal(state.step, DONE_STEP)
  const talks = effects.flatMap((e) => (e.kind === 'talk' ? [e.count] : []))
  assert.deepEqual(talks, [1, 2, 3, 3])
  assert.deepEqual(kinds(effects).slice(-2), ['wrapMeeting', 'complete'])
})

test('지금 단계와 상관없는 일·다른 화면은 무시한다 (막지 않고 그대로)', () => {
  const { state } = startScenario(IDLE_TUTORIAL, 'task', NOW)
  assert.equal(onEvent(state, { type: 'view', view: 'inbox' }, NOW), null)
  assert.equal(onEvent(state, { type: 'approved' }, NOW), null, 'x1에서 허용은 받지 않는다')
  assert.equal(onEvent(state, { type: 'resultOpened' }, NOW), null)
  assert.equal(onEvent(state, { type: 'timer' }, NOW), null)
  assert.equal(onEvent(at('x2'), { type: 'taskCreated' }, NOW), null, 'x2에서 또 맡겨도 넘어가지 않는다')
  assert.equal(onEvent(at('x3wait'), { type: 'resultOpened' }, NOW), null)
  assert.equal(onEvent(IDLE_TUTORIAL, { type: 'view', view: 'board' }, NOW), null)
})

test('건너뛰기: 사용자 대신 누를 일을 먼저 하고 다음 단계로', () => {
  const x1 = startScenario(IDLE_TUTORIAL, 'task', NOW).state
  const x2 = skipStep(x1, NOW)!
  assert.equal(x2.state.step, 'x2')
  // 대신 맡긴 카드가 먼저, 그다음 x2에 들어올 때 카드 맞추기
  assert.deepEqual(kinds(x2.effects), ['makeTask', 'makeTask'])
  const x2wait = skipStep(x2.state, NOW)!
  assert.equal(x2wait.state.step, 'x2wait')
  assert.deepEqual(kinds(x2wait.effects), ['work', 'report'])
  assert.deepEqual(reports(x2wait.effects), ['start'])
  const x3wait = skipStep(x2wait.state, NOW)!
  assert.equal(x3wait.state.step, 'x3wait')
  assert.deepEqual(reports(x3wait.effects), ['start', 'step'])
  const x4 = skipStep(x3wait.state, NOW)!
  assert.equal(x4.state.step, 'x4')
  assert.deepEqual(kinds(x4.effects), ['work', 'report', 'report', 'report'])
  assert.deepEqual(x4.effects[0], { kind: 'work', phase: 'done' })
  const done = skipStep(x4.state, NOW)!
  assert.equal(done.state.step, DONE_STEP)
  assert.deepEqual(kinds(done.effects), ['complete'])
  // 축하 화면에서는 더 건너뛸 단계가 없다
  assert.equal(skipStep(done.state, NOW), null)
  let s = startScenario(IDLE_TUTORIAL, 'meeting', NOW).state
  for (let i = 0; i < stepsOf('meeting').length; i++) s = skipStep(s, NOW)!.state
  assert.equal(s.step, DONE_STEP)
  assert.equal(skipStep(s, NOW), null)
})

test('보상은 시나리오마다 처음 끝낼 때 한 번', () => {
  const finish = (state: TutorialState) => {
    let s = startScenario(state, 'task', NOW).state
    while (s.step !== DONE_STEP) s = skipStep(s, NOW)!.state
    return s
  }
  const first = finish(IDLE_TUTORIAL)
  assert.equal(first.reward, TUTORIAL_REWARD)
  const again = finish(endTutorial(first))
  assert.equal(again.reward, 0)
  assert.deepEqual(again.completed, ['task'])
  assert.deepEqual(enterEffects(again).find((e) => e.kind === 'complete'), { kind: 'complete', scenario: 'task', amount: 0 })
})

test('대기 단계: 남은 시간 · 지난 시간이 넘으면 0 · 다른 단계는 null', () => {
  const s = play(startScenario(IDLE_TUTORIAL, 'task', NOW).state, [{ type: 'taskCreated' }, { type: 'approved' }]).state
  assert.equal(s.step, 'x2wait')
  assert.equal(remainingWait(s, NOW + 1_000), 3_000)
  assert.equal(remainingWait(s, NOW + 60_000), 0)
  const x3 = play(s, [{ type: 'timer' }]).state
  assert.equal(x3.step, 'x3wait')
  assert.equal(remainingWait(x3, NOW + 1_000), 5_000)
  assert.equal(remainingWait(startScenario(IDLE_TUTORIAL, 'task', NOW).state, NOW), null)
  assert.equal(remainingWait(at('x2'), NOW), null)
  assert.equal(remainingWait(at('x4'), NOW), null)
})

test('다시 켜면 지금 단계 효과를 한 번 더 (말풍선은 단계마다 통째로 맞춘다)', () => {
  const s = play(startScenario(IDLE_TUTORIAL, 'meeting', NOW).state, [{ type: 'view', view: 'meeting' }, { type: 'meetingStarted' }, { type: 'timer' }]).state
  assert.equal(s.step, 'b2say2')
  assert.deepEqual(enterEffects(s), [
    { kind: 'talk', count: 2 },
    { kind: 'bubbles', lines: { designer: 'tutorial.meeting.say.designer' } },
  ])
  assert.deepEqual(enterEffects(at('x2')), [{ kind: 'makeTask' }, { kind: 'bubbles', lines: { lead: 'tutorial.task.x2.bubble' } }])
  // 끝내면 시나리오는 비우고 해 본 기록만 남는다
  const ended = endTutorial({ ...s, completed: ['task'] })
  assert.deepEqual(ended, { ...IDLE_TUTORIAL, completed: ['task'] })
  assert.deepEqual(enterEffects(ended), [])
})

test('스냅샷: 지금 단계의 안내·조건·대기 시간', () => {
  const s = play(startScenario(IDLE_TUTORIAL, 'task', NOW).state, [{ type: 'taskCreated' }, { type: 'approved' }]).state
  const snap = tutorialSnapshot(s, { hasPractice: true, cast: null, taskId: 't1', meetingId: null, chatRoom: '' })
  assert.equal(snap.hint, 'tutorial.task.x2wait.hint')
  assert.equal(snap.until, 'timer')
  assert.equal(snap.waitMs, 4_000)
  assert.equal(snap.taskId, 't1')
  assert.equal(tutorialSnapshot(at('x4'), { hasPractice: true, cast: null, taskId: 't1', meetingId: null, chatRoom: '' }).until, 'resultOpened')
  const b4 = tutorialSnapshot({ scenario: 'meeting', step: 'b4', stepAt: NOW, completed: [], reward: 0 }, { hasPractice: true, cast: null, taskId: null, meetingId: 'm1', chatRoom: null })
  assert.equal(b4.view, 'board')
  assert.equal(b4.note, 'tutorial.meeting.b4.note')
})

test('대본 시간 예산: 업무 맡기기 대기 10초(착수 4초 + 중간 6초) · 회의 열기 대기 15초', () => {
  const waits = (scenario: 'task' | 'meeting') => stepsOf(scenario).reduce((sum, st) => sum + (st.waitMs ?? 0), 0)
  assert.equal(waits('task'), 10_000)
  assert.equal(waits('meeting'), 15_000)
})
