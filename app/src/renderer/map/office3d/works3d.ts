// 3D 사무실의 공사장 — 다음에 생길 자리(층·건물·땅·방)를 기초 → 뼈대 → 벽 → 마감 순서로 보여 준다.
// 얼마나 진행됐는지는 @shared/office3dWorks가 정하고 여기서는 그리기만 한다
import * as T from 'three'
import type { WorkStep } from '@shared/office3dWorks'
import { FLOOR_H } from './building'
import type { Models, Pose } from './models'
import type { Point, Solid } from './nav3d'
import { between, freeGeometry, turnTo, WALK_SPEED } from './people3d'
import { insideFoot, type Plan3d, type Rect } from './plan3d'

/** 지금 하고 있는 공사. plan은 아직 예전 배치다 */
export interface Site3d {
  /** 회사가 커지는 중: 다 지으면 될 배치 */
  level: { next: Plan3d; step: WorkStep } | null
  /** 새로 산 땅 */
  lands: { r: Rect; step: WorkStep }[]
  rooms: { floor: number; id: string; r: Rect; step: WorkStep; isGrade: boolean }[]
}

const HP = Math.PI / 2
const STEEL = '#9fb4d0'
const POLE = '#b9c3d0'
const BOARD = '#ecdcc6'
const NET = '#cfe0f7'
const BLUE = '#5B9BEF'
const WHITE = '#ffffff'
const DIRT = '#eadfcd'
const DIRT2 = '#ddcfb8'
const SLAB = '#e3e6eb'
const YELLOW = '#f5cf6b'
const GLASS = '#b9d6f3'
const CONE = '#f3a27c'
const SCALE = 1.1
const WORKERS = [
  { style: 'sweep', hair: '#4a3a34', skin: '#eec3a0', fit: 'tee', bot: 'jeans', shoes: 'boots' },
  { style: 'bob', hair: '#6b5344', skin: '#f3cfb3', fit: 'tee', bot: 'chino', shoes: 'boots' },
  { style: 'twoblock', hair: '#3b3230', skin: '#e8b991', fit: 'tee', bot: 'slacks', shoes: 'boots' },
] as const

/** 칸을 넓은 네모 몇 개로 */
export function rectsOf(has: (x: number, z: number) => boolean, [x0, z0, x1, z1]: Rect): Rect[] {
  const used = new Set<string>()
  const isFree = (x: number, z: number) => x < x1 && z < z1 && has(x, z) && !used.has(`${x},${z}`)
  const out: Rect[] = []
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++) {
      if (!isFree(x, z)) continue
      let c = x + 1
      while (isFree(c, z)) c++
      let d = z + 1
      while (Array.from({ length: c - x }, (_, i) => x + i).every((q) => isFree(q, d))) d++
      for (let v = z; v < d; v++) for (let u = x; u < c; u++) used.add(`${u},${v}`)
      out.push([x, z, c, d])
    }
  return out
}
const boundsOf = (list: readonly Rect[]): Rect => [Math.min(...list.map((r) => r[0])), Math.min(...list.map((r) => r[1])), Math.max(...list.map((r) => r[2])), Math.max(...list.map((r) => r[3]))]
/** 정문 앞길은 공사 중에도 비워 둔다 */
const isGateWay = (p: Plan3d, x: number, z: number) => Math.abs(x + 0.5 - p.gate[0]) < 2.6 && z >= p.gate[1]
/** 층마다 새로 생기는 자리 */
export function newAreas(plan: Plan3d, next: Plan3d): Rect[][] {
  return next.floors.map((f, i) => {
    const old = plan.floors[i]?.foot ?? []
    return rectsOf((x, z) => insideFoot(f.foot, x + 0.5, z + 0.5) && !insideFoot(old, x + 0.5, z + 0.5) && !(i === 0 && isGateWay(plan, x, z)), boundsOf(f.foot))
  })
}

type Bits = InstanceType<Models['Bits']>

export class Works {
  /** 땅 위의 공사장 (바깥 묶음에 넣는다) */
  readonly outside = new T.Group()
  /** 방 안의 공사 (층 묶음에 넣는다) */
  readonly inside = new T.Group()
  private readonly crew: Worker3d[] = []
  private readonly b: Bits

