import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { boundsOf, type Move, Movers, poseMove } from '../src/renderer/map/office3d/motion3d.ts'

const cube = (move?: Move) => {
  const o = new T.Mesh(new T.BoxGeometry(1, 1, 1))
  if (move) {
    o.userData.move = move
    o.position.set(...move.at)
  }
  return o
}

test('뿜어진 물방울은 올랐다 떨어지고, 한 바퀴 뒤 처음 자리로 돌아온다', () => {
  const move: Move = { k: 'shoot', at: [1, 2, 3], vel: [0, 2, 0], g: 4, life: 1 }
  const o = cube(move)
  poseMove(o, move, 0.5)
  assert.ok(o.position.y > 2)
  poseMove(o, move, 0.999)
  assert.ok(o.position.y < 2.01)
  poseMove(o, move, 1)
  assert.deepEqual(o.position.toArray(), [1, 2, 3])
  assert.ok(o.scale.x > 0)
})

test('덧붙인 효과는 물건 크기에 들어가지 않는다', () => {
  const g = new T.Group()
  g.add(cube(), cube({ k: 'shoot', at: [9, 9, 9], vel: [0, 1, 0], life: 1, fx: 1 }))
  assert.deepEqual(boundsOf(g).max.toArray(), [0.5, 0.5, 0.5])
})

test('동작 줄이기에서는 멈춰 있고 깜빡이는 불은 켜 둔다', () => {
  const g = new T.Group()
  const spin = cube({ k: 'spin', a: 'y', v: 1, at: [0, 0, 0] })
  const lamp = cube({ k: 'blink', v: 1, on: 0.5, ph: 0.9, at: [0, 0, 0] })
  g.add(spin, lamp)
  const movers = new Movers()
  movers.gather([g])
  movers.step(1, true)
  assert.equal(spin.rotation.y, 0)
  assert.equal(lamp.visible, true)
  movers.step(1, false)
  assert.notEqual(spin.rotation.y, 0)
})

test('누른 물건은 튀었다가 원래 크기로 돌아오고, 부품이 잠깐 빨라진다', () => {
  const g = new T.Group()
  const spin = cube({ k: 'spin', a: 'y', v: 0.1, at: [0, 0, 0] })
  g.add(spin)
  const movers = new Movers()
  movers.gather([g])
  movers.step(0.1, false)
  const usual = spin.rotation.y
  movers.poke(g)
  movers.step(0.1, false)
  assert.notEqual(g.scale.y, 1)
  assert.ok(spin.rotation.y - usual > usual * 2)
  for (let i = 0; i < 10; i++) movers.step(0.1, false)
  assert.equal(g.scale.y, 1)
})
