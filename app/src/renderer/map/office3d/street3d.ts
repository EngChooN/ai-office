// 동네를 다니는 사람과 차 — 보도와 공원길을 걷고, 교차로에서는 신호를 지킨다. 회사 일과는 상관없는 풍경이다
import * as T from 'three'
import type { Gait, Models } from './models'
import type { Point } from './nav3d'
import { between, freeGeometry, turnTo, WALK_SPEED } from './people3d'

const HP = Math.PI / 2
/** 교차로 (town3d의 길과 같은 자리) */
const CROSS = { x: 41, z: 18 } as const
const WALK_N = 14.6
const WALK_S = 21.4
/** 신호 한 바퀴: 큰길 → 모두 멈춤 → 동쪽 길 → 모두 멈춤 (초) */
const SIGNAL = [11, 2.4, 7, 2.4] as const
const STOP_AT = 4.9
const CAR_SPEED = 4.2
const CAR_GAP = 1.5
const SCALE = 1.1
const GAIT: Gait = { a: 0.95, m: 0.9, l: 0, s: 0.03, v: 0.9 }
const LOOKS = [
  { style: 'bob', hair: '#6b5344', skin: '#f3cfb3', fit: 'cardigan', bot: 'wide', shoes: 'loafer', top: '#f2c1b0' },
  { style: 'twoblock', hair: '#3b3230', skin: '#eec3a0', fit: 'hoodie', bot: 'chino', shoes: 'sneaker', top: '#a9cbb8' },
  { style: 'wavy', hair: '#8a5a3c', skin: '#f6d7c0', fit: 'blouse', bot: 'pleats', shoes: 'dress', top: '#c9bdf0' },
  { style: 'sweep', hair: '#5b4a42', skin: '#e8b991', fit: 'knit', bot: 'slacks', shoes: 'sneaker', top: '#b9c6d8' },
  { style: 'lowbun', hair: '#4a3a34', skin: '#f3cfb3', fit: 'tee', bot: 'black', shoes: 'sneaker', top: '#f6dc9a' },
] as const

interface Walker {
  g: T.Group
  path: Point[]
  /** 다음에 갈 점과 방향 */
  i: number
  dir: 1 | -1
  walked: number
  stay: number
  gait: Gait
  dog: T.Object3D | null
}
interface Car {
  o: T.Object3D
  /** 가는 방향: 큰길(x) 또는 동쪽 길(z) */
  axis: 'x' | 'z'
  dir: 1 | -1
  half: number
  v: number
}
/** 단계마다 다니는 사람과 차의 수 (가벼운 화면은 사람만 절반) */
const WALKERS = [8, 11, 14, 18, 22] as const
const CARS = [5, 6, 8, 10, 11] as const
/** 프로젝트 건물을 찾아오는 사람은 여기까지 */
const GUESTS_MAX = 9
export interface StreetPlan {
  westEnd: number
  /** 느린 기기: 절반만 */
  isLight: boolean
  parkZ: number
  /** 동네 단계 0~4: 클수록 사람과 차가 많다 */
  stage: number
  /** 집 앞 골목 */
  lanes: Point[][]
}

export class StreetLife {
  private readonly walkers: Walker[] = []
  private guests: Walker[] = []
  private readonly cars: Car[] = []
  /** 켜진 불: [큰길 초록, 큰길 빨강] … */
  private readonly lights: { o: T.Object3D; axis: 'x' | 'z'; isGo: boolean }[] = []
  private clock = 0

