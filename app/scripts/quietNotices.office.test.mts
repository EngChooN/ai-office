// 사용량·보류/재개·완전 자율 안내는 대화방에 올리지 않고 앱 알림으로만, 같은 기간엔 한 번만 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, beforeEach, test } from 'node:test'
import type { PlanUsage } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'quiet-notices-'))
process.env.HOME = path.join(root, 'home')
fs.mkdirSync(process.env.HOME)
let userData = ''
;(globalThis as unknown as { __electron: unknown }).__electron = {
  app: { getPath: () => userData, getVersion: () => '0.0.0', getLocale: () => 'ko', getAppPath: () => process.cwd(), isPackaged: false, on() {} },
  net: { isOnline: () => true, fetch: () => assert.fail('시험에서는 AI 서버에 묻지 않는다') },
}
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office } = await import('../src/main/office.ts')
const db = await import('../src/main/db.ts')

type Inner = { onRateLimit(i: unknown): void; onCodexRateLimit(i: unknown): void; holdJob(j: unknown): boolean; releaseHeldIfRecovered(): void; planUsage: PlanUsage[]; auto: { wasActive: boolean } }
let office: InstanceType<typeof Office>
let inner: Inner
let notes: { title: string; body: string }[] = []
function open() {
  office = new Office({ isNetBack: async () => true })
  notes = []
  office.on('notify', (n: { title: string; body: string }) => notes.push(n))
  office.start()
  inner = office as unknown as Inner
}
beforeEach(() => {
  office?.stop()
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  open()
})
after(() => {
  office.stop()
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true })
})

const HOUR = 3_600_000
const reset = Math.floor((Date.now() + 4 * HOUR) / 1000)
const usage = (utilization: number, resetsAt = reset) => ({ status: 'allowed', unifiedWindows: { five_hour: { utilization, resetsAt } } })
const usageNotes = () => notes.filter((n) => n.body.includes('사용량'))

test('사용량: 여러 번 확인해도, 앱을 다시 켜도 80%·100%를 기간마다 한 번만 알리고 대화방에는 올리지 않는다', () => {
  for (const u of [0.8, 0.81, 0.85]) inner.onRateLimit(usage(u))
  assert.equal(usageNotes().length, 1)
  assert.deepEqual(db.loadBudgetAlerts(), [`plan:five_hour:${reset * 1000}:0.8`], '알린 키가 저장돼 있다')
  office.stop()
  open()
  inner.onRateLimit(usage(0.9))
  assert.equal(usageNotes().length, 0, '다시 켜도 같은 기간이면 조용히')
  inner.onRateLimit(usage(1))
  inner.onRateLimit(usage(1))
  assert.equal(usageNotes().length, 1, '100%는 한 번 더')
  inner.onCodexRateLimit(usage(0.8))
  inner.onCodexRateLimit(usage(0.8))
  assert.equal(usageNotes().length, 2, 'GPT는 따로 한 번')
  inner.onRateLimit(usage(0.95, Math.floor((Date.now() - HOUR) / 1000)))
  assert.equal(usageNotes().length, 2, '이미 초기화된 기간의 남은 값으로는 알리지 않는다')
  assert.equal(db.recentChat(100).length, 0)
})

test('보류·재개와 완전 자율 켜짐·마침: 대화방은 그대로, 보류·재개·마침은 앱 알림으로', () => {
  inner.planUsage = [{ type: 'five_hour', percent: 99, resetsAt: Date.now() + HOUR, status: 'allowed', updatedAt: Date.now() }]
  assert.equal(inner.holdJob({ kind: 'plan', id: 'x', staffId: 'none', label: '일' }), true)
  assert.match(notes.at(-1)!.title, /미뤘어요/)
  inner.planUsage = []
  inner.releaseHeldIfRecovered()
  assert.match(notes.at(-1)!.title, /다시 시작했어요/)
  office.setAutoFull(true)
  assert.equal(inner.auto.wasActive, true)
  const before = notes.length
  office.setAutoFull(false)
  assert.equal(notes.length, before + 1, '마침 요약 알림')
  assert.equal(db.recentChat(100).length, 0)
})

test('이미 쌓인 안내는 기록에 남기고 화면·검색·이전 대화·개수에서만 뺀다. 사람이 쓴 말과 다른 안내는 그대로', () => {
  const old = [
    '📊 Claude · 사용량 80% (최근 7일) · 12. 24. 오후 02:00에 초기화',
    '📊 Claude 플랜 사용률 5시간 80% · 10. 24.에 초기화',
    '📊 GPT(Codex) · Usage 80% (last 5 hours)',
    '⏳ AI 사용량이 95%라 예약한 일과 기획 자동 진행을 미뤄요.',
    '▶️ AI 요금제 한도가 풀려 보류했던 일 1건을 시작했어요.',
    '🤖 자동결재를 시작해요 (오후 07:04까지, 1시간).',
    '🤖 완전 자율 단계예요 — 모든 직원이',
    '🤖 완전 자율이 켜졌어요 — 직원별',
    '🤖 완전 자율을 마쳤어요 — 대신 승인 2건\n· 정리드: 답',
    '🤖 Full autonomy finished — 2 approved',
    '🤖 完全自律がオンになりました — ス',
    '🤖 完全自主已开启 — 不管',
  ]
  const keep = ['▶️ "화면" 기획을 다시 진행해요.', '📊 이번 달 매출 80% 달성', '✅ 결정: 진행', '🤖 완전 자율 어때요?']
  const first = db.insertChat('me', keep[0])
  for (const x of old) db.insertChat('me', x)
  for (const x of keep.slice(1)) db.insertChat('me', x)
  const mine = db.insertChat('me', old[0], undefined, undefined, undefined, false, { deliveries: [{ staffId: 's', state: 'done' }] } as never)
  const inTeam = db.insertChat('s', old[0], undefined, undefined, 'team-1')
  const shown = [...keep, old[0]]
  assert.deepEqual(db.recentChat(100).filter((m) => !m.room).map((m) => m.text), shown)
  assert.ok(db.recentChat(100).some((m) => m.id === inTeam.id))
  const page = db.chatPage('', 100)
  assert.deepEqual([page.total, page.messages.length, page.hasMore], [shown.length, shown.length, false])
  assert.deepEqual(db.chatPage('', 2, mine.id).messages.map((m) => m.text), keep.slice(2))
  assert.deepEqual(db.searchChat('사용량', null, 'office').map((m) => m.id), [mine.id])
  assert.deepEqual(db.chatAround(first.id).map((m) => m.text), shown)
  assert.equal(db.roomChatAll('').length, old.length + shown.length, '기록은 지우지 않는다')
})
