// 프로젝트 건물을 거리에 세운다 — 바뀐 건물만 다시 짓고, 자랄 때는 직원이 망치질을 한 뒤 새 모습이 튀어나온다.
// 단계는 @shared/office3dSites가 실제 업무 기록으로 정하고 여기서는 보여 주기만 한다
import * as T from 'three'
import type { PersonLook } from './look3d'
import type { Models } from './models'
import type { Point } from './nav3d'
import { buildSite, siteHeight, SITE_SIZE, type SiteView } from './sites3d'
import { SITE_Z, siteSlots, WALK_N } from './town3d'
import type { Plan3d } from './plan3d'
import { Confetti } from './visitors'

export interface Project3d extends SiteView {
  /** 자라는 장면에서 망치질하는, 가장 많이 일한 직원 */
  worker: (PersonLook & { top: string }) | null
}
interface Item {
  key: string
  g: T.Object3D
  x: number
  view: Project3d
}
interface Growth {
  id: string
  t: number
  next: Project3d
  worker: T.Group | null
  isBuilt: boolean
  done: () => void
}
/** 망치질하는 동안과 끝날 때까지 (초) */
const HAMMER_FOR = 1.7
const GROW_FOR = 3.6
const POP = 0.55
const SCALE = 1.1
const BLOWS = [
  { aRx: -1.05, aRz: 0.05, eRx: -1.35, aLx: -0.7, eLx: -0.75, tx: 0.16, hx: 0.2 },
  { aRx: -0.72, aRz: 0, eRx: -0.42, aLx: -0.7, eLx: -0.75, tx: 0.2, hx: 0.24 },
]
const CHEER = { aLx: -2.7, aRx: -2.7, aLz: 0.25, aRz: -0.25, hx: -0.15 }

const keyOf = (p: Project3d, x: number) => JSON.stringify([x, p.kind, p.color, p.deco, p.sign, p.stage, p.isRedo, p.topColor])

export class Projects {
  readonly group = new T.Group()
  private readonly items = new Map<string, Item>()
  private growth: Growth | null = null
  private confetti: Confetti | null = null

  constructor(
    private readonly K: Models,
    private readonly free: (o: T.Object3D) => void,
  ) {}

  /** 바뀐 것이 있으면 true. 자라는 중인 건물은 그대로 둔다 */
  set(plan: Plan3d, list: readonly Project3d[]): boolean {
    const slots = siteSlots(plan)
    const want = new Map(list.slice(0, slots.length).map((p, i) => [p.id, { p, x: slots[i] }]))
    let isChanged = false
    for (const [id, item] of this.items) {
      const w = want.get(id)
      if (w && (this.growth?.id === id || keyOf(w.p, w.x) === item.key)) {
        item.view = this.growth?.id === id ? item.view : w.p
        continue
      }
      if (this.growth?.id === id) this.finish()
      this.free(item.g)
      this.items.delete(id)
      isChanged = true
    }
    for (const { p, x } of want.values()) {
      if (this.items.has(p.id)) continue
      this.build(p, x)
      isChanged = true
    }
    return isChanged
  }
  private build(view: Project3d, x: number): Item {
    const g = buildSite(this.K, view)
    g.position.set(x, 0, SITE_Z)
    this.group.add(g)
    const item = { key: keyOf(view, x), g, x, view }
    this.items.set(view.id, item)
    return item
  }