  constructor(
    private readonly K: Models,
    private readonly group: T.Group,
    private readonly plan: StreetPlan,
  ) {
    const W = plan.westEnd
    const paths: Point[][] = [
      [[W, WALK_N], [36, WALK_N]],
      [[30, WALK_S], [W + 4, WALK_S]],
      [[14, WALK_N], [37.4, WALK_N], [37.4, WALK_S], [6, WALK_S]],
      [[-34, plan.parkZ], [-5, plan.parkZ]],
      [[33, plan.parkZ + 0.2], [4, plan.parkZ + 0.2]],
      ...plan.lanes,
      [[-13.5, WALK_S], [-13.5, plan.parkZ], [-34, plan.parkZ - 0.3]],
      [[8, WALK_N + 0.4], [W + 10, WALK_N + 0.4]],
      [[-10, WALK_S + 0.3], [34, WALK_S + 0.3]],
      [[17.4, plan.parkZ], [17.4, WALK_S], [35, WALK_S - 0.3]],
    ]
    // 사람이 길보다 많으면 같은 길을 반대쪽에서 한 번 더 걷는다
    const crowd = Array.from({ length: WALKERS[plan.stage] }, (_, i) => (i < paths.length ? paths[i] : [...paths[i % paths.length]].reverse()))
    this.walkers.push(...crowd.filter((_, i) => !plan.isLight || i % 2 === 0).map((path, i) => this.addWalker(path, i, i % 4 === 3)))
    const LINE = [['#ef9d90', 'x', 1, -14], ['#8fb9e6', 'x', -1, 9], ['#ffe08a', 'x', 1, 20], ['bus', 'x', -1, 30], ['#a9d3b4', 'x', -1, -20], ['#ffffff', 'z', 1, -30], ['#c9bdf0', 'z', -1, 40], ['#f6c79a', 'z', -1, 4], ['#b9c6d8', 'x', 1, -36], ['#f2c94c', 'z', 1, 30], ['#f7a8b8', 'x', -1, -40]] as const
    for (const [color, axis, dir, at] of LINE.slice(0, CARS[plan.stage])) {
      const isBus = color === 'bus'
      const o = isBus ? K.build.bus() : K.build.car(color)
      // 오른쪽 차로로 다닌다
      if (axis === 'x') o.position.set(at, 0, CROSS.z + dir * 1.2)
      else o.position.set(CROSS.x - dir * 1.2, 0, at)
      o.rotation.y = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? -HP : HP
      group.add(o)
      this.cars.push({ o, axis, dir, half: isBus ? 2.2 : 1.15, v: CAR_SPEED })
    }
    this.addLights(group)
    this.showLights()
  }

  private addWalker(path: Point[], i: number, hasDog: boolean): Walker {
    const { K, group } = this
    const g = K.person({ ...LOOKS[i % LOOKS.length], big: 1, mood: 'smile', bag: i % 3 === 1 ? '#c9a27e' : undefined })
    g.scale.setScalar(SCALE)
    g.userData.live = 1
    group.add(g)
    const dog = hasDog ? dogOf(K) : null
    if (dog) group.add(dog)
    // 길 중간에서 시작해 처음부터 거리에 사람이 있다
    const [a, b] = path
    const q = Math.random()
    g.position.set(a[0] + (b[0] - a[0]) * q, 0, a[1] + (b[1] - a[1]) * q)
    dog?.position.set(g.position.x, 0, g.position.z + 0.5)
    return { g, path, i: 1, dir: 1, walked: 0, stay: 0, gait: { ...GAIT, v: between(0.7, 1) }, dog }
  }
  /** 프로젝트 건물을 찾아오는 사람. 길이 바뀌면 새로 세운다 */
  setGuests(paths: Point[][]) {
    const list = paths.filter((_, i) => !this.plan.isLight || i % 2 === 0).slice(0, GUESTS_MAX)
    for (const w of this.guests) {
      this.walkers.splice(this.walkers.indexOf(w), 1)
      w.g.removeFromParent()
      freeGeometry(w.g)
    }
    this.guests = list.map((path, i) => this.addWalker(path, i + 2, false))
    this.walkers.push(...this.guests)
  }

  objects(): T.Object3D[] {
    return [...this.walkers.flatMap((w) => (w.dog ? [w.g, w.dog] : [w.g])), ...this.cars.map((c) => c.o), ...this.lights.map((l) => l.o)]
  }
  dispose() {
    for (const w of this.walkers) freeGeometry(w.g)
  }

