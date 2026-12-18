// 새 사무실 0단계 시험 — 파티션 ㄴ자 이음 (iso-preview.html?partition=1). 앱 본 화면·저장 데이터와 무관 (정리드 2026-12-18)
// 위: 숫자 0~15 모양 16칸(가운데 칸 + 이웃 흐리게). 아래: 방 하나에 ㄴ·T·십자·일자·벽 닿음·재질 섞임·높이 다름을 놓아 둔 예.
// 방 칸을 누르면 고른 종류의 파티션을 놓고/빼고, 마우스를 올리면 놓을 모양과 바뀔 이웃을 미리 보여 준다.
// 캡처용 주소 값: &mode=layered|full16 · &zoom=1..4 · &debug=1(조각 경계 표시)
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { affectedCells, BIT, DIRS, solve, STEP, worldOf, type ArtMode, type Dir, type Partition, type PartHeight } from '../../../../shared/iso/partitionJoin.ts'
import { AX, AY, Buf, drawPieces, MATERIALS } from '../partitionArt'

const q = new URLSearchParams(location.search)
const TW = 64
const TH = 32
const SHAPE_LABEL = { single: '혼자', end: '끝', straight: '일자', corner: 'ㄴ자', tee: 'T자', cross: '십자' } as const

interface Kind {
  id: string
  label: string
  height: PartHeight
  material: string
}
const KINDS: Kind[] = [
  { id: 'low-fabric', label: '낮은 천', height: 'low', material: 'fabric' },
  { id: 'low-glass', label: '낮은 유리', height: 'low', material: 'glass' },
  { id: 'tall-wood', label: '높은 나무', height: 'tall', material: 'wood' },
  { id: 'tall-white', label: '높은 흰 벽', height: 'tall', material: 'white' },
]

/** 방: 12×9칸, 북쪽(gy=0 위 변)·서쪽(gx=0 왼 변)에 벽 */
const ROOM_W = 12
const ROOM_H = 9
const wallAt = (gx: number, gy: number, d: Dir) => (d === 'n' && gy === 0) || (d === 'w' && gx === 0)

const P = (gx: number, gy: number, k: string, rot: 0 | 1 = 0): Partition => {
  const kind = KINDS.find((x) => x.id === k)!
  return { gx, gy, height: kind.height, material: kind.material, rot }
}
/** 처음 놓아 둔 예 — 각 모양이 한 번 이상 나오게 */
const SAMPLE: Partition[] = [
  // 서쪽 벽에 붙은 높은 가벽 ㄴ자 (벽 닿음 + ㄴ자 + 끝)
  P(0, 3, 'tall-wood'), P(1, 3, 'tall-wood'), P(2, 3, 'tall-wood'), P(2, 4, 'tall-wood'), P(2, 5, 'tall-wood'),
  // 낮은 천 십자 + T
  P(6, 2, 'low-fabric'), P(5, 3, 'low-fabric'), P(6, 3, 'low-fabric'), P(7, 3, 'low-fabric'), P(6, 4, 'low-fabric'), P(8, 3, 'low-fabric'), P(8, 2, 'low-fabric'), P(8, 4, 'low-fabric'),
  // 천 + 유리 (높이 같음 → 이어짐, 만나는 자리 중립 기둥)
  P(5, 6, 'low-fabric'), P(6, 6, 'low-glass'), P(7, 6, 'low-glass'), P(7, 7, 'low-glass'),
  // 낮은 것과 높은 것이 만남 → 이어지지 않음 (각자 끝)
  P(10, 5, 'low-glass'), P(10, 6, 'tall-white'), P(10, 7, 'tall-white'),
  // 혼자 선 것 두 방향
  P(3, 8, 'low-fabric', 0), P(1, 7, 'tall-white', 1),
  // 북쪽 벽에 붙은 높은 흰 벽 일자
  P(10, 0, 'tall-white'), P(10, 1, 'tall-white'), P(10, 2, 'tall-white'),
]

function bufToCanvas(b: Buf): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = b.w
  c.height = b.h
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(b.px), b.w, b.h), 0, 0)
  return c
}

function diamond(g: CanvasRenderingContext2D, x: number, y: number, fill: string, stroke = 'rgba(80,110,160,0.25)') {
  g.beginPath()
  g.moveTo(x, y - TH / 2)
  g.lineTo(x + TW / 2, y)
  g.lineTo(x, y + TH / 2)
  g.lineTo(x - TW / 2, y)
  g.closePath()
  g.fillStyle = fill
  g.fill()
  g.strokeStyle = stroke
  g.stroke()
}

