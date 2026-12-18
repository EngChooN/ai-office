// 새 사무실 1단계 장면 — 내부 한 방 조립 + 리본 직원 행동 (iso-preview.html?office=1, 정리드 2026-12-18)
// 그림: studio-one/*.png (이디자, 픽셀랩 원화) — 코드로 새로 그리지 않고 기준점대로 붙이기만 한다. 말풍선 테두리만 UI로 그린다.
// 직원: ribbonLoad·ribbonSheet(리본 시트 합성) 재사용. 동작은 idle·walk·sit·work·stand 다섯 가지뿐이라
//  수다 = 서로 마주 보고 서기 + 말풍선, 커피 받기 = 커피포트 앞에 서기 + 포트 그림 말풍선 으로 나타낸다.
// 앱 본 사무실 코드는 건드리지 않는다. 시험 화면 전용.
import { useEffect, useRef, useState } from 'react'
import { RibbonSheetStore, ribbonNeeds } from '../ribbonLoad'
import {
  DEFAULT_LOOK,
  RIBBON_FOOT,
  RibbonCache,
  cvToCanvas,
  ribbonAction,
  ribbonFrameCount,
  type RibbonAction,
  type RibbonDir,
  type RibbonLook,
} from '../ribbonSheet'

// ── 그림 ────────────────────────────────────────────────────────────────
const ART_URLS = import.meta.glob<string>('../studio-one/*.png', { eager: true, query: '?url', import: 'default' })
type Art = Record<string, HTMLImageElement>
async function loadArt(): Promise<Art> {
  const out: Art = {}
  await Promise.all(
    Object.entries(ART_URLS).map(async ([path, url]) => {
      const img = new Image()
      img.src = url
      await img.decode()
      out[path.split('/').pop()!.replace('.png', '')] = img
    }),
  )
  return out
}
/** studio-one/README.md 기준점 (그림 좌상단 기준 픽셀) */
const ANCHOR: Record<string, [number, number]> = {
  floor: [32, 16],
  wall: [0, 72],
  window: [30, 36],
  desk: [37, 35],
  chair: [14, 33],
  monitor: [12, 20],
  plant: [14, 38],
  kettle: [8, 16],
  sofa: [40, 40],
  'tv-off': [26, 34],
  'tv-on': [26, 34],
  'panel-n': [22, 52],
  'panel-w': [22, 52],
  'panel-e': [22, 52],
  'panel-s': [22, 52],
  'panel-w-join': [22, 52],
  'panel-s-join': [22, 52],
  'panel-post': [22, 52],
}
/** 책상 상판 중심 = 기준점에서 위로 21 (README: 상판 중심 37,14) */
const DESK_TOP = 35 - 14

// ── 방 ──────────────────────────────────────────────────────────────────
// 칸 (gx, gy): gx+ = 화면 오른쪽 아래(SE), gy+ = 왼쪽 아래(SW). 벽은 gy=0 위쪽(오른쪽 벽)·gx=0 위쪽(왼쪽 벽)
const W = 8
const D = 7
const TW = 32 // 칸 반폭
const TH = 16 // 칸 반높이
const ORIGIN = { x: D * TW + 8, y: 72 + TH + 24 }
const iso = (gx: number, gy: number) => ({ x: ORIGIN.x + (gx - gy) * TW, y: ORIGIN.y + (gx + gy) * TH })
const VIEW = { w: (W + D) * TW + 16, h: ORIGIN.y + (W + D - 1) * TH + TH + 12 }

type Pt = [number, number]
const DESKS: Pt[] = [
  [2, 2],
  [4, 2],
  [3, 5],
]
const CHAIRS: Pt[] = DESKS.map(([x, y]) => [x, y + 1])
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
const CHAT_SPOTS: { at: Pt; dir: RibbonDir }[] = [
  { at: [6, 4], dir: 'south-east' },
  { at: [7, 4], dir: 'north-west' },
]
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
const dirOf = (dx: number, dy: number): RibbonDir =>
  dx > 0 ? 'south-east' : dx < 0 ? 'north-west' : dy > 0 ? 'south-west' : 'north-east'

