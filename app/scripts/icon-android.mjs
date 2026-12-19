// 안드로이드 런처 아이콘: 새 앱 아이콘(방 안 책상에서 일하는 직원 + 체크 말풍선)으로 mipmap-* 를 만든다.
// 원본 = docs/design-refresh/app-icon-renewal/desk-staff/tool/out/final (모두 1024 캔버스, 맥 아이콘 몸통은 x·y 100~924, 824px)
//   room-1024.png  방(배경)만 — 몸통 바깥까지 방 그림이 이어진다
//   art-1024.png   직원·책상·의자·모니터·말풍선 층 (투명 바탕) — 점은 다시 그리거나 색을 바꾸지 않고 줄이기만 한다
//   square-824.png 몸통 정사각 (= full-1024를 100~924로 자른 것, 맥 아이콘과 같은 그림)
// 적응형(adaptive) 아이콘
//   배경 = room-1024, 전경 = art-1024 를 같은 배율·같은 자리에 놓는다 (겹치면 맥 아이콘 몸통 그림과 같다)
//   배율: 몸통 824px를 BODY_DP(68dp)로. 72dp 그대로면 원형 런처(가운데 66dp 안전 원)에서 오른쪽 위 말풍선이 40% 잘려서
//         조금 줄이고, 보이는 창 가운데를 원본 (536,488)로 옮겨(SHIFT) 그림을 왼쪽 아래로 2dp 내린다 → 말풍선 잘림 약 9%.
//         이때 보이는 72dp 창 = 원본 x 100~972, y 52~924 (몸통 왼쪽·아래 끝은 그대로, 오른쪽·위로 방이 조금 더 보임)
//   1024 캔버스 바깥(108dp 가장자리, 런처가 흔들 때만 보임)은 배경 가장자리 점을 늘여(edge 복제) 채운다
//   단색(테마 아이콘) = 직원 머리·몸 + 모니터 + 말풍선(체크는 빈칸)을 흰색으로. art 층에서 검은 외곽선 점을 빼서 부분끼리 틈이 생기게 하고,
//         책상·의자는 뺀다. 가운데 66dp 원 안에 들도록 따로 맞춘다
// 옛 아이콘(안드로이드 7 이하)
//   ic_launcher.png       = square-824를 줄이고 둥근 사각으로 (맥 아이콘 몸통과 같은 그림)
//   ic_launcher_round.png = 적응형 배경+전경의 가운데 72dp를 원으로 (말풍선이 덜 잘리게)
// 모든 축소는 면적 평균(박스)이라 도트가 고르게 줄어든다. 외부 패키지 없이 node만 쓴다
// 사용: node scripts/icon-android.mjs   (app 폴더에서)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { decodePng, encodePng, resizeBox } from './icon-png.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const SRC_DIR = path.join(ROOT, 'docs/design-refresh/app-icon-renewal/desk-staff/tool/out/final')
const RES = path.join(ROOT, 'android/app/src/main/res')
const DENSITIES = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]

// ── 원본에서 잰 값 (1024px 기준) ──
const S = 1024
const BODY = 824 // 몸통 한 변 (100~924)
const BUBBLE_BOX = { x0: 655, x1: 860, y0: 155, y1: 375 } // 말풍선(꼬리 포함)
const BUBBLE_FILL = [[255, 255, 255], [46, 42, 64], [230, 227, 242]] // 바탕·테두리·아래 그늘
const BUBBLE_CHECK = [63, 184, 104] // 체크 (단색에선 빈칸)
const HEAD_BOX = { x0: 385, x1: 665, y0: 262, y1: 560 } // 머리카락+얼굴
// 직원 머리·몸 (의자 기둥·모니터·책상 윗면 앞까지)
const PERSON = [[385, 258], [660, 258], [660, 428], [712, 428], [712, 790], [436, 790], [436, 468], [385, 468]]
// 모니터 (오른쪽 끝은 팔과 닿는 검은 외곽선까지)
const MONITOR = [[175, 500], [436, 500], [436, 845], [175, 845]]

