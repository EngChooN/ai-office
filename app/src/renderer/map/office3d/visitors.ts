// 3D 사무실의 손님 — 정문으로 들어와 별 많은 방을 둘러보고 한마디 남긴다. 선물을 든 손님을 누르면 선물을 주고 돌아간다.
// 견학단은 깃발 든 안내자를 따라 줄지어 다닌다. 보여 주기만 하고 직원·업무에는 손대지 않는다
import * as T from 'three'
import { countStars, roomKey, starsOf } from './build3d'
import { wantOf } from './catalog3d'
import type { Furnished } from './furniture'
import type { Gait, Models, Pose } from './models'
import type { Nav, Point } from './nav3d'
import { between, freeGeometry, oneOf, turnTo, WALK_SPEED } from './people3d'
import type { Floor3d, Plan3d } from './plan3d'
import type { Office3dDoc } from '@shared/office3d'

/** 화면이 글자를 붙일 손님. room = 지금 구경하며 한마디 하는 방 */
export interface Visitor3d {
  id: string
  hasGift: boolean
  room: string | null
}
interface Stand {
  room: string
  at: Point
  ry: number
}
interface Tail {
  g: T.Group
  walked: number
}
interface Guest {
  id: string
  g: T.Group
  gift: T.Object3D | null
  gait: Gait
  /** 앞으로 들를 곳. 비면 다시 정한다 */
  plan: Stand[]
  path: Point[]
  stand: Stand | null
  stay: number
  speed: number
  walked: number
  /** 견학단: 안내자 뒤를 따르는 손님들과 안내자가 지나온 길 */
  tail: Tail[]
  trail: Point[]
  isLeaving: boolean
}
interface Site {
  plan: Plan3d
  /** 1층 안을 볼 때만 있다. 밖에서는 정문 앞에 서 있다 */
  inside: { floor: Floor3d; nav: Nav; place: Furnished; doc: Office3dDoc } | null
}

const TOUR = 'tour'
const TOUR_SIZE = 5
const TAIL_GAP = 0.62
const TRAIL_STEP = 0.1
const SCALE = 1.1
const SMALL = 0.86
/** 다음 손님이 오기까지 (초): 선물 든 손님 / 선물이 끝난 뒤의 손님 */
const NEXT_GIFT = [7, 13] as const
const NEXT_WALK = [30, 60] as const
const LOOK_SECONDS = [4.5, 7] as const
const LOBBY_SECONDS = [10, 18] as const
const BEST_ROOMS = 4
const CARRY: Pose = { aLx: -0.62, aLz: 0.05, eLx: -1.05, eLz: 0.3, aRx: -0.62, aRz: -0.05, eRx: -1.05, eRz: -0.3 }
const FLAG: Pose = { aRx: -1.25, aRz: 0.1, eRx: -1.2 }
const GAIT: Gait = { a: 0.95, m: 0.9, l: 0, s: 0.03, v: 0.9 }
const LOOKS = [
  { style: 'bob', hair: '#6b5344', skin: '#f3cfb3', fit: 'cardigan', bot: 'wide', shoes: 'loafer', top: '#f2c1b0' },
  { style: 'twoblock', hair: '#3b3230', skin: '#eec3a0', fit: 'knit', bot: 'chino', shoes: 'sneaker', top: '#a9cbb8' },
  { style: 'wavy', hair: '#8a5a3c', skin: '#f6d7c0', fit: 'blouse', bot: 'pleats', shoes: 'dress', top: '#c9bdf0' },
  { style: 'sweep', hair: '#5b4a42', skin: '#e8b991', fit: 'blazer', bot: 'slacks', shoes: 'dress', top: '#b9c6d8' },
  { style: 'lowbun', hair: '#4a3a34', skin: '#f3cfb3', fit: 'hoodie', bot: 'black', shoes: 'sneaker', top: '#f6dc9a' },
] as const
const KID_TOPS = ['#f7b3c6', '#a9cbf5', '#fbe08a', '#b5dcc0', '#d9cff5']

