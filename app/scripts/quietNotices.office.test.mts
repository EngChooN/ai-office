// 사용량·보류/재개·완전 자율 안내는 대화방에 올리지 않고 앱 알림과 스냅샷의 최근 안내(휴대폰)로만, 같은 기간엔 한 번만 — npm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, beforeEach, test } from 'node:test'
import type { PlanUsage } from '../src/shared/types.ts'
import type { OfficeNotice } from '../src/shared/officeNotice.ts'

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
const { isOldNotice } = await import('../src/shared/chatNotice.ts')
const { addOfficeNotice, freshOfficeNotice, OFFICE_NOTICE_MAX, readOfficeNotices } = await import('../src/shared/officeNotice.ts')
const { autoSummaryText } = await import('../src/shared/autoApprove.ts')
const { fmtDate, LANGS, setLang, t, tx } = await import('../src/shared/i18n/index.ts')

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

test('사용량: 초기화 시각을 모르고 알린 뒤 진짜 시각이 와도 같은 기간이면 다시 알리지 않고, 껐다 켜도 같다', () => {
  inner.onRateLimit({ status: 'allowed', unifiedWindows: { five_hour: { utilization: 0.8 } } })
  assert.equal(usageNotes().length, 1)
  inner.onRateLimit(usage(0.85))
  assert.equal(usageNotes().length, 1)
  assert.deepEqual(db.loadBudgetAlerts(), [`plan:five_hour:${reset * 1000}:0.8`])
  office.stop()
  open()
  inner.onRateLimit(usage(0.9))
  assert.equal(usageNotes().length, 0)
  inner.onRateLimit(usage(0.8, reset + 5 * 3600))
  assert.equal(usageNotes().length, 1, '새 기간에는 알린다')
})

test('휴대폰: 알린 안내가 스냅샷에 남아 앱을 다시 켠 뒤 열어도 보인다. 최근 것만 남긴다', () => {
  assert.equal(office.snapshot().notices, undefined)
  inner.onRateLimit(usage(0.8))
  inner.onCodexRateLimit(usage(1))
  inner.planUsage = [{ type: 'five_hour', percent: 99, resetsAt: Date.now() + HOUR, status: 'allowed', updatedAt: Date.now() }]
  inner.holdJob({ kind: 'plan', id: 'x', staffId: 'none', label: '일' })
  inner.planUsage = []
  inner.releaseHeldIfRecovered()
  office.setAutoFull(true)
  office.setAutoFull(false)
  const got = office.snapshot().notices!
  assert.deepEqual(got.map((n) => n.kind), ['usage', 'usageCodex', 'held', 'resumed', 'autoDone'])
  assert.deepEqual(got.map((n) => [n.title, n.body]), notes.map((n) => [n.title, n.body]), 'PC 알림과 같은 글')
  office.stop()
  open()
  assert.deepEqual(office.snapshot().notices, got)
  assert.equal(db.recentChat(100).length, 0)
  let list = got
  for (let i = 0; i < 20; i++) list = addOfficeNotice(list, { at: 1, kind: 'held', title: `${i}`, body: '' })
  assert.equal(list.length, OFFICE_NOTICE_MAX)
  assert.ok(list.every((n, i) => i === 0 || n.id > list[i - 1].id), '시계가 뒤로 가도 번호는 커진다')
})

test('휴대폰 한 줄: 못 본 것 가운데 최근 하나와 개수, 처음 켠 기기에는 띄우지 않는다', () => {
  const n = (id: number, kind: OfficeNotice['kind']): OfficeNotice => ({ id, at: id, kind, title: `${id}`, body: '' })
  const list = [n(1, 'held'), n(2, 'resumed'), n(3, 'usage')]
  assert.deepEqual(freshOfficeNotice(list, null), { show: null, count: 0, seen: 3 })
  assert.deepEqual(freshOfficeNotice(list, 0), { show: list[2], count: 3, seen: 3 })
  assert.deepEqual(freshOfficeNotice(list, 2), { show: list[2], count: 1, seen: 3 }, 'Claude 사용량도 띄운다')
  assert.deepEqual(freshOfficeNotice(list, 3), { show: null, count: 0, seen: 3 })
  assert.deepEqual(freshOfficeNotice([], null), { show: null, count: 0, seen: 0 })
  assert.deepEqual(readOfficeNotices([list[0], { id: 'x' }, null]), [list[0]])
  assert.deepEqual(readOfficeNotices('x'), [])
})

