// 메모 저장과 업무 잇기 (docs/specs/memo.md 3·9절) — 버전 거절·한 번에 한 기기·지운 메모 30일·일 시키기(일부 실패·두 번 시키기)·
// 업무 지움/그만두기/합치기에 따른 표시·고친 글 보내기를 실제 Office와 저장소로 확인한다 (taskThread.office.test.mts와 같은 방식, 엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'memo-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
const g = globalThis as unknown as { __electron: unknown }
let userData = ''
g.__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { MemoService } = await import('../src/main/memo.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
const { MEMO_LIMITS } = await import('../src/shared/memo.ts')
const { METHOD_ACCESS } = await import('../src/shared/workspace.ts')
const { V2_METHODS } = await import('../src/main/remote/v2.ts')
const { OFFICE_METHODS, OFFICE_EVENTS } = await import('../src/shared/officeApiShape.ts')
type Task = import('../src/shared/types.ts').Task
type MemoLine = import('../src/shared/memo.ts').MemoLine
type MemoChangedEvent = import('../src/shared/memo.ts').MemoChangedEvent
type MemoHost = import('../src/main/memo.ts').MemoHost

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
  }
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1]) {
    super.send(text, attachments)
    this.sent.push(text)
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
  sdk(m: Record<string, unknown>) {
    ;(this as unknown as { translate(m: unknown): void }).translate(m)
  }
  init() {
    this.sdk({ type: 'system', subtype: 'init', session_id: `s-${Math.random()}`, terminal_slash_commands: [] })
  }
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const runtimes = new Map<string, FakeClaude>()
let lastRuntime: FakeClaude | null = null
const effectAsks: Promise<unknown>[] = []
const effectAsk = () => {
  const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
  effectAsks.push(p)
  return p
}
let events: MemoChangedEvent[] = []

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  events = []
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.on('memoChanged', (e) => events.push(e))
  office.start()
})
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}
const settle = async () => {
  await new Promise((r) => setTimeout(r, 80))
  await flush()
}
afterEach(async () => {
  office.stop()
  await Promise.allSettled(effectAsks.splice(0))
  await settle()
})

type Priv = { tasks: Map<string, Task>; origins: Map<string, unknown[]>; saveTask(t: Task): void }
const priv = () => office as unknown as Priv
function hire(name: string, teamId: string | null = null) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: teamId as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
/** 담당이 일을 마치고 손이 빈 상태 (검토·완료 칸 카드는 담당이 더는 붙잡고 있지 않다) */
const finishWork = (staffId: string) => priv().origins.delete(staffId)
const card = (id: string) => office.snapshot().tasks.find((x) => x.id === id)

const L = (id: string, kind: MemoLine['kind'], text: string, extra: Partial<MemoLine> = {}): MemoLine => ({ id, kind, indent: 0, text, ...(kind === 'todo' ? { checked: false } : {}), ...extra })
const PC = { deviceId: 'pc-1', deviceKind: 'pc' as const }
const PHONE = { deviceId: 'phone-1', deviceKind: 'phone' as const }

function newNote(id: string, lines: MemoLine[], title = '주간 메모') {
  const r = office.memoSave({ ...PC, id, title, lines, baseVersion: 0 })
  assert.ok(r.ok)
  return r.ok ? r.note : (undefined as never)
}
const detail = (id: string) => office.memoGet(id)!
const viewOf = (noteId: string, linkId: string) => detail(noteId).links.find((v) => v.link.id === linkId)!

// ── 저장 ──────────────────────────────────────────────

test('저장: 새 노트는 버전 1, 고칠 때마다 1씩 오르고, 같은 글을 다시 저장하면 버전이 안 오른다', () => {
  const n1 = newNote('n1', [L('a', 'text', '안녕')])
  assert.equal(n1.version, 1)
  const r2 = office.memoSave({ ...PC, id: 'n1', title: '주간 메모', lines: [L('a', 'text', '안녕하세요')], baseVersion: 1 })
  assert.ok(r2.ok && r2.note.version === 2)
  const r3 = office.memoSave({ ...PC, id: 'n1', title: '주간 메모', lines: [L('a', 'text', '안녕하세요')], baseVersion: 2 })
  assert.ok(r3.ok && r3.note.version === 2)
  assert.deepEqual(
    events.filter((e) => e.kind === 'saved').map((e) => e.version),
    [1, 2],
  )
})

