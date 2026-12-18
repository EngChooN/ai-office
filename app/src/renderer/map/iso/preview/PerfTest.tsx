// 새 사무실 0단계 시험 — Canvas 2D 그리기 속도·직원 그림 메모리 측정 (iso-preview.html?perf=1). 앱 본 화면·저장 데이터와 무관 (2026-12-18)
// 설계 docs/office-new/tech-design.md 1-3(층 분리 캔버스)·1-4(휴대폰 기준)·2-4(리본 합성 캐시)를 흉내 낸다.
//   ① 배경: 15×15 아이소 바닥(64×32) + 뒤쪽 벽 두 줄을 화면 크기 오프스크린 캔버스에 한 번만 굽는다
//   ② 움직이는 층: 직원 N명 (리본 쪽 파일을 RibbonCache가 줄 단위로 합성·보관한 캔버스를 drawImage. 캐시에 없으면 그릴 때 합성 — 앱과 같음)
//   ③ 덧씌우기 층: 낮밤 색 반투명 사각형 하나
// 주소 값: &n=10|30|60|120 · &mode=cap|raf · &zoom=2|3 · &sec=30
//   cap = 초당 10프레임 목표, 직원 그림이 바뀔 때만 그린다 / raf = 화면 갱신마다 세 층을 전부 다시 그린다(최대 부하)
//   &looks=K 서로 다른 생김새 수(기본 4)
//   &cacheMB=auto(기본) → ribbonCacheLimitFor(n), 숫자면 그 MB로 고정
//   &acts=ww|all (ww = 걷기·업무, all = 대기·걷기·앉기→업무→일어서기) · &floorSec=S S초마다 층 전환(0 = 끔. 층 A = 생김새 0..K-1, 층 B = K..2K-1)
//   &floorMix=1 층마다 쓰는 부위·동작을 다르게: 층 A = 모자 없음 · 걷기+업무, 층 B = 모자 씀 · 대기+앉기(+일어서기). acts 값은 무시
//     (쪽 파일 버리기 효과를 보려는 값. 층을 바꿀 때 직원 동작도 새 층 것으로 다시 고른다)
// 결과: window.__perf (끝나면 done = true), 화면 왼쪽 위에도 표시
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RibbonSheetStore, retainRibbon, ribbonNeeds } from '../ribbonLoad'
import {
  cvToCanvas,
  DEFAULT_LOOK,
  lookKey,
  ribbonCacheLimitFor,
  RIBBON_CELL,
  RIBBON_CELL_BYTES,
  RIBBON_FOOT,
  RIBBON_PARTS,
  RIBBON_SHEETS,
  RibbonCache,
  ribbonFileOf,
  ribbonFrameCount,
  ribbonSheetBytes,
  ribbonSheetOf,
  ribbonStripBytes,
  type RibbonAction,
  type RibbonDir,
  type RibbonLook,
  type RibbonPart,
  type RibbonSheetName,
} from '../ribbonSheet'

const q = new URLSearchParams(location.search)
const N = Math.max(1, Number(q.get('n')) || 30)
const MODE: 'cap' | 'raf' = q.get('mode') === 'raf' ? 'raf' : 'cap'
const ZOOM = Math.max(1, Math.round(Number(q.get('zoom')) || 2))
const SEC = Math.max(3, Number(q.get('sec')) || 30)
/** 합성 캐시 상한. 주소 값이 없거나 auto면 보이는 직원 수로 정한다(ribbonCacheLimitFor), 숫자면 그 MB로 고정(0도 받음 — 지금 쓰는 한 줄만 남음) */
const CACHE_Q = q.get('cacheMB')
const CACHE_AUTO = CACHE_Q == null || CACHE_Q === '' || CACHE_Q === 'auto' || !Number.isFinite(Number(CACHE_Q))
const CACHE_LIMIT = CACHE_AUTO ? ribbonCacheLimitFor(N) : Math.round(Math.max(0, Number(CACHE_Q)) * 1048576)
/** 한 층의 서로 다른 생김새 수 */
const K = Math.max(1, Math.round(Number(q.get('looks')) || 4))
const FLOOR_MIX = q.get('floorMix') === '1'
const ACT_SET: 'ww' | 'all' | 'mix' = FLOOR_MIX ? 'mix' : q.get('acts') === 'all' ? 'all' : 'ww'
/** 층 전환 간격(초). 0 = 끔 */
const FLOOR_SEC = Math.max(0, Number(q.get('floorSec')) || 0)
/** 측정 전 데우기 (이 시간은 값에 넣지 않음) */
const WARMUP_MS = 2000
const TILE_W = 64
const TILE_H = 32
const MAP = 15
const WALL_H = 96
/** 직원 한 장 시간 = 초당 10프레임 */
const TICK_MS = 100
const LONG_MS = 50

