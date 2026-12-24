// 리더 카드의 위임이 남았는지(cardAwaitsTeam)·못 끝냄 통보가 리더 카드를 잇는지 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardAwaitsTeam } from '../src/shared/delegation.ts'
import { delegateFailNotices } from '../src/shared/delegateFail.ts'

test('팀원이 그 카드에서 온 위임을 들고 있으면 남음, 다른 카드의 위임은 아님', () => {
  assert.equal(cardAwaitsTeam('c1', [{ kind: 'delegate', parentCardId: 'c1' }], []), true)
  assert.equal(cardAwaitsTeam('c1', [{ kind: 'delegate', parentCardId: 'c2' }, { kind: 'delegate' }], []), false)
  assert.equal(cardAwaitsTeam('c1', [{ kind: 'chat', cardId: 'c1' }], []), false, '팀원 쪽 일반 지시는 위임이 아니다')
})

test('리더 쪽에 그 카드의 팀원 보고가 줄 서 있으면 남음 (보드 카드 자신·위임 출처는 세지 않음)', () => {
  assert.equal(cardAwaitsTeam('c1', [], [{ kind: 'user', cardId: 'c1' }]), true)
  assert.equal(cardAwaitsTeam('c1', [], [{ kind: 'task', taskId: 'c1' }]), false)
  assert.equal(cardAwaitsTeam('c1', [], [{ kind: 'user', cardId: 'c2' }, { kind: 'user' }]), false)
})

test('못 끝냄 통보에 리더 카드·말풍선이 실린다 (없으면 붙이지 않는다)', () => {
  const ns = delegateFailNotices([{ kind: 'delegate', leadId: 'L', room: 't', parentCardId: 'c1', parentChatId: 7 }], () => true)
  assert.deepEqual(ns, [{ leadId: 'L', room: 't', isAutonomous: false, parentCardId: 'c1', parentChatId: 7 }])
  assert.deepEqual(delegateFailNotices([{ kind: 'delegate', leadId: 'L' }], () => true), [{ leadId: 'L', room: undefined, isAutonomous: false }])
})
