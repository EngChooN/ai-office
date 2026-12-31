// 3D 사무실 배치 — 실제 회사(레벨·층·팀·직원)에서 층마다 방과 자리를 정한다. 그림과 상관없는 계산만 둔다.
// 좌표는 칸(1칸 = 1): x는 동쪽, z는 남쪽(정문 쪽)이 +. 북쪽 줄(z −12~−4)에 업무실과 회의실, 가운데 복도(z −4~−1),
// 1층 남쪽에 로비·대표실·휴게실. 방이 넘치면 건물을 넓히고 → 방을 좁히고 → 남쪽에도 놓고 → 그래도 넘치면 팀끼리 방을 같이 쓴다.
// 테스트: scripts/office3d.test.mts
import { levelRowOf, MAX_LEVEL, meetingRoomOf, officeOf, roofFloorOf, type FloorData } from '../../../shared/officeLevel.ts'
import type { Meeting, Staff, Team } from '../../../shared/types.ts'

/** [서, 북, 동, 남] */
export type Rect = readonly [x0: number, z0: number, x1: number, z1: number]
/** h = 가로 벽(z가 at), v = 세로 벽(x가 at). from부터 width칸이 문 */
export interface Door {
  side: 'h' | 'v'
  at: number
  from: number
  width: number
}
/** 층마다 다르게 채우는 방: 운동실·정원·실험실·촬영실·수면실·강당·하늘 라운지·트로피 홀 */
export const THEME_KINDS = ['gym', 'garden', 'lab', 'studio', 'nap', 'hall', 'sky', 'trophies'] as const
export type ThemeKind = (typeof THEME_KINDS)[number]
export const isTheme = (kind: string): kind is ThemeKind => (THEME_KINDS as readonly string[]).includes(kind)
export type RoomKind = 'work' | 'meet' | 'lounge' | 'archive' | 'cafe' | 'play' | 'boss' | 'lobby' | 'free' | ThemeKind

export interface Room3d {
  id: string
  kind: RoomKind
  r: Rect
  door: Door | null
  /** 벽 없이 트인 방 (로비) */
  isOpen: boolean
  /** 이 방을 쓰는 팀 (여럿이면 같이 쓴다). 소속 없는 직원 방은 비어 있다 */
  teamIds: string[]
  /** 자리 순서대로 앉는 직원 — 자리보다 많으면 뒤쪽 직원은 방 안에 선다 */
  staffIds: string[]
  /** 책상 수 */
  seats: number
  /** 대표가 지은 방 */
  isBuilt?: boolean
  /** 공사 중: 새 방(아직 비어 있다) 또는 단계를 올리는 방 */
  site?: 'new' | 'grade'
}

export interface Floor3d {
  floor: number
  foot: Rect[]
  rooms: Room3d[]
}

export type Skin = 'garage' | 'wood' | 'brick' | 'office' | 'glass' | 'tower' | 'campus'

export interface Plan3d {
  level: number
  skin: Skin
  /** 회사 땅 */
  lot: Rect
  /** 정문 [x, z] */
  gate: readonly [x: number, z: number]
  up: 'stairs' | 'lift' | null
  hasRoof: boolean
  floors: Floor3d[]
  /** 땅 위의 공사장: 마당 물건과 이웃집이 비켜 준다 */
  sites?: Rect[]
}

type FloorIn = Pick<FloorData<Pick<Staff, 'id' | 'teamId'>, Pick<Team, 'id' | 'kind' | 'floor'>, Pick<Meeting, 'participantIds'>>, 'floor' | 'teams' | 'staff'>

const SKINS: readonly Skin[] = ['garage', 'wood', 'brick', 'office', 'glass', 'tower', 'campus']
const NORTH = { z0: -12, z1: -4 } as const
const HALL_Z = -1
/** 위층 남쪽 줄 — 1층 로비·대표실 위 */
const UPPER_SOUTH: Rect = [-5, HALL_Z, 13, HALL_Z + 8]
/** 동쪽으로 넓힐 수 있는 끝 */
const MAX_X = 31
const DESKS_PER_ISLAND = 4
const ISLAND_W = 3.6
const MAX_ISLANDS = 6
/** 소속 팀이 없는 직원이 쓰는 방 */
export const NO_TEAM_ROOM = 'work:none'

interface Unit {
  teamIds: string[]
  staffIds: string[]
  islands: number
}

const islandsFor = (n: number) => Math.min(MAX_ISLANDS, Math.max(1, Math.ceil(n / DESKS_PER_ISLAND)))
/** 책상 섬이 들어가는 가장 좁은 폭 / 소파·탁자까지 넉넉한 폭 */
const tightW = (islands: number) => Math.max(4, Math.ceil(ISLAND_W * islands - 0.6))
const looseW = (islands: number) => Math.max(6, Math.ceil(ISLAND_W * islands + 1))
/** 폭 w 방에 놓는 책상 섬 수 */
export const islandCount = (w: number) => Math.max(1, Math.floor((w + 0.6) / ISLAND_W))

