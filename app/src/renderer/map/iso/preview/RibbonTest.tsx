// 새 사무실 0단계 시험 — 리본 직원 1명 (iso-preview.html?ribbon=1). 앱 본 화면·저장 데이터와 무관 (2026-12-18)
// 그림은 PixelLab 시트만 쓴다(ribbonSheet.ts · 쪽 파일 불러오기 ribbonLoad.ts). 바닥 칸 64×32 기준선만 선으로 긋는다(크기 비교용, 그림 아님).
// 캡처용 주소 값: &view=stage|grid · &auto=0 · &act=walk · &dir=south-east · &f=3 · &hair=#2b2b33 · &skin=#8d5a3b
//                &top=off|#7fb8ff · &bottoms=off|#8a8f99 · &shoes=off|#2c3e70 · &hat=on · &zoom=3
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { RibbonSheetStore, ribbonNeeds } from '../ribbonLoad'
import {
  cvToCanvas,
  DEFAULT_LOOK,
  RIBBON_ACTIONS,
  RIBBON_CELL,
  RIBBON_DIRS,
  RIBBON_FOOT,
  RibbonCache,
  ribbonAction,
  ribbonFrameCount,
  ribbonSrcCell,
  type ClothPart,
  type RibbonAction,
  type RibbonDir,
  type RibbonLook,
} from '../ribbonSheet'

const q = new URLSearchParams(location.search)
const TILE_W = 64
const TILE_H = 32
const STAGE_W = 360
const STAGE_H = 220
/** 한 장 시간 (ms) */
const TICK = 110

const HAIR_COLORS: [string, string | null][] = [['원본', null], ['검정', '#2b2b33'], ['금발', '#e8c46a'], ['밤색', '#6b3f2a']]
const SKIN_COLORS: [string, string | null][] = [['원본', null], ['밝음', '#f6d3bd'], ['중간', '#d9a27c'], ['까무잡잡', '#8d5a3b']]
const CLOTH_COLORS: Record<ClothPart, [string, string | null][]> = {
  top: [['원본', null], ['하늘', '#7fb8ff'], ['남색', '#34407a'], ['회색', '#9aa3ae']],
  bottoms: [['원본', null], ['회색', '#8a8f99'], ['남색', '#2c3e70'], ['베이지', '#cdb68f']],
  shoes: [['원본', null], ['남색', '#2c3e70'], ['갈색', '#6b4a32'], ['검정', '#2a2a30']],
}
const PART_LABEL: Record<ClothPart, string> = { top: '윗옷', bottoms: '바지', shoes: '신발' }
const ACTION_LABEL: Record<RibbonAction, string> = { idle: '대기', walk: '걷기', sit: '착석', work: '업무', stand: '일어서기' }
const DIR_LABEL: Record<RibbonDir, string> = { 'south-east': '↘ 남동', 'south-west': '↙ 남서', 'north-east': '↗ 북동', 'north-west': '↖ 북서' }
/** 걷는 방향 → 한 장에 움직이는 양 (한 칸 대각선 = 32,16 을 9장에) */
const STEP: Record<RibbonDir, [number, number]> = { 'south-east': [1, 1], 'south-west': [-1, 1], 'north-west': [-1, -1], 'north-east': [1, -1] }

/** 자동 재생 순서 — 방향마다 대기 2바퀴 → 걷기 2바퀴(두 칸) → 착석 → 업무 3바퀴 → 일어서기. 남동→남서→북서→북동으로 돌면 제자리로 온다 */
const AUTO_DIRS: RibbonDir[] = ['south-east', 'south-west', 'north-west', 'north-east']
const AUTO_STEPS: [RibbonAction, number][] = [['idle', 2], ['walk', 2], ['sit', 1], ['work', 3], ['stand', 1]]
interface Shot {
  action: RibbonAction
  dir: RibbonDir
  n: number
  x: number
  y: number
}
function buildTimeline(): Shot[] {
  const out: Shot[] = []
  let x = 0
  let y = 0
  for (const dir of AUTO_DIRS)
    for (const [action, loops] of AUTO_STEPS) {
      const len = ribbonFrameCount(action)
      for (let i = 0; i < len * loops; i++) {
        if (action === 'walk') {
          x += (STEP[dir][0] * TILE_W) / 2 / len
          y += (STEP[dir][1] * TILE_H) / 2 / len
        }
        out.push({ action, dir, n: i % len, x: Math.round(x), y: Math.round(y) })
      }
    }
  return out
}

