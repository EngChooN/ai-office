// 프로젝트 건물 여섯 종류 — 로켓 발사장, 시장 거리, 책 탑, 천문대, 온실 정원, 놀이공원. 단계마다 새 것이 생긴다.
// 단계와 벽돌은 shared/office3dSites.ts가 정하고 여기서는 그리기만 한다. 앞(길 쪽)이 +z, 가운데가 (0, 0)
import * as T from 'three'
import type { SiteColor, SiteDeco, SiteKind } from '@shared/office3dSites'
import type { BitsLike, Models } from './models'
import type { Move } from './motion3d'

export interface SiteView {
  id: string
  kind: SiteKind
  color: SiteColor
  deco: SiteDeco | null
  /** 간판에 적을 이름. 간판을 떼었으면 null */
  sign: string | null
  /** 0 터, 1~5 단계, 6 마지막 장면 */
  stage: number
  isRedo: boolean
  /** 가장 많이 일한 직원의 색 */
  topColor: string | null
}

const HP = Math.PI / 2
const TAU = Math.PI * 2
const WHITE = '#ffffff'
const PALE = '#eef1f6'
const STEEL = '#b9c3cf'
const OAK = '#d9b48a'
const PANE = '#a9d0f3'
const LIT = '#ffe39a'
export const SITE_HEX: Record<SiteColor, string> = { blue: '#4a8fe7', coral: '#f08a6c', yellow: '#f5c04a', green: '#62bd90', violet: '#9685e3' }
const DARK: Record<SiteColor, string> = { blue: '#2f6fca', coral: '#d96f52', yellow: '#dca22c', green: '#479f75', violet: '#7a69cc' }
const CANDY = ['#f08a6c', '#f5c04a', '#62bd90', '#4a8fe7', '#9685e3', '#f4a0b8']
const GROUND: Record<SiteKind, string> = { rocket: '#e6eaef', market: '#f5ead9', books: '#f7efda', stars: '#e6e3f3', garden: '#d3ebc9', park: '#deebf8' }
/** 건물 한 채의 땅 (폭, 깊이) */
export const SITE_SIZE = [5.5, 7] as const
/** 이름표를 띄울 높이 */
export const siteHeight = (kind: SiteKind, stage: number) => TOPS[kind][Math.min(stage, 6)]
const TOPS: Record<SiteKind, readonly number[]> = {
  rocket: [1.6, 2.6, 2.6, 5.6, 6.2, 6.2, 8.4],
  market: [1.6, 2.4, 2.7, 3.2, 5, 5, 8.6],
  books: [1.6, 1.8, 2.9, 3.6, 5.8, 7.4, 8.6],
  stars: [1.6, 2, 3, 4, 5.2, 5.2, 7.6],
  garden: [1.6, 1.2, 1.4, 2.6, 3.7, 5.6, 6.4],
  park: [1.6, 2.4, 3, 6.2, 6.4, 6.4, 8.6],
}

type Opt = { rx?: number; ry?: number; rz?: number; s?: number | number[]; mv?: Move }
/** 한 채를 짓는 연장: 아래 높이로 적는 상자와 기둥 */
class Site {
  readonly k: InstanceType<Models['Kit']>
  constructor(
    readonly K: Models,
    readonly s: SiteView,
    readonly c: string,
    readonly d: string,
  ) {
    this.k = new K.Kit()
  }
  get n() {
    return this.s.stage
  }
  get isLit() {
    return this.s.stage > 4
  }
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o?: Opt, r = 0.03) {
    this.k.m.add(this.K.geo.box(w, h, d, r), color, x, y + h / 2, z, o)
    return this
  }
  cyl(top: number, bottom: number, h: number, color: string, x: number, y: number, z: number, o?: Opt, n = 24) {
    this.k.m.add(this.K.geo.cyl(top, bottom, h, n), color, x, y + h / 2, z, o)
    return this
  }
  ball(size: number | number[], color: string, x: number, y: number, z: number, o?: Opt, into: BitsLike = this.k.m) {
    into.add(this.K.geo.sph(14, 10), color, x, y, z, { ...o, s: size })
    return this
  }
  dome(r: number, h: number, color: string, x: number, y: number, z: number, o?: Opt, arc = TAU) {
    this.k.m.add(new T.SphereGeometry(1, 28, 10, 0, arc, 0, HP), color, x, y, z, { ...o, s: [r, h, r] })
    return this
  }
  /** 두 점을 잇는 막대 */
  rod(a: readonly number[], b: readonly number[], r: number, color: string, mv?: Move, into: BitsLike = this.k.m) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize()))
    into.add(this.K.geo.cyl(r, r, Math.hypot(dx, dy, dz), 8), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rx: e.x, ry: e.y, rz: e.z, mv })
    return this
  }
  /** 창문. 5단계부터는 밤에 켜진다. side = 동쪽 벽 */
  win(w: number, h: number, x: number, y: number, z: number, side = false) {
    const o = side ? { ry: HP } : {}
    this.k.m.add(this.K.geo.box(w + 0.12, h + 0.12, 0.05, 0.02), WHITE, x, y + h / 2, z, o)
    const into = this.isLit ? this.k.l : this.k.m
    into.add(this.K.geo.box(w, h, 0.05, 0.01), this.isLit ? LIT : PANE, x + (side ? 0.02 : 0), y + h / 2, z + (side ? 0 : 0.02), o)
    return this
  }
  door(w: number, h: number, x: number, z: number, color: string) {
    return this.box(w + 0.14, h + 0.08, 0.05, WHITE, x, 0.08, z).box(w, h, 0.07, color, x, 0.08, z + 0.01).ball(0.035, '#f5cf6b', x + w * 0.32, 0.08 + h * 0.48, z + 0.06)
  }
  /** 줄무늬 차양: 벽(z)에서 앞으로 내려온다 */
  awning(w: number, x: number, y: number, z: number, color: string, depth = 0.8) {
    const n = Math.max(4, Math.round(w / 0.3))
    for (let i = 0; i < n; i++) this.box(w / n, 0.05, depth, i % 2 ? WHITE : color, x - w / 2 + ((i + 0.5) * w) / n, y, z + depth / 2 - 0.05, { rx: 0.42 }, 0.01)
    return this
  }
  parasol(x: number, z: number, color: string) {
    this.cyl(0.03, 0.03, 1.5, WHITE, x, 0.08, z, undefined, 8).cyl(0.34, 0.34, 0.06, WHITE, x, 0.62, z)
    for (let i = 0; i < 8; i++) this.k.m.add(new T.ConeGeometry(0.75, 0.34, 2, 1, true, (i / 8) * TAU, TAU / 8), i % 2 ? WHITE : color, x, 1.66, z)
    return this
  }
  flag(x: number, z: number, h: number, color: string) {
    this.cyl(0.025, 0.03, h, WHITE, x, 0.08, z, undefined, 8)
    this.box(0.62, 0.36, 0.025, color, x + 0.32, h - 0.32, z, { mv: { k: 'sway', a: 'y', v: 2, amp: 0.22, at: [x, h - 0.14, z] } }, 0.01)
    return this
  }
  tree(x: number, z: number, h: number, color: string) {
    return this.cyl(0.05, 0.08, h * 0.5, '#c39b76', x, 0.05, z, undefined, 8).ball(h * 0.3, color, x, h * 0.68, z).ball(h * 0.2, color, x + h * 0.18, h * 0.56, z + 0.05).ball(h * 0.2, color, x - h * 0.17, h * 0.6, z - 0.04)
  }
  flower(x: number, z: number, color: string, h = 0.3) {
    return this.cyl(0.018, 0.018, h, '#7cbf86', x, 0.05, z, undefined, 5).ball(0.085, color, x, 0.05 + h, z).ball(0.04, '#ffe08a', x, 0.05 + h + 0.05, z + 0.05)
  }
}

