// 직원 패널 답장 (docs/staff-panel-reply/spec.md 7·8절) — 앱 뒤쪽 저장·전달. 메모 시험과 같은 방식(실제 Office·저장소, 엔진만 가짜).
// 메모 저장과 업무 잇기 (docs/specs/memo.md 3·9절) — 버전 거절·한 번에 한 기기·지운 메모 30일·일 시키기(일부 실패·두 번 시키기)·
// 업무 지움/그만두기/합치기에 따른 표시·고친 글 보내기를 실제 Office와 저장소로 확인한다 (taskThread.office.test.mts와 같은 방식, 엔진 프로세스만 가짜)

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { register } from 'node:module'
import { after, afterEach, beforeEach, test } from 'node:test'

import { DatabaseSync } from 'node:sqlite'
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
const { ClaudeRuntime } = await import('../src/main/ai/claude.ts')
const db = await import('../src/main/db.ts')
const { t } = await import('../src/shared/i18n/index.ts')
const { startLocalMcp, stopLocalMcp } = await import('../src/main/mcp/localMcp.ts')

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


type Priv = { patch(id: string, p: Record<string, unknown>): void; releaseWaiting(id: string): boolean; waitingMsgs: { list(id: string): { id: string; reply?: unknown }[] } }
const priv = () => office as unknown as Priv
function hire(name: string) {
  const s = office.hire({ name, role: '개발', avatar: 0, provider: 'claude', model: 'default', cwd: root, systemPrompt: '', approvalMode: 'default', teamId: null as unknown as string })
  runtimes.set(s.id, lastRuntime!)
  return s.id
}
const quoteCount = (texts: string[], needle: string) => texts.filter((x) => x.includes(needle)).reduce((n, x) => n + x.split(needle).length - 1, 0)
const instrLogs = (id: string) => db.logsPage(id, 50).logs.filter((l) => l.type === 'instruction')
/** 직원 보고 한 줄을 기록에 심고 답장 값을 돌려준다 */
const seed = (id: string, text = '시안 두 개를 만들었어요', type: 'reply' | 'instruction' = 'reply') => db.insertLog(id, type, text)

test('바로 보내기: 인용은 직원에게 한 번만, 기록 본문엔 없고 replyTo로 따로 저장된다', async () => {
  const a = hire('가')
  const r = seed(a)
  const reply = office.replyFor(a, r.id)
  assert.deepEqual(reply?.replyTo, { id: r.id, from: a, text: '시안 두 개를 만들었어요' })
  office.instructFromPanel(a, '둘째로 가요', [], undefined, undefined, reply)
  await flush()
  const sent = runtimes.get(a)!.sent
  assert.equal(quoteCount(sent, '[답장]'), 1)
  assert.ok(sent[0].startsWith('[답장]'), '인용이 맨 앞')
  assert.ok(sent[0].includes('> 시안 두 개를 만들었어요') && sent[0].endsWith('둘째로 가요'))
  const log = instrLogs(a)[0]
  assert.equal(log.text, '둘째로 가요')
  assert.deepEqual(log.replyTo, { id: r.id, from: a, text: '시안 두 개를 만들었어요' })
})

test('내 말에 답장: 보낸 쪽이 me, 단체방 머리말·답장 인용·앱 안내는 떼고 대표가 쓴 글만 인용한다', () => {
  const a = hire('가')
  const stored = '[개발팀 방] [답장] 나의 이 말에 대한 답이에요:\n> 옛 말\n\n로그인 화면 고쳐 줘\n\n[새 지시] 묻는 말·대화면 답만 하세요. 일을 해야 하는 말이면 계획부터.'
  const r = seed(a, stored, 'instruction')
  const reply = office.replyFor(a, r.id)!
  assert.equal(reply.replyTo.from, 'me')
  assert.equal(reply.replyTo.text, '로그인 화면 고쳐 줘')
  assert.equal(reply.context, '로그인 화면 고쳐 줘')
  assert.ok(!reply.context.includes('[새 지시]'))
})

