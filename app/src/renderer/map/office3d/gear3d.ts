// 직원 장비 모형 — 책상 16종·의자 16종. 비쌀수록 모양과 놓인 물건이 달라진다 (12-30 대표: 색만 다르면 사는 재미가 없다).
// 직원이 원점에 +z를 보고 앉고, 책상 윗면은 z 0.13~0.71·높이 TOP, 의자는 원점. 직원의 반응은 acts3d의 GEAR_ACTS
import * as T from 'three'
import type { Models } from './models'

type Kit = InstanceType<Models['Kit']>
type Draw = (k: Kit, K: Models) => void
const TOP = 0.48
/** 걸으면서 일하는 책상: 의자를 두지 않고 발판 위에 선다 */
export const WALKING_DESK = 'desk-treadmill'
export const WALKING_Y = 0.1
/** 모션 데스크를 올린 높이와, 앉을 때 내려오는 만큼 */
const STANDING_TOP = 0.6
export const LIFT_DROP = STANDING_TOP - TOP
const SCREEN = '#cfe5ff'
const WHITE = '#ffffff'
const STEEL = '#c4cdd9'
const INK = '#3a4252'
const HP = Math.PI / 2

/** 모니터: 화면이 직원 쪽을 본다. 옆 화면은 ry로 안쪽을 보게 돌린다 */
function monitor(k: Kit, K: Models, x: number, z: number, w: number, h: number, o: { ry?: number; top?: number; frame?: string; screen?: string; stand?: string; lines?: readonly string[] } = {}) {
  const { ry = 0, top = TOP, frame = WHITE, screen = SCREEN, stand = STEEL, lines = ['#8fbcf3', WHITE, '#b9a8ea'] } = o
  const { box, cyl, slab } = K.geo
  const y = top + 0.1 + h / 2
  const front = (d: number, side = 0): [number, number] => [x - Math.sin(ry) * d + Math.cos(ry) * side, z - Math.cos(ry) * d - Math.sin(ry) * side]
  k.m.add(box(w, h, 0.024, 0.01), frame, x, y, z, { ry }).add(cyl(0.016, 0.016, 0.14, 8), stand, x, top + 0.07, z + 0.01).add(slab(w * 0.42, 0.13, 0.012, 0.05), stand, x, top + 0.012, z, { ry })
  const [sx, sz] = front(0.014)
  k.l.add(box(w - 0.04, h - 0.04, 0.006, 0.002), screen, sx, y, sz, { ry })
  lines.forEach((c, i) => {
    const lw = w * (0.24 + ((i * 7) % 5) * 0.09)
    const [lx, lz] = front(0.019, w / 2 - 0.05 - lw / 2)
    k.l.add(box(lw, 0.02, 0.004, 0.001), c, lx, y + h * 0.26 - i * 0.055, lz, { ry })
  })
}
const keyboard = (k: Kit, K: Models, top = TOP, c = '#eef1f6') => k.m.add(K.geo.slab(0.36, 0.12, 0.014, 0.03), c, 0, top + 0.014, 0.28).add(K.geo.slab(0.05, 0.08, 0.018, 0.024), c, -0.26, top + 0.018, 0.28)
const notebook = (k: Kit, K: Models, top = TOP, z = 0.4) => {
  k.m.add(K.geo.slab(0.4, 0.27, 0.016, 0.03), '#e3e8ef', 0, top + 0.016, z).add(K.geo.box(0.33, 0.004, 0.12, 0.002), '#b9c3d0', 0, top + 0.018, z - 0.03).add(K.geo.box(0.4, 0.26, 0.014, 0.007), '#e3e8ef', 0, top + 0.135, z + 0.155, { rx: 0.2 })
  k.l.add(K.geo.box(0.36, 0.22, 0.006, 0.003), SCREEN, 0, top + 0.135, z + 0.144, { rx: 0.2 })
}
const plantAt = (k: Kit, K: Models, x: number, z: number, pot: string, top = TOP) => {
  k.m.add(K.geo.cyl(0.055, 0.04, 0.09, 14), pot, x, top + 0.045, z)
  for (const [dx, y, dz, s] of [[0, 0.16, 0, 0.075], [0.045, 0.12, 0.03, 0.055], [-0.045, 0.12, -0.02, 0.055]]) k.m.add(K.geo.sph(12, 9), '#9cc9a0', x + dx, top + y, z + dz, { s })
}