  /** 자라는 장면. 다 보여 주면 done을 부른다. 거리에 없는 건물이면 false */
  grow(next: Project3d, isCalm: boolean, done: () => void): boolean {
    const item = this.items.get(next.id)
    if (!item) return false
    this.finish()
    const { K } = this
    const worker = next.worker && !isCalm ? K.person({ ...next.worker, big: 1, mood: 'grin' }) : null
    if (worker) {
      worker.scale.setScalar(SCALE)
      worker.userData.live = 1
      worker.position.set(item.x + 1.5, 0, SITE_Z + 2.9)
      worker.rotation.y = Math.PI * 0.85
      K.hand(worker, 'hammer')
      this.group.add(worker)
    }
    this.growth = { id: next.id, t: isCalm ? HAMMER_FOR : 0, next, worker, isBuilt: false, done }
    return true
  }
  /** 지금 자라는 장면을 끝으로 넘긴다 */
  finish() {
    const q = this.growth
    if (!q) return
    if (!q.isBuilt) this.swap(q)
    this.items.get(q.id)?.g.scale.setScalar(1)
    if (q.worker) this.free(q.worker)
    this.growth = null
    q.done()
  }
  isGrowing() {
    return this.growth !== null
  }
  private swap(q: Growth) {
    const old = this.items.get(q.id)
    q.isBuilt = true
    if (!old) return
    this.free(old.g)
    this.items.delete(q.id)
    this.build(q.next, old.x)
  }

  /** 새 모습으로 바뀐 순간 true */
  step(dt: number, isCalm: boolean): boolean {
    if (this.confetti && !this.confetti.step(dt)) {
      this.confetti.dispose()
      this.confetti = null
    }
    const q = this.growth
    if (!q) return false
    q.t += dt
    let isNew = false
    const item = this.items.get(q.id)
    if (q.t < HAMMER_FOR) {
      if (q.worker) this.K.drive(q.worker, dt, BLOWS[Math.floor(q.t / 0.2) % 2], 22)
      // 두드릴 때마다 움찔
      const k = Math.abs(Math.sin(q.t * 15.7)) * 0.03
      item?.g.scale.set(1 + k, 1 - k, 1 + k)
    } else {
      if (!q.isBuilt) {
        this.swap(q)
        isNew = true
        if (!isCalm && item) {
          this.confetti?.dispose()
          this.confetti = new Confetti([item.x, SITE_Z])
          this.group.add(this.confetti.o)
        }
        if (q.worker) this.K.hand(q.worker, null)
      }
      const u = Math.min(1, (q.t - HAMMER_FOR) / POP)
      const c = u - 1
      const k = isCalm ? 1 : Math.max(0.05, 1 + 2.70158 * c ** 3 + 1.70158 * c ** 2)
      this.items.get(q.id)?.g.scale.set(0.7 + 0.3 * k, k, 0.7 + 0.3 * k)
      if (q.worker) this.K.drive(q.worker, dt, { ...CHEER, aLx: CHEER.aLx + Math.sin(q.t * 12) * 0.2, aRx: CHEER.aRx - Math.sin(q.t * 12) * 0.2 }, 10)
    }
    if (q.t >= GROW_FOR) this.finish()
    return isNew
  }

  /** 움직이는 사람 (한 덩어리로 그린다) */
  objects(): T.Object3D[] {
    return this.growth?.worker ? [this.growth.worker] : []
  }
  at(id: string): { x: number; y: number; z: number } | null {
    const item = this.items.get(id)
    return item ? { x: item.x, y: siteHeight(item.view.kind, item.view.stage), z: SITE_Z } : null
  }
  /** 누를 수 있는 상자들 */
  boxes(): { id: string; r: readonly [number, number, number, number]; h: number }[] {
    const [w, d] = SITE_SIZE
    return [...this.items.values()].map(({ x, view }) => ({ id: view.id, r: [x - w / 2, SITE_Z - d / 2, x + w / 2, SITE_Z + d / 2], h: siteHeight(view.kind, view.stage) }))
  }
  /** 찾아오는 사람의 길: 자란 건물일수록 많이 온다 */
  paths(): Point[][] {
    return [...this.items.values()].flatMap(({ x, view }) =>
      Array.from({ length: Math.min(3, Math.floor(view.stage / 2)) }, (_, i): Point[] => {
        const side = i % 2 ? 1 : -1
        return [[x + side * (7 + i * 2), WALK_N + 0.2 * side], [x + side * (0.5 + i * 0.5), WALK_N + 0.2 * side], [x + side * (0.5 + i * 0.5), SITE_Z + 3.1]]
      }),
    )
  }
  dispose() {
    this.confetti?.dispose()
    if (this.growth?.worker) this.free(this.growth.worker)
    this.growth = null
  }
}
