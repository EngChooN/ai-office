// 데모데이 발표장 장면 (3D). 발표장 모습은 stageVenues3d.ts, 여기는 직원이 걷고 말하고 박수 치는 것과 조명·꽃가루·트로피·단체 인사.
// 화면(features/DemoStage)이 맡는 것: 스크린 슬라이드·말풍선·반응 단추·여는 장면 — 슬라이드 사진은 그림판 뒤에 깔고 화면 자리를 뚫어 보인다.
// 연출은 모두 이 화면 안에서만 돌고 AI를 부르지 않는다
import * as T from 'three'
import type { DemoPhase, DemoReaction } from '@shared/gallery'
import { energyOf } from '@shared/temper'
import { isReducedMotion } from '@/lib/reducedMotion'
import { drawLoop } from '@/lib/resting'
import { freeObject } from './batch'
import { personLook } from './look3d'
import { makeModels, type Models, type Pose } from './models.js'
import { shopModels } from './shopModels'
import { bowLine, buildVenue, pathLength, pathToSeat, pathToStage, screenOf, seatingOf, stageSeats, stageTop, VENUES, walkSpeed, type Era, type Seat, type Spot } from './stageVenues3d'

/** 무대에 서는 사람 (객석 순서 = 배열 순서) */
export interface StageCastMember {
  id: string
  avatar: number
}
/** 화면이 스냅샷마다 넘기는 진행 상태 */
export interface StageState {
  cast: StageCastMember[]
  presenterId: string | null
  phase: DemoPhase
  mvpId: string | null
  isDone: boolean
}
/** 화면이 겹칠 자리 (CSS px): 스크린 네 꼭짓점(왼위·오위·오아래·왼아래)과 발표자 머리 위 */
export interface StageLayout {
  quad: { x: number; y: number }[]
  head: { x: number; y: number }
}

interface Actor {
  id: string
  g: T.Group
  seat: Seat
  path: Spot[]
  walked: number
  /** 걷는 빠르기 (칸/초) */
  speed: number
  isSeated: boolean
  /** 서 있을 때 바라볼 쪽 */
  face: number
  /** 몸짓 크기 (성격에서 온다) */
  energy: number
  /** 박수·환호가 끝나는 때, 인사하는 때 */
  joyUntil: number
  bowAt: number
  crown: T.Object3D | null
}
/** 잠깐 떴다 사라지는 것 (별·하트·트로피). 끝나면 false */
interface Effect {
  o: T.Object3D
  step(t: number): boolean
  from: number
}

const FOV = 27
const BASE_ASPECT = 16 / 9
/** 세로 폰에서 말풍선과 반응 단추가 차지하는 아래쪽 높이 */
const TALL_FOOT = 270
const STEP = 0.05
/** 한 번에 따라잡는 시간 — 쉬다가 돌아왔을 때 */
const CATCH_UP = 0.5
const STRIDE = { a: 1.15, m: 1, l: 0.02, s: 0.02, v: 1 }
const BOW_SECONDS = 1.5
/** 두 번 인사한 뒤 박수를 받는 틈 */
const FINALE_HOLD = 1.2
/** 이보다 자주는 그리지 않는다 (120Hz 화면에서도 60장) */
const FRAME_MS = 15
const CONFETTI_MAX = 260
const CONFETTI = ['#ffb35c', '#ffd95c', '#6cd3a8', '#ff8fa3', '#7ab8ff', '#b493ff']
const GOLD = '#ffc83d'

const starShape = () => {
  const s = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.045 : 0.1
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return s
}
const heartShape = () => {
  const s = new T.Shape()
  s.moveTo(0, -0.09)
  s.bezierCurveTo(-0.16, 0.02, -0.09, 0.13, 0, 0.055)
  s.bezierCurveTo(0.09, 0.13, 0.16, 0.02, 0, -0.09)
  return s
}
const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k