const DESKS: Record<string, Draw> = {
  // 통판 옆면과 서랍: 깔끔한 흰 책상
  'desk-white': (k, K) => {
    const { box, slab } = K.geo
    k.m.add(slab(1.16, 0.58, 0.05, 0.05), WHITE, 0, TOP, 0.42)
    for (const s of [-1, 1]) k.m.add(box(0.05, 0.44, 0.54, 0.02), WHITE, s * 0.54, 0.22, 0.42)
    k.m.add(box(0.3, 0.3, 0.46, 0.02), '#f1f4f9', -0.36, 0.28, 0.44)
    for (let i = 0; i < 3; i++) k.m.add(box(0.12, 0.014, 0.016, 0.005), '#0A64D6', -0.36, 0.37 - i * 0.09, 0.205)
    k.m.add(box(1.02, 0.02, 0.02, 0.006), '#0A64D6', 0, TOP - 0.025, 0.13)
    notebook(k, K)
    k.m.add(K.geo.cyl(0.042, 0.034, 0.085, 14), '#8fbcf3', 0.42, TOP + 0.043, 0.36)
  },
  // 동글동글한 상판, 분홍 서랍통, 민트 일체형 화면
  'desk-pastel': (k, K) => {
    const { cyl, slab, sph } = K.geo
    k.m.add(slab(1.16, 0.58, 0.05, 0.28), '#c4ebdd', 0, TOP, 0.42).add(slab(1.06, 0.48, 0.02, 0.23), '#fdfdfb', 0, TOP + 0.004, 0.42)
    k.m.add(cyl(0.17, 0.17, 0.4, 28), '#f9cdd9', -0.34, 0.22, 0.42).add(sph(10, 8), WHITE, -0.34, 0.3, 0.245, { s: 0.022 }).add(sph(10, 8), WHITE, -0.34, 0.16, 0.245, { s: 0.022 })
    for (const z of [0.25, 0.6]) k.m.add(cyl(0.028, 0.02, 0.44, 10), '#fbe3a4', 0.42, 0.22, z)
    monitor(k, K, 0, 0.57, 0.52, 0.32, { frame: '#f9cdd9', stand: '#fdfdfb', screen: '#e3f7f0', lines: ['#f5a9bf', '#a9dccb', '#fbd98a'] })
    keyboard(k, K, TOP, '#fbe3a4')
    plantAt(k, K, 0.42, 0.52, '#cfc3f3')
  },
  // 마디가 있는 대나무 다리, 결이 보이는 상판
  'desk-bamboo': (k, K) => {
    const { box, cyl, tor } = K.geo
    for (let i = 0; i < 7; i++) k.m.add(box(1.16, 0.035, 0.08, 0.016), i % 2 ? '#e7d79a' : '#dcc983', 0, TOP - 0.018, 0.17 + i * 0.083)
    for (const x of [-0.5, 0.5])
      for (const z of [0.2, 0.64]) {
        k.m.add(cyl(0.032, 0.032, 0.45, 12), '#cdbb70', x, 0.225, z)
        for (const y of [0.1, 0.24, 0.37]) k.m.add(tor(0.032, 0.007), '#a99a50', x, y, z, { rx: HP })
      }
    k.m.add(cyl(0.02, 0.02, 1, 10), '#cdbb70', 0, 0.13, 0.64, { rz: HP })
    k.m.add(box(0.44, 0.06, 0.2, 0.015), '#dcc983', 0, TOP + 0.03, 0.5)
    notebook(k, K, TOP + 0.06, 0.45)
    k.m.add(cyl(0.05, 0.045, 0.15, 14), '#a9c98a', 0.44, TOP + 0.075, 0.5)
    for (const [x, h, r] of [[0.42, 0.34, 0.1], [0.45, 0.42, -0.05], [0.47, 0.3, -0.2]]) k.m.add(cyl(0.008, 0.01, h, 6), '#7fae6e', x, TOP + 0.12 + h / 2, 0.5, { rz: r }).add(K.geo.sph(8, 6), '#94c582', x - r * h * 0.5, TOP + 0.13 + h, 0.5, { s: [0.045, 0.02, 0.03] })
  },
  // 양쪽 서랍이 있는 짙은 원목, 놋쇠 손잡이와 스탠드
  'desk-walnut': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    const wood = '#9a6a4a'
    k.m.add(slab(1.16, 0.6, 0.06, 0.04), wood, 0, TOP, 0.42).add(slab(1.1, 0.54, 0.012, 0.03), '#b07e5c', 0, TOP + 0.004, 0.42)
    for (const s of [-1, 1]) {
      k.m.add(box(0.3, 0.4, 0.5, 0.02), '#86583b', s * 0.4, 0.22, 0.43)
      for (let i = 0; i < 2; i++) k.m.add(box(0.25, 0.15, 0.02, 0.01), wood, s * 0.4, 0.32 - i * 0.18, 0.18).add(sph(10, 8), '#d9b15c', s * 0.4, 0.32 - i * 0.18, 0.162, { s: 0.02 })
    }
    monitor(k, K, 0.08, 0.58, 0.62, 0.32, { frame: INK, stand: INK })
    keyboard(k, K, TOP, '#efe6dc')
    k.m.add(cyl(0.07, 0.08, 0.02, 18), '#d9b15c', -0.44, TOP + 0.01, 0.52).add(cyl(0.01, 0.01, 0.24, 8), '#d9b15c', -0.44, TOP + 0.13, 0.52).add(cyl(0.05, 0.1, 0.1, 20), '#2f6f58', -0.44, TOP + 0.27, 0.5)
    k.l.add(sph(12, 8), '#fff1c9', -0.44, TOP + 0.22, 0.5, { s: 0.045 })
  },
  // 굵은 기둥 두 개로 선 책상 — 윗부분(TOPS)이 오르내린다
  'desk-standing': (k, K) => {
    const { box, slab } = K.geo
    for (const s of [-1, 1]) k.m.add(box(0.1, 0.3, 0.08, 0.015), '#5f6c80', s * 0.4, 0.17, 0.44).add(box(0.09, 0.03, 0.56, 0.014), '#5f6c80', s * 0.4, 0.02, 0.42)
    k.m.add(slab(0.7, 0.42, 0.03, 0.08), '#8fa6c4', 0, 0.045, 0.02)
  },
  // 검은 상판, 빛나는 테두리, 화면 두 개와 본체
  'desk-gaming': (k, K) => {
    const { box, cyl, slab, tor } = K.geo
    const dark = '#3b3f54'
    k.m.add(slab(1.18, 0.6, 0.05, 0.05), dark, 0, TOP, 0.42)
    k.l.add(box(1.12, 0.022, 0.02, 0.006), '#b56bff', 0, TOP - 0.026, 0.118).add(box(0.02, 0.022, 0.52, 0.006), '#4fc3ff', 0.592, TOP - 0.026, 0.42).add(box(0.02, 0.022, 0.52, 0.006), '#ff6bb5', -0.592, TOP - 0.026, 0.42)
    for (const s of [-1, 1]) k.m.add(box(0.05, 0.5, 0.06, 0.012), dark, s * 0.46, 0.23, 0.3, { rx: 0.5 }).add(box(0.05, 0.5, 0.06, 0.012), dark, s * 0.46, 0.23, 0.54, { rx: -0.5 })
    monitor(k, K, 0.27, 0.57, 0.5, 0.3, { ry: 0.24, frame: '#23263a', stand: '#23263a', screen: '#8f6bff', lines: ['#ffd76b', '#7ff0ff', '#ff8fc7'] })
    monitor(k, K, -0.27, 0.57, 0.5, 0.3, { ry: -0.24, frame: '#23263a', stand: '#23263a', screen: '#4fb8ff', lines: [WHITE, '#ffe28a', '#b8ffd9'] })
    keyboard(k, K, TOP, '#5a5f7c')
    k.l.add(box(0.34, 0.006, 0.02, 0.002), '#7ff0ff', 0, TOP + 0.016, 0.352)
    // 본체는 책상 밑
    k.m.add(box(0.18, 0.36, 0.36, 0.02), '#23263a', -0.32, 0.2, 0.46)
    for (const y of [0.12, 0.27]) k.l.add(tor(0.05, 0.012), y > 0.2 ? '#ff6bb5' : '#7ff0ff', -0.32, y, 0.272)
    k.m.add(cyl(0.05, 0.05, 0.02, 16), '#23263a', 0.48, TOP + 0.01, 0.3).add(tor(0.06, 0.016), '#ff6bb5', 0.48, TOP + 0.13, 0.3).add(cyl(0.01, 0.01, 0.12, 8), '#23263a', 0.48, TOP + 0.06, 0.3)
  },
  // 비치는 상판과 X자 은빛 다리
  'desk-glass': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    k.g.add(slab(1.18, 0.6, 0.03, 0.06), '#a8d8f5', 0, TOP, 0.42).add(slab(0.98, 0.42, 0.02, 0.05), '#a8d8f5', 0, 0.17, 0.44)
    for (const z of [0.15, 0.69]) k.m.add(box(1.14, 0.012, 0.012, 0.004), '#8ec9ea', 0, TOP - 0.015, z)
    for (const s of [-1, 1]) for (const r of [-1, 1]) k.m.add(cyl(0.016, 0.016, 0.66, 10), '#dfe6ee', s * 0.48, 0.23, 0.42, { rx: r * 0.78 })
    monitor(k, K, 0, 0.57, 0.6, 0.34, { frame: '#e9eef4', stand: '#dfe6ee' })
    keyboard(k, K, TOP, WHITE)
    k.g.add(cyl(0.05, 0.035, 0.14, 16), '#a8d8f5', 0.44, TOP + 0.07, 0.48)
    for (const [x, z, c] of [[0.42, 0.48, '#f7b3c6'], [0.47, 0.5, '#fbe08a'], [0.44, 0.45, WHITE]] as const) k.m.add(cyl(0.005, 0.005, 0.2, 5), '#8dbb95', x, TOP + 0.13, z).add(sph(10, 8), c, x, TOP + 0.25, z, { s: 0.036 })
    k.m.add(box(0.3, 0.03, 0.2, 0.008), '#5B9BEF', -0.3, 0.19, 0.44).add(box(0.26, 0.03, 0.18, 0.008), '#fbe08a', -0.3, 0.22, 0.44)
  },
  // 큰 원목 몸통에 금장, 화면 세 개
  'desk-executive': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    const wood = '#7c4a30'
    const gold = '#e0b34f'
    k.m.add(slab(1.19, 0.62, 0.07, 0.03), wood, 0, TOP, 0.41).add(box(1.2, 0.018, 0.63, 0.006), gold, 0, TOP - 0.075, 0.41).add(slab(0.62, 0.26, 0.008, 0.02), '#2f5a4c', 0, TOP + 0.008, 0.27)
    for (const s of [-1, 1]) {
      k.m.add(box(0.34, 0.38, 0.56, 0.015), '#6a3d27', s * 0.41, 0.2, 0.42).add(box(0.36, 0.05, 0.58, 0.012), wood, s * 0.41, 0.03, 0.42)
      for (let i = 0; i < 3; i++) k.m.add(box(0.27, 0.09, 0.02, 0.006), wood, s * 0.41, 0.34 - i * 0.11, 0.142).add(box(0.09, 0.016, 0.02, 0.006), gold, s * 0.41, 0.34 - i * 0.11, 0.126)
    }
    monitor(k, K, 0, 0.62, 0.44, 0.3, { frame: INK, stand: gold })
    for (const s of [-1, 1]) monitor(k, K, s * 0.385, 0.53, 0.38, 0.3, { ry: s * 0.5, frame: INK, stand: gold, lines: s > 0 ? ['#7fd8a6', '#ffd76b', WHITE] : ['#ff9f8f', WHITE, '#8fbcf3'] })
    keyboard(k, K, TOP + 0.008, '#e9dcc4')
    k.m.add(cyl(0.012, 0.03, 0.09, 10), gold, 0.48, TOP + 0.045, 0.24).add(sph(12, 9), gold, 0.48, TOP + 0.11, 0.24, { s: 0.034 })
  },
  // 떠 있는 화면 세 장. 책상은 빛나는 받침 하나
  'desk-hologram': (k, K) => {
    const { box, cyl, slab, sph, tor } = K.geo
    k.m.add(slab(1.16, 0.56, 0.05, 0.27), '#f4f8fd', 0, TOP, 0.42).add(cyl(0.1, 0.22, 0.42, 28), '#e3ebf5', 0, 0.22, 0.44).add(cyl(0.3, 0.32, 0.03, 32), '#e3ebf5', 0, 0.02, 0.44)
    k.l.add(tor(0.3, 0.012), '#45c8ff', 0, 0.045, 0.44, { rx: HP }).add(tor(0.14, 0.012), '#45c8ff', 0, 0.3, 0.44, { rx: HP })
    k.m.add(cyl(0.12, 0.15, 0.03, 28), INK, 0, TOP + 0.015, 0.56)
    k.l.add(cyl(0.09, 0.09, 0.012, 28), '#7fe0ff', 0, TOP + 0.034, 0.56)
    const mv = { k: 'slide', a: 'y', v: 1.5, amp: 0.018, at: [0, TOP + 0.32, 0.54] } as const
    for (const [x, z, ry, w, c] of [[0, 0.58, 0, 0.42, '#8fdcff'], [0.4, 0.48, 0.55, 0.32, '#b7a8ff'], [-0.4, 0.48, -0.55, 0.32, '#8ff0d2']] as const) {
      k.g.add(box(w, 0.28, 0.008, 0.003), c, x, TOP + 0.32, z, { ry, mv })
      for (const y of [-0.14, 0.14]) k.l.add(box(w, 0.008, 0.01, 0.002), c, x, TOP + 0.32 + y, z, { ry, mv })
      for (let i = 0; i < 3; i++) k.l.add(box(w * (0.7 - i * 0.16), 0.018, 0.008, 0.002), i === 1 ? WHITE : c, x, TOP + 0.39 - i * 0.06, z, { ry, mv })
    }
    k.l.add(sph(18, 12), '#45c8ff', 0.46, TOP + 0.14, 0.27, { s: 0.055, mv: { k: 'slide', a: 'y', v: 2.1, amp: 0.02, at: [0.46, TOP + 0.14, 0.27] } })
    k.l.add(box(0.36, 0.004, 0.12, 0.002), '#a5e6ff', 0, TOP + 0.006, 0.27)
  },
  // 순금 상판과 기둥, 휘어진 넓은 화면, 보석과 트로피
  'desk-gold': (k, K) => {
    const { box, cyl, slab, sph, tor } = K.geo
    const gold = '#f3c544'
    const deep = '#d79f24'
    k.m.add(slab(1.19, 0.62, 0.06, 0.05), gold, 0, TOP, 0.41).add(slab(1.06, 0.48, 0.01, 0.04), '#fff8e6', 0, TOP + 0.006, 0.42).add(box(1.12, 0.05, 0.54, 0.01), deep, 0, TOP - 0.08, 0.41)
    for (const s of [-1, 1])
      for (const z of [0.2, 0.63]) {
        k.m.add(cyl(0.034, 0.05, 0.3, 14), gold, s * 0.49, 0.24, z).add(sph(14, 10), deep, s * 0.49, 0.38, z, { s: 0.055 }).add(sph(14, 10), deep, s * 0.49, 0.05, z, { s: [0.07, 0.05, 0.07] })
      }
    k.m.add(sph(8, 6), '#e2475b', 0, TOP - 0.08, 0.135, { s: [0.045, 0.034, 0.02] })
    for (const [x, c] of [[-0.24, '#3fa7f5'], [0.24, '#3fc08a']] as const) k.m.add(sph(8, 6), c, x, TOP - 0.08, 0.135, { s: [0.034, 0.026, 0.018] })
    for (const [x, z, ry] of [[-0.3, 0.55, -0.34], [0, 0.6, 0], [0.3, 0.55, 0.34]]) monitor(k, K, x, z, 0.33, 0.32, { ry, frame: gold, stand: deep, lines: x ? ['#ffd76b', WHITE] : ['#8fbcf3', WHITE, '#ffd76b'] })
    keyboard(k, K, TOP + 0.006, '#ffe9ae')
    k.m.add(cyl(0.05, 0.06, 0.03, 16), INK, 0.49, TOP + 0.02, 0.27).add(cyl(0.05, 0.02, 0.1, 16), gold, 0.49, TOP + 0.1, 0.27).add(tor(0.032, 0.008), gold, 0.545, TOP + 0.11, 0.27).add(tor(0.032, 0.008), gold, 0.435, TOP + 0.11, 0.27)
    for (const [x, y, z, ph] of [[-0.5, TOP + 0.12, 0.24, 0], [0.5, TOP + 0.24, 0.27, 0.4], [-0.2, 0.42, 0.1, 0.7]]) for (const r of [0, HP]) k.l.add(box(0.075, 0.012, 0.012, 0.003), '#fffbe8', x, y, z, { rz: r, mv: { k: 'blink', v: 0.45, on: 0.3, ph, at: [x, y, z] } })
  },
  // 화면 세 개를 팔 하나로 띄운 흰 책상, 스피커와 헤드폰
  'desk-triple': (k, K) => {
    const { box, cyl, slab, tor } = K.geo
    k.m.add(slab(1.19, 0.6, 0.045, 0.04), '#f4f6fa', 0, TOP, 0.42).add(box(1.12, 0.03, 0.02, 0.006), '#3f7fe0', 0, TOP - 0.03, 0.125)
    for (const s of [-1, 1]) {
      k.m.add(box(0.06, 0.45, 0.06, 0.012), INK, s * 0.5, 0.225, 0.3).add(box(0.06, 0.45, 0.06, 0.012), INK, s * 0.5, 0.225, 0.6).add(box(0.05, 0.05, 0.3, 0.01), INK, s * 0.5, 0.05, 0.45)
      k.m.add(box(0.08, 0.13, 0.08, 0.014), INK, s * 0.52, TOP + 0.065, 0.36).add(cyl(0.026, 0.026, 0.01, 16), '#8fa3bf', s * 0.52, TOP + 0.08, 0.317, { rx: HP })
    }
    k.m.add(cyl(0.02, 0.02, 0.3, 10), STEEL, 0, TOP + 0.15, 0.68).add(box(0.86, 0.024, 0.024, 0.006), STEEL, 0, TOP + 0.24, 0.67)
    monitor(k, K, 0, 0.61, 0.46, 0.3, { frame: INK, stand: INK, lines: ['#7fd8a6', WHITE, '#8fbcf3'] })
    for (const s of [-1, 1]) monitor(k, K, s * 0.4, 0.52, 0.4, 0.3, { ry: s * 0.5, frame: INK, stand: INK, lines: s > 0 ? ['#ffd76b', '#8fbcf3', WHITE] : ['#ff9f8f', '#7fd8a6', WHITE] })
    keyboard(k, K)
    k.m.add(tor(0.05, 0.012, Math.PI), INK, 0.36, TOP + 0.06, 0.26).add(cyl(0.028, 0.028, 0.03, 12), '#3f7fe0', 0.31, TOP + 0.05, 0.26, { rz: HP }).add(cyl(0.028, 0.028, 0.03, 12), '#3f7fe0', 0.41, TOP + 0.05, 0.26, { rz: HP })
  },
  // 높은 책상 아래 걷는 발판 — 걸으면서 일한다
  'desk-treadmill': (k, K) => {
    const { box, cyl, slab } = K.geo
    const y = STANDING_TOP + WALKING_Y
    k.m.add(slab(1.12, 0.5, 0.045, 0.06), '#e3cfae', 0, y, 0.47)
    for (const s of [-1, 1]) k.m.add(box(0.06, y, 0.07, 0.014), INK, s * 0.48, y / 2, 0.6).add(box(0.07, 0.03, 0.5, 0.012), INK, s * 0.48, 0.02, 0.5)
    k.m.add(box(0.62, 0.075, 1.02, 0.02), '#4a5468', 0, 0.04, -0.02).add(box(0.5, 0.012, 0.98, 0.004), '#2f3646', 0, 0.082, -0.02)
    for (const s of [-1, 1]) k.m.add(box(0.05, 0.03, 1, 0.01), '#c4cdd9', s * 0.28, 0.09, -0.02)
    // 발판 무늬가 뒤로 흐른다
    for (let i = 0; i < 4; i++) k.m.add(box(0.44, 0.004, 0.03, 0.001), '#59657c', 0, 0.0905, 0.42, { mv: { k: 'belt', a: 'z', len: -0.9, life: 1.5, ph: i / 4, at: [0, 0.0905, 0.42] } })
    k.l.add(box(0.16, 0.05, 0.006, 0.002), '#6fe0a5', 0, y + 0.03, 0.245, { rx: -0.5 })
    monitor(k, K, 0, 0.6, 0.6, 0.34, { top: y + 0.03, frame: '#eef1f6' })
    keyboard(k, K, y)
    k.m.add(cyl(0.035, 0.035, 0.16, 14), '#6fc7a4', 0.42, y + 0.08, 0.42).add(cyl(0.02, 0.02, 0.03, 10), WHITE, 0.42, y + 0.175, 0.42)
  },
  // 비스듬히 세운 큰 그림판과 색연필, 집게 등
  'desk-drawing': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    k.m.add(slab(1.16, 0.58, 0.04, 0.03), '#f1dfc4', 0, TOP, 0.42)
    for (const s of [-1, 1]) for (const z of [0.2, 0.64]) k.m.add(cyl(0.024, 0.018, 0.46, 10), '#d3b488', s * 0.5, 0.23, z, { rz: s * 0.07 })
    k.m.add(box(0.74, 0.44, 0.03, 0.012), '#3a4252', -0.06, TOP + 0.17, 0.45, { rx: 0.82 })
    k.l.add(box(0.67, 0.37, 0.006, 0.002), '#fff8ec', -0.06, TOP + 0.181, 0.438, { rx: 0.82 })
    // 그리던 그림: 해와 언덕
    const on = (x: number, v: number): [number, number, number] => [x - 0.06, TOP + 0.186 + v * Math.cos(0.82), 0.434 + v * Math.sin(0.82)]
    k.l.add(cyl(0.04, 0.04, 0.004, 18), '#ffb35c', ...on(-0.2, 0.09), { rx: 0.82 - HP }).add(box(0.24, 0.07, 0.004, 0.002), '#8fd0a0', ...on(-0.14, -0.1), { rx: 0.82 }).add(box(0.3, 0.12, 0.004, 0.002), '#6fb8e8', ...on(0.15, -0.075), { rx: 0.82 })
    k.m.add(cyl(0.045, 0.04, 0.1, 14), WHITE, 0.47, TOP + 0.05, 0.5)
    ;['#e8705f', '#5b9bef', '#f2c14e', '#6fc7a4'].forEach((c, i) => k.m.add(cyl(0.008, 0.008, 0.16, 6), c, 0.45 + (i % 2) * 0.035, TOP + 0.13, 0.485 + (i >> 1) * 0.03, { rz: (i - 1.5) * 0.12 }))
    k.m.add(cyl(0.01, 0.01, 0.42, 8), '#e8705f', -0.5, TOP + 0.21, 0.66).add(cyl(0.01, 0.01, 0.26, 8), '#e8705f', -0.4, TOP + 0.43, 0.62, { rz: 1.2 }).add(cyl(0.03, 0.075, 0.08, 18), '#e8705f', -0.28, TOP + 0.45, 0.6)
    k.l.add(sph(12, 8), '#fff1c9', -0.28, TOP + 0.41, 0.6, { s: 0.035 })
  },
  // 덩굴 격자와 꽃 상자가 달린 책상
  'desk-garden': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    const wood = '#c99c6b'
    k.m.add(slab(1.16, 0.58, 0.05, 0.05), wood, 0, TOP, 0.42).add(slab(1.08, 0.5, 0.012, 0.04), '#dcb888', 0, TOP + 0.004, 0.42)
    for (const s of [-1, 1]) for (const z of [0.2, 0.64]) k.m.add(cyl(0.035, 0.03, 0.45, 10), '#a97f52', s * 0.5, 0.225, z)
    k.m.add(box(1.04, 0.09, 0.13, 0.014), '#a97f52', 0, TOP + 0.05, 0.64)
    ;['#f28ba8', '#ffd35c', '#b79cf0', '#ff9f6b', '#f28ba8', '#ffffff'].forEach((c, i) => {
      const x = -0.44 + i * 0.176
      const h = 0.11 + (i % 3) * 0.035
      k.m.add(cyl(0.006, 0.008, h, 6), '#6da86a', x, TOP + 0.09 + h / 2, 0.64).add(sph(10, 7), '#8cc583', x + 0.03, TOP + 0.11, 0.62, { s: [0.045, 0.028, 0.04] })
      for (let q = 0; q < 5; q++) k.m.add(sph(8, 6), c, x + Math.sin(q * 1.257) * 0.027, TOP + 0.1 + h + Math.cos(q * 1.257) * 0.027, 0.632, { s: [0.019, 0.019, 0.01] })
      k.m.add(sph(8, 6), '#f2b84c', x, TOP + 0.1 + h, 0.622, { s: 0.014 })
    })
    for (const s of [-1, 1]) {
      k.m.add(cyl(0.012, 0.012, 0.66, 8), '#a97f52', s * 0.53, TOP + 0.34, 0.68)
      for (let i = 0; i < 6; i++) k.m.add(sph(8, 6), i % 2 ? '#8cc583' : '#6fb07a', s * (0.53 + (i % 2 ? 0.03 : -0.03)), TOP + 0.12 + i * 0.1, 0.67, { s: [0.05, 0.03, 0.035], rz: i % 2 ? 0.5 : -0.5 })
    }
    k.m.add(cyl(0.012, 0.012, 1.06, 8), '#a97f52', 0, TOP + 0.67, 0.68, { rz: HP })
    for (let i = 0; i < 7; i++) k.m.add(sph(8, 6), i % 2 ? '#8cc583' : '#6fb07a', -0.42 + i * 0.14, TOP + 0.67 - (i % 2) * 0.05, 0.67, { s: [0.06, 0.035, 0.035], rz: i })
    notebook(k, K, TOP, 0.36)
    k.m.add(sph(14, 10), '#7fae6e', 0.42, TOP + 0.05, 0.3, { s: [0.05, 0.055, 0.05] }).add(cyl(0.045, 0.035, 0.05, 14), '#e2895f', 0.42, TOP + 0.025, 0.3)
  },
  // 타자기와 볼록한 옛 화면, 다이얼 전화
  'desk-retro': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    const teal = '#7fb8b0'
    k.m.add(slab(1.16, 0.58, 0.05, 0.12), '#c98d5a', 0, TOP, 0.42)
    for (const s of [-1, 1]) for (const z of [0.2, 0.64]) k.m.add(cyl(0.03, 0.012, 0.46, 10), '#8f5f3a', s * 0.46, 0.23, z, { rz: s * 0.16 })
    k.m.add(box(0.62, 0.12, 0.42, 0.02), '#b67c4b', 0, TOP - 0.1, 0.46).add(sph(8, 6), '#e6c36a', 0, TOP - 0.1, 0.24, { s: 0.018 })
    // 옛 화면
    k.m.add(box(0.44, 0.36, 0.3, 0.05), '#f0e4cc', -0.26, TOP + 0.2, 0.56, { ry: -0.18 }).add(box(0.05, 0.05, 0.02, 0.008), '#c98d5a', -0.1, TOP + 0.08, 0.4, { ry: -0.18 })
    k.l.add(sph(18, 12), '#a8f0c6', -0.29, TOP + 0.22, 0.42, { s: [0.15, 0.115, 0.022], ry: -0.18 })
    for (let i = 0; i < 3; i++) k.l.add(box(0.15 - i * 0.03, 0.013, 0.004, 0.001), '#2f7f5a', -0.31 + i * 0.012, TOP + 0.265 - i * 0.04, 0.398, { ry: -0.18 })
    // 타자기: 굴림대가 좌우로 오간다
    k.m.add(box(0.34, 0.07, 0.24, 0.03), teal, 0.04, TOP + 0.04, 0.27).add(box(0.32, 0.07, 0.09, 0.02), teal, 0.04, TOP + 0.1, 0.35)
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) k.m.add(cyl(0.013, 0.013, 0.012, 8), '#fdf7ea', -0.08 + i * 0.04 + r * 0.008, TOP + 0.08 + r * 0.008, 0.19 + r * 0.035)
    k.m.add(cyl(0.026, 0.026, 0.36, 12), '#3a4252', 0.04, TOP + 0.16, 0.37, { rz: HP, mv: { k: 'slide', a: 'x', v: 1.4, amp: 0.03, at: [0.04, TOP + 0.16, 0.37] } }).add(box(0.2, 0.15, 0.006, 0.002), WHITE, 0.04, TOP + 0.24, 0.385, { rx: 0.12 })
    // 전화
    k.m.add(box(0.15, 0.07, 0.14, 0.03), '#e8705f', 0.44, TOP + 0.04, 0.5).add(cyl(0.045, 0.045, 0.014, 18), '#fdf7ea', 0.44, TOP + 0.075, 0.475, { rx: -0.4 }).add(box(0.2, 0.03, 0.035, 0.014), '#e8705f', 0.44, TOP + 0.115, 0.54)
    for (const s of [-1, 1]) k.m.add(sph(10, 8), '#e8705f', 0.44 + s * 0.085, TOP + 0.1, 0.54, { s: 0.026 })
  },
  // 건반과 음향 조절판, 큰 스피커 — 음악 작업 책상
  'desk-music': (k, K) => {
    const { box, cyl, slab } = K.geo
    const base = '#4a3f66'
    k.m.add(slab(1.18, 0.6, 0.05, 0.05), base, 0, TOP, 0.42).add(box(1.1, 0.08, 0.2, 0.014), '#5d5180', 0, TOP + 0.06, 0.63)
    for (const s of [-1, 1]) k.m.add(box(0.06, 0.46, 0.54, 0.014), '#3b3252', s * 0.53, 0.23, 0.42)
    // 건반
    k.m.add(box(0.8, 0.035, 0.18, 0.01), '#2b2540', 0, TOP + 0.018, 0.27)
    for (let i = 0; i < 14; i++) k.m.add(box(0.05, 0.012, 0.13, 0.003), WHITE, -0.358 + i * 0.055, TOP + 0.042, 0.255)
    for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) k.m.add(box(0.026, 0.014, 0.075, 0.003), '#1f1b2e', -0.33 + i * 0.055, TOP + 0.052, 0.285)
    // 소리에 맞춰 깜빡이는 단추
    ;['#ff6bb5', '#ffd76b', '#7ff0ff', '#9c7bff', '#6fe0a5'].forEach((c, i) => k.l.add(box(0.05, 0.012, 0.04, 0.004), c, -0.16 + i * 0.08, TOP + 0.107, 0.6, { mv: { k: 'blink', v: 1.3, on: 0.62, ph: i * 0.23, at: [-0.16 + i * 0.08, TOP + 0.107, 0.6] } }))
    for (const s of [-1, 1]) {
      k.m.add(box(0.2, 0.32, 0.18, 0.016), '#2b2540', s * 0.45, TOP + 0.26, 0.6, { ry: s * 0.3 })
      for (const [y, r] of [[0.2, 0.066], [0.33, 0.034]]) k.m.add(cyl(r, r, 0.014, 20), '#8f7fd0', s * 0.45 - s * 0.028, TOP + y, 0.512, { rx: HP, rz: s * -0.3 }).add(cyl(r * 0.4, r * 0.4, 0.02, 14), '#e9e3ff', s * 0.45 - s * 0.03, TOP + y, 0.508, { rx: HP, rz: s * -0.3 })
    }
    monitor(k, K, 0, 0.62, 0.56, 0.28, { top: TOP + 0.08, frame: '#2b2540', stand: '#2b2540', screen: '#2f2a4a', lines: ['#ff6bb5', '#7ff0ff', '#ffd76b'] })
  },
}

