import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { modelRefOf } from '../src/renderer/map/office3d/catalog3d.ts'
import { TOYS, toySpots } from '../src/renderer/map/office3d/toys3d.ts'
import { SHOP_ITEMS } from '../src/shared/economy.ts'
import { EXTRAS_3D } from '../src/shared/office3d.ts'
import { DICT } from '../src/shared/i18n/dict/index.ts'
import { TOY_LINES } from '../src/shared/office3dTalk.ts'

const K = { motionAt: () => ({}), walkAt: () => ({}) }

test('놀이 기구는 모두 살 수 있고, 쓰는 직원의 말이 있다', () => {
  const models = new Set([...SHOP_ITEMS.map((i) => i.id), ...EXTRAS_3D.map((e) => e.id)].map((id) => modelRefOf(id)?.[0]))
  for (const model of Object.keys(TOYS)) {
    assert.ok(models.has(model), `${model}은 파는 곳이 없다`)
    for (let n = 0; n < TOY_LINES; n++) assert.ok(`d3.talk.toy.${model}.${n}` in DICT, `${model} 문구 ${n}`)
  }
})

test('직원이 쓴다고 소개한 가구는 실제로 쓴다', () => {
  for (const id of ['pool-table', 'piano', 'foosball', 'dartboard', 'punching-bag', 'yoga-mat', 'climbing-wall', 'vr-booth', 'massage-chair', 'lv-pingpong']) assert.ok(TOYS[modelRefOf(id)![0]], id)
})

test('노는 자세와 공의 자리는 언제나 숫자이고, 바닥 밑으로 꺼지지 않는다', () => {
  for (const [model, toy] of Object.entries(TOYS)) {
    assert.ok(toy.seconds[0] >= 10 && toy.seconds[1] <= 40, model)
    for (let n = 1; n <= toy.spots.length; n++)
      for (let t = 0; t < 40; t += 0.07) {
        for (let i = 0; i < n; i++) {
          const { pose, hop = 0 } = toy.play(t, { K, i, n, beat: t + 3 })
          for (const v of [...Object.values(pose), hop]) assert.ok(Number.isFinite(v), `${model} ${t}`)
          assert.ok(hop >= 0 && hop < 1, model)
        }
        const at = toy.move?.(t + 3, toy.spots.map((_, i) => (i < n ? t : -1)))
        if (at) assert.ok(at.every(Number.isFinite) && at[1] > 0, `${model} 공 ${t}`)
      }
    if (toy.fx) assert.equal(toy.move?.(5, toy.spots.map(() => -1)), null, `${model}: 아무도 없으면 공이 안 보인다`)
  }
})

test('돌려 놓은 기구의 자리도 함께 돈다', () => {
  const [a] = toySpots(TOYS.piano, { x: 5, z: 2, ry: 0 })
  assert.ok(Math.abs(a.x - 5) < 1e-9 && Math.abs(a.z - 2.68) < 1e-9)
  const [b] = toySpots(TOYS.piano, { x: 5, z: 2, ry: Math.PI / 2 })
  assert.ok(Math.abs(b.x - 5.68) < 1e-9 && Math.abs(b.z - 2) < 1e-9)
  assert.ok(Math.abs(Math.sin(b.ry) + 1) < 1e-9, '피아노를 바라본다')
  const [c] = toySpots(TOYS.piano, { x: 0, z: 0, ry: 0 }, [0, 0.2])
  assert.ok(Math.abs(c.z - 0.48) < 1e-9)
})

const code = (name: string) => readFileSync(new URL(`../src/renderer/map/office3d/${name}`, import.meta.url), 'utf8')

test('누가 쓰는 기구 자리에는 보내지 않고, 방이 꽉 차도 마지막 의자에 겹쳐 앉히지 않는다', () => {
  const people = code('people3d.ts')
  assert.match(people, /if \(!spot \|\| this\.isToyTaken\(on, i\)/)
  assert.ok(!people.includes('Math.max(0, seats.length - 1)'))
})

test('안마의자에서는 다리를 뻗는다 (굽히면 의자 속에 묻힌다)', () => {
  const { pose } = TOYS.massage.play(3, { K, i: 0, n: 1, beat: 3 })
  assert.ok(pose.kL! < 0.8 && pose.kR! < 0.8 && TOYS.massage.spots[0].y! >= 0.18)
})
