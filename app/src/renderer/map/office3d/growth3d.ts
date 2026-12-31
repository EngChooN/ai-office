// 동네가 자라며 생기는 것들 — 1 장터, 2 회전목마와 거리 깃발, 3 대관람차, 4 전망 타워와 열기구. 단계는 shared/office3dTown.ts
import * as T from 'three'
import type { Models } from './models'
import type { Move } from './motion3d'
import type { Rect } from './plan3d'

const HP = Math.PI / 2
const TAU = Math.PI * 2
const WHITE = '#ffffff'
const PALE = '#eef1f6'
const OAK = '#ecdcc6'
const CANDY = ['#5B9BEF', '#f0a08c', '#f2c94c', '#8dc09a', '#b7a9e6', '#f7a8b8']

const WHEEL_AT = [16, -20.6] as const
const TOWER_AT = [-6, -20.8] as const
const CAROUSEL_AT = [4.1, 34.6] as const
/** 장터 자리: 정류장·간이매점·공원 샛길 사이 */
const STALLS = [-5.6, 6.2, 15.2, 19.6]
const STALL_Z = 24.4
const BUNTING_X = [-22, -10, 9, 21]

/** 나무를 심지 않을 자리 */
export const growthSpots = (stage: number): Rect[] => [
  ...(stage >= 3 ? [[WHEEL_AT[0] - 5, -24.6, WHEEL_AT[0] + 5, -16.6] as Rect] : []),
  ...(stage >= 4 ? [[TOWER_AT[0] - 3.4, -24.4, TOWER_AT[0] + 3.4, -17] as Rect] : []),
  ...(stage >= 2 ? [[CAROUSEL_AT[0] - 2.8, CAROUSEL_AT[1] - 2.8, CAROUSEL_AT[0] + 2.8, CAROUSEL_AT[1] + 2.8] as Rect] : []),
]

export function buildGrowth(K: Models, group: T.Group, stage: number) {
  const put = (o: T.Object3D, x: number, z: number, ry = 0) => {
    o.position.set(x, 0, z)
    o.rotation.y = ry
    group.add(o)
  }
  if (stage >= 1) STALLS.forEach((x, i) => put(stall(K, i), x, STALL_Z, Math.PI))
  if (stage >= 2) {
    put(carousel(K), ...CAROUSEL_AT)
    BUNTING_X.forEach((x, i) => put(bunting(K, i), x, 18))
  }
  if (stage >= 3) put(ferrisWheel(K), ...WHEEL_AT, HP / 2)
  if (stage >= 4) {
    put(skyTower(K), ...TOWER_AT)
    put(balloons(K), 0, 0)
  }
}

/** 줄무늬 차양 아래 과일·꽃·빵을 파는 노점 */
function stall(K: Models, i: number): T.Object3D {
  const { box, cyl, sph } = K.geo
  const k = new K.Kit()
  const c = CANDY[i % CANDY.length]
  for (const x of [-0.8, 0.8]) for (const z of [-0.45, 0.45]) k.m.add(cyl(0.03, 0.03, 1.7, 8), WHITE, x, 0.85, z)
  k.m.add(box(1.7, 0.7, 0.8, 0.04), OAK, 0, 0.35, 0.1).add(box(1.8, 0.06, 0.9, 0.02), WHITE, 0, 0.73, 0.1)
  for (let q = 0; q < 6; q++) k.m.add(box(0.32, 0.05, 1.5, 0.01), q % 2 ? WHITE : c, -0.8 + q * 0.32, 1.74, 0.1, { rx: 0.2 })
  const goods = [['#f0a08c', '#f2c94c', '#8dc09a'], ['#f7a8b8', '#c9bdf0', '#fbe08a'], ['#e3b98a', '#d9a673', '#ecdcc6'], ['#f6c79a', '#f0a08c', '#fbe08a']][i % 4]
  for (let q = 0; q < 12; q++) k.m.add(sph(8, 6), goods[Math.floor((q % 6) / 2)], -0.65 + (q % 6) * 0.26, 0.82, q > 5 ? 0.3 : 0.02, { s: 0.1 })
  k.l.add(sph(8, 6), '#ffe9a8', 0, 1.5, 0.4, { s: 0.07 })
  return k.group()
}

