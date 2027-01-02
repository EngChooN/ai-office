// 3D 사무실 창의 자리 계산 (화면 없이 시험: scripts/windowRects.test.mts). 좌표는 창이 떠 있는 판(Stage) 안 px
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
/** 창이 놓일 수 있는 판. top·bottom은 사무실 위 단추 줄·아래 메뉴가 차지한 높이 — 저절로 놓을 때만 비킨다 */
export interface Stage {
  w: number
  h: number
  top: number
  bottom: number
}
export type Edge = 'l' | 'r' | 'b' | 'bl' | 'br'
/** 끌어다 놓으면 붙는 곳: 왼쪽·오른쪽 반, 맨 위(최대화) */
export type Side = 'l' | 'r' | 'top'

export const MIN_W = 340
export const MIN_H = 300
/** 저절로 놓을 때 가장 큰 높이 */
const PLACE_H = 760
const GAP = 12
/** 겹칠 수밖에 없을 때 앞 창의 제목 줄이 보이게 비키는 거리 */
const STEP = 36
/** 끌던 손이 판 끝에서 이만큼 안이면 반쪽에 붙는다 */
const SNAP_AT = 20
/** 손이 윗줄에 닿으면 최대화 */
const SNAP_TOP = 8

const clamp = (n: number, min: number, max: number) => Math.round(Math.min(Math.max(n, min), Math.max(min, max)))

/** 저절로 놓을 때 쓰는 자리 (위 단추 줄과 아래 메뉴 사이) */
const roomOf = (s: Stage): Rect => ({ x: GAP, y: s.top, w: Math.max(0, s.w - GAP * 2), h: Math.max(0, s.h - s.top - s.bottom) })

/** 최대화: 윗줄 단추 바로 밑부터 아래 메뉴 테두리까지, 양옆 여백 없이 (01-02 대표). s.top은 아래 메뉴와 두던 틈과 같다 */
export const maxRect = (s: Stage): Rect => ({ x: 0, y: 0, w: s.w, h: s.h - s.bottom + s.top })

/** 창 밖으로 밀어 두어도 제목 줄이 이만큼은 남는다 */
const KEEP_X = 120
const KEEP_Y = 56

/** 크기는 판 안으로, 자리는 옆·아래로 조금 나가도 되지만 제목 줄을 다시 잡을 수 있게 맞춘다 */
export function fitRect(r: Rect, s: Stage): Rect {
  const w = clamp(r.w, Math.min(MIN_W, s.w), s.w)
  const h = clamp(r.h, Math.min(MIN_H, s.h), s.h)
  return { x: clamp(r.x, KEEP_X - w, s.w - KEEP_X), y: clamp(r.y, 0, s.h - KEEP_Y), w, h }
}

/** 저절로 놓을 때는 통째로 판 안에 */
function insideRect(r: Rect, s: Stage): Rect {
  const f = fitRect(r, s)
  return { ...f, x: clamp(f.x, 0, s.w - f.w), y: clamp(f.y, 0, s.h - f.h) }
}