test('저장: 읽은 버전이 다르면 거절하고 최신 글을 돌려준다 (먼저 쓴 글을 덮어쓰지 않는다)', () => {
  newNote('n1', [L('a', 'text', '원래')])
  const first = office.memoSave({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', '내가 고침')], baseVersion: 1 })
  assert.ok(first.ok)
  // 같은 기기가 옛 버전(1)으로 다시 저장 → 거절
  const stale = office.memoSave({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', '늦은 글')], baseVersion: 1 })
  assert.ok(!stale.ok && stale.reason === 'conflict')
  assert.equal(stale.ok ? '' : 'note' in stale && stale.note.lines[0].text, '내가 고침')
  assert.equal(detail('n1').note.lines[0].text, '내가 고침')
})

test('저장: 없는 노트를 옛 버전으로 저장하거나 모양이 틀리면 거절, 너무 길어도 거절', () => {
  assert.deepEqual(office.memoSave({ ...PC, id: 'x', title: '', lines: [], baseVersion: 3 }), { ok: false, reason: 'gone' })
  assert.deepEqual(office.memoSave({ ...PC, id: 'x', title: '', lines: [L('a', 'text', ''), L('a', 'text', '')], baseVersion: 0 }), { ok: false, reason: 'invalid' })
  assert.deepEqual(office.memoSave({ ...PC, id: 'x', title: '', lines: [L('a', 'text', 'ㄱ'.repeat(MEMO_LIMITS.noteChars + 1))], baseVersion: 0 }), { ok: false, reason: 'tooLong' })
  assert.equal(office.memoList().length, 0)
})

test('한 번에 한 기기: 쓰는 중이면 다른 기기의 저장은 거절 · 넘겨받기(여기서 쓰기) · 내려놓으면 바로 넘어감', () => {
  newNote('n1', [L('a', 'text', '1')])
  // PC가 쓰는 중 → 휴대폰은 읽기만
  const c = office.memoClaim({ ...PHONE, noteId: 'n1' })
  assert.ok(!c.ok && 'isHandoff' in c && !c.isHandoff && c.claim.deviceKind === 'pc')
  const blocked = office.memoSave({ ...PHONE, id: 'n1', title: '', lines: [L('a', 'text', '폰 글')], baseVersion: 1 })
  assert.ok(!blocked.ok && blocked.reason === 'claimed')
  // [여기서 쓰기] → 쓰던 PC에 저장·내려놓기를 요청한 상태
  const take = office.memoClaim({ ...PHONE, noteId: 'n1', takeOver: true })
  assert.ok(!take.ok && 'isHandoff' in take && take.isHandoff)
  // 쓰던 PC는 그 사이에도 마지막 저장을 할 수 있다 — 글을 잃지 않는다
  const last = office.memoSave({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', 'PC 마지막 글')], baseVersion: 1 })
  assert.ok(last.ok)
  office.memoRelease('n1', PC)
  const got = office.memoClaim({ ...PHONE, noteId: 'n1', takeOver: true })
  assert.ok(got.ok)
  // 넘겨받은 순간의 최신 글을 받는다
  assert.equal(got.ok && got.note.lines[0].text, 'PC 마지막 글')
  assert.equal(detail('n1').claim?.deviceId, 'phone-1')
  const pcBlocked = office.memoSave({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', 'x')], baseVersion: 2 })
  assert.ok(!pcBlocked.ok && pcBlocked.reason === 'claimed')
})

// 시간을 직접 움직이는 가짜 host — 30초·3초·30일 규칙
function timed() {
  let now = 1_000_000
  const log: MemoChangedEvent[] = []
  const host = {
    now: () => now,
    task: () => undefined,
    staff: () => undefined,
    isWaitingTurn: () => false,
    isHeld: () => false,
    createCard: () => assert.fail('사용 안 함'),
    startCard: () => {},
    discardCard: () => {},
    deliverEdit: () => ({ ok: false, reason: 'noTask' }) as const,
    roomTarget: () => ({ ok: false, reason: 'noRoom' }) as const,
    reportRoomOf: () => '',
    roomName: () => null,
    cardRoomOf: () => null,
    changed: (e) => log.push(e),
  } satisfies MemoHost
  const svc = new MemoService(host)
  return { svc, log, advance: (ms: number) => (now += ms), host }
}

test('한 번에 한 기기: 30초 동안 소식이 없으면 풀리고 계속 알리면 유지된다', () => {
  const { svc, advance } = timed()
  svc.save({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', '1')], baseVersion: 0 })
  advance(20_000)
  assert.ok(svc.claim({ ...PC, noteId: 'n1' }).ok) // 20초 뒤 '계속 쓰는 중' → 연장
  advance(20_000)
  assert.ok(!svc.claim({ ...PHONE, noteId: 'n1' }).ok) // 연장 덕에 아직 PC가 쓰는 중
  advance(31_000)
  const r = svc.claim({ ...PHONE, noteId: 'n1' })
  assert.ok(r.ok, '30초가 지나면 저절로 풀린다')
})

test('한 번에 한 기기: 쓰던 기기가 응답이 없으면 3초 뒤 그냥 넘겨받는다', () => {
  const { svc, advance } = timed()
  svc.save({ ...PC, id: 'n1', title: '', lines: [L('a', 'text', '1')], baseVersion: 0 })
  assert.ok(!svc.claim({ ...PHONE, noteId: 'n1', takeOver: true }).ok)
  advance(MEMO_LIMITS.handoffWaitMs - 100)
  assert.ok(!svc.claim({ ...PHONE, noteId: 'n1', takeOver: true }).ok)
  advance(200)
  assert.ok(svc.claim({ ...PHONE, noteId: 'n1', takeOver: true }).ok)
})

test('지운 메모: 지워도 30일 동안 되살릴 수 있고(글·시킨 기록 그대로) 30일이 지나면 사라진다', () => {
  const { svc, advance } = timed()
  svc.save({ ...PC, id: 'n1', title: '메모', lines: [L('a', 'text', '1')], baseVersion: 0 })
  const del = svc.delete('n1')
  assert.ok(del?.deletedAt)
  // 지운 노트는 저장할 수 없다
  assert.equal(svc.save({ ...PC, id: 'n1', title: '', lines: [], baseVersion: 1 }).ok, false)
  assert.ok(svc.list().find((n) => n.id === 'n1')?.deletedAt)
  advance(29 * 24 * 3_600_000)
  assert.equal(svc.restore('n1')?.deletedAt, null)
  assert.equal(svc.get('n1')?.note.lines[0].text, '1')
  svc.delete('n1')
  advance(30 * 24 * 3_600_000 + 1)
  assert.equal(svc.list().length, 0, '30일이 지나면 목록을 읽을 때 완전히 지운다')
  assert.equal(svc.restore('n1'), null)
})

test('지운 메모: 완전히 지우기는 지운 메모에만 되고, 시킨 기록도 함께 지운다', () => {
  newNote('n1', [L('a', 'text', '1')])
  assert.equal(office.memoPurge('n1'), false, '살아 있는 노트는 먼저 지워야 한다')
  office.memoDelete('n1')
  assert.equal(office.memoPurge('n1'), true)
  assert.equal(office.memoGet('n1'), null)
  assert.equal(db.loadMemoLinks().length, 0)
})

// ── 일 시키기 ─────────────────────────────────────────

test('일 시키기: 업무 카드를 만들고 연결 기록을 남기고 담당에게 바로 맡긴다 — 팀은 받는 직원의 팀', async () => {
  const team = office.createTeam('개발팀', '#888')
  const a = hire('정리드', team.id)
  newNote('n1', [L('h', 'heading', '로그인'), L('t', 'todo', '버튼 색 고치기'), L('t1', 'text', '파랑으로', { indent: 1 })])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' })
  assert.ok(r.ok && 'created' in r)
  if (!('created' in r)) return
  assert.equal(r.created.length, 1)
  const c = card(r.created[0].taskId)!
  assert.equal(c.title, '버튼 색 고치기')
  assert.equal(c.assigneeId, a)
  assert.equal(c.teamId, team.id)
  assert.equal(c.status, 'doing')
  assert.match(c.detail, /^메모 「주간 메모」 › 로그인/)
  assert.ok(c.detail.includes('파랑으로'))
  const view = viewOf('n1', r.created[0].linkId)
  assert.deepEqual(view.link.lineIds, ['t', 't1'])
  assert.equal(view.status.state, 'working')
  assert.equal(view.staffName, '정리드')
  assert.ok(events.some((e) => e.kind === 'links' && e.noteId === 'n1'))
})

test('일 시키기: 같은 줄을 두 번 시키면 뒤쪽에서도 막는다 (이미 시킨 줄은 뺀다)', () => {
  const a = hire('정리드')
  newNote('n1', [L('t', 'todo', 'A'), L('u', 'todo', 'B')])
  const first = office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' })
  assert.ok(first.ok)
  const again = office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' })
  assert.deepEqual(again, { ok: false, reason: 'allRejected', rejected: [{ lineId: 't', reason: 'duplicate' }] })
  const mixed = office.memoAssign({ noteId: 'n1', lineIds: ['t', 'u'], staffId: a, mode: 'each' })
  assert.ok(mixed.ok && 'created' in mixed && mixed.created.length === 1 && mixed.rejected[0].reason === 'duplicate')
  assert.equal([...priv().tasks.values()].length, 2, '카드는 줄마다 하나씩만')
})

test('일 시키기: 체크한 줄·연습 직원·없는 직원·고르는 사이 고쳐진 노트는 업무를 만들지 않는다', () => {
  const a = hire('정리드')
  newNote('n1', [L('t', 'todo', 'A', { checked: true })])
  assert.deepEqual(office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' }), { ok: false, reason: 'allRejected', rejected: [{ lineId: 't', reason: 'checked' }] })
  assert.deepEqual(office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: 'nobody', mode: 'each' }), { ok: false, reason: 'noStaff' })
  assert.equal((office.memoAssign({ noteId: 'zz', lineIds: ['t'], staffId: a, mode: 'each' }) as { reason?: string }).reason, 'noNote')
  const stale = office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each', baseVersion: 9 })
  assert.ok(!stale.ok && 'reason' in stale && stale.reason === 'conflict')
  assert.equal(priv().tasks.size, 0)
})

test('일 시키기: 따로따로 여러 장 — 줄마다 카드 1장, 노트 순서대로', () => {
  const a = hire('정리드')
  newNote('n1', [L('x', 'todo', 'A'), L('y', 'todo', 'B'), L('z', 'todo', 'C')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['z', 'x', 'y'], staffId: a, mode: 'each' })
  assert.ok(r.ok && 'created' in r)
  if (!('created' in r)) return
  assert.deepEqual(
    r.created.map((c) => c.title),
    ['A', 'B', 'C'],
  )
  assert.equal(r.total, 3)
})

test('일 시키기: 한 일로 묶으면 카드 1장에 떨어진 줄도 모두 달린다', () => {
  const a = hire('정리드')
  newNote('n1', [L('x', 'todo', 'A'), L('p', 'text', '사이 글'), L('y', 'todo', 'B')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x', 'y'], staffId: a, mode: 'bundle' })
  assert.ok(r.ok && 'created' in r && r.created.length === 1)
  if (!('created' in r)) return
  assert.equal(r.created[0].title, 'A 외 1건')
  assert.deepEqual(viewOf('n1', r.created[0].linkId).link.lineIds, ['x', 'y'])
  assert.equal(viewOf('n1', r.created[0].linkId).link.bundle, true)
})

test('일 시키기: 여러 장 중 일부만 되면 만든 것과 못 만든 것을 나눠 알리고, 남은 줄은 다시 시킬 수 있다', () => {
  const a = hire('정리드')
  newNote('n1', [L('x', 'todo', 'A'), L('y', 'todo', 'B'), L('z', 'todo', 'C')])
  // 두 번째 카드를 만들 때 실패하게 한다
  const real = (office as unknown as { createTask: OfficeT['createTask'] }).createTask.bind(office)
  let n = 0
  ;(office as unknown as { createTask: OfficeT['createTask'] }).createTask = (input) => {
    if (++n === 2) throw new Error('카드 저장 실패')
    return real(input)
  }
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x', 'y', 'z'], staffId: a, mode: 'each' })
  ;(office as unknown as { createTask: OfficeT['createTask'] }).createTask = real
  assert.ok('created' in r)
  if (!('created' in r)) return
  assert.equal(r.ok, false)
  assert.equal(r.total, 3)
  assert.deepEqual(
    r.created.map((c) => c.title),
    ['A'],
  )
  assert.deepEqual(
    r.failed.map((f) => [f.lineIds, f.reason]),
    [
      [['y'], 'error'],
      [['z'], 'notStarted'],
    ],
  )
  // 만든 것만 시킨 줄이다 — 남은 줄은 그대로 시킬 수 있다
  const retry = office.memoAssign({ noteId: 'n1', lineIds: ['x', 'y', 'z'], staffId: a, mode: 'each' })
  assert.ok(retry.ok && 'created' in retry)
  if (!('created' in retry)) return
  assert.deepEqual(
    retry.created.map((c) => c.title),
    ['B', 'C'],
  )
  assert.deepEqual(retry.rejected, [{ lineId: 'x', reason: 'duplicate' }])
})

test('일 시키기: 연결 기록을 못 남기면 방금 만든 카드를 되돌린다 (업무는 갔는데 연결이 없는 상태를 남기지 않는다)', () => {
  const discarded: string[] = []
  const started: string[] = []
  const t = timed()
  const svc = new MemoService({
    ...t.host,
    staff: () => ({ id: 's1', name: 's', teamId: null, isPractice: false }),
    // 카드를 만든 직후 저장소가 닫히는 상황 — 연결 기록 저장이 실패한다
    createCard: (input) => {
      db.closeDb()
      return { id: 'card-1', title: input.title, detail: input.detail } as Task
    },
    startCard: (id) => started.push(id),
    discardCard: (id) => discarded.push(id),
  })
  svc.save({ ...PC, id: 'm1', title: '', lines: [L('x', 'todo', 'A'), L('y', 'todo', 'B')], baseVersion: 0 })
  const res = svc.assign({ noteId: 'm1', lineIds: ['x', 'y'], staffId: 's1', mode: 'each' })
  db.openDb()
  assert.ok('created' in res)
  if (!('created' in res)) return
  assert.equal(res.ok, false)
  assert.deepEqual(res.created, [])
  assert.deepEqual(
    res.failed.map((f) => f.reason),
    ['error', 'notStarted'],
  )
  assert.deepEqual(discarded, ['card-1'], '연결을 못 남긴 카드는 지운다')
  assert.deepEqual(started, [], '연결 없이는 시작하지 않는다')
  assert.equal(db.loadMemoLinks().length, 0)
})

// ── 상태 읽기와 업무 쪽 변화 ─────────────────────────

function assigned(lines: MemoLine[], ids: string[], mode: 'each' | 'bundle' = 'each') {
  const a = hire('정리드')
  newNote('n1', lines)
  const r = office.memoAssign({ noteId: 'n1', lineIds: ids, staffId: a, mode })
  assert.ok('created' in r && r.created.length > 0)
  return { a, created: 'created' in r ? r.created : [] }
}

test('상태: 업무 카드가 바뀌면 노트가 같은 말을 한다 (저장하지 않고 읽어 온다) — 검토 대기 · 완료 · 실패', () => {
  const { created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  assert.equal(viewOf('n1', linkId).status.state, 'working')
  office.updateTask(taskId, { status: 'review' })
  assert.equal(viewOf('n1', linkId).status.state, 'review')
  office.updateTask(taskId, { status: 'done' })
  assert.equal(viewOf('n1', linkId).status.state, 'done')
  const t = priv().tasks.get(taskId)!
  priv().saveTask({ ...t, status: 'todo', failure: { at: Date.now(), reason: '못 끝냄' } })
  assert.equal(viewOf('n1', linkId).status.state, 'failed')
  const summary = office.memoList().find((n) => n.id === 'n1')!
  assert.equal(summary.counts.open, 1)
  assert.equal(summary.counts.byState.failed, 1)
})

test('상태: 업무가 바뀌면 그 노트에 알림이 한 번 묶여 간다 (본문 없이)', async () => {
  const { created } = assigned([L('x', 'todo', 'A')], ['x'])
  await new Promise((r) => setTimeout(r, 300)) // 시킬 때 쌓인 알림이 먼저 나가게
  events.length = 0
  office.updateTask(created[0].taskId, { status: 'review' })
  office.updateTask(created[0].taskId, { status: 'done' })
  await new Promise((r) => setTimeout(r, 300))
  const links = events.filter((e) => e.kind === 'links' && e.noteId === 'n1')
  assert.equal(links.length, 1)
})

test('지우기: 카드를 지우면 표시가 풀리고(취소됨) 그 줄을 다시 시킬 수 있다', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  office.deleteTask(created[0].taskId)
  const v = viewOf('n1', created[0].linkId)
  assert.deepEqual(v.status, { state: null, released: 'cancelled', taskGone: true })
  assert.equal(v.link.end, 'cancelled')
  const again = office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' })
  assert.ok(again.ok)
})

test('지우기: 완료된 카드를 한꺼번에 정리하면 취소가 아니라 완료로 남는다 (시킨 일 목록에도 남음)', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  finishWork(a)
  const t = priv().tasks.get(created[0].taskId)!
  priv().saveTask({ ...t, status: 'done', updatedAt: Date.now() - 40 * 24 * 3_600_000 })
  // 직접 정리 경로: 오래된 완료 카드 정리
  const removed = office.deleteTasks({ olderThanDays: 30 })
  assert.equal(removed, 1)
  const v = viewOf('n1', created[0].linkId)
  assert.deepEqual(v.status, { state: 'done', released: null, taskGone: true })
  assert.equal(v.link.end, 'cleaned')
  assert.equal(v.canSendEdit, false)
})

test('지우기: 완료된 카드를 손으로 지워도 완료 후 정리로 본다 (그 밖의 삭제만 취소)', () => {
  const { created } = assigned([L('x', 'todo', 'A')], ['x'])
  office.updateTask(created[0].taskId, { status: 'done' })
  office.deleteTask(created[0].taskId)
  assert.equal(viewOf('n1', created[0].linkId).link.end, 'cleaned')
})

test('그만두기: 표시가 풀리고(그만둠) 그만두기를 되돌리면 같은 업무의 표시가 돌아온다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  assert.equal(office.quitTask(taskId), true)
  assert.deepEqual(viewOf('n1', linkId).status, { state: null, released: 'quit', taskGone: false })
  // 풀린 줄은 다시 시킬 수 있다
  assert.equal(office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' }).ok, true)
  assert.equal(office.reopenQuitTasks([taskId]), 1)
  await settle()
  const v = viewOf('n1', linkId)
  assert.equal(v.status.released, null)
  assert.ok(v.status.state !== null)
  assert.equal(v.link.quitAt, null)
})

test('합치기: 합쳐져 사라지는 카드의 표시는 남는 카드로 옮겨 가고 취소로 풀리지 않는다', () => {
  newNote('n1', [L('x', 'todo', 'A')])
  const keep = office.createTask({ title: '남는 카드', detail: '', teamId: null })
  const gone = office.createTask({ title: '합쳐질 카드', detail: '', teamId: null })
  db.saveMemoLinkRow({ id: 'l1', noteId: 'n1', taskId: gone.id, lineIds: ['x'], bundle: false, sentText: 'A', baseLines: [{ id: 'x', text: 'A' }], sentAt: 1, end: 'none', quitAt: null, editSentAt: null })
  office.mergeTasks(keep.id, [gone.id])
  assert.equal(priv().tasks.has(gone.id), false)
  const v = viewOf('n1', 'l1')
  assert.equal(v.link.taskId, keep.id)
  assert.equal(v.status.released, null)
  assert.equal(v.taskTitle, '남는 카드')
})

test('표시 떼기: 완료된 줄만 보통 줄로 되돌려 다시 시킬 수 있다', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  assert.deepEqual(office.memoUnmark('n1', linkId), { ok: false, reason: 'notDone' })
  office.updateTask(taskId, { status: 'done' })
  assert.deepEqual(office.memoUnmark('n1', linkId), { ok: true })
  assert.equal(detail('n1').links.length, 0)
  assert.equal(office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' }).ok, true)
})

test('글은 지워짐: 달린 줄이 모두 사라지면 표시하고, 한 줄이라도 남으면 계속 연결된다', () => {
  const { created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'], 'bundle')
  const save = (lines: MemoLine[]) => {
    const v = detail('n1').note.version
    const r = office.memoSave({ ...PC, id: 'n1', title: '주간 메모', lines, baseVersion: v })
    assert.ok(r.ok)
  }
  save([L('y', 'todo', 'B')])
  let v = viewOf('n1', created[0].linkId)
  assert.deepEqual(v.presentLineIds, ['y'])
  assert.equal(v.isTextGone, false)
  save([L('z', 'text', '다른 글')])
  v = viewOf('n1', created[0].linkId)
  assert.equal(v.isTextGone, true)
  // 글이 지워져도 업무는 그대로 진행 중이다
  assert.equal(v.status.state, 'working')
})

// ── 고친 글 보내기 ────────────────────────────────────

const editLine = (id: string, text: string) => {
  const cur = detail('n1').note
  const r = office.memoSave({ ...PC, id: 'n1', title: cur.title, lines: cur.lines.map((l) => (l.id === id ? { ...l, text } : l)), baseVersion: cur.version })
  assert.ok(r.ok)
}

test('고친 글 보내기: 기존 업무 요청 목록에 수정 요청으로 붙고 담당에게 전해지며, 보낸 뒤 표시가 풀린다', async () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', '버튼 색을 빨강으로 고치기')
  const v = viewOf('n1', linkId)
  assert.equal(v.isEdited, true)
  assert.equal(v.canSendEdit, true)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.deepEqual(out.skipped, [])
  const reqs = card(taskId)!.requests!
  const added = reqs.find((r) => r.id === out.sent[0].requestId)!
  assert.equal(added.kind, 'change')
  assert.equal(added.toStaffId, a)
  assert.ok(added.text.includes('버튼 색을 빨강으로 고치기'))
  assert.ok(rt(a).sent.some((s) => s.includes('버튼 색을 빨강으로 고치기')), '담당 직원에게 전달된다')
  // 보낸 뒤에는 '시킨 뒤 고침'이 풀리고, 같은 글을 또 보내지 않는다
  assert.equal(viewOf('n1', linkId).isEdited, false)
  assert.deepEqual(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }), { sent: [], skipped: [{ linkId, reason: 'unchanged' }] })
  // 그 줄을 다시 고치면 다시 보낸다
  editLine('x', '버튼 색을 초록으로')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
})

const rt = (id: string) => runtimes.get(id)!

test('고친 글 보내기: 완료된 업무에는 보내지 않는다 (새로 시킨다)', () => {
  const { created } = assigned([L('x', 'todo', 'A')], ['x'])
  editLine('x', 'A 고침')
  office.updateTask(created[0].taskId, { status: 'done' })
  assert.equal(viewOf('n1', created[0].linkId).canSendEdit, false)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [created[0].linkId] })
  assert.deepEqual(out, { sent: [], skipped: [{ linkId: created[0].linkId, reason: 'done' }] })
  assert.equal(card(created[0].taskId)!.requests?.filter((r) => r.kind === 'change').length ?? 0, 0)
})

test('고친 글 보내기: 풀린 표시·지워진 업무·없는 기록은 보내지 않는다', () => {
  const { created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  editLine('x', 'A 고침')
  editLine('y', 'B 고침')
  office.quitTask(created[0].taskId)
  office.deleteTask(created[1].taskId)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [created[0].linkId, created[1].linkId, 'nope'] })
  assert.deepEqual(out.sent, [])
  assert.deepEqual(
    out.skipped.map((s) => s.reason),
    ['released', 'released', 'noLink'],
  )
})

test('고친 글 보내기: 한 일로 묶은 여러 줄을 고치면 요청 하나로 모은다', () => {
  const { created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'], 'bundle')
  editLine('x', 'A 고침')
  editLine('y', 'B 고침')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [created[0].linkId] })
  assert.equal(out.sent.length, 1)
  const req = card(created[0].taskId)!.requests!.find((r) => r.id === out.sent[0].requestId)!
  assert.ok(req.text.includes('A 고침') && req.text.includes('B 고침'))
})

test('고친 글 보내기: 검토 칸 카드는 다시 요청과 같은 길로 다시 맡긴다', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  finishWork(a)
  office.updateTask(created[0].taskId, { status: 'review' })
  editLine('x', 'A 고침')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [created[0].linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(card(created[0].taskId)!.status, 'doing')
})

// 리더에게 시킨 일은 거의 늘 '담당은 쉬는데 카드는 진행 중(계획 확인 대기·하위 업무 진행 중)'이다 — 그 상태를 만든다
const PLAN = { spec: '기획', subtasks: [], feedback: '', isAggregating: false, proposedAt: 1 }
async function idleWithPlan(a: string, taskId: string, status: 'waiting' | 'approved') {
  rt(a).init()
  await flush()
  priv().origins.delete(a)
  office.snapshot() // 상태 갱신
  const cur = priv().tasks.get(taskId)!
  priv().saveTask({ ...cur, plan: { ...PLAN, status }, updatedAt: Date.now() })
  const s = office.snapshot().staff.find((x) => x.id === a)
  if (s && s.status === 'working') (office as unknown as { hired: Map<string, { status: string }> }).hired.get(a)!.status = 'idle'
}

for (const status of ['waiting', 'approved'] as const) {
  test(`고친 글 보내기: 담당은 쉬는데 카드가 진행 중(계획 ${status === 'waiting' ? '확인 대기' : '승인 뒤 하위 진행'})이어도 담당에게 글과 요청 id가 간다 — 카드 상태는 그대로`, async () => {
    const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
    const { taskId, linkId } = created[0]
    await idleWithPlan(a, taskId, status)
    const before = rt(a).sent.length
    editLine('x', '버튼 색을 빨강으로 고치기')
    const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
    assert.equal(out.sent.length, 1)
    assert.deepEqual(out.skipped, [])
    const got = rt(a).sent.slice(before).join('\n')
    assert.ok(got.includes('버튼 색을 빨강으로 고치기'), '담당에게 고친 글이 간다')
    assert.ok(got.includes(out.sent[0].requestId), '요청 id 안내가 함께 간다')
    const after = card(taskId)!
    assert.equal(after.status, 'doing')
    assert.equal(after.plan?.status, status, '계획 확인 대기·승인 상태가 풀리지 않는다')
    assert.equal(after.plan?.subtasks.length, 0, '계획이 다시 올라가지 않는다')
    assert.equal(viewOf('n1', linkId).isEdited, false)
  })
}

test('고친 글 보내기: 방 없는 업무면 답이 전체 방이 아니라 담당의 소속 방(처음 보고가 올라간 방)으로 간다', async () => {
  const team = office.createTeam('메모팀', '#888888')
  const a = hire('팀담당', team.id)
  newNote('n1', [L('x', 'todo', '버튼 색 고치기')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' })
  assert.ok('created' in r)
  const { taskId, linkId } = r.created[0]
  await idleWithPlan(a, taskId, 'waiting')
  editLine('x', '버튼 색을 빨강으로 고치기')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal((priv().origins.get(a)!.at(-1) as { room?: string }).room, team.id)
})

test('고친 글 보내기: 담당이 다른 일을 하는 중이면 끊지 않고 그 뒤에 전한다 (카드는 먼저 닫히지 않는다)', async () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  await idleWithPlan(a, taskId, 'waiting')
  // 담당이 다른 카드로 일하는 중
  const other = office.createTask({ title: '다른 일', detail: '다른 일', teamId: null })
  priv().origins.set(a, [{ kind: 'task', taskId: other.id }])
  ;(office as unknown as { hired: Map<string, { status: string }> }).hired.get(a)!.status = 'working'
  const before = rt(a).sent.length
  editLine('x', '버튼 색을 빨강으로 고치기')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(rt(a).sent.slice(before).filter((m) => m.includes('빨강')).length, 0, '하던 일에는 끼어들지 않는다')
  const held = office.snapshot().staff.find((x) => x.id === a)!
  assert.ok(JSON.stringify(held).includes('빨강'), '대기 메시지로 들고 있다')
  assert.equal(card(taskId)!.status, 'doing')
  assert.equal(card(taskId)!.plan?.status, 'waiting')
  assert.ok(card(taskId)!.requests!.some((r) => r.id === out.sent[0].requestId))
})

test('고친 글 보내기: 전할 담당이 없으면 ok가 아니라 건너뜀으로 돌려주고 시킨 뒤 고침을 남긴다', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  editLine('x', 'A 고침')
  ;(office as unknown as { hired: Map<string, unknown> }).hired.delete(a)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.deepEqual(out.sent, [])
  assert.equal(out.skipped[0].reason, 'noAssignee')
  assert.equal(card(taskId)!.requests?.filter((r) => r.kind === 'change').length ?? 0, 0)
  assert.equal(viewOf('n1', linkId).isEdited, true)
})

test('고친 글 보내기: 따로따로 시킬 때 함께 고른 글을 고치면 안 끝난 업무 모두에 한 번씩 전한다 (완료된 업무는 빠짐, 줄 표시는 첫 업무 것만)', async () => {
  const a = hire('정리드')
  newNote('n1', [L('x', 'todo', '일1'), L('y', 'todo', '일2'), L('z', 'todo', '일3'), L('w', 'text', '공통 참고 글')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x', 'y', 'z', 'w'], staffId: a, mode: 'each' })
  assert.ok('created' in r && r.created.length === 3)
  const created = 'created' in r ? r.created : []
  // 줄에 붙는 표시는 첫 업무 것 하나만
  assert.deepEqual(created[0].lineIds, ['x', 'w'])
  assert.deepEqual(created[1].lineIds, ['y'])
  assert.deepEqual(created[2].lineIds, ['z'])
  office.updateTask(created[2].taskId, { status: 'done' })
  editLine('w', '공통 참고 글 고침')
  for (const c of created) assert.equal(viewOf('n1', c.linkId).isEdited, true, '함께 고른 글을 고치면 세 업무 모두 고침 표시')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: created.map((c) => c.linkId) })
  assert.equal(out.sent.length, 2, '완료된 업무는 빠진 2건')
  assert.deepEqual(out.sent.map((x) => x.taskId).sort(), [created[0].taskId, created[1].taskId].sort())
  assert.deepEqual(out.skipped, [{ linkId: created[2].linkId, reason: 'done' }])
  for (const c of created.slice(0, 2)) assert.ok(card(c.taskId)!.requests!.some((q) => q.kind === 'change' && q.text.includes('공통 참고 글 고침')))
  // 같은 글을 또 보내지 않는다
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: created.slice(0, 2).map((c) => c.linkId) }).sent.length, 0)
  // 자기 줄만 고치면 그 업무에만 전한다
  editLine('y', '일2 고침')
  const only = office.memoSendEdit({ noteId: 'n1', linkIds: created.slice(0, 2).map((c) => c.linkId) })
  assert.equal(only.sent.length, 1)
  assert.equal(only.sent[0].taskId, created[1].taskId)
})

// ── 휴대폰 허용 표·원격 연결 ──────────────────────────

test('휴대폰: 읽기만 끊긴 동안에도, 쓰기·시키기는 연결돼야 한다 · 원격 호출 분류에 모두 있다', () => {
  const memoMethods = OFFICE_METHODS.filter((m) => m.startsWith('memo'))
  assert.equal(memoMethods.length, 11)
  const reads = memoMethods.filter((m) => METHOD_ACCESS[m] === 'read')
  assert.deepEqual([...reads].sort(), ['memoGet', 'memoList'])
  for (const m of memoMethods) assert.equal(V2_METHODS[m].cls, 'R', `${m}는 휴대폰에서도 부른다`)
  assert.ok(OFFICE_EVENTS.includes('onMemoChanged'))
})

test('고친 글 보내기 + 업무 대화방·새 업무로 바꾸기: 메모로 시킨 카드는 하나로 유지되고, 바꾼 말의 카드도 하나만 생긴다', async () => {
  const team = office.createTeam('메모대화팀', '#888888')
  const a = hire('정리드', team.id)
  newNote('n1', [L('x', 'todo', '버튼 색 고치기')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' })
  assert.ok('created' in r)
  const { taskId, linkId } = r.created[0]
  rt(a).init()
  await flush()
  const memoCards = () => office.snapshot().tasks.filter((x) => x.id === taskId)
  // 1) 고친 글을 보낸다 — 같은 카드에 수정 요청이 붙는다
  editLine('x', '버튼 색을 빨강으로 고치기')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  // 2) 대표가 팀 방에서 같은 담당에게 말하고 '새 업무'로 바꾼다
  const text = '@정리드 로그인 화면도 고쳐 주세요'
  office.sendChat(text, [], team.id, 'now')
  await flush()
  const chatId = db.recentChat(300).filter((m) => m.from === 'me' && m.text === text).at(-1)!.id
  office.moveTaskRequest(chatId, 'new')
  const fresh = office.snapshot().tasks.filter((x) => x.fromChat?.chatId === chatId)
  assert.equal(fresh.length, 1, '바꾼 말의 카드는 하나')
  assert.notEqual(fresh[0].id, taskId)
  assert.equal(memoCards().length, 1, '메모로 시킨 카드는 하나로 유지')
  assert.ok(card(taskId)!.requests!.some((q) => q.id === out.sent[0].requestId), '고친 글 요청이 그 카드에 남는다')
  // 3) 바꾼 뒤 다시 고친 글을 보내도 카드가 늘지 않는다
  editLine('x', '버튼 색을 초록으로')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal(office.snapshot().tasks.filter((x) => x.fromChat?.chatId === chatId).length, 1)
  assert.equal(memoCards().length, 1)
  assert.equal(detail('n1').links.length, 1, '메모의 연결도 하나')
})

// ── 멈춤 (3-6): 할 일 칸인데 아무도 하지 않는 카드 ───────────────

/** 하던 직원의 손을 비우고(껐다 켠 것과 같이) 손으로 멈춘다 */
const stopCard = (taskId: string) => {
  const sid = card(taskId)!.assigneeId
  if (sid) finishWork(sid)
  office.stopTask(taskId)
  assert.equal(card(taskId)!.status, 'todo')
}

test('멈춤: 손으로 멈추면 \'멈춤\', 다시 시도하면 같은 카드가 진행 중이 된다 (새 카드 없음)', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  const before = office.snapshot().tasks.length
  stopCard(taskId)
  assert.equal(viewOf('n1', linkId).status.state, 'stopped')
  assert.equal(viewOf('n1', linkId).staffId, a)
  // 시킨 일 n에 들어가고, 아직 끝나지 않은 일이다
  const summary = office.memoList().find((n) => n.id === 'n1')!
  assert.equal(summary.counts.open, 1)
  assert.equal(summary.counts.byState.stopped, 1)
  // [다시 시도] = 같은 카드를 다시 맡김
  office.assignTask(taskId, a)
  assert.equal(card(taskId)!.status, 'doing')
  assert.equal(viewOf('n1', linkId).status.state, 'working')
  assert.equal(office.snapshot().tasks.length, before, '새 카드가 생기지 않는다')
  assert.equal(detail('n1').links.length, 1)
})

test('멈춤: 앱을 껐다 켠 뒤 하던 카드가 \'멈춤\'으로 보이고 다시 시도하면 같은 카드가 진행 중이 된다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  assert.equal(card(taskId)!.status, 'doing')
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  assert.equal(card(taskId)!.status, 'todo', '껐다 켜면 할 일로 돌아온다')
  assert.equal(viewOf('n1', linkId).status.state, 'stopped')
  runtimes.set(a, lastRuntime!)
  office.assignTask(taskId, a)
  assert.equal(card(taskId)!.status, 'doing')
  assert.equal(viewOf('n1', linkId).status.state, 'working')
  assert.equal(detail('n1').links.length, 1)
})

test('멈춤 아님: 담당 줄에 서 있는 카드는 \'차례 기다림\' 그대로', () => {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  assert.equal(viewOf('n1', created[0].linkId).status.state, 'working')
  assert.equal(viewOf('n1', created[1].linkId).status.state, 'waitingTurn')
  assert.ok(office.snapshot().staff.find((s) => s.id === a)!.queuedTaskIds!.includes(created[1].taskId))
})

test('멈춤 아님: 인터넷 끊김·한도로 보관 중인 카드와 대기 메시지로 이어질 카드는 \'차례 기다림\' 그대로', () => {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  const p = office as unknown as { heldLocal: Map<string, { text: string; origin: unknown; attachments: unknown[]; via: string; isDirect: boolean }[]>; waitingMsgs: { add(id: string, m: unknown): void } }
  stopCard(created[0].taskId)
  stopCard(created[1].taskId)
  assert.equal(viewOf('n1', created[0].linkId).status.state, 'stopped')
  assert.equal(viewOf('n1', created[1].linkId).status.state, 'stopped')
  // 보관 중
  p.heldLocal.set(a, [{ text: 't', origin: { kind: 'task', taskId: created[0].taskId }, attachments: [], via: 'x', isDirect: false }])
  assert.equal(viewOf('n1', created[0].linkId).status.state, 'waitingTurn')
  // 대기 메시지로 이어질 카드
  p.waitingMsgs.add(a, { text: 't', origin: { kind: 'chat', room: '', cardId: created[1].taskId }, attachments: [] })
  assert.equal(viewOf('n1', created[1].linkId).status.state, 'waitingTurn')
})

test('멈춤 아님: 시키는 순간(시작을 거는 중)에는 잠깐 \'할 일\'이어도 \'차례 기다림\'으로 읽는다', () => {
  const a = hire('정리드')
  newNote('n1', [L('x', 'todo', 'A')])
  const seen: (string | null)[] = []
  const o = office as unknown as { assignTask(id: string, s: string): void }
  const orig = o.assignTask.bind(office)
  o.assignTask = (id, s) => {
    // 시작하기 전(카드는 아직 할 일) 노트가 읽는 상태
    seen.push(detail('n1').links[0]?.status.state ?? null)
    orig(id, s)
  }
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['x'], staffId: a, mode: 'each' })
  assert.ok('created' in r)
  assert.deepEqual(seen, ['waitingTurn'])
  assert.equal(detail('n1').links[0].status.state, 'working')
})

