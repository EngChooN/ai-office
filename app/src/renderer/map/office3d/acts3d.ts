// 3D 사무실 직원의 몸짓 — 책상에서 일할 때와 쉴 때 번갈아 나오는 동작. 꾸민 모습이라 실제 업무 상태를 뜻하지 않는다.
// 언제 무엇을 할지는 people3d가 고르고, 여기서는 자세만 만든다. 테스트: scripts/office3dLife.test.mts
import type { Models, Pose } from './models'

export type Held = Parameters<Models['hand']>[1]
/** 산 책상·의자에서만 나오는 몸짓 */
export type GearAct =
  | 'screens' | 'swipe' | 'wipe' | 'lean' | 'royal' | 'bounce' | 'cozy' | 'shift'
  | 'tidy' | 'write' | 'breathe' | 'mash' | 'draw' | 'tend' | 'clack' | 'keys'
  | 'walk' | 'swivel' | 'behind' | 'cross' | 'groove' | 'kick' | 'upright' | 'spin' | 'rock' | 'sprawl' | 'pet' | 'massage'
/** 쉬는 동안의 몸짓 */
export type RestAct = 'gaze' | 'phone' | 'giggle' | 'hum' | 'yawn' | 'snack' | 'kick' | 'stretch' | 'dance'
export type Act = 'type' | 'read' | 'think' | 'mouse' | 'look' | 'stretch' | 'sip' | 'neck' | 'pen' | 'press' | GearAct | RestAct

/** 지금 하는 몸짓: t = 시작하고 지난 초, d = 끝나는 초, n·q = 다음 동작까지 남은 초와 그 값 */
export interface Doing {
  k: Act
  t: number
  d: number
  n: number
  q: number
  side: number
}
/** 자세와 함께 의자가 하는 일: turn = 의자째 도는 각도, tip = 앞뒤로 흔들리는 각도, hop = 튀는 높이 */
export interface Moved {
  pose: Pose
  turn?: number
  tip?: number
  hop?: number
}

/** 장비마다 어울리는 몸짓 */
export const GEAR_ACTS: Record<string, readonly GearAct[]> = {
  'desk-white': ['tidy'], 'desk-pastel': ['cozy', 'tidy'], 'desk-bamboo': ['breathe'], 'desk-walnut': ['write'], 'desk-standing': ['shift'],
  'desk-gaming': ['screens', 'mash'], 'desk-glass': ['wipe'], 'desk-executive': ['screens', 'write'], 'desk-hologram': ['swipe'], 'desk-gold': ['wipe', 'screens'],
  'desk-triple': ['screens'], 'desk-treadmill': ['walk'], 'desk-drawing': ['draw'], 'desk-garden': ['tend', 'breathe'], 'desk-retro': ['clack'], 'desk-music': ['keys', 'groove'],
  'chair-mesh': ['lean'], 'chair-wood': ['upright'], 'chair-pink': ['kick'], 'chair-ball': ['bounce'], 'chair-gaming': ['swivel'],
  'chair-ergo': ['behind'], 'chair-leather': ['cross'], 'chair-egg': ['cozy'], 'chair-neon': ['groove', 'swivel'], 'chair-throne': ['royal'],
  'chair-stool': ['spin'], 'chair-rocking': ['rock'], 'chair-beanbag': ['sprawl'], 'chair-swing': ['rock', 'kick'], 'chair-cat': ['pet'], 'chair-massage': ['massage'],
}
/** 이 책상에는 화면이 몇 개인지 (없으면 하나) */
export const SCREENS: Record<string, number> = { 'desk-gaming': 2, 'desk-executive': 3, 'desk-gold': 3, 'desk-triple': 3 }

