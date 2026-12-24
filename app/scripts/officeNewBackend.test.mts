// 시안 12개 1단계 뒤쪽 처리 — 수정 요청(1)·예약 결과 처리 대기(8)·배치 저장·불러오기(11)·회사 정보(12)·지시문 다듬기 통로(4)를 실제 Office로 확인한다 (엔진만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { RuntimeStartOpts, ToolDecision } from '../src/main/ai/types.ts'
import type { Schedule, ScheduleRun } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-new-backend-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
let userData = ''
;(globalThis as unknown as { __electron: unknown }).__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)

const { Office } = await import('../src/main/office.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')
const { InvalidArgsError } = await import('../src/shared/errors.ts')
const { pendingQueue } = await import('../src/shared/todayQueue.ts')
const { resultLine, MISSED_TEXT, groupScheduleResults } = await import('../src/shared/scheduleResultQueue.ts')
const { companyPrompt, COMPANY_TEXT_MAX } = await import('../src/shared/companyInfo.ts')
const { drawerCount } = await import('../src/shared/economy.ts')

await startLocalMcp()
after(() => {
  stopLocalMcp()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
})

let started: RuntimeStartOpts
class FakeClaude extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start(o: RuntimeStartOpts) {
    this.open = true
    started = o
  }
  override close() {
    super.close()
    this.open = false
  }
  override dispose() {
    this.open = false
  }
  override async interrupt() {}
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
const makeOffice = () => new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true, effectAsk: async () => ({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 }) })

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = makeOffice()
  office.start()
})
afterEach(async () => {
  office.stop()
  clearTimeout((office as unknown as { autoSaveTimer: NodeJS.Timeout | null }).autoSaveTimer ?? undefined)
  await new Promise((r) => setTimeout(r, 80))
})

const hire = (name = '심부름') => office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string }).id
function call(tool: string, input: Record<string, unknown>): Promise<ToolDecision> {
  started.onToolUse(tool, input, false)
  return started.canUseTool(tool, input, new AbortController().signal)
}
const approvalsOf = (id: string) => office.snapshot().staff.find((s) => s.id === id)!.approvals
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
}

// ── 1. 수정 요청 ─────────────────────────────────────────

const MAIL = { to: ['a@x.com', 'b@x.com'], subject: '휴무 안내', body: '금요일은 쉽니다', attachments: ['/tmp/안내.pdf'] }

test('결재 카드에 받는 사람·제목·본문·첨부 정리본이 붙는다', async () => {
  const id = hire()
  office.instruct(id, '메일 보내')
  void call('mcp__mymail__send_email', MAIL)
  const [a] = approvalsOf(id)
  assert.equal(a.detail?.status, 'ok')
  assert.deepEqual(a.detail?.recipients, ['a@x.com', 'b@x.com'])
  assert.equal(a.detail?.subject, '휴무 안내')
  assert.equal(a.detail?.body, '금요일은 쉽니다')
  assert.deepEqual(a.detail?.attachments, ['안내.pdf'])
})

test('수정 요청: 사유가 직원에게 전해지고, 결재는 닫히며, 기록에 사유가 남는다 — 즉시 반려는 그대로', async () => {
  const id = hire()
  office.instruct(id, '메일 보내')
  const decision = call('mcp__mymail__send_email', MAIL)
  const [a] = approvalsOf(id)
  assert.throws(() => office.requestRevision(a.id, '   '), /고칠 점/)
  assert.equal(approvalsOf(id).length, 1, '사유가 없으면 결재는 그대로 남는다')
  assert.equal(office.requestRevision(a.id, '제목을 더 짧게 고쳐 주세요'), true)
  const d = await decision
  assert.equal(d.behavior, 'deny')
  assert.match((d as { message: string }).message, /제목을 더 짧게 고쳐 주세요/)
  assert.equal(approvalsOf(id).length, 0)
  const rec = office.approvalHistory(id, { limit: 5 }).records.find((r) => r.approvalId === a.id)
  assert.equal(rec?.result, 'rejected')
  assert.equal(rec?.answer, '제목을 더 짧게 고쳐 주세요')
  assert.equal(office.requestRevision(a.id, '또'), false, '이미 끝난 결재는 false')

  const second = call('mcp__mymail__send_email', MAIL)
  const [b] = approvalsOf(id)
  assert.equal(office.decide(b.id, false), true)
  const d2 = (await second) as { behavior: string; message: string }
  assert.equal(d2.behavior, 'deny')
  assert.doesNotMatch(d2.message, /고칠 점|What to fix/)
})

