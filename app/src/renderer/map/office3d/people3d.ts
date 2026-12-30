// 3D 사무실의 직원 움직임 — 실제 상태가 자리를 정하고(state3d), 상태가 바뀌면 걸어서 옮긴다.
// 몸짓은 앱 도트 직원과 같은 동작(손 들기·머리 긁기·커피·책)을 쓰고, 쉬지 않고 흔들지 않는다: 자세를 잡고, 멈추고, 불규칙하게 다음으로 간다
import * as T from 'three'
import { type Furnished, type Seat, type Stop3d } from './furniture'
import type { PersonLook } from './look3d'
import type { Gait, Models, Pose } from './models'
import type { Nav, Point } from './nav3d'
import type { Act3d, Mark3d } from './state3d'

export interface Person3d {
  id: string
  look: PersonLook
  /** 팀 색 — 옷 색을 고르지 않은 직원의 상의 */
  color: string
  act: Act3d
  mark: Mark3d
  /** 지금 있어야 할 방 (roomFor 결과) */
  roomId: string
  /** 제 방과 그 안의 자리 순서 */
  homeId: string
  seat: number
}

interface Trip {
  path: Point[]
  i: number
  /** 도착해서 머무는 초 */
  stay: number
  t: number
  ry?: number
  act?: Stop3d['act']
  end?: () => void
}
interface Actor {
  p: Person3d
  g: T.Group
  lookKey: string
  gait: Gait
  /** 차지한 자리 이름 — 같으면 움직이지 않는다 */
  spotKey: string
  spot: Seat
  isSeated: boolean
  trip: Trip | null
  isLeaving: boolean
  speed: number
  phase: number
  walked: number
  desk: { k: DeskAct; t: number; d: number; n: number; q: number; side: number } | null
  hands: { t: number; pose: Pose; hy: number }
  blinkAt: number
  shutUntil: number
}

export const WALK_SPEED = 1.5
/** 탁구공이 한 번 건너가는 초 */
const PONG_SECONDS = 0.62
const SCALE = 1.1
/** 한 번에 자리를 뜨는 직원 수 */
const MAX_OUTINGS = 3
export const between = (a: number, b: number) => a + Math.random() * (b - a)
export const oneOf = <V>(list: readonly V[]): V => list[Math.floor(Math.random() * list.length)]
/** 이름마다 늘 같은 0~1 값 */
const hashOf = (id: string, n: number) => {
  let h = 2166136261 ^ n
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 1000) / 1000
}
/** 사람마다 다른 걸음 */
const gaitOf = (id: string): Gait => ({ a: 0.84 + hashOf(id, 1) * 0.3, m: 0.6 + hashOf(id, 2) * 0.8, l: hashOf(id, 3) * 0.07 - 0.02, s: hashOf(id, 4) * 0.05, v: 0.88 + hashOf(id, 5) * 0.26 })

/** 한 방에서 서서 쉬는 직원 수 */
const STAND_MAX = 2
const TYPE: Pose = { aLx: -0.72, aLz: 0.1, eLx: -0.72, eLz: 0.16, aRx: -0.72, aRz: -0.1, eRx: -0.72, eRz: -0.16, tx: 0.1, hx: 0.1 }
const PAPER: Pose = { aLx: -0.42, aLz: 0.02, eLx: -1.15, eLz: 0.42, aRx: -0.42, aRz: -0.02, eRx: -1.15, eRz: -0.42 }
const MUG: Pose = { aRx: -0.4, aRz: 0.05, eRx: -1.45, eRz: -0.1 }
const GESTURES: Pose[] = [
  {},
  { aRx: -0.5, aRz: 0.3, eRx: -1.25, eRz: 0.35 },
  { aLx: -0.5, aLz: -0.25, eLx: -1.2, eLz: -0.3, aRx: -0.5, aRz: 0.25, eRx: -1.2, eRz: 0.3 },
  { aLx: -0.45, aLz: -0.2, eLx: -1.3, eLz: -0.2 },
]
/** 오락에서 이겼을 때 */
const K_CHEER: Pose = { aLx: 0, aLz: -2.5, eLx: 0, eLz: -0.2, aRx: 0, aRz: 2.5, eRx: 0, eRz: 0.2, hx: -0.18 }
type DeskAct = 'type' | 'read' | 'think' | 'mouse' | 'look' | 'stretch'
/** [동작, 자주 하는 정도, 가장 짧게, 가장 길게] */
const DESK_ACTS: readonly (readonly [DeskAct, number, number, number])[] = [
  ['type', 5, 2.4, 6],
  ['read', 3, 1.6, 3.4],
  ['think', 1.3, 1.8, 3.2],
  ['mouse', 1.6, 1.4, 3],
  ['look', 0.8, 0.7, 1.3],
  ['stretch', 0.3, 1.5, 1.9],
]

