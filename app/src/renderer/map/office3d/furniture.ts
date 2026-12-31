// 3D 사무실의 가구 — 방 종류마다 저절로 놓고, 직원이 앉거나 설 자리와 눌러서 기능을 여는 물건을 함께 돌려준다
import * as T from 'three'
import { TOYS, toySpots, type PlacedToy } from './toys3d'
import type { Office3dDoc, Placed3d, Rot4, Spot3d } from '@shared/office3d'
import type { View } from '@/store'
import { freeObject } from './batch'
import { baseKey, roomKey, checkSpot, isShown, overlaps, rectOf, type Block3d } from './build3d'
import { isFlatItem, modelRefOf, SITS, type ModelRef } from './catalog3d'
import { gearChair, gearDeskParts, LIFT_DROP, SWING_TOP, WALKING_DESK, WALKING_Y } from './gear3d'
import { footOf, make } from './make3d'
import type { Models } from './models'
import { boundsOf } from './motion3d'
import type { Point, Solid } from './nav3d'
import { insideFoot, isTheme, islandCount, type Floor3d, type Plan3d, type Rect, type Room3d } from './plan3d'

const HP = Math.PI / 2
const PLAIN = '#8fa3bf'
const CAFE_LINE = 3
/** 탁구대 끝에서 서는 거리 */
const PONG_REACH = 1.62
const GOLD = '#e6c36a'

/** 앉거나 서는 자리. exit = 걸어와서 앉기 직전에 서는 곳 */
export interface Seat {
  /** queue = 커피 줄, pong·arcade·run = 놀이, read = 책장 앞 */
  kind: 'desk' | 'meet' | 'boss' | 'sofa' | 'bean' | 'cafe' | 'stand' | 'queue' | 'pong' | 'arcade' | 'run' | 'read'
  x: number
  z: number
  ry: number
  /** 앉는 높이. 없으면 선다 */
  sitY?: number
  /** 제 책상에 놓인 산 책상·의자 */
  gear?: { desk?: string; chair?: string }
  /** 직원과 함께 움직이는 의자와 책상 윗부분 (제 책상만) */
  rig?: Rig
  /** 서 있는 높이 (러닝머신 위) */
  y?: number
  exit: Point
}
export interface Rig {
  /** 걷는 책상에는 의자가 없다 */
  chair: T.Object3D | null
  home: Spot
  /** 오르내리는 책상의 윗부분 */
  top: T.Object3D | null
  /** 올려 두었는지와 지금 높이(0~1), 의자를 뒤로 민 정도(0~1) */
  isUp: boolean
  up: number
  back: number
  /** 높이를 다시 바꿀 때까지 남은 초 */
  wait: number
  /** 매단 의자가 흔들리는 축의 높이 (0이면 바닥) */
  pivot: number
  /** 의자째 도는 각도·앞뒤로 기운 각도의 목표와 지금 값 */
  aim: { turn: number; tip: number }
  turn: number
  tip: number
}
/** 누르면 기능 창이 열리는 물건 */
export interface Prop3d {
  view: View
  o: T.Object3D
  /** 이름표 높이 */
  y: number
}
/** 놓인 물건을 보러 가는 곳: 화분에 물 주기, 구경, 간식, 동물 쓰다듬기 */
export type Sight3d = 'water' | 'view' | 'snack' | 'pet'
/** 직원이 잠깐 들르는 곳 */
export interface Stop3d {
  act: 'coffee' | 'cooler' | 'printer' | 'shelf' | 'whiteboard' | 'vending' | Sight3d
  at: Point
  ry: number
}
export interface RoomSeats {
  desks: Seat[]
  others: Seat[]
}
/** 꾸미기에서 고르고 옮길 수 있는 물건: 놓은 가구(uid)와 처음부터 있던 것(방/이름번호) */
export interface Movable {
  key: string
  /** 놓은 가구의 물건 번호. 처음부터 있던 것은 없다 */
  itemId?: string
  ref: ModelRef
  floor: number
  spot: Spot3d
  r: Rect
  isFlat: boolean
  o: T.Object3D
  box: T.Box3
  solids: Solid[]
}
export interface Furnished {
  movables: Movable[]
  /** 옮길 수 없는 물건이 차지한 자리 */
  blocks: Block3d[]
  group: T.Group
  solids: Solid[]
  seats: Map<string, RoomSeats>
  props: Prop3d[]
  /** 비서가 설 곳 (1층 로비에만) */
  secretary: Spot | null
  stops: Stop3d[]
  /** 직원과 함께 움직이는 의자·책상 윗부분 */
  rigs: Rig[]
  /** 탁구공 — 둘이 칠 때만 보인다 */
  balls: { roomId: string; o: T.Object3D; from: Point; to: Point }[]
  /** 놓아 준 놀이 기구 */
  toys: PlacedToy[]
  /** 회의실 화면 덮개 — 회의가 없을 때만 보인다 */
  screenOff: T.Object3D | null
  /** 이달의 직원 액자의 이름표 자리 */
  framePoint: T.Vector3 | null
  /** 로비 데스크 위, 새 신문을 놓는 자리 */
  paperPoint: T.Vector3 | null
  /** 진열대에 놓인 결과물 */
  shelfSlots(): readonly { id: string; o: T.Object3D }[]
  /** 물건에 보이는 숫자만 바꾼다 (방은 다시 짓지 않는다) */
  setCounts(counts: PropCounts): void
}
/** 물건에 보이는 숫자 */
export interface PropCounts {
  inbox: number
  memo: number
  /** 오늘 (달력) */
  date: readonly [month: number, day: number]
  board: readonly [label: string, n: number, bg: string, fg: string][]
  /** 진열대에 놓을 최근 결과물 (새것부터) */
  shelf: readonly ShelfItem[]
}
export interface ShelfItem {
  id: string
  kind: 'screen' | 'doc' | 'file' | 'report'
}