function carousel(K: Models): T.Object3D {
  const { box, cyl, sph, cap } = K.geo
  const k = new K.Kit()
  k.m.add(cyl(2.2, 2.3, 0.18, 48), WHITE, 0, 0.09, 0).add(cyl(2, 2, 0.06, 48), '#dbe9fb', 0, 0.2, 0).add(cyl(0.42, 0.42, 2, 24), '#fbe7c0', 0, 1.2, 0)
  const turn: Move = { k: 'spin', a: 'y', v: 0.5, at: [0, 0, 0] }
  // 지붕은 줄무늬 원뿔
  for (let i = 0; i < 12; i++) k.m.add(new T.ConeGeometry(2.25, 0.95, 3, 1, false, (i / 12) * TAU, TAU / 12), i % 2 ? WHITE : '#5B9BEF', 0, 2.7, 0, { mv: turn })
  k.m.add(cyl(2.27, 2.27, 0.16, 48), '#fbe7c0', 0, 2.2, 0, { mv: turn }).add(sph(12, 10), '#f2c94c', 0, 3.24, 0, { s: 0.13 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    const [x, z] = [Math.cos(a) * 1.55, Math.sin(a) * 1.55]
    k.m.add(cyl(0.02, 0.02, 2, 6), '#f0cf7a', x, 1.2, z, { mv: turn })
    const horse = CANDY[i % CANDY.length]
    const o = { ry: -a - HP, mv: turn }
    const y = 0.72 + (i % 2) * 0.22
    const [fx, fz] = [-Math.sin(a), Math.cos(a)]
    k.m.add(cap(0.13, 0.32), WHITE, x, y, z, { ...o, rz: HP })
    k.m.add(box(0.2, 0.06, 0.26, 0.02), horse, x, y + 0.13, z, o).add(cap(0.075, 0.16), WHITE, x + fx * 0.27, y + 0.2, z + fz * 0.27, { mv: turn }).add(sph(10, 8), WHITE, x + fx * 0.35, y + 0.34, z + fz * 0.35, { s: 0.1, mv: turn })
    k.l.add(sph(8, 6), '#ffe08a', Math.cos(a + 0.39) * 2.24, 2.16, Math.sin(a + 0.39) * 2.24, { s: 0.05, mv: { k: 'blink', v: 0.7, on: 0.6, ph: (i % 2) / 2, at: [0, 0, 0] } })
  }
  return k.group()
}

/** 큰길을 가로지르는 삼각 깃발 줄 */
function bunting(K: Models, n: number): T.Object3D {
  const b = new K.Bits()
  const { cyl } = K.geo
  const SPAN = 4.3
  const H = 3.6
  for (const s of [-1, 1]) b.add(cyl(0.05, 0.07, H, 8), WHITE, 0, H / 2, s * SPAN)
  const N = 14
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1
    const y = H - 0.1 - (1 - u * u) * 0.65
    b.add(new T.ConeGeometry(0.2, 0.42, 3), CANDY[(i + n) % CANDY.length], 0, y - 0.2, u * SPAN, { rx: Math.PI, s: [0.12, 1, 1], mv: { k: 'sway', a: 'x', mid: Math.PI, v: 1.4, amp: 0.12, ph: i * 0.6, at: [0, y - 0.2, u * SPAN] } })
    if (i < N) {
      const v = ((i + 1) / N) * 2 - 1
      const y2 = H - 0.1 - (1 - v * v) * 0.65
      const [dy, dz] = [y2 - y, (v - u) * SPAN]
      b.add(cyl(0.012, 0.012, Math.hypot(dy, dz), 4), '#c3ccd8', 0, (y + y2) / 2, ((u + v) / 2) * SPAN, { rx: HP - Math.atan2(dy, dz) })
    }
  }
  return b.mesh()
}

