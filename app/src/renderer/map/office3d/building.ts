// 3D 사무실의 건물과 바깥 — 보는 층의 벽, 아래층 겉벽과 지붕, 땅, 동네. 가구는 furniture.ts, 사람은 people3d.ts
import * as T from 'three'
import type { Models } from './models'
import { boundsOf } from './motion3d'
import { LAND_EDGES, type Finish3d, type Office3dDoc } from '@shared/office3d'
import { baseKey, hallId, isShown, overlaps, rectOf, roomKey, zoneAt } from './build3d'
import type { ModelRef } from './catalog3d'
import { buildItem, solidsOf, type Movable } from './furniture'
import { footOf, make } from './make3d'
import { doorCells, type Solid } from './nav3d'
import { insideFoot, type Floor3d, type Plan3d, type Rect } from './plan3d'
import { canvasTexture, makeCanvas, PX, tiledMaterial, WALL_BAND, wallPattern, type TileName, type Tiles } from './surfaces'

/** 한 층 높이 */
export const FLOOR_H = 2.2
const HP = Math.PI / 2
/** 그림을 그려 두는 땅: 폭·깊이·가운데 */
const LAND = { w: 66, d: 36, x: 4, z: -3 }
/** 벽을 찾아 훑는 범위 */
const SCAN = { x0: -27, x1: 34, z0: -16, z1: 14 }
const ROAD_Z = 13.8

type Side = 'N' | 'S' | 'W' | 'E'
interface Edge {
  /** g = 방과 방 사이 */
  side: Side | 'g'
  x: number
  z: number
  n: number
  isFlat: boolean
  /** 벽지: 서쪽(북쪽) 방 | 동쪽(남쪽) 방 */
  tone: string
}
const TURN: Record<Side, number> = { N: 0, S: Math.PI, W: HP, E: -HP }
const OUTWARD: Record<Side, readonly [number, number]> = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }

/** 정문이 난 벽 칸 (폭 3) */
export const entryCells = (p: Plan3d) => [-1.5, -0.5, 0.5].map((q) => `h${p.gate[0] + q},${p.gate[1]}`)

/** 칸마다 주인을 물어, 주인이 바뀌는 자리를 벽으로 잇는다. skip = 문이라 비우는 칸 */
function scanWalls(owner: (x: number, z: number) => string | null, skip: ReadonlySet<string>, toneOf: (x: number, z: number) => string = () => ''): Edge[] {
  const out: Edge[] = []
  for (const isFlat of [true, false]) {
    const [u0, u1, v0, v1] = isFlat ? [SCAN.z0, SCAN.z1, SCAN.x0, SCAN.x1] : [SCAN.x0, SCAN.x1, SCAN.z0, SCAN.z1]
    for (let u = u0; u <= u1; u++) {
      let run: Edge | null = null
      for (let v = v0; v <= v1; v++) {
        const [x, z] = isFlat ? [v, u] : [u, v]
        const a = isFlat ? owner(x, z - 1) : owner(x - 1, z)
        const b = owner(x, z)
        const isGap = a === b || skip.has(`${isFlat ? 'h' : 'v'}${x},${z}`)
        const side: Edge['side'] | null = isGap ? null : a === null ? (isFlat ? 'N' : 'W') : b === null ? (isFlat ? 'S' : 'E') : 'g'
        const tone = side ? `${isFlat ? toneOf(x, z - 1) : toneOf(x - 1, z)}|${toneOf(x, z)}` : ''
        if (run && run.side === side && run.tone === tone) {
          run.n++
          continue
        }
        run = side && { side, x, z, n: 1, isFlat, tone }
        if (run) out.push(run)
      }
    }
  }
  return out
}

const placeOn = <O extends T.Object3D>(o: O, e: Edge, ry: number): O => {
  o.position.set(e.isFlat ? e.x + e.n / 2 : e.x, 0, e.isFlat ? e.z : e.z + e.n / 2)
  o.rotation.y = ry
  return o
}

export interface Walls {
  group: T.Group
  /** 카메라 쪽 바깥벽을 낮춘다 */
  cut(yaw: number): void
}

