// 회사 건물의 겉모습 — 차고, 벽돌 작업실, 2층 상가, 오피스 빌딩, 유리 사옥, 전망 타워, 캠퍼스.
// 층 수와 방은 plan3d.ts가 정하고, 여기서는 건물 밖에서 볼 때만 보이는 지붕·간판·승강기 같은 것을 얹는다. 레벨마다 하나씩 더 생긴다
import * as T from 'three'
import type { BitsLike, Models } from './models'
import type { Move } from './motion3d'
import type { Plan3d, Rect } from './plan3d'

const HP = Math.PI / 2
const TAU = Math.PI * 2
const WHITE = '#ffffff'
const BLUE = '#5b9bef'
const TEAL = '#3aa69d'
const GOLD = '#f2c75a'
const LIT = '#ffe39a'
const BUSH = ['#7cc48c', '#a3d8a0', '#8fcf98']
const CANDY = ['#f08a6c', '#f5c04a', '#62bd90', '#4a8fe7', '#9685e3', '#f4a0b8']
const FLOOR = 2.2
const HALL_Z = -1

type Opt = { rx?: number; ry?: number; rz?: number; s?: number | number[]; mv?: Move }
class Pen {
  readonly k: InstanceType<Models['Kit']>
  constructor(readonly K: Models) {
    this.k = new K.Kit()
  }
  /** y는 바닥 높이 */
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o?: Opt, into: BitsLike = this.k.m) {
    into.add(new T.BoxGeometry(w, h, d), color, x, y + h / 2, z, o)
    return this
  }
  cyl(top: number, bottom: number, h: number, color: string, x: number, y: number, z: number, o?: Opt, into: BitsLike = this.k.m) {
    into.add(new T.CylinderGeometry(top, bottom, h, Math.max(top, bottom) > 1 ? 48 : 16), color, x, y + h / 2, z, o)
    return this
  }
  ball(s: number | number[], color: string, x: number, y: number, z: number, o?: Opt, into: BitsLike = this.k.m) {
    into.add(this.K.geo.sph(18, 12), color, x, y, z, { ...o, s })
    return this
  }
  bush(x: number, y: number, z: number, s: number, i = 0) {
    this.k.m.add(new T.IcosahedronGeometry(1, 1), BUSH[i % 3], x, y + s * 0.6, z, { s: [s * 1.25, s, s] })
    return this
  }
  dome(r: number, h: number, color: string, x: number, y: number, z: number, into: BitsLike = this.k.m) {
    into.add(new T.SphereGeometry(1, 36, 12, 0, TAU, 0, HP), color, x, y, z, { s: [r, h, r] })
    return this
  }
  parasol(x: number, y: number, z: number, color: string) {
    this.cyl(0.03, 0.03, 1.5, WHITE, x, y, z).cyl(0.36, 0.36, 0.06, WHITE, x, y + 0.6, z)
    for (let i = 0; i < 8; i++) this.k.m.add(new T.ConeGeometry(0.95, 0.4, 2, 1, true, (i / 8) * TAU, TAU / 8), i % 2 ? WHITE : color, x, y + 1.65, z)
    for (const q of [-1, 1]) this.cyl(0.16, 0.16, 0.36, color, x + q * 0.62, y, z + 0.15)
    return this
  }
  /** 앞(+z)으로 기운 지붕에 낸 채광창. at은 처마에서 용마루까지 0~1 */
  skylight(x: number, [, z0, , z1]: Rect, y: number, h: number, at: number, w = 1.7) {
    const half = (z1 - z0) / 2
    const tilt = Math.atan2(h, half)
    const [py, pz] = [y + h * at + 0.2, z1 - half * at]
    this.k.m.add(new T.BoxGeometry(w + 0.24, 0.12, 1.64), WHITE, x, py, pz, { rx: tilt })
    this.k.l.add(new T.BoxGeometry(w, 0.14, 1.4), '#bfe0fa', x, py + 0.02, pz, { rx: tilt })
    this.k.m.add(new T.BoxGeometry(0.08, 0.17, 1.4), WHITE, x, py + 0.02, pz, { rx: tilt })
    return this
  }
  /** 박공지붕. axis = 용마루 방향. 벽 쪽 세모도 막는다 */
  gable([x0, z0, x1, z1]: Rect, y: number, h: number, axis: 'x' | 'z', roof: string, wall: string, back = 0) {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
    const [half, len] = axis === 'x' ? [(z1 - z0) / 2, x1 - x0] : [(x1 - x0) / 2, z1 - z0]
    const over = 0.45
    const tilt = Math.atan2(h, half)
    const w = (half + over) / Math.cos(tilt)
    const mid = -back / 2
    for (const s of [-1, 1]) {
      const at = (half + over) / 2
      const up = y + h - Math.tan(tilt) * at + 0.09
      if (axis === 'x') this.k.m.add(new T.BoxGeometry(len + over * 2, 0.16, w), roof, cx, up, cz + s * at, { rx: s * tilt })
      else this.k.m.add(new T.BoxGeometry(w, 0.16, len + over + back), roof, cx + s * at, up, cz + mid + over / 2, { rz: -s * tilt })
      // 지붕 골
      const seam = mix(roof, -0.16)
      for (let q = 1.1; q < len; q += 1.1) {
        const u = -len / 2 + q
        if (axis === 'x') this.k.m.add(new T.BoxGeometry(0.07, 0.05, w), seam, cx + u, up + 0.1, cz + s * at, { rx: s * tilt })
        else this.k.m.add(new T.BoxGeometry(w, 0.05, 0.07), seam, cx + s * at, up + 0.1, cz + u, { rz: -s * tilt })
      }
      // 처마 끝의 흰 띠
      if (axis === 'z') this.k.m.add(new T.BoxGeometry(w, 0.2, 0.08), WHITE, cx + s * at, up, z1 + over + 0.03, { rz: -s * tilt })
      else for (const e of [-1, 1]) this.k.m.add(new T.BoxGeometry(0.08, 0.2, w), WHITE, cx + e * (len / 2 + over + 0.03), up, cz + s * at, { rx: s * tilt })
    }
    for (const e of axis === 'x' ? [-1, 1] : [1]) {
      const g = new T.BufferGeometry()
      const n = axis === 'x' ? [e, 0, 0] : [0, 0, 1]
      const p = axis === 'x' ? [[cx + (e * len) / 2, y, z0], [cx + (e * len) / 2, y, z1], [cx + (e * len) / 2, y + h, cz]] : [[x0, y, z1], [x1, y, z1], [cx, y + h, z1]]
      g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3))
      g.setAttribute('normal', new T.Float32BufferAttribute([...n, ...n, ...n], 3))
      this.k.m.add(g, wall)
    }
    return this
  }
}

