// 대화 안 질문 카드 규칙 (shared/questionAnswer.ts + QuestionCard 배선) — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { isAnswerKey, isInstantQuestion, questionLead, shortcutTarget } from '../src/shared/questionAnswer.ts'
import type { StaffQuestion } from '../src/shared/types.ts'

const q = (n: number, multiSelect = false): StaffQuestion => ({ question: '어디서 고칠까요?', header: '', multiSelect, options: Array.from({ length: n }, (_, i) => ({ label: `안${i}`, description: '' })) })
const read = (f: string) => fs.readFileSync(new URL(`../src/renderer/${f}`, import.meta.url), 'utf8')

test('누르는 즉시 답: 질문 1개·하나만 고르기·선택지 2~4개일 때만', () => {
  assert.equal(isInstantQuestion([q(2)]), true)
  assert.equal(isInstantQuestion([q(4)]), true)
  assert.equal(isInstantQuestion([q(1)]), false)
  assert.equal(isInstantQuestion([q(5)]), false)
  assert.equal(isInstantQuestion([q(0)]), false, '글 질문(선택지 없음)은 적어서 답한다')
  assert.equal(isInstantQuestion([q(3, true)]), false)
  assert.equal(isInstantQuestion([q(2), q(2)]), false)
  assert.equal(isInstantQuestion(undefined), false)
})

test('설명 글: 가장 가까운 글과 사이에 낀 줄 수, 대표가 새로 한 말을 만나면 없음', () => {
  const pick = (x: string) => (x === 'me' ? (false as const) : x === '-' ? null : x)
  assert.deepEqual(questionLead(['옛 글', '설명', '질문'], 2, pick), { item: '설명', text: '설명', gap: 0 })
  assert.deepEqual(questionLead(['설명', '-', '-', '질문'], 3, pick), { item: '설명', text: '설명', gap: 2 })
  assert.equal(questionLead(['설명', 'me', '-', '질문'], 3, pick), null)
  assert.equal(questionLead(['질문'], 0, pick), null)
  assert.equal(questionLead(['설명', ...Array(30).fill('-')], 31, pick), null, '너무 먼 글은 설명으로 보지 않는다')
})

test('단축키는 가장 최근 질문 하나만', () => {
  assert.equal(shortcutTarget([]), null)
  assert.equal(shortcutTarget([{ id: 'a', createdAt: 1 }, { id: 'b', createdAt: 3 }, { id: 'c', createdAt: 2 }]), 'b')
})

test('단축키: 맥 ⌘↵ · 윈도우 Ctrl+↵, 한글 조합 중·꾹 누름·Shift는 무시', () => {
  const key = { key: 'Enter', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false, repeat: false, isComposing: false }
  assert.equal(isAnswerKey(key, false), true)
  assert.equal(isAnswerKey(key, true), false)
  assert.equal(isAnswerKey({ ...key, metaKey: false, ctrlKey: true }, true), true)
  assert.equal(isAnswerKey({ ...key, metaKey: false }, false), false, '그냥 Enter는 아니다')
  for (const over of [{ isComposing: true }, { repeat: true }, { shiftKey: true }, { key: 'a' }]) assert.equal(isAnswerKey({ ...key, ...over }, false), false)
})

test('배선: 단체방·빠른 대화(ChatPage)와 직원 패널이 같은 카드를 쓰고, 결재함 쪽 QuestionBox는 그대로', () => {
  assert.match(read('features/ChatPage.tsx'), /if \(a\.questions\) return <QuestionCard /)
  assert.match(read('features/StaffPanel.tsx'), /<QuestionCard /)
  for (const f of ['features/today/PendingDetail.tsx', 'features/ApprovalTab.tsx', 'deskPet/parts/ApprovalCard.tsx']) assert.match(read(f), /<QuestionBox/)
  // 휴대폰: 서버가 비워 돌려주는 성공(null)을 true로 — 아니면 답이 갔는데 실패로 보인다
  assert.match(read('mobile/remoteOffice.ts'), /call\('answerQuestion', args\)\) !== false/)
})
