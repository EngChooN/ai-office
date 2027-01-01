// 직원 길 찾기 — 반 칸 격자. 벽은 문으로만 지나고 가구는 돌아간다. 그림과 상관없는 계산만 둔다.
// 테스트: scripts/office3d.test.mts
import { insideFoot, type Door, type Floor3d } from './plan3d.ts'

export type Point = readonly [x: number, z: number]
/** [x, z, 반지름] */
export type Solid = readonly [x: number, z: number, r: number]

const ORIGIN = [-27, -15] as const
const W = 122
const H = 61
const CELL = 0.5
/** 출발·도착 바로 옆 가구는 막지 않는다 (제 의자에서 일어나야 하므로) */
const NEAR = 0.8
/** 가구 반지름을 이만큼 줄여 본다 — 사이로 비켜 지날 수 있게 */
const SLIM = 0.72
/** 걷는 몸의 한가운데가 벽 중심선에서 떨어져 있는 거리 (벽 두께 반 + 어깨) */
const KEEP = 0.36
/** 길을 고를 때 벽 옆 칸과 사람이 있는 칸은 이만큼 더 멀게 본다 */
const WALL_COST = 3
const BODY_COST = 14
const BODY_NEAR = 0.6

const cellAt = ([x, z]: Point) => [Math.floor((x - ORIGIN[0]) / CELL), Math.floor((z - ORIGIN[1]) / CELL)] as const
const middle = (i: number, j: number): Point => [ORIGIN[0] + i * CELL + CELL / 2, ORIGIN[1] + j * CELL + CELL / 2]

const keyOf = (x: number, z: number) => (x + 500) * 1000 + z + 500

/** 문이 난 벽 칸들 */
export const doorCells = (d: Door | null): string[] => (d ? Array.from({ length: d.width }, (_, i) => (d.side === 'h' ? `h${d.from + i},${d.at}` : `v${d.at},${d.from + i}`)) : [])

export interface Nav {
  isStopped(p: Point): boolean
  /** avoid = 가만히 있는 사람들. 돌아갈 길이 있으면 돌아간다 */
  route(from: Point, to: Point, avoid?: readonly Point[]): Point[] | null
  /** 두 점 사이를 어깨가 벽에 닿지 않고 곧게 걸어갈 수 있는지 */
  isClear(from: Point, to: Point): boolean
  /** 가장 가까운 벽 중심선까지의 거리 (멀면 1) */
  wallGap(p: Point): number
  /** 벽에서 떨어져 걷는 거리 */
  keep: number
  /** from에서 걸어서 닿을 수 있는지 묻는 함수. 가구에 막힌 점은 바로 옆 칸으로 본다 */
  reach(from: Point): (p: Point) => boolean
}

