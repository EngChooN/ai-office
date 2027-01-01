// 3D 사무실 짓기·놓기 규칙 — 저장된 꾸미기 문서를 회사 배치에 얹고, 어디에 놓고 지을 수 있는지와 방 별·평판을 셈한다.
// 그림과 상관없는 계산만 둔다. 테스트: scripts/office3dDecor.test.mts
import { EMPTY_OFFICE_3D, LAND_EDGES, ROOM_MAX, ROOM_MIN, type BuiltRoom3d, type Office3dDoc, type Placed3d } from '../../../shared/office3d.ts'
import { insideFoot, islandCount, NO_TEAM_ROOM, plainRoom, type Door, type Floor3d, type Plan3d, type Rect, type Room3d } from './plan3d.ts'

/** 못 놓는 까닭 — 문구는 d3.no.* */
export type No3d = 'wall' | 'door' | 'hit' | 'path' | 'out' | 'inside' | 'yard' | 'small' | 'big' | 'room' | 'hall' | 'below' | 'gate' | 'above'

/** 방을 지을 수 있는 서쪽 끝. 그 너머 산 땅에는 바깥 물건만 놓는다 */
const ROOM_WEST = -26
/** 땅과 방 단계가 평판에 더하는 별 */
const LAND_STARS = [0, 3, 7, 15] as const
const GRADE_STARS = { 2: 2, 3: 5 } as const
const GATE_W = 1.8
const WALL_GAP = 0.08
const DOOR_DEPTH = 0.9
/** 살짝 닿는 것은 겹침으로 보지 않는다 */
const TOUCH = 0.05

export const overlaps = (a: Rect, b: Rect, gap = 0) => a[0] < b[2] - gap && b[0] < a[2] - gap && a[1] < b[3] - gap && b[1] < a[3] - gap
/** 벽 없이 이어진 복도·로비 칸인지 */
const isHall = (f: Floor3d, x: number, z: number) => insideFoot(f.foot, x, z) && !f.rooms.some((r) => !r.isOpen && insideFoot([r.r], x, z))
/** 정문 앞길 */
const gatePath = (p: Plan3d): Rect => [p.gate[0] - GATE_W, p.gate[1], p.gate[0] + GATE_W, p.lot[3]]

/** 복도나 로비와 가장 길게 맞닿은 벽 가운데에 문을 낸다 */
function doorFor(f: Floor3d, r: Rect): Door | null {
  let best: { door: Door; n: number } | null = null
  const sides = [
    ['h', r[1], r[0], r[2], (u: number) => isHall(f, u, r[1] - 1)],
    ['h', r[3], r[0], r[2], (u: number) => isHall(f, u, r[3])],
    ['v', r[0], r[1], r[3], (u: number) => isHall(f, r[0] - 1, u)],
    ['v', r[2], r[1], r[3], (u: number) => isHall(f, r[2], u)],
  ] as const
  for (const [side, at, from, to, isOpen] of sides) {
    let start = from
    for (let u = from; u <= to; u++) {
      if (u < to && isOpen(u)) continue
      const n = u - start
      if (n >= 2 && (!best || n > best.n)) best = { door: { side, at, from: start + Math.floor((n - 2) / 2), width: 2 }, n }
      start = u + 1
    }
  }
  return best?.door ?? null
}

/** 그 자리에 방을 지을 수 있는지. 되면 문 자리를 준다 */
export function checkRoom(p: Plan3d, floor: number, r: Rect): { door: Door } | { no: No3d } {
  const f = p.floors.find((x) => x.floor === floor)
  if (!f) return { no: 'out' }
  const w = r[2] - r[0]
  const d = r[3] - r[1]
  if (w < ROOM_MIN || d < ROOM_MIN) return { no: 'small' }
  if (w > ROOM_MAX || d > ROOM_MAX) return { no: 'big' }
  if (floor === 1 && (r[0] < Math.max(ROOM_WEST, p.lot[0]) || r[1] < p.lot[1] || r[2] > p.lot[2] || r[3] > p.lot[3])) return { no: 'out' }
  if (f.foot.some((q) => overlaps(q, r))) return { no: 'room' }
  if (floor === 1 && overlaps(gatePath(p), r)) return { no: 'gate' }
  if (floor > 1) {
    const below = p.floors.find((x) => x.floor === floor - 1)
    for (let x = r[0]; x < r[2]; x++) for (let z = r[1]; z < r[3]; z++) if (!below || !insideFoot(below.foot, x, z)) return { no: 'below' }
  }
  const door = doorFor(f, r)
  return door ? { door } : { no: 'hall' }
}

