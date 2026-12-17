// 메모 한 장의 저장·한 기기만 쓰기·고친 글 한 번 보내기 (memo.md 3-7·3-10·3-11) — 가짜 시계와 가짜 뒤쪽으로
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { MemoSession, RETRY_MS, SAVE_IDLE_MS, SAVE_MAX_MS, type MemoApi, type MemoBackup } from '../src/renderer/features/memo/session.ts'
import { MEMO_LIMITS, type MemoClaim, type MemoLine, type MemoLinkView, type MemoNote } from '../src/shared/memo.ts'

const ME = { deviceId: 'me', deviceKind: 'pc' as const }
const PHONE = { deviceId: 'phone', deviceKind: 'phone' as const }
const todo = (id: string, text: string): MemoLine => ({ id, kind: 'todo', indent: 0, text, checked: false })
const textOf = (lines: readonly MemoLine[]) => lines.map((l) => l.text)

function link(id: string, lines: MemoLine[], state: 'working' | 'done' = 'working', along: MemoLine[] = []): MemoLinkView {
  return {
    link: { id, noteId: 'n', taskId: `task-${id}`, lineIds: lines.map((l) => l.id), bundle: lines.length > 1, sentText: '', baseLines: [...lines, ...along].map((l) => ({ id: l.id, text: l.text })), sentAt: 1, end: null, quitAt: null, editSentAt: null },
    status: { state, released: null, taskGone: false }, taskTitle: id, staffId: 's', staffName: '직원', presentLineIds: lines.map((l) => l.id), isTextGone: false, isEdited: false, canSendEdit: state !== 'done',
  }
}

/** 뒤쪽 흉내 — 버전·쓰는 중 표시·보내기를 memo.ts와 같은 모양으로 답한다 */
class Server {
  note: MemoNote
  claim: MemoClaim | null = null
  links: MemoLinkView[]
  saves: MemoLine[][] = []
  sent: string[][] = []
  isDown = false
  skip: 'done' | null = null
  released = 0
  copies: string[] = []
  constructor(lines: MemoLine[], links: MemoLinkView[] = []) {
    this.note = { id: 'n', title: '노트', lines, version: 1, createdAt: 0, updatedAt: 0, deletedAt: null }
    this.links = links
  }
  hold(d: typeof ME | typeof PHONE) { this.claim = { noteId: 'n', ...d, seenAt: Date.now(), expiresAt: Date.now() + 30_000 } }
  api = {
    memoGet: async () => this.guard(() => ({ note: this.note, links: this.links, claim: this.claim })),
    memoSave: async (i: { id: string; title: string; lines: MemoLine[]; baseVersion: number; deviceId: string }) => this.guard(() => {
      if (i.id !== 'n') { this.copies.push(i.title); return { ok: true, note: { ...this.note, ...i, version: 1 } } }
      if (this.claim && this.claim.deviceId !== i.deviceId) return { ok: false, reason: 'claimed', note: this.note, claim: this.claim }
      if (i.baseVersion !== this.note.version) return { ok: false, reason: 'conflict', note: this.note }
      this.saves.push(i.lines)
      this.note = { ...this.note, title: i.title.trim(), lines: i.lines, version: this.note.version + 1, updatedAt: Date.now() }
      return { ok: true, note: this.note }
    }),
    memoClaim: async (i: typeof ME & { takeOver?: boolean }) => this.guard(() => {
      if (this.claim && this.claim.deviceId !== i.deviceId && !i.takeOver) return { ok: false, claim: this.claim, isHandoff: false }
      this.hold(i)
      return { ok: true, claim: this.claim, note: this.note }
    }),
    memoRelease: async () => { this.released++; this.claim = null },
    memoSendEdit: async (i: { linkIds: string[] }) => this.guard(() => {
      if (this.skip) return { sent: [], skipped: i.linkIds.map((linkId) => ({ linkId, reason: this.skip })) }
      this.sent.push(i.linkIds)
      const now = new Map(this.note.lines.map((l) => [l.id, l.text]))
      this.links = this.links.map((v) => (i.linkIds.includes(v.link.id) ? { ...v, link: { ...v.link, baseLines: v.link.baseLines.map((b) => ({ ...b, text: now.get(b.id) ?? b.text })) } } : v))
      return { sent: [{ linkIds: i.linkIds, taskId: 't' }], skipped: [] }
    }),
  } as unknown as MemoApi
  private guard<T>(run: () => T): T {
    if (this.isDown) throw new Error('끊김')
    return run()
  }
}