test('팀원 지시·도움 요청에 답장: 보낸 쪽이 그 팀원 이름으로 저장·전달되고, 대화 기록 파일에도 그 이름으로 남는다', async () => {
  const a = hire('가')
  const mine = seed(a, '내가 쓴 말', 'instruction')
  const r = seed(a, `📱 원격 ${t('staff.msg.helpRequest', { from: '이디자', text: '버튼 색을 확인해 주세요' })}`, 'instruction')
  const reply = office.replyFor(a, r.id)!
  assert.deepEqual(reply, { replyTo: { id: r.id, from: 'teammate', name: '이디자', text: '버튼 색을 확인해 주세요' }, context: '버튼 색을 확인해 주세요' })
  office.instructFromPanel(a, '파란색으로 해요', [], undefined, undefined, reply)
  await flush()
  assert.ok(runtimes.get(a)!.sent[0].startsWith(t('chat.reply.context', { name: '이디자', text: '버튼 색을 확인해 주세요' })))
  assert.deepEqual(db.logsPage(a, 50).logs.find((l) => l.text === '파란색으로 해요')?.replyTo, reply.replyTo, '저장소를 거쳐도 이름이 남는다')
  const lines = office.staffChatLog(a)!.text.split('\n')
  const headOf = (text: string) => lines.slice(0, lines.findIndex((x) => x.includes(text)) + 1).join('\n').split('이디자').length - 1
  assert.equal(headOf(mine.text), 0, '내 말은 나로')
  assert.ok(headOf('버튼 색을 확인해 주세요') >= 2, '머리말과 별개로 보낸 사람도 이디자')
})

test('여러 문단 보고에 답장한 단체방 지시를 다시 인용하면 내 글만 나온다 (옛 보고의 뒷문단이 섞이지 않는다)', async () => {
  const a = hire('가')
  const o = office as unknown as { postChat(from: string, text: string): { id: number } }
  const report = o.postChat(a, '첫 문단이에요\n\n둘째 문단이에요\r\n \t\r\n셋째 문단이에요\n\n\n넷째 문단이에요')
  office.sendChat('@가 둘째로 가요\n\n그리고 배포도', [], undefined, 'wait', report.id)
  await flush()
  const log = instrLogs(a)[0]
  assert.ok(log.text.includes('> 첫 문단이에요\n둘째 문단이에요\n셋째 문단이에요\n넷째 문단이에요\n\n'), log.text)
  const reply = office.replyFor(a, log.id)!
  assert.equal(reply.context, '둘째로 가요\n\n그리고 배포도')
  assert.equal(reply.replyTo.text, '둘째로 가요 그리고 배포도')
  // 패널 답장도 같은 규칙으로 줄여 전한다
  const p = office as unknown as { withReplyContext(t: string, r: unknown): string }
  assert.ok(p.withReplyContext('응', reply).endsWith('> 둘째로 가요\n그리고 배포도\n\n응'))
})

test('인용 원문: 빈 줄을 먼저 줄이고 나서 자른다', async () => {
  const { replyContextOf, REPLY_CONTEXT_MAX } = await import('../src/shared/replyQuote.ts')
  assert.equal(replyContextOf(`가${'\n'.repeat(REPLY_CONTEXT_MAX)}나`), '가\n나')
  assert.equal(replyContextOf('가\r\n나\n  다'), '가\r\n나\n  다', '빈 줄이 없으면 그대로')
  assert.equal(replyContextOf('가'.repeat(REPLY_CONTEXT_MAX + 10)).length, REPLY_CONTEXT_MAX)
})

test('휴대폰 표시: quoteBodyOf가 방·매뉴얼 머리말 앞의 표시까지 떼고, 보낸 뒤 인용과 같다', async () => {
  const { quoteBodyOf } = await import('../src/shared/replyQuote.ts')
  const a = hire('가')
  for (const [stored, want] of [
    ['📱 원격 로그인 고쳐 줘', '로그인 고쳐 줘'],
    ['📱 원격 [개발팀 방] [답장] 나의 이 말에 대한 답이에요:\n> 옛 말\n\n로그인 고쳐 줘', '로그인 고쳐 줘'],
    ['📱 원격 [업무 매뉴얼: 배포] "배포" 스킬(매뉴얼)을 사용해서 처리해 주세요.\n오늘 안에 부탁해요', '오늘 안에 부탁해요'],
    ['📱 원격근무 안내문 써 줘', '📱 원격근무 안내문 써 줘'],
  ]) {
    assert.equal(quoteBodyOf(stored), want)
    assert.equal(office.replyFor(a, seed(a, stored, 'instruction').id)!.context, want)
  }
})