/** 목록을 (ox,oy) 원점의 격자에 그린다. ghost = 미리보기 칸(반투명) */
function drawList(g: CanvasRenderingContext2D, ox: number, oy: number, list: Partition[], mode: ArtMode, opts: { wallAt?: typeof wallAt; ghost?: Set<string>; fade?: Set<string>; debug?: boolean }) {
  const world = worldOf(list, opts.wallAt)
  for (const s of solve(world, list, mode)) {
    const key = `${s.p.gx},${s.p.gy}`
    const sx = ox + (s.p.gx - s.p.gy) * (TW / 2)
    const sy = oy + (s.p.gx + s.p.gy) * (TH / 2)
    g.globalAlpha = opts.ghost?.has(key) ? 0.55 : opts.fade?.has(key) ? 0.35 : 1
    g.drawImage(bufToCanvas(drawPieces(s.pieces, s.p.height, MATERIALS[s.p.material])), sx - AX, sy - AY)
    g.globalAlpha = 1
    if (opts.debug) {
      g.fillStyle = '#c0392b'
      g.font = '8px monospace'
      g.fillText(String(s.mask), sx - 4, sy + 4)
    }
  }
}

function drawRoomFloor(g: CanvasRenderingContext2D, ox: number, oy: number) {
  for (let gy = 0; gy < ROOM_H; gy++) for (let gx = 0; gx < ROOM_W; gx++) diamond(g, ox + (gx - gy) * 32, oy + (gx + gy) * 16, (gx + gy) % 2 ? '#eef3fa' : '#e6edf7')
  // 북쪽 벽(gy=0 위 변)과 서쪽 벽(gx=0 왼 변) — 높이 44 판
  g.strokeStyle = '#7d93b5'
  const wall = (x0: number, y0: number, x1: number, y1: number, fill: string) => {
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.lineTo(x1, y1 - 48)
    g.lineTo(x0, y0 - 48)
    g.closePath()
    g.fillStyle = fill
    g.fill()
    g.stroke()
  }
  // 칸(0,0) 위 꼭짓점에서 북쪽 벽은 (W-1,0)의 오른 꼭짓점까지, 서쪽 벽은 (0,H-1)의 왼 꼭짓점까지
  wall(ox, oy - 16, ox + ROOM_W * 32, oy + (ROOM_W - 1) * 16, '#dfe8f5')
  wall(ox, oy - 16, ox - ROOM_H * 32, oy + (ROOM_H - 1) * 16, '#cbd8ec')
}

