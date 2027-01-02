// 데모데이 발표장 일곱 가지: 회사 건물이 바뀌는 단계(levelRowOf().exterior)마다 하나씩 (01-03 대표 — 차고인데 강당이면 웃기다).
// 여기는 짓기만 한다. 직원이 걷고 박수 치는 것은 demoStage3d.ts. 좌표는 무대 가운데가 (0, 0), 객석이 +z
// 도형은 색을 구워 한 덩어리로 합친다 (Bits) — 따로 그리면 덩어리가 수백 개가 된다
import * as T from 'three'
import { DEMO_ENTER_MS } from '../../../shared/gallery.ts'
import type { Models } from './models'

export type Era = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const ERAS: readonly Era[] = [1, 2, 3, 4, 5, 6, 7]
export const eraOfStage = (exterior: number): Era => Math.min(7, Math.max(1, Math.round(exterior))) as Era

/** 막이 오르는 모습: 셔터가 올라간다 · 불이 켜진다 · 막이 열린다 */
export type Opening = 'shutter' | 'light' | 'curtain'
export interface Venue {
  sky: string
  floor: string
  opening: Opening
  /** 무대 높이 (0 = 바닥에서 그냥 한다)와 폭 */
  rise: number
  width: number
  /** 화면 폭 (16:9) */
  screen: number
  seat: 'box' | 'stool' | 'pouf' | 'chair'
  perRow: number
  rows: number
  /** 평소 밝기, 발표 중에 얼마나 어두워지는지 */
  light: number
  sun: number
  dim: number
  /** 발표자 조명 세기 */
  spot: number
  speaker: { x: number; z: number }
  held: 'paper' | 'mic'
  /** 꽃가루 양 */
  party: number
  camera: { y: number; z: number; look: number }
}

export const VENUES: Record<Era, Venue> = {
  1: { sky: '#cfc6b8', floor: '#b9b5ad', opening: 'shutter', rise: 0, width: 5, screen: 2.9, seat: 'box', perRow: 3, rows: 1, light: 2, sun: 1.5, dim: 0.72, spot: 18, speaker: { x: 1.75, z: -1.25 }, held: 'paper', party: 0.3, camera: { y: 3.1, z: 9.6, look: 1.6 } },
  2: { sky: '#b8654c', floor: '#d9b48a', opening: 'light', rise: 0.14, width: 5.4, screen: 3.1, seat: 'stool', perRow: 4, rows: 1, light: 2.1, sun: 1.5, dim: 0.72, spot: 14, speaker: { x: 1.75, z: -1.25 }, held: 'paper', party: 0.5, camera: { y: 3.1, z: 9.8, look: 1.6 } },
  3: { sky: '#e6c7a0', floor: '#c99a68', opening: 'light', rise: 0.24, width: 6.6, screen: 3.5, seat: 'stool', perRow: 4, rows: 2, light: 2.1, sun: 1.5, dim: 0.72, spot: 14, speaker: { x: 2.1, z: -1.25 }, held: 'mic', party: 0.7, camera: { y: 3.5, z: 10.6, look: 1.72 } },
  4: { sky: '#f2f6fd', floor: '#ecd9bf', opening: 'light', rise: 0.3, width: 7.6, screen: 3.9, seat: 'pouf', perRow: 6, rows: 2, light: 2.7, sun: 1.5, dim: 0.8, spot: 10, speaker: { x: 2.4, z: -1.25 }, held: 'mic', party: 0.9, camera: { y: 3.5, z: 11, look: 1.72 } },
  5: { sky: '#bfe0fb', floor: '#e9eef6', opening: 'light', rise: 0.36, width: 8.4, screen: 4.3, seat: 'chair', perRow: 6, rows: 2, light: 2.5, sun: 1.5, dim: 0.8, spot: 10, speaker: { x: 2.4, z: -1.25 }, held: 'mic', party: 1.1, camera: { y: 3.5, z: 11.2, look: 1.72 } },
  6: { sky: '#1f3a78', floor: '#3c5fa8', opening: 'curtain', rise: 0.36, width: 9, screen: 4.6, seat: 'chair', perRow: 6, rows: 2, light: 2.1, sun: 1.1, dim: 0.66, spot: 34, speaker: { x: 2.4, z: -1.25 }, held: 'mic', party: 1.4, camera: { y: 3.5, z: 11.2, look: 1.72 } },
  7: { sky: '#26345a', floor: '#8f9abf', opening: 'light', rise: 0.5, width: 11, screen: 5.4, seat: 'chair', perRow: 8, rows: 3, light: 2.3, sun: 1.1, dim: 0.7, spot: 34, speaker: { x: 2.4, z: -0.95 }, held: 'mic', party: 2.4, camera: { y: 4.2, z: 13.2, look: 2.1 } },
}

