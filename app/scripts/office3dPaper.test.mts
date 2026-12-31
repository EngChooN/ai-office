// 주간 신문과 조언 한 줄 — 지면의 숫자가 업무 기록과 같은지, 특집·제목·코너가 겹치지 않는지, 조언이 하루 한 번인지
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advicesOf, closeAdvice, EMPTY_ADVICE, nextAdvice, type AdviceIn } from '../src/shared/office3dAdvice.ts'
import { addSpots, doneTops, freshNews, hasAllKinds, mondayOf, PAPER_MAX, pressRun, QUIPS, REAL_CORNERS, SPECIALS, TITLES, weekPaper, type News3d, type Paper3d, type PaperIn } from '../src/shared/office3dPaper.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import type { Lab, Meeting, Task } from '../src/shared/types.ts'

const DAY = 86_400_000
const HOUR = 3_600_000
/** 2026-03-02 월요일 */
const START = new Date(2026, 2, 2).getTime()
const weekAt = (n: number) => new Date(2026, 2, 2 + 7 * n).getTime()
const staff = ['yun', 'min', 'jiho'].map((id, i) => ({ id, name: id, avatar: i, hiredAt: START - 90 * DAY }))
const task = (id: string, at: number, more: Partial<Task> = {}): Task => ({ id, title: `일 ${id}`, detail: '', assigneeId: 'yun', labId: null, teamId: null, status: 'done', result: '끝', createdAt: at - DAY, updatedAt: at, history: [{ state: 'done', at }], ...more }) as Task
const base = (more: Partial<PaperIn> = {}): PaperIn => ({ doc: { rooms: [], grades: {}, founded: '2026-02-11' }, level: 5, staff, tasks: [], meetings: [], labs: [], sites: [], bought: [], answers: [], ...more })
const news = (input = base()): News3d => freshNews(input, '')

test('신문의 숫자는 업무 기록과 같다: 나눠 맡긴 일은 하나, 연습과 그만둔 일은 빼고, 끝낸 때는 기록으로', () => {
  const at = weekAt(0) + 2 * DAY + 15 * HOUR
  const tasks = [
    task('a', at),
    // 끝낸 뒤 제목을 고쳐 updatedAt만 이번 주가 된 카드는 세지 않는다
    task('b', at - 7 * DAY, { updatedAt: at }),
    task('c', at + HOUR),
    task('kid', at, { parentId: 'c' }),
    task('try', at, { isPractice: true }),
    task('d', at + 2 * DAY),
    task('open', at, { status: 'doing' }),
  ]
  const paper = weekPaper(base({ tasks }), news(), [], weekAt(1), weekAt(1))!
  assert.equal(paper.done, 3)
  assert.equal(paper.done, doneTops(tasks).filter((x) => x.at >= paper.from && x.at < paper.to).length)
})

test('한 주 기록을 넘으면 기록 특집: 요일 막대의 합과 한 번에 통과가 맞는다', () => {
  const tasks: Task[] = []
  ;[2, 3].forEach((n, w) => Array.from({ length: n }, (_, i) => tasks.push(task(`${w}-${i}`, weekAt(w) + i * DAY + 10 * HOUR))))
  for (let i = 0; i < 5; i++) tasks.push(task(`new-${i}`, weekAt(2) + (i < 3 ? 3 : 4) * DAY + 15 * HOUR + i * 60_000, i === 0 ? { history: [{ state: 'queued', at: weekAt(2), note: 'rework' }, { state: 'done', at: weekAt(2) + 3 * DAY + 15 * HOUR }] } : {}))
  const paper = weekPaper(base({ tasks }), news(), [], weekAt(3), weekAt(3))!
  assert.equal(paper.kind, 'record')
  assert.ok(paper.lead.kind === 'record')
  assert.deepEqual([paper.lead.span, paper.lead.n, paper.lead.was, paper.lead.once], ['week', 5, 3, 4])
  assert.deepEqual(paper.lead.days, [0, 0, 0, 3, 2, 0, 0])
  assert.deepEqual(paper.lead.peak, { day: 3, hour: 15 })
})

