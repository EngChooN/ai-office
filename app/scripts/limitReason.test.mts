// '이 방의 업무' 칸 기획 멈춤 안내: AI 사용 한도 원문을 앱 언어 한 줄로 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { limitReasonText } from '../src/shared/limitReason.ts'

const SESSION = "You've hit your session limit · resets 4:40am (Asia/Seoul)"

test('세션 한도 원문을 4개 언어로 바꾸고 풀리는 시각을 그 언어 형식으로 적는다', () => {
  assert.equal(limitReasonText(SESSION, 'ko'), 'AI 사용 한도에 걸렸어요 · 오전 4:40에 풀려요')
  assert.equal(limitReasonText(SESSION, 'en'), 'Hit the AI usage limit · resets at 4:40 AM')
  assert.match(limitReasonText(SESSION, 'ja') ?? '', /^AIの使用上限に達しました · .*4:40に解除されます$/)
  assert.match(limitReasonText(SESSION, 'zh') ?? '', /^已达到 AI 用量上限 · .*4:40 恢复$/)
})

test('분이 없거나 날짜가 붙은 주간 한도·오후 시각도 읽는다', () => {
  assert.equal(limitReasonText("You've hit your limit · resets 5pm (Asia/Seoul)", 'ko'), 'AI 사용 한도에 걸렸어요 · 오후 5시에 풀려요')
  assert.equal(limitReasonText("You've hit your weekly limit · resets Dec 8, 4am (Asia/Seoul)", 'ko'), 'AI 사용 한도에 걸렸어요 · 12월 8일 오전 4시에 풀려요')
  assert.equal(limitReasonText("You've hit your session limit · resets 12:15am", 'en'), 'Hit the AI usage limit · resets at 12:15 AM')
})

test('풀리는 시각을 못 읽으면 한도 안내만, 한도가 아니면 null (원문 그대로 보여 줌)', () => {
  assert.equal(limitReasonText('Claude AI usage limit reached|1733500000', 'ko'), 'AI 사용 한도에 걸렸어요')
  assert.equal(limitReasonText('API Error: 500 Internal server error', 'ko'), null)
  assert.equal(limitReasonText('작업 폴더를 찾지 못했어요', 'ko'), null)
})
