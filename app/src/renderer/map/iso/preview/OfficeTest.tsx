// 새 사무실 1단계 장면 — 내부 한 방 조립 + 리본 직원 행동 (iso-preview.html?office=1, 정리드 2026-12-18)
// 그림: studio-two/*.png (이디자, 노을 작업실 2배 해상도) — 코드로 새로 그리지 않고 README 기준점대로 붙이기만 한다.
// 직원: studio-two/staff/*.png 동작 시트(걷기·앉기·일하기·수다·커피)를 그대로 잘라 쓴다. 수다의 말줄임표·커피 컵은 그림에 들어 있다.
// 크기는 모두 배율 상수 SCALE(1배 격자 64×32 기준의 몇 배인가)에서 나온다. 그림 해상도를 바꾸면 SCALE과 ANCHOR 표만 고친다.
// 앱 본 사무실 코드는 건드리지 않는다. 시험 화면 전용.
import { useEffect, useRef, useState } from 'react'

// ── 배율 ────────────────────────────────────────────────────────────────
/** 그림 배율. 1배 격자(바닥 64×32, 벽 높이 72)를 기준으로 studio-two는 2배 */
const SCALE = 2
/** 1배 기준 픽셀 값을 지금 그림 배율로 */
const px = (n: number) => n * SCALE

// ── 그림 ────────────────────────────────────────────────────────────────
const ART_URLS = import.meta.glob<string>('../studio-two/*.png', { eager: true, query: '?url', import: 'default' })
const STAFF_URLS = import.meta.glob<string>('../studio-two/staff/*.png', { eager: true, query: '?url', import: 'default' })
type Art = Record<string, HTMLImageElement>
const baseName = (path: string) => path.split('/').pop()!.replace('.png', '')
async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}
async function loadArt(): Promise<Art> {
  const out: Art = {}
  await Promise.all(
    Object.entries(ART_URLS).map(async ([path, url]) => {
      // walk-se.png는 README상 비교용이라 쓰지 않는다
      if (baseName(path) !== 'walk-se') out[baseName(path)] = await loadImage(url)
    }),
  )
  return out
}
/** studio-two/README.md 기준점 표 (그림 좌상단 기준 픽셀) */
const ANCHOR: Record<string, [number, number]> = {
  floor: [64, 32],
  wall: [0, 144],
  window: [60, 72],
  desk: [74, 81],
  chair: [28, 69],
  monitor: [25, 46],
  plant: [29, 76],
  kettle: [16, 32],
  sofa: [80, 94],
  'tv-off': [52, 68],
  'tv-on': [52, 68],
  'panel-n': [44, 104],
  'panel-w': [44, 104],
  'panel-e': [44, 104],
  'panel-s': [44, 104],
  'panel-w-join': [44, 104],
  'panel-s-join': [44, 104],
  'panel-post': [44, 104],
  'panel-l': [44, 104],
}
/** 책상 상판 중앙 = 기준점에서 위로 (README: 기준점 74,81 · 상판 중앙 74,37) */
const DESK_TOP = ANCHOR.desk[1] - 37

// ── 방 ──────────────────────────────────────────────────────────────────
// 칸 (gx, gy): gx+ = 화면 오른쪽 아래(SE), gy+ = 왼쪽 아래(SW). 벽은 gy=0 위쪽(오른쪽 벽)·gx=0 위쪽(왼쪽 벽)
const W = 8
const D = 7
const TW = px(32) // 칸 반폭 (바닥 128의 절반)
const TH = px(16) // 칸 반높이 (바닥 64의 절반)
const ORIGIN = { x: D * TW + px(8), y: px(72) + TH + px(24) }
const iso = (gx: number, gy: number) => ({ x: ORIGIN.x + (gx - gy) * TW, y: ORIGIN.y + (gx + gy) * TH })
const VIEW = { w: (W + D) * TW + px(16), h: ORIGIN.y + (W + D - 1) * TH + TH + px(12) }