const KIND: Record<SiteKind, (b: Site) => void> = { rocket, market, books, stars, garden, park }

/** 건물 한 채. 6단계(마지막 장면)는 다 자란 건물에 움직임이 더해진다 */
export function buildSite(K: Models, s: SiteView): T.Group {
  const out = new T.Group()
  K.exact(() => {
    const b = new Site(K, s, SITE_HEX[s.color], DARK[s.color])
    b.k.m.add(K.geo.slab(SITE_SIZE[0], SITE_SIZE[1], 0.08, 0.4), GROUND[s.kind], 0, 0.04, 0)
    if (s.stage < 1) lot(b)
    else KIND[s.kind](b)
    if (s.stage > 0 && s.deco) decorate(b, s.deco)
    if (s.stage > 1 && s.topColor) keepsake(b, s.topColor)
    if (s.isRedo) redo(b)
    if (s.sign !== null) out.add(signOf(b, s.sign))
    out.add(b.k.group())
  })()
  return out
}

/** 첫 단계 전: 말뚝을 두른 빈터와 벽돌 */
function lot(b: Site) {
  const posts = [[-2.2, -2.9], [0, -2.9], [2.2, -2.9], [2.2, 0], [2.2, 2.4], [-2.2, 0], [-2.2, 2.4]] as const
  for (const [x, z] of posts) b.cyl(0.05, 0.05, 0.6, WHITE, x, 0.08, z, undefined, 8).ball(0.075, b.c, x, 0.7, z)
  for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6]]) b.rod([posts[p][0], 0.55, posts[p][1]], [posts[q][0], 0.55, posts[q][1]], 0.018, '#dfc9a6')
  for (let i = 0; i < 9; i++) b.box(0.42, 0.18, 0.22, i % 2 ? '#e8a183' : '#eeb094', -0.9 + (i % 3) * 0.44 + (i > 5 ? 0.1 : 0), 0.08 + Math.floor(i / 3) * 0.19, -0.6)
  b.box(1.1, 0.06, 0.7, WHITE, 1, 0.55, 0.4).box(0.7, 0.012, 0.46, b.c, 1, 0.612, 0.4)
  for (const x of [0.55, 1.45]) b.box(0.06, 0.48, 0.5, OAK, x, 0.08, 0.4)
}