  constructor(
    private readonly K: Models,
    private readonly plan: Plan3d,
    site: Site3d,
    private readonly floor: number | null,
    private readonly solids: readonly Solid[],
    private readonly options: { isLight: boolean; isCalm: boolean },
  ) {
    this.b = new K.Bits()
    const isGround = floor === null || floor === 1
    K.exact(() => {
      if (site.level && isGround) this.company(site.level.next, site.level.step)
      if (isGround) for (const l of site.lands) this.land(l.r, l.step)
      if (floor === null) for (const r of site.rooms) if (!r.isGrade) this.roomOutside(r.floor, r.r)
    })()
    this.outside.add(this.b.mesh())
    const inner = new K.Bits()
    this.b = inner
    K.exact(() => {
      for (const r of site.rooms) if (r.floor === floor) this.room(r.r, r.step, r.isGrade)
    })()
    this.inside.add(inner.mesh())
  }

  objects(): T.Object3D[] {
    return this.crew.map((w) => w.g)
  }
  step(t: number, dt: number) {
    if (!this.options.isCalm) for (const w of this.crew) w.step(t, dt)
  }
  dispose() {
    for (const w of this.crew) freeGeometry(w.g)
  }

  // ── 부품 ──

  private box(r: Rect, y: number, h: number, color: string) {
    this.b.add(new T.BoxGeometry(r[2] - r[0], h, r[3] - r[1]), color, (r[0] + r[2]) / 2, y + h / 2, (r[1] + r[3]) / 2)
  }
  private at(x: number, z: number, w: number, d: number, y: number, h: number, color: string) {
    this.box([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y, h, color)
  }
  private worker(to: T.Group, x: number, z: number, ry: number, o: { y?: number; walkTo?: Point } = {}) {
    if (this.options.isLight && this.crew.length >= 4) return
    const w = new Worker3d(this.K, this.crew.length, [x, o.y ?? 0, z], ry, o.walkTo)
    this.crew.push(w)
    to.add(w.g)
  }
  private cone(x: number, z: number) {
    this.b.add(new T.ConeGeometry(0.12, 0.36, 12), CONE, x, 0.2, z).add(new T.CylinderGeometry(0.078, 0.092, 0.07, 12), WHITE, x, 0.21, z)
    this.at(x, z, 0.3, 0.3, 0, 0.04, CONE)
  }
  /** 흰색과 파랑이 번갈아 서는 가림막 */
  private fence(x: number, z: number, x2: number, z2: number) {
    const isX = Math.abs(x2 - x) > Math.abs(z2 - z)
    const n = Math.max(1, Math.round((isX ? Math.abs(x2 - x) : Math.abs(z2 - z)) / 1.5))
    for (let i = 0; i < n; i++) {
      const [u, v] = [x + ((x2 - x) * (i + 0.5)) / n, z + ((z2 - z) * (i + 0.5)) / n]
      const w = (isX ? Math.abs(x2 - x) : Math.abs(z2 - z)) / n - 0.04
      const [a, c] = isX ? [w, 0.07] : [0.07, w]
      this.at(u, v, a, c, 0.08, 0.78, i % 2 ? WHITE : NET)
      this.at(u, v, isX ? w : 0.09, isX ? 0.09 : w, 0.62, 0.1, BLUE)
      this.at(u, v, isX ? 0.4 : 0.34, isX ? 0.34 : 0.4, 0, 0.08, POLE)
    }
  }
  /** 비계: 두 줄 기둥과 발판 */
  private scaffold(x: number, z: number, length: number, h: number, isX: boolean, y = 0) {
    const n = Math.max(2, Math.round(length / 2))
    const put = (u: number, v: number, w: number, d: number, up: number, tall: number, color: string) => (isX ? this.at(x + u, z + v, w, d, y + up, tall, color) : this.at(x + v, z + u, d, w, y + up, tall, color))
    for (let i = 0; i <= n; i++) for (const s of [-0.32, 0.32]) put(-length / 2 + (i * length) / n, s, 0.06, 0.06, 0, h + 0.7, POLE)
    for (let up = FLOOR_H / 2; up <= h + 0.01; up += FLOOR_H / 2) {
      put(0, 0, length, 0.66, up, 0.06, BOARD)
      for (const s of [-0.32, 0.32]) put(0, s, length, 0.035, up + 0.42, 0.035, YELLOW)
    }
    for (let i = 0; i < n; i++) {
      // 엇갈린 버팀대
      const u = -length / 2 + ((i + 0.5) * length) / n
      const w = length / n
      const rise = Math.min(h, FLOOR_H)
      const g = new T.BoxGeometry(Math.hypot(w, rise), 0.035, 0.035)
      const tilt = Math.atan2(rise, w) * (i % 2 ? -1 : 1)
      this.b.add(g, POLE, x + (isX ? u : 0.32), y + rise / 2, z + (isX ? 0.32 : u), isX ? { rz: tilt } : { ry: -HP, rz: tilt })
    }
  }
  private pile(x: number, z: number, s = 1, color = DIRT2) {
    this.b.add(new T.ConeGeometry(1, 1, 9), color, x, 0.32 * s, z, { s: [0.95 * s, 0.64 * s, 0.8 * s] }).add(new T.ConeGeometry(1, 1, 8), color, x + 0.55 * s, 0.2 * s, z + 0.3 * s, { s: [0.6 * s, 0.4 * s, 0.55 * s] })
  }
  private boards(x: number, z: number, y = 0) {
    for (let i = 0; i < 4; i++) this.at(x + (i % 2) * 0.05, z, 1.5, 0.5 - (i % 2) * 0.04, y + i * 0.08, 0.065, i % 2 ? BOARD : '#e3ceb0')
  }
  private pipes(x: number, z: number, y = 0) {
    for (const [i, up] of [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1]]) this.b.add(new T.CylinderGeometry(0.075, 0.075, 1.7, 10), STEEL, x, y + 0.08 + up * 0.13, z + i * 0.16, { rz: HP })
  }
  /** 굴착기: 팔이 천천히 흙을 뜬다 */
  private digger(x: number, z: number, ry: number) {
    const { b } = this
    const [sin, cos] = [Math.sin(ry), Math.cos(ry)]
    const put = (g: T.BufferGeometry, color: string, u: number, y: number, v: number, o: object = {}) => b.add(g, color, x + u * cos + v * sin, y, z - u * sin + v * cos, { ry, ...o })
    for (const s of [-0.42, 0.42]) put(new T.BoxGeometry(1.5, 0.3, 0.28), '#8b97a8', 0, 0.17, s)
    put(new T.BoxGeometry(1.15, 0.45, 0.95), YELLOW, -0.1, 0.56, 0)
    put(new T.BoxGeometry(0.55, 0.62, 0.5), WHITE, 0.16, 1.02, 0.2)
    put(new T.BoxGeometry(0.57, 0.34, 0.52), GLASS, 0.17, 1.08, 0.2)
    const at = [x + 0.4 * cos - 0.18 * sin, 0.75, z - 0.4 * sin - 0.18 * cos] as const
    const arm = (g: T.BufferGeometry, color: string, u: number, y: number, tilt: number) => {
      // 앞으로 뻗은 팔은 몸통 방향을 따라야 해서 모양에 먼저 돌려 담는다
      g.rotateZ(tilt)
      g.translate(u, y, 0)
      g.rotateY(ry)
      b.add(g, color, ...at, { mv: { k: 'sway', a: 'y', v: 0.5, amp: 0.28, at } })
    }
    arm(new T.BoxGeometry(1.25, 0.16, 0.16), YELLOW, 0.5, 0.42, 0.72)
    arm(new T.BoxGeometry(1, 0.13, 0.13), YELLOW, 1.18, 0.48, -0.95)
    arm(new T.BoxGeometry(0.36, 0.32, 0.46), '#8b97a8', 1.46, -0.02, -0.3)
  }
  private truck(x: number, z: number, dir: 1 | -1) {
    this.at(x, z, 2.3, 0.9, 0.24, 0.12, '#8b97a8')
    this.at(x - dir * 0.35, z, 1.5, 0.98, 0.36, 0.44, BLUE)
    this.b.add(new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, HP), DIRT2, x - dir * 0.35, 0.78, z, { s: [0.66, 0.24, 0.42] })
    this.at(x + dir * 0.8, z, 0.62, 0.92, 0.36, 0.7, WHITE)
    this.at(x + dir * 0.9, z, 0.46, 0.94, 0.66, 0.28, GLASS)
    for (const u of [-0.75, 0.75]) for (const s of [-0.42, 0.42]) this.b.add(new T.CylinderGeometry(0.21, 0.21, 0.16, 14), '#6d7888', x + u, 0.21, z + s, { rx: HP })
  }
  /** 크레인: 팔이 천천히 좌우로 돈다 */
  private crane(x: number, z: number, h: number, reach: number, yaw: number) {
    this.at(x, z, 1.5, 1.5, 0, 0.26, SLAB)
    for (const u of [-0.24, 0.24]) for (const v of [-0.24, 0.24]) this.at(x + u, z + v, 0.08, 0.08, 0.2, h, YELLOW)
    for (let y = 0.7; y < h; y += 0.62) {
      this.at(x, z, 0.54, 0.54, y, 0.05, YELLOW)
      for (const s of [-1, 1]) this.b.add(new T.BoxGeometry(0.74, 0.045, 0.045), YELLOW, x, y - 0.3, z + s * 0.24, { rz: (y * 10) % 2 > 1 ? 0.85 : -0.85 })
    }
    const at = [x, h + 0.2, z] as const
    const top = (w: number, tall: number, d: number, color: string, u: number, y: number, v = 0) => {
      const g = new T.BoxGeometry(w, tall, d)
      g.translate(u, y, v)
      this.b.add(g, color, ...at, { mv: { k: 'sway', a: 'y', v: 0.16, amp: 0.42, mid: yaw, at } })
    }
    top(reach, 0.08, 0.08, YELLOW, reach / 2, 0.5, 0.18)
    top(reach, 0.08, 0.08, YELLOW, reach / 2, 0.5, -0.18)
    top(reach * 0.94, 0.07, 0.07, YELLOW, reach * 0.47, 0.82)
    for (let u = 0.5; u < reach; u += 0.8) top(0.05, 0.34, 0.4, YELLOW, u, 0.66)
    top(2.2, 0.12, 0.4, YELLOW, -1.1, 0.52)
    top(0.7, 0.62, 0.62, '#8b97a8', -1.9, 0.3)
    top(0.62, 0.66, 0.6, WHITE, 0.1, 0.12, 0.46)
    top(0.64, 0.3, 0.62, GLASS, 0.1, 0.2, 0.46)
    top(0.09, 1.5, 0.09, YELLOW, 0, 1.1)
    // 매단 짐
    top(0.03, 1.9, 0.03, '#6d7888', reach * 0.74, -0.45)
    top(1.3, 0.12, 0.7, BOARD, reach * 0.74, -1.45)
    top(1.2, 0.12, 0.6, STEEL, reach * 0.74, -1.33)
  }

  // ── 회사가 커지는 공사 ──

  private company(next: Plan3d, step: WorkStep) {
    const { plan } = this
    const areas = newAreas(plan, next)
    const ground = areas[0]
    // 안에 들어와 있을 때는 머리 위 공사를 그리지 않는다
    const upper = this.floor === null ? areas.flatMap((list, i) => (i ? list.map((r) => ({ r, i })) : [])) : []
    for (const r of ground) {
      this.block(r, 0, step)
      this.around(r)
    }
    for (const { r, i } of upper) {
      // 위로 갈수록 늦게 올라간다
      const late = Math.max(0, i - plan.floors.length)
      const s = step - late
      if (s >= 0) this.block(r, i * FLOOR_H, s as WorkStep)
    }
    const all = boundsOf(next.floors[0].foot)
    const top = Math.max(plan.floors.length, next.floors.length)
    const hasBlock = ground.length > 0 || areas.some((a, i) => i && a.length)
    if (hasBlock) this.crane(all[2] + 1.3, -13.1, this.floor === null ? (top + 1.3) * FLOOR_H : 5.2, 9.5, Math.PI * 0.86)
    const big = [...ground].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0]
    if (big) {
      const [x, z] = [(big[0] + big[2]) / 2, (big[1] + big[3]) / 2]
      this.worker(this.outside, x - 1.2, z, 0.4, { y: 0.16 })
      this.worker(this.outside, big[0] + 1.2, big[3] - 0.9, 2.4, { y: 0.16 })
      this.worker(this.outside, big[2] - 1.2, big[1] + 1.2, 0, { y: 0.16, walkTo: [big[2] - 1.2, big[3] - 1.2] })
    }
    for (const { r, i } of upper.slice(0, 2)) if (step - Math.max(0, i - plan.floors.length) >= 0) this.worker(this.outside, r[0] + 2.2, r[3] - 1.4, 0.3, { y: i * FLOOR_H + 0.14 })
    this.front(plan, step, ground)
  }
  /** 정문 쪽 벽의 비계와 자재. 앞마당에 새 건물이 서는 중이면 두지 않는다 */
  private front(plan: Plan3d, step: WorkStep, ground: readonly Rect[]) {
    const [gx] = plan.gate
    const wall = plan.floors[0].foot.filter((r) => r[2] > gx + 4).sort((a, b) => b[3] - a[3] || b[2] - a[2])[0]
    if (!wall) return
    const z = wall[3]
    const x0 = Math.max(wall[0] + 0.4, gx + 2.6)
    const x1 = Math.min(wall[2] - 0.4, x0 + 6.6)
    if (ground.some((r) => r[0] < x1 && r[2] > x0 && r[3] > z)) return
    const h = plan.floors.filter((f) => insideFoot(f.foot, (x0 + x1) / 2, z - 0.5)).length * FLOOR_H
    // 안에서는 앞벽이 낮아져 비계도 한 단만
    this.scaffold((x0 + x1) / 2, z + 0.55, x1 - x0, this.floor === null ? h - 0.4 : FLOOR_H / 2, true)
    if (step >= 2 && this.floor === null) for (const i of [0, 2]) this.box([x0 + 0.1 + (i * (x1 - x0)) / 3, z + 0.92, x0 - 0.1 + ((i + 1) * (x1 - x0)) / 3, z + 0.94], h * 0.42, h * 0.5, NET)
    this.worker(this.outside, x0 + 2.6, z + 0.55, Math.PI, { y: FLOOR_H / 2 + 0.06 })
    this.cone(x0 - 0.2, z + 1.2)
    this.cone(x1 + 0.2, z + 1.2)
    // 길까지 남은 마당이 좁으면 자재는 두지 않는다
    if (z > 10.4) return
    this.boards(x0 + 1, z + 1.7)
    this.pipes(x0 + 3.2, z + 1.7)
    this.worker(this.outside, x0 + 1.4, z + 1.2, Math.PI)
    this.worker(this.outside, x0 + 0.2, z + 2.6, HP, { walkTo: [x0 + 5, z + 2.6] })
  }
  /** 새로 생기는 자리 하나: 기초 → 뼈대 → 벽 → 마감 */
  private block(r: Rect, y: number, step: WorkStep) {
    const [x0, z0, x1, z1] = r
    const isGround = y === 0
    // 안에서 볼 때 벽이 가리지 않게 낮게 짓는다
    const tall = this.floor === null ? FLOOR_H : FLOOR_H * 0.5
    if (isGround) this.box([x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3], 0.005, 0.03, DIRT)
    this.box([x0 + 0.08, z0 + 0.08, x1 - 0.08, z1 - 0.08], y + 0.03, 0.1, SLAB)
    if (step === 0) {
      // 철근을 깔고 콘크리트를 붓는다
      for (let x = x0 + 0.5; x < x1; x += 0.8) this.at(x, (z0 + z1) / 2, 0.03, z1 - z0 - 0.5, y + 0.13, 0.03, STEEL)
      for (let z = z0 + 0.5; z < z1; z += 0.8) this.at((x0 + x1) / 2, z, x1 - x0 - 0.5, 0.03, y + 0.15, 0.03, STEEL)
      if (isGround) this.pile(x1 - 1.3, z0 + 1.3)
      else this.boards(x0 + 2, z0 + 1.6, y + 0.13)
    }
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 3.2)), Math.max(1, Math.round((z1 - z0) / 3.2))]
    const X = (i: number) => x0 + 0.2 + ((x1 - x0 - 0.4) * i) / nx
    const Z = (i: number) => z0 + 0.2 + ((z1 - z0 - 0.4) * i) / nz
    const post = step === 0 ? 0.5 : tall
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (step < 3 || i === 0 || j === 0 || i === nx || j === nz) this.at(X(i), Z(j), 0.14, 0.14, y + 0.1, post, STEEL)
    if (step >= 1) {
      for (let j = 0; j <= nz; j++) this.at((x0 + x1) / 2, Z(j), x1 - x0 - 0.3, 0.13, y + tall, 0.12, STEEL)
      for (let i = 0; i <= nx; i++) this.at(X(i), (z0 + z1) / 2, 0.13, z1 - z0 - 0.3, y + tall, 0.12, STEEL)
      if (step === 1) this.pipes(x0 + 1.6, z1 - 1.2, y + 0.13)
    }
    if (step >= 2) {
      const side = (a: Rect, isX: boolean) => {
        const n = isX ? nx : nz
        for (let i = 0; i < n; i++) {
          // 벽 단계에는 절반만 막혀 있다
          if (step === 2 && i % 2) continue
          const p: Rect = isX ? [X(i) + 0.08, a[1], X(i + 1) - 0.08, a[3]] : [a[0], Z(i) + 0.08, a[2], Z(i + 1) - 0.08]
          this.box(p, y + 0.12, tall - 0.14, step === 3 ? WHITE : '#f1f4f8')
          const q: Rect = isX ? [p[0] + 0.3, p[1] - 0.02, p[2] - 0.3, p[3] + 0.02] : [p[0] - 0.02, p[1] + 0.3, p[2] + 0.02, p[3] - 0.3]
          if (step === 3) this.box(q, y + tall * 0.36, tall * 0.42, GLASS)
        }
      }
      side([x0, z0 + 0.12, x1, z0 + 0.24], true)
      side([x0, z1 - 0.24, x1, z1 - 0.12], true)
      side([x0 + 0.12, z0, x0 + 0.24, z1], false)
      side([x1 - 0.24, z0, x1 - 0.12, z1], false)
      // 마감에는 지붕까지, 안에서는 속이 보이게 비운다
      if (step === 3 && this.floor === null) {
        // 지붕판을 이어 붙이는 중
        const n = Math.max(1, Math.round((x1 - x0) / 2))
        for (let i = 0; i < n; i++) this.box([x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n + 0.03, z0 + 0.1, x0 + 0.1 + ((x1 - x0 - 0.2) * (i + 1)) / n - 0.03, z1 - 0.1], y + tall, 0.14, i % 2 ? '#f4f6f9' : '#e9edf3')
        this.boards(x0 + 1.6, z1 - 1.6, y + tall + 0.14)
        this.pipes(x1 - 1.8, z0 + 1.6, y + tall + 0.14)
      } else this.boards((x0 + x1) / 2, (z0 + z1) / 2, y + 0.13)
      if (x1 - x0 > 3 && this.floor === null) this.scaffold((x0 + x1) / 2, z1 + 0.42, x1 - x0 - 0.6, tall - 0.3, true, y)
    }
  }
  /** 땅에 닿는 공사장 둘레의 가림막 (건물에 붙은 쪽은 뺀다) */
  private around([x0, z0, x1, z1]: Rect) {
    const G = 1.15
    const { foot } = this.plan.floors[0]
    const isOpen = (x: number, z: number) => !insideFoot(foot, x, z)
    const mid = [(x0 + x1) / 2, (z0 + z1) / 2] as const
    if (isOpen(mid[0], z1 + 0.5)) this.fence(x0, z1 + G, x1, z1 + G)
    if (isOpen(x0 - 0.5, mid[1])) this.fence(x0 - G, z0, x0 - G, z1 + G)
    if (isOpen(x1 + 0.5, mid[1])) this.fence(x1 + G, z0, x1 + G, z1 + G)
    this.cone(x1 + 0.6, z1 + G + 0.6)
  }

  // ── 땅 넓히기 ──

  private land([x0, z0, x1, z1]: Rect, step: WorkStep) {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2]
    this.box([x0 + 0.5, z0 + 0.6, x1 - 0.4, z1 - 0.4], 0.004, 0.03, step < 2 ? DIRT : '#e2f3dc')
    if (step < 2) for (const [u, v, w] of [[-1.5, -6, 2.6], [1.2, 1.5, 3.2], [-0.8, 8, 2.4]]) this.b.add(new T.CylinderGeometry(1, 1, 0.02, 22), DIRT2, x + u, 0.045, z + v, { s: [w * 0.8, 1, w] })
    this.fence(x0 + 0.5, z1 - 0.4, x1 - 0.4, z1 - 0.4)
    this.fence(x1 - 0.4, z0 + 0.6, x1 - 0.4, z1 - 2.6)
    this.digger(x + 1.2, z - 4.4, 2.6)
    this.truck(x - 0.6, z + 6.8, 1)
    if (step < 3) {
      this.pile(x - 1.4, z - 6.8, 1.35)
      this.pile(x - 2, z + 1.6, 1)
    }
    if (step >= 1) {
      this.boards(x + 1.8, z + 2.6)
      this.pipes(x + 1.8, z + 4)
    }
    if (step >= 2) for (let i = 0; i < 5; i++) this.b.add(new T.ConeGeometry(0.34, 0.9, 9), '#a9d3a4', x0 + 1.4, 0.7, z0 + 2.2 + i * 1.5).add(new T.CylinderGeometry(0.2, 0.16, 0.3, 10), '#ead6bb', x0 + 1.4, 0.15, z0 + 2.2 + i * 1.5)
    for (const v of [-2, 0.4, 5]) this.cone(x1 - 1.1, z + v)
    this.worker(this.outside, x + 0.4, z + 0.4, 2.4)
    this.worker(this.outside, x - 1, z + 4.6, HP, { walkTo: [x - 1, z - 1.6] })
  }

  // ── 방 공사 ──

  /** 건물 밖에서 본 새 방: 바깥으로 난 벽에 비계를 댄다 */
  private roomOutside(floor: number, r: Rect) {
    const foot = this.plan.floors[floor - 1]?.foot ?? []
    const y = (floor - 1) * FLOOR_H
    const [x, z] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]
    if (!insideFoot(foot, x, r[3] + 0.5)) this.scaffold(x, r[3] + 0.5, r[2] - r[0], FLOOR_H - 0.3, true, y)
    if (!insideFoot(foot, r[2] + 0.5, z)) this.scaffold(r[2] + 0.5, z, r[3] - r[1], FLOOR_H - 0.3, false, y)
  }
  /** 방 안: 바닥에 비닐을 깔고 사다리와 자재를 두고 일한다. 이미 쓰던 방은 빈자리에만 */
  private room([x0, z0, x1, z1]: Rect, step: WorkStep, isGrade: boolean) {
    const taken: Solid[] = [...this.solids]
    const spot = (r: number): Point | null => {
      for (let z = z0 + 0.9; z <= z1 - 0.8; z += 0.45)
        for (let x = x0 + 0.9; x <= x1 - 0.8; x += 0.45)
          if (!taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) {
            taken.push([x, z, r])
            return [x, z]
          }
      return null
    }
    const put = (r: number, draw: (x: number, z: number) => void) => {
      const at = spot(r)
      if (at) draw(...at)
      return at
    }
    if (!isGrade) {
      this.box([x0 + 0.14, z0 + 0.14, x1 - 0.14, z1 - 0.14], 0.012, 0.015, step < 2 ? '#e6e9ee' : '#f4f8fd')
      // 비닐이 접힌 자국
      for (let x = x0 + 1.4; x < x1 - 0.4; x += 1.6) this.at(x, (z0 + z1) / 2, 0.05, z1 - z0 - 0.5, 0.027, 0.006, WHITE)
      const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
      // 가운데 톱질 작업대
      taken.push([cx, cz, 1.05])
      this.at(cx, cz, 1.7, 0.42, 0.52, 0.07, BOARD)
      for (const u of [-0.6, 0.6]) for (const s of [-1, 1]) this.b.add(new T.BoxGeometry(0.06, 0.58, 0.06), YELLOW, cx + u, 0.26, cz + s * 0.14, { rx: s * -0.3 })
      this.at(cx + 0.3, cz, 0.3, 0.05, 0.59, 0.12, '#8b97a8')
      this.worker(this.inside, cx, cz + 0.62, Math.PI)
      // 아직 벽지를 바르지 않은 벽
      if (step < 3) for (let x = x0 + 0.7; x < x1 - 0.4; x += 1.2) this.box([x - 0.5, z0 + 0.12, x + 0.5, z0 + 0.15], 0.02, step < 2 ? 1.2 : 1.7, step < 2 ? BOARD : '#eef2f8')
    }
    const ladder = put(0.75, (x, z) => {
      for (const s of [-1, 1]) {
        for (const u of [-0.25, 0.25]) this.b.add(new T.BoxGeometry(0.05, 1.5, 0.05), YELLOW, x + u, 0.72, z + s * 0.24, { rx: s * -0.3 })
        if (s > 0) for (let i = 0; i < 4; i++) this.at(x, z + 0.4 - i * 0.1, 0.5, 0.09, 0.26 + i * 0.31, 0.04, WHITE)
      }
      this.at(x, z, 0.56, 0.24, 1.42, 0.05, YELLOW)
    })
    if (ladder) put(0.55, (x, z) => this.worker(this.inside, x, z, Math.atan2(ladder[0] - x, ladder[1] - z)))
    put(0.5, (x, z) => {
      ;[BLUE, '#8dc09a', '#f7c9b6'].forEach((c, i) => {
        const [u, v] = [x + (i - 1) * 0.3, z + (i % 2) * 0.2]
        this.b.add(new T.CylinderGeometry(0.12, 0.11, 0.24, 14), '#dfe4ea', u, 0.12, v).add(new T.CylinderGeometry(0.1, 0.1, 0.02, 14), c, u, 0.24, v)
      })
    })
    if (!isGrade) put(0.8, (x, z) => (step < 2 ? this.boards(x, z) : this.pipes(x, z)))
    put(0.35, (x, z) => this.cone(x, z))
    put(0.35, (x, z) => this.cone(x, z))
  }
}