// ── 직원 그림 (studio-two/staff/README.md) ─────────────────────────────
type Dir = 'south-east' | 'north-east' | 'north-west' | 'south-west'
type Act = 'idle' | 'walk' | 'sit' | 'work' | 'stand' | 'chat' | 'coffee'
/** 한 칸 144×144, 발밑 기준점 (72,114) */
const CELL = 144
const FOOT = { x: 72, y: 114 }
/** 시트 행 순서: 위부터 남동·북동·북서·남서 */
const DIR_ROW: Record<Dir, number> = { 'south-east': 0, 'north-east': 1, 'north-west': 2, 'south-west': 3 }
/** 동작 → 시트. stand는 앉기를 거꾸로, idle은 걷기 첫 장(README: 걷기 첫 장에서 전환) */
const ACT: Record<Act, { sheet: string; frames: number; loop: boolean; reverse?: boolean; still?: boolean }> = {
  idle: { sheet: 'walk', frames: 1, loop: true, still: true },
  walk: { sheet: 'walk', frames: 9, loop: true },
  sit: { sheet: 'seat', frames: 4, loop: false },
  stand: { sheet: 'seat', frames: 4, loop: false, reverse: true },
  work: { sheet: 'work', frames: 6, loop: true },
  chat: { sheet: 'chat', frames: 6, loop: true },
  coffee: { sheet: 'coffee', frames: 6, loop: true },
}
/** 쓰는 동작의 시트만 불러온다. 시트는 직원끼리 함께 쓰므로 사람 수와 무관하게 한 벌(최대 124칸, 약 9.8MiB) */
async function loadStaff(acts: Iterable<Act>): Promise<Art> {
  const need = new Set([...acts].map((a) => ACT[a].sheet))
  const out: Art = {}
  await Promise.all(
    Object.entries(STAFF_URLS).map(async ([path, url]) => {
      if (need.has(baseName(path))) out[baseName(path)] = await loadImage(url)
    }),
  )
  return out
}
const frameCount = (a: Act) => ACT[a].frames
function drawStaff(ctx: CanvasRenderingContext2D, sheets: Art, act: Act, dir: Dir, n: number, x: number, y: number) {
  const a = ACT[act]
  const col = a.still ? 0 : a.reverse ? a.frames - 1 - n : n
  ctx.drawImage(sheets[a.sheet], col * CELL, DIR_ROW[dir] * CELL, CELL, CELL, Math.round(x - FOOT.x), Math.round(y - FOOT.y), CELL, CELL)
}

type Pt = [number, number]
const DESKS: Pt[] = [
  [2, 2],
  [4, 2],
  [3, 5],
]
/** 의자 그림은 북서를 본다 → 의자는 책상(모니터) 남동쪽 한 칸, 앉으면 북서를 보고 일한다 */
const CHAIRS: Pt[] = DESKS.map(([x, y]) => [x + 1, y])
const COFFEE_DESK: Pt = [0, 4]
const COFFEE_SPOT: Pt = [1, 4]
const SOFA: Pt = [6, 1]
const SOFA_SEATS: Pt[] = [
  [6, 1],
  [7, 1],
]
const PLANTS: Pt[] = [
  [0, 0],
  [0, 6],
  [7, 6],
]
/** 칸막이: 업무 자리와 휴게 쪽 사이, gx=5 줄 (gy 3~5) */
const PANEL_LINE: Pt[] = [
  [5, 3],
  [5, 4],
  [5, 5],
]
const CHAT_SPOTS: { at: Pt; dir: Dir }[] = [
  { at: [6, 4], dir: 'south-east' },
  { at: [7, 4], dir: 'north-west' },
]
/**
 * 앉은 직원의 발 기준점을 좌석 칸 중심에서 얼마나 옮길지(그림 픽셀). 의자 좌판은 기준점보다 27 위,
 * 앉은 엉덩이는 발 기준점에서 북서 (+10,−13). 의자는 북서 방향 그림뿐이라 책상 자리는 북서로만 앉는다.
 */
const SEAT: Record<'chair' | 'sofa', Partial<Record<Dir, [number, number]>>> = {
  chair: { 'north-west': [-10 - 32, -14 - 16] },
  sofa: { 'south-west': [-32, -4] },
}
/** 소파 자리별 추가 이동: 소파(160폭)는 두 칸 경계에 놓여 칸 중심이 쿠션과 어긋난다. 두 자리가 소파 중심에서 긴 축으로 ±(22,11)에 오도록 맞춘 값 */
const SOFA_SHIFT: [number, number][] = [
  [42, 21],
  [22, 11],
]
/** 의자 그림을 칸 중심에서 책상 쪽(북서)으로 당기는 양 — 칸막이 팔과 같은 (32,16) 한 걸음 */
const CHAIR_PULL: [number, number] = [-32, -16]
/** 앉은 직원은 좌석 칸 가구보다 뒤(의자 등받이가 앞), 소파는 앞 */
const SEAT_Z = 0.5
const CHAIR_Z = 0.6
const key = ([x, y]: Pt) => `${x},${y}`
const BLOCKED = new Set<string>([
  ...DESKS.map(key),
  ...CHAIRS.map(key),
  key(COFFEE_DESK),
  ...SOFA_SEATS.map(key),
  ...PLANTS.map(key),
  ...PANEL_LINE.map(key),
])
const inRoom = ([x, y]: Pt) => x >= 0 && y >= 0 && x < W && y < D