test('멈춤: 담당이 퇴사해 없는 카드도 \'멈춤\'이고 다시 맡길 직원이 없다 (업무 보기만)', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  stopCard(created[0].taskId)
  ;(office as unknown as { hired: Map<string, unknown> }).hired.delete(a)
  const v = viewOf('n1', created[0].linkId)
  assert.equal(v.status.state, 'stopped')
  assert.ok(!v.staffId, '다시 시도할 담당이 없다')
})

test('멈춤: 멈춘 카드에 고친 글을 보내면 글만 붙고 저절로 다시 시작하지 않는다', () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  stopCard(taskId)
  const sentBefore = rt(a).sent.length
  editLine('x', '버튼 색을 빨강으로 고치기')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(card(taskId)!.status, 'todo', '카드는 멈춘 그대로')
  assert.equal(viewOf('n1', linkId).status.state, 'stopped')
  assert.equal(rt(a).sent.length, sentBefore, '담당에게 아무것도 보내지 않는다')
  assert.ok(card(taskId)!.detail.includes('빨강'), '다시 맡길 때 받는 내용에 붙는다')
  assert.ok(card(taskId)!.requests!.some((q) => q.id === out.sent[0].requestId))
  assert.equal(office.snapshot().tasks.filter((x) => x.id === taskId).length, 1)
})