export type Surfaces = Readonly<Record<string, Finish3d>>

const WALL_H = 2
const GLASS_BAND = 0.5
/** 방 안쪽 벽면에 바르는 벽지 한 장. 그림과 재질은 이 벽만 쓴다 */
function paper(itemId: string, w: number, h: number): T.Mesh {
  const m = tiledMaterial(wallPattern(itemId), w, h)
  m.userData.isOwn = true
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m)
  o.position.y = h / 2
  o.receiveShadow = true
  return o
}

export function buildWalls(K: Models, plan: Plan3d, f: Floor3d, surfaces: Surfaces): Walls {
  const group = new T.Group()
  const skip = new Set([...(f.floor === 1 ? entryCells(plan) : []), ...f.rooms.flatMap((r) => doorCells(r.door))])
  const sides = {} as Record<Side, { high: T.Group; low: T.Group }>
  for (const s of ['N', 'S', 'W', 'E'] as const) {
    sides[s] = { high: new T.Group(), low: new T.Group() }
    group.add(sides[s].high, sides[s].low)
  }
  const owner = (x: number, z: number) => f.rooms.find((r) => !r.isOpen && insideFoot([r.r], x, z))?.id ?? (insideFoot(f.foot, x, z) ? '-' : null)
  const toneOf = (x: number, z: number) => surfaces[zoneAt(f, x, z) ?? '']?.wall ?? ''
  for (const e of scanWalls(owner, skip, toneOf)) {
    const [before, after] = e.tone.split('|')
    if (e.side === 'g') {
      group.add(placeOn(K.build.glassWall(e.n), e, e.isFlat ? 0 : HP))
      // 유리벽에는 아래쪽에만 벽지를 두른다
      for (const [id, side] of [[before, -1], [after, 1]] as const) {
        if (!id) continue
        const o = paper(id, e.n, GLASS_BAND)
        o.position.z = 0.045
        group.add(placeOn(new T.Group().add(o), e, (e.isFlat ? 0 : HP) + (side < 0 ? Math.PI : 0)))
      }
      continue
    }
    // 그림을 거는 자리에는 창문을 내지 않는다
    const art = e.side === 'N' ? f.rooms.filter((r) => r.r[1] === e.z).map((r) => (r.kind === 'meet' ? r.r[0] + 1.9 : (r.r[0] + r.r[2]) / 2) - e.x - e.n / 2) : []
    const seed = Math.abs(e.x * 3 + e.z)
    const id = before || after
    const high = K.build.wall(e.n, seed, 0, K.SKIN[plan.skin].base, art)
    if (id) {
      const o = paper(id, e.n, WALL_H)
      o.position.z = WALL_BAND
      high.add(o)
    }
    sides[e.side].high.add(placeOn(high, e, TURN[e.side]))
    sides[e.side].low.add(placeOn(K.build.wall(e.n, seed, 1, K.SKIN[plan.skin].base, art), e, TURN[e.side]))
  }
  return {
    group,
    cut(yaw) {
      for (const s of ['N', 'S', 'W', 'E'] as const) {
        const isNear = OUTWARD[s][0] * Math.sin(yaw) + OUTWARD[s][1] * Math.cos(yaw) > 0.05
        sides[s].high.visible = !isNear
        sides[s].low.visible = isNear
      }
    },
  }
}

const floorTile: Record<string, TileName> = { meet: 'grey', boss: 'wood', lobby: 'tile', lounge: 'wood', cafe: 'wood', play: 'wood', archive: 'grey', work: 'grey', free: 'wood' }
const HALLS: TileName[] = ['wood', 'wood', 'terra', 'tile', 'wood', 'wood']

export class Grounds {
  readonly group = new T.Group()
  private readonly land: HTMLCanvasElement
  private readonly landMap: T.CanvasTexture
  private readonly upper: HTMLCanvasElement
  private readonly upperMap: T.CanvasTexture
  /** 위층을 볼 때 그 층 바닥 */
  readonly deck: T.Mesh
  private readonly roofs = new Map<string, T.MeshLambertMaterial>()

