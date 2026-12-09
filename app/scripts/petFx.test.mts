// 바탕화면 비서 캐릭터 반응: 표정별 표시·몸짓, 결재 서류 더미, 오랜만에 켜면 인사, 머리 쓰다듬기 판단 단위 테스트 — npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  countRubs,
  greetingFor,
  isRubbing,
  needsGreeting,
  PET_FX,
  PET_GREETING,
  PET_RUB,
  pileSheets,
  showsPile,
  type PetFace,
  type RubSample,
} from '../src/shared/deskPet.ts'

const FACES: PetFace[] = ['idle', 'surprised', 'worried', 'happy', 'thinking', 'focused', 'sleepy']

test('PET_FX: 표정마다 표시·몸짓이 정해져 있고 평소·집중만 비어 있다 (일하는 중은 표정으로만)', () => {
  assert.deepEqual(Object.keys(PET_FX).sort(), [...FACES].sort())
  for (const face of FACES) {
    if (face === 'idle' || face === 'focused') assert.deepEqual(PET_FX[face], { glyph: null, motion: null })
    else assert.ok(PET_FX[face].glyph, `${face} 표시`)
  }
  assert.deepEqual(PET_FX.happy, { glyph: 'spark', motion: 'jump' })
  assert.deepEqual(PET_FX.worried, { glyph: 'drop', motion: 'shake' })
  assert.deepEqual(PET_FX.surprised, { glyph: 'bang', motion: 'bounce' })
  assert.deepEqual(PET_FX.thinking, { glyph: 'dots', motion: null })
  assert.deepEqual(PET_FX.focused, { glyph: null, motion: null })
  assert.deepEqual(PET_FX.sleepy, { glyph: 'zz', motion: 'sway' })
})

test('showsPile: 결재 3건은 더미 없음, 4건부터 더미', () => {
  assert.equal(showsPile(0), false)
  assert.equal(showsPile(3), false)
  assert.equal(showsPile(4), true)
  assert.equal(pileSheets(3), 0)
  assert.equal(pileSheets(4), 2)
  assert.equal(pileSheets(100), 5)
})

test('needsGreeting: 6시간 넘게 안 썼으면 인사, 아니면 안 함', () => {
  const now = Date.UTC(2026, 11, 9, 0, 0)
  const h = 60 * 60_000
  assert.equal(needsGreeting(now - 5 * h, now), false)
  assert.equal(needsGreeting(now - PET_GREETING.gapMs + 1, now), false)
  assert.equal(needsGreeting(now - PET_GREETING.gapMs, now), true)
  assert.equal(needsGreeting(now - 14 * h, now), true)
})

test('needsGreeting: 기록이 없으면(처음 켬·저장 막힘) 인사하지 않는다, 시계가 뒤로 가도 안 함', () => {
  const now = Date.UTC(2026, 11, 9, 0, 0)
  assert.equal(needsGreeting(null, now), false)
  assert.equal(needsGreeting(NaN, now), false)
  assert.equal(needsGreeting(now + 10 * 60 * 60_000, now), false)
})

test('greetingFor: 아침·오후·저녁 문구를 시각으로 고른다', () => {
  assert.equal(greetingFor(8), 'morning')
  assert.equal(greetingFor(11), 'morning')
  assert.equal(greetingFor(12), 'afternoon')
  assert.equal(greetingFor(17), 'afternoon')
  assert.equal(greetingFor(18), 'evening')
  assert.equal(greetingFor(2), 'evening')
})

/** x 좌표들을 gap ms 간격 표본으로 */
const path = (xs: number[], gap: number, t0 = 1000): RubSample[] => xs.map((x, i) => ({ x, t: t0 + i * gap }))

test('countRubs: 1.2초 안에 좌우로 세 번 방향을 바꾸면 쓰다듬기', () => {
  // 오른쪽 → 왼쪽 → 오른쪽 → 왼쪽 (방향 바꿈 3번), 표본 사이 100ms
  const s = path([0, 10, 20, 10, 0, 10, 20, 10, 0], 100)
  assert.equal(countRubs(s), 3)
  assert.equal(isRubbing(s), true)
})

test('countRubs: 너무 느리면(1.2초 넘게 걸리면) 쓰다듬기가 아니다', () => {
  const s = path([0, 10, 20, 10, 0, 10, 20, 10, 0], 300) // 2.4초
  assert.ok(countRubs(s) < PET_RUB.turns)
  assert.equal(isRubbing(s), false)
})

test('countRubs: 작은 떨림은 방향 바꿈으로 세지 않는다', () => {
  // 오른쪽으로 가며 1~2px씩 앞뒤로 떨림 — 방향 바꿈 0번
  const jitter = path([0, 2, 1, 3, 2, 4, 3, 5, 4, 6], 50)
  assert.equal(countRubs(jitter), 0)
  assert.equal(isRubbing(jitter), false)
  // 제자리 떨림만
  assert.equal(countRubs(path([0, 2, 0, 2, 0, 2, 0, 2], 50)), 0)
  assert.equal(countRubs([]), 0)
})
