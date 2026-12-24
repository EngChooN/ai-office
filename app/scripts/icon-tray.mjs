// 작은 아이콘: 맥 메뉴바 템플릿(trayTemplate·@2x), 윈도우 알림 영역(trayWin.ico, 미리보기용 trayWin·@2x.png), 안드로이드 알림(ic_notification.xml).
// 맥·안드로이드는 새 앱 아이콘(모니터 앞 직원 + 체크 말풍선)을 "체크 말풍선 + 직원 상반신"으로 단순화한 한 모양을 같이 쓴다.
// 그 모양 정의는 src/main/trayIconShape.ts 하나 — 맥 메뉴바는 앱이 실행 중에 같은 함수(trayMacBitmap)로 그리고, 이 스크립트도 그 함수를 불러 PNG를 만든다. 안드로이드는 같은 좌표를 벡터 path로 옮긴다.
// 윈도우는 따로 그린 컬러 점 그림(아래 WIN16~WIN32, 직원과 모니터)을 크기별로 ICO 한 파일에 묶는다.
//   윈도우 트레이는 PNG를 주면 1배 그림 하나만 쓰고(@2x는 버려짐) 배율에 맞춰 늘려 흐려진다. ICO 경로를 주면 시스템이 배율에 맞는 크기를 골라 쓴다.
// 사용 (app 폴더, Node 23.6+ — .ts를 바로 불러온다):
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/icon-tray.mjs          파일 쓰기
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/icon-tray.mjs --check  저장된 파일이 지금 모양과 같은지만 확인
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { encodePng, resizeBox } from './icon-png.mjs'
import { TRAY_SHAPE, trayMacBitmap } from '../src/main/trayIconShape.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')

