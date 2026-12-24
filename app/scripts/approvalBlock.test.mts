// 결재 승인 차단: 받는 사람 미확인·생략 있음(수신자 201명·첨부 51개) 결재는 decide(id,true)가 막고, 반려·수정 요청은 그대로 (폰·원격 통로 포함)
// approvalRecord.test.mts와 같은 방식

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'
import type { Approval } from '../src/shared/types.ts'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'approval-block-'))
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
const { approvalDetailOf, approvalBlockReason } = await import('../src/shared/approvalDetail.ts')
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { REMOTE_MARK, runAsRemote } = await import('../src/main/remoteContext.ts')

after(() => {
  db.closeDb()
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
})

class FakeClaude extends ClaudeRuntime {
  private open = false
  override get isOpen() {
    return this.open
  }
  override start() {
    this.open = true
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

/** 결재 카드 AI 추정은 가짜로 — 진짜 claude를 띄우면 임시 HOME에 세션 파일을 늦게 써서 뒷정리(rmSync)가 ENOTEMPTY로 깨진다.
 * 부른 것은 시험마다 다 기다린다 (지운 뒤·다음 시험 DB에 늦게 쓰지 않게) */
const effectAsks: Promise<unknown>[] = []
const effectAsk = () => {
  const p = Promise.resolve({ text: '{"does":[]}', costUsd: 0, tokensIn: 0, tokensOut: 0 })
  effectAsks.push(p)
  return p
}

type OfficeT = InstanceType<typeof Office>
let office: OfficeT
// 테스트가 건드리는 Office 안쪽 (private)
type Inner = {
  demoApprovalIds: Set<string>
  textAsks: Map<string, { staffId: string; question: string; taskId: string | null }>
  restoredAsks: Map<string, unknown>
  hired: Map<string, { approvals: Approval[] }>
  origins: Map<string, unknown[]>
  rules: unknown[]
  addApproval(a: Approval): void
  autoDecide(staffId: string, toolName: string, input: Record<string, unknown>, summary: string): Promise<unknown> | null
  pruneApprovalRecords(): void
}
const inner = () => office as unknown as Inner

beforeEach(() => {
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'ud-'))
  db.openDb()
  office = new Office({ makeRuntime: (_p, onEvent) => new FakeClaude(onEvent), isNetBack: async () => true, effectAsk })
  office.start()
})
afterEach(async () => {
  await Promise.allSettled(effectAsks.splice(0))
  office.stop()
  // 자동결재 저장 예약이 닫힌 DB를 건드리지 않게 거둔다
  clearTimeout((office as unknown as { autoSaveTimer: NodeJS.Timeout | null }).autoSaveTimer ?? undefined)
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
  await new Promise((r) => setTimeout(r, 50))
})

const hire = () => office.hire({ name: '강백엔', role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string }).id
let seq = 0
/** 결재함에 결재 하나를 올린다 (세션 없이 처리되도록 demo 결재로) */
function ask(staffId: string, over: Partial<Approval> = {}) {
  const a: Approval = { id: `ap-${++seq}`, staffId, toolName: 'Read', summary: '/tmp/a.txt', createdAt: Date.now() - 5000, ...over }
  inner().demoApprovalIds.add(a.id)
  inner().addApproval(a)
  return a
}


const mailAsk = (staffId: string, input: Record<string, unknown>, tool = 'mcp__gmail__send_email') => ask(staffId, { toolName: tool, summary: '메일 보내기', detail: approvalDetailOf(tool, input) ?? undefined })
const users = (n: number) => Array.from({ length: n }, (_, i) => `u${i}@x.com`)
const blockedReason = (fn: () => unknown) => {
  try {
    fn()
  } catch (e) {
    return (e as { code?: string; reason?: string }).code === 'blocked' ? (e as { reason: string }).reason : 'other'
  }
  return null
}
const stillPending = (id: string, aid: string) => inner().hired.get(id)!.approvals.some((a) => a.id === aid)

test('detail: 수신자 201명·첨부 51개는 전체 수와 isTruncated를 담고 목록만 상한으로 자른다', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: users(201), cc: users(3), subject: 's', body: 'b', attachments: Array.from({ length: 51 }, (_, i) => `f${i}.pdf`) })!
  assert.equal(d.recipients.length, 200)
  assert.equal(d.recipientCount, 201)
  assert.equal(d.ccCount, 3)
  assert.equal(d.bccCount, 0)
  assert.equal(d.attachments.length, 50)
  assert.equal(d.attachmentCount, 51)
  assert.equal(d.isTruncated, true)
  assert.equal(approvalBlockReason(d), 'detail_truncated')
})

test('detail: 상한 안(200명·50개)이면 생략 아님·허락 가능', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: users(200), bcc: users(200), subject: 's', body: 'b', attachments: Array.from({ length: 50 }, (_, i) => `f${i}`) })!
  assert.equal(d.isTruncated, false)
  assert.equal(d.recipientCount, 200)
  assert.equal(d.attachmentCount, 50)
  assert.equal(approvalBlockReason(d), null)
})

