// 앱 아이콘 배경 — '벽+창 중심' 사무실 장면 1배. render.mts를 복사해 만든 것 (render.mts는 그대로).
// 방은 앱 artRoom(cols,rows,finish), 가구·벽 소품은 앱 drawItem과 같은 길(artItem 코드 그림 → officeItem 새 그림)로 그린다. 그림은 새로 그리거나 줄이지 않는다.
// 사용 (app 폴더에서): node --import ../docs/design-refresh/app-icon-renewal/desk-staff/tool/register.mjs ../docs/design-refresh/app-icon-renewal/desk-staff/tool/render-bg-wall.mts
import fs from 'node:fs'
import zlib from 'node:zlib'
const R = new URL('../../../../../app/', import.meta.url).pathname
const OUT = new URL('./out/officebg/', import.meta.url).pathname
fs.mkdirSync(OUT, { recursive: true })
const { readPng } = await import(R + 'scripts/readPng.mts')
// officeSprite.ts의 브라우저 전용 부분 대신 (register.mjs 로더가 바꿔 끼움)
const officeDir = R + 'src/renderer/map/iso/office/'
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.png') ? [d + e.name] : []))
;(globalThis as any).__officeGlob = () => Object.fromEntries(walk(officeDir).map((f) => ['./office/' + f.slice(officeDir.length), 'file://' + f]))
;(globalThis as any).__imageToCv = async (url: string) => readPng(new URL(url))

const A = await import(R + 'src/renderer/map/iso/isoArt.ts')
const OS = await import(R + 'src/renderer/map/iso/officeSprite.ts')
const { HW, HH, WALL_T, WALL_H, SLAB } = await import(R + 'src/shared/iso/grid.ts')
await OS.preloadOfficeArt()
if (!OS.isOfficeArtReady()) throw new Error('office art not ready')
for (const k of ['floor-base-wood', 'wall-cream', 'window-R', 'window-L']) if (!OS.officeSheet(k)) throw new Error('missing sheet ' + k)

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b: Buffer) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
function writePng(path: string, w: number, h: number, px: Uint8ClampedArray) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  fs.writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}

// ── 방 ──
const COLS = Number(process.env.COLS ?? 4), ROWS = Number(process.env.ROWS ?? 4)
// 창 2개 → ceil(2/2)=1개는 오른쪽 뒤 벽(gy=0, window-R), 1개는 왼쪽 뒤 벽(gx=0, window-L). 자리는 앱 windowsAlong(len,1) = 벽 가운데
const finish = { material: 3, floor: 'wood', wall: 'wall-cream', windows: 2 }
const room = A.artRoom(COLS, ROWS, finish)
// 방 그림 둘레에 여백을 두고 그린다 (가구가 벽 위로 솟아도 잘리지 않게 — 마지막에 꽉 맞게 자름)
const PAD = 40
const [ox, oy] = [room.o[0] + PAD, room.o[1] + PAD]
const windowsAlong = (len: number, want: number) => { const n = Math.max(0, Math.min(want, Math.floor(len / 1.8))); return Array.from({ length: n }, (_, i) => ((i + 0.5) * len) / n - 0.65) }
const nS = Math.ceil(finish.windows / 2)

// ── 놓을 것: [품목 id, gx, gy, rot] — 벽 소품은 앱 장면처럼 뒤 벽에 닿는 칸이면 ~wR(gy=0)·~wL(gx=0) 표시를 붙인다 (wallSideOf) ──
type Place = { id: string; gx: number; gy: number; r: 0 | 1 | 2 | 3 }
const PLACES: Place[] = JSON.parse(process.env.PLACES ?? 'null') ?? [
  // 4×4 방의 창은 벽 가운데 약 2칸(along 1~3)을 차지해, 남는 벽은 양 끝 1칸씩뿐 — 벽걸이 시계(약 1.75칸)·액자(약 2.3칸)는 창이나 벽 끝을 넘어서
  // 바닥에 서는 1×1 가구만 벽에 붙인다. 앞면 방향: 이 그림들은 r0이 ↘(왼쪽 뒤 벽 gx=0용), r3(반전)이 ↙(오른쪽 뒤 벽 gy=0용)
  { id: 'monstera', gx: 0, gy: 0, r: 0 }, // 두 벽이 만나는 뒤 구석
  { id: 'lv-kettle-shelf', gx: 3, gy: 0, r: 3 }, // 오른쪽 뒤 벽 끝, 창 오른쪽
  { id: 'record-shelf', gx: 0, gy: 3, r: 0 }, // 왼쪽 뒤 벽 끝, 창 왼쪽
]
const at = (gx: number, gy: number) => [ox + (gx - gy) * HW, oy + (gx + gy) * HH]
const W = room.cv.w + PAD * 2, H = room.cv.h + PAD * 2
const img = new Uint8ClampedArray(W * H * 4)
for (let y = 0; y < room.cv.h; y++) img.set(room.cv.px.subarray(y * room.cv.w * 4, (y + 1) * room.cv.w * 4), ((y + PAD) * W + PAD) * 4)
const over = (src: any, dx: number, dy: number) => {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const tx = x + dx, ty = y + dy
    const s = (y * src.w + x) * 4, a = src.px[s + 3] / 255
    if (!a) continue
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) throw new Error('out of canvas ' + [tx, ty])
    const d = (ty * W + tx) * 4
    const da = img[d + 3] / 255, oa = a + da * (1 - a)
    for (let c = 0; c < 3; c++) img[d + c] = Math.round((src.px[s + c] * a + img[d + c] * da * (1 - a)) / oa)
    img[d + 3] = Math.round(oa * 255)
  }
}
// 앞뒤 순서: 벽 소품 먼저(벽면), 그다음 바닥 가구를 깊이(gx+gy) 순으로
const drawn = PLACES.map((p) => {
  const cells = [{ gx: p.gx, gy: p.gy }]
  const side = OS.wallSideOf(p.id, cells)
  const skin = side ? `${p.id}${OS.WALL_MARK}${side}` : p.id
  const code = A.artItem(skin, p.r, undefined, false)
  const art = OS.officeItem(skin, p.r, code, undefined, false, false) ?? code
  const [ax, ay] = at(p.gx, p.gy)
  return { ...p, skin, side, art, key: OS.officeKeyOf(skin), dx: Math.round(ax - art.o[0]), dy: Math.round(ay - art.o[1]), depth: side ? -1 : p.gx + p.gy }
}).sort((a, b) => a.depth - b.depth)
for (const d of drawn) {
  if (d.art.isPlaceholder) throw new Error('placeholder art for ' + d.id)
  over(d.art.cv, d.dx, d.dy)
}