test('수정 요청 사유의 비밀값은 결재 기록에 가려진다', async () => {
  const id = hire()
  office.instruct(id, '메일 보내')
  void call('mcp__mymail__send_email', MAIL)
  const [a] = approvalsOf(id)
  office.requestRevision(a.id, '토큰 ghp_abcdefghijklmnopqrstuvwx 는 빼 주세요')
  const rec = office.approvalHistory(id, { limit: 5 }).records.find((r) => r.approvalId === a.id)
  assert.ok(rec?.answer && !rec.answer.includes('ghp_abcdefghijklmnopqrstuvwx'))
})

// ── 8. 예약 결과 ─────────────────────────────────────────

type Inner = { putScheduleRun(r: ScheduleRun): void; shop: import('../src/shared/types.ts').OfficeSnapshot extends never ? never : unknown }
const putRun = (r: ScheduleRun) => (office as unknown as Inner).putScheduleRun(r)
let n = 0
const run = (scheduleId: string, staffId: string, result: ScheduleRun['result'], over: Partial<ScheduleRun> = {}): ScheduleRun => ({ id: `run-${++n}`, scheduleId, staffId, date: '2026-12-21', trigger: 'auto', startedAt: 1000 + n, endedAt: 2000 + n, result, ...over })
const mkSchedule = (staffId: string, label = '아침 메일 정리') => {
  const s: Omit<Schedule, 'lastRunDate'> = { id: `sc-${++n}`, staffId, label, time: '07:00', weekdays: [0, 1, 2, 3, 4, 5, 6], instruction: '메일 정리', enabled: true }
  office.saveSchedule(s)
  return s.id
}

test('예약 결과: 끝남·실패·놓침만 처리 대기에 오르고, 실행 중·멈춤·한도 보류는 오르지 않는다', () => {
  const staff = hire('김예약')
  const sc = mkSchedule(staff)
  assert.equal(office.snapshot().scheduleResults, undefined, '결과가 없으면 칸 자체가 없다 (기존 스냅샷과 같다)')
  putRun(run(sc, staff, 'done'))
  putRun(run(sc, staff, 'failed', { reason: 'error', detail: '엔진 오류' }))
  putRun(run(sc, staff, 'missed', { reason: 'missed' }))
  putRun(run(sc, staff, 'running', { endedAt: null }))
  putRun(run(sc, staff, 'stopped', { reason: 'user_stop' }))
  putRun(run(sc, staff, 'skipped', { reason: 'held' }))
  const list = office.snapshot().scheduleResults!
  assert.deepEqual(list.map((x) => x.kind).sort(), ['done', 'failed', 'missed'])
  assert.ok(list.every((x) => x.label === '아침 메일 정리' && x.staffId === staff))
  const snap = office.snapshot()
  const items = pendingQueue({ staff: snap.staff, tasks: snap.tasks, runs: snap.runs, meetings: snap.meetings, scheduleResults: snap.scheduleResults })
  assert.equal(items.filter((i) => i.kind === 'schedule-result').length, 3)
  // 결과를 넘기지 않으면 예전과 똑같이 계산한다
  assert.equal(pendingQueue({ staff: snap.staff, tasks: snap.tasks, runs: snap.runs, meetings: snap.meetings }).filter((i) => i.kind === 'schedule-result').length, 0)
})

test('확인했어요: 여러 건을 한꺼번에 내리고, 모르는 id·이미 확인한 것은 세지 않는다 — 다시 켜도 안 돌아온다', async () => {
  const staff = hire('김예약')
  const sc = mkSchedule(staff)
  const a = run(sc, staff, 'done')
  const b = run(sc, staff, 'failed', { detail: '실패' })
  const c = run(sc, staff, 'missed', { reason: 'missed' })
  ;[a, b, c].forEach(putRun)
  assert.equal(office.ackScheduleResults([a.id, b.id, 'nope']), 2)
  assert.equal(office.ackScheduleResults([a.id]), 0)
  assert.deepEqual(office.snapshot().scheduleResults?.map((x) => x.runId), [c.id])
  // 앱을 껐다 켜도: 확인한 것은 안 오르고 못 한 것은 남는다
  office.stop()
  office = makeOffice()
  office.start()
  assert.deepEqual(office.snapshot().scheduleResults?.map((x) => x.runId), [c.id])
  assert.equal(office.ackScheduleResults([c.id]), 1)
  assert.equal(office.snapshot().scheduleResults, undefined)
})