// ── 직원 ────────────────────────────────────────────────────────────────
const LOOKS: RibbonLook[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, hair: '#2b2b33', skin: '#d9a27c', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#7fb8ff' } } },
  { ...DEFAULT_LOOK, hair: '#e8c46a', cloth: { ...DEFAULT_LOOK.cloth, bottoms: { on: true, color: '#2c3e70' } }, hat: true },
  { ...DEFAULT_LOOK, hair: '#6b3f2a', skin: '#8d5a3b', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#9aa3ae' } } },
  { ...DEFAULT_LOOK, hair: '#a04a3a', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#ffffff' }, bottoms: { on: true, color: '#4a6fa5' } } },
]
const ACTIONS: RibbonAction[] = ['idle', 'walk', 'sit', 'work', 'stand']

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
function spotOf(s: Spot): { at: Pt; dir: RibbonDir; seat: boolean } {
  if (s.startsWith('desk')) return { at: CHAIRS[Number(s[4])], dir: 'south-west', seat: true }
  if (s.startsWith('sofa')) return { at: SOFA_SEATS[Number(s[4])], dir: 'south-west', seat: true }
  if (s.startsWith('chat')) {
    const c = CHAT_SPOTS[Number(s[4])]
    return { at: c.at, dir: c.dir, seat: false }
  }
  return { at: COFFEE_SPOT, dir: 'north-west', seat: false }
}

interface Staff {
  look: RibbonLook
  at: Pt
  path: Pt[]
  /** 지금 칸에서 다음 칸까지 간 비율 0~1 */
  frac: number
  act: RibbonAction
  dir: RibbonDir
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
  const len = ribbonFrameCount(s.act)
  s.n = ribbonAction(s.act).loop ? (s.n + 1) % len : Math.min(s.n + 1, len - 1)
  const oneShotDone = !ribbonAction(s.act).loop && s.n === len - 1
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
    s.act = 'idle'
    s.n = 0
    return
  }
  if (s.phase === 'sit') {
    if (oneShotDone) {
      s.phase = 'stay'
      s.act = s.spot?.startsWith('desk') ? 'work' : 'sit' // 소파는 앉은 자세 유지
      s.n = s.act === 'sit' ? ribbonFrameCount('sit') - 1 : 0
    }
    return
  }
  if (s.phase === 'stay') {
    // 수다는 짝이 맞은편에 와야 시간을 센다 (짝을 너무 오래 기다리면 포기)
    if (s.spot?.startsWith('chat') && !partnerHere(s)) {
      if (++s.waited < CHAT_WAIT_MAX) return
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
    ctx.drawImage(art.wall, 0, Math.round(p.y - TH - 72))
    ctx.restore()
  }
  // 창: 벽 위 꼭짓점(두 칸 경계)에서 바닥보다 39 위
  for (const gx of [2, 4]) {
    const p = iso(gx, 0)
    put(ctx, art.window, 'window', p.x, p.y - TH - 39)
  }
  {
    const p = iso(0, 2)
    put(ctx, art.window, 'window', p.x, p.y - TH - 39, true)
  }
  // TV (켜짐) — 소파 뒤 벽
  {
    const p = iso(6.5, 0)
    put(ctx, art['tv-on'], 'tv-on', p.x, p.y - TH - 36)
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
  const add = (name: string, pt: Pt, dz = 0, dy = 0, dx = 0) => {
    const p = iso(pt[0], pt[1])
    out.push({ z: p.y + dz, draw: (ctx) => put(ctx, art[name], name, p.x + dx, p.y + dy) })
  }
  DESKS.forEach((d) => {
    add('desk', d)
    add('monitor', d, 0.1, -DESK_TOP - 2, 4)
  })
  CHAIRS.forEach((c) => add('chair', c, -0.2))
  add('desk', COFFEE_DESK)
  add('kettle', COFFEE_DESK, 0.1, -DESK_TOP, -10)
  add('plant', COFFEE_DESK, 0.11, -DESK_TOP + 2, 16)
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

function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, draw: (cx: number, cy: number) => void) {
  const w = 22
  const h = 16
  const bx = Math.round(x - w / 2)
  const by = Math.round(y - h)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#4a6fa5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(bx + 0.5, by + 0.5, w, h, 4)
  ctx.moveTo(x - 2, by + h + 0.5)
  ctx.lineTo(x, by + h + 4)
  ctx.lineTo(x + 2, by + h + 0.5)
  ctx.fill()
  ctx.stroke()
  draw(bx + w / 2, by + h / 2)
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
    const store = new RibbonSheetStore()
    void (async () => {
      const [art] = await Promise.all([loadArt(), store.ensure(ribbonNeeds(LOOKS.map((look) => ({ look, actions: ACTIONS }))))])
      if (!alive) return
      const cache = new RibbonCache<HTMLCanvasElement>(store.sheets, { toImage: cvToCanvas })
      const back = drawBack(art)
      const furn = furniture(art)
      taken.clear()
      const staff: Staff[] = LOOKS.map((look, i) => ({
        look,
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
      let talk = 0
      const loop = (now: number) => {
        if (!alive) return
        acc += Math.min(500, now - last)
        last = now
        while (acc >= 100) {
          acc -= 100
          talk++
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
        // 화면에 맞추기: 2배 이상이면 정수 배(최근접 픽셀).
        // 좁은 화면(휴대폰 세로)은 방이 너무 작아지지 않게 최소 1배(CSS 픽셀 기준)로 그리고, 넘치는 좌우는 끌어서 본다
        const raw = Math.min(cw / VIEW.w, ch / VIEW.h) * 0.96
        const sc = raw >= 2 ? Math.floor(raw) : Math.max(raw, Math.min(dpr, ch / VIEW.h))
        const over = Math.max(0, VIEW.w * sc - cw)
        pan.max = over / dpr / 2
        pan.x = Math.max(-pan.max, Math.min(pan.max, pan.x))
        ctx.setTransform(sc, 0, 0, sc, Math.round((cw - VIEW.w * sc) / 2 + pan.x * dpr), Math.round((ch - VIEW.h * sc) / 2))
        ctx.drawImage(back, 0, 0)
        const items: Drawable[] = [...furn]
        const bubbles: (() => void)[] = []
        staff.forEach((s, i) => {
          const nx = s.path[0]
          const gx = nx ? s.at[0] + (nx[0] - s.at[0]) * s.frac : s.at[0]
          const gy = nx ? s.at[1] + (nx[1] - s.at[1]) * s.frac : s.at[1]
          const p = iso(gx, gy)
          const seated = s.phase !== 'go' && s.spot != null && s.spot !== 'wander' && spotOf(s.spot).seat
          const onSofa = seated && s.spot!.startsWith('sofa')
          const fx = p.x
          const fy = p.y - (onSofa ? 4 : 0)
          items.push({
            z: p.y + (seated ? 0.5 : 0.3) + i * 0.001,
            draw: (c) => {
              const img = cache.frame(s.look, s.act, s.dir, s.n)
              c.drawImage(img, Math.round(fx - RIBBON_FOOT.x), Math.round(fy - RIBBON_FOOT.y))
            },
          })
          // 말풍선은 가구·다른 직원에 가리지 않게 맨 나중에 그린다
          if (s.phase !== 'stay') return
          if (s.spot === 'coffee')
            bubbles.push(() => bubble(ctx, fx, fy - 52, (bx, by) => ctx.drawImage(art.kettle, Math.round(bx - 8), Math.round(by - 8))))
          else if (s.spot?.startsWith('chat') && partnerHere(s)) {
            // 두 사람이 번갈아 말한다
            const mine = Number(s.spot[4])
            if (Math.floor(talk / 20) % 2 === mine)
              bubbles.push(() =>
                bubble(ctx, fx, fy - 52, (bx, by) => {
                  ctx.fillStyle = '#4a6fa5'
                  for (let k = -1; k <= 1; k++) ctx.fillRect(Math.round(bx + k * 5 - 1), Math.round(by - 1), 2, 2)
                }),
              )
          }
        })
        items.sort((a, b) => a.z - b.z).forEach((it) => it.draw(ctx))
        bubbles.forEach((b) => b())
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
