// 3D 사무실 꾸미기: 물건을 놓은 뒤의 "다른 물건과 겹쳐요" 안내
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'
import * as T from 'three'

// 화면 쪽 부품(@/…)은 쓰지 않는 것만 비워 둔다
register('data:text/javascript,' + encodeURIComponent(`
export const resolve = (s, c, next) => s.startsWith('@/') ? { url: 'data:text/javascript,export const drawLoop = () => null, restNow = () => false, useOffice = null', shortCircuit: true }
  : next(s.startsWith('@shared/') ? new URL('../src/shared/' + s.slice(8) + '.ts', ${JSON.stringify(import.meta.url)}).href : /(^|\\/)models$/.test(s) ? s + '.js' : s, c)`))
register('./officeLoaderHooks.mjs', import.meta.url)
const { Office3dScene } = await import('../src/renderer/map/office3d/scene3d.ts')
const { checkSpot, rectOf } = await import('../src/renderer/map/office3d/build3d.ts')
const { planOffice } = await import('../src/renderer/map/office3d/plan3d.ts')
const { buildFloors } = await import('../src/shared/officeLevel.ts')

const plan = planOffice(1, buildFloors(1, [], [], []))
const PLACE = { kind: 'place', ref: ['tent'], rot: 0, isFlat: false, isYard: false, moving: null }

/** 그림 없이 놓기만 하는 장면. 안내(no)는 앱처럼 마지막에 들은 것이 남는다 */
function decorate(isTouch = false) {
  const items: { r: readonly [number, number, number, number]; isFlat: boolean }[] = []
  const seen = { no: null as string | null, placed: 0 }
  const s = Object.assign(Object.create(Office3dScene.prototype), {
    tool: null, ghost: new T.Group(), ghostKey: 'tent', hoverKey: '', placedAt: null, selected: null, center: { x: 0, z: 0 },
    mark: new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial()), handles: new T.Group(), scene: new T.Scene(), movables: () => [], drop: () => {},
    checkPlace(tool: typeof PLACE, x: number, z: number) {
      const r = rectOf(x, z, tool.rot, [1, 1])
      return { floor: 1, r, no: checkSpot(plan, 1, r, tool.isFlat, items) }
    },
    options: { isTouch, onTool: (e: { type: string; no?: string | null; x: number; z: number; rot: number }) => {
      if (e.type === 'hover') seen.no = e.no ?? null
      if (e.type !== 'place') return
      seen.placed++
      seen.no = null
      items.push({ r: rectOf(e.x, e.z, e.rot, [1, 1]), isFlat: false })
      s.refreshTool() // 놓은 물건이 담긴 새 그림
    } },
  })
  s.ghost.visible = false
  s.setTool(PLACE)
  return { s, seen, items }
}

test('마지막 하나를 놓고 손이 비면 겹친다는 안내가 남지 않는다', () => {
  const { s, seen } = decorate()
  s.showGhost([0, 2])
  s.placeAt([0, 2])
  s.setTool({ kind: 'pick' })
  assert.deepEqual(seen, { no: null, placed: 1 })
})

test('사는 사이 마우스가 옆 칸으로 가도 손이 비면 안내를 지운다', () => {
  const { s, seen, items } = decorate()
  s.showGhost([0.5, 2])
  items.push({ r: [-0.5, 1.5, 0.5, 2.5], isFlat: false })
  s.refreshTool()
  assert.equal(seen.no, 'hit')
  s.setTool({ kind: 'pick' })
  assert.equal(seen.no, null)
})

test('더 놓을 것이 있어도 방금 놓은 자리에 가만히 있으면 겹친다고 하지 않는다', () => {
  const { s, seen } = decorate()
  s.placeAt([0, 2])
  s.showGhost([0.02, 2.02]) // 손이 조금 떨려도 같은 칸
  assert.equal(seen.no, null)
  assert.equal(s.ghost.visible, false)
  s.showGhost([3, 2])
  assert.equal(seen.no, null)
  assert.equal(s.ghost.visible, true)
})

test('정말 겹치는 자리에서는 안내가 나오고 놓이지 않는다', () => {
  const { s, seen } = decorate()
  s.placeAt([0, 2])
  s.showGhost([0.5, 2]) // 반쯤 겹친 옆 칸
  assert.equal(seen.no, 'hit')
  s.placeAt([0.5, 2])
  assert.deepEqual(seen, { no: 'hit', placed: 1 })
  s.showGhost([3, 2])
  assert.equal(seen.no, null)
  s.showGhost([0, 2]) // 다른 곳에 갔다가 돌아오면 겹친 자리다
  assert.equal(seen.no, 'hit')
})

test('방금 놓은 자리를 다시 누르면 겹친다고 알린다', () => {
  const { s, seen } = decorate()
  s.placeAt([0, 2])
  s.placeAt([0, 2])
  assert.deepEqual(seen, { no: 'hit', placed: 1 })
  const touch = decorate(true)
  touch.s.showGhost([0, 2])
  touch.s.placeHere()
  assert.deepEqual(touch.seen, { no: null, placed: 1 })
  touch.s.placeHere()
  assert.deepEqual(touch.seen, { no: 'hit', placed: 1 })
})
