// 앱 아이콘 배경 '바닥+가구 중심' 장면 1배 — render.mts를 복사해 바꿈. 앱 그림 코드(isoArt artRoom·artItem + officeSprite officeItem)를 그대로 불러 그린다.
// 사용 (app 폴더에서): node --import ../docs/design-refresh/app-icon-renewal/desk-staff/tool/register.mjs ../docs/design-refresh/app-icon-renewal/desk-staff/tool/render-bg-floor.mts
import fs from 'node:fs'
import zlib from 'node:zlib'
const R = new URL('../../../../../app/', import.meta.url).pathname
const OUT = new URL('./out/officebg/', import.meta.url).pathname
fs.mkdirSync(OUT, { recursive: true })
const { readPng } = await import(R + 'scripts/readPng.mts')
const officeDir = R + 'src/renderer/map/iso/office/'
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.png') ? [d + e.name] : []))
;(globalThis as any).__officeGlob = () => Object.fromEntries(walk(officeDir).map((f) => ['./office/' + f.slice(officeDir.length), 'file://' + f]))
;(globalThis as any).__imageToCv = async (url: string) => readPng(new URL(url))

const A = await import(R + 'src/renderer/map/iso/isoArt.ts')
const OS = await import(R + 'src/renderer/map/iso/officeSprite.ts')
const { HW, HH } = await import(R + 'src/shared/iso/grid.ts')
await OS.preloadOfficeArt()
if (!OS.isOfficeArtReady()) throw new Error('office art not ready')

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
const COLS = +(process.env.COLS ?? 6), ROWS = +(process.env.ROWS ?? 6)
const finish = { material: 3, floor: 'floor-carpet', wall: 'wall-cream', windows: 1 } // 그레이 카펫(상점 바닥재) + 크림 벽, 창 1개 = 오른쪽 뒤 벽(gy=0)
for (const k of ['floor-carpet', 'wall-cream']) if (!OS.officeSheet(k)) throw new Error('missing sheet ' + k)
const room = A.artRoom(COLS, ROWS, finish)
const PAD = 60 // 큰 가구가 방 그림판 위로 나갈 수 있어 여백
const W = room.cv.w + PAD * 2, H = room.cv.h + PAD * 2
const img = new Uint8ClampedArray(W * H * 4)
for (let y = 0; y < room.cv.h; y++) img.set(room.cv.px.subarray(y * room.cv.w * 4, (y + 1) * room.cv.w * 4), ((y + PAD) * W + PAD) * 4)
const ox = room.o[0] + PAD, oy = room.o[1] + PAD
const at = (gx: number, gy: number) => [ox + (gx - gy) * HW, oy + (gx + gy) * HH]
const over = (src: any, dx: number, dy: number) => {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const tx = x + dx, ty = y + dy
    const s = (y * src.w + x) * 4, a = src.px[s + 3] / 255
    if (!a) continue
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) throw new Error('out of canvas')
    const d = (ty * W + tx) * 4, da = img[d + 3] / 255, oa = a + da * (1 - a)
    for (let c = 0; c < 3; c++) img[d + c] = Math.round((src.px[s + c] * a + img[d + c] * da * (1 - a)) / oa)
    img[d + 3] = Math.round(oa * 255)
  }
}