/** 마당 물건과 이웃집이 비켜야 하는 땅 위의 공사장 */
export function groundSites(plan: Plan3d, site: Site3d): Rect[] {
  const pad = (r: Rect): Rect => [r[0] - 1.6, r[1] - 1.6, r[2] + 1.6, r[3] + 1.6]
  const areas = site.level ? newAreas(plan, site.level.next)[0].map(pad) : []
  return [...areas, ...site.lands.map((l) => l.r)]
}
const HAMMER: Pose[] = [
  { aRx: -1.05, aRz: 0.05, eRx: -1.35, aLx: -0.7, eLx: -0.75, tx: 0.16, hx: 0.2 },
  { aRx: -0.72, aRz: 0, eRx: -0.42, aLx: -0.7, eLx: -0.75, tx: 0.2, hx: 0.24 },
]
const CARRY: Pose = { aLx: -0.75, aLz: 0.08, eLx: -0.95, aRx: -0.75, aRz: -0.08, eRx: -0.95 }

/** 공사장 사람: 몇 번 두드리고 쉬며 둘러보거나, 상자를 들고 오간다 */
class Worker3d {
  readonly g: T.Group
  private walked = 0
  private stay = 0
  private isBack = false
  private readonly phase: number
  private readonly gait: { a: number; m: number; l: number; s: number; v: number }

