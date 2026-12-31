// 이사하는 날 — 새 회사 건물을 덮은 공사 천이 흘러내리고 직원들이 앞마당에서 손뼉을 친다.
// 언제 이사했는지는 @shared/office3dWorks가 남긴 공사 기록으로 정하고 여기서는 보여 주기만 한다
import * as T from 'three'
import type { PersonLook } from './look3d'
import type { Models } from './models'
import type { Point } from './nav3d'
import type { Rect } from './plan3d'

export type Guest3d = PersonLook & { top: string }
/** 천이 덮이고, 멈춰 있다가, 흘러내리고, 손뼉을 치는 때 (초) */
const COVER = 0.5
const HOLD = 1.6
const DROP = 1.1
const CLAP = 3
/** 앞마당에 나오는 직원 */
export const CROWD_MAX = 7
const GAP = 0.95
/** 정문 앞에 선 손님과 겹치지 않게 옆으로 */
const ASIDE = 4.6
const CLOTH = '#dce9fb'
const RIBBON = '#3d82f0'
/** 주름 하나의 폭과 깊이 */
const PLEAT = 0.55
const DEPTH = 0.16

const areaOf = ([a, b, c, d]: Rect) => (c - a) * (d - b)

/** 바닥이 y=0인 높이 1짜리 주름 천. 늘여서 쓴다 */
function pleats(w: number, d: number): T.BufferGeometry {
  const ring: [number, number, number, number][] = []
  const side = (len: number, at: (s: number, out: number) => [number, number], nx: number, nz: number) => {
    const n = Math.max(4, Math.round(len / PLEAT / 2) * 2)
    for (let i = 0; i < n; i++) ring.push([...at((i / n - 0.5) * len, i % 2 ? DEPTH : 0), nx, nz])
  }
  side(w, (s, o) => [s, d / 2 + o], 0, 1)
  side(d, (s, o) => [w / 2 + o, -s], 1, 0)
  side(w, (s, o) => [-s, -d / 2 - o], 0, -1)
  side(d, (s, o) => [-w / 2 - o, s], -1, 0)
  const pos: number[] = []
  ring.forEach(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length]
    pos.push(x, 0, z, u, 0, v, u, 1, v, x, 0, z, u, 1, v, x, 1, z, x, 1, z, u, 1, v, 0, 1, 0)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

export class Unveiling {
  readonly group = new T.Group()
  private readonly cloths: { g: T.Group; h: number }[] = []
  private readonly crowd: T.Group[]
  private t: number

  /** parts는 새 건물의 덩어리마다 [자리, 높이], gate는 정문. isCovered면 처음부터 덮인 채 시작한다 */
  constructor(
    private readonly K: Models,
    parts: readonly (readonly [Rect, number])[],
    gate: Point,
    guests: readonly Guest3d[],
    isCovered: boolean,
  ) {
    this.t = isCovered ? COVER : 0
    const big = parts.reduce((a, b) => (areaOf(b[0]) > areaOf(a[0]) ? b : a))
    for (const part of parts) this.cover(part, part === big)
    const z = gate[1] + 2.6
    this.crowd = guests.slice(0, CROWD_MAX).map((look, i, all) => {
      const o = K.person({ ...look, big: 1, mood: 'grin' })
      o.scale.setScalar(1.1)
      o.userData.live = 1
      o.position.set(gate[0] - ASIDE + (i - (all.length - 1) / 2) * GAP, 0, z + (i % 2) * 0.9)
      o.rotation.y = Math.PI
      this.group.add(o)
      return o
    })
    this.step(0)
  }

  /** 건물 덩어리 하나를 덮는다. 가장 큰 덩어리에는 선물처럼 띠를 두른다 */
  private cover([[x0, z0, x1, z1], h]: readonly [Rect, number], hasRibbon: boolean) {
    const [w, d] = [x1 - x0 + 1, z1 - z0 + 1]
    const g = new T.Group()
    g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
    const add = (geometry: T.BufferGeometry, color: string, y = 0) => {
      const o = new T.Mesh(geometry, new T.MeshLambertMaterial({ color, side: T.DoubleSide }))
      o.position.y = y
      o.castShadow = o.receiveShadow = true
      o.userData.live = 1
      g.add(o)
    }
    add(pleats(w, d), CLOTH)
    if (hasRibbon) {
      const e = DEPTH * 2 + 0.06
      add(new T.BoxGeometry(1.1, 1.004, d + e), RIBBON, 0.502)
      add(new T.BoxGeometry(w + e, 1.004, 1.1), RIBBON, 0.502)
    }
    this.cloths.push({ g, h })
    this.group.add(g)
  }

  /** 'drop' = 천이 막 떨어지기 시작했다, 'end' = 다 보여 줬다 */
  step(dt: number): 'drop' | 'end' | null {
    const was = this.t
    this.t += dt
    const { t } = this
    const cover = Math.min(1, t / COVER)
    const fall = Math.min(1, Math.max(0, (t - COVER - HOLD) / DROP))
    // 떨어지기 직전 두 번 들썩인다
    const tug = t > COVER + HOLD - 0.7 && !fall ? Math.abs(Math.sin((t - COVER - HOLD) * 9)) * 0.03 : 0
    const k = fall ? 1 - fall ** 2.2 : 1 - (1 - cover) ** 3
    const wide = 1 + fall * 0.07 + tug * 0.4
    for (const { g, h } of this.cloths) {
      g.scale.set(wide, Math.max(0.004, h * (k + tug)), wide)
      g.visible = fall < 1
    }
    const isOpen = fall > 0.35
    this.crowd.forEach((o, i) => {
      const beat = Math.sin(t * 15 + i * 1.7)
      if (isOpen) {
        // 돌아서서 손뼉
        o.rotation.y += ((i - (this.crowd.length - 1) / 2) * 0.08 + 0.45 - o.rotation.y) * Math.min(1, dt * 7)
        const close = 0.02 + Math.max(0, beat) * 0.26
        this.K.drive(o, dt, { aLx: -1.35, aRx: -1.35, eLx: -0.5, eRx: -0.5, aLz: close, aRz: -close, hx: -0.06, tx: 0 }, 24)
        o.position.y = Math.max(0, Math.sin(t * 7 + i)) * 0.09
      } else this.K.drive(o, dt, { hx: -0.22, hy: Math.sin(t * 1.6 + i) * 0.25, aLx: 0, aRx: 0 }, 8)
    })
    const at = COVER + HOLD
    if (was < at && t >= at) return 'drop'
    return t >= at + DROP + CLAP ? 'end' : null
  }
  /** 천이 다 덮여 건물을 그리지 않아도 되는 동안 */
  get isHidden(): boolean {
    return this.t >= COVER && this.t < COVER + HOLD
  }
  objects(): T.Object3D[] {
    return this.crowd
  }
}