const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }
const tick = async (ms: number) => { for (let left = ms; left > 0; left -= 250) { mock.timers.tick(Math.min(250, left)); await settle() } }

function open(s: Server, saved: string | null = null) {
  const box = { text: saved }
  const backup: MemoBackup = { read: () => box.text, write: (_id, t) => { box.text = t } }
  const session = new MemoSession({ note: s.note, links: s.links, claim: s.claim }, s.api, ME, backup)
  const log = { sent: 0, skipped: 0, countdown: 0 }
  session.hooks = { onSent: () => log.sent++, onSendSkipped: () => log.skipped++, onCountdown: () => log.countdown++ }
  const type = (id: string, text: string) => session.edit({ lines: session.state.lines.map((l) => (l.id === id ? { ...l, text } : l)) })
  return { session, box, log, type }
}

const run = (name: string, fn: () => Promise<void>) => test(name, async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 })
  try { await fn() } finally { mock.timers.reset() }
})

run('멈추고 1초 뒤 한 번 저장, 쉬지 않고 쳐도 5초마다 저장', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  type('a', '가나'); type('a', '가나다')
  await tick(SAVE_IDLE_MS - 250); assert.equal(s.saves.length, 0)
  await tick(250); assert.deepEqual(s.saves.map(textOf), [['가나다']]); assert.equal(session.state.save, 'saved')
  for (let t = 0; t < SAVE_MAX_MS; t += 500) { type('a', `글${t}`); await tick(500) }
  assert.ok(s.saves.length >= 2, '계속 치는 동안에도 저장')
  session.close()
})

run('저장 실패: 글은 그대로, 적어 두고, 저절로 다시 저장', async () => {
  const s = new Server([todo('a', '가')])
  const { session, box, type } = open(s)
  s.isDown = true; type('a', '새 글'); await tick(SAVE_IDLE_MS)
  assert.equal(session.state.save, 'failed'); assert.deepEqual(textOf(session.state.lines), ['새 글']); assert.match(box.text ?? '', /새 글/)
  type('a', '더 쓴 글'); assert.equal(session.state.save, 'failed')
  s.isDown = false; await tick(RETRY_MS)
  assert.equal(session.state.save, 'saved'); assert.deepEqual(textOf(s.note.lines), ['더 쓴 글']); assert.equal(box.text, null)
  session.close()
})

run('앱이 꺼졌어도 적어 둔 글을 다음에 열 때 저장', async () => {
  const s = new Server([todo('a', '가')])
  const { session } = open(s, JSON.stringify({ title: '노트', lines: [todo('a', '꺼지기 전 글')], baseVersion: 1 }))
  assert.deepEqual(textOf(session.state.lines), ['꺼지기 전 글'])
  await tick(250); assert.deepEqual(textOf(s.note.lines), ['꺼지기 전 글'])
  session.close()
})

run('2만 자를 넘으면 저장하지 않고 알린다, 줄이면 저장', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  type('a', '가'.repeat(MEMO_LIMITS.noteChars + 1)); await tick(SAVE_IDLE_MS)
  assert.equal(session.state.save, 'tooLong'); assert.equal(s.saves.length, 0)
  type('a', '짧게'); await tick(SAVE_IDLE_MS); assert.equal(session.state.save, 'saved')
  session.close()
})

run('다른 곳에서 먼저 고침: 내 글은 새 메모로 남기고 최신 글을 받는다', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  s.note = { ...s.note, version: 2, lines: [todo('a', '남의 글')] }
  type('a', '내 글'); await tick(SAVE_IDLE_MS)
  assert.ok(session.state.conflict); assert.deepEqual(textOf(session.state.lines), ['내 글'], '고를 때까지 내 글을 보여 준다')
  assert.equal(await session.settleConflict({ id: 'copy', title: '내 글 보관', lines: session.state.lines }), true)
  assert.deepEqual(s.copies, ['내 글 보관']); assert.deepEqual(textOf(session.state.lines), ['남의 글']); assert.equal(session.state.conflict, null)
  session.close()
})