/** 너비 우선 길찾기 (4방향). 도착 칸은 막혀 있어도 된다(의자·소파) */
function findPath(from: Pt, to: Pt): Pt[] {
  const goal = key(to)
  const prev = new Map<string, string | null>([[key(from), null]])
  const q: Pt[] = [from]
  while (q.length) {
    const cur = q.shift()!
    if (key(cur) === goal) break
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx: Pt = [cur[0] + dx, cur[1] + dy]
      const k = key(nx)
      if (!inRoom(nx) || prev.has(k)) continue
      if (BLOCKED.has(k) && k !== goal) continue
      prev.set(k, key(cur))
      q.push(nx)
    }
  }
  if (!prev.has(goal)) return []
  const out: Pt[] = []
  for (let k: string | null = goal; k && k !== key(from); k = prev.get(k) ?? null) out.unshift(k.split(',').map(Number) as Pt)
  return out
}
const dirOf = (dx: number, dy: number): Dir =>
  dx > 0 ? 'south-east' : dx < 0 ? 'north-west' : dy > 0 ? 'south-west' : 'north-east'

// ── 직원 ────────────────────────────────────────────────────────────────
/** 직원 수. 지금 그림은 한 사람(리본 직원)뿐이라 모두 같은 모습이다 */
const CREW = 5
const ACTIONS: Act[] = ['idle', 'walk', 'sit', 'work', 'stand', 'chat', 'coffee']

type Spot = 'desk0' | 'desk1' | 'desk2' | 'sofa0' | 'sofa1' | 'coffee' | 'chat0' | 'chat1'
type Task = { spot: Spot; ticks: number } | { spot: 'wander'; ticks: number }
/** 직원마다 반복할 일정 (틱 = 100ms) */
const PLANS: Task[][] = [
  [{ spot: 'desk0', ticks: 60 }, { spot: 'coffee', ticks: 40 }],
  [{ spot: 'chat0', ticks: 80 }, { spot: 'desk1', ticks: 100 }, { spot: 'wander', ticks: 10 }],
  [{ spot: 'chat1', ticks: 80 }, { spot: 'wander', ticks: 15 }, { spot: 'coffee', ticks: 40 }, { spot: 'sofa1', ticks: 60 }],
  [{ spot: 'sofa0', ticks: 90 }, { spot: 'wander', ticks: 10 }, { spot: 'coffee', ticks: 40 }],
  [{ spot: 'desk2', ticks: 120 }, { spot: 'wander', ticks: 10 }, { spot: 'chat0', ticks: 50 }],
]
const START: Pt[] = [
  [2, 4],
  [4, 4],
  [6, 5],
  [6, 2],
  [3, 4],
]
function spotOf(s: Spot): { at: Pt; dir: Dir; seat: boolean } {
  if (s.startsWith('desk')) return { at: CHAIRS[Number(s[4])], dir: 'north-west', seat: true }
  if (s.startsWith('sofa')) return { at: SOFA_SEATS[Number(s[4])], dir: 'south-west', seat: true }
  if (s.startsWith('chat')) {
    const c = CHAT_SPOTS[Number(s[4])]
    return { at: c.at, dir: c.dir, seat: false }
  }
  return { at: COFFEE_SPOT, dir: 'north-west', seat: false }
}

interface Staff {
  at: Pt
  path: Pt[]
  /** 지금 칸에서 다음 칸까지 간 비율 0~1 */
  frac: number
  act: Act
  dir: Dir
  n: number
  plan: Task[]
  step: number
  /** 지금 자리에서 남은 틱 */
  left: number
  spot: Spot | 'wander' | null
  /** 수다 자리에서 짝을 기다린 틱 */
  waited: number
  /** 자리 도착 뒤 할 동작 순서 */
  phase: 'go' | 'sit' | 'stay' | 'stand' | 'free'
}
const taken = new Map<Spot, number>()