// ── 객석과 길 ──────────────────────────────────────────

export interface Spot {
  x: number
  y: number
  z: number
}
export interface Seat extends Spot {
  /** 바라보는 쪽 (무대) */
  ry: number
}
const SEAT_GAP = 1.02
const ROW_GAP = 1.3
/** 자리가 많으면 가운데 길을 낸다 */
const AISLE = 0.45
const MAX_PER_ROW = 8
const MAX_ROWS = 4
const hasAisle = (perRow: number) => perRow > 4

/** 객석 모양: 사람이 많으면 옆으로 먼저, 그다음 뒤로 늘린다 */
export function seatingOf(v: Pick<Venue, 'perRow' | 'rows'>, people: number): { perRow: number; rows: number } {
  let { perRow } = v
  while (perRow < MAX_PER_ROW && Math.ceil(people / perRow) > Math.max(v.rows, 2)) perRow++
  while (Math.ceil(people / perRow) > MAX_ROWS) perRow++
  return { perRow, rows: Math.max(v.rows, Math.ceil(people / perRow)) }
}

/** 자리 — 앞줄 가운데부터 차례로 앉는다 */
export function stageSeats(v: Pick<Venue, 'perRow' | 'rows' | 'rise'>, people: number): Seat[] {
  const { perRow, rows } = seatingOf(v, people)
  const mid = (perRow - 1) / 2
  const columns = Array.from({ length: perRow }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b)
  const front = v.rise < 0.2 ? 1.75 : 1.3
  return Array.from({ length: rows }, (_, row) =>
    columns.map((i) => {
      const x = (i - mid) * SEAT_GAP + (hasAisle(perRow) ? Math.sign(i - mid) * AISLE : 0) + (row % 2 ? 0.1 : 0)
      return { x, y: 0, z: front + row * ROW_GAP, ry: Math.PI + x * 0.06 }
    }),
  ).flat()
}

/** 무대 바닥 높이 (무대 판 두께까지) */
export const stageTop = (v: Pick<Venue, 'rise'>) => (v.rise ? v.rise + 0.06 : 0)
const STAGE_BACK = -3.5
const stageFront = (era: Era) => (era === 7 ? -0.3 : -0.5)
const stepX = (v: Pick<Venue, 'width'>) => v.width / 2 - 1.2

/** 자리 → 통로 → 가까운 쪽 계단 → 발표자 자리 */
export function pathToStage(era: Era, seat: Seat, to?: Spot): Spot[] {
  const v = VENUES[era]
  const top = stageTop(v)
  const side = seat.x < 0 ? -1 : 1
  const sx = side * stepX(v)
  const front = stageFront(era)
  const lane = seat.z - 0.62
  const aisle = Math.abs(seat.x) < 3.2 && v.perRow > 4 ? 0 : side * (Math.max(Math.abs(seat.x), (v.perRow / 2) * SEAT_GAP) + 0.55)
  const firstLane = (v.rise < 0.2 ? 1.75 : 1.3) - 0.62
  const out: Spot[] = [{ x: seat.x, y: 0, z: lane }]
  if (seat.z > firstLane + 1) out.push({ x: aisle, y: 0, z: lane }, { x: aisle, y: 0, z: firstLane })
  if (v.rise) out.push({ x: sx, y: 0, z: front + 0.72 }, { x: sx, y: top, z: front - 0.12 }, { x: sx - side * 0.55, y: top, z: front - 0.3 })
  out.push(to ?? { ...v.speaker, y: top })
  return out
}
/** 같은 길을 거꾸로 */
export const pathToSeat = (era: Era, seat: Seat): Spot[] => [...pathToStage(era, seat).reverse().slice(1), seat]

