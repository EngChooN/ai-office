// 자리 배정 (기술 설계 6-2절). 결과는 저장하지 않고 배치·인원이 바뀔 때마다 다시 계산한다
// 자리 = 의자(kind 'chair'의 앉는 자리). 의자가 보는 칸에 책상이 붙어 있으면 책상 자리
// 직전 배정(SeatMemory, 장면 메모리에만)을 받으면 그 의자가 남아 있는 직원은 그대로 두고, 새로 온·쫓겨난 직원만 앉힌다 (박패턴 A2 리뷰 1번)
import type { Staff, Team } from '../types'
import { boxOf, type Cell } from './grid.ts'
import { cellsOf, FACE_STEP, specOf, spotsOf, type GridItem, type Rot } from './furniture.ts'
import { roomOf } from './levels.ts'
import { isIndoor } from './plan.ts'
import { canPlace, type FloorState } from './place.ts'

export interface Seat extends Cell {
  /** 의자 GridItem uid */
  uid: string
  /** 한 의자에 앉는 자리가 여럿일 때 몇 번째인지 */
  slot: number
  face: Rot
  /** 보는 칸에 책상이 있다 (모니터를 그린다) */
  hasDesk: boolean
}

export type SeatStaff = Pick<Staff, 'id' | 'teamId' | 'hiredAt'>
export type SeatTeam = Pick<Team, 'id' | 'kind' | 'leadId'>

/** 섬: 맨해튼 거리 2 이내 의자 묶음 */
const ISLAND_GAP = 2

const bySpot = (a: Seat, b: Seat) => a.gy - b.gy || a.gx - b.gx || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0)

/** 의자를 옮겨도 같은 자리로 보는 열쇠 (위치는 넣지 않는다) */
export const seatKey = (s: Pick<Seat, 'uid' | 'slot'>) => `${s.uid}#${s.slot}`

/** 한 층의 근무 자리 — (gy, gx, uid) 순 */
export function seatsOf(items: readonly GridItem[]): Seat[] {
  const deskCells = new Set<string>()
  for (const it of items) if (specOf(it.itemId).kind === 'desk') for (const c of cellsOf(it)) deskCells.add(`${c.gx},${c.gy}`)
  const out: Seat[] = []
  for (const it of items) {
    if (specOf(it.itemId).kind !== 'chair') continue
    let slot = 0
    for (const s of spotsOf(it)) {
      if (s.use !== 'sit') continue
      const [dx, dy] = FACE_STEP[s.face]
      out.push({ uid: it.uid, slot: slot++, gx: s.gx, gy: s.gy, face: s.face, hasDesk: deskCells.has(`${s.gx + dx},${s.gy + dy}`) })
    }
  }
  return out.sort(bySpot)
}

/** 섬 묶기 (BFS). 섬 순서와 섬 안 순서는 (gy, gx, uid) */
export function islandsOf(seats: readonly Seat[]): Seat[][] {
  const sorted = [...seats].sort(bySpot)
  const seen = new Set<number>()
  const out: Seat[][] = []
  sorted.forEach((_, i) => {
    if (seen.has(i)) return
    seen.add(i)
    const island: Seat[] = []
    for (const queue = [i]; queue.length; ) {
      const cur = sorted[queue.shift()!]
      island.push(cur)
      sorted.forEach((o, j) => {
        if (!seen.has(j) && Math.abs(o.gx - cur.gx) + Math.abs(o.gy - cur.gy) <= ISLAND_GAP) {
          seen.add(j)
          queue.push(j)
        }
      })
    }
    out.push(island.sort(bySpot))
  })
  return out
}

const NO_TEAM = '__none__'
/** 자리 배정에서 쓰는 팀 열쇠 (팀이 없거나 없어진 팀이면 '팀 없음') */
const teamKeyOf = (s: SeatStaff, teams: readonly SeatTeam[]) => (s.teamId && teams.some((t) => t.id === s.teamId) ? s.teamId : NO_TEAM)

