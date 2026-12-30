// 3D 사무실의 동네 — 골목과 교차로, 이웃집 마당, 길 건너 공원과 개울, 뒷동네. 회사가 크면 뒤쪽 건물도 높아지고 동네도 자란다(growth3d.ts).
// 다니는 사람과 차는 보여 주기만 한다. 땅을 쓰는 회사 물건(마당·주차장·별관)은 building.ts
import * as T from 'three'
import { overlaps } from './build3d'
import { buildGrowth, growthSpots } from './growth3d'
import { make } from './make3d'
import type { Models } from './models'
import type { Point } from './nav3d'
import type { Plan3d, Rect } from './plan3d'
import { StreetLife } from './street3d'

const HP = Math.PI / 2
const PAVE = '#eceae4'
const ROAD = '#dfe2e5'
const CURB = '#cfd3da'
const WHITE = '#ffffff'
const GRASS = ['#d9eed3', '#e2f3dc', '#cfe8c9']
const HEDGE = '#a9d3a4'
const HEDGE2 = '#b9ddb2'
const WATER = '#b9dcf6'
const BANK = '#e9e2d2'
const SHOP = ['#5B9BEF', '#f0a08c', '#8dc09a', '#f2c94c', '#b7a9e6']
const PETAL = ['#f7a8b8', '#fbe08a', '#ffffff', '#c9bdf0', '#f6b49a']

/** 큰길 가운데 z와, 동쪽 교차로 큰길 가운데 x */
export const STREET_Z = 18
export const AVENUE_X = 41
const AVENUE: Rect = [AVENUE_X - 4.4, -70, AVENUE_X + 4.4, 70]
/** 집들 앞 골목의 z */
const LANES = [5.2, -5.1]
const STREAM_Z = 44.5
/** 골목 끝 */
const WEST_END = -50
/** 보도 가운데 */
export const WALK_N = 14.6
export const WALK_S = 21.4
const PARK_WALK_Z = 28.7

type Put = (o: T.Object3D, x: number, z: number, ry?: number, s?: number) => T.Object3D

/** 이 단계부터 뒤쪽 집이 건물로 바뀐다 */
const REBUILD_STAGE = 3