export const SHELF_ROW = 4
/** 진열대 단의 높이와 앞뒤 자리 (위에서부터) */
const SHELF_TIERS = [[0.94, -0.26], [0.6, 0.06], [0.26, 0.38]] as const
export const SHELF_MAX = SHELF_ROW * SHELF_TIERS.length
const SHELF_COLORS = ['#5b93dc', '#f2a65a', '#6fbf9a', '#e28aa0', '#9a86d8']
/** 결과물 하나: 화면은 작은 모니터, 문서는 세운 책, 파일은 서류함, 보고는 종이 꽂이 */
function shelfItem(K: Models, kind: ShelfItem['kind'], i: number): T.Object3D {
  const { box, cyl, slab } = K.geo
  const b = new K.Bits()
  const color = SHELF_COLORS[i % SHELF_COLORS.length]
  if (kind === 'screen') b.add(box(0.36, 0.25, 0.03, 0.012), '#eef1f5', 0, 0.2, 0).add(box(0.31, 0.2, 0.01, 0.006), color, 0, 0.2, 0.018).add(box(0.18, 0.025, 0.01, 0.004), '#ffffff', -0.03, 0.24, 0.025).add(box(0.24, 0.018, 0.01, 0.004), '#ffffff', 0, 0.19, 0.025).add(cyl(0.02, 0.02, 0.08, 8), '#c9d0d8', 0, 0.05, 0).add(slab(0.18, 0.1, 0.015, 0.03), '#c9d0d8', 0, 0.01, 0)
  else if (kind === 'doc') b.add(box(0.24, 0.31, 0.05, 0.01), color, 0, 0.16, 0, { rx: -0.12 }).add(box(0.14, 0.03, 0.01, 0.004), '#ffffff', 0, 0.22, 0.034, { rx: -0.12 }).add(box(0.09, 0.02, 0.01, 0.004), '#ffffff', 0, 0.17, 0.037, { rx: -0.12 })
  else if (kind === 'file') for (let k = 0; k < 3; k++) b.add(box(0.08, 0.29, 0.22, 0.01), SHELF_COLORS[(i + k) % SHELF_COLORS.length], -0.1 + k * 0.1, 0.15, 0).add(box(0.04, 0.09, 0.01, 0.004), '#ffffff', -0.1 + k * 0.1, 0.19, 0.112)
  else b.add(box(0.26, 0.3, 0.02, 0.006), '#ffffff', 0, 0.17, 0, { rx: -0.16 }).add(box(0.18, 0.025, 0.01, 0.004), color, 0, 0.25, 0.006, { rx: -0.16 }).add(box(0.18, 0.015, 0.01, 0.004), '#c3ccd6', 0, 0.19, 0.014, { rx: -0.16 }).add(box(0.18, 0.015, 0.01, 0.004), '#c3ccd6', 0, 0.14, 0.02, { rx: -0.16 }).add(slab(0.24, 0.12, 0.02, 0.02), '#c9a77c', 0, 0.01, 0)
  return b.mesh()
}

/** 물건 앞 d칸, 옆으로 side칸 */
/** 책상 의자에 앉는 높이, 서서 일할 때 의자를 뒤로 미는 거리 */
export const SEAT_Y = -0.03
const PUSHED = 0.46
/** 앞뒤로 흔들릴 때 의자와 직원이 앞으로 나가는 거리 */
export const swingOf = (r: Rig) => -r.pivot * Math.sin(r.tip)
/** 지금 값대로 의자와 책상 윗부분을 놓는다 */
export function poseRig(r: Rig) {
  if (r.top) r.top.position.y = (r.up - 1) * LIFT_DROP
  const o = r.chair
  if (!o) return
  const d = swingOf(r)
  const [x, z] = inFrontOf(r.home, d - r.back * PUSHED)
  o.position.set(x, 0, z)
  o.rotation.set(r.tip, r.home.ry + r.turn, 0)
  const still = o.userData.still as T.Object3D | undefined
  still?.position.set(0, -d * Math.sin(r.tip), -d * Math.cos(r.tip))
  still?.rotation.set(-r.tip, 0, 0)
}
/** 보러 갈 만한 물건 (모형 이름) */
const SIGHTS: Record<Sight3d, readonly string[]> = {
  water: ['pot', 'cactus', 'flowerVase', 'monstera', 'tree', 'topiary', 'plantShelf', 'planter', 'blossom', 'blossomPot', 'maple'],
  view: ['aquarium', 'fishbowl', 'tvSet', 'globe', 'holoGlobe', 'trophyCase', 'trophy', 'goldStatue', 'dino', 'rocket', 'robot', 'telescope', 'jukebox', 'lavaLamp', 'diamond', 'hallOfFame', 'planetarium', 'xmasTree', 'snowman', 'magazine', 'gacha'],
  snack: ['snackBasket', 'miniFridge', 'fridge', 'popcorn', 'iceFridge', 'juiceBar', 'saladBar', 'sushiBelt', 'cottonCandy', 'coldBrew', 'kitchen', 'bunCart'],
  pet: ['dogBed', 'catTower', 'parrot'],
}
const SIGHT_OF = new Map((Object.keys(SIGHTS) as Sight3d[]).flatMap((k) => SIGHTS[k].map((m) => [m, k] as const)))
/** 벽에서 떨어져 서는 거리 */
const WALL_ROOM = 0.4
export const inFrontOf = (o: { x: number; z: number; ry: number }, d: number, side = 0): Point => [o.x + Math.sin(o.ry) * d + Math.cos(o.ry) * side, o.z + Math.cos(o.ry) * d - Math.sin(o.ry) * side]

/** 물건이 막는 자리를 동그라미로 — 긴 물건은 여러 개로 잇는다 */
export function solidsOf(r: Rect): Solid[] {
  const w = r[2] - r[0]
  const d = r[3] - r[1]
  const q = Math.min(w, d) / 2 + 0.12
  const n = Math.max(1, Math.ceil(Math.max(w, d) / Math.max(0.5, Math.min(w, d))))
  return Array.from({ length: n }, (_, i): Solid => {
    const at = (i + 0.5) / n
    return w > d ? [r[0] + w * at, (r[1] + r[3]) / 2, q] : [(r[0] + r[2]) / 2, r[1] + d * at, q]
  })
}
const rotOf = (ry: number) => ((((Math.round(ry / HP) % 4) + 4) % 4) as Rot4)

/** 놓은 물건 하나를 그림으로 */
export function buildItem(K: Models, i: Placed3d): Movable | null {
  const ref = modelRefOf(i.itemId)
  if (!ref) return null
  const isFlat = isFlatItem(i.itemId)
  const r = rectOf(i.x, i.z, i.rot, footOf(K, ref).size)
  const o = placeRef(K, ref, i)
  return { key: i.uid, itemId: i.itemId, ref, floor: i.floor, spot: { x: i.x, z: i.z, rot: i.rot }, r, isFlat, o, box: boundsOf(o), solids: isFlat ? [] : solidsOf(r) }
}
/** 모형의 한가운데가 놓은 자리에 오게 둔다 */
export function placeRef(K: Models, ref: ModelRef, at: Spot3d): T.Group {
  const { middle } = footOf(K, ref)
  const o = make(K, ...ref)
  o.position.set(-middle[0], 0, -middle[1])
  const g = new T.Group().add(o)
  g.position.set(at.x, 0, at.z)
  g.rotation.y = at.rot * HP
  g.updateMatrixWorld(true)
  return g
}

