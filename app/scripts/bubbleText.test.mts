// 직원 창 말풍선: 앱이 뒤에 붙인 안내만 감추고, 대표가 쓴 말·칩·답장 인용은 그대로인지 (shared/replyQuote.ts bubbleTextOf)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bubbleTextOf, quoteBodyOf } from '../src/shared/replyQuote.ts'
import { splitInstruction } from '../src/shared/instructionHead.ts'
import staff from '../src/shared/i18n/dict/staff.ts'

const LANGS = ['ko', 'en', 'ja', 'zh'] as const
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '')
const NOTES = {
  context: (l: (typeof LANGS)[number]) => `${staff['staff.msg.roomContext'][l]}\n- 대표: 비교해 줘\n바로 앞 글 — 이디자:\nA안이 큽니다.`,
  plain: (l: (typeof LANGS)[number]) => `${staff['staff.msg.roomContext.plain'][l]}\n- 이디자: 네`,
  task: (l: (typeof LANGS)[number]) => `${fill(staff['staff.msg.taskContext'][l], { title: '시안' })}\n- 대표: 비교해 줘\n바로 앞 글 — 이디자:\nA안이 큽니다.`,
  linked: (l: (typeof LANGS)[number]) => fill(staff['staff.msg.requestLinkedSelf'][l], { title: '시안', requestId: 'r1' }),
  attach: (l: (typeof LANGS)[number]) => fill(staff['staff.msg.requestAttachHint'][l], { chatId: '77', list: '- 시안 (id: t1)\n- 표 (id: t2)' }),
  plan: (l: (typeof LANGS)[number]) => fill(staff['staff.msg.chatPlanFirst'][l], { chatId: '77' }),
}
const MINE = '이 안으로 해 주세요.\n\n[참고] 색은 그대로\n둘째 줄'

test('뒤에 붙은 앱 안내는 4개 언어에서 하나든 여럿이든 모두 감춘다', () => {
  for (const l of LANGS) {
    const { context, plain, task, linked, attach, plan } = NOTES
    for (const notes of [[context], [plain], [linked], [attach], [plan], [context, linked], [context, attach, plan], [plain, plan], [attach, plan], [task], [task, linked]]) {
      const text = [MINE, ...notes.map((n) => n(l))].join('\n\n')
      assert.equal(bubbleTextOf(text), MINE, `${l}: ${text.slice(MINE.length, MINE.length + 30)}`)
      assert.equal(quoteBodyOf(text), MINE, '답장 인용도 같은 규칙')
    }
  }
})

test('방 머리말·답장 인용·휴대폰 표시는 지금처럼 남는다', () => {
  const head = '📱 원격 [개발팀 방] [답장] 나의 이 말에 대한 답이에요:\n> 옛 말\n\n이걸로 해 줘'
  assert.equal(bubbleTextOf(`${head}\n\n${NOTES.context('ko')}\n\n${NOTES.plan('ko')}`), head)
})

test('안내가 없는 글, 줄 중간에 꼬리표를 적은 글은 그대로', () => {
  for (const s of ['로그인 고쳐 주세요', MINE, "'[방의 앞 글]' 등이 보여요\n[새 지시] 한 줄 바꿈 뒤", '', '\n\n[새 지시] 안내뿐']) assert.equal(bubbleTextOf(s), s)
})

test('도움 요청·지시·매뉴얼은 글도 칩도 그대로', () => {
  const tail = '본문\n\n[새 지시] 직원이 옮겨 적은 글'
  for (const s of [
    fill(staff['staff.msg.helpRequest'].ko, { from: '정리드', text: tail }),
    fill(staff['staff.msg.delegated'].ko, { lead: '정리드', from: '정리드', name: '정리드', instruction: tail }),
    `[업무 매뉴얼: 배포] "배포" 스킬(매뉴얼)을 사용해서 처리해 주세요.\n${tail}`,
  ]) {
    assert.ok(splitInstruction(s).source, s)
    assert.equal(bubbleTextOf(s), s)
  }
})