const pickColor = (v: string | null) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : null)
function lookFromQuery(): RibbonLook {
  const cloth = (p: ClothPart) => ({ on: q.get(p) !== 'off', color: pickColor(q.get(p)) })
  return { hair: pickColor(q.get('hair')), skin: pickColor(q.get('skin')), cloth: { top: cloth('top'), bottoms: cloth('bottoms'), shoes: cloth('shoes') }, hat: q.get('hat') === 'on' }
}
/** 화면에서 모든 동작을 고를 수 있으니 그 생김새에 필요한 부위 × 전체 동작 */
const needsOf = (look: RibbonLook) => ribbonNeeds([{ look, actions: RIBBON_ACTIONS }])

export function RibbonTest() {
  const [store] = useState(() => new RibbonSheetStore())
  const [firstLook] = useState<RibbonLook>(() => ({ ...DEFAULT_LOOK, ...lookFromQuery() }))
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    store.ensure(needsOf(firstLook)).then(
      () => setReady(true),
      (e: unknown) => setError(String(e)),
    )
  }, [store, firstLook])
  if (error) return <p style={{ padding: 20, color: '#b00' }}>시트를 읽지 못했습니다: {error}</p>
  if (!ready) return <p style={{ padding: 20 }}>리본 직원 시트를 읽는 중…</p>
  return <RibbonLab store={store} firstLook={firstLook} />
}

