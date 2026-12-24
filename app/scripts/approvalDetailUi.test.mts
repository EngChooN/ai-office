// 결재 카드 '받는 사람·본문 풀어 보이기' 화면 판단 (shared/approvalDetailUi.ts) — 제목 한 줄·펼치기·잠금·사유 칸
import test from 'node:test'
import assert from 'node:assert/strict'
import { approvalDetailOf, REVISION_REASON_MAX, type ApprovalDetail } from '../src/shared/approvalDetail.ts'
import { detailHeadline, detailPeople, isRecipientUnknown, revisionInput, splitAddress, visibleRecipients } from '../src/shared/approvalDetailUi.ts'
import { LANGS, t } from '../src/shared/i18n/index.ts'
import pcApproval from '../src/shared/i18n/dict/pcApproval.ts'

const mail = (o: Partial<ApprovalDetail> = {}): ApprovalDetail => ({ kind: 'mail', status: 'ok', recipients: ['김하나 <hana@example.com>', '이봄 <bom@example.com>', '박산 <san@example.com>'], isRecipientKnown: true, cc: [], bcc: [], subject: '금요일 하루 쉬어 갑니다', body: '안녕하세요', attachments: ['안내.pdf'], ...o })

test('제목 한 줄: 제목 · N명에게 메일 발송', () => {
  assert.equal(detailHeadline(mail(), 'ko'), '금요일 하루 쉬어 갑니다 · 3명에게 메일 발송')
})

test('제목 한 줄: 참조·숨은 참조까지 인원에 넣는다', () => {
  const d = mail({ cc: ['c@x.com'], bcc: ['d@x.com'] })
  assert.equal(detailPeople(d), 5)
  assert.equal(detailHeadline(d, 'ko'), '금요일 하루 쉬어 갑니다 · 5명에게 메일 발송')
})

test('제목 한 줄: 메일 제목이 없으면 "메일 발송 · N명"', () => {
  assert.equal(detailHeadline(mail({ subject: undefined }), 'ko'), '메일 발송 · 3명')
})

test('제목 한 줄: 받는 사람을 확인하지 못하면 인원을 지어내지 않는다', () => {
  assert.equal(detailHeadline(mail({ recipients: [], isRecipientKnown: false }), 'ko'), '금요일 하루 쉬어 갑니다 · 메일 발송')
  assert.equal(detailHeadline(mail({ status: 'unknown', recipients: [], isRecipientKnown: false, subject: undefined, body: undefined, attachments: [] }), 'ko'), '메일 발송')
})

test('제목 한 줄: 메일 밖 서비스는 일반 말로', () => {
  assert.equal(detailHeadline(mail({ kind: 'other' }), 'ko'), '금요일 하루 쉬어 갑니다 · 3명에게 보내기')
  assert.equal(detailHeadline(mail({ kind: 'other', subject: undefined, recipients: [], isRecipientKnown: false }), 'ko'), '내용 보내기')
})

test('제목 한 줄: 제목 속 줄바꿈은 한 칸으로', () => {
  assert.equal(detailHeadline(mail({ subject: '휴무\n안내  ' }), 'ko'), '휴무 안내 · 3명에게 메일 발송')
})

test('제목 한 줄: 컴퓨터용 글(JSON)이 아니다', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: ['a@x.com', 'b@x.com'], subject: '휴무 안내', body: '본문' })
  assert.ok(d)
  const h = detailHeadline(d, 'ko')
  assert.equal(h, '휴무 안내 · 2명에게 메일 발송')
  assert.ok(!h.includes('{') && !h.includes('"'))
})

test('받는 사람 확인 못 함 → 허락 잠금', () => {
  assert.equal(isRecipientUnknown(mail()), false)
  assert.equal(isRecipientUnknown(mail({ isRecipientKnown: false, recipients: [] })), true)
  assert.equal(isRecipientUnknown(mail({ status: 'unknown' })), true)
})

test('펼치기: 3명까지는 다 보이고, 넘으면 3명 뒤 외 N명', () => {
  assert.deepEqual(visibleRecipients(['a', 'b', 'c'], false), { shown: ['a', 'b', 'c'], hidden: 0, isFoldable: false })
  const many = Array.from({ length: 32 }, (_, i) => `u${i}`)
  const folded = visibleRecipients(many, false)
  assert.equal(folded.shown.length, 3)
  assert.equal(folded.hidden, 29)
  assert.equal(folded.isFoldable, true)
  assert.equal(t('approvalDetail.more', { n: folded.hidden }, 'ko'), '외 29명 펼치기')
  const open = visibleRecipients(many, true)
  assert.equal(open.shown.length, 32)
  assert.equal(open.hidden, 0)
  assert.equal(open.isFoldable, true)
})

