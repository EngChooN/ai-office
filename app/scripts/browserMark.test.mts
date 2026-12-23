// 브라우저 화면에 표시해서 보내기: 자리 계산 · 화살촉 · 글자 맞추기 · 붙일 입력칸 고르기
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arrowHead, fitText, markTarget, ratioIn } from '../src/renderer/features/browserPane/mark.ts'

test('누른 자리는 그림 안 비율로, 그림 밖은 가장자리로', () => {
  const box = { left: 100, top: 50, width: 400, height: 200 }
  assert.deepEqual(ratioIn(box, { clientX: 200, clientY: 150 }), { x: 0.25, y: 0.5 })
  assert.deepEqual(ratioIn(box, { clientX: 0, clientY: 999 }), { x: 0, y: 1 })
  // 같은 곳은 칸 크기가 바뀌어도 같은 비율
  assert.deepEqual(ratioIn({ left: 0, top: 0, width: 200, height: 100 }, { clientX: 50, clientY: 50 }), { x: 0.25, y: 0.5 })
})

test('화살촉은 끝점 뒤쪽에 위아래로 하나씩, 짧은 화살표에서는 작아진다', () => {
  const [a, b] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 20)
  assert.ok(a.x < 100 && Math.abs(a.x - b.x) < 1e-9)
  assert.ok(Math.abs(a.y + b.y) < 1e-9 && a.y !== 0)
  assert.ok(Math.abs(Math.hypot(100 - a.x, a.y) - 20) < 1e-9)
  const [c] = arrowHead({ x: 0, y: 0 }, { x: 10, y: 0 }, 20)
  assert.ok(Math.abs(Math.hypot(10 - c.x, c.y) - 6) < 1e-9)
})

test('글자는 오른쪽 끝에서 왼쪽으로 당기고, 그림보다 길면 줄인다', () => {
  assert.deepEqual(fitText(50, 100, 400, 10), { x: 50, scale: 1 })
  assert.deepEqual(fitText(380, 100, 400, 10), { x: 290, scale: 1 })
  assert.deepEqual(fitText(200, 760, 400, 10), { x: 10, scale: 0.5 })
})

test('붙일 입력칸: 직원 패널 → 그 직원과의 1:1 방 → 그 밖에는 직원 패널', () => {
  const panel = { place: 'panel', key: 'staff:s1' }
  const room = { place: 'room', key: 'chat:quick:s1' }
  assert.deepEqual(markTarget('s1', { selectedId: 's1', view: 'chat', chatRoom: 'quick:s1' }), panel)
  assert.deepEqual(markTarget('s1', { selectedId: null, view: 'chat', chatRoom: 'quick:s1' }), room)
  assert.deepEqual(markTarget('s1', { selectedId: 's2', view: 'chat', chatRoom: 'quick:s1' }), room)
  // 단체방·다른 직원 방·대화가 아닌 화면
  assert.deepEqual(markTarget('s1', { selectedId: null, view: 'chat', chatRoom: 'team-a' }), panel)
  assert.deepEqual(markTarget('s1', { selectedId: null, view: 'chat', chatRoom: null }), panel)
  assert.deepEqual(markTarget('s1', { selectedId: null, view: 'chat', chatRoom: 'quick:s2' }), panel)
  assert.deepEqual(markTarget('s1', { selectedId: 's2', view: 'today', chatRoom: 'quick:s1' }), panel)
})

test('방 브라우저: 직원 패널이 열려 있어도 그 방 입력칸으로, 업무 대화방이 열려 있으면 그 업무로', () => {
  const now = { selectedId: 's1', view: 'chat', chatRoom: 'team-a' }
  assert.deepEqual(markTarget('room:team-a', now), { place: 'room', key: 'chat:team-a' })
  assert.deepEqual(markTarget('room:', { ...now, chatRoom: null }), { place: 'room', key: 'chat:all' })
  assert.deepEqual(markTarget('room:team-a', now, 't1'), { place: 'room', key: 'chat:task:t1' })
})