export function buildTown(K: Models, group: T.Group, plan: Plan3d, isLight: boolean, stage: number): StreetLife {
  const [lx0, lz0, lx1, lz1] = plan.lot
  const lot: Rect = [lx0 - 1, lz0 - 1, lx1 + 1, lz1 + 1]
  const put: Put = (o, x, z, ry = 0, s = 1) => {
    o.position.set(x, 0, z)
    o.rotation.y = ry
    o.scale.setScalar(s)
    group.add(o)
    return o
  }
  const b = new K.Bits()
  const flat = (r: Rect, color: string, y = 0.012) => b.add(new T.BoxGeometry(r[2] - r[0], 0.02, r[3] - r[1]), color, (r[0] + r[2]) / 2, y, (r[1] + r[3]) / 2)
  const disc = (x: number, z: number, w: number, color: string, y = 0.012, d = w) => b.add(new T.CylinderGeometry(1, 1, 0.02, 30), color, x, y, z, { s: [w, 1, d] })
  const solid = (r: Rect, color: string, h: number, y = 0) => b.add(new T.BoxGeometry(r[2] - r[0], h, r[3] - r[1]), color, (r[0] + r[2]) / 2, y + h / 2, (r[1] + r[3]) / 2)
  const isTaken = (r: Rect) => overlaps(r, lot) || overlaps(r, AVENUE) || !!plan.sites?.some((s) => overlaps(r, s))

  K.distant(K.exact(() => {
    avenue()
    neighbours()
    park()
    backTown()
    fence()
  }))()
  K.exact(() => buildGrowth(K, group, stage))()
  greens(K, group, plan, isLight, growthSpots(stage))
  const m = b.mesh()
  m.castShadow = true
  m.receiveShadow = true
  group.add(m)
  put(birds(K), 4, 30)
  return new StreetLife(K, group, { westEnd: Math.min(-44, lx0 - 6), isLight, stage, parkZ: PARK_WALK_Z, lanes: lx1 + 2 < AVENUE[0] - 6 ? LANES.map((z): [Point, Point] => [[lx1 + 2, z], [AVENUE[0] + 0.4, z]]) : [] })

  /** 동쪽 큰길과 신호등이 있는 교차로 */
  function avenue() {
    const x = AVENUE_X
    flat([x - 2.5, -70, x + 2.5, 70], ROAD, 0.014)
    for (const s of [-1, 1])
      for (const [z0, z1] of [[-70, STREET_Z - 2.5], [STREET_Z + 2.5, 70]]) {
        flat([s < 0 ? x - 4.2 : x + 2.5, z0, s < 0 ? x - 2.5 : x + 4.2, z1], PAVE, 0.016)
        solid([x + s * 2.52 - 0.06, z0, x + s * 2.52 + 0.06, z1], CURB, 0.08)
      }
    // 교차로 안은 차선과 턱을 덮는다
    flat([x - 2.5, STREET_Z - 2.6, x + 2.5, STREET_Z + 2.6], ROAD, 0.075)
    for (let z = -66; z < 68; z += 3) if (Math.abs(z - STREET_Z) > 6) flat([x - 0.065, z - 0.75, x + 0.065, z + 0.75], WHITE, 0.022)
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const q = -2.05 + i * 0.82
        flat([x + s * 3.5 - 0.6, STREET_Z + q - 0.21, x + s * 3.5 + 0.6, STREET_Z + q + 0.21], WHITE, 0.03)
        flat([x + q - 0.21, STREET_Z + s * 3.5 - 0.6, x + q + 0.21, STREET_Z + s * 3.5 + 0.6], WHITE, 0.03)
      }
    // 정문 앞 건널목
    const gx = plan.gate[0]
    for (let i = 0; i < 6; i++) flat([gx - 0.9, STREET_Z - 2.26 + i * 0.82, gx + 0.9, STREET_Z - 1.84 + i * 0.82], WHITE, 0.03)
    for (let z = -60; z < 66; z += 8) if (Math.abs(z - STREET_Z) > 7 && Math.abs(z - STREAM_Z) > 4) for (const s of [-1, 1]) put(z % 16 ? K.build.lamp() : K.plant.birch(Math.abs(z)).mesh(), x + s * 3.7, z)
  }

  /** 길가 가게와 집, 집집마다 다른 마당 */
  function neighbours() {
    for (const s of [-1, 1]) {
      const edge = s < 0 ? lx0 : lx1
      const end = s < 0 ? WEST_END : 62
      if ((end - edge) * s < 5) continue
      for (const z of LANES) {
        const [a, c] = s < 0 ? [end, edge - 0.9] : [edge + 0.9, end]
        flat([a, z - 0.95, c, z + 0.95], PAVE)
        for (const q of [-1, 1]) solid([a, z + q * 0.95 - 0.04, c, z + q * 0.95 + 0.04], '#dcd9d1', 0.05)
      }
      for (let i = 0; i < 12; i++) {
        const x = edge + s * (3.6 + i * 6.1)
        if ((end - x) * s < 2.4) break
        const k = i + (s > 0 ? 2 : 0)
        const plot: Rect = [x - 2.9, -13, x + 2.9, 13]
        if (isTaken(plot)) continue
        put(K.build.shopHouse(5, [2.6, 3.7, 2.6, 3.3][k % 4], SHOP[k % 5], k), x, 10.4)
        shopFront(x, k)
        put(K.build.house(SHOP[(k + 2) % 5], k), x, 0)
        yard(x, 0, k)
        if (stage >= REBUILD_STAGE) midrise(x, -9.6, k, 5 + (stage - REBUILD_STAGE) * 2.5)
        else {
          put(K.build.house(SHOP[(k + 4) % 5], k + 3), x, -10)
          yard(x, -10, k + 3)
        }
      }
    }
    for (let x = -40; x < 60; x += 9) if (Math.abs(x - AVENUE_X) > 6) put(K.build.lamp(), x, 15.3)
  }
  /** 집을 헐고 새로 올린 건물과 작은 앞뜰 */
  function midrise(x: number, z: number, k: number, h: number) {
    flat([x - 2.8, z - 2.8, x + 2.8, z + 3.6], '#f3f1ec')
    put(K.build.tower(4.4, h + (k % 3) * 1.1, 4, WHITE, k + 4), x, z - 0.4)
    for (const q of [-1.6, 1.6]) put(K.plant.birch(k + 3).mesh(), x + q, z + 2.7, 0, 0.6)
  }
  /** 가게 앞: 탁자나 화분, 자전거, 세움 간판 */
  function shopFront(x: number, k: number) {
    flat([x - 2.6, 12.2, x + 2.6, 13.75], '#f3f1ec')
    if (k % 3 === 0) put(make(K, 'parasol'), x - 1.4, 13, 0, 0.78)
    if (k % 3 === 1) put(make(K, 'bikeRack'), x + 1.5, 13, 0, 0.8)
    if (k % 3 === 2) for (const q of [-1.6, 0.4]) put(make(K, 'planter', 1.1, k), x + q, 13.1)
    solid([x + 0.62, 12.96, x + 1.02, 13.02], SHOP[(k + 1) % 5], 0.6)
    // 가게 뒤 짐과 쓰레기통
    solid([x - 2, 7.7, x - 1.4, 8.3], '#b9d6c0', 0.6)
    solid([x - 1.2, 7.8, x - 0.7, 8.3], '#ead6bb', 0.42)
  }
  /** 이웃집: 울타리, 대문까지 길, 마당 하나씩 */
  function yard(x: number, z: number, k: number) {
    const [x0, z0, x1, z1] = [x - 2.75, z - 2.3, x + 2.75, z + 4.05]
    flat([x0, z0, x1, z1], GRASS[k % 2], 0.008)
    flat([x - 1.05, z + 1.9, x - 0.35, z1 + 0.2], '#f3f1ec')
    const isHedge = k % 2 === 0
    const run = (r: Rect) => {
      if (isHedge) return solid(r, HEDGE, 0.42)
      solid(r, WHITE, 0.05, 0.16)
      solid(r, WHITE, 0.05, 0.34)
      const isLong = r[2] - r[0] > r[3] - r[1]
      const n = Math.round((isLong ? r[2] - r[0] : r[3] - r[1]) / 0.42)
      for (let i = 0; i <= n; i++) {
        const [u, v] = isLong ? [r[0] + ((r[2] - r[0]) * i) / n, (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, r[1] + ((r[3] - r[1]) * i) / n]
        solid([u - 0.045, v - 0.03, u + 0.045, v + 0.03], WHITE, 0.46)
      }
      return b
    }
    const t = isHedge ? 0.13 : 0.02
    run([x0 - t, z0, x0 + t, z1])
    run([x1 - t, z0, x1 + t, z1])
    run([x0, z1 - t, x - 1.2, z1 + t])
    run([x - 0.2, z1 - t, x1, z1 + t])
    const spot = [x + 1.5, z + 2.9] as const
    if (k % 6 === 0) put(make(K, 'gardenBed'), ...spot)
    if (k % 6 === 1) {
      // 앞마당에 댄 차
      flat([x + 0.1, z + 1.9, x1 - 0.1, z1 + 0.2], '#e6e9ed')
      put(K.build.car(['#cfe0f7', '#f4c6b8', '#ffffff'][k % 3]), x + 1.4, z + 2.8, Math.PI, 0.92)
    }
    if (k % 6 === 2) put(make(K, 'dogHouse'), spot[0], spot[1] - 0.2, Math.PI / 5, 0.85)
    if (k % 6 === 3) put(make(K, 'picnic'), ...spot, 0.2, 0.75)
    if (k % 6 === 4) laundry(...spot)
    if (k % 6 === 5) put(make(K, 'sandbox'), ...spot, 0, 0.75)
    put(K.plant[['blossom', 'oak', 'fruit', 'maple', 'birch'][k % 5]](k + 2).mesh(), x - 2.05, z + 3, 0, 0.72)
    for (let i = 0; i < 7; i++) flower(x - 1.9 + (i % 4) * 0.26 + (i > 3 ? 2.9 : 0), z + 1.85, i + k)
    put(make(K, 'mailbox'), x - 0.02, z1 - 0.12, 0, 0.75)
  }
  function flower(x: number, z: number, i: number) {
    b.add(new T.ConeGeometry(0.075, 0.16, 5), '#a5cfa3', x, 0.08, z).add(new T.IcosahedronGeometry(0.06, 0), PETAL[i % PETAL.length], x, 0.2, z)
  }
  function laundry(x: number, z: number) {
    for (const q of [-0.9, 0.9]) b.add(new T.CylinderGeometry(0.025, 0.03, 1.1, 6), '#d3dae4', x + q, 0.55, z)
    solid([x - 0.9, z - 0.008, x + 0.9, z + 0.008], '#d3dae4', 0.016, 1.04)
    ;['#ffffff', '#cfe0f7', '#fbe3b0', '#f7c6cf'].forEach((c, i) => b.add(new T.BoxGeometry(0.34, 0.5 - (i % 2) * 0.12, 0.02), c, x - 0.66 + i * 0.44, 0.8 + (i % 2) * 0.06, z, { mv: { k: 'sway', a: 'x', v: 1.3, amp: 0.13, ph: i * 0.7, at: [x - 0.66 + i * 0.44, 1.05, z] } }))
  }

  /** 길 건너 공원: 산책길, 광장, 놀이터, 연못, 꽃밭, 개울과 다리 */
  function park() {
    const [w, e] = [-40, AVENUE[0] - 0.2]
    flat([w, PARK_WALK_Z - 0.75, e, PARK_WALK_Z + 0.75], PAVE)
    for (const x of [-30, -13.5, plan.gate[0], 17.4, 31]) flat([x - 0.75, 22.2, x + 0.75, PARK_WALK_Z], PAVE)
    const gx = plan.gate[0]
    disc(gx, PARK_WALK_Z, 3.3, '#f3f1ec', 0.016)
    disc(gx, PARK_WALK_Z, 2.5, PAVE, 0.02)
    put(make(K, 'smallFountain'), gx, PARK_WALK_Z, 0, 1.35)
    for (let i = 0; i < 4; i++) put(K.build.bench(), gx + Math.sin(HP / 2 + i * HP) * 2.75, PARK_WALK_Z + Math.cos(HP / 2 + i * HP) * 2.75, HP / 2 + i * HP + Math.PI)
    // 놀이터
    disc(-20.6, 32.6, 4.7, '#f8ead2', 0.014, 3.5)
    disc(-20.6, 32.6, 4.2, '#fbf2e1', 0.018, 3.05)
    const PLAY = [['swing', -23, 32.2, 0.15, 1.05], ['slide', -19.4, 33.6, 0.9, 1.05], ['seesaw', -17.8, 31.4, 0.4, 1], ['sandbox', -20.8, 30.8, 0, 0.9]] as const
    const REST = [['gazebo', -7.6, 33.2, 0, 1.25], ['pond', 9.6, 33.2, 0, 2], ['picnic', 3.8, 25.4, 0.2, 1], ['picnic', 21.6, 32, -0.3, 1], ['parasol', 24.6, 33.4, 0, 1], ['kiosk', 12.6, 25, Math.PI, 1], ['foodTruck', 22.4, 24.9, Math.PI, 1.05], ['busStop', 9, 22.9, Math.PI, 1], ['hammock', 29.4, 33, 0.5, 1], ['statue', -33.4, 32.2, 0, 1], ['campTent', 33.2, 25.4, -0.4, 0.95]] as const
    for (const [name, x, z, ry, s] of [...PLAY, ...REST]) if (stage || name !== 'foodTruck') put(make(K, name), x, z, ry, s)
    // 줄 맞춘 꽃밭
    for (const [x, z, n] of [[-9.6, 25.4, 9], [-26, 25.4, 9], [27.4, 30.9, 7], [15.2, 31, 5]] as const) {
      solid([x - n * 0.2 - 0.25, z - 0.62, x + n * 0.2 + 0.25, z + 0.62], '#dfeeda', 0.05)
      for (let i = 0; i < n; i++) for (const q of [-0.36, 0, 0.36]) flower(x + (i - (n - 1) / 2) * 0.4, z + q, q > 0 ? 0 : q < 0 ? 1 : 3)
    }
    for (let x = -36; x < 36; x += 7) {
      if (Math.abs(x - gx) < 4) continue
      put(K.build.lamp(), x, PARK_WALK_Z + 1.15)
      put(K.build.bench(), x + 2.6, PARK_WALK_Z + 1.2, Math.PI)
    }
    stream()
  }
  /** 굽이치는 개울. 다리 둘과 건너편 집들 */
  function stream() {
    const bend = (x: number) => STREAM_Z + Math.sin(x * 0.11) * 1.7 + Math.sin(x * 0.043 + 1) * 1.6
    const ribbon = (half: number, y: number, color: string) => {
      const pos: number[] = []
      for (let x = -76; x < 84; x += 2)
        for (const [u, s] of [[x, -1], [x, 1], [x + 2, -1], [x + 2, -1], [x, 1], [x + 2, 1]]) pos.push(u, y, bend(u) + s * (half + Math.sin(u * 0.4) * 0.16))
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.computeVertexNormals()
      b.add(g, color)
    }
    ribbon(2.3, -0.012, BANK)
    ribbon(1.75, 0.002, WATER)
    for (let i = 0; i < 26; i++) {
      const x = -60 + i * 5.3
      const z = bend(x) + (i % 2 ? 1 : -1) * 2.05
      b.add(new T.IcosahedronGeometry(1, 0), ['#dfe3e8', '#eceef1'][i % 2], x, 0.08, z, { s: [0.32 + (i % 3) * 0.1, 0.16, 0.26] })
      // 물비늘
      b.add(new T.BoxGeometry(0.9, 0.006, 0.05), '#eaf5fe', 0, 0, 0, { mv: { k: 'belt', a: 'x', len: 4, life: 5 + (i % 4), ph: (i % 5) / 5, at: [x, 0.02, bend(x) + ((i % 3) - 1) * 0.7] } })
    }
    for (const x of [plan.gate[0], -28]) {
      const z = bend(x)
      flat([x - 0.75, PARK_WALK_Z, x + 0.75, z - 2.4], PAVE)
      flat([x - 0.75, z + 2.4, x + 0.75, 50.4], PAVE)
      for (let i = 0; i < 13; i++) {
        const u = (i - 6) / 6
        b.add(new T.BoxGeometry(1.8, 0.09, 0.42), i % 2 ? '#ecdcc6' : '#e3ceb0', x, 0.12 + (1 - u * u) * 0.5, z + u * 2.7, { rx: u * 0.37 })
        if (i % 3 === 0) for (const s of [-1, 1]) b.add(new T.BoxGeometry(0.09, 0.6, 0.09), WHITE, x + s * 0.88, 0.4 + (1 - u * u) * 0.5, z + u * 2.7)
        if (i < 12) for (const s of [-1, 1]) b.add(new T.BoxGeometry(0.07, 0.07, 0.5), WHITE, x + s * 0.88, 0.66 + (1 - ((i - 5.5) / 6) ** 2) * 0.5, z + ((i - 5.5) / 6) * 2.7, { rx: ((i - 5.5) / 6) * 0.37 })
      }
    }
    flat([-60, 50.2, 80, 51.8], PAVE, 0.01)
    for (let i = 0; i < 14; i++) {
      const x = -46 + i * 7.4
      if (Math.abs(x - AVENUE_X) > 6.5) put(K.build.house(SHOP[(i * 2) % 5], i), x, 55, Math.PI)
    }
  }

  /** 뒷동네: 회사 레벨만큼 높고 많아지는 건물과 뒷길, 그 너머 언덕 */
  function backTown() {
    const tall = 0.62 + (plan.level / 20) * 0.75
    const rows = [
      [-28.4, [[-44, 6, 5, 6], [-34, 7, 6, 6], [-23.5, 6, 4.5, 5], [-12.5, 8, 7, 5], [-1.5, 7, 5, 5], [9.5, 6, 8, 6], [20, 8, 5.5, 6], [30, 6, 6, 5.5], [51, 7, 6, 6], [61, 6, 8, 6]]],
      [-43.5, [[-50, 8, 6, 6], [-38, 6, 9, 6], [-27, 8, 6, 6], [-15, 6, 11, 6], [-5, 7, 7, 6], [6, 8, 10, 6], [17, 6, 7, 6], [27, 8, 12, 6], [52, 8, 9, 6], [63, 6, 7, 6]]],
    ] as const
    rows.forEach(([z, list], row) =>
      list.forEach(([x, w, h, d], i) => {
        const r: Rect = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]
        if (isTaken(r)) return
        // 작은 회사의 동네는 아직 나지막하다
        if (row && (i * 3) % 10 > plan.level / 2 + 2) return void put(K.build.house(SHOP[i % 5], i), x, z, 0, 1.25)
        put(K.build.tower(w, Math.max(3, h * tall), d, WHITE, i + 2 + row * 5), x, z)
      }),
    )
    flat([-72, -37.6, 86, -33.8], ROAD, 0.01)
    for (const z of [-38.4, -33]) flat([-72, z - 0.75, AVENUE[0] + 1.8, z + 0.75], PAVE)
    for (let x = -70; x < 84; x += 3.2) if (Math.abs(x - AVENUE_X) > 4) flat([x - 0.7, -35.76, x + 0.7, -35.64], WHITE, 0.024)
    for (const [x, z, w, h] of [[-52, -66, 24, 7], [-18, -70, 30, 10], [22, -69, 26, 8], [60, -66, 24, 9], [-82, -34, 14, 6], [-84, 6, 15, 8], [-82, 44, 14, 6], [96, -20, 15, 7], [96, 30, 16, 8]] as const)
      b.add(new T.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, HP), h > 7 ? '#cfe6cc' : '#dbeed7', x, -0.1, z, { s: [w, h, w * 0.62] })
  }

  /** 회사 땅 울타리: 뒤와 옆은 생울타리, 길 쪽은 낮은 화단 */
  function fence() {
    const H = 0.5
    const line = (r: Rect, i: number) => {
      solid([r[0] - 0.06, r[1] - 0.06, r[2] + 0.06, r[3] + 0.06], '#f3f1ec', 0.1)
      solid(r, i % 2 ? HEDGE : HEDGE2, H)
    }
    for (let x = lx0 - 0.6, i = 0; x < lx1 + 0.5; x += 3, i++) line([x, lz0 - 0.8, Math.min(x + 2.94, lx1 + 0.6), lz0 - 0.4], i)
    for (const x of [lx0 - 0.8, lx1 + 0.4]) for (let z = lz0 - 0.4, i = 0; z < lz1 - 0.2; z += 3, i++) line([x, z, x + 0.4, Math.min(z + 2.94, lz1)], i)
    const gx = plan.gate[0]
    for (let x = lx0; x < lx1 - 1; x += 1.8) {
      // 정문과 차가 드나드는 곳은 비운다
      if (Math.abs(x + 0.8 - gx) < 3 || (x > -15 && x < -9.4) || (x > -41.4 && x < -36)) continue
      solid([x, lz1 + 0.18, x + 1.6, lz1 + 0.52], WHITE, 0.2)
      for (let i = 0; i < 5; i++) flower(x + 0.2 + i * 0.3, lz1 + 0.35, i + Math.abs(Math.round(x)))
    }
  }
}

