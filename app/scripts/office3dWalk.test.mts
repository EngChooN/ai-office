import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
const { planOffice } = await import('../src/renderer/map/office3d/plan3d.ts')
const { makeNav } = await import('../src/renderer/map/office3d/nav3d.ts')
const { BODY, freeNear, newBody, rest, walkOn } = await import('../src/renderer/map/office3d/steer3d.ts')
const { officeOf } = await import('../src/shared/officeLevel.ts')
type P = readonly [number, number]

const floorsOf = (level: number) => Array.from({ length: officeOf(level).floors }, (_, i) => ({ floor: i + 1, teams: [0, 1].map((k) => ({ id: `t${i}-${k}`, kind: 'hired' as const, floor: i + 1 })), staff: [0, 1].flatMap((k) => [0, 1, 2, 3].map((m) => ({ id: `s${i}-${k}-${m}`, teamId: `t${i}-${k}` }))) }))
const officeAt = (level: number, solids: readonly (readonly [number, number, number])[] = []) => {
  const plan = planOffice(level, floorsOf(level))
  return { plan, floors: plan.floors.map((f) => ({ f, nav: makeNav(f, solids, f.floor === 1 ? [-2, -1, 0, 1].map((x) => `h${x},${plan.gate[1]}`) : []) })) }
}
const mid = (r: { r: readonly number[] }): P => [(r.r[0] + r.r[2]) / 2 + 0.1, (r.r[1] + r.r[3]) / 2 + 0.1]
const DT = 1 / 30

/** 모두 함께 걷게 하고, 가장 가까웠던 사람 사이와 벽까지의 거리를 돌려준다 */
function run(nav: ReturnType<typeof makeNav>, trips: { from: P; to: P }[], seconds = 90, still: P[] = []) {
  const list = trips.map(({ from, to }) => {
    const g = { position: { x: from[0], z: from[1] } }
    return { m: newBody(g), route: { path: nav.route(from, to)!, i: 0 }, isThere: false, facing: 0 }
  })
  const crowd = [...list.map((w) => w.m), ...still.map((p) => newBody({ position: { x: p[0], z: p[1] } }))]
  let near = Infinity
  let wall = Infinity
  for (let n = 0; n < seconds / DT; n++) {
    for (const w of list) {
      if (w.isThere) {
        rest(w.m)
        continue
      }
      const s = walkOn(w.m, w.route, 1.5, w.facing, DT, crowd, nav)
      w.facing = s.dir
      w.isThere = s.isThere
      wall = Math.min(wall, nav.wallGap([w.m.g.position.x, w.m.g.position.z]))
    }
    crowd.forEach((a, i) => crowd.slice(i + 1).forEach((b) => (near = Math.min(near, Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z)))))
  }
  return { near, wall, there: list.filter((w) => w.isThere).length }
}

test('모든 방 사이의 길은 벽에서 어깨만큼 떨어져 있다 (문 모서리 포함)', () => {
  for (const level of [1, 5, 13, 20])
    for (const { f, nav } of officeAt(level).floors)
      for (const a of f.rooms)
        for (const b of f.rooms) {
          if (a === b) continue
          const path = nav.route(mid(a), mid(b))
          assert.ok(path, `Lv.${level} ${a.id} → ${b.id}`)
          let [x, z] = mid(a)
          for (const [u, v] of path) {
            const n = Math.ceil(Math.hypot(u - x, v - z) / 0.05)
            for (let i = 1; i <= n; i++) assert.ok(nav.wallGap([x + ((u - x) * i) / n, z + ((v - z) * i) / n]) > 0.3, `Lv.${level} ${f.floor}층 ${a.id} → ${b.id}: 벽에 닿는다`)
            ;[x, z] = [u, v]
          }
        }
})

test('마주 오거나 문에서 엇갈려도 겹치지 않고 모두 도착한다', () => {
  const { floors } = officeAt(5)
  const { f, nav } = floors[0]
  const rooms = f.rooms.filter((r) => r.door)
  const [a, b] = [mid(rooms[0]), mid(rooms[1])]
  const face = run(nav, [{ from: a, to: b }, { from: b, to: a }])
  assert.equal(face.there, 2)
  assert.ok(face.near > BODY * 2 - 0.02, `가장 가까울 때 ${face.near}`)
  const trips = rooms.slice(0, 5).flatMap((r, i, all) => [-0.6, 0.6].map((d) => ({ from: [mid(r)[0] + d, mid(r)[1]] as P, to: [mid(all[(i + 1) % all.length])[0] + d, mid(all[(i + 1) % all.length])[1] + 0.7] as P })))
  const many = run(nav, trips)
  assert.equal(many.there, trips.length, '한 명도 갇히지 않는다')
  assert.ok(many.near > BODY * 2 - 0.02, `가장 가까울 때 ${many.near}`)
  assert.ok(many.wall > 0.3, `벽까지 ${many.wall}`)
})

test('길 한가운데 서 있는 사람은 돌아가고, 도착할 곳에 누가 있으면 그 옆에 선다', () => {
  const { f, nav } = officeAt(5).floors[0]
  const lobby = f.rooms.find((r) => r.kind === 'lobby')!
  const c = mid(lobby)
  const [from, to]: P[] = [[c[0] - 2.5, c[1]], [c[0] + 2.5, c[1]]]
  const past = run(nav, [{ from, to }], 20, [c])
  assert.equal(past.there, 1)
  assert.ok(past.near >= BODY * 2 - 0.02, `${past.near}`)
  const beside = run(nav, [{ from, to }], 20, [to])
  assert.equal(beside.there, 1)
  assert.ok(beside.near >= BODY * 2 - 0.02 && beside.near < 1, `${beside.near}`)
})

test('한곳에 여럿이 나타나도 따로 선다', () => {
  const { plan, floors } = officeAt(5)
  const { nav } = floors[0]
  const list: ReturnType<typeof newBody>[] = []
  for (let i = 0; i < 8; i++) {
    const [x, z] = freeNear([plan.gate[0], 13], list, nav)
    list.push(newBody({ position: { x, z } }))
  }
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z) >= BODY * 2 - 1e-9)))
})

// 3D가 뚝뚝 끊기던 까닭 (2027-01-02): 아래가 되돌아가면 느린 폰에서 0.1~1초씩 멈춘다
test('손님은 갈 자리 하나의 길만 찾고, 손에 든 물건은 사람과 따로 합친다', () => {
  const code = (name: string) => readFileSync(new URL(`../src/renderer/map/office3d/${name}`, import.meta.url), 'utf8')
  assert.ok(!/filter\(\(s\) => nav\.route/.test(code('visitors.ts')), '모든 자리의 길을 찾는다')
  assert.match(code('scene3d.ts'), /of: \(\) => this\.staffBodies\(\), without: \(\) => this\.heldThings\(\)/)
  assert.match(code('batch.ts'), /m\.boundingSphere = new T\.Sphere\(\)/)
  assert.ok(!/useState<(Say3d|Visitor3d)\[\]>/.test(code('Office3dView.tsx')), '말풍선이 사무실 화면 전체를 다시 그린다')
})