/** entry = 정문 벽 칸 (1층만). 위층에서는 건물 밖으로 나갈 수 없다 */
export function makeNav(f: Floor3d, solids: readonly Solid[], entry: readonly string[]): Nav {
  const doors = new Set([...entry, ...f.rooms.flatMap((r) => doorCells(r.door))])
  const owners = new Map<number, string>()
  const owner = (x: number, z: number) => {
    const key = keyOf(x, z)
    let v = owners.get(key)
    if (v === undefined) {
      const room = f.rooms.find((r) => !r.isOpen && insideFoot([r.r], x, z))
      v = room?.id ?? (insideFoot(f.foot, x, z) ? '-' : f.floor > 1 ? 'x' : '~')
      owners.set(key, v)
    }
    return v
  }
  const stop = new Uint8Array(W * H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const [x, z] = middle(i, j)
      if (owner(Math.floor(x), Math.floor(z)) === 'x' || solids.some(([a, b, r]) => Math.hypot(a - x, b - z) < r * SLIM)) stop[j * W + i] = 1
    }
  const isOut = (i: number, j: number) => i < 0 || j < 0 || i >= W || j >= H
  const isStopped = (p: Point) => {
    const [i, j] = cellAt(p)
    return isOut(i, j) || stop[j * W + i] === 1
  }
  /** 이웃한 두 점 사이에 벽이 없는지 */
  const canPass = (x: number, z: number, u: number, v: number): boolean => {
    const ax = Math.floor(x)
    const az = Math.floor(z)
    const bx = Math.floor(u)
    const bz = Math.floor(v)
    if (ax !== bx && az !== bz) return canPass(x, z, u, z) && canPass(u, z, u, v)
    return owner(ax, az) === owner(bx, bz) || doors.has(ax !== bx ? `v${Math.max(ax, bx)},${az}` : `h${ax},${Math.max(az, bz)}`)
  }
  // 칸마다 둘레의 벽 조각
  const walls = new Map<number, (readonly [number, number, number, number])[]>()
  const wallsBy = (i: number, j: number) => {
    const key = keyOf(i, j)
    let list = walls.get(key)
    if (!list) {
      list = []
      for (let x = i - 1; x <= i + 2; x++)
        for (let z = j - 1; z <= j + 2; z++) {
          if (z < j + 2 && owner(x, z) !== owner(x - 1, z) && !doors.has(`v${x},${z}`)) list.push([x, z, x, z + 1])
          if (x < i + 2 && owner(x, z) !== owner(x, z - 1) && !doors.has(`h${x},${z}`)) list.push([x, z, x + 1, z])
        }
      walls.set(key, list)
    }
    return list
  }
  const nearestWall = ([x, z]: Point): readonly [gap: number, x: number, z: number] => {
    let best: [number, number, number] = [1, x, z]
    for (const [a, b, c, d] of wallsBy(Math.floor(x), Math.floor(z))) {
      const u = Math.max(a, Math.min(c, x))
      const v = Math.max(b, Math.min(d, z))
      const far = Math.hypot(x - u, z - v)
      if (far < best[0]) best = [far, u, v]
    }
    return best
  }
  const wallGap = (p: Point) => nearestWall(p)[0]
  // 벽과 문은 지은 뒤 그대로라, 칸끼리 지날 수 있는지와 벽 옆인지를 한 번만 계산해 둔다 (0 아직, 1 예, 2 아니요)
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
  const passes = new Uint8Array(W * H * 4)
  const byWall = new Uint8Array(W * H)
  const canStep = (i: number, j: number, k: number) => {
    const at = (j * W + i) * 4 + k
    return (passes[at] ||= canPass(...middle(i, j), ...middle(i + STEPS[k][0], j + STEPS[k][1])) ? 1 : 2) === 1
  }
  const isByWallAt = (i: number, j: number) => (byWall[j * W + i] ||= wallGap(middle(i, j)) < KEEP ? 1 : 2) === 1
  /** 벽에 붙은 점을 어깨만큼 띄운다 */
  const offWall = (p: Point): Point => {
    let q = p
    for (let k = 0; k < 4; k++) {
      const [far, u, v] = nearestWall(q)
      if (far >= KEEP || far < 1e-4) break
      const by = (KEEP + 0.001) / far
      q = [u + (q[0] - u) * by, v + (q[1] - v) * by]
    }
    return q
  }
  const isClearBy = (a: Point, b: Point, isFree: (p: Point) => boolean) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12))
    // 벽 옆에서 나서거나 벽 옆으로 가는 길은 그 끝만큼은 봐준다
    const [ga, gb] = [wallGap(a), wallGap(b)]
    let p = a
    for (let i = 1; i <= n; i++) {
      const c: Point = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]
      const far = wallGap(c)
      const isByWall = far < KEEP - 0.01 && !(ga < KEEP && far >= ga - 0.01 && i < 6) && !(gb < KEEP && far >= gb - 0.01 && n - i < 6)
      if (isByWall || !isFree(c) || !canPass(...p, ...c)) return false
      p = c
    }
    return true
  }
  const route = (from: Point, goalAt: Point, avoid: readonly Point[] = []): Point[] | null => {
    const to = offWall(goalAt)
    const s = cellAt(from)
    const g = cellAt(to)
    if (isOut(...s) || isOut(...g)) return null
    const start = s[1] * W + s[0]
    const goal = g[1] * W + g[0]
    const isNear = ([x, z]: Point) => Math.hypot(x - from[0], z - from[1]) < NEAR || Math.hypot(x - to[0], z - to[1]) < NEAR
    const isByBody = (p: Point) => avoid.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < BODY_NEAR)
    const prev = new Int32Array(W * H).fill(-1)
    const cost = new Int32Array(W * H).fill(-1)
    // 걸음 값이 작은 정수라 값마다 줄을 세워 가까운 곳부터 본다
    const lines: number[][] = [[start]]
    prev[start] = start
    cost[start] = 0
    for (let far = 0; far < lines.length; far++)
      for (const at of lines[far] ?? []) {
        if (cost[at] !== far) continue
        if (at === goal) {
          lines.length = 0
          break
        }
        const i = at % W
        const j = Math.floor(at / W)
        for (let k = 0; k < 4; k++) {
          const u = i + STEPS[k][0]
          const v = j + STEPS[k][1]
          if (isOut(u, v)) continue
          const n = v * W + u
          if ((stop[n] && !isNear(middle(u, v))) || !canStep(i, j, k)) continue
          const sum = far + 1 + (isByWallAt(u, v) ? WALL_COST : 0) + (avoid.length && isByBody(middle(u, v)) ? BODY_COST : 0)
          if (cost[n] >= 0 && cost[n] <= sum) continue
          cost[n] = sum
          prev[n] = at
          ;(lines[sum] ??= []).push(n)
        }
      }
    if (prev[goal] < 0) return null
    const path: Point[] = [to]
    if (goal !== start) for (let k = prev[goal]; k !== start; k = prev[k]) path.unshift(offWall(middle(k % W, Math.floor(k / W))))
    path.unshift(from)
    // 곧게 갈 수 있는 구간은 한 번에
    const isFree = (p: Point) => (!isStopped(p) || isNear(p)) && !isByBody(p)
    const out: Point[] = []
    for (let i = 0; i < path.length - 1; ) {
      let j = path.length - 1
      while (j > i + 1 && !isClearBy(path[i], path[j], isFree)) j--
      out.push(path[j])
      i = j
    }
    return out
  }
  const isClear = (from: Point, to: Point) => isClearBy(from, to, (p) => !isStopped(p) || Math.hypot(p[0] - from[0], p[1] - from[1]) < NEAR || Math.hypot(p[0] - to[0], p[1] - to[1]) < NEAR)
  const reach = (from: Point) => {
    const seen = new Uint8Array(W * H)
    const s = cellAt(from)
    if (isOut(...s)) return () => false
    const queue = [s[1] * W + s[0]]
    seen[queue[0]] = 1
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q] % W
      const j = Math.floor(queue[q] / W)
      for (let k = 0; k < 4; k++) {
        const [di, dj] = STEPS[k]
        const n = (j + dj) * W + i + di
        if (isOut(i + di, j + dj) || seen[n] || stop[n] || !canStep(i, j, k)) continue
        seen[n] = 1
        queue.push(n)
      }
    }
    return (p: Point) => {
      const [i, j] = cellAt(p)
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (isOut(i + di, j + dj) || !seen[(j + dj) * W + i + di]) continue
          if ((!di && !dj) || canPass(...middle(i + di, j + dj), ...middle(i, j))) return true
        }
      return false
    }
  }
  return { isStopped, route, isClear, wallGap, keep: KEEP - 0.01, reach }
}