function rocket(b: Site) {
  const { n, c, d } = b
  // 설계 창고
  b.box(2.3, 1.5, 1.7, WHITE, -1.4, 0.08, -2.3).box(2.55, 0.18, 1.95, c, -1.4, 1.58, -2.3).door(0.55, 1, -1.9, -1.44, d).win(0.7, 0.55, -0.85, 0.6, -1.45).win(0.8, 0.55, -0.25, 0.6, -2.3, true)
  if (n < 2) {
    b.box(1.5, 0.08, 1, OAK, 0.9, 0.62, 0.4, { rx: 0.12 }).box(1.2, 0.02, 0.76, c, 0.9, 0.71, 0.4, { rx: 0.12 })
    for (const x of [0.3, 1.5]) for (const z of [0, 0.8]) b.box(0.07, 0.6, 0.07, OAK, x, 0.05, z)
    b.rod([0.55, 0.78, 0.3], [1.2, 0.76, 0.3], 0.018, WHITE).rod([0.55, 0.75, 0.55], [1, 0.74, 0.55], 0.018, WHITE)
    b.cyl(0.17, 0.17, 0.75, WHITE, -1.5, 0.08, 1).k.m.add(new T.ConeGeometry(0.17, 0.34, 20), c, -1.5, 1, 1)
    return
  }
  const [X, Z] = [0.95, 0.5]
  // 발사대
  b.cyl(1.55, 1.7, 0.28, STEEL, X, 0.08, Z, undefined, 40).cyl(1.3, 1.3, 0.04, '#f5cf6b', X, 0.36, Z, undefined, 40).cyl(1.08, 1.08, 0.05, '#dfe4ea', X, 0.365, Z, undefined, 40)
  for (let i = 0; i < 12; i++) b.ball(0.06, '#ffd36b', X + Math.cos((i / 12) * TAU) * 1.43, 0.39, Z + Math.sin((i / 12) * TAU) * 1.43, undefined, b.k.l)
  if (n > 2) {
    // 조립 탑
    const [tx, tz] = [-0.95, 0.1]
    for (let i = 0; i < 5; i++) {
      const y = 0.08 + i
      const color = i % 2 ? WHITE : '#ec6b56'
      for (const u of [-0.26, 0.26]) for (const v of [-0.26, 0.26]) b.box(0.08, 1, 0.08, color, tx + u, y, tz + v)
      for (const v of [-0.26, 0.26]) b.rod([tx - 0.26, y, tz + v], [tx + 0.26, y + 1, tz + v], 0.025, color)
      for (const u of [-0.26, 0.26]) b.rod([tx + u, y, tz + 0.26], [tx + u, y + 1, tz - 0.26], 0.025, color)
      b.box(0.68, 0.06, 0.68, PALE, tx, y + 0.97, tz)
    }
    const swing: Move = { k: 'sway', a: 'y', v: 0.5, amp: n > 3 ? 0.05 : 0.22, at: [tx, 5.1, tz] }
    if (n < 6) b.box(1.9, 0.14, 0.14, '#ec6b56', tx + 0.75, 5.1, tz, { mv: swing })
    b.ball(0.09, '#ff7a66', tx, 5.4, tz, { mv: { k: 'blink', v: 0.6, on: 0.6, at: [0, 0, 0] } }, b.k.l)
    if (n < 4) {
      b.cyl(0.6, 0.6, 1.5, WHITE, X, 0.42, Z).cyl(0.61, 0.61, 0.14, c, X, 1.2, Z)
      b.rod([tx + 1.6, 5.1, tz], [tx + 1.6, 3.6, tz], 0.015, '#8a95a3', swing)
      b.k.m.add(new T.ConeGeometry(0.42, 0.7, 24), c, tx + 1.6, 3.25, tz, { mv: swing })
    }
  }
  if (n > 3) {
    const lift = n > 5 ? 2.5 : 0
    const y = 0.5 + lift
    const mv: Move | undefined = lift ? { k: 'slide', a: 'y', v: 1.1, amp: 0.4, at: [X, y, Z] } : undefined
    b.cyl(0.62, 0.55, 2.7, WHITE, X, y, Z, { mv }, 32).cyl(0.63, 0.63, 0.18, c, X, y + 2.3, Z, { mv }, 32).cyl(0.6, 0.59, 0.12, c, X, y + 0.5, Z, { mv }, 32)
    b.k.m.add(new T.LatheGeometry(Array.from({ length: 9 }, (_, i) => new T.Vector2(0.62 * Math.cos((i / 8) * HP) ** 0.8, (i / 8) * 1.35)), 28), c, X, y + 2.7, Z, { mv })
    b.cyl(0.28, 0.42, 0.24, '#8a95a3', X, y - 0.2, Z, { mv })
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.5
      b.k.m.add(finOf(), d, X + Math.cos(a) * 0.52, y - 0.15, Z + Math.sin(a) * 0.52, { ry: -a, mv })
    }
    const a = 0.6
    b.k.m.add(b.K.geo.tor(0.25, 0.06), c, X + Math.sin(a) * 0.6, y + 1.65, Z + Math.cos(a) * 0.6, { ry: a, mv })
    b.k.l.add(b.K.geo.cyl(0.23, 0.23, 0.06, 20), '#d5efff', X + Math.sin(a) * 0.59, y + 1.65, Z + Math.cos(a) * 0.59, { rx: HP, rz: -a, mv })
    if (lift) {
      for (const [r, h, color] of [[0.42, 1.7, '#ff9d4a'], [0.24, 1.1, '#ffe27a']] as const) b.k.l.add(new T.ConeGeometry(r, h, 16), color, X, y - 0.3 - h / 2, Z, { rx: Math.PI, mv: { k: 'slide', a: 'y', v: 1.1, amp: 0.4, at: [X, y, Z] } })
      for (let i = 0; i < 14; i++) {
        const q = (i / 14) * TAU
        b.ball(0.34, WHITE, X, 0.5, Z, { mv: { k: 'shoot', at: [X, 0.45, Z], vel: [Math.cos(q) * 1.1, 0.25, Math.sin(q) * 1.1], life: 2.2, grow: 2.2, ph: (i * 0.37) % 1, fx: 1 } })
      }
    }
  }
  if (n > 4) {
    // 관제소: 창고 위에 유리 방, 도는 안테나
    b.box(1.8, 0.75, 1.3, '#dcecfb', -1.4, 1.76, -2.3).box(2, 0.12, 1.5, WHITE, -1.4, 2.5, -2.3)
    b.k.l.add(b.K.geo.box(1.84, 0.4, 1.34, 0.01), LIT, -1.4, 2.12, -2.3)
    const turn: Move = { k: 'spin', a: 'y', v: 0.5, at: [-1.7, 1.1, 2] }
    b.cyl(0.08, 0.16, 1, STEEL, -1.7, 0.08, 2).k.m.add(new T.SphereGeometry(0.66, 24, 8, 0, TAU, 0, 0.95), WHITE, -1.7, 1.5, 2.53, { rx: -2.2, mv: turn })
    b.rod([-1.7, 1.1, 2], [-1.7, 1.55, 2.6], 0.025, STEEL, turn).ball(0.08, '#ec6b56', -1.7, 1.57, 2.62, { mv: turn })
    b.flag(2.3, -2.9, 2.6, c)
  }
}
/** 로켓 날개 한 장 (밖이 +x) */
function finOf() {
  const g = new T.BufferGeometry()
  const face = [[0, 1.15], [0, 0.1], [0.62, -0.18], [0.62, 0.3]]
  const p: number[] = []
  for (const z of [-0.05, 0.05]) for (const [x, y] of face) p.push(x, y, z)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 3, 7, 0, 7, 4, 3, 2, 6, 3, 6, 7, 2, 1, 5, 2, 5, 6])
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

