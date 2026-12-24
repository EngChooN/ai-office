// 맥·윈도우 앱 아이콘(app/build/icon.png·icon.icns·icon.ico)을 유리 앞면 그림으로 만든다. 사용: node scripts/icon-glass.mjs   (app 폴더에서)
// 원본은 liquid-glass/A3-front-strong.png(12-11 대표 선택). 그림은 다시 그리거나 색을 바꾸지 않고 줄이기만 한다.
// 주의: make_front_previews.py는 app/build/icon.png를 원본으로 읽으므로 이 스크립트 실행 뒤 그 파이썬을 다시 돌리면 유리가 두 번 씌워짐 — 다시 돌리지 말 것.
// 맥(icns)은 여백·그림자 포함 1024 전체를 줄이고, 윈도우(ico)는 여백·그림자를 지운 몸통 824px만 꽉 채워 줄인다.
// 산출물은 임시 폴더에 먼저 쓰고, 모든 검사를 통과해야 실제 경로로 옮긴다. 16·32px 확대 확인 그림은 /tmp/icon-check/에 남긴다.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng, encodePng, resizeBox } from './icon-png.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const SRC_FILE = path.join(ROOT, 'docs/design-refresh/app-icon-renewal/liquid-glass/A3-front-strong.png')
const CHECK_DIR = '/tmp/icon-check'

// ── 원본 규격 (A3에서 잰 값) ──
const SIZE = 1024
const BODY0 = 100 // 몸통 왼쪽 위 (x·y 100~923)
const BODY = 824
// 몸통 가장자리 알파 = 덮인 비율 × 255 + 나머지 × 그림자 알파. 그림자는 몸통 옆에서 최대 45쯤이라
// (a - 45) / (255 - 45)를 몸통이 덮은 비율로 보고, 그 밖(그림자)은 지운다
const SHADOW_MAX = 45