run('내 글 보관에 실패하면 아무것도 버리지 않는다', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  s.note = { ...s.note, version: 2, lines: [todo('a', '남의 글')] }
  type('a', '내 글'); await tick(SAVE_IDLE_MS); s.isDown = true
  assert.equal(await session.settleConflict({ id: 'copy', title: 'x', lines: session.state.lines }), false)
  assert.deepEqual(textOf(session.state.lines), ['내 글']); assert.ok(session.state.conflict)
  session.close()
})

run('다른 기기가 쓰는 중이면 읽기만, [여기서 쓰기]로 넘겨받는다', async () => {
  const s = new Server([todo('a', '가')]); s.hold(PHONE)
  const { session, type } = open(s)
  assert.deepEqual(session.state.lock, { kind: 'phone', isMoving: false })
  type('a', '못 쓴 글'); assert.deepEqual(textOf(session.state.lines), ['가'])
  s.note = { ...s.note, version: 2, lines: [todo('a', '휴대폰 글')] }
  assert.equal(await session.takeOver(), true); assert.equal(session.state.lock, null)
  assert.deepEqual(textOf(session.state.lines), ['휴대폰 글'], '쓰던 쪽 마지막 글을 받는다')
  type('a', '이어 쓴 글'); await tick(SAVE_IDLE_MS); assert.deepEqual(textOf(s.note.lines), ['이어 쓴 글'])
  session.close()
})

run('다른 기기가 [여기서 쓰기]를 누르면 저장하고 내려놓는다', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  type('a', '쓰던 글'); await settle()
  s.claim = { ...(s.claim as MemoClaim), handoffTo: 'phone' } as MemoClaim
  await session.refresh(); await settle()
  assert.deepEqual(textOf(s.note.lines), ['쓰던 글']); assert.equal(s.released, 1)
  session.close()
})

run('고친 글: 10초 멈추면 5초 세고 한 번 보낸다', async () => {
  const a = todo('a', '장소 찾기')
  const s = new Server([a], [link('L', [a])])
  const { session, log, type } = open(s)
  session.setCursor('a')
  for (const t of ['장소 세', '장소 세 곳', '장소 세 곳 찾기']) { type('a', t); await tick(2_000) }
  assert.equal(session.state.send, 'waiting')
  await tick(MEMO_LIMITS.editIdleMs - 2_000); assert.equal(session.state.send, 'countdown'); assert.equal(s.sent.length, 0)
  await tick(MEMO_LIMITS.editUndoMs); assert.deepEqual(s.sent, [['L']]); assert.equal(session.state.send, 'idle'); assert.equal(log.sent, 1)
  await tick(60_000); assert.equal(s.sent.length, 1, '또 보내지 않는다')
  session.close()
})

run('그 줄을 벗어나면 바로 5초 세기', async () => {
  const a = todo('a', '가'), b = todo('b', '나')
  const s = new Server([a, b], [link('L', [a])])
  const { session, type } = open(s)
  session.setCursor('a'); type('a', '가가'); assert.equal(session.state.send, 'waiting')
  session.setCursor('b'); assert.equal(session.state.send, 'countdown')
  await tick(MEMO_LIMITS.editUndoMs); assert.equal(s.sent.length, 1)
  session.close()
})

run('[취소]하면 안 보내고, 다시 고치면 다시 보낸다', async () => {
  const a = todo('a', '가')
  const s = new Server([a], [link('L', [a])])
  const { session, type } = open(s)
  type('a', '가가'); session.setCursor(null); await tick(1_000); session.cancelSend()
  await tick(60_000); assert.equal(s.sent.length, 0); assert.deepEqual(textOf(s.note.lines), ['가가'], '글은 저장된다')
  type('a', '가가가'); await tick(20_000); assert.equal(s.sent.length, 1)
  session.close()
})

run('굵게만 바꾸거나, 원래대로 돌리거나, 글을 다 지우면 보내지 않는다', async () => {
  for (const steps of [['**가** 나'], ['바꿈', '가 나'], ['']]) {
    const a = todo('a', '가 나')
    const s = new Server([a], [link('L', [a])])
    const { session, type } = open(s)
    for (const t of steps) type('a', t)
    await tick(60_000); assert.equal(s.sent.length, 0, steps.join('→')); assert.equal(session.state.send, 'idle')
    session.close()
  }
})

