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

const cellAt = ([x, z]: Point) => [Math.floor((x - ORIGIN[0]) / CELL), Math.floor((z - ORIGIN[1]) / CELL)] as const
const middle = (i: number, j: number): Point => [ORIGIN[0] + i * CELL + CELL / 2, ORIGIN[1] + j * CELL + CELL / 2]

/** 문이 난 벽 칸들 */
export const doorCells = (d: Door | null): string[] => (d ? Array.from({ length: d.width }, (_, i) => (d.side === 'h' ? `h${d.from + i},${d.at}` : `v${d.at},${d.from + i}`)) : [])

export interface Nav {
  isStopped(p: Point): boolean
  route(from: Point, to: Point): Point[] | null
  /** from에서 걸어서 닿을 수 있는지 묻는 함수. 가구에 막힌 점은 바로 옆 칸으로 본다 */
  reach(from: Point): (p: Point) => boolean
}

/** entry = 정문 벽 칸 (1층만). 위층에서는 건물 밖으로 나갈 수 없다 */
export function makeNav(f: Floor3d, solids: readonly Solid[], entry: readonly string[]): Nav {
  const doors = new Set([...entry, ...f.rooms.flatMap((r) => doorCells(r.door))])
  const owners = new Map<string, string>()
  const owner = (x: number, z: number) => {
    const key = `${x},${z}`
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
  const route = (from: Point, to: Point): Point[] | null => {
    const s = cellAt(from)
    const g = cellAt(to)
    if (isOut(...s) || isOut(...g)) return null
    const start = s[1] * W + s[0]
    const goal = g[1] * W + g[0]
    const isNear = ([x, z]: Point) => Math.hypot(x - from[0], z - from[1]) < NEAR || Math.hypot(x - to[0], z - to[1]) < NEAR
    const prev = new Int32Array(W * H).fill(-1)
    const queue = [start]
    prev[start] = start
    for (let q = 0; q < queue.length && prev[goal] < 0; q++) {
      const i = queue[q] % W
      const j = Math.floor(queue[q] / W)
      const p = middle(i, j)
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (j + dj) * W + i + di
        if (isOut(i + di, j + dj) || prev[n] >= 0) continue
        const m = middle(i + di, j + dj)
        if ((stop[n] && !isNear(m)) || !canPass(...p, ...m)) continue
        prev[n] = queue[q]
        queue.push(n)
      }
    }
    if (prev[goal] < 0) return null
    const path: Point[] = [to]
    if (goal !== start) for (let k = prev[goal]; k !== start; k = prev[k]) path.unshift(middle(k % W, Math.floor(k / W)))
    path.unshift(from)
    // 곧게 갈 수 있는 구간은 한 번에
    const isClear = (a: Point, b: Point) => {
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12))
      let p = a
      for (let i = 1; i <= n; i++) {
        const c: Point = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]
        if ((isStopped(c) && !isNear(c)) || !canPass(...p, ...c)) return false
        p = c
      }
      return true
    }
    const out: Point[] = []
    for (let i = 0; i < path.length - 1; ) {
      let j = path.length - 1
      while (j > i + 1 && !isClear(path[i], path[j])) j--
      out.push(path[j])
      i = j
    }
    return out
  }
  const reach = (from: Point) => {
    const seen = new Uint8Array(W * H)
    const s = cellAt(from)
    if (isOut(...s)) return () => false
    const queue = [s[1] * W + s[0]]
    seen[queue[0]] = 1
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q] % W
      const j = Math.floor(queue[q] / W)
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (j + dj) * W + i + di
        if (isOut(i + di, j + dj) || seen[n] || stop[n] || !canPass(...middle(i, j), ...middle(i + di, j + dj))) continue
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
  return { isStopped, route, reach }
}
