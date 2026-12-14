// 몸동작 검수 그림 — 앱 합성 결과(plCellFrom)를 조합 3(후드티·하와이안·하와이안 빨강+긴 머리) × 네 방향 × 0~4번 장으로 묶음 (정리드 2026-12-15)
// 쓰는 법(app 폴더에서): OUT=<폴더> MOTIONS=scratch,cheer SCALES=4,2 node scripts/pixellab-upper-sheet.mts → <동작>-x4.png · -x2.png
// 기본: 나머지 5종, 4배·2배, docs/.../test-five/check
import fs from 'node:fs'
import zlib from 'node:zlib'
const R = new URL('../', import.meta.url).pathname
const { Cv } = await import(R + 'src/renderer/map/iso/isoArt.ts')
const S = await import(R + 'src/renderer/map/iso/pixelLabSprite.ts')
const { readPng } = await import(R + 'scripts/readPng.mts')
const { choiceOf } = await import(R + 'src/shared/pixelLabLook.ts')
const { CLOTH_COLORS } = await import(R + 'src/shared/look.ts')
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
function writePng(path, w, h, px) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  fs.writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
const sheets = new Map()
const sheetOf = (file) => { const u = new URL(`file://${R}src/renderer/map/iso/pixellab/${file}`); if (!sheets.has(file)) sheets.set(file, fs.existsSync(u) ? readPng(u) : null); return sheets.get(file) }
const MALE = S.plLookFromChoice({ ...choiceOf(0), gender: 1 })
const lookWith = (top, hair = 'hair-1', hex = null) => ({ ...MALE, parts: { ...MALE.parts, top, hair }, colors: { ...MALE.colors, top: hex } })
const COMBOS = [lookWith('top-9'), lookWith('top-13'), lookWith('top-13', 'hair-3', CLOTH_COLORS[5])]
const DIRS = ['SE', 'SW', 'NW', 'NE']
const N = 72, PAD = 4
const motions = (process.env.MOTIONS ?? 'scratch,cheer,coffee,book,wave').split(',')
const scales = (process.env.SCALES ?? '4,2').split(',').map(Number)
const out_dir = process.env.OUT ?? R + '../docs/design-refresh/renewal/office-life/pixellab-motions/test-five/check'
fs.mkdirSync(out_dir, { recursive: true })
for (const m of motions) {
  const cols = 5, rows = COMBOS.length * DIRS.length
  const W = (N + PAD) * cols + PAD, H = (N + PAD) * rows + PAD
  const base = new Cv(W, H)
  for (let i = 0; i < W * H; i++) base.write(i, [222, 226, 232, 255])
  COMBOS.forEach((look, c) => DIRS.forEach((dir, d) => {
    for (let f = 0; f < cols; f++) {
      const cell = S.plCellFrom(look, f === 0 ? S.MOTION_BASE[m] : { anim: m, frame: f }, dir, sheetOf)
      const ox = PAD + f * (N + PAD), oy = PAD + (c * DIRS.length + d) * (N + PAD)
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) base.write((oy + y) * W + ox + x, cell?.has(y * N + x) ? cell.read(y * N + x) : [246, 247, 249, 255])
    }
  }))
  for (const s of scales) {
    const big = new Uint8ClampedArray(W * s * H * s * 4)
    for (let y = 0; y < H * s; y++) for (let x = 0; x < W * s; x++) { const o = ((y / s | 0) * W + (x / s | 0)) * 4; big.set(base.px.subarray(o, o + 4), (y * W * s + x) * 4) }
    writePng(`${out_dir}/${m}-x${s}.png`, W * s, H * s, big)
  }
}
console.log('ok', motions)