export interface Decor3d {
  doc: Office3dDoc
  gearOf: (staffId: string) => { desk?: string; chair?: string } | undefined
  /** 이달의 직원 액자. 아직 없으면 null */
  frame?: (() => T.Object3D) | null
}
export interface Spot {
  x: number
  z: number
  ry: number
}

export function furnish(K: Models, plan: Plan3d, f: Floor3d, colorOf: (teamId: string) => string | undefined, counts: PropCounts, { doc, gearOf, frame }: Decor3d): Furnished {
  const group = new T.Group()
  const solids: Solid[] = []
  const seats = new Map<string, RoomSeats>()
  const props: Prop3d[] = []
  let secretary: Spot | null = null
  const stops: Stop3d[] = []
  const rigs: Rig[] = []
  const movables: Movable[] = []
  const blocks: Block3d[] = []
  const balls: Furnished['balls'] = []
  let framePoint: T.Vector3 | null = null
  let paperPoint: T.Vector3 | null = null
  let screenOff: T.Object3D | null = null
  let shelf: { g: T.Group; rack: T.Object3D; slots: { id: string; o: T.Object3D }[] } | null = null
  /** 지금 꾸미는 방과, 같은 물건이 몇 번째인지 */
  let room: Room3d | null = null
  /** 직원 수에 따라 있고 없는 책상 자리의 물건은 자리 이름을 따로 붙인다 — 다른 물건의 번호가 밀리지 않게 */
  let slot = ''
  const counted = new Map<string, number>()

  const put = <O extends T.Object3D>(o: O, x: number, z: number, ry = 0): O => {
    o.position.set(x, 0, z)
    o.rotation.y = ry
    group.add(o)
    return o
  }
  const block = (x: number, z: number, w: number, d: number) => blocks.push({ r: rectOf(x, z, 0, [w, d]), isFlat: false })

  // 놓은 가구를 먼저 둔다 — 처음부터 있던 물건이 비켜난다
  const placed = doc.items.filter((i) => i.floor === f.floor && isShown(plan, i)).flatMap((i) => buildItem(K, i) ?? [])
  for (const m of placed) {
    movables.push(m)
    solids.push(...m.solids)
    group.add(m.o)
  }

  /** 옮기거나 치울 수 있는 기본 물건. 치웠거나 들어갈 자리가 없으면 null. r = 걸어서 못 지나는 반지름('box'면 네모 그대로) */
  const thing = (name: string, x: number, z: number, ry = 0, r: number | 'box' = 0.6, ...args: (string | number)[]): Spot | null => {
    if (!room) return null
    const id = slot + name
    const n = counted.get(id) ?? 0
    counted.set(id, n + 1)
    const key = baseKey(roomKey(f.floor, room), `${id}${n}`)
    const saved = doc.base[key]
    if (saved === 'off') return null
    const ref: ModelRef = [name, ...args]
    const { size } = footOf(K, ref)
    // 회사가 바뀌어 옮긴 자리가 벽이나 문에 걸리면 처음 자리로 둔다
    const moved = saved && !checkSpot(plan, f.floor, rectOf(saved.x, saved.z, saved.rot, size), false, []) ? saved : null
    const spot = moved ?? { x, z, rot: rotOf(ry) }
    const rect = rectOf(spot.x, spot.z, spot.rot, size)
    if (!moved && movables.some((m) => !m.isFlat && overlaps(m.r, rect, 0.05))) return null
    if ((room.isBuilt || isTheme(room.kind)) && !moved && checkSpot(plan, f.floor, rect, false, blocks)) return null
    const at = { x: spot.x, z: spot.z, ry: moved ? moved.rot * HP : ry }
    const o = put(make(K, ...ref), at.x, at.z, at.ry)
    o.updateMatrixWorld(true)
    const own: Solid[] = r === 'box' ? solidsOf(rect) : r ? [[at.x, at.z, r]] : []
    solids.push(...own)
    movables.push({ key, ref, floor: f.floor, spot, r: rect, isFlat: false, o, box: boundsOf(o), solids: own })
    return at
  }
  /** 기능이 달려 옮길 수 없는 물건. 지은 방에서는 들어갈 때만 놓는다 */
  const fixed = (name: string, x: number, z: number, ry = 0, r = 0.6, ...args: (string | number)[]): T.Object3D | null => {
    const rect = rectOf(x, z, rotOf(ry), footOf(K, [name, ...args]).size)
    if (room?.isBuilt && (checkSpot(plan, f.floor, rect, false, blocks) || movables.some((m) => !m.isFlat && overlaps(m.r, rect, 0.05)))) return null
    blocks.push({ r: rect, isFlat: false })
    if (r) solids.push([x, z, r])
    return put(make(K, name, ...args), x, z, ry)
  }
  const prop = (view: View, o: T.Object3D | null, y: number) => {
    // 같은 기능 물건이 여럿이면 처음 것만 창을 연다
    if (o && !props.some((p) => p.view === view)) props.push({ view, o, y })
  }
  const chair = (x: number, z: number, ry: number, color?: string) => put(K.build.chair(color), x, z, ry)
  const seatAt = (kind: Seat['kind'], x: number, z: number, ry: number, sitY: number, step: number): Seat => ({ kind, x, z, ry, sitY, exit: inFrontOf({ x, z, ry }, step) })
  /** 책상에서 일어나 서는 곳: 옆 통로. 벽에 붙은 책상은 의자 뒤로 일어난다 (옆이 벽 밖이 되지 않게) */
  const exitOf = (at: { x: number; z: number; ry: number }, side: number): Point => {
    const [a, b, c, d] = room?.r ?? [-Infinity, -Infinity, Infinity, Infinity]
    const isIn = ([x, z]: Point) => x > a + WALL_ROOM && x < c - WALL_ROOM && z > b + WALL_ROOM && z < d - WALL_ROOM
    const beside = inFrontOf(at, -0.12, 0.78 * side)
    const behind = inFrontOf(at, -0.85)
    return isIn(beside) ? beside : isIn(behind) ? behind : [Math.max(a + WALL_ROOM, Math.min(c - WALL_ROOM, beside[0])), Math.max(b + WALL_ROOM, Math.min(d - WALL_ROOM, beside[1]))]
  }
  /** 물건에 딸린 앉을 자리 */
  const sitOn = (list: Seat[], name: string, at: Spot | null) => {
    const sit = SITS[name]
    if (!sit || !at) return
    for (const [side, front, y] of sit.at) {
      const [x, z] = inFrontOf(at, front, side)
      list.push(seatAt(sit.kind, x, z, at.ry, y, sit.kind === 'bean' ? 0.75 : 0.7))
    }
  }
  const sofa = (list: Seat[], x: number, z: number, ry: number, color = '#5B93DC') => sitOn(list, 'sofa', thing('sofa', x, z, ry, 0.9, color))
  const bean = (list: Seat[], x: number, z: number, ry: number, color: string) => sitOn(list, 'beanbag', thing('beanbag', x, z, ry, 0.45, color))
  /** 노는 기구 앞에 선다 */
  const playOn = (list: Seat[], name: string, at: Spot | null) => {
    if (!at) return
    const stand = (kind: Seat['kind'], front: number, exit: number, y = 0) => {
      const [x, z] = inFrontOf(at, front)
      list.push({ kind, x, z, y, ry: at.ry + Math.PI, exit: inFrontOf(at, exit) })
    }
    if (name === 'arcade') stand('arcade', 0.72, 0.85)
    if (name === 'treadmill') stand('run', 0.12, 1.15, 0.19)
  }
  const stop = (act: Stop3d['act'], at: Spot | null, d: number) => at && stops.push({ act, at: inFrontOf(at, d), ry: at.ry + Math.PI })
  /** 서 있을 자리 — 의자가 모자랄 때 방 안 통로에 겹치지 않게 */
  const standing = (r: Room3d): Seat[] => {
    const out: Seat[] = []
    for (let z = r.r[3] - 1; z > r.r[1] + 0.8; z -= 1.1)
      for (let x = r.r[0] + 1; x < r.r[2] - 0.5; x += 1.1) if (!solids.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + 0.15)) out.push({ kind: 'stand', x, z, ry: ((x * 7 + z * 3) % 6) - 3, exit: [x, z] })
    return out
  }

  const work = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const w = c - a
    const color = (r.teamIds[0] && colorOf(r.teamIds[0])) || PLAIN
    const others: Seat[] = []
    const desks: Seat[] = []
    const n = islandCount(w)
    for (let i = 0; i < n; i++) {
      const x = a + ((i + 0.5) * w) / n
      const z = b + 3.25
      put(K.build.mat(3.1, 3.2, color), x, z)
      if (i * 4 >= r.seats) {
        // 책상이 필요 없는 자리는 함께 쓰는 소파
        slot = `i${i}-`
        sofa(others, x, z - 0.95, 0, '#5B93DC')
        thing('lowTable', x, z + 0.1, 0, 0.5)
        bean(others, x + 0.8, z + 1, -2.5, '#ffd23f')
        slot = ''
        continue
      }
      solids.push([x - 0.6, z, 1], [x + 0.6, z, 1], [x, z, 1])
      block(x, z, 2.6, 2.4)
      for (const s of [-1, 1])
        for (const q of [-1, 1]) {
          const k = desks.length
          const at = { x: x + q * 0.6, z: z + s * 0.72, ry: s < 0 ? 0 : Math.PI }
          const gear = gearOf(r.staffIds[k] ?? '')
          const isWalking = gear?.desk === WALKING_DESK
          const isEmpty = k >= r.staffIds.length
          const desk = gearDeskParts(K, gear?.desk)
          // 모션 데스크는 자리마다 올려 두었거나 내려 두었다
          const isRaised = !!desk?.top && k % 2 === 0
          put(desk?.o ?? K.build.desk('#f7f3ea', k, 0, color, isEmpty, 'chair'), at.x, at.z, at.ry)
          // 의자는 직원과 함께 돌고 흔들리므로 따로 둔다
          const chair = isWalking ? null : put(gearChair(K, gear?.chair) ?? K.build.desk('#f7f3ea', k, 0, color, isEmpty, 'desk'), at.x, at.z, at.ry)
          const rig: Rig | undefined = isEmpty ? undefined : { chair, home: at, top: desk?.top ?? null, isUp: isRaised, up: isRaised ? 1 : 0, back: isRaised ? 1 : 0, pivot: gear?.chair === 'chair-swing' ? SWING_TOP : 0, wait: 6 + ((k * 7) % 5) * 5, aim: { turn: 0, tip: 0 }, turn: 0, tip: 0 }
          if (rig) rigs.push(rig)
          for (const o of [chair, desk?.top]) if (o) o.rotation.order = 'YXZ'
          if (rig?.top) poseRig(rig)
          // 통로 쪽(섬 바깥)으로 일어난다
          desks.push({ kind: 'desk', ...at, sitY: isWalking || isRaised ? undefined : SEAT_Y, y: isWalking ? WALKING_Y : undefined, gear, rig, exit: exitOf(at, q * (s < 0 ? 1 : -1)) })
        }
    }
    stop('whiteboard', thing('whiteboard', c - 1.3, b + 0.5, 0, 0.8), 0.95)
    stop('shelf', thing('shelf', a + 1.2, b + 0.4, 0, 0.8, Math.abs(a) + 6), 0.8)
    if (w > 6) put(K.build.mural('plan'), (a + c) / 2, b)
    stop('printer', thing('printer', c - 0.7, d - 0.9, -HP, 0.5), 0.8)
    thing('tree', a + 0.6, d - 0.7, 0, 0.4, 5)
    if (w > 7) {
      sofa(others, a + 2.4, d - 0.75, Math.PI, '#8fb3e2')
      thing('lowTable', a + 2.4, d - 1.75, 0, 0.45)
    }
    return { desks, others: [...others, ...standing(r)] }
  }

  const meet = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const w = c - a
    const x = (a + c) / 2
    const z = (b + d) / 2 + 0.5
    put(K.build.mat(Math.min(w - 1.4, 6.6), 4, '#8fb4e0'), x, z)
    const L = Math.min(6.6, w - 3)
    put(K.build.meetTable(L), x, z)
    block(x, z, L + 0.3, 3)
    for (let q = -L / 2 + 0.6; q <= L / 2 - 0.5; q += 0.9) solids.push([x + q, z, 1.1])
    const others: Seat[] = []
    // 첫 자리는 화면 앞 — 회의를 이끄는 직원이 선다
    others.push({ kind: 'meet', x: x + 1.5, z: b + 1.2, ry: 0.5, exit: [x + 1.5, b + 1.2] })
    const n = Math.max(1, Math.floor(L / 1.1))
    for (const s of [1, -1])
      for (let i = 0; i < n; i++) {
        const at = { x: x + (i - (n - 1) / 2) * 1.1, z: z + s * 1.02, ry: s < 0 ? 0 : Math.PI }
        chair(at.x, at.z, at.ry)
        others.push(seatAt('meet', at.x, at.z, at.ry, -0.03, -0.72))
      }
    prop('meeting', fixed('screen', x, b + 0.6, 0, 1), 1.9)
    screenOff = put(new K.Bits().add(new T.BoxGeometry(2.02, 1.12, 0.02), '#c3ccd8', 0, 1.15, 0.05).mesh(), x, b + 0.6)
    thing('pot', a + 0.6, b + 0.7, 0, 0.4)
    thing('pot', c - 0.6, b + 0.7, 0, 0.4)
    thing('floorLamp', c - 0.5, d - 0.6, 0, 0.3)
    return { desks: [], others: [...others, ...standing(r).map((s) => ({ ...s, kind: 'meet' as const }))] }
  }

  const lounge = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    sofa(others, a + 1.9, b + 1.15, 0)
    sofa(others, a + 0.75, b + 3.3, HP, '#5B93DC')
    prop('chat', fixed('lowTable', a + 2.1, b + 2.9, 0, 0.5), 0.9)
    bean(others, a + 3.4, b + 3.4, -2, '#ffd23f')
    stop('vending', thing('vending', c - 0.7, b + 0.5, 0, 0.6), 0.85)
    if (c - a > 7) {
      const bar = fixed('coffee', a + 6.6, d - 0.55, Math.PI, 1.6)
      if (bar) stop('coffee', { x: a + 6.6, z: d - 0.55, ry: Math.PI }, 0.95)
      if (bar) others.push({ kind: 'stand', x: a + 6.1, z: d - 1.5, ry: 0, exit: [a + 6.1, d - 1.5] }, { kind: 'stand', x: a + 7.1, z: d - 1.5, ry: 0, exit: [a + 7.1, d - 1.5] })
    }
    thing('tree', c - 0.6, d - 0.8, 0, 0.4, 8)
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const archive = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    const reads: Seat[] = []
    for (let i = 0; i < Math.floor((c - a - 0.6) / 1.9); i++) {
      const [x, z] = [a + 1.2 + i * 1.9, b + 0.45]
      // 첫 책장이 매뉴얼을 연다
      if (i) thing('shelf', x, z, 0, 0.9, i + 3)
      else {
        const o = fixed('shelf', x, z, 0, 0.9, i + 3)
        prop('manuals', o, 1.8)
        if (o) stop('shelf', { x, z, ry: 0 }, 0.8)
      }
      if (i % 2) reads.push({ kind: 'read', x, z: z + 0.8, ry: Math.PI, exit: [x, z + 0.8] })
    }
    bean(others, a + 1.2, d - 2.2, 1.2, '#8fb8ea')
    bean(others, a + 2.5, d - 2.3, -1.2, '#a9d3b6')
    sofa(others, c - 1.7, d - 0.7, Math.PI, '#7fc79a')
    const [first, ...rest] = others
    return { desks: [], others: [...(first ? [first] : []), ...reads, ...rest, ...standing(r)] }
  }

  const cafe = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    // 주문하는 자리와 그 뒤로 늘어선 줄. 커피를 받으면 자리로 간다 (people3d의 serve)
    const line: Seat[] = []
    if (fixed('coffee', a + 2.4, b + 0.7, 0, 1.6)) {
      stop('coffee', { x: a + 1.1, z: b + 0.7, ry: 0 }, 0.95)
      for (let i = 0; i < CAFE_LINE; i++) {
        const at: Point = [a + 2.3 + i * 0.72, b + 1.62]
        if (at[0] < c - 0.5) line.push({ kind: 'queue', x: at[0], z: at[1], ry: i ? -HP : Math.PI, exit: at })
      }
    }
    for (const [x, z] of [[a + 2.2, b + 3.6], [a + 5.6, b + 4.4], [a + 8.6, b + 3.2]]) {
      if (x > c - 1.3 || z > d - 1.2) continue
      const area = rectOf(x, z, 0, [2.3, 2.3])
      if (movables.some((m) => !m.isFlat && overlaps(m.r, area)) || (r.isBuilt && checkSpot(plan, f.floor, area, false, blocks))) continue
      put(K.build.lowTable(), x, z).scale.y = 1.4
      solids.push([x, z, 0.9])
      blocks.push({ r: area, isFlat: false })
      for (let i = 0; i < 4; i++) {
        const ry = i * HP + Math.PI
        const [u, v] = [x + Math.sin(i * HP) * 0.85, z + Math.cos(i * HP) * 0.85]
        chair(u, v, ry, ['#e8a13c', '#5B93DC', '#e8795a'][i % 3])
        others.push(seatAt('cafe', u, v, ry, -0.03, -0.72))
      }
    }
    // 앞사람 둘은 줄을 서고, 그다음부터는 자리와 줄 끝에 나눠 앉는다
    return { desks: [], others: [...line.slice(0, 2), ...others.slice(0, 3), ...line.slice(2), ...others.slice(3), ...standing(r)] }
  }

  const play = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    const arcades = [thing('arcade', a + 1, b + 1.2, HP, 0.5), thing('arcade', a + 1, b + 2.2, HP, 0.5)]
    const [x, z] = [(a + c) / 2 + 0.4, (b + d) / 2]
    if (fixed('pingpong', x, z, HP, 0.9)) {
      for (const q of [-0.8, 0.8]) solids.push([x, z + q, 0.9])
      const ends = [-1, 1].map((q): Point => [x, z + q * PONG_REACH])
      if (ends.every(([, v]) => v > b + 0.4 && v < d - 0.4)) {
        ends.forEach((p, i) => others.push({ kind: 'pong', x: p[0], z: p[1], ry: i ? Math.PI : 0, exit: p }))
        const ball = put(new K.Bits().add(new T.SphereGeometry(0.045, 12, 8), '#ffb457').mesh(), x, z)
        ball.userData.live = 1
        ball.visible = false
        balls.push({ roomId: r.id, o: ball, from: [x, z - 1.2], to: [x, z + 1.2] })
      }
    }
    for (const at of arcades) playOn(others, 'arcade', at)
    playOn(others, 'treadmill', thing('treadmill', c - 1, d - 1.6, Math.PI, 0.7))
    bean(others, a + 1.2, d - 1.3, 2.4, '#7fb2e5')
    return { desks: [], others: [...others, ...standing(r)] }
  }

  /** 층마다 다른 방. 문은 북쪽이나 남쪽 벽 가운데에 나므로 벽을 따라 두르고, 자리가 좁으면 안 들어가는 물건은 뺀다 */
  const themed = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const [mx, mz] = [(a + c) / 2, (b + d) / 2]
    const others: Seat[] = []
    const add = (name: string, x: number, z: number, turn = 0, ...args: (string | number)[]) => {
      const at = thing(name, x, z, turn * HP, 'box', ...args)
      sitOn(others, name, at)
      playOn(others, name, at)
      return at
    }
    const mat = (w: number, h: number, color: string, x = mx, z = mz) => put(K.build.mat(Math.min(w, c - a - 1), Math.min(h, d - b - 1), color), x, z)
    switch (r.kind) {
      case 'gym':
        mat(4.4, 3.6, '#a9d3b4', mx - 0.3, mz + 0.4)
        add('climbWall', a + 0.75, mz - 0.9, 1)
        add('dumbbells', a + 0.5, d - 2.2, 1)
        for (const x of [c - 0.9, c - 2.2]) add('treadmill', x, d - 1.1, 2)
        for (const z of [b + 1.4, b + 2.8]) add('gymBike', c - 0.9, z, 3)
        add('yoga', mx - 1, mz + 0.7)
        add('yoga', mx + 0.9, mz + 0.7)
        add('punch', a + 0.8, b + 0.8)
        add('miniTramp', a + 1.9, d - 1.1)
        add('pot', c - 0.8, b + 0.6)
        break
      case 'garden':
        add('smallFountain', mx, mz)
        add('tree', a + 0.7, b + 0.8, 0, 5)
        add('monstera', c - 0.7, b + 0.8)
        add('tree', c - 0.7, d - 0.8, 0, 8)
        add('topiary', a + 0.6, d - 0.8)
        add('bench', mx - 1.9, mz, 1)
        add('bench', mx + 1.9, mz, 3)
        add('lamp', a + 0.6, mz)
        add('lamp', c - 0.6, mz)
        add('planter', a + 2.3, d - 0.5, 2)
        add('planter', c - 2.3, b + 0.5)
        add('greenhouse', c - 1.2, mz + 1.9)
        break
      case 'lab':
        mat(4.6, 3.4, '#8fb4e0', mx, mz + 0.4)
        add('monitors', a + 1.4, b + 0.5)
        add('rack', c - 0.6, b + 0.6)
        add('rack', c - 1.4, b + 0.6)
        add('standDesk', mx - 1.3, mz + 0.4)
        add('standDesk', mx + 1.3, mz + 0.4)
        add('printer3d', a + 0.6, mz - 0.4, 1)
        add('printer3d', a + 0.6, mz + 0.6, 1)
        add('droneDock', c - 0.8, mz - 0.6, 3)
        add('robot', c - 0.7, mz + 1, 3)
        add('drafting', a + 1.2, d - 0.8, 2)
        add('aiCore', c - 0.8, d - 0.9, 3)
        add('pot', a + 0.8, d - 2.2)
        break
      case 'studio':
        mat(3.4, 3, '#f0a8b8', mx - 1.6, mz + 0.2)
        add('backdrop', a + 1.3, b + 0.9)
        add('ringLight', a + 2.9, b + 1.2, 3)
        add('photoBooth', c - 1.1, b + 1.1, 3)
        add('guitar', c - 2.7, b + 0.5)
        add('piano', a + 0.9, mz - 0.4, 1)
        add('karaoke', a + 1, d - 1.6, 1)
        add('drum', mx + 0.5, d - 1)
        add('easel', c - 0.8, d - 2.2, 3)
        add('sofa', c - 2.9, mz + 0.4, 2, '#f09ab0')
        add('neon', c - 1.1, d - 0.5, 2)
        break
      case 'nap':
        mat(5, 2.6, '#c9bdf0', mx - 0.4, mz + 0.3)
        for (let i = 0; i < 3; i++) add('sleepPod', a + 0.8 + i * 1.35, d - 1.3, 2)
        add('lockers', a + 1, b + 0.5)
        add('shower', c - 0.7, b + 0.7)
        add('shower', c - 1.7, b + 0.7)
        add('footBath', c - 1.2, d - 0.9, 2)
        add('massage', c - 0.9, mz + 0.4, 3)
        add('moonLamp', a + 0.5, mz + 0.4)
        add('pot', a + 0.7, mz - 0.8)
        break
      case 'hall': {
        add('stage', a + 1.4, mz, 1)
        const rows = Math.min(4, Math.floor((c - a - 4) / 1.05))
        for (let i = 0; i < rows; i++) add('hallSeats', a + 4.1 + i * 1.05, mz + 0.5, 3)
        add('spotlight', a + 0.6, d - 0.7, 1)
        add('spotlight', a + 0.6, b + 0.7, 1)
        add('pot', c - 0.7, d - 0.7)
        add('banner', c - 0.6, b + 0.5)
        break
      }
      case 'sky':
        mat(4.4, 3, '#e8c98a', mx - 1.6, mz + 1)
        add('cornerSofa', a + 1.3, d - 1.1, 2, '#b9c6d8')
        add('lowTable', a + 1.6, d - 2.6)
        add('sofa', a + 0.7, mz - 0.9, 1, '#7fa8d8')
        add('juiceBar', c - 1.3, b + 0.7)
        add('barTable', c - 0.9, mz - 0.6)
        add('barTable', c - 0.9, mz + 0.7)
        add('telescope', mx + 0.6, d - 0.8, 2)
        add('planetarium', c - 1.2, d - 1.2)
        add('floorLamp', a + 0.5, b + 0.6)
        add('monstera', a + 1.6, b + 0.7)
        break
      case 'trophies':
        add('redCarpet', mx, b + 2.7)
        add('goldStatue', mx, mz + 1.2)
        for (const x of [a + 1.2, a + 2.9]) add('trophyCase', x, b + 0.5)
        add('trophyCase', c - 1.2, b + 0.5)
        add('hallOfFame', a + 0.4, mz + 0.9, 1)
        add('bigGlobe', mx - 0.6, d - 1)
        add('diamond', c - 0.8, d - 1, 3)
        add('trophy', c - 0.5, mz - 0.6, 3)
        add('spotlight', mx - 1.4, mz + 0.8, 1)
        add('spotlight', mx + 1.4, mz + 0.8, 3)
        add('armchair', c - 0.7, mz + 0.9, 3, '#e8c98a')
        break
    }
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const boss = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const at = { x: a + 5.3, z: b + 2.1, ry: 0 }
    put(K.build.mat(5, 3, '#9db8dc'), at.x, at.z + 0.7)
    fixed('bossDesk', at.x, at.z, 0, 1.1)
    chair(at.x, at.z - 0.8, 0, '#3d5f94')
    prop('inbox', put(K.build.deskTray(counts.inbox), at.x, at.z), 1.15)
    put(K.build.mural('boss'), at.x, b)
    thing('shelf', a + 1.4, b + 0.45, 0, 0.9, 12)
    thing('trophy', c - 0.5, b + 2.6, -HP, 0.6)
    sofa([], a + 4.6, d - 0.7, Math.PI, '#5B93DC')
    thing('monstera', a + 0.6, d - 0.6, 0, 0.35)
    const wait = [[1.05, 0], [1.05, -0.95], [1.05, 0.95], [1.8, -0.5], [1.8, 0.5], [2.5, 0], [2.5, -0.95], [2.5, 0.95]].map(([n, side]): Seat => {
      const p = inFrontOf(at, n, side)
      return { kind: 'boss', x: p[0], z: p[1], ry: Math.PI, exit: p }
    })
    return { desks: [], others: [...wait, ...standing(r).map((s) => ({ ...s, kind: 'boss' as const }))] }
  }

  const lobby = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    const desk = fixed('reception', (a + c) / 2 - 1.3, b + 3.1, 0, 1.4)
    const rack = fixed('results', a + 0.6, b + 2, HP, 1)
    prop('gallery', rack, 1.85)
    if (rack) fillShelf(counts.shelf, rack)
    sofa(others, a + 0.75, d - 2.4, HP, '#5B93DC')
    thing('lowTable', a + 2, d - 2.4, 0, 0.5)
    thing('tree', a + 0.7, d - 0.8, 0, 0.4, 6)
    thing('tree', c - 0.7, d - 0.8, 0, 0.4, 6)
    hangFrame(r)
    // 데스크 자리를 다른 가구가 차지했으면 빈 자리에 비서만 선다
    const free = standing(r)
    const own = desk ? null : free.shift()
    if (desk) paperPoint = new T.Vector3(desk.position.x - 0.72, 0.83, desk.position.z + 0.02)
    if (desk) secretary = { x: desk.position.x + 0.15, z: desk.position.z - 0.66, ry: 0 }
    else if (own) secretary = { x: own.x, z: own.z, ry: 0 }
    if (own) solids.push([own.x, own.z, 0.45])
    prop('secretary', desk ?? (own ? put(new T.Group(), own.x, own.z) : null), 1.55)
    return { desks: [], others: [...others, ...free] }
  }

  /** 진열대에 실제 결과물을 올린다: 새것이 맨 위 왼쪽 */
  const fillShelf = (items: readonly ShelfItem[], rack: T.Object3D) => {
    shelf?.g.removeFromParent()
    if (shelf) freeObject(shelf.g)
    const g = new T.Group()
    g.position.copy(rack.position)
    g.rotation.copy(rack.rotation)
    shelf = {
      g,
      rack,
      slots: items.slice(0, SHELF_MAX).map(({ id, kind }, i) => {
        const o = shelfItem(K, kind, i)
        const [y, z] = SHELF_TIERS[Math.floor(i / SHELF_ROW)]
        o.position.set(((i % SHELF_ROW) - (SHELF_ROW - 1) / 2) * 0.5, y, z)
        g.add(o)
        return { id, o }
      }),
    }
    group.add(g)
  }

  /** 이달의 직원 액자: 로비에서 비어 있는 벽 쪽 자리에 세운다 */
  const hangFrame = (r: Room3d) => {
    if (!frame) return
    const [a, b, c, d] = r.r
    for (let z = b + 1.2; z < d - 0.8; z += 0.25)
      for (const [x, ry] of [[a + 0.4, HP], [c - 0.4, -HP]] as const) {
        const rect = rectOf(x, z, 1, [0.95, 0.5])
        if (checkSpot(plan, f.floor, rect, false, blocks) || movables.some((m) => !m.isFlat && overlaps(m.r, rect, 0.05))) continue
        put(frame(), x, z, ry)
        solids.push([x, z, 0.45])
        block(x, z, 0.5, 0.95)
        framePoint = new T.Vector3(x, 1.75, z)
        return
      }
  }

  /** 올린 방의 꾸밈: 바닥 금테와 모서리 등, 3단계는 테를 겹치고 천장 등을 단다. 걸어 다니는 데는 걸리지 않는다 */
  const dress = (r: Room3d) => {
    const grade = doc.grades[roomKey(f.floor, r)]
    if (!grade) return
    const [a, b, c, d] = r.r
    const k = new K.Kit()
    const ring = (gap: number, w: number) => {
      const [x0, z0, x1, z1] = [a + gap, b + gap, c - gap, d - gap]
      for (const z of [z0, z1]) k.m.add(new T.BoxGeometry(x1 - x0 + w, 0.012, w), GOLD, (x0 + x1) / 2, 0.012, z)
      for (const x of [x0, x1]) k.m.add(new T.BoxGeometry(w, 0.012, z1 - z0 + w), GOLD, x, 0.012, (z0 + z1) / 2)
    }
    ring(0.3, 0.07)
    if (grade === 3) ring(0.5, 0.035)
    const h = grade === 3 ? 1.35 : 0.95
    for (const x of [a + 0.24, c - 0.24])
      for (const z of [b + 0.24, d - 0.24]) {
        if (r.door && Math.hypot(...(r.door.side === 'h' ? [x - r.door.from - r.door.width / 2, z - r.door.at] : [x - r.door.at, z - r.door.from - r.door.width / 2])) < 1.3) continue
        k.m.add(K.geo.cyl(0.1, 0.12, 0.05, 20), GOLD, x, 0.025, z).add(K.geo.cyl(0.035, 0.035, h, 12), '#ffffff', x, h / 2, z).add(K.geo.cyl(0.07, 0.05, 0.05, 16), GOLD, x, h, z)
        k.l.add(K.geo.sph(14, 10), '#fff3cf', x, h + 0.11, z, { s: 0.1 })
      }
    if (grade === 3) {
      const [x, z] = [(a + c) / 2, (b + d) / 2]
      const n = Math.max(1, Math.min(4, Math.round((c - a) / 3.2)))
      for (let i = 0; i < n; i++) {
        const u = x + (i - (n - 1) / 2) * 2.6
        k.m.add(K.geo.cyl(0.012, 0.012, 0.5, 6), GOLD, u, 2.25, z).add(K.geo.tor(0.3, 0.022), GOLD, u, 2, z, { rx: HP })
        for (let q = 0; q < 6; q++) k.l.add(K.geo.sph(10, 8), '#fff3cf', u + Math.sin(q * 1.047) * 0.3, 2.04, z + Math.cos(q * 1.047) * 0.3, { s: 0.055 })
      }
    }
    group.add(k.group())
  }

  const RULES: Record<Room3d['kind'], (r: Room3d) => RoomSeats> = { work, meet, lounge, archive, cafe, play, boss, lobby, gym: themed, garden: themed, lab: themed, studio: themed, nap: themed, hall: themed, sky: themed, trophies: themed, free: (r) => ({ desks: [], others: standing(r) }) }
  for (const r of f.rooms) {
    room = r
    counted.clear()
    // 새로 짓는 방은 공사가 끝나야 채워진다
    const got = RULES[r.site === 'new' ? 'free' : r.kind](r)
    // 놓아 준 소파·빈백에도 앉는다. 회의실·대표실은 앉는 순서가 정해져 있어 뺀다
    const extra: Seat[] = []
    if (r.kind !== 'meet' && r.kind !== 'boss') for (const m of placed) if (insideFoot([r.r], m.spot.x, m.spot.z)) {
        const at = { x: m.spot.x, z: m.spot.z, ry: m.spot.rot * HP }
        sitOn(extra, m.ref[0], at)
        playOn(extra, m.ref[0], at)
      }
    if (r.site !== 'new') dress(r)
    seats.set(r.id, { desks: got.desks, others: [...extra, ...got.others] })
  }
  room = null
  hallway()
  return {
    group,
    movables,
    blocks,
    solids,
    seats,
    props,
    secretary,
    stops: [...stops, ...sights()],
    rigs,
    balls,
    toys: playthings(),
    framePoint,
    paperPoint,
    screenOff,
    shelfSlots: () => shelf?.slots ?? [],
    setCounts(next) {
      if (shelf) fillShelf(next.shelf, shelf.rack)
      const now: Partial<Record<View, () => T.Object3D>> = { today: () => K.build.ops(next.board), schedule: () => K.build.cal(...next.date, []), memo: () => K.build.memos(next.memo), inbox: () => K.build.deskTray(next.inbox) }
      for (const p of props) {
        const build = now[p.view]
        if (!build) continue
        const o = put(build(), p.o.position.x, p.o.position.z, p.o.rotation.y)
        p.o.removeFromParent()
        freeObject(p.o)
        p.o = o
      }
    },
  }

  /** 직원이 쓸 놀이 기구: 대표가 놓은 것과 층별 방에 처음부터 있는 것. 회의실·대표실에 놓은 것은 장식으로만 둔다 */
  function playthings(): PlacedToy[] {
    const ours = movables.filter((m) => !m.itemId && f.rooms.some((r) => isTheme(r.kind) && insideFoot([r.r], m.spot.x, m.spot.z)))
    return [...placed, ...ours].flatMap((m): PlacedToy[] => {
      const toy = TOYS[m.ref[0]]
      if (!toy || f.rooms.some((r) => (r.kind === 'meet' || r.kind === 'boss') && insideFoot([r.r], m.spot.x, m.spot.z))) return []
      let fx: T.Object3D | null = null
      if (toy.fx) {
        const o = K.exact(toy.fx)(K)
        o.userData.live = 1
        o.position.set(0, -9, 0)
        const middle = middleOf(m)
        const g = put(new T.Group().add(new T.Group().add(o)), m.spot.x, m.spot.z, m.spot.rot * HP)
        g.children[0].position.set(-middle[0], 0, -middle[1])
        o.visible = false
        fx = o
      }
      return [{ key: m.key, model: m.ref[0], toy, spots: toySpots(toy, { x: m.spot.x, z: m.spot.z, ry: m.spot.rot * HP }, middleOf(m)), fx }]
    })
  }
  /** 놓은 물건은 한가운데가, 처음부터 있던 물건은 모형 원점이 자리에 온다 */
  function middleOf(m: Movable) {
    return m.itemId ? footOf(K, m.ref).middle : ([0, 0] as const)
  }

  /** 놓인 물건 앞에 서서 볼 자리. 물건과 같은 방 안에 있을 때만 */
  function sights(): Stop3d[] {
    return movables.flatMap((m): Stop3d[] => {
      const act = SIGHT_OF.get(m.ref[0])
      const home = act && f.rooms.find((r) => insideFoot([r.r], m.spot.x, m.spot.z))
      if (!act || !home) return []
      const [a, b, c, d] = m.r
      const x = (a + c) / 2
      const z = (b + d) / 2
      // 앞·옆 가운데 비어 있는 첫 자리
      for (const q of [0, 1, 3, 2]) {
        const ry = (m.spot.rot + q) * HP
        const far = (Math.abs(Math.sin(ry)) * (c - a) + Math.abs(Math.cos(ry)) * (d - b)) / 2 + 0.42
        const at = inFrontOf({ x, z, ry }, far)
        const isFree = at[0] > home.r[0] + 0.3 && at[0] < home.r[2] - 0.3 && at[1] > home.r[1] + 0.3 && at[1] < home.r[3] - 0.3 && !movables.some((o) => !o.isFlat && at[0] > o.r[0] - 0.15 && at[0] < o.r[2] + 0.15 && at[1] > o.r[1] - 0.15 && at[1] < o.r[3] + 0.15) && !blocks.some((o) => at[0] > o.r[0] && at[0] < o.r[2] && at[1] > o.r[1] && at[1] < o.r[3])
        if (isFree) return [{ act, at, ry: ry + Math.PI }]
      }
      return []
    })
  }

  /** 복도 벽에 기능 물건을 건다. 문 앞은 비운다. 1층에만 두고, 위층은 화분·정수기만 */
  function hallway() {
    const [x0, , x1] = f.foot[0]
    const isFree = (x: number, r: number) => !f.rooms.some((q) => q.door?.side === 'h' && q.door.at === -4 && x > q.door.from - r && x < q.door.from + q.door.width + r)
    const slots: number[] = []
    const next = (r: number) => {
      for (let x = x0 + r + 0.3 + (plan.up ? 2.4 : 0); x < x1 - r; x += 0.25) {
        if (!isFree(x, r) || slots.some((s, i) => i % 2 === 0 && Math.abs(s - x) < slots[i + 1] + r + 0.15)) continue
        slots.push(x, r)
        return x
      }
      return null
    }
    const hang = (view: View, o: T.Object3D, r: number, y: number) => {
      const x = next(r)
      if (x === null) return
      put(o, x, -3.65)
      solids.push([x, -3.65, Math.min(0.6, r)])
      block(x, -3.65, r * 2, 0.6)
      prop(view, o, y)
    }
    if (plan.up) {
      put(make(K, plan.up, f.floor > 1), x0 + 0.9, -2.5)
      solids.push([x0 + 0.9, -2.5, 1.1])
      block(x0 + 0.95, -2.5, 1.9, 2.8)
    }
    if (f.floor === 1) {
      hang('today', K.build.ops(counts.board), 1.6, 2.2)
      hang('memo', K.build.memos(counts.memo), 0.8, 1.8)
      hang('schedule', K.build.cal(...counts.date, []), 0.8, 1.8)
      hang('org', K.build.org(), 0.85, 1.8)
      hang('payroll', K.build.safe(), 0.6, 1.3)
      hang('settings', K.build.control(), 0.6, 1.5)
    }
    const x = next(0.5)
    if (x !== null) {
      fixed('cooler', x, -3.6, 0, 0.4)
      stop('cooler', { x, z: -3.6, ry: 0 }, 0.75)
    }
  }
}
