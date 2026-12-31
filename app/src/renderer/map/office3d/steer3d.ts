// 걷는 사람이 서로 겹치지 않게 비켜 가는 셈 — 앞을 내다보고 덜 꺾는 쪽을 고르고, 비킬 곳이 없으면 멈춰 기다린다.
// 직원·손님·견학단이 함께 쓴다. 그림과 상관없는 계산만 둔다. 테스트: scripts/office3dWalk.test.mts
import type { Nav, Point } from './nav3d.ts'

interface Spot3d {
  position: { x: number; z: number }
}
/** 길을 막는 몸. 앉은 사람은 r이 작다 */
export interface Body {
  g: Spot3d
  r: number
  vx: number
  vz: number
}
/** 걷는 몸 */
export interface Mover extends Body {
  speed: number
  /** 마지막으로 비킨 쪽 — 좌우로 떨지 않게 이어 간다 */
  side: number
  /** 못 나아간 시간 */
  stuck: number
  /** 길을 벗어났을 수 있어 다음에 확인할 때까지 남은 초 */
  look: number
}
export interface Route {
  path: Point[]
  i: number
}
export interface Step {
  /** 이번에 간 거리와 방향 */
  moved: number
  dir: number
  isThere: boolean
}

export const BODY = 0.27
export const SEATED = 0.2
export const KID = 0.2
/** 이만큼 앞을 내다본다 (초), 이보다 멀면 상관하지 않는다 */
const AHEAD = 1.2
const FAR = 2.6
const ROOM = 0.06
const WAIT_COST = 2
const CHECK_EVERY = 0.25
/** 못 나아간 지 이만큼이면 사람을 피해 길을 다시 찾고, 이만큼이면 조금씩 좁게 비집고 지난다 */
const REROUTE = 1.2
const SQUEEZE = 7
const ANGLES = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.8, -1.8, 2.5, -2.5]

export const newBody = (g: Spot3d, r = BODY): Mover => ({ g, r, vx: 0, vz: 0, speed: 0, side: 0, stuck: 0, look: 0 })
const gap = (b: Body, x: number, z: number) => Math.hypot(b.g.position.x - x, b.g.position.z - z)

/** 가만히 있는 몸으로 되돌린다 */
export function rest(m: Mover) {
  m.vx = m.vz = m.speed = m.stuck = 0
}

/** p 둘레에서 아무와도 겹치지 않고 걸어 나갈 수 있는 가장 가까운 곳 */
export function freeNear(p: Point, bodies: readonly Body[], nav: Pick<Nav, 'isClear'>, r = BODY): Point {
  for (let far = 0; far < 3.4; far += 0.55)
    for (let k = 0, n = far ? 8 : 1; k < n; k++) {
      const q: Point = [p[0] + Math.sin((k * Math.PI) / 4) * far, p[1] + Math.cos((k * Math.PI) / 4) * far]
      if (bodies.every((b) => gap(b, ...q) >= b.r + r) && nav.isClear(q, p)) return q
    }
  return p
}

