// 새 사무실 0단계 시험 — Canvas 2D 그리기 속도 측정 (iso-preview.html?perf=1). 앱 본 화면·저장 데이터와 무관 (2026-12-18)
// 설계 docs/office-new/tech-design.md 1-3(층 분리 캔버스)·1-4(휴대폰 기준)를 흉내 낸다.
//   ① 배경: 15×15 아이소 바닥(64×32) + 뒤쪽 벽 두 줄을 화면 크기 오프스크린 캔버스에 한 번만 굽는다
//   ② 움직이는 층: 직원 N명 (리본 PixelLab 시트를 미리 합성해 둔 캔버스를 drawImage만)
//   ③ 덧씌우기 층: 낮밤 색 반투명 사각형 하나
// 주소 값: &n=10|30|60|120 · &mode=cap|raf · &zoom=2|3 · &sec=30
//   cap = 초당 10프레임 목표, 직원 그림이 바뀔 때만 그린다 / raf = 화면 갱신마다 세 층을 전부 다시 그린다(최대 부하)
// 결과: window.__perf (끝나면 done = true), 화면 왼쪽 위에도 표시
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { RibbonSheetStore, ribbonNeeds } from '../ribbonLoad'
import {
  composeRibbon,
  cvToCanvas,
  DEFAULT_LOOK,
  RIBBON_CELL,
  RIBBON_FOOT,
  RibbonCache,
  ribbonFrameCount,
  type RibbonAction,
  type RibbonDir,
  type RibbonLook,
} from '../ribbonSheet'

const q = new URLSearchParams(location.search)
const N = Math.max(1, Number(q.get('n')) || 30)
const MODE: 'cap' | 'raf' = q.get('mode') === 'raf' ? 'raf' : 'cap'
const ZOOM = Math.max(1, Math.round(Number(q.get('zoom')) || 2))
const SEC = Math.max(3, Number(q.get('sec')) || 30)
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
const ACTS: RibbonAction[] = ['walk', 'work']
/** 생김새 몇 가지 — 직원마다 돌려 쓴다 (캐시 크기도 이 수만큼) */
const LOOKS: RibbonLook[] = [
  DEFAULT_LOOK,
  { ...DEFAULT_LOOK, hair: '#2b2b33', skin: '#d9a27c', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#7fb8ff' } } },
  { ...DEFAULT_LOOK, hair: '#e8c46a', cloth: { ...DEFAULT_LOOK.cloth, bottoms: { on: true, color: '#2c3e70' } }, hat: true },
  { ...DEFAULT_LOOK, hair: '#6b3f2a', skin: '#8d5a3b', cloth: { ...DEFAULT_LOOK.cloth, top: { on: true, color: '#9aa3ae' } } },
]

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
}

interface PerfResult {
  params: { n: number; mode: string; zoom: number; sec: number }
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
  sheetMB: number
  frameCacheMB: number
  frameCanvases: number
  bakeMs: number
  precomposeMs: number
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
    // 쓰는 생김새(LOOKS) × 동작(ACTS)에 필요한 쪽 파일만 불러온다
    const s = new RibbonSheetStore()
    s.ensure(ribbonNeeds(LOOKS.map((look) => ({ look, actions: ACTS })))).then(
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

    // ── 직원 그림 미리 합성 (측정 중에는 drawImage만) ──
    const t0 = performance.now()
    const sheets = store.sheets
    const cache = new RibbonCache(sheets, 64 * 1024 * 1024)
    const frames = new Map<string, HTMLCanvasElement>()
    for (let l = 0; l < LOOKS.length; l++)
      for (const act of ACTS)
        for (const dir of DIRS)
          for (let n = 0; n < ribbonFrameCount(act); n++)
            // 기본 생김새는 composeRibbon으로 바로, 나머지는 RibbonCache(앱과 같은 줄 단위 보관)로 합성
            frames.set(`${l}|${act}|${dir}|${n}`, cvToCanvas(l === 0 ? composeRibbon(sheets, LOOKS[l], act, dir, n) : cache.frame(LOOKS[l], act, dir, n)))
    const precomposeMs = performance.now() - t0
    /** 불러온 쪽 파일 해독 크기 합 */
    const sheetBytes = store.bytes()
    const frameBytes = frames.size * RIBBON_CELL * RIBBON_CELL * 4
    const frameOf = (s: Staff) => frames.get(`${s.look}|${s.act}|${s.dir}|${s.n % ribbonFrameCount(s.act)}`)!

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
      // 걷기 한 칸 또는 업무 몇 바퀴를 섞는다
      const dirs = DIRS.filter((d) => allowed.has(`${s.i + DIR_STEP[d][0]},${s.j + DIR_STEP[d][1]}`))
      if (dirs.length && rnd() < 0.6) {
        s.act = 'walk'
        s.dir = pick(dirs)
        s.left = ribbonFrameCount('walk')
      } else {
        s.act = 'work'
        s.dir = pick(DIRS)
        s.left = ribbonFrameCount('work') * (1 + Math.floor(rnd() * 3))
      }
      s.n = 0
    }
    const staff: Staff[] = Array.from({ length: N }, (_, k) => {
      const [i, j] = pick(visible)
      const s: Staff = { look: k % LOOKS.length, i, j, act: 'work', dir: 'south-east', n: 0, left: 0 }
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

    // ── 측정 ──
    const res: PerfResult = {
      params: { n: N, mode: MODE, zoom: ZOOM, sec: SEC },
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
      sheetMB: mb(sheetBytes),
      frameCacheMB: mb(frameBytes),
      frameCanvases: frames.size,
      bakeMs: r2(bakeMs),
      precomposeMs: r2(precomposeMs),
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

    const updateHud = () => {
      hud.textContent =
        `n=${N} mode=${MODE} zoom=${ZOOM} (${S}px/도트) ${res.phase} ${res.elapsedSec.toFixed(0)}/${SEC}s\n` +
        `화면 ${res.screenFps.toFixed(1)}fps · 그림 ${res.drawFps.toFixed(1)}fps\n` +
        `그리기 p50 ${res.drawMs.p50} p95 ${res.drawMs.p95} max ${res.drawMs.max}ms · 긴 프레임 ${res.longFrames}\n` +
        `힙 ${res.heapUsedMB ?? '-'}MB · 시트 ${res.sheetMB}MB · 장 캐시 ${res.frameCacheMB}MB\n` +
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