  constructor(
    private readonly K: Models,
    private readonly tiles: Tiles,
  ) {
    this.land = makeCanvas(LAND.w * PX, LAND.d * PX)
    this.upper = makeCanvas(1, 1)
    this.landMap = canvasTexture(this.land)
    this.upperMap = canvasTexture(this.upper)
    this.landMap.onUpdate = this.release(this.land)
    this.upperMap.onUpdate = this.release(this.upper)
    const flat = (w: number, d: number, x: number, z: number, y: number, m: T.Material) => {
      const o = new T.Mesh(new T.PlaneGeometry(w, d), m)
      o.rotation.x = -HP
      o.position.set(x, y, z)
      o.receiveShadow = true
      return o
    }
    this.group.add(
      flat(260, 220, 0, 0, -0.03, tiledMaterial(tiles.lawn, 260, 220)),
      flat(LAND.w, LAND.d, LAND.x, LAND.z, 0, new T.MeshLambertMaterial({ map: this.landMap })),
      flat(260, 1.8, 0, 14.6, 0.02, tiledMaterial(tiles.pave, 260, 1.8)),
      flat(260, 5, 0, 18, 0.01, new T.MeshLambertMaterial({ color: '#dfe2e5' })),
      flat(260, 1.8, 0, 21.4, 0.02, tiledMaterial(tiles.pave, 260, 1.8)),
    )
    const b = new K.Bits()
    const dash = new T.PlaneGeometry(1.5, 0.13)
    for (let x = -118; x < 118; x += 3) b.add(dash, '#ffffff', x, 0.025, 18, { rx: -HP })
    for (const z of [15.52, 20.48]) b.add(new T.BoxGeometry(260, 0.1, 0.12), '#c4bba9', 0, 0.03, z)
    this.group.add(b.mesh())
    this.deck = flat(LAND.w, LAND.d, LAND.x, LAND.z, 0, new T.MeshLambertMaterial({ map: this.upperMap, transparent: true, alphaTest: 0.5 }))
  }

  /** 그래픽 장치에 올린 그림은 메모리에서 비운다 (한 장에 약 28MB) */
  private readonly release = (c: HTMLCanvasElement) => () => {
    c.width = c.height = 1
  }