test('옛 안내 문구: 지금 사전으로 만든 4개 언어 안내 전체와 예전 판본은 알아본다', () => {
  const when = { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' } as const
  try {
    for (const lang of LANGS) {
      setLang(lang)
      const at = fmtDate(new Date(2026, 11, 24, 22, 30), when)
      const made = [
        ...['five_hour', 'seven_day', 'thirty_day', 'seven_day_opus', 'seven_day_sonnet', 'seven_day_overage_included'].flatMap((w) =>
          ['Claude · ', 'Codex · ', 'GPT(Codex) · '].flatMap((e) => [80, 100].map((percent) => `📊 ${e}${t('notify.planUsageBody', { percent, window: tx(`notify.planWindow.${w}`, w) })}${t('notify.planReset', { when: at })}`))),
        `📊 Claude · ${t('notify.planUsageBody', { percent: 80, window: tx('planUsage.window.overage', '') })}`,
        `⏳ ${t('notify.planHeldBody', { percent: 95, when: at })}`,
        ...[1, 3].map((k) => `▶️ ${t('notify.planResumed', { n: k })}`),
      ]
      const mark = { ko: '완전 자율을 마쳤어요', en: 'Full autonomy finished', ja: '完全自律が終わりました', zh: '完全自主已结束' }[lang]
      for (const c of [{ edit: 0, command: 0, other: 0, waiting: 0, answered: 0 }, { edit: 1, command: 2, other: 3, waiting: 1, answered: 1 }]) made.push(`🤖 ${mark} — ${autoSummaryText(c)}`, `🤖 ${mark} — ${autoSummaryText(c)}\n· 정리드: 질문 → 답\n둘째 줄`)
      for (const x of made) assert.ok(isOldNotice(x), `${lang}: ${x}`)
    }
  } finally {
    setLang('ko')
  }
  for (const x of [
    '📊 플랜 사용률 7일 80% · 10. 24. 오후 10:30에 초기화',
    '📊 Codex · Plan usage 5 hours 100% · resets 10/24, 10:30 PM',
    '📊 Claude プラン使用率 直近7日 80% · 10/24 22:30にリセット',
    '📊 Claude 套餐使用率 7 天 80% · 10/24 22:30 重置',
    '⏳ 플랜 사용률이 96%라 예약 업무와 기획 자동 진행을 10. 24. 오후 10:30까지 보류해요. 회복되면 자동으로 이어 가요. 급하면 상황판의 [바로 시작]을 누르세요.',
    '⏳ Plan usage is at 96%, so scheduled work and automatic plan steps are on hold until 10/24, 10:30 PM. They resume automatically once the limit recovers. If it is urgent, press [Start now] on the status board.',
    '⏳ プラン使用率が96%のため、予約業務と企画の自動進行を10/24 22:30まで保留します。回復すると自動で再開します。急ぐ場合は状況ボードの[今すぐ開始]を押してください。',
    '⏳ 套餐使用率已达 96%，预约任务和规划的自动推进将暂缓到 10/24 22:30。额度恢复后会自动继续。若很紧急，请点击状态看板的“立即开始”。',
    '📊 Claudeプラン使用率 5時間 80% · 10/24 22:30にリセット',
    '⏳ AIプラン使用量が90%のため、予約業務と企画の自動進行を10/24 22:30まで保留します。回復すると自動で再開します。急ぐ場合は状況ボードの[今すぐ開始]を押してください。',
    '⏳ AI 套餐使用率已达 90%，预约任务和规划的自动推进将暂缓到 10/24 22:30。额度恢复后会自动继续。若很紧急，请点击状态看板的“立即开始”。',
    '🤖 完全自律モードです — すべてのスタッフが質問せず最後まで進め、危険な作業はスキップして報告に残します。',
    '▶️ 플랜 한도가 풀려 보류했던 일 2건을 시작했어요.',
    '🤖 자동결재를 시작해요. 위험 명령·푸시·외부 전송은 기다렸다가 결재함에 남겨요.',
    '🤖 자동결재를 마쳤어요 — 자동결재 54건(파일 수정 1·기타 53), 기다리는 것 2건, 대신 답한 질문 0건',
    '🤖 Full autonomy is on — every approval is granted, risky actions included, and staff carry on to the end.',
    '🤖 完全自律がオンになりました — スタッフごとの設定に関係なく、危険な作業も含めすべて承認して最後まで進めます。',
    '🤖 完全自主已开启 — 无论员工的审批设置如何，包括危险操作在内全部批准并推进到完成。',
  ])
    assert.ok(isOldNotice(x), x)
})

/** 앱 안내와 비슷하지만 사람이 쓴 글 (4개 언어) */
const HUMAN = [
  '📊 Claude 사용량 80% 확인해 주세요',
  '📊 Claude · 사용량 80% (최근 7일)인데 왜 이렇게 빨리 차나요?',
  '📊 Claude · 사용량 80% (최근 7일) · 12. 24. 오후 02:00에 초기화\n이 알림 그만 보내 주세요',
  '📊 Claude · 사용량 85% (이번 주)',
  '📊 Claude · Usage 80% (last 5 hours) — please check',
  '📊 Claude · 使用量 80%（直近7日）を確認してください',
  '📊 Claude · 用量 80%（最近 7 天）请确认',
  '⏳ AI 사용량이 95%라 오늘은 여기까지만 해요',
  '⏳ AI usage is at 95%, please slow down',
  '⏳ AIの使用量が95%です。控えめにお願いします',
  '⏳ AI 用量已达 95%，请先停一下',
  '▶️ AI 요금제 한도가 풀려 다시 시작해 주세요',
  '▶️ The AI plan limit recovered — please restart',
  '▶️ AIプラン上限が回復したので再開してください',
  '▶️ AI 套餐额度已恢复，请继续',
  '🤖 완전 자율을 마쳤어요 — 결과 정리해 주세요',
  '🤖 완전 자율 단계예요 이게 무슨 뜻이에요?',
  '🤖 Full autonomy finished — summarize it please',
  '🤖 完全自律が終わりました まとめてください',
  '🤖 完全自主已结束 请总结',
]

test('비슷하게 쓴 대표의 옛 글(meta 없음)은 화면·검색·개수에 그대로 보인다', () => {
  for (const x of HUMAN) db.insertChat('me', x)
  assert.deepEqual(HUMAN.filter(isOldNotice), [])
  assert.deepEqual(db.recentChat(100).map((m) => m.text), HUMAN)
  assert.equal(db.chatPage('', 100).total, HUMAN.length)
  assert.ok(db.searchChat('확인해 주세요', null, 'office').some((m) => m.text === HUMAN[0]))
})

test('이미 쌓인 안내는 기록에 남기고 화면·검색·이전 대화·개수에서만 뺀다. 사람이 쓴 말과 다른 안내는 그대로', () => {
  const old = [
    '📊 Claude · 사용량 80% (최근 7일) · 12. 24. 오후 02:00에 초기화',
    '📊 Claude 플랜 사용률 5시간 80% · 10. 24. 오후 10:30에 초기화',
    '📊 GPT(Codex) · Usage 80% (last 5 hours) · resets 12/24, 02:00 PM',
    '▶️ AI 요금제 한도가 풀려 보류했던 일 1건을 시작했어요.',
    '🤖 자동결재를 시작해요 (오후 07:04까지, 1시간). 위험 명령·푸시·외부 전송은 기다렸다가 결재함에 남겨요.',
    '🤖 완전 자율을 마쳤어요 — 대신 승인 2건 · 기다리는 것 0건 · 대신 답한 질문 1건\n· 정리드: 답',
    '🤖 完全自主已开启 — 无论员工的审批设置如何，包括危险操作在内全部批准并推进到完成。',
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