const mix = (color: string, by: number) => '#' + new T.Color(color).offsetHSL(0, 0, by).getHexString()

/** 단계(1~7): 이 숫자가 바뀌면 이사다 */
export const eraOf = (plan: Pick<Plan3d, 'skin'>) => ['garage', 'wood', 'brick', 'office', 'glass', 'tower', 'campus'].indexOf(plan.skin) + 1

/** 밖에서 본 층. 유리 사옥은 위로 갈수록 물러나고, 타워와 캠퍼스는 위층이 둥근 탑이 된다 */
export function shellPlan(plan: Plan3d): Plan3d {
  const era = eraOf(plan)
  if (era === 5)
    return {
      ...plan,
      floors: plan.floors.map((f, i) => ({
        ...f,
        foot: f.foot.flatMap(([x0, z0, x1, z1], n): Rect[] => {
          const r: Rect = n ? [Math.max(x0 + i, -5 + i), z0, Math.min(x1, 13) - i * 2, z1 - i] : [x0 + i * 2, z0, Math.min(x1, plan.floors[0].foot[0][2] - i * 2), z1]
          return i === 0 ? [[x0, z0, x1, z1]] : r[2] - r[0] > 1 && r[3] - r[1] > 1 ? [r] : []
        }),
      })),
    }
  if (era > 5) return { ...plan, floors: plan.floors.slice(0, era === 6 ? 2 : 3) }
  return plan
}