function nextTask(s: Staff, i: number) {
  for (let tries = 0; tries < s.plan.length; tries++) {
    s.step = (s.step + 1) % s.plan.length
    const t = s.plan[s.step]
    if (t.spot !== 'wander' && taken.has(t.spot) && taken.get(t.spot) !== i) continue
    if (s.spot && s.spot !== 'wander' && taken.get(s.spot) === i) taken.delete(s.spot)
    s.spot = t.spot
    s.left = t.ticks
    let dest: Pt
    if (t.spot === 'wander') {
      const free: Pt[] = []
      for (let x = 1; x < W; x++) for (let y = 1; y < D; y++) if (!BLOCKED.has(key([x, y]))) free.push([x, y])
      dest = free[(i * 7 + s.step * 13 + Math.floor(performance.now() / 997)) % free.length]
    } else {
      taken.set(t.spot, i)
      dest = spotOf(t.spot).at
    }
    s.path = findPath(s.at, dest)
    s.phase = 'go'
    s.act = s.path.length ? 'walk' : 'idle'
    s.n = 0
    s.frac = 0
    s.waited = 0
    return
  }
}

const CHAT_WAIT_MAX = 60
let crew: Staff[] = []
/** 맞은편 수다 자리에 짝이 와 서 있나 */
function partnerHere(s: Staff): boolean {
  const other = s.spot === 'chat0' ? 'chat1' : 'chat0'
  return crew.some((o) => o !== s && o.spot === other && o.phase === 'stay')
}

function tickStaff(s: Staff, i: number) {
  const len = frameCount(s.act)
  s.n = ACT[s.act].loop ? (s.n + 1) % len : Math.min(s.n + 1, len - 1)
  const oneShotDone = !ACT[s.act].loop && s.n === len - 1
  if (s.phase === 'go') {
    if (s.path.length) {
      const nx = s.path[0]
      s.dir = dirOf(nx[0] - s.at[0], nx[1] - s.at[1])
      s.act = 'walk'
      s.frac += 1 / 6
      if (s.frac >= 1 - 1e-6) {
        s.at = s.path.shift()!
        s.frac = 0
      }
      return
    }
    // 도착
    if (s.spot && s.spot !== 'wander') {
      const sp = spotOf(s.spot)
      s.dir = sp.dir
      if (sp.seat) {
        s.phase = 'sit'
        s.act = 'sit'
        s.n = 0
        return
      }
    }
    s.phase = 'stay'
    s.act = s.spot === 'coffee' ? 'coffee' : 'idle'
    s.n = 0
    return
  }
  if (s.phase === 'sit') {
    if (oneShotDone) {
      s.phase = 'stay'
      s.act = s.spot?.startsWith('desk') ? 'work' : 'sit' // 소파는 앉은 자세 유지
      s.n = s.act === 'sit' ? frameCount('sit') - 1 : 0
    }
    return
  }
  if (s.phase === 'stay') {
    // 수다는 짝이 맞은편에 와야 시간을 센다 (짝을 너무 오래 기다리면 포기)
    if (s.spot?.startsWith('chat')) {
      const here = partnerHere(s)
      if (s.act !== (here ? 'chat' : 'idle')) {
        s.act = here ? 'chat' : 'idle'
        s.n = 0
      }
      if (!here && ++s.waited < CHAT_WAIT_MAX) return
    }
    if (--s.left > 0) return
    const seated = s.spot !== 'wander' && s.spot && spotOf(s.spot).seat
    if (seated) {
      s.phase = 'stand'
      s.act = 'stand'
      s.n = 0
      return
    }
    nextTask(s, i)
    return
  }
  if (s.phase === 'stand') {
    if (oneShotDone) {
      // 의자 칸은 막힌 칸이라 한 칸 앞으로 비켜선다
      s.act = 'idle'
      nextTask(s, i)
    }
  }
}