// ── 윈도우 알림 영역 컬러판 ──
// 2026-12-20 이디자 시안 A안 "직원과 모니터"(docs/design-refresh/app-icon-renewal/win-tray/comparison.png)를 점 그대로 옮김.
// 앱 아이콘의 직원 얼굴·머리·모니터를 크게 잡아 칸을 채우고, 밝은 겉선(O)으로 어두운 작업 표시줄에서도 윤곽이 남게 했다.
// 맥·안드로이드의 "말풍선 + 상반신" 공통 모양과는 일부러 다르다 (윈도우는 작업 표시줄 앱 아이콘 바로 옆에 놓여 같은 앱으로 보여야 함).
// 시안의 알림 점 자리(오른쪽 위 빈칸)는 점을 넣지 않기로 해서, 그림을 가로 가운데로 옮겼다.
// O 밝은 겉선, K 짙은 테두리, H 머리카락, h 머리 윤기, S 얼굴, s 얼굴 그늘, M 모니터, m 모니터 윗면, B 옷, . 투명
const COLORS = {
  O: [0xd2, 0xe4, 0xee],
  K: [0x20, 0x19, 0x1e],
  H: [0x4a, 0x34, 0x26],
  h: [0x73, 0x54, 0x43],
  S: [0xf6, 0xd2, 0xb0],
  s: [0xdb, 0xc1, 0xa1],
  M: [0x44, 0x46, 0x50],
  m: [0x73, 0x79, 0x87],
  B: [0xbc, 0xc5, 0xc9],
}
// 크기마다 점 단위로 따로 그린 그림 (늘이면 번진다). 윈도우 배율 100%=16 · 125%=20 · 150%=24 · 200%=32px
const WIN16 = [
  '......OOOOO.....',
  '.....OKKKKKO....',
  '....OOHHHHHOO...',
  '...OKHhhHHHHKO..',
  '...OKSSHHHHHKO..',
  '...OKSSSHHHHKO..',
  '...OKSKSSKSHKO..',
  '...OKSSSSSSHKO..',
  '...OKSSSSSSHKO..',
  '...OKKssssHKKO..',
  '..OKKKKKKKKBKKO.',
  '.OKmmmmmMKBBBKO.',
  '.OKMMMMMMKBBBKO.',
  '.OKMMMMMMKBBKKO.',
  '..OKKKKKKKKKKO..',
  '...OOOOOOOOOO...',
]
const WIN20 = [
  '.......OOOOOOO......',
  '......OKKKKKKKO.....',
  '.....OOHHHHHHHOO....',
  '....OKHhhHHHHHHKO...',
  '....OKHHHHHHHHHKO...',
  '....OKHHHHHHHHHKO...',
  '....OKSSHHHHHHHKO...',
  '....OKSSSHHHHHHKO...',
  '....OKSKSSSSKSHKO...',
  '....OKSSSSSSSSHKO...',
  '....OKSSSSSSSSHKO...',
  '...OOKSSSSSSSSHKO...',
  '..OKKKKKKKKssHKKO...',
  '.OKmmmmmmmMKKKBKKO..',
  '.OKMMMMMMMMKBBBBKO..',
  '.OKMMMMMMMMKBBBBKO..',
  '.OKMMMMMMMMKBBBBKO..',
  '.OKMMMMMMMMKBBBKKO..',
  '..OKKKKKKKKKKKKKO...',
  '...OOOOOOOOOOOOO....',
]
const WIN24 = [
  '........................',
  '.........OOOOOO.........',
  '........OKKKKKKO........',
  '........OKKKKKKO........',
  '........OHHHHHHO........',
  '.....OOOOHHHHHHOOOO.....',
  '....OKKHHhhhhHHHHKKO....',
  '....OKKSShhhhHHHHKKO....',
  '....OKKSSSSHHHHHHKKO....',
  '....OKKSSSSSSHHHHKKO....',
  '....OKKSSSSSSHHHHKKO....',
  '....OKKSKSSSKSSHHKKO....',
  '....OKKSKSSSKSSHHKKO....',
  '....OKKSSSSSSSSKKKKO....',
  '...OOKKKKssssHHKKKKOO...',
  '..OKKKKKKKKKKKKBBKKKKO..',
  '.OKmmmmmmmmmMKKBBKKKKO..',
  '.OKMMMMMMMMMMKBBBBBKKO..',
  '.OKMMMMMMMMMMKBBBBBKKO..',
  '.OKMMMMMMMMMMKBBBBBKKO..',
  '.OKMMMMMMMMMMKBBBKKKKO..',
  '.OKMMMMMMMMMMKBBBKKOO...',
  '..OKKKKKKKKKKKKKKKKO....',
  '...OOOOOOOOOOOOOOOO.....',
]
const WIN32 = [
  '................................',
  '...........OOOOOOOOOOO..........',
  '..........OKKKKKKKKKKKO.........',
  '..........OKKKKKKKKKKKO.........',
  '..........OHHHHHHHHHHHO.........',
  '.......OOOOHHHHHHHHHHHOOOO......',
  '......OKKHHhhhhHHHHHHHHHKKO.....',
  '......OKKHHhhhhHHHHHHHHHKKO.....',
  '......OKKHHHHHHHHHHHHHHHKKO.....',
  '......OKKSSSSHHHHHHHHHHHKKO.....',
  '......OKKSSSSHHHHHHHHHHHKKO.....',
  '......OKKSSSSSSHHHHHHHHHKKO.....',
  '......OKKSSSSSSHHHHHHHHHKKO.....',
  '......OKKSKSSSSSSSSKSSHHKKO.....',
  '......OKKSKSSSSSSSSKSSHHKKO.....',
  '......OKKSSSSSSSSSSSSSHHKKO.....',
  '......OKKSSSSSSSSSSSSSHHKKO.....',
  '......OKKSSSSSSSSSSSSSHHKKO.....',
  '......OKKSSSSSSSSSSSSSKKKKO.....',
  '....OOOKKKKsssssssssHHKKKKOO....',
  '...OKKKKKKKKKKKKKKKKKKBBKKKKO...',
  '..OKmmmmmmmmmmmmmMKKKKBBKKKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBBBKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBKKKKO...',
  '..OKMMMMMMMMMMMMMMKBBBBBKKOO....',
  '...OKKKKKKKKKKKKKKKKKKKKKKO.....',
  '....OOOOOOOOOOOOOOOOOOOOOO......',
]