// ── 고친 글이 두 번 가지 않게 (9-18): 전달은 됐는데 기록 저장이 실패한 경우 ────────────────

const DatabaseSync = (await import('node:sqlite')).DatabaseSync
type SvcPriv = { memo: { host: MemoHost } }
const memoHost = () => (office as unknown as SvcPriv).memo.host
/** 보낸 고친 글 요청 (메모 표식이 붙은 것) */
const memoReqs = (taskId: string) => (card(taskId)?.requests ?? []).filter((r) => r.memoEdit)
/** 담당에게 전달은 되지만 그 직후 저장소가 닫혀 연결 기록 저장이 실패하게 한다. only가 있으면 그 업무만 */
function breakRecordAfterDeliver(only?: string) {
  const host = memoHost()
  const orig = host.deliverEdit
  let broke = false
  host.deliverEdit = (taskId, text, tag) => {
    const out = orig.call(host, taskId, text, tag)
    if (out.ok && !broke && (!only || only === taskId)) {
      broke = true
      db.closeDb()
    }
    return out
  }
  return () => {
    host.deliverEdit = orig
  }
}
const sendFailing = (linkIds: string[], only?: string) => {
  const restore = breakRecordAfterDeliver(only)
  try {
    assert.throws(() => office.memoSendEdit({ noteId: 'n1', linkIds }))
  } finally {
    restore()
    db.openDb()
  }
}