  constructor(
    private readonly K: Models,
    n: number,
    private readonly from: readonly [number, number, number],
    ry: number,
    private readonly walkTo?: Point,
  ) {
    this.phase = n * 1.7
    this.gait = { a: 0.9, m: 0.9, l: 0.02, s: 0.03, v: between(0.7, 0.9) }
    this.g = K.person({ ...WORKERS[n % WORKERS.length], big: 1, mood: 'smile', hat: 'helmet', hatC: n % 3 === 2 ? WHITE : YELLOW, top: n % 2 ? '#8fb9e6' : '#f6b98e' })
    this.g.scale.setScalar(SCALE)
    this.g.userData.live = 1
    this.g.position.set(...from)
    this.g.rotation.y = ry
    K.hand(this.g, walkTo ? 'box' : 'hammer')
    K.drive(this.g, 1, walkTo ? CARRY : HAMMER[1], 99)
  }
  step(t: number, dt: number) {
    const { K, g } = this
    if (!this.walkTo) {
      const c = (t + this.phase) % 6.4
      const pose = c < 2.6 ? HAMMER[Math.floor(c / 0.26) % 2] : c < 4.4 ? { ...HAMMER[1], aRx: -0.35, eRx: -0.5, tx: 0.05, hy: 0.35 } : { ...HAMMER[1], tx: 0.24, hx: 0.3 }
      return K.drive(g, dt, pose, c < 2.6 ? 20 : 7)
    }
    if ((this.stay -= dt) > 0) return K.drive(g, dt, { ...CARRY, tx: 0.3, hx: 0.2 }, 6)
    const to = this.isBack ? ([this.from[0], this.from[2]] as const) : this.walkTo
    const [dx, dz] = [to[0] - g.position.x, to[1] - g.position.z]
    const d = Math.hypot(dx, dz)
    const v = Math.min(d, WALK_SPEED * this.gait.v * dt)
    if (d > 0.02) {
      turnTo(g, Math.atan2(dx, dz), Math.min(1, dt * 9))
      g.position.x += (dx / d) * v
      g.position.z += (dz / d) * v
    }
    this.walked = (this.walked + (v / (K.WALK_LEN * this.gait.a * SCALE)) * 8) % 8
    K.drive(g, dt, K.walkAt(this.walked, CARRY, this.gait), 26)
    if (v < d) return
    this.isBack = !this.isBack
    this.stay = between(1.5, 3)
  }
}