function rgbaFromMap(rows) {
  const n = rows.length
  const out = Buffer.alloc(n * n * 4)
  rows.forEach((row, y) => {
    if (row.length !== n) throw new Error(`${n}px 그림 ${y}번 줄 길이 ${row.length}`)
    for (let x = 0; x < n; x++) {
      const ch = row[x]
      if (ch === '.') continue
      const c = COLORS[ch]
      if (!c) throw new Error(`${n}px 그림 ${y}번 줄에 모르는 글자 '${ch}'`)
      out.set([...c, 255], (y * n + x) * 4)
    }
  })
  return out
}

/** 점 그림을 정수배로 키운다 (번지지 않게 점 하나를 k×k로) */
function scaleUp(rgba, n, k) {
  const m = n * k
  const out = Buffer.alloc(m * m * 4)
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) rgba.copy(out, (y * m + x) * 4, (((y / k) | 0) * n + ((x / k) | 0)) * 4, (((y / k) | 0) * n + ((x / k) | 0)) * 4 + 4)
  return out
}

/** 그림이 칸을 충분히 채우는지 (김기획 완료 기준: 가로·세로 80% 이상) */
function fillRatio(rows) {
  const n = rows.length
  let x0 = n, x1 = -1, y0 = n, y1 = -1
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }))
  const r = Math.min(x1 - x0 + 1, y1 - y0 + 1) / n
  if (r < 0.8) throw new Error(`윈도우 ${n}px 그림이 칸을 ${(r * 100).toFixed(0)}%만 채웁니다 (80% 이상이어야 함)`)
  return r
}

/** 여러 크기 RGBA를 ICO 한 파일로 (작은 크기라 항목은 PNG 대신 32비트 BMP — 윈도우가 가장 무난하게 읽는 형식) */
function encodeIcoBmp(images) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  const bodies = images.map(({ size: n, rgba }) => {
    const maskRow = Math.ceil(n / 32) * 4
    const b = Buffer.alloc(40 + n * n * 4 + maskRow * n)
    b.writeUInt32LE(40, 0)
    b.writeInt32LE(n, 4)
    b.writeInt32LE(n * 2, 8) // 색 + 마스크 높이
    b.writeUInt16LE(1, 12)
    b.writeUInt16LE(32, 14)
    b.writeUInt32LE(n * n * 4 + maskRow * n, 20)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4
        const o = 40 + ((n - 1 - y) * n + x) * 4 // 아래 줄부터
        b[o] = rgba[i + 2]; b[o + 1] = rgba[i + 1]; b[o + 2] = rgba[i]; b[o + 3] = rgba[i + 3]
        if (rgba[i + 3] === 0) b[40 + n * n * 4 + (n - 1 - y) * maskRow + (x >> 3)] |= 0x80 >> (x & 7) // 투명 = 마스크 1
      }
    return b
  })
  let offset = head.length
  images.forEach(({ size: n }, k) => {
    const e = 6 + 16 * k
    head[e] = n >= 256 ? 0 : n
    head[e + 1] = n >= 256 ? 0 : n
    head.writeUInt16LE(1, e + 4)
    head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(bodies[k].length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += bodies[k].length
  })
  return Buffer.concat([head, ...bodies])
}

function winIcons() {
  const maps = { 16: WIN16, 20: WIN20, 24: WIN24, 32: WIN32 }
  const rgba = Object.fromEntries(Object.entries(maps).map(([n, rows]) => [n, rgbaFromMap(rows)]))
  const fill = Object.fromEntries(Object.entries(maps).map(([n, rows]) => [n, fillRatio(rows)]))
  // 175%(28px)는 가까운 크기를 시스템이 맞춘다. 250%·300%는 20·24를 정확히 2배로
  const ico = encodeIcoBmp([
    { size: 16, rgba: rgba[16] },
    { size: 20, rgba: rgba[20] },
    { size: 24, rgba: rgba[24] },
    { size: 32, rgba: rgba[32] },
    { size: 40, rgba: scaleUp(rgba[20], 20, 2) },
    { size: 48, rgba: scaleUp(rgba[24], 24, 2) },
  ])
  return { rgba, fill, ico }
}