test('두 번 가지 않게: 전달은 됐는데 기록 저장이 실패해도 다시 보내면 전달은 건너뛰고 기록만 채운다 (전달 1번)', async () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', '버튼 색을 빨강으로')
  const sentBefore = rt(a).sent.length
  sendFailing([linkId])
  assert.equal(memoReqs(taskId).length, 1, '전달은 됐다')
  assert.equal(viewOf('n1', linkId).isEdited, true, '기록은 못 채워 아직 고친 것으로 보인다')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(out.sent[0].requestId, memoReqs(taskId)[0].id, '이미 간 그 요청으로 알린다')
  assert.equal(memoReqs(taskId).length, 1, '요청은 늘지 않는다')
  assert.equal(rt(a).sent.length, sentBefore + 1, '담당에게는 한 번만 간다')
  assert.equal(viewOf('n1', linkId).isEdited, false)
  assert.deepEqual(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }), { sent: [], skipped: [{ linkId, reason: 'unchanged' }] })
})

test('두 번 가지 않게: 전달이 실패한 글은 잃지 않고 다시 보낸다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', 'A 고침')
  const host = memoHost()
  const orig = host.deliverEdit
  host.deliverEdit = () => ({ ok: false, reason: 'noAssignee' })
  const failed = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  host.deliverEdit = orig
  assert.deepEqual(failed, { sent: [], skipped: [{ linkId, reason: 'noAssignee' }] })
  assert.equal(memoReqs(taskId).length, 0)
  assert.equal(viewOf('n1', linkId).isEdited, true, '표시가 남는다')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal(memoReqs(taskId).length, 1)
})

test('두 번 가지 않게: 앱을 껐다 켠 뒤에도 같다 (이미 간 요청은 업무에 남아 있다)', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', 'A 고침')
  sendFailing([linkId])
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  assert.equal(viewOf('n1', linkId).isEdited, true)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(memoReqs(taskId).length, 1, '다시 켠 뒤에도 요청은 하나')
  assert.equal(card(taskId)!.requests!.filter((r) => r.kind === 'change').length, 1, '같은 글이 한 번 더 가지 않는다')
  assert.equal(out.sent[0].requestId, memoReqs(taskId)[0].id, '이미 간 그 요청으로 알린다')
  assert.equal(viewOf('n1', linkId).isEdited, false)
})

test('두 번 가지 않게: 업무 하나에 기록이 여럿인데 일부만 저장됐으면 나머지는 전달 없이 기록만 채운다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  const keep = created[0].taskId
  // 같은 업무에 기록이 둘 달린 상태 (합친 카드와 같다)
  db.saveMemoLinkRow({ ...db.loadMemoLink(created[1].linkId)!, taskId: keep })
  const ids = created.map((c) => c.linkId)
  assert.equal(detail('n1').links.every((v) => v.link.taskId === keep), true)
  rt(a).init()
  await flush()
  editLine('x', 'A 고침')
  editLine('y', 'B 고침')
  // 두 번째 기록만 저장이 실패하게 한다 (다른 연결로 저장소에 걸림쇠를 건다)
  const raw = new DatabaseSync(path.join(userData, 'office.db'))
  raw.exec(`CREATE TRIGGER fail_l2 BEFORE UPDATE ON memo_link WHEN NEW.id = '${ids[1]}' BEGIN SELECT RAISE(ABORT, 'disk'); END`)
  assert.throws(() => office.memoSendEdit({ noteId: 'n1', linkIds: ids }))
  raw.exec('DROP TRIGGER fail_l2')
  raw.close()
  assert.equal(memoReqs(keep).length, 1, '전달은 한 번')
  assert.equal(viewOf('n1', ids[0]).isEdited, false, '첫 기록은 저장됨')
  assert.equal(viewOf('n1', ids[1]).isEdited, true, '둘째는 아직')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: ids })
  assert.equal(out.sent.flatMap((s) => s.linkIds).includes(ids[1]), true)
  assert.equal(memoReqs(keep).length, 1, '다시 전하지 않는다')
  assert.equal(viewOf('n1', ids[1]).isEdited, false)
})

test('두 번 가지 않게: 여러 업무 중 한 업무만 기록 저장이 실패하면 그 업무는 기록만, 나머지는 정상으로 보낸다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  rt(a).init()
  await flush()
  editLine('x', 'A 고침')
  editLine('y', 'B 고침')
  const ids = created.map((c) => c.linkId)
  sendFailing(ids, created[0].taskId)
  assert.equal(memoReqs(created[0].taskId).length, 1)
  assert.equal(memoReqs(created[1].taskId).length, 0, '둘째 업무는 아직 안 갔다')
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: ids })
  assert.equal(out.sent.length, 2)
  assert.equal(memoReqs(created[0].taskId).length, 1, '첫 업무는 다시 전하지 않는다')
  assert.equal(memoReqs(created[1].taskId).length, 1)
  assert.equal(detail('n1').links.every((v) => !v.isEdited), true)
})

test('두 번 가지 않게: 검토 칸 업무도 다시 요청이 두 번 가지 않는다', () => {
  const { a, created } = assigned([L('x', 'todo', 'A')], ['x'])
  const { taskId, linkId } = created[0]
  finishWork(a)
  office.updateTask(taskId, { status: 'review' })
  editLine('x', 'A 고침')
  sendFailing([linkId])
  assert.equal(card(taskId)!.status, 'doing', '다시 맡겨졌다')
  assert.equal(memoReqs(taskId).length, 1)
  const before = (card(taskId)!.requests ?? []).length
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal((card(taskId)!.requests ?? []).length, before, '요청이 늘지 않는다')
  assert.equal(viewOf('n1', linkId).isEdited, false)
})

test('두 번 가지 않게: 가→나→가→나로 고친 것은 매번 보낸다 (글이 같다는 이유로 거르지 않는다)', async () => {
  const { a, created } = assigned([L('x', 'todo', '가')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  for (const [i, text] of ['나', '가', '나'].entries()) {
    editLine('x', text)
    assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1, `${i + 1}번째`)
    assert.equal(memoReqs(taskId).length, i + 1)
  }
})

test('두 번 가지 않게: 기록이 한 번 실패한 뒤 가→나→가→나여도 마지막 글은 전해진다', async () => {
  const { a, created } = assigned([L('x', 'todo', '가')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', '나')
  sendFailing([linkId]) // 나는 갔지만 기록 못 채움
  editLine('x', '다') // 다시 고침 — 이미 간 '나'와 다르니 새로 보낸다
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal(memoReqs(taskId).length, 2)
  editLine('x', '나') // 기록이 채워진 뒤의 '나'는 새 고침이다
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal(memoReqs(taskId).length, 3)
})

for (const kind of ['plan', 'plain'] as const) {
  test(`대기 메시지 취소: 메모에서 보낸 고친 글의 대기 메시지를 취소하면 '차례 기다림'이 남지 않는다 (${kind === 'plan' ? '계획 확인 대기 카드' : '진행 중 카드'})`, async () => {
    const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
    const { taskId, linkId } = created[0]
    if (kind === 'plan') await idleWithPlan(a, taskId, 'waiting')
    // 담당이 다른 카드로 일하는 중 — 고친 글은 대기 메시지로 그 뒤에 간다
    const other = office.createTask({ title: '다른 일', detail: '다른 일', teamId: null })
    priv().origins.set(a, [{ kind: 'task', taskId: other.id }])
    ;(office as unknown as { hired: Map<string, { status: string }> }).hired.get(a)!.status = 'working'
    editLine('x', '버튼 색을 빨강으로 고치기')
    assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
    const waiting = (office as unknown as { waitingMsgs: { list(id: string): { id: string }[] } }).waitingMsgs.list(a)
    assert.equal(waiting.length, 1)
    assert.equal(viewOf('n1', linkId).status.state, kind === 'plan' ? 'planReview' : 'working', '대기 메시지로 이어질 동안 — 진행 중 카드는 차례 기다림이 아니다')
    await office.waitingAction(a, waiting[0].id, 'cancel')
    assert.equal((office as unknown as { waitingMsgs: { list(id: string): unknown[] } }).waitingMsgs.list(a).length, 0)
    const state = viewOf('n1', linkId).status.state
    assert.notEqual(state, 'waitingTurn', `취소 뒤 표시: ${state} / 카드 ${card(taskId)!.status}`)
    console.log('취소 뒤', kind, state, card(taskId)!.status)
  })
}

// ── 보내다 끊겨도 '이미 보냄'으로 읽지 않게 (9-19) ────────────────────────────

const countOf = (list: string[], word: string) => list.filter((m) => m.includes(word)).length
/** 고친 글을 보내는 동안 saveTask의 n번째 호출만 오류 */
function failNthSave(n: number) {
  const o = office as unknown as { saveTask: (t: unknown) => unknown }
  const orig = o.saveTask
  let i = 0
  o.saveTask = function (this: unknown, t: unknown) {
    if (++i === n) throw new Error('disk')
    return orig.call(office, t)
  }
  return () => {
    o.saveTask = orig
  }
}

for (const n of [1, 2]) {
  test(`끊겨도 안 보냄 처리: 할 일 칸 카드에서 ${n}번째 카드 저장이 실패하면 표식만 남지 않는다 — 다시 보내면 detail에 고친 글이 붙는다`, async () => {
    const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
    const { taskId, linkId } = created[0]
    rt(a).init()
    await flush()
    stopCard(taskId) // 할 일 칸으로
    editLine('x', '버튼 색을 빨강으로')
    const restore = failNthSave(n)
    try {
      try {
        office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
      } catch {}
    } finally {
      restore()
    }
    // 표식(요청)이 남았다면 그 글은 detail에도 있어야 한다
    if (memoReqs(taskId).length) assert.ok(card(taskId)!.detail.includes('빨강'), '표식만 남고 글은 없는 상태가 아니다')
    const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
    assert.ok(out.sent.length <= 1)
    assert.ok(card(taskId)!.detail.includes('빨강'), '고친 글이 다시 맡길 때 받는 내용에 있다')
    assert.equal(memoReqs(taskId).length, 1)
    assert.equal(viewOf('n1', linkId).isEdited, false)
    assert.equal(countOf([card(taskId)!.detail], '빨강'), 1, '두 번 붙지 않는다')
  })
}

test('끊겨도 안 보냄 처리: 일하는 중에 직원에게 보내다 오류가 나면 표식이 남지 않고, 다시 보내면 직원이 받는다 (앱을 다시 켠 뒤에도)', async () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', '버튼 색을 빨강으로')
  const o = office as unknown as { log: (...args: unknown[]) => unknown }
  const origLog = o.log
  o.log = function (this: unknown, ...args: unknown[]) {
    if (typeof args[2] === 'string' && args[2].includes('빨강')) throw new Error('log')
    return origLog.apply(office, args)
  }
  try {
    assert.throws(() => office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }))
  } finally {
    o.log = origLog
  }
  assert.equal(countOf(rt(a).sent, '빨강'), 0)
  assert.equal(memoReqs(taskId).length, 0, '표식이 남지 않는다')
  assert.equal(viewOf('n1', linkId).isEdited, true)
  // 앱을 껐다 켜도 같다
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  assert.equal(viewOf('n1', linkId).isEdited, true)
  runtimes.set(a, lastRuntime!)
  office.assignTask(taskId, a)
  const out = office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] })
  assert.equal(out.sent.length, 1)
  assert.equal(viewOf('n1', linkId).isEdited, false)
})