/** 겉모습에 얹는 것 모두 */
export function buildCompany(K: Models, plan: Plan3d): T.Group {
  const p = new Pen(K)
  const { level, gate, floors } = plan
  const [gx, gz] = gate
  const back = floors[0].foot[0]
  const top = shellPlan(plan).floors.length * FLOOR
  const lobby: Rect = [-5, HALL_Z, 4, gz]
  const wing: Rect = [4, HALL_Z, 13, floors[0].foot.reduce((a, r) => (r[0] >= 4 && r[2] === 13 ? Math.max(a, r[3]) : a), gz)]
  const extra: T.Object3D[] = []
  K.exact(() => [garage, brick, shop, office, glass, tower, campus][eraOf(plan) - 1]())()
  const out = p.k.group()
  if (extra.length) out.add(...extra)
  return out

  /** 정문 자리(폭 3)를 벽으로 메우고 문을 단다 */
  function front(wall: string, door: string, isGlass = false) {
    for (const s of [-1, 1]) p.box(0.7, 1.75, 0.2, isGlass ? WHITE : wall, gx + s * 1.15, 0, gz - 0.05)
    p.box(3, FLOOR - 1.75, 0.2, wall, gx, 1.75, gz - 0.05).box(1.7, 1.78, 0.12, WHITE, gx, 0, gz - 0.02)
    for (const s of [-1, 1]) p.box(0.72, 1.62, 0.14, door, gx + s * 0.38, 0.05, gz, undefined, isGlass ? p.k.l : p.k.m).ball(0.045, GOLD, gx + s * 0.1, 0.85, gz + 0.09)
    p.box(2.2, 0.08, 0.8, '#e2e6ec', gx, 0, gz + 0.5)
  }

  function garage() {
    const roof = '#8fb0cf'
    p.gable(back, FLOOR, 2.7, 'x', roof, '#f3ede3').gable(lobby, FLOOR, 2, 'z', roof, '#f3ede3', 4).gable(wing, FLOOR, 2, 'z', roof, '#f3ede3', 4)
    for (const x of [back[0] + 2.6, 10.6]) p.skylight(x, back, FLOOR, 2.7, 0.55)
    // 덧댄 지붕 조각 — 아직 돈이 없는 차고
    p.k.m.add(new T.BoxGeometry(2.2, 0.08, 1.5), '#c9825f', 2.4, FLOOR + 2.7 * 0.62 + 0.2, back[3] - 5.5 * 0.62, { rx: Math.atan2(2.7, 5.5) })
    // 반쯤 올린 셔터와 불 켜진 안쪽
    p.box(3.3, 2.05, 0.1, WHITE, gx, 0, gz).box(3, 1.95, 0.1, '#56616f', gx, 0, gz + 0.04)
    for (let i = 0; i < 4; i++) p.box(3, 0.22, 0.12, i % 2 ? '#d5dde6' : '#c5ced9', gx, 1.05 + i * 0.23, gz + 0.06)
    p.box(1.1, 0.5, 0.3, '#d9a06a', gx + 0.6, 0, gz + 0.1).box(0.7, 0.32, 0.26, '#e8bd8b', gx + 0.5, 0.5, gz + 0.1).ball(0.17, LIT, gx - 0.8, 0.78, gz + 0.14, undefined, p.k.l)
    // 옆 칸의 닫힌 셔터
    p.box(4.6, 1.75, 0.1, WHITE, 8.5, 0, wing[3] + 0.12)
    for (let i = 0; i < 7; i++) p.box(4.3, 0.21, 0.08, i % 2 ? '#dfe6ed' : '#cfd8e2', 8.5, 0.04 + i * 0.235, wing[3] + 0.18)
    for (const x of [lobby[0] + 4.5, 8.5]) p.cyl(0.42, 0.42, 0.06, WHITE, x, FLOOR + 1.15, gz + 0.08, { rx: HP }).cyl(0.32, 0.32, 0.08, '#a9d0f3', x, FLOOR + 1.15, gz + 0.08, { rx: HP })
    if (level < 2) return
    // 간판과 농구 골대
    p.box(3.6, 0.72, 0.12, BLUE, gx, FLOOR + 0.12, gz + 0.18).box(2, 0.13, 0.05, WHITE, gx + 0.35, FLOOR + 0.42, gz + 0.26).ball([0.2, 0.2, 0.06], '#ffe08a', gx - 1.15, FLOOR + 0.48, gz + 0.27, undefined, p.k.l)
    p.box(1.25, 0.85, 0.08, WHITE, 11.7, 1.9, gz + 0.5).box(0.5, 0.36, 0.03, '#ec7464', 11.7, 2.02, gz + 0.56).box(0.42, 0.28, 0.04, WHITE, 11.7, 2.06, gz + 0.57).box(0.09, 2.3, 0.09, '#9aa8b8', 11.7, 0, gz + 0.42)
    p.k.m.add(new T.TorusGeometry(0.24, 0.03, 6, 20), '#ec7464', 11.7, 2.03, gz + 0.84, { rx: HP })
  }

  function brick() {
    const roof = '#b5654d'
    p.gable(back, FLOOR, 3, 'x', roof, '#e6a68b').gable(lobby, FLOOR, 2.4, 'z', roof, '#e6a68b', 4.4)
    for (const x of [back[0] + 2.4, 6.2]) p.skylight(x, back, FLOOR, 3, 0.5)
    front('#e6a68b', '#3d7fdc')
    // 앞쪽 박공의 둥근 창
    p.cyl(0.62, 0.62, 0.08, '#fff6ec', -0.5, FLOOR + 1.1, gz + 0.08, { rx: HP }).cyl(0.48, 0.48, 0.1, '#ffe9b0', -0.5, FLOOR + 1.1, gz + 0.08, { rx: HP }, p.k.l)
    // 굴뚝과 연기
    p.box(1.1, 4.3, 1.1, '#cf8a6c', 9.2, FLOOR, -9.2).box(1.35, 0.22, 1.35, '#fff6ec', 9.2, FLOOR + 4.3, -9.2)
    for (let i = 0; i < 5; i++) p.ball(0.34, WHITE, 9.2, FLOOR + 4.8, -9.2, { mv: { k: 'shoot', at: [9.2, FLOOR + 4.7, -9.2], vel: [0.35, 0.75, 0.1], life: 4, grow: 2.4, ph: i / 5, fx: 1 } })
    // 옆 칸 옥상의 쉼터
    p.box(2.6, 0.08, 2, '#d9b48a', 8.5, FLOOR + 0.02, 2.6).parasol(8.5, FLOOR + 0.1, 2.6, '#4a8fe7')
    for (let i = 0; i < 6; i++) p.box(0.9, 0.3, 0.36, '#c98d6c', 5 + i * 1.4, FLOOR, wing[3] - 0.55).bush(5 + i * 1.4, FLOOR + 0.25, wing[3] - 0.55, 0.24, i)
    if (level < 4) return
    for (let q = 0; q < 18; q++) p.box(0.42, 0.05, 1.15, q % 2 ? WHITE : '#4a8fe7', 4.9 + q * 0.425, 1.72, wing[3] + 0.6, { rx: 0.45 })
    if (level < 5) return
    // 밤에 켜지는 간판
    p.box(4.4, 0.95, 0.14, '#38465c', -0.5, FLOOR + 0.05, gz + 0.62).box(0.08, 0.5, 0.5, '#8a95a3', -2.2, FLOOR + 0.2, gz + 0.35).box(0.08, 0.5, 0.5, '#8a95a3', 1.2, FLOOR + 0.2, gz + 0.35)
    p.ball([0.25, 0.25, 0.06], '#7fd0ff', -2, FLOOR + 0.52, gz + 0.71, undefined, p.k.l).box(2.3, 0.2, 0.05, '#ffe39a', 0, FLOOR + 0.42, gz + 0.71, undefined, p.k.l)
    for (let i = 0; i < 12; i++) for (const y of [0.1, 0.95]) p.ball(0.055, '#fff0b8', -2.55 + i * 0.373, FLOOR + y, gz + 0.71, undefined, p.k.l)
  }

  function shop() {
    const south = floors[1]?.foot.reduce((a, r) => Math.max(a, r[3]), 0) ?? gz
    if (level < 8) front('#fbf0dc', TEAL)
    // 바깥 계단
    for (let i = 0; i < 9; i++) p.box(1.5, 0.12, 0.85, WHITE, 13.95, 0.12 + i * 0.245, 6.2 - i * 0.8).box(0.05, 0.75, 0.05, TEAL, 14.65, 0.24 + i * 0.245, 6.2 - i * 0.8)
    const slope = Math.atan2(0.245, 0.8)
    p.box(0.08, 0.08, 6.75, TEAL, 14.65, 1.94, 3, { rx: slope }).box(0.12, 0.3, 6.9, '#dfe5ec', 13.25, 0.95, 3, { rx: slope }).box(1.6, 0.14, 1.6, WHITE, 13.95, FLOOR - 0.05, -1.2).box(0.12, FLOOR, 0.12, '#dfe5ec', 14.6, 0, -1.8)
    p.box(0.08, 1.6, 0.9, TEAL, 13.13, FLOOR + 0.05, -1.3)
    // 옥상 네온 간판
    const [nx, ny, nz] = [3.6, top + 0.75, south - 0.9]
    p.box(8, 2.6, 0.24, '#2c3a55', nx, ny, nz)
    for (const x of [-3, 0, 3]) p.box(0.16, 0.8, 0.16, '#8a95a3', nx + x, top, nz).box(0.12, 2.2, 0.12, '#8a95a3', nx + x, top, nz - 0.7, { rx: 0.35 })
    neon(nx, ny + 1.3, nz + 0.14)
    if (level >= 7) p.parasol(6, FLOOR, 9, '#f08a6c').parasol(9.2, FLOOR, 9.6, '#f5c04a').box(1.8, 0.1, 0.7, '#d9b48a', 11.6, FLOOR + 0.4, 8.6).parasol(-9.5, top, -7, '#62bd90').parasol(-6.5, top, -5, '#4a8fe7')
    if (level >= 8) {
      // 유리 현관
      const z = gz + 1
      p.k.g.add(new T.BoxGeometry(5, 2, 2), WHITE, gx, 1.05, z)
      p.box(5.3, 0.18, 2.3, TEAL, gx, 2.05, z).box(3.8, 0.06, 0.12, LIT, gx, 1.92, z + 0.9, undefined, p.k.l)
      for (const x of [-2.5, -0.9, 0.9, 2.5]) p.box(0.1, 2.05, 0.1, WHITE, gx + x, 0, z + 1)
      for (const s of [-1, 1]) p.bush(gx + s * 1.9, 0, z, 0.36, s + 1)
    }
    if (level >= 9) {
      // 반짝이는 게임 간판: 네모 점 우주선
      const art = ['..x...x..', '...x.x...', '..xxxxx..', '.xx.x.xx.', 'xxxxxxxxx', 'x.xxxxx.x', 'x.x...x.x', '...x.x...']
      art.forEach((row, j) => [...row].forEach((c, i) => c === 'x' && p.box(0.3, 0.3, 0.2, '#8ff0a8', -10.6 + i * 0.32, top + 3.1 - j * 0.32, -2.2, { mv: { k: 'hop', v: 3, h: 0.25, at: [0, 0, 0] } }, p.k.l)))
      p.box(0.14, 1, 0.14, '#8a95a3', -10.3, top, -2.3).box(0.14, 1, 0.14, '#8a95a3', -8.3, top, -2.3)
    }
  }

  /** 네온 글자판 */
  function neon(x: number, y: number, z: number) {
    const o = K.board(null, 7.6, 2.3, (c, W, H) => {
      c.fillStyle = '#2c3a55'
      c.fillRect(0, 0, W, H)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.lineJoin = 'round'
      c.font = `800 ${H * 0.72}px Pretendard, system-ui, sans-serif`
      ;['O', 'P', 'E', 'N'].forEach((ch, i) => {
        const color = ['#ff9cc4', '#ffd76a', '#8ff0c0', '#8fdcff'][i]
        c.shadowColor = color
        c.shadowBlur = H * 0.14
        c.strokeStyle = color
        c.lineWidth = H * 0.045
        c.strokeText(ch, W * (0.17 + i * 0.22), H * 0.53)
        c.fillStyle = '#ffffff'
        c.shadowBlur = 0
        c.globalAlpha = 0.9
        c.fillText(ch, W * (0.17 + i * 0.22), H * 0.53)
        c.globalAlpha = 1
      })
    })
    o.position.set(x, y, z)
    extra.push(o)
  }

  function office() {
    // 정문 지붕
    front(WHITE, '#d9ecff', true)
    p.box(5.4, 0.2, 2.4, BLUE, gx, 2, gz + 1.1).box(4.8, 0.05, 1.9, LIT, gx, 1.95, gz + 1.1, undefined, p.k.l)
    for (const s of [-1, 1]) p.cyl(0.08, 0.08, 2, WHITE, gx + s * 2.4, 0, gz + 2.1)
    // 밖이 보이는 유리 승강기
    const [ex, ez, eh] = [14.2, 5.6, top + 1.2]
    p.k.g.add(new T.BoxGeometry(2.1, eh, 2.1), WHITE, ex, eh / 2, ez)
    for (const a of [-1, 1]) for (const c of [-1, 1]) p.box(0.14, eh, 0.14, WHITE, ex + a * 1.05, 0, ez + c * 1.05)
    for (let y = 0; y <= eh; y += eh / 7) for (const c of [-1, 1]) p.box(2.2, 0.07, 0.07, WHITE, ex, y, ez + c * 1.05).box(0.07, 0.07, 2.2, WHITE, ex + c * 1.05, y, ez)
    const lift: Move = { k: 'slide', a: 'y', v: 0.45, amp: eh / 2 - 0.95, at: [ex, eh / 2, ez] }
    p.box(1.7, 1.6, 1.7, '#ffa869', ex, eh / 2 - 0.8, ez, { mv: lift }).box(1.72, 0.7, 1.72, '#fff2cf', ex, eh / 2 - 0.3, ez, { mv: lift }, p.k.l)
    p.box(2.5, 0.22, 2.5, BLUE, ex, eh, ez)
    // 옥상 기계실과 물탱크
    p.box(3, 1.1, 2.2, '#e6edf5', 9.6, top, -9.6).box(3.2, 0.12, 2.4, BLUE, 9.6, top + 1.1, -9.6).cyl(0.7, 0.7, 1.3, '#dfe7f0', 6.6, top, -10)
    if (level >= 11) {
      p.ball(1.5, '#ffeeb0', -10.6, top + 3.2, -9.4, undefined, p.k.l).cyl(0.12, 0.2, 1.8, '#c3ccd8', -10.6, top, -9.4)
      for (const [x, y, z, r] of [[-10, 3.7, -8.1, 0.32], [-9.4, 2.7, -8.6, 0.24], [-10.9, 2.9, -8, 0.2]]) p.ball(r, '#f3d98c', x, top + y, z, undefined, p.k.l)
    }
    if (level >= 12) {
      // 책장 모양 큰 창
      const [w, h, y, z] = [7.4, 3.5, FLOOR + 0.45, 7.2]
      p.box(w + 0.3, h + 0.3, 0.14, '#c99a6b', 5.5, y - 0.15, z).box(w, h, 0.1, '#fff3d6', 5.5, y, z + 0.05, undefined, p.k.l)
      for (let r = 0; r < 3; r++) {
        p.box(w, 0.12, 0.36, '#c99a6b', 5.5, y + r * 1.16, z + 0.2)
        for (let i = 0; i < 17; i++) if ((i * 7 + r * 5) % 9) p.box(0.32, 0.62 + ((i * 5 + r * 3) % 4) * 0.1, 0.22, CANDY[(i * 5 + r) % 6], 5.5 - w / 2 + 0.36 + i * 0.418, y + r * 1.16 + 0.12, z + 0.22)
      }
    }
    if (level >= 13) {
      // 옥상 달리기 트랙
      const [x, z] = [-0.5, -5.8]
      p.cyl(1, 1, 0.08, '#e98f6f', x, top + 0.02, z, { s: [7, 1, 4.2] }).cyl(1, 1, 0.09, '#f3b49c', x, top + 0.02, z, { s: [6.3, 1, 3.5] }).cyl(1, 1, 0.1, '#e98f6f', x, top + 0.02, z, { s: [6.15, 1, 3.35] }).cyl(1, 1, 0.12, '#a5d6a0', x, top + 0.02, z, { s: [5.3, 1, 2.5] })
      for (let i = 0; i < 4; i++) p.box(0.16, 0.02, 0.8, WHITE, x - 0.5 + i * 0.3, top + 0.13, z + 3.75)
    }
  }

  function glass() {
    const f = shellPlan(plan).floors
    // 유리 정문
    front(WHITE, '#e6f4ff', true)
    p.k.g.add(new T.BoxGeometry(4.4, 2, 2.2), WHITE, gx, 1.02, gz + 1.1)
    p.box(4.7, 0.14, 2.5, WHITE, gx, 2.02, gz + 1.1)
    for (const s of [-1, 1]) p.box(0.09, 2.02, 0.09, WHITE, gx + s * 2.2, 0, gz + 2.2)
    // 물러난 층마다 나무
    f.forEach((x, i) => {
      if (i === 0) return
      const r = x.foot[x.foot.length - 1]
      for (let n = 0; n < 5; n++) {
        const u = r[0] + 0.8 + (n * (r[2] - r[0] - 1)) / 4
        p.cyl(0.05, 0.07, 0.7, '#c39b76', u, i * FLOOR, r[3] + 0.6).ball(0.42, n % 3 === 1 ? '#f4a9bd' : BUSH[n % 3], u, i * FLOOR + 0.95, r[3] + 0.6)
      }
    })
    if (level >= 17) {
      const [x, z] = [0, -5.6]
      p.cyl(3.4, 3.6, 0.3, '#a5d6a0', x, top, z).cyl(0.3, 0.46, 2.6, '#c39b76', x, top + 0.2, z)
      for (const [u, v, w, s] of [[-1.3, 3.4, 0, 1.5], [1.3, 3.5, 0.2, 1.4], [0, 4.4, 0, 1.6], [0.2, 3.2, 1.2, 1.2]]) p.ball(s, BUSH[Math.round(s * 10) % 3], x + u, top + v, z + w)
      p.box(1.5, 0.1, 0.5, '#d9b48a', x + 2.2, top + 0.6, z + 1.8)
    }
  }

  /** 둥근 탑: 층층이 유리와 흰 띠, 꼭대기 전망대 */
  function spire(x: number, z: number, from: number, r: number, n: number) {
    const h = 1.85
    for (let i = 0; i < n; i++) {
      const y = from + i * h
      p.cyl(r, r, h - 0.35, i % 2 ? '#a9d2f6' : '#c0e0fa', x, y, z).cyl(r + 0.16, r + 0.16, 0.35, WHITE, x, y + h - 0.35, z)
      for (let q = 0; q < 28; q++) {
        const a = (q / 28) * TAU
        const [u, v] = [x + Math.sin(a) * (r + 0.02), z + Math.cos(a) * (r + 0.02)]
        p.box(0.07, h - 0.35, 0.1, WHITE, u, y, v, { ry: a })
        if ((q * 7 + i * 5) % 4 === 0) p.box((TAU * r) / 28 - 0.12, h - 0.75, 0.05, LIT, x + Math.sin(a + TAU / 56) * r, y + 0.2, z + Math.cos(a + TAU / 56) * r, { ry: a + TAU / 56 }, p.k.l)
      }
    }
    const y = from + n * h
    p.cyl(r * 1.42, r, 0.9, WHITE, x, y, z).cyl(r * 1.42, r * 1.42, 1.15, '#ffdf87', x, y + 0.9, z, undefined, p.k.l).cyl(r * 1.5, r * 1.5, 0.28, BLUE, x, y + 2.05, z)
    for (let q = 0; q < 20; q++) p.box(0.1, 1.15, 0.12, WHITE, x + Math.sin((q / 20) * TAU) * r * 1.42, y + 0.9, z + Math.cos((q / 20) * TAU) * r * 1.42, { ry: (q / 20) * TAU })
    p.dome(r * 0.95, r * 0.6, '#dff0fd', x, y + 2.33, z).cyl(0.06, 0.16, 3, WHITE, x, y + 2.3 + r * 0.55, z).ball(0.24, '#ff8f80', x, y + 5.4 + r * 0.55, z, { mv: { k: 'blink', v: 0.5, on: 0.6, at: [0, 0, 0] } }, p.k.l)
    return y
  }

  function tower() {
    front(WHITE, '#e6f4ff', true)
    p.box(6, 0.24, 2.6, BLUE, gx, 2.05, gz + 1.2)
    for (const s of [-1, 1]) p.box(0.5, 2.05, 0.5, WHITE, gx + s * 2.6, 0, gz + 2.1)
    const [x, z, r] = [4, -2.6, 4.4]
    const y = spire(x, z, top, r, 6)
    if (level < 19) return
    // 황금 트로피와 조명
    for (let q = 0; q < 24; q++) p.ball(0.16, '#ffdf7a', x + Math.sin((q / 24) * TAU) * r * 1.52, y + 2.45, z + Math.cos((q / 24) * TAU) * r * 1.52, undefined, p.k.l)
    const [tx, ty, tz] = [gx, 2.3, gz + 1.7]
    p.box(1.5, 0.5, 1.2, WHITE, tx, ty, tz).cyl(0.18, 0.5, 0.6, GOLD, tx, ty + 0.5, tz).cyl(0.95, 0.35, 1.25, GOLD, tx, ty + 1.1, tz).ball([0.8, 0.1, 0.8], '#ffe9a8', tx, ty + 2.35, tz, undefined, p.k.l)
    for (const s of [-1, 1]) p.k.m.add(new T.TorusGeometry(0.42, 0.09, 8, 20), GOLD, tx + s * 0.95, ty + 1.75, tz)
    for (const i of [0, 1, 2]) for (const s of [-1, 1]) p.cyl(0.12, 0.2, 0.5, '#8a95a3', gx + s * (3.6 + i * 1.4), 0, gz + 0.8).ball(0.17, '#ffdf7a', gx + s * (3.6 + i * 1.4), 0.58, gz + 0.8, undefined, p.k.l)
  }

  function campus() {
    front(WHITE, '#e6f4ff', true)
    p.k.m.add(new T.TorusGeometry(2.6, 0.24, 14, 40, Math.PI), WHITE, gx, 0.4, gz + 1.9).add(new T.TorusGeometry(2.6, 0.24, 14, 40, Math.PI), BLUE, gx, 0.4, gz + 0.8)
    for (const s of [-1, 1]) for (const z of [0.8, 1.9]) p.cyl(0.24, 0.24, 0.4, WHITE, gx + s * 2.6, 0, gz + z)
    spire(4, -2.6, top, 3.3, 4)
    // 옥상 숲
    for (let i = 0; i < 9; i++) p.cyl(0.06, 0.08, 0.7, '#c39b76', -12 + (i % 5) * 2.3, top, -9.6 + Math.floor(i / 5) * 3.6).ball(0.6, BUSH[i % 3], -12 + (i % 5) * 2.3, top + 1.1, -9.6 + Math.floor(i / 5) * 3.6)
  }
}