/** 다섯 갈래 바퀴 다리 */
const wheels = (k: Kit, K: Models, c = STEEL) => {
  k.m.add(K.geo.cyl(0.024, 0.024, 0.2, 10), c, 0, 0.16, 0)
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566
    k.m.add(K.geo.box(0.034, 0.028, 0.2, 0.01), c, Math.sin(a) * 0.1, 0.055, Math.cos(a) * 0.1, { ry: a }).add(K.geo.sph(8, 6), INK, Math.sin(a) * 0.19, 0.028, Math.cos(a) * 0.19, { s: 0.028 })
  }
}
const armRests = (k: Kit, K: Models, c: string, post = STEEL) => {
  for (const s of [-1, 1]) k.m.add(K.geo.box(0.022, 0.13, 0.03, 0.008), post, s * 0.23, 0.35, -0.04).add(K.geo.box(0.055, 0.03, 0.22, 0.014), c, s * 0.235, 0.42, -0.01)
}
/** 자동차 시트처럼 양옆이 솟은 등받이 */
const racingSeat = (k: Kit, K: Models, base: string, stripe: string, isLit: boolean) => {
  const { box, slab } = K.geo
  const lit = isLit ? k.l : k.m
  k.m.add(slab(0.42, 0.42, 0.07, 0.08), base, 0, 0.3, 0)
  k.m.add(box(0.3, 0.6, 0.07, 0.03), base, 0, 0.62, -0.2, { rx: -0.1 })
  for (const s of [-1, 1]) {
    k.m.add(box(0.07, 0.07, 0.36, 0.025), base, s * 0.2, 0.31, 0).add(box(0.09, 0.34, 0.1, 0.03), base, s * 0.19, 0.56, -0.175, { rx: -0.1, ry: -s * 0.4 }).add(box(0.09, 0.13, 0.09, 0.03), base, s * 0.15, 0.83, -0.21, { rx: -0.1, ry: -s * 0.3 })
    lit.add(box(0.03, 0.3, 0.03, 0.01), stripe, s * 0.225, 0.56, -0.13, { rx: -0.1 }).add(box(0.025, 0.42, 0.012, 0.005), stripe, s * 0.075, 0.62, -0.242, { rx: -0.1 })
  }
  k.m.add(box(0.2, 0.09, 0.05, 0.022), isLit ? '#5a5f7c' : stripe, 0, 0.84, -0.17, { rx: -0.1 })
  armRests(k, K, base, INK)
  wheels(k, K, INK)
}