test('끊겨도 안 보냄 처리: 직원에게 보낸 뒤 요청 저장만 실패하면 글을 잃지 않고 한 번 더 보낸다 (좁은 경우의 선택)', async () => {
  const { a, created } = assigned([L('x', 'todo', '버튼 색 고치기')], ['x'])
  const { taskId, linkId } = created[0]
  rt(a).init()
  await flush()
  editLine('x', '버튼 색을 빨강으로')
  const restore = failNthSave(1)
  try {
    assert.throws(() => office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }))
  } finally {
    restore()
  }
  assert.equal(countOf(rt(a).sent, '빨강'), 1)
  assert.equal(memoReqs(taskId).length, 0)
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [linkId] }).sent.length, 1)
  assert.equal(countOf(rt(a).sent, '빨강'), 2, '글을 잃는 것보다 한 번 더 보내는 쪽')
  assert.equal(memoReqs(taskId).length, 1)
})

test('차례 기다림: 줄 서 있는 카드에 보낸 고친 글은 멈추거나 앱을 껐다 켠 뒤 다시 맡겨도 사라지지 않고, 시작할 때 한 번만 들어간다', async () => {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  const y = created[1]
  assert.equal(viewOf('n1', y.linkId).status.state, 'waitingTurn')
  editLine('y', 'B를 빨강으로')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [y.linkId] }).sent.length, 1)
  assert.ok(card(y.taskId)!.detail.includes('빨강'), '카드에 저장된다')
  const entry = priv().taskQueue.get(a)!.find((q: { taskId: string }) => q.taskId === y.taskId)
  assert.ok(entry && !entry.context.includes('빨강'), '대기열 context에는 따로 넣지 않는다 (두 번 들어가지 않게)')
  // 앱을 껐다 켠 뒤 다시 맡김
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  assert.equal(card(y.taskId)!.status, 'todo')
  runtimes.set(a, lastRuntime!)
  office.assignTask(y.taskId, a)
  assert.equal(countOf(rt(a).sent, '빨강'), 1, '시작할 때 고친 글로 한 번')
})

// ── 취합 차례 · 인터넷 끊김 보관 카드 (9-20) ──────────────────────────────

const turnEnd = (id: string) => rt(id).sdk({ type: 'result', subtype: 'success', is_error: false, result: '끝', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
type QueueP = { taskQueue: Map<string, { taskId: string; context: string; isAggregate?: boolean }[]>; netParked: { peek(id: string): { queued: { taskId: string; context: string; isAggregate?: boolean }[] } | null }; parkForNetwork(id: string, e: string): boolean; sendAggregate(id: string): unknown; heldLocal: Map<string, unknown[]> }
const qp = () => office as unknown as QueueP

/** 취합 지시 — 요청 원문(고친 글 포함)이 참고로 실려 글자로는 고친 글과 가려지지 않는다 */
const isAggregate = (m: string) => m.startsWith('[하위 업무 완료]')

test('취합 차례: 줄 선 취합 카드의 고친 글은 detail이 아니라 담당에게 직접 전해지고, 대기 메시지가 취합보다 먼저 나간다', async () => {
  const { a, created } = assigned([L('o', 'todo', '다른 일'), L('x', 'todo', '리더 카드')], ['o', 'x'])
  const x = created[1]
  rt(a).init()
  await flush()
  qp().taskQueue.set(a, [])
  const cur = priv().tasks.get(x.taskId)!
  priv().saveTask({ ...cur, status: 'doing', plan: { ...PLAN, status: 'approved', isAggregating: true, childIds: [] } as Task['plan'], updatedAt: Date.now() })
  qp().sendAggregate(x.taskId)
  assert.ok(qp().taskQueue.get(a)!.some((q) => q.isAggregate && q.taskId === x.taskId), '취합이 줄에 선다')
  const detailBefore = card(x.taskId)!.detail
  editLine('x', '리더 카드를 빨강으로')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [x.linkId] }).sent.length, 1)
  assert.equal(card(x.taskId)!.detail, detailBefore, 'detail에 붙이지 않는다')
  assert.equal(viewOf('n1', x.linkId).isEdited, false)
  const waiting = (office as unknown as { waitingMsgs: { list(id: string): unknown[] } }).waitingMsgs.list(a)
  assert.equal(waiting.length, 1, '대기 메시지로 들고 있다')
  const before = rt(a).sent.length
  turnEnd(a)
  await flush()
  const got = rt(a).sent.slice(before)
  assert.equal(countOf(got, '빨강'), 1, '고친 글이 먼저 한 번')
  for (let i = 0; i < 3 && !rt(a).sent.slice(before).some(isAggregate); i++) {
    turnEnd(a)
    await flush()
  }
  const all = rt(a).sent.slice(before)
  const iEdit = all.findIndex((m) => m.includes('빨강') && !isAggregate(m))
  const iAgg = all.findIndex(isAggregate)
  assert.ok(iEdit >= 0 && iAgg > iEdit, `취합보다 먼저 (편집 ${iEdit}, 취합 ${iAgg})`)
  assert.equal(countOf(all.filter((m) => !isAggregate(m)), '빨강'), 1, '고친 글은 한 번만')
  assert.ok(all[iAgg].includes('빨강'), '취합 지시의 요청 원문에는 고친 글도 참고로 실린다')
  assert.equal(all.filter(isAggregate).length, 1, '취합도 한 번 정상으로 나간다')
})

async function parkedTwoCards() {
  const { a, created } = assigned([L('x', 'todo', 'A'), L('y', 'todo', 'B')], ['x', 'y'])
  rt(a).init()
  await flush()
  assert.equal(qp().parkForNetwork(a, 'fetch failed: ENOTFOUND api.anthropic.com'), true)
  assert.ok(qp().netParked.peek(a)!.queued.some((q) => q.taskId === created[1].taskId), '두 번째 카드는 보관된 줄에 있다')
  return { a, x: created[0], y: created[1] }
}

test('끊김 보관: 보관된 차례 대기 카드의 고친 글은 요청과 detail에 한 번에 저장되고 바로 가지 않는다 — 연결이 돌아와 시작할 때 한 번 (앱을 껐다 켠 뒤에도)', async () => {
  const { a, y } = await parkedTwoCards()
  editLine('y', 'B를 빨강으로')
  const before = rt(a).sent.length
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [y.linkId] }).sent.length, 1)
  assert.ok(card(y.taskId)!.detail.includes('빨강'), 'detail에 저장')
  assert.equal(memoReqs(y.taskId).length, 1)
  assert.equal(viewOf('n1', y.linkId).isEdited, false)
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 0, '바로 보내지 않는다')
  assert.equal(qp().heldLocal.get(a)?.length ?? 0, 0, '보류 지시로도 넣지 않는다')
  // 앱을 껐다 켠 뒤 다시 맡김
  office.stop()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
  office.start()
  await settle()
  runtimes.set(a, lastRuntime!)
  office.assignTask(y.taskId, a)
  assert.equal(countOf(rt(a).sent, '빨강'), 1, '고친 글로 한 번')
})

test('끊김 보관: 연결이 돌아와 줄에서 시작할 때도 고친 글이 한 번만 들어간다', async () => {
  const { a, y } = await parkedTwoCards()
  editLine('y', 'B를 빨강으로')
  office.memoSendEdit({ noteId: 'n1', linkIds: [y.linkId] })
  ;(office as unknown as { resumeAfterNetwork(id: string): void }).resumeAfterNetwork(a)
  const before = rt(a).sent.length
  turnEnd(a)
  await flush()
  turnEnd(a)
  await flush()
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 1)
})

test('끊김 보관: 보관 중에 그 밖의 길로 가는 카드(하던 중이던 카드)의 고친 글은 연결이 돌아온 뒤 직원에게 닿는다', async () => {
  const { a, x } = await parkedTwoCards()
  editLine('x', 'A를 빨강으로')
  const before = rt(a).sent.length
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [x.linkId] }).sent.length, 1)
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 0, '보관 중에는 가지 않는다')
  ;(office as unknown as { resumeAfterNetwork(id: string): void }).resumeAfterNetwork(a)
  await flush()
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 1, '연결이 돌아오면 한 번 닿는다')
})

test('끊김 보관: 보관된 취합 카드의 고친 글도 연결이 돌아온 뒤 직원에게 닿는다 (detail에는 붙지 않는다)', async () => {
  const { a, created } = assigned([L('o', 'todo', '다른 일'), L('x', 'todo', '리더 카드')], ['o', 'x'])
  const x = created[1]
  rt(a).init()
  await flush()
  qp().taskQueue.set(a, [])
  const cur = priv().tasks.get(x.taskId)!
  priv().saveTask({ ...cur, status: 'doing', plan: { ...PLAN, status: 'approved', isAggregating: true, childIds: [] } as Task['plan'], updatedAt: Date.now() })
  qp().sendAggregate(x.taskId)
  assert.equal(qp().parkForNetwork(a, 'fetch failed: ENOTFOUND api.anthropic.com'), true)
  assert.ok(qp().netParked.peek(a)!.queued.some((q) => q.isAggregate && q.taskId === x.taskId))
  const detailBefore = card(x.taskId)!.detail
  editLine('x', '리더 카드를 빨강으로')
  office.memoSendEdit({ noteId: 'n1', linkIds: [x.linkId] })
  assert.equal(card(x.taskId)!.detail, detailBefore)
  const before = rt(a).sent.length
  ;(office as unknown as { resumeAfterNetwork(id: string): void }).resumeAfterNetwork(a)
  await flush()
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 1)
})