  /** 땅과 보는 층의 바닥을 다시 그린다. f가 없으면 건물 밖 */
  paint(plan: Plan3d, f: Floor3d | null, surfaces: Surfaces) {
    const isUpper = f !== null && f.floor > 1
    // 비워 둔 그림판을 다시 편다 (크기를 정하면 깨끗이 지워진다)
    for (const c of isUpper ? [this.land, this.upper] : [this.land]) {
      c.width = LAND.w * PX
      c.height = LAND.d * PX
    }
    const X = (x: number) => (x - LAND.x + LAND.w / 2) * PX
    const Z = (z: number) => (z - LAND.z + LAND.d / 2) * PX
    const fill = (g: CanvasRenderingContext2D, r: Rect, name: TileName) => {
      g.fillStyle = g.createPattern(this.tiles[name], 'repeat') ?? '#ffffff'
      g.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * PX, (r[3] - r[1]) * PX)
    }
    const g = this.land.getContext('2d')
    const u = this.upper.getContext('2d')
    if (!g || !u) return
    fill(g, [-40, -40, 60, 40], 'lawn')
    const [gx, gz] = plan.gate
    fill(g, [gx - 1.5, gz, gx + 1.5, ROAD_Z], 'pave')
    if (hasParking(plan)) {
      g.fillStyle = '#e1e5ea'
      g.fillRect(X(-15.3), Z(1), 8.4 * PX, 6 * PX)
      g.fillRect(X(-12.6), Z(7), 2.6 * PX, 6.8 * PX)
      g.fillStyle = '#ffffff'
      for (let i = 0; i < 5; i++) g.fillRect(X(-15.1 + i * 1.98), Z(1.3), 0.09 * PX, 2.9 * PX)
    }
    for (const r of plan.floors[0].foot) {
      g.fillStyle = '#d3d8e0'
      g.fillRect(X(r[0] - 0.35), Z(r[1] - 0.35), (r[2] - r[0] + 0.7) * PX, (r[3] - r[1] + 0.7) * PX)
    }
    if (f) {
      const to = f.floor > 1 ? u : g
      const tileOf = (zone: string, base: TileName) => {
        const id = surfaces[zone]?.floor
        return id && id in this.tiles ? (id as TileName) : base
      }
      for (const r of f.foot) fill(to, r, tileOf(hallId(f.floor), HALLS[f.floor] ?? 'wood'))
      for (const r of f.rooms) fill(to, r.r, tileOf(roomKey(f.floor, r), floorTile[r.kind]))
    }
    this.landMap.needsUpdate = true
    // 1층·건물 밖에서는 위층 바닥을 그래픽 장치에서도 내린다
    if (isUpper) this.upperMap.needsUpdate = true
    else this.upperMap.dispose()
    this.deck.visible = isUpper
  }

  private roof(r: Rect, y: number) {
    const w = r[2] - r[0]
    const d = r[3] - r[1]
    const key = `${w},${d}`
    let m = this.roofs.get(key)
    if (!m) this.roofs.set(key, (m = tiledMaterial(this.tiles.roof, w, d)))
    const o = new T.Mesh(new T.PlaneGeometry(w, d), m)
    o.rotation.x = -HP
    o.position.set((r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2)
    o.receiveShadow = true
    return o
  }

  /** 겉에서 본 한 층: 겉벽 + 위에 층이 없는 자리의 난간 + 지붕 */
  facade(plan: Plan3d, floor: number): T.Group {
    const { K } = this
    const g = new T.Group()
    const foot = plan.floors[floor - 1].foot
    const above = plan.floors[floor]?.foot ?? []
    g.position.y = (floor - 1) * FLOOR_H
    const owner = (x: number, z: number) => (insideFoot(foot, x, z) ? '-' : null)
    for (const e of scanWalls(owner, new Set(floor === 1 ? entryCells(plan) : []))) {
      if (e.side === 'g') continue
      g.add(placeOn(K.facadeWall(plan.skin, e.n, FLOOR_H, Math.abs(e.x + e.z * 3), { awning: plan.skin === 'brick' && floor === 1 && e.side === 'S' && e.n > 4 }), e, TURN[e.side]))
    }
    const covered = new Set<string>()
    const isUnder = (x: number, z: number) => insideFoot(foot, x, z) && insideFoot(above, x, z)
    for (let x = SCAN.x0; x < SCAN.x1; x++)
      for (let z = SCAN.z0; z < SCAN.z1; z++) {
        if (isUnder(x, z) || isUnder(x, z - 1)) covered.add(`h${x},${z}`)
        if (isUnder(x, z) || isUnder(x - 1, z)) covered.add(`v${x},${z}`)
      }
    for (const e of scanWalls(owner, covered)) {
      if (e.side === 'g') continue
      const o = placeOn(K.parapet(plan.skin, e.n), e, TURN[e.side])
      o.position.y = FLOOR_H
      g.add(o)
    }
    const b = new K.Bits()
    for (const r of foot) {
      b.add(new T.BoxGeometry(r[2] - r[0], 0.12, r[3] - r[1]), '#d9d2c4', (r[0] + r[2]) / 2, FLOOR_H - 0.09, (r[1] + r[3]) / 2)
      g.add(this.roof(r, FLOOR_H - 0.022))
    }
    g.add(b.mesh())
    return g
  }

  dispose() {
    this.landMap.dispose()
    this.upperMap.dispose()
    for (const m of this.roofs.values()) {
      m.map?.dispose()
      m.dispose()
    }
  }
}

/** 지은 방이 주차장에 걸리면 주차장을 없앤다 */
const hasParking = (p: Plan3d) => p.level >= 10 && !p.floors[0].foot.some((r) => overlaps(r, PARKING))