export class Visitors {
  private site: Site | null = null
  private guests: Guest[] = []
  private gifts = 0
  private hasTour = false
  private nextIn = 0
  private made = 0
  /** 방금 선물을 준 손님 — 남은 수가 바뀔 때 돌아간다 */
  private thanked: string | null = null
  private told = ''

  constructor(
    private readonly K: Models,
    private readonly scene: T.Object3D,
    private readonly motion: { readonly isCalm: boolean },
    private readonly onChange: (list: Visitor3d[]) => void,
  ) {}

  /** 배치가 바뀌었다. null이면 위층이라 손님이 보이지 않는다 */
  setSite(site: Site | null) {
    const was = this.site
    this.site = site
    if (!site) return this.clear()
    const isMoved = !was || !was.inside !== !site.inside || was.plan.gate[0] !== site.plan.gate[0] || was.plan.gate[1] !== site.plan.gate[1]
    if (isMoved) this.clear()
    for (const a of this.guests) {
      a.plan = []
      a.path = []
      a.stand = null
      a.stay = 0
      if (a.isLeaving) this.sendHome(a)
    }
    this.fill()
  }

  set(gifts: number, hasTour: boolean) {
    this.gifts = gifts
    this.hasTour = hasTour
    const giver = this.guests.find((a) => a.id === this.thanked && !a.isLeaving)
    if (giver) this.sendHome(giver)
    const holding = this.guests.filter((a) => a.gift && !a.isLeaving)
    for (const a of holding.slice(0, Math.max(0, holding.length - gifts))) this.sendHome(a)
    this.thanked = null
    if (!hasTour) for (const a of this.guests) if (a.id === TOUR && !a.isLeaving) this.sendHome(a)
    this.fill()
  }
  thank(id: string | null) {
    this.thanked = id
  }

  objects(): T.Object3D[] {
    return this.guests.flatMap((a) => [a.g, ...a.tail.map((q) => q.g)])
  }
  /** 머리 위 자리 */
  headOf(id: string): T.Vector3 | null {
    return this.guests.find((a) => a.id === id)?.g.position ?? null
  }
  /** 누를 수 있는 손님들의 자리 (견학단은 id가 tour) */
  targets(): { id: string; at: T.Vector3 }[] {
    return this.guests.filter((a) => !a.isLeaving && (a.gift || a.id === TOUR)).flatMap((a) => [a.g, ...a.tail.map((q) => q.g)].map((g) => ({ id: a.id, at: g.position })))
  }

  step(t: number, dt: number) {
    if (!this.site) return
    if (!this.isStill() && (this.nextIn -= dt) <= 0) this.sendIn()
    for (const a of [...this.guests]) this.move(a, t, dt)
    this.tell()
  }
  clear() {
    for (const a of [...this.guests]) this.remove(a)
    this.nextIn = 0
    this.tell()
  }

  // ── 드나들기 ──