function market(b: Site) {
  const { n, c, d } = b
  const fruit = (x: number, y: number, z: number) => {
    for (let i = 0; i < 12; i++) b.ball(0.1, ['#ec6b56', '#f5c04a', '#7cc48c'][Math.floor((i % 6) / 2)], x - 0.62 + (i % 6) * 0.25, y, z + (i > 5 ? 0.22 : 0))
  }
  if (n === 1) {
    b.box(1.8, 0.45, 1, '#dfa873', 0, 0.45, 0.2).box(1.9, 0.07, 1.1, OAK, 0, 0.88, 0.2)
    for (const z of [-0.4, 0.8]) b.cyl(0.36, 0.36, 0.09, '#a97f5a', -0.4, 0.4, z, { rx: HP }).cyl(0.1, 0.1, 0.12, '#f5cf6b', -0.4, 0.38, z, { rx: HP })
    b.rod([0.9, 0.6, -0.1], [1.9, 0.75, -0.1], 0.035, OAK).rod([0.9, 0.6, 0.5], [1.9, 0.75, 0.5], 0.035, OAK).box(0.07, 0.5, 0.07, OAK, 0.8, 0.08, 0.2)
    fruit(0, 1, 0.1)
    b.parasol(0, -0.5, c)
    return
  }
  if (n === 2) {
    b.box(3.2, 0.8, 1.1, WHITE, 0, 0.08, -0.2).box(3.35, 0.08, 1.25, OAK, 0, 0.88, -0.2)
    for (const x of [-1.6, 1.6]) for (const z of [-0.9, 0.7]) b.cyl(0.04, 0.04, 2.1, WHITE, x, 0.08, z, undefined, 8)
    b.awning(3.7, 0, 2.1, -0.1, c, 1.1).box(3.7, 0.06, 0.9, WHITE, 0, 2.3, -0.5)
    fruit(-0.8, 1.02, -0.2)
    for (let i = 0; i < 5; i++) b.flower(0.4 + i * 0.26, -0.1, CANDY[i], 0.25).cyl(0.09, 0.07, 0.2, WHITE, 0.4 + i * 0.26, 0.94, 0.15).ball(0.13, CANDY[i], 0.4 + i * 0.26, 1.26, 0.15)
    b.box(0.7, 0.35, 0.5, OAK, -1.6, 0.08, 1.4).ball(0.14, '#f5c04a', -1.7, 0.5, 1.4).ball(0.14, '#f5c04a', -1.45, 0.5, 1.45)
    return
  }
  // 가게
  const h = n > 3 ? 3.4 : 1.9
  b.box(4.2, h, 2.7, '#fff6ea', -0.3, 0.08, -1.7).box(4.45, 0.2, 2.95, c, -0.3, h + 0.08, -1.7).box(4.24, 0.3, 2.74, d, -0.3, 0.08, -1.7)
  b.win(1.7, 0.95, -1.3, 0.5, -0.34).door(0.7, 1.35, 0.9, -0.34, d).win(1.5, 0.85, 1.81, 0.55, -1.7, true)
  b.awning(4, -0.3, 1.62, -0.34, c)
  if (n > 3) {
    for (const x of [-1.65, -0.3, 1.05]) b.win(0.75, 0.95, x, 2.15, -0.34).box(0.9, 0.16, 0.2, OAK, x, 2, -0.22).ball(0.1, '#f4a0b8', x - 0.22, 2.22, -0.2).ball(0.1, '#f5c04a', x, 2.22, -0.2).ball(0.1, '#f4a0b8', x + 0.22, 2.22, -0.2)
    b.win(1.3, 0.95, 1.81, 2.15, -1.7, true)
    // 옥상 간판
    b.box(2.7, 0.9, 0.14, '#ffd76a', -0.3, h + 0.34, -0.7).box(0.08, 0.3, 0.08, STEEL, -1.4, h + 0.2, -0.7).box(0.08, 0.3, 0.08, STEEL, 0.8, h + 0.2, -0.7)
    for (let i = 0; i < 3; i++) b.k.l.add(b.K.geo.sph(14, 10), '#ff8a70', -1.1 + i * 0.8, h + 0.8, -0.6, { s: [0.24, 0.24, 0.08] })
    b.parasol(-1.6, 1.5, '#62bd90')
    if (n < 5) b.parasol(0.9, 1.7, '#f5c04a')
  } else fruit(-1.3, 0.62, 0.25), b.box(1.6, 0.45, 0.6, OAK, -1.3, 0.08, 0.35)
  if (n > 4) {
    b.cyl(1.05, 1.15, 0.36, WHITE, 1.2, 0.08, 1.75, undefined, 36).cyl(0.9, 0.9, 0.05, '#8cc9f6', 1.2, 0.42, 1.75, undefined, 36).cyl(0.13, 0.2, 0.75, WHITE, 1.2, 0.42, 1.75).cyl(0.42, 0.2, 0.12, WHITE, 1.2, 1.1, 1.75)
    for (let i = 0; i < 10; i++) {
      const q = (i / 10) * TAU
      b.ball(0.055, '#bfe2fb', 1.2, 1.25, 1.75, { mv: { k: 'shoot', at: [1.2, 1.25, 1.75], vel: [Math.cos(q) * 0.7, 1.5, Math.sin(q) * 0.7], g: 4.2, life: 1, ph: (i * 0.31) % 1, fx: 1 } })
    }
    for (const x of [-2.55, 2.55]) b.cyl(0.04, 0.05, 2.5, WHITE, x, 0.08, 3.05, undefined, 8)
    for (let i = 0; i < 13; i++) {
      const u = i / 6 - 1
      b.ball(0.085, ['#ffd36b', '#ff9d80', '#9fd3ff'][i % 3], u * 2.5, 2.2 + u * u * 0.32, 3.05, undefined, b.k.l)
    }
  }
  if (n > 5) {
    const at: [number, number, number] = [-1.2, 6.6, -2]
    const mv = (dy: number): Move => ({ k: 'slide', a: 'y', v: 0.7, amp: 0.45, at: [at[0], at[1] + dy, at[2]] })
    for (let i = 0; i < 10; i++) b.k.m.add(new T.SphereGeometry(1, 4, 14, (i / 10) * TAU, TAU / 10), i % 2 ? '#ffe08a' : c, at[0], at[1], at[2], { s: [1.15, 1.3, 1.15], mv: mv(0) })
    b.box(0.6, 0.42, 0.6, '#c99867', at[0], at[1] - 2.2, at[2], { mv: mv(-2) })
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) b.rod([at[0] + x, at[1] - 1.8, at[2] + z], [at[0] + x * 2.4, at[1] - 0.95, at[2] + z * 2.4], 0.012, '#a98a68', mv(-1.4))
  }
}

const BOOKS = ['#ec7464', '#4a8fe7', '#62bd90', '#f5c04a', '#9685e3', '#f08a6c']
function books(b: Site) {
  const { n, c, d } = b
  /** 눕힌 책 한 권: 표지 두 장, 종이, 책등(왼쪽) */
  const book = (x: number, y: number, z: number, w: number, deep: number, h: number, color: string, ry = 0) => {
    const [cos, sin] = [Math.cos(ry), Math.sin(ry)]
    const put = (bw: number, bh: number, bd: number, col: string, u: number, up: number) => b.box(bw, bh, bd, col, x + u * cos, y + up, z - u * sin, { ry }, 0.04)
    put(w, 0.1, deep, color, 0, 0)
    put(w, 0.1, deep, color, 0, h - 0.1)
    put(w - 0.16, h - 0.2, deep - 0.18, '#fffaf0', 0.02, 0.1)
    put(0.12, h, deep, color, -w / 2 + 0.06, 0)
    for (const q of [0.33, 0.66]) put(w - 0.15, 0.012, deep - 0.165, '#eadfc6', 0.02, h * q)
  }
  /** 지붕처럼 엎은 펼친 책 */
  const open = (y: number, w: number, deep: number, z: number, x = 0) => {
    for (const s of [-1, 1]) {
      b.box(w, 0.09, deep, c, x + s * w * 0.46, y, z, { rz: -s * 0.42 }, 0.02).box(w - 0.12, 0.12, deep - 0.14, '#fffaf0', x + s * w * 0.45, y + 0.09, z, { rz: -s * 0.42 }, 0.02)
      for (let i = 0; i < 4; i++) b.box(w * 0.62, 0.02, 0.05, '#d9c9a6', x + s * w * 0.47, y + 0.21, z - deep * 0.3 + i * deep * 0.2, { rz: -s * 0.42 }, 0.005)
    }
  }
  if (n === 1) {
    book(0, 0.08, 0, 2.6, 1.9, 0.44, BOOKS[0], 0.1)
    book(0.1, 0.52, 0, 2.3, 1.7, 0.4, BOOKS[1], -0.14)
    book(-0.05, 0.92, 0, 2, 1.5, 0.4, BOOKS[3], 0.2)
    b.rod([-0.3, 1.38, 0.2], [0.5, 1.38, -0.1], 0.03, '#62bd90')
    return
  }
  if (n === 2) {
    b.box(3, 1.6, 2.4, '#fff6e6', 0, 0.08, -1).door(0.65, 1.2, 0.5, 0.22, d).win(0.9, 0.7, -0.75, 0.6, 0.21).win(1.1, 0.7, 1.51, 0.6, -1, true)
    open(1.95, 1.95, 3, -1)
    b.box(1.2, 0.4, 0.5, OAK, -1.4, 0.08, 1.5)
    for (let i = 0; i < 6; i++) b.box(0.13, 0.34, 0.3, BOOKS[i], -1.85 + i * 0.17, 0.46, 1.5)
    return
  }
  const m = n > 3 ? 6 : 3
  const off = [0, 0.16, -0.12, 0.14, -0.06, 0.1]
  for (let i = 0; i < m; i++) {
    const [w, deep, y] = [4 - i * 0.22, 3.4 - i * 0.18, 0.08 + i * 0.86]
    book(off[i], y, -1, w, deep, 0.86, BOOKS[i], off[i] * 0.4)
    if (i) b.win(0.5, 0.36, off[i] - 0.6, y + 0.24, -1 + deep / 2 - 0.02).win(0.5, 0.36, off[i] + 0.7, y + 0.24, -1 + deep / 2 - 0.02)
  }
  b.door(0.75, 1.15, 0.2, 0.76, '#a9714f')
  if (n < 4) b.box(1.5, 0.05, 0.5, d, 0.2, 1.35, 0.95, { rx: 0.3 })
  if (n > 3) {
    b.box(1.3, 0.1, 0.45, OAK, -1.6, 0.42, 2).box(0.08, 0.34, 0.4, OAK, -2.1, 0.08, 2).box(0.08, 0.34, 0.4, OAK, -1.1, 0.08, 2)
    b.tree(1.9, 1.9, 1.9, '#f3bd6c')
  }
  if (n > 4) {
    open(5.55, 1.75, 2.9, -1, 0.1)
    b.box(0.3, 1.3, 0.04, '#ec7464', 0.1, 4.6, 0.36)
    b.k.l.add(b.K.geo.sph(12, 10), LIT, 0.95, 1.5, 0.95, { s: 0.12 })
  }
  if (n > 5)
    for (let i = 0; i < 6; i++) {
      const mv: Move = { k: 'ride', at: [0.1 + Math.cos(i * 1.05) * 2.2, 7 + (i % 3) * 0.45, -1 + Math.sin(i * 1.05) * 1.7], rx: 2.2, rz: 1.7, v: 0.55, ph: i * 1.05, dy: 0.25, isTurning: true, flap: 7 }
      b.box(0.36, 0.025, 0.85, WHITE, 0.1 + Math.cos(i * 1.05) * 2.2, 7 + (i % 3) * 0.45, -1 + Math.sin(i * 1.05) * 1.7, { mv }, 0.01)
    }
}