test('일도 꾸미기도 없던 주에는 나오지 않고, 소식이 적으면 엽서로 나온다', () => {
  assert.equal(weekPaper(base(), news(), [], weekAt(1), weekAt(1)), null)
  const thin = weekPaper(base({ tasks: [task('a', weekAt(0) + DAY)] }), news(), [], weekAt(1), weekAt(1))!
  assert.equal(thin.kind, 'card')
  assert.ok(thin.corners.length <= 1)
})

/** 8주보다 길게, 주마다 다른 일이 있는 회사 */
function run(weeks: number): Paper3d[] {
  let papers: Paper3d[] = []
  const tasks: Task[] = []
  const meetings: Meeting[] = []
  const bought: { ts: number; label: string }[] = []
  let kept: News3d | undefined
  const rooms: PaperIn['doc']['rooms'] = []
  for (let w = 0; w < weeks; w++) {
    const at = weekAt(w) + 10 * HOUR
    for (let i = 0; i < 3 + (w % 4); i++) tasks.push(task(`${w}-${i}`, at + (i % 5) * DAY, { assigneeId: staff[(w + i) % 3].id }))
    tasks.push(task(`${w}-kid`, at, { parentId: `${w}-0`, assigneeId: staff[(w + 1) % 3].id }))
    if (w % 2) meetings.push({ id: `m${w}`, topic: `주제 ${w}`, participantIds: ['yun', 'min'], messages: [], rounds: 1, status: 'done', summary: '', createdAt: at, decisions: [{ id: 'd', askedBy: 'yun', askedByName: 'yun', question: '?', options: [], answer: '좋아요', ts: at }] })
    if (w % 3 === 0) bought.push({ ts: at, label: '구매: 소파' })
    if (w === 4) rooms.push({ id: 'r1', floor: 2, kind: 'gym', r: [0, 0, 4, 4] })
    const input = base({ tasks, meetings, bought, answers: [{ asked: at, at: at + 5000 }, { asked: at, at: at + 9000 }], doc: { rooms: [...rooms], grades: {}, founded: '2020-02-11', wishes: { day: '', open: [{ id: 'jiho', kind: 'plant' }], done: {} } } })
    // 월요일 아침에 켜고, 같은 주에 다시 켜도 한 부만 나온다
    const got = pressRun(input, kept, papers, weekAt(w + 1) + 9 * HOUR)
    if (got) ({ news: kept, papers } = got)
    assert.equal(pressRun(input, kept, papers, weekAt(w + 1) + 2 * DAY)?.papers.filter((p) => p.kind !== 'extra').length ?? papers.filter((p) => p.kind !== 'extra').length, papers.filter((p) => p.kind !== 'extra').length)
  }
  return papers.toReversed()
}

test('여러 주를 이어 만들어도 같은 특집이 두 주 연달아 나오지 않고, 최근 여덟 부에 같은 제목이 없다', () => {
  const all = run(20)
  const weekly = all.filter((p) => p.kind !== 'extra')
  assert.equal(weekly.length, 20)
  weekly.forEach((p, i) => i && p.kind !== 'card' && assert.notEqual(p.kind, weekly[i - 1].kind, `${i}번째`))
  for (const kind of SPECIALS) assert.ok(weekly.some((p) => p.kind === kind), `${kind} 특집이 한 번도 없다`)
  all.forEach((p, i) => {
    const near = all.slice(Math.max(0, i - 7), i).map((q) => `${q.title.set}.${q.title.v}`)
    assert.ok(!near.includes(`${p.title.set}.${p.title.v}`), `${i}번째 제목이 겹친다`)
    // 한 번 나온 코너는 세 부 동안 쉰다
    const seen = new Set(all.slice(Math.max(0, i - 3), i).flatMap((q) => q.corners.map((c) => c.key)))
    for (const c of p.corners) assert.ok(!seen.has(c.key), `${i}번째 ${c.key}`)
    assert.ok(p.corners.length <= 3)
  })
  assert.deepEqual(all.map((p) => p.no), all.map((_, i) => i + 1))
  assert.ok(weekly.filter((p) => p.corners.some((c) => (REAL_CORNERS as readonly string[]).includes(c.key))).length > 10)
})