/** 그 방이 없는 배치 — 크기를 바꿀 때 자기 자신과 겹친다고 보지 않게 */
const withoutRoom = (p: Plan3d, id: string): Plan3d => ({
  ...p,
  floors: p.floors.map((f) => {
    const own = f.rooms.find((r) => r.id === id)
    return own ? { ...f, rooms: f.rooms.filter((r) => r !== own), foot: f.foot.filter((r) => !isSameRect(r, own.r)) } : f
  }),
})
const isSameRect = (a: Rect, b: Rect) => a.every((n, i) => n === b[i])
/** 지은 방의 크기를 바꿀 수 있는지. 위층을 받치던 칸은 뺄 수 없다 */
export function checkResize(p: Plan3d, floor: number, id: string, r: Rect): { door: Door } | { no: No3d } {
  const own = p.floors.find((f) => f.floor === floor)?.rooms.find((q) => q.id === id)?.r
  if (!own) return { no: 'out' }
  const rest = withoutRoom(p, id)
  const got = checkRoom(rest, floor, r)
  if ('no' in got) return got
  const above = p.floors.find((f) => f.floor === floor + 1)
  if (above) for (let x = own[0]; x < own[2]; x++) for (let z = own[1]; z < own[3]; z++) if (insideFoot(above.foot, x, z) && !insideFoot([r], x, z)) return { no: 'above' }
  return got
}

/** 층별 방을 빼고 바닥도 걷는다 */
function dropTheme(f: Floor3d, room: Room3d) {
  f.rooms = f.rooms.filter((r) => r !== room)
  f.foot = f.foot.filter((r) => !isSameRect(r, room.r))
}
const isThemeRoom = (r: Room3d) => r.id === 'theme' || r.id === 'theme2'
const isHeld = (below: Floor3d | undefined, r: Rect) => {
  for (let x = r[0]; x < r[2]; x++) for (let z = r[1]; z < r[3]; z++) if (!below || !insideFoot(below.foot, x, z)) return false
  return true
}

/** 지은 방과 산 땅을 회사 배치에 얹는다. 층별 방(theme)은 대표가 먼저 지은 방에 자리를 내준다. 회사가 바뀌어 자리가 겹친 방은 빼고 hidden으로 돌려준다 (문서에는 남는다) */
export function applyDoc(plan: Plan3d, doc: Pick<Office3dDoc, 'rooms' | 'land'>): { plan: Plan3d; hidden: BuiltRoom3d[] } {
  if (!doc.rooms.length && !doc.land) return { plan, hidden: [] }
  const hidden: BuiltRoom3d[] = []
  const out: Plan3d = { ...plan, lot: doc.land ? [LAND_EDGES[doc.land - 1], plan.lot[1], plan.lot[2], plan.lot[3]] : plan.lot, floors: plan.floors.map((f) => ({ ...f, foot: [...f.foot], rooms: [...f.rooms] })) }
  for (const f of out.floors) {
    // 층별 방이 생기기 전에 지은 방이 숨지 않게 한다. 위층의 팀 방을 받치는 자리는 비우지 않는다
    const above = out.floors.find((x) => x.floor === f.floor + 1)
    for (const theme of f.rooms.filter(isThemeRoom)) {
      const isBuiltOver = doc.rooms.some((r) => r.floor === f.floor && overlaps(r.r, theme.r))
      const holds = above?.foot.some((q) => overlaps(q, theme.r) && !above.rooms.some((r) => isThemeRoom(r) && isSameRect(r.r, q)))
      if ((isBuiltOver && !holds) || (f.floor > 1 && !isHeld(out.floors.find((x) => x.floor === f.floor - 1), theme.r))) dropTheme(f, theme)
    }
  }
  for (const room of [...doc.rooms].sort((a, b) => a.floor - b.floor)) {
    const got = checkRoom(out, room.floor, room.r)
    const f = out.floors.find((x) => x.floor === room.floor)
    if ('no' in got || !f) {
      hidden.push(room)
      continue
    }
    f.rooms.push({ ...plainRoom(room.id, room.kind, room.r, got.door), isBuilt: true })
    f.foot.push(room.r)
  }
  return { plan: out, hidden }
}

/** 이 방을 허물면 위층 방이 뜨는지 */
export const holdsAbove = (p: Plan3d, floor: number, r: Rect) => p.floors.some((f) => f.floor === floor + 1 && f.foot.some((q) => overlaps(q, r)))

// ── 물건 놓기 ──