/** 공원 위를 도는 새들 */
function birds(K: Models): T.Object3D {
  const b = new K.Bits()
  for (let i = 0; i < 5; i++) {
    const at = [7 + (i % 3) * 0.8, 11 + i * 0.35, i * 0.9] as const
    const mv = { k: 'ride', rx: 15, rz: 9, v: 0.17, ph: i * 0.13, isTurning: true, flap: 5 + i * 0.4, at } as const
    for (const s of [-1, 1]) b.add(new T.BoxGeometry(0.2, 0.02, 0.5), '#ffffff', at[0] - 0.02, at[1] + 0.05, at[2] + s * 0.26, { rx: -s * 0.25, mv })
    b.add(new T.IcosahedronGeometry(0.1, 0), '#f4f6f9', at[0], at[1], at[2], { s: [2.1, 0.8, 0.8], mv })
  }
  return b.mesh()
}

/** 나무와 풀꽃. 같은 모양끼리 한 번에 그린다 */
function greens(K: Models, to: T.Group, plan: Plan3d, isLight: boolean, clear: readonly Rect[]) {
  const r = K.seeded(7)
  const [x0, z0, x1, z1] = plan.lot
  const spots: Record<string, number[][]> = {}
  const put = (kind: string, x: number, z: number, s: number) => {
    if (Math.abs(x - AVENUE_X) > 5 && !clear.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3])) (spots[kind] ??= []).push([x, z, s])
  }
  const KINDS = ['oak', 'pine', 'birch', 'bush', 'maple', 'ginkgo']
  const far = isLight ? 2 : 1 // 가벼운 화면은 회사 뒤 숲을 절반만 심는다
  for (let i = 0; i < 190; i += far) put(KINDS[i % KINDS.length], -50 + r() * 122, -24.6 + r() * 7.4, 0.8 + r() * 0.5)
  for (let i = 0; i < 46; i++) put(KINDS[i % KINDS.length], -44 + r() * 80, 36.6 + r() * 3.4, 0.85 + r() * 0.35)
  for (let i = 0; i < 44; i++) put(KINDS[i % KINDS.length], -56 + r() * 128, 59 + r() * 9, 0.9 + r() * 0.5)
  for (let i = 0; i < 44; i++) put(KINDS[i % KINDS.length], -60 + r() * 132, -56 + r() * 6, 1 + r() * 0.5)
  for (let x = -45; x < 62; x += 6.5) put('birch', x, 22.9, 1)
  for (let x = -47; x < 62; x += 12.2) put('birch', x, 13.9, 0.8)
  const kinds: [T.BufferGeometry, number[][]][] = Object.entries(spots).map(([kind, list]) => [K.distant(K.plant[kind])(6).geo(), list])
  const trees = kinds.length

  // 잔디밭 풀꽃: 건물·길·주차장 자리는 비운다
  const tufts: number[][] = []
  const petals: number[][][] = [[], [], []]
  const isGrass = (x: number, z: number) => {
    if (Math.abs(x - AVENUE_X) < 4.6 || (z > 13.2 && z < 22.6) || Math.abs(z - PARK_WALK_Z) < 1) return false
    const isLot = x > x0 && x < x1 && z > z0 && z < z1
    if (!isLot) return z > 22 || z < z0 - 1
    if (Math.abs(x - plan.gate[0]) < 1.8 && z > plan.gate[1]) return false
    if (x < -6 && x > -16 && z > 0 && plan.level >= 10) return false
    return !plan.floors[0].foot.some((q) => x > q[0] - 0.7 && x < q[2] + 0.7 && z > q[1] - 0.7 && z < q[3] + 0.7)
  }
  for (let i = 0; i < 1500; i += far) {
    const [x, z] = i < 700 ? [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)] : [-46 + r() * 100, i % 3 ? 22.6 + r() * 17 : -26 + r() * 11]
    if (!isGrass(x, z)) continue
    const s = 0.7 + r() * 0.7
    if (i % 3) tufts.push([x, z, s])
    else petals[i % petals.length].push([x, z, s])
  }
  const tuft = new K.Bits()
  const blade = new T.ConeGeometry(0.035, 0.2, 4)
  K.exact(() => {
    for (let i = 0; i < 4; i++) tuft.add(blade, i % 2 ? '#a9d3a4' : '#bfe0b8', Math.sin(i * 1.7) * 0.07, 0.09, Math.cos(i * 1.7) * 0.07, { rx: Math.cos(i * 1.7) * 0.3, rz: -Math.sin(i * 1.7) * 0.3 })
  })()
  kinds.push([tuft.geo(), tufts])
  petals.forEach((list, k) => {
    const f = new K.Bits()
    K.exact(() => {
      for (let i = 0; i < 3; i++) f.add(blade, '#a9d3a4', Math.sin(i * 2.1) * 0.1, 0.07, Math.cos(i * 2.1) * 0.1).add(new T.IcosahedronGeometry(0.05, 0), PETAL[(k * 2) % 5], Math.sin(i * 2.1) * 0.1, 0.19, Math.cos(i * 2.1) * 0.1)
    })()
    kinds.push([f.geo(), list])
  })

  const at = new T.Object3D()
  for (const [k, [geo, list]] of kinds.entries()) {
    if (!list.length) continue
    const m = new T.InstancedMesh(geo, K.mat, list.length)
    list.forEach(([x, z, s], i) => {
      at.position.set(x, 0, z)
      at.rotation.y = x * 7 + z * 3
      at.scale.setScalar(s)
      at.updateMatrix()
      m.setMatrixAt(i, at.matrix)
    })
    // 풀꽃 그림자는 보이지 않을 만큼 작아 그리지 않는다
    m.castShadow = k < trees
    m.receiveShadow = true
    m.frustumCulled = false
    to.add(m)
  }
}