  /** 동작을 줄였거나 밖에서 볼 때는 정문 앞에 서 있기만 한다 */
  private isStill() {
    return this.motion.isCalm || !this.site?.inside
  }
  private fill() {
    if (!this.site || !this.isStill()) return
    while (this.guests.filter((a) => a.gift && !a.isLeaving).length < this.gifts) this.add('gift')
    if (this.hasTour && !this.guests.some((a) => a.id === TOUR)) this.add(TOUR)
    this.lineUp()
  }
  private sendIn() {
    const holding = this.guests.filter((a) => a.gift && !a.isLeaving).length
    if (this.hasTour && !this.guests.some((a) => a.id === TOUR)) this.add(TOUR)
    else if (holding < this.gifts) this.add('gift')
    else if (!this.gifts && !this.guests.some((a) => a.id !== TOUR)) this.add('walk')
    const [least, most] = this.gifts > holding ? NEXT_GIFT : NEXT_WALK
    this.nextIn = between(least, most)
  }
  private add(kind: 'gift' | 'walk' | typeof TOUR) {
    const { K } = this
    const n = this.made++
    const isTour = kind === TOUR
    const g = this.person({ ...LOOKS[n % LOOKS.length], ...(isTour ? { fit: 'blazer', top: '#5B9BEF' } : {}) }, SCALE)
    const a: Guest = { id: isTour ? TOUR : `${kind}${n}`, g, gift: null, gait: { ...GAIT, v: isTour ? 0.72 : between(0.82, 1) }, plan: [], path: [], stand: null, stay: 0, speed: 0, walked: 0, tail: [], trail: [], isLeaving: false }
    if (kind === 'gift') {
      a.gift = giftBox(K)
      g.add(a.gift)
    }
    if (isTour) {
      const flag = K.build.guideFlag()
      flag.position.set(0.17, 0.62, 0.2)
      g.add(flag)
      a.tail = Array.from({ length: TOUR_SIZE }, (_, i) => ({ g: this.person({ ...LOOKS[(i + 1) % LOOKS.length], fit: 'tee', bot: 'shorts', shoes: 'sneaker', hat: i % 2 ? 'cap' : undefined, hatC: '#fbe08a', top: KID_TOPS[i] }, SMALL), walked: 0 }))
    }
    const [x, z] = this.gate()
    for (const o of [g, ...a.tail.map((q) => q.g)]) o.position.set(x, 0, z)
    this.guests.push(a)
  }
  private person(look: Record<string, unknown>, scale: number) {
    const g = this.K.person({ ...look, big: 1, mood: 'grin' })
    g.scale.setScalar(scale)
    g.userData.live = 1
    this.scene.add(g)
    return g
  }
  private gate(): Point {
    return [this.site!.plan.gate[0], 13]
  }
  /** 정문 오른쪽에 나란히 선다. 견학단은 그 앞줄 */
  private lineUp() {
    const [gx, gz] = this.site!.plan.gate
    let n = 0
    for (const a of this.guests) {
      if (a.isLeaving) continue
      const isTour = a.id === TOUR
      const [x, z] = isTour ? [gx - 0.4, gz + 3] : [gx + 1.9 + (n % 3) * 0.85, gz + 1.1 + Math.floor(n++ / 3) * 0.9]
      a.g.position.set(x, 0, z)
      a.g.rotation.y = isTour ? Math.PI / 2 : 0
      a.tail.forEach((q, i) => {
        q.g.position.set(x + 0.85 + i * 0.6, 0, z)
        q.g.rotation.y = 0
      })
    }
  }
  private remove(a: Guest) {
    for (const g of [a.g, ...a.tail.map((q) => q.g)]) {
      g.removeFromParent()
      freeGeometry(g)
    }
    this.guests = this.guests.filter((x) => x !== a)
  }
  private sendHome(a: Guest) {
    a.isLeaving = true
    a.stand = null
    a.stay = 0
    a.plan = []
    if (a.gift) {
      a.gift.removeFromParent()
      freeGeometry(a.gift)
      a.gift = null
    }
    const path = this.isStill() ? null : this.site?.inside?.nav.route([a.g.position.x, a.g.position.z], this.gate())
    if (path) a.path = path
    else this.remove(a)
  }

  // ── 구경 ──

