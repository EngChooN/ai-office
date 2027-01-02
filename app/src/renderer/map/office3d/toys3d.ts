// 직원이 직접 쓰는 놀이 기구 — 어디에 서거나 앉는지, 어떤 자세로 노는지, 공처럼 같이 움직이는 것.
// 자리는 모형 기준(x 옆, z 앞)이다. 누가 언제 쓸지는 people3d가 고른다. 꾸민 모습이라 실제 업무와 상관없다. 테스트: scripts/office3dToys.test.mts
import type * as T from 'three'
import { LEAN_BACK, restAct, deskAct, TYPE, type Act, type Held } from './acts3d.ts'
import type { Models, Pose } from './models'

export interface ToySpot {
  x: number
  z: number
  ry: number
  y?: number
  /** 앉는다 (y가 앉는 높이) */
  isSeat?: true
  /** 걸어와서 올라타기 직전에 서는 곳 */
  exit: readonly [x: number, z: number]
}
export interface PlayWorld {
  K: Pick<Models, 'motionAt' | 'walkAt'>
  /** 몇 번째 자리인지, 지금 몇 명이 노는지 */
  i: number
  n: number
  /** 함께 노는 사람끼리 같은 박자 */
  beat: number
}
export interface Played {
  pose: Pose
  /** 자리에서 떠오른 높이 */
  hop?: number
  /** 자세를 따라가는 빠르기 */
  rate?: number
  held?: Held
}
export interface Toy {
  spots: readonly ToySpot[]
  /** 노는 시간 (초) */
  seconds: readonly [number, number]
  play(t: number, w: PlayWorld): Played
  /** 공·다트처럼 노는 동안에만 보이는 것 */
  fx?: (K: Models) => T.Mesh
  /** ts = 자리마다 놀기 시작하고 지난 초 (비었으면 -1). 안 보일 때는 null */
  move?: (beat: number, ts: readonly number[]) => readonly [x: number, y: number, z: number] | null
}

const PI = Math.PI
const HP = PI / 2
const facing = (x: number, z: number, ry: number, far: number, o: Partial<ToySpot> = {}): ToySpot => ({ x, z, ry, exit: [x - Math.sin(ry) * far, z - Math.cos(ry) * far], ...o })
const ease = (u: number) => u * u * (3 - 2 * u)
const clamp = (u: number) => Math.min(1, Math.max(0, u))
/** 0↔1을 오간다 */
const swing = (t: number, sec: number) => {
  const q = (t / sec) % 2
  return q < 1 ? q : 2 - q
}
/** 공이 내 쪽 끝(0 또는 1)에 닿는 순간 1 */
const hitAt = (t: number, sec: number, end: number) => Math.max(0, 1 - Math.abs(swing(t, sec) - end) / 0.24)
const ballOf = (color: string, r: number) => (K: Models) => new K.Bits().add(K.geo.sph(14, 10), color, 0, 0, 0, { s: r }).mesh()
const doing = (k: Act, t: number) => ({ k, t, d: 60, n: 0, q: 0, side: 1 })
const anyone = (ts: readonly number[]) => Math.max(...ts)
const GUARD: Pose = { aLx: -1.05, aLz: 0.2, eLx: -1.5, aRx: -1.05, aRz: -0.2, eRx: -1.5 }
/** 발 받침에 다리를 뻗는다 — 무릎을 굽히면 의자 속에 묻혀 안 보인다 */
const ON_REST: Pose = { hL: -1.36, kL: 0.62, hR: -1.4, kR: 0.7 }
const KNEES: Pose = { hL: -0.2, kL: 0.38, hR: -0.2, kR: 0.38, y: -0.02 }
const CHEER: Pose = { aLx: 0, aLz: -2.6, eLx: 0, eLz: 0, aRx: 0, aRz: 2.6, eRx: 0, eRz: 0, hx: -0.18 }