/** 길을 따라 dt초만큼 나아간다. m.speed는 부드럽게 붙고 줄고, 그 속도로 갈 수 있는 쪽으로만 움직인다 */
export function walkOn(m: Mover, route: Route, top: number, facing: number, dt: number, others: readonly Body[], nav: Nav): Step {
  const { position: p } = m.g
  const here = (): Point => [p.x, p.z]
  const end = route.path[route.path.length - 1]
  const near = others.filter((b) => b.g !== m.g && gap(b, p.x, p.z) < FAR)
  if ((m.look -= dt) <= 0) {
    m.look = CHECK_EVERY
    while (route.i < route.path.length - 1 && nav.isClear(here(), route.path[route.i + 1])) route.i++
    const isBlocked = m.stuck > REROUTE
    if (isBlocked || !nav.isClear(here(), route.path[route.i])) {
      const still = isBlocked ? near.filter((b) => Math.hypot(b.vx, b.vz) < 0.1).map((b): Point => [b.g.position.x, b.g.position.z]) : []
      const path = nav.route(here(), end, still)
      if (path) {
        route.path.splice(0, route.path.length, ...path)
        route.i = 0
      }
    }
  }
  const to = route.path[route.i]
  const isLast = route.i === route.path.length - 1
  const [dx, dz] = [to[0] - p.x, to[1] - p.z]
  const left = Math.hypot(dx, dz)
  const home = Math.hypot(end[0] - p.x, end[1] - p.z)
  const aimDir = Math.atan2(dx, dz)
  const slim = Math.max(0, 1 - Math.max(0, m.stuck - SQUEEZE) / 3)
  // 가려던 자리에 누가 서 있으면 그 옆에서 멈춘다
  if (isLast && near.some((b) => b.r >= BODY && Math.hypot(b.vx, b.vz) < 0.1 && gap(b, ...end) < b.r + m.r && gap(b, p.x, p.z) < b.r + m.r + 0.3)) {
    rest(m)
    route.i++
    return { moved: 0, dir: aimDir, isThere: true }
  }
  // 도착할 자리 바로 옆에 앉은 사람은 그 거리까지는 다가가도 된다 (옆자리 소파 등)
  const reach = near.map((b) => {
    const r = (b.r + m.r) * slim
    return home < 1.5 && b.r < BODY ? Math.min(r, Math.max(0, gap(b, ...end) - 0.02)) : r
  })
  const want = Math.min(top, isLast ? 0.22 + left * 2.6 : top)
  /** 그쪽으로 가면 언제 부딪히는지 (안 부딪히면 null) */
  const hitAt = (vx: number, vz: number, b: Body, r: number): number | null => {
    const [x, z] = [b.g.position.x - p.x, b.g.position.z - p.z]
    const [u, w] = [b.vx - vx, b.vz - vz]
    const s = u * u + w * w
    const until = isLast && !b.vx && !b.vz ? Math.min(AHEAD, left / Math.max(0.1, want)) : AHEAD
    const t = s < 1e-6 ? 0 : Math.max(0, Math.min(until, -(x * u + z * w) / s))
    const now = Math.hypot(x, z)
    const then = Math.hypot(x + u * t, z + w * t)
    return then < r + (r ? ROOM : 0) && then < now - 0.01 ? t : null
  }
  const canStand = (x: number, z: number) => {
    const wall = nav.wallGap([x, z])
    return (wall >= nav.keep || wall >= nav.wallGap(here()) - 1e-6) && (!nav.isStopped([x, z]) || nav.isStopped(here()) || home < 0.9) && near.every((b, i) => {
      const d = gap(b, x, z)
      return d >= reach[i] || d > gap(b, p.x, p.z)
    })
  }
  let best: { dir: number; cost: number; off: number } | null = null
  const hop = Math.max(0.01, m.speed * dt)
  for (const off of ANGLES) {
    if (off && !near.length && best) break
    const dir = aimDir + off
    const [sx, sz] = [Math.sin(dir), Math.cos(dir)]
    // 마주 오면 둘 다 오른쪽으로 비킨다. 한번 비킨 쪽은 이어 간다
    let cost = Math.abs(off) * 0.9 + (off > 0 ? 0.12 : 0) + (m.side && off * m.side < 0 ? 0.35 : 0)
    near.forEach((b, i) => {
      const t = hitAt(sx * want, sz * want, b, reach[i])
      if (t !== null) cost += 3 * (1.25 - t / AHEAD)
    })
    if (best && cost >= best.cost) continue
    const step = Math.min(left, hop)
    if (!canStand(p.x + sx * step, p.z + sz * step)) continue
    if (off) {
      const q: Point = [p.x + sx * 0.4, p.z + sz * 0.4]
      if (nav.wallGap(q) < nav.keep || nav.isStopped(q) || !nav.isClear(here(), q)) cost += 3
    }
    if (!best || cost < best.cost) best = { dir, cost, off }
  }
  const isWaiting = !best || (best.cost > WAIT_COST && m.stuck < REROUTE)
  const aim = isWaiting ? 0 : want * Math.max(0.3, Math.cos(best!.dir - facing))
  m.speed += (aim - m.speed) * Math.min(1, dt * (isWaiting ? 14 : 7))
  const dir = best?.dir ?? aimDir
  const moved = best ? Math.min(left, m.speed * dt) : 0
  if (moved > 0) {
    p.x += Math.sin(dir) * moved
    p.z += Math.cos(dir) * moved
  }
  m.side = best?.off ? Math.sign(best.off) : m.side * 0.96
  m.vx = (Math.sin(dir) * moved) / dt
  m.vz = (Math.cos(dir) * moved) / dt
  const now = Math.hypot(to[0] - p.x, to[1] - p.z)
  m.stuck = left - now > want * dt * 0.25 ? Math.max(0, m.stuck - dt * 2) : m.stuck + dt
  if (now < 0.02) route.i++
  return { moved, dir: moved > dt * 0.1 ? dir : aimDir, isThere: route.i >= route.path.length }
}