const CHAIRS: Record<string, Draw> = {
  // 그물 등받이
  'chair-mesh': (k, K) => {
    const { box, slab } = K.geo
    k.m.add(slab(0.4, 0.38, 0.05, 0.1), '#8c99ab', 0, 0.295, 0)
    for (const s of [-1, 1]) k.m.add(box(0.026, 0.38, 0.03, 0.01), '#5f6c80', s * 0.18, 0.54, -0.19, { rx: -0.12 })
    for (const y of [0.37, 0.72]) k.m.add(box(0.38, 0.028, 0.03, 0.01), '#5f6c80', 0, y, -0.19 - (y - 0.54) * 0.12)
    for (let i = 0; i < 6; i++) k.m.add(box(0.34, 0.012, 0.01, 0.003), '#aab6c6', 0, 0.42 + i * 0.05, -0.178 - i * 0.006)
    for (let i = 0; i < 5; i++) k.m.add(box(0.01, 0.33, 0.01, 0.003), '#aab6c6', -0.12 + i * 0.06, 0.545, -0.19, { rx: -0.12 })
    armRests(k, K, '#5f6c80')
    wheels(k, K)
  },
  // 네 다리와 살대 등받이
  'chair-wood': (k, K) => {
    const { box, cyl, slab } = K.geo
    k.m.add(slab(0.4, 0.38, 0.045, 0.06), '#d6ab7a', 0, 0.295, 0)
    for (const s of [-1, 1]) k.m.add(cyl(0.02, 0.015, 0.27, 8), '#b98a59', s * 0.16, 0.135, 0.14, { rx: -0.1 }).add(cyl(0.02, 0.015, 0.27, 8), '#b98a59', s * 0.16, 0.135, -0.15, { rx: 0.1 }).add(cyl(0.018, 0.02, 0.44, 8), '#b98a59', s * 0.17, 0.51, -0.2, { rx: -0.12 })
    for (let i = 0; i < 3; i++) k.m.add(cyl(0.011, 0.011, 0.36, 8), '#d6ab7a', -0.08 + i * 0.08, 0.5, -0.2, { rx: -0.12 })
    k.m.add(box(0.42, 0.075, 0.035, 0.016), '#d6ab7a', 0, 0.72, -0.225, { rx: -0.12 }).add(slab(0.34, 0.32, 0.025, 0.08), '#f3ead9', 0, 0.312, 0)
  },
  // 하트 등받이와 폭신한 방석
  'chair-pink': (k, K) => {
    const { cyl, sph } = K.geo
    const pink = '#f7afc4'
    k.m.add(sph(22, 14), pink, 0, 0.27, 0, { s: [0.23, 0.075, 0.22] }).add(sph(20, 12), '#fde3ea', 0, 0.3, 0.01, { s: [0.18, 0.05, 0.17] })
    for (const s of [-1, 1]) k.m.add(sph(20, 14), pink, s * 0.095, 0.66, -0.21, { s: [0.13, 0.125, 0.05] })
    k.m.add(cyl(0.022, 0.022, 0.3, 10), WHITE, 0, 0.4, -0.2, { rx: -0.06 }).add(cyl(0.21, 0.02, 0.24, 28), pink, 0, 0.51, -0.2, { s: [1, 1, 0.23] }).add(sph(14, 10), '#fde3ea', 0, 0.63, -0.165, { s: [0.07, 0.06, 0.02] })
    k.m.add(cyl(0.02, 0.02, 0.2, 10), WHITE, 0, 0.13, 0).add(cyl(0.06, 0.19, 0.035, 26), WHITE, 0, 0.03, 0)
  },
  // 짐볼과 받침 고리
  'chair-ball': (k, K) => {
    const { sph, tor } = K.geo
    k.m.add(sph(28, 20), '#7fd0b8', 0, 0.185, 0, { s: [0.27, 0.185, 0.27], mv: { k: 'stretch', v: 5, amp: 0.03, at: [0, 0, 0] } })
    for (const y of [0.13, 0.19, 0.245]) k.m.add(tor(y === 0.19 ? 0.268 : 0.255, 0.006), '#d3f2e8', 0, y, 0, { rx: HP })
    k.m.add(tor(0.2, 0.034), '#5f6c80', 0, 0.034, 0, { rx: HP })
  },
  'chair-gaming': (k, K) => racingSeat(k, K, '#33384a', '#e8463f', false),
  // 머리 받침과 갈비뼈처럼 나뉜 허리 받침
  'chair-ergo': (k, K) => {
    const { box, cyl, slab } = K.geo
    const blue = '#3f7fe0'
    k.m.add(slab(0.42, 0.4, 0.06, 0.12), blue, 0, 0.3, 0.01).add(cyl(0.018, 0.018, 0.62, 10), '#e3e9f1', 0, 0.55, -0.25, { rx: -0.08 })
    ;[0.3, 0.35, 0.37, 0.36, 0.32].forEach((w, i) => k.m.add(box(w, 0.06, 0.035, 0.016), i === 1 ? '#8fbcf3' : blue, 0, 0.39 + i * 0.078, -0.19 - Math.abs(i - 1) * 0.012, { rx: -0.1 }))
    k.m.add(box(0.26, 0.11, 0.05, 0.024), blue, 0, 0.86, -0.22, { rx: 0.1 })
    armRests(k, K, '#5f6c80', '#e3e9f1')
    wheels(k, K, '#e3e9f1')
  },
  // 단추로 누빈 두툼한 갈색 가죽
  'chair-leather': (k, K) => {
    const { box, slab, sph } = K.geo
    const skin = '#8f5636'
    k.m.add(slab(0.46, 0.42, 0.1, 0.1), skin, 0, 0.31, 0).add(box(0.44, 0.54, 0.11, 0.05), skin, 0, 0.6, -0.21, { rx: -0.1 }).add(box(0.4, 0.13, 0.1, 0.05), '#a5683f', 0, 0.85, -0.225, { rx: -0.1 })
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3 - (y % 2); x++) k.m.add(sph(8, 6), '#5f3520', (x - (2 - (y % 2)) / 2) * 0.12, 0.46 + y * 0.12, -0.143 - y * 0.012, { s: [0.015, 0.015, 0.008] })
    for (const s of [-1, 1]) k.m.add(box(0.08, 0.09, 0.34, 0.038), skin, s * 0.25, 0.41, -0.03).add(box(0.05, 0.12, 0.08, 0.016), '#d9b15c', s * 0.25, 0.32, -0.06)
    wheels(k, K, '#d9b15c')
  },
  // 앞이 트인 알 껍데기
  'chair-egg': (k, K) => {
    const { cyl, sph } = K.geo
    const gap = 1.15
    const shell = (r: number) => new T.SphereGeometry(r, 30, 22, HP + gap, Math.PI * 2 - gap * 2, 0, Math.PI)
    // SphereGeometry의 φ=π/2가 +z(앞)라 그 둘레를 비운다
    k.m.add(shell(1), '#f8d565', 0, 0.55, -0.03, { s: [0.31, 0.43, 0.29] }).add(shell(1), '#fff6dc', 0, 0.55, -0.03, { s: [0.285, 0.4, 0.265] })
    k.m.add(sph(20, 12), '#fdfaf0', 0, 0.25, 0, { s: [0.23, 0.06, 0.22] }).add(sph(16, 12), '#f2a65a', 0, 0.46, -0.2, { s: [0.13, 0.1, 0.05] }).add(cyl(0.024, 0.024, 0.14, 10), STEEL, 0, 0.08, -0.02).add(cyl(0.06, 0.21, 0.03, 28), STEEL, 0, 0.02, -0.02)
  },
  'chair-neon': (k, K) => {
    racingSeat(k, K, '#2b2d45', '#b56bff', true)
    k.l.add(K.geo.tor(0.21, 0.012), '#4fe0ff', 0, 0.075, 0, { rx: HP }).add(K.geo.box(0.3, 0.02, 0.02, 0.006), '#4fe0ff', 0, 0.925, -0.232).add(K.geo.box(0.36, 0.018, 0.014, 0.005), '#ff6bb5', 0, 0.262, 0.212)
  },
  // 붉은 벨벳과 금테, 왕관 꼭대기
  'chair-throne': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    const gold = '#f0bf3c'
    const red = '#c8364a'
    k.m.add(slab(0.52, 0.46, 0.07, 0.03), gold, 0, 0.275, -0.02).add(slab(0.42, 0.38, 0.05, 0.08), red, 0, 0.31, 0)
    k.m.add(box(0.5, 0.78, 0.06, 0.02), gold, 0, 0.68, -0.25).add(box(0.38, 0.62, 0.05, 0.022), red, 0, 0.66, -0.22)
    for (const s of [-1, 1]) {
      k.m.add(cyl(0.03, 0.036, 1.1, 12), gold, s * 0.26, 0.55, -0.25).add(sph(14, 10), '#ffd96a', s * 0.26, 1.13, -0.25, { s: 0.055 })
      k.m.add(box(0.07, 0.05, 0.36, 0.018), gold, s * 0.27, 0.43, -0.05).add(sph(14, 10), '#ffd96a', s * 0.27, 0.44, 0.14, { s: 0.05 }).add(cyl(0.024, 0.03, 0.42, 10), gold, s * 0.24, 0.21, 0.15)
    }
    for (const [x, h] of [[-0.14, 0.12], [0, 0.2], [0.14, 0.12]]) k.m.add(cyl(0.001, 0.062, h, 4), gold, x, 1.06 + h / 2, -0.25).add(sph(12, 8), x ? '#3fa7f5' : '#e2475b', x, 1.08 + h, -0.25, { s: x ? 0.024 : 0.034 })
  },
  // 빙글 도는 동그란 의자
  'chair-stool': (k, K) => {
    const { cyl, tor } = K.geo
    k.m.add(cyl(0.2, 0.19, 0.07, 28), '#ffcf5c', 0, 0.275, 0).add(tor(0.195, 0.014), '#f2a93b', 0, 0.245, 0, { rx: HP })
    // 도는 것이 보이게 앉는 면에 조각 무늬
    for (let i = 0; i < 6; i += 2) k.m.add(new T.CylinderGeometry(0.17, 0.17, 0.008, 8, 1, false, i * 1.0472, 1.0472), '#fff3cf', 0, 0.312, 0)
    k.m.add(cyl(0.03, 0.03, 0.2, 12), STEEL, 0, 0.14, 0).add(tor(0.13, 0.012), STEEL, 0, 0.13, 0, { rx: HP }).add(cyl(0.05, 0.2, 0.03, 28), '#5f6c80', 0, 0.02, 0)
  },
  // 휘어진 나무 발이 달린 흔들의자
  'chair-rocking': (k, K) => {
    const { box, cyl, slab, tor } = K.geo
    const wood = '#b57d4e'
    for (const s of [-1, 1]) {
      k.m.add(tor(0.62, 0.018, 0.95, 18), wood, s * 0.2, 0.63, -0.03, { ry: HP, rz: -HP - 0.475 })
      k.m.add(cyl(0.017, 0.017, 0.26, 8), wood, s * 0.19, 0.16, 0.13).add(cyl(0.017, 0.017, 0.26, 8), wood, s * 0.19, 0.16, -0.15)
      k.m.add(cyl(0.018, 0.018, 0.62, 8), wood, s * 0.19, 0.58, -0.24, { rx: -0.18 }).add(box(0.05, 0.024, 0.36, 0.01), wood, s * 0.225, 0.44, -0.04).add(cyl(0.013, 0.013, 0.15, 8), wood, s * 0.225, 0.36, 0.1)
    }
    k.m.add(slab(0.42, 0.4, 0.04, 0.05), wood, 0, 0.285, 0).add(slab(0.36, 0.34, 0.04, 0.1), '#e9a79b', 0, 0.312, 0)
    for (let i = 0; i < 4; i++) k.m.add(box(0.05, 0.46, 0.014, 0.006), '#cf9a6b', -0.12 + i * 0.08, 0.58, -0.235, { rx: -0.18 })
    k.m.add(box(0.44, 0.08, 0.03, 0.014), wood, 0, 0.86, -0.29, { rx: -0.18 }).add(box(0.3, 0.26, 0.05, 0.024), '#f6d9d1', 0, 0.52, -0.2, { rx: -0.18 })
  },
  // 폭 파묻히는 빈백
  'chair-beanbag': (k, K) => {
    const { sph } = K.geo
    k.m.add(sph(26, 18), '#f2937c', 0, 0.15, -0.02, { s: [0.34, 0.17, 0.33] }).add(sph(24, 16), '#f2937c', 0, 0.38, -0.23, { s: [0.29, 0.27, 0.16], rx: -0.25 }).add(sph(20, 12), '#f7ae9b', 0, 0.25, 0.04, { s: [0.24, 0.06, 0.2] })
    k.m.add(sph(10, 8), '#d9705a', 0, 0.64, -0.31, { s: [0.045, 0.03, 0.04] })
  },
  // 틀(FRAMES)에 매단 그네
  'chair-swing': (k, K) => {
    const { box, cyl, slab, sph } = K.geo
    for (const s of [-1, 1]) {
      k.m.add(cyl(0.008, 0.008, 0.86, 6), '#c9a26d', s * 0.23, 0.72, -0.02).add(sph(10, 8), '#8cc583', s * 0.23, 1.05, -0.02, { s: [0.05, 0.035, 0.05] }).add(sph(10, 8), '#f28ba8', s * 0.23, 0.96, 0.01, { s: 0.026 })
    }
    k.m.add(slab(0.5, 0.34, 0.04, 0.05), '#d6ab7a', 0, 0.285, -0.02).add(slab(0.44, 0.3, 0.04, 0.1), '#bfe0d2', 0, 0.312, -0.01).add(box(0.46, 0.05, 0.02, 0.008), '#d6ab7a', 0, 0.5, -0.17)
  },
  // 고양이 귀와 꼬리, 팔걸이에 잠든 고양이
  'chair-cat': (k, K) => {
    const { box, cyl, slab, sph, tor } = K.geo
    const fur = '#8f9bb0'
    const inner = '#f7c3cf'
    k.m.add(slab(0.44, 0.4, 0.09, 0.14), fur, 0, 0.3, 0).add(sph(24, 18), fur, 0, 0.62, -0.21, { s: [0.24, 0.25, 0.07] })
    for (const s of [-1, 1]) k.m.add(cyl(0.001, 0.08, 0.14, 4), fur, s * 0.15, 0.88, -0.21, { rz: s * -0.3, s: [1, 1, 0.5] }).add(cyl(0.001, 0.045, 0.09, 4), inner, s * 0.148, 0.87, -0.185, { rz: s * -0.3, s: [1, 1, 0.4] }).add(box(0.07, 0.035, 0.28, 0.016), fur, s * 0.25, 0.42, -0.03).add(cyl(0.02, 0.02, 0.12, 8), fur, s * 0.25, 0.36, -0.08)
    k.m.add(sph(20, 14), '#e9edf4', 0, 0.6, -0.155, { s: [0.17, 0.17, 0.03] }).add(tor(0.13, 0.024, 3.4), fur, -0.17, 0.2, -0.3, { rz: 1.4 })
    // 고양이는 직원의 오른손 쪽
    k.m.add(sph(18, 12), '#f3b672', 0.26, 0.485, -0.06, { s: [0.062, 0.052, 0.11], mv: { k: 'stretch', v: 2, amp: 0.12, at: [0.26, 0.435, -0.06] } }).add(sph(16, 12), '#f3b672', 0.26, 0.505, 0.07, { s: [0.052, 0.046, 0.048] }).add(tor(0.05, 0.013, 3.6), '#e09a50', 0.27, 0.47, -0.15, { rx: HP })
    for (const s of [-1, 1]) k.m.add(cyl(0.001, 0.02, 0.035, 4), '#e09a50', 0.26 + s * 0.03, 0.553, 0.065).add(box(0.018, 0.004, 0.004, 0.001), INK, 0.26 + s * 0.02, 0.51, 0.117)
    wheels(k, K, '#c4cdd9')
  },
  // 발 받침까지 달린 안마 의자
  'chair-massage': (k, K) => {
    const { box, slab, sph } = K.geo
    const skin = '#6d5a52'
    const pad = '#e8dccb'
    k.m.add(slab(0.56, 0.5, 0.16, 0.08), skin, 0, 0.2, -0.04).add(slab(0.38, 0.4, 0.06, 0.1), pad, 0, 0.3, 0)
    k.m.add(box(0.46, 0.7, 0.13, 0.05), skin, 0, 0.62, -0.26, { rx: -0.16 })
    for (let i = 0; i < 4; i++) k.m.add(box(0.34, 0.12, 0.06, 0.028), pad, 0, 0.42 + i * 0.13, -0.18 - i * 0.021, { rx: -0.16 })
    k.m.add(box(0.26, 0.11, 0.07, 0.034), '#fff5e6', 0, 0.93, -0.24, { rx: -0.16 })
    for (const s of [-1, 1]) k.m.add(box(0.11, 0.2, 0.44, 0.045), skin, s * 0.27, 0.36, -0.02).add(box(0.1, 0.03, 0.38, 0.014), pad, s * 0.27, 0.465, -0.02)
    k.l.add(box(0.06, 0.004, 0.1, 0.002), '#7fd8ff', 0.27, 0.483, 0.1)
    for (const s of [-1, 1]) k.l.add(sph(10, 8), '#ffb35c', s * 0.12, 0.7, -0.17, { s: 0.02, mv: { k: 'pulse', v: 6, amp: 0.4, at: [s * 0.12, 0.7, -0.17] } })
  },
}