// ── 보완 3: 고친 글이 먼저 기다리고 그 뒤에 취합이 줄을 서도 취합이 사라지지 않는다 (9-21) ──────────────

const turnFail = (id: string) => rt(id).sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '실패', num_turns: 1, total_cost_usd: 0, modelUsage: {} })
// 리더(a)가 다른 카드(o)를 하는 중, 하위 업무 진행 중인 리더 카드(x)에 말(send)을 대기 메시지로 붙이고, 그 뒤 취합이 줄을 선 상태
async function aggregateBehindWaiting(send: (a: string, x: { taskId: string; linkId: string }) => void) {
  const { a, created } = assigned([L('o', 'todo', '다른 일'), L('x', 'todo', '리더 카드')], ['o', 'x'])
  const x = created[1]
  rt(a).init()
  await flush()
  qp().taskQueue.set(a, [])
  const cur = priv().tasks.get(x.taskId)!
  priv().saveTask({ ...cur, status: 'doing', plan: { ...PLAN, status: 'approved', isAggregating: false, childIds: [] } as Task['plan'], updatedAt: Date.now() })
  send(a, x)
  const waiting = (office as unknown as { waitingMsgs: { list(id: string): unknown[] } }).waitingMsgs.list(a)
  assert.equal(waiting.length, 1, '대기 메시지로 기다린다')
  const c2 = priv().tasks.get(x.taskId)!
  priv().saveTask({ ...c2, plan: { ...c2.plan!, isAggregating: true }, updatedAt: Date.now() })
  qp().sendAggregate(x.taskId)
  assert.ok(qp().taskQueue.get(a)!.some((q) => q.isAggregate && q.taskId === x.taskId), '취합이 줄에 선다')
  return { a, x }
}

test('9-21 메모 고친 글: 대기 뒤 취합이 줄을 서도 고친 글 1회·취합 1회, 취합이 끝난 뒤에만 카드가 닫힌다', async () => {
  const { a, x } = await aggregateBehindWaiting((_a, xx) => {
    editLine('x', '리더 카드를 빨강으로')
    assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [xx.linkId] }).sent.length, 1)
  })
  const before = rt(a).sent.length
  turnEnd(a) // 다른 일 끝 → 고친 글이 나간다
  await flush()
  assert.equal(countOf(rt(a).sent.slice(before), '빨강'), 1)
  turnEnd(a) // 고친 글의 턴 끝 → 카드는 아직 닫히면 안 되고 취합이 나간다
  await flush()
  const got = rt(a).sent.slice(before)
  assert.equal(countOf(got.filter((m) => !isAggregate(m)), '빨강'), 1, '고친 글 1회')
  assert.equal(got.filter(isAggregate).length, 1, '취합 1회')
  assert.equal(card(x.taskId)!.status, 'doing', '취합이 끝나기 전에는 닫히지 않는다')
  turnEnd(a) // 취합 턴 끝
  await flush()
  assert.notEqual(card(x.taskId)!.status, 'doing', '취합이 끝나면 닫힌다')
  assert.equal(rt(a).sent.slice(before).filter(isAggregate).length, 1, '취합은 여전히 1회')
})

test('9-21 업무에 붙은 말(cardId 대기 메시지): 같은 순서에서도 취합이 남는다', async () => {
  const { a, x } = await aggregateBehindWaiting((aa, xx) => {
    ;(office as unknown as { instructFromPanel(id: string, t: string, f: unknown[], o: unknown): void }).instructFromPanel(aa, '업무에 붙은 말 파랑', [], { kind: 'chat', room: '', cardId: xx.taskId })
  })
  const before = rt(a).sent.length
  turnEnd(a)
  await flush()
  turnEnd(a)
  await flush()
  const got = rt(a).sent.slice(before)
  assert.equal(countOf(got, '파랑'), 1)
  assert.equal(got.filter(isAggregate).length, 1, '취합 1회')
  assert.equal(card(x.taskId)!.status, 'doing')
  turnEnd(a)
  await flush()
  assert.notEqual(card(x.taskId)!.status, 'doing')
})

test('9-21 고친 글의 턴이 실패로 끝나면: 승인된 기획은 멈춤(기획째)으로 두고 줄 선 취합은 버려진다 — 카드는 검토로 닫히지 않고 다시 시작으로 이어 갈 수 있다', async () => {
  const { a, x } = await aggregateBehindWaiting((_a, xx) => {
    editLine('x', '리더 카드를 빨강으로')
    office.memoSendEdit({ noteId: 'n1', linkIds: [xx.linkId] })
  })
  const before = rt(a).sent.length
  turnEnd(a)
  await flush()
  turnFail(a)
  await flush()
  const got = rt(a).sent.slice(before)
  assert.equal(countOf(got, '빨강'), 1, '고친 글은 한 번')
  assert.equal(got.filter(isAggregate).length, 0, '실패한 뒤에는 취합이 나가지 않는다 (멈춘 기획의 취합은 버린다)')
  const c = card(x.taskId)!
  assert.equal(c.status, 'doing', '검토·완료로 닫히지 않는다')
  assert.equal(c.plan?.status, 'approved')
  assert.equal((qp().taskQueue.get(a) ?? []).some((q) => q.isAggregate && q.taskId === x.taskId), false, '버려진 취합이 줄에 남지 않는다')
})

// ── 시킬 곳 고르기 · '이 방의 업무' 누락 (docs/specs/memo.md 3-5) ─────────────

const { roomWorkList } = await import('../src/shared/roomWork.ts')
const { labRoomId, groupRoomId } = await import('../src/shared/chatRooms.ts')
type AssignResult = ReturnType<OfficeT['memoAssign']>
const createdOf = (r: AssignResult) => {
  assert.ok('created' in r, `시키기 성공이어야 한다: ${JSON.stringify('reason' in r ? r.reason : r)}`)
  return r.created
}
/** 그 방의 '이 방의 업무' 목록에 보이는 카드 id들 (화면과 같은 함수) */
function inRoomList(room: string): string[] {
  const snap = office.snapshot()
  const labRoom = (labId: string) => (snap.labs.some((l) => l.id === labId) ? labRoomId(labId) : undefined)
  const list = roomWorkList(room, snap.tasks, labRoom)
  return [...list.current, ...list.past.flatMap((g) => g.items)].map((x) => x.taskId)
}
/** 팀 리더로 세운 직원 */
function hireLead(name: string, teamId: string) {
  const id = hire(name, teamId)
  office.updateTeam(teamId, { leadId: id })
  return id
}
const lab = (name: string, leadId: string | null, memberIds: string[] = []) => office.createLab({ name, color: '#111', goal: '', cwd: root, leadId, memberIds: leadId ? [leadId, ...memberIds] : memberIds })

test('직원에게 시킨 일: 카드에 보고가 올라가는 방(소속 팀 방)이 실려 그 방의 업무에 보인다', () => {
  const team = office.createTeam('개발팀', '#888')
  const a = hire('정리드', team.id)
  newNote('n1', [L('t', 'todo', '버튼 색 고치기')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' }))
  assert.equal(card(c.taskId)!.room, team.id)
  assert.ok(inRoomList(team.id).includes(c.taskId), '이 방의 업무에 뜬다')
  const v = viewOf('n1', c.linkId)
  assert.equal(v.room, team.id)
  assert.equal(v.roomName, '개발팀')
})

test('직원에게 시킨 일: 소속 방이 없으면 전체 방 규칙(방 \'\')으로 실려 전체 방의 업무에 보인다', () => {
  const a = hire('무소속')
  newNote('n1', [L('t', 'todo', '정리하기')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], staffId: a, mode: 'each' }))
  assert.equal(card(c.taskId)!.room, '')
  assert.ok(inRoomList('').includes(c.taskId))
  assert.equal(viewOf('n1', c.linkId).roomName, null)
})

test('단체방(팀 방): 그 방의 지금 리더가 받고 카드는 그 팀·방에 실린다 — 직원 칸은 무시', () => {
  const team = office.createTeam('개발팀', '#888')
  const lead = hireLead('팀장', team.id)
  const member = hire('팀원', team.id)
  assert.equal(office.snapshot().teams.find((x) => x.id === team.id)!.leadId, lead)
  newNote('n1', [L('t', 'todo', '버튼 색 고치기')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: team.id, staffId: member, mode: 'each' })
  const [c] = createdOf(r)
  const t = card(c.taskId)!
  assert.equal(t.assigneeId, lead, '리더가 받는다 (함께 온 직원 칸은 무시)')
  assert.equal(t.room, team.id)
  assert.equal(t.teamId, team.id)
  assert.ok(inRoomList(team.id).includes(c.taskId))
  assert.deepEqual('to' in r && r.to, { staffId: lead, staffName: '팀장', room: team.id, roomName: '개발팀' })
})

test('단체방: 리더가 바뀌면 그때의 리더가 받는다 (화면이 보낸 건 방뿐)', () => {
  const team = office.createTeam('개발팀', '#888')
  hireLead('팀장', team.id)
  const next = hire('새팀장', team.id)
  office.updateTeam(team.id, { leadId: next })
  newNote('n1', [L('t', 'todo', 'A')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: team.id, mode: 'each' }))
  assert.equal(card(c.taskId)!.assigneeId, next)
})

test('단체방(프로젝트 방): 프로젝트 리드가 받고 labId·방이 맞는다 — 리드가 다른 팀 소속이어도 고른 방으로', () => {
  const home = office.createTeam('본팀', '#888')
  const lead = hire('리드', home.id)
  const l = lab('앱 개편', lead)
  newNote('n1', [L('t', 'todo', 'A')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: labRoomId(l.id), mode: 'each' }))
  const t = card(c.taskId)!
  assert.equal(t.assigneeId, lead)
  assert.equal(t.labId, l.id)
  assert.equal(t.room, labRoomId(l.id))
  assert.ok(inRoomList(labRoomId(l.id)).includes(c.taskId))
  assert.ok(!inRoomList(home.id).includes(c.taskId), '리더의 소속 팀 방에는 뜨지 않는다')
})

