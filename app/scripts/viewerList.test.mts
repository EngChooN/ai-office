// 사진 크게 보기 목록 계산 (#24): 누른 사진의 자리, 이전 대화를 더 불러온 뒤에도 보던 사진에 머물기 — pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSameViewerItem, reindexViewer, viewerIndexOf } from '../src/renderer/components/viewerList.ts'

const att = (id: string) => ({ id, name: `${id}.png`, mime: 'image/png', size: 1 }) as never
const item = (id: string, messageId?: number) => ({ attachment: att(id), messageId })

test('누른 사진의 자리: 메시지를 알면 그 메시지의 것으로 (같은 사진이 두 메시지에 있어도)', () => {
  const items = [item('a', 1), item('b', 2), item('a', 3), item('c', 3)]
  assert.equal(viewerIndexOf(items, 'a', 3), 2)
  assert.equal(viewerIndexOf(items, 'a', 1), 0)
  assert.equal(viewerIndexOf(items, 'c', 3), 3)
})

test('메시지를 모르거나 맞는 메시지가 없으면 같은 사진의 첫 자리, 없는 사진은 -1', () => {
  const items = [item('a', 1), item('b', 2)]
  assert.equal(viewerIndexOf(items, 'b'), 1)
  assert.equal(viewerIndexOf(items, 'b', 99), 1)
  assert.equal(viewerIndexOf(items, 'z', 1), -1)
})

test('이전 대화를 불러와 앞에 사진이 붙으면 보던 사진의 새 자리로 (3/4 → 7/8)', () => {
  const before = [item('d', 10), item('e', 11), item('f', 12), item('g', 13)]
  const after = [item('a', 1), item('b', 2), item('c', 3), item('x', 4), ...before]
  assert.equal(reindexViewer(after, before[2]), 6)
  assert.equal(reindexViewer(after, before[0]), 4)
})

test('보던 사진이 새 목록에 없으면 -1 (그대로 둔다), 같은 사진이라도 다른 메시지면 다른 자리', () => {
  assert.equal(reindexViewer([item('a', 1)], item('b', 2)), -1)
  assert.equal(isSameViewerItem(item('a', 1), item('a', 1)), true)
  assert.equal(isSameViewerItem(item('a', 1), item('a', 2)), false)
})