/** 오르내리는 윗부분 — 올린 높이(STANDING_TOP)로 그리고, 내리면 LIFT_DROP만큼 낮아진다 */
const TOPS: Record<string, Draw> = {
  'desk-standing': (k, K) => {
    const { box, cyl, slab } = K.geo
    const y = STANDING_TOP
    k.m.add(slab(1.16, 0.58, 0.045, 0.08), WHITE, 0, y, 0.42).add(slab(1.1, 0.52, 0.014, 0.06), '#e3cfae', 0, y - 0.045, 0.42)
    for (const s of [-1, 1]) k.m.add(box(0.066, 0.36, 0.05, 0.01), STEEL, s * 0.4, 0.39, 0.44)
    k.m.add(box(0.7, 0.05, 0.05, 0.01), '#5f6c80', 0, y - 0.09, 0.46).add(box(0.13, 0.03, 0.04, 0.01), INK, 0.36, y - 0.05, 0.135)
    k.l.add(box(0.07, 0.014, 0.005, 0.002), '#6fe0a5', 0.36, y - 0.048, 0.113)
    k.m.add(cyl(0.016, 0.016, 0.34, 8), STEEL, 0, y + 0.17, 0.66)
    monitor(k, K, 0, 0.56, 0.64, 0.34, { top: y + 0.04, frame: '#eef1f6' })
    keyboard(k, K, y)
    k.m.add(cyl(0.035, 0.035, 0.16, 14), '#5b9bef', 0.46, y + 0.08, 0.4)
  },
}