// ── 그리기 ──────────────────────────────────────────────────────────────
interface Drawable {
  z: number
  draw: (ctx: CanvasRenderingContext2D) => void
}
function put(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, name: string, x: number, y: number, flip = false) {
  const [ax, ay] = ANCHOR[name] ?? [0, 0]
  if (!flip) return ctx.drawImage(img, Math.round(x - ax), Math.round(y - ay))
  ctx.save()
  ctx.translate(Math.round(x + ax), Math.round(y - ay))
  ctx.scale(-1, 1)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

/** 바닥·벽·창 (움직이지 않는 뒤판) — 한 번 그려 둔다 */
function drawBack(art: Art): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = VIEW.w
  c.height = VIEW.h
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  // 오른쪽 벽: 칸 (gx,0)의 위 꼭짓점이 벽 조각 왼쪽 아래
  for (let gx = 0; gx < W; gx++) {
    const p = iso(gx, 0)
    put(ctx, art.wall, 'wall', p.x, p.y - TH)
  }
  // 왼쪽 벽: 좌우 반전, 칸 (0,gy)의 위 꼭짓점이 오른쪽 아래
  for (let gy = 0; gy < D; gy++) {
    const p = iso(0, gy)
    ctx.save()
    ctx.translate(Math.round(p.x), 0)
    ctx.scale(-1, 1)
    ctx.drawImage(art.wall, 0, Math.round(p.y - TH - ANCHOR.wall[1]))
    ctx.restore()
  }
  // 창: 벽 위 꼭짓점(두 칸 경계)에서 바닥보다 39(1배) 위.
  // window.png는 왼쪽 벽용 → 오른쪽 벽(gx 벽)에 붙일 때만 좌우 반전
  for (const gx of [2, 4]) {
    const p = iso(gx, 0)
    put(ctx, art.window, 'window', p.x, p.y - TH - px(39), true)
  }
  {
    const p = iso(0, 2)
    put(ctx, art.window, 'window', p.x, p.y - TH - px(39))
  }
  // TV (켜짐) — 소파 뒤 벽
  {
    const p = iso(6.5, 0)
    put(ctx, art['tv-on'], 'tv-on', p.x, p.y - TH - px(36))
  }
  for (let gx = 0; gx < W; gx++)
    for (let gy = 0; gy < D; gy++) {
      const p = iso(gx, gy)
      put(ctx, art.floor, 'floor', p.x, p.y)
    }
  return c
}

function furniture(art: Art): Drawable[] {
  const out: Drawable[] = []
  const at = (pt: Pt, dz = 0) => iso(pt[0], pt[1]).y + dz
  /** dz: 같은 칸 안 앞뒤 순서, dx·dy: 1배 기준 픽셀(SCALE 곱), flip: 좌우 반전 */
  const add = (name: string, pt: Pt, dz = 0, dy = 0, dx = 0, flip = false) => {
    const p = iso(pt[0], pt[1])
    out.push({ z: p.y + dz, draw: (ctx) => put(ctx, art[name], name, p.x + px(dx), p.y + px(dy), flip) })
  }
  const top = -DESK_TOP / SCALE // 상판 높이(1배 기준)
  // 책상은 긴 면이 남동(의자 쪽)을 보도록 좌우 반전. 모니터 화면은 남동을 본다
  DESKS.forEach((d) => {
    add('desk', d, 0, 0, 0, true)
    add('monitor', d, 0.1, top - 1, -2)
  })
  CHAIRS.forEach((c) => add('chair', c, CHAIR_Z, CHAIR_PULL[1] / SCALE, CHAIR_PULL[0] / SCALE))
  add('desk', COFFEE_DESK, 0, 0, 0, true)
  add('kettle', COFFEE_DESK, 0.1, top, 6)
  add('plant', COFFEE_DESK, 0.11, top - 4, -4)
  {
    const p = iso(SOFA[0] + 0.5, SOFA[1])
    out.push({ z: at(SOFA) - 0.2, draw: (ctx) => put(ctx, art.sofa, 'sofa', p.x, p.y) })
  }
  PLANTS.forEach((p) => add('plant', p))
  // 칸막이: 이웃 쪽으로만 팔. 북·서 먼저, 동·남 다음, 기둥 마지막. 이웃과 맞닿는 서·남은 이음 판
  PANEL_LINE.forEach(([x, y], i) => {
    const p = iso(x, y)
    const hasN = i > 0
    const hasS = i < PANEL_LINE.length - 1
    out.push({
      z: p.y,
      draw: (ctx) => {
        if (hasN) put(ctx, art['panel-n'], 'panel-n', p.x, p.y)
        if (hasS) put(ctx, art['panel-s-join'], 'panel-s-join', p.x, p.y)
        put(ctx, art['panel-post'], 'panel-post', p.x, p.y)
      },
    })
  })
  return out
}