test('detail: 참조·숨은 참조 201명도 생략 표시', () => {
  assert.equal(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', cc: users(201) })!.isTruncated, true)
  assert.equal(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', bcc: users(201) })!.isTruncated, true)
})

test('approvalBlockReason: 받는 사람 미확인·읽지 못함·본문 잘림은 막고, detail 없으면 통과', () => {
  assert.equal(approvalBlockReason(approvalDetailOf('mcp__gmail__send_email', { subject: 's', body: 'b' })), 'recipient_unknown')
  assert.equal(approvalBlockReason(approvalDetailOf('mcp__x__send_thing', { payload: 1 })), 'recipient_unknown')
  assert.equal(approvalBlockReason(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', body: 'x'.repeat(20_001) })), 'detail_truncated')
  assert.equal(approvalBlockReason(undefined), null)
  assert.equal(approvalBlockReason(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', body: 'b' })), null)
})

test('decide(id,true): 받는 사람 미확인 결재는 막고 결재는 그대로 남는다', () => {
  const id = hire()
  const a = mailAsk(id, { subject: 's', body: 'b' })
  assert.equal(blockedReason(() => office.decide(a.id, true)), 'recipient_unknown')
  assert.equal(stillPending(id, a.id), true)
})

test('decide(id,true): 수신자 201명·첨부 51개 결재는 막는다 (PC·폰 호출 모두)', () => {
  const id = hire()
  const many = mailAsk(id, { to: users(201), subject: 's', body: 'b' })
  const files = mailAsk(id, { to: 'a@x.com', subject: 's', body: 'b', attachments: Array.from({ length: 51 }, (_, i) => `f${i}`) })
  assert.equal(blockedReason(() => office.decide(many.id, true)), 'detail_truncated')
  assert.equal(blockedReason(() => runAsRemote(() => office.decide(many.id, true))), 'detail_truncated')
  assert.equal(blockedReason(() => office.decide(files.id, true, REMOTE_MARK)), 'detail_truncated')
  assert.equal(stillPending(id, many.id) && stillPending(id, files.id), true)
})

test('막힌 결재도 즉시 반려·수정 요청은 된다', () => {
  const id = hire()
  const a = mailAsk(id, { subject: 's', body: 'b' })
  const b = mailAsk(id, { to: users(201), subject: 's', body: 'b' })
  assert.equal(office.decide(a.id, false), true)
  assert.equal(runAsRemote(() => office.requestRevision(b.id, '받는 사람을 줄여 주세요')), true)
  assert.equal(stillPending(id, a.id) || stillPending(id, b.id), false)
})

test('확인된 결재·detail 없는 결재·질문 카드는 예전처럼 승인된다', () => {
  const id = hire()
  const ok = mailAsk(id, { to: 'a@x.com', subject: 's', body: 'b' })
  const plain = ask(id)
  const q = ask(id, { toolName: 'AskUserQuestion', questions: [{ question: '?', header: 'h', options: [], multiSelect: false }] as unknown as Approval['questions'], detail: approvalDetailOf('mcp__gmail__send_email', { subject: 's' }) ?? undefined })
  assert.equal(office.decide(ok.id, true), true)
  assert.equal(office.decide(plain.id, true), true)
  assert.equal(office.decide(q.id, true), true)
})

test('approveAlways: 막힌 결재는 규칙도 만들지 않고 막는다', () => {
  const id = hire()
  const a = mailAsk(id, { to: users(201), subject: 's', body: 'b' })
  a.alwaysRule = { toolName: a.toolName, patterns: [] } as unknown as Approval['alwaysRule']
  assert.equal(blockedReason(() => office.approveAlways(a.id)), 'detail_truncated')
  assert.equal(inner().rules.length, 0)
})

test('일괄 승인(approveAlways): 같은 규칙의 다른 대기 결재 중 막힌 것만 건너뛰고 정상 건은 승인, 오류로 멈추지 않는다', () => {
  const id = hire()
  const rule = (a: Approval) => {
    a.alwaysRule = { toolName: a.toolName, patterns: [] } as unknown as Approval['alwaysRule']
    return a
  }
  const okAsk = rule(mailAsk(id, { to: 'a@x.com', subject: 's', body: 'b' }))
  const unknownAsk = rule(mailAsk(id, { subject: 's', body: 'b' }))
  const manyAsk = rule(mailAsk(id, { to: users(201), subject: 's', body: 'b' }))
  const okAsk2 = rule(mailAsk(id, { to: 'b@x.com', subject: 's2', body: 'b' }))
  assert.equal(office.approveAlways(okAsk.id), true)
  assert.equal(stillPending(id, okAsk.id), false)
  assert.equal(stillPending(id, okAsk2.id), false) // 같은 규칙의 정상 건은 함께 승인
  assert.equal(stillPending(id, unknownAsk.id), true)
  assert.equal(stillPending(id, manyAsk.id), true)
  // 막힌 건은 나중에 눌러도 여전히 막힌다
  assert.equal(blockedReason(() => office.decide(unknownAsk.id, true)), 'recipient_unknown')
  assert.equal(blockedReason(() => office.decide(manyAsk.id, true)), 'detail_truncated')
})
