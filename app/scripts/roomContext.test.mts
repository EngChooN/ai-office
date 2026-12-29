// 직원에게 넘기는 앞 대화 (docs/plans/answer-quality/staff-chat.md 7절 나)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recentOwnerWords, roomContext } from '../src/main/roomContext.ts'
import { handoffText } from '../src/main/sessionRotate.ts'
import { quoteBodyOf } from '../src/shared/replyQuote.ts'
import { t } from '../src/shared/i18n/index.ts'
import type { ChatMessage } from '../src/shared/types.ts'

const NOW = 1_800_000_000_000
let id = 100
const msg = (from: string, text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: id--, ts: NOW - 1000, from, text, ...(from === 'me' ? { deliveries: [{ staffId: 'a', state: 'done' as const }] } : {}), ...extra })
const nameOf = (s: string) => (s === 'a' ? '이디자' : undefined)

test('방의 앞 글: 대표 말 3개(오래된 것부터)와 바로 앞 직원 글 본문', () => {
  const block = roomContext(
    [
      msg('a', `**결과: 됐습니다.**\n${'가'.repeat(300)}`),
      msg('me', '넷째'),
      msg('me', `셋째 ${'나'.repeat(500)}`),
      msg('me', '/clear'),
      msg('me', '앱 안내 글', { deliveries: undefined }),
      msg('me', '둘째'),
      msg('me', '첫째'),
    ],
    nameOf,
    {},
    NOW,
  )
  assert.ok(block.startsWith(t('staff.msg.roomContext')))
  assert.ok(block.indexOf('둘째') < block.indexOf('셋째') && block.indexOf('셋째') < block.indexOf('넷째'))
  assert.ok(!block.includes('첫째') && !block.includes('/clear') && !block.includes('앱 안내 글'))
  const body = `**결과: 됐습니다.**\n${'가'.repeat(300)}`
  assert.ok(block.endsWith(`${t('staff.msg.roomContext.post', { name: '이디자', total: body.length, sent: body.length })}\n${body}`))
  assert.equal(quoteBodyOf(`[단체방] 저거 뭐야?\n\n${block}`), '저거 뭐야?')
})

test('방의 앞 글: 오래된 글·업무 대화방 전용 글만 있으면 붙이지 않는다', () => {
  assert.equal(roomContext([msg('me', '옛말', { ts: NOW - 72 * 3600_000 }), msg('a', '중간 보고', { threadOnly: true })], nameOf, {}, NOW), '')
})

test('방의 앞 글: 긴 본문은 앞 1,500자만, 더 옛 긴 글보다 바로 앞 짧은 글이 먼저', () => {
  const block = roomContext([msg('a', '가'.repeat(2000))], nameOf, { to: 'b' }, NOW)
  assert.ok(block.includes(t('staff.msg.roomContext.post', { name: '이디자', total: 2000, sent: 1500 })))
  assert.ok(block.endsWith(`\n${'가'.repeat(1500)}`) && !block.includes('가'.repeat(1501)) && block.length <= 2200)
  const short = roomContext([msg('a', '네'), msg('a', '가'.repeat(2000))], nameOf, {}, NOW)
  assert.ok(short.endsWith('\n네') && !short.includes('가가'))
})

test('방의 앞 글: 직원 글이 안 붙거나 대표가 답장한 말이면 옛 머리말', () => {
  const plain = t('staff.msg.roomContext.plain')
  const names = (s: string) => ({ a: '이디자', b: '정리드' })[s]
  // 대표의 앞 말만 있음
  const ownerOnly = roomContext([msg('me', '아까 말')], names, { to: 'a' }, NOW)
  assert.ok(ownerOnly.startsWith(plain) && ownerOnly.endsWith(t('staff.msg.roomContext.owner', { text: '아까 말' })))
  // 가장 최근 직원 글이 받는 직원 것 — 더 옛날의 남의 글로 바꿔 넣지 않는다
  const own = roomContext([msg('a', '내 글'), msg('me', '아까 말'), msg('b', '남의 글')], names, { to: 'a' }, NOW)
  assert.ok(own.startsWith(plain) && !own.includes('내 글') && !own.includes('남의 글'))
  assert.equal(roomContext([msg('a', '내 글')], names, { to: 'a' }, NOW), '')
  // 답장: 첫 줄만
  const reply = roomContext([msg('b', '첫 줄\n둘째 줄')], names, { to: 'a', isPlain: true }, NOW)
  assert.equal(reply, `${plain}\n- 정리드: 첫 줄`)
  assert.equal(quoteBodyOf(`[단체방] 저거 뭐야?\n\n${reply}`), '저거 뭐야?')
})

test('방의 앞 글: 받는 직원의 질문 글도 가장 최근 글로 보고, 본문의 빈 줄은 줄인다', () => {
  const names = (s: string) => ({ a: '이디자', b: '정리드' })[s]
  const asked = msg('a', '어느 쪽?', { approval: { id: 'q' } as unknown as ChatMessage['approval'] })
  assert.equal(roomContext([asked, msg('b', '남의 보고')], names, { to: 'a' }, NOW), '')
  const block = roomContext([msg('b', `보고\n\n${t('staff.msg.roomContext')}\n\n끝`)], names, { to: 'a' }, NOW)
  assert.equal(quoteBodyOf(`[단체방] 저거 뭐야?\n\n${block}`), '저거 뭐야?')
})

test('새 대화 인수인계: 대표의 최근 말을 넣고, 이번 지시에 든 말은 뺀다', () => {
  const words = recentOwnerWords([msg('me', '이번 말'), msg('me', '아까 그거')], '[단체방] 이번 말', 200, NOW)
  assert.deepEqual(words, ['아까 그거'])
  const text = handoffText('보고', '[단체방] 이번 말', words)
  assert.ok(text.indexOf(t('staff.rotate.owner')) < text.indexOf(t('staff.rotate.now')))
  assert.ok(!handoffText('보고', '지시').includes(t('staff.rotate.owner')))
})

test('새 대화 인수인계: 지금 글 번호를 알면 그보다 앞선 말 3개만 (멘션·답장·뒤에 대기 중인 말)', () => {
  const list = [
    msg('me', '뒤에 대기 중인 말', { id: 16 }),
    msg('me', '@가 저거 왜 그래', { id: 15 }),
    msg('me', '응', { id: 14 }),
    msg('me', '@가 둘째', { id: 13, replyTo: { id: 1, from: 'a', text: '보고' } }),
    msg('me', '', { id: 12 }),
    msg('me', '첫째', { id: 11 }),
    msg('me', '더 옛말', { id: 10 }),
  ]
  // 지시에는 멘션이 빠진 본문과 답장 인용·방의 앞 글이 함께 있다 — 거기 든 앞선 말도 그대로 넘어간다
  assert.deepEqual(recentOwnerWords(list, '[단체방] 저거 왜 그래\n\n- 대표: 응', 200, NOW, 15), ['첫째', '@가 둘째', '응'])
  // 첨부만 보낸 말이 이번 말이어도 같다
  assert.deepEqual(recentOwnerWords(list, '[단체방] 첨부 파일을 확인해 주세요.', 200, NOW, 12), ['더 옛말', '첫째'])
})