export const turnTo = (o: T.Object3D, a: number, k: number) => {
  const d = a - o.rotation.y
  o.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k
}
export const freeGeometry = (g: T.Object3D) => g.traverse((o) => (o as T.Mesh).isMesh && (o as T.Mesh).geometry.dispose())

export class People {
  readonly group = new T.Group()
  private readonly actors = new Map<string, Actor>()
  private nextOuting = 2
  private talkerId: string | null = null
  private talkLeft = 0
  private serveLeft = 4
  private cheerLeft = 0

  constructor(
    private readonly K: Models,
    private readonly place: Furnished,
    private readonly nav: Nav,
    /** 드나드는 곳: 1층은 정문 밖, 위층은 계단·엘리베이터 앞 */
    private readonly gate: Point,
    private readonly motion: { readonly isCalm: boolean },
  ) {}

  /** 지금 층의 직원 목록. isFirst면 걷지 않고 바로 자리에 둔다 */
  sync(list: readonly Person3d[], isFirst: boolean) {
    const now = new Set(list.map((p) => p.id))
    for (const a of this.actors.values()) if (!now.has(a.p.id) && !a.isLeaving) this.leave(a)
    const taken = new Map<string, Set<number>>()
    // 이미 앉은 자리를 먼저 지켜 준 다음 새 자리를 나눈다
    for (const p of list) {
      const a = this.actors.get(p.id)
      const [room, i] = a && !a.isLeaving ? splitKey(a.spotKey) : ['', -1]
      if (a && a.p.act === p.act && a.p.roomId === p.roomId && i >= 0) setOf(taken, room).add(i)
    }
    for (const p of list) {
      const old = this.actors.get(p.id)
      const keeps = old && !old.isLeaving && old.p.act === p.act && old.p.roomId === p.roomId && old.p.homeId === p.homeId && old.p.seat === p.seat
      const { key, spot } = keeps ? { key: old.spotKey, spot: old.spot } : this.seatFor(p, taken)
      if (!old || old.isLeaving) {
        if (old) this.remove(old)
        const a = this.spawn(p, key, spot)
        if (isFirst || this.motion.isCalm) this.settle(a)
        else {
          a.g.position.set(this.gate[0], 0, this.gate[1])
          this.walkToSpot(a)
        }
        continue
      }
      const isMoved = old.spotKey !== key
      old.p = p
      this.refreshLook(old)
      if (!isMoved) continue
      old.spotKey = key
      this.standUp(old)
      old.spot = spot
      if (this.motion.isCalm) this.settle(old)
      else this.walkToSpot(old)
    }
  }