const POOL = 3.4
const DART = 2
const SHOT = 2.2
const PUTT = 3.6
const RALLY = 0.62
const PUCK = 0.55
const SPIN = 0.7
/** 요가: 만세 → 나무 자세 → 몸 숙이기 → 전사 자세 */
const YOGA: readonly Pose[] = [
  { aLx: 0, aLz: -2.9, eLx: 0, eLz: 0.3, aRx: 0, aRz: 2.9, eRx: 0, eRz: -0.3, hx: -0.12 },
  { aLx: 0, aLz: -2.9, eLx: 0, eLz: 0.3, aRx: 0, aRz: 2.9, eRx: 0, eRz: -0.3, hR: -1.1, kR: 2.1 },
  { tx: 1.15, hx: 0.3, aLx: -1.5, aLz: 0, eLx: 0, aRx: -1.5, aRz: 0, eRx: 0 },
  { aLx: 0, aLz: -1.5, eLx: 0, eLz: 0, aRx: 0, aRz: 1.5, eRx: 0, eRz: 0, hL: -0.85, kL: 0.9, hR: 0.6, kR: 0.1, y: -0.1, hy: 0.5 },
]
const PHOTO: readonly Pose[] = [
  { aRx: -0.5, aRz: 1.1, eRx: -1.9, hz: 0.16 },
  { aLx: 0, aLz: -2.3, eLx: 0, eLz: 1.5, aRx: 0, aRz: 2.3, eRx: 0, eRz: -1.5 },
  { ...CHEER, hL: -0.5, kL: 1 },
  { aLx: -0.2, aLz: -0.6, eLx: -1.4, eLz: 1.3, aRx: -0.2, aRz: 0.6, eRx: -1.4, eRz: -1.3, hz: -0.14, tz: 0.06 },
]
const dance = (t: number): Pose => restAct(doing('dance', t), { K: { motionAt: () => null }, isSeated: false })

