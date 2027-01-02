// 3D 사무실 창 자리: 놓기·정리·반쪽 붙이기·크기 바꾸기
import assert from 'node:assert/strict'
import test from 'node:test'
import { fitRect, halfRect, maxRect, MIN_H, MIN_W, placeRect, resizeRect, snapSide, tidyRects, type Rect, type Stage } from '../src/renderer/features/windowRects.ts'

const stage: Stage = { w: 1440, h: 850, top: 52, bottom: 90 }
const small: Stage = { w: 700, h: 560, top: 52, bottom: 90 }
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const inside = (r: Rect, s: Stage) => r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h

test('새 창은 오른쪽부터 빈 곳에, 자리가 없으면 비켜 겹친다', () => {
  const list: Rect[] = []
  for (let i = 0; i < 9; i++) {
    const r = placeRect(440, list, stage)
    assert.ok(inside(r, stage), `${i}`)
    if (i < 3) assert.ok(!list.some((o) => hit(o, r)), `${i}번째는 겹치지 않는다`)
    else assert.ok(!list.some((o) => o.x === r.x && o.y === r.y) || i > 6, `${i}번째는 똑같은 자리가 아니다`)
    list.push(r)
  }
  assert.ok(list[0].x > list[1].x)
  assert.ok(list[0].y >= stage.top && list[0].y + list[0].h <= stage.h - stage.bottom)
})

test('빈 곳이 모자라면 덜 가리는 쪽으로 — 보던 대화를 덮지 않는다', () => {
  const chat = { x: 948, y: 8, w: 480, h: 730 }
  const today = { x: 456, y: 8, w: 480, h: 730 }
  const made = placeRect(560, [chat, today], stage, 560)
  assert.ok(!hit(made, chat), JSON.stringify(made))
})

test('창 정리: 넓으면 서로 겹치지 않고 판 안에 있다', () => {
  for (let n = 1; n <= 6; n++) {
    const list = tidyRects(Array.from({ length: n }, (_, i) => (i % 2 ? 640 : 480)), stage)
    assert.equal(list.length, n)
    list.forEach((r, i) => {
      assert.ok(inside(r, stage), `${n}-${i}`)
      assert.ok(r.w >= MIN_W && r.h >= MIN_H, `${n}-${i} ${JSON.stringify(r)}`)
      for (const o of list.slice(i + 1)) assert.ok(!hit(r, o), `${n}개 중 ${i}`)
    })
  }
  assert.deepEqual(tidyRects([], stage), [])
})

test('좁은 판에서도 창은 판 밖으로 나가지 않는다', () => {
  for (const r of [...tidyRects([480, 640, 400, 480], small), placeRect(640, [], small), halfRect('r', small)]) assert.ok(inside(r, small), JSON.stringify(r))
})

test('판 밖으로 밀어도 제목 줄을 다시 잡을 수 있다', () => {
  const far = fitRect({ x: 5000, y: 5000, w: 9000, h: 10 }, small)
  assert.deepEqual([far.w, far.h], [small.w, MIN_H])
  assert.ok(small.w - far.x >= 100 && small.h - far.y >= 50)
  const out = fitRect({ x: -5000, y: -90, w: 400, h: 400 }, small)
  assert.ok(out.x + out.w >= 100 && out.y === 0)
})

test('판 끝으로 끌면 반쪽에 붙는다', () => {
  assert.equal(snapSide(3, 200, stage), 'l')
  assert.equal(snapSide(1438, 200, stage), 'r')
  assert.equal(snapSide(700, 200, stage), null)
  assert.equal(snapSide(700, 2, stage), 'top')
  assert.ok(!hit(halfRect('l', stage), halfRect('r', stage)))
})

test('크기 바꾸기: 반대쪽 변은 그대로, 가장 작은 크기와 판을 지킨다', () => {
  const r = { x: 500, y: 100, w: 480, h: 500 }
  const left = resizeRect(r, 'l', -100, 0, stage)
  assert.deepEqual([left.x, left.x + left.w, left.h], [400, 980, 500])
  const tiny = resizeRect(r, 'l', 5000, 0, stage)
  assert.deepEqual([tiny.w, tiny.x + tiny.w], [MIN_W, 980])
  const big = resizeRect(r, 'br', 5000, 5000, stage)
  assert.deepEqual([big.x + big.w, big.y + big.h], [stage.w, stage.h])
  assert.equal(resizeRect(r, 'bl', -5000, 0, stage).x, 0)
})

test('최대화: 윗줄 밑부터 아래 메뉴 테두리까지 여백 없이', () => {
  const s: Stage = { w: 1360, h: 816, top: 8, bottom: 96 }
  assert.deepEqual(maxRect(s), { x: 0, y: 0, w: 1360, h: 728 })
})
