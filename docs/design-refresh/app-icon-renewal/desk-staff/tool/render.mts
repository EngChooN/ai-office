// B) 감정 말풍선 1배 · C) 3×3 작은 방 1배 — 앱 그림 코드(isoArt·officeSprite·emoteArt)를 그대로 불러 그린다. 그림은 새로 그리거나 줄이지 않는다.
// 사용 (app 폴더에서): node --import ../docs/design-refresh/app-icon-renewal/desk-staff/tool/register.mjs ../docs/design-refresh/app-icon-renewal/desk-staff/tool/render.mts
import fs from 'node:fs'
import zlib from 'node:zlib'
const R = new URL('../../../../../app/', import.meta.url).pathname
const OUT = new URL('./out/', import.meta.url).pathname
const { readPng } = await import(R + 'scripts/readPng.mts')
// officeSprite.ts의 브라우저 전용 부분 대신 (register.mjs 로더가 바꿔 끼움)
const officeDir = R + 'src/renderer/map/iso/office/'
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.png') ? [d + e.name] : []))
;(globalThis as any).__officeGlob = () => Object.fromEntries(walk(officeDir).map((f) => ['./office/' + f.slice(officeDir.length), 'file://' + f]))
;(globalThis as any).__imageToCv = async (url: string) => readPng(new URL(url))

const A = await import(R + 'src/renderer/map/iso/isoArt.ts')
const OS = await import(R + 'src/renderer/map/iso/officeSprite.ts')
const { artEmote, EMOTE_KINDS } = await import(R + 'src/renderer/map/iso/emoteArt.ts')
const { HW, HH, WALL_T, WALL_H, SLAB } = await import(R + 'src/shared/iso/grid.ts')
await OS.preloadOfficeArt()
if (!OS.isOfficeArtReady()) throw new Error('office art not ready')
for (const k of ['floor-base-wood', 'wall-cream', 'window-R', 'monstera']) if (!OS.officeSheet(k)) throw new Error('missing sheet ' + k)

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b: Buffer) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
function writePng(path: string, w: number, h: number, px: Uint8ClampedArray) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  fs.writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
const writeCv = (name: string, cv: any) => writePng(OUT + name, cv.w, cv.h, cv.px)

// ── B) 말풍선 ──
const emotes: Record<string, [number, number]> = {}
for (const k of EMOTE_KINDS) {
  const cv = artEmote(k)
  writeCv(`emote-${k}.png`, cv)
  emotes[k] = [cv.w, cv.h]
}

// ── C) 3×3 방 ──
const finish = { material: 3, floor: 'wood', wall: 'wall-cream', windows: 1 } // 창 1개 → ceil(1/2)=1개가 오른쪽 뒤 벽(gy=0, window-R)
const room = A.artRoom(3, 3, finish)
const [ox, oy] = room.o
// 몬스테라: 앱 drawItem과 같은 길 — 코드 그림(artItem) 위에 새 그림(officeItem), 칸 (0,0) 뒤 구석, r0
const code = A.artItem('monstera', 0, undefined, false)
const plant = OS.officeItem('monstera', 0, code, undefined, false, false) ?? code
// 장면은 텍스처 기준점(anchor = o)을 칸 (gx,gy) 꼭짓점 세계 좌표에 둔다 → 방 그림 안에서는 room.o + P(gx,gy) − item.o
const at = (gx: number, gy: number) => [ox + (gx - gy) * HW, oy + (gx + gy) * HH]
const [px0, py0] = at(0, 0)
const pdx = Math.round(px0 - plant.o[0]), pdy = Math.round(py0 - plant.o[1])
const W = room.cv.w, H = room.cv.h
const img = new Uint8ClampedArray(room.cv.px)
const over = (src: any, dx: number, dy: number) => {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const tx = x + dx, ty = y + dy
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) throw new Error('out of canvas')
    const s = (y * src.w + x) * 4, d = (ty * W + tx) * 4, a = src.px[s + 3] / 255
    if (!a) continue
    const da = img[d + 3] / 255, oa = a + da * (1 - a)
    for (let c = 0; c < 3; c++) img[d + c] = Math.round((src.px[s + c] * a + img[d + c] * da * (1 - a)) / oa)
    img[d + 3] = Math.round(oa * 255)
  }
}
over(plant.cv, pdx, pdy)
// 꽉 맞게 자르기
let x0 = W, y0 = H, x1 = -1, y1 = -1
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
const cw = x1 - x0 + 1, ch = y1 - y0 + 1
const crop = new Uint8ClampedArray(cw * ch * 4)
for (let y = 0; y < ch; y++) crop.set(img.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + cw) * 4), y * cw * 4)
writePng(OUT + 'room-3x3.png', cw, ch, crop)
// 빈 방(몬스테라 없음)도
const crop2 = new Uint8ClampedArray(cw * ch * 4)
for (let y = 0; y < ch; y++) crop2.set(room.cv.px.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + cw) * 4), y * cw * 4)
writePng(OUT + 'room-3x3-noplant.png', cw, ch, crop2)

const inCrop = (p: number[]) => [p[0] - x0, p[1] - y0]
const cell = (gx: number, gy: number) => ({ top: inCrop(at(gx, gy)), right: inCrop(at(gx + 1, gy)), bottom: inCrop(at(gx + 1, gy + 1)), left: inCrop(at(gx, gy + 1)), center: inCrop(at(gx + 0.5, gy + 0.5)) })
const desk = OS.OFFICE_ART['x-desk-white-2']
const meta = {
  note: 'art px 1x. Room drawn by app artRoom(3,3,finish) (isoArt.ts) with renewal sheets loaded; monstera by artItem+officeItem like drawItem. Coordinates are in room-3x3.png (after crop). Fractional because WALL_T*HW = 2.88.',
  size: [cw, ch],
  cropOffsetInArtRoomCanvas: [x0, y0],
  artRoomCanvas: [W, H],
  roomOrigin_cell00_topVertex: inCrop([ox, oy]),
  constants: { HW, HH, WALL_H, SLAB, WALL_T, tileStep: { gx: [HW, HH], gy: [-HW, HH] } },
  finish,
  windowCenterAlongWall_S: 1.5,
  cells: Object.fromEntries([0, 1, 2].flatMap((gy) => [0, 1, 2].map((gx) => [`${gx},${gy}`, cell(gx, gy)]))),
  centerTile: {
    ...cell(1, 1),
    deskAnchor_1x1: { x: inCrop(at(1.5, 1.5))[0], y: inCrop(at(2, 2))[1], rule: 'manifest anchor (bottom-centre px row) goes to front vertex height of occupied cells, x = cells centre (officeSprite.ts officePixels: o = [ax - (w-d)*HW/2, floorApexY(sheet, vx) - (w+d)*HH])' },
  },
  monstera: { cell: [0, 0], rot: 0, drawnAt: [pdx - x0, pdy - y0], size: [plant.cv.w, plant.cv.h], itemO: plant.o, manifest: OS.OFFICE_ART['monstera'] },
  deskManifestExample: { 'x-desk-white-2': desk, 'desk-walnut-back': OS.OFFICE_ART['desk-walnut-back'] },
  emotes,
}
fs.writeFileSync(OUT + 'room-meta.json', JSON.stringify(meta, null, 1))
console.log(JSON.stringify({ size: meta.size, origin: meta.roomOrigin_cell00_topVertex, center: meta.centerTile, monstera: meta.monstera.drawnAt, roomO: room.o, emotes }, null, 0))