// ── 컨테이너 형식 (icon-final.mjs에서 복사) ──
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]
function encodeIco(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  let offset = 6 + 16 * pngs.length
  const entries = pngs.map(([n, png]) => {
    const e = Buffer.alloc(16)
    e[0] = n % 256 // 256은 0으로 적는다
    e[1] = n % 256
    e.writeUInt16LE(1, 4)
    e.writeUInt16LE(32, 6)
    e.writeUInt32LE(png.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += png.length
    return e
  })
  return Buffer.concat([header, ...entries, ...pngs.map(([, p]) => p)])
}
// icns: 조각(형식 4글자 + 길이 + 내용)을 이어 붙인다. iconutil 없이 맥·윈도우 어디서나 만들 수 있다
// 16·32px(1배)은 iconutil과 같이 ic04·ic05에 ARGB 압축으로 넣는다 (icp4·icp5 PNG는 iconutil이 깨진 색으로 읽음, 12-11 확인)
const ICNS_TYPES = [['ic04', 16], ['ic05', 32], ['ic11', 32], ['ic12', 64], ['ic07', 128], ['ic08', 256], ['ic13', 256], ['ic09', 512], ['ic14', 512], ['ic10', 1024]]
const ARGB_TYPES = new Set(['ic04', 'ic05'])
/** icns RLE: 0~127 → 뒤 (b+1)바이트 그대로, 128~255 → 다음 1바이트를 (b-125)번 반복 (3~130) */
function rleChannel(bytes) {
  const out = []
  let i = 0
  while (i < bytes.length) {
    let run = 1
    while (i + run < bytes.length && run < 130 && bytes[i + run] === bytes[i]) run++
    if (run >= 3) {
      out.push(run + 125, bytes[i])
      i += run
      continue
    }
    const start = i
    while (i < bytes.length && i - start < 128) {
      if (i + 2 < bytes.length && bytes[i] === bytes[i + 1] && bytes[i] === bytes[i + 2]) break
      i++
    }
    out.push(i - start - 1, ...bytes.subarray(start, i))
  }
  return out
}
/** RGBA 칸 → 'ARGB' + 채널별(A·R·G·B) RLE */
function encodeArgb(rgba) {
  const n = rgba.length / 4
  const body = [0, 1, 2, 3].flatMap((k) => {
    const c = [3, 0, 1, 2][k]
    const plane = Buffer.alloc(n)
    for (let i = 0; i < n; i++) plane[i] = rgba[i * 4 + c]
    return rleChannel(plane)
  })
  return Buffer.concat([Buffer.from('ARGB', 'ascii'), Buffer.from(body)])
}
/** encodeArgb의 반대 (검사용) → RGBA */
function decodeArgb(buf, n) {
  if (buf.toString('ascii', 0, 4) !== 'ARGB') throw new Error('ARGB 머리 없음')
  const planes = []
  let p = 4
  for (let k = 0; k < 4; k++) {
    const plane = []
    while (plane.length < n * n) {
      const b = buf[p++]
      if (b < 128) { for (let j = 0; j <= b; j++) plane.push(buf[p++]) }
      else { for (let j = 0; j < b - 125; j++) plane.push(buf[p]); p++ }
    }
    if (plane.length !== n * n) throw new Error('ARGB 길이 틀림')
    planes.push(plane)
  }
  if (p !== buf.length) throw new Error('ARGB 뒤에 남는 바이트')
  const out = Buffer.alloc(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    out[i * 4] = planes[1][i]
    out[i * 4 + 1] = planes[2][i]
    out[i * 4 + 2] = planes[3][i]
    out[i * 4 + 3] = planes[0][i]
  }
  return out
}
function encodeIcns(pngOf, rgbaOf) {
  const parts = ICNS_TYPES.map(([type, n]) => {
    const png = ARGB_TYPES.has(type) ? encodeArgb(rgbaOf(n)) : pngOf(n)
    const head = Buffer.alloc(8)
    head.write(type, 0, 'ascii')
    head.writeUInt32BE(png.length + 8, 4)
    return Buffer.concat([head, png])
  })
  const head = Buffer.alloc(8)
  head.write('icns', 0, 'ascii')
  head.writeUInt32BE(8 + parts.reduce((s, p) => s + p.length, 0), 4)
  return Buffer.concat([head, ...parts])
}
const parseIco = (buf) => Array.from({ length: buf.readUInt16LE(4) }, (_, i) => {
  const e = 6 + i * 16
  return { n: buf[e] || 256, png: buf.subarray(buf.readUInt32LE(e + 12), buf.readUInt32LE(e + 12) + buf.readUInt32LE(e + 8)) }
})
const parseIcns = (buf) => {
  const list = []
  for (let p = 8; p < buf.length; p += buf.readUInt32BE(p + 4)) list.push({ type: buf.toString('ascii', p, p + 4), png: buf.subarray(p + 8, p + buf.readUInt32BE(p + 4)) })
  return list
}

// ── 그림 손질 ──
/** A3에서 몸통 824px만 잘라 내고 그림자를 지운다 (색은 그대로, 알파만 몸통 덮인 비율로) */
function bodyOnly(src) {
  const out = Buffer.alloc(BODY * BODY * 4)
  for (let y = 0; y < BODY; y++)
    for (let x = 0; x < BODY; x++) {
      const si = ((y + BODY0) * SIZE + x + BODY0) * 4
      const o = (y * BODY + x) * 4
      const cover = Math.min(1, Math.max(0, (src[si + 3] - SHADOW_MAX) / (255 - SHADOW_MAX)))
      out[o] = src[si]
      out[o + 1] = src[si + 1]
      out[o + 2] = src[si + 2]
      out[o + 3] = Math.round(cover * 255)
    }
  return out
}

/** 줄인 뒤 약한 언샤프 마스크 (3×3 이웃 평균과의 차이를 amount만큼 더함). 알파는 그대로, 투명 칸은 이웃 계산에서 뺀다 */
function sharpen(px, n, amount) {
  const out = Buffer.from(px)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4
      if (px[o + 3] === 0) continue
      const sum = [0, 0, 0]
      let wsum = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy, xx = x + dx
          if (yy < 0 || yy >= n || xx < 0 || xx >= n) continue
          const i = (yy * n + xx) * 4
          const w = px[i + 3] / 255
          for (let c = 0; c < 3; c++) sum[c] += px[i + c] * w
          wsum += w
        }
      for (let c = 0; c < 3; c++) {
        const v = px[o + c] + amount * (px[o + c] - sum[c] / wsum)
        out[o + c] = Math.max(0, Math.min(255, Math.round(v)))
      }
    }
  return out
}

// 작은 크기만 약하게 선명하게 (줄이면서 생긴 흐림을 조금 되돌림, 큰 크기는 손대지 않음)
const SHARPEN = { 16: 0.5, 24: 0.4, 32: 0.35, 48: 0.2 }
function shrink(src, from, n) {
  if (n === from) return Buffer.from(src)
  const px = resizeBox(src, from, n)
  return SHARPEN[n] ? sharpen(px, n, SHARPEN[n]) : px
}

/** 최근접 확대 (눈으로 확인용) */
function enlarge(px, n, k) {
  const m = n * k
  const out = Buffer.alloc(m * m * 4)
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) px.copy(out, (y * m + x) * 4, ((Math.floor(y / k) * n) + Math.floor(x / k)) * 4, ((Math.floor(y / k) * n) + Math.floor(x / k)) * 4 + 4)
  return out
}

