// 가구 "점 밀도 2배" 시험 렌더 (시안 — 앱 코드는 건드리지 않는다)
// 사용: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON docs/design-refresh/hires-2x/furniture/build.mjs  (ai-office 폴더에서)
//   1) 앱 isoArt.ts를 읽어 배율 KX=2 패치를 한 사본(isoArt2x.gen.ts)을 이 폴더에 만든다
//   2) 원본(1배)·사본(2배)으로 같은 장면(3×3 방 + 벽 + 책상 + 의자 + 화분)을 그려
//      now-1x.png(1배를 2배 nearest 확대) / hires-2x.png(2배 다시 계산, PIXEL=1) 을 쓴다
//   3) compare.png는 compare.py(PIL, 한글 글자)가 만든다
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '../../../../app')
const SRC = path.join(APP, 'src/renderer/map/iso/isoArt.ts')
const KX = 2

// ── 1) 2배 사본 만들기: 문자열 패치 (모두 정확히 몇 번 맞는지 확인) ──
let code = fs.readFileSync(SRC, 'utf8')
const patch = (from, to, n = 1) => {
  const got = code.split(from).length - 1
  if (got !== n) throw new Error(`패치 대상 ${n}곳이어야 하는데 ${got}곳: ${from}`)
  code = code.split(from).join(to)
}
const shared = pathToFileURL(path.join(APP, 'src/shared')).href
const iso = pathToFileURL(path.join(APP, 'src/renderer/map/iso')).href
patch("from '../../../shared", `from '${shared}`, 7)
patch("from './personArt.ts'", `from '${iso}/personArt.ts'`)
// 칸 크기(아트 px)만 KX배. 그림 코드의 HW·HH·PIXEL을 바꿔 끼운다 (z·h는 1배 단위 그대로 두고 투영에서 KX배)
patch(
  `import { HH, HW, PIXEL, SLAB, WALL_H, WALL_T, type Room } from '${shared}/iso/grid.ts'`,
  `import { HH as HH0, HW as HW0, SLAB, WALL_H, WALL_T, type Room } from '${shared}/iso/grid.ts'\nexport const KX = ${KX}\nconst HW = HW0 * KX\nconst HH = HH0 * KX\nconst PIXEL = 2 / KX`,
)
// 투영: 높이(z, 1배 아트 px)도 KX배
patch('const P = (o: Pt, gx: number, gy: number, z: number): Pt => [o[0] + (gx - gy) * HW, o[1] + (gx + gy) * HH - z]', 'const P = (o: Pt, gx: number, gy: number, z: number): Pt => [o[0] + (gx - gy) * HW, o[1] + (gx + gy) * HH - z * KX]')
// drawBox 역투영: 화면 px → 1배 높이 단위(무늬 함수 q.z·v가 원래 값 범위를 받게)
patch('const zz = (gx + gy) * HH + o[1] - py', 'const zz = ((gx + gy) * HH + o[1] - py) / KX', 2)
patch('const s = (py - o[1] + z1) / HH', 'const s = (py - o[1] + z1 * KX) / HH')
// 깊이 정렬은 1배 기준 그대로 (z가 1배 단위이므로 HH도 1배)
patch('* HH - (b.z + b.h), (b.x + b.w + b.y + b.d) * HH - b.z]', '* HH0 - (b.z + b.h), (b.x + b.w + b.y + b.d) * HH0 - b.z]')
// 가구 캔버스 높이·기준점
patch('(w + d) * HH + H + pad * 2', '(w + d) * HH + H * KX + pad * 2')
patch('const o: Pt = [d * HW + pad, H + pad]', 'const o: Pt = [d * HW + pad, H * KX + pad]')
// 방 캔버스 높이·기준점 (artRoom·artPlanRoom)
patch('WALL_H + SLAB + pad * 2 + 4', '(WALL_H + SLAB) * KX + pad * 2 + 4', 2)
patch('WALL_H + pad + 2', 'WALL_H * KX + pad + 2', 2)
// after 그림(잎 덩어리·화분 점): 화면 px로 적힌 오프셋·반지름을 KX배
patch('for (const [bx, by, br] of blobs)', 'for (const [bx, by, br] of blobs.map((t) => t.map((v) => v * KX)))')
patch('a.cv.set(cx + x, cy + y, C(c))', 'for (let i = 0; i < KX * KX; i++) a.cv.set(cx + x * KX + (i % KX), cy + y * KX + Math.floor(i / KX), C(c))')
const GEN = path.join(HERE, 'isoArt2x.gen.ts')
fs.writeFileSync(GEN, `// 자동 생성 (build.mjs) — 앱 isoArt.ts의 2배 사본. 고치지 말고 build.mjs 패치를 고칠 것\n${code}`)

const one = await import(pathToFileURL(SRC).href)
const two = await import(pathToFileURL(GEN).href)

// ── 2) 장면: 3×3 방(타일 바닥 + 흰 페인트 벽, 창) + 화분(0,0) + 의자(1,0) + 책상(1,1)~(2,1) ──
const FINISH = one.STAGE_FINISH[2]
const PLACE = [
  ['prop-plant', 0, 0],
  ['chair', 1, 0],
  ['desk', 1, 1],
]
function scene(m, k) {
  const room = m.artRoom(3, 3, FINISH)
  const cv = room.cv
  const HW = 16 * k // 그림 코드의 반폭·반높이(1배 16·8)
  const HH = 8 * k
  for (const [id, gx, gy] of PLACE) {
    const it = m.artItem(id, 0)
    const x = room.o[0] + (gx - gy) * HW - it.o[0]
    const y = room.o[1] + (gx + gy) * HH - it.o[1]
    cv.blit(it.cv, Math.round(x), Math.round(y))
  }
  return { cv, o: room.o }
}
const s1 = scene(one, 1)
const s2 = scene(two, KX)

// 화면 px로 맞춘다: 1배는 2배 nearest 확대, 2배는 그대로(PIXEL=1). 방 기준점을 같은 자리에 두고 같은 크기 캔버스에 놓는다
const up = s1.cv.scaled(2)
const o1 = [s1.o[0] * 2, s1.o[1] * 2]
const o2 = s2.o
const L = Math.max(o1[0], o2[0])
const T = Math.max(o1[1], o2[1])
const W = L + Math.max(up.w - o1[0], s2.cv.w - o2[0])
const H = T + Math.max(up.h - o1[1], s2.cv.h - o2[1])
const place = (src, sw, sh, o) => {
  const out = new Uint8ClampedArray(W * H * 4)
  const dx = L - o[0]
  const dy = T - o[1]
  for (let y = 0; y < sh; y++) out.set(src.subarray(y * sw * 4, (y + 1) * sw * 4), ((y + dy) * W + dx) * 4)
  return out
}

// ── PNG 인코더 (app/scripts/iso-art.mts와 같은 방식) ──
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
fs.writeFileSync(path.join(HERE, 'now-1x.png'), png(W, H, place(up.data, up.w, up.h, o1)))
fs.writeFileSync(path.join(HERE, 'hires-2x.png'), png(W, H, place(s2.cv.px, s2.cv.w, s2.cv.h, o2)))
console.log(`화면 ${W}×${H}px · 1배 아트 ${s1.cv.w}×${s1.cv.h} · 2배 아트 ${s2.cv.w}×${s2.cv.h}`)