const meetW = (level: number) => {
  const { capacity } = meetingRoomOf(level)
  return capacity <= 8 ? 8 : capacity <= 12 ? 9 : 11
}

interface Tier {
  x0: number
  x1: number
  lobby: Rect
  boss: Rect
  bossDoor: Door
  lounge: Rect | null
}

function tierOf(level: number): Tier {
  if (level < 5) return { x0: -5, x1: 13, lobby: [-5, HALL_Z, 4, 7], boss: [4, HALL_Z, 13, 7], bossDoor: { side: 'v', at: 4, from: 3, width: 2 }, lounge: null }
  return { x0: -14, x1: level >= 14 ? 25 : 13, lobby: [-5, HALL_Z, 4, 9], boss: [4, 4, 13, 12], bossDoor: { side: 'v', at: 4, from: 5, width: 2 }, lounge: [4, HALL_Z, 13, 4] }
}

/** 층의 직원을 방 단위로: 팀마다 하나, 소속이 없거나 이 층에 없는 팀이면 '소속 없음' */
function unitsOf(f: FloorIn): Unit[] {
  const units = f.teams.map((t) => ({ teamIds: [t.id], staffIds: f.staff.filter((s) => s.teamId === t.id).map((s) => s.id) }))
  const known = new Set(f.teams.map((t) => t.id))
  const none = f.staff.filter((s) => !s.teamId || !known.has(s.teamId)).map((s) => s.id)
  if (none.length) units.push({ teamIds: [], staffIds: none })
  return units.map((u) => ({ ...u, islands: islandsFor(u.staffIds.length) }))
}

/** 북쪽 줄(끝에 회의실)부터 채우고, 남은 방은 남쪽 줄로. 안 들어가면 null */
function fit(units: Unit[], width: (n: number) => number, north: number, meet: number, south: number): { north: Unit[]; south: Unit[] } | null {
  const out = { north: [] as Unit[], south: [] as Unit[] }
  let n = north - meet
  let s = south
  for (const u of units) {
    const w = width(u.islands)
    if (w <= n) {
      out.north.push(u)
      n -= w
    } else if (w <= s) {
      out.south.push(u)
      s -= w
    } else return null
  }
  return out
}

/** 가장 작은 두 방을 합친다 (방이 하나뿐이면 책상 섬을 줄인다) */
function mergeSmallest(units: Unit[]): Unit[] {
  const order = [...units].sort((a, b) => a.staffIds.length - b.staffIds.length)
  const [a, b] = order
  if (!b) return units.map((u) => ({ ...u, islands: Math.max(1, u.islands - 1) }))
  const staffIds = [...b.staffIds, ...a.staffIds]
  const merged = { teamIds: [...b.teamIds, ...a.teamIds], staffIds, islands: islandsFor(staffIds.length) }
  return units.filter((u) => u !== a).map((u) => (u === b ? merged : u))
}

const roomIdOf = (u: Unit) => (u.teamIds.length ? `work:${u.teamIds.join('+')}` : NO_TEAM_ROOM)
const doorOn = (z: number, x0: number, x1: number): Door => ({ side: 'h', at: z, from: Math.floor((x0 + x1) / 2) - 1, width: 2 })

function workRoom(u: Unit, r: Rect, doorZ: number): Room3d {
  const seats = Math.min(islandCount(r[2] - r[0]) * DESKS_PER_ISLAND, Math.max(DESKS_PER_ISLAND, Math.ceil(u.staffIds.length / DESKS_PER_ISLAND) * DESKS_PER_ISLAND))
  return { id: roomIdOf(u), kind: 'work', r, door: doorOn(doorZ, r[0], r[2]), isOpen: false, teamIds: u.teamIds, staffIds: u.staffIds, seats }
}

export const plainRoom = (id: string, kind: RoomKind, r: Rect, door: Door | null): Room3d => ({ id, kind, r, door, isOpen: kind === 'lobby', teamIds: [], staffIds: [], seats: 0 })