// ── 안드로이드 규격 ──
const BODY_DP = 68 // 몸통 824px → 68dp (72dp면 말풍선이 원형에서 많이 잘림)
const SHIFT = [24, -24] // 보이는 창 가운데 = 원본 (512+24, 512-24)
const CX = S / 2 + SHIFT[0], CY = S / 2 + SHIFT[1]
const SAFE_DP = 33 // 가운데 66dp 원 (모든 모양에서 보이는 곳)
const MONO_FIT_DP = 32 // 단색은 이 반지름 안에 들도록 맞춘다
const MONO_MIN_AREA = 4 * 225 // 단색에서 이보다 작은 외딴 덩어리(도트 4개 미만, 1도트 = 15px²)는 지운다
const CORNER = 0.22 // 옛 정사각 아이콘 둥근 모서리 (한 변 대비)

const load = (name) => {
  const img = decodePng(fs.readFileSync(path.join(SRC_DIR, name)))
  return img
}

/** 한 축의 출력 칸 → 원본 칸 [번호, 겹친 길이] 목록. 원본 좌표 a = c + (o - n/2)/k */
function spans(n, k, c, len, edge) {
  return Array.from({ length: n }, (_, o) => {
    const a = c + (o - n / 2) / k, b = c + (o + 1 - n / 2) / k
    const list = []
    for (let s = Math.floor(a); s < Math.ceil(b); s++) {
      const w = Math.min(b, s + 1) - Math.max(a, s)
      if (w <= 0) continue
      if (s >= 0 && s < len) list.push([s, w])
      else if (edge) list.push([Math.max(0, Math.min(len - 1, s)), w]) // 가장자리 점 늘이기
      else list.push([-1, w]) // 투명
    }
    return list
  })
}

/** 원본(S×S)을 k배(출력px/원본px)로 줄여 (cx,cy)가 출력 가운데에 오게 n×n으로 (면적 평균, 알파 가중) */
function place(src, k, cx, cy, n, edge) {
  const sx = spans(n, k, cx, S, edge), sy = spans(n, k, cy, S, edge)
  const out = Buffer.alloc(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0, al = 0, area = 0
      for (const [py, wy] of sy[y])
        for (const [px, wx] of sx[x]) {
          const w = wx * wy
          area += w
          if (py < 0 || px < 0) continue
          const i = (py * S + px) * 4
          const a = src[i + 3] * w
          r += src[i] * a
          g += src[i + 1] * a
          b += src[i + 2] * a
          al += a
        }
      const o = (y * n + x) * 4
      if (al > 0) out.set([Math.round(r / al), Math.round(g / al), Math.round(b / al)], o)
      out[o + 3] = Math.round(al / area)
    }
  return out
}

/** dst 위에 src를 덮어 그린다 (같은 크기, 알파 합성) */
function over(dst, src) {
  const out = Buffer.from(dst)
  for (let i = 0; i < out.length; i += 4) {
    const a = src[i + 3] / 255
    if (!a) continue
    const da = out[i + 3] / 255
    const oa = a + da * (1 - a)
    for (let c = 0; c < 3; c++) out[i + c] = Math.round((src[i + c] * a + out[i + c] * da * (1 - a)) / oa)
    out[i + 3] = Math.round(oa * 255)
  }
  return out
}

/** 둥근 사각(shape = 모서리 비율) 또는 원('circle')으로 자른다 (경계 1px 부드럽게) */
function mask(src, n, shape) {
  const out = Buffer.from(src)
  const r = n / 2
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5
      let d
      if (shape === 'circle') d = Math.hypot(px - r, py - r) - r
      else {
        const rr = n * shape
        const cx = Math.min(Math.max(px, rr), n - rr), cy = Math.min(Math.max(py, rr), n - rr)
        d = Math.hypot(px - cx, py - cy) - rr
      }
      const a = d > 0.5 ? 0 : d > -0.5 ? 0.5 - d : 1
      out[(y * n + x) * 4 + 3] = Math.round(out[(y * n + x) * 4 + 3] * a)
    }
  return out
}

