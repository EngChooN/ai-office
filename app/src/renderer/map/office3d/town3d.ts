// 3D 사무실의 동네 — 골목과 교차로, 이웃집 마당, 길 건너 공원과 개울, 뒷동네. 회사가 크면 뒤쪽 건물도 높아지고 동네도 자란다(growth3d.ts).
// 다니는 사람과 차는 보여 주기만 한다. 땅을 쓰는 회사 물건(마당·주차장·별관)은 building.ts
import * as T from 'three'
import { SITE_SLOTS } from '@shared/office3dSites'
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
const AVENUE_END = 110
const AVENUE: Rect = [AVENUE_X - 4.4, -AVENUE_END, AVENUE_X + 4.4, AVENUE_END]
/** 동쪽 길 보도의 바깥 끝 — 골목은 여기서 만난다 */
const AVENUE_SIDE = 4.2
/** 집들 앞 골목의 z. 마지막은 집 뒤 산책길로, 회사 뒤까지 이어진다 */
const LANES = [5.2, -5.1]
const BACK_WALK_Z = -16
const LANE_HALF = 0.95
/** 회사 울타리 옆으로 큰길과 골목을 잇는 샛길의 거리 */
const SIDE_LANE = 2
/** 뒷길 [북, 남] */
const BACK_ROAD = [-37.6, -33.8] as const
/** 뒷건물 사이로 산책길과 뒷길을 잇는 오솔길의 x */
const TRAILS = [-29, 4.4, 25.5]
const STREAM_Z = 44.5
/** 동네의 서쪽·동쪽 끝. 골목은 끝에서 남북 길로 이어진다 */
const WEST_END = -73
const EAST_END = 80
const PLOT_W = 6.1
/** 여기까지는 마당까지 꾸민 집, 그 너머는 집과 나무만 */
const NEAR_PLOTS = 6
/** 보도 가운데 */
export const WALK_N = 14.6
export const WALK_S = 21.4
const PARK_WALK_Z = 28.7

/** 프로젝트 건물 가운데의 z */
export const SITE_Z = 10

/** 길가 땅 한 칸 한 칸. 회사 땅·동쪽 길·공사장과 겹치는 칸은 뺀다 */
function plotsOf(plan: Plan3d): { x: number; k: number; isNear: boolean }[] {
  const [lx0, lz0, lx1, lz1] = plan.lot
  const lot: Rect = [lx0 - 1, lz0 - 1, lx1 + 1, lz1 + 1]
  const [aw, ae] = [AVENUE_X - AVENUE_SIDE, AVENUE_X + AVENUE_SIDE]
  const [west, east] = [lx0 - SIDE_LANE, lx1 + SIDE_LANE]
  const blocks = [[west - LANE_HALF, WEST_END + LANE_HALF, 0], ...(aw - lx1 > PLOT_W + SIDE_LANE * 2 ? [[east + LANE_HALF, aw, 2]] : []), [ae, EAST_END - LANE_HALF, 4]]
  return blocks.flatMap(([from, to, seed]) => {
    const s = Math.sign(to - from)
    // 남는 폭은 집 사이에 고르게 나눈다 — 한쪽 끝만 휑하지 않게
    const n = Math.floor(Math.abs(to - from) / PLOT_W)
    const step = Math.abs(to - from) / Math.max(1, n)
    return Array.from({ length: n }, (_, i) => ({ x: from + s * (i + 0.5) * step, k: i + seed, isNear: i < NEAR_PLOTS })).filter(({ x }) => {
      const r: Rect = [x - 2.9, -13, x + 2.9, 13]
      return !overlaps(r, lot) && !overlaps(r, AVENUE) && !plan.sites?.some((q) => overlaps(r, q))
    })
  })
}
/** 프로젝트 건물이 서는 x. 정문에서 가까운 자리부터 */
export const siteSlots = (plan: Plan3d): number[] =>
  plotsOf(plan)
    .map((q) => q.x)
    .sort((a, b) => Math.abs(a - plan.gate[0]) - Math.abs(b - plan.gate[0]))
    .slice(0, SITE_SLOTS)