/** [동작, 자주 하는 정도, 가장 짧게, 가장 길게(초)] */
type Menu<K> = readonly (readonly [K, number, number, number])[]
export const DESK_MENU: Menu<Act> = [
  ['type', 5, 2.2, 5],
  ['read', 2.4, 1.5, 3],
  ['think', 1.2, 1.8, 3],
  ['mouse', 1.6, 1.4, 2.8],
  ['look', 0.7, 0.7, 1.3],
  ['pen', 1, 2.4, 4.4],
  ['sip', 0.8, 3.2, 4.6],
  ['neck', 0.5, 2.2, 3],
  ['stretch', 0.5, 1.7, 2.3],
]
export const REST_MENU: Menu<RestAct> = [
  ['gaze', 3, 2, 4.5],
  ['phone', 2.4, 4, 8],
  ['giggle', 0.8, 1.6, 2.4],
  ['hum', 1.4, 3, 5],
  ['yawn', 0.7, 2.2, 2.8],
  ['snack', 1.4, 4, 6.5],
  ['kick', 1.2, 2.5, 4.5],
  ['stretch', 0.8, 1.8, 2.4],
]
/** 서서 쉬는 직원만 */
export const STAND_MENU: Menu<RestAct> = [...REST_MENU.filter(([k]) => k !== 'kick'), ['dance', 1.6, 3, 5.5]]

export const pickAct = <K extends Act>(menu: Menu<K>, last: Act | undefined, random = Math.random): readonly [k: K, seconds: number] => {
  const list = menu.filter((q) => q[0] !== last)
  let left = random() * list.reduce((n, q) => n + q[1], 0)
  const [k, , a, b] = list.find((q) => (left -= q[1]) < 0) ?? list[0]
  return [k, a + random() * (b - a)]
}

/** 몸짓을 하는 동안 손에 드는 것 */
const PROPS: Partial<Record<Act, Held>> = { sip: 'mug', pen: 'pen', write: 'pen', draw: 'pen', phone: 'phone', snack: 'cookie', tend: 'water' }
export const heldFor = (k: Act): Held => PROPS[k] ?? null
/** 이 몸짓이 쥐여 준 물건인지 — 그만둘 때 내려놓는다 */
export const isOwnProp = (held: unknown) => held === 'pen' || held === 'phone' || held === 'cookie' || held === 'water'

export const TYPE: Pose = { aLx: -0.72, aLz: 0.1, eLx: -0.72, eLz: 0.16, aRx: -0.72, aRz: -0.1, eRx: -0.72, eRz: -0.16, tx: 0.1, hx: 0.1 }
export const LEAN_BACK: Pose = { tx: -0.12, hL: -1.3, kL: 1.05, hR: -1.36, kR: 1.3 }
const LAP: Pose = { aLx: -0.3, aLz: 0.05, eLx: -0.75, eLz: 0.4, aRx: -0.3, aRz: -0.05, eRx: -0.75, eRz: -0.4 }
const ARMS_UP: Pose = { aLx: 0, aLz: -2.75, eLx: 0, eLz: 0.35, aRx: 0, aRz: 2.75, eRx: 0, eRz: -0.35 }

/** 불규칙한 손가락 박자: q가 1이면 왼손, 2면 오른손을 내린다 */
function tap(s: Doing, dt: number, fast: number, rest: number) {
  if ((s.n -= dt) >= 0) return
  s.n = Math.random() < rest ? 0.3 + Math.random() * 0.4 : fast * (0.8 + Math.random() * 0.5)
  s.q = s.n > 0.28 ? 0 : s.q === 1 ? 2 : 1
}
/** 0→1→0으로 부드럽게 */
const arch = (t: number, d: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t / d)))

export interface ActWorld {
  K: Pick<Models, 'motionAt'>
  isSeated: boolean
  /** 보는 화면 수 */
  screens: number
}