type Item = readonly [x: number, z: number, name: string, ry?: number, r?: number, ...args: unknown[]]
const YARD: Item[] = [
  [-10.6, 5.4, 'pond', 0.3, 1.5], [-13.6, 9.4, 'gazebo', 0, 1.5], [-10.6, 2, 'picnic', 0, 0.9], [-7, 8, 'bench', -HP, 0.6], [-13.2, 5, 'lamp', 0, 0.3], [-7, 2, 'maple', 0, 0.5],
  [-8.4, 11.6, 'tulips', 0, 0.3], [-10.4, 11.6, 'lavender', 0, 0.3], [-6.6, 5, 'topiary', 0, 0.3], [17.4, 10.4, 'picnic', 0.2, 0.9, '#f7c9b6'], [15, 11.6, 'lamp', 0, 0.3], [19.6, 6, 'hoop', -HP, 0.7],
  [16.6, -11.4, 'smallFountain', 0, 0.9], [19.6, -8.4, 'ginkgo', 0, 0.5], [14.6, -5, 'gardenBed', HP, 0.8], [19.8, -2.4, 'maple', 0, 0.5], [17, 2, 'trampoline', 0, 0.9], [14.8, 6, 'bikeRack', HP, 0.8],
  [28.8, -6.6, 'gazebo', 0, 1.5], [27, -10.6, 'picnic', 0.2, 0.9], [30.4, -11.4, 'pine', 0, 0.5], [27, 4.6, 'fountain', 0, 2.3], [23.4, 1.6, 'bench', 0.6, 0.6], [30.6, 11.4, 'maple', 0, 0.5],
  [22.4, 11.2, 'picnic', 0, 0.9, '#f7c9b6'], [2.7, 11.4, 'bench', 0, 0.6], [-5.5, 11.4, 'bench', 0, 0.6], [7, 10.6, 'gardenBed', 0, 0.8], [10.4, 10.4, 'maple', 0, 0.5],
  [-7.4, -6, 'maple', 0, 0.5], [-7.4, 0, 'topiary', 0, 0.35],
  // 산 땅 1: 정원
  [-30, -2, 'fountain', 0, 2.3], [-30, -9.4, 'gazebo', 0, 1.5], [-30, 3.4, 'roseArch', 0, 0.8], [-30.4, 8.4, 'pond', 0, 1.6], [-32.8, 1.6, 'tulips', 0, 0.3], [-32.8, 2.8, 'lavender', 0, 0.3], [-27.4, 1.6, 'lavender', 0, 0.3], [-27.4, 2.8, 'tulips', 0, 0.3],
  [-32.8, -5.4, 'gardenBed', HP, 0.8], [-27.2, -5.4, 'gardenBed', HP, 0.8], [-32.6, -11.8, 'blossom', 0, 0.5], [-27.4, -11.8, 'blossom', 0, 0.5], [-27.4, 6.4, 'bench', -HP, 0.6], [-27.2, 10.8, 'ginkgo', 0, 0.5], [-32.8, 11.4, 'maple', 0, 0.5], [-30, 11.6, 'lamp', 0, 0.3],
  // 산 땅 2: 주차장
  [-35.2, -10.6, 'charger', 0, 0.3], [-35.2, 2.2, 'bikeRack', HP, 0.8], [-41.8, 11.2, 'lamp', 0, 0.3], [-35.2, 11.2, 'lamp', 0, 0.3], [-38.5, 11, 'kiosk', 0, 1.2], [-41.8, -13, 'topiary', 0, 0.3], [-35.2, -13, 'topiary', 0, 0.3],
  // 산 땅 3: 별관
  [-45.2, 1.2, 'topiary', 0, 0.3], [-49, 1.2, 'topiary', 0, 0.3], [-50.4, 5.4, 'picnic', 0.2, 0.9], [-44.4, 6.4, 'parasol', 0, 0.9], [-50.4, 10.4, 'blossom', 0, 0.5], [-44.4, 10.8, 'maple', 0, 0.5], [-47.4, 11.6, 'lamp', 0, 0.3], [-50.6, 1.6, 'flowers', 0, 0.3], [-43.9, 2, 'flowers', 0, 0.3],
]
/** 산 땅의 주차장 자리와 별관 자리 */
const LOT_PARK: Rect = [-42.6, -11.6, -36, 9.4]
const ANNEX: Rect = [-51.2, -7.2, -43.8, -0.8]
/** 주차장 자리에는 마당 물건을 두지 않는다 */
const PARKING: Rect = [-16, 0, -6.4, 13]