function stars(b: Site) {
  const { n, c, d } = b
  /** 망원경: 통, 노란 테, 받침 */
  const scope = (x: number, y: number, z: number, k: number) => {
    const dir = [-0.62, 0.6, 0.5]
    const end = (t: number) => [x + dir[0] * t * k, y + dir[1] * t * k, z + dir[2] * t * k]
    b.rod(end(-0.6), end(0.7), 0.17 * k, '#5a5490').rod(end(0.6), end(1.15), 0.23 * k, '#5a5490').rod(end(1.1), end(1.24), 0.27 * k, '#ffd36b').rod(end(-0.85), end(-0.55), 0.09 * k, '#ffd36b')
  }
  if (n === 1) {
    for (const q of [0, 1, 2]) b.rod([0, 1.2, 0], [Math.cos(q * 2.1 + 0.5) * 0.75, 0.08, Math.sin(q * 2.1 + 0.5) * 0.75], 0.045, OAK)
    scope(0, 1.35, 0, 1)
    b.box(0.9, 0.06, 0.6, WHITE, -1.4, 0.5, 0.8).box(0.6, 0.42, 0.4, OAK, -1.4, 0.08, 0.8).box(0.6, 0.015, 0.4, '#5a5490', -1.4, 0.56, 0.8)
    return
  }
  if (n === 2) {
    b.box(3, 1.6, 2.4, WHITE, 0, 0.08, -0.8).box(3.25, 0.18, 2.65, c, 0, 1.68, -0.8).door(0.65, 1.15, 0.6, 0.42, d).win(0.9, 0.65, -0.7, 0.62, 0.41).win(1, 0.65, 1.51, 0.62, -0.8, true)
    b.cyl(0.35, 0.45, 0.3, PALE, -0.3, 1.86, -0.8)
    scope(-0.3, 2.35, -0.8, 0.9)
    return
  }
  const [R, H, Z] = [n > 3 ? 1.95 : 1.7, n > 3 ? 2.7 : 2, -0.9]
  b.cyl(R, R + 0.05, H, WHITE, 0, 0.08, Z, undefined, 48).cyl(R + 0.1, R + 0.1, 0.16, c, 0, H - 0.2, Z, undefined, 48).cyl(R + 0.12, R + 0.2, 0.2, d, 0, 0.08, Z, undefined, 48)
  for (const a of [-0.75, 0.75, 1.6]) {
    const [x, z] = [Math.sin(a) * (R + 0.02), Z + Math.cos(a) * (R + 0.02)]
    const into = b.isLit ? b.k.l : b.k.m
    b.k.m.add(b.K.geo.cap(0.3, 0.5), WHITE, x, 1.3, z, { ry: a, s: [1, 1, 0.3] })
    into.add(b.K.geo.cap(0.22, 0.48), b.isLit ? LIT : PANE, x + Math.sin(a) * 0.04, 1.3, z + Math.cos(a) * 0.04, { ry: a, s: [1, 1, 0.3] })
  }
  b.box(0.95, 1.5, 0.3, WHITE, 0, 0.08, Z + R).door(0.62, 1.2, 0, Z + R + 0.16, d)
  if (n < 4) b.dome(R + 0.08, R * 0.95, c, 0, H + 0.02, Z)
  else {
    // 열리는 지붕: 앞쪽 조각이 비어 망원경이 나온다
    const turn: Move = { k: 'sway', a: 'y', v: 0.25, amp: 0.35, at: [0, H, Z] }
    b.dome(R + 0.08, R * 0.95, c, 0, H + 0.02, Z, { ry: 1.32, mv: turn }, TAU - 0.95)
    b.k.m.add(new T.SphereGeometry(1, 20, 10, 0, TAU, 0, HP), '#3f3a6b', 0, H + 0.02, Z, { s: [R - 0.06, R * 0.86, R - 0.06], mv: turn })
    b.k.m.mv = turn
    scope(-0.5, H + 0.85, Z + 0.45, 1.6)
    b.k.m.mv = null
  }
  if (n > 4) {
    b.cyl(0.8, 0.85, 1.3, WHITE, -1.75, 0.08, 1.1, undefined, 32).dome(0.86, 0.8, '#b7abf0', -1.75, 1.38, 1.1)
    const sky = [[-0.4, 2.4], [0.4, 1.7], [1.2, 2.3], [1.9, 1.6], [2.3, 0.7]]
    sky.forEach(([x, z], i) => {
      if (i) b.rod([sky[i - 1][0], 0.1, sky[i - 1][1]], [x, 0.1, z], 0.025, c)
      b.k.l.add(b.K.geo.sph(10, 8), LIT, x, 0.14, z, { s: [0.13, 0.08, 0.13] })
    })
  }
  if (n > 5) {
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-0.62, 0.6, 0.5).normalize()))
    b.k.g.add(new T.CylinderGeometry(1.3, 0.3, 4.5, 24, 1, true), '#ffe9a0', -3.6, H + 3.85, Z + 2.95, { rx: e.x, ry: e.y, rz: e.z })
    for (let i = 0; i < 9; i++) b.k.l.add(new T.OctahedronGeometry(0.13 + (i % 3) * 0.05, 0), '#ffe08a', -2 + ((i * 1.7) % 4.6), 6 + ((i * 0.83) % 1.7), -2.4 + ((i * 1.1) % 3), { mv: { k: 'blink', v: 0.4 + (i % 3) * 0.13, on: 0.72, ph: i * 0.21, at: [0, 0, 0] } })
  }
}