// ── 만들기 ──
export function build() {
  const srcBuf = fs.readFileSync(SRC_FILE)
  const src = decodePng(srcBuf)
  if (src.w !== SIZE || src.h !== SIZE) throw new Error(`원본 크기 ${src.w}×${src.h} (1024×1024여야 함)`)
  const body = bodyOnly(src.rgba)

  const macCache = new Map()
  const macPx = (n) => {
    if (!macCache.has(n)) macCache.set(n, shrink(src.rgba, SIZE, n))
    return macCache.get(n)
  }
  const winPx = Object.fromEntries(ICO_SIZES.map((n) => [n, shrink(body, BODY, n)]))

  const files = {
    'app/build/icon.png': srcBuf,
    'app/build/icon.icns': encodeIcns((n) => (n === SIZE ? srcBuf : encodePng(n, n, macPx(n))), macPx),
    'app/build/icon.ico': encodeIco(ICO_SIZES.map((n) => [n, encodePng(n, n, winPx[n])])),
  }
  // 확인용 8배 확대 그림 (윈도우 16·32, 맥 16·32)
  const checks = {}
  for (const n of [16, 32]) {
    checks[`win-${n}-x8.png`] = encodePng(n * 8, n * 8, enlarge(winPx[n], n, 8))
    checks[`mac-${n}-x8.png`] = encodePng(n * 8, n * 8, enlarge(macPx(n), n, 8))
  }
  return { files, checks }
}

// ── 검사 ──
function verify(dir) {
  const errs = []
  const read = (rel) => fs.readFileSync(path.join(dir, rel))
  const checkPng = (name, png, n, { opaqueCenter, argb }) => {
    let img
    try { img = argb ? { w: n, h: n, rgba: decodeArgb(png, n) } : decodePng(png) } catch (e) { errs.push(`${name}: 읽기 실패 ${e.message}`); return }
    if (img.w !== n || img.h !== n) { errs.push(`${name}: 크기 ${img.w}×${img.h} (${n}이어야 함)`); return }
    let visible = 0
    for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i] > 0) visible++
    if (visible < n * n * 0.4) errs.push(`${name}: 보이는 칸이 너무 적음 (${visible}/${n * n})`)
    const c = (Math.floor(n / 2) * n + Math.floor(n / 2)) * 4
    if (opaqueCenter && img.rgba[c + 3] !== 255) errs.push(`${name}: 가운데가 불투명이 아님`)
    // 윈도우는 몸통을 꽉 채우므로 가장자리 가운데가 불투명, 네 귀퉁이는 투명(그림자 없음)
    if (opaqueCenter === 'win') {
      const at = (x, y) => img.rgba[(y * n + x) * 4 + 3]
      const mid = Math.floor(n / 2)
      if (Math.min(at(0, mid), at(n - 1, mid), at(mid, 0), at(mid, n - 1)) < 200) errs.push(`${name}: 가장자리가 꽉 차지 않음`)
      if (Math.max(at(0, 0), at(n - 1, 0), at(0, n - 1), at(n - 1, n - 1)) > 0) errs.push(`${name}: 귀퉁이에 그림자가 남음`)
    }
  }
  const png = read('app/build/icon.png')
  if (!png.equals(fs.readFileSync(SRC_FILE))) errs.push('icon.png가 A3 원본과 다름')
  const ico = parseIco(read('app/build/icon.ico'))
  if (ico.map((e) => e.n).join() !== ICO_SIZES.join()) errs.push(`icon.ico 크기 목록 ${ico.map((e) => e.n)}`)
  ico.forEach((e) => checkPng(`icon.ico ${e.n}`, e.png, e.n, { opaqueCenter: 'win' }))
  const icns = parseIcns(read('app/build/icon.icns'))
  if (icns.map((e) => e.type).join() !== ICNS_TYPES.map(([t]) => t).join()) errs.push(`icon.icns 조각 ${icns.map((e) => e.type)}`)
  icns.forEach((e, i) => checkPng(`icon.icns ${e.type}`, e.png, ICNS_TYPES[i][1], { opaqueCenter: 'mac', argb: ARGB_TYPES.has(e.type) }))
  return errs
}

export function run() {
  const { files, checks } = build()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-glass-'))
  for (const [rel, buf] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true })
    fs.writeFileSync(path.join(tmp, rel), buf)
  }
  const errs = verify(tmp)
  fs.mkdirSync(CHECK_DIR, { recursive: true })
  for (const [name, buf] of Object.entries(checks)) fs.writeFileSync(path.join(CHECK_DIR, name), buf)
  if (errs.length) {
    console.error('검사 실패 — 실제 경로에 쓰지 않음:\n' + errs.map((e) => '  ' + e).join('\n'))
    console.error(`임시 결과: ${tmp}`)
    process.exit(1)
  }
  for (const rel of Object.keys(files)) fs.copyFileSync(path.join(tmp, rel), path.join(ROOT, rel))
  fs.rmSync(tmp, { recursive: true, force: true })
  console.log('검사 통과, 썼음:\n' + Object.keys(files).map((r) => '  ' + r).join('\n'))
  console.log(`확대 확인 그림: ${CHECK_DIR}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run()
