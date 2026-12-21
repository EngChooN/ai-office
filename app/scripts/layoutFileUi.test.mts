// 사무실 배치 파일 화면 판단 (brief 11): 오류 종류 · 주의 줄 · 적용 잠금 · 층 고르기 · 같은 배율 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applySummary, canApply, defaultFloor, floorRects, floorsOf, layoutErrorKind, missingTotal, previewBlock, previewNotes, sharedBox } from '../src/shared/layoutFileUi.ts'
import { InvalidArgsError } from '../src/shared/errors.ts'
import { parseLayoutFile } from '../src/main/officeLayout.ts'
import type { LayoutCell, LayoutPreview } from '../src/shared/officeLayoutTypes.ts'

const cell = (floor: number, gx = 0, gy = 0, itemId = 'desk'): LayoutCell => ({ itemId, floor, gx, gy, rot: 0 })
const preview = (extra: Partial<LayoutPreview> = {}): LayoutPreview => ({
  id: 'p1',
  fileName: '사무실-배치.json',
  savedAt: 0,
  fileLevel: 5,
  level: 5,
  total: 3,
  placed: 3,
  missing: [],
  blocked: 0,
  surfacesSkipped: 0,
  isBigger: false,
  current: [],
  next: [],
  ...extra,
})

test('main이 던지는 문장으로 오류 종류를 가린다 (IPC가 앞에 붙이는 글이 있어도)', () => {
  // 실제 main 검사 함수가 던지는 문장
  const thrown = (text: unknown) => {
    try {
      parseLayoutFile(text)
    } catch (e) {
      return e
    }
    return null
  }
  assert.equal(layoutErrorKind(thrown('엑셀 파일 내용')), 'notLayout')
  assert.equal(layoutErrorKind(thrown('{"kind":"other"}')), 'notLayout')
  assert.equal(layoutErrorKind(thrown(JSON.stringify({ kind: 'ai-office-layout', version: 99, items: [] }))), 'newer')
  assert.equal(layoutErrorKind(new Error("Error invoking remote method 'office:layoutPreview': InvalidArgsError: 사무실 배치 파일이 아니에요. 이 앱에서 저장한 배치 파일을 골라 주세요.")), 'notLayout')
  assert.equal(layoutErrorKind(new InvalidArgsError('미리 보기가 지났어요. 파일을 다시 골라 주세요.')), 'expired')
  assert.equal(layoutErrorKind(new Error('EACCES: permission denied')), 'other')
  assert.equal(layoutErrorKind(undefined), 'other')
})

test('빈 파일은 main이 거절하지 않고 가구 0개 미리 보기가 된다 → 화면이 empty로 잠근다', () => {
  const file = parseLayoutFile(JSON.stringify({ kind: 'ai-office-layout', version: 1, items: [] }))
  assert.equal(file.items.length, 0)
  assert.equal(previewBlock(preview({ total: 0, placed: 0 })), 'empty')
  assert.equal(canApply(preview({ total: 0, placed: 0 })), false)
  // 빈 파일엔 주의 줄을 따로 붙이지 않는다 (잠금 글 하나만)
  assert.deepEqual(previewNotes(preview({ total: 0, placed: 0, isBigger: true })), [])
})

test('하나도 못 놓으면 잠근다 (바꾸면 지금 가구만 서랍으로 들어가므로)', () => {
  assert.equal(previewBlock(preview({ total: 4, placed: 0, missing: [{ itemId: 'sofa', count: 4 }] })), 'nothing')
  assert.equal(previewBlock(preview({ total: 4, placed: 1 })), null)
  assert.equal(canApply(preview()), true)
})

test('넓은 배치는 잠그지 않는다 (main이 넓은 부분만 빼고 놓는다) — 주의 줄 맨 앞', () => {
  const p = preview({ isBigger: true, fileLevel: 9, total: 10, placed: 7, blocked: 3 })
  assert.equal(canApply(p), true)
  assert.deepEqual(previewNotes(p), [{ kind: 'bigger' }, { kind: 'blocked', n: 3 }])
})

test('주의 줄: 안 가진 가구 합계 · 자리 없음 · 벽지·바닥, 없는 건 안 보인다', () => {
  const p = preview({ missing: [{ itemId: 'a', count: 2 }, { itemId: 'b', count: 1 }], blocked: 1, surfacesSkipped: 2 })
  assert.equal(missingTotal(p.missing), 3)
  assert.deepEqual(previewNotes(p), [{ kind: 'missing', n: 3 }, { kind: 'blocked', n: 1 }, { kind: 'surfaces', n: 2 }])
  assert.deepEqual(previewNotes(preview()), [])
})

test('적용 알림: 놓은 수와 빼고 놓은 수', () => {
  assert.deepEqual(applySummary({ placed: 5, missing: [{ itemId: 'a', count: 2 }], blocked: 1 }), { placed: 5, left: 3 })
  assert.deepEqual(applySummary({ placed: 5, missing: [], blocked: 0 }), { placed: 5, left: 0 })
})

test('층: 불러올 배치에서 가구가 가장 많은 층, 없으면 지금 배치, 그것도 없으면 1층', () => {
  assert.equal(defaultFloor(preview({ next: [cell(1), cell(2), cell(2)], current: [cell(1), cell(1), cell(1)] })), 2)
  assert.equal(defaultFloor(preview({ next: [cell(3), cell(2)] })), 2)
  assert.equal(defaultFloor(preview({ current: [cell(2)] })), 2)
  assert.equal(defaultFloor(preview()), 1)
  assert.deepEqual(floorsOf(preview({ current: [cell(3)], next: [cell(1), cell(3)] })), [1, 3])
  assert.deepEqual(floorsOf(preview()), [1])
})

test('그림 칸: 그 층만, 차지 칸 크기 반영, 두 그림은 같은 판 크기', () => {
  const cur = floorRects([cell(1, 2, 3, 'desk'), cell(2, 0, 0)], 1, (c) => (c.itemId === 'desk' ? { w: 2, d: 1 } : { w: 1, d: 1 }))
  assert.deepEqual(cur, [{ itemId: 'desk', x: 2, y: 3, w: 2, h: 1 }])
  const next = floorRects([cell(1, 18, 4)], 1)
  assert.deepEqual(sharedBox(cur, next, 16), { w: 19, h: 16 })
  assert.deepEqual(sharedBox([], [], 12), { w: 12, h: 12 })
})