test('대기: 대기 카드엔 내 글만, 전해질 때 인용이 정확히 한 번 붙고 기록에 replyTo가 남는다', async () => {
  const a = hire('가')
  const r = seed(a)
  priv().patch(a, { status: 'working' })
  const held = office.instructFromPanel(a, '끝나면 이어서 해 줘', [], undefined, undefined, office.replyFor(a, r.id))
  assert.equal(held, true)
  assert.equal(instrLogs(a).length, 0, '대기 중엔 기록에 없다')
  assert.ok(priv().waitingMsgs.list(a)[0].reply)
  assert.ok(!office.snapshot().staff.find((s) => s.id === a)!.activity?.includes?.('[답장]'))
  // 원래 기록이 사라져도 전해진다
  const raw = new DatabaseSync(path.join(userData, 'office.db'))
  raw.prepare('DELETE FROM log WHERE id = ?').run(r.id)
  raw.close()
  priv().patch(a, { status: 'idle' })
  priv().releaseWaiting(a)
  await flush()
  const sent = runtimes.get(a)!.sent
  assert.equal(quoteCount(sent, '[답장]'), 1)
  assert.ok(sent.some((x) => x.includes('> 시안 두 개를 만들었어요')))
  assert.deepEqual(instrLogs(a)[0].replyTo?.id, r.id)
  assert.equal(instrLogs(a)[0].text, '끝나면 이어서 해 줘')
})

test('대기 카드 지금 보내기·취소: 지금 보내기는 인용이 한 번, 취소하면 사라진다', async () => {
  const a = hire('가')
  const r = seed(a)
  priv().patch(a, { status: 'working' })
  office.instructFromPanel(a, '먼저 이걸', [], undefined, undefined, office.replyFor(a, r.id))
  office.instructFromPanel(a, '이건 취소', [], undefined, undefined, office.replyFor(a, r.id))
  const [m1, m2] = priv().waitingMsgs.list(a)
  await office.waitingAction(a, m2.id, 'cancel')
  assert.equal(priv().waitingMsgs.list(a).length, 1)
  await office.waitingAction(a, m1.id, 'now')
  await flush()
  const sent = runtimes.get(a)!.sent
  assert.equal(quoteCount(sent, '[답장]'), 1)
  assert.equal(instrLogs(a).length, 1)
  assert.ok(instrLogs(a)[0].replyTo)
})

test('끼어들기: interrupt에도 같은 값이 가고 인용은 한 번', async () => {
  const a = hire('가')
  const r = seed(a)
  priv().patch(a, { status: 'working' })
  await office.interrupt(a, '그만하고 이걸 먼저', [], undefined, office.replyFor(a, r.id))
  await flush()
  const sent = runtimes.get(a)!.sent
  assert.equal(quoteCount(sent, '[답장]'), 1, JSON.stringify(sent))
  assert.equal(instrLogs(a)[0].text, '그만하고 이걸 먼저')
  assert.equal(instrLogs(a)[0].replyTo?.id, r.id)
})

test('자율 진행: 인용이 맨 앞, 자율 안내는 끝, 기록엔 replyTo', async () => {
  const a = hire('가')
  const r = seed(a)
  office.instructAutonomous(a, '알아서 끝내 줘', [], office.replyFor(a, r.id))
  await flush()
  const sent = runtimes.get(a)!.sent
  assert.equal(quoteCount(sent, '[답장]'), 1)
  assert.ok(sent[0].startsWith('[답장]'))
  assert.equal(instrLogs(a)[0].text, '알아서 끝내 줘')
  assert.equal(instrLogs(a)[0].replyTo?.id, r.id)
})

test('/명령에는 인용이 붙지 않는다 (/clear 정상 처리, /Users/… 경로는 명령이 아니라 인용이 붙는다)', async () => {
  const a = hire('가')
  const r = seed(a)
  office.instructFromPanel(a, '/clear', [], undefined, undefined, office.replyFor(a, r.id))
  await flush()
  assert.equal(quoteCount(runtimes.get(a)!.sent, '[답장]'), 0)
  assert.equal(instrLogs(a)[0].replyTo, undefined)
  assert.equal(instrLogs(a)[0].text, '/clear')
  office.instructFromPanel(a, '/Users/me/a.txt 파일 봐 줘', [], undefined, undefined, office.replyFor(a, r.id))
  await flush()
  assert.equal(quoteCount(runtimes.get(a)!.sent, '[답장]'), 1)
})