run('묶은 여러 줄·여러 일에 함께 보낸 글을 고쳐도 요청은 한 번에 모은다', async () => {
  const a = todo('a', '가'), b = todo('b', '나'), c = todo('c', '다'), note: MemoLine = { id: 'x', kind: 'text', indent: 0, text: '함께 고른 글' }
  const s = new Server([note, a, b, c], [link('묶음', [a, b]), link('따로', [c], 'working', [note]), link('끝', [todo('z', 'z')], 'done', [note])])
  const { session, type } = open(s)
  type('a', '가1'); type('b', '나1'); type('x', '고친 함께 글')
  await tick(20_000); assert.deepEqual(s.sent, [['묶음', '따로']], '끝난 일에는 안 보낸다')
  session.close()
})

run('보내지 못한 까닭이 있으면 "보냈다"고 하지 않는다', async () => {
  const a = todo('a', '가')
  const s = new Server([a], [link('L', [a])]); s.skip = 'done'
  const { session, log, type } = open(s)
  type('a', '가가'); await tick(20_000)
  assert.deepEqual([log.sent, log.skipped], [0, 1])
  session.close()
})

run('끊겨서 못 보냈으면 표시를 남기고 이어지면 보낸다', async () => {
  const a = todo('a', '가')
  const s = new Server([a], [link('L', [a])])
  const { session, type } = open(s)
  type('a', '가가'); await tick(2_000); s.isDown = true; await tick(15_000)
  assert.equal(session.state.send, 'failed'); assert.equal(session.isIdle, false, '화면을 떠나도 들고 있는다')
  s.isDown = false; await tick(12_000); assert.equal(s.sent.length, 1)
  session.close()
})

run('다른 기기가 고친 줄은 이 기기가 보내지 않는다', async () => {
  const a = todo('a', '가')
  const s = new Server([a], [link('L', [a])])
  const { session } = open(s)
  s.note = { ...s.note, version: 2, lines: [todo('a', '휴대폰이 고침')] }
  await session.refresh(); await tick(60_000)
  assert.deepEqual(textOf(session.state.lines), ['휴대폰이 고침']); assert.equal(s.sent.length, 0)
  session.close()
})

/** 휴대폰이 넘겨받아 노트를 고친 것처럼 */
const phoneWrites = (s: Server, change: Record<string, string>) => {
  s.hold(PHONE)
  s.note = { ...s.note, version: s.note.version + 1, lines: s.note.lines.map((l) => (change[l.id] === undefined ? l : { ...l, text: change[l.id] })) }
}

run('고친 직후 휴대폰이 넘겨받아 다른 일을 고쳐도, 내가 고친 글은 한 번 간다 (9-15 1번)', async () => {
  const a = todo('a', '가'), b = todo('b', '나')
  const s = new Server([a, b], [link('A', [a]), link('B', [b])])
  const { session, log, type } = open(s)
  session.setCursor('a'); type('a', '가 고침'); await tick(3_000)
  phoneWrites(s, { b: '휴대폰이 고침' })
  await session.refresh(); assert.equal(session.state.lock?.kind, 'phone')
  await tick(60_000)
  assert.deepEqual(s.sent, [['A']], '휴대폰이 고친 B는 휴대폰이 보낸다'); assert.equal(log.sent, 1)
  session.close()
})

run('같은 일의 줄을 휴대폰이 이어 고치면 여기서는 보내지 않는다 — 쓰다 만 글이 가거나 두 번 가지 않게', async () => {
  const a = todo('a', '가'), b = todo('b', '나')
  const s = new Server([a, b], [link('AB', [a, b])])
  const { session, type } = open(s)
  session.setCursor('a'); type('a', '가 고침'); await tick(3_000)
  phoneWrites(s, { b: '휴대폰이 쓰는 ㅈ' })
  await session.refresh(); await tick(60_000)
  assert.equal(s.sent.length, 0)
  // 휴대폰 쪽: 넘겨받아 b를 고친 기기가 한 번 보낸다 (뒤쪽이 저장된 글로 묶음 전체를 견준다)
  s.claim = null
  const phone = open(s); phone.type('b', '휴대폰이 다 씀'); await tick(20_000)
  assert.deepEqual(s.sent, [['AB']])
  session.close(); phone.session.close()
})

