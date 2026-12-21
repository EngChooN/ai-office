import test from 'node:test'
import assert from 'node:assert/strict'
import { approvalDetailOf, REVISION_REASON_MAX } from '../src/shared/approvalDetail.ts'

test('메일 보내기 입력에서 받는 사람·제목·본문·첨부를 뽑는다', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: ['a@x.com', 'b@x.com'], cc: 'c@x.com', subject: '휴무 안내', body: '안녕하세요\n금요일은 쉽니다', attachments: [{ filename: '안내.pdf' }, '/tmp/dir/표.xlsx'] })
  assert.ok(d)
  assert.equal(d.kind, 'mail')
  assert.equal(d.status, 'ok')
  assert.deepEqual(d.recipients, ['a@x.com', 'b@x.com'])
  assert.deepEqual(d.cc, ['c@x.com'])
  assert.equal(d.subject, '휴무 안내')
  assert.equal(d.body, '안녕하세요\n금요일은 쉽니다')
  assert.deepEqual(d.attachments, ['안내.pdf', '표.xlsx'])
  assert.equal(d.isRecipientKnown, true)
})

test('받는 사람 32명도 전부 담는다 (펼치기는 화면 몫)', () => {
  const to = Array.from({ length: 32 }, (_, i) => `u${i}@x.com`)
  const d = approvalDetailOf('mcp__outlook__send_mail', { recipients: to.join(', '), subject: 's', body: 'b' })
  assert.equal(d?.recipients.length, 32)
})

test('비밀값은 가려서 담는다', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', subject: 'key', body: '토큰 ghp_abcdefghijklmnopqrstuvwx 와 Authorization: Bearer abcdefgh12345678 입니다' })
  assert.ok(d?.body)
  assert.ok(!d.body.includes('ghp_abcdefghijklmnopqrstuvwx'))
  assert.ok(!d.body.includes('abcdefgh12345678'))
})

test('받는 사람을 못 읽으면 isRecipientKnown=false, 아무 것도 못 읽으면 unknown', () => {
  const a = approvalDetailOf('mcp__gmail__send_email', { subject: 's', body: 'b' })
  assert.equal(a?.isRecipientKnown, false)
  assert.equal(a?.status, 'ok')
  const b = approvalDetailOf('mcp__someservice__send_thing', { payload: { weird: 1 } })
  assert.equal(b?.status, 'unknown')
  assert.equal(b?.kind, 'other')
})

test('보내는 동작이 아니거나 서비스 도구가 아니면 null (카드는 평소대로)', () => {
  assert.equal(approvalDetailOf('mcp__gmail__search_threads', { query: 'x' }), null)
  assert.equal(approvalDetailOf('Bash', { command: 'ls' }), null)
  assert.equal(approvalDetailOf('mcp__gmail__send_email', 'text'), null)
  assert.equal(approvalDetailOf('mcp__gmail__send_email', null), null)
})

test('첨부·제목이 없으면 빈 값 (칸 숨김은 화면 몫)', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', body: 'b' })
  assert.deepEqual(d?.attachments, [])
  assert.equal(d?.subject, undefined)
})

test('수정 요청 사유 상한은 양수', () => {
  assert.ok(REVISION_REASON_MAX > 0)
})