type Put = (o: T.Object3D, x: number, z: number, ry?: number, s?: number) => T.Object3D

/** 이 단계부터 뒤쪽 집이 건물로 바뀐다 */
const REBUILD_STAGE = 3

export function buildTown(K: Models, group: T.Group, plan: Plan3d, isLight: boolean, stage: number, siteCount: number): StreetLife {
  const [lx0, lz0, lx1, lz1] = plan.lot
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
  const isTaken = (r: Rect) => overlaps(r, [lx0 - 1, lz0 - 1, lx1 + 1, lz1 + 1]) || overlaps(r, AVENUE) || !!plan.sites?.some((s) => overlaps(r, s))
  const [aw, ae] = [AVENUE_X - AVENUE_SIDE, AVENUE_X + AVENUE_SIDE]
  /** 회사와 동쪽 길 사이에 집이 들어갈 틈이 있는지 */
  const hasEastBlock = aw - lx1 > PLOT_W + SIDE_LANE * 2
  const [west, east] = [lx0 - SIDE_LANE, lx1 + SIDE_LANE]

  K.distant(K.exact(() => {
    avenue()
    lanes()
    neighbours()
    park()
    farm()
    school()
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
  const strolls: Point[][] = [
    [[west, 13.6], [west, LANES[0]], [WEST_END + 14, LANES[0]]],
    hasEastBlock ? [[aw, LANES[0]], [east, LANES[0]], [east, LANES[1]], [aw, LANES[1]]] : [[ae, LANES[0]], [EAST_END, LANES[0]]],
    [[west, LANES[1]], [west, BACK_WALK_Z], [aw, BACK_WALK_Z]],
  ]
  return new StreetLife(K, group, { westEnd: Math.min(-44, lx0 - 6), isLight, stage, parkZ: PARK_WALK_Z, lanes: strolls })

  /** 동쪽 큰길과 신호등이 있는 교차로 */
  function avenue() {
    const x = AVENUE_X
    flat([x - 2.5, -AVENUE_END, x + 2.5, AVENUE_END], ROAD, 0.014)
    for (const s of [-1, 1])
      for (const [z0, z1] of [[-AVENUE_END, BACK_ROAD[0]], [BACK_ROAD[1], STREET_Z - 2.5], [STREET_Z + 2.5, AVENUE_END]]) {
        flat([s < 0 ? x - 4.2 : x + 2.5, z0, s < 0 ? x - 2.5 : x + 4.2, z1], PAVE, 0.016)
        solid([x + s * 2.52 - 0.06, z0, x + s * 2.52 + 0.06, z1], CURB, 0.08)
      }
    // 교차로 안은 차선과 턱을 덮는다
    flat([x - 2.5, STREET_Z - 2.6, x + 2.5, STREET_Z + 2.6], ROAD, 0.075)
    for (let z = -108; z < 110; z += 3) if (Math.abs(z - STREET_Z) > 6 && Math.abs(z - (BACK_ROAD[0] + BACK_ROAD[1]) / 2) > 4.6) flat([x - 0.065, z - 0.75, x + 0.065, z + 0.75], WHITE, 0.022)
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const q = -2.05 + i * 0.82
        flat([x + s * 3.5 - 0.6, STREET_Z + q - 0.21, x + s * 3.5 + 0.6, STREET_Z + q + 0.21], WHITE, 0.03)
        flat([x + q - 0.21, STREET_Z + s * 3.5 - 0.6, x + q + 0.21, STREET_Z + s * 3.5 + 0.6], WHITE, 0.03)
      }
    // 뒷길과 만나는 건널목, 개울 위 다리 난간
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const q = -2.05 + i * 0.82
        flat([x + q - 0.21, (s < 0 ? BACK_ROAD[0] : BACK_ROAD[1]) + s * 0.8 - 0.5, x + q + 0.21, (s < 0 ? BACK_ROAD[0] : BACK_ROAD[1]) + s * 0.8 + 0.5], WHITE, 0.03)
      }
      const u = x + s * 4.1
      flat([u - 0.5, STREAM_Z - 6, u + 0.5, STREAM_Z + 6], '#e6e9ed', 0.05)
      for (const y of [0.34, 0.62]) solid([u - 0.05, STREAM_Z - 5.6, u + 0.05, STREAM_Z + 5.6], WHITE, 0.07, y)
      for (let i = 0; i < 8; i++) solid([u - 0.08, STREAM_Z - 5.6 + i * 1.6 - 0.08, u + 0.08, STREAM_Z - 5.6 + i * 1.6 + 0.08], WHITE, 0.78)
    }
    // 정문 앞 건널목
    const gx = plan.gate[0]
    for (let i = 0; i < 6; i++) flat([gx - 0.9, STREET_Z - 2.26 + i * 0.82, gx + 0.9, STREET_Z - 1.84 + i * 0.82], WHITE, 0.03)
    for (let z = -60; z < 66; z += 8) if (Math.abs(z - STREET_Z) > 7 && Math.abs(z - STREAM_Z) > 4) for (const s of [-1, 1]) put(z % 16 ? K.build.lamp() : K.plant.birch(Math.abs(z)).mesh(), x + s * 3.7, z)
  }

  /** 골목 한 줄: 바닥과 양쪽 턱. 다른 골목과 만나는 자리(cuts)에서는 턱을 끊는다 */
  function lane(axis: 'x' | 'z', at: number, from: number, to: number, cuts: readonly number[] = [], half = LANE_HALF) {
    if (to - from < 0.5) return
    const rect = (a: number, c: number, q0: number, q1: number): Rect => (axis === 'x' ? [a, at + q0, c, at + q1] : [at + q0, a, at + q1, c])
    // 만나는 자리에서 바닥이 겹쳐 번쩍이지 않게 남북 길을 조금 높인다
    flat(rect(from, to, -half, half), PAVE, axis === 'x' ? 0.012 : 0.016)
    const stops = [...cuts].filter((c) => c > from && c < to).sort((p, q) => p - q)
    ;[from, ...stops].forEach((a, i) => {
      const [u, v] = [i ? a + half : a, stops[i] === undefined ? to : stops[i] - half]
      if (v > u) for (const q of [-half, half]) solid(rect(u, v, q - 0.04, q + 0.04), '#dcd9d1', 0.05)
    })
  }
  /** 골목: 큰길·동쪽 길·뒷길과 모두 이어지고, 회사 땅과 동쪽 길을 가로지르지 않는다 */
  function lanes() {
    const rows = [...LANES, BACK_WALK_Z]
    for (const z of LANES) {
      lane('x', z, WEST_END, west - LANE_HALF)
      if (hasEastBlock) lane('x', z, east + LANE_HALF, aw)
      lane('x', z, ae, EAST_END)
    }
    lane('x', BACK_WALK_Z, WEST_END, aw, [west, ...TRAILS, ...(hasEastBlock ? [east] : [])])
    lane('x', BACK_WALK_Z, ae, EAST_END)
    for (const x of [west, ...(hasEastBlock ? [east] : [])]) lane('z', x, BACK_WALK_Z + LANE_HALF, 13.75, LANES)
    for (const x of [WEST_END, EAST_END]) lane('z', x, BACK_WALK_Z - LANE_HALF, 13.75, rows)
    for (const x of TRAILS) lane('z', x, BACK_ROAD[1] + 1.5, BACK_WALK_Z - LANE_HALF, [], 0.6)
    // 산책길의 등과 긴 의자
    for (let x = WEST_END + 6; x < EAST_END; x += 9) {
      if (Math.abs(x - AVENUE_X) < 6 || TRAILS.some((q) => Math.abs(x - q) < 1.6)) continue
      put(K.build.lamp(), x, BACK_WALK_Z - 1.4)
      if (Math.abs(x + 2.4 - AVENUE_X) > 6) put(K.build.bench(), x + 2.4, BACK_WALK_Z - 1.5)
    }
  }

  /** 길가 가게와 집, 집집마다 다른 마당. 사이사이 텃밭·농구장·주차장이 있다 */
  function neighbours() {
    const mine = siteSlots(plan).slice(0, siteCount)
    for (const { x, k, isNear } of plotsOf(plan)) {
        if (!mine.includes(x)) {
        put(K.build.shopHouse(5, [2.6, 3.7, 2.6, 3.3][k % 4], SHOP[k % 5], k), x, 10.4)
        if (isNear) shopFront(x, k)
        }
        home(x, 0, k, k + 2, isNear)
        if (stage >= REBUILD_STAGE && k % 5 !== 3) midrise(x, -9.6, k, 5 + (stage - REBUILD_STAGE) * 2.5)
        else home(x, -10, k + 3, k + 4, isNear)
        // 집 뒤 나무 울타리
        for (const q of [-2, 0, 2]) put(K.plant[q ? 'bush' : ['birch', 'oak', 'maple'][k % 3]](k + q + 3).mesh(), x + q, -13.7, 0, q ? 0.7 : 0.75)
    }
    for (let x = WEST_END + 3; x < EAST_END; x += 9) if (Math.abs(x - AVENUE_X) > 6) put(K.build.lamp(), x, 15.3)
    if (hasEastBlock) return
    // 회사가 동쪽 길까지 닿으면 사이에 꽃길만 둔다
    const mid = (lx1 + 0.9 + aw) / 2
    for (let z = -12; z < 12; z += 3.4) {
      put(K.plant.birch(Math.abs(z) + 2).mesh(), mid, z, 0, 0.8)
      for (let i = 0; i < 6; i++) flower(mid - 0.7 + (i % 3) * 0.6, z + 1.4 + Math.floor(i / 3) * 0.5, i)
    }
  }
  /** 한 자리: 대개는 집, 다섯 자리에 하나는 동네가 함께 쓰는 곳 */
  function home(x: number, z: number, k: number, color: number, isNear: boolean) {
    if (k % 5 === 3) return common(x, z, k)
    put(K.build.house(SHOP[color % 5], k), x, z)
    if (isNear) return yard(x, z, k)
    flat([x - 2.75, z - 2.3, x + 2.75, z + 4.05], GRASS[k % 2], 0.008)
    put(K.plant[['blossom', 'oak', 'maple'][k % 3]](k + 2).mesh(), x - 2, z + 3, 0, 0.75)
    solid([x - 2.75, z + 3.95, x + 2.75, z + 4.15], HEDGE, 0.36)
  }
  function common(x: number, z: number, k: number) {
    const r: Rect = [x - 2.7, z - 2.3, x + 2.7, z + 4]
    const kind = Math.floor(k / 5) % 3
    if (kind === 0) {
      // 농구장
      flat(r, '#cfdff0', 0.016)
      flat([x - 2.5, z - 2.1, x + 2.5, z + 3.8], '#dbe8f5', 0.02)
      disc(x, z + 0.85, 0.9, WHITE, 0.024)
      disc(x, z + 0.85, 0.82, '#dbe8f5', 0.028)
      flat([x - 2.5, z + 0.81, x + 2.5, z + 0.89], WHITE, 0.03)
      put(make(K, 'hoop'), x, z - 1.8)
      put(K.build.bench(), x + 2.2, z + 2.6, -HP)
    } else if (kind === 1) {
      // 동네 텃밭
      flat(r, '#eef3e2', 0.016)
      for (const u of [-1.4, 1.4]) for (const v of [-1, 1.2]) put(make(K, 'gardenBed'), x + u, z + v, 0, 0.95)
      put(make(K, 'picnic'), x, z + 3, 0.1, 0.7)
    } else {
      // 공용 주차장
      flat(r, '#e1e5ea', 0.016)
      for (let i = 0; i < 4; i++) flat([x - 2.6 + i * 1.73 - 0.04, z - 2, x - 2.6 + i * 1.73 + 0.04, z + 0.6], WHITE, 0.022)
      for (const [i, c] of ['#cfe0f7', '#f4c6b8'].entries()) put(K.build.car(c), x - 1.72 + i * 1.75, z - 0.7, HP, 0.92)
      put(make(K, 'charger'), x + 1.7, z - 1.9)
    }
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
    const [w, e] = [WEST_END, AVENUE[0] - 0.2]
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
      for (let x = -100; x < 104; x += 2)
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
    flat([-90, 50.2, 90, 51.8], PAVE, 0.01)
    for (let i = 0; i < 18; i++) {
      const x = -64 + i * 7.9
      if (Math.abs(x - AVENUE_X) > 6.5) put(K.build.house(SHOP[(i * 2) % 5], i), x, 55, Math.PI)
    }
  }

  /** 공원 서쪽의 농장: 이랑, 온실, 풍차, 과일나무, 헛간 */
  function farm() {
    const [x0, z0, x1, z1] = [-70, 31, -40, 40.6]
    flat([x0, z0, x1, z1], '#e3efd6', 0.006)
    for (const [i, c] of ['#a9d3a4', '#f2c94c', '#8dc09a', '#f0a08c', '#b9ddb2'].entries()) {
      const u = x0 + 3 + i * 3.3
      solid([u - 1.25, z0 + 1, u + 1.25, z1 - 1], '#e6d3b7', 0.08)
      for (const q of [-0.8, 0, 0.8]) for (let v = z0 + 1.6; v < z1 - 1.2; v += 0.95) b.add(new T.IcosahedronGeometry(0.24, 0), c, u + q, 0.22, v, { s: [1, 0.9 + ((v * 3) % 1) * 0.3, 1] })
    }
    put(make(K, 'greenhouse'), -50, 34.4, 0, 1.7)
    put(make(K, 'windmill'), -45.4, 34, 0.5, 1.8)
    put(K.build.house('#f0a08c', 3), -43.8, 38.4, Math.PI, 0.9)
    for (let i = 0; i < 5; i++) put(K.plant.fruit(i + 3).mesh(), -52.4 + i * 1.7, 38.6, 0, 0.8)
    for (let x = x0; x <= x1; x += 1.5) solid([x - 0.05, z0 - 0.05, x + 0.05, z0 + 0.05], WHITE, 0.5)
    for (const y of [0.2, 0.38]) solid([x0, z0 - 0.025, x1, z0 + 0.025], WHITE, 0.05, y)
    // 큰길과 공원길 사이: 과수원과 쉼터
    for (let i = 0; i < 9; i++) put(K.plant[['fruit', 'blossom'][i % 2]](i + 2).mesh(), -69 + i * 3.4, 25.4 + (i % 2) * 1.1, 0, 0.85)
    put(make(K, 'gazebo'), -39.6, 25.6, 0, 1.05)
    for (let x = -66; x < -38; x += 7) put(K.build.lamp(), x, PARK_WALK_Z + 1.15)
    for (const x of [-46, -62]) flat([x - 0.75, 22.2, x + 0.75, PARK_WALK_Z], PAVE)
  }

  /** 동쪽 길 건너 학교: 운동장, 교실 건물, 놀이터 */
  function school() {
    const [x0, z0, x1, z1] = [ae + 1.6, 23.8, EAST_END, 40.6]
    flat([x0, z0, x1, z1], '#eef1ea', 0.006)
    // 교실
    put(K.build.tower(15, 4.6, 4.6, WHITE, 6), x1 - 9.4, z1 - 3.4)
    put(K.build.tower(4.4, 6.4, 4.8, WHITE, 3), x1 - 19, z1 - 3.4)
    for (let i = 0; i < 10; i++) flower(x1 - 16 + i * 1.5, z1 - 6.6, i)
    // 달리기 길과 잔디 구장
    const [cx, cz] = [x1 - 14, z0 + 5.4]
    const oval = (rx: number, rz: number, c: string, y: number) => {
      flat([cx - rx + rz, cz - rz, cx + rx - rz, cz + rz], c, y)
      for (const s of [-1, 1]) disc(cx + s * (rx - rz), cz, rz, c, y)
    }
    oval(11.4, 4.8, '#f1c9b4', 0.014)
    oval(10.7, 4.1, WHITE, 0.018)
    oval(10.6, 4, '#f1c9b4', 0.022)
    oval(9.9, 3.3, '#cfe8c9', 0.026)
    flat([cx - 0.05, cz - 3.2, cx + 0.05, cz + 3.2], WHITE, 0.032)
    disc(cx, cz, 1.1, WHITE, 0.03)
    disc(cx, cz, 1.02, '#cfe8c9', 0.034)
    for (const s of [-1, 1]) {
      const u = cx + s * 7.6
      for (const q of [-1, 1]) solid([u - 0.05, cz + q - 0.05, u + 0.05, cz + q + 0.05], WHITE, 0.9)
      solid([u - 0.05, cz - 1, u + 0.05, cz + 1], WHITE, 0.08, 0.86)
    }
    // 놀이터와 자전거 보관대
    disc(x0 + 4.2, z1 - 4, 3.4, '#fbf2e1', 0.012, 2.8)
    put(make(K, 'swing'), x0 + 3, z1 - 4.6, 0.2)
    put(make(K, 'slide'), x0 + 5.6, z1 - 3.4, 0.8)
    put(make(K, 'bikeRack'), x0 + 3.4, z0 + 1.6)
    // 울타리 나무
    for (let x = x0 + 1; x < x1; x += 3.1) put(K.plant.birch(Math.round(x)).mesh(), x, z0 - 0.5, 0, 0.75)
    for (let z = z0 + 2; z < z1; z += 3.1) put(K.plant.oak(Math.round(z)).mesh(), x1 + 0.9, z, 0, 0.8)
    for (let z = z0; z < z1; z += 2) solid([x0 - 0.12, z, x0 + 0.12, z + 1.8], HEDGE, 0.42)
  }

  /** 뒷동네: 회사 레벨만큼 높고 많아지는 건물과 뒷길, 그 너머 언덕 */
  function backTown() {
    const tall = 0.62 + (plan.level / 20) * 0.75
    const rows = [
      [-28.4, [[-66, 7, 6, 6], [-55, 6, 7, 5], [-44, 6, 5, 6], [-34, 7, 6, 6], [-23.5, 6, 4.5, 5], [-12.5, 8, 7, 5], [-1.5, 7, 5, 5], [9.5, 6, 8, 6], [20, 8, 5.5, 6], [30, 6, 6, 5.5], [51, 7, 6, 6], [61, 6, 8, 6], [72, 7, 5, 6]]],
      [-43.5, [[-72, 7, 8, 6], [-61, 6, 5, 6], [-50, 8, 6, 6], [-38, 6, 9, 6], [-27, 8, 6, 6], [-15, 6, 11, 6], [-5, 7, 7, 6], [6, 8, 10, 6], [17, 6, 7, 6], [27, 8, 12, 6], [52, 8, 9, 6], [63, 6, 7, 6], [74, 8, 9, 6]]],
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
    flat([-100, BACK_ROAD[0], 104, BACK_ROAD[1]], ROAD, 0.01)
    for (const z of [BACK_ROAD[0] - 0.8, BACK_ROAD[1] + 0.8]) for (const [a, c] of [[-100, aw], [ae, 104]]) flat([a, z - 0.75, c, z + 0.75], PAVE)
    // 길가에 댄 차
    for (const [i, x] of [-52, -31, -8, 12, 23, 57, 66].entries()) put(K.build.car(SHOP[i % 5]), x, i % 2 ? BACK_ROAD[0] + 0.7 : BACK_ROAD[1] - 0.7, i % 2 ? Math.PI : 0)
    for (let x = -98; x < 102; x += 3.2) if (Math.abs(x - AVENUE_X) > 4) flat([x - 0.7, -35.76, x + 0.7, -35.64], WHITE, 0.024)
    for (const [x, z, w, h] of [[-52, -66, 24, 7], [-18, -70, 30, 10], [22, -69, 26, 8], [60, -66, 24, 9], [-95, -30, 17, 8], [-96, 4, 16, 9], [-94, 40, 16, 7], [100, -20, 15, 7], [101, 30, 16, 8], [-60, 84, 26, 8], [-14, 88, 30, 9], [70, 86, 28, 8]] as const)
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
    if (Math.abs(x - AVENUE_X) > 5 && !isWay(x, z) && !clear.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3])) (spots[kind] ??= []).push([x, z, s])
  }
  const KINDS = ['oak', 'pine', 'birch', 'bush', 'maple', 'ginkgo']
  // 산책길과 오솔길, 농장과 학교 자리에는 심지 않는다
  const isWay = (x: number, z: number) => (z < BACK_WALK_Z + 1 && z > BACK_ROAD[1] && TRAILS.some((q) => Math.abs(x - q) < 1.5)) || (z > 30.6 && z < 41 && (x < -39.6 || x > AVENUE_X))
  const far = isLight ? 2 : 1 // 가벼운 화면은 회사 뒤 숲을 절반만 심는다
  for (let i = 0; i < 230; i += far) put(KINDS[i % KINDS.length], -76 + r() * 158, -24.6 + r() * 7.4, 0.8 + r() * 0.5)
  for (let i = 0; i < 46; i++) put(KINDS[i % KINDS.length], -44 + r() * 80, 36.6 + r() * 3.4, 0.85 + r() * 0.35)
  for (let i = 0; i < 64; i++) put(KINDS[i % KINDS.length], -80 + r() * 164, 59 + r() * 9, 0.9 + r() * 0.5)
  for (let i = 0; i < 60; i++) put(KINDS[i % KINDS.length], -84 + r() * 168, -56 + r() * 6, 1 + r() * 0.5)
  // 동네 양 끝을 두르는 숲
  for (let i = 0; i < 70; i += far) put(KINDS[i % KINDS.length], i % 2 ? WEST_END - 1.8 - r() * 7 : EAST_END + 2 + r() * 7, -22 + r() * 62, 0.85 + r() * 0.45)
  for (let x = -71; x < 80; x += 6.5) put('birch', x, 22.9, 1)
  for (let x = -71.4; x < 80; x += 12.2) put('birch', x, 13.9, 0.8)
  const kinds: [T.BufferGeometry, number[][]][] = Object.entries(spots).map(([kind, list]) => [K.distant(K.plant[kind])(6).geo(), list])
  const trees = kinds.length

  // 잔디밭 풀꽃: 건물·길·주차장 자리는 비운다
  const tufts: number[][] = []
  const petals: number[][][] = [[], [], []]
  const isGrass = (x: number, z: number) => {
    if (Math.abs(x - AVENUE_X) < 4.6 || (z > 13.2 && z < 22.6) || Math.abs(z - PARK_WALK_Z) < 1 || Math.abs(z - BACK_WALK_Z) < 1.1 || isWay(x, z)) return false
    const isLot = x > x0 && x < x1 && z > z0 && z < z1
    if (!isLot) return z > 22 || z < z0 - 1
    if (Math.abs(x - plan.gate[0]) < 1.8 && z > plan.gate[1]) return false
    if (x < -6 && x > -16 && z > 0 && plan.level >= 10) return false
    return !plan.floors[0].foot.some((q) => x > q[0] - 0.7 && x < q[2] + 0.7 && z > q[1] - 0.7 && z < q[3] + 0.7)
  }
  for (let i = 0; i < 2100; i += far) {
    const [x, z] = i < 700 ? [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)] : [-76 + r() * 158, i % 3 ? 22.6 + r() * 17 : -26 + r() * 11]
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
