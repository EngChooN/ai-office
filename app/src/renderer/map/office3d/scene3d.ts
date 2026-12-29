// 3D 사무실 장면 — 카메라·빛·그리기·누르기를 맡는다. 화면 글자와 단추는 Office3dView(React)가 이 위에 그린다.
// 실제 회사 자료를 받기만 한다: 여기서 직원·업무를 바꾸는 일은 없다
import * as T from 'three'
import type { TimeOfDay } from '@shared/dayNight'
import type { View } from '@/store'
import { Batcher, freeObject } from './batch'
import { buildOutdoors, buildRoofGarden, buildWalls, entryCells, FLOOR_H, Grounds, type Outdoors, type Walls } from './building'
import { furnish, type Furnished, type PropCounts } from './furniture'
import { makeModels, type Models, type ModelWords } from './models'
import { makeNav, type Point } from './nav3d'
import { People, type Person3d } from './people3d'
import { planKey, type Plan3d, type Room3d } from './plan3d'
import { makeTiles } from './surfaces'

export type Pick3d = { kind: 'staff'; id: string } | { kind: 'prop'; view: View } | { kind: 'building' }
export interface World3d {
  plan: Plan3d
  /** 보는 층. null = 건물 밖 */
  floor: number | null
  colorOf: (teamId: string) => string | undefined
  counts: PropCounts
}
interface Options {
  words: ModelWords
  readonly isCalm: boolean
  onPick: (pick: Pick3d, x: number, y: number) => void
  /** 매번 그린 뒤 — 이름표 자리를 맞춘다 */
  onFrame: () => void
  /** 그래픽 장치를 잃었을 때 */
  onLost: () => void
}

const TILT = 0.64
const DISTANCE = 90
const MIN_ZOOM = 0.45
const MAX_ZOOM = 3.4
/** 끌기로 보는 움직임 (px) */
const DRAG_PX = 6
/** 움직이는 동안 60장, 평소 30장 */
const FAST_GAP_MS = 12
const CALM_GAP_MS = 29
/** 누를 수 있는 거리 (px) */
const PICK_PX = 34
/** 화질 단계: [선명도 상한, 그림자 크기, 그림자를 몇 장마다]. 느린 기기에서 스스로 내려간다 */
const QUALITY = [
  [2, 4096, 1],
  [1.5, 2048, 2],
  [1.15, 1024, 4],
  [1, 1024, 0],
] as const
const SLOW_GAP_MS = 42

interface Light {
  sky: string
  ground: string
  ambient: number
  sun: string
  strength: number
  from: readonly [number, number, number]
  windows: number
}
const LIGHTS: Record<TimeOfDay, Light> = {
  day: { sky: '#ffffff', ground: '#e4e9f2', ambient: 1.95, sun: '#ffffff', strength: 1.75, from: [15, 34, 24], windows: 0 },
  evening: { sky: '#f7f5fb', ground: '#eeeff6', ambient: 2.2, sun: '#ffdcaa', strength: 1.75, from: [28, 23, 18], windows: 0.8 },
  night: { sky: '#93aee6', ground: '#4d5f8c', ambient: 1.2, sun: '#bfd0ff', strength: 0.95, from: [-12, 32, 26], windows: 1.25 },
}
const LAMP_COUNT = 8