// ── 맥 메뉴바 템플릿 (검정 + 알파) ──
function macTemplate() {
  const bgra = trayMacBitmap(false) // 검정이라 BGRA·RGBA 차이 없음, 알파만 쓴다
  return { 36: bgra, 18: resizeBox(bgra, 36, 18) }
}

// ── 안드로이드 알림 벡터 ──
function androidPathData() {
  const s = TRAY_SHAPE
  const f = (v) => String(Math.round(v * 100) / 100)
  const p = (x, y) => `${f(x)},${f(y)}`
  const { x0, y0, x1, y1, r } = s.bubble
  const [t0, t1, tip] = s.tail
  if (t0[1] !== y1 || t1[1] !== y1 || t0[0] < x0 + r || t1[0] > x1 - r) throw new Error('말풍선 꼬리는 아래 변의 곧은 부분에서 나와야 합니다')
  const arc = (x, y, rr = r, sweep = 1, large = 0) => `A${f(rr)},${f(rr)} 0 ${large},${sweep} ${p(x, y)}`
  // 말풍선 + 꼬리를 한 윤곽으로 (겹친 두 도형이면 evenOdd에서 겹친 곳이 뚫린다)
  const bubble = `M${p(x0 + r, y0)}H${f(x1 - r)}${arc(x1, y0 + r)}V${f(y1 - r)}${arc(x1 - r, y1)}H${f(t1[0])}L${p(...tip)}L${p(...t0)}H${f(x0 + r)}${arc(x0, y1 - r)}V${f(y0 + r)}${arc(x0 + r, y0)}Z`
  const check = `M${s.check.map(([x, y]) => p(x, y)).join('L')}Z`
  const h = s.head
  const head = `M${p(h.cx - h.r, h.cy)}${arc(h.cx + h.r, h.cy, h.r, 0, 1)}${arc(h.cx - h.r, h.cy, h.r, 0, 1)}Z`
  const b = s.body
  const body = `M${p(b.x0, b.y1)}V${f(b.y0 + b.r)}${arc(b.x0 + b.r, b.y0, b.r)}H${f(b.x1 - b.r)}${arc(b.x1, b.y0 + b.r, b.r)}V${f(b.y1)}Z`
  return bubble + check + head + body
}

function androidXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- 알림 아이콘: 앱 아이콘을 단순화한 흰 단색 — 체크가 뚫린 말풍선 + 직원 상반신 (scripts/icon-tray.mjs가 trayIconShape.ts 좌표로 만듦) -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:fillType="evenOdd"
        android:pathData="${androidPathData()}" />
</vector>
`
}

const mac = macTemplate()
const win = winIcons()
const files = {
  'app/build/trayTemplate.png': encodePng(18, 18, mac[18]),
  'app/build/trayTemplate@2x.png': encodePng(36, 36, mac[36]),
  'app/build/trayWin.ico': win.ico,
  // PNG 두 장은 미리보기·문서용 (앱은 trayWin.ico를 쓴다)
  'app/build/trayWin.png': encodePng(16, 16, win.rgba[16]),
  'app/build/trayWin@2x.png': encodePng(32, 32, win.rgba[32]),
  'android/app/src/main/res/drawable/ic_notification.xml': Buffer.from(androidXml()),
}
const fillNote = `윈도우 그림 칸 채움 ${Object.entries(win.fill).map(([n, r]) => `${n}px ${(r * 100).toFixed(0)}%`).join(' · ')}`

if (process.argv.includes('--check')) {
  const stale = Object.entries(files).filter(([rel, buf]) => !fs.existsSync(path.join(ROOT, rel)) || !fs.readFileSync(path.join(ROOT, rel)).equals(buf))
  if (stale.length) {
    console.error(`지금 모양과 다른 파일: ${stale.map(([rel]) => rel).join(', ')} — node scripts/icon-tray.mjs 로 다시 만드세요`)
    process.exit(1)
  }
  console.log(`작은 아이콘 ${Object.keys(files).length}개 모두 최신 (${fillNote})`)
} else {
  for (const [rel, buf] of Object.entries(files)) fs.writeFileSync(path.join(ROOT, rel), buf)
  console.log(`썼음: ${Object.keys(files).join(', ')} (${fillNote})`)
}