const DIRS: RibbonDir[] = ['south-east', 'south-west', 'north-west', 'north-east']
/** 방향 → 칸 이동 (i,j). 화면에서 i+1 = 오른쪽 아래(32,16), j+1 = 왼쪽 아래(-32,16) */
const DIR_STEP: Record<RibbonDir, [number, number]> = { 'south-east': [1, 0], 'south-west': [0, 1], 'north-west': [-1, 0], 'north-east': [0, -1] }
/** 층의 동작 묶음 — ww = 걷기·업무, all = 다, rest = 대기·앉기·일어서기 (floorMix 층 B) */
type ActSet = 'ww' | 'all' | 'rest'
const ACT_LISTS: Record<ActSet, RibbonAction[]> = { ww: ['walk', 'work'], all: ['idle', 'walk', 'sit', 'work', 'stand'], rest: ['idle', 'sit', 'stand'] }
const setOf = (floor: number): ActSet => (FLOOR_MIX ? (floor ? 'rest' : 'ww') : ACT_SET === 'all' ? 'all' : 'ww')
/** 층에서 쓰는 동작 — 쪽 파일 불러오기·캐시 데우기·층 전환 retain에 같은 목록을 쓴다 */
const actsOf = (floor: number) => ACT_LISTS[setOf(floor)]
/** 기본 생김새 4가지 (looks=4 = 예전 측정과 같은 장면) */
const BASE_LOOKS: RibbonLook[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, hair: '#2b2b33', skin: '#d9a27c', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#7fb8ff' } } },
  { ...DEFAULT_LOOK, hair: '#e8c46a', cloth: { ...DEFAULT_LOOK.cloth, bottoms: { on: true, color: '#2c3e70' } }, hat: true },
  { ...DEFAULT_LOOK, hair: '#6b3f2a', skin: '#8d5a3b', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#9aa3ae' } } },
]
const HAIRS = ['#2b2b33', '#e8c46a', '#6b3f2a', '#b5542e', '#d9d4cc', '#4a3426', '#7a5c3e', '#c98d4b', null]
const SKINS = ['#f2c9a6', '#d9a27c', '#8d5a3b', '#5c3a26', '#ffe0c4', null]
const CLOTHS = ['#7fb8ff', '#2c3e70', '#9aa3ae', '#e05a5a', '#4caf7a', '#f2b544', '#8e6bd1', '#333a44', '#f5f5f0', null]
/** 생김새 count가지 — 앞 4개는 BASE_LOOKS, 나머지는 색 목록·모자·옷 벗기를 정해진 순서(고정 씨앗)로 섞어 겹치지 않게 만든다 */
function makeLooks(count: number): RibbonLook[] {
  // floorMix: 층 A(0..K-1)는 모자 없음, 층 B(K..)는 모자 씀
  const hatAt = (i: number) => i >= K
  const out = BASE_LOOKS.slice(0, count).map((l, i) => (FLOOR_MIX ? { ...l, hat: hatAt(i) } : l))
  const seen = new Set(out.map(lookKey))
  let seed = 98765
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
  while (out.length < count) {
    const look: RibbonLook = {
      hair: pick(HAIRS),
      skin: pick(SKINS),
      cloth: {
        top: { on: rnd() > 0.08, color: pick(CLOTHS) },
        bottoms: { on: rnd() > 0.05, color: pick(CLOTHS) },
        shoes: { on: true, color: pick(CLOTHS) },
      },
      hat: rnd() < 0.3,
    }
    if (FLOOR_MIX) look.hat = hatAt(out.length)
    const key = lookKey(look)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(look)
  }
  return out
}
/** 층 A = 0..K-1, 층 B = K..2K-1 */
const LOOKS = makeLooks(FLOOR_SEC > 0 ? 2 * K : K)
/** 층의 직원 k번째 생김새 번호 */
const lookIndex = (floor: number, k: number) => floor * K + (k % K)
/** 층에 있는 생김새 × 쓰는 동작 — ribbonNeeds·retainRibbon 입력 */
const floorSpec = (floor: number) => {
  const used = new Set<number>()
  for (let k = 0; k < N; k++) used.add(lookIndex(floor, k))
  return [...used].map((l) => ({ look: LOOKS[l], actions: actsOf(floor) }))
}
/** 28개 쪽 파일을 다 불러왔을 때 해독 크기 합 */
const SHEET_ALL_BYTES = RIBBON_PARTS.reduce((s) => s + RIBBON_SHEETS.reduce((t, sh) => t + ribbonSheetBytes(sh), 0), 0)
/** 지금 불러온 쪽 파일 이름들 */
const loadedFiles = (store: RibbonSheetStore) =>
  (Object.keys(store.sheets) as RibbonPart[]).flatMap((p) => (Object.keys(store.sheets[p] ?? {}) as RibbonSheetName[]).map((sh) => ribbonFileOf(p, sh)))

const isoX = (i: number, j: number) => (i - j) * (TILE_W / 2)
const isoY = (i: number, j: number) => (i + j) * (TILE_H / 2)

interface Staff {
  look: number
  i: number
  j: number
  act: RibbonAction
  dir: RibbonDir
  /** 지금 동작의 몇 번째 장 (누적) */
  n: number
  /** 남은 장 수 (걷기: 한 칸 = 한 바퀴, 업무: 정해진 만큼) */
  left: number
  /** 이어서 할 동작 (앉기 → 업무 → 일어서기). 방향은 그대로 */
  next: { act: RibbonAction; left: number }[]
}

interface PerfResult {
  params: { n: number; mode: string; zoom: number; sec: number; looks: number; acts: string; floorSec: number; cacheMB: number | 'auto' }
  done: boolean
  phase: 'loading' | 'warmup' | 'measuring' | 'done'
  elapsedSec: number
  screenFps: number
  drawFps: number
  drawMs: { p50: number; p95: number; max: number; mean: number; count: number }
  longFrames: number
  maxFrameGapMs: number
  perSecond: { t: number; fps: number; draws: number }[]
  heapUsedMB: number | null
  heapUsedStartMB: number | null
  /** 지금 불러온 쪽 파일 해독 크기 합 (가로×세로×4) */
  sheetMB: number
  sheetPeakMB: number
  /** 28개 쪽 파일을 다 불러왔을 때 합 */
  sheetAllMB: number
  /** 지금 불러온 쪽 파일 이름 / 실행 중 한 번이라도 불러온 쪽 파일 이름 */
  sheetFiles: string[]
  sheetFilesEver: string[]
  /** 한 번에 불러와 있던 쪽 파일 수 최댓값 */
  sheetFilesPeak: number
  /** 합성 캐시 (칸 수 × 72×72×4) */
  cacheMB: number
  cachePeakMB: number
  cacheLimitMB: number
  /** 상한을 ribbonCacheLimitFor(n)으로 정했는지 */
  cacheLimitAuto: boolean
  /** 새로 합성한 줄 수 / 상한 때문에 버린 줄 수 (데우기 포함 누적). 층 전환 retain으로 버린 줄은 evicted에 안 들어감 */
  cacheComposed: number
  cacheEvicted: number
  /** 그중 측정 구간(데우기 뒤)에서 생긴 수 */
  cacheComposedMeasuring: number
  cacheEvictedMeasuring: number
  /** 매 rAF마다 잰 store.bytes() + cache.bytes() 최댓값 */
  totalPeakMB: number
  floorSwitches: number
  /** 층 전환: store.ensure 시작 → 끝 시간(ms) 목록 */
  floorEnsureMs: number[]
  looks: number
  acts: string
  /** 예전 '미리 합성한 장 캐시' 자리 — 이제 합성 캐시의 지금 값(MB)과 그 안의 칸 캔버스 수(줄 × 장)로 뜻을 맞췄다 */
  frameCacheMB: number
  frameCanvases: number
  bakeMs: number
  /** 시작 때 층 A 생김새 × 동작 × 4방향 데우기 시간 (상한까지만 데움) */
  precomposeMs: number
  precomposeStrips: number
  dpr: number
  dprUsed: number
  scale: number
  screen: { w: number; h: number; canvasW: number; canvasH: number }
  visibleTiles: number
  hiddenCount: number
  gpu: string | null
  userAgent: string
}

declare global {
  interface Window {
    __perf?: PerfResult
  }
}

const mb = (b: number) => Math.round((b / 1048576) * 100) / 100
const r2 = (v: number) => Math.round(v * 100) / 100
function pct(sorted: number[], p: number) {
  if (!sorted.length) return 0
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
}
function heapMB(): number | null {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
  return m ? mb(m.usedJSHeapSize) : null
}
function gpuName(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    if (!gl) return null
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return name
  } catch {
    return null
  }
}