  /** 별 많은 방 몇 곳을 골라 돌고 로비에서 쉰다 */
  private pickPlan(a: Guest) {
    const { floor, place, doc, nav } = this.site!.inside!
    const from: Point = [a.g.position.x, a.g.position.z]
    const standsIn = (id: string): Stand[] => {
      const taken = this.guests.flatMap((q) => (q !== a && q.stand ? [q.stand.at.join()] : []))
      return (place.seats.get(id)?.others ?? []).filter((s) => s.kind === 'stand' && !taken.includes([s.x, s.z].join())).map((s) => ({ room: id, at: [s.x, s.z], ry: s.ry }))
    }
    const rooms = floor.rooms.filter((r) => r.kind !== 'meet' && r.kind !== 'boss' && r.kind !== 'lobby' && !r.site).map((r) => ({ id: r.id, n: countStars(starsOf(1, r, doc, wantOf)) + (doc.grades[roomKey(1, r)] ?? 0) })).sort((p, q) => q.n - p.n)
    const picked = rooms.slice(0, BEST_ROOMS).sort(() => Math.random() - 0.5).slice(0, 3)
    const lobby = floor.rooms.find((r) => r.kind === 'lobby')
    a.plan = [...picked.map((r) => r.id), ...(lobby ? [lobby.id] : [])].flatMap((id) => {
      const list = standsIn(id).filter((s) => nav.route(from, s.at))
      return list.length ? [oneOf(list)] : []
    })
  }
  private move(a: Guest, t: number, dt: number) {
    if (this.isStill()) {
      const wave = this.K.motionAt('wave', (t + a.walked) % 5)
      this.K.drive(a.g, dt, a.gift ? CARRY : a.id === TOUR ? FLAG : (wave ?? {}))
      for (const q of a.tail) this.K.drive(q.g, dt, {})
      return
    }
    const to = a.path[0]
    if (to) {
      if (this.walk(a, to, a.path.length === 1, dt)) a.path.shift()
    } else if (a.isLeaving) return this.remove(a)
    else if (a.stay > 0) {
      a.stay -= dt
      if (a.stand) turnTo(a.g, a.stand.ry, Math.min(1, dt * 6))
      const c = (t + a.g.position.x) % 6
      const look: Pose = c < 2 ? { hy: 0.42 } : c < 3.6 ? { hy: -0.38, hx: -0.12 } : { hx: 0.08 }
      this.K.drive(a.g, dt, { ...(a.gift ? CARRY : a.id === TOUR ? FLAG : c > 4 ? { aRx: -0.6, eRx: -1.7, eRz: -0.3 } : {}), ...look }, 8)
    } else this.goNext(a)
    this.follow(a, dt)
  }
  private goNext(a: Guest) {
    const { nav } = this.site!.inside!
    // 선물이 없는 손님은 한 바퀴 돌면 돌아간다
    if (!a.plan.length && a.stand && !a.gift && a.id !== TOUR) return this.sendHome(a)
    if (!a.plan.length) this.pickPlan(a)
    const next = a.plan.shift()
    const path = next && nav.route([a.g.position.x, a.g.position.z], next.at)
    a.stand = path ? next : null
    a.path = path ?? []
    const isLobby = !!next && this.site!.inside!.floor.rooms.find((r) => r.id === next.room)?.kind === 'lobby'
    const [least, most] = isLobby ? LOBBY_SECONDS : LOOK_SECONDS
    a.stay = between(least, most)
  }
  private walk(a: Guest, to: Point, isLast: boolean, dt: number): boolean {
    const { g, gait } = a
    const dx = to[0] - g.position.x
    const dz = to[1] - g.position.z
    const d = Math.hypot(dx, dz)
    const dir = Math.atan2(dx, dz)
    const top = WALK_SPEED * gait.v
    const aim = Math.min(top * Math.max(0.3, Math.cos(dir - g.rotation.y)), isLast ? 0.22 + d * 2.6 : top)
    a.speed += (aim - a.speed) * Math.min(1, dt * 7)
    const v = Math.min(d, a.speed * dt)
    if (d > 0.02) turnTo(g, dir, Math.min(1, dt * 11))
    if (d > 0) g.position.set(g.position.x + (dx / d) * v, 0, g.position.z + (dz / d) * v)
    a.walked = this.stride(a.walked, v, g)
    this.K.drive(g, dt, this.K.walkAt(a.walked, a.gift ? CARRY : a.id === TOUR ? FLAG : undefined, gait), 26)
    return v >= d
  }
  private stride = (walked: number, v: number, g: T.Group) => (walked + (v / (this.K.WALK_LEN * GAIT.a * g.scale.x)) * 8) % 8
  /** 안내자가 지나온 길을 간격을 두고 밟는다 */
  private follow(a: Guest, dt: number) {
    if (!a.tail.length) return
    const { x, z } = a.g.position
    const last = a.trail.at(-1)
    if (!last || Math.hypot(last[0] - x, last[1] - z) >= TRAIL_STEP) a.trail.push([x, z])
    const far = Math.ceil((TAIL_GAP * (TOUR_SIZE + 1)) / TRAIL_STEP)
    if (a.trail.length > far) a.trail.splice(0, a.trail.length - far)
    a.tail.forEach((q, i) => {
      const to = a.trail[Math.max(0, a.trail.length - 1 - Math.round(((i + 1) * TAIL_GAP) / TRAIL_STEP))]
      const p = q.g.position
      const [dx, dz] = [to[0] - p.x, to[1] - p.z]
      const d = Math.hypot(dx, dz)
      const v = Math.min(d, WALK_SPEED * 1.1 * dt)
      if (d > 0.03) {
        p.set(p.x + (dx / d) * v, 0, p.z + (dz / d) * v)
        turnTo(q.g, Math.atan2(dx, dz), Math.min(1, dt * 9))
        q.walked = this.stride(q.walked, v, q.g)
        this.K.drive(q.g, dt, this.K.walkAt(q.walked, undefined, GAIT), 26)
        return
      }
      if (a.stand) turnTo(q.g, a.stand.ry, Math.min(1, dt * 5))
      this.K.drive(q.g, dt, { hy: i % 2 ? 0.35 : -0.3, hx: -0.1 }, 7)
    })
  }