/** 위층의 색깔: 2층 만드는 층, 3층 쉬고 움직이는 층, 4층 모이는 층, 5층 하늘 층. south = 남쪽 줄의 두 방, north = 북쪽 줄에 남는 자리 */
const FLOOR_THEMES: Record<number, { south: readonly [RoomKind, RoomKind]; north: readonly [RoomKind, RoomKind] }> = {
  2: { south: ['lab', 'studio'], north: ['cafe', 'archive'] },
  3: { south: ['gym', 'nap'], north: ['garden', 'play'] },
  4: { south: ['hall', 'cafe'], north: ['archive', 'lounge'] },
  5: { south: ['sky', 'trophies'], north: ['garden', 'cafe'] },
}
const themeOf = (floor: number) => FLOOR_THEMES[Math.min(5, Math.max(2, floor))]
/** 남는 폭에 두는 방 */
const fillerKinds = (level: number, floor: number): readonly [RoomKind, RoomKind] => (floor === 1 ? [level >= 15 ? 'cafe' : level >= 12 ? 'archive' : 'lounge', 'lounge'] : themeOf(floor).north)
/** 위층 회의실 폭 — 1층의 큰 회의실과 달리 아담하게 두고, 남는 자리를 다른 방에 준다 */
const UPPER_MEET_W = 8
/** 건물이 커지면 2·3층도 이만큼까지 넓힌다 (위로 갈수록 좁아지는 계단 모양) */
const WIDE_LEVEL = 14
const WIDE_X1 = 20
const SOUTH_END = HALL_Z + 8
/** 층별 방 하나의 가장 좁은 폭, 둘로 나누는 폭 */
const THEME_MIN = 5
const THEME_SPLIT = 12

interface Placed {
  units: { north: Unit[]; south: Unit[] }
  x1: number
  width: (n: number) => number
}

function placeUnits(units: Unit[], x0: number, x1: number, meet: number, southCap: (x1: number) => number): Placed {
  let list = units
  for (;;) {
    // 넉넉하게 → 좁게 → 건물을 넓혀서 → 남쪽에도
    for (const isSouth of [false, true])
      for (const end of x1 === MAX_X ? [x1] : [x1, MAX_X])
        for (const width of [looseW, tightW]) {
          const got = fit(list, width, end - x0, meet, isSouth ? southCap(end) : 0)
          if (!got) continue
          // 넓힌 건물은 쓴 만큼만
          const used = got.north.reduce((a, u) => a + width(u.islands), 0) + meet
          return { units: got, x1: Math.max(x1, Math.min(end, x0 + used), got.south.length ? end : x1), width }
        }
    list = mergeSmallest(list)
  }
}

/** 북쪽 줄: 남는 폭은 업무실에 3칸까지 나눠 주고, 그래도 넓으면 쉬는 방을 하나 넣는다 */
function northRooms(p: Placed, x0: number, meet: number, level: number, floor: number): Room3d[] {
  const widths = p.units.north.map((u) => p.width(u.islands))
  let left = p.x1 - x0 - meet - widths.reduce((a, b) => a + b, 0)
  for (let round = 0; round < 3; round++)
    for (let i = 0; i < widths.length && left > 0; i++) {
      widths[i]++
      left--
    }
  const rooms: Room3d[] = []
  let x = x0
  const next = (w: number): Rect => [x, NORTH.z0, (x += w), NORTH.z1]
  p.units.north.forEach((u, i) => rooms.push(workRoom(u, next(widths[i]), NORTH.z1)))
  const isFiller = left >= 5
  const meetRect = next(meet + (isFiller ? 0 : left))
  rooms.push(plainRoom('meet', 'meet', meetRect, doorOn(NORTH.z1, meetRect[0], meetRect[2])))
  if (isFiller) {
    // 아주 넓으면 두 방으로 (한 방이 너무 휑하지 않게)
    const parts = left > 14 ? [Math.ceil(left / 2), Math.floor(left / 2)] : [left]
    parts.forEach((w, i) => {
      const r = next(w)
      rooms.push(plainRoom(i ? 'filler2' : 'filler', fillerKinds(level, floor)[i], r, doorOn(NORTH.z1, r[0], r[2])))
    })
  }
  return rooms
}

function southRooms(p: Placed, x0: number): Room3d[] {
  let x = x0
  return p.units.south.map((u) => {
    const w = p.width(u.islands)
    return workRoom(u, [x, HALL_Z, (x += w), HALL_Z + 8], HALL_Z)
  })
}

/** 위층 남쪽 줄: 넘친 팀이 먼저 쓰고, 남는 자리에 그 층만의 방을 둔다. 방마다 바닥을 따로 두어 하나만 뺄 수 있다 */
function themeRooms(floor: number, teams: readonly Room3d[]): { rooms: Room3d[]; foot: Rect[] } {
  const [a, , c] = UPPER_SOUTH
  const x = teams.length ? teams[teams.length - 1].r[2] : a
  const foot: Rect[] = teams.map((r) => r.r)
  const left = c - x
  if (left < THEME_MIN) return { rooms: [], foot: left > 0 ? [...foot, [x, HALL_Z, c, SOUTH_END]] : foot }
  const cut = x + Math.ceil(left / 2)
  const parts: Rect[] = left >= THEME_SPLIT ? [[x, HALL_Z, cut, SOUTH_END], [cut, HALL_Z, c, SOUTH_END]] : [[x, HALL_Z, c, SOUTH_END]]
  return { rooms: parts.map((r, i) => plainRoom(i ? 'theme2' : 'theme', themeOf(floor).south[i], r, doorOn(HALL_Z, r[0], r[2]))), foot: [...foot, ...parts] }
}

