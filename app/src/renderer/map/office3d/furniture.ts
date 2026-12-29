// 3D 사무실의 가구 — 방 종류마다 저절로 놓고, 직원이 앉거나 설 자리와 눌러서 기능을 여는 물건을 함께 돌려준다
import * as T from 'three'
import type { View } from '@/store'
import { freeObject } from './batch'
import { make } from './building'
import type { Models } from './models'
import type { Point, Solid } from './nav3d'
import { islandCount, type Floor3d, type Plan3d, type Room3d } from './plan3d'

const HP = Math.PI / 2
const PLAIN = '#8fa3bf'

/** 앉거나 서는 자리. exit = 걸어와서 앉기 직전에 서는 곳 */
export interface Seat {
  kind: 'desk' | 'meet' | 'boss' | 'sofa' | 'bean' | 'cafe' | 'stand'
  x: number
  z: number
  ry: number
  /** 앉는 높이. 없으면 선다 */
  sitY?: number
  exit: Point
}
/** 누르면 기능 창이 열리는 물건 */
export interface Prop3d {
  view: View
  o: T.Object3D
  /** 이름표 높이 */
  y: number
}
/** 일하는 직원이 잠깐 들르는 곳 */
export interface Stop3d {
  act: 'coffee' | 'cooler' | 'printer' | 'shelf' | 'whiteboard'
  at: Point
  ry: number
}
export interface RoomSeats {
  desks: Seat[]
  others: Seat[]
}
export interface Furnished {
  group: T.Group
  solids: Solid[]
  seats: Map<string, RoomSeats>
  props: Prop3d[]
  stops: Stop3d[]
  /** 회의실 화면 덮개 — 회의가 없을 때만 보인다 */
  screenOff: T.Object3D | null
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
}

/** 물건 앞 d칸, 옆으로 side칸 */
export const inFrontOf = (o: { x: number; z: number; ry: number }, d: number, side = 0): Point => [o.x + Math.sin(o.ry) * d + Math.cos(o.ry) * side, o.z + Math.cos(o.ry) * d - Math.sin(o.ry) * side]