  objects(): T.Object3D[] {
    return [...this.actors.values()].map((a) => a.g)
  }
  ids(): string[] {
    return [...this.actors.values()].filter((a) => !a.isLeaving).map((a) => a.p.id)
  }
  objectOf(id: string): T.Group | null {
    return this.actors.get(id)?.g ?? null
  }
  /** 시험·확인용: 직원마다 지금 있는 자리 */
  where() {
    return [...this.actors.values()].map((a) => ({ id: a.p.id, act: a.p.act, spot: a.spotKey, kind: a.spot.kind, isWalking: !!a.trip, x: a.g.position.x, z: a.g.position.z }))
  }

  step(t: number, dt: number) {
    if ((this.nextOuting -= dt) < 0) {
      this.nextOuting = between(2, 5)
      this.sendOut()
    }
    this.serve(dt)
    this.cheerLeft = Math.max(0, this.cheerLeft - dt)
    this.rally(t)
    this.pickTalker(dt)
    for (const a of [...this.actors.values()]) {
      this.blink(a, t)
      if (a.trip) this.stepTrip(a, dt)
      else this.pose(a, t, dt)
    }
  }

  dispose() {
    for (const a of [...this.actors.values()]) this.remove(a)
  }

  /** 다 같이 만세를 부른다 (축하 파티) */
  cheer(seconds: number) {
    this.cheerLeft = this.motion.isCalm ? 0 : seconds
  }

  // ── 방마다 하는 일 ──

  private at(room: string, i: number) {
    return [...this.actors.values()].find((a) => !a.isLeaving && a.spotKey === `${room}#${i}`)
  }
  private moveSeat(a: Actor, room: string, i: number, held: 'mug' | null) {
    const spot = this.place.seats.get(room)?.others[i]
    if (!spot) return
    this.standUp(a)
    a.spotKey = `${room}#${i}`
    a.spot = spot
    this.K.hand(a.g, held)
    this.walkToSpot(a)
  }
  /** 카페 줄: 맨 앞은 커피를 받아 자리로 가고, 뒤가 한 칸씩 당겨 선다. 줄이 비면 앉아 있던 직원이 다시 온다 */
  private serve(dt: number) {
    if (this.motion.isCalm || (this.serveLeft -= dt) > 0) return
    this.serveLeft = between(6, 11)
    for (const [room, { others }] of this.place.seats) {
      const line = others.flatMap((s, i) => (s.kind === 'queue' ? [i] : []))
      if (!line.length) continue
      const chairs = others.flatMap((s, i) => (s.kind === 'cafe' ? [i] : []))
      const front = this.at(room, line[0])
      const empty = chairs.filter((i) => !this.at(room, i))
      if (front && !front.trip && empty.length) this.moveSeat(front, room, oneOf(empty), 'mug')
      line.slice(1).forEach((from, k) => {
        const a = this.at(room, from)
        if (a && !a.trip && !this.at(room, line[k])) this.moveSeat(a, room, line[k], null)
      })
      const sitting = chairs.map((i) => this.at(room, i)).filter((a) => a && a !== front && !a.trip)
      if (!line.some((i) => this.at(room, i)) && sitting.length) this.moveSeat(oneOf(sitting)!, room, line[0], null)
    }
  }
  /** 둘이 마주 섰을 때만 공이 오간다 */
  private rally(t: number) {
    for (const b of this.place.balls) {
      const n = [...this.actors.values()].filter((a) => a.spot.kind === 'pong' && a.p.roomId === b.roomId && !a.trip && !a.isLeaving).length
      b.o.visible = n === 2 && !this.motion.isCalm
      if (!b.o.visible) continue
      const q = (t / PONG_SECONDS) % 2
      const u = q < 1 ? q : 2 - q
      b.o.position.set(b.from[0] + Math.sin(Math.floor(t / PONG_SECONDS) * 2.4) * 0.3 * Math.sin(u * Math.PI), 0.72 + Math.abs(Math.sin((u * 1.35 + 0.2) * Math.PI)) * 0.2, b.from[1] + (b.to[1] - b.from[1]) * u)
    }
  }

  // ── 자리 ──