export class Office3dScene {
  readonly canvas = document.createElement('canvas')
  private readonly renderer: T.WebGLRenderer
  private readonly scene = new T.Scene()
  private readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 260)
  private readonly hemi = new T.HemisphereLight()
  private readonly sun = new T.DirectionalLight()
  private readonly lamps: T.PointLight[]
  private readonly K: Models
  private readonly grounds: Grounds
  private readonly batcher: Batcher
  /** 땅과 동네 — 위층을 볼 때 통째로 내려간다 */
  private readonly outside = new T.Group()
  private readonly inside = new T.Group()
  private readonly facades = new T.Group()
  private outdoors: Outdoors | null = null
  private outdoorsKey = ''
  private world: World3d | null = null
  private worldKey = ''
  private walls: Walls | null = null
  private place: Furnished | null = null
  private people: People | null = null
  private staff: readonly Person3d[] = []
  private phase: TimeOfDay = 'day'
  private yaw = Math.PI / 4
  private yawTo = Math.PI / 4
  private zoom = 1
  private zoomTo: number | null = null
  private readonly center = new T.Vector3()
  private goal: T.Vector3 | null = null
  private size = { w: 0, h: 0 }
  private raf = 0
  private last = 0
  private clock = 0
  private fastUntil = 0
  private quality = 0
  private gaps: number[] = []
  private slowRuns = 0
  private drawn = 0
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private isDragged = false
  private pinch = 0
  private readonly v = new T.Vector3()
  private readonly observer: ResizeObserver

  constructor(
    private readonly host: HTMLElement,
    private readonly options: Options,
  ) {
    this.canvas.className = 'absolute inset-0 block size-full touch-none'
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.K = makeModels(options.words)
    this.grounds = new Grounds(this.K, makeTiles())
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 28, bottom: -28, near: 1, far: 140 })
    this.sun.shadow.radius = 2.5
    this.lamps = Array.from({ length: LAMP_COUNT }, () => new T.PointLight('#ffd08a', 15, 9.5, 1.6))
    this.outside.add(this.grounds.group, this.facades)
    this.scene.add(this.hemi, this.sun, this.sun.target, ...this.lamps, this.outside, this.inside, this.grounds.deck)
    this.batcher = new Batcher(this.scene, [() => [this.inside], () => [this.outside]], () => [...(this.people?.objects() ?? []), ...(this.outdoors?.cars ?? [])])
    this.setQuality(0)
    this.setPhase('day')
    host.prepend(this.canvas)
    this.canvas.addEventListener('webglcontextlost', this.handleLost)
    this.canvas.addEventListener('pointerdown', this.handleDown)
    this.canvas.addEventListener('pointermove', this.handleMove)
    this.canvas.addEventListener('pointerup', this.handleUp)
    this.canvas.addEventListener('pointercancel', this.handleUp)
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
    this.raf = requestAnimationFrame(this.frame)
  }

  // ── 자료 ──

  /** 회사 모습. 배치가 같으면 다시 짓지 않는다 */
  setWorld(world: World3d) {
    const isFirst = !this.world
    const was = this.world
    const key = planKey(world.plan, world.floor ?? 0) + JSON.stringify([world.plan.floors.flatMap((f) => f.rooms.flatMap((r) => r.teamIds.map((id) => world.colorOf(id))))])
    this.world = world
    if (key === this.worldKey) {
      if (was && JSON.stringify(was.counts) !== JSON.stringify(world.counts)) this.place?.setCounts(world.counts)
      return
    }
    this.worldKey = key
    const { plan, floor } = world
    const outdoorsKey = JSON.stringify([plan.level, plan.lot, plan.gate, plan.floors[0].foot])
    if (outdoorsKey !== this.outdoorsKey) {
      this.outdoorsKey = outdoorsKey
      if (this.outdoors) this.drop(this.outdoors.group)
      this.outdoors = buildOutdoors(this.K, plan)
      this.outside.add(this.outdoors.group)
    }
    this.rebuild(world)
    if (isFirst || was?.plan.level !== plan.level || (was.floor === null) !== (floor === null)) this.fit(isFirst)
  }

  setStaff(staff: readonly Person3d[]) {
    this.staff = staff
    this.people?.sync(staff, false)
    this.showScreen()
    this.lightRooms()
  }

  setPhase(phase: TimeOfDay) {
    this.phase = phase
    const v = LIGHTS[phase]
    this.hemi.color.set(v.sky)
    this.hemi.groundColor.set(v.ground)
    this.hemi.intensity = v.ambient
    this.sun.color.set(v.sun)
    this.sun.intensity = v.strength
    this.sun.position.set(5 + v.from[0], v.from[1], v.from[2])
    this.sun.target.position.set(5, 0, 0)
    this.scene.background = new T.Color(phase === 'night' ? '#26345a' : '#e4f0e1')
    this.applyGlow()
    this.lightRooms()
  }

  // ── 카메라 ──

  zoomBy(f: number) {
    this.zoomTo = null
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * f))
  }
  /** 90도씩 돌린다 */
  turn(dir: 1 | -1) {
    this.yawTo += (dir * Math.PI) / 2
  }
  /** 회사 전체가 보이게 */
  fit(isNow = false) {
    if (!this.world) return
    const { plan, floor } = this.world
    const foot = plan.floors[(floor ?? 1) - 1]?.foot ?? plan.floors[0].foot
    const x0 = Math.min(...foot.map((r) => r[0]))
    const x1 = Math.max(...foot.map((r) => r[2]))
    const z0 = Math.min(...foot.map((r) => r[1]))
    const z1 = Math.max(...foot.map((r) => r[3]))
    const wide = (x1 - x0 + z1 - z0) * Math.SQRT1_2 + 3
    const tall = wide * Math.sin(TILT) + (floor === null ? plan.floors.length * FLOOR_H : FLOOR_H) + 2
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(this.baseWidth() / wide, (this.baseWidth() * this.size.h) / Math.max(1, this.size.w) / tall)))
    const at = new T.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2)
    if (isNow || this.options.isCalm) {
      this.center.copy(at)
      this.zoom = zoom
      return
    }
    this.goal = at
    this.zoomTo = zoom
  }
  focusStaff(id: string) {
    const o = this.people?.objectOf(id)
    if (!o) return
    this.goal = new T.Vector3(o.position.x, 0, o.position.z)
    this.zoomTo = Math.max(this.zoom, 1.5)
  }

  // ── 이름표 자리 (그림 칸 안 px) ──

  staffPoint(id: string, up = 1.25): Point | null {
    const o = this.people?.objectOf(id)
    return o ? this.project(o.position.x, o.position.y + up, o.position.z) : null
  }
  roomPoint(r: Room3d): Point {
    const x = Math.sin(this.yaw) > 0 ? r.r[0] + 0.8 : r.r[2] - 0.8
    const z = Math.cos(this.yaw) > 0 ? r.r[1] + 0.4 : r.r[3] - 0.4
    return this.project(x, r.isOpen ? 1 : FLOOR_H + 0.1, z)
  }
  roomPointById(id: string): Point | null {
    const w = this.world
    const r = w && w.floor !== null ? w.plan.floors.find((f) => f.floor === w.floor)?.rooms.find((q) => q.id === id) : undefined
    return r ? this.roomPoint(r) : null
  }
  propPoints(): { view: View; at: Point }[] {
    return (this.place?.props ?? []).map((p) => ({ view: p.view, at: this.project(p.o.position.x, p.y, p.o.position.z) }))
  }
  presentIds() {
    return this.people?.ids() ?? []
  }
  /** 확인용 값 — 화면에는 쓰지 않는다 */
  stats() {
    return { quality: this.quality, ...this.renderer.info.render, ...this.renderer.info.memory, people: this.people?.where() ?? [] }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.handleLost)
    this.people?.dispose()
    this.batcher.dispose()
    this.grounds.dispose()
    this.scene.traverse((o) => {
      const m = o as T.Mesh
      if (!m.isMesh) return
      m.geometry.dispose()
      for (const q of [m.material].flat()) {
        ;(q as T.MeshLambertMaterial).map?.dispose()
        q.dispose()
      }
    })
    this.sun.shadow.map?.dispose()
    this.renderer.dispose()
    // 앱이 쓸 수 있는 그래픽 장치 수가 정해져 있어 바로 돌려준다
    this.renderer.forceContextLoss()
    this.canvas.remove()
  }

  // ── 짓기 ──

  private drop(g: T.Object3D) {
    g.removeFromParent()
    freeObject(g)
  }

  private rebuild({ plan, floor, colorOf, counts }: World3d) {
    this.people?.dispose()
    this.people = null
    for (const o of [...this.inside.children, ...this.facades.children]) this.drop(o)
    this.walls = null
    this.place = null
    const f = floor === null ? null : (plan.floors.find((x) => x.floor === floor) ?? plan.floors[0])
    this.grounds.paint(plan, f)
    const shown = f ? f.floor - 1 : plan.floors.length
    this.outside.position.y = f ? -(f.floor - 1) * FLOOR_H : 0
    for (let i = 1; i <= shown; i++) this.facades.add(this.grounds.facade(plan, i))
    if (!f && plan.hasRoof) this.facades.add(buildRoofGarden(this.K, plan))
    if (f) {
      this.walls = buildWalls(this.K, plan, f)
      this.walls.cut(this.yaw)
      this.place = furnish(this.K, plan, f, colorOf, counts)
      const nav = makeNav(f, [...this.place.solids, ...(f.floor === 1 ? (this.outdoors?.solids ?? []) : [])], f.floor === 1 ? entryCells(plan) : [])
      const gate: Point = f.floor === 1 ? [plan.gate[0], 13] : [f.foot[0][0] + 2.4, -2.5]
      this.people = new People(this.K, this.place, nav, gate, this.options)
      this.inside.add(this.walls.group, this.place.group, this.people.group)
      this.people.sync(this.staff, true)
      this.showScreen()
    }
    this.batcher.reset()
    this.applyGlow()
    this.lightRooms()
  }

  /** 회의가 있는 동안만 회의실 화면을 켠다 */
  private showScreen() {
    if (this.place?.screenOff) this.place.screenOff.visible = !this.staff.some((p) => p.act === 'meet')
  }

  /** 밤 창문은 건물을 지은 뒤에야 재질이 생겨 그때마다 맞춘다 */
  private applyGlow() {
    const { windows } = LIGHTS[this.phase]
    this.K.glow.emissiveIntensity = windows
    for (const m of this.K.skins) m.emissiveIntensity = windows * 0.85
  }

  /** 저녁·밤에는 직원이 있는 방에만 불을 켠다 */
  private lightRooms() {
    const w = this.world
    const f = w && w.floor !== null ? w.plan.floors.find((x) => x.floor === w.floor) : null
    const used = new Set(this.staff.map((p) => p.roomId))
    const lit = f && this.phase !== 'day' ? f.rooms.filter((r) => used.has(r.id)) : []
    this.lamps.forEach((l, i) => {
      const r = lit[i]
      // 등을 껐다 켜면 재질을 모두 다시 만든다 — 밝기만 바꾼다
      l.intensity = r ? (this.phase === 'evening' ? 3 : 15) : 0
      if (r) l.position.set((r.r[0] + r.r[2]) / 2, 2.6, (r.r[1] + r.r[3]) / 2)
    })
  }

  // ── 그리기 ──

  private baseWidth() {
    return Math.max(16, Math.min(35, this.size.w / 32))
  }

  private resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h || (w === this.size.w && h === this.size.h)) return
    const isFirst = !this.size.w
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    if (isFirst) this.fit(true)
  }

  private setQuality(n: number) {
    this.quality = n
    const [ratio, shadow, every] = QUALITY[n]
    this.renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio, n ? 1 : 1.6), ratio))
    if (this.size.w) this.renderer.setSize(this.size.w, this.size.h, false)
    const s = this.sun.shadow
    this.sun.castShadow = every > 0
    s.mapSize.set(shadow, shadow)
    s.normalBias = 0.035 * (4096 / shadow)
    s.map?.dispose()
    s.map = null
    s.autoUpdate = every === 1
    s.needsUpdate = true
    this.gaps = []
  }

  /** 그린 간격이 계속 길면 화질을 한 단계씩 낮춘다 */
  private govern(gap: number) {
    const every = QUALITY[this.quality][2]
    if (every > 1 && ++this.drawn % every === 0) this.sun.shadow.needsUpdate = true
    this.gaps.push(gap)
    if (this.gaps.length < 5 || this.gaps.reduce((a, b) => a + b, 0) < 1500) return
    const middle = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1]
    this.gaps = []
    this.slowRuns = middle > SLOW_GAP_MS ? this.slowRuns + 1 : 0
    if (this.slowRuns < 2 || this.quality >= QUALITY.length - 1) return
    this.slowRuns = 0
    this.setQuality(this.quality + 1)
  }

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame)
    // 보이지 않는 동안은 쉰다
    if (document.hidden || !this.world || !this.size.w || !this.canvas.offsetParent) {
      this.last = ms
      return
    }
    if (this.pointers.size || this.goal || this.zoomTo !== null || Math.abs(this.yawTo - this.yaw) > 0.001) this.fastUntil = ms + 500
    const gap = ms - this.last
    if (gap < (ms < this.fastUntil ? FAST_GAP_MS : CALM_GAP_MS)) return
    this.last = ms
    this.govern(gap)
    const dt = Math.min(0.06, gap / 1000)
    this.clock += dt
    this.people?.step(this.clock, dt)
    if (!this.options.isCalm)
      for (const c of this.outdoors?.cars ?? []) {
        c.position.x += c.userData.dir * 4 * dt
        if (Math.abs(c.position.x - 4) > 48) c.position.x = 4 - c.userData.dir * 47
      }
    this.moveCamera(dt)
    this.batcher.update(dt)
    this.renderer.render(this.scene, this.camera)
    this.options.onFrame()
  }

  private moveCamera(dt: number) {
    const k = this.options.isCalm ? 1 : Math.min(1, dt * 6)
    if (Math.abs(this.yawTo - this.yaw) > 0.001) {
      this.yaw += (this.yawTo - this.yaw) * k
      this.walls?.cut(this.yaw)
    }
    if (this.goal) {
      this.center.lerp(this.goal, k)
      if (this.center.distanceTo(this.goal) < 0.02) this.goal = null
    }
    if (this.zoomTo !== null) {
      this.zoom += (this.zoomTo - this.zoom) * k
      if (Math.abs(this.zoom - this.zoomTo) < 0.01) this.zoomTo = null
    }
    const w = this.baseWidth() / this.zoom
    const h = (w * this.size.h) / this.size.w
    const y = this.world?.floor === null ? (this.world.plan.floors.length * FLOOR_H) / 2 : 0.6
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    this.camera.position.set(this.center.x + Math.sin(this.yaw) * Math.cos(TILT) * DISTANCE, y + Math.sin(TILT) * DISTANCE, this.center.z + Math.cos(this.yaw) * Math.cos(TILT) * DISTANCE)
    this.camera.lookAt(this.center.x, y, this.center.z)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private project(x: number, y: number, z: number): Point {
    this.v.set(x, y, z).project(this.camera)
    return [((this.v.x + 1) / 2) * this.size.w, ((1 - this.v.y) / 2) * this.size.h]
  }

  // ── 누르기 ──

  private handleLost = (e: Event) => {
    e.preventDefault()
    this.options.onLost()
  }

  private handleDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.isDragged = this.pointers.size > 1
    this.pinch = this.spread()
    this.canvas.setPointerCapture(e.pointerId)
  }
  private spread() {
    const [a, b] = [...this.pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  private handleMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    if (!p) {
      this.canvas.style.cursor = this.pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab'
      return
    }
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!this.isDragged && Math.hypot(dx, dy) < DRAG_PX) return
    this.isDragged = true
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (this.pointers.size > 1) {
      const now = this.spread()
      if (this.pinch) this.zoomBy(now / this.pinch)
      this.pinch = now
      return
    }
    // 잡은 땅이 손가락을 따라오게
    const unit = this.baseWidth() / this.zoom / this.size.w
    const right = dx * unit
    const down = (dy * unit) / Math.sin(TILT)
    this.goal = null
    this.center.x -= right * Math.cos(this.yaw) + down * Math.sin(this.yaw)
    this.center.z -= -right * Math.sin(this.yaw) + down * Math.cos(this.yaw)
    const lot = this.world?.plan.lot
    if (lot) {
      this.center.x = Math.max(lot[0], Math.min(lot[2], this.center.x))
      this.center.z = Math.max(lot[1], Math.min(lot[3] + 2, this.center.z))
    }
  }
  private handleUp = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId) || this.pointers.size || this.isDragged || e.type === 'pointercancel') return
    const pick = this.pickAt(e.clientX, e.clientY)
    if (pick) this.options.onPick(pick, e.clientX, e.clientY)
  }
  private handleWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004))
    this.fastUntil = this.last + 500
  }

  /** 가장 가까운 직원 → 물건. 밖에서는 건물 어디든 */
  private pickAt(clientX: number, clientY: number): Pick3d | null {
    const box = this.canvas.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    if (!this.world) return null
    if (this.world.floor === null) {
      const foot = this.world.plan.floors[0].foot
      const top = this.world.plan.floors.length * FLOOR_H
      const isIn = foot.some((r) => [0, top / 2, top].some((h) => {
        const c = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].map(([a, b]) => this.project(a, h, b))
        return isInside([x, y], c)
      }))
      return isIn ? { kind: 'building' } : null
    }
    let best: { d: number; pick: Pick3d } | null = null
    const consider = (at: Point | null, pick: Pick3d, bonus = 0) => {
      if (!at) return
      const d = Math.hypot(at[0] - x, at[1] - y) - bonus
      const reach = Math.max(PICK_PX * 0.6, PICK_PX * this.zoom * 0.7)
      if (d < reach && (!best || d < best.d)) best = { d, pick }
    }
    for (const id of this.presentIds()) consider(this.staffPoint(id, 0.6), { kind: 'staff', id }, 8)
    for (const p of this.place?.props ?? []) consider(this.project(p.o.position.x, p.y * 0.65, p.o.position.z), { kind: 'prop', view: p.view })
    return (best as { pick: Pick3d } | null)?.pick ?? null
  }
}

function isInside([x, y]: Point, c: readonly Point[]): boolean {
  let isIn = false
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > y !== c[j][1] > y && x < ((c[j][0] - c[i][0]) * (y - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) isIn = !isIn
  return isIn
}