test('다른 직원의 기록 id·없는 id·도구 줄·잘못된 값은 무시하고 보통 말로 보낸다', async () => {
  const a = hire('가')
  const b = hire('나')
  const other = seed(b)
  const tool = db.insertLog(a, 'tool', 'Read file')
  assert.equal(office.replyFor(a, other.id), undefined)
  assert.equal(office.replyFor(a, 999999), undefined)
  assert.equal(office.replyFor(a, tool.id), undefined)
  assert.equal(office.replyFor(a, undefined), undefined)
  assert.equal(office.replyFor(a, '1' as unknown as number), undefined)
  office.instructFromPanel(a, '그냥 보내기', [], undefined, undefined, office.replyFor(a, other.id))
  await flush()
  assert.equal(runtimes.get(a)!.sent[0].startsWith('그냥 보내기'), true)
  assert.equal(instrLogs(a)[0].replyTo, undefined)
})

test('답장 없는 보통 지시는 전과 똑같다 (replyTo 키도 없다)', async () => {
  const a = hire('가')
  office.instructFromPanel(a, '평범한 지시')
  await flush()
  assert.ok(runtimes.get(a)!.sent[0].startsWith('평범한 지시'))
  assert.equal('replyTo' in instrLogs(a)[0], false)
})

test('원격 통로: instruct·interrupt 허용 칸에 replyTo가 있고, 값이 없으면 옛 모양 그대로', async () => {
  const { V2_FIELDS, pickFields } = await import('../src/main/remote/v2.ts')
  assert.ok(V2_FIELDS.instruct![3].includes('replyTo') && V2_FIELDS.interrupt![3].includes('replyTo') && V2_FIELDS.startRun![0].includes('replyTo'))
  assert.deepEqual(pickFields('instruct', ['a', '글', [], { replyTo: 3, evil: 1 }]), ['a', '글', [], { replyTo: 3 }])
  assert.deepEqual(pickFields('instruct', ['a', '글', []]), ['a', '글', []])
  assert.deepEqual(pickFields('interrupt', ['a', '글', [], { replyTo: 3 }]), ['a', '글', [], { replyTo: 3 }])
})

test('휴대폰 통로(officeHandlers) instruct·interrupt: 답장 값이 전달되고, 값이 없어도 동작한다', async () => {
  const { createOfficeHandlers } = await import('../src/main/officeHandlers.ts')
  const h = createOfficeHandlers(office, () => ({}) as never, () => ({}) as never, () => ({}) as never, { hold: () => {}, isBoxOpen: () => false } as never) as unknown as {
    instruct(id: string, text: string, a?: unknown[], o?: { replyTo?: number; isAutonomous?: boolean }): Promise<void>
    interrupt(id: string, text?: string, a?: unknown[], o?: { replyTo?: number }): Promise<void>
  }
  const a = hire('가')
  const r = seed(a)
  await h.instruct(a, '폰에서 답장', [], { replyTo: r.id })
  await flush()
  assert.equal(quoteCount(runtimes.get(a)!.sent, '[답장]'), 1)
  assert.equal(instrLogs(a)[0].replyTo?.id, r.id)
  priv().patch(a, { status: 'idle' })
  await h.instruct(a, '옛 폰 앱의 말', [])
  priv().patch(a, { status: 'idle' })
  await h.instruct(a, '옛 폰 앱의 말2')
  await flush()
  assert.equal(instrLogs(a).filter((l) => l.replyTo).length, 1)
  assert.equal(instrLogs(a).length, 3)
  priv().patch(a, { status: 'working' })
  await h.interrupt(a, '폰 끼어들기', [], { replyTo: r.id })
  await flush()
  assert.equal(quoteCount(runtimes.get(a)!.sent, '[답장]'), 2)
})

test('프로세스 시작: 인용을 입력 글 맨 앞에 붙이고, 다른 직원 기록이면 무시한다', () => {
  const a = hire('가')
  const b = hire('나')
  const r = seed(a)
  const o = office as unknown as { withReplyContext(t: string, r: unknown): string }
  const text = o.withReplyContext('입력', office.replyFor(a, r.id))
  assert.ok(text.startsWith('[답장]') && text.endsWith('\n\n입력'))
  assert.equal(office.replyFor(b, r.id), undefined)
})