  private seatFor(p: Person3d, taken: Map<string, Set<number>>): { key: string; spot: Seat } {
    const isHome = p.act === 'work' || p.act === 'stop' || p.act === 'off' || (p.act === 'wait' && p.roomId === p.homeId)
    const desk = this.place.seats.get(p.homeId)?.desks[p.seat]
    if (isHome && desk) return { key: `desk:${p.homeId}#${p.seat}`, spot: desk }
    const room = this.place.seats.get(p.roomId) ? p.roomId : p.homeId
    const seats = this.place.seats.get(room)?.others ?? []
    const used = setOf(taken, room)
    const isFree = (_: Seat, k: number) => !used.has(k)
    const standing = [...used].filter((k) => seats[k]?.kind === 'stand').length
    // 쉬는 직원은 앉을 곳이 없으면 두엇만 서 있고 나머지는 제 책상에서 쉰다 (모두 서 있으면 방이 사람으로 막힌다)
    let i = p.act === 'rest' && desk && standing >= STAND_MAX ? seats.findIndex((q, k) => q.kind !== 'stand' && isFree(q, k)) : seats.findIndex(isFree)
    if (i < 0 && p.act === 'rest' && desk) return { key: `desk:${p.homeId}#${p.seat}`, spot: desk }
    if (i < 0) i = Math.max(0, seats.length - 1)
    used.add(i)
    return { key: `${room}#${i}`, spot: seats[i] ?? { kind: 'stand', x: this.gate[0], z: this.gate[1], ry: 0, exit: this.gate } }
  }

  private build(p: Person3d) {
    const MOOD: Record<Act3d, string> = { stop: 'sad', wait: 'open', rest: 'grin', work: 'smile', meet: 'smile', off: 'smile' }
    const g = this.K.person({ ...p.look, top: p.color, tag: p.color, big: 1, mood: MOOD[p.act] })
    g.scale.setScalar(SCALE)
    return g
  }
  private lookKeyOf = (p: Person3d) => JSON.stringify([p.look, p.color, p.act])

  private spawn(p: Person3d, spotKey: string, spot: Seat): Actor {
    const g = this.build(p)
    this.group.add(g)
    const a: Actor = { p, g, lookKey: this.lookKeyOf(p), gait: gaitOf(p.id), spotKey, spot, isSeated: false, trip: null, isLeaving: false, speed: 0, phase: hashOf(p.id, 9) * 8, walked: 0, desk: null, hands: { t: 0, pose: {}, hy: 0 }, blinkAt: 0, shutUntil: 0 }
    this.actors.set(p.id, a)
    return a
  }

  /** 표정·차림이 바뀌면 모형만 갈아 끼운다 (있던 자리·자세 그대로) */
  private refreshLook(a: Actor) {
    const key = this.lookKeyOf(a.p)
    if (key === a.lookKey) return
    a.lookKey = key
    const held = a.g.userData.held as Parameters<Models['hand']>[1]
    const g = this.build(a.p)
    if (a.isSeated) this.K.sit(g)
    g.position.copy(a.g.position)
    g.rotation.copy(a.g.rotation)
    g.userData.cur = { ...a.g.userData.cur }
    g.userData.live = a.g.userData.live
    if (held) this.K.hand(g, held)
    a.g.removeFromParent()
    freeGeometry(a.g)
    a.g = g
    this.group.add(g)
  }

  private remove(a: Actor) {
    a.g.removeFromParent()
    freeGeometry(a.g)
    if (this.actors.get(a.p.id) === a) this.actors.delete(a.p.id)
  }

  private leave(a: Actor) {
    a.isLeaving = true
    this.standUp(a)
    if (this.motion.isCalm || !this.go(a, this.gate, { end: () => this.remove(a) })) this.remove(a)
  }

