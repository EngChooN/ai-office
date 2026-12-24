import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { STREET_CAR_COLORS, STREET_WALKERS, WALK_FRAMES, carFile, walkerFile } from '../src/renderer/map/iso/streetMovers.ts'

const dir = new URL('../src/renderer/map/iso/street/', import.meta.url)
const files = new Set(readdirSync(dir))

test('차 5색 × 앞뒤, 행인 6명 × 2방향 × (정지+걷기 4장) 그림이 다 있다', () => {
  for (const color of STREET_CAR_COLORS) for (const side of ['front', 'rear'] as const) assert.ok(files.has(carFile(color, side)), carFile(color, side))
  assert.equal(STREET_WALKERS.length, 6)
  for (let n = 0; n < STREET_WALKERS.length; n++)
    for (const face of ['se', 'ne'] as const)
      for (const pose of ['stand', ...Array.from({ length: WALK_FRAMES }, (_, i) => i)] as const) assert.ok(files.has(walkerFile(n, face, pose)), walkerFile(n, face, pose))
})

test('기준점이 그림 안에 있다 (png 크기 = manifest 크기)', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8')) as Record<string, Record<string, { size: [number, number]; anchor: [number, number] }>>
  const size = (f: string) => {
    const b = readFileSync(new URL(f, dir))
    return [b.readUInt32BE(16), b.readUInt32BE(20)]
  }
  for (const [f, e] of Object.entries(manifest.cars)) {
    assert.deepEqual(size(f), e.size, f)
    assert.ok(e.anchor[0] < e.size[0] && e.anchor[1] < e.size[1], f)
  }
  for (const [name, e] of Object.entries(manifest.walkers)) {
    assert.deepEqual(size(`${name}-se-stand.png`), e.size, name)
    assert.ok(e.anchor[0] < e.size[0] && e.anchor[1] < e.size[1], name)
  }
})