/** 마당에 서는 것: 안에서 볼 때도 보인다. 대표가 놓은 물건과 겹치면 두지 않는다 */
export interface Prop3d {
  r: Rect
  /** 걸을 수 없는 자리인지 */
  isSolid: boolean
  build(): T.Object3D
}
export function companyProps(K: Models, plan: Plan3d): Prop3d[] {
  const { level, gate, lot } = plan
  const [gx, gz] = gate
  const era = eraOf(plan)
  const out: Prop3d[] = []
  const put = (r: Rect, draw: (p: Pen) => void, isSolid = true) =>
    out.push({
      r,
      isSolid,
      build: () => {
        const p = new Pen(K)
        K.exact(() => draw(p))()
        return p.k.group()
      },
    })
  if (era === 1) {
    out.push({
      r: [4.1, 8.2, 5.5, 10.8],
      isSolid: true,
      build: () => {
        const car = K.exact(K.build.car)('#ef7f5a')
        car.position.set(4.8, 0, 9.5)
        car.rotation.y = -HP
        return new T.Group().add(car)
      },
    })
    put([-4.8, 7.4, -3, 8.6], (p) => p.cyl(0.32, 0.32, 0.8, '#7fb0ea', -4.3, 0, 7.9).cyl(0.33, 0.33, 0.07, WHITE, -4.3, 0.36, 7.9).box(0.75, 0.55, 0.6, '#d9a06a', -3.4, 0, 7.9).box(0.5, 0.35, 0.45, '#e8bd8b', -3.45, 0.55, 7.9))
  }
  if (era === 2 && level >= 4) put([gx + 2.1, gz + 2.1, gx + 2.9, gz + 2.9], (p) => p.box(0.12, 0.85, 0.12, '#8a95a3', gx + 2.5, 0, gz + 2.5).box(0.4, 0.36, 0.6, '#ec7464', gx + 2.5, 0.85, gz + 2.5).box(0.05, 0.28, 0.1, WHITE, gx + 2.73, 1.05, gz + 2.35))
  if (era === 4) put([gx + 3, gz + 2.4, gx + 3.6, gz + 3], (p) => p.cyl(0.05, 0.07, 4.4, WHITE, gx + 3.3, 0, gz + 2.7).box(1.5, 0.9, 0.04, BLUE, gx + 4.08, 3.4, gz + 2.7, { mv: { k: 'sway', a: 'y', v: 1.7, amp: 0.2, at: [gx + 3.3, 3.8, gz + 2.7] } }))
  if (era === 5 && level >= 15)
    put([14.6, 9.6, 20.6, 12.4], (p) => {
      p.box(6, 0.05, 2.8, '#ecdcc6', 17.6, 0, 11).parasol(15.6, 0.05, 11.2, '#f08a6c').parasol(17.7, 0.05, 10.7, '#4a8fe7').parasol(19.6, 0.05, 11.3, '#f5c04a')
    })
  if (era === 5 && level >= 16)
    put([21.6, 6.8, 27.2, 12.4], (p) => {
      const [x, z] = [24.4, 9.6]
      p.cyl(2.75, 2.8, 0.5, WHITE, x, 0, z).dome(2.6, 2.3, WHITE, x, 0.5, z, p.k.g).cyl(1.5, 1.5, 0.12, '#d9b48a', x, 0.5, z).box(1, 1.3, 0.2, BLUE, x, 0.1, z + 2.7)
      for (let i = 0; i < 6; i++) p.k.m.add(new T.TorusGeometry(2.62, 0.05, 6, 28, Math.PI), WHITE, x, 0.5, z, { ry: (i / 6) * Math.PI, s: [1, 0.885, 1] })
      p.ball(0.2, GOLD, x, 2.9, z).ball(0.4, LIT, x, 1.7, z, undefined, p.k.l)
    })
  if (era === 7 && lot[0] <= -26) {
    // 별관과 구름다리
    put([-25.4, -12.6, -17.6, -4.4], (p) => {
      for (let i = 0; i < 3; i++) {
        p.box(7.4, FLOOR - 0.3, 7.8, '#c4e2fa', -21.5, i * FLOOR, -8.5).box(7.7, 0.3, 8.1, WHITE, -21.5, (i + 1) * FLOOR - 0.3, -8.5)
        for (let q = 0; q <= 6; q++) p.box(0.09, FLOOR - 0.3, 0.09, WHITE, -25.2 + q * 1.233, i * FLOOR, -4.58).box(0.09, FLOOR - 0.3, 0.09, WHITE, -17.78, i * FLOOR, -12.4 + q * 1.3)
        for (const q of [0, 2, 3, 5]) if ((q + i) % 3) p.box(0.95, 1.3, 0.05, LIT, -24.6 + q * 1.233, i * FLOOR + 0.3, -4.57, undefined, p.k.l)
      }
      p.dome(2.6, 2.2, '#9685e3', -21.5, 3 * FLOOR, -8.5).ball(0.2, GOLD, -21.5, 3 * FLOOR + 2.3, -8.5)
      p.box(3.9, 0.2, 1.6, WHITE, -15.9, FLOOR + 0.2, -8.5).box(3.9, 0.2, 1.7, BLUE, -15.9, FLOOR + 2, -8.5).k.g.add(new T.BoxGeometry(3.8, 1.6, 1.5), WHITE, -15.9, FLOOR + 1.2, -8.5)
    })
    // 호수와 분수
    put([-25.6, -2.4, -17.4, 6.8], (p) => {
      const [x, z] = [-21.5, 2.2]
      p.cyl(1, 1, 0.1, WHITE, x, 0, z, { s: [4, 1, 4.5] }).cyl(1, 1, 0.12, '#8cc9f6', x, 0, z, { s: [3.7, 1, 4.2] }).cyl(1, 1, 0.13, '#a5d5f9', x + 0.4, 0, z - 0.4, { s: [2.4, 1, 2.8] })
      p.cyl(0.5, 0.7, 0.35, WHITE, x, 0, z)
      for (let i = 0; i < 14; i++) p.ball(0.12, '#dff1fe', x, 0.4, z, { mv: { k: 'shoot', at: [x, 0.4, z], vel: [Math.cos(i * 0.9) * 0.9, 4, Math.sin(i * 0.9) * 0.9], g: 5.2, life: 1.5, ph: (i * 0.29) % 1, fx: 1 } })
      for (let i = 0; i < 7; i++) p.bush(x + Math.cos(i * 0.9) * 4, 0, z + Math.sin(i * 0.9) * 4.45, 0.32, i)
    })
    // 순환 열차
    put([lot[0] + 0.6, 12, lot[2] - 0.6, 12.8], (p) => {
      const [a, c] = [-25, lot[2] - 1]
      const [z, y] = [12.4, 3]
      p.box(c - a, 0.18, 0.3, '#c9d3df', (a + c) / 2, y, z)
      for (let x = a + 0.4; x < c; x += 6.3) if (Math.abs(x - gx) > 1.8) p.box(0.24, y, 0.24, '#dbe2ea', x, 0, z)
      const amp = (c - a) / 2 - 3.6
      const mid = (a + c) / 2
      for (let i = 0; i < 3; i++) {
        const x = mid + (i - 1) * 2.05
        const mv: Move = { k: 'slide', a: 'x', v: 0.16, amp, at: [x, y, z] }
        p.k.m.add(K.geo.box(1.95, 0.85, 0.75, 0.2), i === 1 ? BLUE : WHITE, x, y + 0.66, z, { mv })
        p.box(1.5, 0.3, 0.78, '#3f4d63', x, y + 0.66, z, { mv }).box(1.96, 0.08, 0.76, '#5b9bef', x, y + 0.36, z, { mv })
      }
    }, false)
  }
  return out
}