export const roomAt = (f: Floor3d, x: number, z: number): Room3d | undefined => f.rooms.find((r) => insideFoot([r.r], x, z))
/** 벽지·바닥을 고르는 단위: 방, 또는 층마다 하나인 복도 */
const MANY_FLOORS = new Set(['meet', 'filler', 'filler2', 'theme', 'theme2', NO_TEAM_ROOM])
/** 꾸민 것을 적는 방 이름. 회의실처럼 층마다 있는 방은 층까지 적는다 */
export const roomKey = (floor: number, r: Pick<Room3d, 'id'>) => (MANY_FLOORS.has(r.id) ? `${r.id}@${floor}` : r.id)
export const zoneAt = (f: Floor3d, x: number, z: number): string | null => {
  const r = roomAt(f, x, z)
  return r ? roomKey(f.floor, r) : hallAt(f, x, z)
}
const hallAt = (f: Floor3d, x: number, z: number) => (insideFoot(f.foot, x, z) ? hallId(f.floor) : null)
export const hallId = (floor: number) => `hall:${floor}`

/** 물건이 차지하는 네모. 반 바퀴마다 가로세로가 바뀐다 */
export const rectOf = (x: number, z: number, rot: number, [w, d]: readonly [number, number]): Rect => {
  const [a, b] = rot % 2 ? [d, w] : [w, d]
  return [x - a / 2, z - b / 2, x + a / 2, z + b / 2]
}
const cornersOf = (r: Rect) => [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]], [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]] as const

/** 문 앞뒤로 비워 둘 자리 */
export const doorZone = (d: Door): Rect => (d.side === 'h' ? [d.from, d.at - DOOR_DEPTH, d.from + d.width, d.at + DOOR_DEPTH] : [d.at - DOOR_DEPTH, d.from, d.at + DOOR_DEPTH, d.from + d.width])

export interface Block3d {
  r: Rect
  isFlat: boolean
}

/** 벽·문·다른 물건만 본다. 길이 막히는지는 길 찾기가 따로 본다 */
export function checkSpot(p: Plan3d, floor: number, r: Rect, isFlat: boolean, blocks: readonly Block3d[]): No3d | null {
  const mid = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2] as const
  const pad: Rect = [r[0] - WALL_GAP, r[1] - WALL_GAP, r[2] + WALL_GAP, r[3] + WALL_GAP]
  const first = p.floors[0]
  if (floor === 0) {
    if (insideFoot(first.foot, ...mid)) return 'yard'
    if (r[0] < p.lot[0] || r[1] < p.lot[1] || r[2] > p.lot[2] || r[3] > p.lot[3]) return 'out'
    if (first.foot.some((q) => overlaps(q, pad))) return 'wall'
    if (!isFlat && overlaps(gatePath(p), r)) return 'gate'
  } else {
    const f = p.floors.find((x) => x.floor === floor)
    if (!f || !insideFoot(f.foot, ...mid)) return 'inside'
    const owner = (x: number, z: number) => (insideFoot(f.foot, x, z) ? (f.rooms.find((q) => !q.isOpen && insideFoot([q.r], x, z))?.id ?? '-') : null)
    const home = owner(...mid)
    if (cornersOf(pad).some(([x, z]) => owner(x, z) !== home)) return 'wall'
    if (f.rooms.some((q) => !q.isOpen && q.id !== home && overlaps(q.r, pad))) return 'wall'
    if (!isFlat) {
      if (f.rooms.some((q) => q.door && overlaps(doorZone(q.door), r, TOUCH))) return 'door'
      if (floor === 1 && overlaps([p.gate[0] - 1.5, p.gate[1] - 1.4, p.gate[0] + 1.5, p.gate[1]], r, TOUCH)) return 'door'
    }
  }
  return blocks.some((b) => b.isFlat === isFlat && overlaps(b.r, r, TOUCH)) ? 'hit' : null
}

/** 회사가 바뀌어도 보여 줄 수 있는 자리인지 — 아니면 그리지 않고 가진 것으로 돌려 센다 */
export function isShown(p: Plan3d, i: Pick<Placed3d, 'floor' | 'x' | 'z'>): boolean {
  if (i.floor === 0) return !insideFoot(p.floors[0].foot, i.x, i.z) && i.x > p.lot[0] && i.x < p.lot[2] && i.z > p.lot[1] && i.z < p.lot[3]
  const f = p.floors.find((x) => x.floor === i.floor)
  return !!f && insideFoot(f.foot, i.x, i.z)
}

// ── 방 별과 평판 ──

export type Want = 'plant' | 'light' | 'rest'
export const WANTS = ['base', 'plant', 'light', 'rest', 'finish'] as const
export type Star = (typeof WANTS)[number]