/** 매단 줄이 도는 높이 */
export const SWING_TOP = 1.17
/** 흔들려도 서 있는 틀 */
const FRAMES: Record<string, Draw> = {
  'chair-swing': (k, K) => {
    const { box, cyl } = K.geo
    const post = '#f4f6fa'
    for (const s of [-1, 1]) k.m.add(cyl(0.02, 0.02, 1.2, 10), post, s * 0.29, 0.6, -0.14, { rx: 0.13 }).add(box(0.05, 0.03, 0.34, 0.012), post, s * 0.29, 0.02, -0.2)
    k.m.add(cyl(0.022, 0.022, 0.66, 10), post, 0, SWING_TOP, -0.04, { rz: HP })
  },
}

export const isGear = (id?: string): id is string => !!id && (id in DESKS || id in CHAIRS)
const draw = (K: Models, f: Draw) =>
  K.exact(() => {
    const k = new K.Kit()
    f(k, K)
    return k.group()
  })()
/** 산 책상과 오르내리는 윗부분. 없는 번호면 null */
export function gearDeskParts(K: Models, id?: string): { o: T.Group; top: T.Group | null } | null {
  if (!id || !DESKS[id]) return null
  const o = draw(K, DESKS[id])
  const top = TOPS[id] ? draw(K, TOPS[id]) : null
  if (top) o.add(top)
  return { o, top }
}
export const gearDesk = (K: Models, id?: string) => gearDeskParts(K, id)?.o ?? null
/** 산 의자. 가만히 서 있는 틀이 있으면 still로 함께 준다 */
export function gearChair(K: Models, id?: string): T.Group | null {
  if (!id || !CHAIRS[id]) return null
  const o = draw(K, CHAIRS[id])
  if (FRAMES[id]) {
    const still = draw(K, FRAMES[id])
    o.add(still)
    o.userData.still = still
  }
  return o
}