export function PartitionTest() {
  const [mode, setMode] = useState<ArtMode>(q.get('mode') === 'full16' ? 'full16' : 'layered')
  const [zoom, setZoom] = useState(Number(q.get('zoom') ?? 2) || 2)
  const [kind, setKind] = useState(KINDS[0].id)
  const [list, setList] = useState<Partition[]>(SAMPLE)
  const [hover, setHover] = useState<[number, number] | null>(null)
  const [debug, setDebug] = useState(q.get('debug') === '1')
  const allRef = useRef<HTMLCanvasElement>(null)
  const roomRef = useRef<HTMLCanvasElement>(null)

  // 16모양: 4×4 칸, 칸마다 가운데 파티션 + 비트가 켜진 쪽 이웃(흐리게)
  const ALL_W = 4 * 150
  const ALL_H = 4 * 120
  useEffect(() => {
    const c = allRef.current!
    c.width = ALL_W
    c.height = ALL_H
    const g = c.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.fillStyle = '#f7faff'
    g.fillRect(0, 0, ALL_W, ALL_H)
    const m = KINDS.find((k) => k.id === kind)!
    for (let mask = 0; mask < 16; mask++) {
      const ox = (mask % 4) * 150 + 75
      const oy = Math.floor(mask / 4) * 120 + 70
      const items: Partition[] = [{ gx: 0, gy: 0, height: m.height, material: m.material }]
      const fade = new Set<string>()
      for (const d of DIRS)
        if (mask & BIT[d]) {
          const [dx, dy] = STEP[d]
          items.push({ gx: dx, gy: dy, height: m.height, material: m.material })
          fade.add(`${dx},${dy}`)
        }
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) if (!gx || !gy) diamond(g, ox + (gx - gy) * 32, oy + (gx + gy) * 16, gx || gy ? '#edf2f9' : '#dbe6f5')
      drawList(g, ox, oy, items, mode, { fade, debug })
      const s = solve(worldOf(items), items, mode).find((x) => x.p.gx === 0 && x.p.gy === 0)!
      g.fillStyle = '#23324d'
      g.font = '11px sans-serif'
      g.fillText(`${mask} · ${SHAPE_LABEL[s.shape]}`, ox - 70, oy - 56)
    }
  }, [mode, kind, debug, ALL_W, ALL_H])

  // 방: 원점(북서 모서리 칸 가운데)
  const R_OX = 9 * 32 + 40
  const R_OY = 72
  const ROOM_CW = (ROOM_W + ROOM_H) * 32 + 80
  const ROOM_CH = (ROOM_W + ROOM_H) * 16 + 110
  const preview = useMemo(() => {
    if (!hover) return { shown: list, ghost: new Set<string>(), fade: new Set<string>() }
    const [gx, gy] = hover
    const key = `${gx},${gy}`
    const has = list.some((p) => p.gx === gx && p.gy === gy)
    const k = KINDS.find((x) => x.id === kind)!
    const shown = has ? list.filter((p) => !(p.gx === gx && p.gy === gy)) : [...list, { gx, gy, height: k.height, material: k.material }]
    // 모양이 바뀌는 이웃 = 같이 다시 계산되는 칸 중 지금 파티션이 있는 칸
    const ghost = new Set(affectedCells(gx, gy).map(([x, y]) => `${x},${y}`).filter((s) => s === key || shown.some((p) => `${p.gx},${p.gy}` === s)))
    return { shown, ghost, fade: new Set<string>() }
  }, [hover, list, kind])

  useEffect(() => {
    const c = roomRef.current!
    c.width = ROOM_CW
    c.height = ROOM_CH
    const g = c.getContext('2d')!
    g.imageSmoothingEnabled = false
    g.fillStyle = '#f7faff'
    g.fillRect(0, 0, ROOM_CW, ROOM_CH)
    drawRoomFloor(g, R_OX, R_OY)
    if (hover) diamond(g, R_OX + (hover[0] - hover[1]) * 32, R_OY + (hover[0] + hover[1]) * 16, 'rgba(80,140,255,0.25)', '#4a7fd8')
    drawList(g, R_OX, R_OY, preview.shown, mode, { wallAt, ghost: preview.ghost, debug })
  }, [preview, hover, mode, debug, R_OX, ROOM_CW, ROOM_CH])

  const cellAt = (e: React.MouseEvent<HTMLCanvasElement>): [number, number] | null => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / zoom - R_OX
    const y = (e.clientY - r.top) / zoom - R_OY
    const gx = Math.round((x / 32 + y / 16) / 2)
    const gy = Math.round((y / 16 - x / 32) / 2)
    return gx >= 0 && gy >= 0 && gx < ROOM_W && gy < ROOM_H ? [gx, gy] : null
  }
  const toggle = (cell: [number, number] | null) => {
    if (!cell) return
    const [gx, gy] = cell
    const k = KINDS.find((x) => x.id === kind)!
    setList((l) => (l.some((p) => p.gx === gx && p.gy === gy) ? l.filter((p) => !(p.gx === gx && p.gy === gy)) : [...l, { gx, gy, height: k.height, material: k.material }]))
  }

  const pix = { imageRendering: 'pixelated' as const }
  return (
    <div className="min-h-screen bg-slate-50 p-4 text-sm text-slate-800">
      <h1 className="mb-1 text-base font-semibold">새 사무실 0단계 시험 · 파티션 ㄴ자 이음</h1>
      <p className="mb-3 text-slate-500">그림은 코드로 그린 임시 도트(원본 1배)입니다. 방 칸을 누르면 놓기/빼기, 올리면 미리보기.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        <span className="self-center text-slate-500">방식</span>
        {(['layered', 'full16'] as const).map((m) => (
          <Button key={m} size="sm" variant={mode === m ? 'default' : 'outline'} onClick={() => setMode(m)}>
            {m === 'layered' ? '기둥+팔 겹침 (5조각)' : '16장'}
          </Button>
        ))}
        <span className="ml-3 self-center text-slate-500">종류</span>
        {KINDS.map((k) => (
          <Button key={k.id} size="sm" variant={kind === k.id ? 'default' : 'outline'} onClick={() => setKind(k.id)}>
            {k.label}
          </Button>
        ))}
        <span className="ml-3 self-center text-slate-500">확대</span>
        {[1, 2, 3, 4].map((z) => (
          <Button key={z} size="sm" variant={zoom === z ? 'default' : 'outline'} onClick={() => setZoom(z)}>
            {z}배
          </Button>
        ))}
        <Button size="sm" variant={debug ? 'default' : 'outline'} onClick={() => setDebug((d) => !d)}>
          숫자 표시
        </Button>
        <Button size="sm" variant="outline" onClick={() => setList(SAMPLE)}>
          처음 배치로
        </Button>
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <section>
          <h2 className="mb-1 font-medium">숫자 0~15 모양 (북1·동2·남4·서8)</h2>
          <canvas ref={allRef} style={{ ...pix, width: ALL_W * Math.min(zoom, 2), height: ALL_H * Math.min(zoom, 2) }} />
        </section>
        <section>
          <h2 className="mb-1 font-medium">방 배치 예 (북·서 벽 = 이웃으로 침)</h2>
          <canvas
            ref={roomRef}
            data-testid="room"
            style={{ ...pix, width: ROOM_CW * zoom, height: ROOM_CH * zoom, cursor: 'pointer' }}
            onMouseMove={(e) => setHover(cellAt(e))}
            onMouseLeave={() => setHover(null)}
            onClick={(e) => toggle(cellAt(e))}
          />
        </section>
      </div>
    </div>
  )
}