/** 책상에서 하는 몸짓 */
export function deskAct(s: Doing, dt: number, w: ActWorld): Moved {
  const { t } = s
  const wave = (v: number, ph = 0) => Math.sin(t * v + ph)
  switch (s.k) {
    case 'read':
      return { pose: { ...TYPE, tx: 0.13, hx: 0.05, hy: t < s.d * 0.5 ? -0.12 : 0.1 } }
    case 'think':
      return { pose: { ...TYPE, tx: 0.08, aRx: -0.95, aRz: -0.12, eRx: -1.75, eRz: -0.55, hx: 0.02, hz: -0.1, hy: 0.08 } }
    case 'mouse':
      if ((s.n -= dt) < 0) {
        s.n = 0.25 + Math.random() * 0.45
        s.q = Math.random() * 0.24 - 0.12
      }
      return { pose: { ...TYPE, aRz: 0.18, eRz: s.q, eRx: -0.62, hy: 0.06 + s.q * 0.4 } }
    case 'pen':
      // 메모지에 끄적이다가 화면을 한 번 본다
      return { pose: t % 1.9 > 1.35 ? { ...TYPE, hx: 0.02, hy: -0.12 } : { ...TYPE, tx: 0.16, aRx: -0.66, eRx: -0.68 + wave(17) * 0.05, eRz: -0.22 + wave(11) * 0.09, hx: 0.3, hy: 0.14 } }
    case 'sip':
      return { pose: { ...TYPE, tx: 0.02, ...(w.K.motionAt('coffee', t) ?? {}) } }
    case 'neck': {
      // 어깨를 주무르며 고개를 돌린다
      const hand: Pose = s.side > 0 ? { aRx: -0.9, aRz: -0.5, eRx: -1.9, eRz: -0.5 + wave(7) * 0.08 } : { aLx: -0.9, aLz: 0.5, eLx: -1.9, eLz: 0.5 + wave(7) * 0.08 }
      return { pose: { ...LAP, ...hand, tx: 0, hz: s.side * 0.26 * wave(1.6), hx: 0.1 + wave(1.6, 1.5) * 0.16 } }
    }
    case 'look':
      return { pose: { ...TYPE, hy: s.side * 0.75, ty: s.side * 0.12, hx: 0 }, turn: s.side * 0.12 }
    case 'stretch':
      return { pose: t < s.d * 0.78 ? { ...ARMS_UP, tx: -0.16, tz: wave(2.2) * 0.1, hx: -0.24 } : TYPE }
    case 'press':
      // 높낮이 단추를 누르고 책상이 움직이는 것을 본다
      return { pose: { ...TYPE, tx: 0.06, aLx: -0.3, eLx: -0.5, aRx: -0.62, aRz: 0.22, eRx: -0.5, hx: 0.24, hy: 0.22 } }
    // ── 책상마다 ──
    case 'screens': {
      // 화면을 차례로 본다. 두 개면 왼쪽·오른쪽, 세 개면 왼쪽·가운데·오른쪽·가운데
      const turns = w.screens === 2 ? [0.42, -0.42] : [0.62, 0, -0.62, 0]
      const turn = turns[Math.floor(t / 0.85) % turns.length]
      return { pose: { ...TYPE, tx: 0.03, hx: -0.02, hy: turn * 0.75, ty: turn * 0.15 }, turn: turn * 0.35 }
    }
    case 'mash': {
      // 몸을 바짝 붙이고 두 손이 바쁘다
      tap(s, dt, 0.07, 0.04)
      return { pose: { ...TYPE, tx: 0.24, eLx: -0.72 + (s.q === 1 ? 0.2 : 0), aRz: 0.14, eRx: -0.68, eRz: wave(13) * 0.16, hx: -0.1, tz: wave(2.6) * 0.07 } }
    }
    case 'swipe': {
      const v = wave(3.2)
      return { pose: { aLx: -1.15, aLz: -0.1, eLx: -0.75, eLz: 0.1, aRx: -1.45, aRz: 0.15 + v * 0.4, eRx: -0.45, eRz: v * 0.35, tx: 0.02, hx: -0.06, hy: -v * 0.28 } }
    }
    case 'wipe':
      // 상판을 쓱쓱 닦는다
      return { pose: { ...TYPE, aRx: -0.95, aRz: wave(4.2) * 0.34, eRx: -0.35, eRz: 0, tx: 0.16, hx: 0.2, hy: wave(4.2) * -0.16 } }
    case 'tidy': {
      // 종이 묶음을 세워 톡톡 맞춘다
      const hit = t % 0.6 < 0.16 ? 0.16 : 0
      return { pose: { aLx: -0.78 + hit, aLz: 0.2, eLx: -0.75, eLz: 0.1, aRx: -0.78 + hit, aRz: -0.2, eRx: -0.75, eRz: -0.1, tx: 0.12, hx: 0.26, hy: wave(1.4) * 0.1 } }
    }
    case 'write':
      return { pose: { ...TYPE, tx: 0.2, aLx: -0.6, eLz: 0.4, aRx: -0.7, aRz: -0.02 + wave(1.1) * 0.12, eRx: -0.66 + wave(15) * 0.05, eRz: -0.2 + wave(9) * 0.1, hx: 0.34, hz: 0.1 } }
    case 'breathe': {
      // 두 팔을 벌려 천천히 숨을 들이쉰다
      const v = (1 - Math.cos(t * 1.9)) / 2
      return { pose: { aLx: -0.2, aLz: -0.35 - v * 0.75, eLx: -0.5 + v * 0.3, aRx: -0.2, aRz: 0.35 + v * 0.75, eRx: -0.5 + v * 0.3, tx: 0.04 - v * 0.16, hx: 0.04 - v * 0.24 } }
    }
    case 'draw':
      // 몸을 기울여 큰 화면에 길게 긋고, 떨어져서 본다
      return { pose: t % 3.2 > 2.4 ? { ...LAP, tx: -0.12, hz: 0.16, hx: 0 } : { ...TYPE, tx: 0.2, aRx: -0.95 + wave(1.7) * 0.12, aRz: wave(2.3) * 0.38, eRx: -0.5, eRz: wave(3.1) * 0.12, hx: 0.24, hy: wave(2.3) * -0.14 } }
    case 'tend': {
      // 화분에 물을 준다
      const pour = 0.5 + arch(t % 2.4, 2.4) * 0.5
      return { pose: { ...LAP, aRx: -1.25, aRz: 0.3 + wave(1.3) * 0.1, eRx: -0.35, eRz: -pour * 0.5, tx: 0.12, hx: 0.12, hy: 0.3 }, turn: 0.12 }
    }
    case 'clack': {
      // 타자기: 두 손가락으로 치다가 줄이 바뀌면 손잡이를 민다
      const c = t % 2.6
      if (c > 2.05) return { pose: { ...TYPE, aLx: -1.05, aLz: 0.3 - (c - 2.05) * 1.6, eLx: -0.4, hx: 0.04, hy: -0.2 } }
      tap(s, dt, 0.1, 0.05)
      return { pose: { ...TYPE, aLx: -0.86, aRx: -0.86, eLx: -0.62 + (s.q === 1 ? 0.24 : 0), eRx: -0.62 + (s.q === 2 ? 0.24 : 0), tx: 0.13, hx: 0.2, hy: -0.14 + c * 0.13 } }
    }
    case 'keys': {
      // 건반: 손이 좌우로 옮겨 다니고 고개로 박자를 탄다
      const beat = Math.abs(wave(5.2))
      return { pose: { ...TYPE, aLz: 0.1 + wave(1.3) * 0.22, eLx: -0.7 + beat * 0.12, aRz: -0.1 + wave(1.7, 1) * 0.28, eRx: -0.58 - beat * 0.12, tx: 0.1 + beat * 0.05, hx: beat * 0.2, tz: wave(2.6) * 0.07 } }
    }
    case 'shift':
      // 서서 무게를 이쪽저쪽 옮긴다. 앉아 있으면 허리를 편다
      return { pose: w.isSeated ? { ...TYPE, tx: -0.04, hx: -0.06 } : { ...TYPE, tz: wave(1.9) * 0.06, hz: wave(1.9) * -0.06, hL: -0.12, kL: 0.24, hx: 0 } }
    // ── 의자마다 ──
    case 'lean':
      return { pose: { ...(w.isSeated ? LEAN_BACK : {}), ...LAP, tx: -0.2, hx: -0.12, hy: wave(1.1) * 0.2 }, tip: -0.07 }
    case 'behind':
      // 두 손을 머리 뒤로
      return { pose: { ...(w.isSeated ? LEAN_BACK : {}), aLx: -0.3, aLz: -1.75, eLx: -0.5, eLz: -2, aRx: -0.3, aRz: 1.75, eRx: -0.5, eRz: 2, tx: -0.2, hx: -0.14, hy: wave(0.9) * 0.14 }, tip: -0.09 }
    case 'cross':
      // 다리를 꼬고 느긋하게
      return { pose: { ...LAP, hR: -1.72, kR: 1.05 + wave(3) * 0.09, tx: -0.12, hx: -0.04, hy: 0.18 + wave(0.9) * 0.14 }, turn: 0.16 }
    case 'swivel':
      return { pose: { ...LAP, hy: wave(2.1, -0.5) * -0.22, tx: -0.08 }, turn: wave(2.1) * 0.5 }
    case 'spin': {
      // 한 바퀴 빙글
      const u = Math.min(1, t / (s.d * 0.8))
      return { pose: { ...LAP, hL: -1.2, kL: 1.7, hR: -1.2, kR: 1.7, tx: -0.05, hx: u < 1 ? -0.14 : 0.04 }, turn: u < 1 ? u * u * (3 - 2 * u) * Math.PI * 2 * s.side : 0 }
    }
    case 'groove': {
      const beat = Math.abs(wave(5.6))
      return { pose: { ...TYPE, tx: 0.02 + beat * 0.06, tz: wave(2.8) * 0.09, hx: beat * 0.22, hz: wave(2.8) * -0.08, kR: 1.3 - beat * 0.12 }, turn: wave(1.4) * 0.14 }
    }
    case 'royal':
      return { pose: { tx: -0.08, aLx: -0.35, aLz: -0.35, eLx: -1, eLz: 0, aRx: -0.35, aRz: 0.35, eRx: -1, eRz: 0, hx: -0.2, hy: wave(1.3) * 0.38 } }
    case 'bounce':
      return { pose: { ...TYPE, tz: wave(2.5) * 0.07, hz: wave(2.5) * -0.08 }, hop: Math.abs(wave(5)) * 0.05 }
    case 'cozy':
      return { pose: { ...TYPE, tx: -0.04, tz: wave(1.8) * 0.07, hz: wave(1.8) * 0.12, hx: -0.04 } }
    case 'upright':
      // 허리를 곧게 펴고 어깨를 한 번 으쓱한다
      return { pose: { ...TYPE, tx: -0.03, aLz: 0.1 - arch(t % 2, 0.8) * 0.2, aRz: -0.1 + arch(t % 2, 0.8) * 0.2, hx: -0.06, hz: arch(t % 2, 0.8) * 0.08 } }
    case 'kick':
      return { pose: { ...TYPE, kL: 1.05 + wave(5) * 0.35, kR: 1.05 - wave(5) * 0.35, hz: wave(2.5) * 0.07 } }
    case 'rock':
      return { pose: { ...LAP, tx: -0.06 + wave(2.4, 0.6) * 0.05, hx: -0.04, kL: 1.2 - wave(2.4) * 0.2, kR: 1.1 - wave(2.4) * 0.2 }, tip: wave(2.4) * 0.13 }
    case 'sprawl':
      return { pose: { ...LEAN_BACK, aLx: -0.1, aLz: -0.7, eLx: -0.5, aRx: -0.1, aRz: 0.7, eRx: -0.5, tx: -0.3, hx: -0.02, hz: wave(1.2) * 0.1 } }
    case 'pet':
      // 팔걸이의 고양이를 쓰다듬는다
      return { pose: { ...TYPE, aRx: -0.35 + wave(2.8) * 0.16, aRz: 0.42, eRx: -0.7, eRz: 0.1, tz: -0.08, hx: 0.24, hy: 0.55 } }
    case 'massage':
      return { pose: { ...LEAN_BACK, ...LAP, tx: -0.2 + wave(30) * 0.008, tz: wave(26) * 0.012, hx: -0.16, hz: wave(1.1) * 0.08 }, tip: -0.05 }
    default:
      tap(s, dt, 0.11, 0.13)
      return { pose: { ...TYPE, eLx: -0.72 + (s.q === 1 ? 0.15 : 0), eRx: -0.72 + (s.q === 2 ? 0.15 : 0), hy: s.side * 0.05 } }
  }
}