/** 길이 (칸) */
export const pathLength = (from: Spot, path: readonly Spot[]) => path.reduce((sum, p, i) => sum + Math.hypot(p.x - (path[i - 1] ?? from).x, p.z - (path[i - 1] ?? from).z), 0)
/** 걷는 빠르기 (칸/초) — 나오는 시간(DEMO_ENTER_MS) 안에 닿게 먼 자리일수록 서두른다. 뛰어 보일 만큼은 아니다 */
export const walkSpeed = (from: Spot, path: readonly Spot[]) => Math.min(4, Math.max(2.4, pathLength(from, path) / (DEMO_ENTER_MS / 1000 - 0.3)))

/** 마지막 인사: 무대 앞에 한 줄로 */
export function bowLine(era: Era, n: number): Spot[] {
  const v = VENUES[era]
  const gap = Math.min(0.78, (v.width - 1.4) / Math.max(1, n))
  return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * gap, y: stageTop(v), z: stageFront(era) - 0.42 }))
}

// ── 짓기 ───────────────────────────────────────────────

/** 화면 자리 — 슬라이드는 사진이라 그림판 뒤에 깔린 화면 요소가 맡고, 여기는 구멍을 낸다 */
export interface ScreenSpot {
  x: number
  y: number
  z: number
  w: number
  h: number
}
export function screenOf(era: Era): ScreenSpot {
  const v = VENUES[era]
  const h = (v.screen * 9) / 16
  return { x: -0.3, y: era === 1 ? 2.05 : v.rise + (era < 4 ? 0.95 : 0.55) + h / 2, z: -3.24, w: v.screen, h }
}

interface PutOptions {
  rx?: number
  ry?: number
  rz?: number
}
const WALL_Z = -3.7
const WALL_H = 18
const WALL_W = 34