export interface Outdoors {
  /** 바깥 물건을 겹쳐 놓을 수 없는 자리 */
  blocks: Rect[]
  group: T.Group
  solids: Solid[]
  cars: T.Object3D[]
}

/** 회사 땅과 동네. 배치가 바뀔 때만 다시 만든다 */
export function buildOutdoors(K: Models, plan: Plan3d): Outdoors {
  const group = new T.Group()
  const solids: Solid[] = []
  const cars: T.Object3D[] = []
  const blocks: Rect[] = []
  const [lx0, lz0, lx1, lz1] = plan.lot
  const add = (o: T.Object3D, x: number, z: number, ry = 0, s = 1) => {
    o.position.set(x, 0, z)
    o.rotation.y = ry
    o.scale.setScalar(s)
    group.add(o)
    return o
  }
  const [gx, gz] = plan.gate
  add(K.build.entrance(plan.level > 1, plan.level), gx, gz)

  if (hasParking(plan))
    [['#e5604d', 0], ['#f4efe6', 1], ['#4fa96b', 3]].forEach(([c, i]) => {
      add(K.build.car(c), -14.1 + Number(i) * 1.98, 2.8, HP)
      solids.push([-14.1 + Number(i) * 1.98, 3, 1.3])
    })

  buildLand()
  // 먼 건물, 길가 가게, 길 건너 공원
  const FAR = [[-30, -26, 7, 6, 6, '#e9c9a4'], [-20, -27, 6, 4.5, 5, '#eef2f7'], [-9, -28, 8, 7, 5, '#f8f8fa'], [4, -28, 7, 5, 5, '#eff2f6'], [16, -28, 6, 8, 6, '#e6eef8'], [28, -27, 8, 5.5, 6, '#f6f7fa'], [43, -20, 6, 6, 7, '#eceff6'], [-36, -12, 6, 5, 7, '#f1f5f4']] as const
  // 넓힌 땅에 걸리는 건물은 뺀다
  FAR.forEach(([x, z, w, h, d, c], i) => (overlaps([x - w / 2, z - d / 2, x + w / 2, z + d / 2], [lx0 - 1, lz0 - 1, lx1 + 1, lz1]) ? null : add(K.build.tower(w, h, d, c, i + 2), x, z)))
  const C = ['#5B9BEF', '#f0a08c', '#8dc09a', '#f2c94c', '#b7a9e6']
  for (const s of [-1, 1]) {
    let x = (s < 0 ? lx0 : lx1) + s * 3.6
    for (let i = 0; i < 6 && x > -47 && x < 53; i++, x += s * 6.1) {
      const k = i + (s > 0 ? 2 : 0)
      add(K.build.shopHouse(5, [2.6, 3.7, 2.6, 3.3][k % 4], C[k % 5], k), x, 10.4)
      add(K.build.house(C[(k + 2) % 5], k), x, 0)
      if (Math.abs(x) < 34) add(K.build.house(C[(k + 4) % 5], k + 3), x, -10)
    }
  }
  const PARK = [['gazebo', -7, 32.2, 0, 1.3], ['pond', 8.5, 32.4, 0, 1.9], ['swing', -18.6, 26, 0.2, 1.1], ['slide', -21.6, 32, 0.8, 1.1], ['picnic', 5, 25.6, 0.2, 1], ['kiosk', 12.6, 25, Math.PI, 1], ['foodTruck', 21, 24.6, Math.PI, 1.05], ['smallFountain', 1, 28.6, 0, 1.3], ['busStop', 14.5, 22.9, Math.PI, 1]] as const
  for (const [name, x, z, ry, s] of PARK) add(make(K, name), x, z, ry, s)
  for (const x of [-20, -9, 7, 18, 29]) add(K.build.lamp(), x, 15.1)

  scatterTrees(K, group, plan)
  for (const [c, z, dir, x] of [['#e5604d', 16.8, 1, -14], ['#4d8fd1', 19.2, -1, 9], ['#ffd23f', 16.8, 1, 24], ['bus', 19.2, -1, 34], ['#8dc09a', 19.2, -1, -20]] as const) {
    const o = add(c === 'bus' ? K.build.bus() : K.build.car(c), x, z, dir > 0 ? 0 : Math.PI)
    o.userData.dir = dir
    cars.push(o)
  }
  return { group, solids, cars, blocks }

  /** 산 땅: 정원길, 주차장, 별관 */
  function buildLand() {
    const b = new K.Bits()
    const flat = (r: Rect, color: string, y = 0.012) => b.add(new T.BoxGeometry(r[2] - r[0], 0.02, r[3] - r[1]), color, (r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2)
    const has = (edge: number) => lx0 <= edge
    if (!has(LAND_EDGES[0])) return
    // 정문 앞길에서 산 땅까지 잇는 길
    flat([lx0 + 1.2, 12.1, gx - 1.5, 12.9], '#eceae4')
    flat([-33, -4.6, -27, 0.6], '#eceae4')
    if (has(LAND_EDGES[1])) {
      const [a, c, d, e] = LOT_PARK
      flat(LOT_PARK, '#dde2e8')
      flat([(a + d) / 2 - 1.2, e, (a + d) / 2 + 1.2, 12.1], '#dde2e8')
      for (let i = 0; i <= 8; i++) for (const s of [a + 0.1, d - 2.5]) flat([s, c + 0.6 + i * 2.4 - 0.04, s + 2.4, c + 0.6 + i * 2.4 + 0.04], '#ffffff', 0.018)
      ;[['#5B9BEF', 0, 0], ['#f2c94c', 0, 2], ['#ffffff', 0, 3], ['#8dc09a', 1, 1], ['#f0a08c', 1, 4], ['#b7a9e6', 0, 6], ['#dfe6ef', 1, 6]].forEach(([color, side, row]) => add(K.build.car(color), side ? d - 1.3 : a + 1.3, c + 1.8 + Number(row) * 2.4, side ? 0 : Math.PI))
      blocks.push(LOT_PARK)
    }
    if (has(LAND_EDGES[2])) {
      const [a, c, d, e] = ANNEX
      add(K.build.annex(), (a + d) / 2, (c + e) / 2)
      flat([(a + d) / 2 - 0.2, e, (a + d) / 2 + 1, 12.1], '#eceae4')
      blocks.push(ANNEX)
    }
    const m = b.mesh()
    m.castShadow = false
    group.add(m)
  }
}

export interface Yard {
  group: T.Group
  solids: Solid[]
  movables: Movable[]
}

/** 마당의 물건: 놓은 것 + 처음부터 있던 것 (치우거나 옮길 수 있다) */
export function buildYard(K: Models, plan: Plan3d, doc: Office3dDoc): Yard {
  const group = new T.Group()
  const movables = doc.items.filter((i) => i.floor === 0 && isShown(plan, i)).flatMap((i) => buildItem(K, i) ?? [])
  const [lx0, lz0, lx1, lz1] = plan.lot
  const [gx, gz] = plan.gate
  const isClear = (x: number, z: number, r: number) =>
    !plan.floors[0].foot.some((q) => x > q[0] - r - 0.3 && x < q[2] + r + 0.3 && z > q[1] - r - 0.3 && z < q[3] + r + 0.3) &&
    !(Math.abs(x - gx) < 1.6 + r && z > gz - 1) &&
    x > lx0 + r * 0.5 && x < lx1 - r * 0.5 && z > lz0 + r * 0.5 && z < lz1 - r * 0.5
  YARD.forEach(([x, z, name, ry = 0, r = 0.5, ...args], i) => {
    const key = baseKey('yard', String(i))
    const saved = doc.base[key]
    if (saved === 'off') return
    const moved = saved && isShown(plan, { floor: 0, x: saved.x, z: saved.z }) ? saved : null
    if (!moved && (!isClear(x, z, r) || (hasParking(plan) && insideFoot([PARKING], x, z)))) return
    const ref = [name, ...args] as unknown as ModelRef
    const spot = moved ?? { x, z, rot: (((Math.round(ry / HP) % 4) + 4) % 4) as 0 | 1 | 2 | 3 }
    const rect = rectOf(spot.x, spot.z, spot.rot, footOf(K, ref).size)
    if (!moved && movables.some((m) => !m.isFlat && overlaps(m.r, rect))) return
    const o = make(K, ...ref)
    o.position.set(spot.x, 0, spot.z)
    o.rotation.y = moved ? moved.rot * HP : ry
    o.updateMatrixWorld(true)
    movables.push({ key, ref, floor: 0, spot, r: rect, isFlat: false, o, box: boundsOf(o), solids: moved ? solidsOf(rect) : [[x, z, r]] })
  })
  for (const m of movables) group.add(m.o)
  return { group, solids: movables.flatMap((m) => m.solids), movables }
}

function scatterTrees(K: Models, to: T.Group, plan: Plan3d) {
  const r = K.seeded(7)
  const [x0, z0, x1, z1] = plan.lot
  const spots: Record<string, number[][]> = {}
  const put = (kind: string, x: number, z: number, s: number) => (spots[kind] ??= []).push([x, z, s])
  const KINDS = ['oak', 'pine', 'birch', 'bush', 'maple', 'ginkgo']
  for (let i = 0; i < 230; i++) {
    const x = -46 + r() * 102
    const z = -25 + r() * 8
    put(KINDS[i % KINDS.length], x, z, 0.8 + r() * 0.5)
  }
  for (let i = 0; i < 60; i++) put(KINDS[i % KINDS.length], -44 + r() * 98, 35 + r() * 5, 0.85 + r() * 0.35)
  for (let x = x0 + 1; x < x1; x += 2.4) put('bush', x, z0 - 0.5, 0.8)
  for (let z = z0 + 1; z < z1; z += 2.4) for (const x of [x0 - 0.4, x1 + 0.4]) put('bush', x, z, 0.8)
  for (let x = -45; x < 55; x += 6.5) put('birch', x, 22.9, 1)
  const at = new T.Object3D()
  for (const [kind, list] of Object.entries(spots)) {
    const m = new T.InstancedMesh(K.plant[kind](6).geo(), K.mat, list.length)
    list.forEach(([x, z, s], i) => {
      at.position.set(x, 0, z)
      at.rotation.y = x * 7 + z * 3
      at.scale.setScalar(s)
      at.updateMatrix()
      m.setMatrixAt(i, at.matrix)
    })
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    to.add(m)
  }
}

/** 옥상 정원 — 맨 위층 지붕에 쉬는 자리를 놓는다 (건물 밖에서 내려다볼 때만 그린다) */
export function buildRoofGarden(K: Models, plan: Plan3d): T.Group {
  const g = new T.Group()
  const [x0, z0, x1, z1] = plan.floors[plan.floors.length - 1].foot[0]
  const z = (z0 + z1) / 2
  const row: Item[] = [[0, z, 'gazebo'], [0, z - 1.4, 'picnic', 0.2], [0, z + 1.2, 'gardenBed'], [0, z, 'maple'], [0, z + 0.6, 'bench'], [0, z - 0.8, 'topiary'], [0, z, 'picnic', 0, 0.9, '#f7c9b6'], [0, z + 1, 'tulips'], [0, z - 0.6, 'ginkgo']]
  const step = 3
  const n = Math.min(row.length, Math.floor((x1 - x0 - 2) / step))
  for (let i = 0; i < n; i++) {
    const [, iz, name, ry = 0, , ...args] = row[i]
    const o = make(K, name, ...args)
    o.position.set(x0 + 2 + i * step, 0, iz)
    o.rotation.y = ry
    g.add(o)
  }
  g.position.y = plan.floors.length * FLOOR_H
  return g
}
