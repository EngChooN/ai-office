// 새 사무실 파티션 ㄴ자 이음 규칙 (tech-design.md 6절 · design-spec.md 4-4) — 0단계 시험, 앱 본 화면은 아직 쓰지 않는다 (정리드 2026-12-18)
// 이웃 4방향(북·동·남·서)에 "같은 높이" 파티션(또는 방 벽)이 있으면 1·2·4·8 비트를 켜 0~15 숫자를 만들고,
// 그 숫자로 그릴 조각 목록을 고른다. 그림 방식은 두 가지: layered(기둥 1 + 팔 4 겹침) · full16(숫자마다 한 장).
// 화면 방향(toWorld 기준): 북 = gy-1 = 오른쪽 위, 동 = gx+1 = 오른쪽 아래, 남 = gy+1 = 왼쪽 아래, 서 = gx-1 = 왼쪽 위.

export const DIRS = ['n', 'e', 's', 'w'] as const
export type Dir = (typeof DIRS)[number]
export const BIT: Record<Dir, number> = { n: 1, e: 2, s: 4, w: 8 }
export const STEP: Record<Dir, readonly [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }
export const OPP: Record<Dir, Dir> = { n: 's', e: 'w', s: 'n', w: 'e' }
/** 화면 위쪽으로 뻗는 방향(먼저 그림) — 북(오른쪽 위)·서(왼쪽 위) */
export const UP_DIRS: readonly Dir[] = ['n', 'w']
export const DOWN_DIRS: readonly Dir[] = ['e', 's']

export type PartHeight = 'low' | 'tall'
/** 혼자 서 있을 때만 쓰는 방향: 0 = 남북 줄(북·남 팔), 1 = 동서 줄(동·서 팔) */
export type SoloRot = 0 | 1

export interface Partition {
  gx: number
  gy: number
  height: PartHeight
  /** 재질 — 높이가 같으면 재질이 달라도 이어지고, 만나는 자리에 중립 기둥 */
  material: string
  rot?: SoloRot
}

export interface JoinWorld {
  at(gx: number, gy: number): Partition | undefined
  /** (gx,gy) 칸의 dir 쪽 변이 방 벽인가 — 벽도 이웃으로 친다(4-4의 5번) */
  wallAt?(gx: number, gy: number, dir: Dir): boolean
}

export type Shape = 'single' | 'end' | 'straight' | 'corner' | 'tee' | 'cross'

const bitCount = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1)
export const dirsOf = (mask: number): Dir[] => DIRS.filter((d) => mask & BIT[d])

/** 0~15 숫자 — 같은 높이의 이웃 파티션, 또는 벽(그 쪽에 파티션이 없을 때) */
export function joinMask(world: JoinWorld, p: Partition): number {
  let mask = 0
  for (const d of DIRS) {
    const [dx, dy] = STEP[d]
    const n = world.at(p.gx + dx, p.gy + dy)
    if (n ? n.height === p.height : world.wallAt?.(p.gx, p.gy, d)) mask |= BIT[d]
  }
  return mask
}

export function shapeOf(mask: number): Shape {
  const c = bitCount(mask & 15)
  if (c === 0) return 'single'
  if (c === 1) return 'end'
  if (c === 2) return mask === (BIT.n | BIT.s) || mask === (BIT.e | BIT.w) ? 'straight' : 'corner'
  return c === 3 ? 'tee' : 'cross'
}

export type Piece =
  | { kind: 'arm'; dir: Dir }
  /** at = 'c' 칸 가운데, 방향 = 그 쪽 변 가운데. neutral = 재질이 다른 이웃과 만나는 자리(중립 색) */
  | { kind: 'post'; at: 'c' | Dir; neutral?: boolean }
  /** full16 방식: 숫자 하나에 그림 한 장 (혼자일 때는 rot로 두 장) */
  | { kind: 'full'; mask: number; rot: SoloRot }

export type ArtMode = 'layered' | 'full16'

/** 팔이 뻗는 방향 — 혼자·끝 조각도 한 칸을 꽉 채운 판(4-4: 반 칸 판 금지) */
export function armsOf(mask: number, rot: SoloRot = 0): Dir[] {
  const ds = dirsOf(mask)
  if (ds.length === 0) return rot === 0 ? ['n', 's'] : ['e', 'w']
  if (ds.length === 1) return [ds[0], OPP[ds[0]]]
  return ds
}