// ── 가구 (앱 품목 id, 칸 = 로컬 (0,0) 칸, rot). 책상·의자 짝은 autoArrange처럼 의자 (gx,gy) + 책상 (gx,gy+1) r0 ──
type Place = { id: string; gx: number; gy: number; r: 0 | 1 | 2 | 3; floor?: boolean }
const items: Place[] = (JSON.parse(process.env.FLOOR_ITEMS ?? 'null') as Place[] | null) ?? [
  { id: 'monstera', gx: 0, gy: 0, r: 0 },
  { id: 'bookshelf', gx: 0, gy: 1, r: 3 },
  { id: 'floor-lamp', gx: 0, gy: 3, r: 0 },
  { id: 'prop-cooler', gx: 5, gy: 0, r: 0 },
  { id: 'chair', gx: 4, gy: 1, r: 0 },
  { id: 'desk', gx: 4, gy: 2, r: 0 },
  { id: 'sofa-green', gx: 5, gy: 4, r: 1 },
]
const drawn: any[] = []
const art = items.map((p) => {
  const code = A.artItem(p.id, p.r, undefined, false)
  const neu = OS.officeItem(p.id, p.r, code, undefined, false, false)
  if (!neu) console.warn('no new art for', p.id, '(code art used)')
  const a = neu ?? code
  return { p, a, key: OS.officeKeyOf(p.id), isNew: !!neu }
})
// 바닥 깔개 먼저, 그다음 뒤(gx+gy 작은 것)부터
art.sort((u, v) => (v.p.floor ? 1 : 0) - (u.p.floor ? 1 : 0) || (u.p.gx + u.p.gy + (u.a.w + u.a.d) / 2) - (v.p.gx + v.p.gy + (v.a.w + v.a.d) / 2))
for (const { p, a, key, isNew } of art) {
  const [px0, py0] = at(p.gx, p.gy)
  const dx = Math.round(px0 - a.o[0]), dy = Math.round(py0 - a.o[1])
  over(a.cv, dx, dy)
  drawn.push({ id: p.id, art: key, newArt: isNew, rot: p.r, cell: [p.gx, p.gy], cells: [a.w, a.d], drawnAt: [dx, dy], size: [a.cv.w, a.cv.h] })
}

// ── 꽉 맞게 자르기 ──
let x0 = W, y0 = H, x1 = -1, y1 = -1
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
const cw = x1 - x0 + 1, ch = y1 - y0 + 1
const crop = new Uint8ClampedArray(cw * ch * 4)
for (let y = 0; y < ch; y++) crop.set(img.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + cw) * 4), y * cw * 4)
writePng(OUT + 'floor-scene.png', cw, ch, crop)
// 확인용 5배
const S = 5, big = new Uint8ClampedArray(cw * S * ch * S * 4)
for (let y = 0; y < ch * S; y++) for (let x = 0; x < cw * S; x++) big.set(crop.subarray(((Math.floor(y / S)) * cw + Math.floor(x / S)) * 4, ((Math.floor(y / S)) * cw + Math.floor(x / S)) * 4 + 4), (y * cw * S + x) * 4)
writePng('/tmp/officebg-floor-x5.png', cw * S, ch * S, big)

const inCrop = (p: number[]) => [+(p[0] - x0).toFixed(2), +(p[1] - y0).toFixed(2)]
const meta = {
  note: 'art px 1x. Room = app artRoom(5,5,finish) with renewal sheets; furniture = artItem + officeItem (same path as drawItem), drawn back (small gx+gy) to front. Coords in floor-scene.png after crop. Front centre~left-bottom cells left empty for big staff+desk.',
  size: [cw, ch],
  room: { cols: COLS, rows: ROWS, floor: finish.floor, wall: finish.wall, windows: finish.windows, windowOn: 'right back wall (gy=0)' },
  constants: { HW, HH, tileStep: { gx: [HW, HH], gy: [-HW, HH] } },
  cell00_topVertex: inCrop([ox, oy]),
  corners: { back: inCrop(at(0, 0)), right: inCrop(at(COLS, 0)), front: inCrop(at(COLS, ROWS)), left: inCrop(at(0, ROWS)) },
  emptyCells: [] as string[],
  items: drawn.map((d) => ({ ...d, drawnAt: [d.drawnAt[0] - x0, d.drawnAt[1] - y0], cellTopVertex: inCrop(at(d.cell[0], d.cell[1])) })),
}
const used = new Set<string>()
for (const d of drawn) for (let i = 0; i < d.cells[0]; i++) for (let j = 0; j < d.cells[1]; j++) used.add(`${d.cell[0] + i},${d.cell[1] + j}`)
for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) if (!used.has(`${gx},${gy}`)) meta.emptyCells.push(`${gx},${gy}`)
fs.writeFileSync(OUT + 'floor-scene-meta.json', JSON.stringify(meta, null, 1))
console.log(JSON.stringify({ size: meta.size, items: meta.items.map((i) => [i.id, i.art, i.cell, i.cells, i.rot]) }))