test('다시 맡기기(retryFailed): 같은 인용으로 다시 가고 인용은 한 번', async () => {
  const a = hire('가')
  const r = seed(a)
  office.instructFromPanel(a, '다시 시도할 글', [], undefined, undefined, office.replyFor(a, r.id))
  await flush()
  const p = office as unknown as { rememberFailed(id: string, o: unknown[], q: unknown[]): void; origins: Map<string, unknown[]> }
  p.rememberFailed(a, p.origins.get(a) ?? [], [])
  const before = runtimes.get(a)!.sent.length
  office.retryFailed(a)
  await flush()
  const again = runtimes.get(a)!.sent.slice(before)
  assert.equal(quoteCount(again, '[답장]'), 1, JSON.stringify(again))
})

test('예전 DB: reply_to 열이 없어도 열리고 예전 기록이 그대로 읽히며, 새 기록과 섞여도 된다', () => {
  office.stop()
  db.closeDb()
  userData = fs.mkdtempSync(path.join(root, 'old-'))
  const old = new DatabaseSync(path.join(userData, 'office.db'))
  old.exec('CREATE TABLE log (id INTEGER PRIMARY KEY AUTOINCREMENT, staff_id TEXT NOT NULL, ts INTEGER NOT NULL, type TEXT NOT NULL, text TEXT NOT NULL)')
  old.prepare("INSERT INTO log (staff_id, ts, type, text) VALUES ('s1', 1, 'instruction', '옛 지시')").run()
  old.close()
  db.openDb()
  const rows = db.logsPage('s1', 10).logs
  assert.equal(rows.length, 1)
  assert.equal(rows[0].text, '옛 지시')
  assert.equal(rows[0].replyTo, undefined)
  const n = db.insertLog('s1', 'instruction', '새 지시', undefined, undefined, { id: rows[0].id, from: 'me', text: '옛 지시' })
  assert.deepEqual(db.logOfStaff('s1', n.id)?.replyTo, { id: rows[0].id, from: 'me', text: '옛 지시' })
  assert.equal(db.logOfStaff('s2', n.id), undefined)
  // 대화 기록 내보내기 등이 쓰는 목록 조회도 깨지지 않는다
  assert.equal(db.logsAllOf('s1', ['instruction']).length, 2)
})

test('단체방 말에는 그 방의 앞 글이 직원에게 가는 글에만 붙고, /명령에는 붙지 않는다', async () => {
  const a = hire('가')
  office.sendChat('@가 상단 버튼 색 어때', [], undefined, 'wait')
  await settle()
  const sent = runtimes.get(a)!.sent
  runtimes.get(a)!.sent.length = 0
  office.sendChat('@가 저거 왜 그래', [], undefined, 'now')
  await settle()
  const later = sent.join('\n')
  assert.ok(later.includes('[방의 앞 글]') && later.includes('- 대표: @가 상단 버튼 색 어때'), later)
  assert.equal(db.recentChat(5).some((m) => m.text.includes('[방의 앞 글]')), false, '대표 말풍선은 그대로')
  sent.length = 0
  office.sendChat('@가 /clear', [], undefined, 'now')
  await settle()
  assert.ok(!sent.join('\n').includes('[방의 앞 글]'))
})

test('단체방 앞 글은 받는 직원별: 자기 글은 빼고, 남의 글은 새 머리말과 본문, 답장한 말은 옛 머리말', async () => {
  const a = hire('가')
  const b = hire('나')
  const report = office.postChat(a, '**결과: 됐습니다.**\n화면은 그대로입니다', undefined, undefined, undefined)
  const ask = async (text: string, replyToId?: number) => {
    for (const id of [a, b]) runtimes.get(id)!.sent.length = 0
    office.sendChat(text, [], undefined, 'now', replyToId)
    await settle()
    return (id: string) => runtimes.get(id)!.sent.join('\n')
  }
  const sent = await ask('@가 @나 요점이 뭐야?')
  assert.ok(sent(b).includes(t('staff.msg.roomContext')) && sent(b).includes('화면은 그대로입니다'), sent(b))
  assert.ok(!sent(a).includes('화면은 그대로입니다') && !sent(a).includes(t('staff.msg.roomContext')), sent(a))
  const replied = await ask('@나 이건 왜?', report.id)
  assert.ok(replied(b).includes(t('staff.msg.roomContext.plain')) && !replied(b).includes(t('staff.msg.roomContext')), replied(b))
})
