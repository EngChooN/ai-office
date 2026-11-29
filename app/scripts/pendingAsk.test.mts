import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPendingDuplicate, isSimilarQuestion } from '../src/shared/pendingAsk.ts'
import staff from '../src/shared/i18n/dict/staff.ts'

test('isSimilarQuestion: 리더가 팀원 질문을 조금 고쳐 쓰거나 설명을 붙여도 같은 질문으로 본다', () => {
  const member = '폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀝니다. 이대로 둘까요?'
  assert.ok(isSimilarQuestion(member, member))
  assert.ok(isSimilarQuestion(member, '폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀌는데, 이대로 둘까요?'))
  assert.ok(isSimilarQuestion(member, '정리드 보고: 폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀝니다. 지금처럼 이대로 둘까요, 폰에만 따로 저장할까요?'))
})

test('isSimilarQuestion: 다른 결정을 묻는 질문은 같은 질문이 아니다', () => {
  assert.equal(isSimilarQuestion('폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀝니다. 이대로 둘까요?', '실기기 확인 없이 이번 수정 4건을 지금 커밋할까요?'), false)
  assert.equal(isSimilarQuestion('다음 버전 번호를 1.10.1로 할까요?', '배포는 오늘 저녁에 할까요?'), false)
  // 짧은 질문은 글자가 거의 같을 때만
  assert.equal(isSimilarQuestion('이대로 둘까요?', '이대로 갈까요?'), false)
  assert.ok(isSimilarQuestion('이대로 둘까요?', '이대로 둘까요'))
})

test('findPendingDuplicate: 관련 직원이 올린 비슷한 대기 질문을 찾는다', () => {
  const open = [
    { staffId: 'lead', staffName: 'ai-office', questions: [{ question: '폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀝니다. 이대로 둘까요?' }] },
    { staffId: 'other', staffName: '남팀원', questions: [{ question: '실기기 확인 없이 이번 수정 4건을 지금 커밋할까요?' }] },
  ]
  const asked = [{ question: '실기기 확인 없이 이번 수정 4건을 지금 커밋할까요?' }, { question: '폰에서 테마를 바꾸면 연결된 PC 테마도 같이 바뀝니다. 이대로 둘까요?' }]
  assert.deepEqual(findPendingDuplicate(open, new Set(['lead']), asked), { staffName: 'ai-office', question: open[0].questions[0].question })
  // 관련 없는 직원의 같은 질문은 막지 않는다 (다른 팀·프로젝트)
  assert.equal(findPendingDuplicate(open, new Set(['nobody']), asked), null)
  assert.equal(findPendingDuplicate(open, new Set(['lead', 'other']), [{ question: '다음 버전 번호를 1.10.1로 할까요?' }]), null)
  assert.equal(findPendingDuplicate([], new Set(['lead']), asked), null)
})

test('질문 안내·되돌림 글: 4개 언어 모두 다시 묻지 말고 기다리라고 하고, 대표가 정한 것으로 쓰지 말라는 규칙을 지킨다', () => {
  const waitWord = { ko: '기다리세요', en: 'wait for that answer', ja: '待ってください', zh: '等待该答复' } as const
  for (const l of ['ko', 'en', 'ja', 'zh'] as const) {
    assert.ok(staff['staff.ctx.askGuide'][l].includes(waitWord[l]), `askGuide ${l}`)
    assert.ok(staff['staff.deny.dupQuestion'][l].includes(waitWord[l]), `deny ${l}`)
    assert.ok(staff['staff.deny.dupQuestion'][l].includes('{name}') && staff['staff.deny.dupQuestion'][l].includes('{question}'))
  }
  // 기존 규칙(대표가 고르지 않은 답을 대표가 정했다고 쓰지 않기)은 그대로
  assert.ok(staff['staff.ctx.askGuide'].ko.includes('추천안(대표 미확인)'))
})