function garden(b: Site) {
  const { n, c } = b
  const bed = (x: number, z: number, w: number, color: string) => {
    b.box(w, 0.2, 0.75, '#c79d76', x, 0.06, z)
    for (let i = 0; i < Math.round(w / 0.45); i++) {
      const u = x - w / 2 + 0.25 + i * 0.45
      b.cyl(0.02, 0.02, 0.2, '#62b377', u, 0.24, z, undefined, 5).ball([0.14, 0.09, 0.14], '#83cd8f', u, 0.44, z).ball(0.06, color, u + 0.06, 0.5, z + 0.07)
    }
  }
  if (n === 1) {
    for (let i = 0; i < 3; i++) bed(0, -1.4 + i * 1.3, 3.6, ['#ec7464', '#f5c04a', WHITE][i])
    b.cyl(0.13, 0.15, 0.3, c, 2.1, 0.08, 1.9).rod([2.1, 0.3, 1.9], [2.42, 0.42, 1.9], 0.03, c)
    return
  }
  // 흰 울타리
  for (let i = 0; i < 12; i++) b.box(0.13, 0.55, 0.05, WHITE, -2.48 + i * 0.45, 0.06, -3.3)
  b.box(5.1, 0.06, 0.05, WHITE, 0, 0.3, -3.32)
  for (let i = 0; i < 14; i++) b.flower(-2.3 + (i % 7) * 0.4 + (i > 6 ? 0.2 : 0), 2.4 + (i > 6 ? 0.45 : 0), CANDY[i % 6])
  const pond = (x: number, z: number, r: number) => {
    b.cyl(r + 0.14, r + 0.2, 0.12, WHITE, x, 0.05, z, undefined, 36).cyl(r, r, 0.05, '#8cc9f6', x, 0.14, z, undefined, 36)
    b.cyl(0.18, 0.18, 0.02, '#83cd8f', x - 0.3, 0.19, z + 0.2).ball(0.07, '#f4a0b8', x - 0.3, 0.24, z + 0.2)
    b.k.m.add(b.K.geo.cyl(0.4, 0.4, 0.012, 24), '#dff0fd', x, 0.2, z, { mv: { k: 'ring', life: 3, at: [x + 0.15, 0.2, z - 0.1] } })
  }
  if (n === 2) {
    pond(-0.9, -0.6, 1.2)
    bed(1.5, -1.8, 1.6, '#f5c04a')
    bed(1.5, -0.6, 1.6, '#ec7464')
    b.tree(1.9, 1, 1.8, '#83cd8f')
    return
  }
  // 온실
  const big = n > 3
  const [w, deep, h, x, z] = [big ? 3.2 : 2.6, big ? 2.7 : 2.2, big ? 1.8 : 1.4, n > 4 ? 0.95 : 0, -1.3]
  b.box(w + 0.1, 0.3, deep + 0.1, WHITE, x, 0.06, z)
  b.k.g.add(b.K.geo.box(w, h, deep, 0.01), WHITE, x, 0.36 + h / 2, z)
  const bars = Math.round(w / 0.65)
  for (let i = 0; i <= bars; i++) for (const s of [-1, 1]) b.box(0.06, h, 0.06, WHITE, x - w / 2 + (i * w) / bars, 0.36, z + (s * deep) / 2)
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) b.box(0.06, h, 0.06, WHITE, x + (s * w) / 2, 0.36, z - deep / 2 + (i * deep) / 4)
  b.box(w + 0.12, 0.09, deep + 0.12, WHITE, x, 0.36 + h, z)
  for (let i = 0; i < 6; i++) b.ball(0.28, ['#83cd8f', '#f4a0b8', '#62b377'][i % 3], x - w / 2 + 0.45 + (i % 3) * ((w - 0.9) / 2), 0.62, z + (i > 2 ? 0.6 : -0.4))
  const y = 0.45 + h
  if (big) {
    // 둥근 유리 지붕
    b.k.g.add(new T.SphereGeometry(1, 28, 10, 0, TAU, 0, HP), WHITE, x, y, z, { s: [1.28, 1.2, 1.28] })
    for (let i = 0; i < 4; i++) b.k.m.add(new T.TorusGeometry(1.29, 0.035, 5, 20, Math.PI), WHITE, x, y, z, { ry: (i / 4) * Math.PI, s: [1, 0.94, 1] })
    b.cyl(1.36, 1.36, 0.1, WHITE, x, y - 0.02, z, undefined, 36).ball(0.13, '#ffd36b', x, y + 1.28, z)
    if (b.isLit) b.k.l.add(b.K.geo.sph(12, 10), LIT, x, y + 0.2, z, { s: 0.3 })
    b.ball(0.5, '#62b377', x, 1.6, z).ball(0.4, '#83cd8f', x + 0.3, 2, z)
  } else {
    for (const s of [-1, 1]) {
      b.k.g.add(b.K.geo.box(w, 0.04, deep * 0.62, 0.01), WHITE, x, y + 0.34, z + s * deep * 0.27, { rx: s * 0.56 })
      for (let i = 0; i <= bars; i++) b.rod([x - w / 2 + (i * w) / bars, y, z + (s * deep) / 2], [x - w / 2 + (i * w) / bars, y + 0.7, z], 0.035, WHITE)
    }
    b.box(w + 0.1, 0.08, 0.08, WHITE, x, y + 0.68, z)
  }
  b.box(0.75, 1.15, 0.08, WHITE, x, 0.3, z + deep / 2 + 0.03).box(0.6, 1, 0.1, c, x, 0.34, z + deep / 2 + 0.03)
  if (n < 5) pond(-1.4, 1.25, 0.75)
  if (n > 4) {
    // 나무 위 집
    const [tx, tz] = [-1.65, 0.2]
    b.cyl(0.24, 0.38, 3, '#b98d68', tx, 0.05, tz, undefined, 14)
    for (const [u, v, q, r, col] of [[-0.55, 4.3, -0.2, 0.85, '#62b377'], [0.65, 4.35, -0.1, 0.8, '#74c283'], [0, 4.9, -0.1, 0.92, '#83cd8f'], [0, 4.1, -0.7, 0.8, '#62b377']] as const) b.ball(r, col, tx + u, v, tz + q)
    b.box(1.7, 0.12, 1.6, OAK, tx, 2, tz + 0.35).box(1.2, 1, 1, '#ecc697', tx, 2.12, tz + 0.35).win(0.4, 0.42, tx - 0.25, 2.5, tz + 0.86).box(0.34, 0.72, 0.05, '#a9714f', tx + 0.3, 2.12, tz + 0.86)
    for (const s of [-1, 1]) b.box(0.95, 0.09, 1.35, '#ec7464', tx + s * 0.38, 3.28, tz + 0.35, { rz: -s * 0.55 })
    for (const u of [0.2, 0.55]) b.box(0.06, 2, 0.06, '#a9714f', tx + u, 0.05, tz + 1.22)
    for (let i = 0; i < 6; i++) b.box(0.35, 0.05, 0.05, '#a9714f', tx + 0.375, 0.3 + i * 0.3, tz + 1.22)
    if (n > 5) for (let i = 0; i < 9; i++) b.ball(0.13, '#ec6b56', tx + Math.cos(i * 2.2) * 1.05, 4.1 + ((i * 0.37) % 1.2), tz + 0.45 + Math.sin(i * 1.3) * 0.35)
  }
  if (n > 5)
    for (let i = 0; i < 7; i++) {
      const at: [number, number, number] = [-0.6 + Math.cos(i * 0.9) * 1.7, 2.6 + (i % 4) * 0.75, 0.6 + Math.sin(i * 0.9) * 1.5]
      b.k.m.add(new T.SphereGeometry(1, 10, 6), CANDY[i % 6], ...at, { s: [0.13, 0.02, 0.34], mv: { k: 'ride', at, rx: 1.7, rz: 1.5, v: 0.6 + (i % 3) * 0.15, ph: i * 0.9, dy: 0.35, isTurning: true, flap: 9 } })
    }
}