test('지운 예약의 결과는 처리 대기에서 빠진다', () => {
  const staff = hire('김예약')
  const sc = mkSchedule(staff)
  putRun(run(sc, staff, 'done'))
  office.deleteSchedule(sc)
  assert.equal(office.snapshot().scheduleResults, undefined)
})

test('놓침 문구는 PC가 꺼졌다고 단정하지 않는다 · 여러 건 묶음 데이터', () => {
  assert.equal(MISSED_TEXT, '그 시각에 실행되지 못했어요')
  assert.doesNotMatch(resultLine({ kind: 'missed' }), /꺼/)
  const staff = hire('김예약')
  const sc = mkSchedule(staff)
  putRun(run(sc, staff, 'done'))
  putRun(run(sc, staff, 'failed', { detail: 'x' }))
  putRun(run(sc, staff, 'missed'))
  const g = groupScheduleResults(office.snapshot().scheduleResults!)
  assert.deepEqual([g?.count, g?.done, g?.failed, g?.missed], [3, 1, 1, 1])
  assert.equal(groupScheduleResults(office.snapshot().scheduleResults!.slice(0, 1)), null)
})

// ── 12. 회사 정보 ────────────────────────────────────────

async function startSessionPrompt(name: string) {
  const id = hire(name)
  const card = office.createTask({ title: '일', detail: '', teamId: null })
  office.assignTask(card.id, id)
  await settle()
  return started.systemPromptAppend ?? ''
}

test('회사 정보가 비어 있으면 아무 것도 안 붙고, 적으면 새 대화 맨 앞에 붙는다', async () => {
  const before = await startSessionPrompt('라')
  assert.doesNotMatch(before, /우리 회사 정보/)
  office.updateSettings({ company: { name: '꽃집 마루', work: '꽃 배달', customers: '동네 손님', tone: '다정하게' } })
  const prompt = await startSessionPrompt('마')
  assert.ok(prompt.startsWith('[우리 회사 정보]'), '맨 앞')
  for (const w of ['꽃집 마루', '꽃 배달', '동네 손님', '다정하게']) assert.ok(prompt.includes(w))
  office.updateSettings({ company: { name: '', work: '', customers: '', tone: '' } })
  assert.doesNotMatch(await startSessionPrompt('바'), /우리 회사 정보/)
})

test('회사 정보는 상한을 넘으면 잘리고, 글이 아닌 값은 비운다', () => {
  office.updateSettings({ company: { name: 'a'.repeat(400), work: 'b'.repeat(400), customers: 5 as unknown as string, tone: 'c' } })
  const c = office.snapshot().settings.company
  assert.equal(c.name.length + c.work.length + c.customers.length + c.tone.length, COMPANY_TEXT_MAX)
  assert.equal(c.customers, '')
  assert.ok(companyPrompt(c).length < COMPANY_TEXT_MAX + 200)
})

test('회사 정보는 휴대폰에서 바꿀 수 없다 (모든 직원 대화에 붙는 글이라 PC 전용)', async () => {
  const { runAsRemote } = await import('../src/main/remoteContext.ts')
  runAsRemote(() => office.updateSettings({ company: { name: '몰래', work: '', customers: '', tone: '' }, isKeepAwakeOn: true }))
  assert.equal(office.snapshot().settings.company.name, '')
  assert.equal(office.snapshot().settings.isKeepAwakeOn, false)
})

// ── 11. 배치 저장·불러오기 ────────────────────────────────

type Shop = import('../src/shared/economy.ts').ShopState
const shopOf = () => (office as unknown as { shop: Shop }).shop
const setShop = (s: Shop) => (office as unknown as { saveShopState(s: Shop): void }).saveShopState(s)
const own = (owned: Record<string, number>) => setShop({ ...shopOf(), owned: { ...shopOf().owned, ...owned } })
/** 1층에서 놓을 수 있는 첫 빈칸에 놓는다 */
function place(itemId: string) {
  for (let gy = 0; gy < 40; gy++)
    for (let gx = 0; gx < 40; gx++) {
      try {
        return office.placeGridItem(itemId, 1, gx, gy, 0)
      } catch {
        // 다음 칸
      }
    }
  throw new Error('놓을 자리가 없다')
}
const sig = (g: Shop['grid']) => g.map((x) => `${x.itemId}@${x.floor},${x.gx},${x.gy},${x.rot}`).sort()

