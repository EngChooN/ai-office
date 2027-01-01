// 계절 행사와 회사 방침의 장식 — 큰길 건너 공원 앞에 철마다 다른 물건을 두고, 꽃잎·눈·낙엽·비눗방울이 날린다. 깃발은 정문 길 양옆에 선다
import * as T from 'three'
import type { Season3d } from '@shared/office3dSeasons'
import { make } from './make3d'
import type { Models } from './models'
import type { Point } from './nav3d'
import type { Rect } from './plan3d'

const HP = Math.PI / 2
const PARK_Z = 24.3
type Spot = readonly [model: string, dx: number, z: number, size: number, ry?: number, ...args: (string | number)[]]
/** 정문에서 옆으로 떨어진 자리(dx). 가운데 샛길은 비운다 */
const SETS: Record<Season3d, readonly Spot[]> = {
  spring: [['blossom', -2.6, PARK_Z, 1.7, 0, 9], ['blossom', 2.4, PARK_Z - 0.2, 1.5, 1, 4], ['petalLamp', -1.35, 23, 1.2], ['petalLamp', 1.35, 23, 1.2], ['picnic', 3.6, 26.8, 1, 0.3]],
  summer: [['poolFloat', -2.7, PARK_Z, 1.9, 0.5], ['parasol', 2.6, PARK_Z, 1.05], ['poolFloat', 3.4, 26.6, 1.3, -0.6], ['campTent', -4, 26.7, 0.9, 0.6]],
  autumn: [['scarecrow', -2.4, PARK_Z, 1.35, 0.4], ['pumpkin', -1.35, 23, 1.5], ['pumpkin', 1.4, 23.1, 1.7, 0.5], ['pumpkin', 2.2, 23.7, 1.2, 0.2], ['maple', 3, PARK_Z + 0.6, 1.6, 0, 4]],
  winter: [['xmasTree', -2.7, PARK_Z, 2.6], ['snowman', 1.6, 23.2, 1.35, 0.5], ['snowman', 2.6, 23.7, 1, 0.2], ['giftSled', 3.6, 26.5, 1.4, 0.4]],
}

export function buildSeason(K: Models, season: Season3d, [gx]: Point): { group: T.Group; point: T.Vector3 } {
  const group = new T.Group()
  for (const [model, dx, z, size, ry = 0, ...args] of SETS[season]) {
    const o = make(K, model, ...args)
    o.position.set(gx + dx, 0, z)
    o.rotation.y = ry
    o.scale.setScalar(size)
    group.add(o)
  }
  return { group, point: new T.Vector3(gx + SETS[season][0][1], season === 'winter' ? 5 : 3, PARK_Z) }
}

const FALL: Record<Season3d, { colors: readonly string[]; speed: number; size: readonly [number, number]; isRound: boolean; isUp?: boolean }> = {
  spring: { colors: ['#f7b9ca', '#ffdce6', '#fbcbd8'], speed: 0.55, size: [0.16, 0.11], isRound: false },
  summer: { colors: ['#bfe3fb', '#dff1ff', '#ffe3f0'], speed: 0.45, size: [0.13, 0.13], isRound: true, isUp: true },
  autumn: { colors: ['#f0a274', '#eecb6a', '#e58f6b'], speed: 0.6, size: [0.19, 0.14], isRound: false },
  winter: { colors: ['#ffffff', '#d6e5fb', '#e6f0fd'], speed: 0.8, size: [0.16, 0.16], isRound: true },
}
const TOP = 13
const PIECES = 420
/** 옆으로 흔들리는 폭 */
const DRIFT = 0.6
/** 끝없이 날리는 것. 바닥에 닿으면 위에서 다시 내려온다 */
export class Falling {
  readonly o: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>
  private readonly list: { x: number; z: number; y: number; v: number; a: number }[]
  private readonly d = new T.Object3D()
  private t = 0

  constructor(
    private readonly season: Season3d,
    area: Rect,
    /** 건물 자리 — 실내에는 날리지 않는다 */
    house: readonly Rect[],
    isLight: boolean,
  ) {
    const { colors, size, isRound } = FALL[season]
    const n = isLight ? PIECES / 3 : PIECES
    const spot = (): { x: number; z: number } => {
      const [x, z] = [area[0] + Math.random() * (area[2] - area[0]), area[1] + Math.random() * (area[3] - area[1])]
      return house.some((r) => x > r[0] - DRIFT && x < r[2] + DRIFT && z > r[1] - DRIFT && z < r[3] + DRIFT) ? spot() : { x, z }
    }
    this.list = Array.from({ length: n }, () => ({ ...spot(), y: Math.random() * TOP, v: 0.7 + Math.random() * 0.6, a: Math.random() * 6.3 }))
    this.o = new T.InstancedMesh(isRound ? new T.IcosahedronGeometry(size[0] / 2, 1) : new T.PlaneGeometry(...size), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: season === 'summer', opacity: season === 'summer' ? 0.6 : 1 }), n)
    this.o.frustumCulled = false
    this.o.userData.live = 1
    this.list.forEach((_, i) => this.o.setColorAt(i, new T.Color(colors[i % colors.length])))
    this.step(0)
  }
  step(dt: number) {
    this.t += dt
    const { t, d } = this
    const { speed, isUp } = FALL[this.season]
    this.list.forEach((p, i) => {
      const q = (p.y + t * speed * p.v) % TOP
      d.position.set(p.x + Math.sin(t * 0.8 + p.a) * DRIFT, isUp ? q : TOP - q, p.z + Math.cos(t * 0.6 + p.a) * 0.4)
      d.rotation.set(t * p.v + p.a, p.a, t * 0.7 * p.v)
      // 끝에서 갑자기 나타나거나 사라지지 않게
      d.scale.setScalar(Math.max(0.001, Math.min(1, q, (TOP - q) * 3)))
      d.updateMatrix()
      this.o.setMatrixAt(i, d.matrix)
    })
    this.o.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.o.removeFromParent()
    this.o.geometry.dispose()
    this.o.material.dispose()
    this.o.dispose()
  }
}

/** 정문 길 양옆의 방침 깃발 */
export function policyFlags(K: Models, color: string): T.Group {
  const { box, cyl, sph } = K.geo
  const g = new T.Group()
  for (const s of [-1, 1]) {
    const b = new K.Bits()
    const x = s * 1.25
    b.add(cyl(0.16, 0.2, 0.08, 20), '#ffffff', x, 0.04, 0).add(cyl(0.03, 0.035, 2.5, 10), '#ffffff', x, 1.25, 0).add(sph(10, 8), '#f0cf7a', x, 2.54, 0, { s: 0.06 }).add(cyl(0.02, 0.02, 0.62, 8), '#ffffff', x + s * 0.3, 2.4, 0, { rz: HP })
    const mv = { k: 'sway', a: 'x', v: 1.5, amp: 0.09, ph: s, at: [x + s * 0.32, 2.38, 0] } as const
    b.add(box(0.5, 1.15, 0.03, 0.01), color, x + s * 0.32, 1.8, 0, { mv }).add(box(0.5, 0.1, 0.034, 0.01), '#ffffff', x + s * 0.32, 1.42, 0, { mv }).add(cyl(0.11, 0.11, 0.036, 20), '#ffffff', x + s * 0.32, 1.95, 0, { rx: HP, mv })
    g.add(b.mesh())
  }
  return g
}