/** 회사 전체 배치. floors는 buildFloors 결과 — 층·팀·직원 배정은 지금 사무실과 같은 규칙을 쓴다 */
export function planOffice(levelIn: number, floorsIn: readonly FloorIn[]): Plan3d {
  const level = Math.min(20, Math.max(1, Math.floor(levelIn) || 1))
  const tier = tierOf(level)
  const meet = meetW(level)
  const floors: Floor3d[] = []
  // 위층부터 정한다 — 아래층은 늘 위층보다 넓어야 떠 있는 방이 없다
  let x1 = tier.x0
  const x0 = floorsIn.some((f) => unitsOf(f).reduce((a, u) => a + looseW(u.islands), meet) > tier.x1 - tier.x0) ? -14 : tier.x0
  const upperMeet = Math.min(meet, UPPER_MEET_W)
  for (const f of [...floorsIn].sort((a, b) => b.floor - a.floor)) {
    const units = unitsOf(f)
    if (f.floor > 1) {
      const p = placeUnits(units, x0, Math.max(x1, level >= WIDE_LEVEL && f.floor <= 3 ? WIDE_X1 : 13), upperMeet, () => UPPER_SOUTH[2] - UPPER_SOUTH[0])
      const south = southRooms(p, UPPER_SOUTH[0])
      const theme = themeRooms(f.floor, south)
      x1 = p.x1
      floors.push({ floor: f.floor, foot: [[x0, NORTH.z0, x1, HALL_Z], ...theme.foot], rooms: [...northRooms(p, x0, upperMeet, level, f.floor), ...south, ...theme.rooms] })
      continue
    }
    const p = placeUnits(units, x0, Math.max(x1, tier.x1), meet, (end) => Math.max(0, end - 13))
    const south = southRooms(p, 13)
    x1 = p.x1
    const rooms = [...northRooms(p, x0, meet, level, 1), ...south]
    if (tier.lounge) rooms.push(plainRoom('lounge', 'lounge', tier.lounge, { side: 'h', at: HALL_Z, from: 7, width: 3 }))
    rooms.push(plainRoom('boss', 'boss', tier.boss, tier.bossDoor), plainRoom('lobby', 'lobby', tier.lobby, null))
    const foot: Rect[] = [[x0, NORTH.z0, x1, HALL_Z], [tier.lobby[0], HALL_Z, 13, tier.lobby[3]]]
    if (tier.boss[3] > tier.lobby[3]) foot.push([tier.boss[0], tier.lobby[3], tier.boss[2], tier.boss[3]])
    if (south.length) foot.push([13, HALL_Z, south[south.length - 1].r[2], HALL_Z + 8])
    else if (level >= 13 && x1 >= 20) {
      const r: Rect = [13, HALL_Z, 20, 9]
      rooms.push(plainRoom('play', 'play', r, { side: 'h', at: HALL_Z, from: 15, width: 2 }))
      foot.push(r)
    }
    floors.push({ floor: 1, foot, rooms })
  }
  floors.sort((a, b) => a.floor - b.floor)
  const row = levelRowOf(level)
  return {
    level,
    skin: SKINS[row.exterior - 1],
    lot: [level >= 20 ? -26 : level < 5 && x0 === -5 ? -9 : -16, -14, x1 > 13 ? 33 : level < 5 ? 16 : 21, 13],
    gate: [-0.5, tier.lobby[3]],
    up: officeOf(level).floors > 1 ? (row.elevator ? 'lift' : 'stairs') : null,
    hasRoof: roofFloorOf(level) !== null,
    floors,
  }
}

/** 배치가 같은지 — 같으면 건물을 다시 짓지 않는다 */
export const planKey = (p: Plan3d, floor: number) => JSON.stringify([p.level, floor, p.floors.map((f) => f.foot), p.floors.find((f) => f.floor === floor)?.rooms ?? 'out'])

export const roomOfStaff = (f: Floor3d | undefined, staffId: string) => f?.rooms.find((r) => r.staffIds.includes(staffId))
export const insideFoot = (foot: readonly Rect[], x: number, z: number) => foot.some((r) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3])

/** 회사가 다음 건물로 이사하는 레벨. 마지막 건물이면 null */
export function nextEraOf(level: number): { level: number; era: number } | null {
  const now = levelRowOf(level).exterior
  for (let n = level + 1; n <= MAX_LEVEL; n++) if (levelRowOf(n).exterior > now) return { level: n, era: levelRowOf(n).exterior }
  return null
}
