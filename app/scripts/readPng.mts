// 시험·자산 도구용 png 읽기 — 8비트 RGBA, 색상표(1·2·4·8비트, tRNS 투명도) (habboSheet·officeSprite 시험, 리본 슬림 시트 변환)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'

/** png 청크 목록 (종류·내용) */
export function pngChunks(buf: Buffer): { type: string; data: Buffer }[] {
  const out: { type: string; data: Buffer }[] = []
  for (let o = 8; o < buf.length; ) {
    const len = buf.readUInt32BE(o)
    out.push({ type: buf.toString('ascii', o + 4, o + 8), data: buf.subarray(o + 8, o + 8 + len) })
    o += 12 + len
  }
  return out
}

/** 8비트 RGBA·색상표 png → Cv (최소 해독기, 비월 png만). 색 관리(cHRM 등)는 적용하지 않고 저장된 값 그대로 */
export function readPng(url: URL): Cv {
  let w = 0
  let h = 0
  let depth = 8
  let type = 6
  let plte: Buffer | null = null
  let trns: Buffer | null = null
  const idat: Buffer[] = []
  for (const { type: t, data } of pngChunks(fs.readFileSync(url))) {
    if (t === 'IHDR') {
      w = data.readUInt32BE(0)
      h = data.readUInt32BE(4)
      depth = data[8]
      type = data[9]
      assert.ok((type === 6 && depth === 8) || (type === 3 && [1, 2, 4, 8].includes(depth)), 'RGBA 8비트·색상표 png만')
      assert.equal(data[12], 0, '비월 png만')
    } else if (t === 'PLTE') plte = data
    else if (t === 'tRNS') trns = data
    else if (t === 'IDAT') idat.push(data)
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const bpp = type === 6 ? 4 : 1 // 필터가 보는 앞 바이트 거리 (색상표는 1)
  const stride = type === 6 ? w * 4 : Math.ceil((w * depth) / 8)
  const cv = new Cv(w, h)
  let prev = new Uint8Array(stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const cur = new Uint8Array(stride)
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0
      const b = prev[x]
      const c = x >= bpp ? prev[x - bpp] : 0
      const p = a + b - c
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c) : 0
      cur[x] = (line[x] + pred) & 255
    }
    if (type === 6) cv.px.set(cur, y * w * 4)
    else {
      assert.ok(plte, '색상표 없음')
      const per = 8 / depth
      const mask = (1 << depth) - 1
      for (let x = 0; x < w; x++) {
        const k = (cur[Math.floor(x / per)] >> ((per - 1 - (x % per)) * depth)) & mask
        const j = (y * w + x) * 4
        cv.px[j] = plte[k * 3]
        cv.px[j + 1] = plte[k * 3 + 1]
        cv.px[j + 2] = plte[k * 3 + 2]
        cv.px[j + 3] = trns && k < trns.length ? trns[k] : 255
      }
    }
    prev = cur
  }
  return cv
}