/** 처음부터 놓인 물건 중 별에 드는 것: [치운 기록의 이름, 종류]. furniture.ts의 규칙과 맞춘다 */
function basicsOf(r: Room3d): [string, Want][] {
  const w = r.r[2] - r.r[0]
  switch (r.kind) {
    case 'work': {
      const islands = islandCount(w)
      const used = Math.ceil(r.seats / 4)
      return [['tree0', 'plant'], ...Array.from({ length: Math.max(0, islands - used) }, (_, i): [string, Want] => [`i${used + i}-sofa0`, 'rest']), ...(w > 7 ? [['sofa0', 'rest'] as [string, Want]] : [])]
    }
    case 'meet': return [['pot0', 'plant'], ['pot1', 'plant'], ['floorLamp0', 'light']]
    case 'lounge': return [['sofa0', 'rest'], ['sofa1', 'rest'], ['beanbag0', 'rest'], ['tree0', 'plant']]
    case 'archive': return [['beanbag0', 'rest'], ['beanbag1', 'rest'], ['sofa0', 'rest']]
    case 'play': return [['beanbag0', 'rest']]
    case 'gym': return [['pot0', 'plant']]
    case 'garden': return [['tree0', 'plant'], ['monstera0', 'plant'], ['bench0', 'rest'], ['lamp0', 'light']]
    case 'lab': return [['pot0', 'plant']]
    case 'studio': return [['ringLight0', 'light'], ['sofa0', 'rest']]
    case 'nap': return [['sleepPod0', 'rest'], ['massage0', 'rest'], ['moonLamp0', 'light'], ['pot0', 'plant']]
    case 'hall': return [['hallSeats0', 'rest'], ['spotlight0', 'light'], ['pot0', 'plant']]
    case 'sky': return [['cornerSofa0', 'rest'], ['sofa0', 'rest'], ['floorLamp0', 'light'], ['monstera0', 'plant']]
    case 'trophies': return [['spotlight0', 'light'], ['spotlight1', 'light'], ['armchair0', 'rest']]
    case 'boss': return [['sofa0', 'rest'], ['monstera0', 'plant']]
    case 'lobby': return [['sofa0', 'rest'], ['tree0', 'plant'], ['tree1', 'plant']]
    default: return []
  }
}
export const baseKey = (scope: string, name: string) => `${scope}/${name}`

/** 방 별: 기본 가구·식물·조명·쉬는 자리·새 벽지나 바닥. 좁아서 못 들어간 기본 가구까지 따지지는 않는다 */
export function starsOf(floor: number, r: Room3d, doc: Office3dDoc, wantOf: (itemId: string) => Want | null): Record<Star, boolean> {
  const key = roomKey(floor, r)
  const has = new Set<Want | null>(basicsOf(r).filter(([name]) => doc.base[baseKey(key, name)] !== 'off').map(([, want]) => want))
  for (const i of doc.items) if (i.floor === floor && insideFoot([r.r], i.x, i.z)) has.add(wantOf(i.itemId))
  const { wall, floor: tile } = doc.surfaces[key] ?? {}
  return { base: true, plant: has.has('plant'), light: has.has('light'), rest: has.has('rest'), finish: !!(wall || tile) }
}
export const countStars = (s: Record<Star, boolean>) => WANTS.filter((k) => s[k]).length

const TIERS = [0, 15, 30, 50, 75] as const
/** 회사가 바뀌어 방이 없어진 단계의 이름들 */
export function lostGrades(plan: Plan3d, doc: Office3dDoc): string[] {
  const now = new Set([...plan.floors.flatMap((f) => f.rooms.map((r) => roomKey(f.floor, r))), ...doc.rooms.map((r) => r.id)])
  return Object.keys(doc.grades).filter((k) => !now.has(k))
}
/** 회사 평판: 모든 방의 별에 방 단계와 넓힌 땅을 더해 정한다 */
export function fameOf(plan: Plan3d, doc: Office3dDoc, wantOf: (itemId: string) => Want | null) {
  const starsIn = (floor: number, r: Room3d) => {
    const grade = doc.grades[roomKey(floor, r)]
    // 층별 방은 저절로 생기므로 처음 모습의 별은 빼고 꾸민 만큼만 센다
    const given = isThemeRoom(r) ? countStars(starsOf(floor, r, EMPTY_OFFICE_3D, () => null)) : 0
    return Math.max(0, countStars(starsOf(floor, r, doc, wantOf)) - given) + (grade ? GRADE_STARS[grade] : 0)
  }
  const stars = plan.floors.reduce<number>((a, f) => a + f.rooms.reduce((b, r) => b + starsIn(f.floor, r), 0), LAND_STARS[doc.land])
  const tier = TIERS.findLastIndex((n) => stars >= n)
  return { stars, tier, next: tier + 1 < TIERS.length ? TIERS[tier + 1] - stars : null }
}