/** 쉬는 동안의 몸짓 */
export function restAct(s: Doing, w: Pick<ActWorld, 'K' | 'isSeated'>): Pose {
  const { t } = s
  const back: Pose = w.isSeated ? LEAN_BACK : {}
  switch (s.k) {
    case 'phone':
      // 화면을 보다가 엄지로 넘긴다
      return { ...back, aRx: -0.55, aRz: -0.06, eRx: -1.35, eRz: -0.32 + (t % 1.3 < 0.18 ? 0.14 : 0), aLx: -0.35, aLz: 0.08, eLx: -0.9, eLz: 0.4, hx: 0.34, hy: -0.08 }
    case 'giggle': {
      const v = Math.abs(Math.sin(t * 11)) * Math.max(0, 1 - t / s.d)
      return { ...back, aRx: -0.95, aRz: -0.2, eRx: -1.75, eRz: -0.4, tx: (back.tx ?? 0) + 0.08 + v * 0.08, hx: 0.1 + v * 0.14, hz: 0.1 }
    }
    case 'hum':
      return { ...back, tz: Math.sin(t * 2.6) * 0.06, hz: Math.sin(t * 2.6) * 0.17, hx: -0.05, kR: w.isSeated ? 1.3 - Math.abs(Math.sin(t * 5.2)) * 0.14 : 0.08 }
    case 'yawn': {
      const v = arch(t, s.d)
      return { ...back, aRx: -0.4 - v * 0.7, aRz: 0.1, eRx: -0.6 - v * 1.3, eRz: -0.5 * v, tx: (back.tx ?? 0) - v * 0.08, hx: -0.34 * v }
    }
    case 'snack':
      return { ...back, ...(w.K.motionAt('coffee', t % 2.6) ?? {}), hx: t % 2.6 > 1 && t % 0.4 < 0.2 ? 0.08 : 0 }
    case 'kick':
      return { ...back, kL: 1 + Math.sin(t * 4.2) * 0.4, kR: 1 - Math.sin(t * 4.2) * 0.4, hy: Math.sin(t * 0.9) * 0.3 }
    case 'stretch':
      return t < s.d * 0.78 ? { ...back, ...ARMS_UP, tz: Math.sin(t * 2.2) * 0.12, hx: -0.24 } : back
    case 'dance': {
      const v = Math.sin(t * 5.4)
      return { aLx: -0.6 - v * 0.35, aLz: -0.4, eLx: -1.2, aRx: -0.6 + v * 0.35, aRz: 0.4, eRx: -1.2, tz: v * 0.09, ty: v * 0.16, hz: -v * 0.12, hL: -0.16 - v * 0.14, kL: 0.3 + v * 0.22, hR: -0.16 + v * 0.14, kR: 0.3 - v * 0.22, y: -0.02 + Math.abs(v) * 0.012 }
    }
    default:
      return { ...back, hy: [0, -0.5, 0.45, 0.2][Math.floor(t / 1.3 + (s.side > 0 ? 1 : 0)) % 4] }
  }
}