function park(b: Site) {
  const { n, c, d } = b
  // 매표소
  const [bx, bz] = n > 1 ? [-1.95, 2] : [0, 0]
  b.box(1.15, 1.35, 1, WHITE, bx, 0.08, bz).box(0.75, 0.5, 0.06, b.isLit ? LIT : PANE, bx, 0.75, bz + 0.5).box(0.95, 0.07, 0.3, OAK, bx, 0.68, bz + 0.6)
  for (let i = 0; i < 8; i++) b.k.m.add(new T.ConeGeometry(0.95, 0.6, 2, 1, true, (i / 8) * TAU, TAU / 8), i % 2 ? WHITE : c, bx, 1.73, bz)
  b.ball(0.09, '#ffd36b', bx, 2.08, bz)
  if (n < 2) {
    b.flag(-1.9, -1.4, 2.2, '#ec7464').flag(1.6, -1.6, 2.2, c)
    for (const x of [-1.3, 1.3]) b.cyl(0.05, 0.05, 0.75, '#f5cf6b', x, 0.08, 1.5).cyl(0.05, 0.05, 0.75, '#f5cf6b', x, 0.08, 2.7).rod([x, 0.72, 1.5], [x, 0.72, 2.7], 0.035, '#ec7464')
    return
  }
  // 회전목마
  const [mx, mz, r] = n > 2 ? [1.25, 1.7, 1.15] : [0.7, -0.6, 1.6]
  const turn: Move = { k: 'spin', a: 'y', v: 0.6, at: [mx, 0, mz] }
  b.cyl(r, r + 0.06, 0.18, WHITE, mx, 0.08, mz, undefined, 40).cyl(r * 0.2, r * 0.2, 1.4, '#ffe6b0', mx, 0.26, mz)
  for (let i = 0; i < 12; i++) b.k.m.add(new T.ConeGeometry(r + 0.05, r * 0.55, 2, 1, true, (i / 12) * TAU, TAU / 12), i % 2 ? WHITE : d, mx, 1.76 + r * 0.275, mz, { mv: turn })
  b.cyl(r + 0.06, r + 0.06, 0.14, '#ffe08a', mx, 1.62, mz, { mv: turn }, 40).ball(0.1, '#ec6b56', mx, 1.8 + r * 0.55, mz)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    const [x, z] = [mx + Math.cos(a) * r * 0.68, mz + Math.sin(a) * r * 0.68]
    const o = { ry: -a - HP, mv: turn }
    b.cyl(0.018, 0.018, 1.4, '#f0cf7a', x, 0.24, z, { mv: turn }, 6)
    b.k.m.add(b.K.geo.cap(0.1, 0.24), WHITE, x, 0.72 + (i % 2) * 0.16, z, { ...o, rz: HP }).add(b.K.geo.box(0.16, 0.06, 0.22, 0.02), CANDY[i], x, 0.84 + (i % 2) * 0.16, z, o)
    b.ball(0.085, WHITE, x - Math.sin(a) * 0.24, 0.92 + (i % 2) * 0.16, z + Math.cos(a) * 0.24, { mv: turn })
  }
  if (n > 2) {
    // 관람차
    const [Y, R, V, Z, N] = [3.35, 2.35, n > 5 ? 0.7 : 0.22, -1.75, 8]
    const isDone = n > 3
    const rim = isDone ? c : STEEL
    b.box(3.4, 0.2, 1.7, WHITE, 0, 0.08, Z)
    for (const s of [-1, 1]) for (const q of [-1, 1]) b.rod([q * 1.15, 0.2, Z + s * 0.5], [0, Y, Z + s * 0.4], 0.085, isDone ? WHITE : STEEL)
    const spin: Move | undefined = isDone ? { k: 'spin', a: 'z', v: V, at: [0, Y, Z] } : undefined
    for (const s of [-1, 1]) {
      b.k.m.add(new T.TorusGeometry(R, 0.06, 6, 40), rim, 0, Y, Z + s * 0.26, { mv: spin })
      for (let i = 0; i < N / 2; i++) b.box(R * 2, 0.05, 0.04, isDone ? WHITE : STEEL, 0, Y - 0.025, Z + s * 0.26, { rz: (i / N) * TAU, mv: spin }, 0.01)
    }
    b.k.m.add(b.K.geo.cyl(0.24, 0.24, 1, 20), '#f5c04a', 0, Y, Z, { rx: HP })
    if (isDone)
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU
        const [x, y] = [Math.cos(a) * R, Y + Math.sin(a) * R]
        const ride = (dy: number): Move => ({ k: 'ride', at: [x, y + dy, Z], ph: a, rx: R, rz: 0, dy: R, v: V })
        b.k.m.add(b.K.geo.cap(0.26, 0.14), CANDY[i % 6], x, y - 0.32, Z, { mv: ride(-0.32) }).add(b.K.geo.cyl(0.275, 0.275, 0.17, 16), '#f2f8ff', x, y - 0.28, Z, { mv: ride(-0.28) })
        if (n > 4) b.k.l.add(b.K.geo.sph(8, 6), LIT, Math.cos(a + 0.39) * R, Y + Math.sin(a + 0.39) * R, Z + 0.34, { s: 0.09, mv: spin })
      }
    else b.box(0.6, 0.5, 0.6, OAK, -1.9, 0.08, 0.2).box(1.4, 0.1, 0.1, '#ec7464', -1.7, 0.6, -0.3, { ry: 0.4 })
  }
  if (n > 4) {
    // 꼬마 기차: 땅 둘레를 돈다
    const [rx, rz] = [2.3, 2.95]
    b.k.m.add(new T.TorusGeometry(1, 0.012, 4, 64), '#aab6c4', 0, 0.1, 0, { rx: HP, s: [rx + 0.12, rz + 0.12, 1] }).add(new T.TorusGeometry(1, 0.014, 4, 64), '#aab6c4', 0, 0.1, 0, { rx: HP, s: [rx - 0.12, rz - 0.12, 1] })
    for (let i = 0; i < 4; i++) {
      const ph = -i * 0.27
      const at = (y: number): [number, number, number] => [Math.cos(ph) * rx, y, Math.sin(ph) * rz]
      const mv = (y: number): Move => ({ k: 'ride', at: at(y), rx, rz, v: 0.4, ph, isTurning: true })
      const color = i ? CANDY[i + 1] : '#ec6b56'
      b.k.m.add(b.K.geo.box(0.62, 0.3, 0.4, 0.06), color, ...at(0.36), { mv: mv(0.36) })
      if (i) b.ball(0.13, ['#f3cfb3', '#eec3a0', '#e8b991'][i % 3], ...at(0.62), { mv: mv(0.62) })
      else b.k.m.add(b.K.geo.box(0.3, 0.34, 0.4, 0.04), '#ffe08a', ...at(0.64), { mv: mv(0.64) })
    }
  }
  if (n > 5)
    for (const [i, [x, y, z]] of ([[-1.7, 7.2, -1], [1.5, 8, -2], [0.6, 6.6, 0.4]] as const).entries())
      for (let q = 0; q < 14; q++) {
        const a = (q / 14) * TAU
        const up = Math.sin(a) * 1.15
        b.ball(0.085, ['#ff8a70', '#ffd36b', '#8fc4ff'][i], x, y, z, { mv: { k: 'shoot', at: [x, y, z], vel: [Math.cos(a) * 1.15, up, (q % 2 ? 0.4 : -0.4)], g: 0.5, life: 1.5, ph: i * 0.33, fx: 1 } }, b.k.l)
      }
}