  private standUp(a: Actor) {
    a.trip = null
    a.desk = null
    this.K.hand(a.g, null)
    if (!a.isSeated) {
      // 러닝머신에서 내려온다
      if (a.spot.y && a.g.position.y) this.K.shift(a.g, a.spot.exit[0], 0, a.spot.exit[1])
      return
    }
    a.isSeated = false
    a.g.userData.sitting = false
    a.g.userData.live = 1
    a.g.position.y = 0
    this.K.shift(a.g, a.spot.exit[0], 0, a.spot.exit[1])
  }

  /** 자리에 앉히거나 세운다 */
  private settle(a: Actor) {
    const { spot, g } = a
    const isLive = !!g.userData.live
    a.isSeated = spot.sitY !== undefined
    if (a.isSeated) this.K.sit(g)
    if (isLive) this.K.shift(g, spot.x, spot.sitY ?? spot.y ?? 0, spot.z, spot.ry)
    else {
      g.position.set(spot.x, spot.sitY ?? spot.y ?? 0, spot.z)
      g.rotation.y = spot.ry
    }
    g.userData.live = 1
    const isResting = a.p.act === 'rest'
    const isReading = spot.kind === 'read' || (spot.kind !== 'stand' && this.place.seats.get(a.p.roomId)?.others.some((q) => q.kind === 'read'))
    this.K.hand(g, spot.kind === 'boss' ? 'paper' : isResting && spot.kind === 'pong' ? 'bat' : isResting && isReading ? 'book' : isResting && spot.kind === 'sofa' && hashOf(a.p.id, 6) < 0.5 ? 'book' : isResting && (spot.kind === 'cafe' || spot.kind === 'stand') ? 'mug' : null)
  }

  private walkToSpot(a: Actor) {
    a.g.userData.live = 1
    if (a.spot.kind === 'boss') this.K.hand(a.g, 'paper')
    if (!this.go(a, a.spot.exit, { end: () => this.settle(a) })) this.settle(a)
  }

  private go(a: Actor, to: Point, o: Partial<Trip>): boolean {
    const path = this.nav.route([a.g.position.x, a.g.position.z], to)
    if (!path) return false
    a.speed = 0
    a.trip = { path, i: 0, stay: 0, t: 0, ...o }
    return true
  }

  /** 일하는 직원이 잠깐 자리를 떴다가 돌아온다 */
  private sendOut() {
    if (this.motion.isCalm || !this.place.stops.length) return
    const all = [...this.actors.values()]
    if (all.filter((a) => a.trip).length >= MAX_OUTINGS) return
    const free = all.filter((a) => a.p.act === 'work' && a.isSeated && a.spot.kind === 'desk' && !a.trip)
    if (!free.length) return
    const a = oneOf(free)
    const stop = oneOf(this.place.stops)
    this.standUp(a)
    if (!this.go(a, stop.at, { stay: between(2.6, 4.2), act: stop.act, ry: stop.ry, end: () => this.walkToSpot(a) })) this.settle(a)
  }

  // ── 걷기 ──

  private stepTrip(a: Actor, dt: number) {
    const t = a.trip
    if (!t) return
    const to = t.path[t.i]
    if (to) {
      if (this.stepTo(a, dt, to, t.i === t.path.length - 1)) t.i++
      return
    }
    t.t += dt
    if (t.ry !== undefined) turnTo(a.g, t.ry, Math.min(1, dt * 8))
    this.K.drive(a.g, dt, this.poseAtStop(a, t), 13)
    if ((t.stay -= dt) > 0) return
    a.trip = null
    t.end?.()
  }

  /** 한 걸음: 출발할 때 붙고 도착할 때 줄고 꺾을 때 늦춘다. 간 거리만큼만 다리를 움직여 발이 미끄러지지 않는다 */
  private stepTo(a: Actor, dt: number, to: Point, isLast: boolean): boolean {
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
    if (d > 0) {
      g.position.x += (dx / d) * v
      g.position.z += (dz / d) * v
    }
    a.walked = (a.walked + (v / (this.K.WALK_LEN * gait.a * g.scale.x)) * 8) % 8
    const held = g.userData.held
    this.K.drive(g, dt, this.K.walkAt(a.walked, held === 'paper' ? PAPER : held === 'mug' ? MUG : undefined, gait), 26)
    return v >= d
  }