export function buildVenue(K: Models, era: Era, people: number): T.Group {
  const v = VENUES[era]
  const root = new T.Group()
  const { box, cyl, slab, sph } = K.geo
  /** 빛을 받는 덩어리와 스스로 빛나는 덩어리 */
  const solid = new K.Bits()
  const shine = new K.Bits()
  const M = (g: T.BufferGeometry, color: string, x: number, y: number, z: number, o: PutOptions = {}) => void solid.add(g, color, x, y, z, o)
  const glow = (g: T.BufferGeometry, color: string, x: number, y: number, z: number, s: number | number[] = 1) => void shine.add(g, color, x, y, z, { s })
  /** 이 발표장만 쓰는 재질 — 닫을 때 같이 버린다 */
  const own = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, o: PutOptions = {}) => {
    m.userData.isOwn = true
    const mesh = new T.Mesh(g, m)
    mesh.position.set(x, y, z)
    mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)
    root.add(mesh)
    return mesh
  }
  const put = (name: string, x: number, z: number, ry = 0, s = 1) => {
    const o = K.build[name]()
    o.position.set(x, 0, z)
    o.rotation.y = ry
    o.scale.setScalar(s)
    root.add(o)
  }
  const bulbs = (a: number[], b: number[], n: number, sag = 0.4) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n
      glow(sph(12, 8), i % 2 ? '#ffd27a' : '#fff0c4', a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k, 0.07)
    }
  }
  const curtain = (x0: number, x1: number, y0: number, y1: number, z: number, color: string, wave = 0.09) => {
    const g = new T.PlaneGeometry(x1 - x0, y1 - y0, Math.round((x1 - x0) * 30), 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + x0) * 15) * wave)
    g.computeVertexNormals()
    const m = own(g, new T.MeshLambertMaterial({ color, side: T.DoubleSide }), (x0 + x1) / 2, (y0 + y1) / 2, z)
    m.castShadow = m.receiveShadow = true
  }
  const beam = (from: T.Vector3, to: T.Vector3, color: string, r: number, opacity: number) => {
    const d = to.clone().sub(from)
    const m = own(new T.ConeGeometry(r, d.length(), 36, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }), 0, 0, 0)
    m.position.copy(from).addScaledVector(d, 0.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize())
    m.renderOrder = 3
  }
  const wall = (o: { color?: string; paint?: (c: CanvasRenderingContext2D, w: number, h: number) => void; repeat?: [number, number] }) => {
    let map: T.CanvasTexture | null = null
    if (o.paint && o.repeat) {
      const c = document.createElement('canvas')
      c.width = 256
      c.height = 128
      o.paint(c.getContext('2d')!, 256, 128)
      map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 8
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.repeat.set(...o.repeat)
    }
    own(new T.PlaneGeometry(WALL_W, WALL_H), new T.MeshLambertMaterial({ color: o.color ?? '#ffffff', map }), 0, WALL_H / 2, WALL_Z).receiveShadow = true
  }
  const windowAt = (x: number, y: number, w: number, h: number) => {
    M(box(w, h, 0.06), '#ffffff', x, y, WALL_Z + 0.03)
    for (const a of [-1, 1]) for (const b of [-1, 1]) M(box(w / 2 - 0.19, h / 2 - 0.19, 0.05), '#cfe9ff', x + (a * w) / 4.4, y + (b * h) / 4.4, WALL_Z + 0.06)
  }

  K.exact(() => {
    if (era !== 7) M(box(WALL_W, 0.1, 30), v.floor, 0, -0.05, 9)
    // 무대
    const top = { 1: '#e88f6c', 2: '#b87f4e', 3: '#c48d58', 4: '#e8cba6', 5: '#f4f7fb', 6: '#e9c79d', 7: '#d9b184' }[era]
    const skirt = { 1: '', 2: '#7d4f36', 3: '#a87344', 4: '#ffffff', 5: '#5b9bef', 6: '#2f62c9', 7: '#f4f6fa' }[era]
    if (v.rise) {
      const d = stageFront(era) - STAGE_BACK
      const z = (stageFront(era) + STAGE_BACK) / 2
      M(box(v.width, v.rise, d, 0.03), skirt, 0, v.rise / 2, z)
      M(slab(v.width + 0.1, d + 0.1, 0.05, 0.1), top, 0, v.rise + 0.012, z)
      if (era > 3) for (const side of [-1, 1]) for (let i = 0; i < 2; i++) M(box(1.1, (v.rise / 3) * (2 - i), 0.32, 0.02), top, side * stepX(v), (v.rise / 6) * (2 - i), stageFront(era) + 0.17 + i * 0.32)
    }
    // 화면 테두리
    const s = screenOf(era)
    if (era === 1) {
      M(cyl(0.012, 0.012, 6.4), '#6b6257', s.x, s.y + s.h / 2 + 0.2, s.z - 0.1, { rz: Math.PI / 2 })
      for (const x of [-1.4, -0.5, 0.5, 1.4]) M(box(0.06, 0.16, 0.05), x > 0 ? '#5b9bef' : '#ff9a4a', s.x + x, s.y + s.h / 2 + 0.17, s.z - 0.06)
    } else M(box(s.w + 0.16, s.h + 0.16, 0.1, 0.05), { 2: '#101a33', 3: '#8f5f36', 4: '#ffffff', 5: '#101a33', 6: '#101a33', 7: '#101a33' }[era], s.x, s.y, s.z - 0.06)
    // 발표대
    const lx = v.speaker.x + 0.75
    const lz = v.speaker.z - 0.1
    const y = stageTop(v)
    if (era === 1) {
      M(box(0.5, 0.36, 0.4, 0.02), '#d9b98e', lx, 0.18, lz)
      M(box(0.44, 0.34, 0.36, 0.02), '#e3cbab', lx, 0.53, lz)
    } else {
      M(box(0.62, 0.72, 0.36, 0.05), era < 4 ? '#a87344' : '#ffffff', lx, y + 0.36, lz)
      M(box(0.74, 0.05, 0.46, 0.02), era < 4 ? '#8f5f36' : top, lx, y + 0.74, lz + 0.02, { rx: 0.18 })
      if (era > 3) M(box(0.3, 0.2, 0.02, 0.01), '#1a6dff', lx, y + 0.4, lz + 0.19)
    }
    for (const seat of stageSeats(v, people)) if (v.seat === 'box') M(box(0.5, 0.3, 0.44, 0.02), '#d9b98e', seat.x, 0.15, seat.z, { ry: seat.ry + 0.1 })
    ;({ 1: garage, 2: brick, 3: playhouse, 4: lounge, 5: glassHall, 6: hall, 7: festival })[era]()
  })()
  if (v.seat !== 'box')
    for (const seat of stageSeats(v, people)) {
      const o = K.build[v.seat]()
      o.position.set(seat.x, 0, seat.z)
      o.rotation.y = seat.ry
      root.add(o)
    }

  function garage() {
    const s = screenOf(1)
    wall({ color: '#e4dccd' })
    curtain(s.x - s.w / 2 - 0.2, s.x + s.w / 2 + 0.2, s.y - s.h / 2 - 0.28, s.y + s.h / 2 + 0.18, s.z - 0.1, '#ffffff', 0.025)
    for (const [x, w] of [[-7.4, 5.4], [7.1, 5.6]]) for (let i = 0; i < 11; i++) M(box(w, 0.3, 0.06, 0.02), i % 2 ? '#c9ced6' : '#d8dde4', x, 0.2 + i * 0.32, WALL_Z + 0.06)
    M(box(1.9, 0.06, 0.4), '#a87344', 3.3, 2.5, WALL_Z + 0.22)
    for (const [i, c] of ['#e2604a', '#5b9bef', '#ffc24a', '#6cc98a'].entries()) M(box(0.3, 0.26 + (i % 2) * 0.12, 0.28, 0.02), c, 2.65 + i * 0.42, 2.68 + (i % 2) * 0.06, WALL_Z + 0.24)
    put('movingBox', 3.7, -2.7, -0.3, 1.25)
    put('movingBox', -3.6, -2.9, 0.5, 1.15)
    put('bikeRack', -5.3, -1.9, 0.5)
    for (const x of [-4.5, -4.25]) M(new T.TorusGeometry(0.32, 0.12, 10, 24), '#3a3f4a', x, 0.44, -0.9, { ry: 1.2 })
    M(cyl(0.012, 0.012, 9), '#4a4a4a', 1.6, 8.2, -1)
    glow(sph(14, 10), '#ffe9ae', 1.6, 3.55, -1, 0.12)
    M(new T.ConeGeometry(0.3, 0.22, 24), '#3aa69d', 1.6, 3.74, -1)
    M(slab(3.6, 2, 0.02, 0.2), '#e88f6c', 0.9, 0.005, -1.3)
    // 상자 위 빔 프로젝터
    M(box(0.6, 0.5, 0.5, 0.02), '#d9b98e', -0.3, 0.25, 0.35)
    M(box(0.34, 0.14, 0.26, 0.03), '#ffffff', -0.3, 0.57, 0.35)
    M(cyl(0.05, 0.05, 0.06), '#14203a', -0.3, 0.57, 0.2, { rx: 1.57 })
  }
  function brick() {
    wall({
      repeat: [17, 18],
      paint: (c, w, h) => {
        c.fillStyle = '#e0b7a4'
        c.fillRect(0, 0, w, h)
        for (let y = 0; y < 4; y++)
          for (let x = -1; x < 4; x++) {
            c.fillStyle = ['#c56f55', '#cd7a60', '#bd674e'][(x + y * 2 + 3) % 3]
            c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28)
          }
      },
    })
    for (const x of [-4.9, 4.6]) windowAt(x, 2.4, 1.9, 2.3)
    bulbs([-3.5, 4.1, -3.2], [3.2, 4.1, -3.2], 14, 0.25)
    put('guitar', -3.3, -2.7)
    put('plantShelf', 5, -2.6)
    put('drafting', -4.6, -1.7, 0.6)
    for (const x of [-2.6, 2.4]) {
      M(cyl(0.01, 0.01, 9), '#333333', x, 8.4, -1.2)
      M(new T.ConeGeometry(0.28, 0.24, 24), '#2f3542', x, 3.85, -1.2)
    }
  }
  function playhouse() {
    wall({
      repeat: [13, 1],
      paint: (c, w, h) => {
        c.fillStyle = '#e3bd92'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#c9986a'
        for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 3, h)
      },
    })
    const s = screenOf(3)
    for (const x of [-1, 1]) M(cyl(0.05, 0.05, 2.9), '#8f5f36', s.x + x, 1.4, s.z - 0.16, { rz: x * 0.06 })
    for (let i = -4; i <= 4; i++) M(box(0.02, 0.006, 2.9), '#8f5f36', i * 0.74, stageTop(v) + 0.003, -2)
    bulbs([-5.6, 3.9, -3.3], [5.6, 3.9, -3.3], 20, 0.5)
    put('coffeeCart', -4.9, -1.6, 0.6)
    put('shelf', 5, -3.1)
    put('monstera', 4.2, -1.3, 0, 0.9)
    put('floorLamp', -3.75, -3)
  }
  function lounge() {
    wall({ color: '#f7f9fd' })
    for (const x of [-5, 4.6]) {
      M(box(2.1, 2.4, 0.06), '#cfe6fb', x, 2.3, WALL_Z + 0.05)
      M(box(0.06, 2.4, 0.1), '#ffffff', x, 2.3, WALL_Z + 0.06)
    }
    M(slab(9.6, 6, 0.02, 0.5), '#cfe0fb', 0, 0.005, 2.9)
    put('floorLamp', -4.3, -1)
    put('monstera', 4.5, -1.2)
    put('plantShelf', -5.5, -2.5)
    for (let i = 0; i <= 22; i++) {
      const k = i / 22
      M(new T.ConeGeometry(0.13, 0.24, 3), ['#5b9bef', '#ffb35c', '#6cc98a', '#ff8fa3'][i % 4], -5.2 + 10.4 * k, 3.95 - Math.sin(((k * 2) % 1) * Math.PI) * 0.3, -3.3, { rx: Math.PI })
    }
  }
  function glassHall() {
    const rnd = K.seeded(5)
    for (let i = 0; i < 26; i++) {
      const h = 2 + rnd() * 5
      const x = -16 + i * 1.28
      const z = -9 - rnd() * 5
      M(box(1.1 + rnd() * 0.6, h, 1, 0.02), ['#9cc6ee', '#b3d4f3', '#8db9e6'][i % 3], x, h / 2 - 0.6, z)
      for (let y = 0.4; y < h - 1; y += 0.5) M(box(0.9, 0.14, 0.02), '#e3f2ff', x, y, z + 0.52)
    }
    for (let i = -8; i <= 8; i++) M(box(0.08, WALL_H, 0.1), '#ffffff', i * 1.9, WALL_H / 2, WALL_Z)
    for (const y of [4.35, 8.7, 13]) M(box(WALL_W, 0.1, 0.1), '#ffffff', 0, y, WALL_Z)
    own(new T.PlaneGeometry(WALL_W, WALL_H), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.14, depthWrite: false }), 0, WALL_H / 2, WALL_Z - 0.1)
    M(slab(10, 6, 0.02, 0.5), '#bcd6fa', 0, 0.01, 2.9)
    for (const x of [-4.9, 4.9]) put('monstera', x, -2.6, 0, 1.2)
    glow(box(8.4, 0.05, 0.05), '#fff3c4', 0, 0.08, -0.47)
    for (const x of [-3.55, 3.75]) {
      M(box(0.7, 2.2, 0.05), '#1a6dff', x, stageTop(v) + 1.45, -3.1)
      M(box(0.05, 2.4, 0.05), '#ffffff', x, stageTop(v) + 1.2, -3.16)
    }
  }
  /** 발표자를 비추는 두 줄기 */
  function followSpots() {
    const to = new T.Vector3(v.speaker.x, stageTop(v), v.speaker.z)
    for (const x of [-4.2, 4.6]) beam(new T.Vector3(x, 4.9, 1), to, '#fff3cf', 0.75, 0.07)
  }
  function hall() {
    wall({ color: '#294a92' })
    curtain(-5.4, -3.1, v.rise, 4.7, -2.9, '#3f7bea')
    curtain(2.7, 5.4, v.rise, 4.7, -2.9, '#3f7bea')
    curtain(-7.6, 7.6, 3.95, 4.9, -2.6, '#2d66d6', 0.07)
    for (let i = 0; i < 16; i++) glow(sph(12, 8), '#ffe7ad', -7.1 + i * 0.945, 3.95, -2.45, 0.06)
    M(box(1.3, 0.02, 12), '#5b9bef', 0, 0.01, 5.9)
    followSpots()
  }
  function festival() {
    M(cyl(34, 34, 0.02, 40), '#5f9069', 0, -0.03, 0)
    M(slab(14, 13, 0.03, 1.2), v.floor, 0, 0, 4.5)
    for (const x of [-6, 6]) {
      for (const z of [-3.3, -0.6]) M(box(0.28, 5.2, 0.28, 0.02), '#e6ebf5', x, 2.6, z)
      M(box(0.28, 0.28, 3), '#e6ebf5', x, 5.1, -1.95)
    }
    for (const z of [-3.3, -0.6]) M(box(12.3, 0.3, 0.3, 0.02), '#e6ebf5', 0, 5.1, z)
    for (const [i, x] of [-4.4, -2.2, 0, 2.2, 4.4].entries()) {
      M(cyl(0.16, 0.2, 0.3), '#2f3b5e', x, 4.82, -0.5)
      beam(new T.Vector3(x, 4.7, -0.5), new T.Vector3(x * 0.9, stageTop(v), -2), ['#7ab8ff', '#ffb0d0', '#fff0b0', '#b8a0ff', '#8be0c0'][i], 0.7, 0.08)
    }
    for (const x of [-4.5, 4.1]) {
      M(box(1.5, 2.7, 0.1, 0.03), '#101a33', x, stageTop(v) + 1.75, -3.25)
      M(box(1.36, 2.56, 0.04, 0.02), x < 0 ? '#1a6dff' : '#7a5cff', x, stageTop(v) + 1.75, -3.17)
    }
    bulbs([-6, 5, -0.6], [-7.6, 3.4, 6], 14)
    bulbs([6, 5, -0.6], [7.6, 3.4, 6], 14)
    for (const [k, x, z, s] of [[0, -9, -4, 1.7], [1, -8, -7, 1.9], [0, 9, -4, 1.7], [1, 8, -7.4, 1.9], [0, -3.4, -9, 2], [0, 3, -9.4, 2.1]] as const) {
      const m = K.plant[k ? 'birch' : 'oak']().mesh()
      m.position.set(x, 0, z)
      m.scale.setScalar(s)
      root.add(m)
    }
    followSpots()
  }

  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  lit.userData.isOwn = true
  root.add(solid.mesh())
  if (shine.geo().attributes.position.count) root.add(new T.Mesh(shine.geo(), lit))
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || (o.material as T.Material).type !== 'MeshLambertMaterial') return
    o.castShadow = o.receiveShadow = true
  })
  return root
}