test('주소 나누기: 이름 <주소> / 주소만', () => {
  assert.deepEqual(splitAddress('김하나 <hana@example.com>'), { name: '김하나', addr: 'hana@example.com' })
  assert.deepEqual(splitAddress('"Kim, Hana" <hana@example.com>'), { name: 'Kim, Hana', addr: 'hana@example.com' })
  assert.deepEqual(splitAddress('<hana@example.com>'), { name: '', addr: 'hana@example.com' })
  assert.deepEqual(splitAddress(' hana@example.com '), { name: '', addr: 'hana@example.com' })
})

test('사유 칸: 빈칸·공백만이면 보내기 잠금, 500자까지', () => {
  assert.equal(revisionInput('').canSend, false)
  assert.equal(revisionInput('  \n ').canSend, false)
  assert.equal(revisionInput('박산 님은 빼 주세요').canSend, true)
  assert.equal(revisionInput('가'.repeat(REVISION_REASON_MAX)).canSend, true)
  assert.equal(revisionInput('가'.repeat(REVISION_REASON_MAX + 1)).canSend, false)
  assert.equal(revisionInput('abc').length, 3)
  assert.equal(revisionInput('').max, 500)
})

test('글귀: approvalDetail. 키는 네 언어가 다 있고 자리표시가 같다', () => {
  const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
  for (const [k, e] of Object.entries(pcApproval)) {
    assert.ok(k.startsWith('approvalDetail.'), k)
    for (const lang of LANGS) assert.ok((e as Record<string, string>)[lang]?.trim(), `${k} ${lang}`)
    for (const lang of LANGS) assert.equal(holes((e as Record<string, string>)[lang]), holes(e.ko), `${k} ${lang} 자리표시`)
  }
})

// ── 허락 잠금·전체 수 (뒤쪽 approvalBlockReason과 같은 판정) ──
import { approvalLock, approvalLockText, cutNote, detailCounts } from '../src/shared/approvalDetailUi.ts'
const users = (n: number) => Array.from({ length: n }, (_, i) => `u${i}@x.com`)

test('잠금: 받는 사람 미확인 · 목록 생략 · 본문 잘림을 가르고, 괜찮으면 null', () => {
  assert.equal(approvalLock(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', subject: 's', body: 'b' })), null)
  assert.deepEqual(approvalLock(approvalDetailOf('mcp__gmail__send_email', { subject: 's', body: 'b' })), { reason: 'recipient_unknown', kind: 'recipientUnknown' })
  assert.deepEqual(approvalLock(approvalDetailOf('mcp__gmail__send_email', { to: users(201), body: 'b' })), { reason: 'detail_truncated', kind: 'listCut' })
  assert.deepEqual(approvalLock(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', attachments: users(51) })), { reason: 'detail_truncated', kind: 'listCut' })
  assert.deepEqual(approvalLock(approvalDetailOf('mcp__gmail__send_email', { to: 'a@x.com', body: 'x'.repeat(20_001) })), { reason: 'detail_truncated', kind: 'bodyCut' })
  assert.equal(approvalLock(approvalDetailOf('mcp__gmail__send_email', { to: users(200), attachments: users(50), body: 'b' })), null)
  assert.equal(approvalLock(undefined), null)
})

test('잠금 글: 까닭마다 다른 글, 4개 언어 모두 있음', () => {
  const ko = (['recipientUnknown', 'listCut', 'bodyCut'] as const).map((k) => approvalLockText(k, 'ko'))
  assert.equal(new Set(ko).size, 3)
  assert.match(ko[2], /본문/)
  for (const k of ['recipientUnknown', 'listCut', 'bodyCut']) for (const l of LANGS) assert.ok((pcApproval as Record<string, Record<string, string>>)[`approvalDetail.block.${k}`][l])
})

test('전체 수: 201명·첨부 51개는 목록 길이 대신 전체 수, 잘림 알림에 전체 수', () => {
  const d = approvalDetailOf('mcp__gmail__send_email', { to: users(201), cc: users(3), subject: 's', body: 'b', attachments: users(51) })!
  assert.deepEqual(detailCounts(d), { to: 201, cc: 3, bcc: 0, attach: 51 })
  assert.equal(detailPeople(d), 204)
  assert.equal(detailHeadline(d, 'ko'), 's · 204명에게 메일 발송')
  assert.equal(cutNote(d.recipients.length, 201, 'people', 'ko'), '200명까지만 보여 드려요 (전체 201명)')
  assert.equal(cutNote(d.attachments.length, 51, 'files', 'ko'), '50개까지만 보여 드려요 (전체 51개)')
  assert.equal(cutNote(200, 200, 'people', 'ko'), null)
  // 펼치기는 목록에 담긴 사람만 센다 (외 197명 — 상한 밖 1명은 펼쳐도 안 보이니 넣지 않는다)
  assert.equal(visibleRecipients(d.recipients, false).hidden, 197)
})

test('전체 수: 전체 수가 없던 예전 결재는 목록 길이', () => {
  assert.deepEqual(detailCounts(mail({ cc: ['c@x.com'] })), { to: 3, cc: 1, bcc: 0, attach: 1 })
})