function RibbonLab({ store, firstLook }: { store: RibbonSheetStore; firstLook: RibbonLook }) {
  // store.sheets는 같은 객체에 쪽 파일이 더해진다 — 보관함은 한 번만 만든다
  const cache = useMemo(() => new RibbonCache(store.sheets), [store])
  const timeline = useMemo(buildTimeline, [])
  /** look = 고른 생김새, shown = 쪽 파일을 다 불러와 그리는 생김새 (모자를 켜면 hat 쪽 파일을 불러온 뒤 바뀐다) */
  const [look, setLook] = useState<RibbonLook>(firstLook)
  const [shown, setShown] = useState<RibbonLook>(firstLook)
  const [loadError, setLoadError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    store.ensure(needsOf(look)).then(
      () => live && setShown(look),
      (e: unknown) => live && setLoadError(String(e)),
    )
    return () => {
      live = false
    }
  }, [store, look])
  const [view, setView] = useState(q.get('view') === 'grid' ? 'grid' : 'stage')
  const [auto, setAuto] = useState(q.get('auto') !== '0')
  const [action, setAction] = useState<RibbonAction>((RIBBON_ACTIONS as readonly string[]).includes(q.get('act') ?? '') ? (q.get('act') as RibbonAction) : 'idle')
  const [dir, setDir] = useState<RibbonDir>((RIBBON_DIRS as readonly string[]).includes(q.get('dir') ?? '') ? (q.get('dir') as RibbonDir) : 'south-east')
  const [paused, setPaused] = useState(q.has('f'))
  const [tick, setTick] = useState(Number(q.get('f')) || 0)
  const [zoom, setZoom] = useState(Number(q.get('zoom')) || 3)
  const [mem, setMem] = useState({ bytes: 0, count: 0, sheetBytes: 0 })
  const stage = useRef<HTMLCanvasElement>(null)
  const big = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (paused) return
    const id = setInterval(() => setTick((t) => t + 1), TICK)
    return () => clearInterval(id)
  }, [paused])

  // 수동: 한 번만 도는 동작(착석·일어서기)은 마지막 장에서 멈춘다
  const shot: Shot = auto
    ? timeline[tick % timeline.length]
    : { action, dir, n: ribbonAction(action).loop ? tick % ribbonFrameCount(action) : Math.min(tick, ribbonFrameCount(action) - 1), x: 0, y: 0 }

  useEffect(() => {
    if (view !== 'stage') return
    const c = stage.current
    const z = big.current
    if (!c || !z) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, STAGE_W, STAGE_H)
    const ox = STAGE_W / 2
    const oy = STAGE_H / 2 - 10
    drawFloorGuide(ctx, ox, oy)
    const cell = cvToCanvas(cache.frame(shown, shot.action, shot.dir, shot.n))
    ctx.drawImage(cell, ox + shot.x - RIBBON_FOOT.x, oy + shot.y - RIBBON_FOOT.y)
    const zx = z.getContext('2d')!
    zx.imageSmoothingEnabled = false
    zx.clearRect(0, 0, z.width, z.height)
    zx.drawImage(c, 0, 0, z.width, z.height)
    setMem({ bytes: cache.bytes(), count: cache.count, sheetBytes: store.bytes() })
  }, [view, cache, store, shown, shot.action, shot.dir, shot.n, shot.x, shot.y, zoom])

  const setCloth = (p: ClothPart, v: Partial<RibbonLook['cloth'][ClothPart]>) => setLook((l) => ({ ...l, cloth: { ...l.cloth, [p]: { ...l.cloth[p], ...v } } }))

  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif', fontSize: 13, color: '#1d2b3a', background: '#f5f9ff', minHeight: '100vh' }}>
      <h1 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px' }}>리본 직원 시험 (PixelLab 시트 · 칸 {RIBBON_CELL}px · 발 기준점 {RIBBON_FOOT.x},{RIBBON_FOOT.y})</h1>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <Seg label="보기" value={view} options={[['stage', '재생'], ['grid', '전체 장']]} onChange={setView} />
        {view === 'stage' && (
          <>
            <Seg label="재생" value={auto ? 'auto' : 'manual'} options={[['auto', '자동 순서'], ['manual', '직접 고르기']]} onChange={(v) => (setAuto(v === 'auto'), setTick(0))} />
            <Btn on={false} onClick={() => setPaused((p) => !p)}>{paused ? '▶ 재생' : '❚❚ 멈춤'}</Btn>
            <Btn on={false} onClick={() => (setPaused(true), setTick((t) => t + 1))}>한 장 ▶</Btn>
            <Seg label="확대" value={String(zoom)} options={[['2', '2배'], ['3', '3배'], ['4', '4배']]} onChange={(v) => setZoom(Number(v))} />
          </>
        )}
      </div>
      {view === 'stage' && !auto && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <Seg label="동작" value={action} options={RIBBON_ACTIONS.map((a) => [a, ACTION_LABEL[a]])} onChange={(v) => (setAction(v as RibbonAction), setTick(0))} />
          <Seg label="방향" value={dir} options={RIBBON_DIRS.map((d) => [d, DIR_LABEL[d]])} onChange={(v) => setDir(v as RibbonDir)} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <Seg label="머리색" value={look.hair ?? ''} options={HAIR_COLORS.map(([n, c]) => [c ?? '', n])} onChange={(v) => setLook((l) => ({ ...l, hair: v || null }))} />
        <Seg label="피부색" value={look.skin ?? ''} options={SKIN_COLORS.map(([n, c]) => [c ?? '', n])} onChange={(v) => setLook((l) => ({ ...l, skin: v || null }))} />
        {(['top', 'bottoms', 'shoes'] as const).map((p) => (
          <Seg
            key={p}
            label={PART_LABEL[p]}
            value={look.cloth[p].on ? (look.cloth[p].color ?? '') : 'off'}
            options={[...CLOTH_COLORS[p].map(([n, c]): [string, string] => [c ?? '', n]), ['off', '벗기']]}
            onChange={(v) => setCloth(p, v === 'off' ? { on: false } : { on: true, color: v || null })}
          />
        ))}
        <Seg label="모자" value={look.hat ? 'on' : 'off'} options={[['off', '리본'], ['on', '베레모']]} onChange={(v) => setLook((l) => ({ ...l, hat: v === 'on' }))} />
      </div>

      {view === 'stage' ? (
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <figure style={{ margin: 0 }}>
            <canvas ref={stage} width={STAGE_W} height={STAGE_H} style={{ background: '#ffffff', border: '1px solid #d6e2f0' }} />
            <figcaption style={{ color: '#5b6b7c' }}>실제 크기 (1배)</figcaption>
          </figure>
          <figure style={{ margin: 0 }}>
            <canvas ref={big} width={STAGE_W * zoom} height={STAGE_H * zoom} style={{ background: '#ffffff', border: '1px solid #d6e2f0', imageRendering: 'pixelated' }} />
            <figcaption style={{ color: '#5b6b7c' }}>
              {zoom}배 · {ACTION_LABEL[shot.action]} {DIR_LABEL[shot.dir]} {shot.n + 1}/{ribbonFrameCount(shot.action)}장 (시트 열 {ribbonSrcCell(shot.action, shot.dir, shot.n).col}) · 합성 보관 {mem.count}줄 {(mem.bytes / 1024 / 1024).toFixed(2)}MB · 쪽 파일 {(mem.sheetBytes / 1024 / 1024).toFixed(2)}MB
              {loadError && <span style={{ color: '#b00' }}> · 시트를 읽지 못했습니다: {loadError}</span>}
            </figcaption>
          </figure>
        </div>
      ) : (
        <AllFrames cache={cache} look={shown} zoom={zoom} />
      )}
    </div>
  )
}

