// 앱 아이콘 시안용 — 책상에 앉은 직원 한 덩어리를 앱이 그리는 그대로 1배(늘리기·다시 칠하기 없음) 투명 png로 뽑는다 (2026-12-19)
// 쓰는 법(app 폴더에서): node ../docs/design-refresh/app-icon-renewal/desk-staff/tool/export-seat.mts
// 배치 근거 (IsoOfficeScene.ts · seats.ts · officeSprite.ts):
//  - 기본 자리: 의자 (gx,gy) r0, 책상 2×1 (gx,gy+1) r0 (seats.ts autoSeats). 의자 sit 자리 face 0 → 직원 방향 front = SW (personDirOf, PL_DIR_OF)
//  - 의자·직원은 seatNudgeOf만큼 옮겨 그림: face 0이면 [+0.375, 0] 칸 (SEAT_BACK 1, SEAT_ALONG 0.125)
//  - 가구: wpt(gx,gy)에 officePixels의 o(로컬 (0,0) 꼭짓점)를 맞춤. 자리 책상·의자는 r0에서 좌우 반전(isFlipped)
//  - 직원: 발 = wpt(seat.gx+0.5+nudge, seat.gy+0.5), 칸의 (36, PL_FOOT_ROW) 점을 발 + (0, 1 − (sitZ − sitRaise)) 에 둠.
//    sitZ = 의자 def.sitZ 9 + DESK_SIT_LIFT 4 = 13, sitRaise(남·S) = 58 − 46 = 12
//  - 자리에서는 'type' 자세 = sit 고리 [4,5,6,5] 중 하나 — 여기서는 SIT_STILL 6
//  - 순서: 의자(등받이 층, 직원 뒤) → 직원 → 책상(앞 줄)
import fs from 'node:fs'
import zlib from 'node:zlib'
const R = new URL('../../../../../app/', import.meta.url).pathname
const OUT = new URL('./out/', import.meta.url).pathname
const { Cv, artItem } = await import(R + 'src/renderer/map/iso/isoArt.ts')
const S = await import(R + 'src/renderer/map/iso/pixelLabSprite.ts')
const O = await import(R + 'src/renderer/map/iso/officeSprite.ts')
const { readPng } = await import(R + 'scripts/readPng.mts')
const { choiceOf } = await import(R + 'src/shared/pixelLabLook.ts')
const { HW, HH } = await import(R + 'src/shared/iso/grid.ts')

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
function writePng(path, cv) {
  const { w, h, px } = cv
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  fs.writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
const bboxOf = (cv, pred = (i) => cv.has(i)) => {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1
  for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (pred(y * cv.w + x)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}
const crop = (cv, b) => {
  const out = new Cv(b.w, b.h)
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) out.write(y * b.w + x, cv.read((b.y + y) * cv.w + b.x + x))
  return out
}

const sheets = new Map()
const sheetOf = (file) => { const u = new URL(`file://${R}src/renderer/map/iso/pixellab/${file}`); if (!sheets.has(file)) sheets.set(file, fs.existsSync(u) ? readPng(u) : null); return sheets.get(file) }
const officePng = (key) => readPng(new URL(`file://${R}src/renderer/map/iso/office/${O.OFFICE_ART[key].file.split('/').pop()}`))

// 남자: base + shoes-6 + bottoms-10(조거) + top-9(회색 후드티) + hair-1(갈색 #4a3426). choiceOf(0)의 남자는 bottoms-8(정장 바지)이라 하의만 바꿈
const MALE = S.plLookFromChoice({ ...choiceOf(0), gender: 1 })
const LOOK = { ...MALE, parts: { ...MALE.parts, shoes: 'shoes-6', bottoms: 'bottoms-10', top: 'top-9', hair: 'hair-1', head: null }, colors: { ...MALE.colors, top: null, bottoms: null, shoes: null } }
console.log('look', JSON.stringify(LOOK))
const FRAME = { anim: 'sit', frame: S.SIT_STILL }
fs.mkdirSync(OUT, { recursive: true })

// 1. 직원 칸 72×72
for (const dir of ['SW', 'SE']) for (const f of [5, 6]) writePng(`${OUT}staff-sit-${dir}-f${f}.png`, S.plCellFrom(LOOK, { anim: 'sit', frame: f }, dir, sheetOf))

// 머리(머리카락+얼굴) 상자: 머리카락 픽셀(머리 있음/없음 칸의 차이)에서 시작해, 옷에 안 가린 맨몸 픽셀(= 맨몸+머리 칸과 같은 값)로
// 4방향 이어진 덩어리. 손은 소매로 끊겨 안 들어간다. 후드는 옷이라 빠진다
function headBox(dir) {
  const full = S.plCellFrom(LOOK, FRAME, dir, sheetOf)
  const bare = { ...LOOK, parts: { shoes: null, bottoms: null, top: null, hair: LOOK.parts.hair, head: null } }
  const bareHair = S.plCellFrom(bare, FRAME, dir, sheetOf)
  const bald = S.plCellFrom({ ...bare, parts: { ...bare.parts, hair: null } }, FRAME, dir, sheetOf)
  const same = (a, b, i) => a.px.subarray(i * 4, i * 4 + 4).every((v, k) => v === b.px[i * 4 + k])
  const isHair = (i) => full.has(i) && !same(bareHair, bald, i) && same(full, bareHair, i)
  const isOpen = (i) => full.has(i) && same(full, bareHair, i)
  const seen = new Set(), queue = []
  for (let i = 0; i < full.w * full.h; i++) if (isHair(i)) { seen.add(i); queue.push(i) }
  while (queue.length) {
    const i = queue.pop(), x = i % full.w
    for (const j of [x > 0 ? i - 1 : -1, x < full.w - 1 ? i + 1 : -1, i - full.w, i + full.w]) if (j >= 0 && j < full.w * full.h && !seen.has(j) && isOpen(j)) { seen.add(j); queue.push(j) }
  }
  return bboxOf(full, (i) => seen.has(i))
}

// 앱 장면과 같은 좌표(아트 px). 의자 칸 (0,0), 책상 (0,1)
const wpt = (gx, gy) => [(gx - gy) * HW, (gx + gy) * HH]
const SIT_Z = 9 + 4 // chairGear sitZ 9 + DESK_SIT_LIFT (seatHeight)
const SIT_RAISE = S.PL_FOOT_ROW - 46 // SIT_HIP_ROW.male.S
const NUDGE = [0.375, 0] // seatNudgeOf: face 0, 2×1 책상 가운데 gx 0.5 − SEAT_ALONG·SEAT_BACK 0.125, gy 1 − SEAT_BACK 1
const item = (itemId, key, gx, gy) => {
  const sheet = officePng(key)
  const p = O.officePixels(itemId, sheet, O.OFFICE_ART[key], 0, artItem(itemId, 0))
  const [wx, wy] = wpt(gx, gy)
  return { cv: p.cv, x: wx - p.o[0], y: wy - p.o[1], flip: O.isFlipped(itemId, 0), o: p.o }
}

// 모니터(뒷면 판, 받침 일부 포함) 상자 — 반전해 그린 책상 그림 좌표, 10배 격자로 눈으로 잼(±1px). 색으로 자동 분리하면 책상 테두리로 번져 손으로 적음
const MONITOR_IN_DESK = {
  'x-desk-white-2': { x: 15, y: 6, w: 17, h: 16 },
  'desk-walnut-back': { x: 16, y: 7, w: 14, h: 18 },
  'desk-bamboo-back': { x: 14, y: 6, w: 17, h: 19 },
  'desk-gaming-back': { x: 10, y: 5, w: 28, h: 24 }, // 모니터 두 대
}
const COMBOS = [
  ['desk', 'chair-mesh'],
  ['desk-walnut', 'chair-mesh'],
  ['desk-bamboo', 'chair-wood'],
  ['desk-gaming', 'chair-gaming'],
]
const meta = {}
for (const dir of ['SW']) {
  const cell = S.plCellFrom(LOOK, FRAME, dir, sheetOf)
  const head = headBox(dir)
  for (const [deskId, chairId] of COMBOS) {
    const deskKey = O.officeKeyOf(deskId), chairKey = O.officeKeyOf(chairId)
    const chair = item(chairId, chairKey, NUDGE[0], NUDGE[1])
    const desk = item(deskId, deskKey, 0, 1)
    const [fx, fy] = wpt(0.5 + NUDGE[0], 0.5 + NUDGE[1])
    const staff = { cv: cell, x: fx - 36, y: fy - S.PL_FOOT_ROW + 1 - (SIT_Z - SIT_RAISE) }
    const layers = [chair, staff, desk]
    const X0 = Math.min(...layers.map((l) => l.x)), Y0 = Math.min(...layers.map((l) => l.y))
    const W = Math.max(...layers.map((l) => l.x + l.cv.w)) - X0, H = Math.max(...layers.map((l) => l.y + l.cv.h)) - Y0
    const big = new Cv(W, H)
    // 알파 합성(source-over) — 앱 캔버스와 같음. 가구 그림의 반투명 그림자 위에만 섞임이 생긴다
    for (const l of layers)
      for (let y = 0; y < l.cv.h; y++)
        for (let x = 0; x < l.cv.w; x++) {
          const i = y * l.cv.w + x
          if (!l.cv.has(i)) continue
          const j = (l.y - Y0 + y) * W + (l.x - X0 + x)
          const [sr, sg, sb, sa] = l.cv.read(i), [dr, dg, db, da] = big.read(j)
          const a = sa / 255, b = (da / 255) * (1 - a), oa = a + b
          big.write(j, sa === 255 || da === 0 ? [sr, sg, sb, sa] : [Math.round((sr * a + dr * b) / oa), Math.round((sg * a + dg * b) / oa), Math.round((sb * a + db * b) / oa), Math.round(oa * 255)])
        }
    const bb = bboxOf(big)
    const unit = crop(big, bb)
    const name = `seat-${deskKey}-${chairKey}`
    writePng(`${OUT}${name}.png`, unit)
    const at = (l) => [l.x - X0 - bb.x, l.y - Y0 - bb.y]
    // 모니터 뒷면: 책상 그림에서 앉은 직원 칸과 겹치는 가로 범위 안, 책상 윗판보다 위로 솟은 부분 — 직원 몸과 실제로 겹치는 책상 픽셀의 상자
    const [dx, dy] = at(desk), [sx, sy] = at(staff)
    const over = bboxOf(unit, (j) => {
      const x = j % unit.w, y = Math.floor(j / unit.w)
      const di = (y - dy) * desk.cv.w + (x - dx), si = (y - sy) * cell.w + (x - sx)
      const inD = x >= dx && y >= dy && x < dx + desk.cv.w && y < dy + desk.cv.h && desk.cv.px[di * 4 + 3] >= 128
      const inS = x >= sx && y >= sy && x < sx + cell.w && y < sy + cell.h && cell.has(si)
      return inD && inS
    })
    meta[name] = {
      file: `${name}.png`, size: [unit.w, unit.h], dir, flip: { chair: chair.flip, desk: desk.flip }, sitFrame: S.SIT_STILL,
      layersTopLeft: { chair: at(chair), staff: at(staff), desk: at(desk) },
      staffCell: { size: [cell.w, cell.h], topLeft: at(staff) },
      headBox: { x: head.x + sx, y: head.y + sy, w: head.w, h: head.h },
      monitorBox: (({ x, y, w, h }) => ({ x: x + dx, y: y + dy, w, h, approx: true }))(MONITOR_IN_DESK[deskKey]),
      staffHiddenByDesk: over, // 직원과 겹쳐 직원을 가리는 책상 부분(모니터 뒷면이 대부분)
    }
  }
}
fs.writeFileSync(`${OUT}seat-meta.json`, JSON.stringify(meta, null, 2))

// 3. 소품 원본 1배 (투명 테두리만 잘라냄)
for (const key of ['floor-lamp', 'mini-desk-plant']) {
  const cv = officePng(key)
  writePng(`${OUT}${key}.png`, crop(cv, bboxOf(cv)))
}
console.log('ok', OUT)