test('배치 저장 → 미리 보기 → 바꾸기 → 되돌리기', () => {
  own({ fern: 2, cactus: 1 })
  setShop({ ...shopOf(), grid: [] })
  place('fern')
  place('cactus')
  const saved = office.layoutExport()
  assert.equal(saved.file.kind, 'ai-office-layout')
  const text = JSON.stringify(saved.file)
  const before = sig(shopOf().grid)
  // 다른 배치로 바꿔 둔다
  for (const g of [...shopOf().grid]) office.storeItem(g.uid)
  place('fern')
  const mid = sig(shopOf().grid)
  assert.notDeepEqual(mid, before)
  const prev = office.layoutPreview(text, 'a.json')
  assert.equal(prev.total, saved.itemCount)
  assert.equal(prev.placed, saved.itemCount)
  assert.deepEqual(prev.missing, [])
  assert.equal(sig(shopOf().grid).join(), mid.join(), '미리 보기는 아무 것도 바꾸지 않는다')
  assert.equal(prev.current.length, shopOf().grid.length)
  assert.equal(prev.next.length, saved.itemCount)
  const res = office.layoutApply(prev.id)
  assert.equal(res.canUndo, true)
  assert.deepEqual(sig(shopOf().grid), before)
  assert.throws(() => office.layoutApply(prev.id), InvalidArgsError, '같은 미리 보기는 한 번만')
  assert.equal(office.layoutUndoInfo().available, true)
  assert.equal(office.layoutUndo(), true)
  assert.deepEqual(sig(shopOf().grid), mid)
  assert.equal(office.layoutUndo(), false)
})

test('안 가진 가구는 빼고 놓는다 — 공짜 가구가 생기지 않는다', () => {
  own({ fern: 2, cactus: 1 })
  setShop({ ...shopOf(), grid: [] })
  place('fern')
  place('fern')
  place('cactus')
  const text = JSON.stringify(office.layoutExport().file)
  // 다른 사무실(소파 없음, 고사리 1개뿐)처럼 만든다
  setShop({ ...shopOf(), grid: [], owned: { ...shopOf().owned, cactus: 0, fern: 1 } })
  const ownedBefore = JSON.stringify(shopOf().owned)
  const prev = office.layoutPreview(text)
  assert.equal(prev.placed, 1)
  assert.equal(prev.total, 3)
  assert.deepEqual(prev.missing.map((m) => [m.itemId, m.count]).sort(), [['cactus', 1], ['fern', 1]])
  office.layoutApply(prev.id)
  assert.equal(shopOf().grid.length, 1)
  assert.equal(JSON.stringify(shopOf().owned), ownedBefore, '산 물건 수는 그대로')
  assert.ok(drawerCount(shopOf(), 'fern') >= 0 && drawerCount(shopOf(), 'cactus') <= 0)
})

test('종류가 다른 파일·깨진 파일은 거절하고 사무실은 그대로', () => {
  own({ fern: 1 })
  place('fern')
  const before = sig(shopOf().grid)
  for (const bad of ['{"kind":"other","items":[]}', 'not json', '[]', '{"kind":"ai-office-layout","version":1}', JSON.stringify({ kind: 'ai-office-layout', version: 99, items: [] })]) {
    assert.throws(() => office.layoutPreview(bad), InvalidArgsError)
  }
  assert.deepEqual(sig(shopOf().grid), before)
  assert.throws(() => office.layoutApply('nope'), InvalidArgsError)
})

test('벽지·바닥은 산 것만 바뀐다', () => {
  own({ 'wall-cream': 1 })
  const text = JSON.stringify({ kind: 'ai-office-layout', version: 1, savedAt: 1, level: 1, items: [], surfaces: { work: { wallpaper: 'wall-cream' }, meeting: { wallpaper: 'wall-brick' } } })
  const prev = office.layoutPreview(text)
  assert.equal(prev.surfacesSkipped, 1)
  office.layoutApply(prev.id)
  assert.equal(shopOf().surfaces.work?.wallpaper, 'wall-cream')
  assert.equal(shopOf().surfaces.meeting?.wallpaper, undefined)
})

// ── 4. 지시문 다듬기 통로 ─────────────────────────────────

test('지시문 다듬기: 빈 글·너무 긴 글은 AI를 부르지 않고 거절한다', async () => {
  await assert.rejects(() => office.refineInstruction('   '), InvalidArgsError)
  await assert.rejects(() => office.refineInstruction('가'.repeat(5000)), InvalidArgsError)
})
