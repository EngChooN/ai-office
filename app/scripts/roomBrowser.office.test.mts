// 방 브라우저에서 보는 화면이 말과 함께 가는 길: 부른 직원 모두 · 나눠 맡긴 직원 · 대기/끼어들기 · 끄면 안 감 — 실제 Office, 엔진만 가짜

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'room-browser-'))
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
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { findNpx, roomBrowserFolder } = await import('../src/main/browser.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
type Task = import('../src/shared/types.ts').Task

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

class FakeClaude extends ClaudeRuntime {
  sent: string[] = []
  files: string[][] = []
  private open = false
  override get isOpen() {
    return this.open
  }
  /** 세션을 열 때 받은 도구 이름 */
  mcp: string[] = []
  opts!: Parameters<ClaudeRuntime['start']>[0]
  override start(o: Parameters<ClaudeRuntime['start']>[0]) {
    this.mcp = Object.keys(o.mcpServers ?? {})
    this.opts = o
    this.open = true
  }
  override send(text: string, attachments: Parameters<ClaudeRuntime['send']>[1]) {
    super.send(text, attachments)
    this.sent.push(text)
    this.files.push((attachments ?? []).map((a) => a.name))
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
  result(text: string) {
    this.sdk({ type: 'result', subtype: 'success', is_error: false, result: text, num_turns: 1, total_cost_usd: 0, modelUsage: {} })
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

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  runtimes.clear()
  office = new Office({ makeRuntime: (_p, onEvent) => (lastRuntime = new FakeClaude(onEvent)), isNetBack: async () => true, effectAsk })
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

/** office 안쪽 (시험에서만 직접 부른다) */
type Priv = {
  requestHelpFrom(s: string, m: string, r: string): Promise<string>
  interruptWith: unknown
  tasks: Map<string, Task>
  saveTask(t: Task): void
  taskQueue: Map<string, { taskId: string }[]>
  cardForChatWork(id: string): void
  delegateFrom(l: string, m: string, i: string): string
  classifyRequest(staffId: string, requestId: string, kind: 'add' | 'change' | 'new' | 'question'): string
  isWorkingOn(staffId: string, taskId: string): boolean
}
const priv = () => office as unknown as Priv

function hire(name: string, teamId: string | null) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: teamId as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const rt = (id: string) => runtimes.get(id)!
const snap = () => office.snapshot()
const card = (id: string) => snap().tasks.find((x) => x.id === id) as Task
const chatIdOf = (text: string) => db.recentChat(300).filter((m) => m.from === 'me' && m.text === text).at(-1)!.id
const notices: { title: string; body: string; taskId?: string }[] = []
const noticeTitles = () => notices.map((n) => n.title)

let teamSeq = 0
/** 리더 a, 팀원 b·c가 있는 팀 (세 사람 모두 엔진이 열린 상태) */
async function team() {
  const tm = office.createTeam(`팀${++teamSeq}`, '#888')
  const a = hire('정리드', tm.id)
  const b = hire('최팀원', tm.id)
  const c = hire('박팀원', tm.id)
  office.updateTeam(tm.id, { leadId: a })
  await settle()
  for (const id of [a, b, c]) rt(id).init()
  await flush()
  office.on('notify', (n: { title: string; body: string; taskId?: string }) => notices.push(n))
  notices.length = 0
  return { tm, a, b, c }
}


/** 가짜 앱 안 브라우저: 열려 있는 방과 차례에 관한 부름만 적어 둔다 */
function fakeLive(open: string[] = []) {
  const calls: string[] = []
  const note = (name: string) => (id: string) => void calls.push(`${name} ${id}`)
  const live = { isRoomOpen: (id: string) => open.includes(id), isUserControlling: () => false, isInUse: () => false, needsTurn: () => false, blockedBy: () => null, waitTurn: async () => 'free', leaveRooms: note('leave'), noteSecretAsk: note('secret'), yieldTurn: note('yield'), remove: async () => {}, capture: async () => null, endpoint: () => null, canAttach: () => false, isSharedOpen: () => false }
  return { live, calls }
}

const CAPTURE = { page: { url: 'https://shop.com/cart', title: '장바구니' }, text: '합계 12,000원', shot: Buffer.from('jpg') }
/** 이 직원이 마지막으로 받은 글에 화면이 왔나 */
const gotScreen = (id: string) => {
  const text = rt(id).sent.at(-1) ?? ''
  const hasText = text.includes('https://shop.com/cart') && text.includes('합계 12,000원') && /<web-page-[0-9a-f]{8}>/.test(text)
  const shots = (rt(id).files.at(-1) ?? []).filter((n) => n === '보는 화면.jpg').length
  assert.equal(hasText, shots === 1, '글과 그림이 함께 온다 (그림은 한 장)')
  return hasText
}
const say = (text: string, room: string, capture?: typeof CAPTURE | null, mode?: 'wait' | 'now') => office.sendChat(text, [], room, mode, undefined, undefined, undefined, capture)

test('화면과 함께 보낸 말: 부른 직원 모두에게 가고, 대화 기록에는 말만 남는다. 끄거나 /명령이면 안 간다', async () => {
  const { tm, a, b, c } = await team()
  say('@최팀원 @박팀원 이 금액 맞아?', tm.id, CAPTURE)
  await flush()
  assert.deepEqual([gotScreen(b), gotScreen(c)], [true, true])
  const mine = db.getChat(chatIdOf('@최팀원 @박팀원 이 금액 맞아?'))!
  assert.deepEqual([mine.screen?.url, mine.screen?.title, mine.attachments?.map((x) => x.name)], ['https://shop.com/cart', '장바구니', ['보는 화면.jpg']])
  assert.doesNotMatch(office.getRecord(b).logs.map((l) => l.text).join(), /12,000원/)
  say('@정리드 화면 없이', tm.id)
  await flush()
  assert.equal(gotScreen(a), false)
  rt(a).result('네')
  await settle()
  say('@정리드 /compact', tm.id, CAPTURE)
  await flush()
  assert.equal(db.getChat(chatIdOf('@정리드 /compact'))!.screen, undefined)
  assert.doesNotMatch(rt(a).sent.join(), /web-page/)
})

test('읽지 못했으면 말만 보내고 알린다', async () => {
  const { tm, a } = await team()
  say('이거 봐줘', tm.id, null)
  await flush()
  assert.match(rt(a).sent.at(-1)!, /이거 봐줘/)
  assert.equal(gotScreen(a), false)
  assert.ok(db.recentChat(20).some((m) => m.text === t('browserView.room.notRead')))
})

test('일하는 직원에게: 끝나면 전할 때도, 끼어들 때도 화면이 함께 간다', async () => {
  const { tm, a, b } = await team()
  say('@정리드 먼저 이거', tm.id)
  say('@최팀원 먼저 이거', tm.id)
  await flush()
  say('@정리드 끝나면 이거', tm.id, CAPTURE, 'wait')
  await flush()
  assert.equal(gotScreen(a), false)
  rt(a).result('끝')
  await settle()
  assert.equal(gotScreen(a), true)
  say('@최팀원 당장 이거', tm.id, CAPTURE, 'now')
  await flush()
  const parked = (rt(b) as unknown as { sent: string[] }).sent.at(-1)!
  if (!parked.includes('당장')) (rt(b).sdk({ type: 'result', subtype: 'error_during_execution', is_error: true, result: '', num_turns: 1, total_cost_usd: 0, modelUsage: {} }), await settle())
  assert.equal(gotScreen(b), true)
})

test('나눠 맡긴 직원에게도: 위임 · 부탁 · 기획의 하위 업무', async () => {
  const { tm, a, b, c } = await team()
  say('이 화면대로 만들어 줘', tm.id, CAPTURE)
  await flush()
  assert.equal(gotScreen(a), true)
  priv().delegateFrom(a, '최팀원', '버튼 만들기')
  await flush()
  assert.match(rt(b).sent.at(-1)!, /버튼 만들기/)
  assert.equal(gotScreen(b), true)
  // 받은 직원이 동료에게 부탁해도
  await priv().requestHelpFrom(b, '박팀원', '색 골라 줘')
  await flush()
  assert.match(rt(c).sent.at(-1)!, /색 골라 줘/)
  assert.equal(gotScreen(c), true)
  // 리더 카드의 하위 업무
  priv().cardForChatWork(a)
  const top = snap().tasks.find((x) => x.fromChat?.chatId === chatIdOf('이 화면대로 만들어 줘'))!
  assert.deepEqual(top.attachments?.map((x) => x.name), ['보는 화면.jpg'])
  const child = office.createTask({ title: '하위', detail: '', teamId: tm.id, parentId: top.id })
  for (const id of [b, c]) rt(id).result('끝')
  await settle()
  office.assignTask(child.id, c)
  await flush()
  assert.match(rt(c).sent.at(-1)!, /하위/)
  assert.equal(gotScreen(c), true)
})

test('add_task로 만든 카드: 화면이 온 말을 저장해 두고 맡은 직원에게 전한다', async () => {
  const { tm, b } = await team()
  say('@박팀원 이거', tm.id, CAPTURE)
  await flush()
  const card = office.createTask({ title: '따로 할 일', detail: '', teamId: tm.id, room: tm.id, screenChatId: chatIdOf('@박팀원 이거') })
  assert.equal(db.loadTasks().find((x) => x.id === card.id)?.screenChatId, chatIdOf('@박팀원 이거'))
  office.assignTask(card.id, b)
  await flush()
  assert.equal(gotScreen(b), true)
})

test('방 브라우저 로그인 폴더: 방 전용 칸, 공용 로그인이면 다른 방·직원과 하나를 동시에 나눠 쓴다 · 방을 지우면 끈다', async () => {
  const { tm, a, b } = await team()
  const removed: string[] = []
  let held = ''
  const fake = fakeLive()
  office.browserLive = Object.assign(fake.live, { isUserControlling: (id?: string) => (id ? id === held : held !== ''), isInUse: (id?: string) => (id ? id === held : held !== ''), isRoomOpen: () => false, remove: async (id: string) => void removed.push(id) }) as never
  assert.equal(office.claimBrowserProfile('room:'), path.join(userData, 'browser', '_room-all', 'profile'))
  assert.equal(office.claimBrowserProfile(`room:${tm.id}`), path.join(userData, 'browser', `_room-${tm.id}`, 'profile'))
  assert.equal(roomBrowserFolder('lab:a-1'), '_room-lab_a-1') // ':'는 윈도우 폴더 이름에 못 쓴다
  assert.throws(() => office.claimBrowserProfile('room:없는방'))
  office.updateSettings({ sharedBrowserLogin: true })
  const shared = path.join(userData, 'browser', '_shared', 'profile')
  assert.equal(office.claimBrowserProfile(`room:${tm.id}`), shared)
  held = `room:${tm.id}`
  // 대표가 방에서 쓰는 중이어도 다른 방과 직원이 함께 켠다
  assert.deepEqual([office.claimBrowserProfile('room:'), office.claimBrowserProfile(a)], [shared, shared])
  held = ''
  // 앱 밖 크롬으로 쓰는 직원이 있으면 (일하는 중) 같은 폴더를 열지 않는다
  const lock = (office as unknown as { browserLock: { claim(id: string): boolean; release(id: string): void } }).browserLock
  office.instruct(b, '일')
  await flush()
  assert.ok(lock.claim(b))
  assert.equal(office.claimBrowserProfile(`room:${tm.id}`), null)
  lock.release(b)
  assert.equal(office.claimBrowserProfile(`room:${tm.id}`), shared)
  office.deleteTeam(tm.id)
  assert.deepEqual(removed, [`room:${tm.id}`])
})

test('방 브라우저를 열어 둔 채 보낸 말: 부른 직원과 나눠 맡은 직원의 도구가 방에 붙고, 화면만 꺼도 그대로다. 닫거나 일이 끝나면 풀린다', async () => {
  const { tm, a, b, c } = await team()
  const roomId = `room:${tm.id}`
  const open = [roomId]
  const { live, calls } = fakeLive(open)
  office.browserLive = live as never
  for (const id of [a, b]) office.setEquipment(id, { ...snap().staff.find((s) => s.id === id)!.equipment, mcpServers: ['office-browser'] })
  await settle()
  const note = () => t('browserView.staff.roomTools', { room: tm.name }).slice(0, 30)
  // 화면 전달은 껐다 (capture 없음)
  say('이 화면에서 신청해 줘', tm.id)
  await flush()
  assert.deepEqual([office.roomBrowserOf(a), office.roomBrowserOf(b)], [roomId, null])
  assert.ok(rt(a).sent.at(-1)!.includes(note()))
  calls.length = 0
  priv().delegateFrom(a, '최팀원', '신청 누르기')
  await flush()
  assert.equal(office.roomBrowserOf(b), roomId)
  assert.ok(rt(b).sent.at(-1)!.includes(note()))
  assert.ok(calls.includes(`yield ${a}`), '맡기면 차례를 놓는다')
  await priv().requestHelpFrom(b, '박팀원', '색 골라 줘')
  await flush()
  // 브라우저 장비가 없는 직원에게는 도구 안내를 붙이지 않는다
  assert.equal(office.roomBrowserOf(c), roomId)
  assert.ok(!rt(c).sent.at(-1)!.includes(note()))
  assert.ok(calls.includes(`yield ${b}`))
  // 답변이 끝나면 차례를 놓고 방과의 연결도 끝난다
  calls.length = 0
  rt(c).result('파랑')
  await settle()
  assert.ok(calls.includes(`leave ${c}`))
  assert.equal(office.roomBrowserOf(c), null)
  // 리더가 만든 카드의 하위 업무도 (화면은 안 갔어도)
  priv().cardForChatWork(a)
  const top = snap().tasks.find((x) => x.fromChat?.chatId === chatIdOf('이 화면에서 신청해 줘'))!
  const child = office.createTask({ title: '하위', detail: '', teamId: tm.id, parentId: top.id })
  office.assignTask(child.id, c)
  await flush()
  assert.equal(office.roomBrowserOf(c), roomId)
  // 멈추면 놓는다
  calls.length = 0
  await office.interrupt(b)
  assert.ok(calls.includes(`leave ${b}`))
  // 닫으면 모두 자기 브라우저로
  office.roomBrowserClosed(roomId)
  assert.deepEqual([a, b, c].map((id) => office.roomBrowserOf(id)), [null, null, null])
})

test('방 브라우저와 상관없는 일은 그대로: 열기 전에 시작한 일, 직원 패널, 다른 방', async () => {
  const { tm, a, b, c } = await team()
  const open: string[] = []
  office.browserLive = fakeLive(open).live as never
  say('@정리드 먼저 하던 일', tm.id)
  await flush()
  open.push(`room:${tm.id}`)
  office.instruct(b, '패널에서 시킨 일')
  say('@박팀원 전체 방에서', undefined as never)
  await flush()
  assert.deepEqual([a, b, c].map((id) => office.roomBrowserOf(id)), [null, null, null])
})

test('공용 로그인으로 방 브라우저를 켜 두어도, 그 방 일을 받은 직원과 다른 일을 하는 직원 모두에게 브라우저 도구가 붙는다. 앱 밖 크롬이면 한 명만', { skip: !findNpx() && 'npx 없음' }, async () => {
  const { tm, a, b } = await team()
  const roomId = `room:${tm.id}`
  let isInside = true
  office.browserLive = Object.assign(fakeLive([roomId]).live, { endpoint: () => (isInside ? 'ws://127.0.0.1:1/key' : null), canAttach: () => isInside, isSharedOpen: () => true }) as never
  office.updateSettings({ sharedBrowserLogin: true })
  assert.ok(office.claimBrowserProfile(roomId))
  for (const id of [a, b]) office.setEquipment(id, { ...snap().staff.find((s) => s.id === id)!.equipment, mcpServers: ['office-browser'] })
  await settle()
  office.instruct(b, '패널에서 시킨 일')
  say('@정리드 신청해 줘', tm.id)
  await flush()
  assert.deepEqual([rt(a).mcp.includes('office-browser'), rt(b).mcp.includes('office-browser')], [true, true])
  // 연결 주소가 없으면 켜 둔 공용 크롬과 같은 폴더를 열지 않는다
  rt(b).result('끝')
  await settle()
  isInside = false
  ;(office as unknown as { manager: { restart(id: string): void } }).manager.restart(b)
  office.instruct(b, '한 번 더')
  await flush()
  assert.equal(rt(b).mcp.includes('office-browser'), false)
  isInside = true
  // 도구 없이 연 세션도 그 방 일을 받으면 다시 열어 붙인다
  rt(b).result('끝')
  await settle()
  say('@최팀원 이어서 해 줘', tm.id)
  await flush()
  assert.ok(rt(b).mcp.includes('office-browser'))
})

/** 엔진이 도구 하나를 부르는 순서 그대로: 실행 전 확인 → (막혔으면) 허락 → 끝난 결과. callId가 없는 허락 요청은 GPT 모양 */
let callSeq = 0
function toolCall(id: string, tool: string, input: Record<string, unknown> = {}, isGpt = false) {
  const { opts } = rt(id)
  const callId = `call${++callSeq}`
  const name = `mcp__office-browser__${tool}`
  opts.onToolUse(name, input, false, callId)
  return { allowed: opts.canUseTool(name, input, new AbortController().signal, isGpt ? undefined : callId).then((r) => r.behavior === 'allow'), done: (error: string | null = null) => opts.onBrowserToolDone(callId, error) }
}

test('대표가 화면을 바꾼 뒤: 화면 보기에 성공할 때까지 동시에 부른 조작도 모두 막히고, 기록 조회·실패한 보기로는 풀리지 않는다', async () => {
  const { a } = await team()
  let changes = 1
  let seen = 0
  const { live } = fakeLive()
  const glance = () => {
    const at = changes
    return { isCurrent: () => at === changes, saw: () => void (at === changes && (seen = at)) }
  }
  office.browserLive = Object.assign(live, { needsTurn: () => seen !== changes, waitTurn: async () => (seen === changes ? 'free' : 'waited'), glance }) as never
  office.setEquipment(a, { ...snap().staff.find((s) => s.id === a)!.equipment, mcpServers: ['office-browser'], allowedTools: ['office-browser'] })
  office.instruct(a, '해 줘')
  await settle()
  const click = () => toolCall(a, 'browser_click', { target: 'e1' }).allowed
  /** 결재는 필요 없지만 화면을 바꾸는 것 */
  const alter = () => Promise.all([toolCall(a, 'browser_resize', { width: 800, height: 600 }).allowed, toolCall(a, 'browser_close').allowed])
  for (const isGpt of [false, true]) {
    // 기록 조회가 먼저 와도, 화면 보기와 누르기를 한꺼번에 불러도
    const log = toolCall(a, 'browser_console_messages', {}, isGpt)
    const look = toolCall(a, 'browser_snapshot', {}, isGpt)
    assert.deepEqual(await Promise.all([log.allowed, look.allowed, click(), click()]), [true, true, false, false])
    log.done()
    assert.equal(await click(), false)
    assert.deepEqual(await alter(), [false, false])
    look.done('Target closed')
    assert.equal(await click(), false)
    // 보는 사이 대표가 또 바꿨으면 본 것이 아니다
    const late = toolCall(a, 'browser_take_screenshot', {}, isGpt)
    await late.allowed
    changes++
    late.done()
    assert.equal(await click(), false)
    const good = toolCall(a, 'browser_snapshot', {}, isGpt)
    await good.allowed
    good.done()
    assert.equal(await click(), true)
    assert.deepEqual(await alter(), [true, true])
    changes++
  }
  // 알림 창이 떠 있어 볼 수 없으면 그 창에 답하는 것만 풀어 준다 (안 그러면 영원히 멈춘다)
  assert.equal(await toolCall(a, 'browser_handle_dialog', { accept: true }).allowed, false)
  const blocked = toolCall(a, 'browser_snapshot')
  await blocked.allowed
  blocked.done('### Error\nError: Tool "browser_snapshot" does not handle the modal state.')
  assert.deepEqual([await toolCall(a, 'browser_handle_dialog', { accept: true }).allowed, await toolCall(a, 'browser_file_upload').allowed, await toolCall(a, 'browser_file_upload', { paths: ['/x'] }).allowed, await click()], [true, true, false, false])
  changes++
  assert.equal(await toolCall(a, 'browser_handle_dialog', { accept: true }).allowed, false)
})

test('GPT가 화면 보기를 한꺼번에 여럿 불러도 허락과 각각 이어진다. 똑같은 요청끼리는 옛 화면을 새 화면으로 치지 않는다', async () => {
  const { a } = await team()
  let changes = 1
  let seen = 0
  let free: () => void = () => {}
  let held = Promise.resolve()
  const { live } = fakeLive()
  const glance = () => {
    const at = changes
    return { isCurrent: () => at === changes, saw: () => void (at === changes && (seen = at)) }
  }
  office.browserLive = Object.assign(live, { needsTurn: () => seen !== changes, waitTurn: async () => (await held, seen === changes ? 'free' : 'waited'), glance }) as never
  office.setEquipment(a, { ...snap().staff.find((s) => s.id === a)!.equipment, mcpServers: ['office-browser'], allowedTools: ['office-browser'] })
  office.instruct(a, '해 줘')
  await settle()
  const looks = [
    ['browser_snapshot', {}],
    ['browser_take_screenshot', { type: 'png' }],
    ['browser_take_screenshot', { type: 'jpeg' }],
    ['browser_snapshot', {}],
  ] as const
  // 허락을 기다리는 사이 대표가 화면을 바꿨다 — 어느 보기가 먼저 끝나도 새 화면을 본 것이다
  for (let i = 0; i < looks.length; i++) {
    held = new Promise((r) => (free = r))
    const calls = looks.map(([tool, input]) => toolCall(a, tool, { ...input }, true))
    changes++
    free()
    assert.deepEqual(await Promise.all(calls.map((c) => c.allowed)), [true, true, true, true])
    assert.equal(await toolCall(a, 'browser_click').allowed, false)
    calls[i].done()
    assert.equal(await toolCall(a, 'browser_click').allowed, true, `${i}번째 보기`)
    changes++
  }
  // 똑같은 요청 둘 중 하나만 허락된 뒤 화면이 바뀌고 나머지가 허락되면, 먼저 시작한 것이 끝나도 새 화면을 본 것이 아니다
  const { opts } = rt(a)
  const snapshot = 'mcp__office-browser__browser_snapshot'
  for (const id of ['x1', 'x2']) opts.onToolUse(snapshot, {}, false, id)
  await opts.canUseTool(snapshot, {}, new AbortController().signal)
  changes++
  await opts.canUseTool(snapshot, {}, new AbortController().signal)
  for (const id of ['x1', 'x2']) opts.onBrowserToolDone(id, null)
  assert.equal(await toolCall(a, 'browser_click').allowed, false)
})

test('다 했어요: 누른 때 보이던 결재 한 건만 거둔다. 두 번 눌러도, 남의 번호나 다른 결재 번호로도 더 거두지 않는다', async () => {
  const { a, b } = await team()
  office.browserLive = fakeLive().live as never
  office.instruct(a, '해 줘')
  await settle()
  const asks = () => snap().staff.find((s) => s.id === a)!.approvals
  const [first, second] = [toolCall(a, 'browser_type', { element: '비밀번호', text: 'x' }), toolCall(a, 'browser_click', { target: 'e1' })]
  void rt(a).opts.canUseTool('Bash', { command: 'npm publish' }, new AbortController().signal)
  await settle()
  assert.equal(asks().length, 3)
  const [one, two, shell] = asks()
  assert.deepEqual([office.noteBrowserGiven(b, one.id), office.noteBrowserGiven(a, shell.id), office.noteBrowserGiven(a, one.id), office.noteBrowserGiven(a, one.id)], [false, false, true, false])
  assert.deepEqual(asks().map((x) => x.id), [two.id, shell.id])
  assert.equal(await first.allowed, false)
  office.decide(two.id, true)
  assert.equal(await second.allowed, true)
})
