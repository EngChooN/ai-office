// 자산 도구용 png 쓰기 — Cv → 8비트 RGBA png (리본 슬림 시트 변환)
import zlib from 'node:zlib'
import type { Cv } from '../src/renderer/map/iso/isoArt.ts'

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf: Buffer) {
  let c = 0xffffffff
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/**
 * Cv → RGBA png 바이트. extra는 원본에서 그대로 옮길 보조 청크(예: cHRM) — 브라우저가 원본과 같은 방식으로 색을 읽게 한다.
 * 줄마다 필터 0(없음)·2(위)·4(Paeth) 중 작은 것을 고르지 않고 0만 쓴다: 결과가 늘 같아야(다시 돌려도 같은 바이트) 시험이 쉽다
 */
export function writePng(cv: Cv, extra: { type: string; data: Buffer }[] = []): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(cv.w, 0)
  ihdr.writeUInt32BE(cv.h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = cv.w * 4
  const raw = Buffer.alloc((stride + 1) * cv.h)
  for (let y = 0; y < cv.h; y++) raw.set(cv.px.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    ...extra.map((c) => chunk(c.type, c.data)),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