  step(dt: number, isCalm: boolean) {
    if (isCalm) return
    this.clock += dt
    this.showLights()
    for (const c of this.cars) this.drive(c, dt)
    for (const w of this.walkers) this.walk(w, dt)
  }

  // ── 신호 ──

  private phase() {
    let t = this.clock % SIGNAL.reduce((a, b) => a + b, 0)
    return SIGNAL.findIndex((s) => (t -= s) < 0)
  }
  private canGo = (axis: 'x' | 'z') => this.phase() === (axis === 'x' ? 0 : 2)
  private showLights() {
    for (const l of this.lights) l.o.visible = this.canGo(l.axis) === l.isGo
  }
  private addLights(group: T.Group) {
    const { K } = this
    const pole = new K.Bits()
    for (const [sx, sz, axis] of [[-1, 1, 'x'], [1, -1, 'x'], [-1, -1, 'z'], [1, 1, 'z']] as const) {
      const [x, z] = [CROSS.x + sx * 3, CROSS.z + sz * 3]
      const ry = axis === 'x' ? (sx < 0 ? -HP : HP) : sz < 0 ? Math.PI : 0
      const f: Point = [Math.sin(ry) * 0.1, Math.cos(ry) * 0.1]
      K.exact(() => {
        pole.add(new T.CylinderGeometry(0.045, 0.06, 2.5, 8), '#c3ccd8', x, 1.25, z).add(new T.BoxGeometry(0.26, 0.62, 0.16), '#8b97a8', x, 2.5, z, { ry })
      })()
      for (const isGo of [true, false]) {
        const b = new K.Bits()
        K.exact(() => void b.add(new T.SphereGeometry(0.085, 10, 8), isGo ? '#3fbf74' : '#ea5b4c', 0, 0, 0))()
        const o = b.mesh()
        o.position.set(x + f[0], isGo ? 2.36 : 2.64, z + f[1])
        group.add(o)
        this.lights.push({ o, axis, isGo })
      }
    }
    group.add(pole.mesh())
  }

  // ── 차 ──