function decorate(b: Site, deco: SiteDeco) {
  const z = 3.1
  if (deco === 'flowers') for (let i = 0; i < 8; i++) b.flower(1 + (i % 4) * 0.38, z - (i > 3 ? 0.3 : 0), CANDY[(i * 2) % 6])
  if (deco === 'bench') b.box(1.3, 0.08, 0.42, OAK, 1.6, 0.46, z).box(1.3, 0.34, 0.07, OAK, 1.6, 0.56, z - 0.2).box(0.07, 0.4, 0.38, WHITE, 1.1, 0.06, z).box(0.07, 0.4, 0.38, WHITE, 2.1, 0.06, z)
  if (deco === 'flags') b.flag(0.8, z, 1.9, CANDY[0]).flag(1.6, z, 1.9, CANDY[1]).flag(2.35, z, 1.9, CANDY[3])
  if (deco === 'lamps')
    for (const x of [0.9, 1.6, 2.3]) {
      b.cyl(0.03, 0.04, 0.95, WHITE, x, 0.06, z, undefined, 8)
      b.k.l.add(b.K.geo.sph(12, 10), LIT, x, 1.1, z, { s: 0.14 })
    }
}
/** 가장 많이 일한 직원이 두고 간 가방과 머그 */
function keepsake(b: Site, color: string) {
  const [x, z] = [-0.75, 3.05]
  b.box(0.5, 0.36, 0.4, OAK, x, 0.06, z).box(0.3, 0.34, 0.2, color, x - 0.06, 0.42, z, undefined, 0.08).box(0.2, 0.14, 0.06, WHITE, x - 0.06, 0.48, z + 0.11, undefined, 0.02).cyl(0.06, 0.055, 0.13, WHITE, x + 0.16, 0.42, z + 0.08)
}
/** 다시 요청: 앞쪽에 비계와 천을 두른다. 건물은 그대로 보인다 */
function redo(b: Site) {
  const h = 1.5
  for (const x of [-2.6, 0, 2.6]) b.cyl(0.04, 0.04, h + 0.3, STEEL, x, 0.05, 2.75, undefined, 8)
  for (const z of [-3.1, -0.2]) b.cyl(0.04, 0.04, h + 0.3, STEEL, 2.65, 0.05, z, undefined, 8)
  for (const x of [-1.3, 1.3]) b.box(2.5, h - 0.5, 0.03, x < 0 ? '#cfe0f7' : '#e4eefb', x, 0.45, 2.78, { mv: { k: 'sway', a: 'x', v: 1.2, amp: 0.05, ph: x, at: [x, h - 0.05, 2.78] } })
  for (const z of [-1.65, 1.25]) b.box(0.03, h - 0.5, 2.7, z < 0 ? '#cfe0f7' : '#e4eefb', 2.68, 0.45, z, { mv: { k: 'sway', a: 'z', v: 1.1, amp: 0.05, ph: z, at: [2.68, h - 0.05, z] } })
  for (const x of [-2.2, 2.2]) b.k.m.add(new T.ConeGeometry(0.14, 0.4, 12), '#f3a27c', x, 0.26, 3.2)
}
/** 길가 간판 */
function signOf(b: Site, text: string): T.Object3D {
  const g = new T.Group()
  const [x, z] = [-1.95, 3.15]
  b.box(1.36, 0.5, 0.09, b.d, x, 0.42, z, undefined, 0.04).cyl(0.035, 0.035, 0.45, WHITE, x - 0.45, 0.04, z, undefined, 8).cyl(0.035, 0.035, 0.45, WHITE, x + 0.45, 0.04, z, undefined, 8)
  const o = b.K.board(null, 1.24, 0.38, (c, W, H) => {
    c.fillStyle = WHITE
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#1f2937'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const chars = [...text]
    const label = chars.length > 9 ? `${chars.slice(0, 8).join('')}…` : text
    c.font = `700 ${H * 0.46}px Pretendard, system-ui, sans-serif`
    c.fillText(label, W / 2, H * 0.54, W * 0.92)
  })
  o.position.set(x, 0.67, z + 0.05)
  g.add(o)
  return g
}