/** 동작 5 × 방향 4 × 9장 — 1배(또는 확대)로 한 장에 (검수용) */
function AllFrames({ cache, look, zoom }: { cache: RibbonCache; look: RibbonLook; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const scale = Math.min(zoom, 2)
  const rows = RIBBON_ACTIONS.flatMap((a) => RIBBON_DIRS.map((d) => [a, d] as const))
  const LABEL = 92
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.font = '12px system-ui'
    rows.forEach(([a, d], r) => {
      ctx.fillStyle = '#1d2b3a'
      ctx.fillText(`${ACTION_LABEL[a]} ${DIR_LABEL[d]}`, 4, r * RIBBON_CELL * scale + 20)
      for (let n = 0; n < ribbonFrameCount(a); n++)
        ctx.drawImage(cvToCanvas(cache.frame(look, a, d, n)), LABEL + n * RIBBON_CELL * scale, r * RIBBON_CELL * scale, RIBBON_CELL * scale, RIBBON_CELL * scale)
      // 발 기준 줄 (57) 표시
      ctx.fillStyle = 'rgba(80,140,230,0.35)'
      ctx.fillRect(LABEL, (r * RIBBON_CELL + RIBBON_FOOT.y) * scale, 9 * RIBBON_CELL * scale, 1)
    })
  }, [cache, look, scale])
  return <canvas ref={ref} width={LABEL + 9 * RIBBON_CELL * scale} height={rows.length * RIBBON_CELL * scale} style={{ border: '1px solid #d6e2f0', imageRendering: 'pixelated' }} />
}

/** 바닥 칸 64×32 기준선 (크기 비교용 얇은 선 — 바닥 그림이 아니다) */
function drawFloorGuide(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  ctx.strokeStyle = '#dbe6f3'
  ctx.lineWidth = 1
  // 칸 좌표 (u, v) → 화면: 발 기준점이 칸 가운데에 오도록 반 칸 밀어 둔다
  const at = (u: number, v: number) => [ox + (u - v) * (TILE_W / 2) + 0.5, oy + (u + v - 1) * (TILE_H / 2) + 0.5] as const
  const R = 4
  for (let k = -R; k <= R + 1; k++)
    for (const [a, b] of [
      [at(k, -R), at(k, R + 1)],
      [at(-R, k), at(R + 1, k)],
    ]) {
      ctx.beginPath()
      ctx.moveTo(a[0], a[1])
      ctx.lineTo(b[0], b[1])
      ctx.stroke()
    }
}

/** 시험 화면 단추 — 앱 공용 단추 부품(작은 크기), 고른 것은 채운 색 */
function Btn({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button size="sm" variant={on ? 'default' : 'outline'} onClick={onClick}>
      {children}
    </Button>
  )
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
      <b style={{ fontWeight: 600, marginRight: 2 }}>{label}</b>
      {options.map(([v, n]) => (
        <Btn key={v || 'orig'} on={v === value} onClick={() => onChange(v)}>
          {n}
        </Btn>
      ))}
    </span>
  )
}