  private poseAtStop(a: Actor, t: Trip): Pose {
    if (t.act === 'coffee' || t.act === 'cooler') {
      if (t.t < 1.1) return { aRx: -0.95, eRx: -0.55, hx: 0.12 }
      this.K.hand(a.g, 'mug')
      return this.K.motionAt('coffee', t.t - 1.1) ?? MUG
    }
    if (t.act === 'shelf') {
      if (t.t < 0.9) return { aRx: -1.7, aRz: 0.15, eRx: -0.5, hx: -0.12 }
      this.K.hand(a.g, 'book')
      return this.K.motionAt('book', t.t - 0.9) ?? {}
    }
    if (t.act === 'whiteboard') {
      const k = Math.floor(t.t / 0.22) % 9
      return k > 6 ? { hz: 0.1, aRx: -0.5, eRx: -1.3 } : { aRx: -1.85, aRz: 0.1 - (k % 3) * 0.09, eRx: -0.35 - (k % 2) * 0.14, hx: -0.08 }
    }
    if (t.act === 'printer') return t.t < 0.7 ? { aRx: -0.9, eRx: -0.5, hx: 0.2 } : { hx: 0.2, aLx: -0.2, eLx: -0.5 }
    return {}
  }

  // ── 자리에서 ──

  private blink(a: Actor, t: number) {
    if (t > a.blinkAt) {
      a.blinkAt = t + between(1.8, 5.5)
      a.shutUntil = t + 0.11
    }
    const eyes = a.g.userData.part?.eyes as T.Object3D | undefined
    // 꺼진 직원은 눈을 감고 있다
    if (eyes) eyes.scale.y = t < a.shutUntil || a.p.act === 'off' ? 0.1 : 1
  }

  private pickTalker(dt: number) {
    const inMeeting = [...this.actors.values()].filter((a) => a.p.act === 'meet' && !a.trip && !a.isLeaving)
    if ((this.talkLeft -= dt) > 0 && inMeeting.some((a) => a.p.id === this.talkerId)) return
    this.talkerId = inMeeting.length ? oneOf(inMeeting).p.id : null
    this.talkLeft = between(3, 6.5)
  }

  private lookAt(a: Actor, o: T.Object3D): number {
    const d = Math.atan2(o.position.x - a.g.position.x, o.position.z - a.g.position.z) - a.g.rotation.y
    return Math.max(-0.95, Math.min(0.95, Math.atan2(Math.sin(d), Math.cos(d))))
  }

  private loop(name: 'raise' | 'scratch', t: number, gap: number): Pose | null {
    const [frames, sec] = this.K.PLAY[name]
    const length = frames.length * sec
    const at = t % (length + gap)
    return at < length ? this.K.motionAt(name, at) : null
  }