  private drive(c: Car, dt: number) {
    const at = (q: Car) => (q.axis === 'x' ? q.o.position.x - CROSS.x : q.o.position.z - CROSS.z) * q.dir
    const s = at(c)
    let room = Infinity
    // 정지선을 아직 넘지 않았으면 신호를 본다
    const toLine = -STOP_AT - c.half - s
    if (toLine > -0.2 && !this.canGo(c.axis)) room = Math.max(0, toLine)
    for (const q of this.cars) {
      if (q === c || q.axis !== c.axis || q.dir !== c.dir) continue
      const gap = at(q) - s
      if (gap > 0) room = Math.min(room, Math.max(0, gap - q.half - c.half - CAR_GAP))
    }
    const want = Math.min(CAR_SPEED, room * 1.4)
    c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 6 : 1.6))
    if (room < 0.05) c.v = 0
    const p = c.o.position
    p[c.axis] += c.dir * Math.min(c.v * dt, room)
    const [from, to] = c.axis === 'x' ? [-62, 74] : [-64, 66]
    if (c.dir > 0 ? p[c.axis] > to : p[c.axis] < from) {
      // 들어오는 자리에 다른 차가 있으면 잠깐 기다린다
      const start = c.dir > 0 ? from : to
      const isFree = this.cars.every((q) => q === c || q.axis !== c.axis || q.dir !== c.dir || Math.abs(q.o.position[c.axis] - start) > 7)
      if (isFree) p[c.axis] = start
    }
  }

  // ── 사람 ──

  private walk(w: Walker, dt: number) {
    const { g, gait } = w
    if (w.stay > 0) {
      w.stay -= dt
      this.K.drive(g, dt, { hy: Math.sin(w.stay) * 0.3 }, 6)
      return
    }
    const to = w.path[w.i]
    const p = g.position
    const [dx, dz] = [to[0] - p.x, to[1] - p.z]
    const d = Math.hypot(dx, dz)
    // 건널목은 큰길 차가 멈췄을 때만 건넌다
    const isCrossing = Math.abs(dz) > 5 && Math.abs(p.x - 37.4) < 0.3 && (Math.abs(p.z - WALK_N) < 0.3 || Math.abs(p.z - WALK_S) < 0.3)
    if (isCrossing && !(this.canGo('z') && this.isEarly())) {
      turnTo(g, Math.atan2(dx, dz), Math.min(1, dt * 8))
      this.K.drive(g, dt, {}, 8)
      return
    }
    const v = Math.min(d, WALK_SPEED * gait.v * (Math.abs(p.z - CROSS.z) < 3 ? 1.35 : 1) * dt)
    if (d > 0.02) {
      turnTo(g, Math.atan2(dx, dz), Math.min(1, dt * 9))
      p.set(p.x + (dx / d) * v, 0, p.z + (dz / d) * v)
    }
    w.walked = (w.walked + (v / (this.K.WALK_LEN * GAIT.a * SCALE)) * 8) % 8
    this.K.drive(g, dt, this.K.walkAt(w.walked, undefined, gait), 26)
    if (w.dog) this.follow(w.dog, g, dt)
    if (v < d) return
    if (w.i + w.dir < 0 || w.i + w.dir >= w.path.length) {
      w.dir = w.dir > 0 ? -1 : 1
      w.stay = between(2, 7)
    }
    w.i += w.dir
  }
  /** 다 건널 시간이 남았는지 */
  private isEarly() {
    const t = this.clock % SIGNAL.reduce((a, b) => a + b, 0)
    return t < SIGNAL[0] + SIGNAL[1] + 2.5
  }
  private follow(dog: T.Object3D, g: T.Group, dt: number) {
    const side = g.rotation.y
    const to = [g.position.x + Math.sin(side) * 0.55 + Math.cos(side) * 0.42, g.position.z + Math.cos(side) * 0.55 - Math.sin(side) * 0.42]
    const k = Math.min(1, dt * 4)
    dog.position.set(dog.position.x + (to[0] - dog.position.x) * k, Math.abs(Math.sin(this.clock * 9)) * 0.035, dog.position.z + (to[1] - dog.position.z) * k)
    turnTo(dog, side, k)
  }
}

function dogOf(K: Models): T.Object3D {
  const b = new K.Bits()
  K.exact(() => {
    const C = '#e9c79a'
    b.add(K.geo.cap(0.1, 0.24), C, 0, 0.25, 0, { rx: HP }).add(K.geo.sph(12, 9), C, 0, 0.4, 0.23, { s: 0.115 }).add(K.geo.sph(10, 7), '#fbf2e4', 0, 0.37, 0.32, { s: [0.055, 0.045, 0.06] }).add(K.geo.sph(6, 5), '#4a3f3a', 0, 0.39, 0.375, { s: 0.02 })
    for (const s of [-1, 1]) {
      b.add(K.geo.sph(8, 6), '#cfa271', s * 0.095, 0.43, 0.2, { s: [0.03, 0.075, 0.05] }).add(K.geo.sph(6, 5), '#33302f', s * 0.045, 0.43, 0.325, { s: 0.016 })
      for (const z of [-0.12, 0.13]) b.add(K.geo.cyl(0.03, 0.028, 0.2, 8), C, s * 0.06, 0.1, z)
    }
    b.add(K.geo.cap(0.025, 0.12), C, 0, 0.36, -0.24, { rx: -0.6 }).add(K.geo.tor(0.085, 0.014), '#5B9BEF', 0, 0.33, 0.16, { rx: 0.5 })
  })()
  const o = b.mesh()
  o.userData.live = 1
  return o
}