/** 점이 다각형 안인지 (짝홀 규칙) */
function inside(poly, x, y) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

const inBox = (b, x, y) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1
const same = (rgba, i, c) => rgba[i] === c[0] && rgba[i + 1] === c[1] && rgba[i + 2] === c[2]

/** 단색 원본(1024, 흰색): 말풍선(체크 빈칸) + 직원 + 모니터. 검은 외곽선 점·책상·의자는 뺀다 */
function monoSource(art) {
  const out = Buffer.alloc(S * S * 4)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4
      if (!art[i + 3]) continue
      const [r, g, b] = [art[i], art[i + 1], art[i + 2]]
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const warm = r > 90 && (r - b) / r > 0.5 // 의자·책상 나뭇결
      let on = false
      if (inBox(BUBBLE_BOX, x, y) && (BUBBLE_FILL.some((c) => same(art, i, c)) || same(art, i, BUBBLE_CHECK))) on = !same(art, i, BUBBLE_CHECK)
      else if (inside(PERSON, x + 0.5, y + 0.5)) on = lum >= 25 && !warm
      else if (inside(MONITOR, x + 0.5, y + 0.5)) on = lum >= 25 && r - b < 40
      if (on) out.set([255, 255, 255, 255], i)
    }
  return dropSpecks(out, MONO_MIN_AREA)
}

/** 외곽선을 빼고 남은 외딴 점 덩어리(넓이 < min px)를 지운다 (4방향 이웃) */
function dropSpecks(img, min) {
  const seen = new Uint8Array(S * S)
  for (let start = 0; start < S * S; start++) {
    if (seen[start] || !img[start * 4 + 3]) continue
    const group = [start]
    seen[start] = 1
    for (let g = 0; g < group.length; g++) {
      const p = group[g], x = p % S
      for (const q of [x > 0 ? p - 1 : -1, x < S - 1 ? p + 1 : -1, p - S, p + S])
        if (q >= 0 && q < S * S && !seen[q] && img[q * 4 + 3]) { seen[q] = 1; group.push(q) }
    }
    if (group.length < min) for (const p of group) img[p * 4 + 3] = 0
  }
  return img
}

/** 알파가 있는 점의 원본 좌표 범위 */
function bbox(img) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (img[(y * S + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 }
}

/** (cx,cy)에서 가장 먼 점까지 원본 px */
function farthest(img, cx, cy, pick = () => true) {
  let far = 0
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (img[(y * S + x) * 4 + 3] && pick(x, y)) far = Math.max(far, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))
  return far
}