  /** 놀이방·카페 줄에서 하는 몸짓. 다른 자리면 null */
  private restPose(a: Actor, t: number, dt: number): [Pose, number] | null {
    const own = t + a.phase * 3
    switch (a.spot.kind) {
      case 'queue': {
        // 맨 앞은 주문하고, 뒤에서는 기웃거린다
        if (a.spot.ry === Math.PI) return [own % 5 < 2.2 ? { aRx: -1.05, aRz: 0.05, eRx: -0.5, hx: 0.06 } : { hx: -0.12, hy: own % 5 < 3.6 ? 0.25 : -0.2 }, 9]
        const c = own % 7
        return [c < 2.4 ? { hz: 0.12, hy: 0.35 } : c < 3.4 ? { aLx: -0.9, eLx: -1.5, eLz: 0.3, hx: 0.26 } : {}, 8]
      }
      case 'pong': {
        const isFar = a.spot.ry !== 0
        const q = (t / PONG_SECONDS) % 2
        // 공이 내 쪽 끝에 닿는 순간 휘두른다
        const gap = isFar ? Math.abs(q - 1) : Math.min(q, 2 - q)
        const swing = gap < 0.22 ? 1 - gap / 0.22 : 0
        return [{ aRx: -0.85 - swing * 0.5, aRz: 0.35 - swing * 0.75, eRx: -0.7, aLx: -0.35, eLx: -0.8, tx: 0.14, ty: swing * 0.22, hL: -0.18, kL: 0.35, hR: -0.18, kR: 0.35 }, 20]
      }
      case 'arcade': {
        const c = own % 9
        if (c > 7.6) return [K_CHEER, 14]
        const k = Math.floor(own / 0.17)
        return [{ aLx: -1, aLz: 0.05, eLx: -0.5, eLz: (k % 3) * 0.1 - 0.1, aRx: -1, aRz: -0.05, eRx: -0.5 - (k % 2) * 0.12, tx: 0.08, hx: 0.1, tz: Math.sin(own * 1.7) * 0.04 }, 18]
      }
      case 'run':
        a.walked = (a.walked + dt * 13) % 8
        return [this.K.walkAt(a.walked, { aLx: -0.5 + Math.sin(a.walked * 0.785) * 0.5, eLx: -1.5, aRx: -0.5 - Math.sin(a.walked * 0.785) * 0.5, eRx: -1.5 }, a.gait), 26]
      default:
        return null
    }
  }

  private pose(a: Actor, t: number, dt: number) {
    const { K } = this
    const { g, p } = a
    if (this.cheerLeft > 0 && (p.act === 'rest' || p.act === 'work')) return K.drive(g, dt, K.motionAt('cheer', (t + a.phase * 0.4) % 2.4) ?? {}, 15)
    if (p.act === 'meet') {
      const talker = this.talkerId ? this.actors.get(this.talkerId) : undefined
      if (talker === a) {
        if ((a.hands.t -= dt) < 0) a.hands = { t: between(0.5, 1.1), pose: oneOf(GESTURES), hy: between(-0.12, 0.12) }
        return K.drive(g, dt, { ...a.hands.pose, hy: a.hands.hy, hx: -0.04 }, 11)
      }
      const turn = talker ? this.lookAt(a, talker.g) : 0
      const isNodding = (t + a.phase) % 4.6 < 0.7 && (t % 0.35) < 0.18
      return K.drive(g, dt, { hy: turn, ty: turn * 0.18, hx: isNodding ? 0.2 : 0.03 }, 9)
    }
    if (p.act === 'wait') {
      if (a.spot.kind === 'boss') {
        const c = (t + a.phase) % 7.5
        return K.drive(g, dt, c < 0.9 ? { ...PAPER, hx: 0.34 } : c < 2.6 ? { ...PAPER, hx: 0.06 } : c < 3.7 ? { ...PAPER, aLx: -0.95, aRx: -0.95, eLx: -0.75, eRx: -0.75, tx: 0.13 } : { ...PAPER, hy: c < 6 ? 0.3 : -0.2 }, 8)
      }
      return K.drive(g, dt, this.loop('raise', t + a.phase * 2, 2.4) ?? { ...TYPE, tx: 0, hx: -0.12, hy: 0.15 }, 16)
    }
    if (p.act === 'stop') return K.drive(g, dt, this.loop('scratch', t + a.phase * 2, 2.2) ?? { ...TYPE, tx: 0.12, hx: 0.26 }, 15)
    if (p.act === 'off') return K.drive(g, dt, { ...TYPE, tx: 0.34, hx: 0.42, hz: 0.1 }, 6)
    if (p.act === 'rest') {
      const own = this.restPose(a, t, dt)
      if (own) return K.drive(g, dt, ...own)
      const held = g.userData.held
      if (held === 'mug') return K.drive(g, dt, K.motionAt('coffee', (t + a.phase * 3) % 6) ?? MUG, 8)
      const back: Pose = a.isSeated ? { tx: -0.12, hL: -1.3, kL: 1.05, hR: -1.36, kR: 1.3 } : {}
      if (held === 'book') return K.drive(g, dt, { ...K.motionAt('book', t + a.phase), ...back }, 8)
      // 휴게실 소파에서는 이따금 손짓하며 이야기한다
      if (a.spot.kind === 'sofa' && (t + a.phase * 4) % 11 < 3) return K.drive(g, dt, { ...back, ...GESTURES[1 + (Math.floor((t + a.phase * 4) / 0.9) % 3)], hy: 0.4 }, 9)
      const glance = [0, 0, -0.5, 0.45, 0.2][Math.floor((t + a.phase * 5) / 2.7) % 5]
      return K.drive(g, dt, { ...back, hy: glance }, 8)
    }
    K.drive(g, dt, a.isSeated ? this.deskPose(a, dt) : { hy: 0.1 }, a.desk?.k === 'type' ? 24 : 9)
  }