export class DemoStage3d {
  private readonly renderer: T.WebGLRenderer
  private readonly scene = new T.Scene()
  private readonly camera = new T.PerspectiveCamera(FOV, BASE_ASPECT, 0.1, 100)
  private readonly K: Models
  private readonly hemi: T.HemisphereLight
  private readonly sun: T.DirectionalLight
  private readonly spot = new T.SpotLight('#ffe6ae', 0, 30, 0.2, 0.7, 1.2)
  private venue: T.Group | null = null
  private people = 0
  private readonly actors = new Map<string, Actor>()
  private state: StageState | null = null
  private readonly presented = new Set<string>()
  private lit = 0
  private isLit = false
  private now = 0
  private last = 0
  private readonly shapes: { star: T.BufferGeometry; heart: T.BufferGeometry; crown: T.BufferGeometry; cup: T.BufferGeometry }
  private readonly gold = new T.MeshLambertMaterial({ color: GOLD, emissive: '#6b4a00' })
  private readonly pink = new T.MeshLambertMaterial({ color: '#ff6f91', emissive: '#5a1226' })
  private effects: Effect[] = []
  private readonly confetti: T.InstancedMesh
  private papers: { x: number; y: number; z: number; v: number; t: number; i: number }[] = []
  private crownAt = 0
  private readonly observer: ResizeObserver
  private readonly loop: { stop: () => void }
  /** 아래 메뉴가 가리는 높이 — 그 위에 무대를 맞춘다 */
  private foot = 0
  private finaleTimer: ReturnType<typeof setTimeout> | undefined
  private readonly host: HTMLElement
  private readonly era: Era
  private readonly onLayout: (layout: StageLayout) => void
  private readonly onFinale: () => void

