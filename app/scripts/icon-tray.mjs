// 작은 아이콘: 맥 메뉴바 템플릿(trayTemplate·@2x), 윈도우 알림 영역(trayWin·@2x), 안드로이드 알림(ic_notification.xml).
// 새 앱 아이콘(모니터 앞 직원 + 체크 말풍선)을 "체크 말풍선 + 직원 상반신"으로 단순화한 한 모양을 세 곳에 같이 쓴다.
// 모양 정의는 src/main/trayIconShape.ts 하나 — 맥 메뉴바는 앱이 실행 중에 같은 함수(trayMacBitmap)로 그리고, 이 스크립트도 그 함수를 불러 PNG를 만든다.
// 윈도우 16·32는 작은 크기에서 뭉개지지 않게 같은 모양을 점 단위로 손본 그림(아래 WIN16·WIN32), 안드로이드는 같은 좌표를 벡터 path로 옮긴다.
// 사용 (app 폴더, Node 23.6+ — .ts를 바로 불러온다):
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/icon-tray.mjs          파일 쓰기
//   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/icon-tray.mjs --check  저장된 파일이 지금 모양과 같은지만 확인
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { encodePng, resizeBox } from './icon-png.mjs'
import { TRAY_SHAPE, trayMacBitmap, trayPart } from '../src/main/trayIconShape.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')

// ── 윈도우 알림 영역 컬러판 ──
// N 남색 테두리, W 말풍선 흰색, G 체크 초록, H 머리카락, S 얼굴, B 후드, D 후드 목 그늘, . 투명
const COLORS = {
  N: [0x2b, 0x2b, 0x45],
  W: [0xff, 0xff, 0xff],
  G: [0x3d, 0xba, 0x6a],
  H: [0x4a, 0x33, 0x26],
  S: [0xf3, 0xd3, 0xb0],
  B: [0xb8, 0xc0, 0xc8],
  D: [0x8e, 0x98, 0xa3],
}
// 16px: 말풍선 x0~6·y1~7(꼬리 끝 6,7), 머리 x8~13·y4~9, 몸 x6~15·y11~15 (24 격자 ×2/3를 점에 맞춤)
const WIN16 = [
  '................',
  '.NNNNN..........',
  'NWWWWGN.........',
  'NGWWGWN.........',
  'NWGGWWN..NNNN...',
  'NWWWWWN.NHHHHN..',
  '.NNNWN..NHHHHN..',
  '.....NN.NHSSHN..',
  '........NSSSSN..',
  '.........NNNN...',
  '................',
  '.........NNNN...',
  '.......NNBDDBNN.',
  '......NBBBBBBBBN',
  '......NBBBBBBBBN',
  '......NNNNNNNNNN',
]
// 32px: 말풍선 x2~14·y2~14, 머리 x15~24·y10~18, 몸 x11~28·y21~30 (24 격자 ×4/3)
const WIN32 = [
  '................................',
  '................................',
  '...NNNNNNNNNNN..................',
  '..NWWWWWWWWWWWN.................',
  '..NWWWWWWWWGGWN.................',
  '..NWWWWWWWGGWWN.................',
  '..NWGGWWWGGWWWN.................',
  '..NWWGGWGGWWWWN.................',
  '..NWWWGGGWWWWWN.................',
  '..NWWWWGWWWWWWN.................',
  '..NWWWWWWWWWWWN..NNNNNN.........',
  '...NNNNNNWWWNN..NHHHHHHN........',
  '.........NWWN..NHHHHHHHHN.......',
  '..........NWN..NHHHHHHHHN.......',
  '...........NN..NHHSSSSHHN.......',
  '...............NHSSSSSSHN.......',
  '...............NSSSSSSSSN.......',
  '................NSSSSSSN........',
  '.................NNNNNN.........',
  '................................',
  '................................',
  '................NNNNNNNN........',
  '..............NNBBDDDDBBNN......',
  '.............NBBBBBBBBBBBBN.....',
  '............NBBBBBBBBBBBBBBN....',
  '............NBBBBBBBBBBBBBBN....',
  '...........NBBBBBBBBBBBBBBBBN...',
  '...........NBBBBBBBBBBBBBBBBN...',
  '...........NBBBBBBBBBBBBBBBBN...',
  '...........NBBBBBBBBBBBBBBBBN...',
  '...........NNNNNNNNNNNNNNNNNN...',
  '................................',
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

/** 손본 그림이 공통 모양에서 너무 벗어나지 않았는지: 칸 가운데가 모양 안(구멍 포함)인 점과 그림에서 칠한 점이 대부분 겹쳐야 한다 */
function checkWinMap(rows) {
  const n = rows.length
  const k = 24 / n
  let both = 0, either = 0
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const inShape = trayPart((x + 0.5) * k, (y + 0.5) * k) !== null
      const inMap = rows[y][x] !== '.'
      if (inShape && inMap) both++
      if (inShape || inMap) either++
    }
  const iou = both / either
  if (iou < 0.6) throw new Error(`윈도우 ${n}px 그림이 공통 모양과 많이 다릅니다 (겹침 ${(iou * 100).toFixed(0)}%)`)
  return iou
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
const files = {
  'app/build/trayTemplate.png': encodePng(18, 18, mac[18]),
  'app/build/trayTemplate@2x.png': encodePng(36, 36, mac[36]),
  'app/build/trayWin.png': encodePng(16, 16, rgbaFromMap(WIN16)),
  'app/build/trayWin@2x.png': encodePng(32, 32, rgbaFromMap(WIN32)),
  'android/app/src/main/res/drawable/ic_notification.xml': Buffer.from(androidXml()),
}
const iou16 = checkWinMap(WIN16)
const iou32 = checkWinMap(WIN32)

if (process.argv.includes('--check')) {
  const stale = Object.entries(files).filter(([rel, buf]) => !fs.existsSync(path.join(ROOT, rel)) || !fs.readFileSync(path.join(ROOT, rel)).equals(buf))
  if (stale.length) {
    console.error(`지금 모양과 다른 파일: ${stale.map(([rel]) => rel).join(', ')} — node scripts/icon-tray.mjs 로 다시 만드세요`)
    process.exit(1)
  }
  console.log(`작은 아이콘 ${Object.keys(files).length}개 모두 최신 (윈도우 그림 겹침 16px ${(iou16 * 100).toFixed(0)}% · 32px ${(iou32 * 100).toFixed(0)}%)`)
} else {
  for (const [rel, buf] of Object.entries(files)) fs.writeFileSync(path.join(ROOT, rel), buf)
  console.log(`썼음: ${Object.keys(files).join(', ')} (윈도우 그림 겹침 16px ${(iou16 * 100).toFixed(0)}% · 32px ${(iou32 * 100).toFixed(0)}%)`)
}
