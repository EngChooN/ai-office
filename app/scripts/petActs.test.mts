// 바탕화면 비서 동작 그림: 고르기·겹침·문제 감지·마우스 쳐다보기 규칙과 찍어 둔 그림 — pnpm test
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { ACT_CELL, ACT_TIMES } from '../src/renderer/deskPet/acts.gen.ts'
import { currentClip, gazeCell, mergeClip, newTrouble, nextClipDelay, PET_GAZE, petCursor, pickIdleClip } from '../src/shared/petActs.ts'
import type { Staff } from '../src/shared/types.ts'

const IDLE = ['sip', 'stretch', 'papers', 'hair', 'watch', 'memo'] as const
const ALL = [...IDLE, 'wave', 'clap', 'oops', 'land', 'type', 'dangle']

test('동작마다 그림과 시간이 있고, 되풀이 구간은 칸 안에 있다', () => {
  assert.deepEqual(Object.keys(ACT_TIMES).sort(), [...ALL].sort())
  for (const [name, t] of Object.entries(ACT_TIMES) as [string, { ms: number[]; loop?: number[] }][]) {
    assert.ok(fs.existsSync(new URL(`../src/renderer/deskPet/sprites/act-${name}.webp`, import.meta.url)), name)
    assert.ok(t.ms.every((v) => v > 0), name)
    if (t.loop) assert.ok(t.loop[0] < t.loop[1] && t.loop[1] <= t.ms.length, name)
  }
  assert.deepEqual(Object.entries(ACT_TIMES).filter(([, t]) => 'loop' in t).map(([n]) => n).sort(), ['dangle', 'type'])
  assert.ok(ACT_CELL.cols > 0)
})

test('평소 동작: 10~20초 사이, 여섯 가지가 모두 나오고 같은 동작을 잇달아 하지 않는다', () => {
  assert.equal(nextClipDelay(0), 10_000)
  assert.ok(nextClipDelay(0.9999) < 20_000)
  const seen = new Set(Array.from({ length: 60 }, (_, i) => pickIdleClip('idle', null, i / 60)))
  assert.deepEqual([...seen].sort(), [...IDLE].sort())
  for (const prev of IDLE) for (let i = 0; i < 20; i++) assert.notEqual(pickIdleClip('idle', prev, i / 20), prev)
})

test('평소 동작: 직원이 일하는 동안은 기지개·머리 넘기기를 빼고, 조는 중·생각 중에는 하지 않는다', () => {
  for (let i = 0; i < 20; i++) assert.ok(!['stretch', 'hair'].includes(pickIdleClip('focused', null, i / 20)!))
  for (const face of ['sleepy', 'thinking', 'happy', 'worried', 'surprised'] as const) assert.equal(pickIdleClip(face, null, 0.5), null)
})

test('겹치면 급한 쪽: 끌기 > 착지 > 결재 > 문제 > 박수 > 타자 > 평소', () => {
  assert.equal(mergeClip(null, 'clap'), 'clap')
  assert.equal(mergeClip('sip', 'clap'), 'clap')
  assert.equal(mergeClip('clap', 'wave'), 'wave')
  assert.equal(mergeClip('wave', 'oops'), 'wave')
  assert.equal(mergeClip('wave', 'wave'), 'wave')
  assert.equal(currentClip({ isDragging: true, isTyping: true, once: 'wave' }), 'dangle')
  assert.equal(currentClip({ isDragging: false, isTyping: true, once: 'wave' }), 'wave')
  assert.equal(currentClip({ isDragging: false, isTyping: true, once: 'sip' }), 'type')
  assert.equal(currentClip({ isDragging: false, isTyping: false, once: null }), null)
})

test('문제 감지: 고용 직원이 오류로 바뀐 순간만', () => {
  const st = (id: string, status: Staff['status'], kind: Staff['kind'] = 'hired') => ({ id, status, kind }) as Staff
  const first = newTrouble(null, [st('a', 'error')])
  assert.equal(first.isNew, false)
  assert.equal(newTrouble(first.ids, [st('a', 'error')]).isNew, false)
  assert.equal(newTrouble(first.ids, [st('a', 'error'), st('b', 'error')]).isNew, true)
  assert.equal(newTrouble(new Set(), [st('x', 'error', 'external')]).isNew, false)
  // 풀렸다가 다시 나면 또 놀란다
  assert.equal(newTrouble(newTrouble(first.ids, [st('a', 'idle')]).ids, [st('a', 'error')]).isNew, true)
})

test('쳐다보기: 멀면 안 보고, 뒤집혀 서 있으면 좌우가 바뀐다', () => {
  const char = { x: 100, y: 100, width: 44, height: 112 }
  assert.equal(petCursor(char, { x: 900, y: 100 }), null)
  assert.deepEqual(petCursor(char, { x: 222, y: 123 }), { dx: 100, dy: 1 })
  const at = (dx: number, dy: number, align: 'left' | 'right' = 'left') => gazeCell({ dx, dy }, align, { scale: 1 })
  assert.equal(at(-200, -100), 0)
  assert.equal(at(200, 100), PET_GAZE.cols * PET_GAZE.rows - 1)
  assert.equal(at(-200, 0), PET_GAZE.cols)
  for (const x of [-200, -40, 0, 60, 200]) assert.equal(at(x, 0, 'left'), at(-x, 0, 'right'))
})