/** 말풍선 점 중 반지름 R dp 원 밖 비율 (%) */
function bubbleCut(art, kDp, R) {
  let all = 0, out = 0
  for (let y = BUBBLE_BOX.y0; y < BUBBLE_BOX.y1; y++)
    for (let x = BUBBLE_BOX.x0; x < BUBBLE_BOX.x1; x++) {
      const i = (y * S + x) * 4
      if (!art[i + 3] || !(BUBBLE_FILL.some((c) => same(art, i, c)) || same(art, i, BUBBLE_CHECK))) continue
      all++
      if (Math.hypot(x + 0.5 - CX, y + 0.5 - CY) * kDp > R) out++
    }
  return (100 * out) / all
}

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- 새 앱 아이콘(방 안 책상에서 일하는 직원 + 체크 말풍선). 배경 = 방, 전경 = 직원·책상·의자·모니터·말풍선 (같은 배율, 몸통 824px → 68dp), 단색 = 직원·모니터·말풍선 윤곽. app/scripts/icon-android.mjs로 생성 -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`

export function run() {
  const room = load('room-1024.png'), art = load('art-1024.png'), square = load('square-824.png')
  for (const [name, img, n] of [['room', room, S], ['art', art, S], ['square', square, BODY]]) if (img.w !== n || img.h !== n) throw new Error(`${name} 크기 ${img.w}×${img.h} ≠ ${n}`)

  const kDp = BODY_DP / BODY // 원본 1px → dp
  const mono = monoSource(art.rgba)
  const mb = bbox(mono)
  const mcx = (mb.x0 + mb.x1) / 2, mcy = (mb.y0 + mb.y1) / 2
  const kMono = MONO_FIT_DP / farthest(mono, mcx, mcy) // 단색 원본 1px → dp

  const errs = []
  const cut33 = bubbleCut(art.rgba, kDp, SAFE_DP), cut36 = bubbleCut(art.rgba, kDp, 36)
  const headDp = farthest(art.rgba, CX, CY, (x, y) => inBox(HEAD_BOX, x, y)) * kDp
  if (headDp > SAFE_DP) errs.push(`직원 머리가 안전 원을 벗어납니다 (${headDp.toFixed(1)}dp)`)
  if (cut33 > 10) errs.push(`말풍선이 안전 원에서 ${cut33.toFixed(1)}% 잘립니다 (10% 넘음)`)
  // 보이는 72dp 창이 원본 캔버스 안이어야 가장자리 늘인 점이 보이지 않는다
  const half = 36 / kDp
  if (CX - half < 0 || CY - half < 0 || CX + half > S || CY + half > S) errs.push('보이는 72dp 창이 원본 캔버스를 벗어납니다')
  if (errs.length) throw new Error('검사 실패 — 아무 파일도 쓰지 않았습니다\n' + errs.join('\n'))

  const files = {}
  for (const [dpi, p] of DENSITIES) {
    const dir = `mipmap-${dpi}`
    const n = 108 * p, m = 48 * p
    files[`${dir}/ic_launcher_background.png`] = encodePng(n, n, place(room.rgba, kDp * p, CX, CY, n, true))
    files[`${dir}/ic_launcher_foreground.png`] = encodePng(n, n, place(art.rgba, kDp * p, CX, CY, n, false))
    files[`${dir}/ic_launcher_monochrome.png`] = encodePng(n, n, place(mono, kMono * p, mcx, mcy, n, false))
    files[`${dir}/ic_launcher.png`] = encodePng(m, m, resizeBox(mask(square.rgba, BODY, CORNER), BODY, m))
    // 원형: 72dp 창을 m px로 (몸통 비율 그대로)
    const kv = (kDp * m) / 72
    files[`${dir}/ic_launcher_round.png`] = encodePng(m, m, mask(over(place(room.rgba, kv, CX, CY, m, true), place(art.rgba, kv, CX, CY, m, false)), m, 'circle'))
  }
  for (const name of ['ic_launcher', 'ic_launcher_round']) files[`mipmap-anydpi-v26/${name}.xml`] = Buffer.from(ADAPTIVE_XML)
  for (const [rel, buf] of Object.entries(files)) fs.writeFileSync(path.join(RES, rel), buf)
  console.log(`안드로이드 아이콘 ${Object.keys(files).length}개 파일 생성`)
  console.log(`  몸통 ${BODY_DP}dp, 창 가운데 원본 (${CX},${CY}) · 말풍선 잘림 ${cut33.toFixed(1)}% (66dp 원) / ${cut36.toFixed(1)}% (72dp 원) · 머리 끝 ${headDp.toFixed(1)}dp`)
  console.log(`  단색 범위 원본 (${mb.x0},${mb.y0})-(${mb.x1},${mb.y1}) → 반지름 ${MONO_FIT_DP}dp 안, 몸통 환산 ${(kMono * BODY).toFixed(1)}dp`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run()
