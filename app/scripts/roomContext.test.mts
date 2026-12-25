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

test('방의 앞 글: 대표 말 3개(오래된 것부터)와 바로 앞 긴 글의 쓴 사람·첫 줄, 600자 안쪽', () => {
  const block = roomContext(
    [
      msg('a', '네'),
      msg('a', `**결과: 됐습니다.**\n${'가'.repeat(300)}`),
      msg('me', '넷째'),
      msg('me', `셋째 ${'나'.repeat(500)}`),
      msg('me', '/clear'),
      msg('me', '앱 안내 글', { deliveries: undefined }),
      msg('me', '둘째'),
      msg('me', '첫째'),
    ],
    nameOf,
    NOW,
  )
  assert.ok(block.startsWith(t('staff.msg.roomContext')))
  assert.ok(block.indexOf('둘째') < block.indexOf('셋째') && block.indexOf('셋째') < block.indexOf('넷째'))
  assert.ok(!block.includes('첫째') && !block.includes('/clear') && !block.includes('앱 안내 글'))
  assert.ok(block.endsWith('- 이디자: 결과: 됐습니다.'))
  assert.ok(block.length <= 601)
  assert.equal(quoteBodyOf(`[단체방] 저거 뭐야?\n\n${block}`), '저거 뭐야?')
})

test('방의 앞 글: 오래된 글·업무 대화방 전용 글만 있으면 붙이지 않는다', () => {
  assert.equal(roomContext([msg('me', '옛말', { ts: NOW - 72 * 3600_000 }), msg('a', '중간 보고', { threadOnly: true })], nameOf, NOW), '')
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