test('조용한 주가 여덟 번 이어져도 엽서 제목이 겹치지 않는다', () => {
  let papers: Paper3d[] = []
  for (let w = 0; w < 8; w++) {
    const p = weekPaper(base({ tasks: [task(`q${w}`, weekAt(w) + DAY)] }), news(), papers, weekAt(w + 1), weekAt(w + 1))!
    papers = [p, ...papers]
  }
  assert.equal(new Set(papers.map((p) => `${p.title.set}.${p.title.v}`)).size, 8)
})

test('끝낸 프로젝트가 1면에 오르고, 뒤에 일을 더해도 같은 이야기를 또 싣지 않는다', () => {
  const labs = [{ id: 'l', name: '빵집 예약 앱', color: '', goal: '', cwd: null, leadId: null, memberIds: [], endedAt: weekAt(0) + 5 * DAY }] as Lab[]
  const tasks = [0, 1, 2].map((i) => task(`s${i}`, weekAt(0) + i * DAY + HOUR, { labId: 'l', ...(i === 1 ? { requests: [{ id: 'x', kind: 'edit', text: '예약 버튼을 더 크게', at: 1, toStaffId: null, state: 'done' }] as Task['requests'] } : {}) }))
  const first = weekPaper(base({ tasks, labs }), news(), [], weekAt(1), weekAt(1))!
  assert.ok(first.lead.kind === 'work')
  assert.deepEqual([first.lead.name, first.lead.steps, first.lead.word], ['빵집 예약 앱', 3, '예약 버튼을 더 크게'])
  const again = weekPaper(base({ tasks: [...tasks, task('s9', weekAt(2) + DAY, { labId: 'l' })], labs: [{ ...labs[0], endedAt: weekAt(2) + 2 * DAY }] }), news(), [first], weekAt(3), weekAt(3))!
  assert.ok(again.lead.kind !== 'work' || again.lead.name !== '빵집 예약 앱')
})

test('호외: 100일·레벨·계절은 월요일을 기다리지 않고 한 번만 나온다', () => {
  const day = new Date(2026, 4, 22, 9).getTime() // 2026-02-11부터 100일째
  const input = base({ tasks: [task('a', day - 40 * DAY)] })
  const first = pressRun(input, news(input), [], day)!
  const extra = first.papers.find((p) => p.kind === 'extra')!
  assert.ok(extra.lead.kind === 'extra' && extra.lead.what === 'days' && extra.lead.n === 100)
  assert.equal(extra.lead.total, 1)
  assert.equal(pressRun(input, first.news, first.papers, day + HOUR), null)
  // 이미 높은 레벨로 시작한 회사에는 지난 레벨을 알리지 않는다
  assert.ok(!pressRun(base({ level: 12, doc: { rooms: [], grades: {} } }), undefined, [], day)!.papers.length)
  const up = pressRun({ ...input, level: 10 }, first.news, first.papers, day + 2 * HOUR)!
  assert.ok(up.papers[0].lead.kind === 'extra' && up.papers[0].lead.what === 'level')
  assert.equal(up.news.level, 10)
  assert.equal(up.news.unread[0], up.papers[0].id)
})

test('놀이 기구 이용 수는 정상 값만 더하고, 보관은 1년 치까지', () => {
  const n = addSpots(addSpots(news(), { yoga: 2 }), { yoga: 3, 'a b': 1, x: -1, y: 1.5, z: 9999 })
  assert.deepEqual(n.spots, { yoga: 5 })
  assert.ok(hasAllKinds(['work', 'people', 'office', 'record', 'extra']) && !hasAllKinds(['work', 'extra']))
  assert.ok(PAPER_MAX >= 52)
})