export const TOYS: Record<string, Toy> = {
  // ── 전부터 팔던 물건 ──
  pool: {
    spots: [facing(-0.35, 1, PI, 0.12), facing(0.35, -1, 0, 0.12)],
    seconds: [18, 30],
    // 번갈아 겨누고 친다. 기다리는 쪽은 큐를 세우고 본다
    play(_, { i, n, beat }) {
      const turn = Math.floor(beat / POOL) % 2
      const c = beat % POOL
      if (n > 1 && turn !== i) return { held: 'cue', pose: { aRx: -0.75, aRz: 0.1, eRx: -0.95, hx: 0.12, hz: 0.08, hy: Math.sin(beat) * 0.2 } }
      const pull = c < 1.9 ? Math.sin(c * 5) * 0.14 : c < 2.1 ? -0.45 : 0
      return { held: 'cue', rate: c > 1.9 && c < 2.2 ? 26 : 10, pose: c < 2.6 ? { tx: 0.62, hx: -0.34, aLx: -1.75, aLz: 0.14, eLx: -0.1, aRx: -0.55 + pull, aRz: 0.16, eRx: -0.95, hR: 0.2, kR: 0.15, hL: -0.3, kL: 0.35 } : { hx: 0.1, tx: 0.1 } }
    },
    fx: ballOf('#ffffff', 0.042),
    move: (beat, ts) => {
      if (anyone(ts) < 0) return null
      const c = beat % POOL
      const turn = ts.every((t) => t >= 0) ? Math.floor(beat / POOL) % 2 : ts[0] >= 0 ? 0 : 1
      const from = turn ? [0.35, -0.34] : [-0.35, 0.34]
      const u = clamp((c - 2) / 1.2)
      const go = 1 - (1 - u) ** 3
      return [from[0] * (1 - 2 * go), 0.655, from[1] * (1 - 2 * go)]
    },
  },
  piano: {
    spots: [facing(0, 0.68, PI, 0.75, { y: 0.02, isSeat: true })],
    seconds: [16, 28],
    play: (t, { K }) => ({ rate: 22, pose: deskAct(doing('keys', t), 0.02, { K, isSeated: true, screens: 1 }).pose }),
  },
  dart: {
    spots: [facing(0, 1.75, PI, 0.05)],
    seconds: [12, 20],
    play(t) {
      const c = t % DART
      if (c < 0.9) return { held: 'dart', pose: { aRx: -1.5, aRz: 0.05, eRx: -1.35 + Math.sin(t * 8) * 0.06, hx: -0.04, tx: 0.05, hL: -0.14, kL: 0.2 } }
      if (c < 1.2) return { held: null, rate: 28, pose: { aRx: -1.6, aRz: 0, eRx: -0.05, tx: 0.16, hL: -0.2, kL: 0.26 } }
      return { held: null, pose: Math.floor(t / DART) % 3 === 2 ? CHEER : { hz: 0.12, hx: -0.02 } }
    },
    fx: (K) => new K.Bits().add(K.geo.cyl(0.008, 0.02, 0.16, 8), '#f2c94c', 0, 0, 0, { rx: HP }).mesh(),
    move: (_, [t]) => {
      const u = ((t % DART) - 0.95) / 0.3
      if (t < 0 || u < 0) return null
      const q = clamp(u)
      const n = Math.floor(t / DART)
      return [Math.sin(n * 2.4) * 0.16 * q, 1.2 + Math.sin(q * PI) * 0.1 + Math.cos(n * 1.7) * 0.14 * q, 1.4 - q * 1.3]
    },
  },
  punch: {
    spots: [facing(0, 0.72, PI, 0.15)],
    seconds: [10, 18],
    play(t) {
      const c = t % 3.4
      const k = Math.floor(c / 0.26)
      const step = Math.sin(t * 7) * 0.02
      if (c > 2.6) return { pose: { ...GUARD, ...KNEES, tz: Math.sin(t * 6) * 0.08 } }
      const jab: Pose = k % 2 ? {} : k % 4 ? { aLx: -1.55, aLz: 0.05, eLx: -0.05, ty: -0.3 } : { aRx: -1.55, aRz: -0.05, eRx: -0.05, ty: 0.3 }
      return { rate: 26, pose: { ...GUARD, ...KNEES, tx: 0.12, ...jab, y: -0.02 + step } }
    },
  },
  foosball: {
    spots: [facing(0, 0.86, PI, 0.12), facing(0, -0.86, 0, 0.12)],
    seconds: [16, 28],
    play(t, { i, beat }) {
      const hit = hitAt(beat, PUCK, i)
      if (beat % 13 > 12) return { pose: Math.floor(beat / 13) % 2 === i ? CHEER : { hx: 0.4, tx: 0.1 } }
      return { rate: 22, pose: { ...KNEES, tx: 0.26, hx: 0.16, aLx: -0.85 + Math.sin(t * 6) * 0.12, aLz: -0.12, eLx: -0.45, aRx: -0.85 - Math.cos(t * 7) * 0.12, aRz: 0.12, eRx: -0.45 - hit * 0.4, eRz: hit * 0.4 } }
    },
    fx: ballOf('#ffffff', 0.028),
    move: (beat, ts) => (anyone(ts) < 0 ? null : [Math.sin(beat * 1.3) * 0.5, 0.775, 0.26 - swing(beat, PUCK) * 0.52]),
  },
  yoga: {
    spots: [facing(0, 0.05, 0, -1.2, { y: 0.045 })],
    seconds: [20, 32],
    play: (t) => ({ rate: 3.4, pose: YOGA[Math.floor(t / 4) % YOGA.length] }),
  },
  climbWall: {
    spots: [facing(0, 0.24, PI, 0.95, { y: 0.12 })],
    seconds: [16, 26],
    // 손발을 번갈아 뻗어 오르고, 꼭대기에서 손을 흔든 다음 내려온다
    play(t) {
      const c = t % 9
      const hop = c < 4.5 ? ease(clamp(c / 4.5)) * 0.72 : c < 6 ? 0.72 : ease(clamp((9 - c) / 3)) * 0.72
      if (c >= 4.5 && c < 6) return { hop, pose: { aLx: -2.6, eLx: -0.1, aRx: 0, aRz: 2.4, eRx: 0, eRz: Math.sin(t * 12) * 0.4, hL: -0.7, kL: 1.1, hR: -0.4, kR: 0.8, hy: 0.6 } }
      const v = Math.sin(t * 4.2)
      return { hop, rate: 14, pose: { aLx: -2.35 - v * 0.5, aLz: -0.15, eLx: -0.35 + v * 0.3, aRx: -2.35 + v * 0.5, aRz: 0.15, eRx: -0.35 - v * 0.3, hL: -0.8 + v * 0.45, kL: 1.2 - v * 0.5, hR: -0.8 - v * 0.45, kR: 1.2 + v * 0.5, hx: -0.3, tz: v * 0.08 } }
    },
  },
  vrBooth: {
    spots: [facing(0, 0, 0, -0.95, { y: 0.09 })],
    seconds: [16, 28],
    play(t) {
      const c = t % 8
      const look = Math.sin(t * 1.3) * 0.5
      if (c < 3) return { held: 'vr', pose: { aLx: -1.3 + Math.sin(t * 2.3) * 0.3, aLz: -0.25, eLx: -0.3, aRx: -1.4 - Math.sin(t * 1.9) * 0.4, aRz: 0.25, eRx: -0.3, hy: look, ty: look * 0.4, hx: -0.12 } }
      if (c < 5.6) return { held: 'vr', rate: 20, pose: { aRx: -1.5 + Math.sin(t * 9) * 0.7, aRz: Math.cos(t * 9) * 0.5, eRx: -0.2, aLx: -0.8, eLx: -1.2, ...KNEES, hy: look * 0.6 } }
      return { held: 'vr', pose: { ...GUARD, tz: Math.sin(t * 3) * 0.2, tx: 0.2, ...KNEES, kL: 0.8, kR: 0.8, hL: -0.45, hR: -0.45, y: -0.06 } }
    },
  },
  massage: {
    spots: [facing(0, 0.1, 0, -1.05, { y: 0.2, isSeat: true })],
    seconds: [18, 34],
    play: (t, { K }) => ({ rate: 24, pose: { ...deskAct(doing('massage', t), 0.02, { K, isSeated: true, screens: 1 }).pose, ...ON_REST } }),
  },
  drum: {
    spots: [facing(0, -0.5, 0, 0.7, { y: 0.02, isSeat: true })],
    seconds: [14, 24],
    play(t) {
      const k = Math.floor(t / 0.16)
      const isBig = t % 3.2 > 2.7
      if (isBig) return { rate: 26, held: 'stick', pose: { aLx: -1.9 + (k % 2) * 0.7, aLz: -0.5, eLx: -0.4, aRx: -1.9 + (k % 2) * 0.7, aRz: 0.5, eRx: -0.4, hx: 0.2 } }
      return { rate: 28, held: 'stick', pose: { aLx: -0.9 - (k % 2) * 0.35, aLz: 0.05, eLx: -0.7, aRx: -1.25 + (k % 2) * 0.35, aRz: 0.15, eRx: -0.7, kR: 1.3 - (k % 4 === 0 ? 0.2 : 0), hx: Math.abs(Math.sin(t * 9.8)) * 0.24, tx: 0.08 } }
    },
  },
  gymBike: {
    spots: [{ x: 0, z: -0.24, ry: 0, y: 0.47, isSeat: true, exit: [0.75, -0.1] }],
    seconds: [16, 30],
    play(t) {
      const v = t * 6.5
      return { rate: 26, pose: { tx: 0.42, hx: -0.24, aLx: -1.15, aLz: -0.05, eLx: -0.25, aRx: -1.15, aRz: 0.05, eRx: -0.25, hL: -0.95 + Math.sin(v) * 0.38, kL: 1.1 + Math.cos(v) * 0.4, hR: -0.95 - Math.sin(v) * 0.38, kR: 1.1 - Math.cos(v) * 0.4, tz: Math.sin(v) * 0.03 } }
    },
  },
  claw: {
    spots: [facing(0, 0.76, PI, 0.12)],
    seconds: [12, 22],
    play(t) {
      const c = t % 7
      if (c > 5.8) return { pose: Math.floor(t / 7) % 2 ? CHEER : { hx: 0.42, tx: 0.16, aLz: -0.06, aRz: 0.06 } }
      return { rate: 14, pose: { aLx: -0.95, aLz: -0.12, eLx: -0.55, eLz: Math.sin(t * 3) * 0.25, aRx: c > 4.4 ? -1.15 : -0.85, eRx: -0.5, tx: 0.16 + (c > 4.4 ? 0.12 : 0), hx: 0.06, hy: Math.sin(t * 1.5) * 0.14 } }
    },
  },
  easel: {
    spots: [facing(0.1, 0.72, PI, 0.15)],
    seconds: [16, 30],
    play(t) {
      const c = t % 6
      if (c > 4.6) return { held: 'brush', pose: { tx: -0.12, hz: 0.2, aRx: -0.5, eRx: -1.3, aLx: -0.4, aLz: -0.5, eLx: -1.6, eLz: 1.2 } }
      return { held: 'brush', rate: 12, pose: { aRx: -1.35 + Math.sin(t * 2.1) * 0.2, aRz: Math.sin(t * 3.4) * 0.28, eRx: -0.35, aLx: -0.5, aLz: -0.1, eLx: -1.1, hx: 0.04, hy: Math.sin(t * 3.4) * -0.1 } }
    },
  },
  golf: {
    spots: [{ x: -0.34, z: 0.6, ry: HP, y: 0.03, exit: [-0.8, 0.6] }],
    seconds: [14, 24],
    play(t) {
      const c = t % PUTT
      const v = c < 1.3 ? 0 : c < 1.9 ? 0.35 : c < 2.2 ? -0.4 : 0
      if (c > 3) return { held: 'club', pose: Math.floor(t / PUTT) % 2 ? CHEER : { hy: 0.9, hx: 0.05, aRx: -0.4, eRx: -0.4 } }
      return { held: 'club', rate: c > 1.9 ? 20 : 8, pose: { tx: 0.34, hx: c < 1.9 ? 0.3 : 0.05, hy: c < 1.9 ? 0 : 0.8, aLx: -0.75, aLz: 0.3 + v, eLx: -0.1, aRx: -0.75, aRz: -0.3 + v, eRx: -0.1, ...KNEES } }
    },
    fx: ballOf('#ffffff', 0.034),
    move: (_, [t]) => {
      if (t < 0) return null
      const u = clamp(((t % PUTT) - 2.05) / 1)
      return [0.05 - 0.05 * u, 0.085 + (u > 0.8 ? 0.05 : 0), 0.6 - 1.34 * (1 - (1 - u) ** 2)]
    },
  },
  pingpong: {
    spots: [facing(-1.62, 0, HP, 0.05), facing(1.62, 0, -HP, 0.05)],
    seconds: [18, 30],
    play(_, { i, n, beat }) {
      const v = n > 1 ? hitAt(beat, RALLY, i) : Math.max(0, Math.sin(beat * 5))
      return { held: 'bat', rate: 20, pose: { aRx: -0.85 - v * 0.5, aRz: 0.35 - v * 0.75, eRx: -0.7, aLx: -0.35, eLx: -0.8, tx: 0.14, ty: v * 0.22, hL: -0.18, kL: 0.35, hR: -0.18, kR: 0.35 } }
    },
    fx: ballOf('#ffb457', 0.045),
    move: (beat, ts) => {
      if (ts.some((t) => t < 0)) return null
      const u = swing(beat, RALLY)
      return [-1.2 + 2.4 * u, 0.74 + Math.abs(Math.sin((u * 1.35 + 0.2) * PI)) * 0.2, Math.sin(Math.floor(beat / RALLY) * 2.4) * 0.3 * Math.sin(u * PI)]
    },
  },
  // ── 새로 만든 물건 ──
  karaoke: {
    spots: [facing(-0.4, 0.1, 0, -1.15, { y: 0.07 }), facing(0.4, 0.1, 0, -1.15, { y: 0.07 })],
    seconds: [18, 32],
    play(t, { i, n, beat }) {
      const v = Math.sin(beat * 4.6 + i)
      // 둘이면 한 소절씩 나눠 부르고, 쉬는 쪽은 몸을 흔든다
      if (n > 1 && Math.floor(beat / 4) % 2 !== i) return { rate: 14, held: 'mic', pose: dance(beat) }
      const isHigh = t % 7 > 5
      return { held: 'mic', rate: 14, pose: { aRx: -0.85, aRz: -0.12, eRx: -2, eRz: -0.45, ...(isHigh ? { aLx: 0, aLz: -2.5, eLx: 0, hx: -0.32, tx: -0.12 } : { aLx: -0.5, aLz: -0.55 + v * 0.2, eLx: -0.6, hx: -0.08 }), tz: v * 0.08, hz: v * 0.1, hL: -0.1, kL: 0.2 + v * 0.12 } }
    },
  },
  photoBooth: {
    spots: [facing(-0.3, -0.15, 0, -1.5, { y: 0.05 }), facing(0.3, -0.15, 0, -1.5, { y: 0.05 })],
    seconds: [10, 16],
    play: (t, { i, beat }) => ({ rate: 12, pose: { ...PHOTO[(Math.floor(beat / 2.2) + i) % PHOTO.length], ty: i ? 0.12 : -0.12, y: t % 2.2 < 0.2 ? 0.02 : 0 } }),
    // 찰칵: 카메라 앞에서 번쩍인다
    fx: (K) => {
      const k = new K.Kit()
      k.l.add(K.geo.sph(14, 10), '#ffffff', 0, 0, 0, { s: [0.26, 0.26, 0.05] })
      return k.group().children[0] as T.Mesh
    },
    move: (beat, ts) => (anyone(ts) >= 0 && beat % 2.2 > 1.75 && beat % 2.2 < 1.9 ? [0.62, 1.2, 0.68] : null),
  },
  hoopGame: {
    spots: [facing(0, 1.12, PI, 0.1)],
    seconds: [14, 24],
    play(t) {
      const c = t % SHOT
      if (c < 0.8) return { pose: { ...KNEES, hL: -0.4, kL: 0.75, hR: -0.4, kR: 0.75, y: -0.05, aLx: -1.1, aLz: 0.2, eLx: -0.9, aRx: -1.1, aRz: -0.2, eRx: -0.9, hx: -0.1 } }
      if (c < 1.25) return { rate: 24, hop: Math.sin(((c - 0.8) / 0.45) * PI) * 0.14, pose: { aLx: -2.6, aLz: 0.15, eLx: -0.1, aRx: -2.6, aRz: -0.15, eRx: -0.1, hx: -0.2 } }
      return { pose: Math.floor(t / SHOT) % 3 === 1 ? CHEER : { hx: -0.14, aRx: -1.9, eRx: -0.3 } }
    },
    fx: ballOf('#f0914a', 0.11),
    move: (_, [t]) => {
      if (t < 0) return null
      const c = t % SHOT
      if (c < 1) return [0, 1.05 + ease(clamp((c - 0.75) / 0.25)) * 0.5, 0.8]
      const u = clamp((c - 1) / 0.6)
      if (u < 1) return [0, 1.55 + u * 0.05 + Math.sin(u * PI) * 0.42, 0.8 - u * 1.25]
      return [0, Math.max(0.72, 1.6 - (c - 1.6) ** 2 * 9), -0.45 + (c - 1.6) * 0.5]
    },
  },
  footBath: {
    spots: [facing(-0.4, -0.2, 0, -1.28, { y: 0.09, isSeat: true }), facing(0.4, -0.2, 0, -1.28, { y: 0.09, isSeat: true })],
    seconds: [20, 36],
    play: (t, { i }) => ({ rate: 5, pose: { ...LEAN_BACK, tx: -0.14 + Math.sin(t * 1.2 + i) * 0.03, aLx: 0.25, aLz: -0.35, eLx: -0.1, aRx: 0.25, aRz: 0.35, eRx: -0.1, hL: -1.35, hR: -1.35, kL: 1.1 + Math.sin(t * 2.6 + i) * 0.22, kR: 1.1 - Math.sin(t * 2.6 + i) * 0.22, hx: t % 9 > 6 ? -0.3 : -0.04, hz: Math.sin(t * 0.8 + i) * 0.12, hy: (i ? -0.4 : 0.4) * (t % 7 > 4 ? 1 : 0) } }),
  },
  boardGame: {
    spots: [facing(0, 0.82, PI, 0.6, { y: 0, isSeat: true }), facing(0, -0.82, 0, 0.6, { y: 0, isSeat: true }), facing(0.82, 0, -HP, 0.6, { y: 0, isSeat: true }), facing(-0.82, 0, HP, 0.6, { y: 0, isSeat: true })],
    seconds: [22, 40],
    play(t, { i, n, beat }) {
      const turn = Math.floor(beat / 3) % Math.max(1, n)
      const c = beat % 3
      if (turn === i % Math.max(1, n)) return c < 1 ? { rate: 20, pose: { aRx: -0.9, eRx: -0.9 + Math.sin(t * 22) * 0.18, tx: 0.14, hx: 0.12 } } : { rate: 14, pose: c < 2 ? { aRx: -1.15, aRz: Math.sin(t * 5) * 0.12, eRx: -0.2, tx: 0.24, hx: 0.24 } : Math.floor(beat / 3) % 5 === 1 ? CHEER : { hx: 0.02 } }
      return { pose: i % 2 ? { aRx: -0.85, aRz: -0.1, eRx: -1.75, eRz: -0.5, tx: 0.14, hx: 0.14 } : { ...TYPE, aLx: -0.5, aRx: -0.5, tx: 0.16, hx: 0.16, hy: Math.sin(t * 0.9) * 0.2 } }
    },
    fx: (K) => new K.Bits().add(K.geo.box(0.07, 0.07, 0.07, 0.012), '#ffffff', 0, 0, 0).add(K.geo.sph(8, 6), '#eb6a5b', 0, 0.036, 0, { s: [0.016, 0.006, 0.016] }).mesh(),
    move: (beat, ts) => {
      if (anyone(ts) < 0) return null
      const c = beat % 3
      return [0.18, 0.66 + (c > 0.9 && c < 1.7 ? Math.abs(Math.sin((c - 0.9) * 7.8)) * 0.2 * (1.7 - c) : 0), 0.14]
    },
  },
  airHockey: {
    spots: [facing(-1.14, 0, HP, 0.12), facing(1.14, 0, -HP, 0.12)],
    seconds: [16, 28],
    play(t, { i, beat }) {
      if (beat % 12 > 11) return { pose: Math.floor(beat / 12) % 2 === i ? CHEER : { hx: 0.4, tx: 0.12 } }
      const v = hitAt(beat, PUCK, i)
      return { rate: 24, pose: { ...KNEES, tx: 0.36, hx: -0.04, aRx: -0.95 - v * 0.4, aRz: Math.sin(t * 3.1) * 0.26, eRx: -0.35 + v * 0.2, aLx: -0.7, aLz: -0.15, eLx: -0.5 } }
    },
    fx: (K) => new K.Bits().add(K.geo.cyl(0.055, 0.055, 0.018, 20), '#eb6a5b', 0, 0, 0).mesh(),
    move: (beat, ts) => (anyone(ts) < 0 ? null : [-0.62 + swing(beat, PUCK) * 1.24, 0.79, Math.sin(beat * 2.1) * 0.24]),
  },
  danceMachine: {
    spots: [facing(0, 0.22, PI, 0.75, { y: 0.1 })],
    seconds: [16, 28],
    play(t) {
      const k = Math.floor(t / 0.36) % 8
      const [l, r] = [[1, 0], [0, 1], [1, 0], [1, 1], [0, 1], [1, 0], [0, 1], [1, 1]][k]
      const v = Math.sin(t * 8.7)
      return { rate: 24, hop: l && r ? Math.abs(Math.sin((t / 0.36) * PI)) * 0.09 : 0, pose: { hL: l ? -0.55 : 0, kL: l ? 0.9 : 0.1, hR: r ? -0.55 : 0, kR: r ? 0.9 : 0.1, aLx: -0.5, aLz: -0.7 - v * 0.5, eLx: -0.8, aRx: -0.5, aRz: 0.7 - v * 0.5, eRx: -0.8, tz: v * 0.1, ty: v * 0.2, hz: -v * 0.1 } }
    },
  },
  miniTramp: {
    spots: [facing(0, 0, 0, -0.95, { y: 0.27 })],
    seconds: [10, 18],
    play(t) {
      const u = (t / SPIN) % 1
      const up = Math.sin(u * PI)
      const isStar = Math.floor(t / SPIN) % 4 === 3
      return { rate: 22, hop: up * 0.46, pose: isStar && up > 0.4 ? { ...CHEER, aLz: -1.9, aRz: 1.9, hL: -0.5, hR: 0.5, kL: 0.2, kR: 0.2 } : { aLx: 0, aLz: -0.7 - up * 1.3, eLx: -0.2, aRx: 0, aRz: 0.7 + up * 1.3, eRx: -0.2, hL: -0.35 * (1 - up), kL: 0.7 * (1 - up), hR: -0.35 * (1 - up), kR: 0.7 * (1 - up) } }
    },
  },
  ramenBar: {
    spots: [facing(-0.42, 0.62, PI, 0.6, { y: 0.17, isSeat: true }), facing(0.42, 0.62, PI, 0.6, { y: 0.17, isSeat: true })],
    seconds: [16, 28],
    play(t, { i }) {
      const c = (t + i * 0.9) % 2.4
      const up = c < 0.8 ? ease(c / 0.8) : c < 1.6 ? 1 : ease((2.4 - c) / 0.8)
      if (t % 11 > 9.6) return { held: 'chopsticks', pose: { aLx: -0.3, aLz: -0.1, eLx: -1, aRx: -0.4, eRx: -0.9, hx: -0.3, tx: -0.08 } }
      return { held: 'chopsticks', rate: 12, pose: { aLx: -0.8, aLz: 0.1, eLx: -0.7, aRx: -0.75 - up * 0.2, aRz: -0.06, eRx: -0.75 - up * 1.05, eRz: -0.2 - up * 0.25, tx: 0.24, hx: 0.26 - up * 0.1 + (c > 0.9 && c < 1.6 ? Math.sin(t * 24) * 0.03 : 0) } }
    },
  },
}

/** 놓인 놀이 기구 하나 */
export interface PlacedToy {
  key: string
  model: string
  toy: Toy
  spots: { at: readonly [number, number]; x: number; z: number; ry: number; y: number; isSeat: boolean }[]
  /** 함께 움직이는 공 */
  fx: T.Object3D | null
}
/** 모형 기준 자리를 사무실 바닥 좌표로 옮긴다. middle = 모형 한가운데 (놓인 물건은 가운데가 놓은 자리에 온다) */
export function toySpots(toy: Toy, at: { x: number; z: number; ry: number }, middle: readonly [number, number] = [0, 0]): PlacedToy['spots'] {
  const [s, c] = [Math.sin(at.ry), Math.cos(at.ry)]
  const move = (x: number, z: number) => {
    const [u, v] = [x - middle[0], z - middle[1]]
    return [at.x + s * v + c * u, at.z + c * v - s * u] as const
  }
  return toy.spots.map((q) => {
    const [x, z] = move(q.x, q.z)
    return { at: move(...q.exit), x, z, ry: at.ry + q.ry, y: q.y ?? 0, isSeat: !!q.isSeat }
  })
}