export function PerfTest() {
  const [store, setStore] = useState<RibbonSheetStore | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    // 첫 층(A) 생김새 × 동작에 필요한 쪽 파일만 불러온다
    const s = new RibbonSheetStore()
    s.ensure(ribbonNeeds(floorSpec(0))).then(
      () => setStore(s),
      (e: unknown) => setError(String(e)),
    )
  }, [])
  if (error) return <p style={{ padding: 20, color: '#b00' }}>시트를 읽지 못했습니다: {error}</p>
  if (!store) return <p style={{ padding: 20 }}>직원 시트를 읽는 중…</p>
  return <PerfStage store={store} />
}

function PerfStage({ store }: { store: RibbonSheetStore }) {
  const bgRef = useRef<HTMLCanvasElement>(null)
  const dynRef = useRef<HTMLCanvasElement>(null)
  const ovRef = useRef<HTMLCanvasElement>(null)
  const hudRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    const bgC = bgRef.current!
    const dynC = dynRef.current!
    const ovC = ovRef.current!
    const hud = hudRef.current!
    const dpr = window.devicePixelRatio || 1
    const dprUsed = Math.min(dpr, 2)
    const cssW = window.innerWidth
    const cssH = window.innerHeight
    const W = Math.round(cssW * dprUsed)
    const H = Math.round(cssH * dprUsed)
    /** 도트 한 칸 → 캔버스 화소 수 (정수만) */
    const S = Math.max(1, Math.round(ZOOM * dprUsed))
    for (const c of [bgC, dynC, ovC]) {
      c.width = W
      c.height = H
    }
    // 지도 가운데(7.5,7.5)를 화면 가운데에 둔다
    const offX = W / 2 - isoX(MAP / 2, MAP / 2) * S
    const offY = H / 2 - isoY(MAP / 2, MAP / 2) * S
    const toScreen = (wx: number, wy: number) => [offX + wx * S, offY + wy * S] as const

    // ── 직원 그림 합성 캐시 (캔버스 한 벌만 보관. 없으면 그릴 때 합성) ──
    const cache = new RibbonCache<HTMLCanvasElement>(store.sheets, { toImage: cvToCanvas, limitBytes: CACHE_LIMIT })
    // 시작 때 층 A 생김새 × 동작 × 4방향을 한 번 데운다 — 상한을 넘기면 곧 버릴 줄이라 상한까지만
    const t0 = performance.now()
    {
      const warmed = new Set<string>()
      outer: for (const { look } of floorSpec(0))
        for (const act of actsOf(0))
          for (const dir of DIRS) {
            const key = `${lookKey(look)}|${ribbonSheetOf(act)}|${dir}`
            if (warmed.has(key)) continue // 일어서기 = 앉기 줄
            if (cache.bytes() + ribbonStripBytes(ribbonSheetOf(act)) > CACHE_LIMIT) break outer
            warmed.add(key)
            cache.frame(look, act, dir, 0)
          }
    }
    const precomposeMs = performance.now() - t0
    const precomposeStrips = cache.count
    const frameOf = (s: Staff) => cache.frame(LOOKS[s.look], s.act, s.dir, s.n)
    let floor = 0

    // ── ① 배경 굽기 (한 번) ──
    const t1 = performance.now()
    const bake = document.createElement('canvas')
    bake.width = W
    bake.height = H
    {
      const g = bake.getContext('2d')!
      g.fillStyle = '#e9eef5'
      g.fillRect(0, 0, W, H)
      g.setTransform(S, 0, 0, S, offX, offY)
      // 뒤쪽 벽 두 줄 (i=0 줄 = 왼쪽 벽, j=0 줄 = 오른쪽 벽)
      for (let k = 0; k < MAP; k++) {
        // 왼쪽 벽: 칸 (0,k)의 왼쪽 위 변
        const ax = isoX(0, k + 1)
        const ay = isoY(0, k + 1)
        const bx = isoX(0, k)
        const by = isoY(0, k)
        g.fillStyle = k % 2 ? '#d6dde8' : '#dde3ec'
        g.beginPath()
        g.moveTo(ax, ay)
        g.lineTo(bx, by)
        g.lineTo(bx, by - WALL_H)
        g.lineTo(ax, ay - WALL_H)
        g.closePath()
        g.fill()
        // 오른쪽 벽: 칸 (k,0)의 오른쪽 위 변
        const cx = isoX(k, 0)
        const cy = isoY(k, 0)
        const dx = isoX(k + 1, 0)
        const dy = isoY(k + 1, 0)
        g.fillStyle = k % 2 ? '#c7d0dd' : '#ced6e2'
        g.beginPath()
        g.moveTo(cx, cy)
        g.lineTo(dx, dy)
        g.lineTo(dx, dy - WALL_H)
        g.lineTo(cx, cy - WALL_H)
        g.closePath()
        g.fill()
        // 창 (벽 4칸마다)
        if (k % 4 === 1) {
          g.fillStyle = '#a9cdf0'
          g.beginPath()
          g.moveTo(cx + 6, cy + 3 - 30)
          g.lineTo(dx - 6, dy - 3 - 30)
          g.lineTo(dx - 6, dy - 3 - 70)
          g.lineTo(cx + 6, cy + 3 - 70)
          g.closePath()
          g.fill()
        }
      }
      // 바닥 15×15 마름모
      g.lineWidth = 1 / S
      g.strokeStyle = 'rgba(80,100,130,0.25)'
      for (let i = 0; i < MAP; i++)
        for (let j = 0; j < MAP; j++) {
          const x = isoX(i, j)
          const y = isoY(i, j)
          g.fillStyle = (i + j) % 2 ? '#f4f6fa' : '#eaeef4'
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x + TILE_W / 2, y + TILE_H / 2)
          g.lineTo(x, y + TILE_H)
          g.lineTo(x - TILE_W / 2, y + TILE_H / 2)
          g.closePath()
          g.fill()
          g.stroke()
        }
      g.setTransform(1, 0, 0, 1, 0, 0)
    }
    const bakeMs = performance.now() - t1
    const bg = bgC.getContext('2d')!
    const dyn = dynC.getContext('2d')!
    const ov = ovC.getContext('2d')!
    dyn.imageSmoothingEnabled = false
    bg.drawImage(bake, 0, 0)

    // ── 직원이 다닐 칸: 벽 앞(1..14), 발이 화면 안에 들어오는 칸만 (화면 밖 직원은 어차피 그리지 않으므로 부하를 화면 안에 모은다) ──
    const cellPx = RIBBON_CELL * S
    const visible: [number, number][] = []
    for (let i = 1; i < MAP; i++)
      for (let j = 1; j < MAP; j++) {
        const [sx, sy] = toScreen(isoX(i, j), isoY(i, j) + TILE_H / 2)
        if (sx > 12 * S && sx < W - 12 * S && sy > RIBBON_FOOT.y * S && sy < H - 4 * S) visible.push([i, j])
      }
    if (!visible.length) visible.push([7, 7])
    const allowed = new Set(visible.map(([i, j]) => `${i},${j}`))

    // ── 직원 N명 ──
    let seed = 12345
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
    const nextPlan = (s: Staff) => {
      const queued = s.next.shift()
      if (queued) {
        s.act = queued.act
        s.left = queued.left
        s.n = 0
        return
      }
      // ww: 걷기 한 칸 또는 업무 몇 바퀴 / all: 걷기 한 칸 · 대기 몇 바퀴 · 앉기 → 업무 몇 바퀴 → 일어서기
      // rest(floorMix 층 B): 대기 몇 바퀴 · 앉기 → 앉은 채 대기 대신 바로 일어서기 (업무 쪽 파일을 안 쓰는 층)
      const set = setOf(floor)
      if (set === 'rest') {
        s.dir = pick(DIRS)
        if (rnd() < 0.5) {
          s.act = 'idle'
          s.left = ribbonFrameCount('idle') * (1 + Math.floor(rnd() * 3))
        } else {
          s.act = 'sit'
          s.left = ribbonFrameCount('sit')
          s.next = [{ act: 'stand', left: ribbonFrameCount('stand') }]
        }
        s.n = 0
        return
      }
      const dirs = DIRS.filter((d) => allowed.has(`${s.i + DIR_STEP[d][0]},${s.j + DIR_STEP[d][1]}`))
      if (dirs.length && rnd() < (set === 'all' ? 0.5 : 0.6)) {
        s.act = 'walk'
        s.dir = pick(dirs)
        s.left = ribbonFrameCount('walk')
      } else if (set === 'all' && rnd() < 0.3) {
        s.act = 'idle'
        s.dir = pick(DIRS)
        s.left = ribbonFrameCount('idle') * (1 + Math.floor(rnd() * 2))
      } else if (set === 'all') {
        s.act = 'sit'
        s.dir = pick(DIRS)
        s.left = ribbonFrameCount('sit')
        s.next = [
          { act: 'work', left: ribbonFrameCount('work') * (2 + Math.floor(rnd() * 4)) },
          { act: 'stand', left: ribbonFrameCount('stand') },
        ]
      } else {
        s.act = 'work'
        s.dir = pick(DIRS)
        s.left = ribbonFrameCount('work') * (1 + Math.floor(rnd() * 3))
      }
      s.n = 0
    }
    const staff: Staff[] = Array.from({ length: N }, (_, k) => {
      const [i, j] = pick(visible)
      const s: Staff = { look: lookIndex(0, k), i, j, act: 'work', dir: 'south-east', n: 0, left: 0, next: [] }
      nextPlan(s)
      s.n = Math.floor(rnd() * 4)
      return s
    })
    /** 한 장 진행 (초당 10번) */
    const step = () => {
      for (const s of staff) {
        s.n++
        s.left--
        if (s.left <= 0) {
          if (s.act === 'walk') {
            s.i += DIR_STEP[s.dir][0]
            s.j += DIR_STEP[s.dir][1]
          }
          nextPlan(s)
        }
      }
    }
    /** 발 위치 (걷기면 칸 사이를 frac만큼 더 나아감) */
    const footOf = (s: Staff, frac: number) => {
      let i = s.i
      let j = s.j
      if (s.act === 'walk') {
        const len = ribbonFrameCount('walk')
        const p = Math.min(1, (len - s.left + frac) / len)
        i += DIR_STEP[s.dir][0] * p
        j += DIR_STEP[s.dir][1] * p
      }
      return [isoX(i, j), isoY(i, j) + TILE_H / 2] as const
    }

    // ── ② 움직이는 층 그리기 ──
    const order: { s: Staff; x: number; y: number }[] = staff.map((s) => ({ s, x: 0, y: 0 }))
    const drawDyn = (frac: number) => {
      dyn.clearRect(0, 0, W, H)
      for (const o of order) {
        const [fx, fy] = footOf(o.s, frac)
        o.x = fx
        o.y = fy
      }
      order.sort((a, b) => a.y - b.y || a.x - b.x)
      for (const o of order) {
        const [sx, sy] = toScreen(o.x, o.y)
        const x = Math.round(sx - RIBBON_FOOT.x * S)
        const y = Math.round(sy - RIBBON_FOOT.y * S)
        if (x > W || y > H || x + cellPx < 0 || y + cellPx < 0) continue
        dyn.drawImage(frameOf(o.s), x, y, cellPx, cellPx)
      }
    }
    // ── ③ 덧씌우기: 낮밤 색 (10초에 한 바퀴, 1초마다 한 단계) ──
    const TINTS = ['rgba(255,200,120,0.10)', 'rgba(255,170,90,0.16)', 'rgba(150,110,200,0.20)', 'rgba(40,50,110,0.30)', 'rgba(20,30,80,0.38)', 'rgba(40,50,110,0.30)', 'rgba(120,140,220,0.18)', 'rgba(255,230,180,0.08)', 'rgba(255,255,255,0)', 'rgba(255,240,200,0.06)']
    let tintIdx = -1
    const drawOverlay = (idx: number) => {
      ov.clearRect(0, 0, W, H)
      ov.fillStyle = TINTS[idx]
      ov.fillRect(0, 0, W, H)
      tintIdx = idx
    }

    // ── 층 전환: 새 층 쪽 파일을 다 불러올 때까지는 이전 층을 계속 그린다. 다 오면 안 쓰는 쪽 파일·합성 줄을 버리고 생김새를 바꾼다 ──
    let switching = false
    let floorClock = 0
    const switchFloor = () => {
      switching = true
      const to = 1 - floor
      const spec = floorSpec(to)
      const ts = performance.now()
      store.ensure(ribbonNeeds(spec)).then(
        () => {
          if (stopped) return
          sampleMem() // 두 층 쪽 파일이 함께 있는 순간
          retainRibbon(store, cache, spec)
          floor = to
          staff.forEach((s, k) => {
            s.look = lookIndex(to, k)
            // floorMix: 층마다 동작 묶음이 달라 하던 동작(예: 걷기)이 새 층 쪽 파일에 없다 — 새로 고른다
            if (FLOOR_MIX) {
              s.next = []
              nextPlan(s)
            }
          })
          res.floorSwitches++
          res.floorEnsureMs.push(r2(performance.now() - ts))
          switching = false
          floorClock = 0
          if (MODE === 'cap') drawDyn(0)
        },
        (e: unknown) => {
          console.error('층 전환 쪽 파일 불러오기 실패', e)
          switching = false
          floorClock = 0
        },
      )
    }

    // ── 메모리 (해독 크기 계산값) ──
    let sheetPeak = 0
    let totalPeak = 0
    const filesEver = new Set<string>()
    let filesPeak = 0
    const sampleMem = () => {
      const sb = store.bytes()
      if (sb > sheetPeak) sheetPeak = sb
      const tb = sb + cache.bytes()
      if (tb > totalPeak) totalPeak = tb
      const files = loadedFiles(store)
      if (files.length > filesPeak) filesPeak = files.length
      for (const f of files) filesEver.add(f)
    }
    sampleMem()

    // ── 측정 ──
    const res: PerfResult = {
      params: { n: N, mode: MODE, zoom: ZOOM, sec: SEC, looks: K, acts: ACT_SET, floorSec: FLOOR_SEC, cacheMB: CACHE_AUTO ? 'auto' : mb(CACHE_LIMIT) },
      done: false,
      phase: 'warmup',
      elapsedSec: 0,
      screenFps: 0,
      drawFps: 0,
      drawMs: { p50: 0, p95: 0, max: 0, mean: 0, count: 0 },
      longFrames: 0,
      maxFrameGapMs: 0,
      perSecond: [],
      heapUsedMB: heapMB(),
      heapUsedStartMB: heapMB(),
      sheetMB: mb(store.bytes()),
      sheetPeakMB: mb(sheetPeak),
      sheetAllMB: mb(SHEET_ALL_BYTES),
      sheetFiles: loadedFiles(store),
      sheetFilesEver: [...filesEver],
      sheetFilesPeak: filesPeak,
      cacheMB: mb(cache.bytes()),
      cachePeakMB: mb(cache.peakBytes),
      cacheLimitMB: mb(CACHE_LIMIT),
      cacheLimitAuto: CACHE_AUTO,
      cacheComposed: cache.composed,
      cacheEvicted: cache.evicted,
      cacheComposedMeasuring: 0,
      cacheEvictedMeasuring: 0,
      totalPeakMB: mb(totalPeak),
      floorSwitches: 0,
      floorEnsureMs: [],
      looks: K,
      acts: ACT_SET,
      frameCacheMB: mb(cache.bytes()),
      frameCanvases: cache.bytes() / RIBBON_CELL_BYTES,
      bakeMs: r2(bakeMs),
      precomposeMs: r2(precomposeMs),
      precomposeStrips,
      dpr,
      dprUsed,
      scale: S,
      screen: { w: cssW, h: cssH, canvasW: W, canvasH: H },
      visibleTiles: visible.length,
      hiddenCount: 0,
      gpu: gpuName(),
      userAgent: navigator.userAgent,
    }
    window.__perf = res
    const drawTimes: number[] = []
    let rafCount = 0
    let drawCount = 0
    let measured = 0 // 측정 구간에서 흐른 시간 (숨겨진 시간 제외)
    let warm = 0
    let lastNow = -1
    let lastTickAt = -1
    let secRaf = 0
    let secDraw = 0
    let secStart = 0
    let raf = 0
    let stopped = false
    let composedAtMeasure = 0
    let evictedAtMeasure = 0

    const updateHud = () => {
      hud.textContent =
        `n=${N} mode=${MODE} zoom=${ZOOM} (${S}px/도트) ${res.phase} ${res.elapsedSec.toFixed(0)}/${SEC}s\n` +
        `화면 ${res.screenFps.toFixed(1)}fps · 그림 ${res.drawFps.toFixed(1)}fps\n` +
        `그리기 p50 ${res.drawMs.p50} p95 ${res.drawMs.p95} max ${res.drawMs.max}ms · 긴 프레임 ${res.longFrames}\n` +
        `looks=${K} acts=${ACT_SET} 층 ${floor ? 'B' : 'A'} 전환 ${res.floorSwitches}회${FLOOR_SEC ? `/${FLOOR_SEC}s` : ''}\n` +
        `힙 ${res.heapUsedMB ?? '-'}MB · 시트 ${res.sheetMB}MB (최대 ${res.sheetPeakMB}, 전부 ${res.sheetAllMB})\n` +
        `캐시 ${res.cacheMB}MB (최대 ${res.cachePeakMB}/상한 ${res.cacheLimitMB}) · 합계 최대 ${res.totalPeakMB}MB\n` +
        `합성 ${res.cacheComposed}줄 · 버림 ${res.cacheEvicted}줄\n` +
        `dpr ${dpr} → ${dprUsed} · 캔버스 ${W}×${H}`
    }
    const summarize = () => {
      const sorted = [...drawTimes].sort((a, b) => a - b)
      const sec = measured / 1000
      res.elapsedSec = r2(sec)
      res.screenFps = sec > 0 ? r2(rafCount / sec) : 0
      res.drawFps = sec > 0 ? r2(drawCount / sec) : 0
      res.drawMs = {
        p50: r2(pct(sorted, 50)),
        p95: r2(pct(sorted, 95)),
        max: r2(sorted[sorted.length - 1] ?? 0),
        mean: r2(sorted.reduce((a, b) => a + b, 0) / (sorted.length || 1)),
        count: sorted.length,
      }
      res.heapUsedMB = heapMB()
      res.sheetMB = mb(store.bytes())
      res.sheetPeakMB = mb(sheetPeak)
      res.sheetFiles = loadedFiles(store)
      res.sheetFilesEver = [...filesEver]
      res.sheetFilesPeak = filesPeak
      res.cacheMB = mb(cache.bytes())
      res.cachePeakMB = mb(cache.peakBytes)
      res.cacheComposed = cache.composed
      res.cacheEvicted = cache.evicted
      res.cacheComposedMeasuring = cache.composed - composedAtMeasure
      res.cacheEvictedMeasuring = cache.evicted - evictedAtMeasure
      res.totalPeakMB = mb(totalPeak)
      res.frameCacheMB = res.cacheMB
      res.frameCanvases = cache.bytes() / RIBBON_CELL_BYTES
    }

    const frame = (now: number) => {
      if (stopped) return
      raf = requestAnimationFrame(frame)
      if (lastNow < 0) {
        lastNow = now
        lastTickAt = now
        secStart = now
        return
      }
      const gap = now - lastNow
      lastNow = now
      const measuring = res.phase === 'measuring'
      if (res.phase === 'warmup') {
        warm += gap
        if (warm >= WARMUP_MS) {
          res.phase = 'measuring'
          composedAtMeasure = cache.composed
          evictedAtMeasure = cache.evicted
          secStart = now
          secRaf = 0
          secDraw = 0
        }
      } else if (measuring) {
        measured += gap
        rafCount++
        secRaf++
        if (gap > LONG_MS) res.longFrames++
        if (gap > res.maxFrameGapMs) res.maxFrameGapMs = r2(gap)
      }

      if (FLOOR_SEC > 0 && !switching) {
        floorClock += gap
        if (floorClock >= FLOOR_SEC * 1000) switchFloor()
      }

      // 직원 진행: 100ms마다 한 장
      let changed = false
      while (now - lastTickAt >= TICK_MS) {
        lastTickAt += TICK_MS
        step()
        changed = true
        if (now - lastTickAt > 1000) lastTickAt = now // 오래 멈췄으면 따라잡지 않음
      }
      const wantTint = Math.floor(now / 1000) % TINTS.length
      if (MODE === 'raf' || changed || wantTint !== tintIdx) {
        const ts = performance.now()
        if (MODE === 'raf') {
          // 최대 부하: 세 층 전부 다시
          bg.drawImage(bake, 0, 0)
          drawDyn((now - lastTickAt) / TICK_MS)
          drawOverlay(wantTint)
        } else {
          if (changed) drawDyn(0)
          if (wantTint !== tintIdx) drawOverlay(wantTint)
        }
        const dt = performance.now() - ts
        sampleMem()
        if (measuring) {
          drawTimes.push(dt)
          drawCount++
          secDraw++
        }
      }

      if (measuring && now - secStart >= 1000) {
        res.perSecond.push({ t: Math.round(measured / 1000), fps: r2((secRaf * 1000) / (now - secStart)), draws: r2((secDraw * 1000) / (now - secStart)) })
        secStart = now
        secRaf = 0
        secDraw = 0
        summarize()
        updateHud()
      }
      if (measuring && measured >= SEC * 1000) {
        summarize()
        res.phase = 'done'
        res.done = true
        stopped = true
        cancelAnimationFrame(raf)
        updateHud()
      }
    }

    const start = () => {
      if (stopped || raf) return
      lastNow = -1
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    // 기준 1-4: 숨겨지면 그리기 반복 완전 중지
    const onVis = () => {
      if (document.hidden) {
        res.hiddenCount++
        stop()
      } else start()
    }
    document.addEventListener('visibilitychange', onVis)
    updateHud()
    if (!document.hidden) start()
    return () => {
      stopped = true
      stop()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [store])

  const layer: CSSProperties = { position: 'absolute', inset: 0, width: '100vw', height: '100vh', imageRendering: 'pixelated' }
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#e9eef5' }}>
      <canvas ref={bgRef} style={layer} />
      <canvas ref={dynRef} style={layer} />
      <canvas ref={ovRef} style={layer} />
      <pre
        ref={hudRef}
        style={{ position: 'absolute', left: 4, top: 4, margin: 0, padding: '4px 6px', font: '11px/1.35 ui-monospace, monospace', color: '#fff', background: 'rgba(0,0,0,0.6)', borderRadius: 4, pointerEvents: 'none' }}
      />
    </div>
  )
}
