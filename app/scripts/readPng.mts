// 시험용 png 읽기 — 8비트 RGBA만 (habboSheet·officeSprite 시험)
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import { Cv } from '../src/renderer/map/iso/isoArt.ts'

/** 8비트 RGBA png → Cv (시험용 최소 해독기) */
export function readPng(url: URL): Cv {
  const buf = fs.readFileSync(url)
  let w = 0
  let h = 0
  const idat: Buffer[] = []
  for (let o = 8; o < buf.length; ) {
    const len = buf.readUInt32BE(o)
    const type = buf.toString('ascii', o + 4, o + 8)
    const data = buf.subarray(o + 8, o + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0)
      h = data.readUInt32BE(4)
      assert.equal(data[8], 8)
      assert.equal(data[9], 6, 'RGBA png만')
    } else if (type === 'IDAT') idat.push(data)
    o += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const cv = new Cv(w, h)
  const stride = w * 4
  const prev = new Uint8Array(stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const cur = new Uint8Array(stride)
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? cur[x - 4] : 0
      const b = prev[x]
      const c = x >= 4 ? prev[x - 4] : 0
      const p = a + b - c
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c) : 0
      cur[x] = (line[x] + pred) & 255
    }
    cv.px.set(cur, y * stride)
    prev.set(cur)
  }
  return cv
}