  /** 한마디 하는 손님이 바뀔 때만 화면에 알린다 */
  private tell() {
    const list = this.guests.filter((a) => !a.isLeaving).map((a): Visitor3d => ({ id: a.id, hasGift: !!a.gift, room: a.stand && !a.path.length && a.stay > 0 ? a.stand.room : null }))
    const key = JSON.stringify(list)
    if (key === this.told) return
    this.told = key
    this.onChange(list)
  }
}

function giftBox(K: Models): T.Object3D {
  const b = new K.Bits()
  b.add(K.geo.box(0.24, 0.18, 0.2, 0.02), '#ffffff', 0, 0, 0).add(K.geo.box(0.25, 0.185, 0.04, 0.005), '#ef8a9a', 0, 0, 0).add(K.geo.box(0.04, 0.185, 0.21, 0.005), '#ef8a9a', 0, 0, 0)
  for (const s of [-1, 1]) b.add(K.geo.tor(0.035, 0.012), '#ef8a9a', s * 0.035, 0.12, 0, { rz: s * 0.5 })
  const m = b.mesh()
  m.position.set(0, 0.62, 0.27)
  return m
}

const COLORS = ['#5B9BEF', '#fbe08a', '#f7b3c6', '#b5dcc0', '#ef9a86', '#d9cff5']
const PIECES = 140
/** 흩날리는 색종이. 다 떨어지면 스스로 사라진다 */
export class Confetti {
  readonly o: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private readonly list = Array.from({ length: PIECES }, () => ({ x: between(-6, 6), y: between(3.5, 9), z: between(-4, 4), v: between(1, 1.7), a: between(0, 6), w: between(2, 6) }))
  private t = 0
  private readonly d = new T.Object3D()

  constructor(at: Point) {
    this.o = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.08), new T.MeshBasicMaterial({ side: T.DoubleSide }), PIECES)
    this.o.position.set(at[0], 0, at[1])
    this.o.frustumCulled = false
    this.list.forEach((_, i) => this.o.setColorAt(i, new T.Color(COLORS[i % COLORS.length])))
    this.step(0)
  }
  /** 아직 날리고 있으면 true */
  step(dt: number): boolean {
    this.t += dt
    let isFlying = false
    this.list.forEach((p, i) => {
      const y = p.y - this.t * p.v
      isFlying ||= y > 0
      this.d.position.set(p.x + Math.sin(this.t * 1.6 + p.a) * 0.3, Math.max(0.02, y), p.z + Math.cos(this.t * 1.2 + p.a) * 0.25)
      this.d.rotation.set(this.t * p.w + p.a, p.a, this.t * p.w * 0.6)
      this.d.scale.setScalar(y > 0 ? 1 : 0.001)
      this.d.updateMatrix()
      this.o.setMatrixAt(i, this.d.matrix)
    })
    this.o.instanceMatrix.needsUpdate = true
    return isFlying
  }
  dispose() {
    this.o.removeFromParent()
    this.o.geometry.dispose()
    this.o.material.dispose()
    this.o.dispose()
  }
}