function ferrisWheel(K: Models): T.Object3D {
  const { box, cyl, tor, sph, cap } = K.geo
  const k = new K.Kit()
  const [R, Y, V, N] = [4.2, 5.5, 0.16, 10]
  k.m.add(box(6, 0.24, 3, 0.1), PALE, 0, 0.12, 0)
  for (const s of [-1, 1]) for (const q of [-1, 1]) k.m.add(cyl(0.09, 0.13, Math.hypot(Y, 1.9), 10), WHITE, q * 0.95, Y / 2 + 0.1, s * 0.75, { rz: q * Math.atan2(1.9, Y) })
  const turn: Move = { k: 'spin', a: 'z', v: V, at: [0, Y, 0] }
  for (const s of [-1, 1]) {
    k.m.add(tor(R, 0.075, TAU, 64), '#5B9BEF', 0, Y, s * 0.42, { mv: turn }).add(tor(R * 0.55, 0.045, TAU, 48), '#cfe0f7', 0, Y, s * 0.42, { mv: turn })
    for (let i = 0; i < N / 2; i++) k.m.add(box(R * 2, 0.06, 0.05, 0.01), WHITE, 0, Y, s * 0.42, { rz: (i / N) * TAU, mv: turn })
  }
  k.m.add(cyl(0.3, 0.3, 1.7, 24), '#f2c94c', 0, Y, 0, { rx: HP })
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU
    const [x, y] = [Math.cos(a) * R, Y + Math.sin(a) * R]
    // 바퀴와 같은 빠르기로 돌되 늘 바로 서 있다
    const ride = (dy: number): Move => ({ k: 'ride', at: [x, y + dy, 0], ph: a, rx: R, rz: 0, dy: R, v: V })
    k.m.add(cap(0.36, 0.2), CANDY[i % CANDY.length], x, y - 0.45, 0, { mv: ride(-0.45) }).add(cyl(0.375, 0.375, 0.24, 20), PALE, x, y - 0.4, 0, { mv: ride(-0.4) })
    const [lx, ly] = [Math.cos(a + 0.31) * R, Math.sin(a + 0.31) * R]
    k.l.add(sph(8, 6), '#fff0b8', x * 0 + lx, Y + ly, 0.5, { s: 0.085, mv: turn })
  }
  return k.group()
}

/** 꼭대기 불이 깜박이는 전망 타워 */
function skyTower(K: Models): T.Object3D {
  const { cyl, tor, sph } = K.geo
  const k = new K.Kit()
  k.m.add(cyl(2.6, 2.9, 0.5, 48), PALE, 0, 0.25, 0).add(cyl(1.7, 2.2, 1.1, 40), WHITE, 0, 1, 0)
  k.m.add(cyl(0.5, 1.05, 12, 32), WHITE, 0, 7.4, 0)
  for (let i = 0; i < 5; i++) k.m.add(tor(0.98 - i * 0.09, 0.05), '#a9cbef', 0, 3 + i * 2, 0, { rx: HP })
  k.m.add(cyl(1.75, 0.7, 0.9, 40), '#5B9BEF', 0, 13.4, 0).add(cyl(1.85, 1.8, 0.75, 40), '#cfe4fa', 0, 14.2, 0).add(cyl(1.3, 1.85, 0.4, 40), WHITE, 0, 14.78, 0).add(cyl(0.7, 0.95, 0.7, 32), '#5B9BEF', 0, 15.3, 0).add(cyl(0.05, 0.16, 3, 12), WHITE, 0, 17.1, 0)
  for (let i = 0; i < 12; i++) k.l.add(sph(8, 6), '#fff0b8', Math.cos((i / 12) * TAU) * 1.84, 14.2, Math.sin((i / 12) * TAU) * 1.84, { s: [0.1, 0.16, 0.1] })
  k.l.add(sph(12, 10), '#ff8f80', 0, 18.65, 0, { s: 0.15, mv: { k: 'blink', v: 0.5, on: 0.6, at: [0, 0, 0] } })
  return k.group()
}

/** 하늘을 천천히 도는 열기구 */
function balloons(K: Models): T.Object3D {
  const { box, cyl, sph } = K.geo
  const b = new K.Bits()
  for (const [i, x, y, z] of [[0, -20, 13, -16], [2, 30, 15, -4], [5, 24, 12, 26]] as const) {
    const move = (dy: number): Move => ({ k: 'ride', at: [x, y + dy, z], rx: 5, rz: 3, dy: 0.7, v: 0.07, ph: i })
    b.add(sph(24, 18), CANDY[i], x, y, z, { s: [1.25, 1.4, 1.25], mv: move(0) }).add(cyl(1.27, 1.27, 0.34, 32), WHITE, x, y, z, { mv: move(0) })
    b.add(cyl(0.62, 0.3, 0.55, 20), CANDY[i], x, y - 1.35, z, { mv: move(-1.35) }).add(box(0.5, 0.36, 0.5, 0.06), '#d9b98f', x, y - 2.15, z, { mv: move(-2.15) })
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.add(cyl(0.012, 0.012, 0.5, 4), '#b99a82', x + s * 0.2, y - 1.78, z + q * 0.2, { mv: { ...move(-1.78), at: [x + s * 0.2, y - 1.78, z + q * 0.2] } })
  }
  return b.mesh()
}
