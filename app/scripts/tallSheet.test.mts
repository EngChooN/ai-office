// 폰 창의 긴 시트(data-tall) 판단 — 두 모양의 높이가 달라도 번갈아 바뀌지 않는지. pnpm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markTall } from '../src/renderer/components/use-tall-sheet.ts'

/** 가짜 판: data-tall이 있으면 시트 높이(tall), 없으면 떠 있는 판 높이(short). settle은 크기 감시처럼 여러 번 다시 정하고 모양이 바뀐 횟수를 센다 */
function panel(screen: number, short: number, tall: number, isTall = false) {
  const p = { screen, short, tall, isTall }
  const el = {
    get offsetHeight() {
      return p.isTall ? p.tall : p.short
    },
    hasAttribute: () => p.isTall,
    removeAttribute: () => void (p.isTall = false),
    toggleAttribute: (_: string, on?: boolean) => (p.isTall = !!on),
  }
  const settle = (next: Partial<typeof p> = {}) => {
    Object.assign(p, next)
    let changes = 0
    for (let i = 0; i < 20; i++) {
      const before = p.isTall
      markTall(el, p.screen * 0.7)
      if (p.isTall !== before) changes++
    }
    return { isTall: p.isTall, changes }
  }
  return { settle }
}

test('떠 있는 판 630 ↔ 시트 607 (360×900, 기준 630): 시트로 한 번 바뀌고 멈춘다', () => {
  const p = panel(900, 630, 607)
  assert.deepEqual(p.settle(), { isTall: true, changes: 1 })
  assert.deepEqual(p.settle(), { isTall: true, changes: 0 })
})

test('두 모양의 높이 차가 커도(일본어 718 ↔ 647) 어느 화면 높이에서든 많아야 한 번 바뀐다', () => {
  for (let screen = 560; screen <= 1100; screen++)
    for (const [short, tall] of [[718, 647], [630, 607], [700, 400], [600, 610]] as const)
      for (const isTall of [false, true])
        assert.ok(panel(screen, short, tall, isTall).settle().changes <= 1, `화면 ${screen}, 판 ${short}, 시트 ${tall}`)
})

test('내용이 줄면 떼고, 늘면 붙인다', () => {
  const p = panel(900, 828, 800)
  assert.equal(p.settle().isTall, true)
  // 시트만 기준 아래 — 떠 있는 판은 아직 기준 이상이라 시트 그대로
  assert.equal(p.settle({ short: 640, tall: 610 }).isTall, true)
  assert.equal(p.settle({ short: 620, tall: 600 }).isTall, false)
  assert.equal(p.settle({ short: 630, tall: 607 }).isTall, true)
})

test('화면 크기·키보드가 바뀌면 다시 정한다', () => {
  const p = panel(900, 630, 607)
  assert.equal(p.settle().isTall, true)
  assert.equal(p.settle({ screen: 1000 }).isTall, false)
  assert.equal(p.settle({ screen: 860 }).isTall, true)
  // 키보드: 화면 높이는 그대로, 판 최대 높이만 줄어든다
  assert.equal(p.settle({ screen: 900, short: 500, tall: 528 }).isTall, false)
  assert.equal(p.settle({ short: 630, tall: 607 }).isTall, true)
})