export function furnish(K: Models, plan: Plan3d, f: Floor3d, colorOf: (teamId: string) => string | undefined, counts: PropCounts): Furnished {
  const group = new T.Group()
  const solids: Solid[] = []
  const seats = new Map<string, RoomSeats>()
  const props: Prop3d[] = []
  const stops: Stop3d[] = []
  let screenOff: T.Object3D | null = null

  const put = <O extends T.Object3D>(o: O, x: number, z: number, ry = 0): O => {
    o.position.set(x, 0, z)
    o.rotation.y = ry
    group.add(o)
    return o
  }
  /** r = 걸어서 못 지나는 반지름 (0이면 밟고 지난다) */
  const thing = (name: string, x: number, z: number, ry = 0, r = 0.6, ...args: unknown[]) => {
    const o = put(make(K, name, ...args), x, z, ry)
    if (r) solids.push([x, z, r])
    return o
  }
  const chair = (x: number, z: number, ry: number, color?: string) => put(K.build.chair(color), x, z, ry)
  const seatAt = (kind: Seat['kind'], x: number, z: number, ry: number, sitY: number, step: number): Seat => ({ kind, x, z, ry, sitY, exit: inFrontOf({ x, z, ry }, step) })
  const sofa = (list: Seat[], x: number, z: number, ry: number, color?: string) => {
    thing('sofa', x, z, ry, 0.9, color)
    for (const s of [-0.4, 0.4]) {
      const [a, b] = inFrontOf({ x, z, ry }, 0.1, s)
      list.push({ ...seatAt('sofa', a, b, ry, 0.09, 0.7) })
    }
  }
  const bean = (list: Seat[], x: number, z: number, ry: number, color: string) => {
    thing('beanbag', x, z, ry, 0.45, color)
    list.push(seatAt('bean', x, z, ry, 0.02, 0.75))
  }
  const stop = (act: Stop3d['act'], x: number, z: number, ry: number, d: number) => stops.push({ act, at: inFrontOf({ x, z, ry }, d), ry: ry + Math.PI })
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
        sofa(others, x, z - 0.95, 0, '#5B93DC')
        thing('lowTable', x, z + 0.1, 0, 0.5)
        bean(others, x + 0.8, z + 1, -2.5, '#ffd23f')
        continue
      }
      solids.push([x - 0.6, z, 1], [x + 0.6, z, 1], [x, z, 1])
      for (const s of [-1, 1])
        for (const q of [-1, 1]) {
          const k = desks.length
          const at = { x: x + q * 0.6, z: z + s * 0.72, ry: s < 0 ? 0 : Math.PI }
          put(K.build.desk('#f7f3ea', k, 0, color, k >= r.staffIds.length), at.x, at.z, at.ry)
          // 통로 쪽(섬 바깥)으로 일어난다
          desks.push({ kind: 'desk', ...at, sitY: -0.03, exit: inFrontOf(at, -0.12, 0.78 * q * (s < 0 ? 1 : -1)) })
        }
    }
    thing('whiteboard', c - 1.3, b + 0.5, 0, 0.8)
    stop('whiteboard', c - 1.3, b + 0.5, 0, 0.95)
    thing('shelf', a + 1.2, b + 0.4, 0, 0.8, Math.abs(a) + 6)
    stop('shelf', a + 1.2, b + 0.4, 0, 0.8)
    if (w > 6) put(K.build.mural('plan'), (a + c) / 2, b)
    thing('printer', c - 0.7, d - 0.9, -HP, 0.5)
    stop('printer', c - 0.7, d - 0.9, -HP, 0.8)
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
    props.push({ view: 'meeting', o: thing('screen', x, b + 0.6, 0, 1), y: 1.9 })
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
    props.push({ view: 'chat', o: thing('lowTable', a + 2.1, b + 2.9, 0, 0.5), y: 0.9 })
    bean(others, a + 3.4, b + 3.4, -2, '#ffd23f')
    thing('vending', c - 0.55, b + 1, -HP, 0.6)
    if (c - a > 7) {
      thing('coffee', a + 6.6, d - 0.55, Math.PI, 1.6)
      stop('coffee', a + 6.6, d - 0.55, Math.PI, 0.95)
      others.push({ kind: 'stand', x: a + 6.1, z: d - 1.5, ry: 0, exit: [a + 6.1, d - 1.5] }, { kind: 'stand', x: a + 7.1, z: d - 1.5, ry: 0, exit: [a + 7.1, d - 1.5] })
    }
    thing('tree', c - 0.6, d - 0.8, 0, 0.4, 8)
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const archive = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    for (let i = 0; i < Math.floor((c - a - 0.6) / 1.9); i++) {
      const o = thing('shelf', a + 1.2 + i * 1.9, b + 0.45, 0, 0.9, i + 3)
      if (!i) props.push({ view: 'manuals', o, y: 1.8 })
    }
    stop('shelf', a + 1.2, b + 0.45, 0, 0.8)
    bean(others, a + 1.2, d - 2.2, 1.2, '#8fb8ea')
    bean(others, a + 2.5, d - 2.3, -1.2, '#a9d3b6')
    sofa(others, c - 1.7, d - 0.7, Math.PI, '#7fc79a')
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const cafe = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const others: Seat[] = []
    thing('coffee', a + 2.4, b + 0.7, 0, 1.6)
    stop('coffee', a + 2.4, b + 0.7, 0, 0.95)
    for (const [x, z] of [[a + 2.2, b + 3.6], [a + 5.6, b + 4.4], [a + 8.6, b + 3.2]]) {
      if (x > c - 1.3 || z > d - 1.2) continue
      thing('lowTable', x, z, 0, 0.9).scale.y = 1.4
      for (let i = 0; i < 4; i++) {
        const ry = i * HP + Math.PI
        const [u, v] = [x + Math.sin(i * HP) * 0.85, z + Math.cos(i * HP) * 0.85]
        chair(u, v, ry, ['#e8a13c', '#5B93DC', '#e8795a'][i % 3])
        others.push(seatAt('cafe', u, v, ry, -0.03, -0.72))
      }
    }
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const play = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    thing('arcade', a + 1, b + 1.2, HP, 0.5)
    thing('arcade', a + 1, b + 2.2, HP, 0.5)
    for (const z of [-0.8, 0, 0.8]) solids.push([(a + c) / 2 + 0.4, (b + d) / 2 + z, 0.9])
    put(K.build.pingpong(), (a + c) / 2 + 0.4, (b + d) / 2, HP)
    thing('treadmill', c - 1, d - 1.6, Math.PI, 0.7)
    const others: Seat[] = []
    bean(others, a + 1.2, d - 1.3, 2.4, '#7fb2e5')
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const boss = (r: Room3d): RoomSeats => {
    const [a, b, c, d] = r.r
    const at = { x: a + 5.3, z: b + 2.1, ry: 0 }
    put(K.build.mat(5, 3, '#9db8dc'), at.x, at.z + 0.7)
    thing('bossDesk', at.x, at.z, 0, 1.1)
    chair(at.x, at.z - 0.8, 0, '#3d5f94')
    props.push({ view: 'inbox', o: put(K.build.deskTray(counts.inbox), at.x, at.z), y: 1.15 })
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
    props.push({ view: 'secretary', o: thing('reception', (a + c) / 2 - 1.3, b + 3.1, 0, 1.4), y: 1.2 })
    props.push({ view: 'gallery', o: thing('results', c - 0.45, b + 2, -HP, 0.8), y: 1.6 })
    sofa(others, a + 0.75, d - 2.4, HP, '#5B93DC')
    thing('lowTable', a + 2, d - 2.4, 0, 0.5)
    thing('tree', a + 0.7, d - 0.8, 0, 0.4, 6)
    thing('tree', c - 0.7, d - 0.8, 0, 0.4, 6)
    return { desks: [], others: [...others, ...standing(r)] }
  }

  const RULES: Record<Room3d['kind'], (r: Room3d) => RoomSeats> = { work, meet, lounge, archive, cafe, play, boss, lobby }
  for (const r of f.rooms) seats.set(r.id, RULES[r.kind](r))
  hallway()
  return {
    group,
    solids,
    seats,
    props,
    stops,
    screenOff,
    setCounts(next) {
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
      props.push({ view, o, y })
    }
    if (plan.up) {
      thing(plan.up, x0 + 0.9, -2.5, 0, 1.1, f.floor > 1)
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
      thing('cooler', x, -3.6, 0, 0.4)
      stop('cooler', x, -3.6, 0, 0.75)
    }
  }
}
