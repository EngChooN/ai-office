import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { energyOf, TEMPERS, temperText } from '../src/shared/temper.ts'

test('성격은 직원마다 늘 같고, 사람이 많으면 여덟 가지가 고루 나온다', () => {
  assert.equal(temperText('a1'), temperText('a1'))
  const seen = new Map<string, number>()
  for (let i = 0; i < 800; i++) {
    const k = temperText(`staff-${i}`)
    seen.set(k, (seen.get(k) ?? 0) + 1)
    assert.ok(energyOf(`staff-${i}`) > 0 && energyOf(`staff-${i}`) <= 1)
  }
  assert.equal(seen.size, TEMPERS.length)
  for (const n of seen.values()) assert.ok(n > 50, `한쪽으로 몰린다: ${n}`)
})

test('발표와 총평에 성격이 들어가고, 업무 지침의 말투가 먼저다', () => {
  const s = readFileSync(new URL('../src/main/office.ts', import.meta.url), 'utf8')
  assert.match(s, /temperText\(s\.id\)[^\n]*그 말투가 먼저/)
  assert.match(s, /temperText\(lead\.id\)[^\n]*그 말투가 먼저/)
})