test('제목과 한마디는 준비한 가짓수만큼 사전에 있다', () => {
  const has = (key: string) => assert.ok(Object.hasOwn(DICT, key), key)
  for (const [set, n] of Object.entries(TITLES)) for (let i = 1; i <= n; i++) has(`d3.head.${set}.${i}`)
  for (const k of ['people', 'office', 'card'] as const) for (let i = 1; i <= QUIPS[k]; i++) has(`d3.paper.quip.${k}.${i}`)
  for (const k of ['talk', 'ask'] as const) for (let i = 1; i <= QUIPS[k]; i++) [has(`d3.corner.${k}.${i}.q`), has(`d3.corner.${k}.${i}.a`)]
  for (let i = 1; i <= QUIPS.comic; i++) has(`d3.corner.comic.${i}`)
  for (const s of ['sun', 'wind', 'rain']) for (let i = 1; i <= QUIPS.sky; i++) has(`d3.corner.sky.${s}.${i}`)
  assert.ok(Object.entries(TITLES).every(([, n]) => n >= 5))
  assert.equal(mondayOf(new Date(2026, 2, 8, 23).getTime()), START)
})

// ── 조언 ──

const now = weekAt(3)
const crew = [{ id: 'yun', name: '윤서', status: 'working' as const }, { id: 'min', name: '민재', status: 'idle' as const }]
const adv = (more: Partial<AdviceIn>): AdviceIn => ({ tasks: [], staff: crew, sites: [], starts: undefined, budget: null, now, ...more })
const live = (id: string, status: Task['status'], more: Partial<Task> = {}) => task(id, now - 2 * DAY, { status, result: '', history: [], ...more })

test('조언은 급한 순서로 고르고, 허락을 기다리는 일은 말하지 않는다', () => {
  const tasks = [
    live('stop', 'doing', { assigneeId: 'min' }),
    ...['a', 'b', 'c'].map((id) => live(id, 'review', { assigneeId: 'min' })),
    ...['d', 'e', 'f', 'g'].map((id) => live(id, 'todo')),
    live('s1', 'todo', { labId: 'l', assigneeId: null }),
  ]
  const all = advicesOf(adv({ tasks, budget: 0.83, sites: [{ id: 'l', name: '빵집', isEnded: false }], starts: { l: { key: 'app', at: 1, steps: ['s1'], paid: [] } } as never }))
  assert.deepEqual(all.map((a) => a.key), ['stuck', 'review', 'load', 'budget', 'goal'])
  assert.deepEqual(advicesOf(adv({ tasks: [live('x', 'doing', { assigneeId: 'min', work: { state: 'awaitingUser', waitingSince: 1, reviewCommit: null } })] })), [])
  // 직원이 일하는 중이면 멈춘 것이 아니다
  assert.deepEqual(advicesOf(adv({ tasks: [live('x', 'doing')] })), [])
  assert.deepEqual(advicesOf(adv({ budget: 0.79 })), [])
})

test('같은 조언은 하루에 한 번만 나온다', () => {
  const all = advicesOf(adv({ tasks: ['a', 'b', 'c'].map((id) => live(id, 'review')), budget: 0.9 }))
  let log = nextAdvice(EMPTY_ADVICE, all, '2026-03-23')
  assert.equal(log.now, 'review')
  assert.equal(nextAdvice(log, all, '2026-03-23'), log)
  log = nextAdvice(closeAdvice(log), all, '2026-03-23')
  assert.equal(log.now, 'budget')
  log = closeAdvice(log)
  assert.equal(nextAdvice(log, all, '2026-03-23').now, null)
  // 해결됐다가 다시 쌓여도 그날은 다시 말하지 않는다
  let next = nextAdvice(EMPTY_ADVICE, all, '2026-03-24')
  next = nextAdvice(next, [], '2026-03-24')
  assert.equal(nextAdvice(next, all.slice(0, 1), '2026-03-24').now, null)
  assert.equal(nextAdvice(next, all, '2026-03-25').now, 'review')
})