/** 기둥 자리 — 꺾이는 자리(ㄴ·T·십자)는 가운데, 끝 조각은 빈 쪽 끝, 혼자면 양 끝, 일자 가운데 칸은 기둥 없음 */
export function postsOf(mask: number, rot: SoloRot = 0): ('c' | Dir)[] {
  const shape = shapeOf(mask)
  if (shape === 'single') return rot === 0 ? ['n', 's'] : ['e', 'w']
  if (shape === 'end') return [OPP[dirsOf(mask)[0]]]
  if (shape === 'straight') return []
  return ['c']
}

/**
 * 한 칸에서 그릴 조각과 순서. 화면 위쪽으로 뻗는 팔 → 화면 아래쪽 팔 → 기둥.
 * 기획서 4-4는 "위 팔 → 기둥 → 아래 팔"이었으나, 시험해 보니 기둥(폭 4)이 판보다 넓어 아래 팔에 덮이면 기둥이 사라지고
 * 윗부분만 검은 홈처럼 삐져나왔다. 기둥은 팔이 시작되는 자리라 앞에 그려도 가려짐이 맞다 → 기둥을 마지막에 (정리드 12-18).
 * neutralEdges: 재질이 다른 이웃과 만나는 변. 두 칸이 같은 변에 두 번 그리지 않도록 뒤쪽 이웃과 만나는 변(북·서)만 이 칸이 그린다.
 */
export function piecesOf(mask: number, mode: ArtMode, rot: SoloRot = 0, neutralEdges: readonly Dir[] = []): Piece[] {
  const neutral: Piece[] = neutralEdges.filter((d) => UP_DIRS.includes(d)).map((d) => ({ kind: 'post', at: d, neutral: true }))
  if (mode === 'full16') return [{ kind: 'full', mask: mask & 15, rot: mask & 15 ? 0 : rot }, ...neutral]
  const arms = armsOf(mask, rot)
  const posts = postsOf(mask, rot)
  const out: Piece[] = []
  for (const d of UP_DIRS) if (arms.includes(d)) out.push({ kind: 'arm', dir: d })
  for (const d of DOWN_DIRS) if (arms.includes(d)) out.push({ kind: 'arm', dir: d })
  for (const at of posts) out.push({ kind: 'post', at })
  return [...out, ...neutral]
}

/** 재질이 다른 같은 높이 이웃이 있는 변 */
export function neutralEdgesOf(world: JoinWorld, p: Partition): Dir[] {
  return DIRS.filter((d) => {
    const [dx, dy] = STEP[d]
    const n = world.at(p.gx + dx, p.gy + dy)
    return !!n && n.height === p.height && n.material !== p.material
  })
}

/** 놓기·빼기 뒤 다시 계산할 칸 = 그 칸 + 네 이웃 (4-4의 7번, 6-3) */
export const affectedCells = (gx: number, gy: number): [number, number][] => [[gx, gy], ...DIRS.map((d): [number, number] => [gx + STEP[d][0], gy + STEP[d][1]])]

/** 그리는 순서 — 화면 뒤(위)쪽 칸부터 */
export const paintOrder = (a: { gx: number; gy: number }, b: { gx: number; gy: number }) => a.gx + a.gy - (b.gx + b.gy) || a.gx - b.gx

/** 목록 → 칸 찾기 */
export function worldOf(list: readonly Partition[], wallAt?: JoinWorld['wallAt']): JoinWorld {
  const m = new Map(list.map((p) => [`${p.gx},${p.gy}`, p]))
  return { at: (gx, gy) => m.get(`${gx},${gy}`), wallAt }
}

/** 한 칸의 계산 결과 (그리기·미리보기 공통) */
export interface Solved {
  p: Partition
  mask: number
  shape: Shape
  pieces: Piece[]
}
export function solve(world: JoinWorld, list: readonly Partition[], mode: ArtMode): Solved[] {
  return [...list].sort(paintOrder).map((p) => {
    const mask = joinMask(world, p)
    return { p, mask, shape: shapeOf(mask), pieces: piecesOf(mask, mode, p.rot ?? 0, neutralEdgesOf(world, p)) }
  })
}