test('단체방(여러 팀 방): 주 팀 리더가 받고 카드는 단체방에 실린다 — 소속 방이 다른 리더여도', () => {
  const t1 = office.createTeam('팀1', '#888')
  const t2 = office.createTeam('팀2', '#999')
  const lead1 = hireLead('팀1장', t1.id)
  hireLead('팀2장', t2.id)
  const g = office.createChatGroup({ name: '합동', color: '', teamIds: [t2.id], labIds: [], leadTeamId: t1.id })
  // 주 팀 리더가 다른 팀 소속이 된 경우
  const t3 = office.createTeam('팀3', '#aaa')
  const mover = hire('이동리더', t3.id)
  office.updateTeam(t1.id, { leadId: mover })
  newNote('n1', [L('t', 'todo', 'A')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: groupRoomId(g.id), mode: 'each' }))
  const t = card(c.taskId)!
  assert.equal(t.assigneeId, mover)
  assert.notEqual(mover, lead1)
  assert.equal(t.room, groupRoomId(g.id))
  assert.ok(inRoomList(groupRoomId(g.id)).includes(c.taskId))
  assert.ok(!inRoomList(t3.id).includes(c.taskId))
})

test('단체방 거절: 리더 없는 방 · 없는 방 · 전체 방 · 연습 방은 카드를 만들지 않고 까닭을 나눠 돌려준다', () => {
  const empty = office.createTeam('빈 팀', '#888')
  const practice = office.createTeam('연습팀', '#777')
  ;(office as unknown as { teams: Map<string, { isPractice?: boolean }> }).teams.get(practice.id)!.isPractice = true
  newNote('n1', [L('t', 'todo', 'A')])
  const reason = (room: string) => {
    const r = office.memoAssign({ noteId: 'n1', lineIds: ['t'], room, mode: 'each' })
    return 'reason' in r ? r.reason : 'created'
  }
  assert.equal(reason(empty.id), 'noLeader')
  assert.equal(reason('없는방'), 'noRoom')
  assert.equal(reason(''), 'noRoom')
  assert.equal(reason(practice.id), 'practiceRoom')
  const emptyLab = lab('리드 없는 프로젝트', null)
  assert.equal(reason(labRoomId(emptyLab.id)), 'noLeader')
  assert.equal(priv().tasks.size, 0, '거절한 시키기는 카드를 만들지 않는다')
  assert.equal(detail('n1').links.length, 0)
})

type LimitPriv = { heldJobs: { kind: 'schedule' | 'task'; id: string; label: string; staffId: string; heldAt: number }[]; isOverTokenBudget(): boolean }
const limitPriv = () => office as unknown as LimitPriv
/** 그 직원에게 요금제 한도로 보류된 일을 하나 둔다 (시험마다 Office를 새로 만들어 앞 시험의 보류는 남지 않는다) */
function holdFor(staffId: string) {
  assert.equal(limitPriv().heldJobs.length, 0, '앞 시험의 보류가 남아 있지 않다')
  limitPriv().heldJobs = [{ kind: 'schedule', id: 'held-1', label: '아침 보고', staffId, heldAt: Date.now() }]
}

test('단체방 거절(한도): 리더에게 한도로 보류된 일이 있으면 leaderOverBudget — 카드·연결 기록을 만들지 않는다', () => {
  const team = office.createTeam('개발팀', '#888')
  holdFor(hireLead('팀장', team.id))
  assert.equal(limitPriv().isOverTokenBudget(), false, '회사 토큰 예산은 남아 있다')
  newNote('n1', [L('t', 'todo', 'A')])
  const r = office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: team.id, mode: 'each' })
  assert.equal('reason' in r ? r.reason : 'created', 'leaderOverBudget')
  assert.equal(priv().tasks.size, 0)
  assert.equal(detail('n1').links.length, 0)
})

test('단체방(한도): 한 방의 리더가 보류 중이어도 다른 방에는 시킬 수 있고, 리더가 아닌 팀원의 보류는 방을 막지 않는다', () => {
  const t1 = office.createTeam('개발팀', '#888')
  const t2 = office.createTeam('기획팀', '#999')
  const held = hireLead('팀장1', t1.id)
  const lead2 = hireLead('팀장2', t2.id)
  const member = hire('팀원', t1.id)
  holdFor(held)
  newNote('n1', [L('a', 'todo', 'A'), L('b', 'todo', 'B')])
  const blocked = office.memoAssign({ noteId: 'n1', lineIds: ['a'], room: t1.id, mode: 'each' })
  assert.equal('reason' in blocked ? blocked.reason : 'created', 'leaderOverBudget')
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['a'], room: t2.id, mode: 'each' }))
  assert.equal(card(c.taskId)!.assigneeId, lead2)
  assert.equal(card(c.taskId)!.room, t2.id)
  // 보류된 일이 팀원 것으로 바뀌면 막혔던 방도 된다
  limitPriv().heldJobs = limitPriv().heldJobs.map((j) => ({ ...j, staffId: member }))
  const [d] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['b'], room: t1.id, mode: 'each' }))
  assert.equal(card(d.taskId)!.assigneeId, held)
})

test('단체방(한도): 회사 토큰 예산이 다 차도 방에 시킬 수 있다', () => {
  const team = office.createTeam('개발팀', '#888')
  const lead = hireLead('팀장', team.id)
  assert.equal(limitPriv().isOverTokenBudget(), false, '앞 시험의 예산·사용량이 남아 있지 않다')
  office.updateSettings({ tokenBudget: { day: 100, week: 0, month: 0 } })
  db.insertUsage(lead, 0, 60, 40)
  assert.equal(limitPriv().isOverTokenBudget(), true, '예산이 다 찼다')
  newNote('n1', [L('t', 'todo', 'A')])
  const [c] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['t'], room: team.id, mode: 'each' }))
  assert.equal(card(c.taskId)!.assigneeId, lead)
  assert.equal(card(c.taskId)!.room, team.id)
})

test('단체방: 따로따로·한 일로 묶기 모두 고른 방에 실리고, 연결 기록·표시가 전처럼 이어진다', () => {
  const team = office.createTeam('개발팀', '#888')
  const lead = hireLead('팀장', team.id)
  newNote('n1', [L('a', 'todo', 'A'), L('b', 'todo', 'B'), L('c', 'todo', 'C'), L('d', 'todo', 'D')])
  const each = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['a', 'b'], room: team.id, mode: 'each' }))
  assert.equal(each.length, 2)
  const bundle = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['c', 'd'], room: team.id, mode: 'bundle' }))
  assert.equal(bundle.length, 1)
  for (const c of [...each, ...bundle]) {
    assert.equal(card(c.taskId)!.room, team.id)
    assert.equal(card(c.taskId)!.assigneeId, lead)
    assert.ok(inRoomList(team.id).includes(c.taskId))
  }
  // 이미 시킨 줄은 방으로도 두 번 시키지 못한다
  const again = office.memoAssign({ noteId: 'n1', lineIds: ['a'], room: team.id, mode: 'each' })
  assert.ok('reason' in again && again.reason === 'allRejected')
})

test('단체방: 리더가 하는 중이면 줄 서고, 고친 글 보내기도 그 방으로 간다', async () => {
  const team = office.createTeam('개발팀', '#888')
  const lead = hireLead('팀장', team.id)
  newNote('n1', [L('a', 'todo', 'A'), L('b', 'todo', 'B')])
  const [first] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['a'], room: team.id, mode: 'each' }))
  const [second] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['b'], room: team.id, mode: 'each' }))
  assert.equal(viewOf('n1', second.linkId).status.state, 'waitingTurn', '리더가 첫 일을 하는 중이라 둘째는 줄 선다')
  await idleWithPlan(lead, first.taskId, 'waiting')
  editLine('a', 'A를 이렇게')
  assert.equal(office.memoSendEdit({ noteId: 'n1', linkIds: [first.linkId] }).sent.length, 1)
  assert.equal((priv().origins.get(lead)!.at(-1) as { room?: string }).room, team.id)
})

test('휴대폰: memoAssign에 방 칸이 열려 있고, staffId만 보내는 예전 화면도 그대로 된다', () => {
  assert.ok(V2_METHODS.memoAssign, '휴대폰 통로가 있다')
  const fields = (V2_METHODS as unknown as { memoAssign?: unknown }).memoAssign
  assert.ok(fields !== undefined)
  const team = office.createTeam('개발팀', '#888')
  const lead = hireLead('팀장', team.id)
  const other = hire('팀원', team.id)
  newNote('n1', [L('a', 'todo', 'A'), L('b', 'todo', 'B')])
  // 예전 화면: staffId만 → 그 직원, 소속 방
  const [old] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['a'], staffId: other, mode: 'each' }))
  assert.equal(card(old.taskId)!.assigneeId, other)
  assert.equal(card(old.taskId)!.room, team.id)
  // 새 화면: room + staffId(예전 PC가 받아도 오류 없이) → 리더
  const [neu] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['b'], room: team.id, staffId: other, mode: 'each' }))
  assert.equal(card(neu.taskId)!.assigneeId, lead)
})

test('예전 카드 채우기: 메모로 시킨 맨 위 카드 중 방이 빈 것만 한 번 채우고, 목록을 남기고, 두 번 돌지 않는다', () => {
  const team = office.createTeam('개발팀', '#888')
  const a = hire('정리드', team.id)
  newNote('n1', [L('a', 'todo', 'A'), L('b', 'todo', 'B')])
  const [x, y] = createdOf(office.memoAssign({ noteId: 'n1', lineIds: ['a', 'b'], staffId: a, mode: 'each' }))
  // 메모와 상관없는 방 빈 카드 (건드리면 안 된다) · 하위 업무
  const stray = office.createTask({ title: '다른 길 카드', detail: '', teamId: team.id, assigneeId: a })
  const sub = priv().tasks.get(y.taskId)!
  const child = office.createTask({ title: '하위', detail: '', teamId: team.id, assigneeId: a, parentId: sub.id })
  // 옛 상태로 되돌린다: 메모 카드·하위 카드의 방 비움
  for (const id of [x.taskId, y.taskId, child.id]) priv().saveTask({ ...priv().tasks.get(id)!, room: undefined })
  assert.equal(inRoomList(team.id).includes(x.taskId), false, '고치기 전 상태: 방에 안 뜬다')
  db.resetMemoRoomBackfill() // 앱을 켤 때 빈 DB에서 이미 한 번 돌았다 — 옛 데이터를 읽는 상황으로
  ;(office as unknown as { backfillMemoTaskRooms(): void }).backfillMemoTaskRooms()
  assert.equal(card(x.taskId)!.room, team.id)
  assert.equal(card(y.taskId)!.room, team.id)
  assert.equal(card(child.id)!.room, undefined, '하위 업무는 건드리지 않는다')
  assert.equal(card(stray.id)!.room, undefined, '메모와 상관없는 카드는 건드리지 않는다')
  assert.ok(inRoomList(team.id).includes(x.taskId))
  const log = db.loadMemoRoomBackfillLog()!
  assert.deepEqual(log.filled.map((f) => f.id).sort(), [x.taskId, y.taskId].sort())
  // 두 번 돌지 않는다 — 다시 비워도 채우지 않는다
  priv().saveTask({ ...priv().tasks.get(x.taskId)!, room: undefined })
  ;(office as unknown as { backfillMemoTaskRooms(): void }).backfillMemoTaskRooms()
  assert.equal(card(x.taskId)!.room, undefined)
})