// ── 화면 ────────────────────────────────────────────────────────────────
export function OfficeTest() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [msg, setMsg] = useState('그림 불러오는 중…')
  /** 좁은 화면에서 좌우로 끌어 본 거리(CSS px). max는 매 프레임 그리기에서 정한다 */
  const pan = useRef({ x: 0, max: 0, from: null as number | null }).current

  useEffect(() => {
    let alive = true
    let raf = 0
    void (async () => {
      const [art, sheets] = await Promise.all([loadArt(), loadStaff(ACTIONS)])
      if (!alive) return
      const back = drawBack(art)
      const furn = furniture(art)
      taken.clear()
      const staff: Staff[] = Array.from({ length: CREW }, (_, i) => ({
        at: START[i],
        path: [],
        frac: 0,
        act: 'idle',
        dir: 'south-west',
        n: 0,
        plan: PLANS[i],
        step: -1,
        left: 0,
        spot: null,
        phase: 'free',
        waited: 0,
      }))
      crew = staff
      staff.forEach((s, i) => nextTask(s, i))
      setMsg('')
      let last = performance.now()
      let acc = 0
      const loop = (now: number) => {
        if (!alive) return
        acc += Math.min(500, now - last)
        last = now
        while (acc >= 100) {
          acc -= 100
          staff.forEach(tickStaff)
        }
        const cv = ref.current!
        const dpr = window.devicePixelRatio || 1
        const cw = Math.round(cv.clientWidth * dpr)
        const ch = Math.round(cv.clientHeight * dpr)
        if (cv.width !== cw || cv.height !== ch) {
          cv.width = cw
          cv.height = ch
        }
        const ctx = cv.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.imageSmoothingEnabled = false
        ctx.fillStyle = '#e3ecf7'
        ctx.fillRect(0, 0, cw, ch)
        // 화면에 맞추기: 1배 이상이면 정수 배(최근접 픽셀).
        // 좁은 화면(휴대폰 세로)은 방이 너무 작아지지 않게 1배 격자 그림을 CSS 1픽셀로 보는 크기(dpr / SCALE) 아래로는 줄이지 않고, 넘치는 좌우는 끌어서 본다
        const raw = Math.min(cw / VIEW.w, ch / VIEW.h) * 0.96
        const sc = Math.max(raw >= 1 ? Math.floor(raw) : raw, Math.min(dpr / SCALE, ch / VIEW.h))
        const over = Math.max(0, VIEW.w * sc - cw)
        pan.max = over / dpr / 2
        pan.x = Math.max(-pan.max, Math.min(pan.max, pan.x))
        ctx.setTransform(sc, 0, 0, sc, Math.round((cw - VIEW.w * sc) / 2 + pan.x * dpr), Math.round((ch - VIEW.h * sc) / 2))
        ctx.drawImage(back, 0, 0)
        const items: Drawable[] = [...furn]
        staff.forEach((s, i) => {
          const nx = s.path[0]
          const gx = nx ? s.at[0] + (nx[0] - s.at[0]) * s.frac : s.at[0]
          const gy = nx ? s.at[1] + (nx[1] - s.at[1]) * s.frac : s.at[1]
          const p = iso(gx, gy)
          const seated = s.phase !== 'go' && s.spot != null && s.spot !== 'wander' && spotOf(s.spot).seat
          // 앉은 직원은 그림의 발 기준점이 아니라 좌석 기준점에 맞춘다 (SEAT 표)
          const off = (seated && SEAT[s.spot!.startsWith('sofa') ? 'sofa' : 'chair'][s.dir]) || [0, 0]
          const shift = seated && s.spot!.startsWith('sofa') ? SOFA_SHIFT[Number(s.spot![4])] : [0, 0]
          const fx = p.x + off[0] + shift[0]
          const fy = p.y + off[1] + shift[1]
          items.push({
            z: p.y + (seated ? SEAT_Z : 0.3) + i * 0.001,
            draw: (c) => drawStaff(c, sheets, s.act, s.dir, s.n, fx, fy),
          })
        })
        items.sort((a, b) => a.z - b.z).forEach((it) => it.draw(ctx))
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    })().catch((e: unknown) => setMsg(`불러오기 실패: ${String(e)}`))
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#e3ecf7' }}>
      <canvas
        ref={ref}
        style={{ width: '100%', height: '100%', display: 'block', imageRendering: 'pixelated', touchAction: 'none' }}
        onPointerDown={(e) => {
          pan.from = e.clientX - pan.x
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (pan.from != null) pan.x = Math.max(-pan.max, Math.min(pan.max, e.clientX - pan.from))
        }}
        onPointerUp={() => (pan.from = null)}
        onPointerCancel={() => (pan.from = null)}
      />
      <div style={{ position: 'absolute', left: 12, top: 10, font: '600 13px system-ui', color: '#2c3e70' }}>
        새 사무실 1단계 · 내부 한 방 {msg && <span style={{ fontWeight: 400 }}>— {msg}</span>}
      </div>
    </div>
  )
}