// 꽉 맞게 자르기
let x0 = W, y0 = H, x1 = -1, y1 = -1
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
const cw = x1 - x0 + 1, ch = y1 - y0 + 1
const crop = new Uint8ClampedArray(cw * ch * 4)
for (let y = 0; y < ch; y++) crop.set(img.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + cw) * 4), y * cw * 4)
const NAME = process.env.NAME ?? 'wall-scene'
const outDir = process.env.OUTDIR ?? OUT
writePng(outDir + NAME + '.png', cw, ch, crop)
// 6배 확인본 (NEAREST)
const S6 = 6, big = new Uint8ClampedArray(cw * S6 * ch * S6 * 4)
for (let y = 0; y < ch * S6; y++) for (let x = 0; x < cw * S6; x++) { const s = (((y / S6) | 0) * cw + ((x / S6) | 0)) * 4, d = (y * cw * S6 + x) * 4; for (let c = 0; c < 4; c++) big[d + c] = crop[s + c] }
writePng(process.env.X6 ?? '/tmp/officebg-wall-x6.png', cw * S6, ch * S6, big)

const inCrop = (p: number[]) => [+(p[0] - x0).toFixed(2), +(p[1] - y0).toFixed(2)]
const cell = (gx: number, gy: number) => ({ top: inCrop(at(gx, gy)), right: inCrop(at(gx + 1, gy)), bottom: inCrop(at(gx + 1, gy + 1)), left: inCrop(at(gx, gy + 1)), center: inCrop(at(gx + 0.5, gy + 0.5)) })
// 창: 벽 따라 가운데 a = w0 + 0.65 (officeSurface renewalWindowPx), 높이 가운데 z = WINDOW_LIFT(25)
const winR = windowsAlong(COLS, nS).map((w0) => { const a = w0 + 0.65; return { wall: 'R (gy=0, 오른쪽 뒤 벽)', sheet: 'window-R', alongCenter: a, floorPointUnderCenter: inCrop(at(a, 0)), centerApprox: inCrop([at(a, 0)[0], at(a, 0)[1] - 25]) } })
const winL = windowsAlong(ROWS, finish.windows - nS).map((w0) => { const a = w0 + 0.65; return { wall: 'L (gx=0, 왼쪽 뒤 벽)', sheet: 'window-L', alongCenter: a, floorPointUnderCenter: inCrop(at(0, a)), centerApprox: inCrop([at(0, a)[0], at(0, a)[1] - 25]) } })
const corner = inCrop(at(0, 0))
const meta = {
  note: 'art px 1x. Room = app artRoom(cols,rows,finish) (isoArt.ts) with renewal sheets; items = artItem + officeItem like drawItem (wall items with ~wL/~wR like IsoOfficeScene skins). Coordinates are in wall-scene.png (after crop). Fractional because WALL_T*HW = 2.88.',
  size: [cw, ch],
  room: { cols: COLS, rows: ROWS, finish },
  cropOffsetInArtRoomCanvas: [x0 - PAD, y0 - PAD],
  artRoomCanvas: [room.cv.w, room.cv.h],
  roomOrigin_cell00_topVertex: corner,
  backCorner: { x: corner[0], floorY: corner[1], wallTopY: +(corner[1] - WALL_H).toFixed(2), note: '두 뒤 벽이 만나는 안쪽 모서리 선: x = 이 값, 바닥 y = floorY ~ 벽 위 wallTopY' },
  constants: { HW, HH, WALL_H, SLAB, WALL_T, tileStep: { gx: [HW, HH], gy: [-HW, HH] } },
  windows: [...winR, ...winL],
  items: drawn.map((d) => ({ id: d.id, artKey: d.key, skin: d.skin, wallSide: d.side, cell: [d.gx, d.gy], rot: d.r, drawnAt: [d.dx - x0, d.dy - y0], size: [d.art.cv.w, d.art.cv.h], itemO: d.art.o })),
  emptyFloorCells: Array.from({ length: COLS * ROWS }, (_, i) => [i % COLS, (i / COLS) | 0]).filter(([gx, gy]) => !drawn.some((d) => !d.side && d.gx === gx && d.gy === gy)).map(([gx, gy]) => `${gx},${gy}`),
  floorFrontVertex: inCrop(at(COLS, ROWS)),
  floorCenter: inCrop(at(COLS / 2, ROWS / 2)),
  cells: Object.fromEntries(Array.from({ length: ROWS }, (_, gy) => Array.from({ length: COLS }, (_, gx) => [`${gx},${gy}`, cell(gx, gy)])).flat()),
}
fs.writeFileSync(outDir + NAME + '-meta.json', JSON.stringify(meta, null, 1))
console.log(JSON.stringify({ size: meta.size, corner: meta.backCorner, windows: meta.windows, items: meta.items.map((i) => [i.id, i.cell, i.drawnAt]) }))