const overlapArea = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** 새 창 자리: 오른쪽 끝부터 빈 곳을 찾고, 없으면 가장 덜 가리는 곳, 반 넘게 가리게 되면 조금씩 비켜 겹친다 */
export function placeRect(width: number, others: readonly Rect[], s: Stage, height = PLACE_H): Rect {
  const room = roomOf(s)
  const size = { w: Math.min(width, room.w), h: Math.min(height, room.h) }
  const right = room.x + room.w - size.w
  const spots = [right, ...others.flatMap((o) => [o.x - GAP - size.w, o.x + o.w + GAP]), room.x].filter((x) => x >= room.x && x <= right)
  // 덜 가리는 자리부터 (같으면 오른쪽부터). 다른 창과 똑같은 자리는 뺀다 — 뒤 창이 안 보인다
  const hidden = (r: Rect) => others.reduce((sum, o) => sum + overlapArea(r, o), 0)
  const best = spots
    .map((x) => ({ x, y: room.y, ...size }))
    .filter((r) => !others.some((o) => Math.abs(o.x - r.x) < STEP / 2 && Math.abs(o.y - r.y) < STEP / 2))
    .toSorted((p, q) => hidden(p) - hidden(q))[0]
  if (best && hidden(best) < (size.w * size.h) / 2) return insideRect(best, s)
  // 오른쪽 위에서 조금씩 비켜 가며, 다른 창의 제목 줄과 같은 자리가 아닌 곳. 왼쪽 끝이나 바닥에 닿으면 다시 처음부터
  const steps = Math.max(1, Math.floor(Math.min((right - room.x) / STEP, (room.h - MIN_H) / STEP)) + 1)
  const at = (k: number) => ({ x: right - STEP * (k % steps), y: room.y + STEP * (k % steps) })
  let k = 1
  while (k < steps && others.some((o) => Math.abs(o.x - at(k).x) < STEP / 2 && Math.abs(o.y - at(k).y) < STEP / 2)) k++
  const { x, y } = at(k)
  return insideRect({ x, y, w: size.w, h: Math.min(size.h, room.y + room.h - y) }, s)
}

/** 창 정리: 오른쪽부터 두 줄까지 겹치지 않게 채우고, 남는 왼쪽은 사무실이 보이게 둔다. 돌려주는 차례는 받은 차례 */
export function tidyRects(widths: readonly number[], s: Stage): Rect[] {
  const n = widths.length
  if (!n) return []
  const room = roomOf(s)
  const perCol = n <= 2 ? 1 : 2
  const maxCols = Math.max(1, Math.floor((room.w + GAP) / (MIN_W + GAP)))
  const cols = Math.min(Math.ceil(n / perCol), maxCols)
  const rows = Math.ceil(n / cols)
  const fitW = (room.w - GAP * (cols - 1)) / cols
  const out: Rect[] = []
  let right = room.x + room.w
  for (let c = 0; c < cols; c++) {
    const mine = widths.slice(c * rows, (c + 1) * rows)
    if (!mine.length) break
    const w = Math.round(Math.min(Math.max(...mine), fitW))
    const h = (room.h - GAP * (mine.length - 1)) / mine.length
    mine.forEach((_, i) => out.push(insideRect({ x: right - w, y: room.y + i * (h + GAP), w, h }, s)))
    right -= w + GAP
  }
  return out
}

/** 끌던 손이 판의 왼쪽·오른쪽 끝에 닿았는지 */
export const snapSide = (pointerX: number, pointerY: number, s: Stage): Side | null => (pointerX <= SNAP_AT ? 'l' : pointerX >= s.w - SNAP_AT ? 'r' : pointerY <= SNAP_TOP ? 'top' : null)
export const snapRect = (side: Side, s: Stage): Rect => (side === 'top' ? maxRect(s) : halfRect(side, s))
export function halfRect(side: 'l' | 'r', s: Stage): Rect {
  const room = roomOf(s)
  const w = Math.round((room.w - GAP) / 2)
  return insideRect({ x: side === 'l' ? room.x : room.x + room.w - w, y: room.y, w, h: room.h }, s)
}

/** 가장자리를 끌어 크기를 바꾼다. 반대쪽 변은 그 자리에 둔다 */
export function resizeRect(r: Rect, edge: Edge, dx: number, dy: number, s: Stage): Rect {
  const out = { ...r }
  if (edge.includes('r')) out.w = clamp(r.w + dx, MIN_W, Math.max(r.w, s.w - r.x))
  if (edge.includes('l')) {
    out.w = clamp(r.w - dx, MIN_W, Math.max(r.w, r.x + r.w))
    out.x = r.x + r.w - out.w
  }
  if (edge.includes('b')) out.h = clamp(r.h + dy, MIN_H, Math.max(r.h, s.h - r.y))
  return out
}
