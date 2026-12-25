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