  private deskPose(a: Actor, dt: number): Pose {
    let s = a.desk
    if (!s || (s.t += dt) > s.d) {
      let left = Math.random() * DESK_ACTS.reduce((n, q) => n + q[1], 0)
      let next = DESK_ACTS.find((q) => (left -= q[1]) < 0) ?? DESK_ACTS[0]
      if (s?.k === next[0]) next = DESK_ACTS[s.k === 'type' ? 1 : 0]
      s = a.desk = { k: next[0], t: 0, d: between(next[2], next[3]), n: 0, q: 0, side: oneOf([-1, 1]) }
    }
    switch (s.k) {
      case 'type':
        if ((s.n -= dt) < 0) {
          s.n = Math.random() < 0.13 ? between(0.3, 0.7) : between(0.09, 0.15)
          s.q = s.n > 0.2 ? 0 : s.q === 1 ? 2 : 1
        }
        return { ...TYPE, eLx: -0.72 + (s.q === 1 ? 0.15 : 0), eRx: -0.72 + (s.q === 2 ? 0.15 : 0), hy: s.side * 0.05 }
      case 'read':
        return { ...TYPE, tx: 0.13, hx: 0.05, hy: s.t < s.d * 0.5 ? -0.12 : 0.1 }
      case 'think':
        return { ...TYPE, tx: 0.08, aRx: -0.95, aRz: -0.12, eRx: -1.75, eRz: -0.55, hx: 0.02, hz: -0.1, hy: 0.08 }
      case 'mouse':
        if ((s.n -= dt) < 0) {
          s.n = between(0.25, 0.7)
          s.q = between(-0.12, 0.12)
        }
        return { ...TYPE, aRz: 0.18, eRz: s.q, eRx: -0.62, hy: 0.06 + s.q * 0.4 }
      case 'look':
        return { ...TYPE, hy: s.side * 0.75, ty: s.side * 0.12, hx: 0 }
      case 'stretch':
        return s.t < s.d * 0.75 ? { aLx: 0, aLz: -2.75, eLx: 0, eLz: 0.35, aRx: 0, aRz: 2.75, eRx: 0, eRz: -0.35, tx: -0.14, hx: -0.22 } : TYPE
    }
  }
}

const setOf = (m: Map<string, Set<number>>, k: string) => {
  let s = m.get(k)
  if (!s) m.set(k, (s = new Set()))
  return s
}
/** 'desk:방#자리'는 의자 나누기와 상관없다 */
const splitKey = (key: string): [string, number] => {
  const i = key.lastIndexOf('#')
  return key.startsWith('desk:') ? ['', -1] : [key.slice(0, i), Number(key.slice(i + 1))]
}