run('휴대폰이 내 고친 줄을 지우면 보낼 것이 없다, 다른 줄만 지웠으면 내 글은 보낸다', async () => {
  for (const [gone, sent] of [['a', 0], ['b', 1]] as const) {
    const a = todo('a', '가'), b = todo('b', '나')
    const s = new Server([a, b], [link('AB', [a, b])])
    const { session, type } = open(s)
    session.setCursor('a'); type('a', '가 고침'); await tick(3_000)
    s.hold(PHONE); s.note = { ...s.note, version: s.note.version + 1, lines: s.note.lines.filter((l) => l.id !== gone) }
    await session.refresh(); await tick(60_000)
    assert.equal(s.sent.length, sent, gone)
    session.close()
  }
})

run('앱을 내리면 바로 저장하고, 답을 못 받아도 글을 적어 둔다 (9-15 3번)', async () => {
  const s = new Server([todo('a', '가')])
  const { session, box, type } = open(s)
  type('a', '방금 친 글'); s.isDown = true; session.saveOnExit()
  assert.match(box.text ?? '', /방금 친 글/); await settle(); assert.match(box.text ?? '', /방금 친 글/)
  s.isDown = false; await session.resume()
  assert.deepEqual(textOf(s.note.lines), ['방금 친 글']); assert.equal(box.text, null, '저장되면 적어 둔 것은 지운다')
  session.close()
})

run('끊겼다 이어지면 쓰던 글을 저장하고 그사이 바뀐 것을 받는다', async () => {
  const s = new Server([todo('a', '가')])
  const { session, type } = open(s)
  s.isDown = true; type('a', '끊긴 동안 글'); await tick(SAVE_IDLE_MS); assert.equal(session.state.save, 'failed')
  s.isDown = false; await session.resume(); assert.equal(session.state.save, 'saved'); assert.deepEqual(textOf(s.note.lines), ['끊긴 동안 글'])
  s.note = { ...s.note, version: 9, lines: [todo('a', 'PC가 고침')] }
  await session.resume(); assert.deepEqual(textOf(session.state.lines), ['PC가 고침'])
  session.close()
})

run('체크만 하는 화면은 저장하자마자 내려놓아 PC를 막지 않는다', async () => {
  const s = new Server([todo('a', '가')])
  const { session } = open(s)
  await session.editOnce({ lines: [{ ...todo('a', '가'), checked: true }] })
  assert.equal(s.note.lines[0].checked, true); assert.equal(s.claim, null); assert.equal(s.released, 1)
  session.close()
})

run('두 기기가 같이 저장해도 글이 사라지지 않는다: 늦은 쪽은 거절되고 두 글이 다 남는다', async () => {
  const s = new Server([todo('a', '가')])
  const one = open(s), two = open(s)
  one.type('a', 'PC 글'); two.type('a', '휴대폰 글'); await tick(SAVE_IDLE_MS)
  assert.equal(s.saves.length, 1); const late = [one, two].find((x) => x.session.state.conflict) ?? assert.fail('늦은 쪽이 거절돼야 한다')
  const mine = textOf(late.session.state.lines)[0]
  assert.equal(await late.session.settleConflict({ id: 'copy', title: mine, lines: late.session.state.lines }), true)
  assert.deepEqual([...textOf(s.note.lines), ...s.copies].sort(), ['PC 글', '휴대폰 글'].sort())
  one.session.close(); two.session.close()
})

run('다른 기기가 쓰는 사이 저장이 막힌 글은 잠금이 풀리면 저절로 저장되고, 그쪽도 고쳤으면 고르게 한다', async () => {
  for (const isBoth of [false, true]) {
    const s = new Server([todo('a', '가')])
    const { session, type } = open(s)
    s.isDown = true; type('a', '끊긴 동안 내 글'); await tick(SAVE_IDLE_MS)
    s.hold(PHONE); if (isBoth) s.note = { ...s.note, version: 2, lines: [todo('a', '휴대폰 글')] }
    s.isDown = false; await session.resume()
    assert.ok(session.state.lock); assert.deepEqual(textOf(session.state.lines), ['끊긴 동안 내 글'])
    s.claim = null; await tick(31_000)
    assert.equal(session.state.lock, null)
    if (isBoth) assert.deepEqual(textOf(session.state.conflict?.lines ?? []), ['휴대폰 글'])
    else assert.deepEqual(textOf(s.note.lines), ['끊긴 동안 내 글'])
    session.close()
  }
})