  constructor(host: HTMLElement, era: Era, onLayout: (layout: StageLayout) => void, onFinale: () => void) {
    this.host = host
    this.era = era
    this.onLayout = onLayout
    this.onFinale = onFinale
    const v = VENUES[era]
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.domElement.className = 'absolute inset-0 block size-full'
    host.prepend(this.renderer.domElement)
    this.K = makeModels({ today: '', inbox: '', memo: '', org: '', cost: '', settings: '', month: String, poster: ['', ''] })
    this.K.build = { ...shopModels(this.K), ...this.K.build }

    const isNight = era === 7
    this.scene.background = new T.Color(v.sky)
    if (isNight) this.scene.fog = new T.Fog(v.sky, 17, 40)
    this.hemi = new T.HemisphereLight(isNight ? '#9fb4ff' : '#ffffff', isNight ? '#4a5a80' : '#d9e1f0', v.light)
    this.sun = new T.DirectionalLight('#fff3e0', v.sun)
    this.sun.position.set(4, 10, 8)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 })
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.normalBias = 0.03
    this.spot.position.set(v.speaker.x + 0.6, 5, 2)
    this.scene.add(this.hemi, this.sun, this.spot, this.spot.target)

    // 화면 자리를 뚫는다 — 그 뒤에 깔린 슬라이드가 보인다. 앞을 지나는 사람·꽃가루는 그대로 앞에 그려진다
    const s = screenOf(era)
    const hole = new T.Mesh(new T.PlaneGeometry(s.w, s.h), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, blending: T.NoBlending, fog: false }))
    hole.position.set(s.x, s.y, s.z)
    hole.renderOrder = -1
    this.scene.add(hole)

    const flat = (shape: T.Shape) => new T.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false })
    const tall = new this.K.Bits()
    for (let i = 0; i < 6; i++) tall.add(new T.ConeGeometry(0.035, 0.11, 4), GOLD, Math.sin((i * Math.PI) / 3) * 0.12, 0.1, Math.cos((i * Math.PI) / 3) * 0.12)
    tall.add(new T.CylinderGeometry(0.135, 0.125, 0.07, 20), GOLD, 0, 0.035, 0)
    const cup = new this.K.Bits()
    cup.add(new T.LatheGeometry([[0.001, 0.2], [0.05, 0.21], [0.13, 0.3], [0.16, 0.48], [0.14, 0.48], [0.1, 0.33], [0.001, 0.27]].map(([x, y]) => new T.Vector2(x, y)), 24), GOLD)
    cup.add(new T.CylinderGeometry(0.03, 0.04, 0.12, 12), GOLD, 0, 0.16, 0).add(new T.CylinderGeometry(0.11, 0.13, 0.1, 20), GOLD, 0, 0.05, 0)
    for (const q of [-1, 1]) cup.add(new T.TorusGeometry(0.065, 0.016, 8, 18), GOLD, q * 0.18, 0.39, 0)
    this.shapes = { star: flat(starShape()), heart: flat(heartShape()), crown: tall.geo(), cup: cup.geo() }

    this.confetti = new T.InstancedMesh(new T.PlaneGeometry(0.07, 0.11), new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }), CONFETTI_MAX)
    this.confetti.frustumCulled = false
    this.confetti.count = 0
    this.scene.add(this.confetti)
    for (let i = 0; i < CONFETTI_MAX; i++) this.confetti.setColorAt(i, new T.Color(CONFETTI[i % CONFETTI.length]))

    this.setPeople(0)
    this.observer = new ResizeObserver(this.fit)
    this.observer.observe(host)
    // 다른 배율의 모니터로 옮기면 크기는 그대로라 ResizeObserver가 울리지 않는다
    window.addEventListener('resize', this.fit)
    this.fit()
    this.loop = drawLoop(this.frame)
  }

  destroy() {
    this.loop.stop()
    clearTimeout(this.finaleTimer)
    this.observer.disconnect()
    window.removeEventListener('resize', this.fit)
    freeObject(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }

  // ── 화면이 부르는 것 ─────────────────────────────────

  setFoot(px: number) {
    if (this.foot === px) return
    this.foot = px
    this.fit()
  }

  sync(next: StageState) {
    const prev = this.state
    this.state = next
    this.seatCast(next.cast)
    if (next.presenterId) this.presented.add(next.presenterId)
    if (prev?.presenterId !== next.presenterId) {
      const old = prev?.presenterId ? this.actors.get(prev.presenterId) : undefined
      if (old) this.send(old, pathToSeat(this.era, old.seat))
      const who = this.presenter()
      // 들어왔을 때 이미 발표 중이면 걸어 나오지 않고 발표대 옆에 세운다
      if (who) this.send(who, pathToStage(this.era, who.seat), !prev && next.phase !== 'enter')
    }
    if (prev?.phase === 'present' && next.phase === 'clap') {
      this.applaud()
      this.rain(16)
    }
    this.isLit = !next.isDone && (next.phase === 'present' || next.phase === 'remark')
    if (next.isDone && !prev?.isDone) this.finale()
  }

  /** 대표 반응 연출 (저장은 화면이 이미 했다) */
  react(kind: DemoReaction) {
    const who = this.presenter()
    if (!who) return
    if (kind === 'comment') return this.rise(who, this.shapes.heart, this.pink)
    this.applaud()
    if (kind === 'clap') {
      this.rise(who, this.shapes.star, this.gold)
      this.rain(24)
    } else this.trophy(who)
  }

  // ── 자리 ─────────────────────────────────────────────

  private setPeople(n: number) {
    if (this.venue && n <= this.people) return
    this.people = n
    if (this.venue) {
      this.venue.removeFromParent()
      freeObject(this.venue)
    }
    this.venue = buildVenue(this.K, this.era, n)
    this.scene.add(this.venue)
    const seats = stageSeats(VENUES[this.era], n)
    let i = 0
    for (const a of this.actors.values()) {
      a.seat = seats[i++]
      if (a.isSeated) this.sitDown(a)
    }
    if (this.renderer.domElement.width) this.fit()
  }

  private seatCast(cast: StageCastMember[]) {
    const fresh = cast.filter((m) => !this.actors.has(m.id))
    if (!fresh.length) return
    this.setPeople(this.actors.size + fresh.length)
    const seats = stageSeats(VENUES[this.era], this.people)
    for (const m of fresh) {
      const g = this.K.person({ ...personLook(m.avatar), fine: 1 })
      g.traverse((o) => o instanceof T.Mesh && (o.castShadow = true))
      this.scene.add(g)
      const a: Actor = { id: m.id, g, seat: seats[this.actors.size], path: [], walked: 0, speed: 0, isSeated: true, face: 0, energy: energyOf(m.id), joyUntil: 0, bowAt: 0, crown: null }
      this.actors.set(m.id, a)
      this.sitDown(a)
    }
  }

  private sitDown(a: Actor) {
    a.isSeated = true
    a.path = []
    a.g.position.set(a.seat.x, 0, a.seat.z)
    a.g.rotation.y = a.seat.ry
    this.K.sit(a.g)
  }

  private presenter() {
    const id = this.state?.presenterId
    return id ? (this.actors.get(id) ?? null) : null
  }

  private send(a: Actor, path: Spot[], isInstant = false) {
    this.K.hand(a.g, null)
    a.isSeated = false
    a.g.userData.sitting = false
    a.g.userData.live = 1
    a.face = -0.25
    a.path = isInstant ? [] : path
    a.speed = walkSpeed(a.g.position, path)
    if (!isInstant) return
    const to = path[path.length - 1]
    a.g.position.set(to.x, to.y, to.z)
    a.g.rotation.y = a.face
  }

  // ── 매 장 ────────────────────────────────────────────

  private frame = (ms: number) => {
    if (this.last && ms - this.last < FRAME_MS) return
    let left = this.last ? Math.min(CATCH_UP, (ms - this.last) / 1000) : STEP
    this.last = ms
    while (left > 0) {
      this.advance(Math.min(STEP, left))
      left -= STEP
    }
    this.renderer.render(this.scene, this.camera)
  }

  private advance(dt: number) {
    this.now += dt
    const v = VENUES[this.era]
    this.lit += ((this.isLit ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * 5))
    const k = 1 - (1 - v.dim) * this.lit
    this.hemi.intensity = v.light * k
    this.sun.intensity = v.sun * k
    this.spot.intensity = v.spot * this.lit
    const who = this.presenter()
    if (who) this.spot.target.position.copy(who.g.position).y += 0.7
    for (const a of this.actors.values()) this.act(a, dt, a === who)
    this.placeCrown()
    this.effects = this.effects.filter((e) => {
      if (this.now < e.from || e.step(this.now - e.from)) return true
      e.o.removeFromParent()
      return false
    })
    this.fall(dt)
  }

  private act(a: Actor, dt: number, isPresenter: boolean) {
    const { K, now } = this
    if (a.path.length) return this.step(a, dt)
    a.g.rotation.y = turnTo(a.g.rotation.y, a.isSeated ? a.seat.ry : a.face, 1 - Math.exp(-dt * 9))
    const t = now + a.seat.x * 1.7 + a.seat.z
    const isJoy = now < a.joyUntil
    if (a.isSeated) {
      // 말하는 사람 쪽을 본다
      const who = this.presenter()
      const hy = who && who !== a ? Math.max(-0.5, Math.min(0.5, Math.atan2(a.g.position.x - who.g.position.x, a.g.position.z - who.g.position.z))) : 0
      return K.drive(a.g, dt, { ...(isJoy ? this.clapPose(a, t) : { tx: 0.02 + Math.sin(t * 1.1) * 0.015 }), hy }, isJoy ? 22 : 6)
    }
    if (a.bowAt) {
      const c = (now - a.bowAt) % BOW_SECONDS
      const isDown = now > a.bowAt && now < a.bowAt + BOW_SECONDS * 2 && c < BOW_SECONDS * 0.6
      return K.drive(a.g, dt, isDown ? { tx: 0.75, hx: 0.3, aLx: 0.1, aRx: 0.1 } : isJoy ? this.clapPose(a, t) : {}, isJoy ? 20 : 9)
    }
    if (isPresenter && this.state?.phase !== 'clap') {
      const held = VENUES[this.era].held
      K.hand(a.g, held)
      const e = a.energy
      const wave = Math.sin(t * (1.6 + e)) * 0.5 + 0.5
      const arm: Pose = held === 'mic' ? { aRx: -0.55, aRz: 0.02, eRx: -1.75, eRz: -0.35 } : { aRx: -0.55, aRz: 0.02, eRx: -1.2, eRz: -0.35 }
      return K.drive(a.g, dt, { ...arm, aLx: -0.3 - wave * 0.35 * e, aLz: -0.3 - wave * 0.75 * e, eLx: -0.7 - (1 - wave) * 0.4, hy: Math.sin(t * 0.7) * 0.28, ty: Math.sin(t * 0.7) * 0.1, hx: -0.04 + Math.sin(t * 3.1) * 0.03, tz: Math.sin(t * 1.3) * 0.03 * e }, 8)
    }
    K.drive(a.g, dt, isJoy ? (K.motionAt('wave', t % 1.4) ?? {}) : {}, 9)
  }

  private step(a: Actor, dt: number) {
    const p = a.g.position
    let left = a.speed * dt
    while (left > 0 && a.path.length) {
      const to = a.path[0]
      const d = Math.hypot(to.x - p.x, to.z - p.z)
      const k = d > left ? left / d : 1
      if (d > 0.001) a.face = Math.atan2(to.x - p.x, to.z - p.z)
      p.set(p.x + (to.x - p.x) * k, p.y + (to.y - p.y) * k, p.z + (to.z - p.z) * k)
      left -= d
      if (k === 1) a.path.shift()
    }
    a.g.rotation.y = turnTo(a.g.rotation.y, a.face, 1 - Math.exp(-dt * 12))
    a.walked = (a.walked + ((a.speed * dt) / (this.K.WALK_LEN * STRIDE.a)) * 8) % 8
    this.K.drive(a.g, dt, this.K.walkAt(a.walked, null, STRIDE), 26)
    if (a.path.length) return
    const isHome = Math.hypot(p.x - a.seat.x, p.z - a.seat.z) < 0.05
    if (isHome) return this.sitDown(a)
    a.face = a.bowAt ? 0 : -0.25
  }

  /** 반은 두 팔을 들고, 반은 손뼉을 친다 */
  private clapPose(a: Actor, t: number): Pose {
    if (a.energy > 0.6) return this.K.motionAt('cheer', 0.28 + ((t * 1.1) % 0.84)) ?? {}
    const s = Math.sin(t * 17) * 0.5 + 0.5
    return { aLx: -0.85, aLz: -0.12 - s * 0.14, eLx: -1.15, eLz: 0.62 - s * 0.3, aRx: -0.85, aRz: 0.12 + s * 0.14, eRx: -1.15, eRz: -0.62 + s * 0.3, hx: -0.06 }
  }

  // ── 연출 ─────────────────────────────────────────────

  private applaud(seconds = 2.2) {
    for (const a of this.actors.values()) a.joyUntil = this.now + seconds + (a.seat.x % 1) * 0.3
  }

  private headOf(a: Actor) {
    const o = new T.Vector3()
    ;(a.g.userData.part as Record<string, T.Object3D>).head.getWorldPosition(o)
    o.y += 0.42
    return o
  }

  private effect(geo: T.BufferGeometry, m: T.Material, delay: number, step: (o: T.Mesh, t: number) => boolean) {
    const o = new T.Mesh(geo, m)
    o.visible = false
    o.renderOrder = 4
    this.scene.add(o)
    this.effects.push({ o, from: this.now + delay, step: (t) => ((o.visible = true), step(o, t)) })
  }

  /** 머리 위로 별이나 하트가 차례로 떠오른다 */
  private rise(who: Actor, geo: T.BufferGeometry, m: T.Material) {
    const from = this.headOf(who)
    const isStill = isReducedMotion()
    for (let i = 0; i < (isStill ? 1 : 5); i++)
      this.effect(geo, m, i * 0.13, (o, t) => {
        o.position.set(from.x + (i - 2) * 0.17 * (isStill ? 0 : 1), from.y + (isStill ? 0.1 : t * 0.75), from.z + 0.2)
        o.rotation.y = isStill ? 0 : Math.sin(t * 5 + i) * 0.6
        o.scale.setScalar(Math.min(1, t * 6, (1.3 - t) * 4) * 1.5)
        return t < 1.25
      })
  }

  /** 오늘의 MVP: 트로피가 화면 앞에 커지며 나타났다가 발표자 머리로 날아가 왕관이 된다 */
  private trophy(who: Actor) {
    const isStill = isReducedMotion()
    const at = new T.Vector3(0, stageTop(VENUES[this.era]) + 1.1, -1)
    this.crownAt = this.now + 2.6
    this.effect(this.shapes.cup, this.gold, 0, (o, t) => {
      const k = isStill ? 0 : Math.max(0, Math.min(1, (t - 2) / 0.6))
      o.position.lerpVectors(at, this.headOf(who), k * k)
      o.rotation.y = isStill ? 0 : t * 2.4
      const grow = Math.min(1, t / 0.5)
      o.scale.setScalar((isStill ? 1 : 1 + 2.2 * (grow - 1) ** 3 + 1.2 * (grow - 1) ** 2) * 2.1 * (1 - k * 0.75) + 0.001)
      return t < 2.6
    })
    this.rain(70)
  }

  private placeCrown() {
    const id = this.state?.mvpId
    const a = id ? this.actors.get(id) : undefined
    if (!a || a.crown || this.now < this.crownAt) return
    const head = (a.g.userData.part as Record<string, T.Mesh>).head
    head.geometry.computeBoundingBox()
    a.crown = new T.Mesh(this.shapes.crown, this.gold)
    a.crown.position.y = (head.geometry.boundingBox?.max.y ?? 0.4) - 0.045
    a.crown.rotation.x = -0.06
    a.crown.scale.setScalar(1.15)
    head.add(a.crown)
  }

  /** 꽃가루 — 회사가 클수록 많이 */
  private rain(n: number) {
    if (isReducedMotion()) return
    const v = VENUES[this.era]
    const room = CONFETTI_MAX - this.papers.length
    const count = Math.min(room, Math.round(n * v.party))
    for (let i = 0; i < count; i++) this.papers.push({ x: (Math.random() - 0.5) * (v.width + 3), y: 4.6 + Math.random() * 2.4, z: -2.6 + Math.random() * 4, v: 1.1 + Math.random() * 0.8, t: Math.random() * 6, i })
  }

  private readonly paper = new T.Object3D()
  private fall(dt: number) {
    if (!this.papers.length && !this.confetti.count) return
    this.papers = this.papers.filter((p) => ((p.t += dt), (p.y -= p.v * dt), p.y > 0))
    this.papers.forEach((p, i) => {
      this.paper.position.set(p.x + Math.sin(p.t * 2.2) * 0.18, p.y, p.z)
      this.paper.rotation.set(p.t * 3, p.t * 2.3 + p.i, 0)
      this.paper.updateMatrix()
      this.confetti.setMatrixAt(i, this.paper.matrix)
    })
    this.confetti.count = this.papers.length
    this.confetti.instanceMatrix.needsUpdate = true
  }

  /** 마지막 단체 인사: 발표한 사람이 무대에 한 줄로 서서 두 번 인사하고, 박수·꽃가루 뒤 화면에 끝을 알린다 */
  private finale() {
    const line = [...this.presented].flatMap((id) => this.actors.get(id) ?? []).sort((a, b) => a.seat.x - b.seat.x)
    const spots = bowLine(this.era, line.length)
    let longest = 0
    line.forEach((a, i) => {
      const isUp = !a.isSeated && !a.path.length
      const path = isUp ? [spots[i]] : pathToStage(this.era, a.seat, spots[i])
      longest = Math.max(longest, pathLength(a.g.position, path) / walkSpeed(a.g.position, path))
      this.send(a, path)
    })
    // 마지막 사람이 줄에 선 뒤 다 같이 인사한다
    const bowIn = longest + 0.5
    for (const a of line) a.bowAt = this.now + bowIn
    const seconds = bowIn + BOW_SECONDS * 2 + FINALE_HOLD
    for (const a of this.actors.values()) a.joyUntil = this.now + seconds
    this.rain(60)
    clearTimeout(this.finaleTimer)
    // 가려져 있어도 끝나면 사무실로 돌아가게 그림 시계가 아니라 실제 시계로
    this.finaleTimer = setTimeout(this.onFinale, seconds * 1000)
  }

  // ── 크기 ─────────────────────────────────────────────

  /** 무대 전체가 보이게 맞추고, 화면 요소를 겹칠 자리를 알린다 */
  private fit = () => {
    const w = Math.max(1, this.host.clientWidth)
    const full = Math.max(1, this.host.clientHeight)
    const isTall = w < full
    const h = Math.max(1, full - (isTall ? Math.min(TALL_FOOT, full * 0.45) : Math.min(this.foot, full / 3)))
    const v = VENUES[this.era]
    const extra = seatingOf(v, this.people).rows - v.rows
    const aspect = w / h
    this.camera.aspect = aspect
    // 좁은 칸은 위아래를 더 담아 양옆이 잘리지 않게. 세로 폰은 무대 폭에만 맞춰 화면을 크게
    const base = Math.tan((FOV * Math.PI) / 360)
    const across = isTall ? (v.width / 2 + 0.3) / v.camera.z : base * BASE_ASPECT
    const half = Math.max(base, across / aspect)
    this.camera.fov = (Math.atan(half) * 360) / Math.PI
    this.camera.position.set(0, v.camera.y + extra * 0.5, v.camera.z + extra * 1.1)
    this.camera.lookAt(0, v.camera.look, -1)
    this.camera.setViewOffset(w, h, 0, 0, w, full)
    this.camera.updateMatrixWorld()
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setSize(w, full, false)
    this.renderer.render(this.scene, this.camera)
    const at = (x: number, y: number, z: number) => {
      const p = new T.Vector3(x, y, z).project(this.camera)
      return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * full }
    }
    const s = screenOf(this.era)
    const [l, r, b, t] = [s.x - s.w / 2, s.x + s.w / 2, s.y - s.h / 2, s.y + s.h / 2]
    this.onLayout({ quad: [at(l, t, s.z), at(r, t, s.z), at(r, b, s.z), at(l, b, s.z)], head: at(v.speaker.x, stageTop(v) + 1.35, v.speaker.z) })
  }
}