/** 팀별 묶음 — 순서는 예전 layoutDesks와 같음(고용 팀 → 팀 없음 → 프로젝트 팀), 팀 안은 리드 먼저·고용 순 */
export function teamGroups<S extends SeatStaff>(staff: readonly S[], teams: readonly SeatTeam[]): S[][] {
  const order = [...teams.filter((t) => t.kind === 'hired').map((t) => t.id), NO_TEAM, ...teams.filter((t) => t.kind === 'project').map((t) => t.id)]
  const groups = new Map<string, S[]>()
  for (const s of staff) {
    const key = teamKeyOf(s, teams)
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  return order.flatMap((key) => {
    const lead = teams.find((t) => t.id === key)?.leadId
    const members = (groups.get(key) ?? []).sort((a, b) => Number(b.id === lead) - Number(a.id === lead) || a.hiredAt - b.hiredAt || (a.id < b.id ? -1 : 1))
    return members.length ? [members] : []
  })
}

/** 직전 배정: 직원 id → 그때 앉은 자리 열쇠·팀 (저장하지 않는다) */
export type SeatMemory = ReadonlyMap<string, { seat: string; team: string }>

export interface SeatPlan {
  /** 직원 id → 자리 */
  seats: Map<string, Seat>
  /** 자리가 모자라 못 앉은 직원 (팀 순서) */
  standing: string[]
  /** 다음 배정에 넘길 기억 */
  memory: Map<string, { seat: string; team: string }>
}

/**
 * 직원을 자리에 앉힌다.
 * 1. prev가 있으면: 팀이 그대로이고 그 의자가 남아 있는 직원은 그 자리 그대로 (의자를 옮기면 따라간다)
 * 2. 나머지는 인원 많은 팀부터 — 같은 팀이 이미 앉은 섬 → 다 들어가는 섬 중 가장 작은 섬 → 남은 자리가 많은 섬 순.
 *    섬 안에서는 위치 순(gy, gx)으로 빈자리를 채워 팀이 붙어 앉는다
 */
export function assignSeats(seats: readonly Seat[], staff: readonly SeatStaff[], teams: readonly SeatTeam[], prev?: SeatMemory): SeatPlan {
  const islands = islandsOf(seats)
  const islandOf = new Map<string, number>()
  islands.forEach((isl, i) => isl.forEach((s) => islandOf.set(seatKey(s), i)))
  const taken = new Set<string>()
  const free = (i: number) => islands[i].filter((s) => !taken.has(seatKey(s))).length
  const plan: SeatPlan = { seats: new Map(), standing: [], memory: new Map() }
  const sit = (id: string, team: string, s: Seat) => {
    taken.add(seatKey(s))
    plan.seats.set(id, s)
    plan.memory.set(id, { seat: seatKey(s), team })
  }

  // 1. 직전 자리 지키기
  const groups = teamGroups(staff, teams).map((g, order) => ({ g, order, team: teamKeyOf(g[0], teams), rest: [] as SeatStaff[] }))
  const seatByKey = new Map(seats.map((s) => [seatKey(s), s]))
  for (const grp of groups)
    for (const m of grp.g) {
      const was = prev?.get(m.id)
      const s = was && was.team === grp.team ? seatByKey.get(was.seat) : undefined
      if (s && !taken.has(was!.seat)) sit(m.id, grp.team, s)
      else grp.rest.push(m)
    }

  // 2. 새로 앉히기
  const all = islands.map((_, i) => i)
  for (const { rest, team } of groups.filter((x) => x.rest.length).sort((a, b) => b.rest.length - a.rest.length || a.order - b.order)) {
    const home = new Map<number, number>()
    for (const [id, s] of plan.seats) {
      if (plan.memory.get(id)?.team !== team) continue
      const i = islandOf.get(seatKey(s))!
      home.set(i, (home.get(i) ?? 0) + 1)
    }
    const homes = [...home.keys()].sort((a, b) => home.get(b)! - home.get(a)! || a - b)
    const others = all.filter((i) => !home.has(i))
    const left = rest.length - homes.reduce((n, i) => n + free(i), 0)
    const fits = left > 0 ? others.filter((i) => free(i) >= left) : []
    const queue = [...homes, ...(fits.length ? [fits.sort((a, b) => free(a) - free(b) || a - b)[0]] : []), ...others.sort((a, b) => free(b) - free(a) || a - b)]
    let k = 0
    for (const i of queue)
      for (const s of islands[i]) {
        if (k >= rest.length) break
        if (!taken.has(seatKey(s))) sit(rest[k++].id, team, s)
      }
    for (; k < rest.length; k++) plan.standing.push(rest[k].id)
  }
  return plan
}

/** 기본 자리 uid 접두사 — 저장하지 않는 가상 가구 */
export const AUTO_SEAT_PREFIX = 'auto:'
export const isAutoSeat = (uid: string) => uid.startsWith(AUTO_SEAT_PREFIX)

/** 기본 자리 줄 간격: 통로 · 의자 · 책상이 3줄마다 되풀이된다 (뒤 벽 앞 gy=0이 통로라 의자에 뒤에서 들어간다) */
export const AISLE_ROWS = 3
/** 기본 자리 칸 간격: 책상 3개(6칸)마다 한 칸을 비워 앞뒤 통로를 잇는다 */
export const AISLE_COLS = 7
/** 통로를 남기는 기본 자리 위치인가 (의자 칸 기준) */
export const isAisleSlot = (gx: number, gy: number) => gy % AISLE_ROWS === 1 && gx % AISLE_COLS < AISLE_COLS - 1 && (gx % AISLE_COLS) % 2 === 0

/**
 * 자리가 need개 모자랄 때 기본 자리(책상 2×1 + 앞에 의자 1×1)를 놓을 곳을 뒤쪽 줄부터 찾는다.
 * 돌려주는 가구는 저장하지 않는 가상 가구 — uid는 의자 위치 `auto:{floor}:{gx},{gy}c|d`라 다른 기본 자리가 밀려도 이름이 그대로다.
 * prev(직전 기본 자리)를 주면 아직 놓을 수 있는 것부터 그 자리에 다시 둔다 (가구 하나 놓아도 기본 자리 직원이 그대로). 빈 칸이 없으면 찾은 만큼만.
 * 먼저 통로를 남기는 칸(AISLE_ROWS·AISLE_COLS)에만 놓고, 모자라면 남은 빈 칸에 채운다 (office-iso-spaces.md 3-5절 O3)
 */
export function autoSeats(state: FloorState, need: number, prev: readonly GridItem[] = []): GridItem[] {
  const out: GridItem[] = []
  if (need <= 0) return out
  const room = state.room ?? roomOf(state.level, state.floor)
  const view: FloorState = { ...state, owned: undefined, items: [...state.items] }
  const tryPut = (gx: number, gy: number) => {
    const id = `${AUTO_SEAT_PREFIX}${state.floor}:${gx},${gy}`
    const chair: GridItem = { uid: `${id}c`, itemId: 'chair', floor: state.floor, gx, gy, rot: 0 }
    const desk: GridItem = { uid: `${id}d`, itemId: 'desk', floor: state.floor, gx, gy: gy + 1, rot: 0 }
    // 야외 칸(테라스·현관 앞·옥상 정원)에는 기본 자리를 깔지 않는다
    if (![chair, desk].every((it) => cellsOf(it).every((c) => isIndoor(room, c.gx, c.gy)))) return
    if (!canPlace(view, desk).ok) return
    const withDesk: FloorState = { ...view, items: [...view.items, desk] }
    if (!canPlace(withDesk, chair).ok) return
    view.items = [...withDesk.items, chair]
    out.push(desk, chair)
  }
  for (const c of prev) if (c.itemId === 'chair' && isAutoSeat(c.uid) && out.length < need * 2) tryPut(c.gx, c.gy)
  // 사무실 상자 안에만 (밖에 붙은 방·복도에는 깔지 않는다)
  const { cols, rows } = boxOf(room)
  for (let gy = 0; gy < rows - 1 && out.length < need * 2; gy++) for (let gx = 0; gx < cols - 1 && out.length < need * 2; gx++) if (isAisleSlot(gx, gy)) tryPut(gx, gy)
  for (let gy = 0; gy < rows - 1 && out.length < need * 2; gy++) for (let gx = 0; gx < cols - 1 && out.length < need * 2; gx++) tryPut(gx, gy)
  return out
}

/**
 * 책상 세트: 책상(kind 'desk', 2×1) 하나와 그 책상을 보고 앉는 의자 하나 — 책상 쪽에서도 의자 쪽에서도 같은 둘을 돌려준다.
 * 책상 하나를 여러 의자가 보거나 세트가 아니면 눌린 가구 하나만 돌려준다 (옮기기를 하나씩)
 */
export function seatSetOf(items: readonly GridItem[], uid: string): GridItem[] {
  const it = items.find((g) => g.uid === uid)
  if (!it) return []
  const facing = (chair: GridItem) => facingDeskOf(items, chair)
  const kind = specOf(it.itemId).kind
  const desk = kind === 'desk' ? it : kind === 'chair' ? facing(it) : null
  if (!desk) return [it]
  const chairs = items.filter((c) => c.floor === desk.floor && specOf(c.itemId).kind === 'chair' && facing(c)?.uid === desk.uid)
  return chairs.length === 1 && cellsOf(desk).length === 2 ? [desk, chairs[0]] : [it]
}

/** 의자가 보고 앉는 책상 (의자 앉는 자리 바로 앞 칸을 차지한 책상) */
function facingDeskOf(items: readonly GridItem[], chair: GridItem): GridItem | null {
  const s = spotsOf(chair).find((p) => p.use === 'sit')
  if (!s) return null
  const [dx, dy] = FACE_STEP[s.face]
  return items.find((d) => d.floor === chair.floor && specOf(d.itemId).kind === 'desk' && cellsOf(d).some((c) => c.gx === s.gx + dx && c.gy === s.gy + dy)) ?? null
}

/** 세트 의자를 그리는 자리: 책상 가운데에서 의자 쪽으로 이만큼(칸) — 1이면 원래 줄, 작을수록 책상에 붙는다 */
const SEAT_BACK = 1
/** 책상 긴 변을 따라 옮기는 몫 — 1이면 화면에서 책상 가운데 바로 위(모니터 왼쪽 뒤로 보였다), 0.5면 모니터 바로 앞, 0.25·0.125로 조금씩 더 오른쪽 (12-08 대표 요청 세 번) */
const SEAT_ALONG = 0.125
/** 돌려서 의자가 책상 앞(화면 쪽, 보는 방향 ↖·↗)에 올 때의 몫 — 반대쪽 책상 그림은 모니터·키보드가 긴 변 가운데라
 *  SEAT_ALONG을 그대로 쓰면 의자가 책상 끝 빈자리 앞에 앉는다. 키보드 바로 앞이 되게 더 민다 (12-09 대표 지적, 73절) */
const SEAT_ALONG_FRONT = 0.625

/**
 * 책상 세트 의자·앉은 직원을 옮겨 그리는 칸 거리 [gx, gy] — 모니터 바로 앞(화면에서 모니터 뒷면 바로 뒤)에 오게 한다.
 * 의자 칸은 2칸 책상의 한쪽 끝이라 그대로 그리면 화면에서 모니터 옆으로 비껴 보인다. 목표 = 책상 가운데 + 의자 쪽 SEAT_BACK칸,
 * 긴 변 방향은 그 SEAT_ALONG배. 세트가 아니면(책상 없음·의자 여럿) [0, 0].
 * 그리기만 옮기고 칸·길·자리 배정·깊이 순서는 그대로 (12-08 이디자 재검수)
 */
export function seatNudgeOf(items: readonly GridItem[], chair: GridItem): [number, number] {
  const desk = facingDeskOf(items, chair)
  if (!desk || seatSetOf(items, chair.uid).length !== 2) return [0, 0]
  const s = spotsOf(chair).find((p) => p.use === 'sit')!
  const [fx, fy] = FACE_STEP[s.face]
  const cells = cellsOf(desk)
  const mid = (k: 'gx' | 'gy') => cells.reduce((a, c) => a + c[k], 0) / cells.length
  // 의자 쪽 = −(보는 방향). 보는 축은 SEAT_BACK칸 뒤로, 긴 변 축은 그 SEAT_ALONG배 (1이면 화면 x가 책상 가운데와 같다)
  const k = -(fx + fy) * SEAT_BACK
  const share = s.face === 1 || s.face === 2 ? SEAT_ALONG_FRONT : SEAT_ALONG
  const along = (axis: number) => (axis ? k : k * share)
  return [mid('gx') + along(fx) - s.gx, mid('gy') + along(fy) - s.gy]
}

type SetPose = Pick<GridItem, 'itemId' | 'gx' | 'gy' | 'rot'>

/** 책상 세트를 한 덩어리로 90°씩 돌린다 (dir 1 = 시계 방향). 둘을 감싼 칸 상자의 왼쪽 위를 그대로 두고 돌려, 의자는 계속 책상을 본다 */
export function rotateSeatSet<D extends SetPose, C extends SetPose>(desk: D, chair: C, dir: 1 | -1): [D, C] {
  const all = [...cellsOf(desk), ...cellsOf(chair)]
  const x0 = Math.min(...all.map((c) => c.gx))
  const y0 = Math.min(...all.map((c) => c.gy))
  let depth = Math.max(...all.map((c) => c.gy)) - y0 + 1
  let width = Math.max(...all.map((c) => c.gx)) - x0 + 1
  // 상자 안 칸 (x, y) → 한 번 돌리면 (depth-1-y, x) — furniture.ts rotate와 같은 식
  let poses = [desk, chair].map((p) => ({ cells: cellsOf(p).map((c) => [c.gx - x0, c.gy - y0] as [number, number]), rot: p.rot }))
  for (let i = 0; i < (dir === 1 ? 1 : 3); i++) {
    const d = depth
    poses = poses.map((p) => ({ cells: p.cells.map(([x, y]) => [d - 1 - y, x] as [number, number]), rot: ((p.rot + 1) % 4) as Rot }))
    ;[width, depth] = [depth, width]
  }
  const at = (p: SetPose, i: number) => ({ ...p, gx: x0 + Math.min(...poses[i].cells.map(([x]) => x)), gy: y0 + Math.min(...poses[i].cells.map(([, y]) => y)), rot: poses[i].rot })
  return [at(desk, 0) as D, at(chair, 1) as C]
}
